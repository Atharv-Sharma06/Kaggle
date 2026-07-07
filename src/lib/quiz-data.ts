export type Difficulty = "beginner" | "intermediate" | "advanced";

export interface QuizQuestion {
  q: string;
  options: string[];
  answer: number; // index into options
  explain: string;
  difficulty: Difficulty;
}

export const QUIZ: QuizQuestion[] = [
  // ---- Beginner ----
  {
    q: "Why do satellites stay in orbit instead of falling down?",
    options: [
      "They are above gravity",
      "They move sideways so fast they keep missing the Earth as they fall",
      "Rocket engines hold them up",
      "They are lighter than air",
    ],
    answer: 1,
    explain: "Satellites are always falling — but they move sideways at ~7.8 km/s, so the Earth curves away beneath them as fast as they fall. That endless falling-around is an orbit.",
    difficulty: "beginner",
  },
  {
    q: "What does the ISS primarily do?",
    options: [
      "Broadcasts satellite TV",
      "Takes spy photos",
      "Hosts astronauts doing science experiments in weightlessness",
      "Provides GPS signals",
    ],
    answer: 2,
    explain: "The International Space Station is a laboratory where crews live for months, studying how microgravity affects the human body, materials, fluids, and plants.",
    difficulty: "beginner",
  },
  {
    q: "Which orbit lets a weather satellite stare at the same spot on Earth all day?",
    options: ["Low Earth orbit", "Polar orbit", "Geostationary orbit", "Lunar orbit"],
    answer: 2,
    explain: "At 35,786 km above the equator, a satellite circles exactly as fast as Earth spins — so it hovers over one spot, perfect for continuously watching storms.",
    difficulty: "beginner",
  },
  {
    q: "About how fast does the ISS travel?",
    options: ["800 km/h", "7,000 km/h", "28,000 km/h", "300,000 km/h"],
    answer: 2,
    explain: "The ISS moves at about 7.66 km/s ≈ 28,000 km/h, circling the whole planet every ~92 minutes and seeing 16 sunrises a day.",
    difficulty: "beginner",
  },
  {
    q: "What was the first human-made satellite?",
    options: ["Explorer 1", "Sputnik 1", "Vanguard 1", "Telstar 1"],
    answer: 1,
    explain: "The Soviet Union launched Sputnik 1 on October 4, 1957 — a beeping metal ball that kicked off the Space Age.",
    difficulty: "beginner",
  },
  {
    q: "Can you see satellites with your naked eye?",
    options: [
      "Never — they're too small",
      "Yes — as steady moving 'stars', especially after sunset",
      "Only with radio antennas",
      "Only during the day",
    ],
    answer: 1,
    explain: "Just after sunset you're in darkness while satellites overhead still catch sunlight. The ISS is brighter than any star and crosses the sky in about five minutes.",
    difficulty: "beginner",
  },
  {
    q: "What happens to most old, low-flying satellites at the end of their lives?",
    options: [
      "They fly to the Moon",
      "They burn up in the atmosphere like shooting stars",
      "Astronauts collect them",
      "They stop moving and hover",
    ],
    answer: 1,
    explain: "Thin air at low altitudes slowly drags satellites down until they reenter and burn up from friction heating — big ones are aimed at the empty South Pacific.",
    difficulty: "beginner",
  },
  {
    q: "Roughly how many working satellites orbit Earth today?",
    options: ["About 100", "About 1,000", "Over 10,000", "About a million"],
    answer: 2,
    explain: "The active population passed 10,000 in the mid-2020s — more than half of them Starlink internet satellites.",
    difficulty: "beginner",
  },

  // ---- Intermediate ----
  {
    q: "Why are GPS satellites in medium Earth orbit (~20,200 km)?",
    options: [
      "It's the cheapest orbit to reach",
      "Each satellite covers a huge area, so ~24-31 satellites can guarantee 4 in view everywhere",
      "There's no radiation there",
      "They need to be close to cell towers",
    ],
    answer: 1,
    explain: "Your receiver needs signals from at least 4 satellites at once. From 20,200 km each satellite sees ~38% of Earth, so a small constellation covers the globe. In LEO you'd need hundreds.",
    difficulty: "intermediate",
  },
  {
    q: "Which orbit is best for satellites that photograph Earth's surface for change detection?",
    options: [
      "Geostationary orbit",
      "Sun-synchronous polar orbit",
      "Equatorial low orbit",
      "Highly elliptical orbit",
    ],
    answer: 1,
    explain: "Sun-synchronous orbits cross every location at the same local solar time, so lighting and shadows match between images taken years apart — essential for comparing them.",
    difficulty: "intermediate",
  },
  {
    q: "What is 'escape velocity' from Earth's surface?",
    options: ["7.8 km/s", "11.2 km/s", "300 km/s", "The speed of sound"],
    answer: 1,
    explain: "At 11.2 km/s (about 40,000 km/h) an object's kinetic energy equals its gravitational binding energy — it leaves Earth permanently. Orbiting only takes ~7.8 km/s.",
    difficulty: "intermediate",
  },
  {
    q: "Why does Starlink use ~550 km orbits instead of geostationary orbit for internet?",
    options: [
      "GEO is full",
      "Lower orbits mean much shorter signal delay (~25 ms vs ~600 ms)",
      "Satellites are invisible at 550 km",
      "There's more solar power in LEO",
    ],
    answer: 1,
    explain: "Radio waves take ~240 ms for a GEO round trip — laggy for video calls and gaming. From 550 km the delay is comparable to cable internet, but you need thousands of satellites for coverage.",
    difficulty: "intermediate",
  },
  {
    q: "The 2009 Iridium-Cosmos event was significant because it was…",
    options: [
      "The first satellite launch failure",
      "The first accidental collision between two satellites",
      "The first satellite hacking",
      "The first reentry over land",
    ],
    answer: 1,
    explain: "Active Iridium 33 and the dead Cosmos 2251 collided at ~42,000 km/h, creating about 2,000 tracked fragments — a wake-up call for space traffic management.",
    difficulty: "intermediate",
  },
  {
    q: "Why do astronauts on the ISS float?",
    options: [
      "There is no gravity in space",
      "They are in continuous free fall along with the station",
      "Magnetic boots are turned off",
      "Air pressure pushes them up",
    ],
    answer: 1,
    explain: "Gravity at ISS altitude is still ~90% of surface gravity! The station and everything in it are falling around Earth together — free fall feels like weightlessness.",
    difficulty: "intermediate",
  },
  {
    q: "What limits the lifetime of most big geostationary satellites?",
    options: [
      "Running out of stationkeeping fuel",
      "Solar panels snapping off",
      "Software licenses expiring",
      "Micrometeorite sandblasting",
    ],
    answer: 0,
    explain: "GEO satellites burn ~50 m/s of propellant per year fighting orbital perturbations. When the tank runs low, they use the last fuel to climb into a graveyard orbit.",
    difficulty: "intermediate",
  },
  {
    q: "What is a 'Starlink train'?",
    options: [
      "A cargo vehicle",
      "A line of freshly launched satellites moving across the sky together",
      "An orbital railway concept",
      "Ground infrastructure",
    ],
    answer: 1,
    explain: "Each launch releases ~20-60 satellites close together. Before they raise and spread into their slots, they appear as a striking string of moving lights — a frequent source of UFO reports.",
    difficulty: "intermediate",
  },

  // ---- Advanced ----
  {
    q: "Sun-synchronous orbits exploit which physical effect to precess 360° per year?",
    options: [
      "Solar radiation pressure",
      "The J2 perturbation from Earth's equatorial bulge",
      "Lunar tidal torque",
      "Atmospheric drag asymmetry",
    ],
    answer: 1,
    explain: "Earth's oblateness makes orbital planes precess at a rate ∝ cos(i). At ~98° retrograde inclination the plane rotates +0.9856°/day — exactly matching the Sun's apparent motion.",
    difficulty: "advanced",
  },
  {
    q: "Why must GPS satellite clocks be corrected for relativity?",
    options: [
      "They experience both gravitational blueshift (+45.9 μs/day) and velocity time dilation (−7.2 μs/day)",
      "Radio waves slow down in space",
      "The Doppler effect breaks cesium clocks",
      "They don't — relativity is negligible",
    ],
    answer: 0,
    explain: "Net effect: clocks run ~38 μs/day fast. Uncorrected, position errors would grow ~10 km per day, since 1 ns of timing error = 30 cm of range error.",
    difficulty: "advanced",
  },
  {
    q: "A Molniya-type orbit has an inclination of 63.4° because…",
    options: [
      "It matches Moscow's latitude",
      "At that inclination the J2 effect on argument of perigee vanishes, freezing apogee over one hemisphere",
      "Launch is cheapest at 63.4°",
      "It avoids the radiation belts",
    ],
    answer: 1,
    explain: "At the critical inclination (63.4°), apsidal precession from J2 is zero, so the apogee stays 'parked' over high northern latitudes — ideal for covering polar regions GEO can't see.",
    difficulty: "advanced",
  },
  {
    q: "What is the Kessler syndrome?",
    options: [
      "Radiation damage to astronaut DNA",
      "A cascade where collision debris causes further collisions until orbits become unusable",
      "Loss of GPS lock during solar storms",
      "Fuel freezing in eclipse",
    ],
    answer: 1,
    explain: "Above a critical debris density, each collision creates fragments that trigger more collisions — a self-sustaining chain reaction. It's why post-mission disposal rules now exist.",
    difficulty: "advanced",
  },
  {
    q: "The vis-viva equation v² = μ(2/r − 1/a) tells you…",
    options: [
      "A satellite's speed at any point of its orbit from its position and semi-major axis",
      "The launch mass of a rocket",
      "Atmospheric density at altitude r",
      "The lifetime of a satellite",
    ],
    answer: 0,
    explain: "Vis-viva relates orbital speed to position (r) and orbit size (a) via energy conservation — the fundamental tool for computing transfers and Δv budgets.",
    difficulty: "advanced",
  },
  {
    q: "Why did a 2022 geomagnetic storm destroy 38 freshly launched Starlink satellites?",
    options: [
      "Radiation fried their computers",
      "Storm heating inflated the thermosphere, multiplying drag at their low 210 km deployment orbit",
      "They collided with each other",
      "Ground control lost contact",
    ],
    answer: 1,
    explain: "Starlink deploys low (so failures reenter quickly). The storm increased upper-atmosphere density by ~50%, and drag overwhelmed the satellites' ion thrusters before they could climb.",
    difficulty: "advanced",
  },
  {
    q: "Rockets ignite escape burns at perigee to exploit the Oberth effect because…",
    options: [
      "The atmosphere is thinner there",
      "Propellant burned at higher speed adds more kinetic energy per kg of fuel",
      "Gravity is weaker at perigee",
      "Communications are better",
    ],
    answer: 1,
    explain: "Kinetic energy grows with v², so a Δv applied while moving fastest (deepest in the gravity well) yields the greatest energy gain — free performance from orbital mechanics.",
    difficulty: "advanced",
  },
  {
    q: "Why do radar (SAR) satellites often choose dawn-dusk sun-synchronous orbits?",
    options: [
      "Better image lighting",
      "Nearly continuous sunlight on the solar arrays powers the energy-hungry radar",
      "Less space debris at dawn",
      "Cooler electronics at the terminator",
    ],
    answer: 1,
    explain: "Riding the day/night terminator keeps the satellite almost always in sunlight — vital for radars that draw kilowatts. Radar doesn't need daylight; it makes its own illumination.",
    difficulty: "advanced",
  },
];

export const ACHIEVEMENTS: { id: string; label: string; emoji: string; test: (p: { answered: number; correct: number; bestStreak: number }) => boolean }[] = [
  { id: "first-light", label: "First Light — answer your first question correctly", emoji: "🌟", test: (p) => p.correct >= 1 },
  { id: "cadet", label: "Cadet — answer 5 questions", emoji: "🧑‍🚀", test: (p) => p.answered >= 5 },
  { id: "streak-3", label: "On a Roll — 3 correct in a row", emoji: "🔥", test: (p) => p.bestStreak >= 3 },
  { id: "streak-5", label: "Orbital Velocity — 5 correct in a row", emoji: "🚀", test: (p) => p.bestStreak >= 5 },
  { id: "scholar", label: "Mission Scientist — 15 correct answers", emoji: "🔬", test: (p) => p.correct >= 15 },
  { id: "veteran", label: "Flight Director — 25 questions answered", emoji: "🎖️", test: (p) => p.answered >= 25 },
];
