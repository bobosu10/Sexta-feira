import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { BarChart3, PiggyBank, TrendingUp, Wallet } from "lucide-react";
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
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      {/* Banner Hero soft do Financeiro */}
      <section className="relative overflow-hidden rounded-3xl bg-[#16161F] p-6">
        <div
          className="pointer-events-none absolute -top-20 right-10 h-48 w-80 rounded-full blur-3xl"
          style={{ background: "rgba(56, 189, 248, 0.2)" }}
        />
        <div
          className="pointer-events-none absolute -bottom-24 left-10 h-40 w-64 rounded-full blur-3xl"
          style={{ background: "rgba(139, 92, 246, 0.14)" }}
        />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sky-500/16 text-sky-300">
              <TrendingUp className="h-6 w-6" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-sky-300/90">
                Patrimônio & Gestão · Sexta-Feira
              </p>
              <h2 className="mt-0.5 text-2xl font-semibold tracking-[-0.03em] text-[#F4F4F8]">
                Investimentos & Financeiro
              </h2>
              <p className="mt-1 text-[13px] text-[#9494AA]">
                Fluxo de caixa, orçamento mensal, carteira com preço médio, metas e evolução
                patrimonial.
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-sky-500/12 px-5 py-3 text-right">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-sky-300/85">
              Patrimônio Total
            </p>
            <p className="tabular-nums mt-0.5 text-xl font-semibold tracking-[-0.025em] text-[#F4F4F8]">
              {formatBRL(totalPatrimony)}
            </p>
          </div>
        </div>
      </section>

      {/* Sub-abas em pílulas soft */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Seções do módulo financeiro"
          className="inline-flex flex-wrap items-center gap-1 rounded-full bg-[#15151E] p-1"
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
                className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium transition-all duration-150 ${
                  active
                    ? "bg-white/[0.12] text-[#F4F4F8] shadow-sm"
                    : "text-[#9292A8] hover:bg-white/[0.04] hover:text-[#E4E4F0]"
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? "text-sky-300" : ""}`} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {loadError && (
        <div
          role="alert"
          className="rounded-2xl bg-rose-500/12 px-4 py-3 text-[13px] text-rose-200"
        >
          {loadError}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="h-64 animate-pulse rounded-3xl bg-[#15151E]" />
          <div className="h-64 animate-pulse rounded-3xl bg-[#15151E]" />
        </div>
      ) : (
        <motion.div
          key={subTab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
        >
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
        </motion.div>
      )}
    </div>
  );
}
