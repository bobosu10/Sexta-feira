# Contexto Vivo — Projeto Sexta-Feira

> **Arquivo de passagem de bastão entre chats.** Mantenha sempre curto (~70 linhas) e atualizado ao concluir cada etapa.

## Estado Atual
- **Versão:** `0.9.0`
- **Branch:** `main` (remoto `origin`: `https://github.com/bobosu10/Sexta-feira.git` — sincronizado até `v0.7.0`; `v0.8.0`, `v0.8.1` e `v0.9.0` prontos localmente)
- **Última entrega concluída:** **Polimento de Experiência da Ilha Dinâmica (`v0.9.0`)** — Ilha agora fica atrás das janelas por padrão (`alwaysOnTop: false` + `set_always_on_bottom`) para não bloquear abas do navegador, com atalho global sem conflito **`Win + Alt + Espaço`** (e botão Pin/Tray) para trazer à frente/enviar atrás, **`Ctrl + Shift + Espaço`** trazendo à frente e expandindo, substituição das 4 bolinhas por 4 **Mini-Mascotes Orquestrados** (`MiniMascotSquad.tsx`), **animação de inicialização** maior que contrai para a pílula normal e grade `4×2` no seletor de estados sem barra de rolagem branca, validado via `pnpm verify` (31 testes Vitest + build + 5 testes Rust).
- **Próximo passo exato:** **Etapa 9 — Otimização 24/7, Polimento e Release Final (`v1.0.0`)** (auditoria de consumo RAM/CPU em idle + suspensão inteligente de animações quando inativo, Configurações completas com cores de luz + backup/restauração do SQLite + atalhos, e geração do instalador Windows `.exe`/`.msi` para release `v1.0.0`).
- **Pendências:** Push das tags `v0.8.0`, `v0.8.1` e `v0.9.0` aguardando autorização explícita do usuário.

## Comandos Essenciais
- Rodar no Windows: `pnpm tauri dev` (Expandir Ilha: `Ctrl + Shift + Espaço` · Trazer à frente / Enviar p/ trás: `Win + Alt + Espaço`)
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
