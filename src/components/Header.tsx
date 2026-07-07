"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "@/lib/store";

const LINKS = [
  { href: "/", label: "Tracker", emoji: "🌍" },
  { href: "/compare", label: "Compare", emoji: "⚖️" },
  { href: "/learn", label: "Learn", emoji: "🎓" },
  { href: "/quiz", label: "Quiz", emoji: "🏆" },
  { href: "/events", label: "Events", emoji: "🚀" },
];

export default function Header() {
  const pathname = usePathname();
  const [theme, setTheme] = useTheme();

  return (
    <header className="fixed top-0 inset-x-0 z-40 glass border-x-0 border-t-0">
      <div className="mx-auto max-w-7xl px-4 h-14 flex items-center gap-4">
        <Link href="/" className="flex items-center gap-2 font-bold tracking-tight text-lg">
          <span className="relative flex h-2.5 w-2.5">
            <span className="pulse-dot absolute inline-flex h-full w-full rounded-full bg-accent-2" />
          </span>
          Orbit<span className="text-accent">AI</span>
        </Link>
        <nav className="flex items-center gap-1 overflow-x-auto scrollbar-thin" aria-label="Main navigation">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`px-3 py-1.5 rounded-full text-sm whitespace-nowrap transition-colors ${
                pathname === l.href
                  ? "bg-accent/20 text-accent font-medium"
                  : "text-muted hover:text-foreground hover:bg-white/5"
              }`}
            >
              <span className="mr-1" aria-hidden>{l.emoji}</span>
              {l.label}
            </Link>
          ))}
        </nav>
        <button
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          className="ml-auto h-8 w-8 rounded-full glass flex items-center justify-center text-sm hover:scale-110 transition-transform"
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          title="Toggle theme"
        >
          {theme === "dark" ? "☀️" : "🌙"}
        </button>
      </div>
    </header>
  );
}
