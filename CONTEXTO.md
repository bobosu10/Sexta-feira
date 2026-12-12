# Contexto Vivo — Projeto Sexta-Feira

> **Arquivo de passagem de bastão entre chats.** Mantenha sempre curto (~70 linhas) e atualizado ao concluir cada etapa.

## Estado Atual
- **Versão:** `0.13.0`
- **Branch:** `main` (remoto `origin`: `https://github.com/bobosu10/Sexta-feira.git` — sincronizado até `v0.10.4`; commits locais `v0.10.5`–`v0.13.0` pendentes de push quando solicitado)
- **Última entrega concluída:** **Etapa 12 — Central de IA (Casinha), 4 Mini-Mascotes "Fontes de Poder", `Deny`/`Allow`/`Always` & Visual Soft Sem Bordas (`v0.13.0`)** — Casinha limpa em 2 painéis (`IslandAiHomeView.tsx`) com 4 mini-mascotes selecionáveis (`Gemini`, `OpenAI`, `Claude`, `Local`) trocando a fonte de poder da Sexta-Feira com mini-animação elástica + check verde + partículas, botão Expandir (`↗`) empilhando os 4 mini-mascotes verticalmente à direita, fluxo real de permissões `Deny`/`Allow`/`Always` (`aiActivityStore.ts` + SQLite), remoção global de bordas rígidas e iluminação ambiente refletida no Chat e cartões; validado via `pnpm verify` (50 testes Vitest + build + 11 testes Rust).
- **Próximo passo exato:** **Etapa 13 — Integração com WhatsApp na Ilha e no Hub (`v0.14.0`)** — adicionar botão dedicado do WhatsApp na barra superior da Ilha e nova aba `WhatsApp` no Hub com visualização/ações integradas.
- **Pendências:** Push manual para `origin` (`v0.10.5`–`v0.13.0`) quando autorizado pelo usuário.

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
- `src/lib/` — `database.ts`, `tauriBridge.ts`, `voiceEngine.ts`, `workoutsDb.ts`, `agendaDb.ts`, `financeDb.ts`, `src/lib/spotify/` (`spotifyAuth`, `spotifyApi`, `spotifyService`, `lyricsService`, `.test.ts`) e `src/lib/ai/` (`aiConfig`, `localTools`, `noAiEngine`, `cloudAiEngine`, `assistantOrchestrator`, `aiEngines.test.ts`).
- `src/stores/` & `src/hooks/` — `assistantStore`, `aiActivityStore`, `workoutTimerStore`, `agendaAlertStore`, `spotifyStore`, `useWorkoutTimerTick`, `useAgendaAlertWatcher`, `useSpotifyPoller`, `useInterpolatedTrackProgress`.
- `src/components/island/DynamicIsland.tsx` (+ `IslandAiHomeView.tsx`, `IslandChatAiSelector.tsx`, `IslandIntroStage.tsx`, `IslandSpotifyMiniPlayer.tsx`, `introCanvasRenderer.ts`, `.test.tsx`), `src/components/spotify/` (`SpotifyIcon.tsx`, `SpotifyWaveform.tsx`) e `src/components/mascot/`.
- `src/components/hub/` — `HubApp.tsx` (+ `.test.tsx`), `HubSidebar.tsx`, `HubViews.tsx` (Início + Configurações de IA), `treinos/`, `agenda/`, `financeiro/` e `spotify/` (`SpotifyView.tsx`, `.test.tsx`).
