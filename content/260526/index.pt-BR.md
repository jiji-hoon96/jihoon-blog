---
emoji: 🔎
title: "Quatro camadas de inteligência de código"
seoTitle: "Inteligência de código: Repomix, Aider, CodeGraph e Serena"
date: "2026-05-26"
updatedAt: "2026-12-10"
locale: pt-BR
translationOf: '260526'
sourceHash: e3b300cc7f6bf82fa6da4e7cda7128784feddf8a1d8b3e0df5db2a469a12b23f
categories: IA Ferramentas-de-desenvolvimento Claude MCP CodeGraph
description: "Ferramentas que barateiam a busca de código de agentes de IA, em quatro camadas. Rodei Repomix, Aider e Serena no meu repo e li os dados do CodeGraph."
keywords: "inteligência de código, CodeGraph, Serena MCP, tree-sitter, LSP, Repomix, Aider repo map, economia de tokens agente de IA"
---

Antes de alterar código, um agente de programação com IA procura primeiro o código relacionado. Ele busca com grep, lê arquivos, faz grep de novo e, nessa repetição, gasta tokens. Há muitas ferramentas que prometem reduzir esse custo. Eu as dividi em quatro camadas conforme a profundidade com que entendem o código, e rodei três delas diretamente no repo deste blog.

Para dar o resultado primeiro: cada camada reduz um custo diferente. Algumas ferramentas reduzem o texto que você coloca no modelo; outras reduzem o número de chamadas de ferramenta, mas em troca deixam mais coisa no context. Por isso, ao escolher uma ferramenta, vale olhar primeiro qual custo é o problema agora, e não o quão profunda é a camada.

Depois de ver o `codegraph` no GitHub Trending e instalá-lo, fiquei curioso para saber como esse tipo de ferramenta economiza tokens.

## Três tipos de custo de busca

A palavra "custo" não se refere a uma coisa só. Os tokens que o modelo processou, o número de vezes que o agente chamou uma ferramenta (tool call) e os tokens que continuam na context window depois que o trabalho termina se movem separadamente. Uma ferramenta pode reduzir um enquanto aumenta outro.

As quatro camadas deste post são context packing, tree-sitter repo map, grafo de conhecimento e LSP. Não é uma classificação da indústria; é uma divisão minha. Quanto mais para baixo, mais profundamente a ferramenta entende o código.

As contagens de tokens deste post foram feitas com o tokenizer da OpenAI. Elas diferem do que o Claude conta, então servem só para comparar ferramentas entre si.

## Context packing

O método mais simples é empacotar o repo inteiro em um único texto e entregá-lo todo ao modelo. A ferramenta típica é o [Repomix](https://github.com/yamadashy/repomix). Ele transforma os arquivos do repo em um único bloco de XML. GitIngest e code2prompt fazem a mesma coisa.

O rtk vai numa direção um pouco diferente. Em vez de empacotar o repo, ele encurta a saída de comandos que o agente executou, como `git status`, e a devolve. O [README](https://github.com/rtk-ai/rtk) acrescenta que, mesmo que a saída dos comandos diminua muito, a conta não cai na mesma proporção. A saída dos comandos é só uma parte da entrada que vai para o modelo.

O limite desta camada é que um repo grande esbarra no limite de entrada do modelo. Empacotar só a pasta `src/` deste blog deu cerca de 95 mil tokens. Isso ainda cabe, mas um repo com milhares de arquivos chega ao limite na hora.

O Repomix atenua esse problema com a opção `--compress`. Ela mantém só as declarações de funções e classes e descarta os corpos. Ativando no mesmo `src/`, caiu para cerca de 30 mil tokens.

Mas na versão comprimida somem as chamadas dentro dos corpos das funções. Dá para ver qual arquivo importa o quê, mas não qual função chama qual função. É aqui que esta camada e a próxima se separam. A partir da próxima camada, dá para perguntar sobre as relações entre partes do código.

## tree-sitter repo map

O tree-sitter é uma biblioteca que lê código e monta sua estrutura sintática como uma árvore. A navegação de código do GitHub também usa ele. As ferramentas desta camada leem a estrutura do código com o tree-sitter, mas não sobem um servidor à parte.

O exemplo típico é o Aider, uma ferramenta de programação com IA usada no terminal. Para cada arquivo, o Aider extrai onde funções e classes são definidas e onde são usadas. Depois, se o arquivo A usa uma função do arquivo B, ele traça uma linha de A para B, e assim monta um mapa das relações entre arquivos.

Para escolher os arquivos importantes desse mapa, ele usa PageRank. Quanto mais um arquivo é usado pelos outros, maior a pontuação. Além disso, dá peso extra aos arquivos e nomes que apareceram na conversa atual. Um repo map é o que se obtém colocando declarações de funções, a partir dos arquivos com maior pontuação, até encher um orçamento fixo de tokens.

O orçamento depende do modelo que você usa, e pode chegar ao dobro quando não há arquivos adicionados ao chat. A [documentação do Aider](https://aider.chat/docs/repomap.html) diz que o padrão é 1k, mas o código real o define como um oitavo do limite de entrada do modelo, entre 1.024 e 4.096. Rodando no `src/` deste repo, deu isto.

| Condição | Orçamento | Map gerado | Arquivos incluídos |
|---|---|---|---|
| Padrão, sem arquivos no chat | 4.096 | 7.370 tokens | 61 |
| Orçamento 1.024, sem arquivos no chat | 1.024 | 2.019 tokens | 27 |
| Orçamento 1.024, `filter-posts.ts` adicionado ao chat | 1.024 | 983 tokens | 12 |

Ao adicionar um arquivo ao chat, o map coube no orçamento. Dos 27 arquivos anteriores, só 10 ficaram, e no lugar deles entraram `PostList.tsx` e `SearchModal.tsx`. **Um repo map não é um resumo do repo feito uma vez; é um recorte tirado a cada vez para se ajustar à conversa atual.**

Na mesma camada também está o [ast-grep](https://github.com/ast-grep/ast-grep). Ele busca código pela estrutura sintática em vez de pelos caracteres. Se você buscar `console.log($A)`, ele encontra todos os lugares que chamam `console.log` com um argumento, não importa como estejam as quebras de linha ou os espaços. Mas ele não sabe o tipo de `$A` nem de onde vem o nome `console`.

## Grafo de conhecimento

A terceira camada lê todo o código antes, guarda as relações e deixa o agente consultar esse armazenamento. A ferramenta que mais chamou atenção ultimamente é o CodeGraph.

A estrutura que o [README do CodeGraph](https://github.com/colbymchenry/codegraph/blob/b635dd467f0578926a9c01a37b9d28d2b26689f1/README.md) descreve é simples. Ele lê o código com o tree-sitter, extrai funções, classes e as relações de chamada entre elas, e as guarda em um arquivo SQLite na sua máquina. O agente faz a esse armazenamento, via MCP, perguntas como "quem chama esta função".

Nenhum LLM entra nesse processo. Por isso o mesmo código sempre dá o mesmo resultado. Se um LLM resumisse o código para montar as relações, o resultado mudaria a cada execução e relações inexistentes poderiam se misturar, mas isso não acontece aqui.

Ainda assim, dar sempre o mesmo resultado não significa encontrar tudo. Em frameworks como o Django, que dependem de convenções de nomes ou do comportamento em tempo de execução, o próprio README diz que encontra só cerca de 74 a 84% das rotas. Há relações que não dá para saber só lendo o código, sem executá-lo.

Os números de desempenho foram medidos pelo próprio CodeGraph. Eles fizeram uma pergunta sobre a estrutura a cada um de 7 repos open source, e com o CodeGraph ligado o custo médio caiu 44%, os tokens processados 62% e as tool calls 88%. O tamanho da queda acompanhou mais o quanto de busca a pergunta exigia do que o tamanho do repo.

O mesmo README também traz um número no sentido oposto. No fim de uma sessão de vários turnos, os resultados de busca que ficavam na context window eram cerca de 80% maiores do lado do CodeGraph. Ele devolve de uma vez trechos densos de código-fonte, e isso fica na janela do jeito que veio. O CodeGraph reduziu as tool calls e os tokens processados, mas aumentou o que fica na janela.

O Cursor foi por outro caminho e depois mudou de direção. A indexação descrita num [post do blog do Cursor de janeiro de 2026](https://cursor.com/blog/secure-codebase-indexing) transformava trechos de código em vetores para encontrar código de significado parecido.

Mas em julho de 2026, um funcionário do Cursor respondeu no [fórum](https://forum.cursor.com/t/what-do-you-think-about-cursor-removing-the-codebase-indexing-settings/165899) que estavam trocando esse método por uma busca baseada em grep. Como os modelos passaram a usar bem o grep, o método antigo já não ajudava muito.

A [documentação do Cursor](https://cursor.com/docs/context/codebase-indexing) descreve hoje o Instant Grep, que monta um índice de texto localmente.

## LSP

A última camada usa um servidor de linguagem. Quando você clica em "Ir para definição" ou "Localizar referências" num editor, o programa que responde é um servidor de linguagem, e a especificação que o editor e o servidor de linguagem usam para conversar é o [LSP (Language Server Protocol)](https://microsoft.github.io/language-server-protocol/). Se o tree-sitter sabe que um nome existe no código, o servidor de linguagem sabe também para o que esse nome aponta.

O [Serena](https://github.com/oraios/serena) é um servidor MCP desta camada. Ele mostra o código ao agente em unidades de funções e classes, e usa um servidor de linguagem para responder perguntas como "quem usa esta função".

Procurei de duas maneiras onde é usada `isHiddenPost`, a função deste repo que filtra os posts privados. O grep encontrou 16 lugares em 9 arquivos. 11 deles eram código e 5 eram frases em documentos como o `CLAUDE.md`.

O Serena devolveu 10 lugares, que batiam com os 11 lugares de código do grep menos a linha onde a função é definida. O Serena não devolveu os documentos.

O Serena devolve uma linha antes e uma depois de cada lugar que encontra. Então contei os tokens de saída do grep em dois casos: só com números de linha e com uma linha antes e depois.

| Saída | Lugares encontrados | tokens |
|---|---|---|
| grep, só números de linha | 16 (11 de código, 5 de documentos) | 703 |
| grep, com uma linha antes e depois | 16 (11 de código, 5 de documentos) | 1.575 (733 de código, 841 de documentos) |
| Serena | 10 | 892 |

O Serena usa 683 tokens a menos que o grep com uma linha antes e depois. A diferença vem de não devolver os 5 lugares em documentos.

Olhando só a parte de código, o Serena é até um pouco maior. Isso porque ele anexa o nome da função e a localização em JSON a cada lugar que encontra. Mesmo comparado com o grep só com números de linha, o Serena é maior.

**Neste repo, o que o Serena economiza não é o resultado da busca, e sim a etapa depois da busca em que o agente lê mais arquivos.** Se o agente lesse inteiros os 9 arquivos em que o grep bateu, seriam cerca de 47 mil tokens, e 43 mil deles são os 5 documentos. Com o Serena, esses documentos nem aparecem nos resultados. Claro que esse é o máximo. O `CLAUDE.md` geralmente já está no context, então provavelmente não seria lido de novo.

## Resumo

As quatro camadas se separam pela profundidade com que entendem o código, e também reduzem custos diferentes.

Context packing reduz o texto que você coloca no modelo. Um repo map põe um orçamento no que entra e o preenche de acordo com a conversa atual. Um grafo de conhecimento reduz as tool calls e os tokens processados, mas, mesmo pela medição do próprio fabricante, o que fica na janela aumentou. Neste repo, o LSP filtrou o mesmo nome dentro dos documentos e assim reduziu o quanto se lê depois da busca.

Por isso, ao escolher uma ferramenta, olho primeiro qual custo é o problema agora, e não o quão profunda é a camada. Se o problema é uma sessão longa enchendo a janela, olho o que fica; se o problema são idas e vindas lentas, olho o número de tool calls. Num repo em que documentos e código compartilham muitos nomes, olho quantos arquivos acabam sendo lidos depois do grep. O fato de o Cursor ter tirado a busca semântica e passado para o grep também me parece um sinal de que um índice caro nem sempre é melhor do que deixar o modelo procurar sozinho.

Se essas ferramentas reduzem o custo de encontrar código, onde e quanto escrever as regras do projeto que um agente precisa saber desde o início é outra questão. Isso está em [Arquivos de contexto](/260529).

:::ref
- [repo] [ast-grep/ast-grep-mcp](https://github.com/ast-grep/ast-grep-mcp)
- [docs] [tree-sitter](https://tree-sitter.github.io/tree-sitter/)
- [repo] [Aider, repomap.py](https://github.com/Aider-AI/aider/blob/5dc9490bb35f9729ef2c95d00a19ccd30c26339c/aider/repomap.py)
:::
