"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { gmstAt, makeSatrec, orbitPathEci, propagateEci, type SatRec } from "@/lib/orbit";
import { CATEGORY_META } from "@/lib/tle";
import type { SatelliteEntry } from "@/lib/types";

const R = 6371; // km → 1 scene unit

export interface GlobeProps {
  satellites: SatelliteEntry[];
  /** visibleMask[i] controls whether satellites[i] is drawn/pickable */
  visibleMask: boolean[];
  selectedId: number | null;
  onSelect: (noradId: number | null) => void;
  onHover?: (name: string | null, x: number, y: number) => void;
}

/** Approximate solar direction in ECI (unit vector) — good to ~1° for lighting. */
function sunEci(date: Date): THREE.Vector3 {
  const jd = date.getTime() / 86400000 + 2440587.5;
  const n = jd - 2451545.0;
  const L = ((280.46 + 0.9856474 * n) * Math.PI) / 180;
  const g = ((357.528 + 0.9856003 * n) * Math.PI) / 180;
  const lambda = L + ((1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * Math.PI) / 180;
  const eps = (23.439 * Math.PI) / 180;
  return new THREE.Vector3(
    Math.cos(lambda),
    Math.cos(eps) * Math.sin(lambda),
    Math.sin(eps) * Math.sin(lambda)
  ).normalize();
}

/** ECI km → scene coords (proper rotation: x→x, z→y, −y→z; north up). */
function eciToScene(x: number, y: number, z: number, out: THREE.Vector3): THREE.Vector3 {
  return out.set(x / R, z / R, -y / R);
}

const EARTH_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const EARTH_FRAG = /* glsl */ `
  uniform sampler2D dayMap;
  uniform sampler2D nightMap;
  uniform vec3 sunDir;
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  void main() {
    vec3 n = normalize(vWorldNormal);
    float sunDot = dot(n, sunDir);
    float dayAmt = smoothstep(-0.12, 0.25, sunDot);
    vec3 day = texture2D(dayMap, vUv).rgb;
    vec3 night = texture2D(nightMap, vUv).rgb;
    vec3 color = mix(night * vec3(1.4, 1.25, 1.0), day * 1.05, dayAmt);
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float fres = pow(1.0 - clamp(dot(viewDir, n), 0.0, 1.0), 2.5);
    color += vec3(0.22, 0.42, 0.95) * fres * (0.35 + 0.65 * dayAmt);
    gl_FragColor = vec4(color, 1.0);
  }
`;

const ATMO_VERT = /* glsl */ `
  varying vec3 vNormal;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ATMO_FRAG = /* glsl */ `
  varying vec3 vNormal;
  void main() {
    float intensity = pow(max(0.72 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 0.0), 4.0);
    gl_FragColor = vec4(0.25, 0.5, 1.0, 1.0) * intensity;
  }
`;

const POINTS_VERT = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aVis;
  varying vec3 vColor;
  varying float vVis;
  void main() {
    vColor = aColor;
    vVis = aVis;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * (260.0 / max(-mv.z, 0.1));
    gl_Position = projectionMatrix * mv;
  }
`;

const POINTS_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vVis;
  void main() {
    if (vVis < 0.5) discard;
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.12, d);
    gl_FragColor = vec4(vColor, a * 0.95);
  }
`;

export default function Globe({ satellites, visibleMask, selectedId, onSelect, onHover }: GlobeProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Live references so the render loop / handlers see fresh values without rebuilding the scene.
  const maskRef = useRef(visibleMask);
  const selectedRef = useRef(selectedId);
  const onSelectRef = useRef(onSelect);
  const onHoverRef = useRef(onHover);
  const applyMaskRef = useRef<() => void>(() => {});
  const applySelectionRef = useRef<() => void>(() => {});

  maskRef.current = visibleMask;
  onSelectRef.current = onSelect;
  onHoverRef.current = onHover;

  useEffect(() => {
    applyMaskRef.current();
  }, [visibleMask]);

  useEffect(() => {
    selectedRef.current = selectedId;
    applySelectionRef.current();
  }, [selectedId]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || satellites.length === 0) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      55,
      container.clientWidth / container.clientHeight,
      0.01,
      300
    );
    camera.position.set(0, 1.4, 3.4);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setClearColor(0x020208);
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 1.25;
    controls.maxDistance = 30;
    controls.rotateSpeed = 0.5;
    controls.zoomSpeed = 0.8;

    // --- Earth ---
    const texLoader = new THREE.TextureLoader();
    const dayMap = texLoader.load("/textures/earth_atmos_2048.jpg");
    const nightMap = texLoader.load("/textures/earth_lights_2048.png");
    dayMap.colorSpace = THREE.SRGBColorSpace;
    nightMap.colorSpace = THREE.SRGBColorSpace;
    dayMap.anisotropy = 8;

    const earthUniforms = {
      dayMap: { value: dayMap },
      nightMap: { value: nightMap },
      sunDir: { value: new THREE.Vector3(1, 0, 0) },
    };
    const earth = new THREE.Mesh(
      new THREE.SphereGeometry(1, 96, 96),
      new THREE.ShaderMaterial({
        uniforms: earthUniforms,
        vertexShader: EARTH_VERT,
        fragmentShader: EARTH_FRAG,
      })
    );
    scene.add(earth);

    const atmosphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.06, 64, 64),
      new THREE.ShaderMaterial({
        vertexShader: ATMO_VERT,
        fragmentShader: ATMO_FRAG,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
      })
    );
    scene.add(atmosphere);

    // --- Stars ---
    const starCount = 4500;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(90 + Math.random() * 60);
      starPos.set([v.x, v.y, v.z], i * 3);
      const t = Math.random();
      const c = new THREE.Color().setHSL(t < 0.12 ? 0.06 : t < 0.3 ? 0.6 : 0.62, t < 0.3 ? 0.5 : 0.15, 0.55 + Math.random() * 0.4);
      starCol.set([c.r, c.g, c.b], i * 3);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute("color", new THREE.BufferAttribute(starCol, 3));
    const stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ size: 0.55, vertexColors: true, sizeAttenuation: false, transparent: true, opacity: 0.9 })
    );
    scene.add(stars);

    // --- Satellites ---
    const n = satellites.length;
    const positions = new Float32Array(n * 3);
    const colors = new Float32Array(n * 3);
    const sizes = new Float32Array(n);
    const vis = new Float32Array(n);
    const satrecs: (SatRec | null)[] = new Array(n).fill(null);
    const tmp = new THREE.Vector3();
    const color = new THREE.Color();

    for (let i = 0; i < n; i++) {
      color.set(CATEGORY_META[satellites[i].category].color);
      colors.set([color.r, color.g, color.b], i * 3);
      sizes[i] = satellites[i].noradId === 25544 ? 0.028 : 0.014;
      vis[i] = 1;
      positions.set([0, 0, -50], i * 3); // parked offscreen until first propagation
    }

    const satGeo = new THREE.BufferGeometry();
    satGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    satGeo.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
    satGeo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    satGeo.setAttribute("aVis", new THREE.BufferAttribute(vis, 1));
    satGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 60);
    const satPoints = new THREE.Points(
      satGeo,
      new THREE.ShaderMaterial({
        vertexShader: POINTS_VERT,
        fragmentShader: POINTS_FRAG,
        transparent: true,
        depthWrite: false,
      })
    );
    scene.add(satPoints);

    // --- Selection visuals: orbit path + pulsing marker ---
    const orbitMat = new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.75 });
    let orbitLine: THREE.Line | null = null;
    const marker = new THREE.Mesh(
      new THREE.RingGeometry(0.03, 0.04, 32),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc, side: THREE.DoubleSide, transparent: true })
    );
    marker.visible = false;
    scene.add(marker);

    const idToIndex = new Map<number, number>();
    satellites.forEach((s, i) => idToIndex.set(s.noradId, i));

    applyMaskRef.current = () => {
      const mask = maskRef.current;
      const attr = satGeo.getAttribute("aVis") as THREE.BufferAttribute;
      for (let i = 0; i < n; i++) attr.setX(i, mask[i] === false ? 0 : 1);
      attr.needsUpdate = true;
    };

    applySelectionRef.current = () => {
      if (orbitLine) {
        scene.remove(orbitLine);
        orbitLine.geometry.dispose();
        orbitLine = null;
      }
      marker.visible = false;
      const id = selectedRef.current;
      if (id == null) return;
      const idx = idToIndex.get(id);
      if (idx == null) return;
      const rec = satrecs[idx] ?? makeSatrec(satellites[idx].tle1, satellites[idx].tle2);
      if (!rec) return;
      satrecs[idx] = rec;
      const pts = orbitPathEci(rec, new Date(), 220).map((p) =>
        eciToScene(p.x, p.y, p.z, new THREE.Vector3())
      );
      if (pts.length > 1) {
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        orbitLine = new THREE.Line(geo, orbitMat);
        scene.add(orbitLine);
      }
      marker.visible = true;
    };

    // --- Picking ---
    const raycaster = new THREE.Raycaster();
    raycaster.params.Points.threshold = 0.018;
    const pointer = new THREE.Vector2();
    const earthSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 1);

    function pick(clientX: number, clientY: number): number | null {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const earthHit = raycaster.ray.intersectSphere(earthSphere, tmp);
      const earthDist = earthHit ? camera.position.distanceTo(tmp) : Infinity;
      const hits = raycaster.intersectObject(satPoints);
      const mask = maskRef.current;
      for (const h of hits) {
        if (h.index == null) continue;
        if (mask[h.index] === false) continue;
        if (h.distance > earthDist) continue; // behind the planet
        return h.index;
      }
      return null;
    }

    let downX = 0, downY = 0, downT = 0;
    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX; downY = e.clientY; downT = performance.now();
    };
    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (moved > 6 || performance.now() - downT > 400) return;
      const idx = pick(e.clientX, e.clientY);
      onSelectRef.current(idx != null ? satellites[idx].noradId : null);
    };
    let hoverThrottle = 0;
    const onPointerMove = (e: PointerEvent) => {
      if (!onHoverRef.current) return;
      const now = performance.now();
      if (now - hoverThrottle < 60) return;
      hoverThrottle = now;
      const idx = pick(e.clientX, e.clientY);
      renderer.domElement.style.cursor = idx != null ? "pointer" : "grab";
      onHoverRef.current(idx != null ? satellites[idx].name : null, e.clientX, e.clientY);
    };
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("pointermove", onPointerMove);

    // --- Resize ---
    const resize = () => {
      const w = container.clientWidth, h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    // --- Animation loop with time-sliced propagation ---
    let cursor = 0; // next satrec to build / satellite slice pointer
    let built = 0;
    const BUILD_PER_FRAME = 800;
    const PROP_PER_FRAME = 700;
    let disposed = false;
    const posAttr = satGeo.getAttribute("position") as THREE.BufferAttribute;

    const propagateIndex = (i: number, date: Date) => {
      const rec = satrecs[i];
      if (!rec) return;
      const s = propagateEci(rec, date);
      if (!s) return;
      eciToScene(s.x, s.y, s.z, tmp);
      posAttr.setXYZ(i, tmp.x, tmp.y, tmp.z);
    };

    const animate = () => {
      if (disposed) return;
      requestAnimationFrame(animate);
      const now = new Date();

      // Build satrecs progressively so the first frame isn't blocked.
      while (built < n && built < cursor + BUILD_PER_FRAME) {
        satrecs[built] = makeSatrec(satellites[built].tle1, satellites[built].tle2);
        propagateIndex(built, now);
        built++;
      }
      if (built >= n) {
        for (let k = 0; k < PROP_PER_FRAME; k++) {
          propagateIndex(cursor % n, now);
          cursor++;
        }
      } else {
        cursor = built;
      }
      posAttr.needsUpdate = true;

      // Earth rotation + sun
      earth.rotation.y = gmstAt(now);
      const sun = sunEci(now);
      earthUniforms.sunDir.value.set(sun.x, sun.z, -sun.y);

      // Selected marker follows its satellite every frame.
      const selId = selectedRef.current;
      if (selId != null && marker.visible) {
        const idx = idToIndex.get(selId);
        if (idx != null && satrecs[idx]) {
          const s = propagateEci(satrecs[idx]!, now);
          if (s) {
            eciToScene(s.x, s.y, s.z, marker.position);
            marker.lookAt(camera.position);
            const pulse = 1 + 0.25 * Math.sin(performance.now() / 250);
            marker.scale.setScalar(pulse);
          }
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };
    animate();
    applyMaskRef.current();
    applySelectionRef.current();

    return () => {
      disposed = true;
      ro.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      controls.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
          obj.geometry.dispose();
          const m = obj.material as THREE.Material | THREE.Material[];
          (Array.isArray(m) ? m : [m]).forEach((mat) => mat.dispose());
        }
      });
      dayMap.dispose();
      nightMap.dispose();
      renderer.dispose();
      container.removeChild(renderer.domElement);
      applyMaskRef.current = () => {};
      applySelectionRef.current = () => {};
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [satellites]);

  return <div ref={containerRef} className="absolute inset-0" aria-label="3D Earth satellite view" role="img" />;
}
