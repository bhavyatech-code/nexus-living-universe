"use client";

import React from "react";
import { motion } from "framer-motion";

export interface LyraFoxProps {
  mood?: string;
  cosmetic?: string;
  level?: number;
  isThinking?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const MOOD_PALETTES: Record<string, { eye: string; aura: string; label: string }> = {
  curious: { eye: "#A5F3FC", aura: "rgba(165, 243, 252, 0.35)", label: "Curious" },
  calm: { eye: "#C4B5FD", aura: "rgba(196, 181, 253, 0.3)", label: "Calm" },
  analytical: { eye: "#93B4FD", aura: "rgba(147, 180, 253, 0.36)", label: "Analytical" },
  playful: { eye: "#A7F3D0", aura: "rgba(167, 243, 208, 0.34)", label: "Playful" },
  concerned: { eye: "#E8B4BC", aura: "rgba(232, 180, 188, 0.34)", label: "Attentive" },
  proud: { eye: "#E5C17B", aura: "rgba(229, 193, 123, 0.4)", label: "Proud" },
};

export function LyraFox({
  mood = "curious",
  cosmetic = "astral_default",
  level = 1,
  isThinking = false,
  size = "lg",
  className = "",
}: LyraFoxProps) {
  const palette = MOOD_PALETTES[mood] ?? MOOD_PALETTES.curious;
  const px = size === "sm" ? 54 : size === "md" ? 112 : 190;

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${className}`}
      style={{ width: px, height: px }}
      aria-label={`LYRA celestial fox companion (${palette.label} mood)`}
    >
      {/* Breathing luminous aura */}
      <motion.div
        className="absolute inset-2 rounded-full blur-2xl"
        style={{ background: palette.aura }}
        animate={{
          scale: isThinking ? [1, 1.18, 1] : [0.96, 1.07, 0.96],
          opacity: isThinking ? [0.55, 0.9, 0.55] : [0.45, 0.72, 0.45],
        }}
        transition={{ duration: isThinking ? 1.8 : 4.2, repeat: Infinity, ease: "easeInOut" }}
      />

      <motion.svg
        viewBox="0 0 220 220"
        className="relative z-10 h-full w-full drop-shadow-[0_12px_24px_rgba(8,12,32,0.7)]"
        animate={{ y: isThinking ? [-3, 3, -3] : [-2, 4, -2] }}
        transition={{ duration: isThinking ? 2.2 : 5, repeat: Infinity, ease: "easeInOut" }}
      >
        <defs>
          <linearGradient id="lyraFur" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FAF5EE" />
            <stop offset="52%" stopColor="#D8CEFF" />
            <stop offset="100%" stopColor="#7C9DF8" />
          </linearGradient>
          <linearGradient id="lyraTailGrad" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#6E8AE6" />
            <stop offset="65%" stopColor="#C4B5FD" />
            <stop
              offset="100%"
              stopColor={cosmetic === "aurora_tails" ? "#A7F3D0" : "#FAF5EE"}
            />
          </linearGradient>
          <linearGradient id="lyraMantle" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#26346E" />
            <stop offset="100%" stopColor="#93B4FD" stopOpacity="0.65" />
          </linearGradient>
        </defs>

        {/* Golden Astrolabe cosmetic halo (unlocked or level >= 5) */}
        {(cosmetic === "golden_astrolabe" || level >= 5) && (
          <g opacity="0.88">
            <circle
              cx="110"
              cy="92"
              r="78"
              fill="none"
              stroke="#E5C17B"
              strokeWidth="1.2"
              strokeDasharray="6 5"
            />
            <circle cx="110" cy="14" r="3.2" fill="#E5C17B" />
            <circle cx="188" cy="92" r="2.5" fill="#A5F3FC" />
          </g>
        )}

        {/* Flowing Celestial Tail */}
        <motion.path
          d="M126 164 C178 164, 198 118, 178 88 C166 72, 152 94, 156 112 C160 128, 146 144, 124 148 Z"
          fill="url(#lyraTailGrad)"
          animate={{ rotate: [0, 3.2, 0, -2.2, 0] }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "126px 156px" }}
        />

        {/* Tail celestial markings */}
        <path
          d="M168 102 Q173 116 162 128"
          stroke="#FAF5EE"
          strokeWidth="1.4"
          strokeLinecap="round"
          fill="none"
          opacity="0.7"
        />

        {/* Body */}
        <path
          d="M84 128 C74 148, 72 178, 92 184 L128 184 C144 176, 138 144, 126 128 Z"
          fill="url(#lyraFur)"
        />

        {/* Optional Starlight Mantle Cloak */}
        {cosmetic === "starlight_mantle" && (
          <path
            d="M78 124 Q110 144 140 124 L148 168 Q110 176 72 168 Z"
            fill="url(#lyraMantle)"
            stroke="#E5C17B"
            strokeWidth="0.9"
          />
        )}

        {/* Chest ruff */}
        <path
          d="M92 122 Q110 150 128 122 Q119 138 110 142 Q101 138 92 122 Z"
          fill="#FAF5EE"
          opacity="0.92"
        />

        {/* Left & Right Fox Ears */}
        <path d="M74 86 L62 36 L102 68 Z" fill="#C4B5FD" />
        <path d="M75 81 L68 48 L94 69 Z" fill="#E8B4BC" opacity="0.82" />
        <path d="M146 86 L158 36 L118 68 Z" fill="#C4B5FD" />
        <path d="M145 81 L152 48 L126 69 Z" fill="#E8B4BC" opacity="0.82" />

        {/* Head Silhouette */}
        <path
          d="M70 92 C70 68, 90 58, 110 58 C130 58, 150 68, 150 92 C150 114, 128 130, 110 132 C92 130, 70 114, 70 92 Z"
          fill="url(#lyraFur)"
        />

        {/* Cheek tufts */}
        <path d="M70 96 L60 104 L76 108 Z" fill="#FAF5EE" opacity="0.9" />
        <path d="M150 96 L160 104 L144 108 Z" fill="#FAF5EE" opacity="0.9" />

        {/* Celestial Crescent & Star Forehead Marking */}
        <path
          d="M105 70 A6 6 0 1 0 115 70 A4.8 4.8 0 1 1 105 70 Z"
          fill="#E5C17B"
        />
        <circle cx="110" cy="76" r="1.4" fill="#FAF5EE" />

        {/* Expressive Eyes */}
        <g>
          <ellipse cx="92" cy="95" rx="7.2" ry="6" fill="#0B1026" />
          <ellipse cx="128" cy="95" rx="7.2" ry="6" fill="#0B1026" />
          <ellipse cx="92.5" cy="95" rx="4.2" ry="4.4" fill={palette.eye} />
          <ellipse cx="127.5" cy="95" rx="4.2" ry="4.4" fill={palette.eye} />
          <circle cx="94" cy="93.2" r="1.6" fill="#FAF5EE" />
          <circle cx="129" cy="93.2" r="1.6" fill="#FAF5EE" />
        </g>

        {/* Subtle nose */}
        <polygon points="107,111 113,111 110,115" fill="#1E2956" />

        {/* Floating ambient star motes */}
        <circle cx="48" cy="72" r="2.2" fill="#A5F3FC" opacity="0.75" />
        <circle cx="174" cy="58" r="2" fill="#E5C17B" opacity="0.8" />
        <circle cx="58" cy="148" r="1.8" fill="#E8B4BC" opacity="0.7" />
      </motion.svg>
    </div>
  );
}
