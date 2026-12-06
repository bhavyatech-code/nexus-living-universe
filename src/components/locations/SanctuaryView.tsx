"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Plus,
  Sparkles,
  Target,
} from "lucide-react";
import { LyraFox } from "../lyra/LyraFox";
import type { WorldLocationId } from "../world/UniverseShell";

export interface DashboardData {
  user: { id: string; displayName: string; email: string };
  ai: { configured: boolean; provider: string; fastModel: string };
  profile: {
    characterLevel: number;
    totalXp: number;
    luminaBalance: number;
    lyraBondLevel: number;
    lyraMood: string;
    lyraCosmetic: string;
    sanctuaryTheme: string;
    academicStage: string;
    fieldOfStudy: string;
    location: string;
    availableHoursPerDay: number;
  } | null;
  whatMattersToday: Array<{ id: string; title: string; priority: string; dueDate: string | null; category: string }>;
  overdueTasks: Array<{ id: string; title: string; dueDate: string | null; priority: string }>;
  upcomingDeadlines: Array<{ kind: string; id: string; title: string; date: string }>;
  fallingBehindGoals: Array<{ id: string; title: string; progressPercent: number; targetDate: string | null }>;
  recentAccomplishments: Array<{ id: string; title: string; timestamp: string; detail: string }>;
  activeQuests: Array<{ id: string; title: string; description: string; xpReward: number; luminaReward: number; status: string }>;
  recommendedFocus: string;
  activeCapacityAlert: string | null;
}

interface SanctuaryViewProps {
  dashboard: DashboardData;
  onRefresh: () => void;
  onNavigate: (loc: WorldLocationId) => void;
}

export function SanctuaryView({ dashboard, onRefresh, onNavigate }: SanctuaryViewProps) {
  const [quickTask, setQuickTask] = useState("");
  const [quickPriority, setQuickPriority] = useState<"medium" | "high">("high");
  const [briefing, setBriefing] = useState<{
    cadence: string;
    strategicRecommendation: string;
    avoidToday: string;
    evidenceSummary: string;
  } | null>(null);
  const [loadingBriefing, setLoadingBriefing] = useState(false);

  const handleQuickAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTask.trim()) return;
    await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: quickTask.trim(),
        priority: quickPriority,
        category: "focus",
        dueDate: new Date().toISOString().slice(0, 10),
      }),
    });
    setQuickTask("");
    onRefresh();
  };

  const completeTask = async (id: string) => {
    await fetch("/api/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: "done" }),
    });
    onRefresh();
  };

  const generateBriefing = async (cadence: "daily" | "weekly" | "monthly") => {
    setLoadingBriefing(true);
    try {
      const res = await fetch("/api/mentor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cadence }),
      });
      const data = await res.json();
      if (data?.briefing) setBriefing(data.briefing);
    } finally {
      setLoadingBriefing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero Celestial Sanctuary Stage */}
      <section className="astral-panel relative overflow-hidden rounded-3xl p-6 sm:p-8">
        <div className="grid items-center gap-6 md:grid-cols-[auto,1fr]">
          <div className="flex flex-col items-center">
            <LyraFox
              size="lg"
              mood={dashboard.profile?.lyraMood}
              cosmetic={dashboard.profile?.lyraCosmetic}
              level={dashboard.profile?.characterLevel ?? 1}
            />
            <span className="mt-1 font-mono text-[11px] text-lavender-300/80">
              Bond Lv.{dashboard.profile?.lyraBondLevel ?? 1} • {dashboard.profile?.lyraMood ?? "curious"}
            </span>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-lavender-400/30 bg-lavender-400/10 px-3 py-0.5 text-xs text-lavender-300">
                The Celestial Sanctuary
              </span>
              {!dashboard.ai.configured && (
                <span className="rounded-full border border-mutedGold-400/30 bg-mutedGold-400/10 px-3 py-0.5 text-xs text-mutedGold-300">
                  Gemini API key unconfigured (deterministic intelligence active)
                </span>
              )}
            </div>

            <h1 className="font-display text-3xl font-semibold text-cream-100 sm:text-4xl">
              Welcome back, {dashboard.user.displayName}.
            </h1>

            <p className="max-w-2xl text-sm leading-relaxed text-periwinkle-300/90">
              <strong className="text-cream-100">Today’s Focus:</strong>{" "}
              {dashboard.recommendedFocus}
            </p>

            {dashboard.activeCapacityAlert && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-dustyPink-400/35 bg-dustyPink-400/10 px-4 py-3 text-xs text-dustyPink-300">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{dashboard.activeCapacityAlert}</span>
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => generateBriefing("daily")}
                disabled={loadingBriefing}
                className="inline-flex items-center gap-1.5 rounded-xl border border-lavender-400/30 bg-lavender-400/15 px-3.5 py-2 text-xs font-medium text-cream-100 hover:bg-lavender-400/25"
              >
                <Sparkles className="h-3.5 w-3.5 text-mutedGold-300" />
                {loadingBriefing ? "Synthesizing..." : "Daily Briefing"}
              </button>
              <button
                type="button"
                onClick={() => generateBriefing("weekly")}
                disabled={loadingBriefing}
                className="rounded-xl border border-lavender-400/20 bg-midnight-850/70 px-3.5 py-2 text-xs text-periwinkle-300 hover:text-cream-100"
              >
                Weekly Review
              </button>
              <button
                type="button"
                onClick={() => onNavigate("observatory")}
                className="inline-flex items-center gap-1 rounded-xl border border-lavender-400/20 bg-midnight-850/70 px-3.5 py-2 text-xs text-paleAqua-300 hover:text-cream-100"
              >
                World Pulse <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate("compass")}
                className="inline-flex items-center gap-1 rounded-xl border border-lavender-400/20 bg-midnight-850/70 px-3.5 py-2 text-xs text-softMint-300 hover:text-cream-100"
              >
                Inner Compass <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Mentor Briefing Output if requested */}
      {briefing && (
        <section className="astral-panel rounded-3xl p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold capitalize text-cream-100">
              LYRA {briefing.cadence} Mentor Synthesis
            </h2>
            <span className="font-mono text-xs text-periwinkle-300/75">{briefing.evidenceSummary}</span>
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-softMint-400/25 bg-softMint-400/5 p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-softMint-300">
                Highest-Leverage Action
              </div>
              <p className="mt-1.5 text-sm text-cream-100/90">{briefing.strategicRecommendation}</p>
            </div>
            <div className="rounded-2xl border border-dustyPink-400/25 bg-dustyPink-400/5 p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-dustyPink-300">
                What to Avoid
              </div>
              <p className="mt-1.5 text-sm text-cream-100/90">{briefing.avoidToday}</p>
            </div>
          </div>
        </section>
      )}

      {/* Intelligent Overview Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* What Matters Today + Quick Task */}
        <section className="astral-panel rounded-3xl p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold text-cream-100">
              What Matters Today
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("garden")}
              className="text-xs text-lavender-300 hover:underline"
            >
              All Tasks & Quests
            </button>
          </div>

          <form onSubmit={handleQuickAddTask} className="mt-4 flex gap-2">
            <input
              type="text"
              value={quickTask}
              onChange={(e) => setQuickTask(e.target.value)}
              placeholder="Add one meaningful task..."
              className="astral-input flex-1 rounded-xl px-3.5 py-2 text-sm"
            />
            <select
              value={quickPriority}
              onChange={(e) => setQuickPriority(e.target.value as "medium" | "high")}
              className="astral-input rounded-xl px-2.5 py-2 text-xs"
              aria-label="Task priority"
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-lavender-400 px-3.5 py-2 text-xs font-semibold text-midnight-950 hover:bg-lavender-300"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </form>

          <div className="mt-4 space-y-2.5">
            {dashboard.whatMattersToday.length === 0 ? (
              <p className="rounded-2xl border border-lavender-400/10 bg-midnight-950/40 p-4 text-xs text-periwinkle-300/75">
                Your daily slate is clear. Add a focused priority above or pick a quest in The Garden.
              </p>
            ) : (
              dashboard.whatMattersToday.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-lavender-400/15 bg-midnight-900/60 px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-cream-100">{t.title}</div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-periwinkle-300/70">
                      <span className="capitalize">{t.priority}</span>
                      <span>•</span>
                      <span>{t.category}</span>
                      {t.dueDate && <span>• Due {t.dueDate.slice(0, 10)}</span>}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => completeTask(t.id)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-softMint-400/30 bg-softMint-400/10 px-2.5 py-1.5 text-xs text-softMint-300 hover:bg-softMint-400/20"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Done
                  </button>
                </div>
              ))
            )}
          </div>

          {dashboard.overdueTasks.length > 0 && (
            <div className="mt-4 rounded-2xl border border-dustyPink-400/25 bg-dustyPink-400/5 p-3.5">
              <div className="text-xs font-semibold text-dustyPink-300">
                Overdue ({dashboard.overdueTasks.length})
              </div>
              <ul className="mt-1.5 space-y-1 text-xs text-periwinkle-300/85">
                {dashboard.overdueTasks.slice(0, 3).map((t) => (
                  <li key={t.id} className="flex justify-between">
                    <span className="truncate">{t.title}</span>
                    <span className="font-mono text-dustyPink-300/80">{t.dueDate?.slice(0, 10)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Deadlines, Goals Falling Behind & Recent Accomplishments */}
        <section className="astral-panel space-y-5 rounded-3xl p-6">
          <div>
            <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-cream-100">
              <CalendarClock className="h-5 w-5 text-paleAqua-400" /> Upcoming Deadlines
            </h2>
            <div className="mt-3 space-y-2">
              {dashboard.upcomingDeadlines.length === 0 ? (
                <p className="text-xs text-periwinkle-300/70">
                  No upcoming exams, tasks, or opportunity deadlines logged yet.
                </p>
              ) : (
                dashboard.upcomingDeadlines.map((d) => (
                  <div
                    key={`${d.kind}_${d.id}`}
                    className="flex items-center justify-between rounded-xl border border-lavender-400/15 bg-midnight-900/50 px-3.5 py-2 text-xs"
                  >
                    <span className="truncate font-medium text-cream-100">
                      <span className="mr-2 rounded bg-periwinkle-400/15 px-1.5 py-0.5 text-[10px] uppercase text-periwinkle-300">
                        {d.kind}
                      </span>
                      {d.title}
                    </span>
                    <span className="font-mono text-paleAqua-300">{d.date.slice(0, 10)}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-cream-100">
              <Target className="h-4 w-4 text-mutedGold-400" /> Goals Needing Attention
            </h3>
            <div className="mt-2 space-y-2">
              {dashboard.fallingBehindGoals.length === 0 ? (
                <p className="text-xs text-periwinkle-300/70">
                  No goals flagged as falling behind right now.
                </p>
              ) : (
                dashboard.fallingBehindGoals.map((g) => (
                  <div
                    key={g.id}
                    className="flex items-center justify-between rounded-xl border border-mutedGold-400/20 bg-mutedGold-400/5 px-3 py-2 text-xs"
                  >
                    <span className="truncate text-cream-100">{g.title}</span>
                    <span className="font-mono text-mutedGold-300">{g.progressPercent}%</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-cream-100">Recent Real-World Wins</h3>
            <div className="mt-2 space-y-1.5">
              {dashboard.recentAccomplishments.length === 0 ? (
                <p className="text-xs text-periwinkle-300/70">
                  Complete a task, study block, or reflection to build your evidence trail.
                </p>
              ) : (
                dashboard.recentAccomplishments.slice(0, 4).map((a) => (
                  <div key={a.id} className="flex items-center justify-between text-xs text-periwinkle-300/85">
                    <span className="truncate">{a.title}</span>
                    <span className="shrink-0 font-mono text-[11px] text-softMint-300">{a.detail}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
