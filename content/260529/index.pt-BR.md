---
emoji: 🧭
title: 'Arquivos de contexto'
seoTitle: "CLAUDE.md, AGENTS.md e SKILL.md: arquivos de contexto"
date: '2026-05-29'
updatedAt: '2026-12-10'
locale: pt-BR
translationOf: '260529'
sourceHash: 5c06489820d85e4131fc7f8080e598a07ebd53f91dead15d506eb9e83bbe794c
categories: IA Ferramentas-de-desenvolvimento Claude MCP CodeGraph
description: "Quando e como agentes leem CLAUDE.md, AGENTS.md, SKILL.md e as regras do Cursor. Nada garante que sejam seguidos: escreva só o que o modelo não sabe."
keywords: "CLAUDE.md, AGENTS.md, SKILL.md, MEMORY.md, regras do Cursor, copilot-instructions.md, arquivos de contexto, agente de programação com IA, Claude Code, estudo ETH Zurich AGENTS.md"
---

Um agente de programação com IA não lembra de nada quando a sessão termina. Por isso, colocamos no projeto arquivos que ele lê automaticamente no começo de cada sessão. São arquivos como `CLAUDE.md`, `AGENTS.md`, `SKILL.md` e `.cursor/rules`, e neste post eu os chamo de context files.

Este post mostra quando cada arquivo é lido e como o agente recebe o conteúdo dele. Para dar a conclusão primeiro: esses arquivos são documentos de referência sem garantia de que serão seguidos. Quanto mais longos, mais custam e menos ajudam, então é melhor escrever só o que o modelo não consegue saber sozinho.

Eu uso o Claude todo dia no trabalho, e em algum momento a raiz do projeto tinha um `CLAUDE.md`, um `AGENTS.md` que alguém tinha criado e um velho `.cursorrules`, lado a lado. Quando me dei conta, havia uns cinco arquivos dizendo coisas parecidas.

## Um arquivo diferente para cada ferramenta

A ideia de ter um arquivo lido a cada sessão é a mesma, mas cada ferramenta criou o seu. O Claude Code lê `CLAUDE.md`, o Cursor lê `.cursor/rules`, o GitHub Copilot lê `.github/copilot-instructions.md` e o OpenAI Codex lê `AGENTS.md`. Se um time usa várias ferramentas, precisa copiar o mesmo conteúdo em quatro lugares.

### CLAUDE.md

`CLAUDE.md` é o arquivo que o Claude Code lê quando uma sessão começa. Segundo a [documentação oficial](https://code.claude.com/docs/en/memory), ele procura esse arquivo em três lugares.

- **Usuário**: `~/.claude/CLAUDE.md`. Vale para todos os projetos da sua máquina
- **Projeto**: `CLAUDE.md` na raiz do projeto. Vai para o git e é compartilhado pelo time
- **Subpasta**: lido a mais só quando você trabalha naquela pasta

Se os três existirem, ele não escolhe um: junta todos e lê. Por isso, se você espalhar regras sobre o mesmo assunto em vários lugares, elas podem se chocar, e não há garantia de qual será seguida.

O Claude Code lê todos os `CLAUDE.md` que encontra subindo da pasta de trabalho atual até a raiz do repo. Ou seja, se você trabalha em `packages/ui/` de um monorepo, ele lê tanto o arquivo da raiz quanto `packages/ui/CLAUDE.md`. É prático, mas o context pode inchar sem você perceber.

### AGENTS.md

`AGENTS.md` é um formato comum criado para resolver o problema de cada ferramenta ter seu próprio arquivo. Em dezembro de 2025, a OpenAI doou esse formato à [Agentic AI Foundation](https://www.linuxfoundation.org/press/linux-foundation-announces-the-formation-of-the-agentic-ai-foundation), ligada à Linux Foundation. O site oficial diz que mais de 60 mil repositórios open source usam esse arquivo.

Muitas ferramentas leem `AGENTS.md`, entre elas Codex, GitHub Copilot, Cursor, Aider e Gemini CLI. O Claude Code também lê `AGENTS.md` diretamente desde a v2.1.277. Mas, por padrão, se houver um `CLAUDE.md` na mesma pasta ou acima, ele lê só o `CLAUDE.md`. O repositório do Next.js também mantém um `AGENTS.md` na raiz e o usa de fato.

Por isso, um jeito comum é reunir o conteúdo em `AGENTS.md` e, em `CLAUDE.md`, escrever só uma linha `@AGENTS.md` e as instruções que só o Claude Code precisa. Se em `CLAUDE.md` você escreve `@파일경로`, ou seja, um @ seguido do caminho de um arquivo, o conteúdo desse arquivo é expandido ali e lido junto. Assim o conteúdo fica num lugar só, e o Claude Code também acaba lendo `AGENTS.md`.

### SKILL.md

`SKILL.md` tem um uso diferente dos dois arquivos anteriores. Se `CLAUDE.md` e `AGENTS.md` são instruções que ficam no context durante toda a sessão, uma skill é um manual de trabalho que você tira da gaveta só quando precisa.

Uma skill é uma pasta. Dentro ficam `SKILL.md` e os scripts ou documentos que essa skill usa. O Claude só lê o conteúdo da pasta quando o que está fazendo bate com a `description` da skill.

Por mostrar só o necessário, na hora em que é necessário, isso se chama progressive disclosure. Graças a isso, mesmo com muitas skills, gasta-se menos context.

No topo do `SKILL.md` você escreve configurações como estas.

- **`description`**: descreve em que situações essa skill é necessária. O modelo lê essa frase para decidir se usa a skill
- **`allowed-tools`**: limita quais ferramentas podem ser usadas dentro da skill
- **`disable-model-invocation: true`**: o modelo não pode chamá-la; só o usuário, por um comando de barra. Usado para trabalhos difíceis de desfazer, como deploys ou commits
- **`user-invocable: false`**: não aparece no menu de barra, e só o Claude a chama por conta própria. Serve para conhecimento de fundo

### Arquivos de outras ferramentas

O Cursor não recomenda mais o velho `.cursorrules` e propõe manter vários arquivos de regras numa pasta `.cursor/rules/`. No topo de cada arquivo você escreve uma descrição (`description`), com quais arquivos ela é anexada (`globs`) e se é anexada sempre (`alwaysApply`). O GitHub Copilot é parecido. Instruções para o repositório inteiro ficam em `.github/copilot-instructions.md`, e instruções por caminho ficam em arquivos sob `.github/instructions/`.

As outras ferramentas também estão convergindo para um formato parecido.

| Ferramenta | Arquivo | Características |
|------|------|------|
| Claude Code | `CLAUDE.md` | Lê todos subindo pelas pastas |
| Cursor | `.cursor/rules/*.mdc` | O escopo é definido por padrões de arquivo |
| GitHub Copilot | `.github/copilot-instructions.md` | Tem arquivos separados de instruções por caminho |
| Cline | `.clinerules/` | Junta todos os arquivos da pasta |
| Aider | `CONVENTIONS.md` | Recomenda menos de 200 linhas porque vai em toda requisição |
| Formato comum | `AGENTS.md` | Lido por várias ferramentas |

A documentação do Aider recomenda menos de 200 linhas porque esse arquivo vai inteiro em toda requisição. Quanto mais longo, mais custa a cada vez.

### MEMORY.md

`MEMORY.md` também aparece bastante. Não é um formato oficial, e sim um costume que surgiu com o uso. Você anota, por data, o que decidiu e que erros cometeu. Se `CLAUDE.md` ou `AGENTS.md` é onde se escrevem as regras atuais, `MEMORY.md` é onde se escreve por que essas regras surgiram.

## Como os arquivos são lidos

Já que vimos quais arquivos existem, é hora de ver como o agente recebe esse conteúdo. Saber isso ajuda a entender por que, no estudo que veremos depois, os context files não foram bem seguidos.

**`CLAUDE.md` entra como mensagem do usuário, não como prompt do sistema.** A documentação oficial diz assim.

::::quote
:::translation
O conteúdo de CLAUDE.md é entregue como uma mensagem do usuário após o prompt do sistema, e não como parte do próprio prompt do sistema. Claude o lê e tenta segui-lo, mas não há garantia de conformidade estrita.
:::

:::original
CLAUDE.md content is delivered as a user message after the system prompt, not as part of the system prompt itself. Claude reads it and tries to follow it, but there's no guarantee of strict compliance.
:::
::::

Ou seja, o modelo o lê como material de referência. Se você precisa mesmo bloquear ou forçar um comportamento, o guia oficial também recomenda um mecanismo à parte, como o hook `PreToolUse`, que verifica logo antes de uma ferramenta rodar.

A ordem de leitura vai do escopo mais amplo para o mais estreito. É configuração da organização, arquivo do usuário, arquivo do projeto e arquivo local (`CLAUDE.local.md`), então as instruções da pasta mais próxima entram por último.

Não há um limite fixo de tamanho, então, se o arquivo existe, é lido inteiro. Mas a documentação oficial recomenda menos de 200 linhas por arquivo. Ela diz que quanto mais longo, mais context ele usa, e as instruções podem ser seguidas com menos fidelidade.

Outras ferramentas leem de outro jeito. Uma regra do Cursor é anexada sempre, ou quando o agente a escolhe vendo a descrição, ou só ao lidar com certos arquivos, ou só quando o usuário a chama com `@규칙이름`, um @ seguido do nome da regra.

O Codex junta os `AGENTS.md` da raiz do repo até a pasta atual e os coloca logo antes do prompt do usuário. O Copilot coloca os arquivos de instrução mais ou menos no meio do context. Mesmo o mesmo `AGENTS.md` é lido em momento e posição diferentes em cada ferramenta, então não há garantia de que tenha o mesmo efeito.

## Instruções enterradas no meio

Há um motivo para um modelo seguir só parte das instruções que estão claramente no seu context. [Uma equipe de Stanford (Liu et al.)](https://arxiv.org/abs/2307.03172) mostrou em experimentos que os modelos usam melhor a informação necessária quando ela está no começo ou no fim da entrada, e que o desempenho cai muito quando ela está enterrada no meio.

Os context files ficam exatamente nesse lugar. O `CLAUDE.md` entra depois do prompt do sistema, e à medida que a conversa se alonga, as mensagens se acumulam atrás dele e as instruções do arquivo vão sendo empurradas para o meio.

**Os context files são tratados exatamente como qualquer outro texto que entra no modelo.** Não existe um mecanismo à parte que faça o modelo seguir as instruções. Por isso, quanto mais longo o arquivo e mais longa a conversa, menos as instruções são seguidas.

## O estudo da ETH Zurich

Então seria melhor escrever o máximo possível no arquivo? Um [artigo](https://arxiv.org/abs/2602.11988) que uma equipe da ETH Zurich publicou em fevereiro de 2026 mostrou o contrário. A equipe fez quatro agentes, entre eles Claude Code, Codex e Qwen Code, resolverem tarefas montadas a partir de trabalho real em Python, e comparou os casos com e sem context file.

Os resultados foram estes.

- Context files gerados automaticamente por um LLM até baixaram um pouco a taxa de sucesso das tarefas
- Mesmo arquivos escritos à mão melhoraram só cerca de 4% em média
- Incluir um context file aumentou o custo em mais de 20%
- Quanto mais forte o modelo, menor o efeito. O modelo já sabia muita coisa, então o conteúdo acrescentado não ajudava

A exceção foi quando o arquivo indicava uma ferramenta fora do padrão. Ao escrever que se usasse o `uv`, gerenciador de pacotes de Python, os agentes, que quase não usavam o `uv`, passaram a usá-lo mais de uma vez por tarefa. Era uma informação que o modelo não tinha como saber sozinho.

Desses resultados, eu levo três coisas.

- **Evitar arquivos longos gerados automaticamente**: se você enfia num `CLAUDE.md` de 300 linhas os padrões de código, a estrutura e os procedimentos, o agente segue uma parte e ignora o resto
- **Escrever só o que não dá para deduzir**: ferramentas fora do padrão, regras próprias deste projeto, erros do passado. Os princípios gerais de programação o modelo já conhece
- **Dividir os arquivos**: reunir o conteúdo em `AGENTS.md`, deixar em `CLAUDE.md` só as instruções específicas da ferramenta e passar os procedimentos longos para skills

## Resumo

Os context files mudam de nome, de lugar e de momento de leitura conforme a ferramenta. Qual ferramenta lê qual arquivo também continua mudando, então uma lista de arquivos decorada fica velha rápido. Saber como os arquivos são lidos dura mais. O `CLAUDE.md` entra como mensagem do usuário, sem garantia de ser seguido, e quando a conversa se alonga ele é empurrado para o meio e passa a ser seguido ainda menos.

Por isso, escrever um arquivo longo e escrever um bom arquivo são coisas diferentes. O modelo já sabe muita coisa. É melhor deixar só o que o modelo não tem como saber, como regras próprias do projeto, ferramentas fora do padrão e erros do passado, e tirar o resto. Antes de aumentar o seu `CLAUDE.md`, recomendo verificar primeiro quando e onde a ferramenta que você usa lê esse arquivo.

Se os context files tratam do que dizer a um agente, o que deixá-lo fazer está em [MCP e function calling](/260524), e o custo de encontrar código, em [Quatro camadas de inteligência de código](/260526).

:::ref
- [docs] [Cursor Rules Documentation](https://cursor.com/docs/context/rules)
- [article] [Simon Willison, "Claude Skills are awesome"](https://simonwillison.net/2025/Oct/16/claude-skills/)
:::
