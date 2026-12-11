import { useCallback, useEffect, useMemo, useState } from "react";
import { BarChart3, PiggyBank, Wallet } from "lucide-react";
import {
  listFinanceBudgets,
  listFinanceGoals,
  listFinanceInvestments,
  listFinanceSnapshots,
  listFinanceTransactions,
  upsertCurrentMonthSnapshot,
} from "@/lib/financeDb";
import {
  calculatePortfolioSummary,
  calculateTotalCashBalance,
  formatBRL,
  getMonthKey,
  type FinanceBudget,
  type FinanceGoal,
  type FinanceInvestment,
  type FinanceSnapshot,
  type FinanceTransaction,
} from "@/lib/financeUtils";
import { soundEngine } from "@/lib/soundEngine";
import { useAssistantStore } from "@/stores/assistantStore";
import { CashflowTab } from "./CashflowTab";
import { FinanceAnalyticsTab } from "./FinanceAnalyticsTab";
import { PortfolioTab } from "./PortfolioTab";

type FinanceSubTab = "cashflow" | "portfolio" | "analytics";

interface FinanceiroViewProps {
  onDataChanged?: () => Promise<void> | void;
}

export function FinanceiroView({ onDataChanged }: FinanceiroViewProps) {
  const muted = useAssistantStore((s) => s.muted);

  const [subTab, setSubTab] = useState<FinanceSubTab>("cashflow");
  const [monthKey, setMonthKey] = useState(() => getMonthKey(new Date()));

  const [transactions, setTransactions] = useState<FinanceTransaction[]>([]);
  const [budgets, setBudgets] = useState<FinanceBudget[]>([]);
  const [investments, setInvestments] = useState<FinanceInvestment[]>([]);
  const [goals, setGoals] = useState<FinanceGoal[]>([]);
  const [snapshots, setSnapshots] = useState<FinanceSnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadAll = useCallback(async (syncSnapshot = false) => {
    setLoadError(null);
    try {
      const [txList, budgetList, invList, goalList, snapList] = await Promise.all([
        listFinanceTransactions(),
        listFinanceBudgets(),
        listFinanceInvestments(),
        listFinanceGoals(),
        listFinanceSnapshots(),
      ]);

      setTransactions(txList);
      setBudgets(budgetList);
      setInvestments(invList);
      setGoals(goalList);

      if (syncSnapshot) {
        const investedTotal = calculatePortfolioSummary(invList).totalValue;
        const cashBal = calculateTotalCashBalance(txList);
        const updatedSnap = await upsertCurrentMonthSnapshot(investedTotal, cashBal);
        const mergedSnaps = snapList.some((s) => s.month === updatedSnap.month)
          ? snapList.map((s) => (s.month === updatedSnap.month ? updatedSnap : s))
          : [...snapList, updatedSnap];
        setSnapshots(mergedSnaps);
      } else {
        setSnapshots(snapList);
      }
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Erro ao carregar dados financeiros do SQLite."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll(false);
  }, [loadAll]);

  const handleDataChanged = useCallback(async () => {
    await loadAll(true);
    if (onDataChanged) await onDataChanged();
  }, [loadAll, onDataChanged]);

  const totalPatrimony = useMemo(() => {
    const invested = calculatePortfolioSummary(investments).totalValue;
    const cash = Math.max(0, calculateTotalCashBalance(transactions));
    return invested + cash;
  }, [investments, transactions]);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      {/* Cabecalho */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.07] pb-4">
        <div>
          <h2 className="text-xl font-semibold tracking-[-0.025em] text-[#F4F4F8]">
            Investimentos & Financeiro
          </h2>
          <p className="mt-1 text-[13px] text-[#8E8EA6]">
            Fluxo de caixa, orçamento mensal, carteira com preço médio, metas e evolução patrimonial.
          </p>
        </div>

        <span className="tabular-nums rounded-full border border-sky-500/30 bg-sky-500/10 px-3.5 py-1 text-[12px] font-semibold text-sky-200">
          Patrimônio: {formatBRL(totalPatrimony)}
        </span>
      </div>

      {/* Sub-abas */}
      <div
        role="tablist"
        aria-label="Seções do módulo financeiro"
        className="flex flex-wrap items-center gap-2"
      >
        {(
          [
            { id: "cashflow" as FinanceSubTab, label: "Fluxo de Caixa", icon: Wallet },
            { id: "portfolio" as FinanceSubTab, label: "Carteira & Metas", icon: PiggyBank },
            { id: "analytics" as FinanceSubTab, label: "Gráficos & Patrimônio", icon: BarChart3 },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = subTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setSubTab(id);
                soundEngine.play("tick", muted);
              }}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-[13px] font-medium transition-colors duration-150 ${
                active
                  ? "border-sky-400/45 bg-sky-500/15 text-[#F4F4F8]"
                  : "border-white/[0.07] bg-[#111119] text-[#9898AD] hover:bg-white/[0.05] hover:text-[#E4E4F0]"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {loadError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-[13px] text-rose-200"
        >
          {loadError}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="h-64 animate-pulse rounded-2xl border border-white/[0.06] bg-[#111119]" />
          <div className="h-64 animate-pulse rounded-2xl border border-white/[0.06] bg-[#111119]" />
        </div>
      ) : (
        <>
          {subTab === "cashflow" && (
            <CashflowTab
              monthKey={monthKey}
              transactions={transactions}
              budgets={budgets}
              onChangeMonth={setMonthKey}
              onChanged={handleDataChanged}
            />
          )}
          {subTab === "portfolio" && (
            <PortfolioTab
              investments={investments}
              goals={goals}
              onChanged={handleDataChanged}
            />
          )}
          {subTab === "analytics" && (
            <FinanceAnalyticsTab
              monthKey={monthKey}
              transactions={transactions}
              investments={investments}
              snapshots={snapshots}
            />
          )}
        </>
      )}
    </div>
  );
}
