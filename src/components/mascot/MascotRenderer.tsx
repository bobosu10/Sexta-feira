import type { MascotState } from "@/stores/assistantStore";
import { MinimalistPoroMascot, type MascotPresentationProps } from "./MinimalistPoroMascot";

export type MascotEngine = "svg" | "rive" | "lottie";

interface MascotRendererProps extends MascotPresentationProps {
  state: MascotState;
  size?: number;
  lookX?: number;
  lookY?: number;
  engine?: MascotEngine;
  assetSrc?: string;
}

/**
 * Componente modular do Mascote Sexta-Feira.
 * Fase atual (v0.3.0): renderizador SVG + Motion minimalista (100% gratuito e ultraleve).
 * Preparado para plugar arquivos `.riv` (Rive) ou `.lottie` de `assets/animacoes/mascote/` no futuro.
 */
export function MascotRenderer({
  state,
  size = 44,
  lookX = 0,
  lookY = 0,
  engine = "svg",
  expressionOverride,
  handsOverride,
  wavingHandStyle,
  badgeBubble,
  badgeVariant,
  accentOverride,
  glowIntensity,
  interactive,
  trackPointer,
  musicVibing,
  showHeadset,
  workoutHeadband,
  appearanceOverride,
  disableCustomization,
  funAnimation,
  kiTriggerChance,
  staticPreview,
  onPet,
  onKiCharge,
}: MascotRendererProps) {
  const presentationProps = {
    expressionOverride,
    handsOverride,
    wavingHandStyle,
    badgeBubble,
    badgeVariant,
    accentOverride,
    glowIntensity,
    interactive,
    trackPointer,
    musicVibing,
    showHeadset,
    workoutHeadband,
    appearanceOverride,
    disableCustomization,
    funAnimation,
    kiTriggerChance,
    staticPreview,
    onPet,
    onKiCharge,
  };

  if (engine === "svg") {
    return (
      <MinimalistPoroMascot
        state={state}
        size={size}
        lookX={lookX}
        lookY={lookY}
        {...presentationProps}
      />
    );
  }

  // Fallback seguro ate integracao opcional de Rive/Lottie
  return (
    <MinimalistPoroMascot
      state={state}
      size={size}
      lookX={lookX}
      lookY={lookY}
      {...presentationProps}
    />
  );
}
