"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ImagePlus, Sparkles, Wand2 } from "lucide-react";

interface UploadedImageDoc {
  id: string;
  filename: string;
  mimeType: string;
  createdAt: string;
}

export function DreamscapeView() {
  const [images, setImages] = useState<UploadedImageDoc[]>([]);
  const [prompt, setPrompt] = useState("");
  const [selectedImageBase64, setSelectedImageBase64] = useState<{
    name: string;
    mimeType: string;
    base64Data: string;
  } | null>(null);
  const [response, setResponse] = useState("");
  const [loading, setLoading] = useState(false);

  const loadDocs = useCallback(async () => {
    const res = await fetch("/api/uploads");
    if (!res.ok) return;
    const d = await res.json();
    const imgs = (d.documents ?? []).filter((doc: UploadedImageDoc) =>
      doc.mimeType.startsWith("image/")
    );
    setImages(imgs);
  }, []);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Persist file securely via /api/uploads
    const fd = new FormData();
    fd.append("file", file);
    fd.append("linkedLocation", "dreamscape");
    await fetch("/api/uploads", { method: "POST", body: fd });
    loadDocs();

    // Also stage base64 for multimodal Gemini analysis
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      setSelectedImageBase64({
        name: file.name,
        mimeType: file.type,
        base64Data: dataUrl.split(",")[1] || "",
      });
    };
    reader.readAsDataURL(file);
  };

  const runDreamscapeExperiment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || loading) return;
    setLoading(true);
    try {
      const res = await fetch("/api/lyra/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: prompt,
          locationContext: "dreamscape",
          mindMode: "explore",
          allowToolMutations: false,
          attachments: selectedImageBase64
            ? [
                {
                  kind: "image",
                  mimeType: selectedImageBase64.mimeType,
                  name: selectedImageBase64.name,
                  base64Data: selectedImageBase64.base64Data,
                },
              ]
            : undefined,
        }),
      });
      const d = await res.json();
      setResponse(d.reply || d.error || "");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="astral-panel rounded-3xl p-6">
        <span className="text-xs uppercase tracking-[0.2em] text-dustyPink-300">
          Multimodal Creative Playground
        </span>
        <h1 className="mt-1 font-display text-3xl font-semibold text-cream-100">
          The Dreamscape
        </h1>
        <p className="mt-1 text-sm text-periwinkle-300/80">
          Upload sketches, diagrams, or visual inspiration for LYRA to interpret, brainstorm product ideas, and experiment freely.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="astral-panel space-y-4 rounded-3xl p-6">
          <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-cream-100">
            <Wand2 className="h-5 w-5 text-dustyPink-300" /> Creative & Visual Canvas
          </h2>

          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-dustyPink-400/40 bg-midnight-950/50 p-5 text-xs text-dustyPink-300 hover:bg-midnight-900">
            <ImagePlus className="h-4 w-4" />
            <span>
              {selectedImageBase64
                ? `Staged: ${selectedImageBase64.name}`
                : "Upload PNG / JPEG / WebP for visual understanding"}
            </span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleImageUpload}
              className="hidden"
            />
          </label>

          <form onSubmit={runDreamscapeExperiment} className="space-y-3">
            <textarea
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask LYRA to critique a UI sketch, analyze a system architecture diagram, or co-write a concept..."
              className="astral-input w-full rounded-2xl p-3.5 text-sm"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-dustyPink-400 to-lavender-400 px-5 py-2.5 text-xs font-semibold text-midnight-950 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {loading ? "Imagining..." : "Explore with LYRA"}
            </button>
          </form>

          {response && (
            <div className="rounded-2xl border border-lavender-400/20 bg-midnight-950/70 p-4 text-sm leading-relaxed text-cream-100/95 whitespace-pre-wrap">
              {response}
            </div>
          )}
        </section>

        <section className="astral-panel space-y-4 rounded-3xl p-6">
          <h2 className="font-display text-2xl font-semibold text-cream-100">
            Visual Collection ({images.length})
          </h2>
          {images.length === 0 ? (
            <p className="text-xs text-periwinkle-300/75">
              Uploaded images appear here in your private Dreamscape gallery.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {images.map((img) => (
                <div
                  key={img.id}
                  className="overflow-hidden rounded-2xl border border-lavender-400/20 bg-midnight-950/60"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/uploads?downloadId=${encodeURIComponent(img.id)}`}
                    alt={img.filename}
                    className="h-36 w-full object-cover"
                  />
                  <div className="truncate px-3 py-2 text-[11px] text-periwinkle-300">
                    {img.filename}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
