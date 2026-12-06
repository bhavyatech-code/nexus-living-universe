"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bookmark,
  ExternalLink,
  Globe,
  RefreshCw,
  Rocket,
  Search,
  Target,
  Users,
} from "lucide-react";

interface IntelSource {
  id: string;
  name: string;
  category: string;
  availabilityStatus: string;
  lastSuccessfulSyncAt: string | null;
  lastError: string | null;
}

interface IntelItem {
  id: string;
  title: string;
  summary: string;
  category: string;
  url: string;
  sourceName: string;
  publishedAt: string;
  lastVerifiedAt: string;
  relevanceScore: number;
  relevanceReasons: string;
  recommendedAction: string;
  isBookmarked: boolean;
}

interface OpportunityItem {
  id: string;
  name: string;
  description: string;
  category: string;
  officialSource: string;
  applicationUrl: string;
  status: string;
  deadlineAt: string | null;
  participationPlanJson: string;
}

interface GoalItem {
  id: string;
  title: string;
  horizon: string;
  progressPercent: number;
  status: string;
  targetDate: string | null;
}

export function ObservatoryView({ onDataMutated }: { onDataMutated: () => void }) {
  const [tab, setTab] = useState<"intelligence" | "opportunities" | "goals" | "network">("intelligence");
  const [sources, setSources] = useState<IntelSource[]>([]);
  const [items, setItems] = useState<IntelItem[]>([]);
  const [opportunities, setOpportunities] = useState<OpportunityItem[]>([]);
  const [goals, setGoals] = useState<GoalItem[]>([]);
  const [contacts, setContacts] = useState<
    Array<{ id: string; name: string; roleOrCommunity: string; platform: string; status: string; outreachDraft: string }>
  >([]);

  const [categoryFilter, setCategoryFilter] = useState("all");
  const [searchQ, setSearchQ] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [syncNote, setSyncNote] = useState("");

  // Goal & Contact quick forms
  const [goalTitle, setGoalTitle] = useState("");
  const [goalHorizon, setGoalHorizon] = useState<"long_term" | "short_term">("long_term");
  const [contactName, setContactName] = useState("");
  const [contactRole, setContactRole] = useState("");

  const loadAll = useCallback(async () => {
    const [intRes, oppRes, golRes] = await Promise.all([
      fetch(`/api/intelligence?category=${encodeURIComponent(categoryFilter)}&q=${encodeURIComponent(searchQ)}`),
      fetch("/api/opportunities"),
      fetch("/api/goals"),
    ]);
    if (intRes.ok) {
      const d = await intRes.json();
      setSources(d.sources ?? []);
      setItems(d.items ?? []);
    }
    if (oppRes.ok) {
      const d = await oppRes.json();
      setOpportunities(d.opportunities ?? []);
      setContacts(d.networkingContacts ?? []);
    }
    if (golRes.ok) {
      setGoals((await golRes.json()).goals ?? []);
    }
  }, [categoryFilter, searchQ]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const triggerSync = async () => {
    setSyncing(true);
    setSyncNote("Syncing live public sources (arXiv, HN, GitHub, OpenAlex, RSS)...");
    try {
      const res = await fetch("/api/intelligence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sync" }),
      });
      const d = await res.json();
      if (!res.ok) {
        setSyncNote(d.error || "Sync failed");
      } else {
        setSyncNote(
          `Synced ${d.sourcesSucceeded}/${d.sourcesChecked} sources • ${d.itemsInserted} new verified items.`
        );
        loadAll();
      }
    } finally {
      setSyncing(false);
    }
  };

  const toggleBookmark = async (item: IntelItem) => {
    await fetch("/api/intelligence", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "bookmark", itemId: item.id, isBookmarked: !item.isBookmarked }),
    });
    loadAll();
  };

  const promoteToOpportunity = async (itemId: string) => {
    await fetch("/api/intelligence", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "promote_opportunity", itemId }),
    });
    setTab("opportunities");
    loadAll();
  };

  const updateOppStatus = async (id: string, status: string) => {
    await fetch("/api/opportunities", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "opportunity_status", id, status }),
    });
    loadAll();
    onDataMutated();
  };

  const schedulePrep = async (id: string) => {
    await fetch("/api/opportunities", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "schedule_prep_task", id }),
    });
    setSyncNote("Scheduled preparation task in your Sanctuary & Garden task list.");
    onDataMutated();
  };

  const addGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim()) return;
    await fetch("/api/goals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: goalTitle, horizon: goalHorizon }),
    });
    setGoalTitle("");
    loadAll();
  };

  const bumpGoal = async (g: GoalItem) => {
    const nextPct = Math.min(100, g.progressPercent + 20);
    await fetch("/api/goals", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: g.id, progressPercent: nextPct }),
    });
    loadAll();
    onDataMutated();
  };

  const addContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactRole.trim()) return;
    await fetch("/api/opportunities", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "networking",
        name: contactName,
        roleOrCommunity: contactRole,
      }),
    });
    setContactName("");
    setContactRole("");
    loadAll();
  };

  return (
    <div className="space-y-6">
      <header className="astral-panel rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs uppercase tracking-[0.2em] text-paleAqua-300">
              Strategy, World Pulse & Opportunities
            </span>
            <h1 className="mt-1 font-display text-3xl font-semibold text-cream-100">
              The Observatory
            </h1>
            <p className="mt-1 text-sm text-periwinkle-300/80">
              Traceable real-world intelligence, long-term goals, opportunity roadmaps, and collaboration tracking.
            </p>
          </div>
          <button
            type="button"
            onClick={triggerSync}
            disabled={syncing}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-periwinkle-400 to-paleAqua-400 px-4 py-2 text-xs font-semibold text-midnight-950 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "Syncing Live Sources..." : "Sync World Pulse"}
          </button>
        </div>

        {syncNote && (
          <p className="mt-3 rounded-xl border border-paleAqua-400/25 bg-paleAqua-400/10 px-3.5 py-2 text-xs text-paleAqua-300">
            {syncNote}
          </p>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          {(
            [
              ["intelligence", "World Pulse", Globe],
              ["opportunities", "Opportunity Pipeline", Rocket],
              ["goals", "Strategic Goals", Target],
              ["network", "Collaborations", Users],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition ${
                tab === id
                  ? "bg-lavender-400/20 text-cream-100 ring-1 ring-lavender-400/40"
                  : "text-periwinkle-300/75 hover:bg-midnight-850"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>
      </header>

      {tab === "intelligence" && (
        <div className="space-y-4">
          {/* Filters + Source Health */}
          <div className="astral-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
            <div className="flex flex-wrap gap-1.5">
              {["all", "tech_ai", "career", "entrepreneurship", "india", "education", "finance"].map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`rounded-lg px-2.5 py-1 text-xs capitalize ${
                      categoryFilter === cat
                        ? "bg-paleAqua-400/20 text-paleAqua-300"
                        : "text-periwinkle-300/70 hover:text-cream-100"
                    }`}
                  >
                    {cat.replace("_", " & ")}
                  </button>
                )
              )}
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-periwinkle-300/60" />
              <input
                type="search"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Filter developments..."
                className="astral-input w-full rounded-xl py-1.5 pl-8 pr-3 text-xs"
              />
            </div>
          </div>

          {items.length === 0 ? (
            <div className="astral-panel rounded-3xl p-8 text-center text-sm text-periwinkle-300/80">
              No ingested external items stored yet. Click <strong>Sync World Pulse</strong> above to fetch real verified updates from {sources.length} registered sources.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {items.map((item) => (
                <article key={item.id} className="astral-panel flex flex-col justify-between rounded-3xl p-5">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="rounded-full bg-periwinkle-400/15 px-2.5 py-0.5 uppercase tracking-wider text-periwinkle-300">
                        {item.category}
                      </span>
                      <span className="font-mono text-mutedGold-300">
                        Relevance {Math.round(item.relevanceScore * 100)}%
                      </span>
                    </div>
                    <h3 className="mt-2 font-display text-xl font-semibold text-cream-100">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-periwinkle-300/85">
                      {item.summary}
                    </p>
                    <p className="mt-2 text-[11px] text-softMint-300/90">
                      <strong>Recommended:</strong> {item.recommendedAction}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-lavender-400/15 pt-3 text-[11px]">
                    <span className="text-periwinkle-300/65">
                      {item.sourceName} • Verified {item.lastVerifiedAt.slice(0, 10)}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleBookmark(item)}
                        className={`rounded-lg p-1.5 ${
                          item.isBookmarked ? "text-mutedGold-300" : "text-periwinkle-300/60"
                        }`}
                        title="Bookmark"
                      >
                        <Bookmark className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => promoteToOpportunity(item.id)}
                        className="rounded-lg border border-lavender-400/30 px-2.5 py-1 text-lavender-300 hover:bg-lavender-400/15"
                      >
                        Track Opportunity
                      </button>
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-paleAqua-300 hover:underline"
                      >
                        Source <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Source Health Registry */}
          <div className="astral-panel rounded-3xl p-5">
            <h3 className="text-sm font-semibold text-cream-100">
              Source Registry & Freshness ({sources.length})
            </h3>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {sources.map((s) => (
                <div
                  key={s.id}
                  className="rounded-xl border border-lavender-400/15 bg-midnight-900/60 p-3 text-[11px]"
                >
                  <div className="font-medium text-cream-100">{s.name}</div>
                  <div className="mt-1 font-mono text-periwinkle-300/70">
                    Status: <span className="text-softMint-300">{s.availabilityStatus}</span>
                  </div>
                  <div className="font-mono text-periwinkle-300/60">
                    Sync: {s.lastSuccessfulSyncAt ? s.lastSuccessfulSyncAt.slice(0, 16) : "Never synced"}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "opportunities" && (
        <div className="space-y-4">
          {opportunities.length === 0 ? (
            <div className="astral-panel rounded-3xl p-8 text-center text-sm text-periwinkle-300/80">
              No opportunities tracked yet. Promote any hackathon, internship, or fellowship from World Pulse.
            </div>
          ) : (
            opportunities.map((o) => {
              const plan = JSON.parse(o.participationPlanJson || "{}") as { checklist?: string[] };
              return (
                <div key={o.id} className="astral-panel rounded-3xl p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className="rounded-full bg-mutedGold-400/15 px-2.5 py-0.5 text-[10px] uppercase text-mutedGold-300">
                        {o.category}
                      </span>
                      <h3 className="mt-1.5 font-display text-2xl font-semibold text-cream-100">
                        {o.name}
                      </h3>
                      <p className="mt-1 text-xs text-periwinkle-300/80">{o.description}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={o.status}
                        onChange={(e) => updateOppStatus(o.id, e.target.value)}
                        className="astral-input rounded-xl px-3 py-1.5 text-xs"
                      >
                        <option value="discovered">Discovered</option>
                        <option value="under_evaluation">Evaluating</option>
                        <option value="interested">Interested</option>
                        <option value="preparing">Preparing</option>
                        <option value="applied">Applied</option>
                        <option value="participating">Participating</option>
                        <option value="completed">Completed</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => schedulePrep(o.id)}
                        className="rounded-xl border border-softMint-400/35 bg-softMint-400/10 px-3 py-1.5 text-xs text-softMint-300"
                      >
                        Schedule Prep Task
                      </button>
                    </div>
                  </div>
                  {plan.checklist && (
                    <ul className="mt-3 grid gap-1.5 border-t border-lavender-400/15 pt-3 text-xs text-periwinkle-300/80 sm:grid-cols-2">
                      {plan.checklist.map((step, i) => (
                        <li key={i}>• {step}</li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === "goals" && (
        <section className="astral-panel space-y-5 rounded-3xl p-6">
          <form onSubmit={addGoal} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              placeholder="Strategic goal (e.g. Ship open-source AI agent toolkit)"
              className="astral-input flex-1 rounded-xl px-3.5 py-2 text-sm"
            />
            <select
              value={goalHorizon}
              onChange={(e) => setGoalHorizon(e.target.value as typeof goalHorizon)}
              className="astral-input rounded-xl px-3 py-2 text-xs"
            >
              <option value="long_term">Long-Term</option>
              <option value="short_term">Short-Term</option>
            </select>
            <button
              type="submit"
              className="rounded-xl bg-lavender-400 px-4 py-2 text-xs font-semibold text-midnight-950"
            >
              Set Goal
            </button>
          </form>

          <div className="space-y-3">
            {goals.map((g) => (
              <div
                key={g.id}
                className="flex items-center justify-between gap-4 rounded-2xl border border-lavender-400/15 bg-midnight-900/60 p-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-periwinkle-400/15 px-2 py-0.5 text-[10px] uppercase text-periwinkle-300">
                      {g.horizon.replace("_", " ")}
                    </span>
                    <h3 className="truncate font-medium text-cream-100">{g.title}</h3>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-midnight-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-lavender-400 to-mutedGold-400"
                      style={{ width: `${g.progressPercent}%` }}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => bumpGoal(g)}
                  className="shrink-0 rounded-xl border border-mutedGold-400/35 px-3 py-1.5 font-mono text-xs text-mutedGold-300 hover:bg-mutedGold-400/10"
                >
                  {g.progressPercent}% (+20%)
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === "network" && (
        <section className="astral-panel space-y-4 rounded-3xl p-6">
          <p className="text-xs text-periwinkle-300/80">
            Track authentic collaborators, open-source maintainers, and communities. NEXUS never messages anyone automatically without your explicit action.
          </p>
          <form onSubmit={addContact} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="Person or Community name"
              className="astral-input flex-1 rounded-xl px-3.5 py-2 text-xs"
            />
            <input
              type="text"
              value={contactRole}
              onChange={(e) => setContactRole(e.target.value)}
              placeholder="Role / Shared interest"
              className="astral-input flex-1 rounded-xl px-3.5 py-2 text-xs"
            />
            <button
              type="submit"
              className="rounded-xl bg-paleAqua-400 px-4 py-2 text-xs font-semibold text-midnight-950"
            >
              Add Contact
            </button>
          </form>
          <div className="space-y-2">
            {contacts.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-xl border border-lavender-400/15 bg-midnight-900/60 px-4 py-3 text-xs"
              >
                <div>
                  <div className="font-medium text-cream-100">{c.name}</div>
                  <div className="text-periwinkle-300/75">{c.roleOrCommunity}</div>
                </div>
                <span className="rounded-full bg-lavender-400/15 px-2.5 py-0.5 text-[10px] uppercase text-lavender-300">
                  {c.status}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
