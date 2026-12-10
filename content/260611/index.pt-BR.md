---
emoji: 💸
title: 'Como economizar tokens de IA'
seoTitle: 'Como economizar tokens de IA: reduza o custo do Claude Code'
date: '2026-06-11'
updatedAt: '2026-12-10'
categories: IA Tokens
description: 'De onde vem o custo em tokens ao programar com IA e como reduzi-lo. Medi que MCPs deixam uma chamada cerca de 12 vezes mais cara; também cache e Batch API.'
keywords: 'economizar tokens de IA, custo do Claude Code, reduzir custo de tokens, prompt caching, context engineering, subagent, tokens MCP, Cursor Composer, model routing, context rot'
locale: pt-BR
translationOf: '260611'
sourceHash: 15fa12b0b7c921c3334ef0a0d324506c07c6801dca465f5708a2bc08733f783a
---

Quem usa ferramentas de IA para programar vê o custo em tokens se acumular mais rápido do que esperava. Este artigo explica de onde vem esse custo e com quais métodos dá para reduzi-lo. Em alguns casos, eu mesmo fiz as chamadas e medi o número de tokens.

Indo direto ao ponto, os métodos de economia se agrupam em três. Para o mesmo trabalho, envie menos. Para a mesma entrada, envie mais barato. Para a mesma resposta, entregue a um modelo mais barato. Os métodos abaixo só diferem em qual desses três eles reduzem.

Nos primeiros meses, eu também não ligava para o custo: quando faltavam tokens, eu pagava e passava para uma assinatura mais cara. Até que chegou o momento em que, para quem paga do próprio bolso, o valor mensal e, para empresas, o custo total viraram um peso. Então decidi olhar o lado do custo separadamente.

## De onde vem o custo em tokens

O modelo não tem memória. Por isso, a cada chamada, o system prompt, as definições de ferramentas e toda a conversa até ali são enviados de novo. Tudo o que é enviado assim vira token de entrada, e a resposta que o modelo gera vira token de saída. É aí que o custo começa.

A resposta do SDK da Anthropic mostra o número de tokens dividido em quatro campos.

![O objeto usage de uma resposta do SDK da Anthropic. Os tokens de entrada, gravação em cache, leitura de cache e saída aparecem separados](1.png)

- `input_tokens`: a parte da entrada enviada que não foi lida do cache
- `output_tokens`: a resposta que o modelo gerou
- `cache_creation_input_tokens`: os tokens gravados no cache pela primeira vez nesta chamada
- `cache_read_input_tokens`: os tokens lidos de novo do cache guardado

Cada um dos quatro campos tem um preço diferente. O mais caro é a saída, e o mais barato é a entrada lida do cache.

Na Anthropic, ler do cache custa só 10% do preço normal de entrada. Gravar pela primeira vez custa 1,25 vez. Você paga um pouco mais uma vez e, daí em diante, economiza 90%.

### Quando o cache se mantém

O cache só é usado quando a parte inicial do prompt é idêntica à da chamada anterior. Se mudar um caractere que seja no começo, tudo o que vem depois é calculado de novo. A Anthropic lê o cache na ordem definições de ferramentas, system prompt, conversa, então basta mudar uma única definição de ferramenta para invalidar todo o cache depois dela.

![O cache de prompt precisa coincidir em ordem desde o início, e quando algo na frente muda, o cache depois dele é invalidado](2.webp)

Por isso, é preciso colocar na frente o que não muda e no fim o que muda toda vez. Basta colocar no início do prompt uma linha com o horário atual para o cache quebrar toda vez. Por que existe essa condição está explicado em [Como os tokens funcionam](/260610).

Numa conversa, a entrada muda a cada turno, então parece que o cache quebraria toda vez, mas não é assim. A conversa deixa o conteúdo anterior como está e só acrescenta a pergunta nova no fim. Comparando desde o início com a entrada anterior, a primeira diferença está sempre no final. Ferramentas como o Claude Code são feitas para funcionar assim, então o usuário não precisa configurar nada.

### Preços por modelo

Juntando as tabelas de preço da Anthropic, da OpenAI e do Google, nas três a saída custa de 5 a 6 vezes mais que a entrada. Mesmo dentro da mesma faixa, os preços entre modelos variam de 3 a 6 vezes.

**Por isso, a linha principal da economia é receber saídas curtas, usar um modelo mais barato quando ele dá a mesma resposta e colocar no cache a entrada que não muda.** Essas três coisas voltam, uma a uma, nos métodos de economia abaixo.

### Diferenças entre tokenizers

O tokenizer é a ferramenta que divide o texto em tokens. Com um tokenizer diferente, a mesma frase tem um número diferente de tokens.

Dividi as mesmas frases com o tokenizer antigo da OpenAI (cl100k_base) e com o novo (o200k_base). Nas frases em inglês, os dois deram o mesmo resultado. Nas frases em coreano, o tokenizer antigo usou de 31 a 43% mais tokens.

![Comparação do número de tokens de frases em coreano e em inglês por tokenizer](3.png?w=720)

Isso acontece porque o tokenizer antigo quebra o coreano em pedaços pequenos, enquanto o novo agrupa em um único token blocos de uso frequente como "개발" e "입니다". Se você trabalha em coreano, mesmo com o mesmo preço por token, a conta pode variar bastante por causa do tokenizer.

## Padrões que desperdiçam tokens

As formas como eu e os desenvolvedores ao meu redor desperdiçamos tokens se resumem a algumas.

### Ferramentas MCP demais

[MCP](/260524) é um protocolo que conecta agentes a sistemas externos. Depois que você conecta um servidor MCP, raramente o remove. Só que a descrição e o modo de uso das ferramentas conectadas vão junto na entrada a cada chamada. Inclusive as que você não usa.

Medi o tamanho dessa diferença. Enviei a mesma pergunta sem nenhum MCP e com as 27 ferramentas MCP que costumo usar conectadas. Nos dois casos, o modelo não usou nenhuma ferramenta.

![Resultado de enviar a mesma pergunta sem MCP e com 27 ferramentas MCP conectadas. Os tokens de entrada foram de 41 para 10.335](6.png)

Os tokens de entrada foram de 41 para cerca de 10.000, e o custo de uma chamada ficou cerca de 12 vezes maior. O conteúdo da resposta foi o mesmo. Sem usar ferramenta nenhuma, só por deixá-las conectadas você paga isso toda vez.

Por causa desse problema, o Claude Code deixa o MCP Tool Search ativado por padrão. No início, ele envia só os nomes das ferramentas e a descrição do servidor, e envia o modo de uso detalhado de uma ferramenta quando ela é realmente usada. Desde essa medição, eu também desconecto os servidores MCP que não uso.

### Contexto longo demais

Se você arrasta uma conversa longa do jeito que está, os tokens aumentam e a precisão das respostas cai.

![Primeira página do artigo "Lost in the Middle". Mostra uma curva em U em que a precisão é mais baixa quando o documento com a resposta está no meio](4.jpg)

A equipe de Liu, em Stanford, mostrou no artigo "Lost in the Middle" que os modelos encontram bem a informação importante quando ela está no início ou no fim, mas não tão bem quando está no meio.

![Gráfico em que a precisão dos modelos de Claude, Qwen, OpenAI e Gemini cai em todos os casos conforme a entrada fica mais longa](5.png)

[A equipe de pesquisa da Chroma](https://research.trychroma.com/context-rot) chama esse fenômeno de context rot. Eles deram a mesma tarefa a 18 modelos e foram aumentando a entrada, e a precisão de todos os modelos caiu. Você gasta mais tokens e recebe respostas piores. Por isso, manter o contexto leve protege o custo e a precisão ao mesmo tempo.

### Abuso de subagentes e ferramentas

Um subagente é um agente que, quando recebe uma tarefa, abre uma conversa nova à parte para resolvê-la. Como começa do zero, ele carrega de novo o system prompt e as definições de ferramentas desde o início. Se você entrega a ele algo leve, como um comando de shell curto, esse custo de partida é maior que o trabalho.

Segundo [o relatório da Anthropic](https://www.anthropic.com/engineering/multi-agent-research-system), em comparação com um chat comum, um agente usa cerca de 4 vezes mais tokens, e vários agentes juntos usam cerca de 15 vezes. Só vale a pena delegar quando a resposta melhora nessa proporção.

Com ferramentas é parecido. Deixar tudo ativado por via das dúvidas parece seguro, mas, quando medi, não foi. Fiz as mesmas perguntas sobre o código do reconciler do React e medi precisão e custo em três configurações.

- Sem ferramentas
- Com uma única ferramenta de busca de código (CodeGraph, Serena, ripgrep e grep, uma de cada vez)
- Com as quatro ferramentas conectadas ao mesmo tempo

![Comparação de precisão e tokens por combinação de ferramentas de busca de código](9.png?w=500)

Aqui, recall indica o quanto das respostas que precisavam ser encontradas não foi deixado de lado.

- **Sem ferramentas**: recall de 0,31; deixou passar muitas respostas
- **Só Serena**: recall de 1,00 com custo de $0.38; a mais eficiente
- **As quatro ferramentas**: o recall até caiu para 0,89, e o custo subiu para $0.47

Com as quatro ferramentas conectadas, o modelo se apoiou em uma delas e herdou as fraquezas dessa ferramenta do jeito que eram. **Escolher a ferramenta que combina com a tarefa é mais barato e mais preciso do que deixar todas ativadas.**

## Métodos de economia comprovados

Cada método de economia reduz um ponto diferente. Há métodos que reduzem o quanto você envia, métodos que enviam a mesma entrada mais barato e métodos que entregam o mesmo trabalho a um modelo mais barato.

### Prompt caching

É o método que dá resultado mais rápido. Se você juntar na frente as partes que são iguais toda vez (definições de ferramentas, código, documentos de referência) e mover para o fim as que mudam toda vez (a pergunta atual, o resultado de ferramenta que acabou de chegar), a partir da segunda chamada a parte inicial sai por 10% do preço. Se você usa a API diretamente, só respeitar essa disposição já traz a maior parte da economia. Ferramentas como o Claude Code já organizam assim por conta própria.

### Batch API

Se um trabalho não precisa do resultado na hora, a Batch API pode cortar o preço pela metade. Anthropic, OpenAI e Google dão 50% de desconto em entrada e saída e, em troca, devolvem o resultado em até 24 horas. O conteúdo da chamada continua o mesmo e só o preço cai pela metade.

Esse desconto se multiplica com o desconto do cache. Supus processar 100 trabalhos iguais de quatro formas e calculei com os preços do Opus 4.8.

![Comparação de custo entre Batch API e prompt caching. Os dois descontos se multiplicam](12.png?w=720)

Só com cache, a redução foi de 57%; só com batch, de 50%; usando os dois, de 79%. Isso porque os dois descontos se aplicam um sobre o outro na entrada que não muda. A saída não pode ir para o cache, então, quanto mais saída um trabalho tem, menor a redução.

Há mais trabalhos do que parece em que ninguém fica esperando o resultado: indexar o código durante a noite, avaliar posts antes de publicar, extrair dados, relatórios periódicos. Por outro lado, não serve para trabalhos em que você precisa ver a resposta para decidir o próximo passo, como uma conversa de ida e volta com um agente de programação. Só de separar os trabalhos em "preciso ver agora" e "posso receber amanhã", o segundo grupo passa a custar metade.

### Separar saídas longas com um subagent

Há trabalhos que despejam muita saída só para obter uma linha de resposta, como rodar testes, buscar em documentação ou analisar logs. Se você entrega isso a um subagente, o processo intermediário fica dentro do subagente e só o resultado final volta.

![Estrutura em que um subagente trabalha em um contexto separado e devolve só um resumo ao pai](7.webp?w=500)

Segundo [o texto da Anthropic sobre context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents), mesmo que um subagente gaste dezenas de milhares de tokens procurando, ele normalmente devolve ao pai só um resumo de 1.000 a 2.000 tokens. A conversa original fica leve.

Mas um subagente não reduz o total de tokens. Como vimos antes, há um custo de partida. Um subagente é um mecanismo que tira a saída inútil de uma conversa longa e cara para proteger a precisão e o custo da conversa original. Trabalhos curtos saem mais baratos se feitos diretamente.

Na programação, também é preciso cuidado com configurações que rodam vários agentes juntos. No mesmo relatório, a Anthropic escreveu que vários agentes não combinam com trabalhos em que os agentes precisam compartilhar o mesmo contexto, e que programação é um desses casos. No código, mexer em uma função afeta outras. Para programar, um agente mais um subagente de exploração é uma configuração segura.

### compact e Skills

O `/compact` do Claude Code é um comando que resume a conversa até ali e recomeça a partir desse resumo. Ele mantém o trabalho em andamento e as mudanças recentes, e descarta o que provavelmente não será visto de novo, como saídas de ferramenta repetidas. Ele também roda automaticamente quando o contexto está quase cheio. Organizar uma sessão longa uma vez no meio do caminho interrompe o acúmulo da entrada.

Se o `/compact` reduz o que já se acumulou, Skills evita que se acumule desde o início. Ao iniciar a sessão, entram só o nome de cada skill e sua descrição de uma linha (cerca de 100 tokens), e o corpo entra quando a skill é usada. Por isso, mesmo instalando dezenas de skills, o contexto no início quase não cresce.

### Roteamento de modelos

Opus 4.8 e Haiku 4.5 têm uma diferença de 5 vezes no preço de entrada. Resolver com o maior modelo até buscas, exploração e resumos curtos é prejuízo. Entregar as tarefas fáceis a um modelo pequeno e só o raciocínio pesado a um grande se chama roteamento de modelos.

![Distribuição de modelos em um eixo de custo e um de desempenho. O roteador ideal fica no ponto barato e de alto desempenho](13.png)

[A pesquisa RouteLLM da LMSYS](https://lmsys.org/blog/2024-07-01-routellm/) mostrou um roteador que mantinha 95% da qualidade do GPT-4 reduzindo as chamadas ao modelo forte para 14%. Mas é um resultado medido com raciocínio geral, não com programação.

A API não escolhe o modelo por você. Ela roda exatamente o nome de modelo que você escreveu. A seleção automática só existe em produtos como o Auto do Cursor, então, se quiser roteamento, você precisa construí-lo.

Só que, se você adicionar um roteador que troca de modelo a cada chamada, o cache quebra. O cache só é usado com o mesmo modelo e a mesma parte inicial. O dinheiro economizado com o roteamento pode vazar de novo por não conseguir usar o cache.

Por isso, é melhor fixar um modelo por tipo de trabalho do que escolher a cada chamada. Os subagentes do Claude Code fazem isso. O subagente Explore, que cuida da exploração de código, sempre roda no Haiku. Como cada tipo de trabalho tem um modelo fixo, o cache de cada modelo se acumula separadamente e é aproveitado do jeito que está.

### Cursor Composer 2.5

Outra opção é usar um modelo específico para programação feito por uma ferramenta como o Cursor.

![Gráfico de pontuação no CursorBench e custo médio por tarefa. O Composer 2.5 está no lado mais barato com uma pontuação próxima da mais alta](10.webp)

[O Composer 2.5, que o Cursor lançou em maio de 2026](https://cursor.com/blog/composer-2-5), é o modelo de código aberto Kimi K2.5 treinado a mais para programação. O Cursor afirmou que, no seu próprio benchmark, ele entrega desempenho em programação parecido com o do Claude Opus 4.7 por cerca de um décimo do preço. O preço é $0.50 de entrada e $2.50 de saída, uma ordem de grandeza abaixo dos $5 de entrada e $25 de saída do Opus 4.8.

O benchmark foi medido pelo próprio Cursor, então, em vez de acreditar nos números como estão, é mais seguro lê-los como uma tendência: modelos treinados especificamente para programação entregam desempenho parecido por muito menos.

### Contexto carregado só quando necessário

Também existe a abordagem de não colocar todo o material de antemão e puxá-lo quando necessário. A Anthropic chama isso de contexto just in time. O Claude Code não carregar a base de código inteira, mas procurar e ler arquivos sempre que precisa, é essa abordagem.

A memory tool e o context editing que a Anthropic lançou vêm da mesma ideia. A memory tool deixa o modelo escrever e ler arquivos diretamente em uma pasta definida. Esses arquivos continuam lá depois que a conversa termina, então a sessão seguinte pode continuar a partir deles. O context editing apaga automaticamente resultados de ferramenta antigos que não são mais usados quando o contexto chega perto do limite.

Segundo [o anúncio da Anthropic](https://www.anthropic.com/news/context-management), só de ativar o context editing, o uso de tokens caiu 84% em uma avaliação de busca na web com 100 turnos. É preciso levar em conta que é uma empresa medindo o próprio produto, mas a direção é clara: esvaziar o contexto está ficando mais importante do que enchê-lo.

## Conclusão

![Comparação entre prompt engineering e context engineering. O agente escolhe o que incluir entre documentos, ferramentas e memória](14.webp)

Economizar tokens se resume a três coisas. **Para o mesmo trabalho, envie menos; para a mesma entrada, envie mais barato; para a mesma resposta, entregue a um modelo mais barato.** Prompt caching, a Batch API, subagentes, `/compact`, roteamento de modelos e modelos específicos para programação só diferem em qual desses três eles reduzem. E manter o contexto leve ajuda não só no custo, mas também na precisão.

Modelos e tabelas de preço mudam rápido, então é difícil supor que um método de economia que funcionava ontem continue funcionando hoje. Acho que o hábito de fazer chamadas no seu próprio trabalho e medir o número de tokens é o método de economia que dura mais. O que acontece ao estender essa medição para o agente inteiro está em [Engenharia de Harness (Sistemas)](/260622).

:::ref
- [docs] [Anthropic Prompt Caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)
- [docs] [Anthropic Batch Processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing)
- [docs] [Anthropic Claude API Pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- [docs] [Anthropic Claude Code Subagents](https://code.claude.com/docs/en/sub-agents)
- [docs] [Anthropic Claude Code MCP Tool Search](https://docs.claude.com/en/docs/claude-code/mcp)
- [docs] [Anthropic Agent Skills](https://docs.claude.com/en/docs/agents-and-tools/agent-skills/overview)
- [docs] [OpenAI Prompt Caching](https://developers.openai.com/api/docs/guides/prompt-caching)
- [docs] [OpenAI API Pricing](https://openai.com/api/pricing/)
- [docs] [Google Gemini Context Caching](https://ai.google.dev/gemini-api/docs/caching)
- [docs] [Google Gemini API Pricing](https://ai.google.dev/pricing)
- [paper] [LLMRouterBench (Findings of ACL 2026)](https://arxiv.org/abs/2601.07206)
- [paper] [VILA-Lab, Dive into Claude Code](https://arxiv.org/abs/2604.14228)
:::
