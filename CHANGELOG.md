# Changelog — Projeto Sexta-Feira

Todas as alterações notáveis deste projeto são documentadas neste arquivo seguindo o padrão [Semantic Versioning (SemVer)](https://semver.org/lang/pt-BR/) no formato `MAJOR.MINOR.PATCH` (`X.Y.Z`):

- **MAJOR (`X.0.0`):** mudanças incompatíveis na arquitetura, banco de dados ou APIs internas.
- **MINOR (`0.Y.0`):** novas funcionalidades, módulos ou melhorias relevantes compatíveis.
- **PATCH (`0.0.Z`):** correções de bugs, ajustes visuais pontuais ou melhorias de documentação/manutenção.

---

## [0.29.5] - 2026-12-27

### Documentação — Novas Etapas 31, 32 e 33 no Roadmap (Discord, Clips/Prints e Dropzone na Ilha)
- Adicionadas 3 novas etapas ao roadmap em `ETAPAS.md`:
  - **Etapa 31 (`v0.32.0`):** Integração com **Discord** (mensagens, canais, notificações/atalhos na Ilha e Rich Presence).
  - **Etapa 32 (`v0.33.0`):** **Clips & Prints Rápidos** (captura de tela/recorte, replay instantâneo em MP4 e galeria rápida integrada à Ilha).
  - **Etapa 33 (`v0.34.0`):** **Dropzone Inteligente na Ilha Dinâmica** (arrastar/enviar arquivos, imagens e PDFs para análise pela Sexta-Feira e salvamento/organização na pasta desejada pelo usuário).
- Release Final `v1.0.0` renumerada para **Etapa 34**.

---

## [0.29.4] - 2026-12-27

### Corrigido — Permanecer no Agenda Studio ao Excluir Compromisso
- **Exclusão sem saída abrupta (`src/components/hub/agenda/AgendaView.tsx`, `AgendaOutlookStudio.tsx`):**
  - Removido `setShowForm(false)` de `handleDelete` e fechado apenas o popover flutuante ao excluir um bloco dentro do **Agenda Studio**, mantendo o usuário na própria grade semanal (em vez de rotacionar de volta para a tela principal da Agenda).

---

## [0.29.3] - 2026-12-27

### Adicionado & Corrigido — Conexão Gmail em 1 Clique com Google + Correção do IMAP com Senha de App
- **Conexão Gmail em 1 clique com Conta Google (`src/components/hub/email/EmailView.tsx`):**
  - Adicionado botão principal **Continuar com Google** no topo da Central de E-mail reutilizando automaticamente as credenciais OAuth Google já configuradas no app (`loadSavedGoogleOAuthConfig`), permitindo autorizar leitura da caixa e envio automático de convites da Agenda sem gerar Senha de App nem configurar hosts/portas IMAP/SMTP.
- **Correções no fluxo IMAP/SMTP (`src-tauri/src/email.rs`, `src/lib/email/emailService.ts`, `src/stores/emailStore.ts`, `src/components/hub/email/EmailView.tsx`):**
  - Remoção automática de espaços de Senhas de App copiadas do Google/iCloud/Yahoo (`abcd efgh ijkl mnop` → `abcdefghijklmnop`).
  - Substituído `UID SEARCH ALL` (sujeito a timeout em caixas grandes do Gmail) por leitura direta via `* N EXISTS` + `FETCH` reverso das últimas mensagens (~100x mais rápido).
  - Corrigida a exibição de erros vindos do backend Rust/Tauri (`typeof err === "string"`), exibindo sempre o motivo real retornado pelo servidor IMAP em vez de mensagem genérica.

---

## [0.29.2] - 2026-12-27

### Corrigido — Movimentação de Blocos no WebView2 (Sem Ícone de Bloqueio) e Envio/Fallback de Convites por E-mail
- **Movimentação fluida de blocos via ponteiro (`src/components/hub/agenda/AgendaOutlookStudio.tsx`):**
  - Substituído o HTML5 `draggable` (interceptado pelo Tauri v2 / WebView2 exibindo cursor `🚫`) por arraste nativo por ponteiro (`mousedown` → `mousemove` → `mouseup`) com *hit-test* direto nos horários (`data-slot-day`/`data-slot-hour`) e silhueta luminosa em tempo real na duração exata do compromisso — clique rápido abre edição, segurar e arrastar move imediatamente para qualquer dia/horário.
  - Removida a sobreposição fantasma atrás do bloco quando o compromisso está sendo editado no mesmo horário.
- **Convites por e-mail confiáveis e sem falha silenciosa (`src/components/hub/agenda/AgendaView.tsx`, `AgendaOutlookStudio.tsx`, `src/lib/agendaUtils.ts`, `HubApp.tsx`):**
  - Quando não há conta conectada na aba **E-mail**, o popover exibe aviso claro com atalho **Conectar** e, ao salvar com convidados, abre automaticamente o convite já preenchido no **Gmail Web** (`buildGmailInviteComposeUrl`) + barra de ação rápida para reabrir ou conectar a conta para envio automático em segundo plano.
  - Quando há conta conectada na aba **E-mail**, envia automaticamente via Gmail API / Outlook Graph / SMTP e exibe o motivo exato em caso de erro.

---

## [0.29.1] - 2026-12-27

### Melhorado — Agenda Studio em Tela Cheia, Popover Flutuante Contextual, Seleção 2D por Arraste e Tema Azul-Violeta
- **Grade temporal em largura total (`src/components/hub/agenda/AgendaOutlookStudio.tsx`):**
  - Removida a divisão fixa com o formulário lateral: ao clicar em **Novo item**, a grade semanal ocupa 100% da tela para navegação limpa.
  - Ao clicar em qualquer horário (ou clicar num bloco existente), um **menu compacto flutuante (`outlook-floating-composer`)** abre posicionado automaticamente ao lado direito ou esquerdo da célula clicada (sem cortar fora da tela).
- **Seleção 2D por clique, segurar e arrastar (`computeDragSelectionRange` em `src/lib/agendaUtils.ts`):**
  - Clicar, segurar e arrastar sobre a grade envolve múltiplos horários e múltiplos dias simultaneamente com destaque luminoso e badge ao vivo (`HH:MM–HH:MM · N dias`), preenchendo automaticamente período e dias da rotina no popover compacto ao soltar o mouse.
- **Tema atmosférico azul cobalto / violeta elétrico:**
  - Aplicada paleta vibrante azul-violeta (`#2D46EB` → `#4E54F8` → `#6B5CF7`) com nuvens radiais suaves e vidro fosco em toda a barra superior, grade semanal e popover do Agenda Studio, mantendo alto contraste para blocos e textos.

---

## [0.29.0] - 2026-12-27

### Adicionado — Etapa 28: Agenda Estilo Outlook com Rotação 3D, Convites por E-mail e Blocos Arrastáveis
- **Transição 3D para o Agenda Studio (`src/components/hub/agenda/AgendaView.tsx`):**
  - Ao clicar em **Novo item** (ou `+` num dia / editar evento), a página da Agenda executa **rotação 3D suave para a direita** (mesma física do `Customizar Sexta-Feira`), abrindo o novo **Agenda Studio · Estilo Outlook** com botão de retorno em rotação reversa.
- **Agenda Studio Estilo Outlook (`src/components/hub/agenda/AgendaOutlookStudio.tsx`):**
  - **Composer completo:** período de tempo (data, hora inicial, hora final + pílulas rápidas `30m / 1h / 1h30 / 2h`), escolha clara entre **Evento único** e **Rotineiro / Recorrente** (diária, dias úteis, semanal com dias ou mensal), categoria + paleta de cores + seletor de cor livre, alerta na Ilha Dinâmica (luz Âmbar) e notas.
  - **Convites / Notificação por e-mail:** adição e remoção de chips de e-mails de participantes (`attendees_emails`), integrados ao envio real via conta conectada em `emailService.ts` (`sendEmailFromAccount`) ao salvar o evento, com feedback claro quando não há conta conectada.
  - **Grade semanal interativa com blocos arrastáveis (drag & drop):** blocos luminosos proporcionais à duração inspirados em `ref-19` e `ref-20`, preview fantasma ao vivo enquanto o usuário preenche o evento, clique em célula vazia para agendar na hora e arraste livre de qualquer bloco entre faixas horárias e dias preservando a duração original e salvando imediatamente no SQLite.
- **Banco de Dados SQLite (Migration v10 em `src-tauri/src/lib.rs`, `src/lib/agendaDb.ts`, `src/lib/agendaUtils.ts`):**
  - Nova coluna `attendees_emails` em `agenda_events` + utilitários `parseAttendeeEmails`, `moveAgendaEventToSlot`, `buildEventInviteEmailContent` e `rescheduleAgendaEventSlot` cobertos por testes automatizados.

---

## [0.28.6] - 2026-12-27

### Documentação — Nova Etapa 30 de Efeitos Sonoros no Roadmap
- Adicionada a **Etapa 30 — Sistema Completo de Efeitos Sonoros & Feedback Auditivo (`v0.31.0`)** em `ETAPAS.md` (sons dedicados para adicionar, excluir, concluir, arrastar/soltar, beber água, transições e perfil de volume nas Configurações), deslocando o empacotamento final `v1.0.0` para a **Etapa 31**.

---

## [0.28.5] - 2026-12-27

### Ajustado — Ordem Horizontal do Cabeçalho e Mini-Calendário Físico de Papel no Início
- **Posicionamento no cabeçalho do Hub (`src/components/hub/HubApp.tsx`):**
  - Controles reorganizados em linha horizontal única à direita na ordem exata **`[Recarregar]` · `[Recolher]` · `[Calendário Físico + Relógio]`**, reduzindo a altura do cabeçalho (`pt-[88px]` no `<main>`) e dando mais respiro vertical em todas as páginas.
- **Mini-calendário da página inicial alinhado ao design da Agenda (`src/components/hub/InicioBentoDashboard.tsx`, `src/components/ui/PaperCalendarClock.tsx`):**
  - Adicionado suporte ao modo `compact` em `PaperCalendarSheet` (argolas metálicas 3D, pilha de 5 páginas empilhadas, faixa vermelha com navegação `<` / `>` de mês, picote, papel marfim fibroso, tipografia serifada, destaque vermelho para hoje/finais de semana/feriados e dobra no canto inferior direito), unificando o visual do calendário do **Início** com a aba **Agenda**.

---

## [0.28.4] - 2026-12-27

### Melhorado — Cabeçalho Smoke/Translúcido Progressivo e Scrollbars Ocultas em Todo o Projeto
- **Cabeçalho smoke/translúcido em todas as páginas (`src/components/hub/HubApp.tsx`, `src/index.css`):**
  - Cabeçalho superior convertido em barra flutuante com dupla camada progressiva (`.hub-smoke-blur-veil` com `backdrop-filter: blur(20px)` mascarado verticalmente + `.hub-smoke-gradient-veil` com degradê suave de `#09090D` para transparente), eliminando o corte horizontal seco ao rolar páginas longas e conectando o topo organicamente ao conteúdo.
  - Adicionado reset automático do scroll ao trocar entre as abas do Hub e leve *frosted glass* nos controles superiores (`Atualizar` e `Recolher`).
- **Scrollbars ocultas globalmente (`src/index.css`):**
  - Barras de rolagem nativas do WebView2/Windows ocultadas em toda a aplicação (`scrollbar-width: none`, `-ms-overflow-style: none`, `*::-webkit-scrollbar { display: none }`), mantendo rolagem 100% funcional via roda do mouse, trackpad, toque e teclado.

---

## [0.28.3] - 2026-12-27

### Ajustado — Composição Vertical do Hero do Rio (Pet e Botões na Base + Cristo Sem Corte)
- **Card Hero do Início (`src/components/hub/InicioBentoDashboard.tsx`, `src/components/hub/RioHeroBackdrop.tsx`):**
  - Altura ampliada para `min-h-[416px]` e enquadramento da arte ajustado (`object-[center_26%]`) para exibir o Cristo Redentor completo (sem corte no topo) junto ao Pão de Açúcar e à baía.
  - Mascote **Sexta-Feira** e os dois botões (**Customizar Sexta-Feira** e **Ajustar sistema**) movidos para a **parte baixa direita** do card, deixando o céu e o horizonte limpos.

---

## [0.28.2] - 2026-12-27

### Ajustado — Card Hero Mais Alto e Conteúdo Expandido em Todas as Páginas do Hub
- **Card Hero do Início (`src/components/hub/InicioBentoDashboard.tsx`):** altura aumentada (`min-h-[328px]`, `px-8 py-8`) dando mais presença vertical e espaço panorâmico para as artes animadas do Rio de Janeiro (Dia e Noite).
- **Largura de conteúdo ampliada em todas as páginas do Hub (`HubApp.tsx`, `HubViews.tsx`, `AgendaView.tsx`, `TreinosView.tsx`, `FinanceiroView.tsx`, `SpotifyView.tsx`, `WhatsAppView.tsx`, `EmailView.tsx`, `MascotCustomizerStudio.tsx`):** containers expandidos de `max-w-4xl`/`5xl`/`6xl` para `max-w-[1440px]` (`max-w-[1200px]` em Configurações) com margens laterais mais enxutas, aproveitando melhor telas amplas em tela cheia.

---

## [0.28.1] - 2026-12-27

### Melhorado — Ilustrações Oficiais do Rio de Janeiro (Dia e Noite) com Camadas Animadas no Banner Inicial
- **Artes oficiais integradas (`src/assets/rio-hero-day.jpg`, `src/assets/rio-hero-night.jpg`, `src/components/hub/RioHeroBackdrop.tsx`, `src/components/hub/InicioBentoDashboard.tsx`):**
  - Substituído o SVG genérico pelas ilustrações oficiais em alta definição do Rio de Janeiro (Dia e Noite) fornecidas pelo usuário, com proporção panorâmica (`min-h-[244px]`) e *scrim* editorial assimétrico preservando o Cristo Redentor, Pão de Açúcar e a baía em destaque.
  - Adicionadas camadas de animação sincronizadas aos elementos exatos da arte: movimento cinematográfico contínuo (*Ken Burns*), *cross-fade* suave Dia ↔ Noite via Open-Meteo (`is_day`), halo e raios solares + reflexos dourados na água + pássaros no modo Dia; estrelas cintilantes, estrela cadente periódica, halo da lua crescente, aura de iluminação do Cristo, brilho na baía e luzes cintilantes da orla no modo Noite.

---

## [0.28.0] - 2026-12-26

### Adicionado — Etapa 27: Clima & Localização Precisa (Open-Meteo) + Arte Animada Rio de Janeiro Dia/Noite no Início
- **Serviço de Clima, Localização e Ciclo Solar (`src/lib/weatherService.ts`, `src/stores/weatherStore.ts`):**
  - Integração unificada com a API gratuita **Open-Meteo** + geocodificação + detecção automática de região (`GeoJS` HTTPS com fallback offline), obtendo temperatura, condição climática e horários reais de **nascer e pôr do sol (`isDay`, `sunrise`, `sunset`)**.
  - Atualização da localização exata disponível tanto na aba **Configurações** (campos **Aplicar local** e **Detectar região** + status ao vivo) quanto por comando natural no chat/voz com a **Sexta-Feira** (`set_user_location` em `noAiEngine.ts` e `localTools.ts` — ex.: *"Minha localização é Rio de Janeiro"*).
- **Arte Animada Minimalista do Rio de Janeiro no Banner do Início (`src/components/hub/RioHeroBackdrop.tsx`, `src/components/hub/InicioBentoDashboard.tsx`):**
  - Mantidas todas as informações e ações do banner inicial (`Sexta-Feira · Início`, saudação, resumo dinâmico, `+ Tarefa`, `+ Gasto`, `+ Compromisso`, `+ Nota`, `Customizar Sexta-Feira`, `Ajustar sistema`) + pílula ao vivo de clima/nascer-pôr do sol sobre uma ilustração vetorial animada do Rio de Janeiro inspirada em `ref-21..24`:
  - **Dia (`isDay = true`):** céu tropical vibrante, sol com halo e raios sutis, nuvens e pássaros, Pão de Açúcar, Morro da Urca, Cristo Redentor, mar turquesa cintilante, veleiro e palmeiras balançando suavemente ao vento.
  - **Noite (`isDay = false`):** mesmo cenário em paleta noturna com céu estrelado cintilante, lua iluminada, luzinhas suaves na orla/morros e reflexos prateados da lua na água.
- **Testes automatizados (`src/lib/weatherService.test.ts` e `src/components/hub/HubApp.test.tsx`).**

---

## [0.27.0] - 2026-12-26

### Adicionado — Etapa 26: Foto de Perfil do Usuário (Avatar do E-mail/Google + Alteração nas Configurações)
- **Avatar automático da conta de e-mail/Google (`src/lib/auth/profileAvatar.ts`, `src/lib/auth/authService.ts`, `src/lib/auth/authDb.ts`, `src/stores/authStore.ts`):**
  - O login via Google OAuth agora captura e persiste automaticamente o campo `picture` da Conta Google; contas criadas por e-mail/senha contam com fallback automático via Gravatar SHA-256 (`d=404`) e recaem suavemente para as iniciais do nome se estiver offline ou sem foto pública.
- **Componente reutilizável `UserAvatar` (`src/components/ui/UserAvatar.tsx`) na barra lateral (`src/components/hub/HubSidebar.tsx`):**
  - Rodapé da barra lateral (`ref-18`) agora exibe a foto de perfil do usuário com atalho de 1 clique para abrir a configuração de foto.
- **Controle de Foto de Perfil em Configurações (`src/components/hub/HubViews.tsx`, `src/components/hub/HubApp.tsx`):**
  - Seção **Conta & Foto de Perfil** com prévia ampliada, selo da origem ativa (`Foto personalizada`, `Foto do e-mail` ou `Iniciais`), botão **Alterar foto** (recorte/redimensionamento quadrado `256×256` salvo no SQLite local, funcionando mesmo quando já existe foto do e-mail) e botão **Usar foto do e-mail / Remover foto** para restaurar em 1 clique.
- **Testes automatizados (`src/lib/auth/profileAvatar.test.ts` e `src/components/hub/HubApp.test.tsx`).**

---

## [0.26.2] - 2026-12-26

### Planejamento e Referências Visuais — Novas Etapas 26 a 29 no Roadmap
- **8 novas referências visuais salvas em `assets/imagens/referencias/`:** `ref-18-avatar-perfil-sidebar.png`, `ref-19-agenda-blocos-arrastaveis.jpg`, `ref-20-agenda-outlook-mensal.png`, `ref-21-hero-inicio-arte-noturna.png`, `ref-22-rio-arte-orla-pordosol.jpg`, `ref-23-rio-arte-pao-de-acucar.jpg`, `ref-24-rio-arte-cristo-palmeiras.jpg` e `ref-25-copo-agua-interativo.png`.
- **Etapa 26 (`v0.27.0`):** Foto de Perfil do Usuário (avatar automático do e-mail/Google + opção nas Configurações para alterar/personalizar).
- **Etapa 27 (`v0.28.0`):** Clima & Localização Precisa (API Open-Meteo + atualização via chat/Configurações) + Arte Animada Minimalista do Rio de Janeiro (Dia/Noite conforme nascer/pôr do sol) no banner do Menu Inicial.
- **Etapa 28 (`v0.29.0`):** Agenda Estilo Outlook com rotação 3D para a direita ao clicar em `Novo item`, convites por e-mail, cores/recorrência e blocos de eventos arrastáveis entre horários.
- **Etapa 29 (`v0.30.0`):** Nova aba **Dieta & Mercado** + lembrete diário de hidratação com widget interativo de **Copo d'Água** que esvazia em 5 cliques (`400ml` por vez).
- **Etapa 30 (`v1.0.0`):** Otimização 24/7, Configurações Completas e Release Final renumerada.

---

## [0.26.1] - 2026-12-25

### Refinado — Widget Abaixo de Recolher e Pilha Realista de Páginas de Papel no Calendário
- **Reposicionamento no cabeçalho (`src/components/hub/HubApp.tsx`):**
  - Movido o `PaperCalendarClock` para ficar alinhado **diretamente abaixo** dos botões `Atualizar` / `Recolher` no canto superior direito de todas as páginas, em vez de ao lado.
- **Estética tátil de pilha de páginas de papel (`src/components/ui/PaperCalendarClock.tsx`, `src/components/hub/agenda/AgendaCalendar.tsx`):**
  - Adicionada textura orgânica de fibra de papel (`feTurbulence` SVG leve), vinco + linha de picote logo abaixo da encadernação vermelha, **pilha visível de 5 folhas empilhadas** com bordas e leve angulação natural na base e lateral direita do calendário da Agenda (e 3 folhas empilhadas sob o widget do cabeçalho/hero), além de canto dobrado revelando as linhas das próximas páginas do bloco por baixo.

---

## [0.26.0] - 2026-12-25

### Adicionado — Etapa 25: Calendário Físico de Papel + Relógio Digital Empilhado no Cabeçalho e na Agenda
- **Novo componente tátil de Calendário Físico + Relógio Digital Empilhado (`src/components/ui/PaperCalendarClock.tsx`):**
  - **Calendário Físico de Papel (inspirado em `ref-16`):** argolas metálicas 3D prateadas no topo perfurando a encadernação, faixa superior vermelha brilhante, folha de papel marfim em camadas com tipografia editorial serifada (mês, dia em destaque e dia da semana), animação suave de virada ao trocar a data e **canto inferior direito dobrado realista em SVG** com sombra projetada.
  - **Relógio Digital Grande empilhado em 2 linhas (`HH` / `MM`, inspirado em `ref-17`):** posicionado ao lado do dia no calendário com dígitos limpos em `tabular-nums`, atualizado ao vivo a cada segundo.
- **Cabeçalho global de todas as páginas do Hub (`src/components/hub/HubApp.tsx`):**
  - Substituído o texto simples de data/hora (`ref-15`) pelo `PaperCalendarClock` (`variant="header"`), clicável para abrir diretamente a aba **Agenda & Calendário** a partir de qualquer tela.
- **Folha de Calendário Físico aplicada à seção Agenda & Calendário (`src/components/hub/agenda/AgendaView.tsx`, `src/components/hub/agenda/AgendaCalendar.tsx`):**
  - Banner hero da Agenda atualizado com `PaperCalendarClock` (`variant="hero"`) acompanhando dinamicamente o dia selecionado no calendário + relógio digital empilhado grande ao lado.
  - Novo `PaperCalendarSheet` envolvendo todas as visões (**Mensal**, **Semanal**, **Diária** e **Lista**) como uma folha física de calendário de mesa/parede: 10 argolas metálicas, faixa vermelha de encadernação, folha marfim em camadas, tipografia de alto contraste, fins de semana e hoje carimbados em vermelho, feriados brasileiros em destaque e canto inferior direito dobrado.
- **Testes automatizados (`PaperCalendarClock.test.tsx`, `HubApp.test.tsx`, `AgendaView.test.tsx`):** cobertura completa do widget, navegação ao clicar no calendário do cabeçalho e renderização da folha física na Agenda.

---

## [0.25.4] - 2026-12-25

### Corrigido — Fim do Pulso 388×82 em StrictMode e Cross-Dissolve Sem Bloco Preto Vazio
- **Causa raiz do pulso "pequena → maior → pequena" encontrada no vídeo (`src/components/island/DynamicIsland.tsx`, `src/stores/hubOverlayStore.ts`, `src/App.tsx`):**
  - Em `React.StrictMode` (`pnpm tauri dev`), o listener assíncrono `onIslandHubReturned` registrava duas instâncias (a primeira vazava porque o cleanup rodava antes do `.then()` resolver): a 1ª consumia `skipNextReturnBanner` e a 2ª disparava `isHubReturning` (`388×82` por 420ms) sobrepondo dois rótulos `"Sexta-Feira"`.
  - Corrigido o cancelamento seguro (`cancelled = true`) dos listeners assíncronos `onIslandHubReturned` e `onHubExpand`, e substituída a flag consumível por timestamp idempotente `lastOverlayCollapseAtMs` (+ teste de regressão em `DynamicIsland.test.tsx`).
- **Cross-dissolve contínuo sem retângulo preto vazio (`src/components/hub/HubApp.tsx`, `src/App.tsx`):**
  - Na abertura, a casca do Hub agora faz fade-in suave (`0 → 1` em `0.18s`) com o conteúdo do Hub já surgindo aos `0.04s` (em vez de um bloco preto sólido vazio antes da interface aparecer).
  - No recolhimento (`0.46s`–`0.48s`), a `DynamicIsland` reaparece suavemente sob o morph aos `160ms` enquanto o Hub dissolve (`times: [0, 0.56, 1]`), eliminando o vazio preto intermediário.

---

## [0.25.3] - 2026-12-24

### Corrigido — Arquitetura Zero-Resize na Área Útil (Fim Definitivo do Glitch DWM e do Pulso ao Recolher)
- **Superfície transparente fixa na `work_area` sem redimensionamentos DWM (`src-tauri/src/lib.rs`):**
  - Substituído o redimensionamento repetido da janela `main` entre `640×620` e `work_area` (que fazia o Windows DWM esticar a textura anterior do WebView2 na abertura e gerava o pulso de layout no recolhimento) por uma janela transparente fixa na `work_area` com `click-through` (`set_ignore_cursor_events(true)`) fora da hitbox da pílula em repouso.
  - Abrir ou recolher o Hub agora não redimensiona nem reposiciona a superfície nativa do WebView2 — apenas alterna `click-through` e camada de foco (`HWND_NOTOPMOST` no Hub / `HWND_BOTTOM` em repouso).
- **Morph físico `overflow-hidden` sem `clip-path` e sem reflow interno (`src/components/hub/HubApp.tsx`, `src/components/island/DynamicIsland.tsx`, `src/App.tsx`):**
  - O container do Hub agora nasce fisicamente nas dimensões exatas da Ilha (`originBounds.width × originBounds.height` com `overflow: hidden`) e expande suavemente até `viewportSize` enquanto o conteúdo interno permanece travado em `100vw × 100vh` (zero reflow interno e fisicamente impossível piscar em tela cheia no frame 0).
  - Desativado o `layout` FLIP da `DynamicIsland` enquanto o Hub está aberto/recolhendo, eliminando completamente o efeito da pílula aumentar e encolher novamente após o recolhimento.

---

## [0.25.2] - 2026-12-24

### Corrigido & Refinado — Zero Flash na Abertura do Hub e Recolhimento Direto para Música/Repouso
- **Eliminação completa do glitch/pisca de 1 frame ao abrir o Hub (`src-tauri/src/lib.rs`, `src/lib/tauriBridge.ts`, `src/components/hub/HubApp.tsx`):**
  - Adicionado `set_window_rect_atomic` usando uma única chamada Win32 `SetWindowPos` para mover e redimensionar a janela em um único frame do compositor DWM (tanto ao expandir quanto ao recolher).
  - O evento `hub:expand` agora envia as dimensões lógicas alvo da área útil do monitor e o `HubApp` aguarda o viewport do WebView2 estabilizar (invisível enquanto a Ilha permanece intacta no topo) antes de iniciar o morph `clip-path`, eliminando o flash em tela cheia.
- **Recolhimento contínuo sem troca brusca para o modo música (`src/stores/hubOverlayStore.ts`, `src/App.tsx`, `src/components/island/DynamicIsland.tsx`, `src/components/hub/HubApp.tsx`):**
  - A `DynamicIsland` sincroniza o tamanho real da pílula de repouso (`236×48` com música tocando no Spotify, `310×48` com timer, `332×48` em alerta ou `264×48` padrão) para que o Hub contraia diretamente até as dimensões exatas da pílula ativa, com cross-fade suave no final (`0.56s`–`0.62s`).
  - Removido o desvio intermediário pelo banner da Sexta-Feira (`388×82`) ao recolher com música tocando ou durante o morph interno da Ilha, garantindo transição direta e fluida para o modo música compacto (+ teste automatizado em `DynamicIsland.test.tsx`).

---

## [0.25.1] - 2026-12-24

### Corrigido & Refinado — Fluidez do Morph Ilha ↔ Hub e Alternância Livre entre Aplicativos
- **Alternância livre entre janelas no Windows (`src-tauri/src/lib.rs`):**
  - Adicionado `apply_hub_normal_foreground_native` (`set_always_on_top(false)` + `HWND_NOTOPMOST` + `SetForegroundWindow`) para que o Hub expandido rode na camada normal de janelas (sem ficar travado em `TOPMOST` por cima do Opera ou outros aplicativos), mantendo `skipTaskbar: true`.
  - Protegido `set_island_layer` para ignorar qualquer chamada enquanto `HubExpandedState` estiver ativo (evitando que eventos da Ilha reativem `TOPMOST`), e atualizado `Ctrl + Shift + Espaço` via `is_window_foreground` para trazer o Hub de volta à frente quando estiver atrás de outro app ou recolhê-lo suavemente para a Ilha quando já estiver em foco.
- **Morph contínuo em 60fps conectado entre estados (`src/App.tsx`, `src/stores/hubOverlayStore.ts`, `src/components/island/DynamicIsland.tsx`, `src/components/hub/HubApp.tsx`):**
  - Substituído o `scale` rápido por morph GPU em `clip-path: inset(...)` com unidades `px` homogêneas partindo exatamente das dimensões reais atuais da Ilha (seja a pílula compacta `264×48` ou o card expandido `576px`), pré-carregamento silencioso do bundle do Hub (sem piscar `Suspense`), coreografia suave do conteúdo interno (`0.56s` na abertura / `0.48s` no recolhimento) e convergência exata na pílula de retorno (`388×82`) que depois encolhe com física *spring* até o notch.

---

## [0.25.0] - 2026-12-24

### Adicionado — Etapa 24: Hub como Expansão em Tela Cheia da Própria Ilha Dinâmica (Sem Barra de Tarefas)
- **Expansão nativa da janela `main` da Ilha no Rust (`src-tauri/src/lib.rs`):**
  - Substituída a criação de uma janela separada do Hub (`WebviewWindowBuilder("hub")`, que aparecia na barra de tarefas do Windows) por expansão direta da própria Ilha Dinâmica (`skipTaskbar: true`, `decorations: false`) para a área útil total do monitor (`work_area`), mantendo zero ícones extras na barra de tarefas.
  - Novo estado `HubExpandedState`, comando `close_hub_to_island` (restaurando a Ilha para `640×620` centralizada no topo e emitindo `island:hub-returned`), suspensão automática do `click-through` e de `island:blur` enquanto o Hub está expandido, e suporte ao atalho global `Ctrl + Shift + Espaço` / System Tray para recolher ou expandir diretamente na aba desejada.
- **Transição morph contínua e baixo consumo de RAM (`src/App.tsx`, `src/stores/hubOverlayStore.ts`, `src/lib/tauriBridge.ts`, `src/components/hub/HubApp.tsx`):**
  - O `DynamicIsland` permanece leve em memória enquanto o `HubApp` é montado sob demanda dentro da própria janela da Ilha com morph a partir do topo (`transformOrigin: 50% 0%`) e desmontado ao recolher.
  - Botão dedicado **Recolher** (`Recolher para a Ilha`) no cabeçalho do Hub (e também na tela de Login quando expandido), além da tecla **`Esc`** (fora de inputs) para retornar suavemente à pílula da Ilha.
- **Verificação:** `pnpm verify` verde — **24 arquivos / 101 testes Vitest** + build Vite/`tsc` + **23 testes Rust** (incluindo `computes_hub_fullscreen_bounds_from_monitor_work_area`).

---

## [0.24.1] - 2026-12-24

### Planejamento e Referências Visuais — Novas Etapas 24 e 25 no Roadmap
- **Novas referências salvas em `assets/imagens/referencias/`:** `ref-15-header-data-hora-atual.png`, `ref-16-calendario-fisico-papel.png` e `ref-17-relogio-digital-empilhado.png`.
- **Etapa 24 (`v0.25.0`) adicionada ao `ETAPAS.md`:** Hub como expansão em tela cheia da própria Ilha Dinâmica (`skipTaskbar: true`, sem janela separada na barra de tarefas do Windows).
- **Etapa 25 (`v0.26.0`) adicionada ao `ETAPAS.md`:** Widget de Calendário Físico de Papel + Relógio Digital Grande empilhado (`HH` / `MM`) no cabeçalho de todas as páginas e estética de folha de calendário físico aplicada à seção **Agenda & Calendário**.
- **Etapa 26 (`v1.0.0`):** Otimização 24/7, Configurações Completas e Release Final renumerada após as novas etapas.

---

## [0.24.0] - 2026-12-17

### Evolução Visual & UX — Etapa 23: Redesign Bento Grid Editorial (Início e Agenda)
- **Redesign Bento Editorial do Início (`src/components/hub/InicioBentoDashboard.tsx`, `src/lib/quickNotesDb.ts`, `HubViews.tsx`, `HubApp.tsx`):**
  - Inspirado em `ref-14-hub-inicio-inspiracao.jpg` adaptado ao tema escuro soft do Sexta-Feira: banner de saudação personalizada com resumo dinâmico do dia, mascote 2.5D interativo, preservação da transição 3D para o Estúdio de Customização e **4 pílulas de ação rápida** (`+ Tarefa`, `+ Gasto`, `+ Compromisso`, `+ Nota`) com formulário inline conectado ao SQLite.
  - Cards Bento expressivos de **Financeiro** (gradiente dinâmico + mini-gráfico de 6 meses + próximo `A pagar`), **Treinos** (sessões 30d, sparkline, corrida km e sugestão do dia) e **Mini-calendário lateral** com marcadores de eventos e feriados.
  - Linha inferior com **Tarefas** (4 contadores `Atrasadas` / `Hoje` / `Pendentes` / `Feitas` + conclusão em 1 clique), **Pulso Vivo** (alternância `Metas & Cartões` ↔ `Inbox & Som` com WhatsApp/E-mail/Spotify) e **Notas Rápidas** (fixar/excluir com persistência local).
  - Barra de status 24/7 atualizada refletindo `Conectado (21 tabelas · DPAPI)`.
- **Redesign Editorial da Agenda (`src/components/hub/agenda/AgendaCalendar.tsx`, `AgendaView.tsx`, `src/lib/agendaUtils.ts`):**
  - Inspirado em `ref-13-hub-agenda-inspiracao.jpg`: motor de **Feriados Nacionais e Datas Especiais Brasileiras** (fixos + datas móveis calculadas via algoritmo da Páscoa: Carnaval, Sexta-Feira Santa, Páscoa, Corpus Christi, Dia das Mães/Pais, Natal, Ano Novo) com destaque visual direto no calendário.
  - Botão `+` ao passar o mouse em cada dia do mês para criação rápida na data escolhida, **legenda interativa de categorias** no rodapé (clique para filtrar) e nova visão **Lista** cronológica.
- **Verificação:** `pnpm verify` verde — **24 arquivos / 100 testes Vitest** + build Vite/`tsc` + **22 testes Rust**.

---

## [0.23.0] - 2026-12-17

### Segurança e Blindagem — Etapa 22: Auditoria de Código, Cofre DPAPI e Hardening Tauri v2
- **Cofre seguro de segredos no Windows (DPAPI) (`src-tauri/src/vault.rs`, `src/lib/security/secretVault.ts`, `src/lib/database.ts`, `src/lib/auth/authDb.ts`):**
  - Criptografia nativa `CryptProtectData` / `CryptUnprotectData` (`Win32_Security_Cryptography`) com entropia dedicada (`sexta-feira-dpapi-vault-v1`), prefixo `dpapi:v1:` e limpeza de buffers sensíveis em memória após uso.
  - Proteção e migração automática transparente no SQLite para todas as chaves e tokens sensíveis: chaves de API de IA, tokens OAuth do Spotify, segredos de E-mail (`email_secret_*`), Google OAuth Client Secret, credenciais Open Finance Brasil, senha GOWA / API Key Bridge e token de sessão (`auth_sessions.token`).
  - Sanitização centralizada de segredos em logs e mensagens de erro (`src/lib/security/sanitize.ts`) redigindo `Bearer`/`Basic`, `AIza...`, `sk-...`, `gsk_...`, blobs `dpapi:v1:` e campos `client_secret`/`api_key`/`password`.
- **Hardening Tauri v2, CSP e comandos Rust (IPC) (`src-tauri/tauri.conf.json`, `src-tauri/src/lib.rs`, `src-tauri/src/spotify.rs`, `src-tauri/src/email.rs`):**
  - Aplicada **Content Security Policy (CSP)** restritiva em `tauri.conf.json` (substituindo `csp: null`) com `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'` e `'wasm-unsafe-eval'` restrito ao worker local.
  - Corrigido XSS refletido nas páginas HTML de callback OAuth (`spotify_oauth_listen`, `openrouter_oauth_listen`, `email_oauth_listen`) com `escape_html` + headers `X-Content-Type-Options: nosniff`, `Content-Security-Policy` e `Cache-Control: no-store`.
  - Blindado `start_gowa_gateway` contra *command injection* e *path traversal* (allowlist de executáveis `gowa.exe`/`whatsapp.exe`, bloqueio de `..` e portas privilegiadas `< 1024`).
  - Reforçada validação de `open_external_url` (bloqueio de bypass `http://127.0.0.1.evil.com`, credenciais embutidas e caracteres de controle), bloqueio de SSRF local/privado em `validate_mail_host` e limpeza de CRLF em headers SMTP.
- **Segurança de SQLite, parsers e entradas externas (`src/lib/database.ts`, `src/lib/security/inputGuards.ts`, `cloudAiEngine.ts`, `financeBankSync.ts`, `gowaClient.ts`, `emailDb.ts`):**
  - Removida a última interpolação de tabela em `getDashboardCounts()` com mapa de queries estáticas (100% das queries SQLite estáticas/parametrizadas).
  - Validação anti-SSRF/HTTPS (`validateSafeHttpUrl`) em URLs de IA customizada e loopback estrito no gateway GOWA; limite de 5 MB / 5.000 lançamentos e neutralização de XSS/CSV Formula Injection em extratos OFX/CSV e e-mails persistidos.
- **Auditoria e testes de regressão (`src/lib/security/security.test.ts`):**
  - `pnpm audit --audit-level=moderate`: **0 vulnerabilidades conhecidas**; varredura de segredos confirmou 0 chaves/arquivos `.db`/`.env` reais versionados.
  - `pnpm verify` verde: **24 arquivos / 98 testes Vitest** + build Vite/`tsc` + **22 testes Rust** (incluindo roundtrip real Windows DPAPI).

---

## [0.22.0] - 2026-12-17

### Adicionado — Etapa 21: Financeiro Avançado (Cartões, Faturas, Conexão Bancária e Metas Pessoais)
- **Migração SQLite v9 (`src-tauri/src/lib.rs`, `src/lib/financeDb.ts`, `src/lib/financeUtils.ts`):**
  - Novas tabelas `finance_cards`, `finance_goal_contributions` e `finance_bank_accounts` (21 tabelas totais) e colunas de status (`paid`/`pending` para `A pagar`), vínculo de cartão/fatura (`card_id`, `invoice_month`), conta bancária (`bank_account_id`), hash de deduplicação (`external_hash`) e metadados ricos de metas (`category`, `accent_color`, `notes`).
- **Novo layout Bento da aba Financeiro (`CashflowTab.tsx`, `CardsSection.tsx`, `GoalsPanel.tsx`, `FinanceiroView.tsx`):**
  - Inspirado em `ref-12-hub-financeiro-inspiracao.jpg` adaptado ao tema escuro soft do Sexta-Feira: seletor mensal no topo, **Saldo do Mês** com indicadores `Entradas` / `Saídas` / `A pagar` e **gráfico mensal diário (dias 1–31)**.
  - Painel lateral de **Lançamentos** (filtros Todos/Entradas/Saídas, botões pontilhados `+ Nova saída` / `+ Nova entrada`, alternância em 1 clique `A pagar` ↔ `Pago` e vínculo opcional ao cartão), **Gastos por categoria** com editor inline de **Orçamento** e painel de **Metas**.
  - **Cartões visuais + Próximas Faturas:** cartões estilizados (temas Nubank Roxo, Empresa Grafite, Inter, Itaú, C6, Esmeralda e Sexta-Feira Violeta) com chip, bandeira, vencimento, limite livre, faixa de **Próximas Faturas** (4 meses), gaveta `Ver fatura`, lançamento rápido na fatura e quitação em 1 clique.
- **Metas Pessoais completas (`GoalsPanel.tsx`, `PortfolioTab.tsx`):**
  - Categorias dedicadas (Reserva de Emergência, Casa, Carro, Viagem, Estudos e Personalizada) com ícones, cálculo automático de **quanto guardar por mês** até o prazo e **histórico persistido de aportes** expansível.
- **Conexão Bancária: Importação OFX/CSV + Open Finance Brasil (`src/lib/financeBankSync.ts`, `BankSyncTab.tsx`):**
  - Parser local 100% offline-first para extratos **OFX (SGML/XML)** e **CSV** (Nubank, Inter, Itaú, Bradesco, BB, Santander e genéricos) com categorização automática inteligente, detecção de saldo e deduplicação via hash determinístico.
  - Conector configurável **Open Finance Brasil (Pluggy e Belvo)** com credenciais salvas apenas localmente, teste de conexão e sincronização de contas, saldos e transações.
- **Inteligência Híbrida e Briefing Matinal (`localTools.ts`, `noAiEngine.ts`, `aiActivityStore.ts`, `dailyBriefingService.ts`, `IslandMorningBriefingView.tsx`):**
  - Novas tools `get_finance_overview` (cartões/faturas, metas e saldos bancários) e `contribute_finance_goal` (protegida por `Deny`/`Allow`/`Always`), comandos offline no Modo Sem IA (`"minhas faturas"`, `"minhas metas"`, `"saldo dos bancos"`, `"aportar 500 na meta ..."`) e resumo enriquecido no Briefing Matinal.
- **Verificação:** `pnpm verify` verde — 23 arquivos / 93 testes Vitest (incluindo `financeBankSync.test.ts` e `FinanceiroView.test.tsx` expandido) + build Vite/`tsc` + 18 testes Rust (incluindo migração v9).

---

## [0.21.2] - 2026-12-17

### Adicionado — Google OAuth 1-Clique no Estilo App Comercial (`.env.local`)
- **Credenciais oficiais do app embutidas no build (`.env.example`, `src/vite-env.d.ts`, `src/lib/auth/authService.ts`, `src/components/auth/AuthScreen.tsx`):**
  - `getBundledGoogleOAuthConfig()` e `loadSavedGoogleOAuthConfig()` passam a priorizar `VITE_GOOGLE_CLIENT_ID` e `VITE_GOOGLE_CLIENT_SECRET` definidos localmente em `.env.local` (ignorado no `.gitignore`).
  - Quando preenchido em `.env.local`, clicar em **"Entrar com o Google"** ou **"Criar conta com o Google"** abre diretamente a seleção de Conta Google no navegador em **1 clique**, sem exibir painel de configuração de Client ID.

---

## [0.21.1] - 2026-12-17

### Melhorado e Corrigido — Senha Forte, Olhinho Duplicado no WebView2 e Login/Registro com Google
- **Política de senha forte obrigatória (`src/lib/auth/authService.ts`, `src/components/auth/AuthScreen.tsx`):**
  - Validação exigindo **6+ caracteres, pelo menos 1 letra maiúscula, 1 número e 1 símbolo** no Registro e na Redefinição de Senha, acompanhada de checklist visual ao vivo durante a digitação.
- **Correção do botão de visualizar senha duplicado (`src/index.css`):**
  - Ocultados `input[type="password"]::-ms-reveal` e `::-ms-clear` do Microsoft Edge / WebView2 para manter apenas o botão único de alternância de visibilidade da Sexta-Feira.
- **Opção expressa com o Google (`authService.ts`, `authStore.ts`, `AuthScreen.tsx`):**
  - Adicionados os botões **"Entrar com o Google"** (Login) e **"Criar conta com o Google"** (Registro) usando OAuth 2.0 PKCE via callback local (`127.0.0.1:43823/callback`), reaproveitando automaticamente o Google Client ID salvo (inclusive da integração Gmail) e criando sessão única persistente.

---

## [0.21.0] - 2026-12-17

### Adicionado — Etapa 20: Tela de Login, Registro e Recuperação de Senha ("Esqueci minha senha")
- **Migração SQLite v8 + criptografia PBKDF2 (`src-tauri/src/lib.rs`, `src/lib/auth/authDb.ts`, `authService.ts`, `src/stores/authStore.ts`):**
  - Novas tabelas `auth_users` e `auth_sessions` no SQLite (18 tabelas totais) armazenando senhas e chaves de recuperação apenas como hash PBKDF2-SHA256 (`100.000` iterações + salt aleatório).
  - **Sessão persistente (login único):** autentica uma única vez e restaura automaticamente a sessão ao abrir o app ou reiniciar o Windows — exigindo login novamente somente se o usuário clicar explicitamente em **Sair da conta (Logout)**.
  - Sincronização cross-window `auth:changed` entre Ilha Dinâmica e Hub (`src/lib/tauriBridge.ts`).
- **Telas de Login, Registro e Esqueci minha senha (`src/components/auth/AuthScreen.tsx`, `HubApp.tsx`, `DynamicIsland.tsx`):**
  - Tela de Login com link para Registro (criação de conta + geração de Chave de Recuperação offline `SF-XXXX-XXXX-XXXX`) e opção **"Esqueci minha senha"** com suporte a redefinição via Chave de Recuperação offline ou código de 6 dígitos enviado pelo e-mail conectado na Etapa 19.
  - Banner pós-cadastro para copiar a Chave de Recuperação e cartão de bloqueio limpo na Ilha Dinâmica quando deslogado.
- **Perfil autenticado, Logout e saudação personalizada (`HubSidebar.tsx`, `HubViews.tsx`, `dailyBriefingService.ts`):**
  - Avatar com iniciais, nome, e-mail e botão **Sair da conta** no rodapé da Sidebar e na seção **Conta & Sessão** das Configurações.
  - Saudação personalizada com o primeiro nome do usuário no Início do Hub e no Briefing Matinal.

---

## [0.20.1] - 2026-12-17

### Melhorado — Aceleração de Inicialização (Cold-Start Rust, SQLite, Vite & Ilha) + Roadmap
- **Startup Rust não-bloqueante + perfil release enxuto (`src-tauri/src/lib.rs`, `src-tauri/Cargo.toml`):**
  - Movidos `repair_autostart_on_boot()` e o registro do atalho global Win32 (`RegisterHotKey`) para threads assíncronas dedicadas, eliminando o bloqueio de até 500ms na abertura da janela principal.
  - Adicionado `[profile.release]` otimizado (`opt-level = 3`, `lto = "thin"`, `codegen-units = 1`, `strip = true`) gerando binário standalone menor e com carregamento mais rápido no Windows.
- **Cache SQLite em lote (`src/lib/database.ts`):**
  - Novo `preloadSettingsCache()` carrega toda a tabela `app_settings` em **1 única query SQLite** no arranque, eliminando dezenas de roundtrips IPC paralelos no primeiro frame.
- **Code-splitting cirúrgico + hidratação deferida + intro ágil (`vite.config.ts`, `src/App.tsx`, `DynamicIsland.tsx`, `IslandIntroStage.tsx`, `useSpotifyPoller.ts`, `useAgendaAlertWatcher.ts`):**
  - `manualChunks` (`vendor-react`, `vendor-motion`, `vendor-gsap`, `vendor-charts`, `vendor-icons`) + `React.lazy` para `DynamicIsland`, `HubApp` e sub-visões expandidas da Ilha (`IslandWhatsAppView`, `IslandEmailView`, `IslandMorningBriefingView`, `IslandSpotifyMiniPlayer`).
  - Hidratação em 2 fases deferindo módulos secundários (permissões, WhatsApp, E-mail, polling inicial SMTC e agenda) para após o 1º frame, e aceleração proporcional da intro (`INTRO_TIME_SCALE = 1.75`, ~5.3s → ~3.0s) + atraso pós-intro reduzido para 180ms.
  - Corrigido `parseHubTab` em `src/App.tsx` para abrir diretamente as abas `whatsapp` e `email` quando acionadas pela System Tray.
- **Roadmap & Referências Visuais (`ETAPAS.md`, `assets/imagens/referencias/`):**
  - Adicionada **Etapa 20 — Tela de Login, Registro e Recuperação de Senha ("Esqueci minha senha")** com sessão persistente de login único até Logout explícito.
  - Salvas 3 novas referências visuais para o Hub (`ref-12-hub-financeiro-inspiracao.jpg`, `ref-13-hub-agenda-inspiracao.jpg`, `ref-14-hub-inicio-inspiracao.jpg`) incorporadas às Etapas 21 e 23.

---

## [0.20.0] - 2026-12-14

### Adicionado — Etapa 19: Conexão com E-mail (Gmail, Outlook & IMAP)
- **Backend nativo Rust + Migração SQLite v7 (`src-tauri/src/email.rs`, `src-tauri/src/lib.rs`):**
  - Novos comandos Tauri `email_oauth_listen` / `email_oauth_cancel` (callback local efêmero `127.0.0.1:43823` com validação CSRF), `email_imap_fetch`, `email_imap_mark_read` e `email_smtp_send` rodando em `spawn_blocking` com TLS nativo no Windows e credenciais passadas via variáveis de ambiente isoladas.
  - Migração SQLite v7 criando as tabelas `email_accounts` e `email_messages` (16 tabelas totais) para cache/índice offline-first + novo atalho `E-mail` na System Tray.
- **Camada de serviço, OAuth PKCE e Store (`src/lib/email/emailDb.ts`, `emailService.ts`, `src/stores/emailStore.ts`):**
  - Suporte completo a **Gmail** e **Outlook / Microsoft 365** (OAuth 2.0 PKCE + Gmail API / Microsoft Graph) e **IMAP/SMTP com Senha de App** com presets prontos para Gmail, Outlook, iCloud Mail, Yahoo e servidor próprio.
  - Classificação automática de e-mails prioritários, busca offline instantânea e sincronização cross-window (`email:changed`).
- **Nova aba dedicada `E-mail` no Hub + visão compacta e badge na Ilha (`EmailView.tsx`, `IslandEmailView.tsx`, `HubSidebar.tsx`, `DynamicIsland.tsx`):**
  - Caixa de entrada em 2 colunas no Hub com filtros (`Todos`, `Não lidos`, `Importantes`), busca, painel de leitura, marcar como lido/importante, resposta rápida inline e compositor de novo e-mail.
  - Novo botão **E-mail** na barra superior da Ilha Dinâmica com badge numérico de não lidos abrindo a prévia compacta rolável com resposta rápida e marcar como lido em 1 clique.
- **Integração com Briefing Matinal e Inteligência Híbrida (`dailyBriefingService.ts`, `IslandMorningBriefingView.tsx`, `localTools.ts`, `noAiEngine.ts`, `aiActivityStore.ts`):**
  - E-mails não lidos e assuntos prioritários plugados automaticamente no **Briefing de Início do Dia** (com leitura por voz e card clicável).
  - Comandos no Modo Sem IA (`"meus emails"`, `"buscar email <termo>"`, `"enviar email para ..."`) e 3 novas tools na IA na Nuvem (`get_email_summary`, `search_emails` e `send_email` protegida por `Deny`/`Allow`/`Always`).

---

## [0.19.3] - 2026-12-14

### Corrigido — Inicialização Automática com o Windows (`autostart`)
- **Módulo nativo de autostart Windows (`src-tauri/src/autostart.rs`, `src-tauri/src/lib.rs`):**
  - Substituído o registro cego do binário atual (`tauri-plugin-autostart` padrão gravava `target\debug\sexta-feira.exe` em `HKLM`, que falhava no boot do Windows por depender do servidor Vite em `http://localhost:1420` e não podia ser removido sem Administrador).
  - Novo registro nativo sempre em **`HKCU\Software\Microsoft\Windows\CurrentVersion\Run`** + aprovação garantida em **`StartupApproved\Run`** (sem precisar de Admin), com resolução automática do executável **standalone** (`target\release\sexta-feira.exe` ou versão instalada) e bloqueio explícito com mensagem clara caso só exista binário de debug.
  - Auto-limpeza de entradas legadas em `HKLM` e auto-reparo automático ao iniciar pelo executável standalone.
  - Adicionados 4 testes unitários Rust em `autostart::tests` (totalizando 15 testes Rust).
- **Resiliência no boot frio do Windows (`src-tauri/src/lib.rs`):**
  - Ao iniciar com `--autostart` / `--hidden`, a Ilha Dinâmica agenda reposicionamento suave no topo da tela (+1.5s e +4.0s) e o ícone da bandeja do sistema faz retry automático caso o shell/Explorer ainda esteja carregando no login do Windows.
- **Diagnóstico visível no Hub + script `pnpm build:standalone` (`src/lib/tauriBridge.ts`, `HubApp.tsx`, `HubViews.tsx`, `package.json`):**
  - A aba **Configurações** agora detecta e alerta em âmbar se a entrada do Windows estiver apontando para o executável de debug, ausente ou bloqueada no Gerenciador de Tarefas, além de exibir feedback detalhado sem falhas silenciosas.
  - Adicionado script `pnpm build:standalone` (`tauri build --no-bundle`) para gerar rapidamente o executável independente `src-tauri/target/release/sexta-feira.exe`.

---

## [0.19.2] - 2026-12-14

### Adicionado — Conexão Expressa às IAs (OpenRouter 1-Clique, IA Local e Auto-Detecção de Chave)
- **Login em 1 clique via OpenRouter OAuth 2.0 PKCE (`src-tauri/src/spotify.rs`, `src-tauri/src/lib.rs`, `src/lib/ai/aiExpressConnect.ts`):**
  - Novo comando Rust `openrouter_oauth_listen` (porta local `127.0.0.1:43822` em `spawn_blocking`) permitindo autorizar via Google/GitHub no navegador sem copiar nem colar nada, já ativando o roteador gratuito `openrouter/free`.
- **Detecção automática de Ollama e LM Studio locais (`detectLocalAiServers`):**
  - Procura servidores locais em `127.0.0.1:11434` (Ollama) e `127.0.0.1:1234` (LM Studio), lista os modelos instalados no PC e conecta em 1 clique (zero chave e 100% offline).
- **Chave salva separadamente por provedor + botão "Colar chave e conectar" (`aiConfig.ts`, `HubApp.tsx`, `HubViews.tsx`, `DynamicIsland.tsx`):**
  - Cada provedor (`gemini`, `openai`, `anthropic`, `custom`) mantém sua própria chave no SQLite sem sobrescrever as demais ao trocar nos 4 mini-mascotes.
  - Botão **Colar chave e conectar** detecta automaticamente o provedor pelo prefixo (`AIza...`, `gsk_...`, `sk-or-...`, `sk-ant-...`, `sk-...`), configura, salva e testa a conexão automaticamente, acompanhado de links diretos para criar chave gratuita do Gemini e Groq e botão rápido **Conectar IA (1 clique)** na Ilha Dinâmica.

---

## [0.19.1] - 2026-12-14

### Corrigido
- **Reconhecimento natural de perguntas sobre a música atual (`src/lib/ai/noAiEngine.ts`):**
  - Normalizada acentuação e ampliado o reconhecimento para variações naturais em português (`"qual a musica que esta tocando"`, `"que música tá tocando"`, `"qual é a música"`, `"qual o nome da música"`, `"quem canta"`, `"está tocando o quê"`, etc.), retornando imediatamente a música atual via Windows SMTC / Spotify Web API.
- **Mensagem clara no fallback da IA na Nuvem (`src/lib/ai/assistantOrchestrator.ts`):**
  - Quando em modo **IA Nuvem** sem chave configurada (ou offline) e a pergunta não corresponde a um comando local, a resposta agora explica claramente o motivo (ex.: falta configurar a chave de API do provedor em Hub → Configurações) em vez de exibir a ajuda genérica do Modo Sem IA.

---

## [0.19.0] - 2026-12-13

### Adicionado — Etapa 18: Integração Real e Testes ao Vivo das IAs
- **Hardening real dos provedores na nuvem (`src/lib/ai/cloudAiEngine.ts`):**
  - **Google Gemini:** chave migrada da URL para o cabeçalho `x-goog-api-key`, filtro automático de blocos internos `{ thought: true }` para nunca vazar raciocínio na resposta final e calibração segura do `thinkingBudget` no `gemini-2.5-pro` (evitando erro HTTP 400 ao selecionar `off`).
  - **Anthropic Claude:** adicionado cabeçalho obrigatório `anthropic-dangerous-direct-browser-access: true` para WebView2 e ativação seletiva de extended thinking apenas em modelos compatíveis (`claude-sonnet-4`, `claude-opus-4`, `claude-3-7-sonnet`), evitando rejeição em `claude-3-5-haiku`.
  - **OpenAI & OpenAI-Compatível (Ollama / Groq / DeepSeek / OpenRouter):** `reasoning_effort` validado para `o1`/`o3`/`o4`/`gpt-5`/`deepseek-reasoner` + atalhos rápidos de configuração em 1 clique nas Configurações.
- **Teste de conexão em 1 clique com diagnóstico claro (`testAiConnection`, `HubApp.tsx`, `HubViews.tsx`):**
  - Novo botão Liquid Glass **Testar conexão** em Hub → Configurações medindo latência real em ms e classificando claramente erros de chave inválida (`401`/`403`), cota/rate-limit (`429`/`402`), modelo inexistente (`404`) ou ausência de internet.
- **Histórico multi-turno no SQLite (migração v6 `ai_chat_messages`) + fallback transparente (`src-tauri/src/lib.rs`, `src/lib/ai/aiHistoryDb.ts`, `assistantOrchestrator.ts`):**
  - Nova tabela `ai_chat_messages` no SQLite (14 tabelas totais) mantendo contexto real entre turnos de conversa e botão para limpar histórico nas Configurações.
  - Fallback transparente para o **Modo Sem IA** sempre que o app estiver offline ou sem chave configurada no modo nuvem.
- **Voz real + testes ponta a ponta (`src/lib/voiceEngine.ts`, `src/lib/ai/aiEngines.test.ts`, `HubApp.test.tsx`):**
  - Transcrição Gemini atualizada para cabeçalho `x-goog-api-key` + filtro de pensamento e coberta junto aos 4 provedores, *tool calling*, níveis de pensamento, fallback e teste de conexão (`pnpm verify`: 72 testes Vitest + build + 11 testes Rust).

---

## [0.18.0] - 2026-12-13

### Adicionado — Etapa 17: Briefing Proativo ao Iniciar o App ("Resumo para Começar o Dia")
- **Motor local de Briefing Matinal (`src/lib/dailyBriefingService.ts` + `dailyBriefingService.test.ts`):**
  - Reúne em paralelo **clima do dia** (Open-Meteo com timeout/fallback offline), **Agenda de hoje** (compromissos e tarefas pendentes), **Treino do dia** (alternando automaticamente em relação à última sessão), **Financeiro** (saldo do mês, carteira e metas), **WhatsApp** (mensagens não lidas) e encaixe modular pronto para **E-mail** (Etapa 19).
  - Gera saudação contextual (`Bom dia` / `Boa tarde` / `Boa noite`) e texto pronto para leitura por voz (TTS).
- **Cartão interativo de Briefing na Ilha Dinâmica (`src/components/island/IslandMorningBriefingView.tsx`, `DynamicIsland.tsx`):**
  - Logo após a animação de introdução ao abrir o app (450 ms após acoplar), a Sexta-Feira pergunta automaticamente se você quer um **resumo de informações para começar o dia** com botões em Liquid Glass (`Quero o resumo` / `Agora não`).
  - Ao aceitar, exibe o painel compacto com 4 cards clicáveis (Clima, Agenda, Treino, Financeiro), faixa de WhatsApp + E-mail, leitura por voz (`Ouvir` / `Parar`), botão de **Refinar com IA** (quando em modo IA na Nuvem com chave configurada) e atalho permanente `Resumo do Dia` (`Sunrise`) na barra superior da Ilha.
- **Preferência persistida e sincronizada (`HubViews.tsx`, `HubApp.tsx`, `tauriBridge.ts`):**
  - Novo toggle **Resumo proativo ao iniciar o app** em Configurações do Hub (`morning_briefing_enabled`, ativado por padrão), persistido no SQLite e sincronizado em tempo real com a Ilha Dinâmica.
- **Cobertura de testes (`pnpm verify`):** 17 suítes / 69 testes Vitest (incluindo `dailyBriefingService.test.ts`, fluxo proativo completo em `DynamicIsland.test.tsx` e toggle em `HubApp.test.tsx`), build limpo e 11 testes Rust.

---

## [0.17.1] - 2026-12-13

### Planejamento e Documentação
- **Novas etapas adicionadas ao roadmap** (`ETAPAS.md`, `CONTEXTO.md`):
  - **Etapa 17 — Briefing Proativo ao Iniciar o App ("Resumo para Começar o Dia")**: saudação automática da Sexta-Feira ao abrir perguntando se você quer o resumo do dia (clima, agenda, treinos, finanças, WhatsApp e e-mails importantes).
  - **Etapa 19 — Conexão com E-mail (Gmail, Outlook & IMAP)**: leitura/triagem segura de e-mails não lidos e prioritários integrada ao Briefing Matinal e à Inteligência Híbrida.
- **Reordenação completa das etapas pendentes (Etapas 17–23) do mais fácil ao mais difícil** considerando complexidade técnica, dependências externas e segurança antes do release `v1.0.0`.

---

## [0.17.0] - 2026-12-13

### Adicionado — Etapa 16: Redesign Visual Premium (Treinos, Agenda e Financeiro) + Mascotes Temáticos
- **Sexta-Feira com bandana esportiva de exercício 2.5D na aba Treinos** (`src/components/mascot/mascot25DRenderer.ts`, `MinimalistPoroMascot.tsx`, `MascotRenderer.tsx`, `src/components/hub/treinos/TreinosView.tsx`):
  - Nova prop `workoutHeadband` renderizando uma bandana atlética volumétrica em 2.5D *soft-clay* envolvendo a testa na curvatura exata da superelipse (`|x/rx|^2.7 + |y/ry|^2.7 = 1`), com sombra de contato, listra esportiva branca, nó lateral e fitas traseiras animadas suavemente.
  - Exibida em destaque no novo Banner Hero da aba **Treinos — Academia & Corrida** (preservando óculos, cachecol e fantasia do usuário sem conflito de chapéus na testa).
- **Sexta-Feira com headset Spotify na aba Música** (`src/components/mascot/mascot25DRenderer.ts`, `MinimalistPoroMascot.tsx`, `src/components/hub/spotify/SpotifyView.tsx`):
  - Nova prop `showHeadset` permitindo exibir o headset musical da Sexta-Feira de forma permanente no cabeçalho hero da aba **Spotify — Player & Controle**, com balanço ritmado, olhos felizes, brilho verde e notas musicais flutuantes quando há música tocando.
- **Redesign Visual Premium das abas Treinos, Agenda e Financeiro** (`src/components/hub/treinos/*`, `src/components/hub/agenda/*`, `src/components/hub/financeiro/*`):
  - Adotado o padrão estético atual do Hub Sexta-Feira: cartões `rounded-3xl` com superfícies soft elevadas sem bordas rígidas (`#15151E` / `#1C1C26` / `#1E1E29`), brilhos ambientais discretos, navegação interna em pílulas segmentadas e micro-interações fluidas com Motion.
  - Aplicados botões **Liquid Glass** seletivamente nas ações estratégicas (Nova ficha, Salvar ficha, Cronômetro na Ilha, Registrar sessão/corrida, Novo item, Testar alerta na Ilha, Salvar na agenda, Registrar lançamento, Adicionar ativo, Criar meta, Abrir Spotify).
  - Gráficos Recharts refinados em Treinos e Financeiro com gradientes mais limpos, grades suaves, tooltips em vidro fosco e total centralizado no donut da carteira.
- **Testes automatizados atualizados** (`SpotifyView.test.tsx`, `TreinosView.test.tsx`): cobertura validando presença do mascote com headset na aba Música e com bandana esportiva na aba Treinos (`pnpm verify`: 66 testes Vitest + build + 11 testes Rust).

---

## [0.16.5] - 2026-12-13

### Corrigido
- **Centralização vertical exata da Sexta-Feira no modo repouso** (`src/components/mascot/MinimalistPoroMascot.tsx`):
  - Compensado o `cy = 60%` do canvas com `-translate-y-[60%]`, cravando o centro real do corpo do mascote exatamente no eixo vertical da pílula em repouso (alinhado com `Sexta-Feira` e os 4 mini-mascotes) mantendo a folga superior para chapéus altos.
- **Encaixe perfeito do Chapéu de Bruxa e Chapéu de Festa na superelipse** (`src/components/mascot/mascot25DRenderer.ts`):
  - Chapéu de Bruxa agora recorta a copa diretamente na superelipse (`1.045×`) igual à Touca Azul e desce para `-0.46 ry` com cone largo (`±0.92 rx`), eliminando qualquer espaço branco vazando acima da aba.
  - Chapéu de Festa ganhou sombra de contato justa na base do cone (`0.46 rx`) e borda inferior curva abraçando o topo da cabeça.

---

## [0.16.4] - 2026-12-13

### Aprimorado — Cabelo Super Saiyajin Esculpido em 2.5D Volumétrico (Zero PNG 2D)
- **Redesenho procedural 2.5D do cabelo Super Saiyajin baseado exatamente na silhueta de referência** (`src/components/mascot/mascot25DRenderer.ts`, `MinimalistPoroMascot.tsx`):
  - Substituído o recorte PNG 2D plano por **11 mechas esculpidas em 2.5D volumétrico *soft-clay*** distribuídas em 3 planos de profundidade com paralaxe esférica real ao mover o mouse: asas traseiras (`L1`, `R1` contínua sem falha), coroa unificada com as 4 grandes mechas principais (`S1`–`S4`) e as 5 franjas frontais clássicas do Goku (`B1a`, `B1b`, `B2`, `B3`, `B4`).
  - Zero contornos pretos 2D: volume obtido com gradientes dourados orientados à luz estúdio, brilhos especulares sedosos ao longo de cada mecha e sombras macias projetadas entre mechas sobrepostas e sobre a testa da Sexta-Feira.
  - Removido o arquivo `assets/imagens/mascote/super-saiyan-hair.png` (~248 KB economizados no bundle, renderização instantânea em 100% dos frames).

---

## [0.16.3] - 2026-12-13

### Aprimorado — Cabelo Super Saiyajin Exato em Sprite PNG Transparente
- **Recorte transparente oficial do cabelo Super Saiyajin do Goku** (`assets/imagens/mascote/super-saiyan-hair.png`, `src/components/mascot/mascot25DRenderer.ts`, `src/components/mascot/MinimalistPoroMascot.tsx`):
  - Extraído o cabelo diretamente da imagem de referência enviada com remoção limpa de fundo branco via flood-fill de bordas (preservando os brilhos brancos internos das mechas) e anti-aliasing sem Halo em fundos escuros.
  - Integrado no renderizador 2.5D com encaixe exato do arco da testa sobre a cabeça da Sexta-Feira, recarregamento automático nos thumbnails `staticPreview` e brilho dourado aditivo + vibração durante o carregamento de Ki.

---

## [0.16.2] - 2026-12-13

### Corrigido e Aprimorado — Ajuste Fino 2.5D, Encaixe de Chapéus, Coroa Baixa, Cabelo Goku SSJ e Áudio Real de Ki
- **Tamanho original restaurado no modo repouso da Ilha** (`src/components/mascot/mascot25DRenderer.ts`, `MinimalistPoroMascot.tsx`):
  - Recalibrado raio base `R` (`0.172 × canvas`) e margem de canvas (`1.92×`), devolvendo a proporção compacta exata na pílula em repouso e ampliando a folga superior para o cabelo alto do Goku e chapéus.
- **Encaixe exato na superelipse para toucas e chapéus** (`mascot25DRenderer.ts`):
  - Bases dos chapéus ancoradas no centro real da cabeça (`cx = 0`) com copa recortada diretamente na superelipse (`1.045×` na Touca Azul e Chapéu de Natal), eliminando qualquer vazamento lateral da cabeça branca ao girar o rosto.
- **Coroa redesenhada envolvendo a testa mais baixa** (`ref-11-coroa-2-5d-baixa.png`):
  - Nova coroa aberta 2.5D de 5 picos recortados abraçando toda a largura da testa (`-rx*1.05` a `+rx*1.05`), expondo o topo branco da cabeça por dentro com pontas traseiras douradas e 4 joias coloridas na faixa.
- **Cabelo Super Saiyajin do Goku refeito do zero** (`ref-10-goku-ssj-cabelo-gt.jpg`):
  - Silhueta icônica com grande crista central-direita alta, mechas laterais anguladas, mechas internas em chamas com sombreamento facetado dourado, halo suave ao redor e franjas frontais clássicas do Goku abraçando 100% da linha da testa.
- **Áudio real de carregar o Ki + Estúdio mais limpo** (`src/lib/soundEngine.ts`, `assets/efeitos-sonoros/estados/ki-charge.mp3`, `MascotCustomizerStudio.tsx`, `mascotCustomization.ts`):
  - Integrado o áudio oficial `ki-charge.mp3` com fade-out suave de ~2,85s no `soundEngine.play("ki")`.
  - Removidos o badge/textos `"Efeito Ki"`, o banner extra e as descrições de estado/animação (`Observando`, `Apaixonada`, etc.) no Estúdio, deixando o palco limpo e focado na Sexta-Feira.

---

## [0.16.1] - 2026-12-12

### Aprimorado — Motor 2.5D Matemático do Mascote e Acessórios
- **Reescrita do renderizador do mascote para 2.5D volumétrico em Canvas HiDPI** (`src/components/mascot/mascot25DRenderer.ts`, `src/components/mascot/MinimalistPoroMascot.tsx`, `src/components/hub/MascotCustomizerStudio.tsx`):
  - Adotada a geometria matemática exata de superelipse ($|x/r_x|^{2.7} + |y/r_y|^{2.7} = 1$, proporção `1.14 R × 0.88 R`) com sombreamento *soft-clay* volumétrico, luz especular deslocada `(0.34 rx, -0.46 ry)` e rebote inferior.
  - Implementada projeção esférica 3D (`yaw ±0.37`) com encurtamento de perspectiva (`cos(yaw)`) nos olhos, bochechas, óculos e acessórios acompanhando suavemente o cursor sem re-renders React.
  - Redesenhados todos os **11 acessórios e visuais** (Cabelo Super Saiyajin com camadas frente/trás, Coroa Real com parede interna metálica, Chapéu de Natal com pelúcia esférica, Chapéu de Bruxa, Touca Azul, Chapéu de Festa, Lacinho, Óculos Escuros, Óculos Redondos, Cachecol 3D e Abóbora esculpida em gomos) **sem contornos planos 2D**, com **sombras de contato** projetadas diretamente sobre a cabeça/corpo da Sexta-Feira.
  - Reescrita a aura de **Ki Super Saiyajin** em Canvas aditivo (`lighter`) com chamas douradas verticais, linhas de velocidade, raios elétricos, onda de choque e olhos determinados verde-esmeralda.
  - Modo `staticPreview` adicionado nos 11 cards do catálogo (renderiza 1 único frame HiDPI com 0% de uso de CPU/rAF) e pausa automática quando a aba está oculta.
  - Salva referência matemática em `assets/imagens/referencias/ref-09-blueprint-2-5d-superelipse.jpg` e removida camada SVG antiga (`MascotAccessories.tsx`).

---

## [0.16.0] - 2026-12-12

### Adicionado — Etapa 15: Customização do Mascote Sexta-Feira (Estúdio Visual, Acessórios e Ki Super Saiyajin)
- **Transição rotacionada na aba `Início` do Hub** (`src/components/hub/HubViews.tsx`):
  - Adicionado botão `Customizar Sexta-Feira` em Liquid Glass no banner principal da aba `Início`.
  - Ao abrir o Estúdio, o painel atual da aba `Início` rotaciona saindo para a esquerda (`rotateY`/`rotateZ` + perspectiva 3D) enquanto o Estúdio de Customização entra rotacionando da direita, com transição reversa suave ao clicar em `Voltar`.
- **Estúdio de Customização com palco grande e animações aleatórias** (`src/components/hub/MascotCustomizerStudio.tsx`):
  - Palco interativo à esquerda exibindo a Sexta-Feira em destaque (`size={188}`), executando animações divertidas aleatórias periodicamente (piscadinha, dançando, orgulhosa com estrelinhas, apaixonada com corações, acenando, bocejando, surpresa e tontinha) e reagindo instantaneamente a cada acessório equipado.
  - Catálogo à direita com filtros por categoria (`Todos`, `Cabeça & Cabelo`, `Rosto & Óculos`, `Pescoço`, `Fantasia`), prévias vivas da Sexta-Feira em cada cartão e botões rápidos `Aleatório` e `Limpar`.
- **11 acessórios e visuais vetoriais combináveis + sincronização Hub ↔ Ilha** (`src/components/mascot/MascotAccessories.tsx`, `src/lib/mascotCustomization.ts`, `src/stores/mascotCustomizationStore.ts`, `src/components/mascot/MinimalistPoroMascot.tsx`, `src/lib/tauriBridge.ts`):
  - **Cabeça / Cabelo:** Cabelo Super Saiyajin (Goku), Coroa Real, Chapéu de Natal, Chapéu de Bruxa, Touca Azul, Chapéu de Festa e Lacinho Rosa.
  - **Rosto:** Óculos Escuros e Óculos Redondos.
  - **Pescoço / Fantasia:** Cachecol listrado e Fantasia de Abóbora.
  - Persistidos no SQLite (`settings.mascot_appearance`) e sincronizados ao vivo entre Hub e Ilha Dinâmica via `settings:updated`.
- **Efeito especial de carregar o Ki (Dragon Ball)** (`src/components/mascot/MascotAccessories.tsx`, `src/components/mascot/MinimalistPoroMascot.tsx`, `src/lib/soundEngine.ts`):
  - Com o Cabelo Super Saiyajin equipado, clicar na Sexta-Feira tem chance aleatória (~42%) de disparar a aura flamejante dourada vertical, linhas de energia subindo, raios elétricos, tremor de poder, olhos determinados verde-esmeralda e efeito sonoro crescente `ki` (além do botão `Carregar Ki` no estúdio para prévia imediata).
- **Testes automatizados** (`src/components/hub/MascotCustomizerStudio.test.tsx`): cobertura da transição rotacionada, combinação de slots, persistência/broadcast e trigger aleatório de Ki vs carinho.

---

## [0.15.6] - 2026-12-12

### Planejamento
- **Adicionadas Etapas 18 e 20 ao roadmap (`ETAPAS.md`, `CONTEXTO.md`):**
  - **Etapa 18 (`v0.19.0`):** Integração real e testes ao vivo das IAs (Gemini, OpenAI, Claude, Groq/DeepSeek) com teste de conexão, *tool calling* ponta a ponta nos módulos, níveis reais de pensamento, histórico no SQLite e testes de voz.
  - **Etapa 19 (`v0.20.0`):** Auditoria e Blindagem de Segurança do Código e Dados (reposicionada logo após conectar as IAs reais e o banco).
  - **Etapa 20 (`v0.21.0`):** Revisão geral de ideias, UX e melhorias finais do projeto antes da `v1.0.0`.
  - **Etapa 21 (`v1.0.0`):** Otimização 24/7, Configurações Completas, Sidecar `gowa.exe` e Instalador Windows.

---

## [0.15.5] - 2026-12-12

### Planejamento
- **Adicionada Etapa 18 — Auditoria e Blindagem de Segurança do Código e Dados (`ETAPAS.md`, `CONTEXTO.md`):**
  - Definida etapa dedicada antes da `v1.0.0` cobrindo cofre criptográfico nativo do Windows (DPAPI) para chaves de API, tokens OAuth/GOWA e credenciais bancárias, hardening Tauri v2 (`capabilities`, CSP restritiva, validação IPC/protocolos), revisão de queries SQL e parsers OFX/CSV, e auditoria de dependências (`pnpm audit` / `cargo audit`) com testes automatizados de regressão de segurança.
  - Reorganizada a etapa de Otimização 24/7, Configurações Completas, Sidecar `gowa.exe` e Instalador Windows (`v1.0.0`) para **Etapa 19**.

---

## [0.15.4] - 2026-12-12

### Planejamento
- **Adicionadas Etapas 16 e 17 ao roadmap (`ETAPAS.md`, `CONTEXTO.md`):**
  - **Etapa 16 (`v0.17.0`):** Redesign visual premium das abas **Treinos**, **Agenda** e **Financeiro** alinhado às superfícies soft sem bordas rígidas e Liquid Glass seletivo.
  - **Etapa 17 (`v0.18.0`):** **Metas Pessoais** no Financeiro (Casa, Carro, Viagem, Reserva, etc., com prazo, progresso e aportes) e **Conexão Bancária** (Open Finance Brasil configurável + importação local OFX/CSV com deduplicação e categorização automática).
  - Reorganizada a etapa de Otimização 24/7, Configurações Completas, Sidecar `gowa.exe` e Instalador Windows (`v1.0.0`) para **Etapa 18**.

---

## [0.15.3] - 2026-12-12

### Planejamento e Referências
- **Adicionada Etapa 15 — Customização do Mascote Sexta-Feira (`ETAPAS.md`, `CONTEXTO.md`):**
  - Definido o estúdio de customização acessível pela aba `Início` do Hub com transição rotacionada (menu atual sai rotacionando à esquerda enquanto o estúdio entra rotacionando da direita), palco interativo com animações divertidas aleatórias, catálogo de acessórios/visuais (coroa, chapéu de Natal, chapéu de bruxa, touca, chapéu de festa, lacinho, óculos escuros, óculos redondos, cachecol, fantasia de abóbora e cabelo Super Saiyajin) e efeito especial aleatório de carregar o Ki (Dragon Ball) ao clicar na Sexta-Feira.
  - Salvas as 3 imagens de referência em `assets/imagens/referencias/` (`ref-06-mascote-acessorios-e-expressoes.jpg`, `ref-07-cabelo-super-saiyajin-goku.png`, `ref-08-aura-ki-super-saiyajin.jpg`).
  - Reorganizada a etapa de Otimização 24/7, Configurações Completas, Sidecar `gowa.exe` e Instalador Windows (`v1.0.0`) para **Etapa 16**.

---

## [0.15.2] - 2026-12-12

### Corrigido
- **Centralização exata dos controles de reprodução no modo Música Imersivo** (`src/components/island/IslandSpotifyMiniPlayer.tsx`, `DynamicIsland.test.tsx`):
  - Substituído `flex justify-between` por grid simétrico de 3 colunas (`grid-cols-[1fr_auto_1fr]`) na linha inferior do player da Ilha e na coluna esquerda do modo Letra, eliminando o deslocamento horizontal causado pela diferença de largura entre `Letra` e o slider de volume e mantendo `Anterior / Play-Pause / Próxima` matematicamente centralizados.

---

## [0.15.1] - 2026-12-12

### Otimizado
- **Eliminado acúmulo multi-GB em `src-tauri/target/debug` no SSD `E:`** (`src-tauri/Cargo.toml`):
  - Removidos `staticlib` e `cdylib` de `[lib] crate-type` (usados apenas em builds mobile Android/iOS), mantendo `crate-type = ["rlib"]` — esses formatos geravam cópias de ~230 MB de `sexta_feira_lib.lib` a cada incremento de versão (acumulando >13 GB em `target/debug/build`).
  - Ajustado `[profile.dev]` para `debug = 0` e `incremental = false`, impedindo o crescimento contínuo de `target/debug/incremental` (>3,3 GB) e acelerando compilações limpas.

---

## [0.15.0] - 2026-12-12

### Adicionado — Etapa 14: Estética Liquid Glass (`bilalgursen/liquid-glass`)
- **Primitivas ópticas Liquid Glass** (`src/components/ui/LiquidGlassButton.tsx`, `src/components/ui/liquidGlassShader.ts`, `src/index.css`):
  - Criado componente `LiquidGlassButton` inspirado em `github.com/bilalgursen/liquid-glass` com menisco especular superior, realce Fresnel sem borda rígida, dispersão cromática sutil nas laterais, cáustica especular rastreada pelo ponteiro (`--lg-x`/`--lg-y`) e física spring (`swell` no hover + compressão de gel no clique).
  - Shader WebGL2 leve (`liquidGlassShader.ts`) montado **apenas sob demanda durante hover/press** e desmontado automaticamente ~320ms após saída do ponteiro (consumo zero de GPU/CPU em repouso 24/7), com fallback automático em CSS puro quando WebGL2 ou `prefers-reduced-motion` estiverem ativos.
  - Suporte a 6 variantes (`clear`, `accent` com `accentRgb` dinâmico, `bright`, `emerald`, `amber`, `danger`) + cobertura de testes em `LiquidGlassButton.test.tsx`.
- **Aplicação seletiva nos botões visualmente estratégicos da Ilha e do Hub**:
  - **Ilha:** botão `Hub` (tingido pela luz ambiente atual), botão `Chat` no modo Música, botão `Letra` monocromático no Spotify, botões `Deny` / `Allow` / `Always` e Expandir (`↗`/`↙`) na Central de IA, pílulas do seletor de IA no Chat (`Sem IA`/`IA Nuvem`, provedor/modelo, pensamento) e botões `Enviar` / `Hub ↗` no WhatsApp da Ilha.
  - **Hub:** botões `Conectar GOWA` / `Sincronizar agora`, `QR Code` e `App Desktop` na aba WhatsApp, além do CTA `Ajustar sistema` e banner soft sem bordas no Início.
- **Planejamento da Etapa 15 atualizado (`ETAPAS.md`):** incluído item para embutir `gowa.exe` como sidecar do Tauri (`externalBin`) no instalador `.exe`/`.msi` da release `v1.0.0`.

---

## [0.14.7] - 2026-12-12

### Adicionado e Corrigido
- **Prévias reais de mensagens e contagem de não lidas no WhatsApp da Ilha (GOWA v10)** (`src/lib/whatsapp/gowaClient.ts`, `src/stores/whatsappStore.ts`, `src/components/island/IslandWhatsAppView.tsx`, `src/components/island/DynamicIsland.tsx`, `whatsappService.test.ts`):
  - Adicionado `enrichGowaChatsWithPreviews()` para hidratar as 15 conversas mais recentes do GOWA v10 (onde `GET /chats` não inclui texto nem contador) com a prévia da última mensagem (`"Sam: the build is green"`, `"Você: ..."`, `[Foto]`, `[Áudio]`, `[Figurinha]`) e o contador real de mensagens não lidas com badge verde (`2`, `5`, pílula `X não lidas`) e destaque esverdeado nas linhas não lidas.
  - Filtrado `status@broadcast` / `@broadcast` / `@newsletter` da lista de conversas, ordenada a conversa aberta em ordem cronológica (mais recente embaixo) e adicionado controle persistente local de leitura (`markWhatsAppReadLocally`) integrado ao toggle **Marcar como lida ao abrir uma conversa**.
  - Feedback temporário de envio na Ilha agora desaparece automaticamente após ~4s e a Ilha sincroniza silenciosamente a cada 15s quando o GOWA está ativo.

---

## [0.14.6] - 2026-12-12

### Corrigido
- **Falso positivo `"Conectado como sexta-feira"` no GOWA v10 e flicker visual ao sincronizar / abrir QR Code** (`src/lib/whatsapp/gowaClient.ts`, `src/stores/whatsappStore.ts`, `src/components/hub/whatsapp/WhatsAppView.tsx`, `whatsappService.test.ts`):
  - No GOWA v10, solicitar QR Code altera `state` em `GET /devices` de `"disconnected"` para `"connected"` (WebSocket aberto aguardando leitura) mesmo com `is_logged_in: false` e `jid: ""`. `checkGowaStatus()` agora valida sempre `GET /devices/{id}/status` no GOWA v10 e só marca como conectado quando `is_logged_in === true`, impedindo o desaparecimento prematuro do QR Code após 3s.
  - Eliminado o piscar/salto de layout ao clicar em **Sincronizar agora**, **Conectar GOWA** ou **QR Code**: largura mínima fixa nos botões, estado `loadingQr` independente de `syncingGowa`, banner de feedback estável dentro do card GOWA sem desmontar/remontar a cada clique e botão **Gerar novo QR Code** ao lado do QR exibido.

---

## [0.14.5] - 2026-12-12

### Corrigido
- **Inicialização segura do GOWA v10 (`exit code: 1`) e pareamento QR Code multi-dispositivo** (`src-tauri/src/lib.rs`, `src/lib/whatsapp/gowaClient.ts`, `src/stores/whatsappStore.ts`, `src/components/hub/whatsapp/WhatsAppView.tsx`, `whatsappService.test.ts`):
  - `start_gowa_gateway` no Rust agora inicia o GOWA v10 vinculado exclusivamente ao loopback (`APP_HOST=127.0.0.1`) com origens CORS/trusted-origins explícitas (`http://localhost:1420`, `http://127.0.0.1:1420`, `http://tauri.localhost`, `https://tauri.localhost`) e `--ui-auto-update=false`, evitando a recusa de startup por segurança (`exit code: 1`), evitando processos duplicados quando a porta já está ativa e registrando `gowa-last.log` para diagnóstico real em caso de falha.
  - `checkGowaStatus()` agora consulta `GET /devices` (formato `results.data` do GOWA v10) e `/devices/{id}/status`, diferenciando corretamente dispositivo `disconnected` de conta realmente pareada (`logged_in` / `connected`).
  - `requestGowaQrLogin()` agora usa o endpoint oficial multi-dispositivo do GOWA v10 (`GET /devices/{id}/login` com criação automática via `POST /devices` usando `device_id`) e fallback `/app/login` para versões legadas.
  - `whatsappStore` propaga automaticamente o `deviceId` descoberto/criado em `X-Device-Id`, e `WhatsAppView` faz polling automático a cada 3s enquanto o QR Code estiver na tela para atualizar instantaneamente assim que o celular escanear.

---

## [0.14.4] - 2026-12-12

### Corrigido
- **Botão `QR Code` sem erro cru `Failed to fetch` + suporte completo a GOWA v10** (`src/stores/whatsappStore.ts`, `src/lib/whatsapp/gowaClient.ts`, `src-tauri/src/lib.rs`, `WhatsAppView.test.tsx`):
  - `requestQrLogin()` agora verifica e inicia automaticamente o GOWA local (ou exibe o guia de instalação 1-clique com mensagem clara em português se o binário ainda não estiver no PC).
  - `requestGowaQrLogin()` adiciona timeout de `8s` e auto-criação de dispositivo (`POST /devices`) quando o GOWA v8–v10 ainda não possui sessão inicializada.
  - `start_gowa_gateway` no Rust agora aguarda ativamente até `8s` pela porta TCP ficar disponível (verificando se o processo encerrou prematuramente) antes de retornar ao frontend.

---

## [0.14.3] - 2026-12-12

### Adicionado
- **Instalação automática do GOWA em 1 clique no Windows** (`src-tauri/src/lib.rs`, `src/lib/tauriBridge.ts`, `src/stores/whatsappStore.ts`, `src/components/hub/whatsapp/WhatsAppView.tsx`):
  - Novo comando Rust `install_gowa_gateway` que consulta a última release oficial do `aldinokemal/go-whatsapp-web-multidevice`, baixa o `.zip` Windows amd64, extrai para `%LOCALAPPDATA%\Sexta-Feira\gowa\gowa.exe`, inicia o gateway com diretório de trabalho isolado (`storages/`) e abre automaticamente o QR Code de pareamento.
  - Botão **Instalar GOWA automaticamente (1 clique)** adicionado ao guia rápido de configuração do WhatsApp no Hub.

---

## [0.14.2] - 2026-12-12

### Corrigido e Aprimorado
- **Corrigido botão `Conectar GOWA` sem feedback visível quando offline** (`src-tauri/src/lib.rs`, `src/lib/tauriBridge.ts`, `src/lib/whatsapp/gowaClient.ts`, `src/stores/whatsappStore.ts`, `src/components/hub/whatsapp/WhatsAppView.tsx`):
  - Adicionado comando nativo Rust `start_gowa_gateway` para localizar e iniciar `gowa.exe` silenciosamente em segundo plano (`CREATE_NO_WINDOW`) quando instalado no PC.
  - Fluxo `connectGowa()` agora tenta iniciar o GOWA automaticamente, abre o **QR Code** na hora se o gateway estiver ativo aguardando pareamento, ou exibe **feedback imediato e guia interativo** (link de download do GOWA para Windows, comando Docker com botão Copiar, campo do caminho `gowa.exe` e atalho para usar WhatsApp Desktop sem GOWA).
  - Adicionado timeout de `4s` nas verificações HTTP do GOWA evitando qualquer travamento silencioso.

---

## [0.14.1] - 2026-12-12

### Aprimorado — WhatsApp via GOWA, Sexta-Feira à Esquerda, Lista Rolável de Não Lidas & Pesquisa
- **Gateway open-source GOWA (`go-whatsapp-web-multidevice`)** (`src/lib/whatsapp/gowaClient.ts`, `whatsappDb.ts`, `whatsappService.ts`, `whatsappStore.ts`):
  - Integração com os endpoints REST do GOWA (`/app/devices`, `/app/login` QR Code, `/chats`, `/user/my/contacts`, `/chat/:jid/messages`, `/chat/:jid/read` e `/send/message`) com fallback automático para WhatsApp Desktop caso o gateway esteja offline.
- **Configurações do WhatsApp no Hub no formato da referência** (`src/components/hub/whatsapp/WhatsAppView.tsx`):
  - Adicionado cartão `CONFIGURAÇÕES › INTEGRAÇÕES › WHATSAPP` com status `Conectado como ...`, pareamento por QR Code e os 3 toggles persistidos no SQLite:
    - `Mostrar minhas mensagens do WhatsApp`
    - `Marcar como lida ao abrir uma conversa`
    - `Iniciar GOWA automaticamente`
- **Visão WhatsApp na Ilha redesenhada** (`src/components/island/IslandWhatsAppView.tsx`, `DynamicIsland.tsx`):
  - Pet da Sexta-Feira posicionado à esquerda com iluminação ambiente verde `#25D366`.
  - Lista rolável de conversas com mensagens não lidas (exibindo até 3 contatos visíveis com scroll suave para cima e para baixo quando houver mais de 3) + contador verde de não lidas por contato e no cabeçalho.
  - Botão de **Pesquisa de Contatos** permitindo buscar qualquer contato (do GOWA ou salvo localmente) ou digitar um número para abrir a conversa e enviar mensagem mesmo sem mensagens não lidas, além de leitura e resposta inline na própria Ilha.

---

## [0.14.0] - 2026-12-12

### Adicionado — Etapa 13: Integração com WhatsApp na Ilha e no Hub
- **Botão e visão rápida do WhatsApp na Ilha Dinâmica** (`src/components/island/IslandWhatsAppView.tsx`, `DynamicIsland.tsx`, `SolidIcons.tsx`):
  - Adicionado ícone preenchido `WhatsAppIcon` na barra superior da Ilha abrindo o painel rápido de WhatsApp (iluminação ambiente verde `#25D366`, contatos favoritos clicáveis, envio rápido, templates prontos, atalhos para App Desktop, WhatsApp Web e Hub).
- **Aba dedicada `WhatsApp` no Hub + SQLite v5** (`src/components/hub/whatsapp/WhatsAppView.tsx`, `HubSidebar.tsx`, `HubApp.tsx`, `src-tauri/src/lib.rs`, `src-tauri/src/spotify.rs`):
  - Nova migração SQLite v5 (`whatsapp_contacts`, `whatsapp_messages`), rota `"whatsapp"` na System Tray e liberação segura do protocolo nativo `whatsapp://` em `validate_external_url`.
  - Envio híbrido (`whatsappService.ts`, `whatsappDb.ts`, `whatsappStore.ts`) suportando **WhatsApp Desktop (`whatsapp://`)**, **WhatsApp Web (`wa.me`)** e **Evolution API / Bridge local opcional** (com teste de conexão), além de gestão de contatos favoritos e histórico com reuso em 1 clique.
- **Inteligência Híbrida integrada** (`noAiEngine.ts`, `localTools.ts`, `aiActivityStore.ts`):
  - Comandos no Modo Sem IA (`"abrir whatsapp"`, `"mandar whatsapp para <contato>: <mensagem>"`) e ferramenta `send_whatsapp_message` para IA na Nuvem protegida pelo fluxo **`Deny` / `Allow` / `Always`**.

---

## [0.13.5] - 2026-12-12

### Ajustado
- **Pilha vertical dos 4 mini-pets mais compacta no modo expandido** (`src/components/island/IslandAiHomeView.tsx`):
  - Reduzido o espaçamento entre os 4 mini-pets empilhados (`gap-2 → gap-0.5`, botões `28px → 24px`) para que fiquem bem próximos entre si no modo expandido da Casinha.

---

## [0.13.4] - 2026-12-12

### Ajustado
- **Coluna vertical dos 4 mini-pets sem fundo cinza no modo expandido** (`src/components/island/IslandAiHomeView.tsx`):
  - Removida a cápsula cinza (`bg-[#212129]`) atrás da pilha vertical dos 4 mini-pets quando a Casinha está expandida, fazendo-os flutuar diretamente sobre o fundo preto puro do notch.

---

## [0.13.3] - 2026-12-12

### Ajustado
- **Cartões internos em cinza mais claro (`#212129`)** (`DynamicIsland.tsx`, `IslandAiHomeView.tsx`, `IslandSpotifyMiniPlayer.tsx`):
  - Elevada novamente a luminosidade dos cartões internos da Casinha, Chat, respostas e painel de letras para leitura nítida sobre o fundo preto puro `#040406` sem bordas rígidas.
- **Proporção mais baixa e larga nas pílulas dos 4 mini-pets** (`IslandAiHomeView.tsx`, `DynamicIsland.tsx`):
  - Reduzida a altura das pílulas de `36px` para `30px` (`h-[30px]`) e ampliada a largura da grade 2×2 para `258px` (com notch expandido em `576px`), deixando os 4 botões dos mini-pets mais elegantes, largos e proporcionais à referência.

---

## [0.13.2] - 2026-12-12

### Aprimorado
- **Superfícies internas mais claras sobre o fundo preto puro** (`DynamicIsland.tsx`, `IslandAiHomeView.tsx`, `IslandSpotifyMiniPlayer.tsx`):
  - Elevado o tom cinza dos cartões internos (`bg-[#16161C]`) sobre o fundo preto `#040406` na Casinha, no Chat, nos cartões de resposta e no painel de letras, aumentando o contraste visual sem precisar de bordas duras.
  - Evitado truncamento do nome `Sexta-Feira` no cartão compacto da Casinha exibindo o rótulo curto da IA ativa (`Gemini`, `OpenAI`, `Claude`, `Local`) no modo normal e o modelo completo quando expandido.
- **Ícones preenchidos (solid) em toda a interface** (`src/components/icons/SolidIcons.tsx`, `DynamicIsland.tsx`, `HubSidebar.tsx`):
  - Criados ícones vetoriais sólidos (`SolidHomeIcon`, `SolidChatIcon`, `SolidCalendarIcon`, `SolidMicIcon`, `SolidVolumeIcon`, `SolidVolumeMutedIcon`) substituindo os ícones de contorno fino na barra superior da Ilha, no modo Música, no Chat e na sidebar do Hub.

---

## [0.13.1] - 2026-12-12

### Corrigido e Aprimorado
- **Corrigido bug de 2 cliques para trocar entre as 4 IAs dos mini-pets** (`src/components/island/DynamicIsland.tsx`, `DynamicIsland.test.tsx`):
  - `handleSelectAiProvider`, `handleCycleThinkingLevel` e `handleToggleMode` agora aguardam a conclusão de `saveAiConfig`/`setSetting` no SQLite antes de disparar `broadcastSettings`, protegidos por contador monotônico (`aiConfigVersionRef`) contra leituras atrasadas de `onSettingsUpdated` — a troca agora ocorre instantaneamente no 1º clique.
- **Efeito de brilho luminoso na seleção dos 4 mini-pets** (`src/components/island/IslandAiHomeView.tsx`):
  - Adicionado feixe deslizante de brilho (*shimmer sweep*), anel expansivo luminoso colorido na pílula/ícone selecionado e pulso de energia reforçado na Sexta-Feira.
- **Tamanho do pet da Sexta-Feira levemente aumentado** (`DynamicIsland.tsx`, `IslandAiHomeView.tsx`):
  - Aumentada suavemente a presença do mascote no modo compacto (`32px → 36px`), retorno do Hub (`38px → 42px`), Chat (`60px → 68px`) e Casinha (`58px/64px → 66px/74px`).

---

## [0.13.0] - 2026-12-12

### Adicionado e Aprimorado — Etapa 12: Central de IA (Casinha), 4 Mini-Mascotes "Fontes de Poder", `Deny`/`Allow`/`Always` & Visual Soft Sem Bordas
- **Central de IA na Casinha com 4 Mini-Mascotes "Fontes de Poder"** (`src/components/island/IslandAiHomeView.tsx`, `MinimalistPoroMascot.tsx`, `MascotRenderer.tsx`):
  - Painel esquerdo com a Sexta-Feira energizada pela cor da fonte de poder/estado ativo, nome da IA, progresso em tempo real e botão **Expandir (`↗`)**.
  - Painel direito em grade 2×2 limpa (sem textos redundantes) com os **4 mini-mascotes** (`Gemini`, `OpenAI`, `Claude`, `Local`): selecioná-los troca a fonte de poder da Sexta-Feira sem trocar de lugar com ela, disparando mini-animação elástica com olhos felizes, partículas estelares, selo de check verde e pulso de energia.
  - Ao expandir (`↗`) ou quando há permissão pendente, o painel esquerdo amplia os detalhes enquanto os **4 mini-mascotes se empilham verticalmente à direita**.
- **Fluxo interativo de permissões `Deny` / `Allow` / `Always`** (`src/stores/aiActivityStore.ts`, `src/lib/ai/localTools.ts`, `assistantOrchestrator.ts`, `DynamicIsland.tsx`):
  - Ações mutáveis da IA abrem automaticamente a Casinha expandida com iluminação âmbar, badge `!` no mascote, prévia do comando e botões **`Deny`**, **`Allow`** e **`Always`** (com persistência local das regras `Always` no SQLite e revogação rápida).
- **Visual soft sem bordas rígidas + Iluminação ambiente no Chat e nos cartões** (`DynamicIsland.tsx`, `IslandChatAiSelector.tsx`, `IslandSpotifyMiniPlayer.tsx`, `HubSidebar.tsx`, `HubApp.tsx`):
  - Removidas bordas duras em toda a Ilha e cabeçalho/sidebar do Hub em favor de superfícies elevadas suaves e fluidas.
  - Adicionado gradiente radial de iluminação ambiente refletindo o estado/atividade atual da Sexta-Feira diretamente no fundo do cartão do Chat, na Casinha e nos cartões de resposta.

---

## [0.12.0] - 2026-12-12

### Adicionado — Etapa 11: Nova Barra Superior da Ilha, Visão Chat com Seletor Inferior & Retorno do Botão Hub
- **Nova barra superior com visões internas e retorno do botão Hub** (`src/components/island/DynamicIsland.tsx`):
  - Agrupador interno de navegação com **Casinha (`Home`)** levando à nova visão interna da Central de IA (não abre mais o Hub) e **Chat (`MessageSquare`)** levando à visão principal de conversa, ao lado dos atalhos rápidos (`Treinos`, `Agenda`, `Financeiro`, `Spotify`).
  - Retorno do botão dedicado **Hub** na barra superior para abrir a página inicial do Hub em Tela Cheia sem redundância.
  - Cabeçalho do Modo Música P&B atualizado com atalhos monocromáticos para ir direto à **Casinha** ou ao **Chat**.
- **Seletor de IA embaixo do campo de chat** (`src/components/island/IslandChatAiSelector.tsx`, `DynamicIsland.tsx`):
  - Movidos os controles de modo (`Sem IA` / `IA Nuvem`) e nível de pensamento (`Off` / `Baixo` / `Médio` / `Alto`) para uma barra compacta logo abaixo da caixa de entrada do chat.
  - Adicionado seletor inline de **Provedor e Modelo de IA** (`Gemini`, `OpenAI`, `Claude`, `Custom` + modelos) com persistência imediata no SQLite e sincronização entre janelas.
- **Transições suaves e hitbox sincronizado** (`DynamicIsland.tsx`, `DynamicIsland.test.tsx`):
  - Transições animadas com Motion entre as visões `home`, `chat` e `music` com recalibração automática do hitbox (`click-through`) ao alternar visões ou abrir/fechar o seletor de IA.

---

## [0.11.0] - 2026-12-12

### Adicionado — Etapa 10: Modo Música Imersivo (Fundo Preto & Branco) e Letras na Ilha
- **Modo Música Imersivo monocromático na Ilha Dinâmica** (`src/components/island/DynamicIsland.tsx`, `src/components/island/IslandSpotifyMiniPlayer.tsx`):
  - Quando há música tocando no Spotify, expandir a Ilha abre diretamente a visão dedicada de música mantendo o **fundo preto puro (`#040406`)** do notch (sem caixa verde nem mistura com o chat), exibindo capa da música, título/artista, ondas de áudio, controles de reprodução, barra de progresso sem delay e volume todos em **branco de alto contraste**.
  - Alternância instantânea no cabeçalho entre o Modo Música e a visão de Chat da Sexta-Feira sem interromper a reprodução.
- **Botão de Letra e Visão Dividida (Capa à Esquerda + Letra à Direita)** (`src/lib/spotify/lyricsService.ts`, `src/lib/spotify/lyricsService.test.ts`, `IslandSpotifyMiniPlayer.tsx`):
  - Novo serviço de letras `lyricsService.ts` integrado à API pública **LRCLIB** (sem chave de API) com cache em memória, normalização de títulos, suporte a **letras sincronizadas (LRC)** com destaque automático do verso atual, clique no verso para pular para o timestamp (`seek`) e fallback para letras simples, faixas instrumentais e retentativa em caso de erro.
  - Ao ativar o botão **Letra**, a capa da música e controles principais ficam organizados à esquerda e o painel rolável da letra aparece ao lado direito.

---

## [0.10.6] - 2026-12-12

### Documentação e Planejamento
- **Novo roadmap estruturado em `ETAPAS.md` (Etapas 10 a 15)**:
  - **Etapa 10 (`v0.11.0`)**: Modo Música Imersivo (fundo preto + controles brancos) e visão de Letras (capa à esquerda, letra à direita).
  - **Etapa 11 (`v0.12.0`)**: Nova barra superior da Ilha (Casinha, Chat com seletor de IA abaixo da entrada, Música, atalhos e retorno do botão Hub).
  - **Etapa 12 (`v0.13.0`)**: Central de IA na Casinha, 4 mini-mascotes como "Fontes de Poder" com mini-animação premium, expansão com mini-mascotes empilhados à direita e fluxo `Deny` / `Allow` / `Always`.
  - **Etapa 13 (`v0.14.0`)**: Integração com WhatsApp na Ilha e no Hub.
  - **Etapa 14 (`v0.15.0`)**: Estética Liquid Glass inspirada em `bilalgursen/liquid-glass`.
  - **Etapa 15 (`v1.0.0`)**: Otimização 24/7, Configurações completas e Instalador Windows.

---

## [0.10.5] - 2026-12-12

### Ajustado
- **Remoção do botão redundante `Hub` na barra superior da Ilha Dinâmica** (`src/components/island/DynamicIsland.tsx`, `src/components/island/DynamicIsland.test.tsx`):
  - Removida a pílula duplicada `Hub` da barra superior expandida, deixando apenas o botão da casinha (`Início`) na esquerda para abrir o Hub em Tela Cheia e deixando o cabeçalho mais limpo.

---

## [0.10.4] - 2026-12-11

### Corrigido e Ajustado
- **Eliminado bug visual / pulo ao mexer na barra de progresso da música** (`src/hooks/useInterpolatedTrackProgress.ts`, `src/stores/spotifyStore.ts`, `src/components/island/IslandSpotifyMiniPlayer.tsx`):
  - Cálculo de `useInterpolatedTrackProgress` tornado síncrono durante o render (eliminando o flash de 1 frame de volta para o tempo antigo ao soltar o arraste).
  - Adicionado bloqueio temporário pós-seek (`seekLockUntil` de 1,85s para a mesma faixa) na store para impedir que leituras atrasadas do SMTC puxem a barra de volta logo após o clique/arraste, além de rastreamento via `ref` para cliques rápidos e `onPointerCancel`.
- **Modo repouso musical restaurado ao visual limpo estilo Apple** (`src/components/island/DynamicIsland.tsx`):
  - No repouso compacto durante música, volta a exibir apenas a **capa quadrada arredondada à esquerda** e as **ondas ao vivo à direita**, mantendo o **pet da Sexta-Feira usando headset curtindo a música no modo expandido**.

---

## [0.10.3] - 2026-12-11

### Aprimorado — Pet com Headset na Vibe Musical, Repouso com Pet + Capa e Sliders Instantâneos
- **Pet da Sexta-Feira mantido no modo repouso musical** (`src/components/island/DynamicIsland.tsx`):
  - No modo compacto enquanto uma música toca, o pet permanece à esquerda com a **capa da música logo ao seu lado** e as **ondas de áudio no ritmo** à direita.
- **Pet curtindo a música com Headset** (`src/components/mascot/MinimalistPoroMascot.tsx`, `MascotRenderer.tsx`, `DynamicIsland.tsx`):
  - Quando o Spotify está tocando, o pet veste um **headset estiloso com detalhes verde Spotify**, nota musical sutil flutuando e animação ritmada de balanço curtindo a vibe da faixa (tanto no repouso quanto na Ilha expandida).
- **Barras de progresso e volume 100% sincronizadas com a bolinha** (`src/components/island/IslandSpotifyMiniPlayer.tsx`):
  - Removido o atraso de transição CSS (`transition-[width]`) nas barras branca de volume e de progresso para que o preenchimento acompanhe a bolinha instantaneamente no mesmo frame, além de envio ao vivo com throttle (`60ms`) durante o arraste do volume.

---

## [0.10.2] - 2026-12-11

### Aprimorado — Experiência Visual e Controle Real do Spotify na Ilha e no Hub
- **Mini-player expandido estilo Spotify (fundo verde + detalhes em branco)** (`src/components/island/IslandSpotifyMiniPlayer.tsx`):
  - Superfície em verde Spotify de alto contraste (`#169244 → #0E692F`, contraste WCAG AA com texto branco puro) com botão Play/Pause circular branco, ícones de transporte brancos e barra de progresso branca com bolinha arrastável no hover/arraste.
- **Volume estilo Spotify funcionando até sem login (WASAPI + Web API)** (`src-tauri/src/spotify.rs`, `src/lib/spotify/spotifyService.ts`, `IslandSpotifyMiniPlayer.tsx`, `SpotifyView.tsx`):
  - Adicionado controle de volume do Spotify (botão alto-falante mudo/som + barra horizontal branca interativa) tanto no mini-player da Ilha quanto no Hub.
  - Controle nativo por aplicativo via Windows Core Audio WASAPI (`ISimpleAudioVolume`) diretamente na sessão de áudio do Spotify sem exigir login, com suporte completo à Spotify Web API quando conectado.
- **Barra de progresso em tempo real sem delay + seek interativo** (`src-tauri/src/spotify.rs`, `src/hooks/useInterpolatedTrackProgress.ts`):
  - Eliminado o atraso de 5–15s do SMTC no Windows interpolando `Position + (Now - LastUpdatedTime)` em Rust e atualizando a UI suavemente a cada `250ms`.
  - Adicionado `spotify_smtc_seek` nativo (`TryChangePlaybackPositionAsync`) + seek via Web API permitindo clicar, arrastar ou usar as setas do teclado para pular para qualquer ponto da música.
- **Modo repouso compacto estilo Apple Dynamic Island** (`src/components/island/DynamicIsland.tsx`, `src/components/spotify/SpotifyWaveform.tsx`):
  - Enquanto uma música toca em repouso, o notch exibe a **capa quadrada arredondada à esquerda** e **6 barras de ondas sonoras à direita** pulsando no ritmo real da música via pico de áudio WASAPI (`IAudioMeterInformation::GetPeakValue`, 0 re-renders React).
- **Validação completa (`pnpm verify`):** 45 testes Vitest + build limpo + 11 testes unitários Rust.

---

## [0.10.1] - 2026-12-11

### Alterado
- **Ilha Dinâmica integrada ao topo da tela em formato Notch** (`src/components/island/DynamicIsland.tsx`, `IslandIntroStage.tsx`, `src-tauri/src/lib.rs`, `DynamicIsland.test.tsx`):
  - Removido o espaçamento superior flutuante (`pt-4` → `pt-0`, `ISLAND_DEFAULT_TOP = 0.0`) e a borda superior (`border-t-0`, `rounded-t-none`), encaixando a Sexta-Feira rente à borda superior do monitor.
  - Adicionadas duas curvas côncavas laterais em SVG (`15×15 px`) sincronizadas via variáveis CSS (`--notch-bg` e `--notch-border`) e `layout="position"`, fundindo o notch perfeitamente à borda da tela em todos os estados (repouso compacto, hover, intro Canvas 2D + GSAP, retorno do Hub e modo expandido).
  - Linha de realce de cor realocada para a borda inferior do notch (`bottom-0`) para acabamento natural sem recorte artificial no topo.

---

## [0.10.0] - 2026-12-11

### Adicionado — Etapa 9: Integração Completa com o Spotify
- **Camada nativa Windows SMTC (zero login) em Rust/WinRT** (`src-tauri/src/spotify.rs`, `src-tauri/Cargo.toml`, `src-tauri/src/lib.rs`):
  - Leitura assíncrona em tempo real da sessão do Spotify (e mídia ativa do Windows) via `GlobalSystemMediaTransportControlsSessionManager`: título, artista, álbum, capa em `data:` base64, estado de reprodução e timeline (`positionMs` / `durationMs`).
  - Comandos nativos instantâneos `Play`, `Pause`, `Toggle`, `Próxima` e `Anterior` sem exigir conta conectada.
  - Servidor local efêmero de callback OAuth 2.0 PKCE em `http://127.0.0.1:43821/callback` com validação de `state` anti-CSRF, cancelamento e comando seguro `open_external_url` (Win32 `ShellExecuteW`).
  - Adicionado atalho **Spotify** no menu da bandeja do sistema (System Tray) e suporte à rota `spotify` em `normalize_hub_tab`.
- **Autenticação Spotify Web API (OAuth 2.0 PKCE) + Serviço Híbrido** (`src/lib/spotify/spotifyAuth.ts`, `spotifyApi.ts`, `spotifyService.ts`, `src/stores/spotifyStore.ts`, `src/hooks/useSpotifyPoller.ts`):
  - Fluxo OAuth 2.0 PKCE completo sem Client Secret, com persistência e refresh automático de tokens no SQLite local (`app_settings`) e sincronização entre Ilha e Hub (`spotify:changed`).
  - Serviço híbrido inteligente: usa Spotify Web API quando conectado e faz fallback automático para Windows SMTC caso a conta seja Free (`403`) ou não haja dispositivo ativo na API (`404`).
- **Ilha Dinâmica + Mini-Player Integrado** (`src/components/island/DynamicIsland.tsx`, `IslandSpotifyMiniPlayer.tsx`, `src/components/spotify/SpotifyIcon.tsx`):
  - Novo ícone do **Spotify** ao lado de Investimentos/Financeiro na barra superior da Ilha (com destaque verde ao vivo quando tocando) para abrir a aba Spotify no Hub.
  - Mini-player integrado na Ilha expandida com capa, título/artista, badge de origem (`Windows`/`API`), barra de progresso, botões Anterior, Play/Pause, Próxima e Curtir.
  - Indicador compacto verde na pílula quando há música tocando (e sem alerta/timer ativo).
- **Nova aba dedicada `Spotify` no Hub em Tela Cheia** (`src/components/hub/spotify/SpotifyView.tsx`, `HubSidebar.tsx`, `HubApp.tsx`):
  - Hero Player com capa, barra de progresso/seek, Shuffle, Anterior, Play/Pause, Próxima, Repeat, Curtir e controle de Volume.
  - Painel de conexão OAuth 2.0 PKCE com cópia rápida do Redirect URI (`http://127.0.0.1:43821/callback`).
  - Abas completas para **Playlists** (com lista de faixas e tocadas recentemente), **Buscar** (músicas e playlists com Play e Curtir) e **Dispositivos** (Spotify Connect com transferência em 1 clique).
- **Inteligência Híbrida e Voz** (`src/lib/ai/noAiEngine.ts`, `src/lib/ai/localTools.ts`):
  - Comandos naturais no Modo Sem IA e por voz: `abrir spotify`, `o que está tocando`, `pausar música`, `tocar música`, `próxima música`, `música anterior`, `curtir música`, `volume <0-100>` e `tocar <música/artista/playlist>`.
  - Nova ferramenta `control_spotify` registrada para *tool calling* da IA na Nuvem.
- **Validação completa (`pnpm verify`):** 45 testes automatizados Vitest (11 suítes) + build de produção limpo (`tsc && vite build`) + 10 testes unitários Rust (`cargo test`).

---

## [0.9.9] - 2026-12-11

### Alterado e Planejado
- **Atalho global `Ctrl + Shift + Espaço` agora traz a Sexta-Feira no modo padrão compacto** (`src/components/island/DynamicIsland.tsx`, `DynamicIsland.test.tsx`):
  - Ao pressionar `Ctrl + Shift + Espaço`, a Ilha sobe à frente das janelas no seu formato compacto padrão (sem abrir automaticamente a caixa de chat), permitindo visualizar a barra, clicar para expandir o chat quando desejar, ou dispensá-la clicando fora, pressionando `Esc` ou repetindo o atalho.
- **Planejamento da Integração com o Spotify registrado no roadmap** (`ETAPAS.md`, `CONTEXTO.md`):
  - Definida a próxima etapa dedicada (**Etapa 9 — Integração com o Spotify**) com ícone ao lado de Investimentos/Financeiro, mini-player na Ilha, aba completa no Hub, controle nativo Windows (SMTC) sem login + OAuth 2.0 PKCE com Spotify Web API e comandos por voz/IA.

---

## [0.9.8] - 2026-12-11

### Adicionado e Aprimorado
- **Animação interativa de carinho ao clicar no pet da Sexta-Feira** (`MinimalistPoroMascot.tsx`, `MascotRenderer.tsx`, `soundEngine.ts`, `DynamicIsland.tsx`, `HubSidebar.tsx`, `HubViews.tsx`):
  - Clicar no pet (na Ilha expandida, na barra lateral do Hub ou no banner de Início do Hub) dispara uma reação acolhedora: **squish tátil de cafuné + balanço carinhoso**, **olhos arqueados sorrindo (`^ ^`)**, **bochechas rosadas**, **glow quente** e **5 estrelinhas brancas pontiagudas subindo acima da cabecinha**, acompanhado de um micro-efeito sonoro suave (`"pet"`, respeitando o modo mudo).
  - Cliques repetidos relançam o burst de estrelinhas de forma contínua e fluida.
- **Rastreamento expressivo do mouse pelos olhos (zero re-renders React):**
  - Substituído o `setLook` em estado React por `useMotionValue` + `useSpring` + `useTransform` calculados em relação ao centro real do próprio mascote (`Math.tanh` com alcance ampliado de `±8.2` horizontal e `±5.8` vertical).
  - Inclui micro-parallax nos reflexos dos olhos, bochechas e leve inclinação da cabecinha acompanhando o cursor por toda a interface da Sexta-Feira (Ilha compacta no hover, Ilha expandida e Hub em Tela Cheia).
- **Cobertura de testes ampliada:** 35 testes automatizados Vitest + build limpo + 6 testes unitários Rust.

---

## [0.9.7] - 2026-12-11

### Aprimorado
- **Motor contínuo de abertura em Canvas 2D HiDPI + GSAP Master Timeline (60–120 fps)** (`src/components/island/introCanvasRenderer.ts`, `IslandIntroStage.tsx`, `DynamicIsland.tsx`, `MinimalistPoroMascot.tsx`):
  - Substituída a intro baseada em `setTimeout` + troca seca de JSX por uma **timeline GSAP unificada** renderizada em um único `<canvas>` HiDPI sem realocação de textura, entregando fluidez contínua de ponta a ponta.
  - **Nuvem 3D de 76 estrelas orbitais** com ordenação de profundidade (passam atrás e na frente do pet com parallax suave) e glow radial aveludado nativo em Canvas.
  - **Morphing contínuo dos olhos** (`^ ^` → piscada suave → `• •` com brilho especular), mãozinha direita em cápsula acenando com *follow-through*, bolinha `•••` com onda animada e antecipação elástica (*squash & stretch*).
  - **Caminhada parabólica real dos 4 mini-pets coloridos** no ato final (passinhos elásticos, pezinhos alternados, balanço de mãozinhas, sombra colorida que contrai no salto e pouso macio na formação 2×2).
  - **Handoff contínuo sem cortes (`dock`):** a própria pílula contrai de `420 × 120 px` até `264 × 48 px` enquanto todos os 5 personagens e o título `"Sexta-Feira"` pousam pixel a pixel nas coordenadas exatas do modo compacto.
  - Removido o filtro SVG pesado `<feDropShadow>` de `MinimalistPoroMascot.tsx` para eliminar repintura em CPU no WebView2 durante o uso 24/7.
- **Validação completa (`pnpm verify`):** 34 testes Vitest (incluindo verificação da timeline GSAP em todas as 5 fases e contração real da pílula) + build limpo + 6 testes unitários Rust.

---

## [0.9.6] - 2026-12-11

### Aprimorado
- **Nova coreografia cinematográfica da introdução da Ilha Dinâmica** (`src/components/island/IslandIntroStage.tsx`, `DynamicIsland.tsx`, `MinimalistPoroMascot.tsx`, `MascotRenderer.tsx`, `MiniMascotSquad.tsx`):
  - Janela da intro levemente mais ampla (`420 × 120 px`) com fundo escuro limpo e **apenas o pet principal centralizado** inicialmente (sem textos nem badges), envolto por glow luminoso radial roxo-branco e nuvem orbital de partículas estelares cintilantes.
  - Sequência animada em 4 tempos: **chegada sorrindo (`^ ^`)** → **olhos abertos + aceno animado com mãozinha em cápsula** → **bolinha expressiva (`•••`)** → **deslizamento do pet para a esquerda enquanto os 4 mini-pets coloridos surgem somente no final e caminham com passinhos/saltinhos até o lado direito em formação 2×2**, antes da Ilha contrair suavemente para o modo compacto.
  - Interrupção imediata ao clicar na Ilha ou acionar `Ctrl + Shift + Espaço`.
- **Cobertura de testes ampliada:** 34 testes automatizados Vitest + build limpo + 6 testes unitários Rust.

---

## [0.9.5] - 2026-12-11

### Otimizado
- **Redução drástica do consumo de disco em builds Rust de desenvolvimento** (`src-tauri/Cargo.toml`): configurado `[profile.dev]` com `debug = "line-tables-only"` e `[profile.dev.package."*"] debug = 0`, eliminando símbolos PDB multi-GB das dependências externas (`tauri`, `windows`, `sqlx`) que haviam inflado `src-tauri/target` para `28,1 GB`.

---

## [0.9.4] - 2026-12-11

### Adicionado e Corrigido
- **Sistema nativo integrado de voz da Sexta-Feira (sem janela `Win + H` do Windows)** (`src/lib/voiceEngine.ts`, `src/lib/voiceWorker.ts`, `DynamicIsland.tsx`):
  - Captura direta do microfone dentro da própria Ilha (`getUserMedia` + `AudioContext` + detector automático de atividade de voz/silêncio que encerra após `1,5s` de silêncio ou ao clicar no microfone).
  - Transcrição híbrida 100% integrada: usa **Whisper local offline (`onnx-community/whisper-tiny` via `@huggingface/transformers` em Web Worker)** sem chave de API e com cache persistente no WebView2 (carregado sob demanda para zero impacto em RAM), ou transcrição direta via **Gemini / OpenAI / Groq** quando configurado em Modo IA Nuvem.
- **Atalho global `Ctrl + Shift + Espaço` com thread Win32 `RegisterHotKey` dedicada** (`src-tauri/src/lib.rs`, `src/lib/tauriBridge.ts`, `DynamicIsland.tsx`):
  - Substituído o registro do plugin por thread Win32 dedicada (`RegisterHotKey` + `GetMessageW`) que inspeciona o estado real do kernel (`GetForegroundWindow` + `WS_EX_TOPMOST`) em vez de flags em cache, emite `island:summon` explícito (`true`/`false`), sincroniza `ClickThroughState` com o watcher e aplica `AllowSetForegroundWindow` + `AttachThreadInput` + `SetWindowPos(HWND_TOPMOST)` + `SetForegroundWindow` em todas as chamadas repetidas.
- **Cobertura de testes ampliada:** 33 testes automatizados Vitest + 6 testes unitários Rust.

---

## [0.9.3] - 2026-12-11

### Corrigido
- **Atalho `Ctrl + Shift + Espaço` confiável em todas as chamadas repetidas** (`src-tauri/src/lib.rs`): removido o `set_always_on_bottom(true)` pegajoso do `tao` e o bloqueio na thread do hotkey; agora usa Win32 `SetWindowPos` (`HWND_TOPMOST` / `HWND_NOTOPMOST` + `HWND_BOTTOM`) com `AttachThreadInput` + `SetForegroundWindow` despachado via `run_on_main_thread`, trazendo a Sexta-Feira à frente e com foco de teclado em todas as ativações sobre navegadores/apps.
- **Microfone via Digitação por Voz nativa do Windows (`Win + H`) sem erro `0x800455A0`** (`src-tauri/src/voice.rs`, `src/lib/voiceEngine.ts`, `DynamicIsland.tsx`): substituído o WinRT `SpeechRecognizer.RecognizeAsync` (que exige identidade de pacote MSIX em apps desempacotados, gerando `0x800455A0`) pelo acionamento nativo da Digitação por Voz do Windows (`SendInput` `VK_LWIN + H`) direto no campo focado, com proteção contra fechamento no `blur` durante a escuta e envio automático do comando após breve pausa (`1,8s`).

---

## [0.9.2] - 2026-12-11

### Corrigido
- **Reconhecimento de voz nativo Windows WinRT (`pt-BR`) sem erro `network`** (`src-tauri/src/voice.rs`, `src-tauri/Cargo.toml`, `src/lib/voiceEngine.ts`, `src/lib/tauriBridge.ts`): substituída a chamada à Web Speech API do WebView2 (que falhava com `Erro no microfone (network)`) por reconhecimento de fala nativo do Windows via `Windows::Media::SpeechRecognition` em Rust (`windows 0.62`), com transcrição parcial ao vivo (`voice:interim`), cancelamento imediato e mensagens claras caso a privacidade de fala/microfone do Windows esteja desativada.
- **Atalho global confiável no Windows 11 com elevação imediata à frente** (`src-tauri/src/lib.rs`, `DynamicIsland.tsx`): substituído `Win + Alt + Espaço` (bloqueado pelo Windows 11 Shell/`MOD_WIN`) por **`Ctrl + Shift + Espaço`** com fallback automático (`Ctrl + Alt + Espaço` → `Alt + Shift + Espaço`), sincronização do atalho ativo via `get_active_shortcut` e elevação síncrona da janela dentro do callback nativo de hotkey para superar o *Foreground Lock* do Windows 11 e trazer a Ilha imediatamente sobre o navegador.
- **Limpeza automática de erros temporários (fim do "Lembrete" amarelo preso)** (`DynamicIsland.tsx`): erros temporários (microfone/consulta) agora exibem `"Aviso"` em vez de `"Lembrete"`, retornam automaticamente ao estado normal (`idle`) após `3,6s` e são limpos imediatamente ao abrir/fechar o chat ou fechar o cartão de erro.
- **Cobertura de testes ampliada:** 32 testes automatizados Vitest + 7 testes unitários Rust (`voice::tests` + candidatos de atalho global).

---

## [0.9.1] - 2026-12-11

### Alterado e Corrigido
- **Sempre não intrusiva + Atalho único `Win + Alt + Espaço` + Fechar clicando fora** (`src-tauri/src/lib.rs`, `DynamicIsland.tsx`, `assistantStore.ts`): removido o modo/botão de fixar (`Pin`) e o botão `X` da barra superior do chat; a Ilha permanece sempre atrás das janelas, sobe apenas quando chamada pelo atalho único **`Win + Alt + Espaço`** (ou alertas) e volta automaticamente ao modo compacto ao clicar fora dela (`island:blur` nativo + `mousedown` externo + `Esc`).
- **Fundo preto puro no repouso com realce roxo apenas no hover** (`DynamicIsland.tsx`): no modo compacto em repouso a pílula exibe fundo preto limpo (`#040406`) sem halo/borda roxa (mantendo apenas o brilho do próprio mascote), iluminando o fundo em roxo suavemente ao passar o mouse por cima.
- **Mini-mascotes 2×2 e mascotes sem mãozinhas em repouso** (`MiniMascotSquad.tsx`, `MinimalistPoroMascot.tsx`): os 4 mini-mascotes agora ficam dispostos em grade **`2×2`** (2 em cima, 2 embaixo) dentro da pílula compacta `264×48`, e tanto o mascote principal quanto os mini-mascotes ocultam as mãozinhas em repouso (`idle`/`focus`), exibindo-as apenas em estados ativos.
- **Animação fluida ao fechar o Hub** (`src-tauri/src/lib.rs`, `HubApp.tsx`, `DynamicIsland.tsx`): ao fechar a janela do Hub, ela encolhe fluidamente em direção ao topo (`hub:closing` em `220ms`) e a Ilha Dinâmica absorve o retorno (`island:hub-returned`) contraindo suavemente de volta ao modo normal.
- **Interface mais limpa sem seletores manuais de estado** (`DynamicIsland.tsx`): removida a grade manual de 8 estados (que agora ocorrem 100% automaticamente) e ocultado o selo de status ao lado de `"Sexta-Feira"`, exibindo-o apenas para estados importantes (**Ouvindo**, **Digitando** e **Alerta**).
- **Cobertura de testes ampliada:** 31 testes automatizados Vitest + 5 testes unitários Rust validando todos os comportamentos novos.

---

## [0.9.0] - 2026-12-11

### Adicionado
- **Modo não intrusivo (atrás das janelas por padrão) + Atalho sem conflito `Win + Alt + Espaço`** (`src-tauri/tauri.conf.json`, `src-tauri/src/lib.rs`, `src/lib/tauriBridge.ts`, `DynamicIsland.tsx`):
  - A Ilha Dinâmica agora inicia atrás das janelas abertas (`alwaysOnTop: false` + `set_always_on_bottom(true)`), deixando de bloquear abas de navegadores (Opera/Chrome) ou barras de título.
  - Novo atalho global **`Win + Alt + Espaço`** (sem conflitos com Windows 11, Opera, Chrome, VS Code ou teclas `AltGr` do teclado ABNT2) + botão **Fixar no topo (`Pin`)** e opção no System Tray para trazer a Ilha à frente ou devolvê-la para trás a qualquer momento.
  - O atalho **`Ctrl + Shift + Espaço`** traz a Ilha à frente e expande o comando rápido; ao fechar (`Esc`/`X`), ela volta automaticamente para trás (salvo se fixada). Alertas da Agenda também sobem a Ilha temporariamente.
- **Esquadrão de Mini-Mascotes Orquestrados** (`src/components/mascot/MiniMascotSquad.tsx`, `DynamicIsland.tsx`): substituídas as 4 bolinhas estáticas da pílula por 4 mini-mascotes inspirados na própria Sexta-Feira (Núcleo Roxo, Treinos Esmeralda, Agenda Âmbar e Financeiro Celeste), reagindo com flutuação suave e sincronizada aos estados da assistente.
- **Animação de Inicialização da Ilha** (`DynamicIsland.tsx`): ao abrir o aplicativo, a Ilha surge em formato maior (`364×114`) apresentando a Sexta-Feira acenando no centro ladeada pelos 4 mini-mascotes e depois contrai suavemente por mola (*spring*) para a pílula compacta normal (`292×48`), descendo automaticamente para trás das janelas (totalmente interrompível ao clicar ou usar atalho).

### Corrigido
- **Seletor de estados sem barra de rolagem nativa** (`DynamicIsland.tsx`): substituído `overflow-x-auto` por grade limpa `4×2` (`grid-cols-4`), eliminando a barra de rolagem horizontal branca do Windows e o corte dos botões `Alerta` e `Foco`.
- **Cobertura de testes ampliada:** 31 testes automatizados Vitest + 5 testes unitários Rust validando `resolve_island_layer_flags`, hitbox centralizada para `292px`, animação de intro, mini-mascotes e alternância de camada Z-order.

---

## [0.8.1] - 2026-12-11

### Corrigido
- **Recorte inferior e perda das bordas arredondadas na Ilha Dinâmica** (`src-tauri/tauri.conf.json`, `DynamicIsland.tsx`, `src/index.css`): ampliada a área transparente da janela da Ilha de `580×290` para `640×620` (com tudo fora da hitbox permanecendo 100% *click-through*), adicionado limite de altura (`max-h-[556px]`) preservando os cantos arredondados (`rounded-[26px]`) e a barra inferior de estados, e incluída rolagem suave dedicada (`island-scroll`, `max-h-[168px]`) para respostas longas no cartão de chat.
- **Sombra preta retangular ao redor da Ilha** (`DynamicIsland.tsx`, `src-tauri/src/lib.rs`): adicionadas margens transparentes generosas (`px-12 pt-4 pb-12` — 48px laterais, 16px no topo e 48px na base), recalibrada a `box-shadow` para desaparecer completamente antes das bordas da janela sem recorte retangular, desativada explicitamente a sombra nativa DWM (`set_shadow(false)`) no setup Rust e ajustada a hitbox padrão centralizada (`x: 188`, `y: 16`).
- **Polimento visual do cartão de resposta** (`DynamicIsland.tsx`): eliminada a duplicação do texto completo da resposta na linha de dica acima do cartão quando a resposta já está exibida.
- **Cobertura de testes ampliada:** 29 testes automatizados Vitest + 4 testes unitários Rust validando hitbox centralizada, preservação de bordas arredondadas e área rolável de resposta.

---

## [0.8.0] - 2026-12-11

### Adicionado
- **Motor Local Sem IA — Estilo Alexa** (`src/lib/ai/noAiEngine.ts`): funciona 100% gratuito e sem chave de API diretamente na Ilha Dinâmica com clima atual/previsão via **Open-Meteo**, hora/data, timers e cronômetro na Ilha, calculadora segura (parser próprio sem `eval`), buscas rápidas nos dados locais e comandos em linguagem natural para Agenda, Financeiro e Treinos.
- **Motor de IA na Nuvem — Inspirado no Antigravity** (`src/lib/ai/cloudAiEngine.ts`, `src/lib/ai/aiConfig.ts`): seleção de **Provedor** (**Google Gemini**, **OpenAI**, **Anthropic Claude** ou **OpenAI-Compatível / Ollama / Groq / OpenRouter**), escolha de **Modelo**, seletor de **Nível de Pensamento (*Thinking / Reasoning*: Off / Baixo / Médio / Alto)** acessível na própria Ilha Dinâmica e em Configurações, e alternância instantânea entre Modo Sem IA e IA na Nuvem.
- **Tool Calling conectado aos módulos locais** (`src/lib/ai/localTools.ts`): 7 ferramentas locais (`get_daily_summary`, `schedule_agenda_event`, `register_finance_transaction`, `register_investment_contribution`, `create_workout_plan`, `start_island_timer`, `get_weather`) executáveis tanto pela IA na Nuvem quanto pelo Modo Sem IA.
- **Estados do mascote em tempo real + Suporte opcional de voz** (`src/lib/voiceEngine.ts`, `DynamicIsland.tsx`, `HubViews.tsx`): transições reais **Ouvindo → Pensando → Digitando → Celebrando**, cartão de resposta com selo das ferramentas executadas, entrada por microfone (`SpeechRecognition` pt-BR) e leitura de respostas em voz alta (`speechSynthesis` pt-BR configurável).
- **Cobertura de testes ampliada:** 28 testes automatizados Vitest (`aiEngines.test.ts` + suítes de Ilha, Hub, Treinos, Agenda e Financeiro) + 3 testes unitários Rust.

---

## [0.7.0] - 2026-12-11

### Adicionado
- **Módulo completo de Investimentos & Financeiro** (`FinanceiroView`, `CashflowTab`, `PortfolioTab`, `FinanceAnalyticsTab`):
  - **Fluxo de Caixa & Orçamento Mensal:** controle de receitas e despesas por mês (navegação mensal, saldo, taxa de poupança, filtros por tipo) e definição de tetos mensais por categoria com barras de progresso dinâmicas (verde/âmbar/vermelho).
  - **Carteira de Investimentos & Metas Patrimoniais** (`financeDb.ts`, `financeUtils.ts`): suporte a **Renda Fixa**, **Ações**, **FIIs**, **ETFs** e **Cripto**, cálculo automático de custo, valor atual, rentabilidade (`R$` e `%`), função **Aporte** com recálculo automático de **preço médio ponderado**, e painel de **Metas Patrimoniais** com aportes rápidos e acompanhamento percentual.
  - **Gráficos Interativos Recharts:** gráfico Donut de **Distribuição da Carteira** por classe de ativo com legenda percentual, gráfico de **Evolução Patrimonial** (com alternância para **Receitas × Despesas** mensais) e ranking de **Despesas por Categoria**.
- **Migração SQLite v4** em `src-tauri/src/lib.rs`: novas tabelas `finance_budgets` (orçamentos mensais) e `finance_snapshots` (histórico mensal de evolução patrimonial), totalizando 11 tabelas locais offline-first.
- **Cobertura de testes ampliada:** 24 testes automatizados Vitest (`financeUtils.test.ts`, `FinanceiroView.test.tsx`, `agendaUtils.test.ts`, `AgendaView.test.tsx`, `workoutUtils.test.ts`, `TreinosView.test.tsx`, `DynamicIsland.test.tsx`, `HubApp.test.tsx`) + 3 testes unitários Rust validando migrações v1–v4.

---

## [0.6.0] - 2026-12-11

### Adicionado
- **Módulo completo de Agenda & Calendário** (`AgendaView`, `AgendaCalendar`, `AgendaFormPanel`):
  - **Calendário interativo com 3 visões:** **Mensal** (grade de 42 dias com chips coloridos), **Semanal** (7 colunas com cards ordenados por horário e toggle rápido de tarefas) e **Diária** (linha do dia detalhada com descrição, categoria, recorrência e antecedência do alerta), além de navegação Anterior / Hoje / Próximo.
  - **Cadastro completo de compromissos, tarefas e rotinas recorrentes** (`agendaDb.ts`, `agendaUtils.ts`): suporte a categorias (`Pessoal`, `Trabalho`, `Saúde`, `Estudos`, `Finanças`), paleta de cores personalizável, marcação de conclusão de tarefas, recorrência (`Único`, `Diária`, `Dias úteis`, `Semanal` com seleção dos dias da semana e `Mensal`) e configuração de antecedência do lembrete.
  - **Alertas agendados animados na Ilha Dinâmica** (`useAgendaAlertWatcher`, `agendaAlertStore`, `DynamicIsland.tsx`): monitor leve 24/7 na Ilha que sincroniza via `agenda:changed` / `agenda:alert`, dispara **luz Âmbar (`#F59E0B`)**, **efeito sonoro**, **notificação nativa do Windows** e banner interativo na Ilha (compacta e expandida) com ações **Ver Agenda** e **Dispensar**, além do botão **Testar alerta na Ilha** no Hub.
- **Migração SQLite v3** em `src-tauri/src/lib.rs`: novas colunas `recurrence`, `recurrence_days` e `last_reminded_occurrence` em `agenda_events` para suportar rotinas recorrentes e evitar disparos duplicados de alertas.
- **Cobertura de testes ampliada:** 19 testes automatizados Vitest (`agendaUtils.test.ts`, `AgendaView.test.tsx`, `DynamicIsland.test.tsx`, `HubApp.test.tsx`, `TreinosView.test.tsx`, `workoutUtils.test.ts`) + 3 testes unitários Rust validando migrações v1, v2 e v3.

---

## [0.5.0] - 2026-12-11

### Adicionado
- **Módulo completo de Treinos — Academia & Corrida** (`TreinosView`, `GymTab`, `RunningTab`, `WorkoutAnalyticsTab`):
  - **Musculação:** editor completo de fichas customizadas (CRUD, reordenação de exercícios, séries, repetições, carga em kg, descanso em segundos, modelos prontos A/B/C e registro de sessões concluídas com atualização opcional das cargas na ficha).
  - **Corrida:** editor e registro de corridas por subtipo (**Rodagem**, **Tiros / Intervalados**, **Longão**, **Tempo / Prova**), modelos reutilizáveis e **calculadora automática de pace (min/km)**, velocidade média e projeções 5K/10K em tempo real.
  - **Timer de descanso & cronômetro ao vivo na Ilha Dinâmica:** sincronização em tempo real entre Hub e Ilha via eventos Tauri (`workout:timer` / `workout:timer:request-sync`) + timestamps leves sem polling em idle; controles de pausar, retomar, `+15s` e encerrar tanto na Ilha (compacta e expandida) quanto no Hub, com alerta sonoro e notificação nativa ao concluir o descanso, além de comandos rápidos (`descanso 60`, `cronometro`) na Ilha.
  - **Histórico & Gráficos de Evolução (Recharts):** KPIs consolidados, gráfico de evolução de cargas por exercício ou volume total (kg), gráfico de corrida com alternância entre Distância (km) e Pace (min/km), e histórico filtrável com exclusão.
- **Migração SQLite v2** em `src-tauri/src/lib.rs`: novas colunas `run_subtype`, `duration_seconds` e `total_volume_kg` em `workout_logs`, além da tabela `workout_exercise_logs` para progressão histórica de cargas por exercício.
- **Cobertura de testes ampliada:** 13 testes automatizados Vitest (`workoutUtils.test.ts`, `TreinosView.test.tsx`, `DynamicIsland.test.tsx`, `HubApp.test.tsx`) + 3 testes unitários Rust validando migrações v1 e v2.

---

## [0.4.1] - 2026-12-11

### Corrigido
- Corrigido deadlock no Windows/WebView2 ao abrir o Hub pelos botões da Ilha ou do System Tray: `open_hub_window` convertido para `async fn` e ações do Tray despachadas via `tauri::async_runtime::spawn`.
- Adicionada permissão `"sql:allow-execute"` (junto a `core:event:default` e `core:window:default`) em `src-tauri/capabilities/default.json` — anteriormente `sql:default` liberava apenas leitura, bloqueando gravações em `app_settings`.
- Adicionada resincronização da hitbox da Ilha após transições de mola e tratamento explícito de erro com feedback visual nos botões do Hub e de Autostart.

### Adicionado
- Rotina automatizada de testes pós-mudança (`pnpm verify` = `pnpm test` + `pnpm build` + `pnpm test:rust`) com **Vitest + React Testing Library** (`DynamicIsland.test.tsx`, `HubApp.test.tsx`) e **testes unitários Rust** (`cargo test` cobrindo hitbox/DPI, normalização de abas e migrações SQLite).
- Diretriz obrigatória de testes pós-mudança e auditoria de `acl-manifests.json` registrada em [`AGENTS.md`](AGENTS.md).

---

## [0.4.0] - 2026-12-11

### Adicionado
- **Janela do Hub em Tela Cheia sob demanda** (`open_hub_window` em Rust): criada ao abrir pelo botão **Hub** da Ilha ou pelo System Tray (maximizada em tema escuro) e destruída ao fechar para devolver 100% da memória RAM ao Windows.
- **Hub Central com menu lateral esquerdo animado** (`HubApp`, `HubSidebar`, `HubViews` com code-splitting lazy de `8 kB` gzip): abas **Início**, **Treinos**, **Agenda**, **Financeiro** e **Configurações**, com sidebar colapsável e indicador ativo com física de mola (`layoutId`).
- **Banco de dados SQLite local** (`sqlite:sexta_feira.db`) com migração v1 automática no Rust criando 8 tabelas (`app_settings`, `workout_plans`, `workout_exercises`, `workout_logs`, `agenda_events`, `finance_transactions`, `finance_investments`, `finance_goals`) e camada de acesso em `src/lib/database.ts`.
- **System Tray nativo no Windows** (`TrayIconBuilder`): clique esquerdo expande/recolhe a Ilha; menu de contexto com atalhos diretos para o Hub, abas principais e encerramento limpo.
- **Tela de Configurações funcional:** toggle real de **Iniciar com o Windows (Autostart)**, controle de efeitos sonoros, modo padrão **Sem IA (Alexa) / IA na Nuvem (Antigravity)** sincronizados em tempo real entre Hub e Ilha via eventos Tauri + SQLite, e teste de notificação nativa do Windows.

---

## [0.3.0] - 2026-12-11

### Adicionado
- Janela da **Ilha Dinâmica** no topo central do monitor principal (`transparent: true`, `decorations: false`, `alwaysOnTop: true`, `skipTaskbar: true`, `resizable: false`, `shadow: false`) sem resize nativo pesado no DWM do Windows.
- Sistema de **`click-through` inteligente** em Rust (`update_island_hitbox` + watcher leve de cursor com suporte a DPI scaling) e atalho global `Ctrl+Shift+Espaço` (`island:toggle`).
- **Mascote Minimalista modular** (`MascotRenderer` + `MinimalistPoroMascot`) em SVG + Motion inspirado no Poro e referências visuais, com piscar orgânico, olhar seguindo o cursor, mãozinhas flutuantes e preparado para futuros arquivos `.riv`/`.lottie`.
- **8 estados animados com iluminação dinâmica** (luz ambiente + reflexo nas bordas do mascote + aura na Ilha): Normal (**roxo `#8B5CF6` padrão**), Acenando, Pensando, Digitando, Ouvindo, Celebrando, Alerta e Foco.
- **Ilha Dinâmica expansível** (`DynamicIsland`) com física de mola (*spring*), modo pílula compacta (com 4 indicadores coloridos), painel expandido com barra rápida, alternador Sem IA / IA Nuvem, botão do Hub Tela Cheia, caixa de comando com detecção de digitação, microfone e barra de teste de todos os estados.
- Motor de **micro-sons sutis** via Web Audio API (`soundEngine.ts`) com botão de mudo sincronizado na própria Ilha.

---

## [0.2.0] - 2026-12-11

### Adicionado
- Esqueleto completo do frontend em React 19 + TypeScript + Vite + Tailwind CSS v4 + Motion + Zustand + Lucide Icons (`package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/`).
- Backend desktop em Rust / Tauri v2 (`src-tauri/`) com plugins oficiais configurados: `autostart`, `global-shortcut`, `notification`, `sql` (SQLite) e `tray-icon`, além dos comandos iniciais `get_app_version` e `set_click_through`.
- Permissões/capabilities padrão configuradas em `src-tauri/capabilities/default.json`.
- Ícone minimalista inicial do Sexta-Feira (`assets/imagens/branding/icon-base.png`) e geração de todos os ícones nativos em `src-tauri/icons/`.
- Script de sincronização automática de versão SemVer (`scripts/sync-version.mjs` via `pnpm version:sync`).

### Validado
- Build de produção do frontend (`tsc && vite build`) sem erros.
- Compilação do backend Rust (`cargo check`) com todos os plugins Tauri v2 sem erros ou avisos.

---

## [0.1.2] - 2026-12-11

### Alterado
- Concluída a **Etapa 1** (preparação do ambiente Windows para Tauri v2): instalados e validados Node.js LTS (`v26.15.0`), `pnpm` (`v12.29.0`), Rust/Cargo (`1.100.1`), Visual Studio 2022 C++ Build Tools (`17.14.37930.15`) e WebView2 (`158.0.4370.61`).
- Atualizados [`ETAPAS.md`](ETAPAS.md) e [`CONTEXTO.md`](CONTEXTO.md) para iniciar a Etapa 2.

---

## [0.1.1] - 2026-12-11

### Adicionado
- Arquivo compacto [`CONTEXTO.md`](CONTEXTO.md) para passagem de bastão entre chats com consumo mínimo de créditos.

### Alterado
- Atualizadas as diretrizes em [`AGENTS.md`](AGENTS.md) para leitura direcionada de `CONTEXTO.md` e `ETAPAS.md` em novos chats.
- Atualizado o cabeçalho de versão e checklist em [`ETAPAS.md`](ETAPAS.md).

---

## [0.1.0] - 2026-12-11

### Adicionado
- Estrutura inicial do repositório Git na branch `main` e `.gitignore` configurado para Tauri/Node/Rust/SQLite.
- Pasta [`assets/`](assets/README.md) organizada em subpastas (`animacoes`, `efeitos-sonoros`, `imagens`, `icones`, `fontes`, `projetos-fonte`) com as 5 imagens de referência salvas.
- Checklist principal de acompanhamento em [`ETAPAS.md`](ETAPAS.md).
- Regras locais do projeto e política de versionamento SemVer em [`AGENTS.md`](AGENTS.md) e arquivo [`VERSION`](VERSION).
- Vínculo com o repositório remoto `https://github.com/bobosu10/Sexta-feira.git`.
- Definição da arquitetura final: Tauri v2 + React + TypeScript + Tailwind CSS v4 + Motion + SQLite, mascote minimalista com iluminação dinâmica (padrão roxo) e modo híbrido de inteligência (Sem IA estilo Alexa + IA na nuvem com escolha de modelo e nível de pensamento).
