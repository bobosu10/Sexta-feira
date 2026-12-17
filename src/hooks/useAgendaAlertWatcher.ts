import { useCallback, useEffect, useRef } from "react";
import { listAgendaEvents, markAgendaOccurrenceReminded } from "@/lib/agendaDb";
import {
  findDueAgendaAlerts,
  formatTimeHHMM,
  type AgendaAlertPayload,
  type AgendaEvent,
} from "@/lib/agendaUtils";
import { soundEngine } from "@/lib/soundEngine";
import {
  onAgendaAlert,
  onAgendaChanged,
  sendDesktopNotification,
} from "@/lib/tauriBridge";
import { useAgendaAlertStore } from "@/stores/agendaAlertStore";
import { useAssistantStore } from "@/stores/assistantStore";

/**
 * Monitor leve de lembretes agendados (roda na Ilha Dinamica 24/7).
 * Recarrega eventos apenas ao iniciar ou quando recebe `agenda:changed`
 * e verifica ocorrencias em memoria a cada 20s (custo minimo de CPU/RAM).
 */
export function useAgendaAlertWatcher() {
  const eventsRef = useRef<AgendaEvent[]>([]);
  const setActiveAlert = useAgendaAlertStore((s) => s.setActiveAlert);
  const setMascotState = useAssistantStore((s) => s.setMascotState);

  const triggerAlert = useCallback(
    (alert: AgendaAlertPayload) => {
      const currentMuted = useAssistantStore.getState().muted;
      const startTimeText = formatTimeHHMM(new Date(alert.startAt));
      const timingLabel =
        alert.minutesUntilStart <= 0
          ? "agora"
          : `em ${alert.minutesUntilStart} min (${startTimeText})`;

      setActiveAlert(alert);
      setMascotState("alert", `Lembrete: ${alert.title} — ${timingLabel}`);
      soundEngine.play("alert", currentMuted);

      void sendDesktopNotification(
        `Lembrete · ${alert.title}`,
        `Agendado ${timingLabel}.`
      );
    },
    [setActiveAlert, setMascotState]
  );

  const checkDueNow = useCallback(async () => {
    const dueList = findDueAgendaAlerts(eventsRef.current, new Date());
    if (dueList.length === 0) return;

    // Dispara o primeiro alerta pendente e marca todos os vencidos para evitar spam
    const first = dueList[0];
    for (const item of dueList) {
      eventsRef.current = eventsRef.current.map((ev) =>
        ev.id === item.eventId ? { ...ev, lastRemindedOccurrence: item.occurrenceKey } : ev
      );
      try {
        await markAgendaOccurrenceReminded(item.eventId, item.occurrenceKey);
      } catch {
        // Mantem resiliente mesmo se o DB estiver momentaneamente ocupado
      }
    }
    triggerAlert(first);
  }, [triggerAlert]);

  const reloadEvents = useCallback(async () => {
    try {
      eventsRef.current = await listAgendaEvents();
      await checkDueNow();
    } catch {
      // Ignora erro transitorio de leitura
    }
  }, [checkDueNow]);

  useEffect(() => {
    // Adia a primeira consulta SQLite em 750ms para priorizar a abertura instantânea da Ilha
    const bootTimer = window.setTimeout(() => {
      void reloadEvents();
    }, 750);

    let unlistenChanged: (() => void) | null = null;
    let unlistenAlert: (() => void) | null = null;

    void onAgendaChanged(() => {
      void reloadEvents();
    }).then((fn) => {
      unlistenChanged = fn;
    });

    void onAgendaAlert((payload) => {
      triggerAlert(payload);
    }).then((fn) => {
      unlistenAlert = fn;
    });

    const handleStorage = (e: StorageEvent) => {
      if (e.key === "sexta_feira_agenda_v1") {
        void reloadEvents();
      }
    };
    window.addEventListener("storage", handleStorage);

    const intervalId = window.setInterval(() => {
      void checkDueNow();
    }, 20_000);

    return () => {
      window.clearTimeout(bootTimer);
      window.clearInterval(intervalId);
      window.removeEventListener("storage", handleStorage);
      if (unlistenChanged) unlistenChanged();
      if (unlistenAlert) unlistenAlert();
    };
  }, [checkDueNow, reloadEvents, triggerAlert]);
}
