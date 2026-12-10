---
emoji: 🤖
title: 'Ingeniero frontend de IA'
seoTitle: 'Frontend en la era de la IA: especificar, verificar, decidir'
date: '2026-03-02'
updatedAt: '2026-12-10'
categories: frontend carrera IA
description: 'Si la IA escribe el código, ¿qué debe aprender un ingeniero frontend? El código sale antes, pero decidir sigue siendo humano: tres vías y habilidades.'
keywords: 'frontend en la era de la IA, desarrolladores en la era de la IA, vibe coding, agentic engineering, herramientas de programación con IA, Product Engineer, hoja de ruta profesional para frontend'
locale: es
translationOf: '260302'
sourceHash: 83b0e4e0ad5d8b87c4fbef0d44a84278d93145d786bbf65e413a9e95f1187863
---

Ahora que la IA escribe el código por nosotros, ¿qué debería cultivar un ingeniero frontend? Mi respuesta es esta. Lo que la IA ha acelerado es la velocidad de producir código; decidir qué construir y juzgar si lo construido es correcto sigue siendo cosa de las personas. Por eso intento dedicar más tiempo a escribir especificaciones, verificar el código que escribe la IA y entender el sistema en su conjunto.

Uno de los artículos que más me impresionó cuando era junior fue [«Hoja de ruta profesional para ingenieros frontend: tres vías de especialización para perfiles junior», de Hwidong Bae](https://kr.linkedin.com/posts/hwidongbae_%ED%94%84%EB%A1%A0%ED%8A%B8%EC%97%94%EB%93%9C-%EC%97%94%EC%A7%80%EB%8B%88%EC%96%B4-%EC%BB%A4%EB%A6%AC%EC%96%B4-%EB%A1%9C%EB%93%9C%EB%A7%B5-%EC%A3%BC%EB%8B%88%EC%96%B4%EB%A5%BC-%EC%9C%84%ED%95%9C-3%EA%B0%80%EC%A7%80-%EC%A0%84%EB%AC%B8%EC%84%B1-%ED%8A%B8%EB%9E%99-activity-7013888624140189696-XiIz). Divide la carrera de un ingeniero frontend en tres vías: especialización web, especialización en producto y especialización en operaciones. En aquel momento, mi mayor preocupación era qué habilidades cultivar en cada vía. Pero en menos de dos años, la propia preocupación cambió.

Últimamente, cuando hablo con otros ingenieros, oigo cosas como estas:

- "En la empresa adoptamos IA y, si le pasas un diseño, te lo hace casi todo. Es cómodo, pero..."
- "El mercado laboral está heladísimo."
- "Me da miedo hacer merge sin más del código que escribe la IA, pero revisarlo línea por línea mata la eficiencia, así que no sé qué hacer."

Yo también estoy pasando por lo mismo. Hace solo uno o dos años, la IA era como mucho una buena herramienta de apoyo; ahora no me imagino desarrollando sin ella (incluso mientras escribo esto le estoy pidiendo a Claude que investigue). Este artículo es una especie de continuación del de Hwidong Bae: mi visión de qué ha cambiado desde entonces y qué habilidades hay que sumar encima.

Es un campo que cambia tan rápido que puede que parte de esto ya esté desfasado cuando se publique. Si tienes objeciones o algo que debatir, cuéntamelo en los comentarios cuando quieras.

## Después del vibe coding

En febrero de 2025, el cofundador de OpenAI [Andrej Karpathy](https://x.com/karpathy/status/1886192184808149383) publicó esta frase en Twitter.

::::quote
:::translation
Hay un nuevo tipo de programación al que llamo «vibe coding»: consiste en dejarse llevar por completo por las vibraciones, abrazar el crecimiento exponencial y olvidar incluso que el código existe.
:::

:::original
There's a new kind of coding I call 'vibe coding', where you fully give in to the vibes, embrace exponentials, and forget that the code even exists.
:::
::::

El vibe coding es programar pasándole el teclado a la IA y limitándote a describir con palabras lo que quieres. En menos de un año, el término pasó a ser de uso común entre los desarrolladores de habla inglesa.

Un año después, en febrero de 2026, Karpathy propuso [cambiar el término por agentic engineering](https://thenewstack.io/vibe-coding-is-passe/). Si el vibe coding es decir lo que quieres y aceptar el resultado, el agentic engineering es que la persona primero diseña el sistema y fija las restricciones, y luego usa la IA para llevar a cabo rápido una implementación que ya tiene ordenada en la cabeza.

Si hace un año lo normal era "te hace todo lo que le pidas", ahora la capacidad de diseñar qué pedirle a la IA y cómo se ha convertido en una habilidad del ingeniero. [Addy Osmani](https://addyosmani.com/), de Google, dice lo mismo en su libro [Beyond Vibe Coding](https://www.amazon.com/Beyond-Vibe-Coding-AI-Era-Developer/dp/B0F6S5425Y): tú eres el desarrollador senior y la IA está ahí para acelerar tu criterio.

Las herramientas también van en esta dirección. v0, de Vercel, empezó como una herramienta para crear prototipos desde un proyecto vacío, pero ahora permite traer un repositorio de GitHub existente y le obliga a respetar el sistema de diseño. Vercel llama a esto el ["90% problem"](https://venturebeat.com/infrastructure/vercel-rebuilt-v0-to-tackle-the-90-problem-connecting-ai-generated-code-to): el 90% del desarrollo real ocurre dentro de código e infraestructura que ya existen.

## La ilusión de ir más rápido

Si te quedas aquí, parece que ahora basta con dar órdenes. Pero los datos cuentan una historia algo distinta.

En la [encuesta de Stack Overflow de 2025](https://survey.stackoverflow.co/2025/ai), la mayoría de los desarrolladores dijo que usa o piensa usar herramientas de IA. Sin embargo, el porcentaje que las ve con buenos ojos bajó, y cuanto más senior (más de 10 años de experiencia), menos confiaba en lo que produce la IA. Todo el mundo la usa, pero cada vez se fía menos.

El experimento de [METR](https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/), un instituto de investigación sin ánimo de lucro, es todavía más claro. Puso a desarrolladores open source con experiencia a hacer tareas reales y repartió al azar las tareas con IA y sin IA. Los desarrolladores esperaban ir más rápido con IA, y al terminar también sintieron que habían ido más rápido. Pero en realidad fueron **un 19% más lentos.** Descartaron más de la mitad del código que produjo la IA, revisar incluso el código descartado llevó tiempo, y corregir el código aceptado también.

La calidad del código tampoco es impecable. Cuando [Veracode](https://www.veracode.com/blog/genai-code-security-report/) hizo que más de 100 modelos de IA escribieran código, casi la mitad del código generado tenía vulnerabilidades de seguridad bien conocidas. En concreto, el porcentaje que no logró prevenir XSS (un ataque que inyecta scripts en la entrada del usuario) fue del 86%.

En frontend, esta cifra pesa. Muestra qué pasa si haces merge tal cual de un form input que escribió la IA. (Si has hecho alguna auditoría de seguridad frontend, ya te resulta incómodo y te preocupa escribir tú mismo `dangerouslySetInnerHTML`, así que uno que la IA haya colado sin avisar da todavía más miedo.)

## Lo que la IA reemplazó y lo que no

Lo que la IA reemplazó es el tecleo que hacían los propios desarrolladores. Hay que escribir menos boilerplate y código repetitivo, y con solo un diseño sale en minutos una pantalla que sigue las convenciones. El tiempo de buscar sintaxis y APIs también se ha reducido mucho.

En cambio, el criterio todavía no lo ha reemplazado. Más bien, todavía no lo hace tan bien como esperábamos. Cada persona tiene una habilidad distinta para usar la IA, pero aquí hablo de la experiencia media.

- **Pasar requisitos a especificaciones**: ordenar requisitos de negocio ambiguos en casos límite y estados
- **Entender el impacto en el sistema**: analizar cómo afecta este componente al tamaño del bundle o a la capacidad de respuesta de la página
- **Evaluación de seguridad y riesgos**: encontrar agujeros como el XSS que vimos antes
- **Coherencia con el sistema de diseño**: comprobar que un componente nuevo encaja con los tokens existentes, las reglas de accesibilidad y los patrones de interacción
- **Contexto de cliente y mercado**: saber por qué hace falta esta funcionalidad y en qué flujo de usuario debe entrar

[El artículo de yceffort](https://yceffort.kr/2026/02/frontend-engineering-in-ai-era) añade uno más: los sistemas son cada vez más complejos, pero el grado en que el equipo los entiende no avanza al mismo ritmo. El artículo lo llama deuda cognitiva (Cognitive Debt). Cuanto más rápido crece el código con la IA, más rápido se abre esa brecha, y cerrarla es trabajo de las personas.

Los desarrolladores no desaparecen. Cambia la forma de lo que hacían. El cuello de botella se ha movido de la velocidad de construir a la velocidad de decidir.

## La escalera del aprendiz

El artículo de Toss [«¿Serán reemplazados los desarrolladores por la IA?»](https://toss.tech/article/will-ai-replace-developers) plantea algo más serio. Más que reemplazar a las personas por completo, la IA está eliminando la escalera del aprendiz (apprenticeship ladder), por la que los juniors crecen empezando por tareas fáciles. Entonces, dentro de 10 o 20 años, cuando se jubilen los seniors de hoy, faltará gente capaz de diseñar sistemas complejos. (Creo que es un artículo muy bien escrito para una época llena de dudas.)

Si la "primera versión que funciona" que te da la IA es el 70%, el 30% restante hasta "una versión que se puede poner delante de usuarios reales" es cosa de las personas. La capacidad de completar ese 30% sale del tiempo que pasas manchándote las manos escribiendo tú mismo boilerplate y componentes sencillos. Si ese tiempo desaparece, desaparece también la gente capaz de completar el 30%.

[Evan Moon](https://evan-moon.github.io/2026/04/18/developers-who-stopped-growing-in-ai-era/) señala un problema parecido a nivel individual. Cuando la IA escribe el código por ti, el cerebro tiene mucho menos que hacer, y ese esfuerzo era justamente la materia prima del aprendizaje. Cuanto más cómodo estás, menos creces.

De las cinco capacidades del ingeniero excelente que enumeró Hwidong Bae (escribir buen código, maximizar el valor actual, decidir con datos, apoyar las decisiones de los compañeros y aprender de forma continua), la que más se tambalea ahora es la última, el aprendizaje continuo. No es que no quede nada que aprender; ha cambiado lo que hay que aprender. Antes aprendíamos a usar herramientas; ahora hay que aprender cómo funciona el sistema entero.

## Cambios en las tres vías

Entonces, ¿ya no tienen sentido las tres vías del artículo de Hwidong Bae? Creo que las vías siguen siendo válidas y que cada una ha cambiado un escalón.

### Vía de especialización web

En el artículo original, la vía de especialización web se agrupaba como Software Engineer. Son personas que profundizan en cómo funcionan el navegador y HTML, CSS y JS, y su arma era escribir código con más precisión que nadie.

La IA ha alcanzado la velocidad de escribir código. Pero la capacidad de evaluar con precisión el código que escribe la IA ha pasado a ser suya. Ante el mismo resultado, se ve de forma muy distinta:

- **Una persona sin perfil técnico que usa IA**: Está implementado como quería y funciona bien.
- **Un desarrollador que usa IA**: Funciona, pero esta dependencia puede dar problemas, y este patrón encaja mejor con las convenciones si se corrige así. Revisemos también las partes relacionadas.

Quienes encuentran agujeros como ese 86% de XSS son justamente estas personas. Por eso esta vía se desplaza hacia un rol senior responsable de la calidad de lo que produce la IA.

También hay trabajo nuevo: construir interfaces para servicios de IA, como una UI de chat que muestra en streaming las respuestas de un LLM, un botón para detenerlo a mitad o pantallas que renderizan poco a poco markdown y bloques de código. Integrar asistentes con herramientas como [Vercel AI SDK](https://sdk.vercel.ai/) o [MCP](https://modelcontextprotocol.io/) también entra aquí. Ahora hace falta gente que conozca la web a fondo y que además entienda cómo se comportan los LLM.

### Vía de especialización en producto

La vía de especialización en producto es la que más se ha beneficiado de la IA. Para quien conoce bien el mercado y a los clientes y se comunica a menudo con gente de fuera, la IA se ha convertido en un arma potente.

El nombre de esta vía también se ha asentado. El artículo original ya la llamaba Product Engineer, pero entonces el término me resultaba extraño. Hoy se ha llegado al punto de que [Vercel cambió todos los Fullstack Engineer de sus ofertas de empleo por Product Engineer](https://leerob.com/product-engineers). Lee Robinson, de Vercel, señala como cualidades de un Product Engineer la iteración rápida, hablar directamente con los clientes y el pragmatismo de descartar la tecnología que no ayuda a los objetivos del producto.

Pero a esta vía es fácil verla solo como "gente que construye rápido", y ese riesgo ha crecido desde la llegada de la IA, porque ahora cualquiera puede añadir funcionalidades rápido con IA. Lo que distingue a un Product Engineer es definir con precisión el problema del cliente y comprobarlo rápido con la solución más pequeña.

En la misma línea, Design Engineer se está convirtiendo en un puesto oficial. Vercel está [contratando ingenieros de diseño como vía oficial](https://cjroth.com/blog/2026-02-18-building-an-elite-engineering-culture). Como la IA dibuja pantallas rápido, se han vuelto más valiosas las personas que deciden qué dibujar y comprueban que el resultado encaja con el sistema de diseño.

### Vía de especialización en operaciones

La vía de especialización en operaciones es la que más está cambiando. El artículo original la agrupaba como Full-Stack Engineer y la describía como personas interesadas en la estructura del proyecto, los tests y el despliegue, que manejan ellas mismas APIs e infraestructura sencillas y cubren los huecos de la organización. A eso se suma ahora un trabajo nuevo: operar los propios agentes de IA.

Addy Osmani señaló como una de las [tendencias de 2026](https://beyond.addy.ie/2026-trends/) diseñar y operar sistemas que hagan trabajar juntos a varios agentes de IA. A mi modo de ver, esto es lo nuevo que deben manejar los ingenieros de esta vía:

- **MCP**: un estándar para conectar la IA con herramientas externas
- **Gobernanza de IA**: gestionar quién puede usar la IA y con qué información, y vigilar que no se filtren secretos
- **Evaluación de agentes**: pipelines que puntúan automáticamente lo que producen los agentes
- **Puertas de IA**: mecanismos que revisan automáticamente la seguridad y la calidad antes de hacer merge de un PR

Las trayectorias senior que el artículo original enumeraba para esta vía (equipo de plataforma, tech lead, TPM, CTO) siguen siendo válidas. Puedes pensar que a ellas se suman puestos como responsable de infraestructura de desarrollo con IA o ingeniero de productividad de desarrolladores.

## Habilidades que ahora importan más

También hay habilidades que se han vuelto más importantes para todos, sea cual sea la vía. En principio quería pensar en los próximos cinco años, pero al ritmo actual hasta un año se hace largo, así que reduje el horizonte más o menos al año que viene.

### Especificaciones

Cuando trabajas con IA, programar empieza por la especificación. La capacidad de escribir con precisión qué le vas a pedir a la IA se ha vuelto más importante que el código.

Una especificación no tiene por qué ser un documento grandioso. Bastan tests que describan el comportamiento esperado, historias de Storybook que recojan los escenarios de un componente y tipos que definan la forma de los datos. Se trata de dejar preparados de antemano los criterios para comprobar automáticamente lo que produce la IA. Si programas con IA sin esto, los problemas se acumulan.

### Verificación

La IA produce con total seguridad código que parece plausible pero está mal. Por eso la capacidad de revisar rápido y con precisión el código que escribe la IA es clave. Eso implica comprobar que no se olvidó el tratamiento de la entrada ni los tokens CSRF, que se puede usar con el teclado y que no hay problemas de coste de renderizado ni de tamaño del bundle.

Subir a un PR el código que soltó la IA sin revisarlo es dejación de funciones de un ingeniero. Quien pulsa el botón de merge sigue siendo una persona, y esa responsabilidad no se puede pasar a la IA. Que los seniors confíen menos en la IA probablemente se deba a que tienen ojo para cazar estos detalles.

### Comprensión del sistema

La IA maneja bien un archivo cada vez, y también es muy buena captando el flujo y las relaciones del código. Pero la IA tiende a quedarse en corregir rápido los síntomas, mientras que los desarrolladores capaces buscan la causa de raíz. Igual que ha aumentado la velocidad a la que cambia el código, hay que elevar a propósito el grado en que el equipo entiende el sistema. Reservar momentos para revisar juntos la arquitectura es una forma.

### Saber manejar la IA

Manejar la IA también se ha convertido en una habilidad que hay que aprender aparte. Más allá de escribir buenos prompts, hay que saber dividir el trabajo en unidades pequeñas, elegir qué modelo usar en cada tarea y cómo dar marcha atrás cuando un agente falla.

### Context engineering

El context engineering es diseñar qué información mostrarle a la IA, con qué forma y en qué cantidad. Desde mediados de 2025, [Karpathy y el CEO de Shopify, Tobi Lütke, empezaron a usar el término](https://www.faros.ai/blog/context-engineering-for-developers).

En la práctica es esto: escribir las convenciones del proyecto, los principios de arquitectura y lo que no se debe hacer en un archivo como CLAUDE.md, mostrar solo los archivos relevantes en lugar de todos, y separar la planificación, la implementación y la verificación en sesiones distintas para que no se mezclen.

[El artículo de Anthropic](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents) lo llama la nueva ingeniería de prompts. Quiere decir que se ha vuelto más importante preparar un entorno en el que la IA reciba siempre buena información que escribir un buen prompt de una vez.

## Cómo estudio yo

El aprendizaje continuo sigue siendo importante, pero tiene que cambiar dónde ponemos el tiempo.

Hay cosas a las que antes dedicaba mucho tiempo y que ahora puedo recortar. Y, al contrario, hay estudio que había dejado para más tarde porque era difícil o llevaba mucho tiempo.

Escribir especificaciones de tests, herramientas de medición de rendimiento como [Lighthouse](https://developer.chrome.com/docs/lighthouse), la accesibilidad ([WCAG](https://www.w3.org/WAI/standards-guidelines/wcag/)) y la seguridad ([OWASP Top 10](https://owasp.org/www-project-top-ten/)) son de ese tipo. También hay cosas que aprender desde cero, como Vercel AI SDK, MCP o la UI en streaming. **Lo importante es saber qué habilidades necesitas y repartir el tiempo en consecuencia.**

También gestiono de forma consciente el tamaño de los PR. La IA suelta cientos de líneas por minuto, así que si no controlas el tamaño de los PR y el ritmo de merge, la revisión de código se viene abajo. Según el [análisis de Qodo](https://www.qodo.ai/blog/5-ai-code-review-pattern-predictions-in-2026/), tras adoptar IA, el tamaño de los PR creció un 18%, los incidentes por PR un 24% y la tasa de fallos de cambios un 30%. Si escribes mucho y haces merge de golpe, cuesta seguir el flujo y reflejar la intención. Por eso divido el trabajo en unidades pequeñas.

Una o dos horas al día escribo código sin IA. Dibujo la arquitectura a mano o leo yo mismo, línea a línea, código que no conozco. (Yo también escribo código sin IA todos los días en las horas de modorra después de comer. Es un rato para no alejarme de la familiaridad de antes.)

No es solo para no olvidar la forma antigua. Durante el tiempo en que la IA hace el trabajo por mí, mi profundidad no crece. El ojo para verificar y la capacidad de entender sistemas solo llegan con el tiempo que has pasado peleándote tú mismo con las cosas.

## La conclusión del artículo original

He escrito mucho, pero la imagen del ingeniero frontend que sobrevive en la era de la IA no es muy distinta de la conclusión del artículo original. Estas eran las tres cosas que señalaba de un buen senior:

- Se esfuerza por ser fiel a los fundamentos.
- Aunque no sea un líder explícito, influye con un comportamiento ejemplar.
- No se conforma con terminar el trabajo asignado, sino que mira el contexto alrededor y genera un gran impacto.

Llevado a hoy, quedaría así:

- Es fiel a los fundamentos que hay más allá del código que hace la IA (la web, los sistemas, el dominio).
- Marca él mismo la dirección en vez de dejársela a la IA.
- No usa la IA solo como herramienta de productividad personal, sino para desatascar los puntos donde el equipo y el sistema están bloqueados.

El agentic engineering del que habla Karpathy es la misma historia. Quien diseña el sistema y fija las restricciones es la persona, y la IA acelera la implementación. Aunque cambien las herramientas, el volante está en manos humanas.

Hay quien hace merge de una pantalla que la IA hizo en una hora diciendo "funciona, así que listo", y hay quien dedica 30 minutos más a comprobar si esa pantalla encaja con la accesibilidad, la seguridad, el rendimiento y el sistema. Dentro de un año, quien será reconocido como senior es el segundo. Entre el 70% que funciona y el 30% que de verdad se puede usar, sobrevive quien se sitúa del lado del 30%.

Espero que tú también encuentres tu propia respuesta a la pregunta "¿Y ahora qué más tengo que estudiar?". Nadie sabe la respuesta correcta, pero de algo estoy bastante convencido: cuanto más escribe la IA el código, más sobrevive quien mira más allá del código. Me gustaría volver a escribir dentro de un año sobre cómo ha cambiado este panorama. (Si dentro de un año este artículo parece demasiado obvio o anticuado, quizá signifique que lo hicimos bien.)
