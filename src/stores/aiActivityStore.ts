import { create } from "zustand";
import { getSetting, setSetting } from "@/lib/database";

export type AiStepStatus = "running" | "done" | "waiting" | "denied" | "error";

export interface AiActivityStep {
  id: string;
  label: string;
  detail?: string;
  status: AiStepStatus;
  timestampMs: number;
}

export type PermissionDecision = "allow" | "deny" | "always";

export interface PendingAiPermission {
  id: string;
  toolName: string;
  title: string;
  commandPreview: string;
  providerLabel: string;
  createdAtMs: number;
}

export const ALWAYS_ALLOWED_STORAGE_KEY = "ai_always_allowed_tools";

export const MUTATING_TOOL_NAMES: ReadonlySet<string> = new Set([
  "schedule_agenda_event",
  "register_finance_transaction",
  "register_investment_contribution",
  "contribute_finance_goal",
  "create_workout_plan",
  "start_island_timer",
  "control_spotify",
  "send_whatsapp_message",
  "send_email",
  "set_user_location",
]);

export function doesToolRequirePermission(
  toolName: string,
  args: Record<string, unknown>
): boolean {
  if (!MUTATING_TOOL_NAMES.has(toolName)) return false;
  if (toolName === "control_spotify") {
    const action = String(args.action ?? "status").trim().toLowerCase();
    return action !== "status";
  }
  return true;
}

export function formatToolPermissionPreview(
  toolName: string,
  args: Record<string, unknown>
): { title: string; commandPreview: string } {
  switch (toolName) {
    case "schedule_agenda_event": {
      const title = String(args.title ?? "Compromisso").trim();
      const time = String(args.time ?? "09:00").trim();
      return {
        title: "Agendar na Agenda",
        commandPreview: `agenda.add "${title}" (${time})`,
      };
    }
    case "register_finance_transaction": {
      const kind = args.kind === "income" ? "receita" : "despesa";
      const amount = Number(args.amount || 0).toFixed(2);
      const desc = String(args.description ?? "Lançamento").trim();
      return {
        title: "Registrar no Financeiro",
        commandPreview: `finance.${kind} R$ ${amount} · ${desc}`,
      };
    }
    case "register_investment_contribution": {
      const sym = String(args.symbol ?? "ATIVO").toUpperCase();
      const qty = Number(args.quantity || 0);
      return {
        title: "Registrar aporte",
        commandPreview: `invest.buy ${sym} × ${qty}`,
      };
    }
    case "contribute_finance_goal": {
      const title = String(args.goal_title ?? "Meta").trim();
      const amount = Number(args.amount || 0).toFixed(2);
      return {
        title: "Aportar em meta pessoal",
        commandPreview: `goal.deposit "${title}" + R$ ${amount}`,
      };
    }
    case "get_finance_overview": {
      const focus = String(args.focus ?? "all").trim();
      return {
        title: "Consultar panorama financeiro",
        commandPreview: `finance.overview(${focus})`,
      };
    }
    case "set_user_location": {
      const loc = String(args.location ?? "Região").trim();
      return {
        title: "Atualizar localização do clima",
        commandPreview: `weather.setLocation "${loc}"`,
      };
    }
    case "create_workout_plan": {
      const name = String(args.name ?? "Ficha").trim();
      return {
        title: "Criar ficha de treino",
        commandPreview: `workout.create "${name}"`,
      };
    }
    case "start_island_timer": {
      const mode = args.mode === "stopwatch" ? "stopwatch" : "rest";
      const sec = Number(args.seconds || 60);
      return {
        title: "Iniciar timer na Ilha",
        commandPreview: mode === "stopwatch" ? "timer.stopwatch" : `timer.rest ${sec}s`,
      };
    }
    case "control_spotify": {
      const action = String(args.action ?? "toggle");
      const extra = args.query ? ` "${String(args.query)}"` : args.volume != null ? ` ${args.volume}%` : "";
      return {
        title: "Controlar Spotify",
        commandPreview: `spotify.${action}${extra}`,
      };
    }
    case "send_whatsapp_message": {
      const recipient = String(args.recipient ?? "").trim() || "contato";
      const msg = String(args.message ?? "").trim().slice(0, 48);
      return {
        title: "Enviar WhatsApp",
        commandPreview: `whatsapp.send "${recipient}" · "${msg}"`,
      };
    }
    case "send_email": {
      const to = String(args.to ?? "").trim() || "destinatário";
      const subject = String(args.subject ?? "").trim().slice(0, 48);
      return {
        title: "Enviar E-mail",
        commandPreview: `email.send "${to}" · "${subject}"`,
      };
    }
    default:
      return {
        title: toolName,
        commandPreview: `${toolName}(...)`,
      };
  }
}

let activePermissionResolver: ((decision: PermissionDecision) => void) | null = null;
let stepCounter = 0;

function nextId(prefix: string): string {
  stepCounter += 1;
  return `${prefix}_${Date.now()}_${stepCounter}`;
}

interface AiActivityStoreState {
  isRunning: boolean;
  activePrompt: string | null;
  steps: AiActivityStep[];
  alwaysAllowedTools: string[];
  pendingPermission: PendingAiPermission | null;
  permissionGateEnabled: boolean;
  setPermissionGateEnabled: (enabled: boolean) => void;
  hydratePermissions: () => Promise<void>;
  beginTask: (prompt: string, providerLabel: string) => void;
  addStep: (label: string, status?: AiStepStatus, detail?: string) => string;
  updateStep: (id: string, status: AiStepStatus, detail?: string) => void;
  finishTask: (finalNote?: string, isError?: boolean) => void;
  requestToolPermission: (payload: {
    toolName: string;
    title: string;
    commandPreview: string;
    providerLabel: string;
  }) => Promise<PermissionDecision>;
  resolvePendingPermission: (decision: PermissionDecision) => void;
  revokeAlwaysTool: (toolName: string) => Promise<void>;
  resetActivity: () => void;
}

export const useAiActivityStore = create<AiActivityStoreState>((set, get) => ({
  isRunning: false,
  activePrompt: null,
  steps: [],
  alwaysAllowedTools: [],
  pendingPermission: null,
  permissionGateEnabled: false,

  setPermissionGateEnabled: (enabled) => set({ permissionGateEnabled: enabled }),

  hydratePermissions: async () => {
    try {
      const raw = await getSetting(ALWAYS_ALLOWED_STORAGE_KEY, "[]");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const clean = parsed.filter((x): x is string => typeof x === "string" && x.trim().length > 0);
        set({ alwaysAllowedTools: Array.from(new Set(clean)) });
      }
    } catch {
      set({ alwaysAllowedTools: [] });
    }
  },

  beginTask: (prompt, providerLabel) => {
    const firstStep: AiActivityStep = {
      id: nextId("step"),
      label: `Analisando · ${providerLabel}`,
      detail: prompt,
      status: "running",
      timestampMs: Date.now(),
    };
    set({
      isRunning: true,
      activePrompt: prompt,
      steps: [firstStep],
    });
  },

  addStep: (label, status = "running", detail) => {
    const id = nextId("step");
    const step: AiActivityStep = {
      id,
      label,
      detail,
      status,
      timestampMs: Date.now(),
    };
    set((s) => ({
      steps: [...s.steps.slice(-7), step],
    }));
    return id;
  },

  updateStep: (id, status, detail) => {
    set((s) => ({
      steps: s.steps.map((step) =>
        step.id === id ? { ...step, status, ...(detail !== undefined ? { detail } : {}) } : step
      ),
    }));
  },

  finishTask: (finalNote, isError = false) => {
    set((s) => {
      const settled = s.steps.map((step) =>
        step.status === "running" ? { ...step, status: isError ? ("error" as const) : ("done" as const) } : step
      );
      if (finalNote) {
        settled.push({
          id: nextId("step"),
          label: isError ? "Falha" : "Concluído",
          detail: finalNote,
          status: isError ? "error" : "done",
          timestampMs: Date.now(),
        });
      }
      return {
        isRunning: false,
        steps: settled.slice(-8),
      };
    });
  },

  requestToolPermission: async ({ toolName, title, commandPreview, providerLabel }) => {
    const state = get();
    if (!state.permissionGateEnabled) {
      return "allow";
    }
    if (state.alwaysAllowedTools.includes(toolName)) {
      return "always";
    }

    // Se já houver outra permissão pendente, nega a anterior para não travar a fila
    if (activePermissionResolver) {
      activePermissionResolver("deny");
      activePermissionResolver = null;
    }

    const reqId = nextId("perm");
    const waitingStepId = get().addStep("Aguardando permissão", "waiting", commandPreview);

    return new Promise<PermissionDecision>((resolve) => {
      activePermissionResolver = (decision) => {
        get().updateStep(
          waitingStepId,
          decision === "deny" ? "denied" : "done",
          decision === "deny" ? `Negado · ${commandPreview}` : commandPreview
        );
        resolve(decision);
      };

      set({
        pendingPermission: {
          id: reqId,
          toolName,
          title,
          commandPreview,
          providerLabel,
          createdAtMs: Date.now(),
        },
      });
    });
  },

  resolvePendingPermission: (decision) => {
    const current = get().pendingPermission;
    if (!current) return;

    if (decision === "always") {
      const nextAlways = Array.from(new Set([...get().alwaysAllowedTools, current.toolName]));
      set({ alwaysAllowedTools: nextAlways, pendingPermission: null });
      void setSetting(ALWAYS_ALLOWED_STORAGE_KEY, JSON.stringify(nextAlways));
    } else {
      set({ pendingPermission: null });
    }

    const resolver = activePermissionResolver;
    activePermissionResolver = null;
    resolver?.(decision);
  },

  revokeAlwaysTool: async (toolName) => {
    const next = get().alwaysAllowedTools.filter((t) => t !== toolName);
    set({ alwaysAllowedTools: next });
    await setSetting(ALWAYS_ALLOWED_STORAGE_KEY, JSON.stringify(next));
  },

  resetActivity: () => {
    if (activePermissionResolver) {
      activePermissionResolver("deny");
      activePermissionResolver = null;
    }
    set({
      isRunning: false,
      activePrompt: null,
      steps: [],
      pendingPermission: null,
    });
  },
}));
