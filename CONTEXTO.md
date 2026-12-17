# Contexto Vivo — Projeto Sexta-Feira

> **Arquivo de passagem de bastão entre chats.** Mantenha sempre curto (~70 linhas) e atualizado ao concluir cada etapa.

## Estado Atual
- **Versão:** `0.23.0`
- **Branch:** `main` (remoto `origin`: `https://github.com/bobosu10/Sexta-feira.git` — sincronizado até `v0.22.0`; `v0.23.0` commitada localmente aguardando push manual)
- **Última entrega concluída:** **Etapa 22 concluída (`v0.23.0`) — Auditoria e Blindagem de Segurança do Código e Dados** — cofre nativo Windows DPAPI (`src-tauri/src/vault.rs` + `src/lib/security/secretVault.ts`) com proteção e migração automática de todas as chaves/tokens/sessões no SQLite, sanitização de segredos em logs/erros (`sanitize.ts`), CSP restritiva em `tauri.conf.json`, escape HTML + headers de segurança nos callbacks OAuth, blindagem anti-injection/path-traversal no GOWA, validação anti-SSRF/XSS/CSV-injection (`inputGuards.ts`), SQLite 100% estático/parametrizado e `pnpm audit` limpo (0 vulnerabilidades); validado via `pnpm verify` (24 arquivos / 98 testes Vitest + build + 22 testes Rust).
- **Próximo passo exato:** **Etapa 23 — Revisão Geral de Ideias, UX e Redesign Bento do Hub (`v0.24.0`)** — evoluir as páginas **Início** (`ref-14-hub-inicio-inspiracao.jpg`) e **Agenda** (`ref-13-hub-agenda-inspiracao.jpg`) com estética Bento Grid editorial (saudação + pílulas rápidas, cards expressivos, mini-calendário lateral, tarefas com contadores e calendário mensal com feriados/datas especiais) + revisão ponta a ponta de UX e melhorias priorizadas antes da `v1.0.0`.
- **Pendências:** Push manual de `v0.23.0` para `origin` (`git push origin main --follow-tags`) quando desejado. (`cargo-audit` não estava instalado globalmente; `pnpm audit` validado com 0 vulnerabilidades e `Cargo.toml` auditado com apenas crates oficiais Tauri v2 + `windows 0.62`.)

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
- Windows DPAPI gera ciphertext não determinístico a cada chamada: ao atualizar `auth_sessions`, validar o token descriptografado e atualizar via `WHERE is_active = 1`.

## Mapa de Arquivos Principais
- `AGENTS.md` / `CONTEXTO.md` / `ETAPAS.md` / `VERSION` / `CHANGELOG.md` / `.env.example` — Regras, rotina de testes, roadmap (Etapas 0–24), SemVer e referências visuais do Hub em `assets/imagens/referencias/ref-12..14`.
- `src-tauri/src/` — `lib.rs` (Ilha + `click-through`, Hub async, Tray, GOWA hardened, SQLite v1–v9 com 21 tabelas), `vault.rs` (cofre nativo Windows DPAPI), `autostart.rs`, `email.rs` (OAuth PKCE + IMAP/SMTP TLS anti-SSRF/CRLF), `spotify.rs` (WinRT SMTC + OAuth escaped + `open_external_url` hardened) e 22 testes unitários Rust.
- `src/lib/` — `database.ts`, `tauriBridge.ts`, `voiceEngine.ts`, `mascotCustomization.ts`, `dailyBriefingService.ts`, `workoutsDb.ts`, `agendaDb.ts`, `financeUtils.ts`, `financeDb.ts`, `financeBankSync.ts`, `src/lib/security/` (`secretVault.ts`, `sanitize.ts`, `inputGuards.ts`, `security.test.ts`), `src/lib/auth/`, `src/lib/spotify/`, `src/lib/whatsapp/`, `src/lib/email/` e `src/lib/ai/`.
- `src/stores/` & `src/hooks/` — `assistantStore`, `authStore`, `mascotCustomizationStore`, `aiActivityStore`, `workoutTimerStore`, `agendaAlertStore`, `spotifyStore`, `whatsappStore`, `emailStore`, `useWorkoutTimerTick`, `useAgendaAlertWatcher`, `useSpotifyPoller`, `useInterpolatedTrackProgress`.
- `src/components/auth/` — `AuthScreen.tsx` (+ `.test.tsx`).
- `src/components/island/DynamicIsland.tsx` (+ `IslandMorningBriefingView.tsx`, `IslandAiHomeView.tsx`, `IslandChatAiSelector.tsx`, `IslandWhatsAppView.tsx`, `IslandEmailView.tsx`, `IslandIntroStage.tsx`, `IslandSpotifyMiniPlayer.tsx`, `.test.tsx`), `src/components/ui/`, `src/components/icons/`, `src/components/spotify/` e `src/components/mascot/`.
- `src/components/hub/` — `HubApp.tsx`, `HubSidebar.tsx`, `HubViews.tsx`, `MascotCustomizerStudio.tsx`, `treinos/`, `agenda/`, `financeiro/`, `spotify/`, `whatsapp/` e `email/`.
