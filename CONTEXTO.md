# Contexto Vivo — Projeto Sexta-Feira

> **Arquivo de passagem de bastão entre chats.** Mantenha sempre curto (~70 linhas) e atualizado ao concluir cada etapa.

## Estado Atual
- **Versão:** `0.1.2`
- **Branch:** `main` (remoto `origin`: `https://github.com/bobosu10/Sexta-feira.git` — sincronizado até `v0.1.1`)
- **Última etapa concluída:** Etapa 1 — Ambiente Windows 100% pronto e validado para Tauri v2.
- **Próximo passo exato:** **Etapa 2 — Esqueleto do Aplicativo Tauri v2 + Frontend (`v0.2.0`)** (inicializar React 19 + TS + Vite + Tailwind CSS v4 + Motion + Zustand + backend Rust Tauri v2 com plugins oficiais e sincronizar versão `0.2.0`).
- **Pendências:** Push da tag `v0.1.2` aguardando autorização do usuário.

## Ambiente Validado no Windows
- **Node.js LTS:** `v26.15.0` (`E:\Javascript\node.exe`) · **npm:** `11.21.3`
- **pnpm:** `v12.29.0` (WinGet package)
- **Rust / Cargo:** `1.100.1` (`stable-x86_64-pc-windows-msvc`, `rustup 1.29.3`)
- **Visual Studio 2022 C++ Build Tools:** `17.14.37930.15` (VC Tools x86/x64 + Windows SDK)
- **WebView2:** `158.0.4370.61` · **Git** e **Python 3.14** instalados

## Resumo da Arquitetura Fixada
- **Produto:** Assistente pessoal desktop rodando 24/7 desde o boot do Windows.
  1. **Ilha Dinâmica** (topo da tela, transparente, `alwaysOnTop`, `skipTaskbar`, `click-through` dinâmico): mascote minimalista inspirado no *Poro* + referências, iluminação dinâmica por estado (**roxo `#8B5CF6` padrão**), entrada rápida e botão para abrir o Hub.
  2. **Hub Tela Cheia** (criado sob demanda e destruído ao fechar para liberar RAM): menu lateral esquerdo com **Início**, **Treinos (Academia & Corrida)**, **Agenda & Calendário**, **Investimentos & Financeiro** e **Configurações**.
- **Stack:** Tauri v2 (Rust + WebView2) + React 19 + TypeScript + Vite + Tailwind CSS v4 + Motion + Zustand + Radix UI + Recharts + SQLite (`tauri-plugin-sql`) + Howler.js/Web Audio.
- **Mascote:** Começa em SVG + Motion (100% gratuito, zero splash, controle direto da luz por estado), arquitetura modular pronta para `.riv`/`.lottie`.
- **Inteligência Híbrida:** Modo **Sem IA (estilo Alexa)** gratuito (clima via Open-Meteo, hora, timers, cálculos, comandos locais) + Modo **IA na Nuvem (estilo Antigravity)** com escolha de provedor, modelo e nível de pensamento (*thinking/reasoning*).

## Decisões Técnicas & Armadilhas Evitadas
- **Zero resize nativo animado na Ilha:** manter tamanho máximo transparente fixo + animar via CSS/Motion com `set_ignore_cursor_events` (evita spikes de CPU no DWM do Windows).
- **Hub sob demanda:** não manter 2 WebViews abertos em idle (mantém RAM em ~35–60 MB).
- **Rive Free:** exportações `.riv` no plano gratuito exibem splash screen → MVP do mascote em SVG + Motion.

## Mapa de Arquivos Principais
- `AGENTS.md` — Regras fixas do projeto (carregado automaticamente em novos chats).
- `CONTEXTO.md` — Este resumo do estado atual.
- `ETAPAS.md` — Checklist principal `[x]` / `[ ]` (Etapas 0 a 9).
- `VERSION` / `CHANGELOG.md` — Controle de versão SemVer (`X.Y.Z`).
- `assets/` — Pasta organizada (`animacoes/`, `efeitos-sonoros/`, `imagens/referencias/` com 5 refs, `icones/`, `fontes/`, `projetos-fonte/`).
