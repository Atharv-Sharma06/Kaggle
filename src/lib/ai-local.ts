import { CATALOG } from "./catalog";
import { CATEGORY_META } from "./tle";
import type { AiChatRequest, AiExplainRequest, Audience, SatCategory } from "./types";

/**
 * Local explainer engine — the zero-configuration fallback used when no
 * ANTHROPIC_API_KEY / OPENAI_API_KEY is set. It grounds every answer in the
 * curated catalog and the satellite's real orbital parameters, and adapts
 * tone and depth to the selected audience.
 */

function orbitClass(altKm?: number, incDeg?: number): string {
  if (altKm == null) return "low Earth orbit";
  if (altKm > 30000) return "geostationary orbit";
  if (altKm > 5000) return "medium Earth orbit";
  if (incDeg != null && incDeg > 96 && incDeg < 104 && altKm < 1500) return "sun-synchronous polar orbit";
  if (incDeg != null && incDeg > 80) return "polar low Earth orbit";
  return "low Earth orbit";
}

const ORBIT_EXPLAIN: Record<Audience, Record<string, string>> = {
  child: {
    "geostationary orbit": "It flies super high — so high that it circles Earth exactly as fast as Earth spins. That means it always stays over the same spot, like a balloon tied to one place in the sky!",
    "medium Earth orbit": "It flies in the middle zone — much higher than the space station but lower than the 'parked' satellites. From up there it can see a whole half of the world at once.",
    "sun-synchronous polar orbit": "It flies over the North and South Poles while Earth turns underneath it, so it gets to see every part of the world — always in nice morning light for taking pictures.",
    "polar low Earth orbit": "It flies over the top and bottom of the Earth. As the planet spins underneath, the satellite ends up seeing everywhere!",
    "low Earth orbit": "It flies just above the sky — only a couple of hours' car drive straight up (if cars could drive up!). Being close means it zooms around the whole Earth in about an hour and a half.",
  },
  middle: {
    "geostationary orbit": "At 35,786 km up, one orbit takes exactly 24 hours — the same time Earth takes to rotate. So the satellite appears to hover over one spot, perfect for constantly watching the same region.",
    "medium Earth orbit": "Medium Earth orbit (about 20,000 km up) is a compromise: each satellite covers a huge area, and a small fleet can cover the entire planet — exactly what navigation systems need.",
    "sun-synchronous polar orbit": "This special polar orbit drifts slightly each day so the satellite always crosses over any place at the same local time. Identical lighting makes photos from different dates comparable.",
    "polar low Earth orbit": "By flying pole to pole while Earth rotates underneath, the satellite passes over every point on the planet — global coverage from a single spacecraft.",
    "low Earth orbit": "Low Earth orbit (a few hundred km up) means short signal delays, sharp pictures, and cheap launches — but the satellite races around Earth in about 90 minutes, so it only sees each place briefly.",
  },
  high: {
    "geostationary orbit": "Its orbital period matches Earth's sidereal rotation (23h 56m) at 35,786 km altitude and ~0° inclination, so it remains fixed over one longitude. Ground antennas never need to track it, and it can image its hemisphere continuously — the tradeoff is distance (signal delay ~240 ms round trip and coarser imagery) and no polar coverage.",
    "medium Earth orbit": "MEO (~20,000 km, ~12 h period) balances coverage footprint against signal strength. Navigation constellations use it because 24–30 satellites in inclined planes guarantee ≥4 satellites in view from anywhere — the geometric minimum for solving 3D position plus receiver clock error.",
    "sun-synchronous polar orbit": "Earth's equatorial bulge (J2 perturbation) makes an orbit's plane precess. At ~98° retrograde inclination this precession is tuned to exactly 360°/year, keeping the orbital plane at a fixed angle to the Sun — hence constant local solar time at every crossing, which is essential for comparable imagery and stable thermal/power conditions.",
    "polar low Earth orbit": "High-inclination LEO trades revisit time for full global access: the ground track shifts westward each revolution as Earth rotates ~22.5° per orbit, tiling the whole planet within days.",
    "low Earth orbit": "LEO (300–2,000 km) minimizes launch energy, signal latency, and imaging distance. The cost is atmospheric drag (requiring reboosts below ~500 km), ~90-minute orbits with short ground-station contact windows, and the need for constellations to achieve continuous coverage.",
  },
  college: {
    "geostationary orbit": "GEO: a = 42,164 km, e ≈ 0, i ≈ 0°, period = one sidereal day. Stationkeeping budgets ~50 m/s/yr ΔV, dominated by lunisolar north-south perturbations; end-of-life disposal is a ~300 km supersynchronous graveyard raise per IADC guidelines. Longitudinal slots and frequency coordination are managed through the ITU.",
    "medium Earth orbit": "MEO navigation orbits (GPS: a ≈ 26,560 km, i = 55°, 12 h; Galileo: a ≈ 29,600 km, i = 56°, ~14 h) sit between the Van Allen belts' inner and outer peaks, though still in a harsh radiation environment requiring hardened electronics. Constellation geometry is optimized for GDOP; relativistic corrections (+45.9 μs/day gravitational, −7.2 μs/day velocity time dilation) are applied to the onboard clocks.",
    "sun-synchronous polar orbit": "SSO exploits the J2 zonal harmonic: nodal regression rate Ω̇ = −(3/2) n J2 (Re/p)² cos i is set to +0.9856°/day (360°/yr). For h ≈ 700 km this requires i ≈ 98.2°. Local-time-of-ascending-node (LTAN) choice trades illumination against thermal design; dawn-dusk SSO maximizes solar power for radar missions.",
    "polar low Earth orbit": "Near-polar LEO provides global access with repeat ground tracks selectable via altitude (e.g., Landsat's 233 orbits / 16 days). Drag makes orbit maintenance nontrivial below ~600 km; ΔV budgets scale with the solar cycle's effect on thermospheric density.",
    "low Earth orbit": "LEO dynamics are dominated by J2 precession and atmospheric drag (ρ varies ~2 orders of magnitude across the solar cycle at 400 km). Collision-avoidance and post-mission disposal (≤5-year deorbit under current FCC rules) drive modern constellation design.",
  },
};

const CATEGORY_STORY: Record<SatCategory, Record<Audience, string>> = {
  station: {
    child: "This is a space station — a house in space where astronauts live! They float around, eat floating food, and do science experiments you can't do on the ground.",
    middle: "Space stations are orbiting laboratories where crews live for months, studying how spaceflight affects the human body and running experiments in weightlessness.",
    high: "Crewed stations provide long-duration microgravity for research in human physiology, fluid physics, materials science, and Earth observation, plus a testbed for life-support systems needed for Moon and Mars missions.",
    college: "Continuously crewed LEO platforms enable long-baseline microgravity research (bone densitometry, fluid dynamics, protein crystallization) and closed-loop ECLSS validation. Orbit maintenance counters ~2 km/month of drag decay via periodic reboosts.",
  },
  communication: {
    child: "This satellite is like a mirror for messages! Phone calls, TV shows, and internet bounce off it to reach the other side of the world.",
    middle: "Communication satellites relay signals between places too far apart to connect directly — carrying TV, internet, phone calls, and connecting ships and planes in the middle of the ocean.",
    high: "Comsats receive an uplink signal, shift its frequency, amplify it, and retransmit it down to a coverage footprint. Modern LEO constellations add inter-satellite laser links and phased-array beamforming to route internet traffic through space.",
    college: "Communications payloads span bent-pipe transponders (C/Ku/Ka-band) to regenerative payloads with onboard processing. Link budgets trade EIRP, G/T, and rain fade margins; NGSO constellations manage Doppler, beam handoff every few minutes, and ITU spectrum-sharing (EPFD) constraints.",
  },
  navigation: {
    child: "This satellite tells your family's phone where you are! It shouts the time down from space, and your phone uses it to draw the blue dot on the map.",
    middle: "Navigation satellites broadcast super-precise time signals from atomic clocks. Your phone measures how long signals from at least four satellites take to arrive and calculates its position within a few metres.",
    high: "GNSS satellites broadcast ranging codes and orbital ephemerides synchronized to atomic clocks. Receivers solve for latitude, longitude, altitude, and time from ≥4 pseudoranges; multi-frequency signals correct ionospheric delay.",
    college: "GNSS positioning solves the trilateration system ρᵢ = |r − rᵢ| + c·δt. Error sources: ephemeris (~1 m), ionosphere (dual-frequency eliminates first-order term), troposphere, multipath, and relativistic effects. Carrier-phase differential techniques (RTK/PPP) reach centimetre accuracy.",
  },
  weather: {
    child: "This is a weather-watcher! It looks down at the clouds all day and helps grown-ups know if tomorrow is a beach day or a stay-inside day — and it warns people when big storms are coming.",
    middle: "Weather satellites photograph clouds and measure temperature and moisture through the whole atmosphere. Forecasters feed this into supercomputers to predict weather days ahead and track hurricanes.",
    high: "Weather satellites combine imagers (visible/IR cloud imagery) and sounders (vertical temperature/humidity profiles). Geostationary birds provide continuous regional views for nowcasting; polar orbiters supply the global data that numerical weather prediction models depend on most.",
    college: "Operational meteorology fuses GEO imagery (rapid-scan ABI-class instruments) with LEO hyperspectral IR sounders (IASI/CrIS, thousands of channels) and microwave sounders that penetrate cloud. Data assimilation (4D-Var/EnKF) ingests these radiances directly; satellite data contributes the largest single share of forecast skill.",
  },
  "earth-observation": {
    child: "Think of this satellite like a giant camera flying around Earth! It takes pictures of forests, oceans, and cities so we can take better care of our planet.",
    middle: "This satellite photographs Earth so scientists can study forests, crops, glaciers, and cities — spotting deforestation, measuring floods, and watching how the planet changes year by year.",
    high: "Earth-observation satellites carry multispectral imagers, radar, or altimeters to measure land cover, ocean height, ice thickness, and atmospheric composition. Sun-synchronous orbits keep lighting constant so images taken years apart are scientifically comparable.",
    college: "EO missions span passive optical (multispectral/hyperspectral push-broom imagers), active SAR (interferometry resolves mm-scale deformation), and radar/lidar altimetry. Radiometric calibration and orbit determination (via GNSS/DORIS/SLR) are the accuracy bottlenecks; data feeds land-cover classification, carbon accounting, and climate data records.",
  },
  scientific: {
    child: "This is a science explorer! Instead of looking down at Earth, most of these look out into space — at stars, black holes, and faraway worlds.",
    middle: "Scientific satellites are space observatories and physics labs. Above the blurry, glowing atmosphere they can see kinds of light — X-rays, gamma rays, infrared — that never reach the ground.",
    high: "Space-based observatories escape atmospheric absorption and turbulence. Orbit choice follows the science: high elliptical orbits maximize time outside the radiation belts, low-inclination LEO minimizes background for high-energy astronomy.",
    college: "Observatory design trades orbit (LEO/HEO/libration points) against thermal stability, radiation background, downlink volume, and serviceability. Pointing systems combine reaction wheels, star trackers, and fine-guidance sensors achieving sub-arcsecond stability.",
  },
  military: {
    child: "This is a satellite that helps keep countries safe. It carries super-secret cameras or radios. Most things about it are a mystery!",
    middle: "Military satellites handle secure communications, reconnaissance photography, missile warning, and navigation for armed forces. Their exact abilities are usually classified.",
    high: "Military space assets include IMINT/SIGINT collection, protected communications with anti-jam waveforms, infrared missile-warning sensors, and hardened navigation. Orbits are chosen per mission: LEO for imaging detail, GEO for persistent coverage.",
    college: "Defense space architecture spans electro-optical/radar IMINT (KH-11-class, ~2.4 m apertures, ~10 cm GSD), ELINT constellations, EHF protected comms (frequency-hopped, nulling antennas), and OPIR missile warning. Resilience trends favor proliferated LEO over exquisite monoliths.",
  },
  amateur: {
    child: "Students and space fans built this one themselves — some are as small as a lunchbox! People talk to each other through it using walkie-talkie radios.",
    middle: "Amateur radio satellites are built by volunteers, universities, and students. Ham radio operators around the world use them as free relays to talk across continents — some have even called astronauts.",
    high: "AMSAT satellites carry transponders that relay amateur-band signals (VHF/UHF). CubeSat standardization made them a training ground for engineers — many aerospace careers started with a university CubeSat.",
    college: "Amateur payloads (linear transponders, FM repeaters, digipeaters) operate in coordinated amateur allocations (145/435 MHz). The CubeSat form factor (1U = 10 cm³, ~1.3 kg) plus rideshare launch cut entry cost below $100k, seeding today's smallsat industry.",
  },
};

const AUDIENCE_LABEL: Record<Audience, string> = {
  child: "Explained for kids",
  middle: "Middle-school level",
  high: "High-school level",
  college: "College / advanced level",
};

export function localExplain(req: AiExplainRequest): string {
  const { satellite: sat, audience } = req;
  const info = CATALOG[sat.noradId];
  const meta = CATEGORY_META[sat.category];
  const oc = orbitClass(sat.altitudeKm, sat.inclinationDeg);
  const parts: string[] = [];

  parts.push(`### ${meta.emoji} ${sat.name}\n*${AUDIENCE_LABEL[audience]}*\n`);

  if (info) {
    parts.push(`**What it does** — ${info.mission}`);
    parts.push(`\n${CATEGORY_STORY[sat.category][audience]}`);
    parts.push(`\n**Why it was launched** — ${info.purpose}`);
    parts.push(`\n**Who owns it** — ${info.operator} (${info.country}), launched ${fmtDate(info.launchDate)}.`);
    parts.push(`\n**How it works** — ${info.how}`);
    parts.push(`\n**Why this orbit** — ${info.orbitRationale}`);
    parts.push(`\n${ORBIT_EXPLAIN[audience][oc]}`);
    if (info.sensors?.length) parts.push(`\n**Onboard equipment** — ${info.sensors.join(" · ")}`);
    parts.push(`\n**Still active?** — ${statusLine(info.status, audience)}`);
    parts.push(`\n**Interesting facts**\n${info.funFacts.map((f) => `- ${f}`).join("\n")}`);
    if (info.similar.length) parts.push(`\n**Similar satellites** — ${info.similar.join(", ")}`);
  } else {
    parts.push(CATEGORY_STORY[sat.category][audience]);
    const owner = [sat.operator, sat.country].filter(Boolean).join(", ");
    if (owner) parts.push(`\n**Who owns it** — ${owner}${sat.launchDate ? `, launched ${fmtDate(sat.launchDate)}` : ""}.`);
    parts.push(`\n**Its orbit** — ${sat.name} flies in a ${oc}${sat.altitudeKm ? ` about ${Math.round(sat.altitudeKm).toLocaleString()} km up` : ""}${sat.periodMin ? `, circling Earth every ${formatPeriod(sat.periodMin)}` : ""}${sat.speedKmS ? ` at ${sat.speedKmS.toFixed(1)} km/s` : ""}.`);
    parts.push(`\n${ORBIT_EXPLAIN[audience][oc]}`);
    parts.push(`\n**About this type** — ${meta.blurb}`);
  }

  if (sat.speedKmS && audience === "child") {
    parts.push(`\n🚀 Right now it's zooming at about **${Math.round(sat.speedKmS * 3600).toLocaleString()} km per hour** — hundreds of times faster than a car on the highway!`);
  }

  return parts.join("\n");
}

function statusLine(status: "active" | "inactive" | "decayed", audience: Audience): string {
  if (status === "active") return "Yes — it is operational and doing its job right now.";
  if (status === "inactive")
    return audience === "child"
      ? "No — it's 'asleep' now. It still circles the Earth, but it stopped talking to us."
      : "No — the mission has ended, but the satellite remains in orbit as an inactive object (and a debris concern).";
  return "No — it has re-entered the atmosphere and no longer exists.";
}

function fmtDate(d?: string): string {
  if (!d) return "unknown date";
  const dt = new Date(d + "T00:00:00Z");
  return dt.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

function formatPeriod(min: number): string {
  if (min < 200) return `${Math.round(min)} minutes`;
  if (min < 2880) return `${(min / 60).toFixed(1)} hours`;
  return `${(min / 1440).toFixed(1)} days`;
}

/* ------------------------------------------------------------------ */
/*  Ask-AI knowledge base                                              */
/* ------------------------------------------------------------------ */

interface KbEntry {
  keywords: string[];
  answer: Record<Audience, string>;
}

const KB: KbEntry[] = [
  {
    keywords: ["why", "gps", "high|medium|meo|far"],
    answer: {
      child: "GPS satellites fly really high — about 20,000 km up — so each one can 'see' a huge piece of the Earth at once. It's like standing on a tall mountain: the higher you are, the more you can see! Because each satellite covers so much ground, only about 30 of them can watch the whole world.",
      middle: "GPS satellites orbit at ~20,200 km so each one covers a huge footprint. Your position fix needs signals from at least 4 satellites at once — from that height, just 24–31 satellites guarantee that anywhere on Earth, anytime. If they flew low like the ISS, you'd need hundreds. If they were geostationary, they couldn't cover the poles and the geometry would be poor.",
      high: "GPS uses ~20,200 km MEO (12-hour orbits) as a geometric sweet spot: each satellite's footprint covers ~38% of Earth, so 24 satellites in 6 planes keep ≥4 in view everywhere — the minimum needed to solve for x, y, z, and receiver clock bias. MEO also gives slow-changing geometry (better accuracy), predictable orbits for precise ephemerides, and manageable signal power.",
      college: "The 12-h semi-synchronous MEO (a ≈ 26,560 km) optimizes GDOP across the globe with a 24-slot constellation while keeping Doppler and ephemeris prediction tractable. It sits in a relatively benign gap in the Van Allen belts, offers repeat ground tracks (2 orbits/sidereal day) simplifying coverage planning, and keeps free-space path loss compatible with ~27 W transmit power reaching receivers at −128 dBm.",
    },
  },
  {
    keywords: ["weather", "hurricane|storm|predict|forecast"],
    answer: {
      child: "Weather satellites are like guards watching the ocean where hurricanes are born. They take pictures of the clouds every few minutes. When they see clouds start to spin into a pinwheel shape, scientists know a hurricane is forming — days before it reaches anyone's home!",
      middle: "Geostationary weather satellites (like GOES) photograph the same ocean every 30 seconds to few minutes, so forecasters watch storms spin up in real time. Polar satellites measure temperature and moisture through the whole atmosphere. Supercomputers combine all of it to predict a hurricane's path days in advance — that's what makes evacuation warnings possible.",
      high: "Hurricane forecasting combines GEO imagery (cloud-top cooling and structure reveal intensification), microwave sounders that see through clouds to the warm core, and scatterometers measuring sea-surface winds. These observations initialize numerical models; satellite data assimilation is the main reason track forecasts improved from ~500 km error (1990) to ~100 km (today) at 72 hours.",
      college: "Satellite inputs to TC forecasting: GEO rapid-scan vis/IR for CDO structure and Dvorak intensity estimates, 37/85 GHz microwave for eyewall structure, scatterometry (ASCAT) for the surface wind field, GNSS radio occultation for thermodynamic profiles, and altimetry for ocean heat content along the track. Ensemble NWP assimilates these via 4D-Var; OSEs show polar-orbiter radiances are the single highest-impact data source.",
    },
  },
  {
    keywords: ["why|how", "stay|remain|keep", "orbit|falling|up"],
    answer: {
      child: "Here's the fun secret: satellites ARE falling — all the time! But they're also moving sideways super fast. Imagine throwing a ball so hard that by the time it falls, the Earth's surface has curved away underneath it. It keeps falling around the Earth forever and never lands. That's an orbit!",
      middle: "A satellite stays up because it's moving sideways at about 7.8 km/s. Gravity constantly pulls it down, but it moves forward so fast that the Earth curves away beneath it at the same rate it falls. It's permanently falling *around* the planet. That's also why astronauts float — they're in free fall, not in zero gravity.",
      high: "Orbit is free fall with enough tangential velocity that the trajectory's curvature matches Earth's. For a circular orbit, gravity provides exactly the centripetal force: GMm/r² = mv²/r, giving v = √(GM/r) ≈ 7.7 km/s at 400 km. No thrust is needed to stay up — only occasionally to counteract the thin atmosphere's drag at low altitudes.",
      college: "An orbit is a solution to the two-body problem: a conic section with Earth's center at one focus. Circular velocity v = √(μ/r); the vis-viva equation v² = μ(2/r − 1/a) governs all cases. 'Staying up' requires no energy input in an ideal two-body field; real LEO satellites budget ΔV only for drag makeup and perturbation management (J2, lunisolar, SRP).",
    },
  },
  {
    keywords: ["collide|collision|crash|hit", "satellite|each other|debris"],
    answer: {
      child: "It's very rare, but yes — space can have traffic accidents! In 2009 two satellites bumped into each other and broke into thousands of pieces. That's why people on the ground act like air-traffic controllers for space, warning satellites to scoot out of the way when something comes close.",
      middle: "Yes. In 2009, the active Iridium 33 and a dead Russian satellite collided at 42,000 km/h, creating ~2,000 trackable fragments. Space agencies track over 30,000 objects with radar and issue collision warnings; satellites like the ISS perform avoidance maneuvers several times a year. The nightmare scenario — collisions creating debris that causes more collisions — is called Kessler syndrome.",
      high: "Orbital collisions happen at km/s closing speeds, so even a 1 cm bolt carries the energy of a hand grenade. Conjunction assessment screens tracked objects daily; operators maneuver when collision probability exceeds ~1 in 10,000. The concern is Kessler syndrome: above a critical debris density, fragmentation collisions become self-sustaining, potentially rendering orbits unusable.",
      college: "Conjunction analysis propagates covariance ellipsoids to compute Pc; typical maneuver thresholds are 10⁻⁴. The 2009 Iridium–Cosmos event (~11.7 km/s closing) and the 2007 Chinese ASAT test each added >2,000 catalogued fragments. NASA's ORDEM and ESA's MASTER model the sub-trackable (<10 cm) population — the dominant mission-ending risk. Mitigation: 25-year (now 5-year) post-mission disposal rules, passivation, and emerging active debris removal (ClearSpace-1, ADRAS-J).",
    },
  },
  {
    keywords: ["how long", "last|live|lifetime|work"],
    answer: {
      child: "Most satellites work for about 5 to 15 years — like a family car. Some little ones only last a year or two, and some tough old ones keep going for decades. One ham-radio satellite from 1974 still works when the sun shines on it!",
      middle: "Design lifetimes range from 1–2 years for CubeSats to 15+ years for big geostationary satellites. What ends a mission: running out of maneuvering fuel, batteries wearing out from thousands of charge cycles, electronics damaged by radiation, or simply obsolescence. Many satellites far outlive their design life — Hubble is 35+ years old.",
      high: "Lifetime drivers: propellant for stationkeeping (often the hard limit in GEO), battery degradation (~30,000 LEO eclipse cycles over 5 years), solar array output loss (~2–3%/year from radiation), and component failures. LEO satellites below ~500 km also face orbital decay — the ISS would reenter within a couple of years without reboosts.",
      college: "GEO comsats are typically fuel-limited: ~50 m/s/yr NS stationkeeping dominates; electric propulsion (Isp ~1,500–4,000 s) has stretched lifetimes past 20 years. LEO reliability is driven by TID and SEE radiation effects, Li-ion capacity fade, and mechanism wear. End-of-life: GEO graveyard raise (~11 m/s) with passivation, or LEO deorbit to comply with the 5-year rule; natural decay time scales from weeks (300 km) to millennia (1,000+ km).",
    },
  },
  {
    keywords: ["what happens|dead|stop working|die|retire|end", "satellite"],
    answer: {
      child: "When a satellite gets old, its team gives it one last job. Low-flying ones do a big dive into the air and burn up like a shooting star (over the empty ocean, so nothing lands on anyone). Very high ones get pushed a little higher into a 'sleepy parking lot' orbit and switched off forever.",
      middle: "Two retirements are possible. Low satellites are steered down to burn up in the atmosphere — big ones like space stations are aimed at 'Point Nemo,' the most remote spot in the Pacific. High geostationary satellites can't come down (too much fuel needed), so they climb ~300 km higher into a 'graveyard orbit' and are switched off. Dead satellites that just stay put become dangerous space junk.",
      high: "End-of-life planning is now a legal requirement in many jurisdictions. LEO: deorbit burn or drag-induced decay within 5 years (per current FCC rules); large vehicles perform targeted reentries over the South Pacific. GEO: a graveyard raise ~300 km above the belt plus passivation (venting propellant, discharging batteries) to prevent explosions. Uncontrolled derelicts like Envisat remain collision hazards for over a century.",
      college: "Disposal per IADC guidelines: LEO ≤5-year decay (post-2024 FCC licensing), GEO re-orbit ΔH ≥ 235 km + (1000·Cr·A/m), plus passivation. Casualty risk for reentry must be <1:10,000, driving design-for-demise or controlled entry at Point Nemo (48.9°S 123.4°W). Emerging paradigms: drag sails, capture interfaces for ADR, and refueling/servicing (MEV-1/2 already extended two Intelsats' lives).",
    },
  },
  {
    keywords: ["iss|space station", "different|special|why|unique"],
    answer: {
      child: "The ISS is special because it's the only satellite with people living inside! It's as big as a football field, built by 15 countries working together, and astronauts have lived there nonstop for over 25 years. You can even see it from your backyard at night — it looks like a bright star that moves.",
      middle: "The ISS is unique in scale and purpose: a 420-tonne, football-field-sized laboratory assembled in orbit from 40+ launches by 15 countries, continuously inhabited since November 2000. Unlike other satellites it's crewed, so it's designed around keeping humans alive — air, water recycling, exercise gear — and it needs regular cargo deliveries and altitude boosts.",
      high: "The ISS differs from ordinary satellites in almost every design driver: life support (closed-loop water recovery ~90%, CO₂ scrubbing), human-rated safety redundancy, huge power (~120 kW arrays), microgravity vibration isolation for experiments, continuous resupply logistics, and international governance. Its 51.6° inclination was a compromise allowing both US and Russian launch sites to reach it.",
      college: "As a crewed platform, ISS operations diverge sharply from robotic satellites: ~7 t/yr propellant/logistics, MMOD shielding (Whipple bumpers), debris avoidance maneuvers with crew shelter-in-place procedures, and an ECLSS closing the water loop to ~98% (post-2023 upgrades). Its research role (NIH-partnered human physiology, cold atom lab, external Earth-science payloads) and its function as a commercial-LEO transition anchor (CLD program pre-2030 deorbit via a SpaceX-built USDV) make it programmatically unique.",
    },
  },
  {
    keywords: ["starlink", "internet|work|how"],
    answer: {
      child: "Starlink is like a huge team of thousands of little satellites playing catch with your internet! Your house has a small dish that talks to whichever satellite is passing overhead. The satellites pass your messages to each other with lasers until they reach the right place. Because they fly low and there are so many, the internet feels fast.",
      middle: "Starlink works with thousands of satellites at ~550 km. Your dish is a phased array — it steers its beam electronically to track satellites racing across the sky, switching to a new one every few minutes. Satellites relay data by laser to one another and down to ground stations connected to the internet. Flying low keeps the delay to ~25–40 ms, similar to regular broadband, versus ~600 ms for old geostationary satellite internet.",
      high: "Starlink's architecture: Ku-band user links from phased-array terminals, Ka-band gateway links, and optical inter-satellite links forming a mesh network in orbit. At 550 km, one-way latency is ~2 ms of propagation plus processing — enabling ~25–40 ms round trips. Coverage requires thousands of satellites because each one's footprint sweeps the ground at 7.6 km/s; capacity scales with satellite count and spectrum reuse via narrow steered beams.",
      college: "Starlink is an NGSO mega-constellation (~550 km shells at 53°/70°/97.6°) using DTC-capable phased arrays, ~100 Gbps-class optical ISLs, and autonomous collision avoidance. Key systems problems: beam scheduling and handover (~15 satellite passes/hour per user), EPFD compliance to protect GSO arcs, thermospheric drag management with krypton/argon Hall thrusters, and demisability for the ~5-year replacement cycle. The ISL mesh enables lower theoretical long-haul latency than terrestrial fiber (c in vacuum vs. ~0.67c in glass).",
    },
  },
  {
    keywords: ["geostationary|geosynchronous", "what|how|why|orbit"],
    answer: {
      child: "Imagine a merry-go-round: if you run around it exactly as fast as it spins, you always stay in front of the same horse! A geostationary satellite circles Earth exactly as fast as Earth spins, so from the ground it looks like it's standing still in the sky. That's why TV dishes never have to move.",
      middle: "A geostationary satellite orbits at exactly the speed Earth rotates, 35,786 km above the equator, completing one orbit per day. From the ground it appears fixed at one point in the sky — so satellite dishes can be bolted in place, and weather satellites can stare at the same hemisphere 24/7.",
      high: "At a = 42,164 km the orbital period equals Earth's sidereal day (23h 56m 4s). With zero inclination and eccentricity, the satellite's ground position is a fixed point on the equator. Uses: broadcast, meteorology, missile warning. Limits: 240 ms round-trip latency, no polar coverage, and a single crowded ring — slots are internationally coordinated.",
      college: "GEO requires i ≈ 0°, e ≈ 0, a = 42,164 km. Perturbations: lunisolar gravity drives inclination at ~0.85°/yr (NS stationkeeping ~47 m/s/yr), Earth's triaxiality causes longitudinal drift toward stable points at 75°E/105°W (EW SK ~2 m/s/yr), and SRP perturbs eccentricity. Inclined GSO with figure-eight ground tracks is accepted late in life to save fuel.",
    },
  },
  {
    keywords: ["polar|sun-synchronous|sun synchronous", "orbit|why|what"],
    answer: {
      child: "A polar orbit goes over the North Pole and South Pole, up and over, again and again. While the satellite loops, the Earth slowly spins underneath it — so bit by bit, the satellite gets to look at every single part of the world, like peeling an orange in one long strip!",
      middle: "Polar orbits fly pole-to-pole while Earth rotates underneath, letting one satellite see the entire planet. Sun-synchronous orbits are a clever version tilted just right so the satellite always passes overhead at the same local time — the lighting is identical in every photo, which is perfect for spotting changes.",
      high: "A sun-synchronous orbit uses Earth's equatorial bulge to precess its plane 360° per year, matching the Sun's apparent motion. Result: constant local solar time at every equator crossing (e.g., always 10:30 a.m.). Nearly every imaging satellite uses SSO because consistent illumination makes years of imagery directly comparable.",
      college: "SSO condition: Ω̇ = 0.9856°/day via J2 precession, requiring cos i ∝ −a^(7/2); e.g., i = 97.4° at 550 km, 98.2° at 700 km, 98.7° at 800 km. LTAN selection trades cloud climatology (morning imaging), thermal stability, and power (dawn-dusk orbits give near-continuous sunlight, favored by SAR missions with kW-class transmitters).",
    },
  },
  {
    keywords: ["escape velocity|escape", "speed|leave|earth"],
    answer: {
      child: "Escape velocity is how fast you must throw something so it never falls back — about 11 km every second, or 40 times faster than a jet plane! Throw slower and it comes back down or circles the Earth. Throw at escape speed and it says goodbye to Earth forever.",
      middle: "Escape velocity from Earth's surface is 11.2 km/s (about 40,000 km/h). Below it, you fall back or enter orbit; at or above it, you leave Earth's gravity permanently. That's the speed missions to the Moon or Mars must reach — and why those rockets need to be so much bigger than ones that just reach orbit at 7.8 km/s.",
      high: "Escape velocity comes from energy conservation: kinetic energy must equal gravitational binding energy, ½mv² = GMm/r, giving v = √(2GM/r) = 11.2 km/s at Earth's surface — exactly √2 times circular orbital velocity at any radius. Direction doesn't matter (ignoring the atmosphere); it's a scalar energy condition.",
      college: "v_esc = √(2μ/r) marks the parabolic boundary (specific orbital energy ε = 0) between bound ellipses (ε < 0) and hyperbolic escape (ε > 0, v∞ = √(v² − v_esc²)). Mission design works in C3 = v∞²: ~0 for lunar transfer, 8–16 km²/s² for Mars. Oberth effect makes burns deepest in the gravity well most efficient — why escape stages ignite at perigee.",
    },
  },
  {
    keywords: ["see|visible|spot|watch", "iss|station|satellite", "sky|night|eye"],
    answer: {
      child: "Yes, you can see satellites — for real! Just after sunset, look up: a steady bright 'star' gliding across the sky is a satellite reflecting sunlight. The Space Station is the brightest one of all. It crosses the whole sky in about five minutes. Try waving at the astronauts!",
      middle: "Satellites are visible when you're in darkness but they're still in sunlight — roughly the first hours after sunset or before sunrise. The ISS is brighter than any star, taking ~5 minutes to cross the sky. Use OrbitAI's Sky Finder (or apps like Heavens-Above) to get pass predictions for your location. If a 'star' moves steadily and doesn't blink, it's a satellite; if it blinks, it's a plane.",
      high: "Satellite visibility requires the observer in twilight/darkness while the satellite at 400+ km altitude remains sunlit. Brightness depends on size, altitude, and phase angle: the ISS reaches magnitude −4 (Venus-like). A pass's maximum elevation determines quality — 80°+ passes go nearly overhead. Starlink satellites appear as trains shortly after launch, before raising and orienting to reduce reflectivity.",
      college: "Visual magnitude m = m₀ + 5log₁₀(d/1000 km) + phase-function terms; the ISS's ~2,500 m² of solar array yields m ≈ −4 at favorable phase. Pass prediction propagates TLEs (SGP4) against the observer's topocentric frame, filtering for solar depression angle (−6° to −18°) and satellite illumination (outside Earth's cylindrical shadow). Flares from flat reflective surfaces can reach m = −8 (historic Iridium flares).",
    },
  },
  {
    keywords: ["how many|number", "satellites|orbit|space"],
    answer: {
      child: "There are about 10,000 working satellites flying around Earth right now — and more join every week! Most of them are internet satellites. There are also lots of old, sleeping satellites and pieces of space junk that we keep an eye on.",
      middle: "As of the mid-2020s there are roughly 10,000+ active satellites, over half of them Starlink. Add several thousand dead satellites and ~35,000 tracked debris objects larger than 10 cm. It's getting crowded — which is why new rules require satellites to clean up after themselves.",
      high: "The active population passed 10,000 around 2024–2025, dominated by commercial LEO broadband constellations. Surveillance networks track ~35,000–45,000 objects >10 cm; statistical models estimate ~1 million fragments >1 cm — each capable of destroying a satellite at orbital speeds. Annual launch mass is now dominated by constellation replenishment.",
      college: "Space situational awareness catalogs (18 SDS, EU SST) maintain ~45k objects with radar/optical fences (Space Fence at Kwajalein contributes sub-10 cm sensitivity in LEO). Population growth is constellation-driven; licensed filings exceed 60k satellites. Debris environment models (ORDEM 3.2, MASTER-8) inform shielding design; LEO spatial density near 550 km and 850 km is the key sustainability concern.",
    },
  },
  {
    keywords: ["space junk|debris|garbage|trash", "problem|much|danger"],
    answer: {
      child: "Space junk is all the broken bits floating around up there — old satellites, rocket pieces, even a lost astronaut glove! It matters because even a tiny fleck of paint moving super fast can dent a spaceship window. So scientists track the junk and new satellites promise to clean up after themselves.",
      middle: "Space debris includes dead satellites, spent rocket stages, and fragments from explosions and collisions — about 35,000 tracked pieces plus around a million too small to track. At 28,000 km/h, a 1 cm bolt hits like a grenade. The ISS dodges debris several times a year and its windows have chips from paint flecks.",
      high: "Debris is a long-term sustainability problem: high-value orbits (550 km, 850 km SSO) already have elevated collision risk, and fragments persist for decades to centuries depending on altitude. Mitigation: post-mission disposal rules, passivation to prevent explosions, collision avoidance screening. Remediation (active debris removal) is in early demonstration.",
      college: "The debris population's growth is governed by launch rate, explosion rate (~250 fragmentation events to date), and collision cascading (Kessler-Cour-Palais). LEGEND-class evolutionary models suggest ~5 large-object removals/year could stabilize LEO. Key legal gap: no binding international ADR framework; liability follows the 1972 Convention. Hypervelocity impact protection uses Whipple/stuffed-Whipple shielding effective to ~1 cm.",
    },
  },
  {
    keywords: ["launch|rocket", "how|work|space|get"],
    answer: {
      child: "A rocket works like letting go of a blown-up balloon — air rushes out the back and the balloon zooms forward! Rockets burn fuel and shoot hot gas down, which pushes the rocket up. But here's the trick: to stay in space, the rocket mostly needs to go sideways super fast, not just up!",
      middle: "Rockets work by Newton's third law: throw mass out the back (hot exhaust), get pushed forward. Reaching space is easy — staying there is hard. A rocket climbs above the atmosphere, then pitches over and accelerates sideways to 7.8 km/s so it falls around Earth instead of back onto it. Most of the fuel is spent on that sideways speed.",
      high: "A launch vehicle solves the rocket equation: Δv = Isp·g₀·ln(m₀/m_f). Orbit requires ~9.4 km/s of Δv (7.8 km/s orbital velocity + gravity and drag losses), which forces staging — dropping empty tanks so later engines push less dead mass. The gravity turn trajectory transitions from vertical (clearing dense atmosphere) to horizontal acceleration.",
      college: "Ascent design minimizes losses: gravity (~1.2 km/s), drag (~0.1–0.3 km/s, driving max-Q throttling), and steering. Staging optimality follows from Δv partitioning with distinct Isp/structural ratios (Lagrange multipliers). Reusability (propulsive landing) sacrifices ~30% of expendable payload for booster recovery; launch to inclination i from latitude φ requires i ≥ φ, with plane changes costing 2v·sin(Δi/2) — why launch sites sit near the equator.",
    },
  },
  {
    keywords: ["orbital decay|decay|reenter|reentry|fall back|burn up"],
    answer: {
      child: "Very low satellites are always brushing against a tiny bit of leftover air. It slows them down little by little, so they sink lower and lower — until one day they dive into the thick air and burn up in a bright streak, like a shooting star!",
      middle: "Below ~600 km there's still a wisp of atmosphere. Every lap, drag steals a bit of speed, lowering the orbit — and lower means MORE air, so decay accelerates. Eventually the satellite reenters and burns up from friction heating. The ISS loses ~2 km of altitude a month and needs regular engine boosts to stay up.",
      high: "Orbital decay is a feedback loop: drag reduces energy → lower orbit → exponentially denser atmosphere → more drag. Decay time ranges from weeks at 300 km to centuries at 1,000 km, varying with the solar cycle (solar max heats and inflates the thermosphere — a 2022 storm downed 38 freshly launched Starlinks). Reentry heating peaks around 70–80 km; most satellites fully ablate.",
      college: "Decay follows da/dt = −√(μa)·ρ·(C_D·A/m); ballistic coefficient m/(C_D·A) and thermospheric density (NRLMSISE-00, driven by F10.7 and Kp) set the timescale. Reentry casualty analysis (ORSAT/DRAMA) determines demisability; titanium tanks and reaction wheels are common survivors, motivating design-for-demise. Deorbit compliance now targets ≤5 years post-mission in LEO.",
    },
  },
];

const GENERIC_ANSWER: Record<Audience, string> = {
  child: "Great question! Here's the big picture: satellites are machines we send to circle the Earth. They stay up by moving sideways super fast — always falling, but never landing. Different jobs need different heights: close for sharp photos, super high to hover over one spot. Try clicking a satellite on the globe and I'll tell you its story!",
  middle: "Good question! Key ideas that answer most satellite questions: (1) Satellites stay in orbit by moving ~7.8 km/s sideways — they fall around Earth, not onto it. (2) Orbit height is chosen for the job: low for detail and low lag, medium for navigation coverage, geostationary to hover over one region. (3) Everything up there is tracked by radar to prevent collisions. Select a satellite on the globe for its specific story!",
  high: "I don't have a specific canned answer for that one, but the fundamentals usually apply: orbital mechanics is free-fall ballistics (v = √(μ/r) for circular orbits); orbit selection trades altitude against coverage, resolution, latency, and radiation; and operational concerns center on power, thermal, link budgets, and debris. Ask about GPS, weather satellites, Starlink, orbits, debris, or launches for a deeper dive — or select a satellite for specifics.",
  college: "That's outside my local knowledge base (running without an LLM API key — set ANTHROPIC_API_KEY for free-form answers). I can go deep on: GNSS architecture, SSO/J2 perturbations, GEO stationkeeping, constellation design, debris environment modeling, launch vehicle staging, and satellite EOL practices. Or select any satellite on the globe for a grounded technical briefing.",
};

export function localChat(req: AiChatRequest): string {
  const q = req.question.toLowerCase();
  let best: KbEntry | null = null;
  let bestScore = 0;
  for (const entry of KB) {
    let score = 0;
    for (const kw of entry.keywords) {
      const opts = kw.split("|");
      if (opts.some((o) => q.includes(o))) score++;
    }
    if (score >= Math.min(2, entry.keywords.length) && score > bestScore) {
      best = entry;
      bestScore = score;
    }
  }
  const body = best ? best.answer[req.audience] : GENERIC_ANSWER[req.audience];
  const ctx = req.satelliteContext ? `\n\n*(Currently viewing: ${req.satelliteContext})*` : "";
  return body + ctx;
}
