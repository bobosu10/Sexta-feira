# Contexto Vivo — Projeto Sexta-Feira

> **Arquivo de passagem de bastão entre chats.** Mantenha sempre curto (~70 linhas) e atualizado ao concluir cada etapa.

## Estado Atual
- **Versão:** `0.7.0`
- **Branch:** `main` (remoto `origin`: `https://github.com/bobosu10/Sexta-feira.git` — sincronizado até `v0.6.0`; `v0.7.0` pronto localmente)
- **Última entrega concluída:** **Etapa 7 (`v0.7.0`)** — Módulo de Investimentos & Financeiro (Fluxo de Caixa + Orçamento Mensal, Carteira de Investimentos com Renda Fixa/Ações/FIIs/ETFs/Cripto e recálculo automático de preço médio, Metas Patrimoniais, Migração SQLite v4 com 11 tabelas e gráficos Recharts de distribuição e evolução patrimonial) validado via `pnpm verify` (24 testes Vitest + build + 3 testes Rust).
- **Próximo passo exato:** **Etapa 8 — Inteligência do Sexta-Feira: Modo Sem IA + IA na Nuvem (`v0.8.0`)** (motor local Sem IA estilo Alexa para clima Open-Meteo, hora/data, timers, cálculos e comandos nos módulos locais + motor de IA na Nuvem com seleção de provedor, modelo, nível de pensamento e *tool calling* + estados visuais em tempo real + suporte opcional de voz).
- **Pendências:** Push da tag `v0.7.0` aguardando autorização explícita do usuário.

## Comandos Essenciais
- Rodar no Windows: `pnpm tauri dev` (Atalho global da Ilha: `Ctrl + Shift + Espaço`)
- **Rotina obrigatória pós-mudança:** `pnpm verify` (`pnpm test` + `pnpm build` + `pnpm test:rust`)
- Sincronizar versão SemVer: `pnpm version:sync` (`node scripts/sync-version.mjs`)

## Armadilhas Evitadas (Crítico no Windows / Tauri v2)
- `WebviewWindowBuilder::build()` deve rodar em `async fn` (ou `tauri::async_runtime::spawn` no Tray) para não travar a thread principal do WebView2 no Windows.
- `sql:default` no Tauri v2 é somente leitura — `src-tauri/capabilities/default.json` exige `"sql:allow-execute"` explícito.
- Sempre verificar permissões reais em `src-tauri/gen/schemas/acl-manifests.json` ao adotar novos comandos de plugin.

## Mapa de Arquivos Principais
- `AGENTS.md` / `CONTEXTO.md` / `ETAPAS.md` / `VERSION` / `CHANGELOG.md` — Regras, rotina de testes e SemVer.
- `src-tauri/src/lib.rs` / `src-tauri/capabilities/default.json` — Ilha + `click-through`, `open_hub_window` async, Tray, SQLite v1–v4 (11 tabelas) e testes unitários Rust.
- `src/lib/` — `database.ts`, `tauriBridge.ts`, `workoutsDb.ts` / `workoutUtils.ts`, `agendaDb.ts` / `agendaUtils.ts`, `financeDb.ts` / `financeUtils.ts`.
- `src/stores/` & `src/hooks/` — `assistantStore`, `workoutTimerStore`, `agendaAlertStore`, `useWorkoutTimerTick`, `useAgendaAlertWatcher`.
- `src/components/island/DynamicIsland.tsx` (+ `.test.tsx`) e `src/components/mascot/` — Ilha Dinâmica com timer de treino e alertas Âmbar da Agenda.
- `src/components/hub/` — `HubApp.tsx` (+ `.test.tsx`), `HubSidebar.tsx`, `HubViews.tsx`, `treinos/`, `agenda/` e `financeiro/` (`FinanceiroView`, `CashflowTab`, `PortfolioTab`, `FinanceAnalyticsTab`, `FinanceiroView.test.tsx`).
