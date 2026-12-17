# Contexto Vivo — Projeto Sexta-Feira

> **Arquivo de passagem de bastão entre chats.** Mantenha sempre curto (~70 linhas) e atualizado ao concluir cada etapa.

## Estado Atual
- **Versão:** `0.21.0`
- **Branch:** `main` (remoto `origin`: `https://github.com/bobosu10/Sexta-feira.git` — sincronizado até `v0.20.0`; commits locais `v0.20.1`–`v0.21.0` pendentes de push quando solicitado)
- **Última entrega concluída:** **Etapa 20 — Tela de Login, Registro e Recuperação de Senha (`v0.21.0`)** — migração SQLite v8 (`auth_users`, `auth_sessions`, 18 tabelas), hash PBKDF2-SHA256 + salt, sessão única persistida até Logout explícito, telas Login / Registro / Esqueci Senha (chave offline `SF-XXXX-XXXX-XXXX` ou código de 6 dígitos via E-mail conectado), perfil/Logout na Sidebar e Configurações, bloqueio na Ilha quando deslogado e saudação personalizada no Hub e Briefing Matinal; validado via `pnpm verify` (22 arquivos / 85 testes Vitest + build + 18 testes Rust).
- **Próximo passo exato:** **Etapa 21 — Financeiro Avançado: Cartões, Faturas, Conexão Bancária e Metas Pessoais (`v0.22.0`)** — layout evoluído inspirado em `ref-12-hub-financeiro-inspiracao.jpg` (gráfico diário Entradas/Saídas, Lançamentos laterais, Gastos por categoria, Cartões visuais + Próximas Faturas e Metas Pessoais completas no SQLite) + importação OFX/CSV e conector Open Finance Brasil.
- **Pendências:** Push manual para `origin` (`v0.20.1`–`v0.21.0`) quando autorizado pelo usuário.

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
- `src-tauri/src/lib.rs` / `src-tauri/src/autostart.rs` / `src-tauri/src/email.rs` / `src-tauri/src/spotify.rs` / `src-tauri/capabilities/default.json` — Ilha + `click-through`, `open_hub_window` async, Tray com retry no boot, autostart nativo Windows (`HKCU` + standalone), E-mail (OAuth PKCE + IMAP/SMTP TLS), SQLite v1–v8 (18 tabelas incluindo `auth_users` e `auth_sessions`), Windows SMTC + callback OAuth PKCE + protocolo `whatsapp://` e 18 testes unitários Rust.
- `src/lib/` — `database.ts`, `tauriBridge.ts`, `voiceEngine.ts`, `mascotCustomization.ts`, `dailyBriefingService.ts` (+ `.test.ts`), `workoutsDb.ts`, `agendaDb.ts`, `financeDb.ts`, `src/lib/auth/` (`authDb`, `authService`, `.test.ts`), `src/lib/spotify/`, `src/lib/whatsapp/`, `src/lib/email/` (`emailDb`, `emailService`, `.test.ts`) e `src/lib/ai/`.
- `src/stores/` & `src/hooks/` — `assistantStore`, `authStore`, `mascotCustomizationStore`, `aiActivityStore`, `workoutTimerStore`, `agendaAlertStore`, `spotifyStore`, `whatsappStore`, `emailStore`, `useWorkoutTimerTick`, `useAgendaAlertWatcher`, `useSpotifyPoller`, `useInterpolatedTrackProgress`.
- `src/components/auth/` — `AuthScreen.tsx` (+ `.test.tsx`: Login, Registro, Esqueci minha senha).
- `src/components/island/DynamicIsland.tsx` (+ `IslandMorningBriefingView.tsx`, `IslandAiHomeView.tsx`, `IslandChatAiSelector.tsx`, `IslandWhatsAppView.tsx`, `IslandEmailView.tsx`, `IslandIntroStage.tsx`, `IslandSpotifyMiniPlayer.tsx`, `introCanvasRenderer.ts`, `.test.tsx`), `src/components/ui/` (`LiquidGlassButton.tsx`, `liquidGlassShader.ts`, `.test.tsx`), `src/components/icons/SolidIcons.tsx`, `src/components/spotify/` e `src/components/mascot/` (`MascotRenderer.tsx`, `MinimalistPoroMascot.tsx`, `mascot25DRenderer.ts`, `MiniMascotSquad.tsx`).
- `src/components/hub/` — `HubApp.tsx` (+ `.test.tsx`), `HubSidebar.tsx`, `HubViews.tsx` (Início + Customizer + Configurações com Testar conexão de IA, presets Custom e Histórico), `MascotCustomizerStudio.tsx`, `treinos/`, `agenda/`, `financeiro/`, `spotify/`, `whatsapp/` e `email/` (`EmailView.tsx`, `.test.tsx`).
