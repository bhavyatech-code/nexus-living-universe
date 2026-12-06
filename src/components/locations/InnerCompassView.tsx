"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Brain,
  Compass,
  Feather,
  GitBranch,
  History,
  Lock,
  Scale,
  UserCheck,
} from "lucide-react";

interface JournalEntry {
  id: string;
  category: string;
  promptText: string;
  title: string;
  content: string;
  excludeFromAiAnalysis: boolean;
  createdAt: string;
}

interface BeliefRecord {
  id: string;
  statement: string;
  origin: string;
  confidence: number;
  supportingEvidence: string;
  challengingEvidence: string;
  changeMindCriteria: string;
  currentStatus: string;
  updatedAt: string;
}

interface BeliefRevision {
  id: string;
  beliefId: string;
  previousStatement: string;
  previousConfidence: number;
  revisionNote: string;
  createdAt: string;
}

interface DecisionRecord {
  id: string;
  title: string;
  actualProblem: string;
  preferredChoice: string;
  finalDecision: string;
  expectedOutcome: string;
  actualOutcome: string;
  status: string;
}

interface Observation {
  id: string;
  dimension: string;
  sourceKind: string;
  statement: string;
  evidenceSummary: string;
  userStatus: string;
}

interface ThinkingExercise {
  id: string;
  exerciseType: string;
  mindMode: string;
  prompt: string;
  userReasoning: string;
  lyraCritique: string;
  revisedReasoning: string;
}

export function InnerCompassView({ onXpEarned }: { onXpEarned: () => void }) {
  const [tab, setTab] = useState<
    "journal" | "gym" | "beliefs" | "decisions" | "identity" | "timeline"
  >("journal");

  const [journals, setJournals] = useState<JournalEntry[]>([]);
  const [prompts, setPrompts] = useState<Array<{ id: string; category: string; question: string; isArchived: boolean }>>([]);
  const [beliefs, setBeliefs] = useState<BeliefRecord[]>([]);
  const [revisions, setRevisions] = useState<BeliefRevision[]>([]);
  const [decisions, setDecisions] = useState<DecisionRecord[]>([]);
  const [observations, setObservations] = useState<Observation[]>([]);
  const [exercises, setExercises] = useState<ThinkingExercise[]>([]);
  const [timeline, setTimeline] = useState<
    Array<{ id: string; kind: string; title: string; detail: string; date: string }>
  >([]);

  // Journal state
  const [jCat, setJCat] = useState("Values & Direction");
  const [jTitle, setJTitle] = useState("");
  const [jContent, setJContent] = useState("");
  const [jPrivate, setJPrivate] = useState(false);
  const [newPromptQ, setNewPromptQ] = useState("");

  // Gym state
  const [exType, setExType] = useState<"first_principles" | "socratic" | "dilemma" | "debate" | "scenario">("first_principles");
  const [gymPrompt, setGymPrompt] = useState(
    "What is a career or learning goal you want right now, and how would you evaluate it from first principles if no one else could see your resume?"
  );
  const [userReasoning, setUserReasoning] = useState("");
  const [gymSubmitting, setGymSubmitting] = useState(false);

  // Belief state
  const [bStatement, setBStatement] = useState("");
  const [bOrigin, setBOrigin] = useState("");
  const [bConfidence, setBConfidence] = useState(70);
  const [bSupport, setBSupport] = useState("");
  const [bChallenge, setBChallenge] = useState("");
  const [bChangeMind, setBChangeMind] = useState("");

  // Decision state
  const [dTitle, setDTitle] = useState("");
  const [dProblem, setDProblem] = useState("");
  const [dRisks, setDRisks] = useState("");
  const [dPreferred, setDPreferred] = useState("");
  const [dExpected, setDExpected] = useState("");

  // Observation state
  const [obsDim, setObsDim] = useState("How I Learn Best");
  const [obsStatement, setObsStatement] = useState("");

  const loadAll = useCallback(async () => {
    const res = await fetch("/api/compass");
    if (!res.ok) return;
    const d = await res.json();
    setJournals(d.journals ?? []);
    setPrompts(d.prompts ?? []);
    setBeliefs(d.beliefs ?? []);
    setRevisions(d.revisions ?? []);
    setDecisions(d.decisions ?? []);
    setObservations(d.observations ?? []);
    setExercises(d.exercises ?? []);
    setTimeline(d.timeline ?? []);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const submitJournal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jTitle.trim() || !jContent.trim()) return;
    await fetch("/api/compass", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "journal",
        category: jCat,
        title: jTitle,
        content: jContent,
        excludeFromAiAnalysis: jPrivate,
      }),
    });
    setJTitle("");
    setJContent("");
    loadAll();
    onXpEarned();
  };

  const addPrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPromptQ.trim()) return;
    await fetch("/api/compass", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "prompt", category: jCat, question: newPromptQ }),
    });
    setNewPromptQ("");
    loadAll();
  };

  const submitThinkingExercise = async (e: React.FormEvent) => {
    e.preventDefault();
    if (userReasoning.trim().length < 10) return;
    setGymSubmitting(true);
    try {
      await fetch("/api/compass", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "thinking_exercise",
          exerciseType: exType,
          mindMode: "challenge",
          prompt: gymPrompt,
          userReasoning,
        }),
      });
      setUserReasoning("");
      loadAll();
      onXpEarned();
    } finally {
      setGymSubmitting(false);
    }
  };

  const submitBelief = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bStatement.trim()) return;
    await fetch("/api/compass", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "belief",
        statement: bStatement,
        origin: bOrigin,
        confidence: bConfidence,
        supportingEvidence: bSupport,
        challengingEvidence: bChallenge,
        changeMindCriteria: bChangeMind,
      }),
    });
    setBStatement("");
    setBOrigin("");
    setBSupport("");
    setBChallenge("");
    setBChangeMind("");
    loadAll();
    onXpEarned();
  };

  const reviseBeliefConfidence = async (b: BeliefRecord) => {
    const note = window.prompt("What shifted your thinking about this belief?");
    if (!note) return;
    const nextConf = Math.max(0, Math.min(100, b.confidence - 15));
    await fetch("/api/compass", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "revise_belief",
        id: b.id,
        statement: b.statement,
        confidence: nextConf,
        revisionNote: note,
      }),
    });
    loadAll();
  };

  const submitDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dTitle.trim() || !dProblem.trim()) return;
    await fetch("/api/compass", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "decision",
        title: dTitle,
        actualProblem: dProblem,
        benefitsRisks: dRisks,
        preferredChoice: dPreferred,
        finalDecision: dPreferred,
        expectedOutcome: dExpected,
      }),
    });
    setDTitle("");
    setDProblem("");
    setDRisks("");
    setDPreferred("");
    setDExpected("");
    loadAll();
  };

  const recordOutcome = async (d: DecisionRecord) => {
    const actual = window.prompt("What actually happened compared to your expectations?");
    if (!actual) return;
    await fetch("/api/compass", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "review_decision",
        id: d.id,
        actualOutcome: actual,
        status: "reviewed",
      }),
    });
    loadAll();
  };

  const addObservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!obsStatement.trim()) return;
    await fetch("/api/compass", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "observation",
        dimension: obsDim,
        sourceKind: "user_stated",
        statement: obsStatement,
      }),
    });
    setObsStatement("");
    loadAll();
  };

  const updateObservationStatus = async (id: string, userStatus: "accepted" | "rejected") => {
    await fetch("/api/compass", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "update_observation", id, userStatus }),
    });
    loadAll();
  };

  return (
    <div className="space-y-6">
      <header className="astral-panel rounded-3xl p-6">
        <span className="text-xs uppercase tracking-[0.2em] text-mutedGold-300">
          Self-Discovery & Independent Thinking Engine
        </span>
        <h1 className="mt-1 font-display text-3xl font-semibold text-cream-100">
          The Inner Compass
        </h1>
        <p className="mt-1 text-sm text-periwinkle-300/80">
          Your thoughts, beliefs, and life decisions belong to you. Think first before consulting AI; revise your views openly over time.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {(
            [
              ["journal", "Self-Discovery Journal", Feather],
              ["gym", "Independent Thinking Gym", Brain],
              ["beliefs", "Belief Laboratory", GitBranch],
              ["decisions", "Decision Observatory", Scale],
              ["identity", "Identity & Observations", UserCheck],
              ["timeline", "Evolution Timeline", History],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition ${
                tab === id
                  ? "bg-mutedGold-400/20 text-cream-100 ring-1 ring-mutedGold-400/45"
                  : "text-periwinkle-300/75 hover:bg-midnight-850"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>
      </header>

      {tab === "journal" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="astral-panel space-y-4 rounded-3xl p-6">
            <h2 className="font-display text-2xl font-semibold text-cream-100">
              Private Reflection
            </h2>
            <form onSubmit={submitJournal} className="space-y-3">
              <input
                type="text"
                value={jCat}
                onChange={(e) => setJCat(e.target.value)}
                placeholder="Category (customizable)"
                className="astral-input w-full rounded-xl px-3.5 py-2 text-xs"
              />
              <input
                type="text"
                required
                value={jTitle}
                onChange={(e) => setJTitle(e.target.value)}
                placeholder="Reflection title"
                className="astral-input w-full rounded-xl px-3.5 py-2 text-sm"
              />
              <textarea
                required
                rows={6}
                value={jContent}
                onChange={(e) => setJContent(e.target.value)}
                placeholder="Write freely without performing..."
                className="astral-input w-full rounded-2xl p-3.5 text-sm"
              />
              <label className="flex cursor-pointer items-center gap-2 text-xs text-periwinkle-300/85">
                <input
                  type="checkbox"
                  checked={jPrivate}
                  onChange={(e) => setJPrivate(e.target.checked)}
                  className="accent-mutedGold-400"
                />
                <Lock className="h-3.5 w-3.5 text-mutedGold-300" />
                Keep this entry strictly private from AI analysis
              </label>
              <button
                type="submit"
                className="rounded-xl bg-lavender-400 px-5 py-2 text-xs font-semibold text-midnight-950"
              >
                Save Reflection
              </button>
            </form>

            <div className="border-t border-lavender-400/15 pt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-periwinkle-300">
                Custom Reflection Prompts
              </h3>
              <form onSubmit={addPrompt} className="mt-2 flex gap-2">
                <input
                  type="text"
                  value={newPromptQ}
                  onChange={(e) => setNewPromptQ(e.target.value)}
                  placeholder="Add your own reflection question..."
                  className="astral-input flex-1 rounded-xl px-3 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-xl border border-lavender-400/30 px-3 py-1.5 text-xs text-lavender-300"
                >
                  Add
                </button>
              </form>
              <ul className="mt-2.5 space-y-1.5 text-xs text-periwinkle-300/80">
                {prompts
                  .filter((p) => !p.isArchived)
                  .map((p) => (
                    <li
                      key={p.id}
                      onClick={() => setJTitle(p.question.slice(0, 72))}
                      className="cursor-pointer rounded-lg bg-midnight-900/50 px-3 py-2 hover:text-cream-100"
                    >
                      {p.question}
                    </li>
                  ))}
              </ul>
            </div>
          </section>

          <section className="space-y-3">
            {journals.map((j) => (
              <article key={j.id} className="astral-panel rounded-3xl p-5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="rounded-full bg-lavender-400/15 px-2.5 py-0.5 text-lavender-300">
                    {j.category}
                  </span>
                  <span className="flex items-center gap-1 font-mono text-periwinkle-300/65">
                    {j.excludeFromAiAnalysis && <Lock className="h-3 w-3 text-mutedGold-300" />}
                    {j.createdAt.slice(0, 10)}
                  </span>
                </div>
                <h3 className="mt-2 font-display text-xl font-semibold text-cream-100">{j.title}</h3>
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-periwinkle-300/90">
                  {j.content}
                </p>
              </article>
            ))}
          </section>
        </div>
      )}

      {tab === "gym" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="astral-panel space-y-4 rounded-3xl p-6">
            <h2 className="font-display text-2xl font-semibold text-cream-100">
              Think First — Then Examine
            </h2>
            <form onSubmit={submitThinkingExercise} className="space-y-3">
              <select
                value={exType}
                onChange={(e) => setExType(e.target.value as typeof exType)}
                className="astral-input w-full rounded-xl px-3 py-2 text-xs"
              >
                <option value="first_principles">First-Principles Thinking</option>
                <option value="socratic">Socratic Questioning</option>
                <option value="dilemma">Ethical / Trade-off Dilemma</option>
                <option value="debate">Debate & Counterargument</option>
                <option value="scenario">Scenario Prediction</option>
              </select>
              <textarea
                rows={3}
                value={gymPrompt}
                onChange={(e) => setGymPrompt(e.target.value)}
                className="astral-input w-full rounded-xl p-3 text-xs"
              />
              <textarea
                required
                minLength={10}
                rows={5}
                value={userReasoning}
                onChange={(e) => setUserReasoning(e.target.value)}
                placeholder="Write your own reasoning here BEFORE asking LYRA to critique..."
                className="astral-input w-full rounded-2xl p-3.5 text-sm"
              />
              <button
                type="submit"
                disabled={gymSubmitting}
                className="rounded-xl bg-dustyPink-400 px-5 py-2.5 text-xs font-semibold text-midnight-950 disabled:opacity-50"
              >
                {gymSubmitting ? "Examining Reasoning..." : "Submit My Reasoning"}
              </button>
            </form>
          </section>

          <section className="space-y-3">
            {exercises.map((ex) => (
              <div key={ex.id} className="astral-panel space-y-2.5 rounded-3xl p-5 text-xs">
                <div className="font-mono uppercase text-mutedGold-300">
                  {ex.exerciseType} • {ex.mindMode}
                </div>
                <div className="font-medium text-cream-100">{ex.prompt}</div>
                <div className="rounded-xl bg-midnight-950/60 p-3 text-periwinkle-300">
                  <strong className="text-cream-100">Your Reasoning:</strong> {ex.userReasoning}
                </div>
                <div className="rounded-xl border border-lavender-400/20 bg-lavender-400/5 p-3 text-lavender-300 whitespace-pre-wrap">
                  <strong className="text-cream-100">LYRA Critique:</strong> {ex.lyraCritique}
                </div>
              </div>
            ))}
          </section>
        </div>
      )}

      {tab === "beliefs" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="astral-panel space-y-3 rounded-3xl p-6">
            <h2 className="font-display text-2xl font-semibold text-cream-100">
              Examine a Belief
            </h2>
            <form onSubmit={submitBelief} className="space-y-2.5">
              <input
                type="text"
                required
                value={bStatement}
                onChange={(e) => setBStatement(e.target.value)}
                placeholder="Belief or personal principle"
                className="astral-input w-full rounded-xl px-3.5 py-2 text-sm"
              />
              <input
                type="text"
                value={bOrigin}
                onChange={(e) => setBOrigin(e.target.value)}
                placeholder="Where did this belief originate?"
                className="astral-input w-full rounded-xl px-3.5 py-2 text-xs"
              />
              <div>
                <label className="text-xs text-periwinkle-300">Confidence: {bConfidence}%</label>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={bConfidence}
                  onChange={(e) => setBConfidence(Number(e.target.value))}
                  className="w-full accent-mutedGold-400"
                />
              </div>
              <textarea
                rows={2}
                value={bSupport}
                onChange={(e) => setBSupport(e.target.value)}
                placeholder="Evidence supporting this belief"
                className="astral-input w-full rounded-xl p-2.5 text-xs"
              />
              <textarea
                rows={2}
                value={bChallenge}
                onChange={(e) => setBChallenge(e.target.value)}
                placeholder="Evidence challenging this belief"
                className="astral-input w-full rounded-xl p-2.5 text-xs"
              />
              <input
                type="text"
                value={bChangeMind}
                onChange={(e) => setBChangeMind(e.target.value)}
                placeholder="What would change your mind?"
                className="astral-input w-full rounded-xl px-3.5 py-2 text-xs"
              />
              <button
                type="submit"
                className="rounded-xl bg-mutedGold-400 px-5 py-2 text-xs font-semibold text-midnight-950"
              >
                Record Belief
              </button>
            </form>
          </section>

          <section className="space-y-3">
            {beliefs.map((b) => {
              const history = revisions.filter((r) => r.beliefId === b.id);
              return (
                <div key={b.id} className="astral-panel rounded-3xl p-5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-xl font-semibold text-cream-100">
                      “{b.statement}”
                    </h3>
                    <span className="font-mono text-mutedGold-300">{b.confidence}%</span>
                  </div>
                  <p className="mt-1 text-periwinkle-300/75">Origin: {b.origin || "Unexamined"}</p>
                  {b.challengingEvidence && (
                    <p className="mt-1 text-dustyPink-300/90">
                      Counter-evidence: {b.challengingEvidence}
                    </p>
                  )}
                  <div className="mt-3 flex items-center justify-between border-t border-lavender-400/15 pt-2">
                    <span className="text-periwinkle-300/60">
                      {history.length} archived revision(s)
                    </span>
                    <button
                      type="button"
                      onClick={() => reviseBeliefConfidence(b)}
                      className="text-paleAqua-300 hover:underline"
                    >
                      Log Revision
                    </button>
                  </div>
                </div>
              );
            })}
          </section>
        </div>
      )}

      {tab === "decisions" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="astral-panel space-y-3 rounded-3xl p-6">
            <h2 className="font-display text-2xl font-semibold text-cream-100">
              Decision Observatory
            </h2>
            <form onSubmit={submitDecision} className="space-y-2.5">
              <input
                type="text"
                required
                value={dTitle}
                onChange={(e) => setDTitle(e.target.value)}
                placeholder="Decision title (e.g. Summer Research vs Startup Internship)"
                className="astral-input w-full rounded-xl px-3.5 py-2 text-sm"
              />
              <textarea
                required
                rows={2}
                value={dProblem}
                onChange={(e) => setDProblem(e.target.value)}
                placeholder="What is the actual core problem?"
                className="astral-input w-full rounded-xl p-2.5 text-xs"
              />
              <textarea
                rows={2}
                value={dRisks}
                onChange={(e) => setDRisks(e.target.value)}
                placeholder="Key benefits, risks, and opportunity costs"
                className="astral-input w-full rounded-xl p-2.5 text-xs"
              />
              <input
                type="text"
                value={dPreferred}
                onChange={(e) => setDPreferred(e.target.value)}
                placeholder="Your preferred decision & why"
                className="astral-input w-full rounded-xl px-3.5 py-2 text-xs"
              />
              <input
                type="text"
                value={dExpected}
                onChange={(e) => setDExpected(e.target.value)}
                placeholder="Expected outcome (to compare later)"
                className="astral-input w-full rounded-xl px-3.5 py-2 text-xs"
              />
              <button
                type="submit"
                className="rounded-xl bg-paleAqua-400 px-5 py-2 text-xs font-semibold text-midnight-950"
              >
                Record Decision
              </button>
            </form>
          </section>

          <section className="space-y-3">
            {decisions.map((d) => (
              <div key={d.id} className="astral-panel rounded-3xl p-5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-paleAqua-400/15 px-2.5 py-0.5 uppercase text-paleAqua-300">
                    {d.status}
                  </span>
                  {d.status !== "reviewed" && (
                    <button
                      type="button"
                      onClick={() => recordOutcome(d)}
                      className="text-softMint-300 hover:underline"
                    >
                      Record Actual Outcome
                    </button>
                  )}
                </div>
                <h3 className="mt-2 font-display text-xl font-semibold text-cream-100">{d.title}</h3>
                <p className="mt-1 text-periwinkle-300/85">{d.actualProblem}</p>
                {d.expectedOutcome && (
                  <p className="mt-1 text-mutedGold-300">Expected: {d.expectedOutcome}</p>
                )}
                {d.actualOutcome && (
                  <p className="mt-1 text-softMint-300">Actual Outcome: {d.actualOutcome}</p>
                )}
              </div>
            ))}
          </section>
        </div>
      )}

      {tab === "identity" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="astral-panel space-y-3 rounded-3xl p-6">
            <h2 className="font-display text-2xl font-semibold text-cream-100">
              Identity & Learning Patterns
            </h2>
            <p className="text-xs text-periwinkle-300/80">
              Explicitly separates what you stated from repeated observations or LYRA hypotheses. Reject or edit anything inaccurate.
            </p>
            <form onSubmit={addObservation} className="space-y-2.5">
              <select
                value={obsDim}
                onChange={(e) => setObsDim(e.target.value)}
                className="astral-input w-full rounded-xl px-3 py-2 text-xs"
              >
                <option>How I Learn Best</option>
                <option>How I Approach Uncertainty</option>
                <option>Reaction to Pressure & Failure</option>
                <option>What Genuinely Motivates Me</option>
                <option>Environments Where I Perform Well</option>
              </select>
              <textarea
                rows={3}
                value={obsStatement}
                onChange={(e) => setObsStatement(e.target.value)}
                placeholder="Record a self-observation..."
                className="astral-input w-full rounded-xl p-3 text-xs"
              />
              <button
                type="submit"
                className="rounded-xl bg-softMint-400 px-4 py-2 text-xs font-semibold text-midnight-950"
              >
                Save Observation
              </button>
            </form>
          </section>

          <section className="space-y-3">
            {observations.map((o) => (
              <div key={o.id} className="astral-panel rounded-3xl p-5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono uppercase text-lavender-300">
                    {o.dimension} • {o.sourceKind.replace("_", " ")}
                  </span>
                  <span className="text-periwinkle-300/70">Status: {o.userStatus}</span>
                </div>
                <p className="mt-2 text-sm text-cream-100">{o.statement}</p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => updateObservationStatus(o.id, "accepted")}
                    className="rounded-lg border border-softMint-400/30 px-2.5 py-1 text-softMint-300"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => updateObservationStatus(o.id, "rejected")}
                    className="rounded-lg border border-dustyPink-400/30 px-2.5 py-1 text-dustyPink-300"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </section>
        </div>
      )}

      {tab === "timeline" && (
        <section className="astral-panel rounded-3xl p-6">
          <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-cream-100">
            <Compass className="h-5 w-5 text-mutedGold-300" /> Self-Evolution Timeline
          </h2>
          <div className="mt-4 space-y-3 border-l border-lavender-400/25 pl-4">
            {timeline.length === 0 ? (
              <p className="text-xs text-periwinkle-300/75">
                Your reflections, revised beliefs, and reviewed decisions will trace your intellectual evolution here.
              </p>
            ) : (
              timeline.map((item) => (
                <div key={item.id} className="rounded-2xl border border-lavender-400/15 bg-midnight-900/50 p-4 text-xs">
                  <div className="font-mono text-[10px] uppercase text-mutedGold-300">
                    {item.kind.replace("_", " ")} • {item.date.slice(0, 10)}
                  </div>
                  <div className="mt-1 text-sm font-medium text-cream-100">{item.title}</div>
                  <p className="mt-1 text-periwinkle-300/80">{item.detail}</p>
                </div>
              ))
            )}
          </div>
        </section>
      )}
    </div>
  );
}
