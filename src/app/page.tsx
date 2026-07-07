"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "framer-motion";
import SatellitePanel from "@/components/SatellitePanel";
import AskAI from "@/components/AskAI";
import FinderPanel from "@/components/FinderPanel";
import { CATEGORY_META } from "@/lib/tle";
import { useFavorites } from "@/lib/store";
import type { SatCategory, SatelliteEntry } from "@/lib/types";

const Globe = dynamic(() => import("@/components/Globe"), { ssr: false });

const ALL_CATS = Object.keys(CATEGORY_META) as SatCategory[];

function matches(sat: SatelliteEntry, q: string): boolean {
  return (
    sat.name.toLowerCase().includes(q) ||
    String(sat.noradId) === q ||
    (sat.operator?.toLowerCase().includes(q) ?? false) ||
    (sat.country?.toLowerCase().includes(q) ?? false) ||
    (sat.launchDate?.startsWith(q) ?? false)
  );
}

export default function TrackerPage() {
  const [sats, setSats] = useState<SatelliteEntry[]>([]);
  const [source, setSource] = useState<"celestrak" | "fallback" | null>(null);
  const [error, setError] = useState(false);
  const [search, setSearch] = useState("");
  const [searchFocus, setSearchFocus] = useState(false);
  const [activeCats, setActiveCats] = useState<Set<SatCategory>>(new Set(ALL_CATS));
  const [favsOnly, setFavsOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [hover, setHover] = useState<{ name: string; x: number; y: number } | null>(null);
  const [favorites] = useFavorites();
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/tles")
      .then((r) => r.json())
      .then((d) => {
        setSats(d.satellites);
        setSource(d.source);
      })
      .catch(() => setError(true));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedId(null);
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const q = search.trim().toLowerCase();

  const visibleMask = useMemo(() => {
    const favSet = new Set(favorites);
    return sats.map(
      (s) =>
        activeCats.has(s.category) &&
        (!favsOnly || favSet.has(s.noradId)) &&
        (q === "" || matches(s, q))
    );
  }, [sats, activeCats, q, favsOnly, favorites]);

  const visibleCount = useMemo(() => visibleMask.reduce((a, v) => a + (v ? 1 : 0), 0), [visibleMask]);

  const searchResults = useMemo(() => {
    if (q === "") return [];
    const out: SatelliteEntry[] = [];
    for (const s of sats) {
      if (matches(s, q)) {
        out.push(s);
        if (out.length >= 8) break;
      }
    }
    return out;
  }, [q, sats]);

  const counts = useMemo(() => {
    const c = new Map<SatCategory, number>();
    for (const s of sats) c.set(s.category, (c.get(s.category) ?? 0) + 1);
    return c;
  }, [sats]);

  const selected = useMemo(
    () => (selectedId != null ? sats.find((s) => s.noradId === selectedId) ?? null : null),
    [selectedId, sats]
  );

  const toggleCat = (cat: SatCategory) => {
    setActiveCats((prev) => {
      const next = new Set(prev);
      if (next.size === ALL_CATS.length) return new Set([cat]); // from "all" → solo
      if (next.has(cat)) {
        next.delete(cat);
        if (next.size === 0) return new Set(ALL_CATS); // none → back to all
      } else next.add(cat);
      return next;
    });
  };

  return (
    <main className="fixed inset-0 pt-14">
      {/* 3D globe */}
      <div className="absolute inset-0 top-14">
        {sats.length > 0 && (
          <Globe
            satellites={sats}
            visibleMask={visibleMask}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onHover={(name, x, y) => setHover(name ? { name, x, y } : null)}
          />
        )}
      </div>

      {/* Loading / error splash */}
      {sats.length === 0 && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
          {error ? (
            <p className="text-muted">Could not load satellite data. Refresh to retry.</p>
          ) : (
            <>
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 2.4, ease: "linear" }}
                className="text-4xl"
                aria-hidden
              >
                🛰️
              </motion.div>
              <p className="text-muted text-sm">Downloading live orbital elements…</p>
            </>
          )}
        </div>
      )}

      {/* Hover tooltip */}
      {hover && (
        <div
          className="pointer-events-none fixed z-30 glass rounded-lg px-2.5 py-1 text-xs font-medium"
          style={{ left: hover.x + 14, top: hover.y + 10 }}
        >
          {hover.name}
        </div>
      )}

      {/* Search + filters */}
      <div className="absolute top-17 left-3 z-30 w-[min(340px,calc(100vw-1.5rem))] space-y-2">
        <div className="relative">
          <input
            ref={searchRef}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onFocus={() => setSearchFocus(true)}
            onBlur={() => setTimeout(() => setSearchFocus(false), 150)}
            placeholder="Search name, NORAD ID, operator, country…  ( / )"
            className="w-full glass glow rounded-full px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-accent/50"
            aria-label="Search satellites"
          />
          {searchFocus && searchResults.length > 0 && (
            <ul className="absolute mt-2 w-full glass glow rounded-2xl overflow-hidden z-40 float-in">
              {searchResults.map((s) => (
                <li key={s.noradId}>
                  <button
                    className="w-full text-left px-4 py-2 hover:bg-white/10 transition-colors"
                    onMouseDown={() => {
                      setSelectedId(s.noradId);
                      setSearch("");
                    }}
                  >
                    <span className="inline-block h-2 w-2 rounded-full mr-2" style={{ background: CATEGORY_META[s.category].color }} />
                    <span className="text-sm font-medium">{s.name}</span>
                    <span className="text-xs text-muted ml-2">#{s.noradId}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="glass glow rounded-2xl p-2.5 space-y-1.5">
          <div className="flex items-center justify-between px-1">
            <span className="text-[10px] uppercase tracking-wider text-muted">Filter by mission</span>
            <div className="flex gap-1">
              <button
                onClick={() => setFavsOnly((f) => !f)}
                className={`text-[11px] px-2 py-0.5 rounded-full ${favsOnly ? "bg-yellow-400/25 text-yellow-300" : "bg-white/8 text-muted hover:text-foreground"}`}
                aria-pressed={favsOnly}
              >
                ⭐ Saved
              </button>
              <button
                onClick={() => setActiveCats(new Set(ALL_CATS))}
                className="text-[11px] px-2 py-0.5 rounded-full bg-white/8 text-muted hover:text-foreground"
              >
                All
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ALL_CATS.map((cat) => {
              const meta = CATEGORY_META[cat];
              const active = activeCats.has(cat);
              return (
                <button
                  key={cat}
                  onClick={() => toggleCat(cat)}
                  className={`text-xs px-2.5 py-1 rounded-full flex items-center gap-1.5 transition-all ${
                    active ? "bg-white/12" : "bg-white/4 opacity-45"
                  }`}
                  aria-pressed={active}
                  title={meta.blurb}
                >
                  <span className="h-2 w-2 rounded-full" style={{ background: meta.color }} />
                  {meta.label}
                  <span className="text-muted">{counts.get(cat) ?? 0}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Status bar */}
      {sats.length > 0 && (
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 glass rounded-full px-4 py-1.5 text-xs text-muted flex items-center gap-3 whitespace-nowrap">
          <span>
            <span className="text-foreground font-semibold">{visibleCount.toLocaleString()}</span> of{" "}
            {sats.length.toLocaleString()} satellites
          </span>
          <span className="hidden sm:inline">·</span>
          <span className="hidden sm:flex items-center gap-1.5">
            <span className={`h-1.5 w-1.5 rounded-full ${source === "celestrak" ? "bg-emerald-400" : "bg-amber-400"} pulse-dot`} />
            {source === "celestrak" ? "Live CelesTrak data" : "Offline snapshot"}
          </span>
          <span className="hidden md:inline">· drag to rotate · scroll to zoom · click a dot</span>
        </div>
      )}

      {/* Detail panel */}
      <AnimatePresence>
        {selected && (
          <SatellitePanel key={selected.noradId} sat={selected} onClose={() => setSelectedId(null)} />
        )}
      </AnimatePresence>

      <FinderPanel satellites={sats} onSelect={setSelectedId} />
      <AskAI satelliteContext={selected ? `${selected.name} (NORAD ${selected.noradId})` : undefined} />
    </main>
  );
}
