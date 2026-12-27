import { describe, expect, it } from "vitest";
import {
  addMinutesToTimeHHMM,
  buildEventInviteEmailContent,
  buildGmailInviteComposeUrl,
  computeDragSelectionRange,
  doesEventOccurOnDate,
  expandEventsForRange,
  findDueAgendaAlerts,
  formatTimeHHMM,
  getBrazilianSpecialDate,
  getMonthGridDates,
  getWeekDates,
  moveAgendaEventToSlot,
  parseAttendeeEmails,
  type AgendaEvent,
} from "./agendaUtils";

function makeEvent(overrides: Partial<AgendaEvent>): AgendaEvent {
  return {
    id: "evt_1",
    title: "Reunião",
    description: "",
    category: "trabalho",
    color: "#38BDF8",
    startAt: new Date(2026, 11, 11, 14, 0, 0).toISOString(), // 11 dez 2026 (Sexta) 14:00
    endAt: null,
    isTask: false,
    completed: false,
    remindBeforeMin: 10,
    recurrence: "none",
    recurrenceDays: [],
    lastRemindedOccurrence: null,
    createdAt: new Date(2026, 11, 1).toISOString(),
    ...overrides,
  };
}

describe("agendaUtils — calendário, recorrências e alertas agendados", () => {
  it("gera grades de 42 dias (Mensal) e 7 dias (Semanal)", () => {
    const anchor = new Date(2026, 11, 11);
    const monthGrid = getMonthGridDates(anchor);
    const weekGrid = getWeekDates(anchor);

    expect(monthGrid).toHaveLength(42);
    expect(monthGrid[0].getDay()).toBe(0); // Domingo
    expect(weekGrid).toHaveLength(7);
    expect(weekGrid[0].getDay()).toBe(0);
    expect(weekGrid[6].getDay()).toBe(6);
  });

  it("expande corretamente rotinas diárias, dias úteis, semanais e mensais", () => {
    const daily = makeEvent({ id: "d", recurrence: "daily" });
    expect(doesEventOccurOnDate(daily, new Date(2026, 11, 10))).toBe(false); // antes do inicio
    expect(doesEventOccurOnDate(daily, new Date(2026, 11, 11))).toBe(true);
    expect(doesEventOccurOnDate(daily, new Date(2026, 11, 13))).toBe(true);

    const weekdays = makeEvent({ id: "wd", recurrence: "weekdays" });
    expect(doesEventOccurOnDate(weekdays, new Date(2026, 11, 11))).toBe(true); // Sexta
    expect(doesEventOccurOnDate(weekdays, new Date(2026, 11, 12))).toBe(false); // Sabado
    expect(doesEventOccurOnDate(weekdays, new Date(2026, 11, 14))).toBe(true); // Segunda

    // Semanal apenas Seg (1) e Sex (5)
    const weekly = makeEvent({ id: "wk", recurrence: "weekly", recurrenceDays: [1, 5] });
    expect(doesEventOccurOnDate(weekly, new Date(2026, 11, 14))).toBe(true); // Seg
    expect(doesEventOccurOnDate(weekly, new Date(2026, 11, 15))).toBe(false); // Ter
    expect(doesEventOccurOnDate(weekly, new Date(2026, 11, 18))).toBe(true); // Sex

    // Mensal no dia 31 -> em fevereiro (28 dias) ajusta para dia 28
    const monthly = makeEvent({
      id: "mo",
      startAt: new Date(2026, 0, 31, 9, 0, 0).toISOString(),
      recurrence: "monthly",
    });
    expect(doesEventOccurOnDate(monthly, new Date(2026, 1, 28))).toBe(true);

    const expanded = expandEventsForRange(
      [weekdays],
      new Date(2026, 11, 11),
      new Date(2026, 11, 15)
    );
    // Sex 11, Seg 14, Ter 15 => 3 ocorrencias
    expect(expanded).toHaveLength(3);
  });

  it("detecta alertas pendentes na janela de antecedência sem duplicar ocorrências já avisadas", () => {
    const start = new Date(2026, 11, 11, 14, 0, 0);
    const ev = makeEvent({ startAt: start.toISOString(), remindBeforeMin: 10 });

    // 13:45 (15 min antes) -> ainda nao vence
    expect(findDueAgendaAlerts([ev], new Date(2026, 11, 11, 13, 45, 0))).toHaveLength(0);

    // 13:52 (8 min antes) -> dispara alerta
    const due = findDueAgendaAlerts([ev], new Date(2026, 11, 11, 13, 52, 0));
    expect(due).toHaveLength(1);
    expect(due[0].title).toBe("Reunião");
    expect(due[0].minutesUntilStart).toBe(8);

    // Ja avisado nesta ocorrencia -> nao duplica
    const alreadyReminded = { ...ev, lastRemindedOccurrence: due[0].occurrenceKey };
    expect(findDueAgendaAlerts([alreadyReminded], new Date(2026, 11, 11, 13, 55, 0))).toHaveLength(0);

    // Tarefa concluida ou sem alerta -> nao dispara
    const doneTask = makeEvent({ isTask: true, completed: true });
    const silentEv = makeEvent({ remindBeforeMin: -1 });
    expect(findDueAgendaAlerts([doneTask, silentEv], new Date(2026, 11, 11, 13, 55, 0))).toHaveLength(0);
  });

  it("identifica feriados nacionais fixos e móveis brasileiros corretamente", () => {
    expect(getBrazilianSpecialDate(new Date(2026, 11, 25))).toEqual({
      label: "Natal",
      kind: "holiday",
    });
    expect(getBrazilianSpecialDate(new Date(2026, 11, 24))).toEqual({
      label: "Véspera de Natal",
      kind: "commemorative",
    });
    expect(getBrazilianSpecialDate(new Date(2026, 0, 1))?.label).toBe("Ano Novo");
    // Páscoa 2026: 5 de abril -> Carnaval 17/02, Sexta Santa 03/04, Corpus Christi 04/06
    expect(getBrazilianSpecialDate(new Date(2026, 3, 5))?.label).toBe("Páscoa");
    expect(getBrazilianSpecialDate(new Date(2026, 3, 3))?.label).toBe("Sexta-Feira Santa");
    expect(getBrazilianSpecialDate(new Date(2026, 1, 17))?.label).toBe("Carnaval");
    expect(getBrazilianSpecialDate(new Date(2026, 5, 4))?.label).toBe("Corpus Christi");
    expect(getBrazilianSpecialDate(new Date(2026, 4, 10))?.label).toBe("Dia das Mães");
    expect(getBrazilianSpecialDate(new Date(2026, 11, 14))).toBeNull();
  });

  it("valida/deduplica e-mails de convidados, recalcula slot no drag & drop preservando duração e monta convite", () => {
    expect(
      parseAttendeeEmails("Ana@Empresa.com, invalido, joao@dev.io; ana@empresa.com")
    ).toEqual(["ana@empresa.com", "joao@dev.io"]);

    expect(addMinutesToTimeHHMM("09:30", 90)).toBe("11:00");
    expect(addMinutesToTimeHHMM("23:30", 60)).toBe("23:59");

    const ev = makeEvent({
      title: "Sprint Review",
      description: "Sala 4",
      startAt: new Date(2026, 11, 11, 10, 0, 0).toISOString(),
      endAt: new Date(2026, 11, 11, 11, 30, 0).toISOString(),
      attendeesEmails: ["ana@empresa.com"],
    });

    const moved = moveAgendaEventToSlot(ev, "2026-12-12", "15:00");
    expect(formatTimeHHMM(new Date(moved.startAt))).toBe("15:00");
    expect(formatTimeHHMM(new Date(moved.endAt))).toBe("16:30");

    const invite = buildEventInviteEmailContent(ev);
    expect(invite.subject).toContain("Sprint Review");
    expect(invite.body).toContain("10:00 às 11:30");
    expect(invite.body).toContain("Sala 4");

    const gmailUrl = buildGmailInviteComposeUrl(ev);
    expect(gmailUrl).toContain("https://mail.google.com/mail/?");
    expect(gmailUrl).toContain("to=ana%40empresa.com");

    const week = getWeekDates(new Date(2026, 11, 11));
    // Arraste reverso cobrindo Qui (4) até Ter (2) das 12h até 09h -> Ter..Qui 09:00–13:00
    const sel = computeDragSelectionRange(week, 4, 12, 2, 9);
    expect(sel.minDayIdx).toBe(2);
    expect(sel.maxDayIdx).toBe(4);
    expect(sel.startTime).toBe("09:00");
    expect(sel.endTime).toBe("13:00");
    expect(sel.weekdays).toEqual([2, 3, 4]);
    expect(sel.isMultiDay).toBe(true);
  });
});
