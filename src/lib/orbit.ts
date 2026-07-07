import * as satellite from "satellite.js";
import type { LiveState } from "./types";

export type SatRec = satellite.SatRec;

const EARTH_RADIUS_KM = 6371;

export function makeSatrec(tle1: string, tle2: string): SatRec | null {
  try {
    const rec = satellite.twoline2satrec(tle1, tle2);
    if (!rec || rec.error !== 0) return null;
    return rec;
  } catch {
    return null;
  }
}

export interface EciSample {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

export function propagateEci(rec: SatRec, date: Date): EciSample | null {
  try {
    const pv = satellite.propagate(rec, date);
    if (!pv || typeof pv.position !== "object" || typeof pv.velocity !== "object") return null;
    const p = pv.position as satellite.EciVec3<number>;
    const v = pv.velocity as satellite.EciVec3<number>;
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) return null;
    return { x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z };
  } catch {
    return null;
  }
}

export function gmstAt(date: Date): number {
  return satellite.gstime(date);
}

/** Full live state (geodetic position, speed, orbit shape) for the info panel. */
export function liveState(rec: SatRec, date: Date): LiveState | null {
  const s = propagateEci(rec, date);
  if (!s) return null;
  const gmst = gmstAt(date);
  const geo = satellite.eciToGeodetic({ x: s.x, y: s.y, z: s.z }, gmst);
  const speed = Math.sqrt(s.vx * s.vx + s.vy * s.vy + s.vz * s.vz);

  // Orbit shape from the parsed elements (rec.no = mean motion in rad/min).
  const periodMin = (2 * Math.PI) / rec.no;
  const nRadS = rec.no / 60;
  const aKm = Math.cbrt(398600.4418 / (nRadS * nRadS)); // semi-major axis via Kepler's third law
  const apogeeKm = aKm * (1 + rec.ecco) - 6378.135;
  const perigeeKm = aKm * (1 - rec.ecco) - 6378.135;

  return {
    latitude: satellite.degreesLat(geo.latitude),
    longitude: satellite.degreesLong(geo.longitude),
    altitudeKm: geo.height,
    speedKmS: speed,
    inclinationDeg: (rec.inclo * 180) / Math.PI,
    periodMin,
    apogeeKm,
    perigeeKm,
  };
}

/** Sample one full orbit (ECI, km) centred on `date` — used to draw the orbit path. */
export function orbitPathEci(rec: SatRec, date: Date, segments = 180): { x: number; y: number; z: number }[] {
  const periodMin = (2 * Math.PI) / rec.no;
  const pts: { x: number; y: number; z: number }[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = new Date(date.getTime() + ((i / segments) - 0.5) * periodMin * 60000);
    const s = propagateEci(rec, t);
    if (s) pts.push({ x: s.x, y: s.y, z: s.z });
  }
  return pts;
}

export interface LookAngles {
  azimuthDeg: number;
  elevationDeg: number;
  rangeKm: number;
}

export function lookAnglesFrom(
  rec: SatRec,
  date: Date,
  observer: { latDeg: number; lonDeg: number; altKm?: number }
): LookAngles | null {
  const s = propagateEci(rec, date);
  if (!s) return null;
  const gmst = gmstAt(date);
  const ecf = satellite.eciToEcf({ x: s.x, y: s.y, z: s.z }, gmst);
  const gd = {
    latitude: satellite.degreesToRadians(observer.latDeg),
    longitude: satellite.degreesToRadians(observer.lonDeg),
    height: observer.altKm ?? 0,
  };
  const la = satellite.ecfToLookAngles(gd, ecf);
  return {
    azimuthDeg: (la.azimuth * 180) / Math.PI,
    elevationDeg: (la.elevation * 180) / Math.PI,
    rangeKm: la.rangeSat,
  };
}

export interface PassPrediction {
  start: Date;
  end: Date;
  maxElevationDeg: number;
  maxElevationTime: Date;
}

/** Scan the next `hours` for passes above `minElevation` degrees. */
export function predictPasses(
  rec: SatRec,
  observer: { latDeg: number; lonDeg: number },
  hours = 24,
  minElevationDeg = 10,
  stepSec = 30
): PassPrediction[] {
  const passes: PassPrediction[] = [];
  const start = new Date();
  let inPass = false;
  let passStart = start;
  let maxEl = -90;
  let maxElTime = start;

  const steps = Math.floor((hours * 3600) / stepSec);
  for (let i = 0; i <= steps; i++) {
    const t = new Date(start.getTime() + i * stepSec * 1000);
    const la = lookAnglesFrom(rec, t, observer);
    const el = la ? la.elevationDeg : -90;
    if (el >= minElevationDeg) {
      if (!inPass) {
        inPass = true;
        passStart = t;
        maxEl = el;
        maxElTime = t;
      } else if (el > maxEl) {
        maxEl = el;
        maxElTime = t;
      }
    } else if (inPass) {
      inPass = false;
      passes.push({ start: passStart, end: t, maxElevationDeg: maxEl, maxElevationTime: maxElTime });
      if (passes.length >= 8) break;
    }
  }
  return passes;
}

/** Compass direction from azimuth degrees. */
export function compass(azDeg: number): string {
  const dirs = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  return dirs[Math.round((((azDeg % 360) + 360) % 360) / 22.5) % 16];
}

export { EARTH_RADIUS_KM };
