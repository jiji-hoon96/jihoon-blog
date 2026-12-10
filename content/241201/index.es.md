---
emoji: 🔧
title: '¿Puede Biome reemplazar a ESLint y Prettier?'
seoTitle: 'Biome vs ESLint vs Prettier: velocidad y migración'
date: '2024-12-01'
updatedAt: '2026-12-10'
categories: frontend JavaScript
description: 'Evaluamos Biome para sustituir ESLint y Prettier. En un mismo proyecto, el lint tardó 0,79 s frente a 16,32 s. Instalación, por qué es rápido y límites.'
keywords: "Biome vs ESLint, Biome vs Prettier, migración a Biome, comparativa de linters JavaScript, linter basado en Rust, herramientas de desarrollo frontend"
locale: es
translationOf: '241201'
sourceHash: e2a6489a312b1a3e1f811d571c9fdc7bbcfffe12cb59b71f3fafd7565aa5384d
---

Mi equipo evaluó Biome como herramienta para usar en lugar de ESLint y Prettier, y decidimos adoptarlo. Este artículo recoge qué es Biome, cuánto más rápido es que ESLint y Prettier en el mismo proyecto y por qué. Al medirlo yo mismo, la mayor diferencia apareció en el lint: Biome tardó 0,79 segundos y ESLint, 16,32 segundos.

Todo empezó por el estilo de código. Los miembros del equipo usaban IDE distintos, como WebStorm y VSCode, así que era difícil mantener un estilo de código uniforme y había que gestionar archivos de configuración separados para cada IDE. Además, por las diferencias de formato, en las revisiones de código salían a menudo comentarios que no tenían nada que ver con la lógica.

En ese momento, las reglas de formato de ESLint pasaron a estar en Deprecated y tuvimos que buscar otra forma. Para usar Prettier y ESLint juntos había que añadir más configuración para que las dos herramientas no chocaran, y @stylistic/eslint-plugin-ts todavía estaba en una fase inicial de la comunidad, así que era difícil fiarse de su estabilidad. Por eso empezamos a interesarnos por Biome.

## Qué es Biome

Biome es una toolchain para proyectos web que hace el formateo y el linting con una sola herramienta. Maneja JavaScript, TypeScript, JSX, CSS, JSON y GraphQL. La idea es hacer con un solo binario el trabajo que ESLint y Prettier se repartían.

Biome nació como una bifurcación de una herramienta llamada Rome. En 2023, la empresa que desarrollaba Rome despidió a todos sus empleados y archivó el repositorio, así que los principales contribuidores hicieron un fork del proyecto y lo relanzaron como Biome en agosto de 2023.

Su rasgo más destacado es que está hecho en Rust. Más adelante veremos qué diferencia supone eso para la velocidad.

## Por qué elegimos Biome

Primero, es una sola herramienta. Usando ESLint y Prettier juntos había que añadir configuración como `eslint-config-prettier` para que las reglas de las dos herramientas no chocaran. Biome es una sola herramienta desde el principio, así que no necesita esa configuración.

Lo siguiente es la velocidad. Según el benchmark oficial, es unas 35 veces más rápido que Prettier y unas 15 veces más rápido que ESLint.

![Comparación de velocidad de formateo de la web oficial de Biome. Biome 0,41 s, Prettier 14,35 s](1.png)

Por último, migrar es relativamente fácil. Biome afirma que su formateo coincide en un 97% con el de Prettier, e incluye las reglas principales de ESLint y las de plugins muy usados como `eslint-plugin-react-hooks` y `eslint-plugin-jsx-a11y`.

## Instalación y configuración

La configuración es sencilla. La [documentación oficial](https://biomejs.dev/guides/getting-started/) lo explica con claridad.

Primero, instala Biome.

```bash
npm install --save-dev --save-exact @biomejs/biome
```

Después, crea el archivo de configuración.

```bash
npx @biomejs/biome init
```

Así se genera `biome.json`. Ahí escribes las reglas de formateo y linting del equipo.

Instala también la extensión del IDE. En VSCode, instala [VSCode Biome](https://marketplace.visualstudio.com/items?itemName=biomejs.biome); en WebStorm, el plugin [WebStorm Biome](https://plugins.jetbrains.com/plugin/22761-biome).

Por último, si añades la configuración de abajo al `settings.json` de VSCode, el formateo y el linting se aplican cada vez que guardas.

```json
{
  "editor.defaultFormatter": "biomejs.biome",
  "editor.codeActionsOnSave": {
    "quickfix.biome": "explicit",
    "source.organizeImports.biome": "explicit"
  }
}
```

## Resultados de la comparación directa

Decir que es rápido no basta para hacerse una idea, así que comparé directamente Biome con ESLint y Prettier en el mismo proyecto. En el servidor de desarrollo y en el build la diferencia fue pequeña; en el lint se disparó. En todas las imágenes de abajo, Biome está a la izquierda y ESLint y Prettier a la derecha.

### Arranque del servidor de desarrollo de Vite

![Servidor de desarrollo de Vite con Biome listo en 506ms](biome1.png)  ![Servidor de desarrollo de Vite con ESLint y Prettier listo en 630ms](lint1.png)

Biome tardó 506ms y ESLint y Prettier, 630ms. Biome fue un 20% más rápido aproximadamente.

### Build de Vite

![Build de Vite con Biome que tardó 117,13 s](biome2.png) ![Build de Vite con ESLint y Prettier que tardó 131,48 s](lint2.png)

Biome tardó 117,13 segundos y ESLint y Prettier, 131,48 segundos. Biome fue un 10% más rápido aproximadamente.

### Lint

![Lint de Biome que tardó 0,79 s](biome3.png) ![Lint de ESLint que tardó 16,32 s](lint3.png)

La mayor diferencia apareció en el lint. Biome tardó 0,79 segundos y ESLint, 16,32 segundos: **Biome fue unas 20 veces más rápido.**

La diferencia que se nota cada vez que guardas durante el desarrollo ya es grande, pero cuando la CI revisa cientos de archivos, la brecha se amplía todavía más.

![Patricio apoyando la barbilla en la mano, pensando concentrado](3.jpeg)

Mmm...

## Por qué es rápido

"Es rápido porque está hecho en Rust" es cierto, pero no basta como explicación. Yo también solo sabía que era rápido por estar basado en Rust, pero al investigar encontré algunas razones más.

### Rust como lenguaje

| ![Comparación del uso medio de CPU según el número de conexiones simultáneas. Node.js se queda dentro de un núcleo y Rust usa varios](5.webp) | ![Comparación del uso medio de memoria en las mismas condiciones. Rust usa mucha menos](6.webp) |
| --- | --- |

Las imágenes de arriba comparan servidores hechos con Node.js y con Rust en las mismas condiciones. El de Rust usa más núcleos de CPU y mucha menos memoria.

Rust gestiona la memoria sin recolector de basura. Por eso no hay pausas mientras el programa se ejecuta para limpiar la memoria que no se usa.

ESLint y Prettier están hechos en JavaScript y se ejecutan sobre Node.js. El motor V8 optimiza JavaScript, pero no puede evitar del todo el coste de la recolección de basura.

### Un solo análisis sintáctico

Biome lee el código una sola vez para construir el árbol sintáctico y usa ese árbol tanto para el formateo como para el linting.

Si usas ESLint y Prettier juntos, ESLint lee el código y construye un árbol, y Prettier vuelve a leer el mismo código y construye otro árbol. En la práctica, el mismo archivo se analiza dos veces.

### Procesamiento en varios hilos

Biome reparte los archivos entre varios hilos y los procesa a la vez. Divide el trabajo en unidades pequeñas que van tomando los hilos libres, así que usa los núcleos de CPU de forma equilibrada.

Node.js se ejecuta por defecto en un solo hilo. Se pueden usar varios hilos con Worker Threads, pero crear hilos e intercambiar mensajes entre ellos cuesta más.

![Diagrama que compara el procesamiento síncrono y el asíncrono. En el síncrono se alternan petición y respuesta; en el asíncrono se envían las peticiones seguidas y luego se reciben las respuestas](7.png)

### Un árbol sintáctico que usa menos memoria

![Ejemplo de árboles sintácticos que representan el operador unario -1 y el operador binario 1 + 2 con nodos de operador y nodos de entero](4.svg)

Biome usa un árbol sintáctico que conserva tal cual los comentarios y los espacios, y agrupa los nodos del árbol en un mismo lugar de la memoria. Por eso usa menos memoria y puede recorrer el árbol más rápido.

En las herramientas hechas en JavaScript, cada nodo es un objeto separado, así que la memoria queda dispersa y el recolector de basura tiene más que limpiar.

## Qué revisar antes de adoptarlo

La velocidad de Biome y su configuración sencilla son sin duda atractivas. Pero no creo que meterlo en todos los proyectos sea siempre la respuesta correcta.

Biome encaja bien en estos casos:

- El código base es grande y la velocidad de build y de lint importa
- Quieres reducir el tiempo de revisión de código en la CI
- Estás cansado de la configuración compleja de ESLint y Prettier
- Empiezas un proyecto nuevo y quieres una configuración de herramientas sencilla

Mi equipo también llevaba un proyecto grande en el que el lint consumía mucho tiempo en la CI, y a los desarrolladores les molestaba lo lento que era, así que decidimos adoptar Biome.

**La mayor limitación son los plugins.** ESLint tiene miles de plugins de la comunidad, pero Biome solo funciona con sus reglas integradas. Aunque incluye buena parte de las reglas de los plugins principales, no todas se han portado, y en diciembre de 2024, cuando escribí este artículo, el sistema de plugins también estaba en fase experimental. Si tu proyecto necesita sí o sí reglas específicas de un framework, como `@next/eslint-plugin-next`, conviene mirarlo con cuidado.

También hay que comprobar el soporte de lenguajes. Cuando escribí esto, Biome soportaba bien JavaScript, TypeScript, JSX, CSS, JSON y GraphQL, pero en los archivos de Vue y Svelte solo soportaba en parte la sección `<script>`. No soportaba HTML, YAML ni Markdown.

También vale la pena recordar que Rome fue archivado. Oí que los usuarios de entonces lo pasaron mal, y al elegir una herramienta hay que ver también si el proyecto se seguirá manteniendo.

![Gráfico de descargas semanales de un año en npm trends. Frente a eslint y prettier, biome está pegado al fondo del eje](8.png)

Si miras npm trends, todavía le queda mucho camino frente a ESLint y Prettier. Aun así, creo que cada vez más gente usará Biome.

## Para terminar

A la pregunta de si Biome puede reemplazar por completo a ESLint y Prettier, mi respuesta es "todavía no, pero es una alternativa muy sólida".

En el mismo proyecto el lint fue unas 20 veces más rápido, y la configuración cabe en un solo archivo. Pero la falta de plugins y los lenguajes que no soporta pueden ser un obstáculo según el proyecto. Te recomiendo revisar primero los plugins y lenguajes que usas ahora antes de decidir adoptarlo.

Lo que aprendí tras casi dos años usándolo en producto, y lo que ha cambiado a 2026, lo recogí en [Dos años usando Biome](/261115).
