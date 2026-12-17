import { lazy, Suspense } from "react";
import { MotionConfig } from "motion/react";
import { isTauriRuntime, type HubTabId } from "@/lib/tauriBridge";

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
  const isHubWindow = params.get("window") === "hub";
  const initialTab = parseHubTab(params.get("tab"));
  const inTauri = isTauriRuntime();

  return (
    <MotionConfig reducedMotion="user">
      {isHubWindow ? (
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
            inTauri
              ? "bg-transparent"
              : "bg-[radial-gradient(ellipse_at_top,_#171426_0%,_#09090D_62%)]"
          }`}
        >
          <Suspense fallback={null}>
            <DynamicIsland />
          </Suspense>
        </main>
      )}
    </MotionConfig>
  );
}
