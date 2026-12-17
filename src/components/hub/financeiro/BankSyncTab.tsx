import { useEffect, useRef, useState } from "react";
import {
  Building2,
  CheckCircle2,
  FileSpreadsheet,
  Link2,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
} from "lucide-react";
import { LiquidGlassButton } from "@/components/ui/LiquidGlassButton";
import {
  DEFAULT_OPEN_FINANCE_CONFIG,
  importParsedBankStatement,
  loadOpenFinanceConfig,
  parseBankStatementText,
  saveOpenFinanceConfig,
  syncOpenFinanceNow,
  testOpenFinanceConnection,
  type OpenFinanceConfig,
  type OpenFinanceProvider,
  type ParsedBankStatement,
} from "@/lib/financeBankSync";
import { deleteFinanceBankAccount, saveFinanceBankAccount } from "@/lib/financeDb";
import {
  calculateSyncedBankBalance,
  formatBRL,
  formatShortBrDate,
  type FinanceBankAccount,
  type FinanceCard,
} from "@/lib/financeUtils";
import { soundEngine } from "@/lib/soundEngine";
import { useAssistantStore } from "@/stores/assistantStore";

interface BankSyncTabProps {
  bankAccounts: FinanceBankAccount[];
  cards: FinanceCard[];
  onChanged: () => Promise<void>;
}

const BANK_HINTS = ["Nubank", "Banco Inter", "Itaú", "Bradesco", "Banco do Brasil", "Santander"];

export function BankSyncTab({ bankAccounts, cards, onChanged }: BankSyncTabProps) {
  const muted = useAssistantStore((s) => s.muted);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Importação OFX/CSV
  const [rawText, setRawText] = useState("");
  const [fileName, setFileName] = useState("");
  const [institutionOverride, setInstitutionOverride] = useState("");
  const [targetCardId, setTargetCardId] = useState<string>("");
  const [preview, setPreview] = useState<ParsedBankStatement | null>(null);

  // Open Finance Brasil (Pluggy / Belvo)
  const [ofConfig, setOfConfig] = useState<OpenFinanceConfig>(DEFAULT_OPEN_FINANCE_CONFIG);
  const [testingOf, setTestingOf] = useState(false);
  const [syncingOf, setSyncingOf] = useState(false);

  // Conta manual
  const [showManualAccount, setShowManualAccount] = useState(false);
  const [manualBank, setManualBank] = useState("");
  const [manualAccountName, setManualAccountName] = useState("Conta Corrente");
  const [manualBalance, setManualBalance] = useState("");

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    void loadOpenFinanceConfig().then((cfg) => setOfConfig(cfg));
  }, []);

  const totalSyncedBalance = calculateSyncedBankBalance(bankAccounts);

  const handleParseText = (text: string, name = "") => {
    setRawText(text);
    setFileName(name);
    if (!text.trim()) {
      setPreview(null);
      return;
    }
    const parsed = parseBankStatementText(text, name);
    setPreview(parsed);
    if (!institutionOverride) {
      setInstitutionOverride(parsed.institutionName);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      setInstitutionOverride("");
      handleParseText(content, file.name);
      soundEngine.play("tick", muted);
    } catch {
      setFeedback({ kind: "error", text: "Não foi possível ler o arquivo selecionado." });
    }
  };

  const handleConfirmImport = async () => {
    if (!preview || preview.transactions.length === 0) {
      setFeedback({
        kind: "error",
        text: "Nenhum lançamento válido encontrado no arquivo OFX/CSV.",
      });
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      const res = await importParsedBankStatement(preview, {
        institutionOverride,
        cardId: targetCardId || null,
      });
      setRawText("");
      setFileName("");
      setPreview(null);
      setInstitutionOverride("");
      await onChanged();
      soundEngine.play("success", muted);
      setFeedback({
        kind: "ok",
        text: `Importação ${res.format.toUpperCase()} (${res.institutionName}) concluída: ${res.importedCount} novo(s) lançamento(s)${
          res.skippedDuplicates > 0
            ? ` · ${res.skippedDuplicates} duplicado(s) ignorado(s)`
            : ""
        }.`,
      });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao importar extrato bancário.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveOfConfig = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      await saveOpenFinanceConfig(ofConfig);
      soundEngine.play("success", muted);
      setFeedback({
        kind: "ok",
        text: "Configuração do Open Finance salva localmente neste PC.",
      });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao salvar configuração Open Finance.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleTestOf = async () => {
    setTestingOf(true);
    setFeedback(null);
    try {
      await saveOpenFinanceConfig(ofConfig);
      const res = await testOpenFinanceConnection(ofConfig);
      soundEngine.play(res.ok ? "success" : "alert", muted);
      setFeedback({ kind: res.ok ? "ok" : "error", text: res.message });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Falha ao testar Open Finance.",
      });
    } finally {
      setTestingOf(false);
    }
  };

  const handleSyncOf = async () => {
    setSyncingOf(true);
    setFeedback(null);
    try {
      await saveOpenFinanceConfig(ofConfig);
      const res = await syncOpenFinanceNow(ofConfig);
      if (res.ok) {
        const refreshed = await loadOpenFinanceConfig();
        setOfConfig(refreshed);
        await onChanged();
      }
      soundEngine.play(res.ok ? "success" : "alert", muted);
      setFeedback({ kind: res.ok ? "ok" : "error", text: res.message });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Falha ao sincronizar contas.",
      });
    } finally {
      setSyncingOf(false);
    }
  };

  const handleAddManualAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const bal = Number.parseFloat(manualBalance.replace(",", ".")) || 0;
      const saved = await saveFinanceBankAccount({
        provider: "manual_import",
        institutionName: manualBank,
        accountName: manualAccountName || "Conta Corrente",
        accountType: "checking",
        balance: bal,
      });
      setManualBank("");
      setManualBalance("");
      setShowManualAccount(false);
      await onChanged();
      soundEngine.play("success", muted);
      setFeedback({
        kind: "ok",
        text: `Conta "${saved.institutionName}" cadastrada com saldo ${formatBRL(saved.balance)}.`,
      });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao salvar conta bancária.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAccount = async (acc: FinanceBankAccount) => {
    setBusy(true);
    try {
      await deleteFinanceBankAccount(acc.id);
      await onChanged();
      soundEngine.play("close", muted);
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao remover conta bancária.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {feedback && (
        <div
          role="status"
          className={`rounded-2xl px-4 py-3 text-[12.5px] ${
            feedback.kind === "ok"
              ? "bg-emerald-500/12 text-emerald-200"
              : "bg-rose-500/12 text-rose-200"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Contas Bancárias Conectadas / Importadas */}
      <section className="flex flex-col gap-4 rounded-3xl bg-[#15151E] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-[16px] font-semibold tracking-[-0.02em] text-[#F4F4F8]">
              <Building2 className="h-4.5 w-4.5 text-sky-300" />
              <span>Contas Bancárias & Saldos ({bankAccounts.length})</span>
            </h3>
            <p className="mt-0.5 text-[12px] text-[#8888A0]">
              Saldo consolidado em contas sincronizadas:{" "}
              <strong className="tabular-nums text-[#F4F4F8]">
                {formatBRL(totalSyncedBalance)}
              </strong>
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowManualAccount((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#222230] px-3.5 py-1.5 text-[12px] font-medium text-[#E0E0F0] transition-colors hover:bg-[#2B2B3D]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Adicionar conta</span>
          </button>
        </div>

        {showManualAccount && (
          <form
            onSubmit={(e) => void handleAddManualAccount(e)}
            className="grid grid-cols-1 gap-2.5 rounded-2xl bg-[#1C1C26] p-4 sm:grid-cols-12"
          >
            <input
              type="text"
              value={manualBank}
              onChange={(e) => setManualBank(e.target.value)}
              placeholder="Banco (ex.: Nubank, Inter, Itaú)"
              aria-label="Instituição bancária"
              className="rounded-xl bg-[#242432] px-3.5 py-2 text-[12.5px] text-[#F4F4F8] placeholder-[#6E6E86] outline-none sm:col-span-4"
            />
            <input
              type="text"
              value={manualAccountName}
              onChange={(e) => setManualAccountName(e.target.value)}
              placeholder="Nome da conta"
              aria-label="Nome da conta bancária"
              className="rounded-xl bg-[#242432] px-3.5 py-2 text-[12.5px] text-[#F4F4F8] placeholder-[#6E6E86] outline-none sm:col-span-3"
            />
            <input
              type="number"
              step="0.01"
              value={manualBalance}
              onChange={(e) => setManualBalance(e.target.value)}
              placeholder="Saldo atual R$"
              aria-label="Saldo atual da conta"
              className="tabular-nums rounded-xl bg-[#242432] px-3.5 py-2 text-[12.5px] text-[#F4F4F8] placeholder-[#6E6E86] outline-none sm:col-span-3"
            />
            <button
              type="submit"
              disabled={busy}
              className="cursor-pointer rounded-xl bg-sky-500/22 px-3 py-2 text-[12px] font-semibold text-sky-200 hover:bg-sky-500/32 sm:col-span-2"
            >
              Salvar
            </button>
          </form>
        )}

        {bankAccounts.length > 0 ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {bankAccounts.map((acc) => (
              <div
                key={acc.id}
                className="flex items-center justify-between gap-3 rounded-2xl bg-[#1C1C26] p-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-[13.5px] font-semibold text-[#F4F4F8]">
                      {acc.institutionName}
                    </p>
                    <span className="rounded-full bg-sky-500/14 px-2 py-0.5 text-[9.5px] font-semibold uppercase text-sky-300">
                      {acc.provider === "manual_import"
                        ? "Extrato"
                        : acc.provider === "pluggy"
                          ? "Pluggy"
                          : "Belvo"}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11.5px] text-[#8E8EA6]">
                    {acc.accountName}
                  </p>
                  <p className="tabular-nums mt-2 text-[16px] font-semibold text-emerald-300">
                    {formatBRL(acc.balance)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void handleDeleteAccount(acc)}
                  aria-label={`Remover conta ${acc.institutionName}`}
                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#787890] hover:bg-rose-500/16 hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-2xl bg-[#1A1A24] py-6 text-center text-[12px] text-[#84849C]">
            Importe um extrato OFX/CSV abaixo ou conecte via Open Finance Brasil para acompanhar
            seus saldos automaticamente.
          </p>
        )}
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Coluna esquerda: Importação OFX / CSV (100% offline-first) */}
        <section className="flex flex-col gap-4 rounded-3xl bg-[#15151E] p-6 lg:col-span-7">
          <div>
            <h3 className="flex items-center gap-2 text-[15.5px] font-semibold tracking-[-0.02em] text-[#F4F4F8]">
              <FileSpreadsheet className="h-4.5 w-4.5 text-emerald-300" />
              <span>Importação Offline de Extrato (OFX / CSV)</span>
            </h3>
            <p className="mt-0.5 text-[12px] text-[#8888A0]">
              Funciona 100% local no seu PC com deduplicação inteligente e categorização automática.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {BANK_HINTS.map((bank) => (
              <span
                key={bank}
                className="rounded-full bg-[#1E1E29] px-2.5 py-1 text-[10.5px] text-[#9A9AB2]"
              >
                {bank}
              </span>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept=".ofx,.qfx,.csv,.txt"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
              aria-label="Selecionar arquivo OFX ou CSV"
            />
            <LiquidGlassButton
              variant="emerald"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-9 items-center gap-2 rounded-full px-4 text-[12px] font-semibold"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Selecionar arquivo OFX / CSV</span>
            </LiquidGlassButton>

            {fileName && (
              <span className="truncate text-[12px] text-emerald-300">{fileName}</span>
            )}
          </div>

          <textarea
            rows={4}
            value={rawText}
            onChange={(e) => handleParseText(e.target.value, fileName)}
            aria-label="Conteúdo do extrato OFX ou CSV"
            placeholder="Ou cole aqui o conteúdo do seu arquivo .OFX ou .CSV (ex.: Data;Descrição;Valor)..."
            className="w-full rounded-2xl bg-[#1E1E29] p-3.5 font-mono text-[11.5px] text-[#E8E8F4] placeholder-[#68687F] outline-none focus:ring-2 focus:ring-emerald-400/35"
          />

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <input
              type="text"
              value={institutionOverride}
              onChange={(e) => setInstitutionOverride(e.target.value)}
              placeholder="Banco / Instituição (auto-detectado)"
              aria-label="Nome do banco para importação"
              className="rounded-2xl bg-[#1E1E29] px-3.5 py-2 text-[12px] text-[#F4F4F8] placeholder-[#6E6E86] outline-none"
            />
            <select
              aria-label="Vincular importação a um cartão"
              value={targetCardId}
              onChange={(e) => setTargetCardId(e.target.value)}
              className="rounded-2xl bg-[#1E1E29] px-3.5 py-2 text-[12px] text-[#F4F4F8] outline-none"
            >
              <option value="">Conta corrente / Débito (sem cartão)</option>
              {cards.map((c) => (
                <option key={c.id} value={c.id}>
                  Fatura do cartão: {c.name}
                </option>
              ))}
            </select>
          </div>

          {preview && (
            <div className="flex flex-col gap-3 rounded-2xl bg-[#1B1B26] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[12px] text-[#D8D8E8]">
                  <strong>{preview.transactions.length}</strong> lançamento(s) detectado(s) (
                  {preview.format.toUpperCase()} · {institutionOverride || preview.institutionName})
                  {preview.detectedBalance !== null && (
                    <span className="ml-2 text-emerald-300">
                      · Saldo detectado: {formatBRL(preview.detectedBalance)}
                    </span>
                  )}
                </div>

                <LiquidGlassButton
                  variant="accent"
                  disabled={busy || preview.transactions.length === 0}
                  onClick={() => void handleConfirmImport()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full px-4 text-[11.5px] font-semibold"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Importar extrato</span>
                </LiquidGlassButton>
              </div>

              <div className="flex max-h-44 flex-col gap-1 overflow-y-auto pr-1">
                {preview.transactions.slice(0, 12).map((tx) => (
                  <div
                    key={tx.externalHash}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[#15151E] px-3 py-1.5 text-[11.5px]"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#ECECF6]">{tx.description}</p>
                      <p className="text-[10px] text-[#84849C]">
                        {tx.category} · {formatShortBrDate(tx.date)}
                      </p>
                    </div>
                    <span
                      className={`tabular-nums shrink-0 font-semibold ${
                        tx.kind === "income" ? "text-emerald-300" : "text-rose-300"
                      }`}
                    >
                      {tx.kind === "income" ? "+" : "-"} {formatBRL(tx.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Coluna direita: Conector Open Finance Brasil (Pluggy / Belvo) */}
        <section className="flex flex-col gap-4 rounded-3xl bg-[#15151E] p-6 lg:col-span-5">
          <div>
            <h3 className="flex items-center gap-2 text-[15.5px] font-semibold tracking-[-0.02em] text-[#F4F4F8]">
              <Link2 className="h-4.5 w-4.5 text-violet-300" />
              <span>Open Finance Brasil</span>
            </h3>
            <p className="mt-0.5 text-[12px] text-[#8888A0]">
              Conecte Pluggy ou Belvo para sincronizar saldos, contas correntes e faturas. Suas
              credenciais ficam armazenadas apenas localmente neste PC.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1.5 rounded-full bg-[#1E1E29] p-1">
            {(["pluggy", "belvo"] as OpenFinanceProvider[]).map((prov) => (
              <button
                key={prov}
                type="button"
                onClick={() => setOfConfig((prev) => ({ ...prev, provider: prov }))}
                className={`cursor-pointer rounded-full px-3 py-1.5 text-[12px] font-semibold capitalize transition-colors ${
                  ofConfig.provider === prov
                    ? "bg-violet-500/25 text-violet-200"
                    : "text-[#8E8EA6] hover:text-white"
                }`}
              >
                {prov === "pluggy" ? "Pluggy (BR)" : "Belvo (BR)"}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2.5">
            <input
              type="text"
              value={ofConfig.clientId}
              onChange={(e) => setOfConfig((p) => ({ ...p, clientId: e.target.value }))}
              placeholder={ofConfig.provider === "pluggy" ? "Pluggy Client ID" : "Belvo Secret ID"}
              aria-label="Open Finance Client ID"
              className="rounded-2xl bg-[#1E1E29] px-3.5 py-2.5 text-[12.5px] text-[#F4F4F8] placeholder-[#68687F] outline-none focus:ring-2 focus:ring-violet-400/40"
            />
            <input
              type="password"
              value={ofConfig.clientSecret}
              onChange={(e) => setOfConfig((p) => ({ ...p, clientSecret: e.target.value }))}
              placeholder={
                ofConfig.provider === "pluggy" ? "Pluggy Client Secret" : "Belvo Secret Password"
              }
              aria-label="Open Finance Client Secret"
              className="rounded-2xl bg-[#1E1E29] px-3.5 py-2.5 text-[12.5px] text-[#F4F4F8] placeholder-[#68687F] outline-none focus:ring-2 focus:ring-violet-400/40"
            />
            <input
              type="text"
              value={ofConfig.itemId}
              onChange={(e) => setOfConfig((p) => ({ ...p, itemId: e.target.value }))}
              placeholder={
                ofConfig.provider === "pluggy"
                  ? "Item ID da conexão bancária"
                  : "Link ID da conta Belvo"
              }
              aria-label="Open Finance Item ID ou Link ID"
              className="rounded-2xl bg-[#1E1E29] px-3.5 py-2.5 text-[12.5px] text-[#F4F4F8] placeholder-[#68687F] outline-none focus:ring-2 focus:ring-violet-400/40"
            />

            {ofConfig.provider === "belvo" && (
              <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] text-[#B4B4CA]">
                <input
                  type="checkbox"
                  checked={ofConfig.sandbox}
                  onChange={(e) => setOfConfig((p) => ({ ...p, sandbox: e.target.checked }))}
                  className="accent-violet-400"
                />
                <span>Usar ambiente Sandbox (testes)</span>
              </label>
            )}
          </div>

          <div className="flex items-center gap-2 rounded-2xl bg-[#1C1C26] px-3.5 py-2.5 text-[11px] text-[#9898B0]">
            <Lock className="h-3.5 w-3.5 shrink-0 text-violet-300" />
            <span>
              Offline-first: nenhum dado bancário passa por servidores da Sexta-Feira.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy || testingOf}
              onClick={() => void handleSaveOfConfig()}
              className="cursor-pointer rounded-full bg-[#222230] px-3.5 py-2 text-[12px] font-medium text-[#E0E0F0] transition-colors hover:bg-[#2B2B3D] disabled:opacity-50"
            >
              Salvar
            </button>
            <button
              type="button"
              disabled={testingOf || syncingOf}
              onClick={() => void handleTestOf()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-sky-500/18 px-3.5 py-2 text-[12px] font-semibold text-sky-200 transition-colors hover:bg-sky-500/28 disabled:opacity-50"
            >
              {testingOf && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Testar conexão</span>
            </button>
            <LiquidGlassButton
              variant="accent"
              disabled={syncingOf || testingOf}
              onClick={() => void handleSyncOf()}
              className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-[12px] font-semibold"
            >
              {syncingOf ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span>Sincronizar agora</span>
            </LiquidGlassButton>
          </div>

          {ofConfig.lastSyncedAt && (
            <p className="text-[11px] text-[#84849C]">
              Última sincronização:{" "}
              {new Date(ofConfig.lastSyncedAt).toLocaleString("pt-BR", {
                day: "2-digit",
                month: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
