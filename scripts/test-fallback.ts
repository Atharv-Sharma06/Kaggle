/** Sanity check: every generated fallback TLE must parse and propagate. */
import { generateFallbackSatellites } from "../src/lib/fallback";
import { makeSatrec, liveState, orbitPathEci, lookAnglesFrom, predictPasses } from "../src/lib/orbit";

const sats = generateFallbackSatellites();
console.log(`generated ${sats.length} satellites`);

let ok = 0;
const failures: string[] = [];
const byCat: Record<string, number> = {};
const now = new Date();

for (const s of sats) {
  const rec = makeSatrec(s.tle1, s.tle2);
  if (!rec) {
    failures.push(`${s.name}: twoline2satrec failed\n  ${s.tle1}\n  ${s.tle2}`);
    continue;
  }
  const st = liveState(rec, now);
  if (!st || !Number.isFinite(st.altitudeKm) || st.altitudeKm < 100 || st.altitudeKm > 500000) {
    failures.push(`${s.name}: bad state alt=${st?.altitudeKm}\n  ${s.tle1}\n  ${s.tle2}`);
    continue;
  }
  ok++;
  byCat[s.category] = (byCat[s.category] ?? 0) + 1;
}

console.log(`ok: ${ok}, failed: ${failures.length}`);
console.log("by category:", byCat);
for (const f of failures.slice(0, 5)) console.log("FAIL", f);

// Spot-check the ISS entry.
const iss = sats.find((s) => s.noradId === 25544)!;
const rec = makeSatrec(iss.tle1, iss.tle2)!;
const st = liveState(rec, now)!;
console.log("ISS:", {
  alt: st.altitudeKm.toFixed(0),
  speed: st.speedKmS.toFixed(2),
  inc: st.inclinationDeg.toFixed(2),
  period: st.periodMin.toFixed(1),
  lat: st.latitude.toFixed(1),
  lon: st.longitude.toFixed(1),
});
console.log("ISS orbit path points:", orbitPathEci(rec, now, 90).length);
console.log("look from NYC:", lookAnglesFrom(rec, now, { latDeg: 40.7, lonDeg: -74 }));
const passes = predictPasses(rec, { latDeg: 40.7, lonDeg: -74 }, 24);
console.log(`ISS passes over NYC next 24h: ${passes.length}`, passes[0]);

// GEO check: a GOES satellite should sit near-stationary at ~35786 km.
const goes = sats.find((s) => s.noradId === 41866)!;
const grec = makeSatrec(goes.tle1, goes.tle2)!;
const gst = liveState(grec, now)!;
const gst2 = liveState(grec, new Date(now.getTime() + 3600e3))!;
console.log("GOES-16 alt:", gst.altitudeKm.toFixed(0), "lon drift over 1h:", (gst2.longitude - gst.longitude).toFixed(3), "deg");

if (failures.length > 0) process.exit(1);
