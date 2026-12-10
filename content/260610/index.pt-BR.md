---
emoji: 🔬
title: 'Como os tokens funcionam'
seoTitle: 'Como funcionam os tokens de LLM: BPE, KV cache e custo de IA'
date: '2026-06-10'
updatedAt: '2026-12-10'
categories: IA Tokens
description: 'Token de IA não é palavra nem letra. Veja como o BPE o cria, por que a saída custa mais, por que o cache barateia e por que um contexto longo sai caro.'
keywords: 'como funcionam tokens LLM, BPE, Byte Pair Encoding, tokenizer, token embedding, prefill decode, KV cache, prompt caching, context window, self-attention, custo de tokens de entrada e saída, o que é token de IA'
locale: pt-BR
translationOf: '260610'
sourceHash: 414dc678bbcc16a405964bab528e0ef1a2a5d7bd34db2719734696fcd4e81caa
---

Quando você usa IA, paga por token. Este artigo explica o que é esse token, e por que a saída custa mais que a entrada, por que usar cache sai mais barato e por que conversas longas ficam caras.

Indo direto ao ponto, esses preços vêm do jeito como o modelo processa os tokens. A saída é cara porque precisa ser gerada um token por vez. O cache é barato porque o modelo não refaz um cálculo que já fez. Conversas longas são caras porque o cálculo em que os tokens consultam uns aos outros cresce com o quadrado do número de tokens.

Já escrevi várias vezes sobre como usar ferramentas de IA, mas, quando fui falar de como reduzir custos, percebi que antes precisava entender como os tokens são cobrados. Por isso organizo essa base primeiro.

## A unidade chamada token

**Um token não é uma palavra nem uma letra.** É uma unidade que agrupa combinações de caracteres que apareciam juntas com frequência nos dados de treinamento. Por isso, uma palavra pode virar um único token, enquanto outra é dividida em vários.

O método que cria esses agrupamentos é o BPE (Byte Pair Encoding). Quase todos os LLMs atuais usam esse método. Ele começou como uma técnica de [compressão de dados](/240706) proposta por Philip Gage em 1994, e a equipe de Sennrich, da Universidade de Edimburgo, levou a técnica para modelos de tradução. O motivo é que ela consegue representar até palavras que não estão no vocabulário, dividindo-as em pedaços pequenos.

O processo com que o BPE cria os agrupamentos é simples.

1. No início, cada caractere é um token
2. Encontre os dois tokens que aparecem juntos com mais frequência nos dados de treinamento
3. Junte esses dois em um token novo
4. Repita os passos 2 e 3 até chegar ao número definido

Assim, combinações frequentes como "th", "the" e "tion" vão virando, aos poucos, um único token.

![O BPE juntando repetidamente pares de caracteres que aparecem juntos com frequência para ampliar seu conjunto de tokens](2.webp?w=500)

A família GPT aplica o BPE a bytes em vez de caracteres. Qualquer caractere no computador pode ser expresso em bytes, então até caracteres nunca vistos, como emojis ou caracteres chineses, podem virar tokens.

## Mesmo texto, número diferente de tokens

O jeito como os tokens são agrupados muda de tokenizer para tokenizer. O tokenizer é a ferramenta que divide o texto em tokens. Por isso, a mesma frase pode ter um número diferente de tokens dependendo do tokenizer.

![Comparação do número de tokens ao dividir o mesmo texto com o200k_base e cl100k_base. Em idiomas que não são o inglês, o o200k_base gera menos tokens](3.png)

Segundo [o material que a OpenAI divulgou junto com o GPT-4o](https://openai.com/index/hello-gpt-4o/), o novo tokenizer não é muito diferente do anterior em inglês, mas usa cerca de 1,7 vez menos tokens em frases em coreano. Para quem usa coreano, a troca de tokenizer tem um efeito maior.

Também pode acontecer o contrário. A Anthropic passou a usar um novo tokenizer a partir do Opus 4.7 e escreveu na documentação de preços que o mesmo texto pode ser cobrado como até 35% mais tokens que antes. Mesmo que o preço por token seja o mesmo, se o número de tokens aumenta, a conta aumenta. Por isso, ao comparar modelos, é preciso olhar o preço por token e o número previsto de tokens juntos.

## Como os tokens entram no modelo

O modelo não consegue lidar com caracteres diretamente; ele só calcula com números. Por isso, os tokens viram um conjunto de números antes de entrar no modelo.

1. O tokenizer divide o texto em tokens
2. Cada token recebe seu próprio número no vocabulário (o token ID)
3. Com esse número, uma linha é tirada de uma tabela enorme. Essa linha é o conjunto de números que carrega o significado do token (o vetor de embedding)
4. A isso se soma uma informação de posição que diz qual é a posição do token

O passo 4 é necessário porque, sem nada, o modelo não sabe a ordem. Ele veria "eu gosto de você" e "você gosto de eu" como a mesma coisa.

![Estrutura que tira uma linha da tabela de embeddings com um token ID e a transforma em vetor](4.png)

O número de tokens que aparece na conta é o valor da primeira etapa desse processo: em quantos tokens o texto foi dividido.

## Por que a saída é mais cara

Nas tabelas de preço, os tokens de saída custam várias vezes mais que os de entrada. Na Anthropic, a saída custa 5 vezes a entrada em todos os modelos. São os mesmos tokens, mas o preço muda porque o modelo processa entrada e saída de formas diferentes.

A entrada é processada de uma vez. Não importa se o prompt tem mil ou dez mil tokens: a GPU calcula todos ao mesmo tempo. Essa etapa se chama prefill.

A saída é gerada um token por vez. Quando o modelo gera um token, ele o coloca no fim da entrada para gerar o próximo, e repete até a resposta terminar. Essa etapa se chama decode.

O decode é ineficiente porque, a cada token gerado, o modelo inteiro precisa ser lido de novo da memória. Segundo [a análise da Databricks](https://www.databricks.com/blog/llm-inference-performance-engineering-best-practices), nesse momento a GPU tem capacidade de cálculo sobrando, mas fica esperando os dados chegarem da memória. Na prática, ela segura uma GPU cara por mais tempo.

Provavelmente há também motivos comerciais misturados no preço, mas, tecnicamente, essa diferença é o que está por trás da saída mais cara. Por isso, receber saídas mais curtas reduz a etapa mais cara.

## KV cache e prompt caching

Prompt caching é um recurso que guarda a parte inicial que você envia igual toda vez e a reutiliza com custo baixo na chamada seguinte. Segundo [a documentação da Anthropic](https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching), a entrada lida do cache custa só 10% do preço normal. Na primeira vez que é guardada, paga-se um pouco mais. O motivo de um desconto tão grande ser possível está em uma estrutura dentro do modelo chamada KV cache.

O modelo calcula quanto cada token deve consultar os outros e, para isso, cria dois valores intermediários por token (Key e Value). Para gerar um token novo, ele precisa desses valores de todos os tokens anteriores. Recalcular tudo do zero toda vez significaria repetir o mesmo cálculo sem fim.

![Estrutura de funcionamento do KV cache em um Transformer](1.webp)

O KV cache guarda as Keys e Values já calculadas e as tira de novo para reutilizar. Ele foi criado originalmente para acelerar o decode enquanto uma única resposta é gerada.

O prompt caching usa esses valores guardados também entre uma chamada e outra. Ele mantém, de alguns minutos até uma hora, as Keys e Values de uma parte inicial que é igual toda vez, como o system prompt ou as definições de ferramentas, e, se a próxima chamada começar com essa mesma parte, pula o cálculo. Não é um desconto no preço do token; o trabalho de calcular aquele token simplesmente deixa de existir.

Por causa dessa estrutura, o cache só funciona se a parte inicial não mudar nem um caractere. A Key e a Value de cada token dependem dos tokens anteriores, então, se uma única coisa muda no começo, todos os valores depois dela mudam. Basta colocar no início do prompt uma linha com o horário, que muda toda vez, para que todo o cache depois dela fique inútil.

O cache da Anthropic é lido na ordem definições de ferramentas, system prompt, conversa. Por isso, para manter o cache, é preciso colocar na frente o que não muda e no fim o que muda toda vez. Também vale saber que um prompt curto demais não é guardado mesmo que você configure o cache.

## Janela de contexto

Há um limite de tokens que o modelo consegue receber de uma vez. Esse limite se chama janela de contexto. Ele existe porque o cálculo em que os tokens consultam uns aos outros cresce com o quadrado do número de tokens.

O modelo faz cada token consultar todos os outros uma vez. Com n tokens, há n × n pares. Se os tokens dobram, esse cálculo fica 4 vezes maior. Nem todo cálculo do modelo é assim; é a parte em que os tokens consultam uns aos outros.

![Estrutura em que cada token consulta todos os outros, formando n × n células](5.png)

[A estimativa da HuggingFace](https://huggingface.co/docs/transformers/en/llm_tutorial_optimization) mostra o quanto isso é íngreme. Sem otimização, guardar esse cálculo exige cerca de 50MB com mil tokens, mas perto de 1TB com 100.000. O KV cache que vimos antes também ocupa memória na proporção do número de tokens.

Por isso, se você arrasta uma conversa longa do jeito que está, os tokens enviados aumentam e o cálculo também cresce rápido. Além disso, quanto mais longo o contexto, pior o modelo lida com a informação com precisão. Manter o contexto leve ajuda tanto no custo quanto na precisão.

## Conclusão

O token é uma unidade que o BPE cria agrupando combinações de caracteres frequentes, e entra no modelo transformado em um conjunto de números. A entrada é processada de uma vez, mas a saída é gerada um token por vez, por isso é mais cara. O cache é barato porque as Keys e Values já calculadas não são recalculadas, e é daí que vem também a condição de a parte inicial ser idêntica. Conversas longas são caras porque o cálculo em que os tokens consultam uns aos outros cresce com o quadrado do número de tokens.

Conhecendo esses princípios, dá para ver de onde vêm as dicas de economia: receber saídas curtas, colocar na frente o conteúdo que não muda e manter o contexto leve. O que aconteceu quando apliquei e medi essas dicas está em [Como economizar tokens de IA](/260611).

:::ref
- [paper] [Philip Gage, A New Algorithm for Data Compression (1994)](https://en.wikipedia.org/wiki/Byte-pair_encoding)
- [paper] [Sennrich, Haddow, Birch, Neural Machine Translation of Rare Words with Subword Units (ACL 2016)](https://arxiv.org/abs/1508.07909)
- [article] [Jay Alammar, The Illustrated Transformer](https://jalammar.github.io/illustrated-transformer/)
- [docs] [HuggingFace, Byte-Pair Encoding tokenization](https://huggingface.co/learn/nlp-course/en/chapter6/5)
- [docs] [HuggingFace, Transformers KV Cache strategies](https://huggingface.co/docs/transformers/en/kv_cache)
- [repo] [OpenAI, tiktoken](https://github.com/openai/tiktoken)
- [article] [Yennie Jun, All languages are NOT created (tokenized) equal](https://www.artfish.ai/p/all-languages-are-not-created-tokenized)
- [article] [Baseten, A guide to LLM inference and performance](https://www.baseten.co/blog/llm-transformer-inference-guide/)
:::
