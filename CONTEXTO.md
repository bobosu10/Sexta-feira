# Contexto Vivo — Projeto Sexta-Feira

> **Arquivo de passagem de bastão entre chats.** Mantenha sempre curto (~70 linhas) e atualizado ao concluir cada etapa.

## Estado Atual
- **Versão:** `0.6.0`
- **Branch:** `main` (remoto `origin`: `https://github.com/bobosu10/Sexta-feira.git` — sincronizado até `v0.5.0`; `v0.6.0` pronto localmente)
- **Última entrega concluída:** **Etapa 6 (`v0.6.0`)** — Módulo de Agenda & Calendário (visões Mensal, Semanal e Diária, CRUD de compromissos/tarefas/rotinas recorrentes com cores e categorias, Migração SQLite v3 e monitor 24/7 de alertas disparando luz Âmbar + som + notificação nativa na Ilha Dinâmica) validado via `pnpm verify` (19 testes Vitest + build + 3 testes Rust).
- **Próximo passo exato:** **Etapa 7 — Módulo de Investimentos & Financeiro (`v0.7.0`)** (controle de receitas/despesas/categorias/orçamento mensal, carteira de investimentos com Renda Fixa/Ações/FIIs/ETFs/Cripto + preço médio e metas patrimoniais, e gráficos Recharts de distribuição e evolução patrimonial).
- **Pendências:** Push da tag `v0.6.0` aguardando autorização explícita do usuário.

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
- `src-tauri/src/lib.rs` / `src-tauri/capabilities/default.json` — Ilha + `click-through`, `open_hub_window` async, Tray, SQLite v1–v3 (9 tabelas) e testes unitários Rust.
- `src/lib/database.ts`, `src/lib/workoutsDb.ts`, `src/lib/workoutUtils.ts` (+ `.test.ts`), `src/lib/agendaDb.ts`, `src/lib/agendaUtils.ts` (+ `.test.ts`) e `src/lib/tauriBridge.ts`.
- `src/stores/assistantStore.ts`, `src/stores/workoutTimerStore.ts`, `src/stores/agendaAlertStore.ts`, `src/hooks/useWorkoutTimerTick.ts` e `src/hooks/useAgendaAlertWatcher.ts`.
- `src/components/island/DynamicIsland.tsx` (+ `.test.tsx`) e `src/components/mascot/` — Ilha Dinâmica com timer de treino e alertas Âmbar da Agenda.
- `src/components/hub/HubApp.tsx` (+ `.test.tsx`), `HubSidebar.tsx`, `HubViews.tsx`, `src/components/hub/treinos/` e `src/components/hub/agenda/` (`AgendaView`, `AgendaCalendar`, `AgendaFormPanel`, `AgendaView.test.tsx`).
