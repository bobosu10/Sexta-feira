# Regras Locais do Projeto — Sexta-Feira

Estas diretrizes específicas do projeto complementam os padrões globais de Git e devem ser seguidas em todas as alterações neste repositório.

## 1. Versionamento Semântico Obrigatório (`X.Y.Z`)

Sempre que adicionar funcionalidade, corrigir bug ou realizar mudança estrutural/alteração relevante:

1. Incremente a versão seguindo **SemVer (`MAJOR.MINOR.PATCH`)**:
   - **Adição de funcionalidade / nova etapa:** incremente `MINOR` (`0.1.0` → `0.2.0`) e zere `PATCH`.
   - **Correção de bug / ajuste pontual / atualização de documentação:** incremente `PATCH` (`0.1.0` → `0.1.1`).
   - **Mudança incompatível (*breaking change*) ou marco 1.0:** incremente `MAJOR` (`0.x.y` → `1.0.0`).
2. Atualize a versão em:
   - `VERSION`
   - `CHANGELOG.md`
   - `ETAPAS.md` (cabeçalho de versão atual e checkboxes concluídos)
   - `package.json`, `src-tauri/Cargo.toml` e `src-tauri/tauri.conf.json` (assim que o esqueleto Tauri/React for criado na Etapa 2)
3. Crie uma tag anotada correspondente (`git tag -a vX.Y.Z -m "..."`) no commit da entrega.
4. **Nunca** faça `git push` automaticamente sem solicitação ou autorização explícita do usuário.

## 2. Economia de Créditos e Continuidade Entre Chats

- **Ao iniciar um novo chat neste projeto:** leia **apenas** `CONTEXTO.md` e a seção ativa de `ETAPAS.md` antes de agir. Não varra o repositório inteiro nem leia `CHANGELOG.md` sem necessidade.
- **Ao concluir cada etapa (ou marco relevante):** atualize `CONTEXTO.md` (mantendo-o enxuto, ~70 linhas, sobrescrevendo o estado anterior) com a versão atual, mapa de arquivos atualizado e o próximo passo exato.

## 3. Fluxo Passo a Passo e Checklist Vivo

- Trabalhe sempre **passo a passo**, sem pular etapas sem alinhamento.
- Ao concluir cada etapa ou subetapa:
  1. Marque os itens concluídos com `[x]` em `ETAPAS.md`.
  2. Atualize `CONTEXTO.md` com o novo estado e o próximo passo.
  3. Informe claramente ao usuário **quais etapas/itens foram concluídos**, **qual a versão atual (`vX.Y.Z`)** e **qual é o próximo passo**.

## 4. Decisões Arquiteturais Fixadas

- **Motor Desktop:** Tauri v2 (Rust + WebView2) com foco em baixo consumo de RAM/CPU para rodar 24/7 desde a inicialização do Windows.
- **Frontend:** React + TypeScript + Vite + Tailwind CSS v4 + Motion + Zustand + Recharts.
- **Banco de Dados:** SQLite local (`tauri-plugin-sql`), offline-first e privado.
- **Mascote:** Versão inicial minimalista em SVG + Motion (inspirado no Poro e referências visuais), arquitetura modular preparada para `.riv`/`.lottie`, com iluminação dinâmica por estado (cor padrão: **roxo** `#8B5CF6`).
- **Inteligência Híbrida:**
  - **Modo Sem IA (estilo Alexa):** funciona sem chave de API para perguntas e comandos utilitários (clima, hora, timers, cálculos, buscas rápidas e comandos sobre Treinos, Agenda e Financeiro).
  - **Modo Com IA na Nuvem (inspirado no Antigravity):** escolha de provedor, modelo e nível de pensamento (*thinking/reasoning*), integrado às ações do app.
- **Segurança:** jamais versionar chaves de API, arquivos `.env` ou bancos `.db` pessoais no repositório.
