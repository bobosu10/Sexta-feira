# Contexto Vivo — Projeto Sexta-Feira

> **Arquivo de passagem de bastão entre chats.** Mantenha sempre curto (~70 linhas) e atualizado ao concluir cada etapa.

## Estado Atual
- **Versão:** `0.9.1`
- **Branch:** `main` (remoto `origin`: `https://github.com/bobosu10/Sexta-feira.git` — sincronizado até `v0.7.0`; `v0.8.0`–`v0.9.1` prontos localmente)
- **Última entrega concluída:** **Refino Minimalista da Ilha & Retorno do Hub (`v0.9.1`)** — sempre não intrusiva com atalho único **`Win + Alt + Espaço`** (sem botão Pin nem `X`), fechamento automático do chat ao clicar fora (`island:blur` + `mousedown`), fundo preto puro em repouso com realce roxo apenas no hover, mini-mascotes em grade **2×2** sem mãozinhas em repouso (inclusive no mascote principal), animação fluida de encolhimento ao fechar o Hub (`hub:closing` → `island:hub-returned`) e estados 100% automáticos exibindo badge apenas para **Ouvindo**, **Digitando** e **Alerta**, validado via `pnpm verify` (31 testes Vitest + build + 5 testes Rust).
- **Próximo passo exato:** **Etapa 9 — Otimização 24/7, Polimento e Release Final (`v1.0.0`)** (auditoria de consumo RAM/CPU em idle + suspensão inteligente de animações quando inativo, Configurações completas com cores de luz + backup/restauração do SQLite + atalhos, e geração do instalador Windows `.exe`/`.msi` para release `v1.0.0`).
- **Pendências:** Push das tags `v0.8.0`–`v0.9.1` aguardando autorização explícita do usuário.

## Comandos Essenciais
- Rodar no Windows: `pnpm tauri dev` (Chamar Sexta-Feira à frente: `Win + Alt + Espaço`)
- **Rotina obrigatória pós-mudança:** `pnpm verify` (`pnpm test` + `pnpm build` + `pnpm test:rust`)
- Sincronizar versão SemVer: `pnpm version:sync` (`node scripts/sync-version.mjs`)

## Armadilhas Evitadas (Crítico no Windows / Tauri v2)
- `WebviewWindowBuilder::build()` deve rodar em `async fn` (ou `tauri::async_runtime::spawn` no Tray) para não travar a thread principal do WebView2 no Windows.
- `sql:default` no Tauri v2 é somente leitura — `src-tauri/capabilities/default.json` exige `"sql:allow-execute"` explícito.
- Sempre verificar permissões reais em `src-tauri/gen/schemas/acl-manifests.json` ao adotar novos comandos de plugin.

## Mapa de Arquivos Principais
- `AGENTS.md` / `CONTEXTO.md` / `ETAPAS.md` / `VERSION` / `CHANGELOG.md` — Regras, rotina de testes e SemVer.
- `src-tauri/src/lib.rs` / `src-tauri/capabilities/default.json` — Ilha + `click-through`, `open_hub_window` async, Tray, SQLite v1–v4 (11 tabelas) e testes unitários Rust.
- `src/lib/` — `database.ts`, `tauriBridge.ts`, `voiceEngine.ts`, `workoutsDb.ts`, `agendaDb.ts`, `financeDb.ts` e `src/lib/ai/` (`aiConfig`, `localTools`, `noAiEngine`, `cloudAiEngine`, `assistantOrchestrator`, `aiEngines.test.ts`).
- `src/stores/` & `src/hooks/` — `assistantStore`, `workoutTimerStore`, `agendaAlertStore`, `useWorkoutTimerTick`, `useAgendaAlertWatcher`.
- `src/components/island/DynamicIsland.tsx` (+ `.test.tsx`) e `src/components/mascot/` — Ilha Dinâmica com Inteligência Híbrida, voz, timers e alertas Âmbar.
- `src/components/hub/` — `HubApp.tsx` (+ `.test.tsx`), `HubSidebar.tsx`, `HubViews.tsx` (Início + Configurações de IA), `treinos/`, `agenda/` e `financeiro/`.
