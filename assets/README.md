# Assets — Projeto Sexta-Feira

Diretório central para todos os recursos visuais, sonoros, tipográficos e de animação do assistente **Sexta-Feira**.

## Estrutura de Pastas

```text
assets/
├── animacoes/
│   ├── mascote/          # Animações de estados do mascote (.riv, .lottie, .json, .svg)
│   └── ui/               # Microinterações de interface, loaders e transições
├── efeitos-sonoros/
│   ├── ui/               # Cliques sutis, abrir/fechar ilha, troca de aba (.ogg, .mp3)
│   ├── estados/          # Sons de estado (acordar, pensando, digitando, sucesso)
│   └── notificacoes/     # Alertas suaves de agenda, treinos e metas financeiras
├── imagens/
│   ├── mascote/          # Ilustrações estáticas, expressões base e avatares (.svg, .webp, .png)
│   ├── branding/         # Logo do Sexta-Feira, ícones do app (.ico, .png) e System Tray
│   ├── modulos/          # Banners e ilustrações das abas (Treinos, Agenda, Financeiro)
│   └── referencias/      # Referências visuais de inspiração do projeto
├── icones/               # Ícones SVG customizados da ilha e menu lateral
├── fontes/               # Arquivos de fontes locais (.woff2) para uso 100% offline
└── projetos-fonte/       # Arquivos editáveis originais (.rev, .fig, .blend, .aep, .aup3)
```

## Padrões de Nomenclatura e Leveza

- **Nomes de arquivos:** use sempre `kebab-case`, letras minúsculas e sem acentos ou espaços (ex.: `mascote-acenando.riv`, `som-ilha-abrir.ogg`).
- **Animações:** priorize `.riv` (Rive), `.lottie` (dotLottie) ou `.svg` animado via código. Evite GIFs ou vídeos pesados para preservar baixo uso de RAM e CPU.
- **Imagens:** prefira `.svg` para elementos vetoriais e `.webp` otimizado para imagens rasterizadas.
- **Efeitos sonoros:** priorize `.ogg` ou `.mp3` curtos (< 50 KB por micro-som, normalizados em volume suave).
- **Fontes:** utilize formato `.woff2` para carregamento instantâneo e menor tamanho no instalador.
