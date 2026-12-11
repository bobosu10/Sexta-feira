# Contexto Vivo — Projeto Sexta-Feira

> **Arquivo de passagem de bastão entre chats.** Mantenha sempre curto (~70 linhas) e atualizado ao concluir cada etapa.

## Estado Atual
- **Versão:** `0.4.0`
- **Branch:** `main` (remoto `origin`: `https://github.com/bobosu10/Sexta-feira.git` — sincronizado até `v0.3.0`; `v0.4.0` pronto localmente)
- **Última etapa concluída:** Etapa 4 — Hub em Tela Cheia sob demanda + Menu Lateral animado + Banco SQLite local (8 tabelas, migração v1) + System Tray + Autostart/Notificações.
- **Próximo passo exato:** **Etapa 5 — Módulo de Treinos: Academia & Corrida (`v0.5.0`)** (editor/CRUD de fichas de musculação com séries/reps/carga/descanso, registro de corridas com cálculo automático de pace, mini-timer de descanso rodando ao vivo na Ilha Dinâmica + gráficos de evolução com Recharts).
- **Pendências:** Push da tag `v0.4.0` aguardando autorização do usuário.

## Como Rodar Localmente
- App desktop Windows (Ilha + Tray + Hub + SQLite real): `pnpm tauri dev`
- Atalho global da Ilha: `Ctrl + Shift + Espaço` · Clique esquerdo no ícone da bandeja expande/recolhe a Ilha.

## Resumo da Arquitetura Ativa
- **Ilha Dinâmica (`main`):** janela fixa `580x290` transparente no topo central com `click-through` via watcher 40ms em Rust; nunca carrega o bundle do Hub (lazy code-splitting).
- **Hub Tela Cheia (`hub`):** criado sob demanda via `open_hub_window(tab)` e destruído ao fechar para devolver 100% da RAM ao Windows.
- **Banco SQLite (`sqlite:sexta_feira.db`):** migração v1 automática no Rust com 8 tabelas (`app_settings`, `workout_plans`, `workout_exercises`, `workout_logs`, `agenda_events`, `finance_transactions`, `finance_investments`, `finance_goals`).
- **Sincronização entre janelas:** `broadcastSettings` / `onSettingsUpdated` mantêm `muted` e `assistantMode` sincronizados entre Hub e Ilha em tempo real.

## Mapa de Arquivos Principais
- `AGENTS.md` / `CONTEXTO.md` / `ETAPAS.md` / `VERSION` / `CHANGELOG.md` — Controle do projeto e SemVer (`node scripts/sync-version.mjs`).
- `src-tauri/src/lib.rs` — Ilha + `click-through`, `open_hub_window`, System Tray, `Ctrl+Shift+Espaço` e migrações SQLite v1.
- `src/lib/database.ts` e `src/lib/tauriBridge.ts` — Acesso SQLite + Autostart + Notificações + eventos entre janelas.
- `src/components/island/DynamicIsland.tsx` — Ilha Dinâmica conectada ao Hub e às preferências no SQLite.
- `src/components/mascot/` — Mascote minimalista SVG + Motion (8 estados, luz padrão roxo `#8B5CF6`, pronto para `.riv`/`.lottie`).
- `src/components/hub/` — `HubApp.tsx`, `HubSidebar.tsx` e `HubViews.tsx` (Início, Treinos, Agenda, Financeiro, Configurações).
