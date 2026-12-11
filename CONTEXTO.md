# Contexto Vivo — Projeto Sexta-Feira

> **Arquivo de passagem de bastão entre chats.** Mantenha sempre curto (~70 linhas) e atualizado ao concluir cada etapa.

## Estado Atual
- **Versão:** `0.3.0`
- **Branch:** `main` (remoto `origin`: `https://github.com/bobosu10/Sexta-feira.git` — sincronizado até `v0.1.2`; `v0.2.0` e `v0.3.0` prontos localmente)
- **Última etapa concluída:** Etapa 3 — Ilha Dinâmica transparente no topo + click-through inteligente + Mascote Minimalista SVG/Motion com 8 estados, iluminação dinâmica (padrão roxo `#8B5CF6`) e micro-sons sutis.
- **Próximo passo exato:** **Etapa 4 — Hub em Tela Cheia + Menu Lateral + SQLite + Tray/Autostart (`v0.4.0`)** (criar janela `"hub"` sob demanda destruída ao fechar para economizar RAM, sidebar esquerda animada com Início/Treinos/Agenda/Financeiro/Configurações, banco SQLite local + migrações iniciais, System Tray com menu e toggle de iniciar com o Windows).
- **Pendências:** Push das tags `v0.2.0` e `v0.3.0` aguardando autorização explícita do usuário.

## Como Testar Localmente Agora
- App desktop real no Windows (Ilha no topo com click-through): `pnpm tauri dev`
- Preview rápido no navegador: `pnpm dev` (`http://localhost:1420`)
- Atalho global da Ilha no Windows: `Ctrl + Shift + Espaço`

## Resumo da Arquitetura Fixada
- **Ilha Dinâmica (`main`):** janela fixa `580x290` transparente no topo central, `alwaysOnTop`, `skipTaskbar`, hitbox sincronizada via `ResizeObserver` → `update_island_hitbox` (Rust watcher 40ms com DPI scaling).
- **Hub Tela Cheia (`hub` — Etapa 4):** criado sob demanda e destruído ao fechar para manter RAM baixa (~35–60 MB).
- **Inteligência Híbrida (Etapa 8):** Modo **Sem IA (estilo Alexa)** gratuito + Modo **IA na Nuvem (estilo Antigravity)** com escolha de provedor, modelo e nível de pensamento.

## Mapa de Arquivos Principais
- `AGENTS.md` / `CONTEXTO.md` / `ETAPAS.md` / `VERSION` / `CHANGELOG.md` — Controle do projeto e SemVer (`node scripts/sync-version.mjs`).
- `src-tauri/tauri.conf.json` / `src-tauri/src/lib.rs` — Janela da Ilha, posicionamento no topo central, watcher de click-through e atalho `Ctrl+Shift+Espaço`.
- `src/stores/assistantStore.ts` — Estados do mascote, paleta de luzes (padrão roxo `#8B5CF6`), expansão, mudo e modo Sem IA / IA Nuvem.
- `src/components/mascot/MascotRenderer.tsx` e `MinimalistPoroMascot.tsx` — Mascote modular SVG + Motion (8 estados, blink, olhar seguindo mouse, rim-light dinâmico).
- `src/components/island/DynamicIsland.tsx` — Pílula compacta + painel expandido estilo Dynamic Island.
- `src/lib/soundEngine.ts` e `src/lib/tauriBridge.ts` — Micro-sons procedurais Web Audio e ponte segura Tauri/browser.
