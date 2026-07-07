"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Markdown from "./Markdown";
import { useLocalStorage } from "@/lib/store";
import type { Audience } from "@/lib/types";

interface ChatMsg {
  role: "user" | "assistant";
  content: string;
}

const SUGGESTIONS = [
  "Why are GPS satellites so high?",
  "Why do satellites stay in orbit?",
  "How does Starlink internet work?",
  "Can satellites collide?",
  "How do weather satellites predict hurricanes?",
  "What happens when satellites stop working?",
  "Why is the ISS different?",
  "How long do satellites last?",
];

// Web Speech API (vendor-prefixed in Chromium)
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getRecognizer(): SpeechRecognitionLike | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

export default function AskAI({ satelliteContext }: { satelliteContext?: string }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [speakReplies, setSpeakReplies] = useLocalStorage("orbitai:speak", false);
  const [audience] = useLocalStorage<Audience>("orbitai:audience", "middle");
  const scrollRef = useRef<HTMLDivElement>(null);
  const recognizerRef = useRef<SpeechRecognitionLike | null>(null);
  const [voiceSupported, setVoiceSupported] = useState(false);

  useEffect(() => {
    setVoiceSupported(getRecognizer() !== null);
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  const send = async (question: string) => {
    const q = question.trim();
    if (!q || busy) return;
    setInput("");
    const history = messages.slice(-8);
    setMessages((m) => [...m, { role: "user", content: q }]);
    setBusy(true);
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "chat", audience, question: q, history, satelliteContext }),
      });
      const data = await res.json();
      const text: string = data.text ?? "Sorry, I couldn't answer that right now.";
      setMessages((m) => [...m, { role: "assistant", content: text }]);
      if (speakReplies && window.speechSynthesis) {
        const utter = new SpeechSynthesisUtterance(text.replace(/[#*`_>-]/g, "").slice(0, 800));
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utter);
      }
    } catch {
      setMessages((m) => [...m, { role: "assistant", content: "Network hiccup — try again in a moment." }]);
    } finally {
      setBusy(false);
    }
  };

  const toggleVoice = () => {
    if (listening) {
      recognizerRef.current?.stop();
      setListening(false);
      return;
    }
    const rec = getRecognizer();
    if (!rec) return;
    recognizerRef.current = rec;
    rec.lang = "en-US";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      const transcript = e.results[0]?.[0]?.transcript;
      if (transcript) send(transcript);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.start();
    setListening(true);
  };

  return (
    <>
      <motion.button
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setOpen((o) => !o)}
        className="fixed bottom-5 right-5 z-40 h-14 px-5 rounded-full glass glow flex items-center gap-2 font-semibold text-accent"
        aria-label="Ask the AI anything about space"
      >
        <span className="text-xl" aria-hidden>💬</span> Ask AI
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: "spring", damping: 26, stiffness: 280 }}
            className="fixed bottom-22 right-5 z-40 w-[min(420px,calc(100vw-2.5rem))] h-[min(560px,70vh)] glass-strong glow rounded-2xl flex flex-col overflow-hidden"
            role="dialog"
            aria-label="AI space tutor chat"
          >
            <div className="p-3 border-b border-white/10 flex items-center gap-2">
              <span className="font-semibold text-sm">🛰️ OrbitAI Tutor</span>
              <button
                onClick={() => setSpeakReplies((s) => !s)}
                className={`ml-auto text-xs px-2 py-1 rounded-full ${speakReplies ? "bg-accent/25 text-accent" : "bg-white/10 text-muted"}`}
                aria-pressed={speakReplies}
                title="Speak replies aloud"
              >
                {speakReplies ? "🔊 Voice on" : "🔇 Voice off"}
              </button>
              <button onClick={() => setOpen(false)} className="h-7 w-7 rounded-full hover:bg-white/10" aria-label="Close chat">✕</button>
            </div>

            <div ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-thin p-3 space-y-3">
              {messages.length === 0 && (
                <div className="space-y-2">
                  <p className="text-sm text-muted">
                    Ask me anything about satellites, orbits, rockets, or space! Try one of these:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        onClick={() => send(s)}
                        className="text-xs text-left px-2.5 py-1.5 rounded-full bg-white/8 hover:bg-accent/20 hover:text-accent transition-colors"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {messages.map((m, i) => (
                <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-3 py-2 ${
                      m.role === "user" ? "bg-accent/25 text-foreground" : "bg-white/8"
                    }`}
                  >
                    {m.role === "assistant" ? <Markdown text={m.content} /> : <span className="text-sm">{m.content}</span>}
                  </div>
                </div>
              ))}
              {busy && (
                <div className="flex gap-1.5 px-3 py-2" aria-label="Thinking">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="h-2 w-2 rounded-full bg-accent/60 animate-bounce" style={{ animationDelay: `${i * 130}ms` }} />
                  ))}
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(input);
              }}
              className="p-3 border-t border-white/10 flex items-center gap-2"
            >
              {voiceSupported && (
                <button
                  type="button"
                  onClick={toggleVoice}
                  className={`h-9 w-9 shrink-0 rounded-full flex items-center justify-center transition-colors ${
                    listening ? "bg-red-500/30 text-red-300 pulse-dot" : "bg-white/10 hover:bg-white/20"
                  }`}
                  aria-label={listening ? "Stop listening" : "Ask by voice"}
                  title="Voice mode"
                >
                  🎤
                </button>
              )}
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={listening ? "Listening…" : "Why do satellites stay up?"}
                className="flex-1 bg-white/8 rounded-full px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-accent/50"
                aria-label="Your question"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                className="h-9 px-4 rounded-full bg-accent/25 text-accent font-medium text-sm disabled:opacity-40"
              >
                Send
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
