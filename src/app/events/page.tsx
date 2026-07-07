"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";

interface SpaceEvent {
  kind: "launch" | "reentry" | "meteor-shower" | "solar" | "close-approach";
  title: string;
  date: string;
  description: string;
  location?: string;
  sample?: boolean;
}

const KIND_META: Record<SpaceEvent["kind"], { emoji: string; label: string; color: string }> = {
  launch: { emoji: "🚀", label: "Launch", color: "#60a5fa" },
  reentry: { emoji: "☄️", label: "Reentry", color: "#fb923c" },
  "meteor-shower": { emoji: "🌠", label: "Meteor shower", color: "#a78bfa" },
  solar: { emoji: "☀️", label: "Solar activity", color: "#fbbf24" },
  "close-approach": { emoji: "⚠️", label: "Close approach", color: "#f87171" },
};

function countdown(date: string): string {
  const ms = new Date(date).getTime() - Date.now();
  if (ms < 0) return "now";
  const d = Math.floor(ms / 86400e3);
  const h = Math.floor((ms % 86400e3) / 3600e3);
  const m = Math.floor((ms % 3600e3) / 60e3);
  if (d > 0) return `T−${d}d ${h}h`;
  if (h > 0) return `T−${h}h ${m}m`;
  return `T−${m}m`;
}

export default function EventsPage() {
  const [events, setEvents] = useState<SpaceEvent[] | null>(null);
  const [source, setSource] = useState<"live" | "sample">("sample");
  const [, forceTick] = useState(0);

  useEffect(() => {
    fetch("/api/events")
      .then((r) => r.json())
      .then((d) => {
        setEvents(d.events);
        setSource(d.source);
      })
      .catch(() => setEvents([]));
    const id = setInterval(() => forceTick((t) => t + 1), 30000); // refresh countdowns
    return () => clearInterval(id);
  }, []);

  return (
    <main className="min-h-screen pt-20 pb-12 px-4 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold">🚀 Space Events</h1>
      <p className="text-muted text-sm mt-1">
        Upcoming launches, reentries, meteor showers, and space weather.
        {source === "sample" && " Launch data is illustrative — live feeds reconnect automatically when the network allows."}
      </p>

      <div className="mt-5 space-y-3">
        {events === null &&
          [...Array(5)].map((_, i) => <div key={i} className="glass rounded-2xl h-24 animate-pulse" />)}
        {events?.length === 0 && <p className="text-muted">No events available right now.</p>}
        {events?.map((e, i) => {
          const meta = KIND_META[e.kind];
          return (
            <motion.article
              key={i}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className="glass glow rounded-2xl p-4 flex gap-3.5"
            >
              <div
                className="h-11 w-11 shrink-0 rounded-xl flex items-center justify-center text-xl"
                style={{ background: `${meta.color}22` }}
                aria-hidden
              >
                {meta.emoji}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2 flex-wrap">
                  <h2 className="font-semibold text-sm">{e.title}</h2>
                  <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded" style={{ background: `${meta.color}22`, color: meta.color }}>
                    {meta.label}{e.sample ? " · example" : ""}
                  </span>
                  <span className="ml-auto font-mono text-xs text-accent-2">{countdown(e.date)}</span>
                </div>
                <div className="text-xs text-muted mt-0.5">
                  {new Date(e.date).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                  {e.location ? ` · ${e.location}` : ""}
                </div>
                <p className="text-sm text-foreground/85 mt-1.5">{e.description}</p>
              </div>
            </motion.article>
          );
        })}
      </div>

      <section className="glass rounded-2xl p-4 mt-6 text-sm text-foreground/85">
        <h2 className="font-semibold mb-1">🛰️ Want to see a satellite tonight?</h2>
        <p>
          Open the <strong>Sky Finder</strong> on the tracker page — it lists what's above your location right now and predicts the
          next visible ISS passes for the next 24 hours.
        </p>
      </section>
    </main>
  );
}
