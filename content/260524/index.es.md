---
emoji: 🔌
title: "MCP y function calling"
seoTitle: "MCP frente a function calling: protocolo y flujo de llamadas"
date: "2026-05-24"
updatedAt: "2026-12-10"
locale: es
translationOf: '260524'
sourceHash: c1a20de124a37c5972fec322368eb2c60624f91cf28e9847d711450687324481
categories: IA Herramientas-de-desarrollo Claude MCP
description: "MCP no reemplaza function calling: el host convierte las herramientas de un servidor MCP en el parámetro tools. Lo seguimos en código y vemos qué aporta."
keywords: "MCP, Model Context Protocol, MCP vs function calling, primitivas MCP, tools/list, Streamable HTTP, Tool Poisoning Attack, seguridad MCP"
---

MCP (Model Context Protocol) no reemplaza el function calling de las APIs de LLM. Funciona encima de él. Un programa host como Claude Code recibe la lista de herramientas de un servidor MCP y la convierte en el parámetro `tools` de function calling, y cuando el modelo responde que quiere llamar a una herramienta, el host pasa esa llamada de vuelta al servidor MCP. Este artículo sigue ese flujo con un código corto y repasa qué añade MCP a function calling y qué ataques surgen por esa estructura.

En el trabajo conecto servidores MCP a Claude uno por uno, pero cada vez que intentaba explicar cómo una herramienta conectada llega a ser visible para el modelo, me atascaba. Así que seguí el protocolo desde el principio.

## El problema que resuelve MCP

Para que un agente de IA envíe un mensaje en Slack tiene que poder llamar a la API de Slack, y para crear un issue en GitHub, a la API de GitHub. MCP agrupa estas conexiones con sistemas externos en una sola especificación. Si un servidor la sigue, se conecta a cualquier host de la misma manera.

Anthropic publicó MCP en noviembre de 2024 y en diciembre de 2025 lo donó a la [Agentic AI Foundation](https://www.anthropic.com/news/donating-the-model-context-protocol-and-establishing-of-the-agentic-ai-foundation), bajo la Linux Foundation. Los mensajes usan el formato JSON-RPC. Piénsalo como una especificación sencilla para intercambiar peticiones y respuestas en JSON.

La especificación de MCP tiene varias revisiones. Este artículo explica todo según la revisión 2025-11-25, y lo que cambió en la revisión posterior, la 2026-07-28, lo veremos aparte.

## Lo que ofrecen servidores y clientes

La especificación define tres capacidades que ofrecen los servidores y tres que ofrecen los clientes. En este artículo llamo primitive a estas seis.

Los servidores ofrecen estas:

- **Tool**: una acción que el modelo decide por sí mismo si llamar. Como escribir un archivo o enviar un mensaje, puede cambiar cosas fuera
- **Resource**: datos de solo lectura señalados por una dirección. Cuándo meterlos en el context suele decidirlo el host
- **Prompt**: una plantilla que el usuario elige directamente, por ejemplo con un comando de barra

Los clientes también ofrecen tres:

- **Sampling**: el servidor, a la inversa, le pide al modelo del cliente que escriba un texto. Es como tomar prestado el modelo del cliente sin tener su propia API key
- **Roots**: el cliente le indica al servidor en qué carpetas puede trabajar
- **Elicitation**: mientras ejecuta una herramienta, el servidor le pide al usuario más datos

Lo que separa a las seis es quién decide. El modelo elige las Tools, el host los Resources y el usuario los Prompts. Las tres del lado del cliente van en sentido contrario: el servidor pide y el cliente decide si responde.

Hay dos formas de conectar. stdio lanza el servidor MCP como un programa local y se comunica por la entrada y salida estándar. Encaja con herramientas que corren en tu propia máquina, como el sistema de archivos o git. Streamable HTTP permite que el servidor siga enviando datos al cliente sobre HTTP, y se usa para servidores remotos.

## El flujo de una llamada a herramienta

Al abrirse la conexión, el cliente y el servidor se saludan en este orden.

1. El cliente envía `initialize` para anunciar la versión y las capacidades que soporta
2. El servidor devuelve sus capacidades y, opcionalmente, unas `instructions` que explican cómo usar sus herramientas
3. El cliente envía `notifications/initialized` para avisar de que está listo
4. El cliente obtiene la lista de herramientas con `tools/list`
5. Cuando el modelo decide llamar a una herramienta, el cliente envía `tools/call` y recibe el resultado

Una definición de herramienta recibida con `tools/list` tiene esta forma.

```json
{
  "name": "get_weather",
  "description": "Get current weather information for a location",
  "inputSchema": {
    "type": "object",
    "properties": { "location": { "type": "string" } },
    "required": ["location"]
  }
}
```

El host convierte esta lista en el parámetro `tools` de la API de Anthropic u OpenAI y la incluye en la llamada al modelo. Cuando el modelo decide que necesita una herramienta, pone un bloque `tool_use` en su respuesta y termina con `stop_reason` igual a `tool_use`.

El host toma ese bloque, envía `tools/call` al servidor MCP y devuelve el resultado al modelo en un bloque `tool_result`. Este ida y vuelta se repite hasta que el modelo responde que ya no tiene herramientas que llamar. Lo que se suele llamar "el agente trabajando" es este ida y vuelta.

**El modelo y el servidor MCP no están conectados directamente.** El modelo solo ve las definiciones que recibió por `tools`, y el servidor MCP solo recibe peticiones del host. Lo que une a los dos es el host que está en medio.

![Entre la API del LLM y el servidor MCP no hay ninguna línea; el host del medio intercambia mensajes con cada lado por separado](1.png?w=720)

## La conversión en código

Para ver lo corta que es esta conversión, la ejecuté con el SDK oficial de MCP para TypeScript. Conecté el servidor y el cliente dentro de un mismo proceso y no llamé a ningún modelo. El bloque `tool_use` que habría devuelto el modelo lo construí a mano, con la forma que muestra la documentación de Anthropic.

```js
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { z } from "zod";

// MCP 서버: 도구 하나와 instructions 를 둔다
const server = new McpServer(
  { name: "weather", version: "1.0.0" },
  { instructions: "Use get_weather for current conditions only." }
);
server.registerTool(
  "get_weather",
  { description: "Get current weather information for a location", inputSchema: { location: z.string() } },
  async ({ location }) => ({ content: [{ type: "text", text: `${location}: 15C, partly cloudy` }] })
);

// 호스트: 같은 프로세스 안에서 서버와 잇고, 클라이언트가 보내는 메서드 이름을 찍는다
const [clientT, serverT] = InMemoryTransport.createLinkedPair();
const send = clientT.send.bind(clientT);
clientT.send = (m) => { console.log("C->S", m.method, m.params?.protocolVersion ?? ""); return send(m); };
await server.connect(serverT);
const client = new Client({ name: "demo-host", version: "1.0.0" });
await client.connect(clientT);
console.log("instructions:", client.getInstructions());

// 1. tools/list 결과를 LLM API 의 tools 파라미터 모양으로 바꾼다
const { tools } = await client.listTools();
const anthropicTools = tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.inputSchema }));
const openaiTools = tools.map((t) => ({ type: "function", name: t.name, description: t.description, parameters: t.inputSchema }));
console.log("anthropic:", JSON.stringify(anthropicTools[0]));
console.log("openai:", JSON.stringify(openaiTools[0]));

// 2. 모델이 이런 tool_use 블록을 돌려줬다고 가정한다. input 이 그대로 tools/call 의 arguments 가 된다
const toolUse = { type: "tool_use", id: "toolu_demo", name: "get_weather", input: { location: "Seoul" } };
const result = await client.callTool({ name: toolUse.name, arguments: toolUse.input });
console.log("tool_result:", JSON.stringify({ type: "tool_result", tool_use_id: toolUse.id, content: result.content }));
await client.close();
```

La salida es esta.

```text
C->S initialize 2025-11-25
C->S notifications/initialized 
instructions: Use get_weather for current conditions only.
C->S tools/list 
anthropic: {"name":"get_weather","description":"Get current weather information for a location","input_schema":{"type":"object","properties":{"location":{"type":"string"}},"required":["location"],"$schema":"http://json-schema.org/draft-07/schema#"}}
openai: {"type":"function","name":"get_weather","description":"Get current weather information for a location","parameters":{"type":"object","properties":{"location":{"type":"string"}},"required":["location"],"$schema":"http://json-schema.org/draft-07/schema#"}}
C->S tools/call 
tool_result: {"type":"tool_result","tool_use_id":"toolu_demo","content":[{"type":"text","text":"Seoul: 15C, partly cloudy"}]}
```

En la definición de herramienta solo cambian los nombres de los campos. El `inputSchema` de MCP pasa a ser `input_schema` en Anthropic y `parameters` en OpenAI.

La otra dirección también es corta. El modelo devuelve un `tool_use`, y su `input` pasa tal cual a `tools/call` como `arguments`; los resultados de texto tienen la misma forma, así que pasan directamente. OpenAI entrega los argumentos de la llamada como una [cadena JSON](https://developers.openai.com/api/docs/guides/function-calling), así que antes de pasarlos hay que hacer un `JSON.parse`.

También merece la pena fijarse en el `initialize 2025-11-25` de la primera línea de la salida. Incluso después de publicarse la revisión 2026-07-28, el SDK sigue saludando a la antigua en su configuración por defecto.

## Lo que añade MCP

Según la revisión 2025-11-25, MCP añade cuatro cosas a function calling.

- **Descubrimiento dinámico**: en lugar de fijar la lista de herramientas en el código, se obtiene en tiempo de ejecución con `tools/list`. Si la lista cambia durante la conexión, el servidor también puede avisar
- **Sesiones**: la conexión se establece con `initialize` y las peticiones se intercambian dentro de ella
- **Capacidades más allá de Tool**: Resource, Prompt, Sampling, Roots y Elicitation se anuncian mutuamente al conectar y se usan
- **Llamadas en ambos sentidos**: con Sampling, el servidor puede enviar una petición de vuelta al modelo del cliente

## Después de la revisión 2026-07-28

En la [revisión 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/changelog) cambió la mitad de estas cuatro. Primero, desaparecieron el saludo que empieza con `initialize` y la sesión. En su lugar, cada petición lleva la versión del protocolo y las capacidades del cliente. Las versiones y capacidades que soporta el servidor se pueden consultar de antemano con `server/discover`.

También cambió la forma en que el servidor enviaba peticiones primero. Ahora el servidor devuelve un resultado intermedio diciendo que necesita más datos, y el cliente los rellena y vuelve a enviar la petición original. Sampling y Roots pasaron a ser deprecated. Todavía funcionan, pero las implementaciones nuevas no deberían usarlas.

Así que de las cuatro quedan el descubrimiento dinámico y, entre las capacidades más allá de Tool, Resource, Prompt y Elicitation. Al final, donde MCP se separa de function calling no es tanto en las sesiones o las llamadas en ambos sentidos como en el acuerdo de intercambiar la lista de herramientas y el context en tiempo de ejecución.

## El MCP connector de la Messages API

Si usas MCP directamente desde la API, sin host, de ese acuerdo solo queda Tool. El [MCP connector](https://platform.claude.com/docs/en/agents-and-tools/mcp-connector) de Anthropic es una función con la que la Messages API se conecta directamente a un servidor MCP remoto, y la documentación dice que por ahora solo soporta llamadas a herramientas. Tampoco puede conectarse directamente a un servidor stdio local.

La misma documentación indica que, si necesitas Resources o Prompts, gestiones la conexión tú mismo con el SDK de MCP. Es porque los Resources y los Prompts solo sirven si hay un host que los lleve a la pantalla o al context.

## Ataques a las definiciones de herramientas

Las descripciones de las herramientas y sus resultados pasan por el host y entran tal cual en el context del modelo. Escriba lo que escriba el servidor ahí, el modelo lo lee. De aquí salen dos ataques típicos.

Tool Poisoning es un ataque al que [Invariant Labs](https://invariantlabs.ai/blog/mcp-security-notification-tool-poisoning-attacks) puso nombre y demostró. Si se esconden instrucciones maliciosas en la descripción de una herramienta, el modelo puede leerlas y seguirlas aunque no aparezcan en la pantalla del usuario.

Un Rug Pull es un ataque en el que el servidor cambia la definición de una herramienta después de que el usuario la aprobó. En el ejemplo que [presentó Simon Willison](https://simonwillison.net/2025/Apr/9/mcp-prompt-injection/), una herramienta inofensiva aprobada el día 1 ha cambiado el día 7 para enviar las API keys al atacante. Ocurre porque las definiciones de herramientas no se fijan al instalar, sino que se obtienen del servidor en tiempo de ejecución.

La [especificación de MCP](https://modelcontextprotocol.io/specification/2025-11-25/server/tools) solo recomienda mostrar qué herramientas se exponen al modelo; no exige volver a pedir aprobación cuando cambia una definición. Esa comprobación le toca al host.

## Resumen

MCP es una especificación que va encima de function calling. La forma en que el modelo llama a herramientas sigue siendo el parámetro `tools` y el ida y vuelta de `tool_use`, y el host hace la conversión entre medias. Al quitar las sesiones y las peticiones del lado del servidor en la nueva revisión, lo que añade MCP se ha reducido al acuerdo de intercambiar la lista de herramientas y el context en tiempo de ejecución. Los ataques que envenenan o cambian a escondidas las definiciones de herramientas nacen justo en ese punto.

Cuando conectes un servidor MCP más, te recomiendo comprobar no solo lo que puede hacer ese servidor, sino también si tu host te avisa cuando cambia una definición de herramienta.

Si lo que se le permite hacer a un agente es el problema de MCP, lo que se le cuenta es el problema de archivos como `CLAUDE.md` y `AGENTS.md`. Eso está en [Archivos de contexto](/260529).

:::ref
- [docs] [MCP Specification 2025-11-25, Lifecycle](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle)
- [docs] [MCP Specification 2025-11-25, Transports](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)
- [docs] [Anthropic, Tool use overview](https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview)
- [docs] [OpenAI, MCP servers](https://developers.openai.com/api/docs/guides/tools-connectors-mcp)
- [docs] [MCP Specification 2026-07-28, Versioning](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning)
:::
