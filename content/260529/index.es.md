---
emoji: 🧭
title: 'Archivos de contexto'
seoTitle: "CLAUDE.md, AGENTS.md y SKILL.md: archivos de contexto"
date: '2026-05-29'
updatedAt: '2026-12-10'
locale: es
translationOf: '260529'
sourceHash: 5c06489820d85e4131fc7f8080e598a07ebd53f91dead15d506eb9e83bbe794c
categories: IA Herramientas-de-desarrollo Claude MCP CodeGraph
description: "Cuándo y cómo leen los agentes CLAUDE.md, AGENTS.md, SKILL.md y las Cursor rules. Nada garantiza que se cumplan: escribe solo lo que el modelo no sabe."
keywords: "CLAUDE.md, AGENTS.md, SKILL.md, MEMORY.md, Cursor rules, copilot-instructions.md, archivos de contexto, agente de codificación con IA, Claude Code, estudio ETH Zurich AGENTS.md"
---

Un agente de programación con IA no recuerda nada cuando termina la sesión. Por eso se ponen en el proyecto archivos que lee automáticamente al empezar cada sesión. Son archivos como `CLAUDE.md`, `AGENTS.md`, `SKILL.md` y `.cursor/rules`, y en este artículo los llamo context files.

Este artículo repasa cuándo se lee cada archivo y cómo recibe el agente su contenido. Para dar la conclusión primero: estos archivos son documentos de referencia sin garantía de que se cumplan. Cuanto más largos, más cuestan y menos ayudan, así que es mejor escribir solo lo que el modelo no puede saber por sí mismo.

Uso Claude todos los días en el trabajo, y en algún momento la raíz del proyecto tenía un `CLAUDE.md`, un `AGENTS.md` que había creado alguien y un viejo `.cursorrules`, uno al lado del otro. Cuando me di cuenta, había unos cinco archivos que decían cosas parecidas.

## Un archivo distinto para cada herramienta

La idea de tener un archivo que se lee en cada sesión es la misma, pero cada herramienta creó el suyo. Claude Code lee `CLAUDE.md`, Cursor lee `.cursor/rules`, GitHub Copilot lee `.github/copilot-instructions.md` y OpenAI Codex lee `AGENTS.md`. Si un equipo usa varias herramientas, tiene que copiar el mismo contenido en cuatro sitios.

### CLAUDE.md

`CLAUDE.md` es el archivo que lee Claude Code al empezar una sesión. Según la [documentación oficial](https://code.claude.com/docs/en/memory), busca este archivo en tres sitios.

- **Usuario**: `~/.claude/CLAUDE.md`. Se aplica a todos los proyectos de tu máquina
- **Proyecto**: `CLAUDE.md` en la raíz del proyecto. Se sube a git y lo comparte el equipo
- **Subcarpeta**: se lee además solo cuando trabajas en esa carpeta

Si existen los tres, no elige uno: los concatena todos y los lee. Por eso, si repartes reglas sobre el mismo tema en varios sitios, pueden chocar entre sí, y no está garantizado a cuál hará caso.

Claude Code lee todos los `CLAUDE.md` que encuentra subiendo desde la carpeta de trabajo actual hasta la raíz del repo. Es decir, si trabajas en `packages/ui/` de un monorepo, lee tanto el archivo de la raíz como `packages/ui/CLAUDE.md`. Es cómodo, pero el context puede crecer sin que te des cuenta.

### AGENTS.md

`AGENTS.md` es un formato común creado para resolver el problema de que cada herramienta tenga su propio archivo. En diciembre de 2025, OpenAI donó este formato a la [Agentic AI Foundation](https://www.linuxfoundation.org/press/linux-foundation-announces-the-formation-of-the-agentic-ai-foundation), bajo la Linux Foundation. El sitio oficial dice que más de 60.000 repositorios de código abierto usan este archivo.

Muchas herramientas leen `AGENTS.md`, entre ellas Codex, GitHub Copilot, Cursor, Aider y Gemini CLI. Claude Code también lee `AGENTS.md` directamente desde la v2.1.277. Pero, por defecto, si hay un `CLAUDE.md` en la misma carpeta o más arriba, solo lee `CLAUDE.md`. El repositorio de Next.js también tiene un `AGENTS.md` en la raíz y lo usa de verdad.

Por eso, una forma habitual es reunir el contenido en `AGENTS.md` y, en `CLAUDE.md`, escribir solo una línea `@AGENTS.md` y las instrucciones que necesita únicamente Claude Code. Si en `CLAUDE.md` escribes `@파일경로` (una @ seguida de la ruta de un archivo), el contenido de ese archivo se expande en ese lugar y se lee junto con él. Así el contenido vive en un solo sitio, y Claude Code también acaba leyendo `AGENTS.md`.

### SKILL.md

`SKILL.md` tiene un uso distinto de los dos archivos anteriores. Si `CLAUDE.md` y `AGENTS.md` son instrucciones que están en el context durante toda la sesión, un skill es un manual de trabajo que se saca solo cuando hace falta.

Un skill es una carpeta. Dentro están `SKILL.md` y los scripts o documentos que usa ese skill. Claude solo lee el contenido de la carpeta cuando lo que está haciendo coincide con la `description` del skill.

Como muestra solo lo necesario y cuando hace falta, a esto se le llama progressive disclosure. Gracias a eso, aunque haya muchos skills, se gasta menos context.

En la parte de arriba de `SKILL.md` se escriben ajustes como estos.

- **`description`**: describe en qué situaciones hace falta este skill. El modelo lee esta frase para decidir si lo usa
- **`allowed-tools`**: limita qué herramientas se pueden usar dentro del skill
- **`disable-model-invocation: true`**: el modelo no puede llamarlo; solo el usuario, con un comando de barra. Se usa para trabajos difíciles de deshacer, como despliegues o commits
- **`user-invocable: false`**: no aparece en el menú de barra y solo Claude lo llama por su cuenta. Sirve para conocimiento de fondo

### Archivos de otras herramientas

Cursor ya no recomienda el viejo `.cursorrules` y propone tener varios archivos de reglas en una carpeta `.cursor/rules/`. Arriba de cada archivo se escribe una descripción (`description`), con qué archivos se adjunta (`globs`) y si se adjunta siempre (`alwaysApply`). GitHub Copilot es parecido. Las instrucciones para todo el repositorio van en `.github/copilot-instructions.md`, y las instrucciones por ruta, en archivos bajo `.github/instructions/`.

Las demás herramientas también están convergiendo en una forma parecida.

| Herramienta | Archivo | Características |
|------|------|------|
| Claude Code | `CLAUDE.md` | Lee todos subiendo por las carpetas |
| Cursor | `.cursor/rules/*.mdc` | El alcance se fija con patrones de archivo |
| GitHub Copilot | `.github/copilot-instructions.md` | Tiene archivos aparte de instrucciones por ruta |
| Cline | `.clinerules/` | Junta todos los archivos de la carpeta |
| Aider | `CONVENTIONS.md` | Recomienda menos de 200 líneas porque se envía en cada petición |
| Formato común | `AGENTS.md` | Lo leen varias herramientas |

La documentación de Aider recomienda menos de 200 líneas porque este archivo se mete entero en cada petición. Cuanto más largo, más cuesta cada vez.

### MEMORY.md

También se ve mucho `MEMORY.md`. No es un formato oficial, sino una costumbre que surgió con el uso. Se anota por fechas qué se decidió y qué errores se cometieron. Si `CLAUDE.md` o `AGENTS.md` es donde se escriben las reglas actuales, `MEMORY.md` es donde se escribe por qué surgieron esas reglas.

## Cómo se leen los archivos

Ya que hemos visto qué archivos hay, toca ver cómo recibe el agente su contenido. Saber esto ayuda a entender por qué, en el estudio que veremos después, los context files no se cumplían bien.

**`CLAUDE.md` entra como mensaje del usuario, no como system prompt.** La documentación oficial lo dice así.

::::quote
:::translation
El contenido de CLAUDE.md se entrega como un mensaje del usuario después del system prompt, no como parte del propio system prompt. Claude lo lee e intenta seguirlo, pero no hay garantía de que lo cumpla estrictamente.
:::

:::original
CLAUDE.md content is delivered as a user message after the system prompt, not as part of the system prompt itself. Claude reads it and tries to follow it, but there's no guarantee of strict compliance.
:::
::::

Es decir, el modelo lo lee como material de referencia. Si de verdad necesitas bloquear o forzar un comportamiento, la guía oficial también recomienda usar un mecanismo aparte, como el hook `PreToolUse`, que comprueba justo antes de que se ejecute una herramienta.

El orden de lectura va del ámbito más amplio al más estrecho. Es configuración de la organización, archivo del usuario, archivo del proyecto y archivo local (`CLAUDE.local.md`), así que las instrucciones de la carpeta más cercana entran las últimas.

No hay un límite fijo de longitud, así que si el archivo existe se lee entero. Pero la documentación oficial recomienda menos de 200 líneas por archivo. Dice que cuanto más largo, más context gasta y puede que se sigan menos las instrucciones.

Otras herramientas leen de otra manera. Una regla de Cursor se adjunta siempre, o cuando el agente la elige al ver su descripción, o solo al trabajar con ciertos archivos, o solo cuando el usuario la llama con `@규칙이름` (una @ seguida del nombre de la regla).

Codex reúne los `AGENTS.md` desde la raíz del repo hasta la carpeta actual y los pone justo antes del prompt del usuario. Copilot mete los archivos de instrucciones hacia la mitad del context. Incluso el mismo `AGENTS.md` se lee en un momento y una posición distintos según la herramienta, así que no hay garantía de que tenga el mismo efecto.

## Instrucciones enterradas en medio

Hay una razón por la que un modelo cumple solo una parte de las instrucciones que están claramente en su context. [Un equipo de Stanford (Liu et al.)](https://arxiv.org/abs/2307.03172) mostró con experimentos que los modelos aprovechan mejor la información necesaria cuando está al principio o al final de la entrada, y que el rendimiento cae mucho cuando está enterrada en medio.

Los context files están justo en ese sitio. `CLAUDE.md` entra después del system prompt, y a medida que la conversación se alarga se acumulan mensajes detrás, y las instrucciones del archivo quedan cada vez más hacia el medio.

**Los context files se tratan exactamente igual que cualquier otro texto que entra en el modelo.** No hay un mecanismo aparte que haga que se cumplan las instrucciones. Por eso, cuanto más largo el archivo y más larga la conversación, menos se cumplen.

## El estudio de ETH Zurich

Entonces, ¿sería mejor escribir todo lo posible en el archivo? Un [artículo](https://arxiv.org/abs/2602.11988) que publicó un equipo de ETH Zurich en febrero de 2026 mostró lo contrario. El equipo puso a cuatro agentes, entre ellos Claude Code, Codex y Qwen Code, a resolver tareas construidas a partir de trabajo real en Python, y comparó los casos con y sin context file.

Los resultados fueron estos.

- Los context files generados automáticamente por un LLM bajaron un poco la tasa de éxito de las tareas
- Incluso los archivos escritos a mano solo mejoraron alrededor de un 4 % de media
- Añadir un context file subió el coste más de un 20 %
- Cuanto más potente el modelo, menor el efecto. El modelo ya sabía mucho, así que el contenido añadido no ayudaba

La excepción fue cuando se indicaba una herramienta no estándar. Al escribir que se usara `uv`, el gestor de paquetes de Python, los agentes, que casi no usaban `uv`, pasaron a usarlo más de una vez por tarea. Era información que el modelo no podía saber por sí mismo.

De estos resultados me llevo tres cosas.

- **Evitar archivos largos generados automáticamente**: si metes en un `CLAUDE.md` de 300 líneas los estándares de código, la estructura y los procedimientos, el agente cumple una parte e ignora el resto
- **Escribir solo lo que no se puede deducir**: herramientas no estándar, reglas propias de este proyecto, errores del pasado. Los principios generales de programación el modelo ya los conoce
- **Dividir los archivos**: reunir el contenido en `AGENTS.md`, dejar en `CLAUDE.md` solo las instrucciones propias de la herramienta y sacar a skills los procedimientos largos

## Resumen

Los context files cambian de nombre, de ubicación y de momento de lectura según la herramienta. Qué herramienta lee qué archivo también sigue cambiando, así que una lista de archivos memorizada se queda vieja enseguida. Saber cómo se leen los archivos dura más. `CLAUDE.md` entra como mensaje del usuario sin garantía de que se cumpla, y cuando la conversación se alarga queda empujado hacia el medio y se cumple menos.

Por eso, escribir un archivo largo y escribir un buen archivo son cosas distintas. El modelo ya sabe mucho. Es mejor dejar solo lo que el modelo no puede saber, como las reglas propias del proyecto, las herramientas no estándar y los errores del pasado, y quitar el resto. Antes de hacer crecer tu `CLAUDE.md`, te recomiendo comprobar primero cuándo y dónde lee ese archivo la herramienta que usas.

Si los context files tratan de qué contarle a un agente, qué dejarle hacer se trata en [MCP y function calling](/260524), y el coste de encontrar código, en [Cuatro niveles de inteligencia de código](/260526).

:::ref
- [docs] [Cursor Rules Documentation](https://cursor.com/docs/context/rules)
- [article] [Simon Willison, "Claude Skills are awesome"](https://simonwillison.net/2025/Oct/16/claude-skills/)
:::
