---
emoji: 🗣️
title: 'Lenguaje compartido'
seoTitle: 'Comunicación entre disciplinas: ubiquitous language'
date: '2026-07-23'
updatedAt: '2026-12-10'
categories: colaboración dominio DDD comunicación
description: 'Cuando product manager y developer usan una palabra con distinto sentido: por qué es lo normal, ubiquitous language, grounding y Example Mapping.'
keywords: 'ubiquitous language, lenguaje compartido dominio, comunicación entre disciplinas, cómo definir requisitos, comunicación product manager developer, grounding common ground, Example Mapping, breadboarding, bounded context, seguridad psicológica equipo de desarrollo'
locale: es
translationOf: '260723'
sourceHash: 3d8d03d041e6a9a3c43bdbebf4d73df568bf17542ac980221441e02624b3c8a8
---

Es frecuente que un product manager y un developer usen la misma palabra para referirse a cosas distintas. Este artículo repasa por qué ocurre ese desajuste y qué puede hacer un developer en ese mismo momento.

La conclusión a la que llegué es que no es solo un problema de actitud. Dentro de una organización es natural que la misma palabra se entienda de formas distintas, y mantenerla alineada exige un esfuerzo deliberado. Para eso existe lo que DDD llama ubiquitous language (lenguaje compartido), y también hay algunas herramientas que se pueden usar en una reunión desde ya.

Llegué a este tema por el artículo de James Samuel [Las actividades diarias de los líderes de ingeniería](https://softwareleads.substack.com/p/engineering-leaders-day-to-day-activities). El autor divide el trabajo de un líder en seis actividades y trata primero la recopilación de información, porque toda decisión empieza por saber con precisión qué está pasando ahora.

![Seis círculos enlazados: recopilar información, planificar, liderar, influir en decisiones, decidir y compartir información](1.png)

Algún día me gustaría asumir un rol de liderazgo, y al leer esa parte pensé que lo que corresponde a la recopilación de información de un líder, en el trabajo de alguien que ejecuta, es entender los requisitos. La forma en que manejo los requisitos ahora probablemente será la forma en que maneje la información de una organización más adelante. Por eso, en lugar de liderazgo, escribo sobre cómo comunicarse hoy con otras disciplinas desde el trabajo diario.

## Misma palabra, distintos significados

En su artículo [Bounded Context](https://martinfowler.com/bliki/BoundedContext.html), Martin Fowler pone el ejemplo de una compañía eléctrica. Allí la palabra "meter" significaba cosas ligeramente distintas en cada parte de la organización. Podía ser la conexión entre la red y una ubicación, la conexión entre la red y un cliente, o el contador físico en sí. Buena parte de los desajustes que he vivido tenían esta forma.

No pasa porque los asistentes a la reunión no sepan reunirse. Cuando una organización tiene contextos distintos dentro, es natural que la misma palabra se divida.

Y esa diferencia no se queda en la conversación. En su artículo de 1968 [How Do Committees Invent?](https://melconway.com/Home/Committees_Paper.html), Mel Conway escribió que, en la medida en que una organización no puede cambiar fácilmente su estructura de comunicación, esa estructura queda impresa en lo que diseña. Si cada uno construye entendiendo de forma distinta el alcance de "meter", la diferencia queda en los nombres de tablas, en los campos de las respuestas de la API y en los textos de la interfaz. A partir de ahí, corregirlo cuesta muchísimo más que haber tenido una conversación más.

Desde la ciencia cognitiva se dice lo mismo. El artículo de 1991 de Herbert Clark y Susan Brennan [Grounding in Communication](https://web.stanford.edu/~clark/1990s/Clark,%20H.H.%20_%20Brennan,%20S.E.%20_Grounding%20in%20communication_%201991.pdf) pone como ejemplo un dúo de piano. Los dos intérpretes tienen que suponer que ya comparten mucho para poder empezar a tocar juntos. Los autores llaman common ground a ese conocimiento, creencias y supuestos mutuos, y dicen que toda colaboración se apoya en él.

**Si se ponen las dos ideas lado a lado, que los términos no coincidan no es un accidente sino el estado por defecto.** Estar alineados es, al contrario, la excepción que hay que mantener con esfuerzo. Entonces la pregunta que queda es quién pone ese esfuerzo y cómo.

## El lenguaje compartido y la parte del developer

En Domain-Driven Design, publicado en 2003, Eric Evans propone un **lenguaje compartido** (ubiquitous language). Se suele resumir como "developers y expertos de dominio deben usar los mismos términos", pero el libro es más concreto. Pide que el equipo se comprometa a usar el mismo lenguaje de forma implacable en todas sus conversaciones y en el código. Y después viene la frase que para mí fue la más importante.

::::quote
:::translation
Los expertos de dominio objetan los términos o estructuras que resultan torpes o inadecuados para transmitir el entendimiento del dominio, mientras que los developers vigilan la ambigüedad o la inconsistencia que hará tropezar al diseño.
:::

:::original
Domain experts object to terms or structures that are awkward or inadequate to convey domain understanding, while developers watch for ambiguity or inconsistency that will trip up design.
:::
::::

Al leer esta frase repensé mi papel. Hasta entonces me veía como el que recibe en las reuniones de requisitos. Creía que mi trabajo era recibir con exactitud lo que se decidía y implementarlo.

Pero la parte del developer que describe Evans es encontrar primero los puntos ambiguos y devolverlos.

Evans también dice cómo encontrar la ambigüedad. Si se usa el término una y otra vez en la conversación, salen a la luz las partes que cada uno entendió de forma distinta.

Por muy atentamente que se lea un documento de especificación, no se ve que "meter" significa varias cosas. Solo se divide cuando se aplica la palabra a casos reales varias veces. Es entonces cuando surge una pregunta como "¿Con qué sentido están entendiendo meter los demás?".

## Por qué dejamos de preguntar

Aun así, hay veces que, sabiendo esto, no preguntamos una y otra vez. El artículo de Clark y Brennan explica por qué.

Los autores llaman grounding al proceso de alinear el entendimiento mutuo, y dicen que las personas intentan poner en ese proceso solo el esfuerzo necesario. Lo llaman el principio del mínimo esfuerzo colaborativo. Pero qué cuesta esfuerzo cambia mucho según el medio. Una comprobación que es fácil cara a cara puede ser difícil o mucho más costosa en otro medio.

El artículo se escribió en 1991 y compara medios como la conversación cara a cara, el teléfono y las cartas. No trata Slack ni Notion. Lo que sigue es mi interpretación al aplicar ese marco a los canales de trabajo actuales.

En un entorno donde la especificación llega por escrito y se confirma por escrito, mandar un mensaje por cada punto dudoso cuesta mucho. No sabes cuándo llegará la respuesta, y te preocupa que preguntar varias veces haga parecer que no lo entendiste. Así que, de forma natural, sigues adelante con tu propia interpretación.

Según el principio, las personas solo eligen una forma más barata de comprobar; no dejan de comprobar. Abandonar la comprobación y seguir con una suposición es que el grounding ha fallado. Y que la suposición era errónea solo se descubre cuando la implementación ya está terminada.

## Cuándo basta con entender

Dicho esto, no se puede preguntar por cada cosa dudosa. Nunca he visto a nadie hacerlo.

El artículo también da un criterio para esto. Se llama grounding criterion: el estado en que ambas partes creen que se entienden lo suficiente para el propósito actual. Los autores añaden que el entendimiento perfecto es imposible de entrada.

**No hace falta entender los requisitos a la perfección; basta con que ambos puedan creer que se entienden lo suficiente para lo que se está haciendo ahora.** Y si cambia el propósito, cambia también el criterio.

En la práctica, esto se convierte en el criterio para decidir con cuánto detalle comprobar. Si todavía se está buscando la dirección y uno se aferra a "¿Qué significa meter aquí?", la conversación no avanza. En esa etapa basta con acordar qué se quiere hacer y por qué.

En cambio, justo antes de empezar a implementar, esa pregunta tiene que aparecer sí o sí. Si en ese momento no se puede confiar en que todos imaginan el mismo alcance para "meter", el código se acumula sobre una premisa equivocada.

Por eso trato la misma ambigüedad de forma distinta según la etapa en la que estemos. Mientras se busca la dirección, la anoto en una lista y sigo; justo antes de implementar, abro esa lista y voy cerrando los puntos uno por uno. Posponer una comprobación no es lo mismo que renunciar a ella.

Si en cada reunión cada uno cree que se está en una etapa distinta, la conversación se desajusta. Team Topologies, de Matthew Skelton y Manuel Pais, divide la colaboración entre equipos en modos como descubrir algo nuevo juntos o que un lado use lo que construyó el otro. En origen es un tema de diseño organizativo, pero a mí me resultó útil aplicarlo a una sola reunión.

Si el product manager cree que la reunión es para transmitir lo decidido pero el developer cree que es para buscar juntos, las preguntas del developer suenan a ganas de poner pegas. Al revés, si el developer vino a recibir una especificación cerrada pero el product manager aún estaba explorando, el developer se frustra porque no hay especificación.

Por eso, últimamente pregunto esto al principio de la reunión: "¿Esto todavía está abierto o estamos aquí para confirmar lo que ya se decidió?". Esa sola pregunta cambia la conversación que sigue.

## Desajuste de resolución

Aunque se alinee la etapa, queda un problema. Otro desajuste que he vivido a menudo es hablar con resoluciones distintas.

Los requisitos que un product manager entrega en frases suelen ser demasiado abstractos. Una frase como "Que el usuario pueda consultar su historial de reservas cómodamente" no dice cuántas pantallas hay ni de dónde se pasa a dónde. En cambio, el diseño de un diseñador es demasiado concreto. Con los colores de los botones y los márgenes ya fijados, cuesta hablar de "¿Es correcto este flujo?".

En Shape Up, Ryan Singer, de Basecamp, propone el [breadboarding](https://basecamp.com/shapeup/1.3-chapter-04) como forma de llenar ese hueco. La razón es que dibujar wireframes o diseños desde el principio te encierra en los detalles y te impide pensar en amplio. El nombre viene de la breadboard de la electrónica: un prototipo que tiene todos los componentes y conexiones pero ninguna carcasa.

En una breadboard se dibujan solo tres cosas: las pantallas a las que el usuario puede ir (places), lo que el usuario puede pulsar o introducir (affordances) y las líneas que muestran adónde lleva cada acción al usuario (connection lines).

Me gustó este método porque el developer puede dibujarlo por sí mismo. No hace falta pedirle al product manager que escriba más detalle ni esperar el diseño del diseñador. Puedes dibujar en el momento el flujo tal como lo entiendes y devolverlo: "Lo entendí así, ¿es correcto?".

Es una forma práctica de hacer la parte del developer que describe Evans. Un dibujo puede reemplazar varias rondas de comprobaciones por escrito.

Pero mantener esa resolución es más difícil de lo que parece. Mientras dibujas el flujo, acabas bajando a conversaciones como "¿No quedaría mejor este botón abajo a la derecha?". A mí también me ha pasado varias veces. Cuando se baja así, ya no se habla de "¿Es correcto este flujo?", y si el flujo cambia después, toda la discusión sobre la posición del botón se tira a la basura.

Por eso, en esta etapa intento mantener a propósito un dibujo feo. Si es solo cajas, flechas y nombres, la otra persona no señala detalles y reacciona solo al flujo. (Contener las ganas de dibujarlo bonito es más difícil de lo que parece)

Así como el código tiene niveles de abstracción, la conversación también los tiene. La parte del código la traté en [Abstracción](/260201).

## Reglas, ejemplos y preguntas

Otra forma de alinear la resolución es darle una estructura a la propia discusión. En 2015, Matt Wynne, que lideró el proyecto Cucumber, presentó [Example Mapping](https://cucumber.io/blog/bdd/example-mapping-introduction/). Él cree que muchos equipos encuentran difíciles las discusiones de requisitos porque, sin estructura, se alargan y se vuelven tediosas.

A mí me pasaba. Cuando una reunión de requisitos se alarga, la siguiente intentas acabarla pronto, y si la acabas pronto, lo dudoso se queda como estaba.

Example Mapping divide la discusión con tarjetas de cuatro colores.

- **Amarilla**: la funcionalidad que se trata ahora
- **Azul**: una regla o criterio de aceptación de esa funcionalidad
- **Verde**: un ejemplo concreto que ilustra una regla
- **Roja**: una pregunta cuya respuesta no se conoce

**Creo que la tarjeta roja es la más importante de todas.** La tarjeta roja convierte "no lo sé" en un resultado oficial de la reunión. Así, decir que no se sabe también queda como algo que la reunión logró.

En una reunión sin tarjetas rojas, cuando aparece un punto dudoso hay dos opciones. Aferrarse a él ahora y alargar la reunión, o seguir adelante e interpretarlo solo más tarde. Como vimos antes, las personas suelen elegir lo segundo.

Con las tarjetas aparece una tercera opción: anotarlo y seguir adelante, pero sin dejar que desaparezca.

Las tarjetas verdes hacen algo parecido. Si solo se escribe la regla, todos están de acuerdo, pero en cuanto se intenta escribir un ejemplo, las interpretaciones se dividen. Es el "si se usa una y otra vez, sale a la luz" de Evans convertido en formato de reunión.

Si se pide añadir tres ejemplos por regla, normalmente en uno de ellos sale un "¿Eh? ¿Y qué pasa en este caso?". (En mi experiencia, una reunión en la que esa pregunta no aparece parecía que todos lo habían entendido, pero en realidad cada uno lo había entendido de forma distinta)

## Un espacio para lo que no se sabe

Pero sacar una tarjeta roja no es fácil. Aquí hay que hablar de seguridad psicológica.

En un [artículo](https://web.mit.edu/curhan/www/docs/Articles/15341_Readings/Group_Performance/Edmondson%20Psychological%20safety.pdf) de 1999, Amy Edmondson definió la seguridad psicológica del equipo. Es la creencia compartida entre los miembros de que en este equipo está bien decir que no se sabe algo, expresar una opinión contraria o admitir un error. El artículo estudió equipos de una empresa manufacturera y mostró que cuanto más fuerte era esta creencia, más preguntaban y aprendían unos de otros, y que ese comportamiento estaba relacionado con el rendimiento del equipo.

Lo que me pareció más útil del artículo es la frase justo después de la definición. Dice que esta creencia suele ser tácita, así que ni las personas ni el equipo le prestan atención directa.

A partir de aquí es una suposición mía. El artículo solo dice que la creencia es tácita; no receta crear un formato por ello. Pero he visto muchas veces que lo tácito no cambia por declaración. Decir "En nuestro equipo se puede preguntar lo que no se sabe" casi nunca cambia mucho.

Por eso creo que la tarjeta roja importa. Si se convierte el "no lo sé" en un espacio dentro de un formato, llenar ese espacio pasa a ser un procedimiento y no un acto de valentía.

Por supuesto, en un equipo que no es seguro, el espacio de la tarjeta roja también quedará vacío. No pretendo decir que esta herramienta cree seguridad. Pero si hay un espacio, se ve el hecho de que está vacío. Surge la oportunidad de preguntar si está vacío porque nadie desconocía nada o porque costaba decirlo.

![Formato del Bounded Context Canvas dividido en propósito, clasificación estratégica, lenguaje ubicuo, supuestos, métricas de verificación y preguntas abiertas](3.jpg)

La misma idea está en formatos de documentos reales. El [Bounded Context Canvas](https://github.com/ddd-crew/bounded-context-canvas), creado por la comunidad DDD, es un formato para diseñar y documentar un área de un sistema, y tiene espacios separados para el lenguaje compartido, para los supuestos y para las preguntas que aún no tienen respuesta.

Creo que es la forma más realista de abordar los problemas de comunicación. No intenta cambiar la actitud de las personas; da un espacio a lo que cuesta decir. Una buena estructura no exige a las personas que lo hagan bien; les facilita hacerlo bien.

## Para terminar

Cuando la comunicación con otras disciplinas se desajusta, normalmente no es solo un problema de actitud. Si una organización tiene contextos distintos, que la misma palabra se divida es el estado por defecto, y mantenerla alineada cuesta esfuerzo. El lenguaje compartido es la forma de poner ese esfuerzo, y dentro de él la parte del developer es encontrar los puntos ambiguos y devolverlos.

Pero devolverlos exige esfuerzo, y las personas intentan reducirlo. Por eso, en lugar de depender de la fuerza de voluntad, decidí usar tres cosas. Primero pregunto si la reunión todavía está abierta, dibujo el flujo a grandes rasgos y lo devuelvo, y dejo dentro del formato de la reunión un espacio para anotar lo que no se sabe.

Todavía no soy líder, y lo que escribí aquí tampoco lo he comprobado desde ese puesto. Con otro tamaño de equipo u otra cultura organizativa, habrá cosas que no funcionen. Aun así, creo que la forma en que maneje la información más adelante será una versión crecida del hábito con el que manejo los requisitos ahora. Por eso, últimamente intento no avergonzarme tanto como antes de preguntar "¿Qué significa eso?" en las reuniones.

Si te viene a la cabeza una palabra con la que asentiste en una reunión reciente pero de la que en realidad no estabas seguro, te recomiendo usarla una vez más la próxima vez. Si se usa una y otra vez, sale a la luz.

:::ref
- [article] [Martin Fowler, Ubiquitous Language](https://martinfowler.com/bliki/UbiquitousLanguage.html)
- [docs] [Eric Evans, Domain-Driven Design Reference](https://www.domainlanguage.com/ddd/reference/)
- [docs] [Team Topologies, Key Concepts](https://teamtopologies.com/key-concepts)
- [docs] [Basecamp, Shape Up: Set Boundaries](https://basecamp.com/shapeup/1.2-chapter-03)
- [article] [Alberto Brandolini, EventStorming](https://www.eventstorming.com/book/)
- [article] [Stefan Hofer, Henning Schwentner, Domain Storytelling](https://domainstorytelling.org/)
- [article] [Gojko Adzic, Specification by Example](https://gojko.net/books/specification-by-example/)
:::
