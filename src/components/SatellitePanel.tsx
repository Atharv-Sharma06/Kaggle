"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import Markdown from "./Markdown";
import { catalogFor } from "@/lib/catalog";
import { liveState, makeSatrec } from "@/lib/orbit";
import { CATEGORY_META } from "@/lib/tle";
import { useFavorites, useLocalStorage } from "@/lib/store";
import type { Audience, LiveState, SatelliteEntry } from "@/lib/types";

const AUDIENCES: { id: Audience; label: string }[] = [
  { id: "child", label: "Kid" },
  { id: "middle", label: "Middle school" },
  { id: "high", label: "High school" },
  { id: "college", label: "Advanced" },
];

function fmt(n: number | undefined, digits = 0, unit = ""): string {
  if (n == null || !Number.isFinite(n)) return "—";
  return n.toLocaleString(undefined, { maximumFractionDigits: digits }) + unit;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white/5 px-3 py-2">
      <div className="text-[10px] uppercase tracking-wider text-muted">{label}</div>
      <div className="text-sm font-semibold font-mono">{value}</div>
    </div>
  );
}

export default function SatellitePanel({
  sat,
  onClose,
}: {
  sat: SatelliteEntry;
  onClose: () => void;
}) {
  const [live, setLive] = useState<LiveState | null>(null);
  const [audience, setAudience] = useLocalStorage<Audience>("orbitai:audience", "middle");
  const [explanation, setExplanation] = useState<string | null>(null);
  const [aiSource, setAiSource] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [favorites, setFavorites] = useFavorites();
  const abortRef = useRef<AbortController | null>(null);

  const info = catalogFor(sat.noradId);
  const meta = CATEGORY_META[sat.category];
  const isFav = favorites.includes(sat.noradId);
  const rec = useMemo(() => makeSatrec(sat.tle1, sat.tle2), [sat]);

  // 1 Hz live telemetry
  useEffect(() => {
    if (!rec) return;
    const tick = () => setLive(liveState(rec, new Date()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [rec]);

  // AI explanation — refetch when satellite or audience changes
  useEffect(() => {
    setLoading(true);
    setExplanation(null);
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const snapshot = rec ? liveState(rec, new Date()) : null;
    fetch("/api/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: ctrl.signal,
      body: JSON.stringify({
        mode: "explain",
        audience,
        satellite: {
          name: sat.name,
          noradId: sat.noradId,
          category: sat.category,
          country: sat.country,
          operator: sat.operator,
          launchDate: sat.launchDate,
          altitudeKm: snapshot?.altitudeKm,
          inclinationDeg: snapshot?.inclinationDeg,
          periodMin: snapshot?.periodMin,
          speedKmS: snapshot?.speedKmS,
        },
      }),
    })
      .then((r) => r.json())
      .then((d) => {
        setExplanation(d.text);
        setAiSource(d.source);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setExplanation("Could not load an explanation right now.");
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sat.noradId, audience]);

  // Stop any speech when the panel changes/unmounts
  useEffect(() => () => window.speechSynthesis?.cancel(), [sat.noradId]);

  const speak = () => {
    const synth = window.speechSynthesis;
    if (!synth) return;
    if (speaking) {
      synth.cancel();
      setSpeaking(false);
      return;
    }
    if (!explanation) return;
    const plain = explanation.replace(/[#*`_>-]/g, "").replace(/\s+/g, " ");
    const utter = new SpeechSynthesisUtterance(plain);
    utter.rate = 1.02;
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    synth.cancel();
    synth.speak(utter);
    setSpeaking(true);
  };

  const now = Date.now();
  const milestones = info?.milestones ?? [];
  const launch = sat.launchDate ?? info?.launchDate;
  const ageYears = launch ? (now - new Date(launch).getTime()) / (365.25 * 86400e3) : null;

  return (
    <motion.aside
      initial={{ x: 420, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 420, opacity: 0 }}
      transition={{ type: "spring", damping: 26, stiffness: 260 }}
      className="fixed right-3 top-16 bottom-3 w-[min(400px,calc(100vw-1.5rem))] z-30 glass glow rounded-2xl flex flex-col overflow-hidden"
      aria-label={`Details for ${sat.name}`}
    >
      {/* Header */}
      <div className="p-4 pb-3 border-b border-white/10">
        <div className="flex items-start gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full shrink-0"
                style={{ background: meta.color }}
              />
              <h2 className="font-bold text-lg leading-tight truncate">{sat.name}</h2>
            </div>
            <div className="text-xs text-muted mt-0.5">
              {meta.emoji} {meta.label} · NORAD {sat.noradId}
              {sat.operator ? ` · ${sat.operator}` : ""}
            </div>
          </div>
          <div className="ml-auto flex items-center gap-1 shrink-0">
            <button
              onClick={() => setFavorites((f) => (isFav ? f.filter((x) => x !== sat.noradId) : [...f, sat.noradId]))}
              className="h-8 w-8 rounded-full hover:bg-white/10 transition-colors"
              aria-label={isFav ? "Remove from favorites" : "Save to favorites"}
              title={isFav ? "Unfavorite" : "Favorite"}
            >
              {isFav ? "⭐" : "☆"}
            </button>
            <button
              onClick={onClose}
              className="h-8 w-8 rounded-full hover:bg-white/10 transition-colors"
              aria-label="Close panel"
            >
              ✕
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-thin p-4 space-y-4">
        {/* Live telemetry */}
        <section aria-label="Live orbital data">
          <div className="flex items-center gap-2 text-xs text-muted mb-2">
            <span className="pulse-dot inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
            LIVE ORBIT DATA
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Altitude" value={fmt(live?.altitudeKm, 0, " km")} />
            <Stat label="Speed" value={fmt(live?.speedKmS, 2, " km/s")} />
            <Stat label="Latitude" value={fmt(live?.latitude, 2, "°")} />
            <Stat label="Longitude" value={fmt(live?.longitude, 2, "°")} />
            <Stat label="Inclination" value={fmt(live?.inclinationDeg, 1, "°")} />
            <Stat label="Period" value={fmt(live?.periodMin, 0, " min")} />
            <Stat label="Apogee" value={fmt(live?.apogeeKm, 0, " km")} />
            <Stat label="Perigee" value={fmt(live?.perigeeKm, 0, " km")} />
          </div>
          <div className="text-xs text-muted mt-2 flex flex-wrap gap-x-4 gap-y-0.5">
            {launch && <span>🚀 Launched {new Date(launch).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}</span>}
            {ageYears != null && <span>⏳ {ageYears.toFixed(1)} years in orbit</span>}
            {sat.country && <span>🌐 {sat.country}</span>}
          </div>
        </section>

        {/* AI explainer */}
        <section aria-label="AI explanation" className="rounded-2xl bg-white/5 p-3">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-sm font-semibold">🤖 AI Explainer</span>
            <button
              onClick={speak}
              className={`ml-auto text-xs px-2 py-1 rounded-full transition-colors ${speaking ? "bg-accent/30 text-accent" : "bg-white/10 hover:bg-white/20"}`}
              aria-label={speaking ? "Stop reading aloud" : "Read explanation aloud"}
            >
              {speaking ? "⏹ Stop" : "🔊 Listen"}
            </button>
          </div>
          <div className="flex gap-1 mb-3 flex-wrap" role="tablist" aria-label="Explanation level">
            {AUDIENCES.map((a) => (
              <button
                key={a.id}
                role="tab"
                aria-selected={audience === a.id}
                onClick={() => setAudience(a.id)}
                className={`text-xs px-2.5 py-1 rounded-full transition-colors ${
                  audience === a.id ? "bg-accent/25 text-accent font-medium" : "bg-white/8 text-muted hover:text-foreground"
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>
          {loading ? (
            <div className="space-y-2 animate-pulse" aria-label="Loading explanation">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-3 rounded bg-white/10" style={{ width: `${90 - i * 12}%` }} />
              ))}
            </div>
          ) : explanation ? (
            <>
              <Markdown text={explanation} />
              <div className="text-[10px] text-muted mt-2">
                {aiSource === "local"
                  ? "Generated from OrbitAI's built-in knowledge base (add an ANTHROPIC_API_KEY for free-form AI)"
                  : `Generated by ${aiSource === "anthropic" ? "Claude" : "GPT"} · verify important facts`}
              </div>
            </>
          ) : null}
        </section>

        {/* Timeline */}
        {(milestones.length > 0 || launch) && (
          <section aria-label="Mission timeline">
            <h3 className="text-sm font-semibold mb-2">🗓️ Mission timeline</h3>
            <ol className="relative border-l border-white/15 ml-1.5 space-y-3">
              {(milestones.length > 0
                ? milestones
                : [{ date: launch!, label: "Launched into orbit" }]
              ).map((m, i) => {
                const future = new Date(m.date).getTime() > now;
                return (
                  <li key={i} className="ml-4">
                    <span
                      className={`absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full ${future ? "bg-white/20 border border-white/40" : "bg-accent"}`}
                    />
                    <div className="text-xs text-muted font-mono">
                      {new Date(m.date).toLocaleDateString(undefined, { year: "numeric", month: "short" })}
                      {future && " · planned"}
                    </div>
                    <div className="text-sm">{m.label}</div>
                  </li>
                );
              })}
              <li className="ml-4">
                <span className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full bg-emerald-400 pulse-dot" />
                <div className="text-xs text-muted font-mono">Now</div>
                <div className="text-sm">
                  {info?.status === "inactive" ? "Inactive — still in orbit" : info?.status === "decayed" ? "Reentered" : "Operating in orbit"}
                  {info?.expectedRetirement ? ` · retirement ~${info.expectedRetirement}` : ""}
                </div>
              </li>
            </ol>
          </section>
        )}

        {/* Fun facts */}
        {info && info.funFacts.length > 0 && (
          <section aria-label="Fun facts" className="rounded-2xl bg-gradient-to-br from-accent/10 to-accent-2/10 p-3">
            <h3 className="text-sm font-semibold mb-2">✨ Fun facts</h3>
            <ul className="space-y-2">
              {info.funFacts.map((f, i) => (
                <li key={i} className="text-sm flex gap-2">
                  <span aria-hidden>🛰️</span>
                  <span className="text-foreground/90">{f}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Sensors + similar */}
        {info?.sensors && (
          <section aria-label="Onboard equipment">
            <h3 className="text-sm font-semibold mb-1.5">🔧 Onboard equipment</h3>
            <div className="flex flex-wrap gap-1.5">
              {info.sensors.map((s) => (
                <span key={s} className="text-xs px-2 py-1 rounded-full bg-white/8">{s}</span>
              ))}
            </div>
          </section>
        )}
        {info?.similar && info.similar.length > 0 && (
          <section aria-label="Similar satellites">
            <h3 className="text-sm font-semibold mb-1.5">🔭 Similar satellites</h3>
            <div className="text-sm text-muted">{info.similar.join(" · ")}</div>
          </section>
        )}

        <Link
          href={`/compare?a=${sat.noradId}`}
          className="block text-center rounded-xl bg-accent/20 text-accent font-medium py-2.5 hover:bg-accent/30 transition-colors"
        >
          ⚖️ Compare with another satellite
        </Link>
      </div>
    </motion.aside>
  );
}
