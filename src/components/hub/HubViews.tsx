import {
  ArrowRight,
  Bell,
  Calendar as CalendarIcon,
  Cpu,
  Database,
  Dumbbell,
  Footprints,
  Keyboard,
  PiggyBank,
  Power,
  Sparkles,
  Target,
  TrendingUp,
  Volume2,
  VolumeX,
  Wallet,
} from "lucide-react";
import { MascotRenderer } from "@/components/mascot/MascotRenderer";
import type { DashboardCounts } from "@/lib/database";
import type { HubTabId } from "@/lib/tauriBridge";
import type { AssistantMode } from "@/stores/assistantStore";

interface SharedViewProps {
  counts: DashboardCounts;
  onNavigate: (tab: HubTabId) => void;
}

export function InicioView({
  counts,
  autostartEnabled,
  assistantMode,
  onNavigate,
}: SharedViewProps & {
  autostartEnabled: boolean;
  assistantMode: AssistantMode;
}) {
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";

  const cards = [
    {
      tab: "treinos" as HubTabId,
      label: "Treinos",
      value: counts.workoutPlans,
      unit: counts.workoutPlans === 1 ? "ficha criada" : "fichas criadas",
      sub: `${counts.workoutLogs} sessões registradas`,
      icon: Dumbbell,
      accent: "#10B981",
    },
    {
      tab: "agenda" as HubTabId,
      label: "Agenda",
      value: counts.agendaEvents,
      unit: counts.agendaEvents === 1 ? "evento ativo" : "eventos ativos",
      sub: "Lembretes integrados à Ilha",
      icon: CalendarIcon,
      accent: "#F59E0B",
    },
    {
      tab: "financeiro" as HubTabId,
      label: "Financeiro",
      value: counts.financeTransactions,
      unit: counts.financeTransactions === 1 ? "lançamento" : "lançamentos",
      sub: `${counts.financeInvestments} ativos · ${counts.financeGoals} metas`,
      icon: TrendingUp,
      accent: "#38BDF8",
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      {/* Banner de boas-vindas com o mascote */}
      <section className="relative overflow-hidden rounded-2xl border border-violet-500/25 bg-[#12121B] p-6">
        <div
          className="pointer-events-none absolute -top-16 right-12 h-44 w-72 rounded-full blur-3xl"
          style={{ background: "rgba(139, 92, 246, 0.22)" }}
        />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <MascotRenderer state="idle" size={68} />
            <div>
              <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-violet-300/90">
                Central Pessoal · Sexta-Feira
              </p>
              <h1 className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-[#F4F4F8]">
                {greeting}! Tudo pronto no seu espaço.
              </h1>
              <p className="mt-1 text-[13.5px] text-[#9898AD]">
                A Ilha Dinâmica continua leve no topo da tela. Ao fechar este Hub, a memória dele é
                liberada automaticamente.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate("configuracoes")}
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-4 py-2 text-[13px] font-medium text-[#E8E8F2] transition-colors duration-150 hover:bg-white/[0.1] active:scale-[0.98]"
          >
            <span>Ajustar sistema</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </section>

      {/* Resumo dos 3 pilares */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.tab}
              type="button"
              onClick={() => onNavigate(card.tab)}
              className="group flex flex-col justify-between rounded-2xl border border-white/[0.07] bg-[#111119] p-5 text-left transition-colors duration-150 hover:border-white/15 hover:bg-[#151520] active:scale-[0.99]"
            >
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-[#B8B8CC]">{card.label}</span>
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08]"
                  style={{ backgroundColor: `${card.accent}18`, color: card.accent }}
                >
                  <Icon className="h-4 w-4" />
                </div>
              </div>

              <div className="mt-5">
                <div className="flex items-baseline gap-2">
                  <span className="tabular-nums text-3xl font-semibold tracking-[-0.03em] text-[#F4F4F8]">
                    {card.value}
                  </span>
                  <span className="text-[12.5px] text-[#8A8AA2]">{card.unit}</span>
                </div>
                <p className="mt-1.5 text-[12px] text-[#75758D]">{card.sub}</p>
              </div>
            </button>
          );
        })}
      </section>

      {/* Barra de status 24/7 */}
      <section className="grid grid-cols-1 gap-3 rounded-2xl border border-white/[0.07] bg-[#101018] p-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatusItem
          icon={Database}
          label="Banco SQLite"
          value={counts.engine === "sqlite" ? "Conectado (8 tabelas)" : "Modo Preview"}
          ok={counts.engine === "sqlite"}
        />
        <StatusItem
          icon={Power}
          label="Iniciar com Windows"
          value={autostartEnabled ? "Ativado" : "Desativado"}
          ok={autostartEnabled}
        />
        <StatusItem
          icon={assistantMode === "cloud-ai" ? Sparkles : Cpu}
          label="Modo Inteligência"
          value={assistantMode === "cloud-ai" ? "IA na Nuvem" : "Sem IA (Alexa)"}
          ok
        />
        <StatusItem icon={Keyboard} label="Atalho Global" value="Ctrl + Shift + Espaço" ok />
      </section>
    </div>
  );
}

function StatusItem({
  icon: Icon,
  label,
  value,
  ok,
}: {
  icon: typeof Database;
  label: string;
  value: string;
  ok: boolean;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl px-2 py-1.5">
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
          ok ? "bg-violet-500/15 text-violet-300" : "bg-white/[0.05] text-[#808098]"
        }`}
      >
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] text-[#7B7B93]">{label}</p>
        <p className="truncate text-[12.5px] font-medium text-[#E4E4F0]">{value}</p>
      </div>
    </div>
  );
}

export function TreinosPreviewView({ counts }: { counts: DashboardCounts }) {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.07] pb-4">
        <div>
          <h2 className="text-xl font-semibold tracking-[-0.025em] text-[#F4F4F8]">
            Treinos — Academia & Corrida
          </h2>
          <p className="mt-1 text-[13px] text-[#8E8EA6]">
            Tabelas SQLite prontas (`workout_plans`, `workout_exercises`, `workout_logs`). Editor
            interativo completo será construído na Etapa 5.
          </p>
        </div>
        <span className="tabular-nums rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[12px] font-medium text-emerald-300">
          {counts.workoutPlans} fichas · {counts.workoutLogs} registros
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-white/[0.07] bg-[#111119] p-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
            <Dumbbell className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-[16px] font-semibold text-[#F4F4F8]">
            Musculação & Fichas Customizadas
          </h3>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[#9292AA]">
            Monte fichas A/B/C ou Push/Pull/Legs com séries, repetições, carga em kg, progressão e
            cronômetro de descanso rodando direto na Ilha Dinâmica.
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.07] bg-[#111119] p-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300">
            <Footprints className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-[16px] font-semibold text-[#F4F4F8]">
            Corrida & Evolução de Pace
          </h3>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[#9292AA]">
            Planeje rodagens leves, intervalados/tiros e longões com cálculo automático de pace
            (min/km), volume semanal e gráficos de evolução.
          </p>
        </div>
      </div>
    </div>
  );
}

export function AgendaPreviewView({ counts }: { counts: DashboardCounts }) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const today = now.getDate();
  const monthLabel = now.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: Array<number | null> = [
    ...Array.from({ length: firstDayOfWeek }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.07] pb-4">
        <div>
          <h2 className="text-xl font-semibold tracking-[-0.025em] text-[#F4F4F8]">
            Agenda & Calendário
          </h2>
          <p className="mt-1 text-[13px] text-[#8E8EA6]">
            Tabela `agenda_events` pronta no SQLite. Cadastro completo, visões semanal/diária e
            alertas na Ilha entram na Etapa 6.
          </p>
        </div>
        <span className="tabular-nums rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[12px] font-medium text-amber-300">
          {counts.agendaEvents} compromissos salvos
        </span>
      </div>

      <div className="rounded-2xl border border-white/[0.07] bg-[#111119] p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-[15px] font-semibold capitalize text-[#F4F4F8]">{monthLabel}</h3>
          <span className="text-[12px] text-[#8A8AA2]">Hoje: dia {today}</span>
        </div>

        <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-medium text-[#76768E]">
          {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>

        <div className="mt-1 grid grid-cols-7 gap-2">
          {cells.map((day, idx) => {
            const isToday = day === today;
            return (
              <div
                key={idx}
                className={`tabular-nums flex h-12 items-center justify-center rounded-xl text-[13px] ${
                  day === null
                    ? "bg-transparent"
                    : isToday
                      ? "border border-violet-400/50 bg-violet-500/20 font-semibold text-violet-200"
                      : "border border-white/[0.04] bg-white/[0.02] text-[#C8C8D8]"
                }`}
              >
                {day ?? ""}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function FinanceiroPreviewView({ counts }: { counts: DashboardCounts }) {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.07] pb-4">
        <div>
          <h2 className="text-xl font-semibold tracking-[-0.025em] text-[#F4F4F8]">
            Investimentos & Financeiro
          </h2>
          <p className="mt-1 text-[13px] text-[#8E8EA6]">
            Tabelas SQLite prontas (`finance_transactions`, `finance_investments`, `finance_goals`).
            Fluxo de caixa, carteira e gráficos entram na Etapa 7.
          </p>
        </div>
        <span className="tabular-nums rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-[12px] font-medium text-sky-300">
          {counts.financeTransactions} lançamentos · {counts.financeInvestments} ativos
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          {
            icon: Wallet,
            title: "Fluxo de Caixa Mensal",
            desc: "Receitas, despesas fixas e variáveis, categorias customizadas e orçamento.",
            color: "text-emerald-300 bg-emerald-500/15",
          },
          {
            icon: PiggyBank,
            title: "Carteira de Investimentos",
            desc: "Renda Fixa, Ações, FIIs, ETFs e Cripto com preço médio e alocação visual.",
            color: "text-sky-300 bg-sky-500/15",
          },
          {
            icon: Target,
            title: "Metas Patrimoniais",
            desc: "Acompanhamento de objetivos com progresso e projeção mensal.",
            color: "text-violet-300 bg-violet-500/15",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="rounded-2xl border border-white/[0.07] bg-[#111119] p-5"
            >
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.color}`}>
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-[15px] font-semibold text-[#F4F4F8]">{item.title}</h3>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#8E8EA6]">{item.desc}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface ConfiguracoesViewProps {
  counts: DashboardCounts;
  autostartEnabled: boolean;
  autostartBusy: boolean;
  autostartFeedback: string | null;
  muted: boolean;
  assistantMode: AssistantMode;
  notificationFeedback: string | null;
  onToggleAutostart: () => void;
  onToggleMuted: () => void;
  onChangeMode: (mode: AssistantMode) => void;
  onTestNotification: () => void;
}

export function ConfiguracoesView({
  counts,
  autostartEnabled,
  autostartBusy,
  autostartFeedback,
  muted,
  assistantMode,
  notificationFeedback,
  onToggleAutostart,
  onToggleMuted,
  onChangeMode,
  onTestNotification,
}: ConfiguracoesViewProps) {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      <div className="border-b border-white/[0.07] pb-4">
        <h2 className="text-xl font-semibold tracking-[-0.025em] text-[#F4F4F8]">
          Configurações do Sistema
        </h2>
        <p className="mt-1 text-[13px] text-[#8E8EA6]">
          Preferências salvas localmente no SQLite e sincronizadas em tempo real com a Ilha Dinâmica.
        </p>
      </div>

      {/* Sistema e Windows */}
      <section className="flex flex-col divide-y divide-white/[0.06] rounded-2xl border border-white/[0.07] bg-[#111119]">
        <div className="flex items-center justify-between gap-4 p-5">
          <div className="flex items-start gap-3.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
              <Power className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[14px] font-medium text-[#F4F4F8]">Iniciar com o Windows</p>
              <p className="mt-0.5 text-[12.5px] text-[#8888A0]">
                {autostartFeedback ??
                  "Mantém a Ilha Dinâmica leve no topo da tela e na bandeja do sistema desde o boot."}
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={autostartEnabled}
            disabled={autostartBusy}
            onClick={onToggleAutostart}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-150 disabled:opacity-50 ${
              autostartEnabled ? "bg-violet-500" : "bg-white/15"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full bg-white transition-transform duration-150 ${
                autostartEnabled ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 p-5">
          <div className="flex items-start gap-3.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300">
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </div>
            <div>
              <p className="text-[14px] font-medium text-[#F4F4F8]">Efeitos sonoros da Ilha</p>
              <p className="mt-0.5 text-[12.5px] text-[#8888A0]">
                Micro-sons sutis ao abrir, recolher, alternar estados e receber lembretes.
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={!muted}
            onClick={onToggleMuted}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-150 ${
              !muted ? "bg-violet-500" : "bg-white/15"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full bg-white transition-transform duration-150 ${
                !muted ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="flex items-start gap-3.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300">
              <Bell className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[14px] font-medium text-[#F4F4F8]">Notificações nativas do Windows</p>
              <p className="mt-0.5 text-[12.5px] text-[#8888A0]">
                {notificationFeedback ?? "Envie uma notificação de teste para validar as permissões."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onTestNotification}
            className="rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-2 text-[12.5px] font-medium text-[#E8E8F2] transition-colors duration-150 hover:bg-white/[0.1] active:scale-95"
          >
            Testar notificação
          </button>
        </div>
      </section>

      {/* Modo de Inteligencia Hibrida */}
      <section className="rounded-2xl border border-white/[0.07] bg-[#111119] p-5">
        <p className="text-[14px] font-medium text-[#F4F4F8]">Modo padrão de Inteligência</p>
        <p className="mt-0.5 text-[12.5px] text-[#8888A0]">
          Escolha se o Sexta-Feira opera sem chave de API (estilo Alexa) ou com IA na nuvem
          (seleção de modelo e nível de pensamento na Etapa 8).
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => onChangeMode("no-ai")}
            className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors duration-150 ${
              assistantMode === "no-ai"
                ? "border-sky-400/50 bg-sky-500/10"
                : "border-white/[0.07] bg-white/[0.02] hover:bg-white/[0.05]"
            }`}
          >
            <Cpu className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
            <div>
              <p className="text-[13.5px] font-medium text-[#F4F4F8]">Sem IA (Estilo Alexa)</p>
              <p className="mt-0.5 text-[12px] text-[#8C8CA4]">
                Gratuito e instantâneo: clima, hora, timers, cálculos e comandos locais.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onChangeMode("cloud-ai")}
            className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors duration-150 ${
              assistantMode === "cloud-ai"
                ? "border-violet-400/50 bg-violet-500/12"
                : "border-white/[0.07] bg-white/[0.02] hover:bg-white/[0.05]"
            }`}
          >
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-violet-300" />
            <div>
              <p className="text-[13.5px] font-medium text-[#F4F4F8]">IA na Nuvem (Antigravity)</p>
              <p className="mt-0.5 text-[12px] text-[#8C8CA4]">
                Escolha provedor, modelo e nível de pensamento integrado aos seus módulos.
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* Banco local */}
      <section className="flex items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-[#101018] px-5 py-4">
        <div className="flex items-center gap-3">
          <Database className="h-4 w-4 text-emerald-400" />
          <div>
            <p className="text-[13px] font-medium text-[#E8E8F2]">
              Armazenamento SQLite (`sqlite:sexta_feira.db`)
            </p>
            <p className="text-[12px] text-[#7D7D95]">
              {counts.engine === "sqlite"
                ? "Banco inicializado com 8 tabelas e migração v1 aplicada com sucesso."
                : "Executando fora do Tauri (modo preview no navegador)."}
            </p>
          </div>
        </div>
        <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
          Offline-first
        </span>
      </section>
    </div>
  );
}
