# Contexto Vivo — Projeto Sexta-Feira

> **Arquivo de passagem de bastão entre chats.** Mantenha sempre curto (~70 linhas) e atualizado ao concluir cada etapa.

## Estado Atual
- **Versão:** `0.4.1`
- **Branch:** `main` (remoto `origin`: `https://github.com/bobosu10/Sexta-feira.git` — sincronizado até `v0.3.0`; `v0.4.0` e `v0.4.1` prontos localmente)
- **Última entrega concluída:** Patch `v0.4.1` — corrigidos deadlock do WebView2 ao abrir Hub (`async fn` + `async_runtime::spawn`) e escrita SQLite (`sql:allow-execute`), mais rotina obrigatória de testes `pnpm verify` (7 testes Vitest + build + 3 testes Rust).
- **Próximo passo exato:** **Etapa 5 — Módulo de Treinos: Academia & Corrida (`v0.5.0`)** (editor/CRUD de fichas de musculação com séries/reps/carga/descanso, registro de corridas com cálculo automático de pace, mini-timer de descanso ao vivo na Ilha Dinâmica + gráficos Recharts + testes automatizados de cada botão).
- **Pendências:** Push das tags `v0.4.0` e `v0.4.1` aguardando autorização do usuário após re-teste no desktop.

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
- `vitest.config.ts` / `src/test/setup.ts` — Ambiente de testes automatizados Vitest + Testing Library.
- `src-tauri/src/lib.rs` / `src-tauri/capabilities/default.json` — Ilha + `click-through`, `open_hub_window` async, Tray, SQLite v1 e testes unitários Rust.
- `src/lib/database.ts` e `src/lib/tauriBridge.ts` — Acesso SQLite + Autostart + Notificações + eventos entre janelas.
- `src/components/island/DynamicIsland.tsx` (+ `.test.tsx`) e `src/components/mascot/` — Ilha Dinâmica e Mascote Minimalista.
- `src/components/hub/HubApp.tsx` (+ `.test.tsx`), `HubSidebar.tsx`, `HubViews.tsx` — Hub Tela Cheia e Configurações.
