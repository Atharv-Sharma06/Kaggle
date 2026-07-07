import type { SatCategory, SatelliteEntry } from "./types";

/** TLE checksum: sum of digits plus 1 per '-', modulo 10. */
export function tleChecksum(line: string): number {
  let sum = 0;
  for (const ch of line) {
    if (ch >= "0" && ch <= "9") sum += ch.charCodeAt(0) - 48;
    else if (ch === "-") sum += 1;
  }
  return sum % 10;
}

function pad(num: string, width: number): string {
  return num.padStart(width, " ");
}

function fixed(value: number, intDigits: number, fracDigits: number): string {
  const s = Math.abs(value).toFixed(fracDigits);
  const total = intDigits + 1 + fracDigits;
  return pad(s, total);
}

export interface OrbitalElements {
  noradId: number;
  intlDesignator: string; // e.g. "98067A"
  epoch: Date;
  inclinationDeg: number;
  raanDeg: number;
  eccentricity: number; // 0..1
  argPerigeeDeg: number;
  meanAnomalyDeg: number;
  meanMotion: number; // revs per day
}

/**
 * Build a syntactically valid two-line element set from Keplerian elements.
 * Column layout follows the NORAD TLE specification so satellite.js can parse it.
 */
export function buildTle(el: OrbitalElements): { tle1: string; tle2: string } {
  const year = el.epoch.getUTCFullYear();
  const startOfYear = Date.UTC(year, 0, 1);
  const dayOfYear = (el.epoch.getTime() - startOfYear) / 86400000 + 1;
  const epochYY = String(year % 100).padStart(2, "0");
  const epochDay = dayOfYear.toFixed(8).padStart(12, "0");

  const satnum = String(el.noradId).padStart(5, "0");
  const intl = el.intlDesignator.padEnd(8, " ").slice(0, 8);

  let line1 =
    `1 ${satnum}U ${intl} ${epochYY}${epochDay} ` +
    ` .00000000  00000-0  00000-0 0  999`;
  line1 += String(tleChecksum(line1));

  const ecc7 = Math.round(el.eccentricity * 1e7)
    .toString()
    .padStart(7, "0");
  const mm = el.meanMotion.toFixed(8);
  let line2 =
    `2 ${satnum} ${fixed(el.inclinationDeg, 3, 4)} ${fixed(el.raanDeg, 3, 4)} ` +
    `${ecc7} ${fixed(el.argPerigeeDeg, 3, 4)} ${fixed(el.meanAnomalyDeg, 3, 4)} ` +
    `${pad(mm, 11)}12345`;
  line2 += String(tleChecksum(line2));

  return { tle1: line1, tle2: line2 };
}

const EARTH_RADIUS_KM = 6371;
const MU = 398600.4418; // km^3/s^2

/** Mean motion (revs/day) for a circular orbit at the given altitude. */
export function meanMotionForAltitude(altitudeKm: number): number {
  const a = EARTH_RADIUS_KM + altitudeKm;
  const periodSec = 2 * Math.PI * Math.sqrt((a * a * a) / MU);
  return 86400 / periodSec;
}

/** Parse raw TLE text (name + 2 lines per satellite) into entries. */
export function parseTleText(
  text: string,
  categorize: (name: string, noradId: number) => SatCategory
): SatelliteEntry[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.length > 0);
  const out: SatelliteEntry[] = [];
  for (let i = 0; i + 2 < lines.length + 1; i++) {
    if (lines[i].startsWith("1 ") && lines[i + 1]?.startsWith("2 ")) {
      const name = i > 0 && !lines[i - 1].startsWith("1 ") && !lines[i - 1].startsWith("2 ")
        ? lines[i - 1].trim()
        : `NORAD ${lines[i].slice(2, 7).trim()}`;
      const noradId = parseInt(lines[i].slice(2, 7).trim(), 10);
      if (!Number.isFinite(noradId)) continue;
      out.push({
        name,
        noradId,
        tle1: lines[i],
        tle2: lines[i + 1],
        category: categorize(name, noradId),
      });
      i++;
    }
  }
  return out;
}

export const CATEGORY_META: Record<
  SatCategory,
  { label: string; color: string; emoji: string; blurb: string }
> = {
  station: {
    label: "Space Stations",
    color: "#5eead4",
    emoji: "🛰️",
    blurb: "Crewed laboratories orbiting Earth, like the ISS and Tiangong.",
  },
  communication: {
    label: "Communication",
    color: "#60a5fa",
    emoji: "📡",
    blurb: "Relay TV, internet, and phone signals around the planet.",
  },
  navigation: {
    label: "GPS & Navigation",
    color: "#fbbf24",
    emoji: "🧭",
    blurb: "Broadcast timing signals your phone uses to find its location.",
  },
  weather: {
    label: "Weather",
    color: "#a78bfa",
    emoji: "🌦️",
    blurb: "Watch clouds, storms, and hurricanes to power forecasts.",
  },
  "earth-observation": {
    label: "Earth Observation",
    color: "#34d399",
    emoji: "🌍",
    blurb: "Photograph and measure Earth's land, oceans, and ice.",
  },
  scientific: {
    label: "Scientific",
    color: "#f472b6",
    emoji: "🔬",
    blurb: "Telescopes and physics experiments studying space itself.",
  },
  military: {
    label: "Military",
    color: "#f87171",
    emoji: "🛡️",
    blurb: "Defense communications, reconnaissance, and early warning.",
  },
  amateur: {
    label: "Amateur Radio",
    color: "#fb923c",
    emoji: "📻",
    blurb: "Small satellites built by students and radio hobbyists.",
  },
};

/** Best-effort category from a satellite's name (used for live CelesTrak data). */
export function categorizeByName(name: string): SatCategory {
  const n = name.toUpperCase();
  if (/(ISS|ZARYA|TIANGONG|CSS |PROGRESS|SOYUZ|CREW DRAGON|CYGNUS|TIANZHOU|SHENZHOU)/.test(n)) return "station";
  if (/(GPS|NAVSTAR|GLONASS|GALILEO|BEIDOU|COSMOS.*NAV|IRNSS|NAVIC|QZS)/.test(n)) return "navigation";
  if (/(NOAA|GOES|METEOSAT|METOP|HIMAWARI|FENGYUN|GK-2A|ELEKTRO|INSAT-3D|DMSP)/.test(n)) return "weather";
  if (/(LANDSAT|SENTINEL|TERRA|AQUA|AURA|WORLDVIEW|GEOEYE|PLEIADES|SPOT |ICESAT|GRACE|JASON|SWOT|PLANET|SKYSAT|FLOCK|CARTOSAT|RESOURCESAT|GAOFEN|ZIYUAN|TERRASAR|TANDEM|RADARSAT|ALOS|CBERS|EOS-|NUSAT|CAPELLA|ICEYE)/.test(n)) return "earth-observation";
  if (/(HUBBLE|HST|CHANDRA|XMM|FERMI|SWIFT|NUSTAR|TESS|KEPLER|SPITZER|IXPE|ODIN|HINODE|SOLAR|AGILE|ASTROSAT|XPOSAT|EINSTEIN|SVOM)/.test(n)) return "scientific";
  if (/(USA |NROL|MILSTAR|AEHF|WGS|SBIRS|SICRAL|SKYNET|YAOGAN|KOSMOS|COSMOS \d|OFEQ|MUOS|SDS )/.test(n)) return "military";
  if (/(AO-|SO-|FO-|OSCAR|FUNCUBE|CUBESAT|AMSAT|LILACSAT|JY1SAT|QARMAN|SAUDISAT)/.test(n)) return "amateur";
  if (/(STARLINK|ONEWEB|IRIDIUM|INTELSAT|SES-|EUTELSAT|INMARSAT|VIASAT|ECHOSTAR|TELSTAR|TDRS|THURAYA|GLOBALSTAR|ORBCOMM|AMOS|TURKSAT|ARABSAT|NILESAT|ASIASAT|APSTAR|KOREASAT|JCSAT|OPTUS|HISPASAT|YAHSAT|TELKOM|GSAT|SYRACUSE)/.test(n)) return "communication";
  return "communication";
}
