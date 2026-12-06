"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Award, CheckCircle2, Pause, Plus, Shield, Sprout, Swords } from "lucide-react";

interface TaskItem {
  id: string;
  title: string;
  priority: string;
  category: string;
  status: string;
  dueDate: string | null;
}

interface HabitItem {
  id: string;
  title: string;
  targetPerWeek: number;
  currentStreak: number;
  isPaused: boolean;
}

interface SkillItem {
  id: string;
  slug: string;
  name: string;
  category: string;
  level: number;
  xp: number;
}

interface QuestItem {
  id: string;
  title: string;
  description: string;
  questType: string;
  xpReward: number;
  luminaReward: number;
  skillSlug: string;
  status: string;
}

interface AchievementItem {
  id: string;
  title: string;
  description: string;
  rarity: string;
  unlockedAt: string;
}

export function GardenView({ onXpEarned }: { onXpEarned: () => void }) {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [habits, setHabits] = useState<HabitItem[]>([]);
  const [skills, setSkills] = useState<SkillItem[]>([]);
  const [quests, setQuests] = useState<QuestItem[]>([]);
  const [achievements, setAchievements] = useState<AchievementItem[]>([]);

  const [newHabit, setNewHabit] = useState("");
  const [newTask, setNewTask] = useState("");
  const [newTaskDue, setNewTaskDue] = useState("");
  const [questTitle, setQuestTitle] = useState("");
  const [questDesc, setQuestDesc] = useState("");

  const loadAll = useCallback(async () => {
    const [tRes, hRes, rRes] = await Promise.all([
      fetch("/api/tasks"),
      fetch("/api/habits"),
      fetch("/api/rpg"),
    ]);
    if (tRes.ok) setTasks((await tRes.json()).tasks ?? []);
    if (hRes.ok) setHabits((await hRes.json()).habits ?? []);
    if (rRes.ok) {
      const d = await rRes.json();
      setSkills(d.skills ?? []);
      setQuests(d.quests ?? []);
      setAchievements(d.achievements ?? []);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const addTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.trim()) return;
    await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newTask,
        dueDate: newTaskDue || null,
        priority: "medium",
        category: "growth",
      }),
    });
    setNewTask("");
    setNewTaskDue("");
    loadAll();
  };

  const toggleTaskDone = async (t: TaskItem) => {
    await fetch("/api/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: t.id, status: t.status === "done" ? "todo" : "done" }),
    });
    loadAll();
    onXpEarned();
  };

  const addHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHabit.trim()) return;
    await fetch("/api/habits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: newHabit, targetPerWeek: 4 }),
    });
    setNewHabit("");
    loadAll();
  };

  const logHabit = async (habitId: string) => {
    await fetch("/api/habits", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "log", habitId, energyLevel: 4 }),
    });
    loadAll();
    onXpEarned();
  };

  const pauseHabit = async (habitId: string) => {
    await fetch("/api/habits", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "pause", habitId }),
    });
    loadAll();
  };

  const createQuest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!questTitle.trim() || !questDesc.trim()) return;
    await fetch("/api/rpg", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_quest",
        title: questTitle,
        description: questDesc,
        questType: "daily",
        skillSlug: "consistency",
        xpReward: 45,
      }),
    });
    setQuestTitle("");
    setQuestDesc("");
    loadAll();
  };

  const completeQuest = async (questId: string) => {
    await fetch("/api/rpg", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "complete_quest", questId }),
    });
    loadAll();
    onXpEarned();
  };

  return (
    <div className="space-y-6">
      <header className="astral-panel rounded-3xl p-6">
        <span className="text-xs uppercase tracking-[0.2em] text-softMint-300">
          Growth, Habits & RPG Constellations
        </span>
        <h1 className="mt-1 font-display text-3xl font-semibold text-cream-100">
          The Garden of Growth
        </h1>
        <p className="mt-1 text-sm text-periwinkle-300/80">
          Steady routines without guilt, active quests tied to real action, and your 10 Skill Constellations.
        </p>
      </header>

      {/* 10 Skill Constellations */}
      <section className="astral-panel rounded-3xl p-6">
        <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-cream-100">
          <Shield className="h-5 w-5 text-mutedGold-300" /> Skill Trees (10 Constellations)
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {skills.map((s) => (
            <div
              key={s.id}
              className="rounded-2xl border border-lavender-400/15 bg-midnight-900/60 p-3.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-wider text-periwinkle-300/65">
                  {s.category}
                </span>
                <span className="font-mono text-xs text-mutedGold-300">Lv.{s.level}</span>
              </div>
              <div className="mt-1 text-sm font-medium text-cream-100">{s.name}</div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-midnight-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-softMint-400 to-paleAqua-400"
                  style={{ width: `${Math.min(100, (s.xp % 100) || (s.xp > 0 ? 100 : 6))}%` }}
                />
              </div>
              <div className="mt-1 font-mono text-[10px] text-periwinkle-300/65">{s.xp} XP</div>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Supportive Habits & Tasks */}
        <section className="astral-panel space-y-5 rounded-3xl p-6">
          <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-cream-100">
            <Sprout className="h-5 w-5 text-softMint-400" /> Habits & Tasks
          </h2>

          <form onSubmit={addHabit} className="flex gap-2">
            <input
              type="text"
              value={newHabit}
              onChange={(e) => setNewHabit(e.target.value)}
              placeholder="New gentle habit (e.g. 25m deep reading)"
              className="astral-input flex-1 rounded-xl px-3.5 py-2 text-xs"
            />
            <button
              type="submit"
              className="rounded-xl bg-softMint-400 px-3.5 py-2 text-xs font-semibold text-midnight-950"
            >
              Plant
            </button>
          </form>

          <div className="space-y-2">
            {habits.map((h) => (
              <div
                key={h.id}
                className="flex items-center justify-between rounded-2xl border border-softMint-400/20 bg-midnight-900/60 px-3.5 py-2.5 text-xs"
              >
                <div>
                  <div className="font-medium text-cream-100">{h.title}</div>
                  <div className="font-mono text-[11px] text-softMint-300/80">
                    Streak: {h.currentStreak} {h.isPaused ? "• Paused (rest mode)" : ""}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => pauseHabit(h.id)}
                    className="rounded-lg border border-lavender-400/20 p-1.5 text-periwinkle-300"
                    title="Pause without penalty"
                  >
                    <Pause className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => logHabit(h.id)}
                    className="rounded-lg bg-softMint-400/20 px-2.5 py-1.5 text-softMint-300 hover:bg-softMint-400/30"
                  >
                    Log Today
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={addTask} className="flex flex-wrap gap-2 border-t border-lavender-400/15 pt-4">
            <input
              type="text"
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
              placeholder="New task..."
              className="astral-input flex-1 rounded-xl px-3.5 py-2 text-xs"
            />
            <input
              type="date"
              value={newTaskDue}
              onChange={(e) => setNewTaskDue(e.target.value)}
              className="astral-input rounded-xl px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-lavender-400 px-3 py-2 text-xs font-semibold text-midnight-950"
            >
              <Plus className="h-3.5 w-3.5" /> Task
            </button>
          </form>

          <div className="max-h-60 space-y-2 overflow-y-auto">
            {tasks.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between rounded-xl border border-lavender-400/15 bg-midnight-950/50 px-3 py-2 text-xs"
              >
                <span className={t.status === "done" ? "line-through text-periwinkle-300/50" : "text-cream-100"}>
                  {t.title}
                </span>
                <button
                  type="button"
                  onClick={() => toggleTaskDone(t)}
                  className="text-softMint-300 hover:underline"
                >
                  {t.status === "done" ? "Reopen" : "Complete"}
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Quests & Achievements */}
        <section className="astral-panel space-y-5 rounded-3xl p-6">
          <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-cream-100">
            <Swords className="h-5 w-5 text-mutedGold-300" /> Active Quests & Relics
          </h2>

          <form onSubmit={createQuest} className="space-y-2">
            <input
              type="text"
              value={questTitle}
              onChange={(e) => setQuestTitle(e.target.value)}
              placeholder="Custom quest title"
              className="astral-input w-full rounded-xl px-3.5 py-2 text-xs"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={questDesc}
                onChange={(e) => setQuestDesc(e.target.value)}
                placeholder="Real-world completion condition"
                className="astral-input flex-1 rounded-xl px-3.5 py-2 text-xs"
              />
              <button
                type="submit"
                className="rounded-xl bg-mutedGold-400 px-3.5 py-2 text-xs font-semibold text-midnight-950"
              >
                Embark
              </button>
            </div>
          </form>

          <div className="space-y-2.5">
            {quests.map((q) => (
              <div
                key={q.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-lavender-400/15 bg-midnight-900/60 p-3.5"
              >
                <div>
                  <div className="text-sm font-medium text-cream-100">{q.title}</div>
                  <div className="mt-0.5 text-xs text-periwinkle-300/75">{q.description}</div>
                  <div className="mt-1 font-mono text-[11px] text-mutedGold-300">
                    +{q.xpReward} XP • +{q.luminaReward} Lumina
                  </div>
                </div>
                {q.status === "completed" ? (
                  <span className="text-xs text-softMint-300">Completed ✓</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => completeQuest(q.id)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-softMint-400/35 bg-softMint-400/10 px-3 py-1.5 text-xs text-softMint-300 hover:bg-softMint-400/20"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="border-t border-lavender-400/15 pt-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-cream-100">
              <Award className="h-4 w-4 text-mutedGold-400" /> Unlocked Achievements ({achievements.length})
            </h3>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {achievements.map((a) => (
                <div
                  key={a.id}
                  className="rounded-xl border border-mutedGold-400/25 bg-mutedGold-400/5 p-2.5 text-xs"
                >
                  <div className="font-semibold text-mutedGold-300">{a.title}</div>
                  <div className="mt-0.5 text-[11px] text-periwinkle-300/80">{a.description}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
