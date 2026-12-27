# Etapas do Projeto — Assistente Virtual Sexta-Feira

> **Versão atual:** `0.29.5`  
> **Legenda:** `[x]` Concluído · `[ ]` Pendente  
> Este arquivo acompanha todas as etapas principais do projeto. A cada marco concluído, marcamos os itens correspondentes, atualizamos `VERSION`, `CONTEXTO.md` e `CHANGELOG.md` e registramos a tag SemVer (`vX.Y.Z`).

---

## Etapa 0 — Planejamento, Assets e Fundação do Repositório (`v0.1.0` → `v0.1.1`)
- [x] Definir visão do produto, referências visuais e arquitetura desktop leve (Tauri v2 + React + TypeScript + Tailwind + Motion + SQLite)
- [x] Criar pasta `assets/` separada por categoria (`animacoes`, `efeitos-sonoros`, `imagens`, `icones`, `fontes`, `projetos-fonte`) e salvar referências visuais
- [x] Inicializar repositório Git na branch `main` e configurar `.gitignore`
- [x] Vincular repositório remoto GitHub (`https://github.com/bobosu10/Sexta-feira.git`)
- [x] Definir arquitetura de inteligência híbrida (Modo Sem IA estilo Alexa + Modo IA na Nuvem com seleção de modelo e nível de pensamento)
- [x] Configurar controle de versionamento SemVer (`VERSION`, `CHANGELOG.md`, `AGENTS.md`) e este checklist (`ETAPAS.md`)
- [x] Configurar sistema de continuidade entre chats com custo mínimo de créditos (`CONTEXTO.md` + regra de leitura enxuta em `AGENTS.md`)

## Etapa 1 — Preparação do Ambiente no Windows (`v0.1.2`)
- [x] Instalar e validar Node.js (LTS `v26.15.0`) e `pnpm` (`v12.29.0`)
- [x] Instalar e validar Rust (`rustc`/`cargo 1.100.1`) e Visual Studio C++ Build Tools (`17.14.37930.15`)
- [x] Validar runtime Microsoft Edge WebView2 no Windows (`158.0.4370.61`)

## Etapa 2 — Esqueleto do Aplicativo Tauri v2 + Frontend (`v0.2.0`)
- [x] Criar base do frontend com React 19 + TypeScript + Vite + Tailwind CSS v4 + Motion + Zustand
- [x] Criar backend Rust com Tauri v2 e plugins oficiais (`autostart`, `global-shortcut`, `notification`, `sql`, `tray-icon`)
- [x] Sincronizar versionamento SemVer entre `VERSION`, `package.json`, `Cargo.toml` e `tauri.conf.json`

## Etapa 3 — Ilha Dinâmica + Mascote Minimalista + Iluminação por Estado (`v0.3.0`)
- [x] Configurar janela da Ilha Dinâmica no topo da tela (`transparent`, `alwaysOnTop`, `decorations: false`, `skipTaskbar`)
- [x] Implementar `click-through` dinâmico para cliques fora da pílula passarem normalmente para o desktop
- [x] Criar componente modular do Mascote Minimalista (SVG + Motion, inspirado no Poro e referências) pronto para receber Rive/Lottie no futuro
- [x] Implementar animações dos estados: normal (respirando/piscando), acenando, pensando, digitando, ouvindo, celebrando, alerta e foco
- [x] Implementar sistema de luz dinâmica por estado com **roxo** como cor padrão
- [x] Adicionar micro-sons sutis da pasta `assets/efeitos-sonoros/` com controle de mudo na própria ilha
- [x] Implementar expansão fluida da Ilha (estilo Dynamic Island) com caixa de comando rápida e botão para abrir o Hub em Tela Cheia

## Etapa 4 — Hub em Tela Cheia + Menu Lateral + SQLite + Tray/Autostart (`v0.4.0` → `v0.4.1`)
- [x] Criar janela do Hub Tela Cheia sob demanda (destruída ao fechar para economizar RAM)
- [x] Construir layout com menu lateral esquerdo animado (Início, Treinos, Agenda, Financeiro, Configurações)
- [x] Criar banco de dados SQLite local e estrutura de tabelas/migrações
- [x] Configurar ícone na bandeja do Windows (System Tray), atalho global e inicialização automática com o PC
- [x] Corrigir abertura assíncrona do Hub no Windows, liberar escrita SQLite (`sql:allow-execute`) e instituir rotina obrigatória de testes automatizados (`pnpm verify`: Vitest + Build + `cargo test`)

## Etapa 5 — Módulo de Treinos: Academia & Corrida (`v0.5.0`)
- [x] Criar editor de treinos de musculação (fichas customizadas, exercícios, séries, repetições, carga e descanso)
- [x] Criar editor e registro de treinos de corrida (rodagem, tiros/intervalados, longão, distância, tempo e cálculo automático de pace)
- [x] Integrar timer de descanso e cronômetro de treino com exibição ao vivo na Ilha Dinâmica
- [x] Criar painel de histórico e gráficos de evolução (cargas e pace/distância)

## Etapa 6 — Módulo de Agenda & Calendário (`v0.6.0`)
- [x] Implementar calendário interativo com visões Mensal, Semanal e Diária
- [x] Implementar cadastro de compromissos, tarefas e rotinas recorrentes com cores/categorias
- [x] Integrar alertas agendados disparando notificação animada na Ilha Dinâmica (luz Âmbar + efeito sonoro)

## Etapa 7 — Módulo de Investimentos & Financeiro (`v0.7.0`)
- [x] Implementar controle de receitas, despesas, categorias e orçamento mensal
- [x] Implementar carteira de investimentos (Renda Fixa, Ações, FIIs, ETFs, Cripto, preço médio e metas)
- [x] Criar gráficos interativos de distribuição da carteira e evolução patrimonial

## Etapa 8 — Inteligência do Sexta-Feira: Modo Sem IA + IA na Nuvem (`v0.8.0` → `v0.9.9`)
- [x] Criar motor local **Sem IA (estilo Alexa)** para utilitários gratuitos e instantâneos: clima atual/previsão (Open-Meteo), hora/data, timers, cálculos, buscas rápidas e comandos locais nos módulos do app
- [x] Criar motor de **IA na Nuvem** inspirado no Antigravity: seleção de provedor, modelo, nível de pensamento (*thinking/reasoning*) e alternância fácil entre Modo Com IA e Modo Sem IA
- [x] Conectar *tool calling* da IA aos módulos locais (criar treino, agendar evento, registrar gasto/aporte, consultar resumo do dia)
- [x] Integrar estados visuais do mascote em tempo real durante as consultas (Ouvindo → Pensando → Digitando → Concluído)
- [x] Adicionar suporte opcional de voz (entrada por microfone e leitura de respostas)
- [x] Corrigir recorte inferior da Ilha Dinâmica ao responder no chat, eliminar sombra preta retangular externa e adicionar rolagem controlada em respostas longas (`v0.8.1`)
- [x] Implementar modo padrão atrás das janelas com atalho sem conflito (`Win + Alt + Espaço`) e botão Fixar, mini-mascotes orquestrados, animação de inicialização da Ilha e seletor de estados em grade 4×2 sem scrollbar (`v0.9.0`)
- [x] Refinar experiência da Ilha: sempre não intrusiva com atalho único (`Win + Alt + Espaço`), fechar chat clicando fora sem botão `X`, fundo preto puro com realce roxo apenas no hover, mini-mascotes 2×2 sem mãos em repouso, animação fluida ao fechar o Hub e estados 100% automáticos com badge apenas para Ouvindo/Digitando/Alerta (`v0.9.1`)
- [x] Implementar reconhecimento de voz nativo Windows WinRT (`pt-BR`) corrigindo erro `network` no WebView2, corrigir atalho global (`Ctrl + Shift + Espaço` com fallback e elevação foreground nativa no Windows 11) e limpar automaticamente erros temporários sem prender o mascote em amarelo/`Lembrete` (`v0.9.2`)
- [x] Corrigir chamadas repetidas do atalho `Ctrl + Shift + Espaço` via Win32 `SetWindowPos`/`AttachThreadInput` + `run_on_main_thread` e substituir microfone WinRT (`0x800455A0`) por Digitação por Voz nativa do Windows (`Win + H` via `SendInput`) com auto-envio (`v0.9.3`)
- [x] Implementar sistema nativo integrado de voz da Sexta-Feira (captura interna + VAD + Whisper local em Web Worker / transcrição Gemini & OpenAI, sem janela `Win + H`) e thread Win32 `RegisterHotKey` dedicada com verificação real `GetForegroundWindow`/`WS_EX_TOPMOST` para `Ctrl + Shift + Espaço` (`v0.9.4`)
- [x] Otimizar `[profile.dev]` no `Cargo.toml` (`debug = 0` nas dependências) reduzindo drasticamente o consumo de disco de `src-tauri/target` (`v0.9.5`)
- [x] Aprimorar intro da Ilha Dinâmica: palco limpo maior com pet principal solo centralizado, glow envolvente + partículas estelares, sequência de sorriso/aceno/bolinha expressiva e entrada final dos 4 mini-pets coloridos caminhando até o lado direito em 2×2 (`v0.9.6`)
- [x] Reescrever motor da intro em Canvas 2D HiDPI + GSAP Master Timeline (60–120 fps contínuos, galáxia 3D de 76 estrelas, morph real dos olhos, física parabólica de caminhada dos 4 mini-pets e contração contínua da pílula sem cortes até o modo compacto) e remover `<feDropShadow>` pesado do SVG (`v0.9.7`)
- [x] Adicionar animação interativa de carinho ao clicar no pet (squish, olhos felizes `^ ^`, bochechas rosadas, estrelinhas subindo e som suave) + rastreamento expressivo do mouse pelos olhos e micro-inclinação com `useSpring` sem re-renders na Ilha e no Hub (`v0.9.8`)
- [x] Ajustar atalho global `Ctrl + Shift + Espaço` para trazer a Ilha à frente no modo padrão compacto (sem expandir o chat automaticamente), com dispensa ao clicar fora, `Esc` ou repetir o atalho (`v0.9.9`)

## Etapa 9 — Integração com o Spotify (`v0.10.0` → `v0.10.5`)
- [x] Camada nativa Windows (SMTC via WinRT/Rust): detectar música atual do Spotify (título, artista, capa, estado) e controlar Play/Pause, Próxima e Anterior instantaneamente sem exigir login
- [x] Autenticação segura Spotify Web API (OAuth 2.0 PKCE + callback local efêmero no Rust + refresh automático de tokens no SQLite local)
- [x] Adicionar ícone do Spotify ao lado de Investimentos/Financeiro na barra superior da Ilha (com mini-player integrado) e na sidebar do Hub (nova aba dedicada `Spotify` com playlists, busca, curtir, volume e dispositivos)
- [x] Integrar comandos de música na Inteligência Híbrida (Modo Sem IA + *tool calling* da IA na Nuvem e voz) + testes automatizados (`pnpm verify`)
- [x] Integrar o posicionamento da Ilha Dinâmica rente ao topo da tela em formato Notch com curvas côncavas laterais sincronizadas em todos os estados (`v0.10.1`)
- [x] Refinar visual Spotify na Ilha e Hub: fundo verde com barra/controles brancos, controle de volume nativo WASAPI + Web API, barra de progresso sem delay e interativa (seek SMTC/API) e modo repouso estilo Apple com capa + ondas ao vivo no ritmo da música (`v0.10.2`)
- [x] Adicionar headset musical no pet no modo expandido, restaurar repouso limpo estilo Apple (capa + ondas) e corrigir pulo visual / sincronização pós-seek na barra de progresso (`v0.10.3` → `v0.10.4`)
- [x] Remover botão redundante `Hub` da barra superior da Ilha expandida, mantendo apenas o ícone da casinha (`Início`) para abrir o Hub (`v0.10.5`)

## Etapa 10 — Modo Música Imersivo (Fundo Preto & Branco) e Letras na Ilha (`v0.11.0`, ajuste `v0.15.2`)
- [x] Ao expandir a Ilha com música tocando no Spotify, abrir diretamente a visão dedicada de música mantendo o fundo preto puro do notch e todos os controles, barras e textos em branco de alto contraste, com destaque para a capa do álbum
- [x] Adicionar botão de **Letra** no player da Ilha: ao ativar, reposicionar a capa e controles essenciais à esquerda e exibir a letra da música ao lado direito com rolagem fluida/sincronizada (busca automática via LRCLIB + fallback amigável quando indisponível)
- [x] Permitir alternar instantaneamente pela barra superior entre o modo Música e as demais visões da Ilha sem interromper a reprodução
- [x] Corrigir centralização horizontal exata dos controles `Anterior / Play-Pause / Próxima` com grid simétrico (`1fr auto 1fr`) tanto no player compacto quanto no modo Letra (`v0.15.2`)

## Etapa 11 — Nova Barra Superior da Ilha, Visão Chat com Seletor Inferior & Retorno do Botão Hub (`v0.12.0`)
- [x] Reestruturar a barra superior da Ilha expandida com navegação interna por visões: **Casinha (Central de IA)**, **Chat**, **Música (Spotify)**, atalhos rápidos dos módulos e retorno do botão dedicado **Hub** (página inicial em Tela Cheia)
- [x] Criar a visão dedicada de **Chat** (padrão atual de conversa com/sem IA) movendo o seletor de modo e IA (`Sem IA` / provedor/modelo / nível de pensamento) para um **seletor compacto abaixo da caixa de entrada do chat**
- [x] Garantir transições suaves com Motion entre visões da Ilha mantendo hitbox (`click-through`) sincronizado no Windows

## Etapa 12 — Central de IA (Casinha), 4 Mini-Mascotes "Fontes de Poder" & Permissões Allow / Deny / Always (`v0.13.0` → `v0.13.5`)
- [x] Construir a visão da **Casinha** em dois painéis: à esquerda, a Sexta-Feira com a IA/fonte de poder ativa e o progresso em tempo real do que está executando; à direita, grade 2×2 com os **4 mini-mascotes da Sexta-Feira** como até 4 fontes de poder selecionáveis (visual limpo sem textos redundantes)
- [x] Implementar a troca de **fonte de poder** (os mini-mascotes não trocam de lugar com a Sexta-Feira — apenas energizam a aura/motor ativo dela) com **mini-animação premium de seleção** (olhos felizes `^ ^`, bounce elástico, badge de confirmação verde, partículas e brilho colorido)
- [x] Adicionar botão **Expandir (`↗`)** no cartão da IA atual para ampliar os detalhes da tarefa em andamento enquanto os outros 4 mini-mascotes se organizam **empilhados verticalmente à direita** com animação fluida de layout
- [x] Implementar o fluxo interativo de permissões **`Deny` / `Allow` / `Always`** para ações/ferramentas da IA diretamente na visão expandida da Casinha (glow âmbar + badge `!`), persistindo permissões `Always` no SQLite local
- [x] Remover bordas rígidas por toda a Ilha e Hub (superfícies soft e fluidas) e refletir a iluminação ambiente do estado/atividade atual da Sexta-Feira dentro do Chat e dos cartões da Ilha
- [x] Aumentar levemente o tamanho do pet da Sexta-Feira, adicionar efeito de brilho luminoso (shimmer + halo) ao selecionar os 4 mini-pets e corrigir corrida assíncrona que exigia 2 cliques para trocar entre as 4 IAs (`v0.13.1`)
- [x] Clarear a superfície cinza dos cartões internos sobre o fundo preto puro (`#212129`), ajustar proporção das pílulas dos 4 mini-pets (mais baixas e mais largas), remover o fundo cinza e aproximar a pilha vertical expandida dos mini-pets e adotar ícones sólidos preenchidos (`v0.13.2` → `v0.13.5`)

## Etapa 13 — Integração com WhatsApp na Ilha e no Hub (`v0.14.0` → `v0.14.7`)
- [x] Adicionar botão dedicado do **WhatsApp** na barra superior da Ilha Dinâmica e nova aba `WhatsApp` na sidebar do Hub em Tela Cheia (+ atalho na System Tray e migração SQLite v5)
- [x] Implementar camada de integração com WhatsApp (`whatsappDb`, `whatsappService`, `whatsappStore`) com envio rápido via WhatsApp Desktop (`whatsapp://`), WhatsApp Web (`wa.me`) ou Evolution API Bridge opcional, contatos favoritos, templates rápidos e histórico local
- [x] Integrar consultas e ações rápidas do WhatsApp à Inteligência Híbrida (Modo Sem IA + tool `send_whatsapp_message` protegida por `Deny`/`Allow`/`Always`) + testes automatizados (`pnpm verify`)
- [x] Implementar gateway **GOWA** (`gowaClient.ts`), os 3 toggles dedicados no Hub (`Mostrar minhas mensagens do WhatsApp`, `Marcar como lida ao abrir uma conversa`, `Iniciar GOWA automaticamente`), instalação automática em 1 clique (`install_gowa_gateway`), startup seguro em loopback (`APP_HOST=127.0.0.1` + CORS/trusted-origins), pareamento QR Code multi-dispositivo (`/devices/{id}/login` + validação real `is_logged_in`), hidratação de prévias e contagem real de mensagens não lidas na Ilha (>3 itens com scroll) e pesquisa de qualquer contato para enviar mensagem mesmo sem não lidas (`v0.14.1` → `v0.14.7`)

## Etapa 14 — Estética Liquid Glass (`bilalgursen/liquid-glass`) (`v0.15.0`)
- [x] Criar primitivas **Liquid Glass** em React 19 + Tailwind CSS v4 inspiradas em `github.com/bilalgursen/liquid-glass` (refração WebGL2 / lente especular + física spring com fallback leve em CSS e suspensão em idle para preservar baixo consumo 24/7)
- [x] Aplicar a estética Liquid Glass seletivamente nos botões e controles visualmente estratégicos da Ilha e do Hub (botão `Hub` da barra superior, `Letra` e `Chat` no Spotify, controles `Deny`/`Allow`/`Always` e Expandir `↗` na Central de IA, pílulas do seletor de IA no Chat, ações WhatsApp na Ilha e no Hub, e CTA principal do Início) preservando contraste e acessibilidade

## Etapa 15 — Customização do Mascote Sexta-Feira (Estúdio Visual, Acessórios e Ki Super Saiyajin) (`v0.16.0` → `v0.16.5`)
- [x] Adicionar botão **Customizar Sexta-Feira** na aba `Início` do Hub com transição cinematográfica de **rotação**: o conteúdo atual da aba `Início` rotaciona saindo para a esquerda enquanto o estúdio de customização entra rotacionando da direita (e transição reversa suave ao voltar)
- [x] Construir o **palco interativo à esquerda** com a Sexta-Feira em destaque grande, executando **animações divertidas aleatórias** periodicamente (piscadinha, dançando, orgulhosa com estrelinhas, apaixonada com corações, acenando, bocejando, surpresa — inspiradas em `ref-06-mascote-acessorios-e-expressoes.jpg`) e reagindo imediatamente a cada troca de visual
- [x] Construir o **catálogo de opções visuais à direita** organizado por categoria/slot (permitindo combinações compatíveis e persistência no SQLite sincronizada em tempo real com a Ilha Dinâmica):
  - **Cabeça / Cabelo:** Coroa dourada, Chapéu de Natal, Chapéu de Bruxa, Touca (`beanie`), Chapéu de Festa, Lacinho (`bow`) e **Cabelo Super Saiyajin (Goku)** (`ref-07-cabelo-super-saiyajin-goku.png`)
  - **Rosto / Olhos:** Óculos escuros e Óculos redondos
  - **Pescoço / Fantasia:** Cachecol listrado e Fantasia de Abóbora (`pumpkin`)
- [x] Implementar o **efeito especial de carregar o Ki (Dragon Ball)** (`ref-08-aura-ki-super-saiyajin.jpg`): quando equipada com o **Cabelo Super Saiyajin**, clicar na Sexta-Feira (na Ilha, no Início ou no Estúdio) tem chance aleatória de disparar aura dourada flamejante, linhas de energia subindo, tremor de poder, brilho intenso e expressão determinada
- [x] Evoluir o motor visual do mascote e dos 11 acessórios para **2.5D Matemático em Canvas HiDPI** (superelipse `n=2.7`, projeção esférica `yaw/pitch`, sombras de contato, camadas frente/trás sem contornos planos 2D e `staticPreview` com 0% CPU no catálogo) (`v0.16.1`)
- [x] Refinamento 2.5D: restaurar tamanho compacto e centralização vertical exata no modo repouso, encaixe exato na superelipse para touca/chapéus (incluindo bruxa e festa), coroa baixa aberta (`ref-11`), cabelo Goku Super Saiyajin esculpido em 2.5D volumétrico *soft-clay* (11 mechas em 3 planos com paralaxe, sem contornos 2D nem falhas), áudio real `ki-charge.mp3` e palco limpo sem rótulos de animação ou texto `Efeito Ki` (`v0.16.2` → `v0.16.5`)

## Etapa 16 — Redesign Visual Premium das Abas Treinos, Agenda e Financeiro (`v0.17.0`)
- [x] Elevar o visual da aba **Treinos** (fichas, corrida, cronômetro e evolução) ao padrão estético atual do Sexta-Feira: superfícies soft sem bordas rígidas, ações principais em Liquid Glass, hierarquia tipográfica limpa, gráficos mais legíveis e **Sexta-Feira com bandana esportiva de exercício 2.5D** no banner hero
- [x] Adicionar a **Sexta-Feira com visual de headset Spotify** em destaque no cabeçalho da aba **Música (Spotify)** (reagindo ao vivo quando há música tocando)
- [x] Elevar o visual da aba **Agenda** (visões Mensal, Semanal e Diária, cartões de compromisso e rotinas) com layout mais respirável, contrastes refinados, ações em Liquid Glass e micro-interações fluidas
- [x] Elevar o visual da aba **Financeiro** (visão geral, fluxo de caixa, orçamento e carteira) com cards modernos, métricas em destaque, ações em Liquid Glass e gráficos integrados ao tema escuro soft do Hub

## Etapa 17 — Briefing Proativo ao Iniciar o App ("Resumo para Começar o Dia") (`v0.18.0`) · *Complexidade: Baixa*
- [x] Ao iniciar o app (logo após a intro da Ilha Dinâmica), exibir a Sexta-Feira perguntando de forma amigável se você quer um **resumo de informações para começar o dia** com botões rápidos em Liquid Glass (`Quero o resumo` / `Agora não`)
- [x] Criar motor local `dailyBriefingService.ts` reunindo em segundos: **clima do dia** (Open-Meteo), **compromissos e tarefas de hoje** (Agenda), **treino sugerido / última atividade** (Treinos), **resumo financeiro/metas** (Financeiro), **mensagens não lidas** (WhatsApp) e espaço pronto para **e-mails importantes** (plugado automaticamente na Etapa 19)
- [x] Permitir gerar o resumo tanto no **Modo Sem IA** (instantâneo e gratuito) quanto refinado pelo **Modo Com IA**, com leitura opcional por voz (TTS) e opção nas Configurações para ativar/desativar a pergunta automática ao iniciar + testes automatizados (`pnpm verify`)

## Etapa 18 — Integração Real e Testes ao Vivo das IAs (`v0.19.0`) · *Complexidade: Baixa–Média*
- [x] Validar e ativar de verdade as chamadas reais dos provedores de IA (Google Gemini, OpenAI, Anthropic Claude e compatíveis OpenAI como Groq/DeepSeek) com botão de **teste de conexão em 1 clique** e diagnóstico claro de erro/chave/cota
- [x] Testar *tool calling* real ponta a ponta em todos os módulos do app (criar/consultar Treinos, Agenda, Financeiro, controlar Spotify, gerar Briefing do dia e enviar WhatsApp com o fluxo `Deny`/`Allow`/`Always`)
- [x] Validar níveis reais de pensamento (*thinking/reasoning*) por provedor/modelo, persistência do histórico de conversas no SQLite e fallback transparente para o Modo Sem IA quando offline ou sem chave
- [x] Testar entrada de voz real (microfone + transcrição Gemini/OpenAI/Whisper local) integrada às respostas ao vivo das IAs e cobrir fluxos com testes automatizados (`pnpm verify`)

## Etapa 19 — Conexão com E-mail (Gmail, Outlook & IMAP) (`v0.20.0`) · *Complexidade: Média*
- [x] Implementar camada de conexão com E-mail suportando **Gmail / Outlook** (OAuth 2.0 PKCE reutilizando callback local efêmero no Rust) e **IMAP/SMTP com Senha de App** para qualquer provedor (iCloud, Yahoo, domínio próprio), com cache/índice offline-first no SQLite
- [x] Adicionar nova aba dedicada **E-mail** no Hub (caixa de entrada filtrada por não lidos/importantes, prévia rápida, marcar como lido e resposta rápida) e atalho/contador na Ilha Dinâmica
- [x] Integrar automaticamente os **e-mails não lidos e prioritários** ao **Briefing de Início do Dia** (Etapa 17) e à Inteligência Híbrida (resumir caixa de entrada, buscar e-mail específico e rascunho/envio protegido por `Deny`/`Allow`/`Always`) + testes automatizados (`pnpm verify`)

## Etapa 20 — Tela de Login, Registro e Recuperação de Senha ("Esqueci minha senha") (`v0.21.0`) · *Complexidade: Baixa–Média*
- [x] Criar fluxo de autenticação com **Tela de Login**, link direto para **Tela de Registro** (criação de conta com nome, e-mail e senha com hash criptográfico seguro PBKDF2/WebCrypto + salt) e fluxo completo de **"Esqueci minha senha"** (redefinição via código de recuperação local ou envio de código pelo e-mail conectado na Etapa 19)
- [x] **Sessão persistente (login único):** autenticar **apenas uma vez** salvando o token/sessão localmente no SQLite; ao reiniciar o app ou o Windows, entrar direto no Sexta-Feira sem pedir login novamente — exigindo novo login **somente** quando o usuário clicar explicitamente em **Sair (Logout)** nas Configurações / perfil da sidebar
- [x] Integrar nome/avatar do usuário autenticado à saudação do Hub, Briefing Matinal e sidebar + testes automatizados cobrindo cadastro, login único persistido, logout e redefinição de senha (`pnpm verify`)

## Etapa 21 — Financeiro Avançado: Cartões, Faturas, Conexão Bancária e Metas Pessoais (`v0.22.0`) · *Complexidade: Média–Alta*
- [x] Evoluir o layout da aba **Financeiro** inspirado em `ref-12-hub-financeiro-inspiracao.jpg` (adaptado ao tema escuro soft do Sexta-Feira): gráfico mensal diário de Entradas/Saídas, painel lateral de **Lançamentos** (filtros Todos/Entradas/Saídas + `+ Nova saída` / `+ Nova entrada`), **Gastos por categoria** com barras de orçamento, seção visual de **Cartões** (cartões com bandeira, vencimento, limite e linha de **Próximas Faturas** mês a mês) e painel de **Metas**
- [x] Implementar módulo completo de **Metas Pessoais** (Casa, Carro, Viagem, Reserva de Emergência, Estudos, personalizada): ícone/capa, valor alvo, valor acumulado, prazo desejado, cálculo automático de quanto guardar por mês, histórico de aportes e barra de progresso visual persistidos no SQLite
- [x] Implementar **Conexão Bancária no Financeiro**:
  - Importação local rápida de extratos bancários (**OFX / CSV** — Nubank, Inter, Itaú, Bradesco, BB, etc.) com deduplicação inteligente e categorização automática, funcionando 100% offline-first mesmo sem API externa
  - Integração segura com **Open Finance Brasil** (via conector configurável Pluggy/Belvo com credenciais mantidas apenas localmente no PC) para sincronizar saldos, contas correntes, faturas e lançamentos
- [x] Integrar consultas de metas, cartões e saldos sincronizados à Inteligência Híbrida (Modo Sem IA + IA na Nuvem) e ao Briefing Matinal + testes automatizados (`pnpm verify`)

## Etapa 22 — Auditoria e Blindagem de Segurança do Código e Dados (`v0.23.0`) · *Complexidade: Alta*
- [x] **Cofre seguro de segredos no Windows (DPAPI / Credential Manager):** proteger todas as chaves e tokens (chaves de API de IA, tokens OAuth do Spotify, tokens/senhas de E-mail, sessão de login, credenciais Open Finance/bancárias e tokens do GOWA) via criptografia nativa do Windows no backend Rust, removendo armazenamento em texto simples e sanitizando segredos em logs/erros
- [x] **Hardening Tauri v2, CSP e comandos Rust (IPC):** auditar `src-tauri/capabilities/default.json` pelo princípio do menor privilégio, aplicar Content Security Policy (`csp`) restritiva em `tauri.conf.json`, reforçar validação de protocolos/origens (`https://`, `whatsapp://`, loopback `127.0.0.1`) e blindar comandos contra *command injection* e *path traversal*
- [x] **Segurança de SQLite, parsers e entradas externas:** revisar todas as queries SQL (100% parametrizadas), endurecer validação de imports bancários (OFX/CSV), e-mails HTML/texto, backups e payloads de APIs externas (prevenção de XSS, SSRF e injection) e reforçar travas de permissão (`Deny`/`Allow`/`Always`) em ações sensíveis da IA
- [x] **Auditoria de dependências e testes de segurança:** rodar auditoria no frontend (`pnpm audit`) e backend Rust (`cargo audit`), verificar que nenhum segredo/dado pessoal vaza no build ou repositório e adicionar testes automatizados de regressão de segurança (`pnpm verify`)

## Etapa 23 — Revisão Geral de Ideias, UX e Redesign Bento do Hub (`v0.24.0`) · *Complexidade: Alta (Transversal)*
- [x] Evoluir as páginas **Início** (`ref-14-hub-inicio-inspiracao.jpg`) e **Agenda** (`ref-13-hub-agenda-inspiracao.jpg`) com estética Bento Grid editorial de alta densidade limpa: banner de saudação personalizada com pílulas de ação rápida (`+ Tarefa`, `+ Gasto`, `+ Compromisso`, `+ Nota`), cards visuais expressivos (Financeiro, Treinos/Conteúdo, Mini-calendário lateral, Tarefas com contadores Atrasadas/Hoje/Fazendo/Feitas) e calendário mensal com destaques de feriados/datas especiais e legenda de categorias
- [x] Revisão ponta a ponta de todas as telas (Ilha Dinâmica, Login, Briefing Matinal, Central de IA, Chat, Spotify, WhatsApp, E-mail, Estúdio do Mascote, Treinos, Agenda e Financeiro) identificando oportunidades de melhoria de usabilidade, fluidez e detalhes visuais
- [x] Brainstorming e triagem de novas ideias, atalhos inteligentes e automações proativas da Sexta-Feira com base no uso real do dia a dia e implementação do pacote priorizado antes da `v1.0.0`

## Etapa 24 — Hub como Expansão em Tela Cheia da Própria Ilha Dinâmica (`v0.25.0` → `v0.25.4`) · *Complexidade: Média–Alta*
- [x] Substituir a abertura de uma janela separada do Hub (que aparece na barra de tarefas do Windows) por uma **expansão fluida em tela cheia da própria Ilha Dinâmica** (`skipTaskbar: true`, `decorations: false`), ocupando a tela inteira sem criar item na barra de tarefas
- [x] Animar a transição contínua do notch da Ilha para o Hub em tela cheia e o recolhimento suave de volta para a Ilha (via botão dedicado `Recolher para a Ilha`, tecla `Esc` ou atalho global `Ctrl + Shift + Espaço`), preservando `click-through` perfeito quando recolhida e desmontando os módulos do Hub ao recolher para manter baixo consumo de RAM 24/7
- [x] Integrar System Tray, barra superior da Ilha e navegação interna de abas (`hub:navigate`) diretamente com a expansão em tela cheia da Ilha + testes automatizados (`pnpm verify`)
- [x] Refinar fluidez da transição (`v0.25.1` → `v0.25.4`): janela transparente fixa na `work_area` com `click-through` fora da hitbox (zero resize DWM), morph físico `overflow-hidden` com cross-dissolve sem bloco preto vazio, cleanup seguro contra duplicação de listeners em StrictMode + timestamp `lastOverlayCollapseAtMs` (fim definitivo do pulso `388×82` ao recolher) e camada normal (`HWND_NOTOPMOST`) permitindo alternar livremente para Opera/outros apps

## Etapa 25 — Calendário Físico de Papel + Relógio Digital Empilhado no Cabeçalho e na Agenda (`v0.26.0` → `v0.26.1`) · *Complexidade: Média*
- [x] Substituir o bloco simples de data e horário exibido em todas as páginas (`ref-15-header-data-hora-atual.png`) por um **widget de Calendário Físico de Papel** inspirado em `ref-16-calendario-fisico-papel.png` (argolas metálicas no topo, faixa superior vermelha/temática, folha de papel com mês, dia em destaque, dia da semana e dobra curva realista no canto inferior direito)
- [x] Adicionar ao lado do dia um **Relógio Digital Grande empilhado em 2 linhas (`HH` / `MM`)** no formato de `ref-17-relogio-digital-empilhado.png`, atualizado ao vivo minuto a minuto com tipografia limpa e alto contraste
- [x] Aplicar a estética de **Calendário Físico de Folha de Papel** (argolas metálicas, cabeçalho da folha com vinco/picote, textura fibrosa de papel marfim, pilha visível de múltiplas páginas empilhadas, canto dobrado realista, tipografia editorial e carimbos de feriados) na seção **Agenda & Calendário**, com o widget posicionado abaixo do botão `Recolher` em todas as páginas + testes automatizados (`pnpm verify`)

## Etapa 26 — Foto de Perfil do Usuário (E-mail/Google + Alteração nas Configurações) (`v0.27.0`) · *Complexidade: Baixa–Média*
- [x] Exibir automaticamente a foto de perfil da conta de e-mail/Google (`avatar_url`, com fallback inteligente por e-mail/iniciais) no rodapé da barra lateral (`ref-18-avatar-perfil-sidebar.png`) e demais pontos de perfil do Hub
- [x] Adicionar seção **Foto de Perfil** na aba **Configurações** permitindo escolher/alterar uma imagem local personalizada (com recorte/redimensionamento leve em Data URL salvo no SQLite local) ou restaurar a foto do e-mail/iniciais — funcionando mesmo para quem já possui foto vinda do login por e-mail + testes automatizados (`pnpm verify`)

## Etapa 27 — Clima & Localização Precisa (Open-Meteo) + Arte Animada Rio de Janeiro Dia/Noite no Início (`v0.28.0` → `v0.28.5`) · *Complexidade: Alta*
- [x] Integrar API confiável e gratuita de clima/localização (**Open-Meteo** + geocodificação + detecção de localização aproximada com fallback offline) retornando temperatura, condição climática e horários reais de **nascer e pôr do sol (`is_day`, `sunrise`, `sunset`)** da região do usuário
- [x] Permitir definir ou atualizar a **localização exata** tanto na aba **Configurações** quanto pedindo diretamente para a **Sexta-Feira** (chat/voz no Modo Sem IA e IA na Nuvem) com persistência no SQLite
- [x] Transformar o banner hero do **Menu Inicial** (`ref-21-hero-inicio-arte-noturna.png`) mantendo todas as informações e ações existentes (`Sexta-Feira · Início`, saudação, resumo dinâmico, `+ Tarefa`, `+ Gasto`, `+ Compromisso`, `+ Nota`, `Customizar Sexta-Feira`, `Ajustar sistema` + badge ao vivo do clima/cidade) sobre uma **arte animada minimalista do Rio de Janeiro** inspirada em `ref-22-rio-arte-orla-pordosol.jpg`, `ref-23-rio-arte-pao-de-acucar.jpg` e `ref-24-rio-arte-cristo-palmeiras.jpg`:
  - **De dia (após o nascer do sol):** ilustração oficial `rio-hero-day.jpg` com movimento cinematográfico, brilho/raios do sol, reflexos dourados na baía e pássaros planando
  - **À noite (após o pôr do sol):** ilustração oficial `rio-hero-night.jpg` com céu estrelado cintilante, estrela cadente, halo da lua crescente, iluminação pulsante no Cristo Redentor, reflexos no mar e luzes cintilantes da orla + testes automatizados (`pnpm verify`)

## Etapa 28 — Agenda Estilo Outlook com Rotação 3D, Convites por E-mail e Blocos Arrastáveis (`v0.29.0` → `v0.29.4`) · *Complexidade: Alta*
- [x] Ao clicar em **Novo item** na Agenda, executar transição com **rotação 3D para a direita** (mesma fluidez da entrada em `Customizar Sexta-Feira`) levando à nova página **Agenda Studio / Outlook** inspirada em `ref-19-agenda-blocos-arrastaveis.jpg` e `ref-20-agenda-outlook-mensal.png`
- [x] Permitir configurar período de tempo (data, hora inicial/final), lista de **e-mails de participantes para notificar** (integrado ao serviço de envio de E-mail do app), cor/categoria customizável do evento e escolha clara entre **evento único** ou **rotineiro/recorrente**
- [x] Implementar grade temporal interativa com **arrastar e soltar (drag & drop)** de blocos de eventos entre diferentes faixas de horário e dias, com persistência imediata no SQLite e sincronização com os alertas da Ilha + testes automatizados (`pnpm verify`)

## Etapa 29 — Nova Aba Dieta & Mercado + Lembrete e Copo d'Água Interativo (5× 400ml) (`v0.30.0`) · *Complexidade: Média–Alta*
- [ ] Criar nova aba **Dieta & Mercado** na barra lateral do Hub com plano alimentar diário, lista de compras de mercado (com check e categorias) e painel de configuração do **lembrete diário de água** (meta diária, volume por gole/clique, intervalo de alertas na Ilha Dinâmica) persistidos no SQLite
- [ ] Criar o **widget interativo de Copo d'Água** inspirado em `ref-25-copo-agua-interativo.png` (copo translúcido com água animada, gelo, rodela de limão e marcações de volume) que **esvazia gradualmente a cada clique** registrando a hidratação — padrão de **5 cliques para esvaziar (400ml por vez = 2,0L)**, com som suave, celebração ao atingir a meta, botão de reencher e atalho visível também no **Início** + testes automatizados (`pnpm verify`)

## Etapa 30 — Sistema Completo de Efeitos Sonoros & Feedback Auditivo (`v0.31.0`) · *Complexidade: Média*
- [ ] Ampliar o `soundEngine` e a pasta `assets/efeitos-sonoros/` com trilha de micro-efeitos sonoros sutis, prazerosos e de baixíssima latência para todas as ações do app (adicionar item/tarefa/gasto, excluir/lixeira, concluir tarefa, arrastar/soltar blocos na Agenda, beber água no copo, salvar configurações, abrir/recolher Hub, trocar abas e alertas)
- [ ] Adicionar controle fino nas **Configurações** (volume dos efeitos sonoros, silenciar rapidamente, pré-visualizar sons e escolher perfil sonoro da Sexta-Feira — ex.: Minimalista Soft, Cristal/Glass ou Silencioso) persistido no SQLite
- [ ] Integrar os efeitos sonoros a todos os módulos (Ilha Dinâmica, Início, Treinos, Agenda/Outlook Studio, Financeiro, Dieta & Mercado, Spotify, WhatsApp e E-mail) respeitando o modo silenciado global + testes automatizados (`pnpm verify`)

## Etapa 31 — Integração com Discord (Mensagens, Canais, Notificações na Ilha e Rich Presence) (`v0.32.0`) · *Complexidade: Alta*
- [ ] Criar aba dedicada **Discord** no Hub e integração rápida na **Ilha Dinâmica** (atalho com contador de menções/mensagens não lidas, controle rápido de voz/mute/deafen quando em call e alertas discretos)
- [ ] Conectar via **OAuth 2.0 / Discord RPC local / Bot ou Webhook seguro** (credenciais protegidas no cofre Windows DPAPI) para exibir servidores/canais favoritos, mensagens diretas/menções, enviar mensagens rápidas e ativar **Rich Presence** da Sexta-Feira no perfil do usuário
- [ ] Integrar a **Inteligência Híbrida** da Sexta-Feira ao Discord (resumir mensagens/canais, enviar avisos rápidos com confirmação e incluir destaques no Briefing do Dia) + testes automatizados (`pnpm verify`)

## Etapa 32 — Clips & Prints Rápidos (Captura de Tela, Recorte e Replay Instantâneo) (`v0.33.0`) · *Complexidade: Alta*
- [ ] Implementar captura nativa de **Prints** no Windows via backend Rust (tela cheia, janela ativa ou seleção livre de área) acionável pela **Ilha Dinâmica**, atalho global ou comando de voz/chat, copiando automaticamente para a área de transferência e salvando na pasta configurada
- [ ] Implementar gravação de **Clips** e **Replay Instantâneo** (buffer circular leve dos últimos 15s / 30s / 60s ou gravação sob demanda em MP4 com áudio do sistema/microfone via Windows Graphics Capture / FFmpeg local sem pesar na RAM/CPU)
- [ ] Criar **Galeria Rápida de Prints & Clips** no Hub e pré-visualização flutuante na Ilha Dinâmica (copiar, abrir pasta, renomear, compartilhar no Discord/WhatsApp/E-mail ou pedir para a Sexta-Feira analisar o print na hora) + testes automatizados (`pnpm verify`)

## Etapa 33 — Dropzone Inteligente na Ilha (Envio de Arquivos & Imagens para Análise e Organização) (`v0.34.0`) · *Complexidade: Alta*
- [ ] Transformar a **Ilha Dinâmica** em um **Dropzone inteligente (Drag & Drop)** que se expande suavemente ao arrastar qualquer arquivo, imagem, PDF, áudio ou documento do Windows por cima da pílula (além de botão de anexar/colar `Ctrl+V` direto na Ilha)
- [ ] Integrar análise inteligente pela **Sexta-Feira** (leitura multimodal de imagens/prints, extração de texto de PDFs/documentos, resumo rápido, detecção automática de ação como lançar gasto de nota fiscal no Financeiro ou agendar evento a partir de um convite/print)
- [ ] Permitir ao usuário **salvar e organizar os arquivos onde quiser** (escolher pasta de destino pelo seletor nativo, atalhos de pastas favoritas configuráveis ou pedir por texto/voz *"salva isso na pasta Faculdade/Provas"*) com validação segura contra *path traversal* e histórico recente + testes automatizados (`pnpm verify`)

## Etapa 34 — Otimização 24/7, Configurações Completas e Release Final (`v1.0.0`) · *Complexidade: Muito Alta (Empacotamento)*
- [ ] Auditoria de consumo de RAM/CPU em idle e suspensão inteligente de animações e shaders quando inativo
- [ ] Implementar tela de Configurações completa (cores de luz, sons, atalhos, briefing automático ao iniciar, gerenciamento de permissões `Always`, conta/logout, backup/restauração do SQLite e cofre de credenciais)
- [ ] Embutir o binário `gowa.exe` como sidecar do Tauri (`externalBin`) no instalador Windows para pareamento imediato do WhatsApp via QR Code sem downloads extras
- [ ] Gerar instalador otimizado para Windows (`.exe` / `.msi`) e lançar release `v1.0.0`
