import { NextResponse } from "next/server";
import { generateFallbackSatellites } from "@/lib/fallback";
import { categorizeByName, parseTleText } from "@/lib/tle";
import { CATALOG } from "@/lib/catalog";
import type { SatelliteEntry } from "@/lib/types";

export const dynamic = "force-dynamic";

const CELESTRAK_URL =
  "https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=tle";
const CACHE_MS = 2 * 60 * 60 * 1000; // CelesTrak asks consumers not to refetch more than every 2h

let cache: { at: number; source: "celestrak" | "fallback"; satellites: SatelliteEntry[] } | null = null;

async function fetchCelestrak(): Promise<SatelliteEntry[]> {
  const res = await fetch(CELESTRAK_URL, {
    signal: AbortSignal.timeout(15000),
    headers: { "User-Agent": "OrbitAI educational satellite tracker" },
  });
  if (!res.ok) throw new Error(`CelesTrak responded ${res.status}`);
  const text = await res.text();
  const sats = parseTleText(text, (name) => categorizeByName(name));
  if (sats.length < 100) throw new Error("CelesTrak returned suspiciously little data");
  // Prefer curated categories/metadata for satellites we know well.
  for (const s of sats) {
    const info = CATALOG[s.noradId];
    if (info) {
      s.category = info.category;
      s.country = info.country;
      s.operator = info.operator;
      s.launchDate = info.launchDate;
    }
  }
  return sats;
}

export async function GET() {
  if (cache && Date.now() - cache.at < CACHE_MS) {
    return NextResponse.json(cache, {
      headers: { "Cache-Control": "public, max-age=600" },
    });
  }
  try {
    const satellites = await fetchCelestrak();
    cache = { at: Date.now(), source: "celestrak", satellites };
  } catch {
    // Offline or blocked — serve the bundled procedural snapshot instead.
    cache = {
      at: Date.now(),
      source: "fallback",
      satellites: generateFallbackSatellites(),
    };
  }
  return NextResponse.json(cache, {
    headers: { "Cache-Control": "public, max-age=600" },
  });
}
