import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { localChat, localExplain } from "@/lib/ai-local";
import { CATALOG } from "@/lib/catalog";
import type { AiRequest, AiResponse, Audience } from "@/lib/types";

export const dynamic = "force-dynamic";

const AUDIENCE_STYLE: Record<Audience, string> = {
  child:
    "The reader is a curious 7-year-old child. Use short sentences, playful analogies (e.g. 'like a giant camera flying around Earth'), and simple everyday words. No jargon, no numbers bigger than needed. Be warm and exciting.",
  middle:
    "The reader is a middle-school student. Explain clearly with relatable analogies and concrete numbers, defining any technical term the first time you use it.",
  high:
    "The reader is a high-school student who knows basic physics. Discuss the technology, sensors, orbital mechanics, and mission objectives with real figures and correct terminology.",
  college:
    "The reader is a college-level/advanced enthusiast. Provide detailed technical depth: payloads, frequencies, imaging systems, propulsion, orbital elements, and mission history. Precision over simplicity.",
};

function buildSystemPrompt(req: AiRequest): string {
  const base =
    "You are OrbitAI, the friendly expert tutor inside an educational 3D satellite tracker. " +
    "You explain satellites and orbital mechanics accurately and engagingly. " +
    "Format with Markdown (short sections, bold lead-ins, bullet lists where natural). " +
    "Use analogies and concrete examples. Keep the whole answer under ~400 words. " +
    AUDIENCE_STYLE[req.audience];

  if (req.mode === "explain") {
    const info = CATALOG[req.satellite.noradId];
    const grounding = info
      ? `Verified facts about this satellite (ground your answer in these):\n${JSON.stringify(info, null, 1)}`
      : "This satellite is not in the curated knowledge base — describe it from its name, category, and orbital parameters, and be honest about uncertainty.";
    return (
      base +
      "\n\nWhen explaining a satellite, cover: what it does, why it was launched, who owns it, how it helps people, how it works, why its orbit was chosen, whether it is still active, 2-3 interesting facts, and similar satellites.\n\n" +
      grounding
    );
  }
  return (
    base +
    "\nAnswer the user's space question. If it is unrelated to space, satellites, or physics, gently steer back to space topics." +
    (req.satelliteContext ? `\nThe user is currently looking at: ${req.satelliteContext}` : "")
  );
}

function buildUserMessage(req: AiRequest): string {
  if (req.mode === "explain") {
    const s = req.satellite;
    return `Explain the satellite "${s.name}" (NORAD ${s.noradId}, category: ${s.category}). Live orbit data: altitude ${s.altitudeKm?.toFixed(0)} km, speed ${s.speedKmS?.toFixed(2)} km/s, inclination ${s.inclinationDeg?.toFixed(1)}°, period ${s.periodMin?.toFixed(0)} min.${s.operator ? ` Operator: ${s.operator}.` : ""}${s.launchDate ? ` Launched: ${s.launchDate}.` : ""}`;
  }
  return req.question;
}

function localAnswer(req: AiRequest): AiResponse {
  return {
    text: req.mode === "explain" ? localExplain(req) : localChat(req),
    source: "local",
  };
}

async function anthropicAnswer(req: AiRequest, apiKey: string): Promise<AiResponse> {
  const client = new Anthropic({ apiKey });
  const messages: Anthropic.MessageParam[] = [];
  if (req.mode === "chat" && req.history) {
    for (const h of req.history.slice(-8)) {
      messages.push({ role: h.role, content: h.content });
    }
  }
  messages.push({ role: "user", content: buildUserMessage(req) });

  const response = await client.messages.create({
    model: process.env.ORBITAI_AI_MODEL ?? "claude-opus-4-8",
    max_tokens: 2048,
    thinking: { type: "adaptive" },
    output_config: { effort: "low" },
    system: buildSystemPrompt(req),
    messages,
  });
  const text = response.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n");
  if (!text) throw new Error("empty response");
  return { text, source: "anthropic" };
}

async function openaiAnswer(req: AiRequest, apiKey: string): Promise<AiResponse> {
  const messages: { role: string; content: string }[] = [
    { role: "system", content: buildSystemPrompt(req) },
  ];
  if (req.mode === "chat" && req.history) {
    for (const h of req.history.slice(-8)) messages.push(h);
  }
  messages.push({ role: "user", content: buildUserMessage(req) });

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: process.env.ORBITAI_OPENAI_MODEL ?? "gpt-4o-mini",
      max_tokens: 1024,
      messages,
    }),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`OpenAI responded ${res.status}`);
  const data = await res.json();
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error("empty response");
  return { text, source: "openai" };
}

export async function POST(request: Request) {
  let req: AiRequest;
  try {
    req = (await request.json()) as AiRequest;
    if (!req || (req.mode !== "explain" && req.mode !== "chat")) throw new Error("bad mode");
  } catch {
    return NextResponse.json({ error: "invalid request" }, { status: 400 });
  }

  const anthropicKey = process.env.ANTHROPIC_API_KEY;
  const openaiKey = process.env.OPENAI_API_KEY;
  try {
    if (anthropicKey) return NextResponse.json(await anthropicAnswer(req, anthropicKey));
    if (openaiKey) return NextResponse.json(await openaiAnswer(req, openaiKey));
  } catch {
    // fall through to the local knowledge engine
  }
  return NextResponse.json(localAnswer(req));
}
