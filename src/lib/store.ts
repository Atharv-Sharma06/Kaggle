"use client";

import { useCallback, useEffect, useState } from "react";

/** JSON-in-localStorage state with cross-component sync via a custom event. */
export function useLocalStorage<T>(key: string, initial: T): [T, (v: T | ((prev: T) => T)) => void] {
  const [value, setValue] = useState<T>(initial);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw != null) setValue(JSON.parse(raw));
    } catch {
      /* corrupted entry — keep initial */
    }
    const sync = (e: Event) => {
      if ((e as CustomEvent).detail?.key !== key) return;
      try {
        const raw = window.localStorage.getItem(key);
        setValue(raw != null ? JSON.parse(raw) : initial);
      } catch { /* ignore */ }
    };
    window.addEventListener("orbitai-storage", sync);
    return () => window.removeEventListener("orbitai-storage", sync);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const set = useCallback(
    (v: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const next = typeof v === "function" ? (v as (p: T) => T)(prev) : v;
        try {
          window.localStorage.setItem(key, JSON.stringify(next));
          window.dispatchEvent(new CustomEvent("orbitai-storage", { detail: { key } }));
        } catch { /* storage full/blocked */ }
        return next;
      });
    },
    [key]
  );

  return [value, set];
}

export function useFavorites() {
  return useLocalStorage<number[]>("orbitai:favorites", []);
}

export interface QuizProgress {
  answered: number;
  correct: number;
  streak: number;
  bestStreak: number;
  achievements: string[];
}

export const EMPTY_PROGRESS: QuizProgress = {
  answered: 0,
  correct: 0,
  streak: 0,
  bestStreak: 0,
  achievements: [],
};

export function useQuizProgress() {
  return useLocalStorage<QuizProgress>("orbitai:quiz", EMPTY_PROGRESS);
}

export function useTheme() {
  const [theme, setTheme] = useLocalStorage<"dark" | "light">("orbitai:theme", "dark");
  useEffect(() => {
    document.documentElement.classList.toggle("light", theme === "light");
  }, [theme]);
  return [theme, setTheme] as const;
}
