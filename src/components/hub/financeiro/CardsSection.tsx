import { useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Plus,
  Receipt,
  Trash2,
  X,
} from "lucide-react";
import { LiquidGlassButton } from "@/components/ui/LiquidGlassButton";
import {
  deleteFinanceCard,
  markCardInvoiceAsPaid,
  saveFinanceCard,
  saveFinanceTransaction,
} from "@/lib/financeDb";
import {
  CARD_BRAND_LABELS,
  CARD_THEME_META,
  EXPENSE_CATEGORIES,
  calculateCardInvoiceSummary,
  formatBRL,
  formatMonthTitle,
  formatShortBrDate,
  type CardBrand,
  type CardTheme,
  type FinanceCard,
  type FinanceTransaction,
} from "@/lib/financeUtils";
import { soundEngine } from "@/lib/soundEngine";
import { useAssistantStore } from "@/stores/assistantStore";

interface CardsSectionProps {
  monthKey: string;
  cards: FinanceCard[];
  transactions: FinanceTransaction[];
  onChangeMonth: (nextMonth: string) => void;
  onChanged: () => Promise<void>;
}

const CARD_THEMES: CardTheme[] = [
  "nubank_purple",
  "nubank_business",
  "inter_orange",
  "itau_blue",
  "c6_carbon",
  "emerald_black",
  "violet_glow",
];

function CardBrandLogo({ brand }: { brand: CardBrand }) {
  if (brand === "mastercard") {
    return (
      <span className="inline-flex items-center" aria-label="Mastercard">
        <span className="h-4 w-4 rounded-full bg-[#EB001B]/90" />
        <span className="-ml-1.5 h-4 w-4 rounded-full bg-[#F79E1B]/90 mix-blend-screen" />
      </span>
    );
  }
  return (
    <span className="rounded-md bg-white/15 px-1.5 py-0.5 text-[9.5px] font-bold tracking-wider uppercase text-white/95">
      {CARD_BRAND_LABELS[brand]}
    </span>
  );
}

export function CardsSection({
  monthKey,
  cards,
  transactions,
  onChangeMonth,
  onChanged,
}: CardsSectionProps) {
  const muted = useAssistantStore((s) => s.muted);

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [showNewCardForm, setShowNewCardForm] = useState(false);
  const [showInvoiceDrawer, setShowInvoiceDrawer] = useState(false);

  // Novo cartão
  const [name, setName] = useState("");
  const [holderName, setHolderName] = useState("");
  const [brand, setBrand] = useState<CardBrand>("mastercard");
  const [theme, setTheme] = useState<CardTheme>("nubank_purple");
  const [last4, setLast4] = useState("");
  const [creditLimit, setCreditLimit] = useState("");
  const [closingDay, setClosingDay] = useState("25");
  const [dueDay, setDueDay] = useState("2");
  const [isBusiness, setIsBusiness] = useState(false);

  // Lançamento rápido direto na fatura do cartão
  const [purchaseDesc, setPurchaseDesc] = useState("");
  const [purchaseAmount, setPurchaseAmount] = useState("");
  const [purchaseCat, setPurchaseCat] = useState<string>("Assinaturas");

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const safeIndex = cards.length > 0 ? Math.min(selectedIndex, cards.length - 1) : 0;
  const activeCard = cards[safeIndex] ?? null;

  const cardSummaries = useMemo(
    () =>
      cards.map((card) => ({
        card,
        summary: calculateCardInvoiceSummary(card, transactions, monthKey, 4),
      })),
    [cards, transactions, monthKey]
  );

  const activeSummary = activeCard ? cardSummaries[safeIndex]?.summary ?? null : null;

  const handlePrevCard = () => {
    if (cards.length <= 1) return;
    setSelectedIndex((prev) => (prev - 1 + cards.length) % cards.length);
    soundEngine.play("tick", muted);
  };

  const handleNextCard = () => {
    if (cards.length <= 1) return;
    setSelectedIndex((prev) => (prev + 1) % cards.length);
    soundEngine.play("tick", muted);
  };

  const handleCreateCard = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const limitNum = Number.parseFloat(creditLimit.replace(",", "."));
      const saved = await saveFinanceCard({
        name,
        holderName: holderName || name,
        brand,
        theme,
        last4,
        creditLimit: limitNum,
        closingDay: Number.parseInt(closingDay, 10) || 25,
        dueDay: Number.parseInt(dueDay, 10) || 2,
        isBusiness,
      });
      setName("");
      setHolderName("");
      setLast4("");
      setCreditLimit("");
      setShowNewCardForm(false);
      await onChanged();
      setSelectedIndex(cards.length);
      soundEngine.play("success", muted);
      setFeedback({
        kind: "ok",
        text: `Cartão "${saved.name}" adicionado com limite de ${formatBRL(saved.creditLimit)}.`,
      });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao salvar cartão.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCard = async (card: FinanceCard) => {
    setBusy(true);
    setFeedback(null);
    try {
      await deleteFinanceCard(card.id);
      setSelectedIndex(0);
      setShowInvoiceDrawer(false);
      await onChanged();
      soundEngine.play("close", muted);
      setFeedback({ kind: "ok", text: `Cartão "${card.name}" removido.` });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao remover cartão.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleQuickCardExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCard) return;
    setBusy(true);
    setFeedback(null);
    try {
      const numeric = Number.parseFloat(purchaseAmount.replace(",", "."));
      const saved = await saveFinanceTransaction({
        kind: "expense",
        category: purchaseCat,
        description: purchaseDesc,
        amount: numeric,
        date: `${monthKey}-10`,
        status: "pending",
        cardId: activeCard.id,
        invoiceMonth: monthKey,
      });
      setPurchaseDesc("");
      setPurchaseAmount("");
      await onChanged();
      soundEngine.play("success", muted);
      setFeedback({
        kind: "ok",
        text: `Compra "${saved.description}" (${formatBRL(saved.amount)}) lançada na fatura de ${activeCard.name}.`,
      });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao lançar compra no cartão.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handlePayInvoice = async () => {
    if (!activeCard) return;
    setBusy(true);
    setFeedback(null);
    try {
      const updated = await markCardInvoiceAsPaid(activeCard, monthKey);
      await onChanged();
      soundEngine.play("success", muted);
      setFeedback({
        kind: "ok",
        text:
          updated > 0
            ? `Fatura de ${activeCard.name} marcada como paga (${updated} lançamento(s)).`
            : "Todos os itens desta fatura já estão pagos.",
      });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao quitar fatura.",
      });
    } finally {
      setBusy(false);
    }
  };

  const monthNameOnly = formatMonthTitle(monthKey).split(" de ")[0];

  return (
    <section className="flex flex-col gap-5 rounded-3xl bg-[#15151E] p-6">
      {/* Cabeçalho estilo ref-12 */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-[19px] font-semibold tracking-[-0.025em] text-[#F4F4F8]">Cartões</h3>
          {activeCard && activeSummary ? (
            <>
              <p className="mt-0.5 text-[12px] text-[#8E8EA6]">
                Fatura de {monthNameOnly} · {activeCard.holderName || activeCard.name}
              </p>
              <p className="tabular-nums mt-1.5 text-[28px] font-semibold leading-none tracking-[-0.03em] text-[#F4F4F8]">
                {formatBRL(activeSummary.currentInvoiceTotal)}
              </p>
            </>
          ) : (
            <p className="mt-1 text-[12.5px] text-[#8E8EA6]">
              Cadastre seus cartões para acompanhar limite livre e próximas faturas mês a mês.
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          {activeCard && (
            <button
              type="button"
              onClick={() => {
                setShowInvoiceDrawer((v) => !v);
                soundEngine.play("tick", muted);
              }}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] transition-colors ${
                showInvoiceDrawer
                  ? "bg-violet-500/24 text-violet-200"
                  : "bg-[#222230] text-[#D8D8E8] hover:bg-[#2A2A3B]"
              }`}
            >
              {showInvoiceDrawer ? "Ocultar fatura" : "Ver fatura"}
            </button>
          )}
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrevCard}
              disabled={cards.length <= 1}
              aria-label="Cartão anterior"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-[#222230] text-[#B4B4CA] transition-colors hover:bg-[#2B2B3D] hover:text-white disabled:opacity-35"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleNextCard}
              disabled={cards.length <= 1}
              aria-label="Próximo cartão"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-[#222230] text-[#B4B4CA] transition-colors hover:bg-[#2B2B3D] hover:text-white disabled:opacity-35"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-2xl px-3.5 py-2 text-[12px] ${
            feedback.kind === "ok"
              ? "bg-violet-500/14 text-violet-200"
              : "bg-rose-500/14 text-rose-200"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Trilha horizontal de cartões visuais + slot "+ Novo cartão" */}
      <div className="flex gap-3.5 overflow-x-auto pb-1">
        {cardSummaries.map(({ card, summary }, idx) => {
          const themeMeta = CARD_THEME_META[card.theme];
          const isSelected = idx === safeIndex;

          return (
            <button
              key={card.id}
              type="button"
              onClick={() => {
                setSelectedIndex(idx);
                soundEngine.play("tick", muted);
              }}
              aria-pressed={isSelected}
              className={`group relative flex h-[142px] w-[238px] shrink-0 cursor-pointer flex-col justify-between overflow-hidden rounded-2xl p-4 text-left transition-all duration-200 ${
                isSelected
                  ? "scale-[1.01] ring-2 ring-violet-400/75 shadow-[0_12px_32px_rgba(139,92,246,0.25)]"
                  : "opacity-80 hover:opacity-100"
              }`}
              style={{ background: themeMeta.gradient }}
            >
              {/* Brilho especular suave */}
              <div
                className="pointer-events-none absolute -top-10 -right-10 h-28 w-28 rounded-full opacity-30 blur-2xl"
                style={{ backgroundColor: themeMeta.accentHex }}
              />

              {/* Topo: Emissor + titular */}
              <div className="relative z-10 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[17px] font-bold leading-none tracking-[-0.04em] text-white">
                    {card.issuer || themeMeta.issuerShort}
                  </p>
                  <p className="mt-1 truncate text-[11px] font-medium text-white/80">
                    {card.holderName || card.name}
                  </p>
                </div>
                <span className="tabular-nums text-[10px] font-medium text-white/65">
                  •••• {card.last4}
                </span>
              </div>

              {/* Meio: Chip EMV + Empresa + Contactless */}
              <div className="relative z-10 flex items-center justify-between">
                <div className="h-5 w-7 rounded-[5px] bg-gradient-to-br from-amber-200 via-amber-300 to-amber-500/90 opacity-90 shadow-inner" />
                {card.isBusiness && (
                  <span className="text-[9px] font-semibold uppercase tracking-[0.22em] text-white/75">
                    Empresa
                  </span>
                )}
                <svg
                  viewBox="0 0 20 20"
                  className="h-4 w-4 text-white/65"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  aria-hidden="true"
                >
                  <path d="M7 7.5a3.5 3.5 0 0 1 0 5" strokeLinecap="round" />
                  <path d="M10 5.5a6.5 6.5 0 0 1 0 9" strokeLinecap="round" />
                  <path d="M13 3.5a9.5 9.5 0 0 1 0 13" strokeLinecap="round" />
                </svg>
              </div>

              {/* Rodapé: Vencimento + Limite livre + Bandeira */}
              <div className="relative z-10 flex items-end justify-between gap-2">
                <div>
                  <p className="text-[8.5px] font-semibold uppercase tracking-[0.09em] text-white/60">
                    Vence
                  </p>
                  <p className="tabular-nums text-[11.5px] font-semibold text-white">
                    {summary.dueDateLabel}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-[8.5px] font-semibold uppercase tracking-[0.09em] text-white/60">
                    Limite livre
                  </p>
                  <p className="tabular-nums text-[11px] font-semibold text-white">
                    {formatBRL(summary.availableLimit)}
                  </p>
                </div>

                <CardBrandLogo brand={card.brand} />
              </div>
            </button>
          );
        })}

        {/* Botão "+ Novo cartão" estilo ref-12 */}
        <button
          type="button"
          onClick={() => {
            setShowNewCardForm((v) => !v);
            soundEngine.play("tick", muted);
          }}
          className="flex h-[142px] w-[142px] shrink-0 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/15 bg-[#1B1B26]/65 text-[#9A9AB2] transition-all hover:border-violet-400/50 hover:bg-[#21212F] hover:text-[#F4F4F8]"
        >
          <Plus className="h-5 w-5" />
          <span className="text-[12px] font-medium">Novo cartão</span>
        </button>
      </div>

      {/* Formulário expansível de novo cartão */}
      {showNewCardForm && (
        <form
          onSubmit={(e) => void handleCreateCard(e)}
          className="flex flex-col gap-3 rounded-2xl bg-[#1B1B26] p-4"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#F4F4F8]">
              <CreditCard className="h-4 w-4 text-violet-300" />
              Novo Cartão de Crédito
            </span>
            <button
              type="button"
              onClick={() => setShowNewCardForm(false)}
              aria-label="Fechar formulário de cartão"
              className="cursor-pointer rounded-full p-1 text-[#8E8EA6] hover:bg-white/[0.06] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nome do cartão (ex.: Nubank Roxo)"
              aria-label="Nome do cartão"
              className="rounded-xl bg-[#242432] px-3.5 py-2 text-[12.5px] text-[#F4F4F8] placeholder-[#6E6E86] outline-none focus:ring-2 focus:ring-violet-400/40"
            />
            <input
              type="text"
              value={holderName}
              onChange={(e) => setHolderName(e.target.value)}
              placeholder="Titular / Rótulo impresso"
              aria-label="Titular do cartão"
              className="rounded-xl bg-[#242432] px-3.5 py-2 text-[12.5px] text-[#F4F4F8] placeholder-[#6E6E86] outline-none focus:ring-2 focus:ring-violet-400/40"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <input
              type="number"
              step="0.01"
              min="1"
              value={creditLimit}
              onChange={(e) => setCreditLimit(e.target.value)}
              placeholder="Limite R$"
              aria-label="Limite do cartão"
              className="tabular-nums rounded-xl bg-[#242432] px-3 py-2 text-[12.5px] text-[#F4F4F8] placeholder-[#6E6E86] outline-none focus:ring-2 focus:ring-violet-400/40"
            />
            <input
              type="text"
              maxLength={4}
              value={last4}
              onChange={(e) => setLast4(e.target.value.replace(/\D/g, "").slice(0, 4))}
              placeholder="Final (4 díg.)"
              aria-label="Últimos 4 dígitos do cartão"
              className="tabular-nums rounded-xl bg-[#242432] px-3 py-2 text-[12.5px] text-[#F4F4F8] placeholder-[#6E6E86] outline-none focus:ring-2 focus:ring-violet-400/40"
            />
            <input
              type="number"
              min="1"
              max="31"
              value={closingDay}
              onChange={(e) => setClosingDay(e.target.value)}
              placeholder="Fecha dia"
              aria-label="Dia de fechamento da fatura"
              className="tabular-nums rounded-xl bg-[#242432] px-3 py-2 text-[12.5px] text-[#F4F4F8] placeholder-[#6E6E86] outline-none focus:ring-2 focus:ring-violet-400/40"
            />
            <input
              type="number"
              min="1"
              max="31"
              value={dueDay}
              onChange={(e) => setDueDay(e.target.value)}
              placeholder="Vence dia"
              aria-label="Dia de vencimento da fatura"
              className="tabular-nums rounded-xl bg-[#242432] px-3 py-2 text-[12.5px] text-[#F4F4F8] placeholder-[#6E6E86] outline-none focus:ring-2 focus:ring-violet-400/40"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Bandeira do cartão"
                value={brand}
                onChange={(e) => setBrand(e.target.value as CardBrand)}
                className="rounded-xl bg-[#242432] px-3 py-1.5 text-[12px] text-[#F4F4F8] outline-none"
              >
                {(Object.keys(CARD_BRAND_LABELS) as CardBrand[]).map((b) => (
                  <option key={b} value={b}>
                    {CARD_BRAND_LABELS[b]}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-1.5" role="group" aria-label="Visual do cartão">
                {CARD_THEMES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    title={CARD_THEME_META[t].label}
                    aria-label={CARD_THEME_META[t].label}
                    onClick={() => setTheme(t)}
                    className={`h-6 w-6 cursor-pointer rounded-full transition-transform ${
                      theme === t ? "scale-110 ring-2 ring-white" : "opacity-75 hover:opacity-100"
                    }`}
                    style={{ background: CARD_THEME_META[t].gradient }}
                  />
                ))}
              </div>

              <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11.5px] text-[#B4B4CA]">
                <input
                  type="checkbox"
                  checked={isBusiness}
                  onChange={(e) => setIsBusiness(e.target.checked)}
                  className="accent-violet-400"
                />
                <span>Cartão empresa</span>
              </label>
            </div>

            <LiquidGlassButton
              type="submit"
              variant="accent"
              disabled={busy}
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12px] font-semibold"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Salvar cartão</span>
            </LiquidGlassButton>
          </div>
        </form>
      )}

      {/* Próximas Faturas mês a mês (inspirado em ref-12) */}
      {activeCard && activeSummary && (
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[#8E8EA6]">
              Próximas faturas · {activeCard.holderName || activeCard.name}
            </p>
            <p className="tabular-nums text-[11px] text-[#84849C]">
              Usado: {formatBRL(activeSummary.usedLimit)} ({activeSummary.limitUsagePct}%)
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {activeSummary.upcomingInvoices.map((inv, idx) => {
              const isCurrent = idx === 0;
              return (
                <button
                  key={inv.monthKey}
                  type="button"
                  onClick={() => {
                    onChangeMonth(inv.monthKey);
                    soundEngine.play("tick", muted);
                  }}
                  className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl px-3 py-3 text-center transition-all ${
                    isCurrent
                      ? "bg-violet-500/14 ring-1 ring-violet-400/55"
                      : "bg-[#1C1C26] hover:bg-[#232331]"
                  }`}
                >
                  <span
                    className={`text-[11.5px] font-semibold ${
                      isCurrent ? "text-violet-200" : "text-[#B0B0C6]"
                    }`}
                  >
                    {inv.label}
                  </span>
                  <span className="tabular-nums mt-1.5 text-[13.5px] font-semibold text-[#F4F4F8]">
                    {formatBRL(inv.total)}
                  </span>
                  <span className="mt-0.5 text-[10px] text-[#84849C]">
                    {inv.itemsCount === 0
                      ? "Sem lançamentos"
                      : inv.isPaid
                        ? "Paga"
                        : `${inv.itemsCount} ${inv.itemsCount === 1 ? "item" : "itens"}`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Gaveta de detalhes da fatura selecionada */}
      {showInvoiceDrawer && activeCard && activeSummary && (
        <div className="flex flex-col gap-3 rounded-2xl bg-[#1B1B26] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Receipt className="h-4 w-4 text-violet-300" />
              <span className="text-[13px] font-semibold text-[#F4F4F8]">
                Fatura de {formatMonthTitle(monthKey)} · {activeCard.name}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {activeSummary.currentPendingTotal > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handlePayInvoice()}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-emerald-500/18 px-3 py-1 text-[11px] font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/28 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Marcar fatura paga</span>
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDeleteCard(activeCard)}
                aria-label={`Excluir cartão ${activeCard.name}`}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-rose-500/12 px-2.5 py-1 text-[11px] font-medium text-rose-300 hover:bg-rose-500/22"
              >
                <Trash2 className="h-3 w-3" />
                <span>Excluir cartão</span>
              </button>
            </div>
          </div>

          <form
            onSubmit={(e) => void handleQuickCardExpense(e)}
            className="grid grid-cols-1 gap-2 sm:grid-cols-12"
          >
            <input
              type="text"
              value={purchaseDesc}
              onChange={(e) => setPurchaseDesc(e.target.value)}
              placeholder={`Lançar compra no ${activeCard.name}...`}
              aria-label="Descrição da compra no cartão"
              className="rounded-xl bg-[#242432] px-3 py-2 text-[12px] text-[#F4F4F8] placeholder-[#6E6E86] outline-none sm:col-span-5"
            />
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={purchaseAmount}
              onChange={(e) => setPurchaseAmount(e.target.value)}
              placeholder="Valor R$"
              aria-label="Valor da compra no cartão"
              className="tabular-nums rounded-xl bg-[#242432] px-3 py-2 text-[12px] text-[#F4F4F8] placeholder-[#6E6E86] outline-none sm:col-span-2"
            />
            <select
              aria-label="Categoria da compra no cartão"
              value={purchaseCat}
              onChange={(e) => setPurchaseCat(e.target.value)}
              className="rounded-xl bg-[#242432] px-2.5 py-2 text-[12px] text-[#F4F4F8] outline-none sm:col-span-3"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={busy}
              className="cursor-pointer rounded-xl bg-violet-500/22 px-3 py-2 text-[12px] font-semibold text-violet-200 transition-colors hover:bg-violet-500/32 disabled:opacity-50 sm:col-span-2"
            >
              + Lançar
            </button>
          </form>

          <div className="flex flex-col gap-1.5">
            {activeSummary.items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-[#15151E] px-3 py-2 text-[12px]"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-[#ECECF6]">{item.description}</p>
                  <p className="text-[10.5px] text-[#84849C]">
                    {item.category} · {formatShortBrDate(item.date)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[9.5px] font-semibold uppercase ${
                      item.status === "pending"
                        ? "bg-amber-500/18 text-amber-200"
                        : "bg-emerald-500/16 text-emerald-200"
                    }`}
                  >
                    {item.status === "pending" ? "A pagar" : "Pago"}
                  </span>
                  <span className="tabular-nums font-semibold text-rose-300">
                    - {formatBRL(item.amount)}
                  </span>
                </div>
              </div>
            ))}
            {activeSummary.items.length === 0 && (
              <p className="py-3 text-center text-[12px] text-[#808098]">
                Nenhuma compra lançada nesta fatura ainda.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
