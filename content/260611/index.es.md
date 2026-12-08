---
emoji: 💸
title: 'Cómo ahorrar tokens de IA'
seoTitle: 'Cómo ahorrar tokens en Claude Code y Cursor'
date: '2026-06-11'
categories: IA Tokens
description: 'Mide costos de tokens con un React POC y redúcelos con prompt caching, subagent, MCP ligero, context engineering y Cursor Composer.'
keywords: 'ahorrar tokens de IA, costo de Claude Code, Cursor Composer, React POC, prompt caching, context engineering, subagent, MCP, model routing, context rot'
locale: es
translationOf: '260611'
sourceHash: 02d0365c7482d41c5bde1d438239f251f859dcf558d498afee63be7c2206be8e
---

En este artículo quiero hablar de cómo ahorrar tokens de IA.

Al principio me centraba más en los resultados y el proceso que en el rendimiento y el costo. Como los resultados generados por la IA tenían bastantes fallos, había que verificarlos; y como necesitábamos obtenerlos rápido, muchas personas, incluido yo, comprábamos más tokens o pasábamos a una suscripción superior cuando se agotaban. Yo también lo hice. (De hecho, durante los primeros meses ni siquiera presté atención a cuánto estaba gastando en tokens.)

Sin embargo, con el tiempo empecé a ser cada vez más consciente del uso de tokens. Para las personas, la cuota mensual pesaba; para las empresas, crecían las dudas sobre los costos laborales y operativos.

En [MCP y function calling](/260524) resumí el protocolo que conecta a los agentes con sistemas externos. En [Cuatro niveles de inteligencia de código](/260526), las herramientas de búsqueda de código y GitHub Trending; y en [Archivos de contexto](/260529), los archivos de reglas que leen los agentes. Así, mis artículos hasta ahora se han centrado más en qué herramientas existen y cómo aprovecharlas bien. Sigo pensando que esos temas importan, pero con el tiempo el costo terminará siendo la pregunta que más interese.

En otro artículo, [Cómo funcionan los tokens](/260610), expliqué qué son los tokens, cómo los crea BPE y qué ocurre dentro de un transformador cuando prompt caching reduce el precio unitario. Sobre esa base, aquí veremos primero cómo se factura el costo y dónde nacen las ineficiencias, después ordenaremos patrones de ahorro comprobados. Los patrones principales van acompañados del uso de tokens que medí yo mismo ejecutando la misma tarea con distintas estrategias.

## ¿De dónde surge el costo de los tokens?

Veamos de forma breve y directa cómo se generan los costos de tokens y cómo los proveedores los facturan.

Todo el texto que enviamos —prompt del sistema, definiciones de herramientas, historial de conversación y mensajes del usuario— se convierte en tokens de entrada, mientras que la respuesta del modelo se convierte en tokens de salida. Para el modelo, cada llamada es una entrada nueva que nunca ha visto. Da igual si la conversación fue ayer o si la llamada anterior ocurrió hace un minuto: en la nueva llamada se vuelve a enviar todo el contenido como entrada. El modelo no tiene memoria, así que tenemos que volver a contárselo todo cada vez, y de ahí parte el costo de los tokens.

Aquí aparece otra variable. Volver a transmitir desde cero la parte estática de una llamada repetida es caro, por lo que los principales proveedores de LLM introdujeron prompt caching. La entrada estática se guarda una vez en caché y, en llamadas posteriores, los tokens leídos desde allí se cobran mucho más baratos. (En Cómo funcionan los tokens expliqué el mecanismo interno: cómo BPE crea tokens y cómo la caché reutiliza la KV cache del transformador para reducir el precio) Aquí nos centraremos en cómo ese mecanismo se traduce en costo.

### Tokens de entrada, tokens de salida y tokens de caché

Veamos cuatro campos del objeto `usage` que devuelve el SDK de Anthropic.

![El objeto usage de una respuesta del SDK de Anthropic, con los campos input_tokens, cache_creation_input_tokens, cache_read_input_tokens y output_tokens](1.png)

- `input_tokens` la parte de la entrada enviada que excluye las lecturas de caché
- `output_tokens` la respuesta generada por el modelo
- `cache_creation_input_tokens` los tokens guardados por primera vez en caché en esta llamada
- `cache_read_input_tokens` los tokens releídos desde una caché existente

A cada campo se le aplica una tarifa distinta. Los tokens de salida son los más caros y los leídos desde caché, los más baratos.

Según la documentación oficial de Anthropic, una lectura de caché cuesta 0,1 veces la tarifa base de entrada, es decir, exactamente un 10 %. La escritura cuesta 1,25 veces la tarifa base con un TTL (Time To Live, periodo de validez de la caché) de cinco minutos y 2 veces con un TTL de una hora. Es decir, en la práctica se paga un poco más en la primera llamada y se ahorra un 90 % a partir de la segunda.

Sin embargo, la caché tiene varias restricciones poco conocidas. El mínimo de tokens almacenables varía según el modelo e incluso según la versión de una misma familia.

Según la documentación oficial de Anthropic, Sonnet 4.6 y Opus 4.8 requieren 1.024 tokens. Opus 4.7 requiere 2.048. Haiku 4.5 y los antiguos Opus 4.5/4.6 requieren 4.096. Un prompt más corto no se almacena aunque se añada `cache_control`, sin mostrar ningún aviso.

Una solicitud admite como máximo cuatro puntos de corte `cache_control`, y la caché se lee jerárquicamente en el orden `tools` → `system` → `messages`. Por eso, cambiar una sola definición de herramienta al principio invalida toda la caché posterior.

![Prompt caching exige una coincidencia exacta desde el inicio; cambiar el prefijo invalida todo lo almacenado después](2.webp)

El descuento del 90 % nace de reutilizar entre llamadas la KV cache del transformador, mecanismo que expliqué en detalle en Cómo funcionan los tokens. Desde la perspectiva del costo, basta recordar una cosa: solo hay acierto de caché cuando el prefijo coincide exactamente. Por eso hay que poner el contenido estático al principio y el contenido dinámico que cambia en cada llamada al final. Incluso un solo carácter de una marca temporal al inicio del prompt invalida toda la caché que viene después.

Pero en una conversación de varios turnos la entrada cambia en cada turno, así que ¿no se rompería la caché casi siempre? La respuesta corta es no.

En lugar de ser un bloque que se reescribe desde cero en cada turno, la entrada conversacional sigue una estructura append que conserva lo acumulado al principio y solo agrega la nueva intervención al final. Una vez fijados el prompt del sistema, las herramientas y las preguntas y respuestas anteriores, permanecen intactos; solo se añade la pregunta más reciente. Si comparamos desde el inicio la entrada actual con la anterior, la primera diferencia siempre está en esa nueva pregunta final. La entrada completa cambia, pero casi todo el prefijo sigue igual y la caché sobrevive.

La caché solo se rompe en cada turno cuando un diseño defectuoso inserta valores dinámicos al principio del prompt. Por eso herramientas como Claude Code y opencode están diseñadas para mantener fijo el inicio y anexar solo al final, y el usuario no tiene que configurar nada para la caché. Los errores ortográficos de la entrada tampoco afectan a la caché por la misma razón: ese cambio siempre ocurre al final, fuera del alcance de la caché.

### Comparación de proveedores de IA

Al reunir las tarifas oficiales de Anthropic, OpenAI y Google vigentes en junio de 2026, el patrón se ve de inmediato. (Precios en USD por millón de tokens, con los modelos más habituales en flujos de programación.)

| Proveedor | Modelo | entrada | entrada en caché | salida |
| --- | --- | --- | --- | --- |
| Anthropic | Claude Opus 4.8 | $5.00 | $0.50 | $25.00 |
| Anthropic | Claude Sonnet 4.6 | $3.00 | $0.30 | $15.00 |
| Anthropic | Claude Haiku 4.5 | $1.00 | $0.10 | $5.00 |
| OpenAI | GPT-5.5 | $5.00 | $0.50 | $30.00 |
| OpenAI | GPT-5.5 Pro | $30.00 | $3.00 | $180.00 |
| Google | Gemini 3.1 Pro | $2.00 | $0.20 | $12.00 |
| Google | Gemini 3.5 Flash | $1.50 | $0.15 | $9.00 |

En los tres proveedores, los tokens de salida cuestan entre cinco y seis veces más que los de entrada. Por tanto, una respuesta más larga eleva rápidamente el costo aunque diga lo mismo. Dentro de una misma gama, la diferencia de precio entre modelos también llega a ser de tres a seis veces. La aritmética señala tres principios centrales: **pedir respuestas más breves, usar un modelo más barato si produce la misma respuesta y almacenar en caché la entrada estática**.

Hagamos el cálculo una vez más. Si reutilizamos 100 veces un contexto estático de 10.000 tokens en cada llamada, con la tarifa base de GPT-5.5 cuesta $5 y leído desde caché cuesta $0.50. La caché ahorra $4.5 en esas 100 reutilizaciones y, como la primera escritura casi no tiene recargo, empieza a compensar desde la segunda llamada.

### Diferencias entre los mecanismos de caché

Aunque los descuentos sean similares, el diseño interno cambia según el proveedor. Entender esas diferencias facilita decidir una política.

| Elemento | Anthropic | OpenAI | Google Gemini |
| --- | --- | --- | --- |
| Activación | Puntos de corte `cache_control` explícitos | Automática (sin cambios de código) | Caché automática (implicit) y explícita (explicit) |
| Tamaño mínimo | 1.024–4.096 tokens (según modelo) | 1.024+ (incrementos de 128) | 2.048–4.096 (según modelo) |
| Costo de escritura | 1.25x (5 min) / 2x (1h) de la tarifa de entrada | Gratis | Gratis (con tarifa de almacenamiento por hora) |
| Costo de lectura | 0.1x de la tarifa de entrada | Cerca de 0.1x | 0.1x de la tarifa de entrada |
| TTL | [5 minutos o 1 hora (a elección del usuario)](https://github.com/anthropics/claude-code/issues/46829) | 5–10 minutos de inactividad por defecto, hasta 1 hora (24 horas al ampliar) | Definido por el usuario (almacenamiento por hora) |
| Costo adicional | Ninguno | Ninguno | Almacenamiento: Flash $1/M-hora, Pro $4.50/M-hora |

El diseño de cada proveedor se ve tal cual en la tabla.

Anthropic pide marcar explícitamente qué se almacena, cobra una pequeña prima en la primera llamada (1,25 veces) y después ofrece un gran descuento. Al poder controlar la posición del prefijo, la tasa de lecturas resulta predecible.

OpenAI automatiza todo: desde 1.024 tokens la entrada se almacena sin costo adicional, pero el usuario tiene menos control.

Google ofrece ambos sistemas y cobra almacenamiento separado cuando el usuario gestiona la caché de forma explícita. La caché implícita conviene para reutilizaciones breves y frecuentes; la explícita con almacenamiento, para contextos grandes que deben conservarse una hora o más.

### Definiciones de herramientas y tokenizadores

Hay otras dos variables con un gran impacto.

La primera son las definiciones de herramientas. Cuando hay varios servidores MCP conectados, cada llamada incluye todos los nombres y esquemas de parámetros (más adelante mediremos cuánto infla esto el costo).

Aunque se usen las mismas herramientas, el gasto también cambia al cambiar solo el modelo. La documentación de Anthropic muestra que la longitud del prompt de sistema para herramientas varía. Con `tool_choice: auto`, Sonnet 4.6 y Haiku 4.5 usan unos 497 tokens, Opus 4.7 usa 675 y Opus 4.8 baja a 290. Antes del model routing conviene comprobar cuánto expande el modelo actual las definiciones, porque la diferencia puede ser grande.

La segunda es la eficiencia del tokenizador, que divide el texto humano en unidades procesables por el modelo. Como vimos en Cómo funcionan los tokens, un mismo texto puede producir cantidades distintas según el tokenizador. o200k_base de OpenAI ahorra muchos tokens frente a cl100k_base en idiomas distintos del inglés. Anthropic también indica que, tras adoptar un nuevo tokenizador desde Opus 4.7, el mismo texto puede facturarse con hasta un 35 % más de tokens.

Elegir solo por tarifa puede hacer que el costo reaparezca por ineficiencia del tokenizador. Para ser justos, una comparación debe verse multiplicando el precio unitario por la cantidad esperada de tokens.

La diferencia destaca especialmente en coreano. Al tokenizar las mismas frases con dos tokenizadores de OpenAI, las oraciones técnicas en inglés dieron la misma cantidad. En cambio, cl100k_base utilizó entre un 31 y un 43 % más tokens para el coreano que o200k_base.

En un párrafo coreano la diferencia fue aún mayor. Un párrafo de 167 caracteres llegó a convertirse en 169 tokens con el sistema antiguo: más tokens que caracteres. En promedio, cada carácter coreano terminó consumiendo más de un token.

![Comparación de tokens en coreano e inglés por tokenizador: cl100k frente a o200k](3.png?w=720)

El tokenizador antiguo fragmenta el coreano de forma agresiva a nivel de bytes, mientras que el nuevo agrupa expresiones frecuentes como «개발» o «입니다» en un único token. Así, aun con la misma tarifa, una carga de trabajo centrada en coreano puede costar más de 1,5 veces solo por la eficiencia del tokenizador.

Entonces, ¿dónde exactamente estamos generando ineficiencia?

## Patrones habituales que desperdician tokens

El desperdicio es común incluso cuando creemos usar bien la IA. Los patrones que he observado en mi trabajo y entre otros desarrolladores se agrupan así.

### Demasiados servidores MCP y definiciones de herramientas

Una vez conectados servidores MCP como Linear, GitHub, Notion, Figma, Slack o Sentry, rara vez se eliminan. Los esquemas sin usar inflan la entrada en cada llamada. MCP Tool Search, activado por defecto en Claude Code, responde a este problema. Al iniciar la sesión solo carga los nombres y descripciones de servidores, y el esquema completo aparece cuando el modelo llama realmente a la herramienta.

Medí el tamaño de la diferencia. Experimenté con 27 herramientas MCP de una sesión de Claude Code: 10 de Serena, ocho de cuatro integraciones OAuth de claude.ai, dos de Figma y siete de agentmemory. Envié el mismo mensaje de usuario con dos configuraciones. Una no tenía MCP; la otra tenía las 27 conectadas, pero el modelo no podía llamarlas. En ambos casos hubo cero llamadas a herramientas.

![La misma pregunta lanzada sin servidores MCP y con 27 conectados: los tokens de entrada pasan de 41 a 10.335 y el coste por llamada sube unas 11,7 veces](6.png)

Con la misma pregunta, el mismo modelo y una respuesta equivalente, la entrada pasó de 41 → 10,335 (+10,294) tokens en Opus 4.7. El costo por llamada subió de $0.0048 → $0.0563, unas 12 veces. Al multiplicarse por 250 la entrada, la carga de prefill también aumentó y el tiempo de respuesta subió +783ms.

Lo que más me llamó la atención, más que el monto en sí, fue el costo que se paga en cada llamada aunque el usuario no invoque ninguna herramienta MCP en ese turno. Ese es el costo que evita Tool Search del párrafo anterior. (Desde esta medición, depuro continuamente los servidores MCP que no uso.)

### Acumulación de contexto y Lost in the Middle

![Primera página del artículo "Lost in the Middle", con la curva en U donde la precisión cae al mínimo cuando la respuesta está en medio del contexto](4.jpg)

Arrastrar una conversación larga no solo aumenta los tokens de entrada por llamada, sino que también reduce la precisión del modelo. El artículo «Lost in the Middle» del equipo de Liu en Stanford cuantificó una curva en U donde los modelos recuperan mejor la información clave cuando está al principio o al final del contexto, y el rendimiento cae notablemente cuando queda enterrada en el medio. En la práctica, se crea así la peor combinación: se usan más tokens y las respuestas empeoran.

Como el cálculo de self-attention crece con el cuadrado de los tokens, la atención disponible para cada uno se diluye al alargarse el contexto. El centro se debilita primero porque los datos de entrenamiento suelen concentrar la información importante en los extremos.

Si profundizamos, la forma en que el modelo trata la «posición» contiene dos tendencias que entierran el centro.

Primero, el modelo escucha más a los tokens cercanos. RoPE (Rotary Position Embedding), la representación posicional usada por la mayoría de modelos abiertos actuales, conecta más débilmente dos tokens cuanto más separados están (un decay effect en el que la señal se desvanece con la distancia). Por eso los tokens lejanos reciben menos atención.

Segundo, el modelo envía demasiada atención al primer token. Debe repartir siempre el 100 % de su atención, porque softmax obliga a que los pesos sumen 1. Por eso, cuando no hay nada especial que atender, tiene que desechar el sobrante en algún lugar. Ese lugar suele ser el primer token de la frase.

Este fenómeno, en el que el primer token absorbe la atención sobrante, se llama attention sink (sumidero de atención, desagüe de atención). (El equipo de Xiao en el MIT lo cuantificó por primera vez en StreamingLLM. Es más bien un subproducto de que el primer token se use como desagüe para la atención sobrante, y no porque contenga información importante.)

Juntas, ambas tendencias concentran la atención en los dos extremos (los tokens recientes cercanos y el primero), mientras que la información del centro recibe el trato más débil. Esto no es un error de un modelo específico. La mayoría de los modelos abiertos, como LLaMA, Mistral y Qwen, usan mecanismos de la familia RoPE, y se sabe que modelos cerrados como Claude y GPT usan familias similares, por lo que lost-in-the-middle se acerca más a un sesgo común de la arquitectura moderna de transformadores.

![Gráfico de context rot: a medida que crece la longitud de entrada, la precisión cae en Claude, Qwen, OpenAI y Gemini por igual](5.png)

Más recientemente, el fenómeno se denomina **context rot**. Un [análisis del equipo de Chroma](https://research.trychroma.com/context-rot) sometió a 18 modelos de frontera —GPT-4.1, Claude 4, Gemini 2.5 y Qwen3, entre otros— a la misma tarea NIAH (needle in a haystack, buscar una aguja en un pajar). Cuando la entrada creció de 10k a más de 100k tokens, la precisión cayó entre un 20 y un 50 % según el modelo. Los 18 empeoraron y la familia Claude lo hizo más lentamente.

Anthropic también lo explica como un problema de «presupuesto de atención» derivado de la atención n², que se consume entre los tokens. Mantener ligero el contexto reduce costos y protege la precisión.

### Llamar subagent sin criterio

Delegar todo porque los subagent son útiles es otra trampa. Un subagent comienza en un contexto separado, así que paga desde cero el costo fijo del prompt de sistema y las herramientas. Si se delega un comando breve de shell o una consulta simple de git, ese arranque puede superar cualquier ahorro en el contexto principal.

Según el informe de Anthropic sobre su sistema multiagente, un agente usa unas cuatro veces más tokens que un chat normal y un sistema multiagente unas quince veces más. Delegar solo tiene sentido si la mejora de precisión justifica ese costo.

La misma trampa aparece al conectar herramientas MCP. Cada herramienta activa añade su esquema al prompt del sistema en cada turno y se factura aunque no se use. «Activarlo todo por si acaso» puede parecer más seguro, pero las mediciones dicen otra cosa.

Probé precisión y costo con el mismo lote de preguntas sobre el código del reconciler de facebook/react v19, dividido en tres configuraciones:

- Sin herramientas
- Una herramienta (CodeGraph, Serena, ripgrep o grep básico)
- Las cuatro herramientas conectadas a la vez

![Recall y uso de tokens por escenario de herramientas en el benchmark de codesearch](9.png?w=500)

Los resultados fueron estos. (Aquí recall indica cuán completas fueron las respuestas correctas.)

- **Sin herramientas**: un recall medio de solo 0,31. El valor de las herramientas en sí es claro
- **Solo Serena (LSP)**: recall de 1,00 por $0.38, la estrategia individual más eficiente
- **Las cuatro herramientas conectadas**: el recall bajó a 0,89 y el costo subió a $0.47

En preguntas multi-hop, la puntuación con las cuatro conectadas coincidió con la de CodeGraph solo (0.78 / 0.88) hasta el segundo decimal. Es el resultado de que el modelo se inclinara por una de las cuatro herramientas y heredara sus debilidades.

Tanto en los subagent como al conectar herramientas, el costo extra solo tiene sentido cuando lo justifica una mejora de la precisión. **Elegir con precisión una herramienta adecuada para el dominio de la tarea es más barato y preciso que activarlas todas por si acaso.**

Entonces, ¿cuáles son los métodos comprobados para ahorrar? ¿Existe realmente alguna forma de ahorrar?

## Formas comprobadas de ahorrar tokens

Cada patrón ataca un eje distinto: algunos reducen la entrada, otros abaratan la misma entrada y otros asignan el mismo trabajo a un modelo más económico. Veámoslos uno a uno.

### Prompt caching

Es el efecto más inmediato. Como vimos, las lecturas de caché cuestan 0,1 veces la tarifa base de entrada. Tras pagar una pequeña prima de escritura de 1,25 veces en la primera llamada, la misma sección estática puede reutilizarse desde la segunda a una décima parte del precio.

Con independencia del mecanismo, las partes que son casi iguales en cada llamada —las definiciones de herramientas, los fragmentos de código y el contexto RAG— quedan al alcance de la caché. El efecto se mantiene siempre que esos bloques estáticos no se mezclen con contenido dinámico, como la pregunta de este turno o el resultado de una herramienta que acaba de llegar. Si se llama directamente a la API, agrupar lo estático al principio y lo dinámico después basta para lograr casi todo el ahorro. Si se usan herramientas completas como Claude Code u opencode, estas se encargan de esa disposición.

### Agrupar trabajo asíncrono con Batch API

Si una llamada no necesita terminar de inmediato, Batch API es la forma más sencilla de reducir la tarifa. Anthropic, OpenAI y Google descuentan un 50 % tanto en entrada como en salida a cambio de entregar el resultado en un máximo de 24 horas. En Anthropic, la mayoría de los lotes termina en menos de una hora, pero el SLA es de 24 horas. La llamada no cambia y el precio se reduce a la mitad, por lo que el costo de adopción es mínimo.

Este 50 % se acumula multiplicativamente con otros ahorros. Anthropic dice de forma explícita que los descuentos de caché y lote se combinan. Para la entrada estática, la tarifa estándar × 0.5 (lote) × 0.1 (lectura de caché) = 0.05 veces, es decir, solo para la parte estática puede bajar hasta un 5 % del precio estándar.

Calculé la diferencia. Supongamos 100 trabajos con 10.000 tokens de contexto estático, 500 de entrada dinámica y 1.000 de salida. Con las tarifas de Opus 4.8, comparé cuatro estrategias.

![Ahorro de tokens con Batch API y Prompt caching: los descuentos se acumulan de forma multiplicativa](12.png?w=720)

Solo la caché reduce el costo un 57 %, solo el lote un 50 %, y ambos juntos hasta un 79 %. Los descuentos se multiplican en la parte estática. Los tokens de salida quedan fuera de la caché y solo reciben el 50 % de descuento del lote, así que cuanto mayor sea su proporción, menor será el ahorro total respecto al 79 %, y cuanto más pese la entrada estática, mayor será el efecto multiplicativo.

Hay muchos trabajos donde nadie necesita esperar ante la pantalla: indexación nocturna, evaluación de artículos antes de publicar, extracción de datos e informes periódicos.

No todos los trabajos pueden aplazarse. Batch no encaja cuando el tiempo de respuesta aporta valor, como en la sesión principal de un agente de programación o un chat interactivo. Separar el trabajo en «resultado inmediato» y «resultado antes del siguiente día laboral» puede reducir la factura a la mitad.

### Aislar trabajo verbose con un subagent

![Estructura de aislamiento de contexto mediante subagent](7.webp?w=500)

[En palabras de la documentación oficial de Claude Code,](https://www.anthropic.com/engineering/multi-agent-research-system) un subagent «opera en su propia ventana de contexto aislada; las llamadas y resultados intermedios permanecen dentro del subagent y solo el mensaje final vuelve al padre». Delegar una tarea verbose deja así solo un resumen limpio en el contexto principal. Según el artículo de Anthropic sobre [context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents), aunque un subagent use decenas de miles de tokens explorando, suele devolver al padre un resumen comprimido de 1.000 a 2.000. El beneficio para el contexto principal es claro.

> Una tarea verbose produce una enorme cantidad de tokens para encontrar una respuesta de una línea. Ejecutar pruebas, buscar documentación y analizar registros son ejemplos típicos.

Usar un subagent no siempre reduce el costo total. El informe de Anthropic dice que los agentes usan unas cuatro veces más tokens que un chat y los sistemas multiagente unas quince veces más.

Un subagent es un mecanismo que, en lugar de reducir el gasto total de tokens, extrae las respuestas verbose de un contexto principal largo y costoso, protegiendo la precisión y el costo del padre. Por eso solo conviene delegar si el ahorro de limpieza del contexto supera el costo de arranque. Para tareas cortas, es más barato que el padre actúe directamente.

También hay que tener en cuenta el dominio de aplicación. El informe de Anthropic afirma que, en su evaluación interna, un líder Opus 4 con subagent Sonnet 4 mejoró un 90,2 % frente a un único Opus 4.

Pero esta mejora no es igual en todos los dominios. El mismo informe dice que los dominios donde los agentes deben compartir contexto o tienen muchas dependencias no encajan bien con los sistemas multiagente, y señaló con firmeza que las tareas de programación son exactamente uno de esos casos. La investigación permite explorar direcciones independientes en paralelo; el código vive en un grafo de dependencias.

Por eso, si usa una configuración multiagente para programar, vale la pena comprobar si ese flujo realmente se parece a una exploración paralela. Un agente único con un subagent de exploración aislado puede ser una base más segura para programar.

### compact y progressive disclosure

El comando `/compact` de Claude Code comprime toda la conversación en un resumen y reinicia con un contexto nuevo. Según Anthropic, la compresión resume por unidades de significado en vez de limitarse a recortar: conserva el trabajo en curso y los cambios recientes, y elimina salidas repetitivas que probablemente no vuelvan a consultarse. A diferencia de `/clear`, que borra todo, `/compact` deja un resumen. Cuando la ventana llega cerca del 95 %, auto-compact hace lo mismo automáticamente. Ordenar una sesión larga corta la acumulación de entrada.

Mirando más adentro, `/compact` es solo la última etapa que el usuario puede activar; antes funciona una tubería automática de cinco etapas. Según [el estudio externo «Dive into Claude Code»,](https://github.com/VILA-Lab/Dive-into-Claude-Code) `query.ts` revisa estas cinco etapas antes de cada llamada.

![Diagrama del bucle del agente: arranca en el prompt del usuario, repite peticiones de herramienta y comprobaciones de permiso, y pasa por la compactación cuando aprieta el contexto](8.png)

1. **Budget Reduction**: recorta las partes de cada salida de herramienta que superan el límite
2. **Snip**: elimina el historial más antiguo en el eje temporal
3. **Microcompact**: realiza una compresión fina sin perder conciencia de caché
4. **Context Collapse**: reproyecta el historial muy largo en read-time para reducir su dimensión
5. **Auto-Compact**: activa la compresión semántica al 95 % como último recurso

Las etapas superiores son más ligeras y baratas; las inferiores, más pesadas pero eficaces. El diseño reconoce que una sola estrategia no resuelve toda presión de contexto. Invocar `/compact` equivale aproximadamente a adelantar la última etapa automática.

La misma idea aparece en la arquitectura Skills de Claude Code. Si `/compact` reduce el contexto ya acumulado, la carga en tres fases de `/skills` evita que se acumule desde el principio.

Según Anthropic, una skill se carga en tres fases. Al inicio solo entran su nombre y descripción breve, unos 100 tokens. El cuerpo (`SKILL.md`, menos de 5.000 tokens) se carga cuando se activa. Los scripts o recursos incluidos no incorporan el código al contexto: al ejecutarlos mediante bash, solo vuelve la salida.

Por eso instalar decenas de skills apenas aumenta el contexto inicial.

### Model routing: un modelo más barato para la misma respuesta

![Rendimiento del modelo frente al coste en escala logarítmica, con el enrutador ideal en la esquina de bajo coste y alto rendimiento](13.png)

La entrada de Opus 4.8 cuesta cinco veces la de Haiku 4.5. Usar el modelo mayor para toda búsqueda simple, exploración o resumen breve desperdicia dinero. Encaminar según dificultad —Haiku → Sonnet → Opus— y reservar Opus para razonamiento pesado se está volviendo estándar. [La investigación RouteLLM de LMSYS](https://lmsys.org/blog/2024-07-01-routellm/) mostró un router que conservó el 95 % de la calidad de GPT-4 reduciendo al 14 % las llamadas al modelo fuerte, aunque el benchmark era de razonamiento general y no de programación.

El ecosistema también se ha asentado. Entre las pasarelas comerciales están OpenRouter, Martian y NotDiamond. En el ámbito de código abierto autohospedado, se encuentran RouteLLM de LMSYS y capas de observabilidad de costos como LiteLLM y Bifrost. En Anthropic, el argumento de selección de modelo del Agent SDK, el campo `model` del subagent de Claude Code (Explore usa Haiku por defecto) y el comando `/model` sirven para este routing.

Si se llama directamente a una API, no hay una función que seleccione el modelo automáticamente según la dificultad de la entrada. Por defecto, las API de Anthropic, OpenAI y Google ejecutan el modelo que el usuario indica expresamente. El routing automático es una opción disponible solo en productos, como Auto de Cursor, el modo auto de ChatGPT u `openrouter/auto`. Para ahorrar así hay que construirlo con una pasarela o clasificador.

Sin embargo, añadir un router automático externo sin más tampoco es la respuesta. Auto Router de OpenRouter, que cambia el modelo en cada llamada, choca con prompt caching. La caché efímera de Anthropic solo acierta con el mismo modelo y prefijo. Si cambia la clave del modelo, falla la clave de caché.

Se pierde el descuento del 90 % y es habitual ahorrar con routing para luego perderlo de nuevo con fallos de caché. Por eso OpenRouter recomienda stickiness mediante `session_id`.

El patrón que la práctica ha acordado es sencillo: no clasificar cada llamada, sino dividir estáticamente por tipo de tarea.

El campo `model` de subagent sigue este patrón. Explore usa siempre una vía Haiku para explorar código; revisión usa una vía Opus. Dentro de cada vía se repiten modelo, prompt y herramientas, y cada modelo acumula su propia caché.

La frase «el routing se está convirtiendo en estándar» puede entenderse como que la división estática por tipo de tarea con «coordinador + ejecutor» se está convirtiendo en estándar, en lugar del routing dinámico con un clasificador en cada llamada. Así conviven routing y caché.

### Cursor Composer 2.5

![Gráfico publicado por Cursor de la puntuación CursorBench 3.1 frente al coste medio por tarea, con Composer 2.5 cerca de las mejores puntuaciones en el extremo más barato](10.webp)

Es un ahorro de naturaleza algo distinta, pero también puede usarse un agente como Cursor. [Composer 2.5, modelo propio de Cursor publicado el 18 de mayo de 2026,](https://cursor.com/blog/composer-2-5) se basa en el checkpoint abierto Kimi K2.5 de Moonshot AI y fue ajustado para programación. Cursor afirma que en sus benchmarks alcanza un rendimiento comparable a Claude Opus 4.7 por cerca de una décima parte del precio. La tarifa publicada es $0.50 de entrada y $2.50 de salida, exactamente un orden de magnitud por debajo de $5.00 y $25.00 de Opus 4.8.

Como Cursor midió su propio modelo, es prudente no tomar las cifras absolutas como definitivas. Importa la tendencia: un modelo menor especializado en código puede rendir de forma comparable a uno de frontera general en la misma tarea y reducir el costo en un orden de magnitud. Es una de las tendencias de ahorro más claras de 2026.

En esta tendencia, la tarifa es más baja y, cuando el modelo se diseña junto con un IDE, también se reduce la propia entrada. Composer y Cascade están entrenados para consumir con eficiencia el contexto que envía el IDE, como el archivo actual, los archivos vecinos y los símbolos indexados. Por eso, aunque se les asigne la misma tarea, se reduce la inflación de tokens de entrada que generan los modelos generales al pedir con más frecuencia «muéstrame archivos relevantes» y ejecutar más veces grep y lectura. A la bajada de un orden de magnitud en la tarifa se suma una ligera reducción en la cantidad de tokens, por lo que el ahorro real puede superar la diferencia de precio.

### Sacar el contexto fuera del contexto

En 2026 sigue avanzando la tendencia a cargar el contexto con «solo lo necesario, cuando sea necesario». Anthropic lo llama **contexto just in time (JIT)**. En vez de incluir todos los recursos por adelantado, el agente conserva referencias ligeras como rutas o consultas y recupera el material mediante herramientas cuando lo necesita. Claude Code sigue este patrón al leer archivos bajo demanda con glob y grep en lugar de cargar toda la base de código.

memory tool y context editing, publicados por Anthropic con Sonnet 4.5, siguen la misma filosofía. La memoria de memory tool es distinta del historial de conversación que permanece en la ventana de contexto y desaparece al terminar la sesión, y también de un archivo de configuración como `CLAUDE.md`, que una persona escribe de antemano y se carga automáticamente al iniciar. memory tool es una herramienta con la que el modelo escribe y lee archivos directamente.

En detalle, las interfaces de ambas herramientas son sorprendentemente sencillas. memory tool permite a Claude crear, leer, actualizar y borrar archivos en un directorio dedicado de la infraestructura del usuario. El modelo trata las notas como un sistema de archivos común, en lugar de recurrir a "anotarlo en algún lugar del texto".

Como el almacenamiento está en la infraestructura del usuario, Claude obtiene una memoria persistente que puede llevar fuera de la ventana de contexto, y el usuario controla cómo se guardan y conservan esos datos. La memoria de sesión es volátil dentro del contexto; esta permanece fuera y continúa en la siguiente sesión.

context editing actúa en dirección opuesta: al acercarse al límite, elimina resultados antiguos de herramientas que ya no se consultan, mantiene la conversación y permite ejecutar el agente más tiempo.

En la evaluación de Anthropic, ambas herramientas mejoraron el rendimiento un 39 % sobre la línea base y context editing por sí solo un 29 %. En una evaluación de búsqueda web de 100 turnos, el consumo cayó un 84 %. Hay que tener en cuenta que son benchmarks del propio proveedor, pero la dirección es clara: diseñar cómo vaciar el contexto importa cada vez más que llenarlo.

Esto va en la misma dirección que la tubería de `/compact`: `/compact` reduce lo que está dentro; memory tool crea almacenamiento fuera. Se complementan.

## Conclusión

![Ingeniería de prompts junto a ingeniería de contexto: una consulta de un turno lleva solo prompt de sistema y mensaje de usuario, mientras que un agente selecciona documentos, herramientas y memoria y realimenta los resultados](14.webp)

En conjunto, el ahorro se reduce a tres ejes: **enviar menos para el mismo trabajo, pagar menos por la misma entrada y asignar la misma respuesta a un modelo más barato**. Prompt caching, Batch API, aislamiento con subagent, `/compact`, memory tool y context editing, model routing y modelos especializados solo difieren en cuál de estos tres ejes abordan.

La dirección de 2026 puede resumirse así: el centro de gravedad pasa de llenar el contexto a vaciarlo y seleccionarlo, es decir, a context engineering. Como muestra context rot, un contexto ligero mejora el costo y la precisión.

No existe una única respuesta correcta. Cada equipo trabaja distinto, e incluso para una misma persona la estructura de costos cambia al escribir prosa o código. Sin embargo, con un ecosistema que se mueve tan rápido, la suposición de que «el patrón que funcionó ayer funcionará hoy» resulta cada vez más arriesgada. Seguir modelos, herramientas y tarifas nuevas, y adquirir el hábito de validarlos con un pequeño POC en el propio flujo, quizá sea la forma de ahorro más discreta y duradera.

Recomiendo a cada lector revisar al menos una vez su propia contabilidad de tokens. (Para entender la raíz de estas estrategias, conviene leer también BPE y KV cache en Cómo funcionan los tokens.)

Si ya sabemos vaciar y seleccionar el contexto, ¿qué sigue? Al seguir los materiales publicados, el centro de gravedad se desplaza un paso más allá del contexto. Esa nueva área se amplía al sistema completo de agentes: cómo operarlo (diseño del harness), cómo medir si funcionó bien (eval) y cómo contenerlo cuando falla (containment).

Cuando la actitud de «mídelo con un POC» que este artículo ha defendido escala al sistema, se convierte en eval. Exploraré esa dirección en [Más allá del contexto](/260622).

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
- [article] [Anthropic, Managing context on the Claude Developer Platform](https://www.anthropic.com/news/context-management)
- [paper] [LLMRouterBench (Findings of ACL 2026)](https://arxiv.org/abs/2601.07206)
- [paper] [VILA-Lab, Dive into Claude Code](https://arxiv.org/abs/2604.14228)
:::
