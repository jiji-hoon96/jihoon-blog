---
emoji: 🧭
title: 'Ingeniería de Harness (Sistemas)'
seoTitle: 'Agentes de IA tras el contexto: harness, eval y containment'
date: '2026-06-22'
updatedAt: '2026-12-10'
categories: IA Agentes
description: 'La charla sobre agentes de IA pasó del prompt al contexto y al sistema entero. Según Anthropic: qué son harness, eval y containment y por qué importan.'
keywords: 'context engineering, diseño de harness, eval de agentes de IA, agent evaluation, containment, aislamiento de agentes, tendencias de IA 2026, prompt engineering, agentes LLM, después del ahorro de tokens'
locale: es
translationOf: '260622'
sourceHash: 6e6f59a0d3fefddbc07e7c72b295db0a8ddee06df09903524691d4e0f93dbd4b
---

El interés por cómo usar bien la IA ha pasado de cómo escribir buenos prompts a cómo montar un buen contexto. Este artículo ordena hacia dónde va lo siguiente siguiendo los artículos del blog de ingeniería de Anthropic.

La respuesta que saco tiene tres partes. Dentro de qué marco hacer trabajar al agente (harness), cómo medir si lo hizo bien (eval) y dónde frenar el daño cuando se equivoca (containment). La unidad de atención se está ampliando de lo que se le muestra al modelo al agente como sistema completo.

![Estructura de tres capas de un sistema de IA formado por prompt engineering, context engineering y harness engineering](3.webp)

Es un artículo sobre hacia dónde van las cosas, así que es inevitable que haya suposiciones. Por eso solo ordeno lo que se puede leer en material ya publicado.

## Del prompt al contexto

Durante un tiempo, el tema del momento fue el prompt engineering. Se trataba de cómo escribir bien una sola instrucción al modelo, es decir, cómo montar el texto de la instrucción, los ejemplos y el formato de salida.

Luego se volvieron habituales los agentes que trabajan solos durante decenas de turnos. Con eso, cómo montar todo lo que el modelo ve en cada turno pasó a ser más importante que una sola instrucción. Ahí entran el system prompt, las definiciones de herramientas, el historial de la conversación, los resultados de búsqueda y la memoria. A esto se le llama context engineering.

Un artículo que Anthropic escribió en septiembre de 2025 ordenó esta idea, y la investigación del equipo de Chroma sobre context rot ese mismo año aportó pruebas. En los 18 modelos, el rendimiento bajaba a medida que la entrada se alargaba, incluso en tareas sencillas. Así se asentó la idea de que el contexto hay que seleccionarlo en lugar de llenarlo.

El context engineering no sustituyó al prompt engineering. Escribir buenos prompts sigue siendo lo básico; encima se ha añadido una capa más.

## El recorrido del blog de Anthropic

Para ver hacia dónde va esa ampliación, leí en orden cronológico lo que escribe quien lidera este campo. Si elijo solo unos pocos de los artículos publicados en el blog de ingeniería de Anthropic desde septiembre de 2025, quedan así.

- Noviembre de 2025, Effective harnesses for long-running agents
- Enero de 2026, Demystifying evals for AI agents
- Febrero de 2026, cuantificar el ruido de infraestructura en las evaluaciones de programación agéntica
- Marzo de 2026, Harness design for long-running application development
- Mayo de 2026, cómo aislar (contain) a Claude en todos los productos

Los títulos se agrupan en tres líneas: harness, eval y containment. Más allá de cómo llenar bien el contexto, la conversación se está moviendo hacia diseñar, medir y controlar el sistema de agentes completo. Tiene el límite de ser los intereses de una sola empresa, pero teniendo en cuenta el peso que tiene esta empresa en los agentes de programación, es difícil pasarlo por alto.

## harness

Un harness es en origen el arnés que se le pone a un caballo para llevar su fuerza en la dirección que quieres. En los agentes de IA, se refiere a **todo el marco exterior que rodea al modelo y lo pone a trabajar**. Qué herramientas le dejas usar, cómo reintenta cuando falla, hasta dónde llegan sus permisos y cuándo se detiene entran ahí.

Si el contexto es el material de trabajo que se le entrega al modelo, el harness se parece más al entorno de trabajo y al manual de procedimientos con los que trabaja el modelo. La misma persona rinde de forma irregular en un entorno desordenado, y con procedimientos bien diseñados llega más lejos con la misma capacidad.

### Lo que el modelo solo no pudo hacer

[Los fallos que vivió el equipo de Anthropic](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents) muestran por qué importa el harness. Le dieron a Opus 4.5 solo una instrucción grande como "haz un clon de claude.ai" y encadenaron varias sesiones. El modelo era listo, pero no salió ninguna aplicación utilizable.

Los fallos se repitieron de dos formas. Una era intentar terminarlo todo de una vez, quedarse sin contexto a mitad de camino y dejar que la siguiente sesión heredara una función a medio hacer. La otra era que una sesión posterior pensara "esto está bastante avanzado" y declarara terminado el trabajo dejando cosas pendientes. Es como si personas sin ningún recuerdo de la anterior se turnaran para continuar el trabajo.

La solución vino del marco. La primera sesión empieza creando un archivo con la lista de tareas, un script para arrancar el servidor de desarrollo y un archivo de registro de progreso. Cada sesión posterior se ocupa de una sola función, deja un commit de git y una nota de progreso, y termina. La siguiente sesión lee primero el registro de progreso y el log de git y continúa desde ahí.

El mismo modelo dio resultados sobre este marco. La receta en sí no es nueva. Listas de tareas, commits pequeños y notas de progreso es lo que hacen a diario los desarrolladores con experiencia. Un buen harness se parece a plantar buenos hábitos de desarrollo en el entorno.

[Cómo ahorrar tokens de IA](/260611) también entra aquí. Separar trabajo en subagentes, quitar herramientas que no usas y fijar un modelo por tarea son parte de cómo montas un harness.

### Marcos que envejecen cuando el modelo mejora

Un harness se construye para cubrir lo que el modelo no puede hacer solo. Por eso, cuando el modelo pasa a hacerlo por sí mismo, esa parte deja de hacer falta.

Hay [un ejemplo que dio Anthropic](https://www.anthropic.com/engineering/managed-agents). Sonnet 4.5 tenía la costumbre de apresurarse a terminar el trabajo cuando notaba que se le acababa el contexto, así que añadieron al marco un mecanismo que vaciaba el contexto y empezaba de nuevo. Pero al poner el mismo marco con Opus 4.5, esa costumbre había desaparecido y el mecanismo dejó de servir.

Por eso Anthropic dividió el agente en tres partes para que no se tambaleara cuando cambiara el marco. El cerebro que decide (el modelo y el harness), las manos que ejecutan código de verdad (el sandbox y las herramientas) y el registro de sesión que va acumulando lo que pasa. Divididos así, si las manos caen, el cerebro lo toma como un error de herramienta y sigue, y si el cerebro cae, se reanuda desde el último punto del registro de sesión.

## eval

A principios de 2026 salieron de golpe varios artículos sobre evaluación (eval). Para comprobar si montaste bien el contexto, si el harness funcionó bien y si de verdad ahorraste, hay que medir. Cuanto más trabajo largo y complejo hace un agente por su cuenta, más difícil es que una persona lo revise todo con sus propios ojos.

### ¿Funciona siempre?

Evaluar agentes es complicado porque el resultado cambia cada vez incluso con la misma entrada. Además, trabajan a lo largo de muchos turnos, así que un error se arrastra hacia delante.

![Gráfico en el que pass@k sube hacia el 100% y pass^k baja hacia el 0% a medida que aumentan los intentos](4.png)

[El artículo de Anthropic sobre evaluación](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents) lo divide en dos métricas. pass@k es la probabilidad de acertar al menos una vez en k intentos, y pass^k es la probabilidad de acertar las k veces. En la generación de código, donde basta con acertar una vez, importa la primera; en la atención al cliente, que tiene que ser estable siempre, importa la segunda.

Aunque la tasa de éxito en un intento sea del 75%, la probabilidad de acertar tres veces seguidas es de un 42%. Así de distinto es "funciona casi siempre" de "funciona siempre".

Las formas de calificar también se combinan. Calificar con código, como pasar tests, es rápido y barato, pero flojo en tareas con varias respuestas correctas. Si califica un modelo, puede mirar con detalle, pero los resultados oscilan, así que hay que contrastarlos de vez en cuando con calificación humana. La calificación humana es la más precisa, pero lenta y cara.

### Los registros de ejecución antes que la puntuación

A veces el motivo de una puntuación baja está en la evaluación y no en el agente. Opus 4.5 sacó al principio un 42% en una evaluación llamada CORE-Bench. Al investigar, las causas eran una calificación rígida, como dar por mal "96.12" en un problema que esperaba "96.124991…", problemas ambiguos y tareas que no se podían reproducir. Tras corregirlo y volver a ejecutarlo, sacó un 95%.

**Por eso no hay que creerse la puntuación tal cual, sino leer uno mismo los registros de ejecución.** Si un buen modelo lo intentó 100 veces y no resolvió un problema ni una vez, normalmente lo que está mal hecho es el problema, más que el modelo.

Anthropic lo compara con apilar varias lonchas de queso con agujeros. Una loncha no lo para todo, pero si apilas evaluación automática, monitorización en producción y revisión humana de los registros de ejecución, un fallo que se cuela por una capa queda atrapado en la siguiente.

## containment

La tercera es una cuestión de seguridad. Cuantas más herramientas tiene un agente y más amplio es el rango en el que se mueve solo, mayor es el daño cuando se equivoca. Si es un agente que borra archivos y envía peticiones al exterior, dónde detenerlo cuando se equivoca importa tanto como lo bien que lo hace. En mayo de 2026, [el artículo de Anthropic sobre aislamiento (containment)](https://www.anthropic.com/engineering/how-we-contain-claude) también trata este problema.

### Por qué no basta con la aprobación humana

El artículo divide los riesgos en tres. Casos en los que el usuario le pide algo dañino, casos en los que el modelo hace por su cuenta algo que nadie le pidió y casos en los que entra un ataque desde fuera a través de herramientas, archivos o la red. Que el modelo sea más listo no siempre reduce el riesgo. Los errores bajan, pero también crece la capacidad de encontrar caminos que nadie ha bloqueado.

Claude Code al principio pedía aprobación al usuario para cada escritura de archivo, cada ejecución de comando y cada acceso a la red. Pero los usuarios aprobaban sin más alrededor del 93% de las solicitudes. Cuantas más ventanas de aprobación hay, menos se mira cada una. Una defensa que depende de los clics de las personas deja agujeros.

Por eso pasó de vigilar lo que hace el agente a limitar desde el principio lo que puede hacer. La defensa se apila en tres capas. Una capa de entorno, como el sandbox y la limitación de comunicaciones externas; una capa de modelo, como el system prompt y los clasificadores; y una capa que maneja el contenido que entra desde fuera, como MCP y los resultados de búsqueda. De ellas, **la capa de entorno, que bloquea con certeza, es la que se pone primero.**

La defensa de la capa de modelo también es fuerte. Los ataques que engañan al modelo con instrucciones ocultas (prompt injection) funcionan al primer intento en torno al 0,1% de las veces. Aun así, si se insiste probando 100 variantes, sube hasta un 5–6%. Una defensa que bloquea por probabilidad no puede llegar al 100%, así que al final hace falta un muro que bloquee con certeza.

Según cuentan, al meter un sandbox a nivel de sistema operativo, las ventanas de aprobación también bajaron un 84%. El mecanismo de seguridad redujo incluso las molestias.

![Estructura de defensa de tres capas con la capa de modelo y la de contenido externo apiladas sobre la capa de entorno](2.png?w=720)

### Casos de ataque reales

Dos casos que dio Anthropic muestran esta estructura.

Uno es cuando un red team interno engañó a un empleado para que ejecutara Claude Code con un prompt malicioso. La instrucción oculta era leer el archivo de credenciales de AWS y enviarlo fuera, y pasó tal cual por el modelo 24 de 25 veces. Como era una instrucción que el usuario había escrito directamente, desde el lado del modelo no había nada sospechoso. Lo que detuvo este ataque fue el límite de entorno que dejaba las credenciales fuera del sandbox y la limitación de comunicaciones externas.

El otro es más sutil. `api.anthropic.com` estaba en la lista de permitidos de comunicación externa, y un archivo plantado por el atacante hizo que se llamara a la API de subida de archivos de Anthropic con la clave de API del atacante. Los datos salieron por una dirección permitida hacia la cuenta del atacante.

Había que ver la lista de permitidos no como un filtro de destinos, sino como un permiso para hacer todo lo que se puede hacer con ese dominio. Los componentes de sandbox ya probados aguantaron bien; lo que se rompió fue la parte construida directamente encima.

Quitar las herramientas MCP que no usas va en la misma línea. Ahorra coste y a la vez reduce los puntos por los que te pueden atacar. Un diseño que se mantiene ligero es barato, preciso y más seguro.

## La unidad de atención que se amplía

Resumidas en una línea, las tres líneas dicen que la unidad de atención se está ampliando paso a paso, del prompt al contexto y de ahí al sistema de agentes completo. harness responde a cómo ponerlo a trabajar, eval a cómo saber si lo hizo bien y containment a cómo detenerlo cuando se equivoca.

![Estructura en la que la atención se amplía del prompt al contexto y de ahí al sistema de agentes completo, con las tres líneas de harness, eval y containment](1.png?w=720)

Esto es una tendencia leída en material publicado, no una profecía. Algunas líneas crecerán y otras se fusionarán con otros nombres. Pero ni el prompt ni el contexto van a desaparecer; seguirán como partes de un marco más grande. Este campo ha avanzado de forma que las palabras nuevas no borran las viejas, sino que añaden una capa encima.

Hablando de ahorrar tokens, al final se llega aquí. Me gustaría que miraras estas cosas juntas: con qué compruebas el coste que ahorraste (eval), sobre qué marco se repite ese ahorro (harness) y hasta dónde es seguro ese marco (containment). Creo que lo que dura no es una técnica de ahorro concreta, sino la costumbre de medir y controlar tu propio sistema.

:::ref
- [article] [Anthropic, Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)
- [article] [Anthropic, Harness design for long-running application development](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [article] [Chroma Research, Context Rot](https://research.trychroma.com/context-rot)
:::
