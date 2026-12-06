"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Coins, LineChart, ShieldAlert, ShoppingBag, Sparkles } from "lucide-react";

interface CosmeticItem {
  itemCode: string;
  itemName: string;
  itemType: string;
  costLumina: number;
  description: string;
}

interface UnlockedCosmetic {
  itemCode: string;
  equipped: boolean;
}

interface Simulation {
  id: string;
  title: string;
  virtualCapital: number;
  holdingsJson: string;
  notes: string;
  createdAt: string;
}

export function TreasuryView({ onUpdated }: { onUpdated: () => void }) {
  const [luminaBalance, setLuminaBalance] = useState(0);
  const [catalog, setCatalog] = useState<CosmeticItem[]>([]);
  const [unlocked, setUnlocked] = useState<UnlockedCosmetic[]>([]);
  const [simulations, setSimulations] = useState<Simulation[]>([]);
  const [expenseTrackingEnabled, setExpenseTrackingEnabled] = useState(false);
  const [finEntries, setFinEntries] = useState<
    Array<{ id: string; entryType: string; title: string; amount: number; entryDate: string }>
  >([]);
  const [feedback, setFeedback] = useState("");

  // Simulator form
  const [simTitle, setSimTitle] = useState("");
  const [simCapital, setSimCapital] = useState(100000);
  const [equityPct, setEquityPct] = useState(70);
  const [debtPct, setDebtPct] = useState(30);
  const [years, setYears] = useState(10);

  // Financial goal / expense form
  const [entryType, setEntryType] = useState<"goal" | "expense">("goal");
  const [entryTitle, setEntryTitle] = useState("");
  const [entryAmount, setEntryAmount] = useState("");

  const loadAll = useCallback(async () => {
    const res = await fetch("/api/rpg");
    if (!res.ok) return;
    const d = await res.json();
    setLuminaBalance(d.profile?.luminaBalance ?? 0);
    setCatalog(d.cosmeticCatalog ?? []);
    setUnlocked(d.unlockedCosmetics ?? []);
    setSimulations(d.simulations ?? []);
    setExpenseTrackingEnabled(Boolean(d.expenseTrackingEnabled));
    setFinEntries(d.financialEntries ?? []);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const buyOrEquip = async (itemCode: string, isUnlocked: boolean) => {
    setFeedback("");
    const res = await fetch("/api/rpg", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: isUnlocked ? "equip_cosmetic" : "buy_cosmetic",
        itemCode,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setFeedback(d.error || "Action failed");
    } else {
      setFeedback(isUnlocked ? "Equipped cosmetic!" : "Unlocked new cosmetic!");
      loadAll();
      onUpdated();
    }
  };

  const runSimulation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!simTitle.trim()) return;
    await fetch("/api/rpg", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_simulation",
        title: simTitle,
        scenarioType: "index_compounding",
        virtualCapital: Number(simCapital),
        holdings: [
          { asset: "Broad Equity Index (Simulated)", allocationPct: equityPct, expectedAnnualReturnPct: 11 },
          { asset: "Liquid Bonds / T-Bills (Simulated)", allocationPct: debtPct, expectedAnnualReturnPct: 6.5 },
        ],
        notes: `${years}-year educational compounding scenario`,
      }),
    });
    setSimTitle("");
    loadAll();
    onUpdated();
  };

  const addFinancialEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryTitle.trim() || !entryAmount) return;
    const res = await fetch("/api/rpg", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add_financial_entry",
        entryType,
        title: entryTitle,
        amount: Number(entryAmount),
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setFeedback(d.error || "Could not add entry");
    } else {
      setEntryTitle("");
      setEntryAmount("");
      loadAll();
    }
  };

  const blendedReturn = (equityPct * 0.11 + debtPct * 0.065) / 100;
  const projectedVirtual = Math.round(simCapital * Math.pow(1 + blendedReturn, years));

  return (
    <div className="space-y-6">
      <header className="astral-panel rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs uppercase tracking-[0.2em] text-mutedGold-300">
              Virtual Economy & Financial Literacy
            </span>
            <h1 className="mt-1 font-display text-3xl font-semibold text-cream-100">
              The Treasury
            </h1>
            <p className="mt-1 text-sm text-periwinkle-300/80">
              Unlock LYRA & Sanctuary aesthetics with earned Lumina, and practice long-term financial literacy safely.
            </p>
          </div>
          <div className="rounded-2xl border border-mutedGold-400/35 bg-mutedGold-400/10 px-4 py-2 font-mono text-sm text-mutedGold-300">
            ✦ {luminaBalance} Lumina
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-lavender-400/20 bg-midnight-950/50 px-3.5 py-2 text-xs text-periwinkle-300/80">
          <ShieldAlert className="h-4 w-4 shrink-0 text-mutedGold-400" />
          Educational Simulation Only: NEXUS never connects to brokerage accounts or executes real financial transactions.
        </div>
        {feedback && <p className="mt-2 text-xs text-softMint-300">{feedback}</p>}
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Cosmetic Reward Shop */}
        <section className="astral-panel space-y-4 rounded-3xl p-6">
          <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-cream-100">
            <ShoppingBag className="h-5 w-5 text-mutedGold-300" /> Astral Reliquary
          </h2>
          <div className="space-y-3">
            {catalog.map((item) => {
              const owned = unlocked.find((u) => u.itemCode === item.itemCode);
              return (
                <div
                  key={item.itemCode}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-lavender-400/15 bg-midnight-900/60 p-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-cream-100">{item.itemName}</span>
                      <span className="rounded bg-lavender-400/10 px-1.5 py-0.5 text-[10px] uppercase text-lavender-300">
                        {item.itemType.replace("_", " ")}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-periwinkle-300/75">{item.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => buyOrEquip(item.itemCode, Boolean(owned))}
                    disabled={owned?.equipped}
                    className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold ${
                      owned?.equipped
                        ? "border border-softMint-400/35 bg-softMint-400/10 text-softMint-300"
                        : owned
                        ? "border border-lavender-400/35 bg-lavender-400/15 text-cream-100"
                        : "bg-mutedGold-400 text-midnight-950"
                    }`}
                  >
                    {owned?.equipped
                      ? "Equipped"
                      : owned
                      ? "Equip"
                      : `Unlock (${item.costLumina} ✦)`}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Simulated Portfolio & Financial Goals */}
        <section className="astral-panel space-y-5 rounded-3xl p-6">
          <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-cream-100">
            <LineChart className="h-5 w-5 text-paleAqua-400" /> Compounding & Allocation Lab
          </h2>

          <form onSubmit={runSimulation} className="space-y-3">
            <input
              type="text"
              value={simTitle}
              onChange={(e) => setSimTitle(e.target.value)}
              placeholder="Scenario name (e.g. 10-Year Student SIP Model)"
              className="astral-input w-full rounded-xl px-3.5 py-2 text-sm"
            />
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="text-[11px] text-periwinkle-300/75">Virtual Capital (₹)</label>
                <input
                  type="number"
                  value={simCapital}
                  onChange={(e) => setSimCapital(Number(e.target.value))}
                  className="astral-input mt-1 w-full rounded-xl px-3 py-1.5 font-mono text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] text-periwinkle-300/75">Equity % / Debt %</label>
                <div className="mt-1 flex gap-1">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={equityPct}
                    onChange={(e) => {
                      const val = Math.min(100, Math.max(0, Number(e.target.value)));
                      setEquityPct(val);
                      setDebtPct(100 - val);
                    }}
                    className="astral-input w-1/2 rounded-xl px-2 py-1.5 font-mono text-xs"
                  />
                  <input
                    type="number"
                    readOnly
                    value={debtPct}
                    className="astral-input w-1/2 rounded-xl px-2 py-1.5 font-mono text-xs opacity-70"
                  />
                </div>
              </div>
              <div>
                <label className="text-[11px] text-periwinkle-300/75">Horizon (Years)</label>
                <input
                  type="number"
                  min={1}
                  max={40}
                  value={years}
                  onChange={(e) => setYears(Number(e.target.value))}
                  className="astral-input mt-1 w-full rounded-xl px-3 py-1.5 font-mono text-xs"
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-paleAqua-400/20 bg-paleAqua-400/5 px-3.5 py-2 text-xs">
              <span className="text-periwinkle-300">Illustrative Projected Value:</span>
              <span className="font-mono font-semibold text-paleAqua-300">
                ₹{projectedVirtual.toLocaleString()}
              </span>
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-paleAqua-400 px-4 py-2 text-xs font-semibold text-midnight-950"
            >
              <Sparkles className="h-3.5 w-3.5" /> Save Simulation (+XP)
            </button>
          </form>

          {simulations.length > 0 && (
            <div className="space-y-2 border-t border-lavender-400/15 pt-3">
              {simulations.slice(0, 3).map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-xl border border-lavender-400/15 bg-midnight-900/50 px-3 py-2 text-xs"
                >
                  <span className="text-cream-100">{s.title}</span>
                  <span className="font-mono text-mutedGold-300">
                    ₹{s.virtualCapital.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Financial Goals & Opt-in Expense Tracker */}
          <div className="border-t border-lavender-400/15 pt-4">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-cream-100">
              <Coins className="h-4 w-4 text-mutedGold-300" /> Financial Goals
              {expenseTrackingEnabled ? " & Expenses" : " (Expense tracking disabled in Settings)"}
            </h3>
            <form onSubmit={addFinancialEntry} className="mt-2.5 flex flex-wrap gap-2">
              <select
                value={entryType}
                onChange={(e) => setEntryType(e.target.value as "goal" | "expense")}
                className="astral-input rounded-xl px-2.5 py-1.5 text-xs"
              >
                <option value="goal">Financial Goal</option>
                {expenseTrackingEnabled && <option value="expense">Expense</option>}
              </select>
              <input
                type="text"
                value={entryTitle}
                onChange={(e) => setEntryTitle(e.target.value)}
                placeholder="Title (e.g. Emergency Fund)"
                className="astral-input flex-1 rounded-xl px-3 py-1.5 text-xs"
              />
              <input
                type="number"
                value={entryAmount}
                onChange={(e) => setEntryAmount(e.target.value)}
                placeholder="Amount"
                className="astral-input w-24 rounded-xl px-3 py-1.5 font-mono text-xs"
              />
              <button
                type="submit"
                className="rounded-xl border border-mutedGold-400/35 px-3 py-1.5 text-xs text-mutedGold-300"
              >
                Save
              </button>
            </form>
            {finEntries.length > 0 && (
              <div className="mt-2 space-y-1">
                {finEntries.slice(0, 4).map((f) => (
                  <div key={f.id} className="flex justify-between text-xs text-periwinkle-300/80">
                    <span>
                      [{f.entryType}] {f.title}
                    </span>
                    <span className="font-mono">₹{f.amount.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
