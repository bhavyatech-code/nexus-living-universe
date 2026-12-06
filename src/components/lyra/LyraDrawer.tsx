"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Brain,
  Compass,
  ImagePlus,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { LyraFox } from "./LyraFox";

interface MessageItem {
  id: string;
  role: "user" | "assistant" | "tool";
  content: string;
  mood?: string | null;
  toolActions?: Array<{ tool: string; ok: boolean; result: unknown }>;
  agentName?: string;
}

interface LyraDrawerProps {
  open: boolean;
  onClose: () => void;
  locationContext: string;
  mood?: string;
  cosmetic?: string;
  level?: number;
  defaultMindMode?: "explore" | "challenge" | "reflect";
  onDataMutated?: () => void;
}

export function LyraDrawer({
  open,
  onClose,
  locationContext,
  mood = "curious",
  cosmetic = "astral_default",
  level = 1,
  defaultMindMode = "explore",
  onDataMutated,
}: LyraDrawerProps) {
  const [mindMode, setMindMode] = useState<"explore" | "challenge" | "reflect">(defaultMindMode);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [allowToolMutations, setAllowToolMutations] = useState(true);
  const [currentMood, setCurrentMood] = useState(mood);
  const [voiceSpeak, setVoiceSpeak] = useState(false);
  const [listening, setListening] = useState(false);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [attachment, setAttachment] = useState<{
    kind: "image" | "document";
    mimeType: string;
    name: string;
    base64Data?: string;
    extractedText?: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCurrentMood(mood);
  }, [mood]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  useEffect(() => {
    if (!open) return;
    fetch("/api/lyra/conversations")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.conversations?.[0] && !conversationId) {
          const latestId = data.conversations[0].id as string;
          setConversationId(latestId);
          fetch(`/api/lyra/conversations?conversationId=${encodeURIComponent(latestId)}`)
            .then((r) => (r.ok ? r.json() : null))
            .then((convData) => {
              if (convData?.messages) {
                setMessages(
                  convData.messages.map((m: { id: string; role: "user" | "assistant"; content: string; mood?: string }) => ({
                    id: m.id,
                    role: m.role,
                    content: m.content,
                    mood: m.mood,
                  }))
                );
              }
            });
        }
      })
      .catch(() => {});
  }, [open, conversationId]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || "");
        const base64 = dataUrl.split(",")[1] || "";
        setAttachment({
          kind: "image",
          mimeType: file.type,
          name: file.name,
          base64Data: base64,
        });
      };
      reader.readAsDataURL(file);
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        setAttachment({
          kind: "document",
          mimeType: file.type || "text/plain",
          name: file.name,
          extractedText: String(reader.result || "").slice(0, 12000),
        });
      };
      reader.readAsText(file);
    }
  };

  const toggleVoiceInput = () => {
    if (typeof window === "undefined") return;
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setMessages((prev) => [
        ...prev,
        {
          id: `sys_${Date.now()}`,
          role: "assistant",
          content: "Browser speech recognition is unavailable in this browser. You can type or attach audio/documents directly.",
        },
      ]);
      return;
    }

    if (listening) {
      setListening(false);
      return;
    }

    const recognition = new SpeechRec() as {
      lang: string;
      interimResults: boolean;
      onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    };
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    setListening(true);
    recognition.start();
  };

  const sendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    const tempUserId = `u_${Date.now()}`;
    setMessages((prev) => [...prev, { id: tempUserId, role: "user", content: trimmed }]);
    setInput("");
    setLoading(true);
    const currentAttachment = attachment;
    setAttachment(null);

    try {
      const res = await fetch("/api/lyra/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId,
          message: trimmed,
          locationContext,
          mindMode,
          allowToolMutations,
          attachments: currentAttachment ? [currentAttachment] : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          { id: `err_${Date.now()}`, role: "assistant", content: data.error || "Unable to reach LYRA." },
        ]);
      } else {
        setAiConfigured(Boolean(data.aiConfigured));
        setConversationId(data.conversationId);
        if (data.mood) setCurrentMood(data.mood);
        setMessages((prev) => [
          ...prev,
          {
            id: `a_${Date.now()}`,
            role: "assistant",
            content: data.reply,
            mood: data.mood,
            agentName: data.agentName,
            toolActions: data.toolActions,
          },
        ]);

        if (voiceSpeak && typeof window !== "undefined" && "speechSynthesis" in window) {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(data.reply.slice(0, 400));
          utter.rate = 0.98;
          window.speechSynthesis.speak(utter);
        }

        if (data.toolActions?.length && onDataMutated) {
          onDataMutated();
        }
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: `err_${Date.now()}`, role: "assistant", content: "Network error communicating with LYRA." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-y-0 right-0 z-50 flex w-full max-w-lg flex-col border-l border-lavender-400/20 bg-[#0b1026]/95 backdrop-blur-2xl shadow-2xl"
      role="dialog"
      aria-label="LYRA Companion Dialogue"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-lavender-400/15 px-5 py-4">
        <div className="flex items-center gap-3">
          <LyraFox
            size="sm"
            mood={currentMood}
            cosmetic={cosmetic}
            level={level}
            isThinking={loading}
          />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-xl font-semibold tracking-wide text-cream-100">
                LYRA
              </h2>
              <span className="rounded-full border border-lavender-400/30 bg-lavender-400/10 px-2 py-0.5 text-[11px] uppercase tracking-wider text-lavender-300">
                {currentMood}
              </span>
            </div>
            <p className="text-xs text-periwinkle-300/80">
              Location: <span className="capitalize">{locationContext}</span>
              {aiConfigured === false && " • Gemini Key Unconfigured"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setVoiceSpeak((v) => !v)}
            className="rounded-lg p-2 text-periwinkle-300 hover:bg-midnight-800 hover:text-cream-100"
            title={voiceSpeak ? "Mute voice synthesis" : "Read LYRA replies aloud"}
          >
            {voiceSpeak ? <Volume2 className="h-4 w-4 text-softMint-400" /> : <VolumeX className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setConversationId(undefined);
              setMessages([]);
            }}
            className="rounded-lg border border-lavender-400/20 px-2.5 py-1 text-xs text-lavender-300 hover:bg-midnight-800"
          >
            New Thread
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-periwinkle-300 hover:bg-midnight-800 hover:text-cream-100"
            aria-label="Close LYRA dialogue"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Independent Mind Mode + Permission Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-lavender-400/10 bg-midnight-950/60 px-5 py-2.5">
        <div className="flex items-center gap-1" role="group" aria-label="Independent Mind Mode">
          {(["explore", "challenge", "reflect"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMindMode(m)}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs capitalize transition ${
                mindMode === m
                  ? "bg-lavender-400/20 text-cream-100 ring-1 ring-lavender-400/50"
                  : "text-periwinkle-300/75 hover:text-cream-100"
              }`}
            >
              {m === "explore" && <Compass className="h-3 w-3 text-paleAqua-400" />}
              {m === "challenge" && <Brain className="h-3 w-3 text-dustyPink-400" />}
              {m === "reflect" && <Sparkles className="h-3 w-3 text-softMint-400" />}
              {m}
            </button>
          ))}
        </div>

        <label className="flex cursor-pointer items-center gap-1.5 text-xs text-periwinkle-300/80">
          <input
            type="checkbox"
            checked={allowToolMutations}
            onChange={(e) => setAllowToolMutations(e.target.checked)}
            className="accent-mutedGold-400"
          />
          <ShieldCheck className="h-3.5 w-3.5 text-mutedGold-400" />
          Allow DB Tools
        </label>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {messages.length === 0 && (
          <div className="rounded-2xl border border-lavender-400/15 bg-midnight-850/60 p-4 text-sm text-periwinkle-300/90">
            <p className="font-display text-lg text-cream-100">
              “Tell me what actually matters right now — not what looks impressive on paper.”
            </p>
            <p className="mt-2 text-xs leading-relaxed text-periwinkle-300/75">
              Switch between <strong className="text-paleAqua-400">Explore</strong>,{" "}
              <strong className="text-dustyPink-400">Challenge</strong>, and{" "}
              <strong className="text-softMint-400">Reflect</strong> modes at any time. LYRA reads
              your live tasks, exams, memories, and goals directly from your database.
            </p>
          </div>
        )}

        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
          >
            <div
              className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                m.role === "user"
                  ? "bg-periwinkle-500/20 text-cream-100 border border-periwinkle-400/25"
                  : "bg-midnight-850/85 text-cream-100/95 border border-lavender-400/20"
              }`}
            >
              {m.agentName && (
                <div className="mb-1 flex items-center gap-2 text-[10px] uppercase tracking-widest text-mutedGold-400">
                  <span>{m.agentName}</span>
                </div>
              )}
              <div className="whitespace-pre-wrap">{m.content}</div>
              {m.toolActions && m.toolActions.length > 0 && (
                <div className="mt-2.5 space-y-1 border-t border-lavender-400/15 pt-2">
                  {m.toolActions.map((t, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-1.5 font-mono text-[11px] text-softMint-300"
                    >
                      <span>{t.ok ? "✓" : "✕"}</span>
                      <span>{t.tool}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="text-xs italic text-lavender-300/80">
            LYRA is weaving your context and thinking...
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <form onSubmit={sendMessage} className="border-t border-lavender-400/15 bg-midnight-950/80 p-4">
        {attachment && (
          <div className="mb-2 flex items-center justify-between rounded-lg border border-paleAqua-400/30 bg-paleAqua-400/10 px-3 py-1.5 text-xs text-paleAqua-300">
            <span className="truncate">Attached: {attachment.name}</span>
            <button type="button" onClick={() => setAttachment(null)} className="ml-2 hover:text-cream-100">
              Remove
            </button>
          </div>
        )}
        <div className="flex items-end gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.txt,.md,.json,.csv"
            onChange={handleFileSelect}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="rounded-xl border border-lavender-400/20 bg-midnight-850 p-2.5 text-periwinkle-300 hover:text-cream-100"
            title="Attach image or text document"
          >
            <ImagePlus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={toggleVoiceInput}
            className={`rounded-xl border p-2.5 ${
              listening
                ? "border-dustyPink-400 bg-dustyPink-400/20 text-dustyPink-300"
                : "border-lavender-400/20 bg-midnight-850 text-periwinkle-300 hover:text-cream-100"
            }`}
            title="Voice input"
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            rows={2}
            placeholder="Speak with LYRA..."
            className="astral-input flex-1 resize-none rounded-xl px-3.5 py-2.5 text-sm placeholder:text-periwinkle-300/45"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-lavender-400 to-periwinkle-500 text-midnight-950 transition hover:opacity-90 disabled:opacity-40"
            aria-label="Send message"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
