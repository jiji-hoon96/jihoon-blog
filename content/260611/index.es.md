---
emoji: 💸
title: 'Cómo ahorrar tokens de IA'
seoTitle: 'Cómo ahorrar tokens de IA: reduce el coste de Claude Code'
date: '2026-06-11'
updatedAt: '2026-12-10'
categories: IA Tokens
description: 'De dónde sale el coste en tokens al programar con IA y cómo bajarlo. Medí que las MCP encarecen unas 12 veces una llamada; también caché y Batch API.'
keywords: 'ahorrar tokens de IA, costo de Claude Code, reducir coste de tokens, prompt caching, context engineering, subagent, tokens MCP, Cursor Composer, model routing, context rot'
locale: es
translationOf: '260611'
sourceHash: 15fa12b0b7c921c3334ef0a0d324506c07c6801dca465f5708a2bc08733f783a
---

Cuando usas herramientas de IA para programar, el coste en tokens se acumula más rápido de lo que esperas. Este artículo explica de dónde sale ese coste y con qué métodos se puede reducir. En algunos casos hice yo mismo las llamadas y medí el número de tokens.

Para ir al grano, los métodos de ahorro se agrupan en tres. Para el mismo trabajo, envía menos. Para la misma entrada, envíala más barata. Para la misma respuesta, encárgala a un modelo más barato. Los métodos de abajo solo se diferencian en cuál de estos tres reducen.

Durante los primeros meses yo tampoco me fijaba en el coste: cuando me faltaban tokens, pagaba y me pasaba a una suscripción más cara. Hasta que llegó el momento en que, para una persona, lo que paga cada mes y, para una empresa, el coste total pasan a ser una carga. Así que decidí mirar aparte el lado del coste.

## De dónde sale el coste en tokens

El modelo no tiene memoria. Por eso, en cada llamada se vuelven a enviar el system prompt, las definiciones de herramientas y toda la conversación hasta ese momento. Todo lo que se envía así se convierte en tokens de entrada, y la respuesta que genera el modelo se convierte en tokens de salida. Ahí empieza el coste.

La respuesta del SDK de Anthropic muestra el número de tokens dividido en cuatro campos.

![El objeto usage de una respuesta del SDK de Anthropic. Los tokens de entrada, escritura en caché, lectura de caché y salida aparecen por separado](1.png)

- `input_tokens`: la parte de la entrada enviada que no se leyó de la caché
- `output_tokens`: la respuesta que generó el modelo
- `cache_creation_input_tokens`: los tokens que se guardaron en la caché por primera vez en esta llamada
- `cache_read_input_tokens`: los tokens que se volvieron a leer de la caché guardada

Los cuatro campos tienen precios distintos. El más caro es la salida, y el más barato es la entrada leída de la caché.

En Anthropic, leer de la caché cuesta solo el 10% del precio normal de entrada. La primera vez que se guarda se paga 1,25 veces. Pagas un poco más una vez y a partir de ahí ahorras el 90%.

### Cuándo se mantiene la caché

La caché solo se usa cuando la parte inicial del prompt es idéntica a la de la llamada anterior. Si al principio cambia aunque sea un carácter, todo lo que viene detrás se calcula de nuevo. Anthropic lee la caché en el orden definiciones de herramientas, system prompt, conversación, así que basta con que cambie una sola definición de herramienta para que toda la caché posterior quede invalidada.

![La caché de prompt tiene que coincidir en orden desde el principio, y cuando cambia algo delante, la caché posterior queda invalidada](2.webp)

Por eso hay que poner delante lo que no cambia y detrás lo que cambia cada vez. Basta con poner al principio del prompt una línea con la hora actual para que la caché se rompa cada vez. Por qué existe esta condición lo expliqué en [Cómo funcionan los tokens](/260610).

En una conversación la entrada cambia en cada turno, así que parece que la caché se rompería cada vez, pero no es así. La conversación deja intacto lo anterior y solo añade la pregunta nueva al final. Si se compara desde el principio con la entrada anterior, la primera diferencia siempre está al final del todo. Herramientas como Claude Code están hechas para funcionar así, de modo que el usuario no tiene que configurar nada.

### Precios por modelo

Si juntas las tablas de precios de Anthropic, OpenAI y Google, en las tres la salida cuesta entre 5 y 6 veces más que la entrada. Incluso dentro de la misma gama, los precios entre modelos varían entre 3 y 6 veces.

**Por eso, la línea principal del ahorro es recibir salidas cortas, usar un modelo más barato cuando da la misma respuesta y poner en caché la entrada que no cambia.** Estas tres cosas vuelven a aparecer una a una en los métodos de ahorro de abajo.

### Diferencias entre tokenizers

Un tokenizer es la herramienta que divide el texto en tokens. Con un tokenizer distinto, la misma frase tiene un número de tokens distinto.

Dividí las mismas frases con el tokenizer anterior de OpenAI (cl100k_base) y con el nuevo (o200k_base). En las frases en inglés, los dos dieron lo mismo. En las frases en coreano, el tokenizer anterior usó entre un 31 y un 43% más de tokens.

![Comparación del número de tokens de frases en coreano y en inglés según el tokenizer](3.png?w=720)

Esto pasa porque el tokenizer anterior desmenuza el coreano, mientras que el nuevo agrupa en un solo token fragmentos de uso frecuente como "개발" y "입니다". Si trabajas en coreano, aunque el precio por token sea el mismo, la factura puede variar bastante por culpa del tokenizer.

## Patrones que desperdician tokens

Las formas en que yo y los desarrolladores a mi alrededor desperdiciamos tokens se resumen en unas pocas.

### Demasiadas herramientas MCP

[MCP](/260524) es un protocolo que conecta agentes con sistemas externos. Una vez que conectas un servidor MCP, rara vez lo quitas. Pero la descripción y el modo de uso de las herramientas conectadas viajan en la entrada en cada llamada. También las que no usas.

Medí cuánta diferencia supone. Envié la misma pregunta sin ninguna MCP y con las 27 herramientas MCP que uso normalmente conectadas. En los dos casos, el modelo no usó ninguna herramienta.

![Resultado de enviar la misma pregunta sin MCP y con 27 herramientas MCP conectadas. Los tokens de entrada pasaron de 41 a 10.335](6.png)

Los tokens de entrada pasaron de 41 a unos 10.000, y el coste de una llamada se multiplicó por unas 12. El contenido de la respuesta fue el mismo. Sin usar ninguna herramienta, solo por tenerlas conectadas pagas eso cada vez.

Por este problema, Claude Code activa MCP Tool Search por defecto. Al principio solo envía los nombres de las herramientas y la descripción del servidor, y el modo de uso detallado de una herramienta lo envía cuando esa herramienta se usa de verdad. Desde esta medición, yo también desconecto los servidores MCP que no uso.

### Contexto demasiado largo

Si arrastras una conversación larga tal cual, aumentan los tokens y baja la precisión de las respuestas.

![Primera página del artículo "Lost in the Middle". Muestra una curva en U en la que la precisión es más baja cuando el documento con la respuesta está en el medio](4.jpg)

El equipo de Liu en Stanford mostró en el artículo "Lost in the Middle" que los modelos encuentran bien la información importante cuando está al principio o al final, pero no tanto cuando está en el medio.

![Gráfico en el que la precisión de los modelos de Claude, Qwen, OpenAI y Gemini baja en todos los casos a medida que la entrada se alarga](5.png)

[El equipo de investigación de Chroma](https://research.trychroma.com/context-rot) llama a este fenómeno context rot. Dieron la misma tarea a 18 modelos y fueron alargando la entrada, y la precisión de todos los modelos bajó. Gastas más tokens y obtienes peores respuestas. Por eso, mantener el contexto ligero protege a la vez el coste y la precisión.

### Abuso de subagentes y herramientas

Un subagente es un agente que, cuando le encargas una tarea, abre una conversación nueva aparte para resolverla. Como empieza de cero, vuelve a cargar desde el principio el system prompt y las definiciones de herramientas. Si le encargas algo ligero, como un comando de shell corto, este coste de arranque es mayor que el trabajo.

Según [el informe de Anthropic](https://www.anthropic.com/engineering/multi-agent-research-system), comparado con un chat normal, un agente usa unas 4 veces más tokens, y varios agentes juntos, unas 15 veces. Solo vale la pena delegar cuando la respuesta mejora en esa medida.

Con las herramientas pasa algo parecido. Tenerlas todas activadas por si acaso parece seguro, pero cuando lo medí no fue así. Hice las mismas preguntas sobre el código del reconciler de React y medí precisión y coste en tres configuraciones.

- Sin herramientas
- Con una sola herramienta de búsqueda de código (CodeGraph, Serena, ripgrep y grep, una cada vez)
- Con las cuatro herramientas conectadas a la vez

![Comparación de precisión y tokens por combinación de herramientas de búsqueda de código](9.png?w=500)

Aquí, el recall indica cuántas de las respuestas que había que encontrar no se pasaron por alto.

- **Sin herramientas**: recall de 0,31; se le escaparon muchas respuestas
- **Solo Serena**: recall de 1,00 con un coste de $0.38; la más eficiente
- **Las cuatro herramientas**: el recall bajó incluso a 0,89 y el coste subió a $0.47

Con las cuatro herramientas conectadas, el modelo se volcó en una de ellas y heredó tal cual sus puntos débiles. **Elegir la herramienta que encaja con la tarea es más barato y más preciso que tenerlas todas activadas.**

## Métodos de ahorro comprobados

Cada método de ahorro reduce un sitio distinto. Hay métodos que reducen cuánto envías, métodos que envían la misma entrada más barata y métodos que encargan el mismo trabajo a un modelo más barato.

### Prompt caching

Es el método que da resultado más rápido. Si juntas delante las partes que son iguales cada vez (definiciones de herramientas, código, documentos de referencia) y mueves al final las que cambian cada vez (la pregunta actual, el resultado de herramienta que acabas de recibir), a partir de la segunda llamada usas la parte inicial al 10% del precio. Si usas la API directamente, solo con respetar esta disposición obtienes la mayor parte del ahorro. Herramientas como Claude Code ya lo disponen así por su cuenta.

### Batch API

Si un trabajo no necesita el resultado enseguida, la Batch API puede reducir el precio a la mitad. Anthropic, OpenAI y Google dan un 50% de descuento en entrada y salida y, a cambio, devuelven el resultado en un máximo de 24 horas. El contenido de la llamada es el mismo y solo el precio baja a la mitad.

Este descuento se multiplica con el de la caché. Supuse que procesaba 100 trabajos iguales de cuatro formas y lo calculé con los precios de Opus 4.8.

![Comparación de coste entre Batch API y prompt caching. Los dos descuentos se multiplican](12.png?w=720)

Solo con caché se redujo un 57%, solo con batch un 50%, y usando los dos, un 79%. Es porque los dos descuentos se aplican uno encima del otro a la entrada que no cambia. La salida no se puede cachear, así que cuanta más salida tiene un trabajo, menor es la reducción.

Hay más trabajos de los que parece en los que nadie espera el resultado: indexar el código por la noche, evaluar artículos antes de publicarlos, extraer datos, informes periódicos. En cambio, no encaja en trabajos en los que tienes que ver la respuesta para decidir el siguiente paso, como una conversación de ida y vuelta con un agente de programación. Con solo separar los trabajos en "lo tengo que ver ya" y "me vale recibirlo mañana", el segundo grupo pasa a costar la mitad.

### Apartar salidas largas con un subagent

Hay trabajos que sueltan mucha salida solo para obtener una línea de respuesta, como ejecutar tests, buscar en documentación o analizar logs. Si se los encargas a un subagente, el proceso intermedio se queda dentro del subagente y solo vuelve el resultado final.

![Estructura en la que un subagente trabaja en un contexto aparte y solo devuelve un resumen al padre](7.webp?w=500)

Según [el artículo de Anthropic sobre context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents), aunque un subagente gaste decenas de miles de tokens buscando, al padre normalmente solo le devuelve un resumen de 1.000 a 2.000 tokens. La conversación original se queda ligera.

Eso sí, un subagente no reduce el total de tokens. Como vimos antes, tiene un coste de arranque. Un subagente es un mecanismo que saca la salida inútil de una conversación larga y cara para proteger la precisión y el coste de la conversación original. Los trabajos cortos salen más baratos si los haces directamente.

En programación también hay que tener cuidado con las configuraciones que ejecutan varios agentes a la vez. Anthropic escribió en el mismo informe que varios agentes no encajan en trabajos en los que los agentes tienen que compartir el mismo contexto, y que la programación es uno de esos casos. En el código, al arreglar una función se ven afectadas otras. Para programar, un agente más un subagente de exploración es una configuración segura.

### compact y Skills

El `/compact` de Claude Code es un comando que resume la conversación hasta ese momento y empieza de nuevo a partir de ese resumen. Conserva el trabajo en curso y los cambios recientes, y descarta lo que es poco probable volver a mirar, como salidas de herramientas repetidas. También se ejecuta automáticamente cuando el contexto está casi lleno. Si ordenas una sesión larga una vez a mitad de camino, la entrada deja de acumularse.

Si `/compact` reduce lo que ya se ha acumulado, Skills evita que se acumule desde el principio. Al iniciar la sesión solo entran el nombre de cada skill y su descripción de una línea (unos 100 tokens), y el cuerpo entra cuando se usa esa skill. Por eso, aunque instales decenas de skills, el contexto al iniciar apenas crece.

### Enrutamiento de modelos

Opus 4.8 y Haiku 4.5 se diferencian 5 veces en el precio de entrada. Resolver con el modelo más grande hasta las búsquedas, la exploración y los resúmenes cortos es perder dinero. Encargar las tareas fáciles a un modelo pequeño y solo el razonamiento pesado a uno grande se llama enrutamiento de modelos.

![Distribución de modelos sobre un eje de coste y uno de rendimiento. El router ideal se sitúa en el punto barato y de alto rendimiento](13.png)

[La investigación RouteLLM de LMSYS](https://lmsys.org/blog/2024-07-01-routellm/) mostró un router que mantenía el 95% de la calidad de GPT-4 reduciendo las llamadas al modelo fuerte al 14%. Eso sí, es un resultado medido con razonamiento general, no con programación.

La API no elige el modelo por ti. Ejecuta exactamente el nombre de modelo que escribiste. La selección automática solo existe en productos como el Auto de Cursor, así que si quieres enrutamiento tienes que construirlo tú.

Pero si añades un router que cambia de modelo en cada llamada, la caché se rompe. La caché solo se usa con el mismo modelo y la misma parte inicial. El dinero ahorrado con el enrutamiento puede volver a escaparse por no poder usar la caché.

Por eso es mejor fijar un modelo por tipo de trabajo que elegir en cada llamada. Los subagentes de Claude Code lo hacen así. El subagente Explore, que se encarga de explorar el código, siempre funciona con Haiku. Como cada tipo de trabajo tiene su modelo fijo, la caché de cada modelo se acumula por separado y se aprovecha tal cual.

### Cursor Composer 2.5

Otra opción es usar un modelo especializado en programación hecho por una herramienta como Cursor.

![Gráfico de puntuación en CursorBench y coste medio por tarea. Composer 2.5 está en el extremo más barato con una puntuación cercana a la más alta](10.webp)

[Composer 2.5, que Cursor publicó en mayo de 2026](https://cursor.com/blog/composer-2-5), es el modelo de código abierto Kimi K2.5 entrenado más a fondo para programar. Cursor afirmó que, en su propio benchmark, ofrece un rendimiento en programación parecido al de Claude Opus 4.7 a una décima parte del precio, aproximadamente. El precio es de $0.50 de entrada y $2.50 de salida, un orden de magnitud por debajo de los $5 de entrada y $25 de salida de Opus 4.8.

El benchmark lo midió la propia Cursor, así que, más que creerse las cifras tal cual, es más seguro leerlas como una tendencia: los modelos entrenados específicamente para programar dan un rendimiento parecido por mucho menos dinero.

### Contexto que se carga solo cuando hace falta

También existe la opción de no meter todo el material por adelantado y sacarlo cuando hace falta. Anthropic lo llama contexto just in time. Que Claude Code no cargue todo el código de golpe, sino que busque y lea archivos cada vez que los necesita, es este enfoque.

La memory tool y el context editing que lanzó Anthropic salen de la misma idea. La memory tool permite al modelo escribir y leer archivos directamente en una carpeta fija. Esos archivos se quedan aunque termine la conversación, así que la siguiente sesión puede seguir a partir de ellos. El context editing borra automáticamente los resultados de herramientas antiguos que ya no se usan cuando el contexto se acerca a su límite.

Según [el anuncio de Anthropic](https://www.anthropic.com/news/context-management), con solo activar context editing, el uso de tokens bajó un 84% en una evaluación de búsqueda web de 100 turnos. Hay que tener en cuenta que es una empresa midiendo su propio producto, pero la dirección está clara: vaciar el contexto se está volviendo más importante que llenarlo.

## Conclusión

![Comparación entre prompt engineering y context engineering. El agente elige qué incluir entre documentos, herramientas y memoria](14.webp)

Ahorrar tokens se resume en tres cosas. **Para el mismo trabajo, envía menos; para la misma entrada, envíala más barata; para la misma respuesta, encárgala a un modelo más barato.** Prompt caching, la Batch API, los subagentes, `/compact`, el enrutamiento de modelos y los modelos especializados en programación solo se diferencian en cuál de estos tres reducen. Y mantener el contexto ligero beneficia no solo al coste, sino también a la precisión.

Los modelos y las tablas de precios cambian rápido, así que es difícil dar por hecho que un método de ahorro que funcionaba ayer siga funcionando hoy. Creo que la costumbre de hacer llamadas con tu propio trabajo y medir el número de tokens es el método de ahorro que más dura. Lo que pasa al extender esta forma de medir a todo el agente lo conté en [Ingeniería de Harness (Sistemas)](/260622).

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
