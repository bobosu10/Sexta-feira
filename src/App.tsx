import { motion } from "motion/react";
import { Sparkles, Volume2, VolumeX } from "lucide-react";
import { MASCOT_STATE_COLORS, useAssistantStore } from "./stores/assistantStore";

export default function App() {
  const { mascotState, muted, toggleMuted } = useAssistantStore();
  const glowColor = MASCOT_STATE_COLORS[mascotState];

  return (
    <main className="flex h-full w-full items-center justify-center bg-zinc-950 text-zinc-100">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 280, damping: 24 }}
        className="relative flex flex-col items-center gap-4 rounded-3xl border border-white/10 bg-zinc-900/90 px-8 py-7 shadow-2xl"
        style={{
          boxShadow: `0 0 42px ${glowColor}40, inset 0 1px 0 rgba(255,255,255,0.08)`,
        }}
      >
        <div
          className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15 bg-zinc-950"
          style={{ boxShadow: `0 0 24px ${glowColor}70` }}
        >
          <Sparkles className="h-7 w-7" style={{ color: glowColor }} />
        </div>

        <div className="text-center">
          <h1 className="text-lg font-semibold tracking-tight">Sexta-Feira</h1>
          <p className="mt-1 text-xs text-zinc-400">
            Esqueleto Tauri v2 + React + Tailwind v4 + Motion · v0.2.0
          </p>
        </div>

        <button
          type="button"
          onClick={toggleMuted}
          className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs text-zinc-300 transition hover:bg-white/10"
        >
          {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          {muted ? "Som silenciado" : "Som ativo"}
        </button>
      </motion.div>
    </main>
  );
}
