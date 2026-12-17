# Contexto Vivo — Projeto Sexta-Feira

> **Arquivo de passagem de bastão entre chats.** Mantenha sempre curto (~70 linhas) e atualizado ao concluir cada etapa.

## Estado Atual
- **Versão:** `0.22.0`
- **Branch:** `main` (remoto `origin`: `https://github.com/bobosu10/Sexta-feira.git` — sincronizado até `v0.21.2`; `v0.22.0` commitada localmente aguardando push manual)
- **Última entrega concluída:** **Etapa 21 concluída (`v0.22.0`) — Financeiro Avançado: Cartões, Faturas, Conexão Bancária e Metas Pessoais** — migração SQLite v9 (`finance_cards`, `finance_goal_contributions`, `finance_bank_accounts` + colunas de status/cartão/fatura/deduplicação), layout Bento inspirado em `ref-12` (gráfico diário Entradas/Saídas, Lançamentos laterais com `A pagar`/`Pago`, Gastos por categoria + Orçamento, Cartões visuais + Próximas Faturas mês a mês e Metas Pessoais com cálculo mensal e histórico de aportes), importação offline OFX/CSV com categorização e deduplicação, conector Open Finance Brasil (Pluggy/Belvo) e integração na Inteligência Híbrida + Briefing Matinal; validado via `pnpm verify` (23 arquivos / 93 testes Vitest + build + 18 testes Rust).
- **Próximo passo exato:** **Etapa 22 — Auditoria e Blindagem de Segurança do Código e Dados (`v0.23.0`)** — cofre seguro Windows (DPAPI / Credential Manager) no Rust para todas as chaves/tokens, hardening Tauri v2 + CSP restritiva + validação de origens/protocolos, auditoria SQLite/parsers/entradas externas e `pnpm audit` / `cargo audit` + testes de regressão de segurança.
- **Pendências:** Push manual para `origin` (`git push && git push --tags`) quando desejado.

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
- `AGENTS.md` / `CONTEXTO.md` / `ETAPAS.md` / `VERSION` / `CHANGELOG.md` / `.env.example` — Regras, rotina de testes, roadmap (Etapas 0–24), SemVer e referências visuais do Hub em `assets/imagens/referencias/ref-12..14`.
- `src-tauri/src/lib.rs` / `src-tauri/src/autostart.rs` / `src-tauri/src/email.rs` / `src-tauri/src/spotify.rs` / `src-tauri/capabilities/default.json` — Ilha + `click-through`, `open_hub_window` async, Tray com retry no boot, autostart nativo Windows, E-mail (OAuth PKCE + IMAP/SMTP TLS), SQLite v1–v9 (21 tabelas incluindo `finance_cards`, `finance_goal_contributions` e `finance_bank_accounts`), Windows SMTC + callback OAuth PKCE + protocolo `whatsapp://` e 18 testes unitários Rust.
- `src/lib/` — `database.ts`, `tauriBridge.ts`, `voiceEngine.ts`, `mascotCustomization.ts`, `dailyBriefingService.ts` (+ `.test.ts`), `workoutsDb.ts`, `agendaDb.ts`, `financeUtils.ts`, `financeDb.ts`, `financeBankSync.ts` (+ `.test.ts`), `src/lib/auth/`, `src/lib/spotify/`, `src/lib/whatsapp/`, `src/lib/email/` e `src/lib/ai/`.
- `src/stores/` & `src/hooks/` — `assistantStore`, `authStore`, `mascotCustomizationStore`, `aiActivityStore`, `workoutTimerStore`, `agendaAlertStore`, `spotifyStore`, `whatsappStore`, `emailStore`, `useWorkoutTimerTick`, `useAgendaAlertWatcher`, `useSpotifyPoller`, `useInterpolatedTrackProgress`.
- `src/components/auth/` — `AuthScreen.tsx` (+ `.test.tsx`).
- `src/components/island/DynamicIsland.tsx` (+ `IslandMorningBriefingView.tsx`, `IslandAiHomeView.tsx`, `IslandChatAiSelector.tsx`, `IslandWhatsAppView.tsx`, `IslandEmailView.tsx`, `IslandIntroStage.tsx`, `IslandSpotifyMiniPlayer.tsx`, `.test.tsx`), `src/components/ui/`, `src/components/icons/`, `src/components/spotify/` e `src/components/mascot/`.
- `src/components/hub/` — `HubApp.tsx` (+ `.test.tsx`), `HubSidebar.tsx`, `HubViews.tsx`, `MascotCustomizerStudio.tsx`, `treinos/`, `agenda/`, `financeiro/` (`FinanceiroView.tsx`, `CashflowTab.tsx`, `CardsSection.tsx`, `GoalsPanel.tsx`, `BankSyncTab.tsx`, `PortfolioTab.tsx`, `FinanceAnalyticsTab.tsx`, `.test.tsx`), `spotify/`, `whatsapp/` e `email/`.
