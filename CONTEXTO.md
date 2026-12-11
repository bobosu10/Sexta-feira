# Contexto Vivo — Projeto Sexta-Feira

> **Arquivo de passagem de bastão entre chats.** Mantenha sempre curto (~70 linhas) e atualizado ao concluir cada etapa.

## Estado Atual
- **Versão:** `0.5.0`
- **Branch:** `main` (remoto `origin`: `https://github.com/bobosu10/Sexta-feira.git` — sincronizado até `v0.3.0`; `v0.4.0`, `v0.4.1` e `v0.5.0` prontos localmente)
- **Última entrega concluída:** **Etapa 5 (`v0.5.0`)** — Módulo de Treinos (Musculação + Corrida com cálculo automático de pace, Migração SQLite v2 com `workout_exercise_logs`, Timer de descanso & Cronômetro sincronizados ao vivo na Ilha Dinâmica e gráficos Recharts de cargas/pace/distância) validado via `pnpm verify` (13 testes Vitest + build + 3 testes Rust).
- **Próximo passo exato:** **Etapa 6 — Módulo de Agenda & Calendário (`v0.6.0`)** (calendário interativo Mensal/Semanal/Diário, CRUD de compromissos/tarefas/rotinas com cores e categorias no SQLite `agenda_events`, e alertas agendados disparando notificação animada na Ilha Dinâmica com luz Âmbar + efeito sonoro).
- **Pendências:** Push das tags `v0.4.0`, `v0.4.1` e `v0.5.0` aguardando autorização explícita do usuário.

## Comandos Essenciais
- Rodar no Windows: `pnpm tauri dev` (Atalho global da Ilha: `Ctrl + Shift + Espaço`)
- **Rotina obrigatória pós-mudança:** `pnpm verify` (`pnpm test` + `pnpm build` + `pnpm test:rust`)
- Sincronizar versão SemVer: `pnpm version:sync` (`node scripts/sync-version.mjs`)

## Armadilhas Evitadas (Crítico no Windows / Tauri v2)
- `WebviewWindowBuilder::build()` deve rodar em `async fn` (ou `tauri::async_runtime::spawn` no Tray) para não travar a thread principal do WebView2 no Windows.
- `sql:default` no Tauri v2 é somente leitura — `src-tauri/capabilities/default.json` exige `"sql:allow-execute"` explícito.
- Sempre verificar permissões reais em `src-tauri/gen/schemas/acl-manifests.json` ao adotar novos comandos de plugin.

## Mapa de Arquivos Principais
- `AGENTS.md` / `CONTEXTO.md` / `ETAPAS.md` / `VERSION` / `CHANGELOG.md` — Regras, rotina de testes e SemVer.
- `src-tauri/src/lib.rs` / `src-tauri/capabilities/default.json` — Ilha + `click-through`, `open_hub_window` async, Tray, SQLite v1–v2 (9 tabelas) e testes unitários Rust.
- `src/lib/database.ts`, `src/lib/workoutsDb.ts`, `src/lib/workoutUtils.ts` (+ `.test.ts`) e `src/lib/tauriBridge.ts` — Acesso SQLite, cálculos de treinos/pace e bridge de eventos entre janelas (`settings:updated`, `workout:timer`).
- `src/stores/assistantStore.ts`, `src/stores/workoutTimerStore.ts` e `src/hooks/useWorkoutTimerTick.ts` — Estado do mascote e timer/cronômetro sincronizado por timestamps.
- `src/components/island/DynamicIsland.tsx` (+ `.test.tsx`) e `src/components/mascot/` — Ilha Dinâmica com timer ao vivo e Mascote Minimalista.
- `src/components/hub/HubApp.tsx` (+ `.test.tsx`), `HubSidebar.tsx`, `HubViews.tsx` e `src/components/hub/treinos/` (`TreinosView`, `GymTab`, `RunningTab`, `WorkoutAnalyticsTab`, `TreinosView.test.tsx`).
