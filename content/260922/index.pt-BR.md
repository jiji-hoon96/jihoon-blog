---
emoji: 🎲
title: 'Modelos de decisão, Jev e Kev'
seoTitle: 'Jev à prova: limites de confidence e calibração com o Kev'
date: '2026-09-22'
updatedAt: '2026-12-10'
categories: IA Calibração
description: 'Dá para confiar nas probabilidades do Jev para pôr um limite no código? Confidence é calculada, a calibração variou e medi com o Kev nos meus dados.'
keywords: 'Jev, TypeSafe AI, modelo System One, RLCD, calibração de modelos, ECE, limite de confidence, modelo de decisão, Kev código aberto, casos de uso do Jev'
locale: pt-BR
translationOf: '260922'
sourceHash: 5c4afcfc9203846b336fdd39cd677c02789034e3ae3efec4ebe0d1cabb13a139
---

O Jev, lançado pela TypeSafe AI em 15 de setembro de 2026, é um modelo que devolve uma probabilidade para cada opção em vez de uma frase. Este post é o meu registro de verificar se dá para confiar nessas probabilidades a ponto de traçar no código uma linha do tipo "se passar deste valor, processa sem conferência humana".

Começando pela conclusão: não dá para confiar nessas probabilidades do jeito que vêm; é preciso medi-las de novo com os seus próprios dados. A `confidence` que o Jev devolve é um valor obtido aplicando uma fórmula às probabilidades, e o quanto as próprias probabilidades são honestas também variou muito conforme os dados. Quando rodei um modelo de reprodução nos meus dados, quase não havia decisões em que eu pudesse confiar para processar automaticamente.

## O que o Jev devolve

O Jev não escreve frases. Você define antes o formato da resposta, e ele escolhe entre essas opções e devolve probabilidades junto com a escolha. A TypeSafe chama isso de System One Model; neste post eu chamo de modelo de decisão. Há três tipos de pergunta.

| Tipo | O que pergunta | O que devolve |
|---|---|---|
| `choice` | Qual destas é | Escolha, `probabilities`, `confidence` |
| `score` | Em que nível está | Pontuação, `legend`, `probabilities`, `confidence` |
| `noul` | É verdade | Uma probabilidade entre 0 e 1 |

Não há uma etapa que escreve a frase token por token, então é rápido e barato. Ele lê a entrada uma vez e solta as probabilidades na hora, então não há cobrança de saída; só a entrada custa $0.042 por milhão de tokens. Há também uma [análise externa](https://archerhume.com/posts/jevs-architecture-unmasked/) dizendo que uma pergunta com 200 opções responde tão rápido quanto uma com 2.

O fundador, Diogo Almeida, é um dos autores do [artigo do InstructGPT](https://arxiv.org/abs/2203.02155). Ele pergunta por que, se os modelos são ótimos em conversa há anos, a automação sumiu. O ponto dele é que um chatbot que uma pessoa usa olhando ao lado e uma decisão que roda num servidor sem ninguém olhando são trabalhos diferentes. O Jev mira o segundo.

A TypeSafe chama de RLCD esse método de treinar com o objetivo de decisões calibradas, mas, em 23 de setembro de 2026, não tinha publicado artigo nem relatório técnico.

## Uma linha traçada sobre probabilidades

O primeiro uso que me chamou a atenção foi automação de navegador. A Browserbase abriu um [PR](https://github.com/browserbase/stagehand/pull/2953) que liga o Jev ao `act()` do Stagehand, sua ferramenta de automação de navegador. Ele envia a :term[árvore de acessibilidade]{key="accessibility-tree"}, a lista de elementos da página, e pergunta "qual elemento deve ser clicado em seguida?".

Em 40 tarefas, a mediana do tempo de `act()` caiu de 1.97 segundo para 0.46 segundo, e das 147 ações só 4 foram passadas a um LLM. Quando escrevi este post, em setembro de 2026, o PR ainda não tinha sido mesclado.

![O act() do Stagehand pergunta ao Jev sobre os elementos candidatos e, se a probabilidade for baixa, passa para um LLM](1.png?w=720)

Esse PR põe o critério para aceitar a resposta do Jev em [probabilidade 0.7](https://www.browserbase.com/blog/what-is-jev), e o que não passa disso vai para um LLM. Foi daí que veio a pergunta deste post. **Dá para confiar na probabilidade que um modelo devolve e traçar um limite no código?**

Quando dá para confiar nas probabilidades, diz-se que a :term[calibração]{key="calibration"} está certa. Se você junta as respostas para as quais o modelo disse 0.9 e de fato nove em cada dez estão certas, ele está calibrado. A métrica que mede o desvio é o :term[ECE]{key="ece"}, e 0 é perfeito. Há uma explicação mais detalhada em [Calibração e excesso de confiança em LLMs](/260917).

Mas só ter probabilidades honestas não basta para traçar um limite. Um modelo que diz 0.6 para qualquer entrada tem ECE 0 se de fato acerta 60%, mas, onde quer que você trace a linha, nada se separa. Por isso este post olha, junto com o ECE, "a proporção que dá para processar automaticamente mantendo o erro dentro de 5%". Você aceita as respostas a partir da maior confiança, em ordem, e é a proporção aceita logo antes de o erro das respostas aceitas passar de 5%.

Só com benchmarks dos outros era difícil julgar, então conferi também com os meus dados. Este blog tem uma verificação que bloqueia transliterações para o coreano de palavras em inglês, que neste post chamo de portão. É a regra que troca `피커` por `picker`.

As expressões regulares só pegam as palavras certeiras, e as transliterações que devem ficar como estão, como `멀티스레드` (multithread) ou `콜 스택` (call stack), eu julgo à mão toda vez. Só há duas respostas, "voltar para o inglês" e "deixar como está", e a decisão tem que ser tomada dentro do build sem conferência humana. Nisso é igual à decisão do Stagehand.

## A fórmula da confidence

Uma resposta do Jev traz as probabilidades em dois formatos. `probabilities` é a probabilidade dada a cada opção, e `confidence` é um único número entre 0 e 1. Na hora de traçar um limite, o que se pega primeiro é `confidence`, mas esse valor não vem do modelo: é uma fórmula aplicada a `probabilities`.

![Figura mostrando que o modelo produz probabilities e que confidence é um valor calculado a partir dessa distribuição](3.png?w=720)

Esta é a fórmula de `choice` no [system-one-adapter-python](https://github.com/typesafe-ai/system-one-adapter-python), publicado pela TypeSafe.

```python
def choice_confidence(probs: list[float]) -> float:
    """Scale peak choice probability from uniform to certainty."""
    if len(probs) == 1:
        return 1.0

    normalized_probs = _normalize(probs)
    uniform_probability = 1.0 / len(normalized_probs)
    return (max(normalized_probs) - uniform_probability) / (1.0 - uniform_probability)
```

Ela pega a maior probabilidade, subtrai "a probabilidade de quando você não sabe nada" (1/K se há K opções) e estica o resultado para o intervalo entre 0 e 1. Com três opções e maior probabilidade 0.8, `confidence` sai 0.7.

![Figura que cria a escala de confidence puxando 1/K para 0 na escala da maior probabilidade](4.png?w=720)

Este repositório não é o servidor real do Jev, e sim uma implementação que imita a mesma API com um LLM. Mesmo assim, a [documentação da TypeSafe](https://docs.typesafe.ai/confidence) descreve `confidence` como uma estatística calculada a partir da distribuição de probabilidades, e as respostas reais da API também bateram com essa fórmula. Um [repositório](https://github.com/SamuelSacco/jev-exploration) que registrou respostas reais mostra uma resposta em que a maior de duas opções era 0.52 e `confidence` veio como 0.04. Pondo na fórmula, dá `(0.52 − 0.5) / (1 − 0.5) = 0.04`.

O problema é que esse valor é lido como uma probabilidade calibrada. O [post de lançamento](https://typesafe.ai/blog/introducing-system-one-models-and-jev) da TypeSafe diz "Calibrated: higher confidence means higher accuracy", mas a afirmação de calibração está ligada a `probabilities`. Numa [medição independente](https://github.com/scienthoon/jev-ood-calibration) que leu `confidence` como probabilidade de acerto e mediu o ECE, os três conjuntos de dados saíram piores do que com `probabilities`.

Quando o número de opções muda de pergunta para pergunta, o problema cresce. O mesmo 0.8 vira 0.6 com duas opções e 0.75 com cinco. Se você usa um único limite onde as quantidades de opções se misturam, o critério real acaba sendo diferente em cada pergunta.

Por outro lado, se o número de opções é sempre o mesmo, `confidence` é só a maior probabilidade esticada, então a ordem das respostas não muda. Nesse caso basta converter o limite.

## Calibração que muda com o dataset

A calibração de `probabilities` mudou quase dez vezes conforme os dados. O repositório do [Kev](https://github.com/jaredpalmer/kev), uma reprodução do Jev feita por Jared Palmer, tem registros medidos chamando o Jev real. Sete conjuntos de dados, 5,743 itens no total.

O ECE foi 0.011 no melhor conjunto e 0.105 no pior. O mesmo modelo; só os dados mudaram.

O motivo aparece quando você põe lado a lado a confiança média e a acurácia. Deixando de fora o conjunto com a maior acurácia, a confiança média ficou concentrada entre 0.851 e 0.906. Nesses mesmos seis conjuntos, a acurácia variou duas vezes mais, de 0.753 a 0.857. O modelo ficava mais ou menos igualmente confiante com dados difíceis ou fáceis, e essa diferença virou ECE diretamente.

![Gráfico em que, em 7 conjuntos de avaliação, a confiança média quase não muda e só a acurácia se move](5.png?w=720)

De fato, nos sete conjuntos, o ECE foi quase igual à confiança média menos a acurácia. Isso significa que o desvio foi quase todo numa só direção: excesso de confiança.

Outros benchmarks são parecidos. Numa [medição](https://github.com/anisselbd/jev-phishing-bench) com 2,000 e-mails de phishing, a acurácia do Jev foi 62.6%, e a do Claude Haiku 4.5, usado para comparação, 81.3%. O ECE também foi pior no Jev, 0.154 contra 0.097 do Haiku. Um modelo que apresenta a calibração como objetivo de treinamento perdeu em calibração também.

A proporção que dá para processar automaticamente com erro dentro de 5% também se dividiu conforme os dados, de 0.486 a 1.000. E esse é o valor obtido ao escolher o melhor limite dentro da amostra, então não garante que o erro vá ficar dentro de 5% depois do deploy. Não se deve citar nenhum desses números como se fosse a ficha de desempenho do modelo.

## O experimento de transliteração

Rodando um modelo de reprodução no meu portão de transliteração, quase não havia decisões que desse para processar automaticamente com erro dentro de 5%.

Em vez do Jev, rodei o Kev-9B no meu próprio computador. É um modelo de reprodução com um treinamento extra leve em cima do Qwen3.5-9B-Base, publicado sob Apache-2.0. Então os números abaixo não são do Jev.

O Kev foi treinado em tarefas em inglês, e fica atrás do Jev mesmo em tarefas em inglês. O Jev também diz que [o inglês é a principal língua de treinamento](https://docs.typesafe.ai/models).

Tirei as frases de avaliação de 18 posts do meu blog. A resposta certa foi definida pela grafia que este blog usa de forma consistente para cada palavra. Dividi as frases em dois grupos.

- **Palavras do portão**: 24 palavras que as expressões regulares já conhecem, 102 frases. 23 frases para reverter, feitas transformando em transliteração palavras como `picker`, e 79 frases para manter, em que `리렌더링` (re-renderização) ou `콜 스택` aparecem como de fato são usadas
- **Palavras fora do portão**: 13 palavras que as expressões regulares não conhecem, 60 frases. 30 frases para reverter, feitas transliterando `loader` e `mutation`, e 30 frases para manter, em que `리듀서` (reducer) ou `스냅샷` (snapshot) aparecem como de fato são usadas

![Figura que divide palavras do portão e palavras fora dele em frases para reverter e frases para manter](6.png?w=720)

O modelo respondeu "deve ser revertida" para todas as 162 frases. Acertou todas as frases para reverter e errou todas as frases para manter. Então a acurácia de 0.500 nas palavras fora do portão é um número que vem de as frases estarem meio a meio, mais do que da habilidade do modelo.

Nas palavras do portão deu 0.225, menos que o 0.775 que se obtém só chutando a resposta mais comum sem ler a frase. O portão atual de expressões regulares acerta todas essas.

E mesmo assim o modelo estava confiante. Nas palavras do portão, 49% das respostas tinham confiança de 0.9 ou mais, e, dessas respostas, a proporção de fato certa foi 0.240.

A proporção que dava para processar automaticamente com erro dentro de 5% foi 0.010 nas palavras do portão e 0 nas de fora. **Nas palavras fora do portão, por mais que se subisse o limite, não havia uma única decisão que desse para processar automaticamente com erro dentro de 5%.**

Também conferi se o modelo não estava dizendo "sim" para qualquer pergunta. Sobre a mesma frase em coreano, perguntar "Esta frase está escrita em inglês?" deu 0.02, e perguntar "Esta frase está escrita em coreano?" deu 0.98. O modelo lê coreano e também diz "não". Ainda assim, fica a possibilidade de a redação da pergunta do portão ter sido ruim.

Fazendo a mesma decisão como `noul` e como `choice`, a conclusão se dividia em 14% a 17% das frases. As duas perguntas são calculadas separadamente, sem uma ver a outra. Por isso não se deve pegar um limite ajustado para um tipo de pergunta e reaproveitá-lo em outro.

## O resultado de pôr a regra no state

Mesmo dando a regra junto, a acurácia nas palavras fora do portão ficou igual.

A documentação da TypeSafe recomenda pôr material de referência na entrada (`state`) em vez de retreinar o modelo. Então adicionei o parágrafo da regra de transliteração de `write-post.md` e rodei de novo. Com a entrada mais longa, o tempo de resposta ficou 2.4 vezes maior.

Nas palavras fora do portão, a acurácia continuou 0.500. Antes, ele acertava as 30 frases para reverter e errava todas as frases para manter; desta vez acertou 8 frases para reverter e 22 para manter. O número de acertos é o mesmo, 30. Por palavra, até caiu, de 7 de 13 para 5.

![Figura comparando o número de frases acertadas antes e depois de pôr a regra. As duas são 30](7.png?w=720)

Nas palavras do portão, a acurácia subiu de 0.225 para 0.676, mas não dá para dizer que a habilidade melhorou. O parágrafo da regra que adicionei cita essas palavras pelo nome, então na prática entregou as respostas.

Além disso, o modelo não aprendeu a distinguir; só mudou as respostas para o lado de "quase sempre manter". São 79 frases para manter, então só pender para esse lado já eleva a pontuação. Das 23 frases para reverter, acertou só 1.

Não é que o modelo não lesse as frases. Ao receber a regra, as probabilidades se espalharam de frase em frase para a mesma palavra. Ele lê, mas não distingue.

Esse resultado também abala a interpretação anterior. Se uma frase na entrada vira todas as respostas de uma vez, o "reverter tudo" inicial também pode ter sido culpa da redação da pergunta, e não do limite do modelo. Não consegui descartar essa possibilidade.

## Onde os modelos de decisão vão bem

O meu experimento falhou, mas os benchmarks públicos mostram que há lugares onde os modelos de decisão vão bem. Lugares onde não há rótulos e chegam dados nunca vistos.

Numa [medição de spam](https://github.com/bitnovus/jev-spam-eval), em e-mails parecidos com os dados de treinamento, o Jev fez 98.3% e um classificador treinado com frequência de palavras (regressão TF-IDF) fez 98.4%, um empate. Mas em tipos de e-mail que o classificador não viu no treinamento, deu Jev 98.6% contra 73.0% do classificador, uma diferença grande. Por outro lado, na medição de phishing de antes, o Jev perdeu até para os 91.6% feitos por uma única regra baseada numa lista de endereços de links.

Se você consegue juntar rótulos, treinar um classificador pequeno é mais barato, mais rápido e mais preciso. A expressão regular ter ganhado nas palavras do meu portão é o mesmo caso. Modelos de decisão servem para lugares onde a situação é nova a cada vez e não dá para juntar rótulos, mas a decisão precisa ser tomada na hora.

Acho que isso também explica por que a minha decisão de transliteração falhou. Essa decisão precisa de um conhecimento específico sobre quais palavras se firmaram nos textos técnicos em coreano, e um modelo de reprodução de 9B treinado em tarefas em inglês não tem esse conhecimento. Por isso também não funcionou dar a regra por escrito.

Armin Ronacher disse numa [matéria do TechCrunch](https://techcrunch.com/2026/09/18/a-new-kind-of-ai-model-from-a-chatgpt-inventor-is-thrilling-developers/) que esse modelo passa um pouco do problema da alucinação para o usuário. A documentação da TypeSafe também diz que a calibração só vale quando se juntam muitas respostas, e não garante que cada resposta individual esteja certa.

O [jevable.com](https://jevable.com/), que reúne projetos feitos com o Jev, tinha 194 em 23 de setembro de 2026. Há muita classificação e roteamento, escolha de ações como controle de navegador ou jogos, e interfaces que mostram probabilidades às pessoas. Mas, enquanto 30 citam custo na descrição e 53 citam velocidade, só 7 citam acurácia ou uma referência de comparação. As descrições trazem só o começo de cada publicação original, então os números reais podem ser maiores, mas a diferença continua grande. Que é rápido e barato se sabe no primeiro dia, mas se está certo é preciso medir.

Um desses 7, o `jevcal`, é uma ferramenta que recebe os seus dados e uma acurácia-alvo e devolve um limite e uma taxa de processamento automático. Ele transforma em ferramenta o procedimento da próxima seção.

## Como traçar o limite

**Não leia as probabilidades que um modelo devolve como especificação; meça nos seus próprios dados e trace o limite.** O procedimento é este.

1. Junte uns cem itens rotulados
2. Faça uma tabela com a proporção de fato certa em cada intervalo de probabilidade
3. Baixe o limite de cima para baixo e veja a taxa de erro das respostas acima dele
4. Defina o erro que vai aceitar e escolha o menor limite que o respeita. A proporção acima dele é a que dá para processar automaticamente

Se as probabilidades se desviam de forma uniforme numa direção, um único valor de temperatura que espalha as probabilidades corrige quase tudo. O Kev também fez assim e baixou o ECE de 0.106 para 0.042. Mas ajustar a temperatura exige rótulos desses dados, e a temperatura não muda a ordem das respostas, então a taxa de processamento automático não sobe na mesma medida. Por isso, na prática, a proporção que dá para processar automaticamente com erro dentro de 5% é mais útil que o ECE.

Se eu tivesse posto no código do jeito que estava o 0.9 que a documentação usa no exemplo, o meu portão teria corrigido errado 38 itens sem dar um único erro. Isso porque, entre as respostas com confiança de 0.9 ou mais, a proporção de fato certa foi 0.240. A documentação da TypeSafe também diz, logo abaixo desse exemplo, para testar com os seus próprios dados.

O Kev é publicado sob Apache-2.0 e roda num notebook. Mesmo sem uma chave do Jev, dá para começar a medir hoje.

Eu gostaria que você contasse quantas chamadas no serviço que você opera hoje perguntam a um modelo grande só sim ou não. Antes de passar essas chamadas para um modelo de decisão, recomendo medir primeiro onde deve ficar o limite que você vai precisar traçar depois da mudança. Medir primeiro foi o que me permitiu decidir não trocar o meu portão. Quando eu conseguir uma chave do Jev, vou rodar os mesmos dados de novo e, se a conclusão mudar, vou escrever sobre isso também.

:::ref
- [repo] [themsquared/jev-benchmark, avaliação de risco de chamadas de ferramenta](https://github.com/themsquared/jev-benchmark)
:::
