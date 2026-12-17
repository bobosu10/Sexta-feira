# Contexto Vivo — Projeto Sexta-Feira

> **Arquivo de passagem de bastão entre chats.** Mantenha sempre curto (~70 linhas) e atualizado ao concluir cada etapa.

## Estado Atual
- **Versão:** `0.24.0`
- **Branch:** `main` (remoto `origin`: `https://github.com/bobosu10/Sexta-feira.git` — sincronizado até `v0.23.0`; `v0.24.0` commitada localmente aguardando push manual)
- **Última entrega concluída:** **Etapa 23 concluída (`v0.24.0`) — Revisão Geral de UX e Redesign Bento Editorial (Início e Agenda)** — página **Início** redesenhada em Bento Grid editorial (`InicioBentoDashboard.tsx` + `quickNotesDb.ts`: saudação + 4 pílulas de ação rápida `+ Tarefa`/`+ Gasto`/`+ Compromisso`/`+ Nota`, cards expressivos Financeiro/Treinos, Mini-calendário lateral, Tarefas com 4 contadores + check direto, Pulso Vivo Metas/Inbox/Spotify e Notas Rápidas) e **Agenda** evoluída (`AgendaCalendar.tsx` + `agendaUtils.ts`: feriados nacionais e datas especiais brasileiras fixas/móveis, criação rápida `+` por dia, legenda interativa de categorias e visão Lista); validado via `pnpm verify` (24 arquivos / 100 testes Vitest + build + 22 testes Rust).
- **Próximo passo exato:** **Etapa 24 — Otimização 24/7, Configurações Completas e Release Final (`v1.0.0`)** — auditoria de consumo de RAM/CPU em idle + suspensão inteligente de animações/shaders, tela de Configurações completa (cores de luz, sons, atalhos, briefing, permissões `Always`, conta/logout, backup/restauração do SQLite e status do cofre DPAPI), sidecar `gowa.exe` (`externalBin`) e build do instalador Windows (`.exe`/`.msi`) para release `v1.0.0`.
- **Pendências:** Push manual de `v0.24.0` para `origin` (`git push origin main --follow-tags`) quando desejado.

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
- `src/lib/` — `database.ts`, `tauriBridge.ts`, `voiceEngine.ts`, `mascotCustomization.ts`, `dailyBriefingService.ts`, `quickNotesDb.ts`, `workoutsDb.ts`, `agendaUtils.ts`/`agendaDb.ts`, `financeUtils.ts`/`financeDb.ts`/`financeBankSync.ts`, `src/lib/security/`, `src/lib/auth/`, `src/lib/spotify/`, `src/lib/whatsapp/`, `src/lib/email/` e `src/lib/ai/`.
- `src/stores/` & `src/hooks/` — `assistantStore`, `authStore`, `mascotCustomizationStore`, `aiActivityStore`, `workoutTimerStore`, `agendaAlertStore`, `spotifyStore`, `whatsappStore`, `emailStore`, `useWorkoutTimerTick`, `useAgendaAlertWatcher`, `useSpotifyPoller`, `useInterpolatedTrackProgress`.
- `src/components/auth/` — `AuthScreen.tsx` (+ `.test.tsx`).
- `src/components/island/DynamicIsland.tsx` (+ `IslandMorningBriefingView.tsx`, `IslandAiHomeView.tsx`, `IslandChatAiSelector.tsx`, `IslandWhatsAppView.tsx`, `IslandEmailView.tsx`, `IslandIntroStage.tsx`, `IslandSpotifyMiniPlayer.tsx`, `.test.tsx`), `src/components/ui/`, `src/components/icons/`, `src/components/spotify/` e `src/components/mascot/`.
- `src/components/hub/` — `HubApp.tsx`, `HubSidebar.tsx`, `HubViews.tsx`, `InicioBentoDashboard.tsx`, `MascotCustomizerStudio.tsx`, `treinos/`, `agenda/` (`AgendaView.tsx`, `AgendaCalendar.tsx`, `AgendaFormPanel.tsx`, `.test.tsx`), `financeiro/`, `spotify/`, `whatsapp/` e `email/`.
