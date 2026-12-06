"use client";

import React, { useState } from "react";
import { Sparkles } from "lucide-react";
import { CelestialBackdrop } from "../world/CelestialBackdrop";
import { LyraFox } from "../lyra/LyraFox";

interface AuthGatewayProps {
  onAuthenticated: () => void;
}

export function AuthGateway({ onAuthenticated }: AuthGatewayProps) {
  const [mode, setMode] = useState<"login" | "register" | "reset">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [devResetTokenNotice, setDevResetTokenNotice] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);

    try {
      if (mode === "login") {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Sign in failed");
        onAuthenticated();
      } else if (mode === "register") {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password, displayName }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Registration failed");
        onAuthenticated();
      } else if (!resetToken) {
        const res = await fetch("/api/auth/password-reset", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "request", email }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Reset request failed");
        setInfo(data.message);
        if (data.localDevResetToken) {
          setDevResetTokenNotice(data.localDevResetToken);
        }
      } else {
        const res = await fetch("/api/auth/password-reset", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "confirm", token: resetToken, newPassword: password }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Reset failed");
        setInfo(data.message);
        setMode("login");
        setResetToken("");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-12 text-cream-100">
      <CelestialBackdrop locationTint="sanctuary" />

      <div className="astral-panel grid w-full max-w-4xl overflow-hidden rounded-3xl md:grid-cols-2">
        {/* Left Celestial Lore & LYRA Welcome */}
        <div className="flex flex-col justify-between border-b border-lavender-400/15 bg-gradient-to-br from-midnight-850/90 to-midnight-950/90 p-8 md:border-b-0 md:border-r">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-mutedGold-400/30 bg-mutedGold-400/10 px-3 py-1 text-xs uppercase tracking-[0.18em] text-mutedGold-300">
              <Sparkles className="h-3.5 w-3.5" />
              Project NEXUS
            </div>
            <h1 className="mt-5 font-display text-4xl font-semibold leading-tight text-cream-100">
              The Living Universe
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-periwinkle-300/85">
              Where real-world craft, deep study, strategic opportunities, and independent thinking
              shape an evolving celestial sanctuary alongside LYRA.
            </p>
          </div>

          <div className="my-6 flex flex-col items-center">
            <LyraFox mood="curious" size="lg" />
            <p className="mt-2 text-center font-display text-base italic text-lavender-300">
              “Ambition is easy to collect. Clarity is built one honest decision at a time.”
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-[11px] text-periwinkle-300/75">
            <div className="rounded-xl border border-lavender-400/15 bg-midnight-900/60 p-2">
              7 Realms
            </div>
            <div className="rounded-xl border border-lavender-400/15 bg-midnight-900/60 p-2">
              5-Layer Memory
            </div>
            <div className="rounded-xl border border-lavender-400/15 bg-midnight-900/60 p-2">
              Inner Compass
            </div>
          </div>
        </div>

        {/* Right Auth Form */}
        <div className="flex flex-col justify-center p-8">
          <div className="mb-6 flex gap-2 border-b border-lavender-400/15 pb-3">
            {(["login", "register", "reset"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setMode(tab);
                  setError("");
                  setInfo("");
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition ${
                  mode === tab
                    ? "bg-lavender-400/20 text-cream-100 ring-1 ring-lavender-400/40"
                    : "text-periwinkle-300/70 hover:text-cream-100"
                }`}
              >
                {tab === "login" ? "Enter Sanctuary" : tab === "register" ? "Begin Journey" : "Recover"}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <div>
                <label className="mb-1.5 block text-xs text-periwinkle-300">Your Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="How LYRA should address you"
                  className="astral-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs text-periwinkle-300">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="astral-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>

            {mode === "reset" && devResetTokenNotice && (
              <div className="rounded-xl border border-mutedGold-400/30 bg-mutedGold-400/10 p-3 text-xs text-mutedGold-300">
                Local recovery token: <code className="break-all font-mono">{devResetTokenNotice}</code>
              </div>
            )}

            {mode === "reset" && (
              <div>
                <label className="mb-1.5 block text-xs text-periwinkle-300">
                  Recovery Token (leave blank to request one)
                </label>
                <input
                  type="text"
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  placeholder="Paste recovery token"
                  className="astral-input w-full rounded-xl px-3.5 py-2.5 font-mono text-xs"
                />
              </div>
            )}

            {(mode !== "reset" || resetToken.length > 0) && (
              <div>
                <label className="mb-1.5 block text-xs text-periwinkle-300">
                  {mode === "reset" ? "New Password (min 8 chars)" : "Password"}
                </label>
                <input
                  type="password"
                  required
                  minLength={mode === "login" ? 1 : 8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="astral-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-dustyPink-400/40 bg-dustyPink-400/10 px-3.5 py-2.5 text-xs text-dustyPink-300">
                {error}
              </div>
            )}
            {info && (
              <div className="rounded-xl border border-softMint-400/40 bg-softMint-400/10 px-3.5 py-2.5 text-xs text-softMint-300">
                {info}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-gradient-to-r from-lavender-400 via-periwinkle-400 to-paleAqua-400 py-2.5 text-sm font-semibold text-midnight-950 transition hover:opacity-95 disabled:opacity-50"
            >
              {loading
                ? "Opening Portal..."
                : mode === "login"
                ? "Enter NEXUS"
                : mode === "register"
                ? "Create Universe"
                : resetToken
                ? "Confirm New Password"
                : "Generate Recovery Token"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
