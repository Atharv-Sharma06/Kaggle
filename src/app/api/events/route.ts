import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export interface SpaceEvent {
  kind: "launch" | "reentry" | "meteor-shower" | "solar" | "close-approach";
  title: string;
  date: string; // ISO
  description: string;
  location?: string;
  sample?: boolean; // true when this is illustrative offline data, not live
}

const METEOR_SHOWERS: { name: string; month: number; day: number; rate: number; parent: string }[] = [
  { name: "Quadrantids", month: 1, day: 3, rate: 110, parent: "asteroid 2003 EH1" },
  { name: "Lyrids", month: 4, day: 22, rate: 18, parent: "Comet Thatcher" },
  { name: "Eta Aquariids", month: 5, day: 6, rate: 50, parent: "Halley's Comet" },
  { name: "Perseids", month: 8, day: 12, rate: 100, parent: "Comet Swift-Tuttle" },
  { name: "Orionids", month: 10, day: 21, rate: 20, parent: "Halley's Comet" },
  { name: "Leonids", month: 11, day: 17, rate: 15, parent: "Comet Tempel-Tuttle" },
  { name: "Geminids", month: 12, day: 14, rate: 150, parent: "asteroid 3200 Phaethon" },
  { name: "Ursids", month: 12, day: 22, rate: 10, parent: "Comet Tuttle" },
];

function upcomingShowers(count = 3): SpaceEvent[] {
  const now = new Date();
  const withNext = METEOR_SHOWERS.map((s) => {
    let d = new Date(Date.UTC(now.getUTCFullYear(), s.month - 1, s.day));
    if (d.getTime() < now.getTime()) d = new Date(Date.UTC(now.getUTCFullYear() + 1, s.month - 1, s.day));
    return { s, d };
  }).sort((a, b) => a.d.getTime() - b.d.getTime());
  return withNext.slice(0, count).map(({ s, d }) => ({
    kind: "meteor-shower" as const,
    title: `${s.name} meteor shower peak`,
    date: d.toISOString(),
    description: `Up to ~${s.rate} meteors/hour at peak, debris from ${s.parent}. Best viewed after midnight away from city lights.`,
  }));
}

const SAMPLE_EVENTS: SpaceEvent[] = [
  {
    kind: "launch", sample: true,
    title: "Falcon 9 · Starlink Group",
    date: new Date(Date.now() + 2 * 86400e3).toISOString(),
    description: "Batch of ~23 Starlink v2-mini broadband satellites to a 53° LEO shell. Booster landing on a droneship.",
    location: "Cape Canaveral SLC-40, Florida",
  },
  {
    kind: "launch", sample: true,
    title: "Electron · Earth-observation rideshare",
    date: new Date(Date.now() + 5 * 86400e3).toISOString(),
    description: "Small-sat rideshare to a 500 km sun-synchronous orbit.",
    location: "Mahia Peninsula, New Zealand",
  },
  {
    kind: "reentry", sample: true,
    title: "Spent rocket stage reentry",
    date: new Date(Date.now() + 3 * 86400e3).toISOString(),
    description: "An uncontrolled upper-stage reentry — most of the vehicle will burn up over ocean. Trackers refine the window as decay accelerates.",
  },
  {
    kind: "close-approach", sample: true,
    title: "Conjunction screening: LEO debris vs. active satellite",
    date: new Date(Date.now() + 1 * 86400e3).toISOString(),
    description: "A tracked debris fragment passes within screening threshold of an active satellite. Operators evaluate a small avoidance maneuver — this happens daily in the crowded 550-850 km bands.",
  },
  {
    kind: "solar",
    title: "Solar activity watch",
    date: new Date().toISOString(),
    description: "The Sun's activity heats and inflates Earth's upper atmosphere, increasing drag on low satellites. Strong geomagnetic storms can disrupt GPS accuracy and satellite electronics — and paint auroras across the sky.",
  },
];

interface LL2Launch {
  name: string;
  net: string;
  mission?: { description?: string } | null;
  pad?: { name?: string; location?: { name?: string } } | null;
}

async function fetchLaunches(): Promise<SpaceEvent[]> {
  const res = await fetch(
    "https://ll.thespacedevs.com/2.2.0/launch/upcoming/?limit=8&mode=list",
    { signal: AbortSignal.timeout(10000), next: { revalidate: 3600 } }
  );
  if (!res.ok) throw new Error(`LL2 ${res.status}`);
  const data = await res.json();
  return (data.results as LL2Launch[]).map((l) => ({
    kind: "launch" as const,
    title: l.name,
    date: l.net,
    description: l.mission?.description ?? "Upcoming orbital launch.",
    location: [l.pad?.name, l.pad?.location?.name].filter(Boolean).join(", "),
  }));
}

export async function GET() {
  let events: SpaceEvent[];
  let source: "live" | "sample";
  try {
    events = await fetchLaunches();
    source = "live";
  } catch {
    events = SAMPLE_EVENTS;
    source = "sample";
  }
  events = [...events, ...upcomingShowers()].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );
  return NextResponse.json({ source, events });
}
