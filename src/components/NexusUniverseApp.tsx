"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AuthGateway } from "./auth/AuthGateway";
import { UniverseShell, type WorldLocationId } from "./world/UniverseShell";
import { SanctuaryView, type DashboardData } from "./locations/SanctuaryView";
import { LibraryView } from "./locations/LibraryView";
import { AcademyView } from "./locations/AcademyView";
import { GardenView } from "./locations/GardenView";
import { ObservatoryView } from "./locations/ObservatoryView";
import { TreasuryView } from "./locations/TreasuryView";
import { DreamscapeView } from "./locations/DreamscapeView";
import { InnerCompassView } from "./locations/InnerCompassView";
import { SettingsControlView } from "./locations/SettingsControlView";

export function NexusUniverseApp() {
  const [authState, setAuthState] = useState<"loading" | "unauthenticated" | "authenticated">("loading");
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [activeLocation, setActiveLocation] = useState<WorldLocationId>("sanctuary");

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard");
      if (res.status === 401) {
        setAuthState("unauthenticated");
        setDashboard(null);
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as DashboardData & { unreadNotificationsCount?: number };
      setDashboard(data);
      setAuthState("authenticated");
    } catch {
      setAuthState("unauthenticated");
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleSignOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setDashboard(null);
    setAuthState("unauthenticated");
  };

  if (authState === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#080d20] text-lavender-300">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-lavender-400/20 border-t-mutedGold-400" />
          <p className="mt-4 font-display text-xl tracking-widest text-cream-100">
            AWAKENING NEXUS...
          </p>
        </div>
      </div>
    );
  }

  if (authState === "unauthenticated" || !dashboard) {
    return <AuthGateway onAuthenticated={loadDashboard} />;
  }

  return (
    <UniverseShell
      activeLocation={activeLocation}
      onSelectLocation={setActiveLocation}
      userName={dashboard.user.displayName}
      profile={dashboard.profile}
      onSignOut={handleSignOut}
      onDataMutated={loadDashboard}
    >
      {activeLocation === "sanctuary" && (
        <SanctuaryView
          dashboard={dashboard}
          onRefresh={loadDashboard}
          onNavigate={setActiveLocation}
        />
      )}
      {activeLocation === "library" && <LibraryView onXpEarned={loadDashboard} />}
      {activeLocation === "academy" && <AcademyView onXpEarned={loadDashboard} />}
      {activeLocation === "garden" && <GardenView onXpEarned={loadDashboard} />}
      {activeLocation === "observatory" && <ObservatoryView onDataMutated={loadDashboard} />}
      {activeLocation === "treasury" && <TreasuryView onUpdated={loadDashboard} />}
      {activeLocation === "dreamscape" && <DreamscapeView />}
      {activeLocation === "compass" && <InnerCompassView onXpEarned={loadDashboard} />}
      {activeLocation === "settings" && (
        <SettingsControlView
          onUpdated={loadDashboard}
          onAccountDeleted={() => {
            setDashboard(null);
            setAuthState("unauthenticated");
          }}
        />
      )}
    </UniverseShell>
  );
}
