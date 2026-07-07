# 🛰️ OrbitAI — Live Satellite Tracker with an AI Tutor

OrbitAI is an educational web app that blends **Google Earth, NASA Eyes, and ChatGPT**: track thousands of satellites in real time on a glowing 3D Earth, click any of them, and let an AI tutor explain what it does — tuned for anyone from a curious 7-year-old to a college aerospace student.

## Features

| | |
|---|---|
| 🌍 **Live 3D tracker** | Thousands of satellites propagated with real SGP4 orbital mechanics on a day/night-shaded Earth with atmosphere and starfield. Rotate, zoom, hover, click. |
| 🔎 **Instant search & filters** | Search by name, NORAD ID, operator, country, or launch year. Filter by mission: Communication, GPS, Weather, Military, Earth Observation, Scientific, Space Stations, Amateur Radio. |
| 🤖 **AI Satellite Explainer** | Select a satellite → the AI explains what it does, why it was launched, who owns it, how it works, why its orbit was chosen, and whether it's still active — at four audience levels (Kid → Advanced). |
| 💬 **Ask AI Anything** | A chat tutor for questions like "Why are GPS satellites so high?" or "How does Starlink work?" — with 🎤 voice input and 🔊 spoken answers (Web Speech API). |
| ⚖️ **Comparison tool** | Any two satellites side by side: live altitude/speed/period/inclination charts (Recharts) plus mission, sensors, technology, and orbit rationale. |
| 🎓 **Learn mode** | Interactive canvas animations: Newton's cannonball (fire it yourself!), LEO/MEO/GEO, polar & sun-synchronous orbits, orbital decay, and launch-to-orbit steps. |
| 🏆 **Quiz mode** | Beginner/Intermediate/Advanced question banks with explanations, streaks, and unlockable achievements (progress saved locally). |
| 📍 **Sky Finder** | Uses your location to list satellites overhead *right now*, predicts the next visible ISS passes, and can notify you before one. |
| 🚀 **Events** | Upcoming launches (Launch Library 2 when reachable), reentries, close approaches, meteor-shower peaks, and space-weather notes. |
| ⭐ **Extras** | Favorites, orbit-path highlighting, mission timelines, fun-facts cards, dark/light theme, keyboard shortcuts (`/` to search, `Esc` to close). |

## Getting started

```bash
cd orbitai
npm install
npm run dev        # → http://localhost:3000
```

That's it — **no API keys are required**. Without keys the app runs fully offline-capable:

- **Satellite data**: `/api/tles` fetches the live CelesTrak `active` catalog (≈11,000 satellites, cached for 2 h per CelesTrak's guidelines). If the network is unavailable it serves a bundled snapshot: ~40 famous satellites with their real NORAD IDs and published orbital parameters, plus procedurally placed constellation members (Starlink shells, GPS/GLONASS/Galileo/BeiDou planes, the GEO belt, Iridium, OneWeb…) with synthetic IDs ≥ 70000 so the sky still looks and behaves realistically.
- **AI answers**: without an LLM key, a built-in knowledge engine answers from a curated satellite catalog and orbital-mechanics knowledge base, adapted to the chosen audience level.

### Optional environment variables (`.env.local`)

```bash
# Enable free-form AI explanations & chat (first match wins)
ANTHROPIC_API_KEY=sk-ant-...          # uses Claude (recommended)
ORBITAI_AI_MODEL=claude-opus-4-8      # optional override

OPENAI_API_KEY=sk-...                 # or use OpenAI instead
ORBITAI_OPENAI_MODEL=gpt-4o-mini      # optional override
```

If an AI call fails for any reason, the app silently falls back to the local knowledge engine — the UI labels which source generated each answer.

## Architecture

```
src/
├── app/
│   ├── page.tsx              # 3D tracker (globe + search + filters + panels)
│   ├── compare/  learn/  quiz/  events/
│   └── api/
│       ├── tles/route.ts     # CelesTrak proxy + offline fallback (2 h cache)
│       ├── ai/route.ts       # Anthropic → OpenAI → local knowledge engine
│       └── events/route.ts   # Launch Library 2 + curated events
├── components/
│   ├── Globe.tsx             # three.js scene: shader Earth, stars, satellite
│   │                         #   points, picking, orbit paths (time-sliced SGP4)
│   ├── SatellitePanel.tsx    # live telemetry, AI explainer, timeline, facts
│   ├── AskAI.tsx             # chat drawer + voice in/out
│   └── FinderPanel.tsx       # overhead satellites + ISS pass prediction
└── lib/
    ├── orbit.ts              # satellite.js wrappers (propagation, look angles, passes)
    ├── tle.ts                # TLE parse/build with checksums, categories
    ├── catalog.ts            # curated knowledge base for famous satellites
    ├── fallback.ts           # procedural offline constellation generator
    ├── ai-local.ts           # audience-leveled local explainer + Q&A engine
    └── quiz-data.ts          # question bank + achievements
```

**Rendering approach**: the scene lives in the inertial (ECI) frame — the Earth mesh rotates by GMST each frame, and satellite ECI positions from SGP4 map straight into scene coordinates. Propagation is time-sliced (~700 satellites/frame) so 11,000 satellites stay smooth at 60 fps; positions drift < 0.05° between refreshes.

## Data sources & credits

- Orbital elements: [CelesTrak](https://celestrak.org) (Dr. T.S. Kelso)
- Propagation: [satellite.js](https://github.com/shashwatak/satellite-js) (SGP4/SDP4)
- Earth textures: three.js examples (NASA Blue Marble / Earth at Night, public domain)
- Launch feed: [Launch Library 2](https://thespacedevs.com/llapi) by The Space Devs

## Notes & limitations

- Auth and cloud persistence are intentionally out of scope for this build — favorites, quiz progress, and settings persist in `localStorage`. The storage layer (`src/lib/store.ts`) is a single seam if you later want Clerk + Supabase.
- ISS pass notifications use the browser Notification API and fire only while a tab is open.
- Voice input requires a Chromium-based browser (Web Speech API); spoken answers work in all major browsers.
