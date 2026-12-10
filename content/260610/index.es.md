---
emoji: 🔬
title: 'Cómo funcionan los tokens'
seoTitle: 'Cómo funcionan los tokens LLM: BPE, KV cache y coste de IA'
date: '2026-06-10'
updatedAt: '2026-12-10'
categories: IA Tokens
description: 'Un token de IA no es palabra ni letra. Cómo lo crea BPE, por qué la salida cuesta más, por qué la caché abarata y por qué un contexto largo sale caro.'
keywords: 'cómo funcionan los tokens LLM, BPE, Byte Pair Encoding, tokenizer, token embedding, prefill decode, KV cache, prompt caching, context window, self-attention, coste tokens de entrada y salida, qué es un token de IA'
locale: es
translationOf: '260610'
sourceHash: 414dc678bbcc16a405964bab528e0ef1a2a5d7bd34db2719734696fcd4e81caa
---

Cuando usas IA, pagas por token. Este artículo explica qué es ese token, y por qué la salida cuesta más que la entrada, por qué usar la caché sale más barato y por qué las conversaciones largas salen más caras.

Para ir al grano, estos precios salen de la forma en que el modelo procesa los tokens. La salida es cara porque hay que generarla token a token. La caché es barata porque no se repite un cálculo ya hecho. Las conversaciones largas son caras porque el cálculo en el que los tokens se consultan entre sí crece con el cuadrado del número de tokens.

He escrito varias veces sobre cómo usar herramientas de IA, pero al intentar hablar de cómo reducir costes me di cuenta de que primero tenía que saber cómo se cobran los tokens. Así que ordeno primero esa base.

## La unidad llamada token

**Un token no es una palabra ni una letra.** Es una unidad que agrupa combinaciones de caracteres que aparecían juntas con frecuencia en los datos de entrenamiento. Por eso, una palabra puede convertirse en un solo token y otra puede partirse en varios.

El método que crea estas agrupaciones es BPE (Byte Pair Encoding). Casi todos los LLM actuales lo usan. Empezó como una técnica de [compresión de datos](/240706) que Philip Gage propuso en 1994, y el equipo de Sennrich en la Universidad de Edimburgo la llevó a los modelos de traducción. El motivo es que permite representar incluso palabras que no están en el vocabulario dividiéndolas en trozos pequeños.

El proceso con el que BPE crea las agrupaciones es sencillo.

1. Al principio, cada carácter es un token
2. Busca los dos tokens que aparecen juntos con más frecuencia en los datos de entrenamiento
3. Une esos dos en un token nuevo
4. Repite los pasos 2 y 3 hasta llegar al número fijado

Así, combinaciones frecuentes como "th", "the" y "tion" van convirtiéndose poco a poco en un solo token.

![BPE uniendo una y otra vez los pares de caracteres que aparecen juntos con frecuencia para ampliar su conjunto de tokens](2.webp?w=500)

La familia GPT aplica BPE a bytes en lugar de a caracteres. Cualquier carácter en un ordenador se puede expresar en bytes, así que incluso caracteres que nunca ha visto, como emojis o caracteres chinos, se pueden convertir en tokens.

## El mismo texto, distinto número de tokens

Cómo se agrupan los tokens cambia de un tokenizer a otro. Un tokenizer es la herramienta que divide el texto en tokens. Por eso, la misma frase puede tener un número de tokens distinto según el tokenizer.

![Comparación del número de tokens al dividir el mismo texto con o200k_base y cl100k_base. En idiomas distintos del inglés, o200k_base genera menos tokens](3.png)

Según [el material que OpenAI publicó junto con GPT-4o](https://openai.com/index/hello-gpt-4o/), el nuevo tokenizer no se diferencia mucho del anterior en inglés, pero en frases en coreano usa unas 1,7 veces menos tokens. Para los usuarios de coreano, el cambio de tokenizer tiene un efecto mayor.

También puede pasar lo contrario. Anthropic empezó a usar un nuevo tokenizer con Opus 4.7 y escribió en su documentación de precios que el mismo texto puede facturarse como hasta un 35% más de tokens que antes. Aunque el precio por token sea el mismo, si aumenta el número de tokens, aumenta la factura. Por eso, al comparar modelos hay que mirar a la vez el precio por token y el número de tokens previsto.

## Cómo entran los tokens en el modelo

El modelo no puede manejar caracteres directamente; solo calcula con números. Por eso, los tokens se convierten en un conjunto de números antes de entrar en el modelo.

1. El tokenizer divide el texto en tokens
2. Cada token recibe su propio número en el vocabulario (el token ID)
3. Con ese número se saca una fila de una tabla enorme. Esa fila es el conjunto de números que contiene el significado del token (el vector de embedding)
4. A eso se le suma información de posición que indica qué lugar ocupa el token

El paso 4 hace falta porque, si no se hace nada, el modelo no conoce el orden. Vería igual "yo te quiero" y "te yo quiero".

![Estructura que saca una fila de la tabla de embeddings con un token ID y la convierte en un vector](4.png)

El número de tokens que aparece en la factura es el valor del primer paso de este proceso: cuántos tokens salieron al dividir el texto.

## Por qué la salida es más cara

En las tablas de precios, los tokens de salida cuestan varias veces más que los de entrada. En Anthropic, la salida cuesta 5 veces la entrada en todos los modelos. Son los mismos tokens, pero el precio cambia porque el modelo procesa la entrada y la salida de forma distinta.

La entrada se procesa de una vez. Da igual que el prompt tenga mil tokens o diez mil: la GPU los calcula al mismo tiempo. Esta etapa se llama prefill.

La salida se genera token a token. Cuando el modelo genera un token, lo añade al final de la entrada para generar el siguiente, y repite hasta terminar la respuesta. Esta etapa se llama decode.

Decode es ineficiente porque, cada vez que genera un token, tiene que volver a leer el modelo entero desde la memoria. Según [el análisis de Databricks](https://www.databricks.com/blog/llm-inference-performance-engineering-best-practices), en ese momento a la GPU le sobra capacidad de cálculo, pero se queda esperando a que lleguen los datos desde la memoria. En la práctica, mantiene ocupada una GPU cara durante más tiempo.

Seguramente en el precio también influyen motivos comerciales, pero técnicamente esta diferencia es lo que explica que la salida sea cara. Por eso, recibir salidas más cortas reduce la etapa más cara.

## KV cache y prompt caching

Prompt caching es una función que guarda la parte inicial que envías igual cada vez y la reutiliza a bajo coste en la siguiente llamada. Según [la documentación de Anthropic](https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching), la entrada leída de la caché cuesta solo el 10% del precio normal. La primera vez que se guarda se paga un poco más. La razón de que se pueda hacer un descuento tan grande está en una estructura interna del modelo llamada KV cache.

El modelo calcula cuánto debe consultar cada token a los demás, y para eso crea dos valores intermedios por token (Key y Value). Para generar un token nuevo necesita estos valores de todos los tokens anteriores. Si los recalculara desde cero cada vez, repetiría el mismo cálculo sin fin.

![Estructura de funcionamiento del KV cache en un Transformer](1.webp)

El KV cache guarda las Key y Value ya calculadas y las vuelve a sacar para reutilizarlas. Se creó originalmente para acelerar decode mientras se genera una sola respuesta.

Prompt caching usa estos valores guardados también entre una llamada y otra. Conserva entre unos minutos y una hora las Key y Value de una parte inicial que es igual cada vez, como el system prompt o las definiciones de herramientas, y si la siguiente llamada empieza con esa misma parte, se salta el cálculo. No es que se haga un descuento sobre el precio del token; es que desaparece el trabajo de calcular ese token.

Por esta estructura, la caché solo funciona si la parte inicial no cambia ni un carácter. La Key y la Value de cada token dependen de los tokens anteriores, así que, si cambia una sola cosa al principio, cambian todos los valores que vienen detrás. Basta con poner al principio del prompt una línea con la hora, que cambia cada vez, para que toda la caché posterior deje de servir.

La caché de Anthropic se lee en el orden definiciones de herramientas, system prompt, conversación. Por eso, para mantener la caché hay que poner delante lo que no cambia y detrás lo que cambia cada vez. También conviene saber que un prompt demasiado corto no se guarda aunque se configure la caché.

## Ventana de contexto

Hay un límite de tokens que el modelo puede recibir de una vez. Ese límite se llama ventana de contexto. Existe porque el cálculo en el que los tokens se consultan entre sí crece con el cuadrado del número de tokens.

El modelo hace que cada token consulte una vez a todos los demás. Con n tokens, hay n × n parejas. Si los tokens se duplican, este cálculo se multiplica por 4. No todos los cálculos del modelo son así; lo es la parte en la que los tokens se consultan entre sí.

![Estructura en la que cada token consulta a todos los demás y se forman n × n casillas](5.png)

[La estimación de HuggingFace](https://huggingface.co/docs/transformers/en/llm_tutorial_optimization) muestra lo empinado que es. Sin optimizar, guardar este cálculo requiere unos 50MB con mil tokens, pero cerca de 1TB con 100.000. El KV cache que vimos antes también ocupa memoria en proporción al número de tokens.

Por eso, si arrastras una conversación larga tal cual, aumentan los tokens que envías y el cálculo también crece rápido. Además, cuanto más largo es el contexto, peor maneja el modelo la información con precisión. Mantener el contexto ligero beneficia tanto al coste como a la precisión.

## Conclusión

El token es una unidad que BPE crea agrupando combinaciones de caracteres frecuentes, y entra en el modelo convertido en un conjunto de números. La entrada se procesa de una vez, pero la salida se genera token a token, por eso es más cara. La caché es barata porque no se recalculan las Key y Value ya calculadas, y de ahí sale también la condición de que la parte inicial sea idéntica. Las conversaciones largas son caras porque el cálculo en el que los tokens se consultan entre sí crece con el cuadrado del número de tokens.

Si conoces estos principios, ves de dónde salen los consejos de ahorro: recibir salidas cortas, poner delante el contenido que no cambia y mantener el contexto ligero. Lo que pasó al aplicar y medir esos consejos lo conté en [Cómo ahorrar tokens de IA](/260611).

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
