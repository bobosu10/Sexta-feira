# Contexto Vivo — Projeto Sexta-Feira

> **Arquivo de passagem de bastão entre chats.** Mantenha sempre curto (~70 linhas) e atualizado ao concluir cada etapa.

## Estado Atual
- **Versão:** `0.20.1`
- **Branch:** `main` (remoto `origin`: `https://github.com/bobosu10/Sexta-feira.git` — sincronizado até `v0.20.0`; commit local `v0.20.1` pendente de push quando solicitado)
- **Última entrega concluída:** **Otimização de Velocidade de Inicialização + Atualização de Roadmap (`v0.20.1`)** — startup Rust 100% não-bloqueante, `[profile.release]` enxuto (`lto="thin"`, `strip=true`), `preloadSettingsCache()` (1 query SQLite no boot), `manualChunks` + `React.lazy` para Ilha/sub-visões, hidratação em 2 fases, intro ágil (`1.75x`, ~3.0s), 3 referências visuais do Hub salvas (`ref-12`/`ref-13`/`ref-14`) e nova **Etapa 20 (Login/Registro/Esqueci Senha com sessão única)** adicionada ao `ETAPAS.md`.
- **Próximo passo exato:** **Etapa 20 — Tela de Login, Registro e Recuperação de Senha ("Esqueci minha senha") (`v0.21.0`)** — tela de Login + link para Registro + opção "Esqueci minha senha", com sessão persistida localmente no SQLite (login único; só pede novamente caso o usuário clique em Sair/Logout).
- **Pendências:** Push manual para `origin` (`v0.20.1`) quando autorizado pelo usuário.

## Comandos Essenciais
- Rodar no Windows (dev): `pnpm tauri dev` (Chamar Sexta-Feira à frente: `Ctrl + Shift + Espaço`)
- Gerar executável standalone (para iniciar com o Windows): `pnpm build:standalone`
- **Rotina obrigatória pós-mudança:** `pnpm verify` (`pnpm test` + `pnpm build` + `pnpm test:rust`)
- Sincronizar versão SemVer: `pnpm version:sync` (`node scripts/sync-version.mjs`)

## Armadilhas Evitadas (Crítico no Windows / Tauri v2)
- `WebviewWindowBuilder::build()` deve rodar em `async fn` (ou `tauri::async_runtime::spawn` no Tray) para não travar a thread principal do WebView2 no Windows.
- `sql:default` no Tauri v2 é somente leitura — `src-tauri/capabilities/default.json` exige `"sql:allow-execute"` explícito.
- Sempre verificar permissões reais em `src-tauri/gen/schemas/acl-manifests.json` ao adotar novos comandos de plugin.
- Chamadas WinRT SMTC e listener TCP OAuth no Rust devem rodar em `tauri::async_runtime::spawn_blocking` para nunca bloquear a thread de UI do WebView2.

## Mapa de Arquivos Principais
- `AGENTS.md` / `CONTEXTO.md` / `ETAPAS.md` / `VERSION` / `CHANGELOG.md` — Regras, rotina de testes, roadmap (Etapas 0–23) e SemVer.
- `src-tauri/src/lib.rs` / `src-tauri/src/autostart.rs` / `src-tauri/src/email.rs` / `src-tauri/src/spotify.rs` / `src-tauri/capabilities/default.json` — Ilha + `click-through`, `open_hub_window` async, Tray com retry no boot, autostart nativo Windows (`HKCU` + standalone), E-mail (OAuth PKCE + IMAP/SMTP TLS), SQLite v1–v7 (16 tabelas incluindo `email_accounts` e `email_messages`), Windows SMTC + callback OAuth PKCE + protocolo `whatsapp://` e 18 testes unitários Rust.
- `src/lib/` — `database.ts`, `tauriBridge.ts`, `voiceEngine.ts`, `mascotCustomization.ts`, `dailyBriefingService.ts` (+ `.test.ts`), `workoutsDb.ts`, `agendaDb.ts`, `financeDb.ts`, `src/lib/spotify/`, `src/lib/whatsapp/`, `src/lib/email/` (`emailDb`, `emailService`, `.test.ts`) e `src/lib/ai/` (`aiConfig`, `aiHistoryDb`, `localTools`, `noAiEngine`, `cloudAiEngine`, `assistantOrchestrator`, `aiEngines.test.ts`).
- `src/stores/` & `src/hooks/` — `assistantStore`, `mascotCustomizationStore`, `aiActivityStore`, `workoutTimerStore`, `agendaAlertStore`, `spotifyStore`, `whatsappStore`, `emailStore`, `useWorkoutTimerTick`, `useAgendaAlertWatcher`, `useSpotifyPoller`, `useInterpolatedTrackProgress`.
- `src/components/island/DynamicIsland.tsx` (+ `IslandMorningBriefingView.tsx`, `IslandAiHomeView.tsx`, `IslandChatAiSelector.tsx`, `IslandWhatsAppView.tsx`, `IslandEmailView.tsx`, `IslandIntroStage.tsx`, `IslandSpotifyMiniPlayer.tsx`, `introCanvasRenderer.ts`, `.test.tsx`), `src/components/ui/` (`LiquidGlassButton.tsx`, `liquidGlassShader.ts`, `.test.tsx`), `src/components/icons/SolidIcons.tsx`, `src/components/spotify/` e `src/components/mascot/` (`MascotRenderer.tsx`, `MinimalistPoroMascot.tsx`, `mascot25DRenderer.ts`, `MiniMascotSquad.tsx`).
- `src/components/hub/` — `HubApp.tsx` (+ `.test.tsx`), `HubSidebar.tsx`, `HubViews.tsx` (Início + Customizer + Configurações com Testar conexão de IA, presets Custom e Histórico), `MascotCustomizerStudio.tsx`, `treinos/`, `agenda/`, `financeiro/`, `spotify/`, `whatsapp/` e `email/` (`EmailView.tsx`, `.test.tsx`).
