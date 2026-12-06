"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Award, Code2, GraduationCap, Play, Square, Timer } from "lucide-react";

interface Subject {
  id: string;
  code: string;
  name: string;
  credits: number;
  masteryPercent: number;
}

interface Exam {
  id: string;
  title: string;
  examDate: string;
  readinessPercent: number;
  status: string;
  syllabusScope: string;
}

interface Project {
  id: string;
  title: string;
  description: string;
  techStackJson: string;
  status: string;
  repoUrl: string;
  nextAction: string;
}

export function AcademyView({ onXpEarned }: { onXpEarned: () => void }) {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [sessionsCount, setSessionsCount] = useState(0);

  // Forms
  const [subjCode, setSubjCode] = useState("");
  const [subjName, setSubjName] = useState("");
  const [examTitle, setExamTitle] = useState("");
  const [examDate, setExamDate] = useState("");
  const [projTitle, setProjTitle] = useState("");
  const [projStack, setProjStack] = useState("");
  const [projRepo, setProjRepo] = useState("");

  // Verified Live Study Timer
  const [timerTopic, setTimerTopic] = useState("");
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const loadAll = useCallback(async () => {
    const [acadRes, carRes] = await Promise.all([fetch("/api/academics"), fetch("/api/career")]);
    if (acadRes.ok) {
      const d = await acadRes.json();
      setSubjects(d.subjects ?? []);
      setExams(d.exams ?? []);
      setSessionsCount(d.sessions?.length ?? 0);
    }
    if (carRes.ok) {
      const d = await carRes.json();
      setProjects(d.projects ?? []);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!timerRunning) return;
    const iv = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(iv);
  }, [timerRunning]);

  const addSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjCode.trim() || !subjName.trim()) return;
    await fetch("/api/academics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "subject", code: subjCode, name: subjName, credits: 4 }),
    });
    setSubjCode("");
    setSubjName("");
    loadAll();
  };

  const addExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!examTitle.trim() || !examDate) return;
    await fetch("/api/academics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "exam", title: examTitle, examDate }),
    });
    setExamTitle("");
    setExamDate("");
    loadAll();
  };

  const finishVerifiedSession = async () => {
    setTimerRunning(false);
    const mins = Math.max(5, Math.round(elapsedSeconds / 60));
    await fetch("/api/academics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "study_session",
        topic: timerTopic.trim() || "Focused Study Block",
        durationMinutes: mins,
        verified: elapsedSeconds >= 60, // Verified only if timer actually ran >= 1 min
      }),
    });
    setElapsedSeconds(0);
    setTimerTopic("");
    loadAll();
    onXpEarned();
  };

  const updateMastery = async (id: string, percent: number) => {
    await fetch("/api/academics", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "subject_mastery", id, percent }),
    });
    loadAll();
  };

  const addProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projTitle.trim()) return;
    await fetch("/api/career", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: projTitle,
        techStack: projStack
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        repoUrl: projRepo,
      }),
    });
    setProjTitle("");
    setProjStack("");
    setProjRepo("");
    loadAll();
  };

  const shipProject = async (id: string) => {
    await fetch("/api/career", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: "shipped" }),
    });
    loadAll();
    onXpEarned();
  };

  const mm = String(Math.floor(elapsedSeconds / 60)).padStart(2, "0");
  const ss = String(elapsedSeconds % 60).padStart(2, "0");

  return (
    <div className="space-y-6">
      <header className="astral-panel rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs uppercase tracking-[0.2em] text-periwinkle-300">
              Education & Engineering Forge
            </span>
            <h1 className="mt-1 font-display text-3xl font-semibold text-cream-100">
              The Academy
            </h1>
            <p className="mt-1 text-sm text-periwinkle-300/80">
              Track semesters, exams, verified deep-work study blocks, and portfolio engineering projects.
            </p>
          </div>
          <div className="rounded-2xl border border-periwinkle-400/25 bg-midnight-950/60 px-4 py-2 font-mono text-xs text-periwinkle-300">
            {sessionsCount} logged study sessions
          </div>
        </div>
      </header>

      {/* Verified Focus Timer */}
      <section className="astral-panel rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Timer className="h-6 w-6 text-paleAqua-400" />
            <div>
              <h2 className="font-display text-2xl font-semibold text-cream-100">
                Verified Study Forge
              </h2>
              <p className="text-xs text-periwinkle-300/75">
                Timed sessions verify genuine effort and earn full Intelligence XP.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={timerTopic}
              onChange={(e) => setTimerTopic(e.target.value)}
              placeholder="What are you studying or coding?"
              className="astral-input w-64 rounded-xl px-3.5 py-2 text-sm"
            />
            <span className="font-mono text-2xl text-cream-100">
              {mm}:{ss}
            </span>
            {!timerRunning ? (
              <button
                type="button"
                onClick={() => setTimerRunning(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-paleAqua-400 px-4 py-2 text-xs font-semibold text-midnight-950"
              >
                <Play className="h-3.5 w-3.5" /> Start Focus
              </button>
            ) : (
              <button
                type="button"
                onClick={finishVerifiedSession}
                className="inline-flex items-center gap-1.5 rounded-xl bg-softMint-400 px-4 py-2 text-xs font-semibold text-midnight-950"
              >
                <Square className="h-3.5 w-3.5" /> Complete & Log
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Academic Subjects & Exams */}
        <section className="astral-panel space-y-5 rounded-3xl p-6">
          <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-cream-100">
            <GraduationCap className="h-5 w-5 text-periwinkle-300" /> Subjects & Exams
          </h2>

          <form onSubmit={addSubject} className="flex gap-2">
            <input
              type="text"
              value={subjCode}
              onChange={(e) => setSubjCode(e.target.value)}
              placeholder="CS301"
              className="astral-input w-24 rounded-xl px-3 py-2 font-mono text-xs uppercase"
            />
            <input
              type="text"
              value={subjName}
              onChange={(e) => setSubjName(e.target.value)}
              placeholder="Subject name (e.g. Machine Learning)"
              className="astral-input flex-1 rounded-xl px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="rounded-xl bg-periwinkle-400 px-3.5 py-2 text-xs font-semibold text-midnight-950"
            >
              Add
            </button>
          </form>

          <div className="space-y-3">
            {subjects.map((s) => (
              <div key={s.id} className="rounded-2xl border border-lavender-400/15 bg-midnight-900/60 p-3.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-cream-100">
                    <span className="mr-2 font-mono text-xs text-periwinkle-300">{s.code}</span>
                    {s.name}
                  </span>
                  <span className="font-mono text-xs text-softMint-300">{s.masteryPercent}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={s.masteryPercent}
                  onChange={(e) => updateMastery(s.id, Number(e.target.value))}
                  className="mt-2 w-full accent-periwinkle-400"
                  aria-label={`Mastery for ${s.name}`}
                />
              </div>
            ))}
          </div>

          <form onSubmit={addExam} className="flex flex-wrap gap-2 border-t border-lavender-400/15 pt-4">
            <input
              type="text"
              value={examTitle}
              onChange={(e) => setExamTitle(e.target.value)}
              placeholder="Upcoming exam title"
              className="astral-input flex-1 rounded-xl px-3 py-2 text-xs"
            />
            <input
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="astral-input rounded-xl px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="rounded-xl border border-dustyPink-400/40 bg-dustyPink-400/15 px-3.5 py-2 text-xs text-dustyPink-300"
            >
              Schedule Exam
            </button>
          </form>

          {exams.length > 0 && (
            <div className="space-y-2">
              {exams.map((ex) => (
                <div
                  key={ex.id}
                  className="flex items-center justify-between rounded-xl border border-dustyPink-400/20 bg-dustyPink-400/5 px-3 py-2 text-xs"
                >
                  <span className="font-medium text-cream-100">{ex.title}</span>
                  <span className="font-mono text-dustyPink-300">{ex.examDate.slice(0, 10)}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Engineering Portfolio Projects */}
        <section className="astral-panel space-y-5 rounded-3xl p-6">
          <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-cream-100">
            <Code2 className="h-5 w-5 text-softMint-300" /> Engineering & Portfolio Forge
          </h2>

          <form onSubmit={addProject} className="space-y-2.5">
            <input
              type="text"
              value={projTitle}
              onChange={(e) => setProjTitle(e.target.value)}
              placeholder="Project title"
              className="astral-input w-full rounded-xl px-3.5 py-2 text-sm"
            />
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={projStack}
                onChange={(e) => setProjStack(e.target.value)}
                placeholder="Stack: Next.js, PyTorch"
                className="astral-input rounded-xl px-3.5 py-2 text-xs"
              />
              <input
                type="url"
                value={projRepo}
                onChange={(e) => setProjRepo(e.target.value)}
                placeholder="GitHub Repo URL (optional)"
                className="astral-input rounded-xl px-3.5 py-2 text-xs"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-softMint-400 px-4 py-2 text-xs font-semibold text-midnight-950"
            >
              Add Project
            </button>
          </form>

          <div className="space-y-3">
            {projects.length === 0 ? (
              <p className="text-xs text-periwinkle-300/75">
                Track projects you are actively building so LYRA can match relevant AI tools and hackathons.
              </p>
            ) : (
              projects.map((p) => (
                <div key={p.id} className="rounded-2xl border border-lavender-400/15 bg-midnight-900/60 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-medium text-cream-100">{p.title}</h3>
                      <div className="mt-0.5 font-mono text-[11px] text-periwinkle-300/70">
                        Status: <span className="uppercase text-paleAqua-300">{p.status}</span>
                      </div>
                    </div>
                    {p.status !== "shipped" && (
                      <button
                        type="button"
                        onClick={() => shipProject(p.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-mutedGold-400/35 bg-mutedGold-400/15 px-2.5 py-1 text-xs text-mutedGold-300 hover:bg-mutedGold-400/25"
                      >
                        <Award className="h-3.5 w-3.5" /> Mark Shipped
                      </button>
                    )}
                  </div>
                  {p.repoUrl && (
                    <a
                      href={p.repoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-block text-xs text-paleAqua-300 underline"
                    >
                      {p.repoUrl}
                    </a>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
