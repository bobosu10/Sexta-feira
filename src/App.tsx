import { lazy, Suspense, useEffect } from "react";
import { MotionConfig } from "motion/react";
import {
  closeHubToIsland,
  isTauriRuntime,
  onHubExpand,
  type HubTabId,
} from "@/lib/tauriBridge";
import { useHubOverlayStore } from "@/stores/hubOverlayStore";

const DynamicIsland = lazy(() =>
  import("@/components/island/DynamicIsland").then((mod) => ({ default: mod.DynamicIsland }))
);

const HubApp = lazy(() =>
  import("@/components/hub/HubApp").then((mod) => ({ default: mod.HubApp }))
);

function parseHubTab(raw: string | null): HubTabId {
  if (
    raw === "inicio" ||
    raw === "treinos" ||
    raw === "agenda" ||
    raw === "financeiro" ||
    raw === "spotify" ||
    raw === "whatsapp" ||
    raw === "email" ||
    raw === "configuracoes"
  ) {
    return raw;
  }
  return "inicio";
}

export default function App() {
  const params = new URLSearchParams(window.location.search);
  const isLegacyHubUrl = params.get("window") === "hub";
  const initialTab = parseHubTab(params.get("tab"));
  const inTauri = isTauriRuntime();

  const isHubOpen = useHubOverlayStore((s) => s.isHubOpen);
  const activeHubTab = useHubOverlayStore((s) => s.activeHubTab);
  const openHubOverlay = useHubOverlayStore((s) => s.openHubOverlay);

  // Escuta pedidos do backend Rust (Ilha ou System Tray) para expandir o Hub em tela cheia na própria Ilha
  useEffect(() => {
    if (isLegacyHubUrl) return;
    let unlisten: (() => void) | null = null;
    void onHubExpand((tab) => {
      openHubOverlay(parseHubTab(tab));
    }).then((fn) => {
      unlisten = fn;
    });
    return () => {
      unlisten?.();
    };
  }, [isLegacyHubUrl, openHubOverlay]);

  return (
    <MotionConfig reducedMotion="user">
      {isLegacyHubUrl ? (
        <Suspense
          fallback={
            <div className="flex h-full w-full items-center justify-center bg-[#09090D] text-xs text-[#8E8EA6]">
              Carregando Sexta-Feira Hub...
            </div>
          }
        >
          <HubApp initialTab={initialTab} />
        </Suspense>
      ) : (
        <main
          className={`h-full w-full ${
            isHubOpen
              ? "bg-[#09090D]"
              : inTauri
                ? "bg-transparent"
                : "bg-[radial-gradient(ellipse_at_top,_#171426_0%,_#09090D_62%)]"
          }`}
        >
          {/* Ilha Dinâmica permanece montada em background para preservar timers/intro sem recriar ao voltar */}
          <div className={isHubOpen ? "hidden" : "h-full w-full"}>
            <Suspense fallback={null}>
              <DynamicIsland />
            </Suspense>
          </div>

          {/* Hub montado sob demanda dentro da própria janela da Ilha (sem aparecer na barra de tarefas) */}
          {isHubOpen && (
            <Suspense
              fallback={
                <div className="flex h-full w-full items-center justify-center bg-[#09090D] text-xs text-[#8E8EA6]">
                  Expandindo Sexta-Feira Hub...
                </div>
              }
            >
              <HubApp
                initialTab={activeHubTab}
                isIslandOverlay
                onCloseToIsland={() => void closeHubToIsland()}
              />
            </Suspense>
          )}
        </main>
      )}
    </MotionConfig>
  );
}
