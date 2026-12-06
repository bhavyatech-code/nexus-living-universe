"use client";

import React from "react";

interface CelestialBackdropProps {
  theme?: string;
  locationTint?:
    | "sanctuary"
    | "library"
    | "academy"
    | "garden"
    | "observatory"
    | "treasury"
    | "dreamscape"
    | "compass";
}

const TINT_GLOWS: Record<NonNullable<CelestialBackdropProps["locationTint"]>, [string, string]> = {
  sanctuary: ["rgba(196, 181, 253, 0.16)", "rgba(165, 243, 252, 0.12)"],
  library: ["rgba(229, 193, 123, 0.14)", "rgba(165, 243, 252, 0.12)"],
  academy: ["rgba(147, 180, 253, 0.17)", "rgba(196, 181, 253, 0.11)"],
  garden: ["rgba(167, 243, 208, 0.14)", "rgba(165, 243, 252, 0.1)"],
  observatory: ["rgba(147, 180, 253, 0.16)", "rgba(229, 193, 123, 0.12)"],
  treasury: ["rgba(229, 193, 123, 0.16)", "rgba(232, 180, 188, 0.1)"],
  dreamscape: ["rgba(232, 180, 188, 0.16)", "rgba(196, 181, 253, 0.14)"],
  compass: ["rgba(196, 181, 253, 0.15)", "rgba(229, 193, 123, 0.13)"],
};

const STAR_COORDS = [
  { x: 8, y: 12, r: 1.4, delay: "0s" },
  { x: 16, y: 28, r: 1, delay: "1.2s" },
  { x: 24, y: 8, r: 1.6, delay: "0.4s" },
  { x: 35, y: 18, r: 1.1, delay: "2.1s" },
  { x: 46, y: 9, r: 1.5, delay: "1.5s" },
  { x: 58, y: 22, r: 1.2, delay: "0.8s" },
  { x: 67, y: 11, r: 1.7, delay: "2.6s" },
  { x: 76, y: 31, r: 1.1, delay: "1.1s" },
  { x: 85, y: 14, r: 1.5, delay: "0.3s" },
  { x: 92, y: 27, r: 1.2, delay: "1.9s" },
  { x: 12, y: 66, r: 1.2, delay: "0.7s" },
  { x: 29, y: 78, r: 1.5, delay: "2.3s" },
  { x: 52, y: 84, r: 1.1, delay: "1.4s" },
  { x: 71, y: 74, r: 1.4, delay: "0.5s" },
  { x: 89, y: 69, r: 1.3, delay: "1.7s" },
];

export function CelestialBackdrop({
  theme = "starlight_dawn",
  locationTint = "sanctuary",
}: CelestialBackdropProps) {
  const [primaryGlow, secondaryGlow] =
    theme === "rose_observatory"
      ? ["rgba(232, 180, 188, 0.17)", "rgba(229, 193, 123, 0.13)"]
      : theme === "emerald_glade"
      ? ["rgba(167, 243, 208, 0.16)", "rgba(165, 243, 252, 0.13)"]
      : TINT_GLOWS[locationTint];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#080d20]"
    >
      {/* Atmospheric celestial horizon washes */}
      <div
        className="absolute -left-24 -top-24 h-[520px] w-[520px] rounded-full blur-[120px] transition-colors duration-700"
        style={{ background: primaryGlow }}
      />
      <div
        className="absolute -bottom-32 right-[-6%] h-[540px] w-[540px] rounded-full blur-[130px] transition-colors duration-700"
        style={{ background: secondaryGlow }}
      />
      <div
        className="absolute left-1/2 top-1/3 h-[380px] w-[680px] -translate-x-1/2 rounded-full blur-[140px]"
        style={{ background: "rgba(147, 180, 253, 0.06)" }}
      />

      {/* Subtle sacred geometry orbital ring */}
      <svg
        className="absolute left-1/2 top-1/2 h-[980px] w-[980px] -translate-x-1/2 -translate-y-1/2 opacity-[0.07]"
        viewBox="0 0 400 400"
        fill="none"
      >
        <circle cx="200" cy="200" r="180" stroke="#C4B5FD" strokeWidth="0.5" strokeDasharray="3 6" />
        <circle cx="200" cy="200" r="132" stroke="#E5C17B" strokeWidth="0.4" />
        <circle cx="200" cy="200" r="88" stroke="#A5F3FC" strokeWidth="0.4" strokeDasharray="2 4" />
      </svg>

      {/* Starfield */}
      <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="none">
        {STAR_COORDS.map((s, idx) => (
          <circle
            key={idx}
            cx={`${s.x}%`}
            cy={`${s.y}%`}
            r={s.r}
            fill={idx % 3 === 0 ? "#E5C17B" : idx % 2 === 0 ? "#C4B5FD" : "#FAF5EE"}
            opacity="0.55"
          >
            <animate
              attributeName="opacity"
              values="0.25;0.85;0.25"
              dur={`${4 + (idx % 3)}s`}
              begin={s.delay}
              repeatCount="indefinite"
            />
          </circle>
        ))}
      </svg>
    </div>
  );
}
