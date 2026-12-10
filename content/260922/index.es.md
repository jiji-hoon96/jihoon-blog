---
emoji: 🎲
title: 'Modelos de decisión, Jev y Kev'
seoTitle: 'Jev a prueba: umbrales de confidence y calibración con Kev'
date: '2026-09-22'
updatedAt: '2026-12-10'
categories: IA Calibración
description: '¿Puedes fiarte de las probabilidades de Jev para poner un umbral en tu código? Confidence se calcula, la calibración varió y medí con Kev en mis datos.'
keywords: 'Jev, TypeSafe AI, modelo System One, RLCD, calibración de modelos, ECE, umbral de confidence, modelo de decisión, Kev código abierto, casos de uso de Jev'
locale: es
translationOf: '260922'
sourceHash: 5c4afcfc9203846b336fdd39cd677c02789034e3ae3efec4ebe0d1cabb13a139
---

Jev, que TypeSafe AI publicó el 15 de septiembre de 2026, es un modelo que devuelve una probabilidad para cada opción en lugar de una frase. Este artículo es mi registro de comprobar si puedes fiarte de esas probabilidades lo bastante como para poner en tu código una línea del tipo "si supera este valor, se procesa sin revisión humana".

Para empezar por la conclusión: no debes fiarte de esas probabilidades tal cual; tienes que medirlas de nuevo con tus propios datos. La `confidence` que devuelve Jev es un valor que se obtiene aplicando una fórmula a las probabilidades, y lo honestas que son las propias probabilidades también varió mucho según los datos. Cuando ejecuté un modelo de reproducción con mis datos, casi no había decisiones de las que pudiera fiarme para procesarlas automáticamente.

## Lo que devuelve Jev

Jev no escribe frases. Defines de antemano la forma de la respuesta, y elige entre esas opciones y devuelve probabilidades junto con su elección. TypeSafe lo llama System One Model; en este artículo lo llamo modelo de decisión. Hay tres tipos de pregunta.

| Tipo | Qué pregunta | Qué devuelve |
|---|---|---|
| `choice` | Cuál de estas es | Elección, `probabilities`, `confidence` |
| `score` | Qué nivel tiene | Puntuación, `legend`, `probabilities`, `confidence` |
| `noul` | Es verdad | Una probabilidad entre 0 y 1 |

No tiene un paso que escriba una frase token a token, así que es rápido y barato. Lee la entrada una vez y saca las probabilidades enseguida, así que no hay tarifa de salida; solo la entrada cuesta $0.042 por millón de tokens. También hay un [análisis externo](https://archerhume.com/posts/jevs-architecture-unmasked/) que dice que una pregunta con 200 opciones responde igual de rápido que una con 2.

El fundador, Diogo Almeida, es uno de los autores del [artículo de InstructGPT](https://arxiv.org/abs/2203.02155). Pregunta por qué, si los modelos llevan años siendo excelentes conversando, no aparece la automatización por ningún lado. Lo que quiere decir es que un chatbot que una persona usa mientras lo mira y una decisión que corre en un servidor sin que nadie mire son trabajos distintos. Jev apunta al segundo.

TypeSafe llama RLCD a este método de entrenar con el objetivo de tomar decisiones calibradas, pero a 23 de septiembre de 2026 no había publicado ningún artículo ni informe técnico.

## Una línea trazada sobre probabilidades

El primer uso que me llamó la atención fue la automatización de navegadores. Browserbase abrió un [PR](https://github.com/browserbase/stagehand/pull/2953) que conecta Jev a `act()` de Stagehand, su herramienta de automatización de navegadores. Envía el :term[árbol de accesibilidad]{key="accessibility-tree"}, la lista de elementos de la página, y pregunta "¿qué elemento hay que pulsar a continuación?".

En 40 tareas, la mediana del tiempo de `act()` bajó de 1.97 segundos a 0.46 segundos, y de 147 acciones solo 4 se pasaron a un LLM. Cuando escribí este artículo en septiembre de 2026, el PR todavía no se había fusionado.

![El act() de Stagehand pregunta a Jev por los elementos candidatos y, si la probabilidad es baja, pasa a un LLM](1.png?w=720)

Este PR pone el criterio para aceptar la respuesta de Jev en [una probabilidad de 0.7](https://www.browserbase.com/blog/what-is-jev), y lo que no lo supera se pasa a un LLM. De ahí salió la pregunta de este artículo. **¿Puedes fiarte de la probabilidad que devuelve un modelo y trazar un umbral en tu código?**

Cuando puedes fiarte de las probabilidades, se dice que la :term[calibración]{key="calibration"} es correcta. Si juntas las respuestas a las que el modelo dio 0.9 y de verdad aciertan nueve de cada diez, está calibrado. La métrica que mide el desajuste es :term[ECE]{key="ece"}, y 0 es perfecto. Hay una explicación más detallada en [Calibración y exceso de confianza en los LLM](/260917).

Pero con que las probabilidades sean honestas no basta para trazar un umbral. Un modelo que dice 0.6 para cualquier entrada tiene un ECE de 0 si de verdad acierta el 60%, pero traces la línea donde la traces, no separa nada. Por eso este artículo mira, junto con ECE, "la proporción que se puede procesar automáticamente manteniendo el error por debajo del 5%". Se aceptan respuestas empezando por la de mayor confianza, y es la proporción aceptada justo antes de que el error de las respuestas aceptadas supere el 5%.

Con los benchmarks ajenos era difícil juzgar, así que también lo comprobé con mis datos. Este blog tiene una comprobación que bloquea las transliteraciones al coreano de palabras inglesas, a la que en este artículo llamo la puerta. Es la regla que cambia `피커` por `picker`.

Las expresiones regulares solo atrapan las palabras seguras, y las transliteraciones que deben quedarse como están, como `멀티스레드` (multihilo) o `콜 스택` (call stack), las juzgo a mano cada vez. Solo hay dos respuestas, "volver al inglés" y "dejar como está", y hay que decidirlo dentro del build sin revisión humana. En eso es igual que la decisión de Stagehand.

## La fórmula de confidence

Una respuesta de Jev trae las probabilidades en dos formas. `probabilities` es la probabilidad asignada a cada opción, y `confidence` es un único número entre 0 y 1. Al trazar un umbral, lo primero a lo que se echa mano es `confidence`, pero ese valor no sale del modelo: es una fórmula aplicada a `probabilities`.

![Figura que muestra que el modelo produce probabilities y que confidence es un valor calculado a partir de esa distribución](3.png?w=720)

Esta es la fórmula de `choice` en [system-one-adapter-python](https://github.com/typesafe-ai/system-one-adapter-python), publicado por TypeSafe.

```python
def choice_confidence(probs: list[float]) -> float:
    """Scale peak choice probability from uniform to certainty."""
    if len(probs) == 1:
        return 1.0

    normalized_probs = _normalize(probs)
    uniform_probability = 1.0 / len(normalized_probs)
    return (max(normalized_probs) - uniform_probability) / (1.0 - uniform_probability)
```

Toma la probabilidad más alta, le resta "la probabilidad cuando no sabes nada" (1/K si hay K opciones) y estira el resultado al rango entre 0 y 1. Con tres opciones y una probabilidad máxima de 0.8, `confidence` sale 0.7.

![Figura que crea la escala de confidence llevando 1/K a 0 en la escala de la probabilidad más alta](4.png?w=720)

Este repositorio no es el servidor real de Jev, sino una implementación que imita la misma API con un LLM. Aun así, la [documentación de TypeSafe](https://docs.typesafe.ai/confidence) describe `confidence` como un estadístico calculado a partir de la distribución de probabilidades, y las respuestas reales de la API también cuadraban con esta fórmula. Un [repositorio](https://github.com/SamuelSacco/jev-exploration) que registró respuestas reales muestra una respuesta en la que la mayor de dos opciones era 0.52 y `confidence` llegó como 0.04. Metido en la fórmula da `(0.52 − 0.5) / (1 − 0.5) = 0.04`.

El problema es que este valor se lee como una probabilidad calibrada. El [anuncio](https://typesafe.ai/blog/introducing-system-one-models-and-jev) de TypeSafe dice "Calibrated: higher confidence means higher accuracy", pero la afirmación de calibración va ligada a `probabilities`. En una [medición independiente](https://github.com/scienthoon/jev-ood-calibration) que leyó `confidence` como probabilidad de acertar y midió ECE, los tres conjuntos de datos salieron peor que con `probabilities`.

Si el número de opciones cambia de una pregunta a otra, el problema crece. El mismo 0.8 se convierte en 0.6 con dos opciones y en 0.75 con cinco. Si usas un único umbral donde se mezclan cantidades de opciones, el criterio real acaba siendo distinto en cada pregunta.

Al revés, si el número de opciones es siempre el mismo, `confidence` solo es la probabilidad más alta estirada, así que el orden de las respuestas no cambia. En ese caso basta con convertir el umbral.

## Una calibración distinta en cada dataset

La calibración de `probabilities` cambió casi diez veces según los datos. El repositorio de [Kev](https://github.com/jaredpalmer/kev), una reproducción de Jev hecha por Jared Palmer, tiene registros medidos llamando al Jev real. Siete conjuntos de datos, 5,743 casos en total.

El ECE fue 0.011 en el mejor conjunto y 0.105 en el peor. El mismo modelo; solo cambiaron los datos.

El porqué se ve al poner lado a lado la confianza media y la exactitud. Dejando fuera el conjunto con mayor exactitud, la confianza media se agrupaba entre 0.851 y 0.906. En esos mismos seis conjuntos, la exactitud se movió el doble de amplio, de 0.753 a 0.857. El modelo estaba más o menos igual de seguro tanto si los datos eran difíciles como si eran fáciles, y esa diferencia se convirtió directamente en ECE.

![Gráfico en el que, en 7 conjuntos de evaluación, la confianza media apenas cambia y solo se mueve la exactitud](5.png?w=720)

De hecho, en los siete conjuntos, el ECE era casi igual a la confianza media menos la exactitud. Eso significa que el desajuste iba casi todo en una sola dirección: exceso de confianza.

Otros benchmarks se parecen. En una [medición](https://github.com/anisselbd/jev-phishing-bench) con 2,000 correos de phishing, la exactitud de Jev fue del 62.6%, y la de Claude Haiku 4.5, puesto como comparación, del 81.3%. El ECE también fue peor en Jev, 0.154 frente a 0.097 de Haiku. Un modelo que presenta la calibración como objetivo de entrenamiento perdió también en calibración.

La proporción que se puede procesar automáticamente con un error dentro del 5% también se repartió según los datos, de 0.486 a 1.000. Y es el valor que sale al elegir el mejor umbral dentro de la muestra, así que no garantiza que el error siga dentro del 5% después de desplegar. No hay que citar ninguno de estos números como si fuera la ficha de rendimiento del modelo.

## El experimento de transliteración

Al ejecutar un modelo de reproducción con mi puerta de transliteración, casi no había decisiones que pudiera procesar automáticamente con un error dentro del 5%.

En lugar de Jev, ejecuté Kev-9B en mi propio ordenador. Es un modelo de reproducción con un entrenamiento adicional ligero sobre Qwen3.5-9B-Base, publicado con Apache-2.0. Así que los números de abajo no son los de Jev.

Kev se entrenó con tareas en inglés, y queda por detrás de Jev incluso en tareas en inglés. Jev también dice que [el inglés es su principal idioma de entrenamiento](https://docs.typesafe.ai/models).

Saqué las frases de evaluación de 18 artículos de mi blog. La respuesta correcta se decidió según qué grafía usa este blog de forma constante para esa palabra. Dividí las frases en dos grupos.

- **Palabras de la puerta**: 24 palabras que las expresiones regulares ya conocen, 102 frases. 23 frases que hay que revertir, hechas convirtiendo en transliteración palabras como `picker`, y 79 frases que hay que dejar, donde `리렌더링` (rerenderizado) o `콜 스택` aparecen tal como se usan de verdad
- **Palabras fuera de la puerta**: 13 palabras que las expresiones regulares no conocen, 60 frases. 30 frases que hay que revertir, hechas transliterando `loader` y `mutation`, y 30 frases que hay que dejar, donde `리듀서` (reducer) o `스냅샷` (snapshot) aparecen tal como se usan de verdad

![Figura que divide las palabras de la puerta y las de fuera en frases que hay que revertir y frases que hay que dejar](6.png?w=720)

El modelo respondió "hay que revertir" en las 162 frases. Acertó todas las frases que había que revertir y falló todas las que había que dejar. Así que la exactitud de 0.500 en las palabras fuera de la puerta es un número que sale de que las frases estaban mitad y mitad, más que de la habilidad del modelo.

En las palabras de la puerta sacó 0.225, menos que el 0.775 que se obtiene marcando siempre la respuesta más frecuente sin leer la frase. La puerta actual de expresiones regulares acierta todas estas.

Y aun así el modelo estaba seguro. En las palabras de la puerta, el 49% de sus respuestas tenían confianza de 0.9 o más, y de esas respuestas la proporción realmente acertada fue 0.240.

La proporción que podía procesar automáticamente con un error dentro del 5% fue 0.010 en las palabras de la puerta y 0 en las de fuera. **En las palabras fuera de la puerta, por mucho que subieras el umbral, no había ni una sola decisión que se pudiera procesar automáticamente con un error dentro del 5%.**

También comprobé si el modelo no estaría diciendo "sí" a cualquier cosa. Sobre la misma frase en coreano, preguntar "¿Está esta frase escrita en inglés?" dio 0.02, y preguntar "¿Está esta frase escrita en coreano?" dio 0.98. El modelo lee coreano y también dice "no". Aun así, queda la posibilidad de que la propia redacción de la pregunta de la puerta fuera mala.

Al hacer la misma decisión como `noul` y como `choice`, la conclusión se dividía en entre el 14% y el 17% de las frases. Las dos preguntas se calculan por separado, sin verse entre sí. Por eso no hay que tomar un umbral ajustado para un tipo de pregunta y usarlo con otro.

## Qué pasó al meter la regla en state

Aunque le di también la regla, la exactitud en las palabras fuera de la puerta siguió igual.

La documentación de TypeSafe recomienda añadir material de referencia a la entrada (`state`) en lugar de reentrenar el modelo. Así que añadí el párrafo de la regla de transliteración de `write-post.md` y lo ejecuté otra vez. Con la entrada más larga, el tiempo de respuesta se multiplicó por 2.4.

En las palabras fuera de la puerta, la exactitud se quedó en 0.500. Antes acertaba las 30 frases que había que revertir y fallaba todas las que había que dejar; esta vez acertó 8 frases que había que revertir y 22 que había que dejar. El número de aciertos es el mismo, 30. Por palabra, incluso bajó de 7 de 13 a 5.

![Figura que compara el número de frases acertadas antes y después de añadir la regla. Las dos son 30](7.png?w=720)

En las palabras de la puerta, la exactitud subió de 0.225 a 0.676, pero no se puede decir que mejorara su habilidad. El párrafo de la regla que añadí nombra esas palabras, así que en la práctica le dio las respuestas.

Además, el modelo no aprendió a distinguir: solo cambió sus respuestas hacia "casi siempre dejar". Hay 79 frases que dejar, así que con inclinarse hacia ese lado ya sube la puntuación. De las 23 frases que había que revertir, solo acertó 1.

No era que el modelo no leyera las frases. Al darle la regla, las probabilidades se dispersaron de frase en frase para la misma palabra. Lee, pero no distingue.

Este resultado también sacude la interpretación anterior. Si una sola frase en la entrada puede dar la vuelta a todas las respuestas, el "revertir todo" inicial también pudo deberse a la redacción de la pregunta y no al límite del modelo. No pude descartar esta posibilidad.

## Donde los modelos de decisión funcionan bien

Mi experimento falló, pero los benchmarks públicos muestran que hay sitios donde los modelos de decisión funcionan bien. Sitios donde no hay etiquetas y llegan datos que nunca se han visto.

En una [medición de spam](https://github.com/bitnovus/jev-spam-eval), en correos parecidos a los datos de entrenamiento Jev sacó un 98.3% y un clasificador entrenado con frecuencias de palabras (regresión TF-IDF) un 98.4%, un empate. Pero en tipos de correo que el clasificador no había visto al entrenar, fue Jev 98.6% frente a 73.0% del clasificador, una gran diferencia. En cambio, en la medición de phishing de antes, Jev perdió incluso contra el 91.6% que sacó una sola regla basada en una lista de direcciones de enlaces.

Si puedes reunir etiquetas, entrenar un clasificador pequeño es más barato, más rápido y más preciso. Que la expresión regular ganara en las palabras de mi puerta es el mismo caso. Los modelos de decisión encajan donde las situaciones son nuevas cada vez y no se pueden reunir etiquetas, pero hay que decidir enseguida.

Creo que esto también explica por qué falló mi decisión de transliteración. Esa decisión necesita un conocimiento concreto de qué palabras se han asentado en los textos técnicos en coreano, y un modelo de reproducción de 9B entrenado con tareas en inglés no lo tiene. Por eso tampoco funcionó darle la regla por escrito.

Armin Ronacher dijo en un [artículo de TechCrunch](https://techcrunch.com/2026/09/18/a-new-kind-of-ai-model-from-a-chatgpt-inventor-is-thrilling-developers/) que este modelo le pasa un poco el problema de las alucinaciones al usuario. La documentación de TypeSafe también dice que la calibración solo se cumple cuando se juntan muchas respuestas, y que no garantiza que cada respuesta individual sea correcta.

[jevable.com](https://jevable.com/), que recopila proyectos hechos con Jev, tenía 194 a 23 de septiembre de 2026. Abundan la clasificación y el enrutamiento, la elección de acciones como el control de navegadores o los juegos, y las interfaces que muestran probabilidades a las personas. Pero mientras 30 mencionan el coste en su descripción y 53 la velocidad, solo 7 mencionan la exactitud o una referencia de comparación. Las descripciones solo recogen el comienzo de cada publicación original, así que las cifras reales pueden ser mayores, pero la diferencia sigue siendo grande. Que es rápido y barato se sabe el primer día, pero si acierta hay que medirlo.

Uno de esos 7, `jevcal`, es una herramienta que recibe tus datos y una exactitud objetivo y devuelve un umbral y una tasa de procesamiento automático. Convierte en herramienta el procedimiento de la sección siguiente.

## Cómo trazar el umbral

**No leas como una especificación las probabilidades que devuelve un modelo; mídelas con tus propios datos y traza el umbral.** El procedimiento es este.

1. Reúne unos cien casos etiquetados
2. Haz una tabla con la proporción realmente acertada en cada intervalo de probabilidad
3. Baja el umbral desde arriba y mira la tasa de error de las respuestas que quedan por encima
4. Decide el error que vas a permitir y elige el umbral más bajo que lo respete. La proporción por encima es la que puedes procesar automáticamente

Si las probabilidades se desvían de forma uniforme en una dirección, un solo valor de temperatura que reparta las probabilidades puede corregir casi todo. Kev también lo hizo así y bajó el ECE de 0.106 a 0.042. Pero ajustar la temperatura requiere etiquetas de esos datos, y la temperatura no puede cambiar el orden de las respuestas, así que la tasa de procesamiento automático no sube en la misma medida. Por eso, en la práctica, la proporción que se puede procesar automáticamente con un error dentro del 5% es más útil que ECE.

Si hubiera puesto en el código tal cual el 0.9 que la documentación usa en su ejemplo, mi puerta habría corregido mal 38 casos sin dar un solo error. Porque, entre las respuestas con confianza de 0.9 o más, la proporción realmente acertada fue 0.240. La documentación de TypeSafe también dice, justo debajo de ese ejemplo, que lo pruebes con tus propios datos.

Kev está publicado con Apache-2.0 y funciona en un portátil. Aunque no tengas clave de Jev, puedes empezar a medir hoy mismo.

Me gustaría que contaras cuántas llamadas del servicio que mantienes hoy le preguntan a un modelo grande solo sí o no. Antes de pasar esas llamadas a un modelo de decisión, te recomiendo medir primero dónde debería estar el umbral que tendrás que trazar después del cambio. Medir primero es lo que me permitió decidir no cambiar mi puerta. Cuando consiga una clave de Jev, volveré a ejecutar los mismos datos y, si la conclusión cambia, también lo escribiré.

:::ref
- [repo] [themsquared/jev-benchmark, evaluación del riesgo de llamadas a herramientas](https://github.com/themsquared/jev-benchmark)
:::
