# Contexto Vivo — Projeto Sexta-Feira

> **Arquivo de passagem de bastão entre chats.** Mantenha sempre curto (~70 linhas) e atualizado ao concluir cada etapa.

## Estado Atual
- **Versão:** `0.19.3`
- **Branch:** `main` (remoto `origin`: `https://github.com/bobosu10/Sexta-feira.git` — sincronizado até `v0.14.7`; commits locais `v0.15.0`–`v0.19.3` pendentes de push quando solicitado)
- **Última entrega concluída:** **Correção do Autostart com o Windows (`v0.19.3`)** — novo módulo nativo `src-tauri/src/autostart.rs` gravando sempre em `HKCU\...\Run` + `StartupApproved\Run`, resolvendo automaticamente o executável standalone (`target\release\sexta-feira.exe` / instalado) em vez do binário debug dependente do Vite, limpando `HKLM` legado, com retry de tray/reposicionamento no boot frio, diagnóstico visível no Hub e script `pnpm build:standalone`; validado via `pnpm verify` (76 testes Vitest + build + 15 testes Rust).
- **Próximo passo exato:** **Etapa 19 — Conexão com E-mail (Gmail, Outlook & IMAP) (`v0.20.0`)** — camada de conexão segura com Gmail/Outlook (OAuth 2.0 PKCE reutilizando callback local no Rust) e IMAP/SMTP (Senha de App), aba dedicada de E-mail no Hub + atalho/contador na Ilha, e plug-in automático de e-mails não lidos/prioritários no Briefing de Início do Dia e na Inteligência Híbrida.
- **Pendências:** Push manual para `origin` (`v0.15.0`–`v0.19.3`) quando autorizado pelo usuário.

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
- `src-tauri/src/lib.rs` / `src-tauri/src/autostart.rs` / `src-tauri/src/spotify.rs` / `src-tauri/capabilities/default.json` — Ilha + `click-through`, `open_hub_window` async, Tray com retry no boot, autostart nativo Windows (`HKCU` + standalone), SQLite v1–v6 (14 tabelas incluindo `ai_chat_messages`), Windows SMTC + callback OAuth PKCE + protocolo `whatsapp://` e 15 testes unitários Rust.
- `src/lib/` — `database.ts`, `tauriBridge.ts`, `voiceEngine.ts`, `mascotCustomization.ts`, `dailyBriefingService.ts` (+ `.test.ts`), `workoutsDb.ts`, `agendaDb.ts`, `financeDb.ts`, `src/lib/spotify/`, `src/lib/whatsapp/` e `src/lib/ai/` (`aiConfig`, `aiHistoryDb`, `localTools`, `noAiEngine`, `cloudAiEngine`, `assistantOrchestrator`, `aiEngines.test.ts`).
- `src/stores/` & `src/hooks/` — `assistantStore`, `mascotCustomizationStore`, `aiActivityStore`, `workoutTimerStore`, `agendaAlertStore`, `spotifyStore`, `whatsappStore`, `useWorkoutTimerTick`, `useAgendaAlertWatcher`, `useSpotifyPoller`, `useInterpolatedTrackProgress`.
- `src/components/island/DynamicIsland.tsx` (+ `IslandMorningBriefingView.tsx`, `IslandAiHomeView.tsx`, `IslandChatAiSelector.tsx`, `IslandWhatsAppView.tsx`, `IslandIntroStage.tsx`, `IslandSpotifyMiniPlayer.tsx`, `introCanvasRenderer.ts`, `.test.tsx`), `src/components/ui/` (`LiquidGlassButton.tsx`, `liquidGlassShader.ts`, `.test.tsx`), `src/components/icons/SolidIcons.tsx`, `src/components/spotify/` e `src/components/mascot/` (`MascotRenderer.tsx`, `MinimalistPoroMascot.tsx`, `mascot25DRenderer.ts`, `MiniMascotSquad.tsx`).
- `src/components/hub/` — `HubApp.tsx` (+ `.test.tsx`), `HubSidebar.tsx`, `HubViews.tsx` (Início + Customizer + Configurações com Testar conexão de IA, presets Custom e Histórico), `MascotCustomizerStudio.tsx`, `treinos/`, `agenda/`, `financeiro/`, `spotify/` e `whatsapp/`.
