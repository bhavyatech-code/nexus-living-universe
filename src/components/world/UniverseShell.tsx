"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  BookOpen,
  Coins,
  Compass,
  GraduationCap,
  LogOut,
  Menu,
  MessageCircle,
  Settings,
  Sparkles,
  Sprout,
  Telescope,
  Wand2,
  X,
} from "lucide-react";
import { CelestialBackdrop } from "./CelestialBackdrop";
import { LyraFox } from "../lyra/LyraFox";
import { LyraDrawer } from "../lyra/LyraDrawer";

export type WorldLocationId =
  | "sanctuary"
  | "library"
  | "academy"
  | "garden"
  | "observatory"
  | "treasury"
  | "dreamscape"
  | "compass"
  | "settings";

export const WORLD_LOCATIONS: Array<{
  id: WorldLocationId;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "sanctuary", label: "Sanctuary", subtitle: "Home & Daily Focus", icon: Sparkles },
  { id: "library", label: "Library", subtitle: "Knowledge & Study Plans", icon: BookOpen },
  { id: "academy", label: "Academy", subtitle: "Academics & Career", icon: GraduationCap },
  { id: "garden", label: "Garden", subtitle: "Habits, Skills & Quests", icon: Sprout },
  { id: "observatory", label: "Observatory", subtitle: "Goals & World Pulse", icon: Telescope },
  { id: "treasury", label: "Treasury", subtitle: "Economy & Sim Finance", icon: Coins },
  { id: "dreamscape", label: "Dreamscape", subtitle: "Multimodal Studio", icon: Wand2 },
  { id: "compass", label: "Inner Compass", subtitle: "Independent Thinking", icon: Compass },
  { id: "settings", label: "Control", subtitle: "Memory, Privacy & Export", icon: Settings },
];

interface UniverseShellProps {
  activeLocation: WorldLocationId;
  onSelectLocation: (loc: WorldLocationId) => void;
  userName: string;
  profile: {
    characterLevel: number;
    totalXp: number;
    luminaBalance: number;
    lyraBondLevel: number;
    lyraMood: string;
    lyraCosmetic: string;
    sanctuaryTheme: string;
  } | null;
  defaultMindMode?: "explore" | "challenge" | "reflect";
  unreadNotifications?: number;
  onSignOut: () => void;
  onDataMutated?: () => void;
  children: React.ReactNode;
}

export function UniverseShell({
  activeLocation,
  onSelectLocation,
  userName,
  profile,
  defaultMindMode = "explore",
  unreadNotifications = 0,
  onSignOut,
  onDataMutated,
  children,
}: UniverseShellProps) {
  const [lyraOpen, setLyraOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const level = profile?.characterLevel ?? 1;
  const totalXp = profile?.totalXp ?? 0;
  const currentLevelFloor = (level - 1) * (level - 1) * 80;
  const nextLevelFloor = level * level * 80;
  const xpPct = Math.min(
    100,
    Math.max(
      0,
      Math.round(((totalXp - currentLevelFloor) / Math.max(1, nextLevelFloor - currentLevelFloor)) * 100)
    )
  );

  const tint = activeLocation === "settings" ? "sanctuary" : activeLocation;

  return (
    <div className="relative min-h-screen text-cream-100">
      <CelestialBackdrop theme={profile?.sanctuaryTheme} locationTint={tint} />

      {/* Top Celestial Telemetry Bar */}
      <header className="sticky top-0 z-30 border-b border-lavender-400/15 bg-[#090e21]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              className="rounded-lg border border-lavender-400/20 p-2 text-periwinkle-300 lg:hidden"
              aria-label="Toggle world navigation"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => onSelectLocation("sanctuary")}
              className="flex items-center gap-2.5 text-left"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-mutedGold-400/40 bg-lavender-400/10 font-display text-lg font-semibold text-mutedGold-300">
                N
              </span>
              <div>
                <div className="font-display text-lg font-semibold tracking-[0.14em] text-cream-100">
                  NEXUS
                </div>
                <div className="hidden text-[10px] uppercase tracking-[0.2em] text-periwinkle-300/70 sm:block">
                  Living Universe • {userName}
                </div>
              </div>
            </button>
          </div>

          {/* Progression Telemetry */}
          <div className="flex items-center gap-3 sm:gap-5">
            <div className="hidden items-center gap-2.5 sm:flex">
              <div className="text-right">
                <div className="font-mono text-xs text-lavender-300">
                  Lv.{level} <span className="text-periwinkle-300/60">• {totalXp} XP</span>
                </div>
                <div className="mt-1 h-1.5 w-28 overflow-hidden rounded-full bg-midnight-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-lavender-400 to-paleAqua-400 transition-all duration-500"
                    style={{ width: `${xpPct}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="rounded-full border border-mutedGold-400/30 bg-mutedGold-400/10 px-3 py-1 font-mono text-xs text-mutedGold-300">
              ✦ {profile?.luminaBalance ?? 120} Lumina
            </div>

            <button
              type="button"
              onClick={() => setLyraOpen(true)}
              className="inline-flex items-center gap-2 rounded-full border border-lavender-400/35 bg-lavender-400/15 px-3 py-1.5 text-xs font-medium text-cream-100 transition hover:bg-lavender-400/25"
            >
              <MessageCircle className="h-3.5 w-3.5 text-paleAqua-400" />
              <span>Consult LYRA</span>
              {unreadNotifications > 0 && (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-dustyPink-400 px-1 text-[10px] font-bold text-midnight-950">
                  {unreadNotifications}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onSignOut}
              className="rounded-lg p-2 text-periwinkle-300/75 hover:bg-midnight-800 hover:text-cream-100"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1440px] gap-6 px-4 py-6 sm:px-6">
        {/* Desktop World Navigation */}
        <aside className="hidden w-60 shrink-0 lg:block">
          <div className="astral-panel sticky top-20 space-y-2 rounded-2xl p-3">
            <div className="mb-3 flex items-center gap-3 rounded-xl border border-lavender-400/15 bg-midnight-950/60 p-2.5">
              <LyraFox
                size="sm"
                mood={profile?.lyraMood}
                cosmetic={profile?.lyraCosmetic}
                level={level}
              />
              <div className="min-w-0">
                <div className="font-display text-base font-semibold text-cream-100">LYRA</div>
                <div className="truncate text-[11px] text-periwinkle-300/75">
                  Bond Lv.{profile?.lyraBondLevel ?? 1} • {profile?.lyraMood ?? "curious"}
                </div>
              </div>
            </div>

            <nav aria-label="World locations" className="space-y-1">
              {WORLD_LOCATIONS.map((loc) => {
                const Icon = loc.icon;
                const active = activeLocation === loc.id;
                return (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => onSelectLocation(loc.id)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                      active
                        ? "bg-gradient-to-r from-lavender-400/20 to-periwinkle-400/10 text-cream-100 ring-1 ring-lavender-400/35"
                        : "text-periwinkle-300/80 hover:bg-midnight-800/70 hover:text-cream-100"
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${active ? "text-mutedGold-300" : ""}`} />
                    <div className="min-w-0">
                      <div className="text-sm font-medium leading-tight">{loc.label}</div>
                      <div className="truncate text-[11px] text-periwinkle-300/60">{loc.subtitle}</div>
                    </div>
                  </button>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* Mobile Drawer Navigation */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden">
            <div className="h-full w-72 border-r border-lavender-400/20 bg-midnight-900 p-4">
              <div className="mb-4 flex items-center justify-between">
                <span className="font-display text-xl tracking-widest text-cream-100">WORLD MAP</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg p-1.5 text-periwinkle-300"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <nav className="space-y-1">
                {WORLD_LOCATIONS.map((loc) => {
                  const Icon = loc.icon;
                  const active = activeLocation === loc.id;
                  return (
                    <button
                      key={loc.id}
                      type="button"
                      onClick={() => {
                        onSelectLocation(loc.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left ${
                        active
                          ? "bg-lavender-400/20 text-cream-100"
                          : "text-periwinkle-300/85 hover:bg-midnight-800"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span className="text-sm">{loc.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>
        )}

        {/* Active World Location Content */}
        <main className="min-w-0 flex-1 pb-20">
          <motion.div
            key={activeLocation}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
          >
            {children}
          </motion.div>
        </main>
      </div>

      <LyraDrawer
        open={lyraOpen}
        onClose={() => setLyraOpen(false)}
        locationContext={activeLocation}
        mood={profile?.lyraMood}
        cosmetic={profile?.lyraCosmetic}
        level={level}
        defaultMindMode={defaultMindMode}
        onDataMutated={onDataMutated}
      />
    </div>
  );
}
