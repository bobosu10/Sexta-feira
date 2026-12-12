# Contexto Vivo — Projeto Sexta-Feira

> **Arquivo de passagem de bastão entre chats.** Mantenha sempre curto (~70 linhas) e atualizado ao concluir cada etapa.

## Estado Atual
- **Versão:** `0.10.2`
- **Branch:** `main` (remoto `origin`: `https://github.com/bobosu10/Sexta-feira.git` — sincronizado até `v0.9.9`; commits locais `v0.10.0`–`v0.10.2` pendentes de push quando solicitado)
- **Última entrega concluída:** **Refinamento Spotify & Repouso Estilo Apple (`v0.10.2`)** — mini-player verde Spotify com controles e barra brancos, controle de volume estilo Spotify (WASAPI nativo sem login + Web API), progresso em tempo real sem delay (interpolação `LastUpdatedTime` no Rust + tick 250ms) com seek interativo (`TryChangePlaybackPositionAsync` + Web API) e modo repouso compacto estilo Apple Dynamic Island com capa da música à esquerda + ondas de áudio pulsando no ritmo real via WASAPI à direita; validado via `pnpm verify` (45 testes Vitest + build + 11 testes Rust).
- **Próximo passo exato:** **Etapa 10 — Otimização 24/7, Polimento e Release Final (`v1.0.0`)** — auditoria de consumo RAM/CPU em idle com suspensão inteligente de animações, tela completa de Configurações (cores, sons, atalhos, backup/restauração do SQLite, chaves seguras) e geração do instalador Windows (`.exe`/`.msi`).
- **Pendências:** Push manual para `origin` (`v0.10.0`–`v0.10.2`) quando autorizado pelo usuário.

## Comandos Essenciais
- Rodar no Windows: `pnpm tauri dev` (Chamar Sexta-Feira à frente: `Ctrl + Shift + Espaço`)
- **Rotina obrigatória pós-mudança:** `pnpm verify` (`pnpm test` + `pnpm build` + `pnpm test:rust`)
- Sincronizar versão SemVer: `pnpm version:sync` (`node scripts/sync-version.mjs`)

## Armadilhas Evitadas (Crítico no Windows / Tauri v2)
- `WebviewWindowBuilder::build()` deve rodar em `async fn` (ou `tauri::async_runtime::spawn` no Tray) para não travar a thread principal do WebView2 no Windows.
- `sql:default` no Tauri v2 é somente leitura — `src-tauri/capabilities/default.json` exige `"sql:allow-execute"` explícito.
- Sempre verificar permissões reais em `src-tauri/gen/schemas/acl-manifests.json` ao adotar novos comandos de plugin.
- Chamadas WinRT SMTC e listener TCP OAuth no Rust devem rodar em `tauri::async_runtime::spawn_blocking` para nunca bloquear a thread de UI do WebView2.

## Mapa de Arquivos Principais
- `AGENTS.md` / `CONTEXTO.md` / `ETAPAS.md` / `VERSION` / `CHANGELOG.md` — Regras, rotina de testes e SemVer.
- `src-tauri/src/lib.rs` / `src-tauri/src/spotify.rs` / `src-tauri/capabilities/default.json` — Ilha + `click-through`, `open_hub_window` async, Tray, SQLite v1–v4 (11 tabelas), Windows SMTC + callback OAuth PKCE e 10 testes unitários Rust.
- `src/lib/` — `database.ts`, `tauriBridge.ts`, `voiceEngine.ts`, `workoutsDb.ts`, `agendaDb.ts`, `financeDb.ts`, `src/lib/spotify/` (`spotifyAuth`, `spotifyApi`, `spotifyService`, `.test.ts`) e `src/lib/ai/` (`aiConfig`, `localTools`, `noAiEngine`, `cloudAiEngine`, `assistantOrchestrator`, `aiEngines.test.ts`).
- `src/stores/` & `src/hooks/` — `assistantStore`, `workoutTimerStore`, `agendaAlertStore`, `spotifyStore`, `useWorkoutTimerTick`, `useAgendaAlertWatcher`, `useSpotifyPoller`, `useInterpolatedTrackProgress`.
- `src/components/island/DynamicIsland.tsx` (+ `IslandIntroStage.tsx`, `IslandSpotifyMiniPlayer.tsx`, `introCanvasRenderer.ts`, `.test.tsx`), `src/components/spotify/` (`SpotifyIcon.tsx`, `SpotifyWaveform.tsx`) e `src/components/mascot/`.
- `src/components/hub/` — `HubApp.tsx` (+ `.test.tsx`), `HubSidebar.tsx`, `HubViews.tsx` (Início + Configurações de IA), `treinos/`, `agenda/`, `financeiro/` e `spotify/` (`SpotifyView.tsx`, `.test.tsx`).
