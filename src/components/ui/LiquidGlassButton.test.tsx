import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { LiquidGlassButton } from "./LiquidGlassButton";
import { parseRgbTriplet } from "./liquidGlassShader";

describe("LiquidGlassButton — óptica Liquid Glass, ponteiro e suspensão em idle", () => {
  it("renderiza variante, dispara clique e atualiza coordenadas ópticas do ponteiro", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    render(
      <LiquidGlassButton variant="accent" accentRgb="45, 212, 191" onClick={onClick}>
        Abrir Hub
      </LiquidGlassButton>
    );

    const btn = screen.getByRole("button", { name: "Abrir Hub" });
    expect(btn).toHaveAttribute("data-liquid-glass", "true");
    expect(btn).toHaveAttribute("data-glass-variant", "accent");
    expect(btn.style.getPropertyValue("--lg-rgb")).toBe("45, 212, 191");

    // Em repouso, não monta canvas WebGL2 (economia 24/7)
    expect(btn.querySelector("canvas")).toBeNull();

    vi.spyOn(btn, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      width: 100,
      height: 40,
      right: 100,
      bottom: 40,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    fireEvent.pointerEnter(btn, { clientX: 75, clientY: 10 });
    expect(btn.style.getPropertyValue("--lg-x")).toBe("75.0%");
    expect(btn.style.getPropertyValue("--lg-y")).toBe("25.0%");
    // Monta camada óptica sob demanda durante hover
    expect(btn.querySelector("canvas")).not.toBeNull();

    await user.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("desmonta o canvas WebGL2 após saída do ponteiro e respeita estado desabilitado", () => {
    vi.useFakeTimers();
    try {
      render(
        <>
          <LiquidGlassButton variant="emerald">Conectar</LiquidGlassButton>
          <LiquidGlassButton variant="bright" disabled>
            Bloqueado
          </LiquidGlassButton>
        </>
      );

      const activeBtn = screen.getByRole("button", { name: "Conectar" });
      fireEvent.pointerEnter(activeBtn);
      expect(activeBtn.querySelector("canvas")).not.toBeNull();

      fireEvent.pointerLeave(activeBtn);
      act(() => {
        vi.advanceTimersByTime(360);
      });
      expect(activeBtn.querySelector("canvas")).toBeNull();

      const disabledBtn = screen.getByRole("button", { name: "Bloqueado" });
      fireEvent.pointerEnter(disabledBtn);
      expect(disabledBtn.querySelector("canvas")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("normaliza triplas RGB para o shader WebGL2 com fallback seguro", () => {
    expect(parseRgbTriplet("139, 92, 246")).toEqual([139 / 255, 92 / 255, 246 / 255]);
    expect(parseRgbTriplet("invalido")).toEqual([1, 1, 1]);
  });
});
