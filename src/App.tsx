import { lazy, Suspense, useEffect } from "react";
import { MotionConfig } from "motion/react";
import {
  closeHubToIsland,
  isTauriRuntime,
  onHubExpand,
  type HubTabId,
} from "@/lib/tauriBridge";
import { useHubOverlayStore } from "@/stores/hubOverlayStore";

const loadDynamicIsland = () =>
  import("@/components/island/DynamicIsland").then((mod) => ({ default: mod.DynamicIsland }));

const loadHubApp = () =>
  import("@/components/hub/HubApp").then((mod) => ({ default: mod.HubApp }));

const DynamicIsland = lazy(loadDynamicIsland);
const HubApp = lazy(loadHubApp);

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
  const isHubClosing = useHubOverlayStore((s) => s.isHubClosing);
  const activeHubTab = useHubOverlayStore((s) => s.activeHubTab);
  const openHubOverlay = useHubOverlayStore((s) => s.openHubOverlay);

  // Pré-carrega o bundle do Hub em segundo plano após a Ilha estabilizar para morph instantâneo (sem piscar Suspense)
  useEffect(() => {
    if (isLegacyHubUrl) return;
    const timer = window.setTimeout(() => {
      void loadHubApp();
    }, 900);
    return () => window.clearTimeout(timer);
  }, [isLegacyHubUrl]);

  // Escuta pedidos do backend Rust (Ilha ou System Tray) para expandir o Hub em tela cheia na própria Ilha
  useEffect(() => {
    if (isLegacyHubUrl) return;
    let cancelled = false;
    let unlisten: (() => void) | null = null;
    void onHubExpand((tab, targetViewport) => {
      openHubOverlay(parseHubTab(tab), targetViewport);
    }).then((fn) => {
      if (cancelled) {
        fn?.();
        return;
      }
      unlisten = fn;
    });
    return () => {
      cancelled = true;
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
          className={`relative h-full w-full overflow-hidden ${
            inTauri
              ? "bg-transparent"
              : "bg-[radial-gradient(ellipse_at_top,_#171426_0%,_#09090D_62%)]"
          }`}
        >
          {/* Ilha Dinâmica permanece montada e estática na work_area para cross-dissolve contínuo com o morph do Hub */}
          <div
            className={`h-full w-full transition-opacity ${
              isHubOpen && !isHubClosing
                ? "pointer-events-none opacity-0 delay-[100ms] duration-[180ms]"
                : isHubClosing
                  ? "pointer-events-none opacity-100 delay-[160ms] duration-[220ms]"
                  : "opacity-100 duration-150"
            }`}
          >
            <Suspense fallback={null}>
              <DynamicIsland />
            </Suspense>
          </div>

          {/* Hub montado sob demanda dentro da própria janela transparente da Ilha (morph contínuo do notch) */}
          {isHubOpen && (
            <div className="fixed inset-0 z-40">
              <Suspense fallback={null}>
                <HubApp
                  initialTab={activeHubTab}
                  isIslandOverlay
                  onCloseToIsland={() => void closeHubToIsland()}
                />
              </Suspense>
            </div>
          )}
        </main>
      )}
    </MotionConfig>
  );
}
