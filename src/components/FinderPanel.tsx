"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { compass, lookAnglesFrom, makeSatrec, predictPasses, type PassPrediction } from "@/lib/orbit";
import { CATEGORY_META } from "@/lib/tle";
import type { SatelliteEntry } from "@/lib/types";

interface Overhead {
  sat: SatelliteEntry;
  elevationDeg: number;
  azimuthDeg: number;
  rangeKm: number;
}

export default function FinderPanel({
  satellites,
  onSelect,
}: {
  satellites: SatelliteEntry[];
  onSelect: (noradId: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<"idle" | "locating" | "computing" | "ready" | "denied">("idle");
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [overhead, setOverhead] = useState<Overhead[]>([]);
  const [passes, setPasses] = useState<PassPrediction[]>([]);
  const [notifyArmed, setNotifyArmed] = useState(false);

  const iss = useMemo(() => satellites.find((s) => s.noradId === 25544), [satellites]);

  const locate = () => {
    if (!navigator.geolocation) {
      setStatus("denied");
      return;
    }
    setStatus("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        setCoords({ lat, lon });
        setStatus("computing");
        // Defer the heavy scan so the UI can paint first.
        setTimeout(() => {
          const observer = { latDeg: lat, lonDeg: lon };
          const now = new Date();
          const found: Overhead[] = [];
          for (const sat of satellites) {
            const rec = makeSatrec(sat.tle1, sat.tle2);
            if (!rec) continue;
            const la = lookAnglesFrom(rec, now, observer);
            if (la && la.elevationDeg > 20) {
              found.push({ sat, elevationDeg: la.elevationDeg, azimuthDeg: la.azimuthDeg, rangeKm: la.rangeKm });
            }
          }
          found.sort((a, b) => b.elevationDeg - a.elevationDeg);
          setOverhead(found.slice(0, 15));
          if (iss) {
            const rec = makeSatrec(iss.tle1, iss.tle2);
            if (rec) setPasses(predictPasses(rec, observer, 24, 10, 30).slice(0, 4));
          }
          setStatus("ready");
        }, 30);
      },
      () => setStatus("denied"),
      { timeout: 12000, maximumAge: 300000 }
    );
  };

  const armNotification = async () => {
    if (!("Notification" in window) || passes.length === 0) return;
    const perm = await Notification.requestPermission();
    if (perm !== "granted") return;
    const next = passes[0];
    const delay = next.start.getTime() - Date.now() - 5 * 60000;
    setNotifyArmed(true);
    setTimeout(() => {
      new Notification("🛰️ ISS pass in ~5 minutes!", {
        body: `Look ${compass(0)}-ish — max elevation ${next.maxElevationDeg.toFixed(0)}° at ${next.maxElevationTime.toLocaleTimeString()}. (Keep this tab open.)`,
      });
    }, Math.max(delay, 3000));
  };

  return (
    <>
      <button
        onClick={() => {
          setOpen((o) => !o);
          if (!open && status === "idle") locate();
        }}
        className="fixed bottom-5 left-5 z-40 h-14 px-5 rounded-full glass glow flex items-center gap-2 font-semibold text-accent-2"
        aria-label="Find satellites over your location"
      >
        <span className="text-xl" aria-hidden>📍</span> Sky Finder
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: "spring", damping: 26, stiffness: 280 }}
            className="fixed bottom-22 left-5 z-40 w-[min(400px,calc(100vw-2.5rem))] max-h-[70vh] glass-strong glow rounded-2xl flex flex-col overflow-hidden"
            role="dialog"
            aria-label="Satellites overhead"
          >
            <div className="p-3 border-b border-white/10 flex items-center">
              <span className="font-semibold text-sm">📍 What's above me right now?</span>
              <button onClick={() => setOpen(false)} className="ml-auto h-7 w-7 rounded-full hover:bg-white/10" aria-label="Close finder">✕</button>
            </div>
            <div className="flex-1 overflow-y-auto scrollbar-thin p-3 space-y-3">
              {status === "locating" && <p className="text-sm text-muted">Getting your location…</p>}
              {status === "computing" && <p className="text-sm text-muted">Scanning {satellites.length.toLocaleString()} satellites above your horizon…</p>}
              {status === "denied" && (
                <p className="text-sm text-muted">
                  Location unavailable. Allow location access (or check browser settings) and{" "}
                  <button onClick={locate} className="text-accent underline">try again</button>.
                </p>
              )}
              {status === "ready" && coords && (
                <>
                  <p className="text-xs text-muted">
                    Observer at {coords.lat.toFixed(2)}°, {coords.lon.toFixed(2)}° · satellites above 20° elevation:
                  </p>
                  {overhead.length === 0 && <p className="text-sm text-muted">Nothing high overhead this second — try again in a minute!</p>}
                  <ul className="space-y-1.5">
                    {overhead.map((o) => (
                      <li key={o.sat.noradId}>
                        <button
                          onClick={() => onSelect(o.sat.noradId)}
                          className="w-full text-left rounded-xl bg-white/5 hover:bg-white/10 px-3 py-2 transition-colors"
                        >
                          <div className="flex items-center gap-2">
                            <span className="h-2 w-2 rounded-full shrink-0" style={{ background: CATEGORY_META[o.sat.category].color }} />
                            <span className="text-sm font-medium truncate">{o.sat.name}</span>
                          </div>
                          <div className="text-xs text-muted mt-0.5">
                            {o.elevationDeg.toFixed(0)}° up · {compass(o.azimuthDeg)} · {o.rangeKm.toFixed(0)} km away
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>

                  {passes.length > 0 && (
                    <section aria-label="Upcoming ISS passes">
                      <h3 className="text-sm font-semibold mt-2 mb-1.5">🛰️ Next ISS passes (24 h)</h3>
                      <ul className="space-y-1.5">
                        {passes.map((p, i) => (
                          <li key={i} className="rounded-xl bg-accent-2/10 px-3 py-2 text-sm">
                            <span className="font-mono">{p.start.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                            {" – "}
                            <span className="font-mono">{p.end.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                            <span className="text-muted"> · max {p.maxElevationDeg.toFixed(0)}° above horizon</span>
                          </li>
                        ))}
                      </ul>
                      <button
                        onClick={armNotification}
                        disabled={notifyArmed}
                        className="mt-2 w-full text-sm rounded-xl bg-accent-2/20 text-accent-2 py-2 font-medium disabled:opacity-50"
                      >
                        {notifyArmed ? "✓ You'll be notified before the next pass" : "🔔 Notify me before the next pass"}
                      </button>
                      <p className="text-[10px] text-muted mt-1">
                        Passes above 40° in the hour after sunset are the easiest to spot with the naked eye.
                      </p>
                    </section>
                  )}
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
