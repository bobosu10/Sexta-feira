# Contexto Vivo — Projeto Sexta-Feira

> **Arquivo de passagem de bastão entre chats.** Mantenha sempre curto (~70 linhas) e atualizado ao concluir cada etapa.

## Estado Atual
- **Versão:** `0.10.6`
- **Branch:** `main` (remoto `origin`: `https://github.com/bobosu10/Sexta-feira.git` — sincronizado até `v0.10.4`; commits locais `v0.10.5`–`v0.10.6` pendentes de push quando solicitado)
- **Última entrega concluída:** **Expansão do Roadmap — Etapas 10 a 15 (`v0.10.6`)** — adicionadas ao `ETAPAS.md` as novas etapas planejadas passo a passo: Modo Música Imersivo P&B + Letras (Etapa 10), Nova Barra Superior + Chat com seletor inferior + retorno do Hub (Etapa 11), Central de IA na Casinha + 4 Mini-Mascotes Fontes de Poder + Expandir + `Allow`/`Deny`/`Always` (Etapa 12), WhatsApp (Etapa 13), Liquid Glass inspirado em `bilalgursen/liquid-glass` (Etapa 14) e Otimização 24/7 + Release `v1.0.0` (Etapa 15).
- **Próximo passo exato:** **Etapa 10 — Modo Música Imersivo (Fundo Preto & Branco) e Letras na Ilha (`v0.11.0`)** — abrir a Ilha em modo música dedicado preto-e-branco quando estiver tocando Spotify + botão de Letra (capa à esquerda, letra à direita).
- **Pendências:** Push manual para `origin` (`v0.10.5`–`v0.10.6`) quando autorizado pelo usuário.

## Comandos Essenciais
- Rodar no Windows: `pnpm tauri dev` (Chamar Sexta-Feira à frente: `Ctrl + Shift + Espaço`)
- **Rotina obrigatória pós-mudança:** `pnpm verify` (`pnpm test` + `pnpm build` + `pnpm test:rust`)
- Sincronizar versão SemVer: `pnpm version:sync` (`node scripts/sync-version.mjs`)

## Armadilhas Evitadas (Crítico no Windows / Tauri v2)
- `WebviewWindowBuilder::build()` deve rodar em `async fn` (ou `tauri::async_runtime::spawn` no Tray) para não travar a thread principal do WebView2 no Windows.
- `sql:default` no Tauri v2 é somente leitura — `src-tauri/capabilities/default.json` exige `"sql:allow-execute"` explícito.
- Sempre verificar permissões reais em `src-tauri/gen/schemas/acl-manifests.json` ao adotar novos comandos de plugin.
- Chamadas WinRT SMTC e listener TCP OAuth no Rust devem rodar em `tauri::async_runtime::spawn_blocking` para nunca bloquear a thread de UI do WebView2.

## Mapa de Arquivos Principais
- `AGENTS.md` / `CONTEXTO.md` / `ETAPAS.md` / `VERSION` / `CHANGELOG.md` — Regras, rotina de testes e SemVer.
- `src-tauri/src/lib.rs` / `src-tauri/src/spotify.rs` / `src-tauri/capabilities/default.json` — Ilha + `click-through`, `open_hub_window` async, Tray, SQLite v1–v4 (11 tabelas), Windows SMTC + callback OAuth PKCE e 10 testes unitários Rust.
- `src/lib/` — `database.ts`, `tauriBridge.ts`, `voiceEngine.ts`, `workoutsDb.ts`, `agendaDb.ts`, `financeDb.ts`, `src/lib/spotify/` (`spotifyAuth`, `spotifyApi`, `spotifyService`, `.test.ts`) e `src/lib/ai/` (`aiConfig`, `localTools`, `noAiEngine`, `cloudAiEngine`, `assistantOrchestrator`, `aiEngines.test.ts`).
- `src/stores/` & `src/hooks/` — `assistantStore`, `workoutTimerStore`, `agendaAlertStore`, `spotifyStore`, `useWorkoutTimerTick`, `useAgendaAlertWatcher`, `useSpotifyPoller`, `useInterpolatedTrackProgress`.
- `src/components/island/DynamicIsland.tsx` (+ `IslandIntroStage.tsx`, `IslandSpotifyMiniPlayer.tsx`, `introCanvasRenderer.ts`, `.test.tsx`), `src/components/spotify/` (`SpotifyIcon.tsx`, `SpotifyWaveform.tsx`) e `src/components/mascot/`.
- `src/components/hub/` — `HubApp.tsx` (+ `.test.tsx`), `HubSidebar.tsx`, `HubViews.tsx` (Início + Configurações de IA), `treinos/`, `agenda/`, `financeiro/` e `spotify/` (`SpotifyView.tsx`, `.test.tsx`).
