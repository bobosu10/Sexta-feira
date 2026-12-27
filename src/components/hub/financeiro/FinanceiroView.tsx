import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  BarChart3,
  Building2,
  ChevronLeft,
  ChevronRight,
  PiggyBank,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  listFinanceBankAccounts,
  listFinanceBudgets,
  listFinanceCards,
  listFinanceGoalContributions,
  listFinanceGoals,
  listFinanceInvestments,
  listFinanceSnapshots,
  listFinanceTransactions,
  upsertCurrentMonthSnapshot,
} from "@/lib/financeDb";
import {
  calculatePortfolioSummary,
  calculateSyncedBankBalance,
  calculateTotalCashBalance,
  formatBRL,
  formatMonthTitle,
  getMonthKey,
  shiftMonthKey,
  type FinanceBankAccount,
  type FinanceBudget,
  type FinanceCard,
  type FinanceGoal,
  type FinanceGoalContribution,
  type FinanceInvestment,
  type FinanceSnapshot,
  type FinanceTransaction,
} from "@/lib/financeUtils";
import { soundEngine } from "@/lib/soundEngine";
import { useAssistantStore } from "@/stores/assistantStore";
import { BankSyncTab } from "./BankSyncTab";
import { CashflowTab } from "./CashflowTab";
import { FinanceAnalyticsTab } from "./FinanceAnalyticsTab";
import { PortfolioTab } from "./PortfolioTab";

type FinanceSubTab = "cashflow" | "banking" | "portfolio" | "analytics";

interface FinanceiroViewProps {
  onDataChanged?: () => Promise<void> | void;
}

export function FinanceiroView({ onDataChanged }: FinanceiroViewProps) {
  const muted = useAssistantStore((s) => s.muted);

  const [subTab, setSubTab] = useState<FinanceSubTab>("cashflow");
  const [monthKey, setMonthKey] = useState(() => getMonthKey(new Date()));

  const [transactions, setTransactions] = useState<FinanceTransaction[]>([]);
  const [budgets, setBudgets] = useState<FinanceBudget[]>([]);
  const [cards, setCards] = useState<FinanceCard[]>([]);
  const [bankAccounts, setBankAccounts] = useState<FinanceBankAccount[]>([]);
  const [investments, setInvestments] = useState<FinanceInvestment[]>([]);
  const [goals, setGoals] = useState<FinanceGoal[]>([]);
  const [goalContributions, setGoalContributions] = useState<FinanceGoalContribution[]>([]);
  const [snapshots, setSnapshots] = useState<FinanceSnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadAll = useCallback(async (syncSnapshot = false) => {
    setLoadError(null);
    try {
      const [
        txList,
        budgetList,
        cardList,
        bankList,
        invList,
        goalList,
        contribList,
        snapList,
      ] = await Promise.all([
        listFinanceTransactions(),
        listFinanceBudgets(),
        listFinanceCards(),
        listFinanceBankAccounts(),
        listFinanceInvestments(),
        listFinanceGoals(),
        listFinanceGoalContributions(),
        listFinanceSnapshots(),
      ]);

      setTransactions(txList);
      setBudgets(budgetList);
      setCards(cardList);
      setBankAccounts(bankList);
      setInvestments(invList);
      setGoals(goalList);
      setGoalContributions(contribList);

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

  const syncedBankBalance = useMemo(
    () => calculateSyncedBankBalance(bankAccounts),
    [bankAccounts]
  );

  const totalPatrimony = useMemo(() => {
    const invested = calculatePortfolioSummary(investments).totalValue;
    const cash = Math.max(0, calculateTotalCashBalance(transactions));
    const bank = Math.max(0, syncedBankBalance);
    return invested + Math.max(cash, bank);
  }, [investments, transactions, syncedBankBalance]);

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-5">
      {/* Banner Hero soft do Financeiro */}
      <section className="relative overflow-hidden rounded-3xl bg-[#16161F] p-6">
        <div
          className="pointer-events-none absolute -top-20 right-10 h-48 w-80 rounded-full blur-3xl"
          style={{ background: "rgba(139, 92, 246, 0.22)" }}
        />
        <div
          className="pointer-events-none absolute -bottom-24 left-10 h-40 w-64 rounded-full blur-3xl"
          style={{ background: "rgba(56, 189, 248, 0.16)" }}
        />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-violet-500/18 text-violet-300">
              <TrendingUp className="h-6 w-6" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-violet-300/90">
                Vida Financeira · Sexta-Feira
              </p>
              <h2 className="mt-0.5 text-2xl font-semibold tracking-[-0.03em] text-[#F4F4F8]">
                Investimentos & Financeiro
              </h2>
              <p className="mt-1 text-[13px] text-[#9494AA]">
                Fluxo diário, cartões e próximas faturas, metas pessoais, conexão bancária e
                carteira de investimentos.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {bankAccounts.length > 0 && (
              <div className="rounded-2xl bg-emerald-500/10 px-4 py-3 text-right">
                <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-emerald-300/85">
                  Contas Bancárias
                </p>
                <p className="tabular-nums mt-0.5 text-[16px] font-semibold tracking-[-0.02em] text-emerald-200">
                  {formatBRL(syncedBankBalance)}
                </p>
              </div>
            )}

            <div className="rounded-2xl bg-sky-500/12 px-5 py-3 text-right">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-sky-300/85">
                Patrimônio Total
              </p>
              <p className="tabular-nums mt-0.5 text-xl font-semibold tracking-[-0.025em] text-[#F4F4F8]">
                {formatBRL(totalPatrimony)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Navegador do mês (< Dezembro de 2026 >) + Sub-abas em pílulas soft */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center rounded-full bg-[#15151E] p-1">
          <button
            type="button"
            onClick={() => {
              setMonthKey((m) => shiftMonthKey(m, -1));
              soundEngine.play("tick", muted);
            }}
            aria-label="Mês anterior"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#9898AD] transition-colors hover:bg-white/[0.08] hover:text-[#F4F4F8]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[152px] px-3 text-center text-[13.5px] font-semibold capitalize text-[#F4F4F8]">
            {formatMonthTitle(monthKey)}
          </span>
          <button
            type="button"
            onClick={() => {
              setMonthKey((m) => shiftMonthKey(m, 1));
              soundEngine.play("tick", muted);
            }}
            aria-label="Próximo mês"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#9898AD] transition-colors hover:bg-white/[0.08] hover:text-[#F4F4F8]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Seções do módulo financeiro"
          className="inline-flex flex-wrap items-center gap-1 rounded-full bg-[#15151E] p-1"
        >
          {(
            [
              { id: "cashflow" as FinanceSubTab, label: "Visão Geral", icon: Wallet },
              { id: "banking" as FinanceSubTab, label: "Conexão Bancária", icon: Building2 },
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
                className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-2 text-[12.5px] font-medium transition-all duration-150 ${
                  active
                    ? "bg-white/[0.12] text-[#F4F4F8] shadow-sm"
                    : "text-[#9292A8] hover:bg-white/[0.04] hover:text-[#E4E4F0]"
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${active ? "text-violet-300" : ""}`} />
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
              cards={cards}
              goals={goals}
              goalContributions={goalContributions}
              onChangeMonth={setMonthKey}
              onChanged={handleDataChanged}
            />
          )}
          {subTab === "banking" && (
            <BankSyncTab
              bankAccounts={bankAccounts}
              cards={cards}
              onChanged={handleDataChanged}
            />
          )}
          {subTab === "portfolio" && (
            <PortfolioTab
              investments={investments}
              goals={goals}
              goalContributions={goalContributions}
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
