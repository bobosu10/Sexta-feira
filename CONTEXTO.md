# Contexto Vivo — Projeto Sexta-Feira

> **Arquivo de passagem de bastão entre chats.** Mantenha sempre curto (~70 linhas) e atualizado ao concluir cada etapa.

## Estado Atual
- **Versão:** `0.2.0`
- **Branch:** `main` (remoto `origin`: `https://github.com/bobosu10/Sexta-feira.git` — sincronizado até `v0.1.2`)
- **Última etapa concluída:** Etapa 2 — Esqueleto Tauri v2 + React 19 + Tailwind v4 + Motion + Zustand + plugins oficiais validados (`tsc`, `vite build`, `cargo check`).
- **Próximo passo exato:** **Etapa 3 — Ilha Dinâmica + Mascote Minimalista + Iluminação por Estado (`v0.3.0`)** (janela transparente frameless `alwaysOnTop` no topo com `click-through`, componente modular do mascote SVG + Motion inspirado no Poro, estados animados, luz dinâmica padrão roxo `#8B5CF6`, sons sutis + mudo, expansão suave com input rápido e botão para abrir Hub).
- **Pendências:** Push da tag `v0.2.0` aguardando autorização do usuário.

## Ambiente Validado no Windows
- **Node.js LTS:** `v26.15.0` (`E:\Javascript\node.exe`) · **pnpm:** `v12.29.0` (com `pnpm-workspace.yaml` -> `allowBuilds: { esbuild: true }`)
- **Rust / Cargo:** `1.100.1` (`stable-x86_64-pc-windows-msvc`) · **VS 2022 C++ Build Tools:** `17.14.37930.15` · **WebView2:** `158.0.4370.61`

## Resumo da Arquitetura Fixada
- **Ilha Dinâmica** (topo da tela, transparente, `alwaysOnTop`, `skipTaskbar`, `click-through` dinâmico): mascote minimalista inspirado no *Poro*, iluminação por estado (**roxo `#8B5CF6` padrão**), entrada rápida e botão para abrir o Hub.
- **Hub Tela Cheia** (criado sob demanda e destruído ao fechar para liberar RAM): menu lateral esquerdo com **Início**, **Treinos (Academia & Corrida)**, **Agenda & Calendário**, **Investimentos & Financeiro** e **Configurações**.
- **Inteligência Híbrida:** Modo **Sem IA (estilo Alexa)** gratuito (clima via Open-Meteo, hora, timers, cálculos, comandos locais) + Modo **IA na Nuvem (estilo Antigravity)** com escolha de provedor, modelo e nível de pensamento (*thinking/reasoning*).

## Decisões Técnicas & Armadilhas Evitadas
- **Zero resize nativo animado na Ilha:** manter tamanho máximo transparente fixo + animar via CSS/Motion com `set_ignore_cursor_events` (evita spikes de CPU no DWM do Windows).
- **Hub sob demanda:** não manter 2 WebViews abertos em idle (~35–60 MB RAM).
- **Rive Free:** exportações `.riv` no Free exibem splash screen → MVP do mascote em SVG + Motion, modular para plugar `.riv`/`.lottie` depois.
- **Sincronização SemVer:** atualizar `VERSION` e rodar `node scripts/sync-version.mjs` (ou `pnpm version:sync`).

## Mapa de Arquivos Principais
- `AGENTS.md` / `CONTEXTO.md` / `ETAPAS.md` / `VERSION` / `CHANGELOG.md` — Controle do projeto e SemVer.
- `package.json` / `pnpm-workspace.yaml` / `vite.config.ts` / `tsconfig.json` / `index.html` — Setup frontend.
- `scripts/sync-version.mjs` — Sincroniza `VERSION` em `package.json`, `Cargo.toml` e `tauri.conf.json`.
- `src/App.tsx`, `src/index.css`, `src/stores/assistantStore.ts` — UI base, tokens e store de estados/cores do mascote.
- `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, `src-tauri/capabilities/default.json`, `src-tauri/src/lib.rs` — Backend Tauri v2 + plugins (`autostart`, `global-shortcut`, `notification`, `sql`, `tray-icon`) + `set_click_through`.
- `assets/` — Recursos organizados (`imagens/branding/icon-base.png`, `imagens/referencias/`, `animacoes/`, `efeitos-sonoros/`, etc.).
