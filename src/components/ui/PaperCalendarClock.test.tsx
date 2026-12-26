import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PaperCalendarClock, PaperCalendarSheet } from "./PaperCalendarClock";

describe("PaperCalendarClock & PaperCalendarSheet — Calendário físico de papel + Relógio empilhado", () => {
  it("renderiza calendário físico (mês, dia e dia da semana) e relógio empilhado HH/MM no cabeçalho com clique funcional", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const fixedDate = new Date(2026, 1, 12, 8, 24); // 12 de Fevereiro (Quinta)

    render(<PaperCalendarClock variant="header" date={fixedDate} onClick={onClick} />);

    const card = screen.getByTestId("header-paper-calendar-card");
    expect(card).toHaveTextContent("FEV");
    expect(card).toHaveTextContent("12");
    expect(card).toHaveTextContent("QUI");

    const clock = screen.getByTestId("header-stacked-clock");
    expect(clock).toHaveAttribute("aria-label", expect.stringMatching(/^Horário atual \d{2}:\d{2}$/));

    await user.click(screen.getByRole("button", { name: /Abrir Agenda e Calendário/i }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("renderiza versão hero com mês e dia da semana completos e moldura física PaperCalendarSheet", () => {
    const fixedDate = new Date(2026, 11, 25, 21, 51); // 25 de Dezembro (Sexta)

    render(
      <div>
        <PaperCalendarClock variant="hero" date={fixedDate} />
        <PaperCalendarSheet
          testId="sheet-sample"
          headerTitle="DEZEMBRO · 2026"
          headerSubtitle="Folha física de teste"
        >
          <span>Conteúdo da folha</span>
        </PaperCalendarSheet>
      </div>
    );

    const heroCard = screen.getByTestId("hero-paper-calendar-card");
    expect(heroCard).toHaveTextContent("DEZEMBRO");
    expect(heroCard).toHaveTextContent("25");
    expect(heroCard).toHaveTextContent("SEXTA");
    expect(screen.getByTestId("hero-stacked-clock")).toBeInTheDocument();

    expect(screen.getByTestId("paper-calendar-sheet")).toBeInTheDocument();
    expect(screen.getByTestId("paper-calendar-stack-layers")).toBeInTheDocument();
    expect(screen.getByTestId("sheet-sample")).toHaveTextContent("DEZEMBRO · 2026");
    expect(screen.getByText("Conteúdo da folha")).toBeInTheDocument();
  });
});
