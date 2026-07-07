"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { catalogFor } from "@/lib/catalog";
import { liveState, makeSatrec } from "@/lib/orbit";
import { CATEGORY_META } from "@/lib/tle";
import type { LiveState, SatelliteEntry } from "@/lib/types";

// Categorical palette validated for the dark surface (dataviz six-checks pass)
const COLOR_A = "#3987e5";
const COLOR_B = "#199e70";

function SatPicker({
  label,
  color,
  sats,
  value,
  onChange,
}: {
  label: string;
  color: string;
  sats: SatelliteEntry[];
  value: SatelliteEntry | null;
  onChange: (s: SatelliteEntry) => void;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (t === "") return [];
    return sats.filter((s) => s.name.toLowerCase().includes(t) || String(s.noradId) === t).slice(0, 8);
  }, [q, sats]);

  return (
    <div className="relative flex-1 min-w-56">
      <div className="flex items-center gap-2 mb-1.5">
        <span className="h-3 w-3 rounded-full" style={{ background: color }} aria-hidden />
        <span className="text-xs uppercase tracking-wider text-muted">{label}</span>
      </div>
      <input
        value={open ? q : value?.name ?? q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => {
          setOpen(true);
          setQ("");
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder="Type a satellite name… (e.g. ISS, Hubble, GOES 16)"
        className="w-full glass rounded-xl px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-accent/50"
        aria-label={`Choose ${label}`}
      />
      {open && results.length > 0 && (
        <ul className="absolute mt-1 w-full glass glow rounded-xl overflow-hidden z-20">
          {results.map((s) => (
            <li key={s.noradId}>
              <button
                className="w-full text-left px-3.5 py-2 text-sm hover:bg-white/10"
                onMouseDown={() => {
                  onChange(s);
                  setOpen(false);
                  setQ("");
                }}
              >
                {s.name} <span className="text-xs text-muted">#{s.noradId}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function MetricChart({
  title,
  unit,
  a,
  b,
  nameA,
  nameB,
  digits = 0,
}: {
  title: string;
  unit: string;
  a: number | undefined;
  b: number | undefined;
  nameA: string;
  nameB: string;
  digits?: number;
}) {
  if (a == null && b == null) return null;
  const data = [
    { name: nameA, value: a ?? 0, fill: COLOR_A },
    { name: nameB, value: b ?? 0, fill: COLOR_B },
  ];
  return (
    <div className="glass rounded-2xl p-4">
      <div className="text-sm font-semibold mb-1">{title} <span className="text-muted font-normal">({unit})</span></div>
      <ResponsiveContainer width="100%" height={92}>
        <BarChart data={data} layout="vertical" margin={{ left: 4, right: 64, top: 4, bottom: 4 }}>
          <XAxis type="number" hide domain={[0, "dataMax"]} />
          <YAxis type="category" dataKey="name" width={110} tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
          <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={16} isAnimationActive={false}>
            {data.map((d, i) => (
              <Cell key={i} fill={d.fill} />
            ))}
            <LabelList
              dataKey="value"
              position="right"
              formatter={(v) => (typeof v === "number" ? v.toLocaleString(undefined, { maximumFractionDigits: digits }) : "")}
              style={{ fill: "var(--foreground)", fontSize: 12, fontFamily: "var(--font-geist-mono)" }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function Row({ label, a, b }: { label: string; a?: string; b?: string }) {
  if (!a && !b) return null;
  return (
    <tr className="border-b border-white/8">
      <th scope="row" className="py-2.5 pr-3 text-left text-xs uppercase tracking-wide text-muted font-medium align-top w-28">{label}</th>
      <td className="py-2.5 pr-3 text-sm align-top">{a ?? "—"}</td>
      <td className="py-2.5 text-sm align-top">{b ?? "—"}</td>
    </tr>
  );
}

function orbitClass(l: LiveState | null): string | undefined {
  if (!l) return undefined;
  if (l.altitudeKm > 30000) return "Geostationary (GEO)";
  if (l.altitudeKm > 5000) return "Medium Earth orbit (MEO)";
  if (l.inclinationDeg > 96 && l.inclinationDeg < 104) return "Sun-synchronous LEO";
  if (l.inclinationDeg > 80) return "Polar LEO";
  return "Low Earth orbit (LEO)";
}

function ComparePageInner() {
  const params = useSearchParams();
  const [sats, setSats] = useState<SatelliteEntry[]>([]);
  const [a, setA] = useState<SatelliteEntry | null>(null);
  const [b, setB] = useState<SatelliteEntry | null>(null);
  const [liveA, setLiveA] = useState<LiveState | null>(null);
  const [liveB, setLiveB] = useState<LiveState | null>(null);

  useEffect(() => {
    fetch("/api/tles")
      .then((r) => r.json())
      .then((d) => {
        const list: SatelliteEntry[] = d.satellites;
        setSats(list);
        const pre = Number(params.get("a"));
        if (pre) setA(list.find((s) => s.noradId === pre) ?? null);
        setB((prev) => prev ?? list.find((s) => s.noradId === (pre === 25544 ? 20580 : 25544)) ?? null);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const update = () => {
      const now = new Date();
      if (a) {
        const rec = makeSatrec(a.tle1, a.tle2);
        setLiveA(rec ? liveState(rec, now) : null);
      }
      if (b) {
        const rec = makeSatrec(b.tle1, b.tle2);
        setLiveB(rec ? liveState(rec, now) : null);
      }
    };
    update();
    const id = setInterval(update, 2000);
    return () => clearInterval(id);
  }, [a, b]);

  const infoA = a ? catalogFor(a.noradId) : undefined;
  const infoB = b ? catalogFor(b.noradId) : undefined;

  return (
    <main className="min-h-screen pt-20 pb-12 px-4 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold">⚖️ Satellite Comparison</h1>
      <p className="text-muted text-sm mt-1">Pick any two satellites and see their missions and orbits side by side — live.</p>

      <div className="flex flex-wrap gap-4 mt-5">
        <SatPicker label="Satellite A" color={COLOR_A} sats={sats} value={a} onChange={setA} />
        <SatPicker label="Satellite B" color={COLOR_B} sats={sats} value={b} onChange={setB} />
      </div>

      {a && b && (
        <>
          {/* Live metric small-multiples (one scale per metric — never a shared dual axis) */}
          <div className="grid sm:grid-cols-2 gap-3 mt-6">
            <MetricChart title="Altitude" unit="km" a={liveA?.altitudeKm} b={liveB?.altitudeKm} nameA={a.name} nameB={b.name} />
            <MetricChart title="Speed" unit="km/s" a={liveA?.speedKmS} b={liveB?.speedKmS} nameA={a.name} nameB={b.name} digits={2} />
            <MetricChart title="Orbital period" unit="minutes" a={liveA?.periodMin} b={liveB?.periodMin} nameA={a.name} nameB={b.name} />
            <MetricChart title="Inclination" unit="degrees" a={liveA?.inclinationDeg} b={liveB?.inclinationDeg} nameA={a.name} nameB={b.name} digits={1} />
            {(infoA?.massKg || infoB?.massKg) && (
              <MetricChart title="Mass" unit="kg" a={infoA?.massKg} b={infoB?.massKg} nameA={a.name} nameB={b.name} />
            )}
          </div>

          {/* Detail table */}
          <div className="glass glow rounded-2xl p-4 mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px]">
              <thead>
                <tr className="border-b border-white/15">
                  <th className="w-28" aria-label="Attribute" />
                  {[{ s: a, c: COLOR_A }, { s: b, c: COLOR_B }].map(({ s, c }) => (
                    <th key={s.noradId} scope="col" className="py-2 pr-3 text-left">
                      <span className="inline-block h-2.5 w-2.5 rounded-full mr-2" style={{ background: c }} />
                      <span className="font-semibold text-sm">{s.name}</span>
                      <div className="text-xs text-muted font-normal ml-4">
                        {CATEGORY_META[s.category].emoji} {CATEGORY_META[s.category].label}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <Row label="Mission" a={infoA?.mission ?? CATEGORY_META[a.category].blurb} b={infoB?.mission ?? CATEGORY_META[b.category].blurb} />
                <Row label="Orbit" a={orbitClass(liveA)} b={orbitClass(liveB)} />
                <Row
                  label="Launched"
                  a={a.launchDate ? new Date(a.launchDate).toLocaleDateString(undefined, { year: "numeric", month: "short" }) : undefined}
                  b={b.launchDate ? new Date(b.launchDate).toLocaleDateString(undefined, { year: "numeric", month: "short" }) : undefined}
                />
                <Row label="Country" a={a.country ?? infoA?.country} b={b.country ?? infoB?.country} />
                <Row label="Operator" a={a.operator ?? infoA?.operator} b={b.operator ?? infoB?.operator} />
                <Row
                  label="Lifetime"
                  a={infoA?.lifetimeYears ? `~${infoA.lifetimeYears} years` : undefined}
                  b={infoB?.lifetimeYears ? `~${infoB.lifetimeYears} years` : undefined}
                />
                <Row label="Sensors" a={infoA?.sensors?.join(", ")} b={infoB?.sensors?.join(", ")} />
                <Row label="Technology" a={infoA?.how} b={infoB?.how} />
                <Row label="Why this orbit" a={infoA?.orbitRationale} b={infoB?.orbitRationale} />
                <Row
                  label="Status"
                  a={infoA ? infoA.status : "active"}
                  b={infoB ? infoB.status : "active"}
                />
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted mt-2">
            Orbit numbers update live every 2 seconds from each satellite's current TLE propagation.
          </p>
        </>
      )}
    </main>
  );
}

export default function ComparePage() {
  return (
    <Suspense fallback={<main className="min-h-screen pt-20 px-4 max-w-4xl mx-auto text-muted">Loading…</main>}>
      <ComparePageInner />
    </Suspense>
  );
}
