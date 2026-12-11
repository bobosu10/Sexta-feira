# Contexto Vivo — Projeto Sexta-Feira

> **Arquivo de passagem de bastão entre chats.** Mantenha sempre curto (~70 linhas) e atualizado ao concluir cada etapa.

## Estado Atual
- **Versão:** `0.1.1`
- **Branch:** `main` (remoto `origin`: `https://github.com/bobosu10/Sexta-feira.git`)
- **Última etapa concluída:** Etapa 0 — Planejamento, estrutura de `assets/`, SemVer e sistema de contexto entre chats.
- **Próximo passo exato:** **Etapa 1 — Preparação do Ambiente no Windows** (verificar/instalar Node.js LTS, `pnpm`, Rust/`cargo`, Visual Studio C++ Build Tools e confirmar WebView2).
- **Pendências:** Push inicial da branch `main` e tags (`v0.1.0`, `v0.1.1`) para o GitHub aguardando autorização explícita.

## Resumo da Arquitetura Fixada
- **Produto:** Assistente pessoal desktop rodando 24/7 desde o boot do Windows.
  1. **Ilha Dinâmica** (topo da tela, transparente, `alwaysOnTop`, `skipTaskbar`, `click-through` dinâmico): mascote minimalista inspirado no *Poro* + referências, iluminação dinâmica por estado (**roxo `#8B5CF6` padrão**), entrada rápida e botão para abrir o Hub.
  2. **Hub Tela Cheia** (criado sob demanda e destruído ao fechar para liberar RAM): menu lateral esquerdo com **Início**, **Treinos (Academia & Corrida)**, **Agenda & Calendário**, **Investimentos & Financeiro** e **Configurações**.
- **Stack:** Tauri v2 (Rust + WebView2) + React 19 + TypeScript + Vite + Tailwind CSS v4 + Motion + Zustand + Radix UI + Recharts + SQLite (`tauri-plugin-sql`) + Howler.js/Web Audio.
- **Mascote:** Começa em SVG + Motion (100% gratuito, zero splash, controle direto da luz por estado), arquitetura modular pronta para `.riv`/`.lottie`.
- **Inteligência Híbrida:**
  - **Modo Sem IA (estilo Alexa):** funciona sem chave de API (clima via Open-Meteo, hora, timers, cálculos, buscas rápidas e comandos nos módulos locais).
  - **Modo Com IA na Nuvem (estilo Antigravity):** escolha de provedor, modelo e nível de pensamento (*thinking/reasoning*), com *tool calling* nos módulos locais.

## Decisões Técnicas & Armadilhas Evitadas
- **Zero resize nativo animado na Ilha:** manter tamanho máximo transparente fixo + animar via CSS/Motion com `set_ignore_cursor_events` (evita spikes de CPU no DWM do Windows).
- **Hub sob demanda:** não manter 2 WebViews abertos em idle (mantém RAM em ~35–60 MB).
- **Rive Free:** exportações `.riv` no plano gratuito exibem splash screen → por isso o MVP do mascote é em SVG + Motion.
- **Ambiente atual do PC:** `git` e `python 3.14` já instalados; faltam `node`, `pnpm`, `rustc`/`cargo` e C++ Build Tools.

## Mapa de Arquivos Principais
- `AGENTS.md` — Regras fixas do projeto (carregado automaticamente em novos chats).
- `CONTEXTO.md` — Este resumo do estado atual.
- `ETAPAS.md` — Checklist principal `[x]` / `[ ]` (Etapas 0 a 9).
- `VERSION` / `CHANGELOG.md` — Controle de versão SemVer (`X.Y.Z`).
- `assets/` — Pasta organizada (`animacoes/`, `efeitos-sonoros/`, `imagens/referencias/` com 5 refs, `icones/`, `fontes/`, `projetos-fonte/`).
