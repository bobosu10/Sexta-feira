# Contexto Vivo — Projeto Sexta-Feira

> **Arquivo de passagem de bastão entre chats.** Mantenha sempre curto (~70 linhas) e atualizado ao concluir cada etapa.

## Estado Atual
- **Versão:** `0.15.0`
- **Branch:** `main` (remoto `origin`: `https://github.com/bobosu10/Sexta-feira.git` — sincronizado até `v0.14.7`; commit local `v0.15.0` pendente de push quando solicitado)
- **Última entrega concluída:** **Etapa 14 — Estética Liquid Glass (`v0.15.0`)** — criado `LiquidGlassButton` + shader WebGL2 sob demanda (`liquidGlassShader.ts`, 0% custo em repouso + fallback CSS óptico + física spring) inspirado em `bilalgursen/liquid-glass`, aplicado seletivamente nos botões de destaque da Ilha (`Hub`, `Deny`/`Allow`/`Always`, `↗`, `Letra`, `Chat`, seletor de IA, WhatsApp) e do Hub (`WhatsApp`, `Início`), e adicionado sidecar `gowa.exe` (`externalBin`) ao plano da Etapa 15; validado via `pnpm verify` (62 testes Vitest + build + 11 testes Rust).
- **Próximo passo exato:** **Etapa 15 — Otimização 24/7, Configurações Completas, Sidecar `gowa.exe` e Instalador Windows (`v1.0.0`)** — auditar consumo de RAM/CPU em idle, implementar a tela completa de Configurações (cores, sons, atalhos, permissões `Always`, backup SQLite), embutir `gowa.exe` via Tauri sidecar (`externalBin`) e gerar o instalador `.exe`/`.msi`.
- **Pendências:** Push manual para `origin` (`v0.15.0`) quando autorizado pelo usuário.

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
- `src-tauri/src/lib.rs` / `src-tauri/src/spotify.rs` / `src-tauri/capabilities/default.json` — Ilha + `click-through`, `open_hub_window` async, Tray, SQLite v1–v5 (13 tabelas), Windows SMTC + callback OAuth PKCE + protocolo `whatsapp://` e 11 testes unitários Rust.
- `src/lib/` — `database.ts`, `tauriBridge.ts`, `voiceEngine.ts`, `workoutsDb.ts`, `agendaDb.ts`, `financeDb.ts`, `src/lib/spotify/` (`spotifyAuth`, `spotifyApi`, `spotifyService`, `lyricsService`, `.test.ts`), `src/lib/whatsapp/` (`gowaClient`, `whatsappDb`, `whatsappService`, `.test.ts`) e `src/lib/ai/` (`aiConfig`, `localTools`, `noAiEngine`, `cloudAiEngine`, `assistantOrchestrator`, `aiEngines.test.ts`).
- `src/stores/` & `src/hooks/` — `assistantStore`, `aiActivityStore`, `workoutTimerStore`, `agendaAlertStore`, `spotifyStore`, `whatsappStore`, `useWorkoutTimerTick`, `useAgendaAlertWatcher`, `useSpotifyPoller`, `useInterpolatedTrackProgress`.
- `src/components/island/DynamicIsland.tsx` (+ `IslandAiHomeView.tsx`, `IslandChatAiSelector.tsx`, `IslandWhatsAppView.tsx`, `IslandIntroStage.tsx`, `IslandSpotifyMiniPlayer.tsx`, `introCanvasRenderer.ts`, `.test.tsx`), `src/components/ui/` (`LiquidGlassButton.tsx`, `liquidGlassShader.ts`, `.test.tsx`), `src/components/icons/SolidIcons.tsx`, `src/components/spotify/` (`SpotifyIcon.tsx`, `SpotifyWaveform.tsx`) e `src/components/mascot/`.
- `src/components/hub/` — `HubApp.tsx` (+ `.test.tsx`), `HubSidebar.tsx`, `HubViews.tsx` (Início + Configurações de IA), `treinos/`, `agenda/`, `financeiro/`, `spotify/` e `whatsapp/` (`WhatsAppView.tsx`, `.test.tsx`).
