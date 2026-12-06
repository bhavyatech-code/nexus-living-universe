"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BookOpen, Check, FileUp, Search, Trash2 } from "lucide-react";

interface NoteItem {
  id: string;
  title: string;
  content: string;
  kind: string;
  tagsJson: string;
  sourceUrl: string;
  nextReviewAt: string | null;
  reviewIntervalDays: number;
  updatedAt: string;
}

interface UploadedDoc {
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  extractedText: string;
  createdAt: string;
}

export function LibraryView({ onXpEarned }: { onXpEarned: () => void }) {
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [docs, setDocs] = useState<UploadedDoc[]>([]);
  const [query, setQuery] = useState("");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [kind, setKind] = useState<"note" | "idea" | "bookmark" | "study_plan">("note");
  const [tagsText, setTagsText] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [uploadStatus, setUploadStatus] = useState("");

  const loadData = useCallback(async () => {
    const [notesRes, docsRes] = await Promise.all([
      fetch(`/api/knowledge${query ? `?q=${encodeURIComponent(query)}` : ""}`),
      fetch("/api/uploads"),
    ]);
    if (notesRes.ok) {
      const d = await notesRes.json();
      setNotes(d.notes ?? []);
    }
    if (docsRes.ok) {
      const d = await docsRes.json();
      setDocs(d.documents ?? []);
    }
  }, [query]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    await fetch("/api/knowledge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        content,
        kind,
        tags: tagsText
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        sourceUrl,
      }),
    });
    setTitle("");
    setContent("");
    setTagsText("");
    setSourceUrl("");
    loadData();
  };

  const markReviewed = async (id: string) => {
    await fetch("/api/knowledge", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action: "review" }),
    });
    loadData();
    onXpEarned();
  };

  const deleteNote = async (id: string) => {
    await fetch(`/api/knowledge?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    loadData();
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadStatus("Uploading...");
    const fd = new FormData();
    fd.append("file", file);
    fd.append("linkedLocation", "library");
    const res = await fetch("/api/uploads", { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok) {
      setUploadStatus(data.error || "Upload failed");
    } else {
      setUploadStatus(`Uploaded ${data.filename}`);
      loadData();
    }
  };

  return (
    <div className="space-y-6">
      <header className="astral-panel rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs uppercase tracking-[0.2em] text-mutedGold-300">
              Intellectual Vault
            </span>
            <h1 className="mt-1 font-display text-3xl font-semibold text-cream-100">
              The Library of Knowledge
            </h1>
            <p className="mt-1 text-sm text-periwinkle-300/80">
              Curate notes, study plans, bookmarks, uploaded papers, and spaced-repetition reviews.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-periwinkle-300/60" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search knowledge vault..."
              className="astral-input w-full rounded-xl py-2 pl-9 pr-3 text-sm"
            />
          </div>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Create Note + Upload Document */}
        <section className="astral-panel space-y-5 rounded-3xl p-6 lg:col-span-1">
          <h2 className="font-display text-2xl font-semibold text-cream-100">Archive Insight</h2>
          <form onSubmit={handleCreateNote} className="space-y-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title (e.g. Transformer Attention Notes)"
              className="astral-input w-full rounded-xl px-3.5 py-2 text-sm"
            />
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as typeof kind)}
              className="astral-input w-full rounded-xl px-3 py-2 text-sm"
            >
              <option value="note">Concept Note</option>
              <option value="study_plan">Study Plan</option>
              <option value="idea">Product / Research Idea</option>
              <option value="bookmark">Curated Bookmark</option>
            </select>
            <textarea
              required
              rows={5}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Synthesize in your own words..."
              className="astral-input w-full rounded-xl px-3.5 py-2 text-sm"
            />
            <input
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="Tags (comma-separated: ai, systems)"
              className="astral-input w-full rounded-xl px-3.5 py-2 text-xs"
            />
            <input
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="Reference URL (optional)"
              className="astral-input w-full rounded-xl px-3.5 py-2 text-xs"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-gradient-to-r from-mutedGold-400 to-lavender-400 py-2.5 text-xs font-semibold text-midnight-950"
            >
              Save to Library
            </button>
          </form>

          <div className="border-t border-lavender-400/15 pt-4">
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-lavender-400/35 bg-midnight-950/50 px-4 py-3 text-xs text-lavender-300 hover:bg-midnight-900">
              <FileUp className="h-4 w-4" />
              <span>Upload Document (.txt, .md, .json, .pdf, image)</span>
              <input type="file" onChange={handleUpload} className="hidden" />
            </label>
            {uploadStatus && (
              <p className="mt-2 text-center text-xs text-paleAqua-300">{uploadStatus}</p>
            )}
          </div>
        </section>

        {/* Notes & Uploaded Documents */}
        <section className="space-y-4 lg:col-span-2">
          {notes.length === 0 ? (
            <div className="astral-panel rounded-3xl p-8 text-center text-sm text-periwinkle-300/75">
              <BookOpen className="mx-auto mb-2 h-6 w-6 text-mutedGold-300" />
              No knowledge notes yet. Capture one insight in your own words to start your spaced-revision schedule.
            </div>
          ) : (
            notes.map((n) => (
              <article key={n.id} className="astral-panel rounded-3xl p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="rounded-full bg-paleAqua-400/10 px-2.5 py-0.5 text-[10px] uppercase tracking-wider text-paleAqua-300">
                      {n.kind}
                    </span>
                    <h3 className="mt-1.5 font-display text-xl font-semibold text-cream-100">
                      {n.title}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => markReviewed(n.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-softMint-400/30 bg-softMint-400/10 px-2.5 py-1 text-xs text-softMint-300 hover:bg-softMint-400/20"
                    >
                      <Check className="h-3.5 w-3.5" /> Revised (+XP)
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteNote(n.id)}
                      className="rounded-lg p-1.5 text-periwinkle-300/60 hover:text-dustyPink-300"
                      aria-label="Delete note"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-periwinkle-300/90">
                  {n.content}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-3 font-mono text-[11px] text-periwinkle-300/65">
                  <span>Interval: {n.reviewIntervalDays}d</span>
                  {n.nextReviewAt && <span>Next review: {n.nextReviewAt.slice(0, 10)}</span>}
                  {n.sourceUrl && (
                    <a
                      href={n.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-paleAqua-300 underline"
                    >
                      Source Link
                    </a>
                  )}
                </div>
              </article>
            ))
          )}

          {docs.length > 0 && (
            <div className="astral-panel rounded-3xl p-5">
              <h3 className="font-display text-xl font-semibold text-cream-100">
                Uploaded Files ({docs.length})
              </h3>
              <div className="mt-3 space-y-2">
                {docs.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between rounded-xl border border-lavender-400/15 bg-midnight-900/60 px-3.5 py-2 text-xs"
                  >
                    <div>
                      <span className="font-medium text-cream-100">{d.filename}</span>
                      <span className="ml-2 font-mono text-periwinkle-300/60">
                        ({Math.round(d.sizeBytes / 1024)} KB)
                      </span>
                    </div>
                    <a
                      href={`/api/uploads?downloadId=${encodeURIComponent(d.id)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-paleAqua-300 hover:underline"
                    >
                      Open
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
