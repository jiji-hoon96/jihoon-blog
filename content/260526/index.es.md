---
emoji: 🔎
title: "Cuatro niveles de inteligencia de código"
seoTitle: "Inteligencia de código: Repomix, Aider, CodeGraph y Serena"
date: "2026-05-26"
updatedAt: "2026-12-10"
locale: es
translationOf: '260526'
sourceHash: e3b300cc7f6bf82fa6da4e7cda7128784feddf8a1d8b3e0df5db2a469a12b23f
categories: IA Herramientas-de-desarrollo Claude MCP CodeGraph
description: "Herramientas que abaratan la búsqueda de código de agentes de IA, en cuatro niveles. Probé Repomix, Aider y Serena en mi repo y leí los datos de CodeGraph."
keywords: "inteligencia de código, CodeGraph, Serena MCP, tree-sitter, LSP, Repomix, Aider repo map, ahorro de tokens agente de IA"
---

Antes de cambiar código, un agente de programación con IA busca primero el código relacionado. Busca con grep, lee archivos, vuelve a hacer grep, y en esa repetición gasta tokens. Hay muchas herramientas que prometen reducir este coste. Yo las dividí en cuatro niveles según lo profundamente que entienden el código, y probé tres de ellas directamente en el repo de este blog.

Para dar primero el resultado: cada nivel reduce un coste distinto. Algunas herramientas reducen el texto que metes en el modelo; otras reducen el número de llamadas a herramientas, pero a cambio dejan más cosas en el context. Por eso, al elegir una herramienta, conviene mirar primero qué coste es el problema ahora mismo, y no lo profundo que es el nivel.

Después de ver `codegraph` en GitHub Trending e instalarlo, me entró curiosidad por saber cómo ahorran tokens este tipo de herramientas.

## Tres tipos de coste de búsqueda

La palabra "coste" no se refiere a una sola cosa. Los tokens que procesó el modelo, el número de veces que el agente llamó a una herramienta (tool call) y los tokens que siguen en la context window después de terminar el trabajo se mueven por separado. Una herramienta puede reducir uno mientras aumenta otro.

Los cuatro niveles de este artículo son context packing, tree-sitter repo map, grafo de conocimiento y LSP. No es una clasificación de la industria; es una división mía. Cuanto más abajo, más profundamente entiende el código la herramienta.

Los recuentos de tokens de este artículo se hicieron con el tokenizer de OpenAI. Difieren de lo que cuenta Claude, así que solo sirven para comparar herramientas entre sí.

## Context packing

El método más simple es empaquetar todo el repo en un único texto y dárselo entero al modelo. La herramienta típica es [Repomix](https://github.com/yamadashy/repomix). Convierte los archivos del repo en un solo bloque de XML. GitIngest y code2prompt hacen lo mismo.

rtk va en una dirección un poco distinta. En lugar de empaquetar el repo, acorta la salida de los comandos que ejecutó el agente, como `git status`, y la devuelve. Su [README](https://github.com/rtk-ai/rtk) añade que, aunque la salida de los comandos se reduzca mucho, la factura no baja en la misma proporción. La salida de los comandos es solo una parte de la entrada que recibe el modelo.

El límite de este nivel es que un repo grande choca con el límite de entrada del modelo. Empaquetar solo la carpeta `src/` de este blog dio unos 95.000 tokens. Eso todavía cabe, pero un repo con miles de archivos llega al límite enseguida.

Repomix suaviza este problema con la opción `--compress`. Deja solo las declaraciones de funciones y clases y descarta los cuerpos. Al activarla en el mismo `src/`, bajó a unos 30.000 tokens.

Pero en la versión comprimida desaparecen las llamadas dentro de los cuerpos de las funciones. Se ve qué archivo importa qué, pero no qué función llama a qué función. Aquí es donde se separan este nivel y el siguiente. A partir del siguiente nivel se puede preguntar por las relaciones entre partes del código.

## tree-sitter repo map

tree-sitter es una biblioteca que lee código y construye su estructura sintáctica como un árbol. La navegación de código de GitHub también la usa. Las herramientas de este nivel leen la estructura del código con tree-sitter, pero no levantan un servidor aparte.

El ejemplo típico es Aider, una herramienta de programación con IA que se usa en la terminal. Para cada archivo, Aider extrae dónde se definen y dónde se usan las funciones y clases. Luego, si el archivo A usa una función del archivo B, traza una línea de A a B, y así construye un mapa de relaciones entre archivos.

Para elegir los archivos importantes de este mapa usa PageRank. Cuanto más usan un archivo los demás, más alta es su puntuación. Encima de eso, da más peso a los archivos y nombres que han salido en la conversación actual. Un repo map es lo que resulta de meter declaraciones de funciones, empezando por los archivos con más puntuación, hasta llenar un presupuesto fijo de tokens.

El presupuesto depende del modelo que uses, y puede llegar al doble cuando no hay archivos añadidos al chat. La [documentación de Aider](https://aider.chat/docs/repomap.html) dice que el valor por defecto es 1k, pero el código real lo fija en un octavo del límite de entrada del modelo, acotado entre 1.024 y 4.096. Al ejecutarlo en el `src/` de este repo salió esto.

| Condición | Presupuesto | Map resultante | Archivos incluidos |
|---|---|---|---|
| Por defecto, sin archivos en el chat | 4.096 | 7.370 tokens | 61 |
| Presupuesto 1.024, sin archivos en el chat | 1.024 | 2.019 tokens | 27 |
| Presupuesto 1.024, `filter-posts.ts` añadido al chat | 1.024 | 983 tokens | 12 |

Al añadir un archivo al chat, el map se ajustó al presupuesto. De los 27 archivos anteriores solo quedaron 10, y en su lugar entraron `PostList.tsx` y `SearchModal.tsx`. **Un repo map no es un resumen del repo hecho una vez; es un extracto que se saca cada vez para ajustarse a la conversación actual.**

En el mismo nivel está también [ast-grep](https://github.com/ast-grep/ast-grep). Busca código por estructura sintáctica en lugar de por caracteres. Si buscas `console.log($A)`, encuentra todos los sitios que llaman a `console.log` con un argumento, sin importar cómo estén los saltos de línea o los espacios. Pero no sabe el tipo de `$A` ni de dónde viene el nombre `console`.

## Grafo de conocimiento

El tercer nivel lee todo el código por adelantado, guarda las relaciones y deja que el agente consulte ese almacén. La herramienta que más ha dado que hablar últimamente es CodeGraph.

La estructura que describe el [README de CodeGraph](https://github.com/colbymchenry/codegraph/blob/b635dd467f0578926a9c01a37b9d28d2b26689f1/README.md) es sencilla. Lee el código con tree-sitter, extrae funciones, clases y las relaciones de llamada entre ellas, y las guarda en un archivo SQLite en tu máquina. El agente le hace a este almacén, por MCP, preguntas como "quién llama a esta función".

En este proceso no interviene ningún LLM. Por eso el mismo código siempre da el mismo resultado. Si un LLM resumiera el código para construir las relaciones, el resultado cambiaría en cada ejecución y podrían colarse relaciones que no existen, pero aquí eso no pasa.

Aun así, dar siempre el mismo resultado no significa encontrarlo todo. En frameworks como Django, que dependen de convenciones de nombres o del comportamiento en tiempo de ejecución, el propio README dice que solo encuentra entre un 74 y un 84 % de las rutas. Hay relaciones que no se pueden conocer solo leyendo el código sin ejecutarlo.

Las cifras de rendimiento las midió el propio CodeGraph. Hicieron una pregunta sobre la estructura a cada uno de 7 repos de código abierto, y con CodeGraph activado el coste medio bajó un 44 %, los tokens procesados un 62 % y las tool calls un 88 %. Cuánto bajaba dependía más de cuánta búsqueda exigía la pregunta que del tamaño del repo.

El mismo README también da una cifra en sentido contrario. Al final de una sesión de varios turnos, los resultados de búsqueda que quedaban en la context window eran alrededor de un 80 % mayores del lado de CodeGraph. Devuelve de una vez bloques densos de código fuente, y eso se queda tal cual en la ventana. CodeGraph redujo las tool calls y los tokens procesados, pero aumentó lo que queda en la ventana.

Cursor tomó otro camino y luego cambió de rumbo. La indexación que describía una [entrada del blog de Cursor de enero de 2026](https://cursor.com/blog/secure-codebase-indexing) convertía fragmentos de código en vectores para encontrar código de significado parecido.

Pero en julio de 2026, un empleado de Cursor respondió en el [foro](https://forum.cursor.com/t/what-do-you-think-about-cursor-removing-the-codebase-indexing-settings/165899) que estaban cambiando ese método por una búsqueda basada en grep. Como los modelos ya usaban bien grep, el método anterior ya no ayudaba mucho.

La [documentación de Cursor](https://cursor.com/docs/context/codebase-indexing) describe ahora Instant Grep, que construye un índice de texto en local.

## LSP

El último nivel usa un servidor de lenguaje. Cuando pulsas "Ir a la definición" o "Buscar referencias" en un editor, el programa que responde es un servidor de lenguaje, y la especificación con la que hablan el editor y el servidor de lenguaje es [LSP (Language Server Protocol)](https://microsoft.github.io/language-server-protocol/). Si tree-sitter sabe que un nombre existe en el código, el servidor de lenguaje sabe además a qué apunta ese nombre.

[Serena](https://github.com/oraios/serena) es un servidor MCP de este nivel. Le muestra el código al agente por funciones y clases, y usa un servidor de lenguaje para responder preguntas como "quién usa esta función".

Busqué de dos maneras dónde se usa `isHiddenPost`, la función de este repo que filtra los artículos privados. grep encontró 16 sitios en 9 archivos. 11 eran código y 5 eran frases dentro de documentos como `CLAUDE.md`.

Serena devolvió 10 sitios, que coincidían con los 11 sitios de código de grep menos la línea donde se define la función. Serena no devolvió los documentos.

Serena devuelve una línea antes y otra después de cada sitio que encuentra. Así que conté los tokens de salida de grep en dos casos: solo con números de línea y con una línea antes y después.

| Salida | Sitios encontrados | tokens |
|---|---|---|
| grep, solo números de línea | 16 (11 de código, 5 de documentos) | 703 |
| grep, con una línea antes y después | 16 (11 de código, 5 de documentos) | 1.575 (733 de código, 841 de documentos) |
| Serena | 10 | 892 |

Serena usa 683 tokens menos que grep con una línea antes y después. La diferencia viene de no devolver los 5 sitios de documentos.

Si se mira solo la parte de código, Serena es incluso un poco mayor. Es porque añade el nombre de la función y la ubicación en JSON a cada sitio que encuentra. Incluso comparado con grep solo con números de línea, Serena es mayor.

**En este repo, lo que ahorra Serena no es el resultado de búsqueda, sino el paso posterior en el que el agente lee más archivos.** Si el agente leyera enteros los 9 archivos que encontró grep, serían unos 47.000 tokens, y 43.000 de ellos son los 5 documentos. Con Serena, esos documentos ni siquiera aparecen en los resultados. Claro que esto es el máximo. `CLAUDE.md` normalmente ya está en el context, así que probablemente no se volvería a leer.

## Resumen

Los cuatro niveles se separan por lo profundamente que entienden el código, y también reducen costes distintos.

Context packing reduce el texto que metes en el modelo. Un repo map pone un presupuesto a lo que entra y lo llena según la conversación actual. Un grafo de conocimiento reduce las tool calls y los tokens procesados, pero incluso según las mediciones del propio fabricante, lo que queda en la ventana aumentó. En este repo, LSP filtró el mismo nombre dentro de los documentos y así redujo lo que se lee después de la búsqueda.

Por eso, al elegir una herramienta, miro primero qué coste es el problema ahora, y no lo profundo que es el nivel. Si el problema es que una sesión larga llena la ventana, miro lo que queda; si el problema son las idas y vueltas lentas, miro el número de tool calls. En un repo donde los documentos y el código comparten muchos nombres, miro cuántos archivos se acaban leyendo después de grep. Que Cursor quitara la búsqueda semántica y se pasara a grep también lo leo como una señal de que un índice caro no siempre es mejor que dejar que el modelo busque por su cuenta.

Si estas herramientas reducen el coste de encontrar código, dónde y cuánto escribir las reglas del proyecto que un agente debe saber desde el principio es otra cuestión. Eso está en [Archivos de contexto](/260529).

:::ref
- [repo] [ast-grep/ast-grep-mcp](https://github.com/ast-grep/ast-grep-mcp)
- [docs] [tree-sitter](https://tree-sitter.github.io/tree-sitter/)
- [repo] [Aider, repomap.py](https://github.com/Aider-AI/aider/blob/5dc9490bb35f9729ef2c95d00a19ccd30c26339c/aider/repomap.py)
:::
