"use client";

import { useEffect, useRef, useState } from "react";

/* ---------------------------------------------------------------- */
/* Canvas plumbing                                                   */
/* ---------------------------------------------------------------- */

function useCanvasAnimation(draw: (ctx: CanvasRenderingContext2D, t: number, w: number, h: number) => void) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef(draw);
  drawRef.current = draw;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    const start = performance.now();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      ctx.save();
      ctx.scale(dpr, dpr);
      drawRef.current(ctx, (now - start) / 1000, canvas.width / dpr, canvas.height / dpr);
      ctx.restore();
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return ref;
}

function drawEarth(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rotation = 0) {
  const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.2, x, y, r);
  grad.addColorStop(0, "#3a7bd5");
  grad.addColorStop(0.7, "#1e4b8f");
  grad.addColorStop(1, "#122c56");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  // simple "continent" blobs that rotate to show spin
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = "rgba(96, 200, 130, 0.55)";
  for (let i = 0; i < 5; i++) {
    const a = rotation + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a * 1.7) * r * 0.4, r * 0.28, r * 0.16, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // atmosphere rim
  ctx.strokeStyle = "rgba(120,180,255,0.5)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r + 2, 0, Math.PI * 2);
  ctx.stroke();
}

/* ---------------------------------------------------------------- */
/* 1. Newton's cannonball — why orbits work                          */
/* ---------------------------------------------------------------- */

function Cannonball() {
  const [speed, setSpeed] = useState(6.2); // km/s
  const stateRef = useRef<{ trail: { x: number; y: number }[]; px: number; py: number; vx: number; vy: number; alive: boolean; result: string }>({
    trail: [], px: 0, py: 0, vx: 0, vy: 0, alive: false, result: "",
  });
  const speedRef = useRef(speed);
  speedRef.current = speed;
  const [result, setResult] = useState("Press launch!");

  const R = 60; // px earth radius; scale: 6371 km = 60px
  const MU_PX = 9.5; // tuned gravitational parameter for nice visuals

  const launch = () => {
    const s = stateRef.current;
    s.px = 0;
    s.py = -(R + 8);
    // Circular velocity at the launch radius is sqrt(MU_PX) in px units;
    // 7.9 km/s maps to a circular orbit, so scale the slider accordingly.
    s.vx = (speedRef.current / 7.9) * Math.sqrt(MU_PX);
    s.vy = 0;
    s.trail = [];
    s.alive = true;
    s.result = "";
    setResult("Flying…");
  };

  const ref = useCanvasAnimation((ctx, t, w, h) => {
    const cx = w / 2, cy = h / 2;
    ctx.clearRect(0, 0, w, h);
    drawEarth(ctx, cx, cy, R, t * 0.15);
    // mountain + cannon
    ctx.fillStyle = "#8892a8";
    ctx.beginPath();
    ctx.moveTo(cx - 7, cy - R + 2);
    ctx.lineTo(cx, cy - R - 9);
    ctx.lineTo(cx + 7, cy - R + 2);
    ctx.fill();

    const s = stateRef.current;
    if (s.alive) {
      // sub-step integration
      for (let i = 0; i < 6; i++) {
        const r = Math.hypot(s.px, s.py);
        if (r <= R) {
          s.alive = false;
          s.result = "💥 Crashed — too slow to orbit. Add speed!";
          break;
        }
        if (r > Math.max(w, h)) {
          s.alive = false;
          s.result = "👋 Escaped Earth's gravity forever!";
          break;
        }
        const a = -MU_PX * (R + 8) / (r * r * r); // scaled μ
        s.vx += a * s.px * 0.35;
        s.vy += a * s.py * 0.35;
        s.px += s.vx * 0.35;
        s.py += s.vy * 0.35;
      }
      s.trail.push({ x: s.px, y: s.py });
      if (s.trail.length > 700) s.trail.shift();
      if (!s.alive) setResult(s.result);
      else if (s.trail.length === 650) {
        setResult("🛰️ It's orbiting! Falling around the Earth forever.");
      }
    }
    // trail
    ctx.strokeStyle = "rgba(94, 234, 212, 0.8)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    s.trail.forEach((p, i) => (i === 0 ? ctx.moveTo(cx + p.x, cy + p.y) : ctx.lineTo(cx + p.x, cy + p.y)));
    ctx.stroke();
    if (s.trail.length > 0) {
      const last = s.trail[s.trail.length - 1];
      ctx.fillStyle = "#5eead4";
      ctx.beginPath();
      ctx.arc(cx + last.x, cy + last.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  return (
    <div>
      <canvas ref={ref} className="w-full h-72 rounded-xl bg-black/40" aria-label="Newton's cannonball simulation" />
      <div className="flex items-center gap-3 mt-3 flex-wrap">
        <label className="text-sm text-muted flex items-center gap-2 flex-1 min-w-52">
          Launch speed
          <input
            type="range" min={3} max={12} step={0.1} value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            className="flex-1 accent-[var(--accent)]"
          />
          <span className="font-mono text-foreground w-20">{speed.toFixed(1)} km/s</span>
        </label>
        <button onClick={launch} className="px-4 py-2 rounded-xl bg-accent/20 text-accent font-medium text-sm hover:bg-accent/30">
          🔫 Launch
        </button>
      </div>
      <p className="text-sm mt-2 min-h-5 text-accent-2">{result}</p>
      <p className="text-xs text-muted mt-1">
        Try ~5 km/s (crashes), ~7.9 km/s (circular orbit), and 11+ km/s (escape velocity). This is Newton's original 1687 thought experiment!
      </p>
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* 2. Orbit types — LEO / MEO / GEO / Molniya                        */
/* ---------------------------------------------------------------- */

function OrbitTypes() {
  const ref = useCanvasAnimation((ctx, t, w, h) => {
    const cx = w / 2, cy = h / 2;
    ctx.clearRect(0, 0, w, h);
    const R = 26;
    const earthRot = t * 0.5; // rad/s
    drawEarth(ctx, cx, cy, R, earthRot);

    // Ground station marker on the equator edge (shows Earth's spin)
    const gx = cx + Math.cos(earthRot) * R;
    const gy = cy + Math.sin(earthRot) * R;
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.arc(gx, gy, 3, 0, Math.PI * 2);
    ctx.fill();

    const orbits = [
      { name: "LEO", r: R + 14, color: "#5eead4", periodRel: 1 },
      { name: "MEO (GPS)", r: R + 52, color: "#fbbf24", periodRel: Math.pow((R + 52) / (R + 14), 1.5) },
      { name: "GEO", r: R + 104, color: "#60a5fa", periodRel: Math.pow((R + 104) / (R + 14), 1.5) },
    ];
    // pick LEO angular speed so GEO matches earth rotation: earthRot rate = 0.5 rad/s → GEO ω = 0.5
    const geoRel = orbits[2].periodRel;
    const leoOmega = 0.5 * geoRel;

    for (const o of orbits) {
      ctx.strokeStyle = o.color + "44";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, o.r, 0, Math.PI * 2);
      ctx.stroke();
      const ang = (leoOmega / o.periodRel) * t;
      const sx = cx + Math.cos(ang) * o.r;
      const sy = cy + Math.sin(ang) * o.r;
      ctx.fillStyle = o.color;
      ctx.beginPath();
      ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = o.color;
      ctx.font = "11px var(--font-geist-mono), monospace";
      ctx.fillText(o.name, cx + o.r * 0.72, cy - o.r * 0.72);
    }

    // GEO sync line: connect ground marker to GEO satellite
    const geoAng = (leoOmega / geoRel) * t;
    ctx.strokeStyle = "rgba(96,165,250,0.35)";
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(cx + Math.cos(geoAng) * (R + 104), cy + Math.sin(geoAng) * (R + 104));
    ctx.stroke();
    ctx.setLineDash([]);
  });
  return <canvas ref={ref} className="w-full h-80 rounded-xl bg-black/40" aria-label="Animation of LEO, MEO and GEO orbits" />;
}

/* ---------------------------------------------------------------- */
/* 3. Polar / sun-synchronous coverage                               */
/* ---------------------------------------------------------------- */

function PolarCoverage() {
  const ref = useCanvasAnimation((ctx, t, w, h) => {
    const cx = w / 2, cy = h / 2;
    ctx.clearRect(0, 0, w, h);
    const R = 46;
    const spin = t * 0.35;
    drawEarth(ctx, cx, cy, R, spin);

    // painted coverage stripes (ground track history)
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.clip();
    for (let i = 0; i < 24; i++) {
      const phase = t * 1.6 - i * 0.55;
      if (phase < 0) continue;
      const lon = spin - phase * 0.22; // stripe drifts as earth turns
      const x = cx + Math.cos(lon) * R * 0.9;
      ctx.fillStyle = `rgba(94, 234, 212, ${Math.max(0, 0.35 - i * 0.014)})`;
      ctx.fillRect(x - 2.5, cy - R, 5, R * 2);
    }
    ctx.restore();

    // polar orbit ellipse (edge-on)
    ctx.strokeStyle = "rgba(94,234,212,0.5)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(cx, cy, R * 0.22, R + 16, 0, 0, Math.PI * 2);
    ctx.stroke();
    const ang = t * 1.6;
    ctx.fillStyle = "#5eead4";
    ctx.beginPath();
    ctx.arc(cx + Math.sin(ang) * R * 0.22, cy - Math.cos(ang) * (R + 16), 4, 0, Math.PI * 2);
    ctx.fill();
  });
  return <canvas ref={ref} className="w-full h-72 rounded-xl bg-black/40" aria-label="Polar orbit coverage animation" />;
}

/* ---------------------------------------------------------------- */
/* 4. Orbital decay                                                  */
/* ---------------------------------------------------------------- */

function Decay() {
  const ref = useCanvasAnimation((ctx, t, w, h) => {
    const cx = w / 2, cy = h / 2;
    ctx.clearRect(0, 0, w, h);
    const R = 40;
    drawEarth(ctx, cx, cy, R, t * 0.2);
    // faint atmosphere bands
    for (let i = 3; i >= 1; i--) {
      ctx.strokeStyle = `rgba(120,180,255,${0.08 * i})`;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(cx, cy, R + i * 7, 0, Math.PI * 2);
      ctx.stroke();
    }
    // spiral: radius shrinks over a repeating cycle, angular speed rises
    const cycle = 14;
    const p = (t % cycle) / cycle;
    const r0 = R + 68;
    const r = r0 - p * (r0 - R - 2);
    const ang = 2.2 * t * Math.pow(r0 / r, 1.5);
    const x = cx + Math.cos(ang) * r;
    const y = cy + Math.sin(ang) * r;

    // trail
    ctx.strokeStyle = "rgba(251, 146, 60, 0.5)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let k = 0; k < 60; k++) {
      const tk = t - k * 0.03;
      const pk = ((tk % cycle) + cycle) % cycle / cycle;
      const rk = r0 - pk * (r0 - R - 2);
      const ak = 2.2 * tk * Math.pow(r0 / rk, 1.5);
      const px = cx + Math.cos(ak) * rk;
      const py = cy + Math.sin(ak) * rk;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    const burning = r < R + 18;
    ctx.fillStyle = burning ? "#fb923c" : "#e6edf7";
    ctx.beginPath();
    ctx.arc(x, y, burning ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (burning) {
      ctx.fillStyle = "rgba(251,146,60,0.35)";
      ctx.beginPath();
      ctx.arc(x, y, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  return <canvas ref={ref} className="w-full h-72 rounded-xl bg-black/40" aria-label="Orbital decay spiral animation" />;
}

/* ---------------------------------------------------------------- */
/* Page                                                              */
/* ---------------------------------------------------------------- */

function Lesson({ title, emoji, children, viz }: { title: string; emoji: string; children: React.ReactNode; viz: React.ReactNode }) {
  return (
    <section className="glass glow rounded-2xl p-5 float-in">
      <h2 className="text-lg font-bold mb-3">
        <span aria-hidden className="mr-2">{emoji}</span>
        {title}
      </h2>
      <div className="grid lg:grid-cols-2 gap-5 items-start">
        <div className="text-sm text-foreground/85 space-y-2 leading-relaxed">{children}</div>
        <div>{viz}</div>
      </div>
    </section>
  );
}

export default function LearnPage() {
  return (
    <main className="min-h-screen pt-20 pb-12 px-4 max-w-5xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-bold">🎓 How Orbits Work</h1>
        <p className="text-muted text-sm mt-1">
          Interactive visualizations of the physics that keeps 10,000 satellites flying. No equations required (unless you want them).
        </p>
      </div>

      <Lesson title="Gravity & Newton's Cannonball" emoji="🍎" viz={<Cannonball />}>
        <p>
          <strong>An orbit is just falling — with style.</strong> Imagine a cannon on a very tall mountain. Fire slowly, and the ball
          lands nearby. Fire faster, and it lands farther, because Earth's surface curves away underneath it.
        </p>
        <p>
          Fire at <strong>7.9 km/s</strong> and something magical happens: the ball falls toward Earth exactly as fast as the ground
          curves away. It never lands. That's an orbit — continuous free fall around the planet.
        </p>
        <p>
          Push past <strong>11.2 km/s (escape velocity)</strong> and gravity can never bring it back. That's the speed missions to the
          Moon and Mars must reach.
        </p>
        <p className="text-muted text-xs">
          This is also why astronauts float: they and their station are falling together. Gravity up there is still ~90% as strong as on the ground!
        </p>
      </Lesson>

      <Lesson title="LEO, MEO & Geostationary Orbits" emoji="🎯" viz={<OrbitTypes />}>
        <p>
          <strong>Higher orbits are slower orbits.</strong> Close to Earth (LEO, ~400 km) a lap takes 90 minutes. GPS satellites at
          20,200 km take 12 hours. And at exactly <strong>35,786 km</strong>, one lap takes 24 hours — the same time Earth takes to spin.
        </p>
        <p>
          Watch the yellow ground marker 🟡 and the blue GEO satellite: they stay locked together. From the ground, a geostationary
          satellite appears frozen in the sky — which is why TV dishes never move, and why weather satellites there can stare at the
          same hurricane all day.
        </p>
        <p>
          Each job picks its altitude: <strong>LEO</strong> for detail and low lag (ISS, Starlink, spy sats), <strong>MEO</strong> for
          navigation coverage (GPS), <strong>GEO</strong> for hovering (weather, TV).
        </p>
      </Lesson>

      <Lesson title="Polar & Sun-Synchronous Orbits" emoji="🧭" viz={<PolarCoverage />}>
        <p>
          <strong>Fly over the poles, and the whole world comes to you.</strong> A polar satellite loops north-south while Earth spins
          east underneath. Every orbit sweeps a new stripe — like peeling an orange in one long spiral. Within a day or two, one
          satellite has seen every place on the planet.
        </p>
        <p>
          The clever upgrade is the <strong>sun-synchronous orbit</strong>: tilted ~98°, it uses Earth's equatorial bulge to slowly turn
          its orbit plane exactly 360° per year. Result: the satellite always crosses overhead at the same local time — say 10:30 am —
          so shadows match in every photo, and images taken years apart can be compared pixel by pixel.
        </p>
        <p className="text-muted text-xs">Nearly every Earth-imaging satellite (Landsat, Sentinel, Planet) flies this orbit.</p>
      </Lesson>

      <Lesson title="Orbital Decay & Reentry" emoji="☄️" viz={<Decay />}>
        <p>
          <strong>Space isn't perfectly empty.</strong> Below ~600 km, whisper-thin air brushes against satellites. Each lap steals a
          little speed, lowering the orbit — and lower means <em>more</em> air, so the decay accelerates into a spiral.
        </p>
        <p>
          The finale: at ~100 km the satellite slams into thick atmosphere at 28,000 km/h and burns up like a meteor. The ISS loses
          about 2 km of altitude per month and needs regular engine boosts to stay up.
        </p>
        <p>
          Modern rules turn this bug into a feature: satellites must deorbit within 5 years of retirement, so LEO cleans itself.
          Starlink satellites are even designed to burn up completely.
        </p>
      </Lesson>

      <section className="glass glow rounded-2xl p-5">
        <h2 className="text-lg font-bold mb-3"><span aria-hidden className="mr-2">🚀</span>From Launchpad to Orbit</h2>
        <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
          {[
            { e: "🛫", t: "Liftoff", d: "The rocket climbs vertically to punch through the thick lower atmosphere as quickly as possible." },
            { e: "↪️", t: "Gravity turn", d: "It pitches over — the real goal isn't going up, it's going sideways at 7.8 km/s." },
            { e: "🪂", t: "Staging", d: "Empty tanks are dead weight. Dropping spent stages lets the remaining engines push less mass." },
            { e: "🛰️", t: "Deployment", d: "In orbit, the payload springs free, unfolds solar arrays, and phones home. Constellations then raise themselves with ion thrusters." },
          ].map((s) => (
            <li key={s.t} className="rounded-xl bg-white/5 p-3">
              <div className="text-2xl" aria-hidden>{s.e}</div>
              <div className="font-semibold mt-1">{s.t}</div>
              <div className="text-muted text-xs mt-1">{s.d}</div>
            </li>
          ))}
        </ol>
        <p className="text-xs text-muted mt-3">
          Fun fact: reaching orbit takes ~9.4 km/s of total velocity change — over 90% of a rocket's mass at liftoff is propellant.
        </p>
      </section>
    </main>
  );
}
