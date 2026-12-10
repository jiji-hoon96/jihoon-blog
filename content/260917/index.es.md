---
emoji: 🎯
title: "Calibración y exceso de confianza en los LLM"
seoTitle: "Calibración de LLM y ECE: por qué se desajusta tras RLHF"
date: "2026-09-17"
updatedAt: "2026-12-10"
categories: IA Calibración
description: "¿Puedes fiarte de la probabilidad que da un modelo? Calibración, cómo mide ECE el desajuste con código, GPT-4 de 0.007 a 0.074 tras RLHF y qué se sabe."
keywords: "calibración de modelos, ECE, expected calibration error, exceso de confianza en RLHF, LLM sobreconfiados, calibración vs exactitud, calibración de GPT-4"
locale: es
translationOf: '260917'
sourceHash: 3426ecfd522d0691c2508fbbfc0e56fc6388ce9c9f06d1adc22bf945c0759d45
---

Cuando un modelo dice "hay un 90% de probabilidad de que esta respuesta sea correcta", ¿puedes fiarte de ese 90%? Este artículo explica la calibración, el concepto que sirve para comprobarlo, y ECE, que convierte ese desajuste en un número. Luego mira hasta dónde se sabe por qué los modelos ajustados con feedback humano dan probabilidades más altas que la realidad.

Para empezar por la conclusión: después de ajustar GPT-4 con feedback humano, su ECE empeoró de 0.007 a 0.074. La causa todavía no está confirmada. Así que, si quieres usar como umbral en tu código una probabilidad que devuelve un modelo, tienes que medirla de nuevo con tus propios datos.

Tuve que aclarar primero este concepto mientras comprobaba las afirmaciones de Jev, un modelo de decisión. Jev devuelve una probabilidad para cada opción y presenta la calibración como su objetivo de entrenamiento.

## Exactitud y calibración

La exactitud es qué porcentaje aciertas; la :term[calibración]{key="calibration"} es si sabes qué porcentaje vas a acertar. Con el pronóstico del tiempo se entiende fácil. Si juntas solo los días con un 70% de probabilidad de lluvia y de verdad llovió siete de cada diez, ese pronóstico está bien calibrado.

**Un modelo que solo acierta el 60% está perfectamente calibrado si él mismo dice 60%.** Estar bien calibrado se parece más a conocer tus propios límites que a tener una exactitud alta.

Hay dos direcciones en las que desajustarse. Si la probabilidad dicha es mayor que la tasa de acierto real, es overconfidence (exceso de confianza); si es menor, underconfidence (falta de confianza). Si pones la probabilidad dicha en el eje horizontal y la tasa de acierto real en el vertical, ves de un vistazo cuál es. Este gráfico se llama reliability diagram.

![El eje horizontal es la probabilidad que dijo el modelo, el vertical es la tasa de acierto real, y una curva que cae por debajo de la diagonal es overconfidence](1.png?w=720)

Si la curva va pegada a la diagonal, el modelo acertó tanto como dijo; cuanto más cae por debajo de la diagonal, menos acertó de lo que dijo.

## ECE

La métrica que mide este desajuste con un solo número es :term[ECE]{key="ece"} (expected calibration error). Se dividen las probabilidades en intervalos, en cada intervalo se calcula la diferencia entre la "probabilidad dicha" y la "tasa de acierto real", y se promedia ponderando por el número de preguntas de cada intervalo. 0 es perfecto. Seguí la definición de [Guo et al. 2017](https://arxiv.org/abs/1706.04599).

El código de abajo transcribe esa fórmula. Compara un modelo que acierta 6 de 10 preguntas cuando dice 0.6 cada vez y cuando dice 0.95 cada vez.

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

Al ejecutarlo sale esto.

```text
0.000
0.350
```

La exactitud es 0.6 en los dos casos, pero con solo cambiar la probabilidad dicha, ECE subió de 0 a 0.35.

ECE mide solo el tamaño del desajuste, no su dirección. La fórmula lleva un valor absoluto, así que si el modelo dice 0.25 cada vez y aun así acierta 6 preguntas, ECE es el mismo 0.35. Para saber si es exceso o falta de confianza, hay que mirar el reliability diagram o restar la exactitud a la confianza media.

## La calibración de GPT-4 empeoró

El caso más conocido de esta escala desajustada en un modelo ajustado con feedback humano es GPT-4. La Figure 8 del [informe técnico de GPT-4](https://arxiv.org/pdf/2303.08774v6#page=12) muestra lado a lado los reliability diagrams de antes y después del ajuste con feedback humano. El ECE del modelo era 0.007 antes del ajuste y 0.074 después, más de diez veces peor. El informe dice en el pie de la figura que el proceso de ajuste dañó mucho la calibración.

Este valor se midió en MMLU, un examen de opción múltiple, con la probabilidad que el modelo asignó a cada una de las opciones A, B, C y D. Es un método distinto al del código de arriba, que mide con la probabilidad de la única respuesta elegida, así que no comparo 0.074 y 0.35 en la misma escala.

La forma del gráfico tampoco es la de un exceso de confianza simple. Los intervalos de probabilidad 0.4 o más quedan por debajo de la diagonal, pero los de entre 0.1 y 0.3 quedan incluso por encima. Es una forma en la que, aunque suba la probabilidad que dice el modelo, la tasa de acierto real casi no la sigue.

## La puntuación que sube RLHF

El método de ajustar un modelo con feedback humano se llama :term[RLHF]{key="rlhf"} (reinforcement learning from human feedback). Se pide a personas que elijan cuál de dos respuestas es mejor, se construye un modelo de puntuación que imita esas elecciones y luego se entrena al modelo de lenguaje para que suba la puntuación de ese modelo. [InstructGPT](https://arxiv.org/abs/2203.02155) usó este método para crear un modelo que sigue instrucciones.

O sea, lo que el modelo empuja hacia arriba es una puntuación que imita la preferencia humana. Para un chatbot es el objetivo correcto. El problema es que la preferencia humana se inclina a evitar un tono inseguro.

[Zhou et al. 2024](https://arxiv.org/abs/2401.06730) mostró, en cuatro conjuntos públicos de datos de preferencias, que la gente elige menos las respuestas que contienen frases como "no estoy seguro, pero probablemente". La diferencia era pequeña pero estadísticamente significativa. Sin embargo, la gente no elegía más las respuestas con frases que enfatizan la confianza.

[Leng et al. 2025](https://arxiv.org/abs/2410.09724) mostró que los modelos de puntuación dan más puntos a las respuestas que expresan mucha confianza, sin importar la calidad real de la respuesta.

Los dos estudios trataron las expresiones de confianza escritas en el texto de la respuesta. La Figure 8 de GPT-4 midió la probabilidad que el modelo asigna a cada token, así que son valores distintos.

La pista más cercana a la causa es [Kadavath et al. 2022](https://arxiv.org/abs/2207.05221), de Anthropic. Cuando aplicaron RLHF a su propio modelo, la calibración empeoró mucho. El artículo dice que no sorprende, porque este tipo de entrenamiento tiende a empujar las predicciones hacia la respuesta que recibe más recompensa.

En el mismo artículo, aplicar la misma temperatura de 2.5 a todas las evaluaciones resolvió casi por completo el problema de calibración en tres de ellas. La temperatura es el valor que decide cuánto se empujan hacia un lado las probabilidades del modelo; si se pone por encima de 1, reparte las probabilidades de forma más uniforme sin cambiar el orden de las respuestas.

Yo leo el resultado de que un solo valor lo resolviera casi todo como señal de que las probabilidades estaban sesgadas hacia un lado en conjunto. Pero el artículo añade que con un entrenamiento más fuerte podría romperse de una forma que no se arregla así.

Es un resultado del modelo de Anthropic, así que no se puede decir directamente que sea la causa en GPT-4. Tampoco hay todavía pruebas que conecten de forma directa la investigación sobre personas que evitan el tono inseguro con el desajuste de las probabilidades de los tokens. OpenAI tampoco escribió una causa en su informe.

## Dos tipos de probabilidad que recibe tu código

Hay dos formas de que el código reciba la confianza de un modelo. Una es pedir a la API las probabilidades por token. Según la [especificación](https://github.com/openai/openai-openapi/blob/506aff0a8099581b50e119b87f8f2692cdad043f/openapi.yaml), Chat Completions de OpenAI devuelve la probabilidad de cada token si pones `logprobs` a `true`. La otra es pedir al modelo que diga su confianza como número junto con la respuesta. Son valores distintos y su calibración también sale distinta.

[Tian et al. 2023](https://arxiv.org/abs/2305.14975) informó que en modelos RLHF como ChatGPT, GPT-4 y Claude, la confianza dicha con palabras estaba en general mejor calibrada que la probabilidad interna del modelo. Eso sí, en este estudio la probabilidad de los modelos cuyos pesos no son públicos no se sacó de las probabilidades de token de la API, sino que se estimó haciendo la misma pregunta 10 veces y tomando la proporción de veces que salía esa respuesta.

En cambio, Leng et al. informó que, comparados con los modelos anteriores a RLHF, los modelos RLHF tienen más exceso de confianza en la confianza dicha con palabras. Los dos estudios compararon pares distintos, así que ambos resultados pueden ser ciertos a la vez.

Y 0.074 es un valor del GPT-4 de 2023 en una parte de MMLU, así que no se puede trasladar tal cual a los modelos que llamas hoy por la API.

## Para cerrar

La calibración trata menos de qué porcentaje aciertas y más de si sabes qué porcentaje vas a acertar, y ECE es un número que mide el tamaño de ese desajuste. En qué dirección se desajusta hay que verlo aparte, con el gráfico o con la diferencia entre la confianza media y la exactitud.

Después de ajustar GPT-4 con feedback humano, su ECE empeoró de 0.007 a 0.074. Hay una explicación según la cual RLHF empuja las predicciones hacia las respuestas con más recompensa, y estudios que muestran que las personas y los modelos de puntuación prefieren respuestas seguras, pero la causa todavía no está confirmada. El resultado también cambia según si el valor que recibe tu código es una probabilidad de token o una confianza dicha con palabras.

Si las probabilidades de Jev, un modelo de decisión que presenta la calibración como objetivo de entrenamiento, son de verdad fiables se trata en [Modelos de decisión, Jev y Kev](/260922).

Antes de fijar en tu código como umbral una probabilidad que devuelve un modelo, te recomiendo medir una vez si esa probabilidad coincide con la tasa de acierto real en tus propios datos.
