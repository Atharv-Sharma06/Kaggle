"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ACHIEVEMENTS, QUIZ, type Difficulty, type QuizQuestion } from "@/lib/quiz-data";
import { useQuizProgress } from "@/lib/store";

const DIFFS: { id: Difficulty; label: string; emoji: string; blurb: string }[] = [
  { id: "beginner", label: "Beginner", emoji: "🌱", blurb: "New to space? Start here." },
  { id: "intermediate", label: "Intermediate", emoji: "🛰️", blurb: "You know your orbits." },
  { id: "advanced", label: "Advanced", emoji: "🧠", blurb: "Orbital mechanics, relativity, J2…" },
];

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default function QuizPage() {
  const [difficulty, setDifficulty] = useState<Difficulty | null>(null);
  const [queue, setQueue] = useState<QuizQuestion[]>([]);
  const [qIndex, setQIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [sessionScore, setSessionScore] = useState({ correct: 0, total: 0 });
  const [progress, setProgress] = useQuizProgress();

  const unlocked = useMemo(
    () => ACHIEVEMENTS.filter((a) => progress.achievements.includes(a.id)),
    [progress]
  );

  const start = (d: Difficulty) => {
    setDifficulty(d);
    setQueue(shuffle(QUIZ.filter((q) => q.difficulty === d)));
    setQIndex(0);
    setPicked(null);
    setSessionScore({ correct: 0, total: 0 });
  };

  const question = queue[qIndex];

  const choose = (i: number) => {
    if (picked !== null || !question) return;
    setPicked(i);
    const correct = i === question.answer;
    setSessionScore((s) => ({ correct: s.correct + (correct ? 1 : 0), total: s.total + 1 }));
    setProgress((p) => {
      const streak = correct ? p.streak + 1 : 0;
      const next = {
        ...p,
        answered: p.answered + 1,
        correct: p.correct + (correct ? 1 : 0),
        streak,
        bestStreak: Math.max(p.bestStreak, streak),
      };
      const achievements = new Set(p.achievements);
      for (const a of ACHIEVEMENTS) if (a.test(next)) achievements.add(a.id);
      return { ...next, achievements: [...achievements] };
    });
  };

  const nextQ = () => {
    setPicked(null);
    setQIndex((i) => (i + 1) % queue.length);
  };

  return (
    <main className="min-h-screen pt-20 pb-12 px-4 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold">🏆 AI Learning Mode</h1>
      <p className="text-muted text-sm mt-1">
        Test what you've learned exploring the tracker. Progress and achievements are saved on this device.
      </p>

      {/* Progress strip */}
      <div className="glass glow rounded-2xl p-4 mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
        <div><div className="text-xl font-bold font-mono">{progress.answered}</div><div className="text-xs text-muted">answered</div></div>
        <div><div className="text-xl font-bold font-mono">{progress.correct}</div><div className="text-xs text-muted">correct</div></div>
        <div><div className="text-xl font-bold font-mono">{progress.answered ? Math.round((100 * progress.correct) / progress.answered) : 0}%</div><div className="text-xs text-muted">accuracy</div></div>
        <div><div className="text-xl font-bold font-mono">{progress.bestStreak}🔥</div><div className="text-xs text-muted">best streak</div></div>
      </div>

      {/* Difficulty picker */}
      {!difficulty && (
        <div className="grid sm:grid-cols-3 gap-3 mt-6">
          {DIFFS.map((d) => (
            <motion.button
              key={d.id}
              whileHover={{ y: -3 }}
              onClick={() => start(d.id)}
              className="glass glow rounded-2xl p-5 text-left hover:border-accent/40 transition-colors"
            >
              <div className="text-3xl">{d.emoji}</div>
              <div className="font-semibold mt-2">{d.label}</div>
              <div className="text-xs text-muted mt-1">{d.blurb}</div>
              <div className="text-xs text-accent mt-2">{QUIZ.filter((q) => q.difficulty === d.id).length} questions</div>
            </motion.button>
          ))}
        </div>
      )}

      {/* Question card */}
      {difficulty && question && (
        <div className="mt-6">
          <div className="flex items-center gap-2 text-sm text-muted">
            <button onClick={() => setDifficulty(null)} className="text-accent hover:underline">← levels</button>
            <span>· {DIFFS.find((d) => d.id === difficulty)?.label}</span>
            <span className="ml-auto">
              Session: {sessionScore.correct}/{sessionScore.total} · streak {progress.streak}🔥
            </span>
          </div>
          <AnimatePresence mode="wait">
            <motion.div
              key={qIndex}
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -30 }}
              className="glass glow rounded-2xl p-5 mt-3"
            >
              <h2 className="font-semibold text-lg">{question.q}</h2>
              <div className="mt-4 space-y-2">
                {question.options.map((opt, i) => {
                  const isAnswer = i === question.answer;
                  const isPicked = picked === i;
                  const state =
                    picked === null ? "idle" : isAnswer ? "correct" : isPicked ? "wrong" : "dim";
                  return (
                    <button
                      key={i}
                      onClick={() => choose(i)}
                      disabled={picked !== null}
                      className={`w-full text-left px-4 py-3 rounded-xl text-sm transition-all ${
                        state === "idle"
                          ? "bg-white/6 hover:bg-accent/15 hover:translate-x-1"
                          : state === "correct"
                            ? "bg-emerald-500/25 ring-1 ring-emerald-400/60"
                            : state === "wrong"
                              ? "bg-red-500/25 ring-1 ring-red-400/60"
                              : "bg-white/4 opacity-50"
                      }`}
                    >
                      <span className="font-mono text-muted mr-2">{String.fromCharCode(65 + i)}</span>
                      {opt}
                      {picked !== null && isAnswer && <span className="ml-2">✓</span>}
                      {state === "wrong" && <span className="ml-2">✗</span>}
                    </button>
                  );
                })}
              </div>
              {picked !== null && (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4">
                  <div className={`text-sm font-semibold ${picked === question.answer ? "text-emerald-400" : "text-red-400"}`}>
                    {picked === question.answer ? "🎉 Correct!" : "Not quite —"}
                  </div>
                  <p className="text-sm text-foreground/85 mt-1">{question.explain}</p>
                  <button
                    onClick={nextQ}
                    className="mt-3 px-4 py-2 rounded-xl bg-accent/20 text-accent font-medium text-sm hover:bg-accent/30"
                  >
                    Next question →
                  </button>
                </motion.div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      )}

      {/* Achievements */}
      <section className="mt-8" aria-label="Achievements">
        <h2 className="font-semibold">🎖️ Achievements ({unlocked.length}/{ACHIEVEMENTS.length})</h2>
        <div className="grid sm:grid-cols-2 gap-2 mt-3">
          {ACHIEVEMENTS.map((a) => {
            const got = progress.achievements.includes(a.id);
            return (
              <div
                key={a.id}
                className={`rounded-xl px-3 py-2.5 text-sm flex items-center gap-2.5 ${
                  got ? "bg-gradient-to-r from-accent/15 to-accent-2/15" : "bg-white/4 opacity-50"
                }`}
              >
                <span className="text-xl" aria-hidden>{got ? a.emoji : "🔒"}</span>
                <span>{a.label}</span>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
