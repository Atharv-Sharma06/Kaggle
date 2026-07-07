import { buildTle, meanMotionForAltitude } from "./tle";
import { CATALOG } from "./catalog";
import type { SatCategory, SatelliteEntry } from "./types";

/**
 * Bundled offline dataset. The app always tries live CelesTrak data first
 * (see /api/tles); this generator only runs when the network is unavailable.
 *
 * Famous satellites use their real NORAD IDs and published orbital parameters
 * (altitude, inclination, eccentricity), so their orbits look and behave
 * correctly. Constellation filler (Starlink shells, GPS planes, the GEO belt…)
 * is placed procedurally with realistic Walker-constellation geometry and
 * synthetic NORAD IDs >= 70000, clearly separated from real IDs.
 */

// Deterministic RNG so the fallback sky is stable between reloads.
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface CuratedOrbit {
  noradId: number;
  intl: string;
  altKm?: number; // circular orbit shorthand
  meanMotion?: number; // revs/day (overrides altKm)
  ecc?: number;
  incDeg: number;
  raanDeg?: number;
  maDeg?: number;
}

const GEO_MM = 1.0027379;

/** Real published orbital parameters for the curated catalog satellites. */
const CURATED_ORBITS: CuratedOrbit[] = [
  { noradId: 25544, intl: "98067A", altKm: 417, incDeg: 51.64, ecc: 0.0004 },
  { noradId: 48274, intl: "21035A", altKm: 390, incDeg: 41.47, ecc: 0.0004 },
  { noradId: 20580, intl: "90037B", altKm: 535, incDeg: 28.47, ecc: 0.0002 },
  { noradId: 49260, intl: "21088A", altKm: 705, incDeg: 98.2, ecc: 0.0001 },
  { noradId: 39084, intl: "13008A", altKm: 705, incDeg: 98.2, ecc: 0.0001 },
  { noradId: 40697, intl: "15028A", altKm: 786, incDeg: 98.57, ecc: 0.0001 },
  { noradId: 39634, intl: "14016A", altKm: 693, incDeg: 98.18, ecc: 0.0001 },
  { noradId: 25994, intl: "99068A", altKm: 705, incDeg: 98.2, ecc: 0.0001 },
  { noradId: 27424, intl: "02022A", altKm: 705, incDeg: 98.2, ecc: 0.0001 },
  { noradId: 43013, intl: "17073A", altKm: 824, incDeg: 98.7, ecc: 0.0001 },
  { noradId: 33591, intl: "09005A", altKm: 850, incDeg: 99.1, ecc: 0.0013 },
  { noradId: 41866, intl: "16071A", meanMotion: GEO_MM, incDeg: 0.08, ecc: 0.0002, raanDeg: 100, maDeg: 285 },
  { noradId: 52306, intl: "22021A", meanMotion: GEO_MM, incDeg: 0.05, ecc: 0.0002, raanDeg: 95, maDeg: 210 },
  { noradId: 41836, intl: "16064A", meanMotion: GEO_MM, incDeg: 0.03, ecc: 0.0001, raanDeg: 85, maDeg: 130 },
  { noradId: 43689, intl: "18087A", altKm: 817, incDeg: 98.7, ecc: 0.0002 },
  { noradId: 37849, intl: "11061A", altKm: 824, incDeg: 98.7, ecc: 0.0001 },
  { noradId: 43873, intl: "18109A", meanMotion: 2.00562, incDeg: 55.0, ecc: 0.002, raanDeg: 20, maDeg: 45 },
  { noradId: 37846, intl: "11060A", meanMotion: 1.70474, incDeg: 56.9, ecc: 0.0004, raanDeg: 55, maDeg: 300 },
  { noradId: 44713, intl: "19074A", altKm: 550, incDeg: 53.0, ecc: 0.0001 },
  { noradId: 44057, intl: "19010A", altKm: 1200, incDeg: 87.9, ecc: 0.0002 },
  { noradId: 41917, intl: "17003A", altKm: 780, incDeg: 86.4, ecc: 0.0002 },
  { noradId: 44476, intl: "19049A", meanMotion: GEO_MM, incDeg: 0.02, ecc: 0.0002, raanDeg: 30, maDeg: 62 },
  { noradId: 42915, intl: "17047A", meanMotion: GEO_MM, incDeg: 3.4, ecc: 0.0003, raanDeg: 75, maDeg: 320 },
  { noradId: 43613, intl: "18070A", altKm: 496, incDeg: 92.0, ecc: 0.0002 },
  { noradId: 43476, intl: "18047A", altKm: 490, incDeg: 89.0, ecc: 0.0004 },
  { noradId: 43435, intl: "18038A", meanMotion: 0.0731, incDeg: 37.0, ecc: 0.55, raanDeg: 190, maDeg: 10 },
  { noradId: 25867, intl: "99040B", meanMotion: 0.378, incDeg: 76.7, ecc: 0.744, raanDeg: 305, maDeg: 20 },
  { noradId: 33053, intl: "08029A", altKm: 550, incDeg: 25.58, ecc: 0.0012 },
  { noradId: 45465, intl: "20022A", meanMotion: GEO_MM, incDeg: 4.1, ecc: 0.0003, raanDeg: 60, maDeg: 150 },
  { noradId: 37348, intl: "11002A", meanMotion: 14.81, incDeg: 97.9, ecc: 0.0528, raanDeg: 140, maDeg: 200 },
  { noradId: 7530, intl: "74089B", altKm: 1450, incDeg: 101.7, ecc: 0.0012 },
  { noradId: 43017, intl: "17073E", altKm: 790, incDeg: 97.7, ecc: 0.0025 },
  { noradId: 27386, intl: "02009A", altKm: 766, incDeg: 98.4, ecc: 0.0001 },
  { noradId: 5, intl: "58002B", meanMotion: 10.85, incDeg: 34.25, ecc: 0.1846, raanDeg: 220, maDeg: 100 },
  { noradId: 41240, intl: "16002A", altKm: 1336, incDeg: 66.05, ecc: 0.0008 },
  { noradId: 46984, intl: "20086A", altKm: 1336, incDeg: 66.05, ecc: 0.0008 },
  { noradId: 28485, intl: "04047A", altKm: 570, incDeg: 20.56, ecc: 0.0011 },
  { noradId: 55044, intl: "22173A", altKm: 890, incDeg: 77.6, ecc: 0.0001 },
];

interface WalkerSpec {
  namer: (i: number) => string;
  category: SatCategory;
  country: string;
  operator: string;
  count: number;
  planes: number;
  incDeg: number;
  altKm: number;
  yearRange: [number, number];
  ecc?: number;
  jitterKm?: number;
}

const WALKERS: WalkerSpec[] = [
  { namer: (i) => `STARLINK-${3000 + i}`, category: "communication", country: "USA", operator: "SpaceX", count: 700, planes: 28, incDeg: 53.05, altKm: 550, yearRange: [2020, 2025], jitterKm: 6 },
  { namer: (i) => `STARLINK-${5300 + i}`, category: "communication", country: "USA", operator: "SpaceX", count: 240, planes: 12, incDeg: 70.0, altKm: 570, yearRange: [2021, 2025], jitterKm: 6 },
  { namer: (i) => `STARLINK-${6500 + i}`, category: "communication", country: "USA", operator: "SpaceX", count: 120, planes: 8, incDeg: 97.65, altKm: 560, yearRange: [2021, 2025], jitterKm: 6 },
  { namer: (i) => `ONEWEB-${String(100 + i).padStart(4, "0")}`, category: "communication", country: "UK", operator: "Eutelsat OneWeb", count: 160, planes: 12, incDeg: 87.9, altKm: 1200, yearRange: [2019, 2023], jitterKm: 4 },
  { namer: (i) => `IRIDIUM ${110 + i}`, category: "communication", country: "USA", operator: "Iridium", count: 65, planes: 6, incDeg: 86.4, altKm: 780, yearRange: [2017, 2019], jitterKm: 2 },
  { namer: (i) => `NAVSTAR ${52 + i} (GPS)`, category: "navigation", country: "USA", operator: "US Space Force", count: 30, planes: 6, incDeg: 55.0, altKm: 20180, yearRange: [2005, 2024], jitterKm: 30 },
  { namer: (i) => `COSMOS ${2544 + i} (GLONASS-M)`, category: "navigation", country: "Russia", operator: "Roscosmos", count: 24, planes: 3, incDeg: 64.8, altKm: 19130, yearRange: [2007, 2023], jitterKm: 30 },
  { namer: (i) => `GSAT0${200 + i} (GALILEO)`, category: "navigation", country: "Europe", operator: "EUSPA", count: 26, planes: 3, incDeg: 56.0, altKm: 23222, yearRange: [2012, 2024], jitterKm: 30 },
  { namer: (i) => `BEIDOU-3 M${1 + i}`, category: "navigation", country: "China", operator: "CNSA", count: 24, planes: 3, incDeg: 55.0, altKm: 21528, yearRange: [2017, 2023], jitterKm: 30 },
];

const GEO_COMM_NAMES = [
  "INTELSAT", "SES", "EUTELSAT", "TELSTAR", "ECHOSTAR", "ASIASAT", "TURKSAT",
  "ARABSAT", "NILESAT", "KOREASAT", "JCSAT", "OPTUS", "HISPASAT", "YAHSAT",
  "GSAT", "APSTAR", "AMOS", "VIASAT", "INMARSAT", "THURAYA",
];

const EO_NAME_POOLS: [string, string, string][] = [
  ["FLOCK 4X", "USA", "Planet Labs"],
  ["SKYSAT-C", "USA", "Planet Labs"],
  ["ICEYE-X", "Finland", "ICEYE"],
  ["CAPELLA-", "USA", "Capella Space"],
  ["GAOFEN-", "China", "CNSA"],
  ["CARTOSAT-", "India", "ISRO"],
  ["PLEIADES NEO ", "France", "Airbus"],
  ["NUSAT-", "Argentina", "Satellogic"],
  ["JILIN-01-", "China", "CGST"],
  ["BLACKSKY-", "USA", "BlackSky"],
];

const SCI_NAMES = ["XMM-NEWTON", "NUSTAR", "IXPE", "ASTROSAT", "XPOSAT", "EINSTEIN PROBE", "SVOM", "HINODE", "ODIN", "AGILE"];
const MIL_POOLS: [string, string, string][] = [
  ["YAOGAN-", "China", "PLA"],
  ["COSMOS 25", "Russia", "VKS"],
  ["USA 3", "USA", "NRO / US Space Force"],
  ["OFEQ-1", "Israel", "IDF"],
];
const AMATEUR_NAMES = ["FOX-1", "XW-2", "CAS-4", "JY1SAT", "FUNCUBE-", "LILACSAT-", "DIWATA-", "BUGSAT-"];

export function generateFallbackSatellites(epoch = new Date()): SatelliteEntry[] {
  const rand = mulberry32(20260706);
  const out: SatelliteEntry[] = [];
  let nextId = 70000;
  const usedNames = new Set<string>();

  const push = (
    name: string,
    noradId: number,
    category: SatCategory,
    opts: {
      altKm?: number;
      meanMotion?: number;
      ecc?: number;
      incDeg: number;
      raanDeg: number;
      maDeg: number;
      intl?: string;
      country?: string;
      operator?: string;
      launchDate?: string;
    }
  ) => {
    if (usedNames.has(name)) return;
    usedNames.add(name);
    const mm = opts.meanMotion ?? meanMotionForAltitude(opts.altKm ?? 550);
    const { tle1, tle2 } = buildTle({
      noradId,
      intlDesignator: opts.intl ?? `${String((noradId % 26) + 90).slice(0, 2)}001A`,
      epoch,
      inclinationDeg: opts.incDeg,
      raanDeg: ((opts.raanDeg % 360) + 360) % 360,
      eccentricity: opts.ecc ?? 0.0002,
      argPerigeeDeg: rand() * 360,
      meanAnomalyDeg: ((opts.maDeg % 360) + 360) % 360,
      meanMotion: mm,
    });
    out.push({
      name, noradId, tle1, tle2, category,
      country: opts.country, operator: opts.operator, launchDate: opts.launchDate,
    });
  };

  // 1. Curated famous satellites with real IDs and real orbital parameters.
  for (const o of CURATED_ORBITS) {
    const info = CATALOG[o.noradId];
    if (!info) continue;
    push(info.name, o.noradId, info.category, {
      altKm: o.altKm,
      meanMotion: o.meanMotion,
      ecc: o.ecc,
      incDeg: o.incDeg,
      raanDeg: o.raanDeg ?? rand() * 360,
      maDeg: o.maDeg ?? rand() * 360,
      intl: o.intl,
      country: info.country,
      operator: info.operator,
      launchDate: info.launchDate,
    });
  }

  const randomDate = (y0: number, y1: number) => {
    const y = y0 + Math.floor(rand() * (y1 - y0 + 1));
    const m = 1 + Math.floor(rand() * 12);
    const d = 1 + Math.floor(rand() * 28);
    return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  };

  // 2. Walker constellations (Starlink shells, OneWeb, Iridium, GNSS fleets).
  for (const w of WALKERS) {
    const perPlane = Math.ceil(w.count / w.planes);
    for (let i = 0; i < w.count; i++) {
      const plane = i % w.planes;
      const slot = Math.floor(i / w.planes);
      const raan = (plane * 360) / w.planes + rand() * 2;
      const ma = (slot * 360) / perPlane + (plane * 360) / (w.planes * perPlane) + rand() * 3;
      const alt = w.altKm + (rand() - 0.5) * 2 * (w.jitterKm ?? 0);
      push(w.namer(i), nextId++, w.category, {
        altKm: alt,
        ecc: w.ecc ?? 0.0002,
        incDeg: w.incDeg + (rand() - 0.5) * 0.1,
        raanDeg: raan,
        maDeg: ma,
        country: w.country,
        operator: w.operator,
        launchDate: randomDate(...w.yearRange),
      });
    }
  }

  // 3. Geostationary belt: comms, weather, and military birds parked over the equator.
  for (let i = 0; i < 110; i++) {
    const family = GEO_COMM_NAMES[i % GEO_COMM_NAMES.length];
    const name = `${family} ${10 + Math.floor(i / GEO_COMM_NAMES.length) * 7 + (i % 5)}${i % 3 === 0 ? "B" : ""}`;
    push(name, nextId++, "communication", {
      meanMotion: GEO_MM,
      ecc: 0.0002,
      incDeg: rand() * 0.15,
      raanDeg: rand() * 360,
      maDeg: (i * 360) / 110 + rand() * 2,
      country: "International",
      operator: family.charAt(0) + family.slice(1).toLowerCase(),
      launchDate: randomDate(2000, 2024),
    });
  }
  for (let i = 0; i < 8; i++) {
    push(`FENGYUN 4${String.fromCharCode(65 + (i % 3))}-${i}`, nextId++, "weather", {
      meanMotion: GEO_MM, ecc: 0.0002, incDeg: rand() * 0.3,
      raanDeg: rand() * 360, maDeg: rand() * 360,
      country: "China", operator: "CMA", launchDate: randomDate(2016, 2023),
    });
  }

  // 4. Sun-synchronous Earth-observation swarm.
  for (let i = 0; i < 160; i++) {
    const [prefix, country, operator] = EO_NAME_POOLS[i % EO_NAME_POOLS.length];
    const alt = 450 + rand() * 350;
    push(`${prefix}${100 + i}`, nextId++, "earth-observation", {
      altKm: alt,
      incDeg: 96.8 + (alt / 1000) * 2 + rand() * 0.3, // sun-sync inclination scales with altitude
      raanDeg: rand() * 360,
      maDeg: rand() * 360,
      country, operator, launchDate: randomDate(2015, 2025),
    });
  }

  // 5. Polar weather satellites (LEO).
  for (let i = 0; i < 12; i++) {
    push(`METEOR-M2 ${i + 1}`, nextId++, "weather", {
      altKm: 820 + rand() * 20, incDeg: 98.6, raanDeg: rand() * 360, maDeg: rand() * 360,
      country: "Russia", operator: "Roshydromet", launchDate: randomDate(2014, 2024),
    });
  }

  // 6. Science missions in assorted LEOs.
  for (let i = 0; i < SCI_NAMES.length; i++) {
    push(SCI_NAMES[i], nextId++, "scientific", {
      altKm: 500 + rand() * 200,
      incDeg: [28.5, 6, 20, 97.5, 51.6][i % 5] + rand(),
      raanDeg: rand() * 360, maDeg: rand() * 360,
      country: ["Europe", "USA", "USA", "India", "India", "China", "China/France", "Japan", "Sweden", "Italy"][i],
      operator: "Space agency", launchDate: randomDate(1999, 2024),
    });
  }

  // 7. Military reconnaissance in LEO.
  for (let i = 0; i < 55; i++) {
    const [prefix, country, operator] = MIL_POOLS[i % MIL_POOLS.length];
    push(`${prefix}${10 + i}`, nextId++, "military", {
      altKm: 480 + rand() * 600,
      incDeg: 63 + rand() * 35,
      raanDeg: rand() * 360, maDeg: rand() * 360,
      country, operator, launchDate: randomDate(2008, 2025),
    });
  }

  // 8. Amateur / CubeSat rideshares.
  for (let i = 0; i < 36; i++) {
    push(`${AMATEUR_NAMES[i % AMATEUR_NAMES.length]}${String.fromCharCode(65 + (i % 6))}${i}`, nextId++, "amateur", {
      altKm: 420 + rand() * 280,
      incDeg: rand() > 0.4 ? 97.4 + rand() : 51.6,
      raanDeg: rand() * 360, maDeg: rand() * 360,
      country: "International", operator: "AMSAT / universities", launchDate: randomDate(2013, 2025),
    });
  }

  // 9. Cargo & crew vehicles near the stations.
  push("PROGRESS MS-31", nextId++, "station", {
    altKm: 417, incDeg: 51.64, raanDeg: 200, maDeg: 182,
    country: "Russia", operator: "Roscosmos", launchDate: randomDate(2025, 2026),
  });
  push("CREW DRAGON (DOCKED)", nextId++, "station", {
    altKm: 417, incDeg: 51.64, raanDeg: 200, maDeg: 178,
    country: "USA", operator: "SpaceX / NASA", launchDate: randomDate(2025, 2026),
  });
  push("TIANZHOU-9", nextId++, "station", {
    altKm: 390, incDeg: 41.47, raanDeg: 80, maDeg: 95,
    country: "China", operator: "CMSA", launchDate: randomDate(2025, 2026),
  });

  return out;
}
