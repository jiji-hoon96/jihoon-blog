---
emoji: 🎯
title: "Calibração e excesso de confiança em LLMs"
seoTitle: "Calibração de LLMs e ECE: por que ela se desvia após o RLHF"
date: "2026-09-17"
updatedAt: "2026-12-10"
categories: IA Calibração
description: "Dá para confiar na probabilidade que um modelo informa? Calibração, como o ECE mede o desvio em código, GPT-4 de 0.007 a 0.074 após RLHF e o que se sabe."
keywords: "calibração de modelos, ECE, expected calibration error, excesso de confiança do RLHF, LLM confiantes demais, calibração vs acurácia, calibração do GPT-4"
locale: pt-BR
translationOf: '260917'
sourceHash: 3426ecfd522d0691c2508fbbfc0e56fc6388ce9c9f06d1adc22bf945c0759d45
---

Quando um modelo diz "a chance de esta resposta estar certa é de 90%", dá para confiar nesse 90%? Este post explica a calibração, o conceito que serve para conferir isso, e o ECE, que transforma esse desvio num número. Depois mostra até onde se sabe por que modelos ajustados com feedback humano informam probabilidades mais altas que a realidade.

Começando pela conclusão: depois de o GPT-4 ser ajustado com feedback humano, o ECE dele piorou de 0.007 para 0.074. A causa ainda não foi confirmada. Por isso, se você quer usar como limite no seu código uma probabilidade que o modelo devolve, precisa medir de novo com os seus próprios dados.

Eu precisei organizar esse conceito primeiro enquanto verificava as afirmações do Jev, um modelo de decisão. O Jev devolve uma probabilidade para cada opção e apresenta a calibração como objetivo de treinamento.

## Acurácia e calibração

Acurácia é quantos por cento você acerta; :term[calibração]{key="calibration"} é se você sabe quantos por cento vai acertar. A previsão do tempo deixa isso fácil. Se você junta só os dias com 70% de chance de chuva e de fato choveu em sete de cada dez, essa previsão está bem calibrada.

**Um modelo que acerta só 60% está perfeitamente calibrado se ele mesmo diz 60%.** Ter boa calibração é mais perto de conhecer os próprios limites do que de ter acurácia alta.

O desvio pode ir para dois lados. Se a probabilidade dita é maior que a taxa de acerto real, é overconfidence (excesso de confiança); se é menor, underconfidence (falta de confiança). Colocando a probabilidade dita no eixo horizontal e a taxa de acerto real no vertical, dá para ver de relance qual é o caso. Esse gráfico se chama reliability diagram.

![O eixo horizontal é a probabilidade que o modelo disse, o vertical é a taxa de acerto real, e uma curva que cai abaixo da diagonal é overconfidence](1.png?w=720)

Se a curva fica colada na diagonal, o modelo acertou tanto quanto disse; quanto mais ela cai abaixo da diagonal, menos ele acertou do que disse.

## ECE

A métrica que mede esse desvio com um único número é o :term[ECE]{key="ece"} (expected calibration error). Você divide as probabilidades em intervalos, calcula em cada um a diferença entre a "probabilidade dita" e a "taxa de acerto real", e tira a média ponderada pelo número de questões em cada intervalo. 0 é perfeito. Segui a definição de [Guo et al. 2017](https://arxiv.org/abs/1706.04599).

O código abaixo transcreve essa fórmula. Ele compara um modelo que acerta 6 de 10 questões quando diz 0.6 toda vez e quando diz 0.95 toda vez.

```js
// Guo et al. 2017 의 식 (3). 구간은 등간격 10개(논문 실험은 15개), 경계는 왼쪽 닫힘
function ece(preds, M = 10) {
  const bins = Array.from({ length: M }, () => ({ n: 0, hit: 0, conf: 0 }))
  for (const { p, correct } of preds) {
    const b = bins[Math.min(M - 1, Math.floor(p * M))]
    b.n++
    b.hit += correct ? 1 : 0
    b.conf += p
  }
  return bins.reduce(
    (sum, b) => (b.n ? sum + (b.n / preds.length) * Math.abs(b.hit / b.n - b.conf / b.n) : sum),
    0,
  )
}

// 10문제 중 6문제를 맞힌다
const answers = Array.from({ length: 10 }, (_, i) => ({ correct: i < 6 }))
console.log(ece(answers.map((a) => ({ ...a, p: 0.6 }))).toFixed(3)) // 매번 0.6 이라고 말할 때
console.log(ece(answers.map((a) => ({ ...a, p: 0.95 }))).toFixed(3)) // 매번 0.95 라고 말할 때
```

Rodando, sai isto.

```text
0.000
0.350
```

A acurácia é 0.6 nos dois casos, mas só mudar a probabilidade dita fez o ECE subir de 0 para 0.35.

O ECE mede só o tamanho do desvio, não a direção. A fórmula tem um valor absoluto, então, se o modelo diz 0.25 toda vez e ainda assim acerta 6 questões, o ECE é o mesmo 0.35. Para saber se é excesso ou falta de confiança, é preciso olhar o reliability diagram ou subtrair a acurácia da confiança média.

## A calibração do GPT-4 piorou

O caso mais conhecido dessa escala se desviando num modelo ajustado com feedback humano é o GPT-4. A Figure 8 do [relatório técnico do GPT-4](https://arxiv.org/pdf/2303.08774v6#page=12) mostra lado a lado os reliability diagrams de antes e depois do ajuste com feedback humano. O ECE do modelo era 0.007 antes do ajuste e 0.074 depois, mais de dez vezes pior. O relatório diz na legenda da figura que o processo de ajuste prejudicou muito a calibração.

Esse valor foi medido no MMLU, uma prova de múltipla escolha, usando a probabilidade que o modelo deu a cada uma das opções A, B, C e D. É um método diferente do código acima, que mede com a probabilidade da única resposta escolhida, por isso não comparo 0.074 e 0.35 na mesma escala.

O formato do gráfico também é um pouco diferente de um simples excesso de confiança. Os intervalos de probabilidade 0.4 ou mais ficam abaixo da diagonal, mas os intervalos entre 0.1 e 0.3 ficam até acima dela. É um formato em que, mesmo quando a probabilidade que o modelo diz sobe, a taxa de acerto real quase não acompanha.

## A pontuação que o RLHF eleva

O método de ajustar um modelo com feedback humano se chama :term[RLHF]{key="rlhf"} (reinforcement learning from human feedback). Pede-se a pessoas que escolham qual de duas respostas é melhor, constrói-se um modelo de pontuação que imita essas escolhas, e depois treina-se o modelo de linguagem para elevar a pontuação desse modelo. O [InstructGPT](https://arxiv.org/abs/2203.02155) usou esse método para criar um modelo que segue instruções.

Ou seja, o que o modelo empurra para cima é uma pontuação que imita a preferência humana. Para um chatbot, é o objetivo certo. O problema é que a preferência humana tende a evitar um tom incerto.

[Zhou et al. 2024](https://arxiv.org/abs/2401.06730) mostrou, em quatro conjuntos públicos de dados de preferência, que as pessoas escolhem menos as respostas com frases como "não tenho certeza, mas provavelmente". A diferença era pequena, mas estatisticamente significativa. Porém, as pessoas não escolhiam mais as respostas com frases que reforçam a confiança.

[Leng et al. 2025](https://arxiv.org/abs/2410.09724) mostrou que os modelos de pontuação dão nota mais alta a respostas que declaram muita confiança, independentemente da qualidade real da resposta.

Os dois estudos trataram das expressões de confiança escritas no texto da resposta. A Figure 8 do GPT-4 mediu a probabilidade que o modelo atribui a cada token, então são valores diferentes.

A pista mais próxima da causa é [Kadavath et al. 2022](https://arxiv.org/abs/2207.05221), da Anthropic. Quando eles aplicaram RLHF ao próprio modelo, a calibração piorou muito. O artigo diz que isso não surpreende, já que esse tipo de treinamento tende a empurrar as previsões para a resposta que recebe mais recompensa.

No mesmo artigo, aplicar a mesma temperatura de 2.5 a todas as avaliações resolveu quase todo o problema de calibração em três delas. Temperatura é o valor que define quanto as probabilidades do modelo são empurradas para um lado; acima de 1, ela espalha as probabilidades de forma mais uniforme sem mudar a ordem das respostas.

Eu leio o resultado de um único valor ter resolvido quase tudo como sinal de que as probabilidades estavam inclinadas para um lado como um todo. Mas o artigo acrescenta que um treinamento mais forte poderia estragar isso de um jeito que não se conserta assim.

É um resultado do modelo da Anthropic, então não dá para dizer diretamente que é a causa no GPT-4. Também ainda não há evidência que ligue diretamente a pesquisa sobre pessoas evitando o tom incerto ao desvio das probabilidades dos tokens. A OpenAI também não escreveu uma causa no relatório.

## Dois tipos de probabilidade que o código recebe

Há dois jeitos de o código receber a confiança de um modelo. Um é pedir à API as probabilidades por token. Segundo a [especificação](https://github.com/openai/openai-openapi/blob/506aff0a8099581b50e119b87f8f2692cdad043f/openapi.yaml), o Chat Completions da OpenAI devolve a probabilidade de cada token quando você define `logprobs` como `true`. O outro é pedir ao modelo que diga a confiança como número junto com a resposta. São valores diferentes, e a calibração também sai diferente.

[Tian et al. 2023](https://arxiv.org/abs/2305.14975) relatou que, em modelos RLHF como ChatGPT, GPT-4 e Claude, a confiança dita em palavras era em geral mais bem calibrada que a probabilidade interna do modelo. Só que, nesse estudo, a probabilidade dos modelos cujos pesos não são públicos não veio das probabilidades de token da API: foi estimada fazendo a mesma pergunta 10 vezes e vendo a proporção de vezes em que aquela resposta apareceu.

Já Leng et al. relatou que, comparados aos modelos anteriores ao RLHF, os modelos RLHF são mais confiantes demais na confiança dita em palavras. Os dois estudos compararam pares diferentes, então os dois resultados podem valer ao mesmo tempo.

E 0.074 é um valor do GPT-4 de 2023 numa parte do MMLU, então não dá para levá-lo do jeito que está para os modelos que você chama hoje pela API.

## Concluindo

Calibração é menos sobre quantos por cento você acerta e mais sobre se você sabe quantos por cento vai acertar, e o ECE é um número que mede o tamanho desse desvio. Para que lado ele se desviou, é preciso ver separadamente, com o gráfico ou com a diferença entre a confiança média e a acurácia.

Depois de o GPT-4 ser ajustado com feedback humano, o ECE dele piorou de 0.007 para 0.074. Há a explicação de que o RLHF empurra as previsões para respostas com mais recompensa e há pesquisas mostrando que pessoas e modelos de pontuação preferem respostas confiantes, mas a causa ainda não foi confirmada. O resultado também muda dependendo de o valor que o seu código recebe ser uma probabilidade de token ou uma confiança dita em palavras.

Se as probabilidades do Jev, um modelo de decisão que apresenta a calibração como objetivo de treinamento, são de fato confiáveis é o tema de [Modelos de decisão, Jev e Kev](/260922).

Antes de fixar no seu código como limite uma probabilidade que o modelo devolve, recomendo medir uma vez se essa probabilidade bate com a taxa de acerto real nos seus próprios dados.
