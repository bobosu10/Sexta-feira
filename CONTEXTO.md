# Contexto Vivo — Projeto Sexta-Feira

> **Arquivo de passagem de bastão entre chats.** Mantenha sempre curto (~70 linhas) e atualizado ao concluir cada etapa.

## Estado Atual
- **Versão:** `0.9.9`
- **Branch:** `main` (remoto `origin`: `https://github.com/bobosu10/Sexta-feira.git` — sincronizado até `v0.9.9`)
- **Última entrega concluída:** **Atalho no Modo Padrão Compacto & Plano Spotify (`v0.9.9`)** — `Ctrl + Shift + Espaço` agora traz a Ilha à frente no modo padrão compacto (sem abrir o chat automaticamente; clicar expande, clicar fora/`Esc`/repetir atalho dispensa), somado ao carinho no pet com estrelinhas e olhos seguindo o mouse (`v0.9.8`); validado via `pnpm verify` (35 testes Vitest + build + 6 testes Rust).
- **Próximo passo exato:** **Etapa 9 — Integração com o Spotify (`v0.10.0`)** — controle nativo Windows SMTC (zero login) + OAuth 2.0 PKCE Spotify Web API, ícone do Spotify ao lado de Investimentos/Financeiro na Ilha (mini-player) e no Hub (aba completa com playlists/busca/dispositivos), e comandos de voz/IA.
- **Pendências:** Nenhuma pendência de push (sincronizado até `v0.9.9`). Após a Etapa 9, seguir para Etapa 10 (Otimização 24/7 + Release `v1.0.0`).

## Comandos Essenciais
- Rodar no Windows: `pnpm tauri dev` (Chamar Sexta-Feira à frente: `Ctrl + Shift + Espaço`)
- **Rotina obrigatória pós-mudança:** `pnpm verify` (`pnpm test` + `pnpm build` + `pnpm test:rust`)
- Sincronizar versão SemVer: `pnpm version:sync` (`node scripts/sync-version.mjs`)

## Armadilhas Evitadas (Crítico no Windows / Tauri v2)
- `WebviewWindowBuilder::build()` deve rodar em `async fn` (ou `tauri::async_runtime::spawn` no Tray) para não travar a thread principal do WebView2 no Windows.
- `sql:default` no Tauri v2 é somente leitura — `src-tauri/capabilities/default.json` exige `"sql:allow-execute"` explícito.
- Sempre verificar permissões reais em `src-tauri/gen/schemas/acl-manifests.json` ao adotar novos comandos de plugin.

## Mapa de Arquivos Principais
- `AGENTS.md` / `CONTEXTO.md` / `ETAPAS.md` / `VERSION` / `CHANGELOG.md` — Regras, rotina de testes e SemVer.
- `src-tauri/src/lib.rs` / `src-tauri/capabilities/default.json` — Ilha + `click-through`, `open_hub_window` async, Tray, SQLite v1–v4 (11 tabelas) e testes unitários Rust.
- `src/lib/` — `database.ts`, `tauriBridge.ts`, `voiceEngine.ts`, `workoutsDb.ts`, `agendaDb.ts`, `financeDb.ts` e `src/lib/ai/` (`aiConfig`, `localTools`, `noAiEngine`, `cloudAiEngine`, `assistantOrchestrator`, `aiEngines.test.ts`).
- `src/stores/` & `src/hooks/` — `assistantStore`, `workoutTimerStore`, `agendaAlertStore`, `useWorkoutTimerTick`, `useAgendaAlertWatcher`.
- `src/components/island/DynamicIsland.tsx` (+ `IslandIntroStage.tsx`, `introCanvasRenderer.ts`, `.test.tsx`) e `src/components/mascot/` — Ilha Dinâmica com intro Canvas 2D + GSAP, Inteligência Híbrida, voz, timers e alertas Âmbar.
- `src/components/hub/` — `HubApp.tsx` (+ `.test.tsx`), `HubSidebar.tsx`, `HubViews.tsx` (Início + Configurações de IA), `treinos/`, `agenda/` e `financeiro/`.
