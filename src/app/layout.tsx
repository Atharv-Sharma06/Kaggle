import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import Header from "@/components/Header";

// The `geist` package bundles the font files locally, so builds never
// depend on reaching Google Fonts at compile time.
const geistSans = GeistSans;
const geistMono = GeistMono;

export const metadata: Metadata = {
  title: "OrbitAI — Live Satellite Tracker with an AI Tutor",
  description:
    "Track thousands of satellites in real time on a 3D Earth and let AI explain what each one does — from the ISS to Starlink, for curious kids through college level.",
  keywords: ["satellites", "space", "ISS", "orbital mechanics", "education", "AI tutor"],
};

export const viewport: Viewport = {
  themeColor: "#04060f",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <Header />
        {children}
      </body>
    </html>
  );
}
