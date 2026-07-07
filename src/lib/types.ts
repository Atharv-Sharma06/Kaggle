export type SatCategory =
  | "station"
  | "communication"
  | "navigation"
  | "weather"
  | "earth-observation"
  | "scientific"
  | "military"
  | "amateur";

export interface SatelliteEntry {
  name: string;
  noradId: number;
  tle1: string;
  tle2: string;
  category: SatCategory;
  country?: string;
  operator?: string;
  launchDate?: string; // ISO date
}

export interface LiveState {
  latitude: number; // degrees
  longitude: number; // degrees
  altitudeKm: number;
  speedKmS: number;
  inclinationDeg: number;
  periodMin: number;
  apogeeKm: number;
  perigeeKm: number;
}

export interface CatalogInfo {
  noradId: number;
  name: string;
  category: SatCategory;
  country: string;
  operator: string;
  launchDate: string;
  massKg?: number;
  status: "active" | "inactive" | "decayed";
  mission: string; // one-line mission statement
  purpose: string; // why it was launched
  how: string; // how it works
  orbitRationale: string; // why its orbit was chosen
  sensors?: string[];
  lifetimeYears?: number;
  expectedRetirement?: string;
  funFacts: string[];
  similar: string[]; // names of similar satellites
  milestones: { date: string; label: string }[];
}

export type Audience = "child" | "middle" | "high" | "college";

export interface AiExplainRequest {
  mode: "explain";
  audience: Audience;
  satellite: {
    name: string;
    noradId: number;
    category: SatCategory;
    country?: string;
    operator?: string;
    launchDate?: string;
    altitudeKm?: number;
    inclinationDeg?: number;
    periodMin?: number;
    speedKmS?: number;
  };
}

export interface AiChatRequest {
  mode: "chat";
  audience: Audience;
  question: string;
  history?: { role: "user" | "assistant"; content: string }[];
  satelliteContext?: string;
}

export type AiRequest = AiExplainRequest | AiChatRequest;

export interface AiResponse {
  text: string;
  source: "anthropic" | "openai" | "local";
}
