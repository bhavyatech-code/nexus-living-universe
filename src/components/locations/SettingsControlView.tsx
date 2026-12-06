"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Brain, Download, Plug, Shield, Trash2 } from "lucide-react";

interface MemoryItem {
  id: string;
  layer: string;
  category: string;
  content: string;
  importance: number;
  isUserEdited: boolean;
}

interface IntegrationItem {
  id: string;
  name: string;
  category: string;
  configured: boolean;
  requiredEnvVars: string[];
  setupNote: string;
}

export function SettingsControlView({
  onUpdated,
  onAccountDeleted,
}: {
  onUpdated: () => void;
  onAccountDeleted: () => void;
}) {
  const [displayName, setDisplayName] = useState("");
  const [academicStage, setAcademicStage] = useState("");
  const [fieldOfStudy, setFieldOfStudy] = useState("");
  const [location, setLocation] = useState("");
  const [activeProjectsSummary, setActiveProjectsSummary] = useState("");
  const [availableHours, setAvailableHours] = useState(4);
  const [proactiveBriefings, setProactiveBriefings] = useState(true);
  const [expenseTracking, setExpenseTracking] = useState(false);
  const [askBeforeAnswering, setAskBeforeAnswering] = useState(true);
  const [mindMode, setMindMode] = useState<"explore" | "challenge" | "reflect">("explore");

  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationItem[]>([]);
  const [newMemContent, setNewMemContent] = useState("");
  const [savedNotice, setSavedNotice] = useState("");

  const loadAll = useCallback(async () => {
    const [setRes, memRes, intRes] = await Promise.all([
      fetch("/api/settings"),
      fetch("/api/memories"),
      fetch("/api/integrations"),
    ]);
    if (setRes.ok) {
      const d = await setRes.json();
      setDisplayName(d.user?.displayName ?? "");
      setAcademicStage(d.profile?.academicStage ?? "");
      setFieldOfStudy(d.profile?.fieldOfStudy ?? "");
      setLocation(d.profile?.location ?? "");
      setActiveProjectsSummary(d.profile?.activeProjectsSummary ?? "");
      setAvailableHours(d.profile?.availableHoursPerDay ?? 4);
      setProactiveBriefings(Boolean(d.preferences?.proactiveBriefingsEnabled));
      setExpenseTracking(Boolean(d.preferences?.expenseTrackingEnabled));
      setAskBeforeAnswering(Boolean(d.preferences?.lyraAskBeforeAnswering));
      setMindMode(d.preferences?.independentMindMode ?? "explore");
    }
    if (memRes.ok) setMemories((await memRes.json()).memories ?? []);
    if (intRes.ok) setIntegrations((await intRes.json()).integrations ?? []);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName,
        academicStage,
        fieldOfStudy,
        location,
        activeProjectsSummary,
        availableHoursPerDay: Number(availableHours),
        proactiveBriefingsEnabled: proactiveBriefings,
        expenseTrackingEnabled: expenseTracking,
        lyraAskBeforeAnswering: askBeforeAnswering,
        independentMindMode: mindMode,
      }),
    });
    setSavedNotice("Settings & personal context saved.");
    onUpdated();
  };

  const addMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemContent.trim()) return;
    await fetch("/api/memories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        layer: "long_term",
        category: "user_defined",
        content: newMemContent,
        importance: 4,
      }),
    });
    setNewMemContent("");
    loadAll();
  };

  const deleteMemory = async (id: string) => {
    await fetch(`/api/memories?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    loadAll();
  };

  const deleteAccount = async () => {
    if (!window.confirm("Permanently delete your NEXUS account and all stored data?")) return;
    await fetch("/api/settings", { method: "DELETE" });
    onAccountDeleted();
  };

  return (
    <div className="space-y-6">
      <header className="astral-panel rounded-3xl p-6">
        <span className="text-xs uppercase tracking-[0.2em] text-lavender-300">
          Trust, Memory & User Sovereignty
        </span>
        <h1 className="mt-1 font-display text-3xl font-semibold text-cream-100">
          Control & Memory Center
        </h1>
        <p className="mt-1 text-sm text-periwinkle-300/80">
          Inspect and edit every memory LYRA stores, manage external integrations honestly, export your data, or delete your account.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Profile & Mentorship Controls */}
        <section className="astral-panel space-y-4 rounded-3xl p-6">
          <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-cream-100">
            <Shield className="h-5 w-5 text-softMint-300" /> Personal Context & Controls
          </h2>
          <form onSubmit={saveSettings} className="space-y-3 text-xs">
            <div>
              <label className="text-periwinkle-300">Display Name</label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="astral-input mt-1 w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-periwinkle-300">Academic Stage</label>
                <input
                  type="text"
                  value={academicStage}
                  onChange={(e) => setAcademicStage(e.target.value)}
                  className="astral-input mt-1 w-full rounded-xl px-3 py-2"
                />
              </div>
              <div>
                <label className="text-periwinkle-300">Location (Eligibility Context)</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="astral-input mt-1 w-full rounded-xl px-3 py-2"
                />
              </div>
            </div>
            <div>
              <label className="text-periwinkle-300">Field of Study</label>
              <input
                type="text"
                value={fieldOfStudy}
                onChange={(e) => setFieldOfStudy(e.target.value)}
                className="astral-input mt-1 w-full rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="text-periwinkle-300">Active Projects Focus</label>
              <input
                type="text"
                value={activeProjectsSummary}
                onChange={(e) => setActiveProjectsSummary(e.target.value)}
                placeholder="e.g. Building LLM evaluation toolkit"
                className="astral-input mt-1 w-full rounded-xl px-3 py-2"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-periwinkle-300">Available Focus Hours / Day</label>
                <input
                  type="number"
                  step="0.5"
                  min={0.5}
                  max={16}
                  value={availableHours}
                  onChange={(e) => setAvailableHours(Number(e.target.value))}
                  className="astral-input mt-1 w-full rounded-xl px-3 py-2"
                />
              </div>
              <div>
                <label className="text-periwinkle-300">Default Independent Mind Mode</label>
                <select
                  value={mindMode}
                  onChange={(e) => setMindMode(e.target.value as typeof mindMode)}
                  className="astral-input mt-1 w-full rounded-xl px-3 py-2"
                >
                  <option value="explore">Explore</option>
                  <option value="challenge">Challenge</option>
                  <option value="reflect">Reflect</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={proactiveBriefings}
                  onChange={(e) => setProactiveBriefings(e.target.checked)}
                />
                Enable proactive mentor briefings
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={askBeforeAnswering}
                  onChange={(e) => setAskBeforeAnswering(e.target.checked)}
                />
                LYRA asks what I think first on major questions
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={expenseTracking}
                  onChange={(e) => setExpenseTracking(e.target.checked)}
                />
                Enable personal expense tracking in The Treasury
              </label>
            </div>

            {savedNotice && <p className="text-softMint-300">{savedNotice}</p>}

            <button
              type="submit"
              className="rounded-xl bg-lavender-400 px-5 py-2 font-semibold text-midnight-950"
            >
              Save Changes
            </button>
          </form>

          <div className="flex flex-wrap gap-3 border-t border-lavender-400/15 pt-4">
            <a
              href="/api/settings?export=1"
              className="inline-flex items-center gap-1.5 rounded-xl border border-paleAqua-400/35 px-3.5 py-2 text-xs text-paleAqua-300"
            >
              <Download className="h-3.5 w-3.5" /> Export All Data (JSON)
            </a>
            <button
              type="button"
              onClick={deleteAccount}
              className="inline-flex items-center gap-1.5 rounded-xl border border-dustyPink-400/40 px-3.5 py-2 text-xs text-dustyPink-300"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete Account
            </button>
          </div>
        </section>

        {/* User-Controlled AI Memory + Integrations */}
        <section className="space-y-6">
          <div className="astral-panel space-y-3 rounded-3xl p-6">
            <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-cream-100">
              <Brain className="h-5 w-5 text-lavender-300" /> LYRA Memory Vault ({memories.length})
            </h2>
            <form onSubmit={addMemory} className="flex gap-2">
              <input
                type="text"
                value={newMemContent}
                onChange={(e) => setNewMemContent(e.target.value)}
                placeholder="Add an explicit long-term memory for LYRA..."
                className="astral-input flex-1 rounded-xl px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="rounded-xl bg-paleAqua-400 px-3.5 py-2 text-xs font-semibold text-midnight-950"
              >
                Remember
              </button>
            </form>
            <div className="max-h-56 space-y-2 overflow-y-auto">
              {memories.map((m) => (
                <div
                  key={m.id}
                  className="flex items-start justify-between gap-2 rounded-xl border border-lavender-400/15 bg-midnight-900/60 px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-mono text-[10px] uppercase text-mutedGold-300">
                      [{m.layer} • {m.category}]
                    </span>
                    <div className="mt-0.5 text-cream-100">{m.content}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteMemory(m.id)}
                    className="text-periwinkle-300/60 hover:text-dustyPink-300"
                    aria-label="Delete memory"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="astral-panel space-y-3 rounded-3xl p-6">
            <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-cream-100">
              <Plug className="h-5 w-5 text-mutedGold-300" /> External Integrations Registry
            </h2>
            <div className="space-y-2">
              {integrations.map((intg) => (
                <div
                  key={intg.id}
                  className="rounded-xl border border-lavender-400/15 bg-midnight-900/50 p-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-cream-100">{intg.name}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] uppercase ${
                        intg.configured
                          ? "bg-softMint-400/15 text-softMint-300"
                          : "bg-lavender-400/10 text-periwinkle-300/70"
                      }`}
                    >
                      {intg.configured ? "Configured" : "Not Connected"}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-periwinkle-300/75">{intg.setupNote}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
