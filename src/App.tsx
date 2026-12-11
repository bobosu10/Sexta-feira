import { MotionConfig } from "motion/react";
import { DynamicIsland } from "@/components/island/DynamicIsland";
import { isTauriRuntime } from "@/lib/tauriBridge";

export default function App() {
  const inTauri = isTauriRuntime();

  return (
    <MotionConfig reducedMotion="user">
      <main
        className={`h-full w-full ${
          inTauri
            ? "bg-transparent"
            : "bg-[radial-gradient(ellipse_at_top,_#171426_0%,_#09090D_62%)]"
        }`}
      >
        <DynamicIsland />
      </main>
    </MotionConfig>
  );
}
