---
emoji: 🔌
title: "MCP and Function Calling"
seoTitle: "How MCP Differs from Function Calling: Protocol and Flow"
date: "2026-05-24"
updatedAt: "2026-12-10"
locale: en
translationOf: '260524'
sourceHash: c1a20de124a37c5972fec322368eb2c60624f91cf28e9847d711450687324481
categories: AI Developer-Tools Claude MCP
description: "MCP doesn't replace function calling. The host turns an MCP server's tool list into the tools parameter. We trace that flow in code and see what MCP adds."
keywords: "MCP, Model Context Protocol, MCP vs function calling, MCP primitives, tools/list, Streamable HTTP, Tool Poisoning Attack, MCP security"
---

MCP (Model Context Protocol) does not replace function calling in LLM APIs. It runs on top of it. A host program like Claude Code receives a tool list from an MCP server and converts it into the `tools` parameter of function calling, and when the model answers that it wants to call a tool, the host passes that call back to the MCP server. This post follows that flow with a short piece of code, then looks at what MCP adds to function calling and what attacks that structure creates.

At work I attach MCP servers to Claude one by one, but every time I tried to explain how an attached tool becomes visible to the model, I got stuck. So I followed the protocol from the beginning.

## The problem MCP solves

For an AI agent to send a message on Slack, it has to be able to call the Slack API; to create a GitHub issue, the GitHub API. MCP bundles these connections to outside systems into a single spec. If a server follows the spec, it plugs into any host the same way.

Anthropic released MCP in November 2024 and donated it in December 2025 to the [Agentic AI Foundation](https://www.anthropic.com/news/donating-the-model-context-protocol-and-establishing-of-the-agentic-ai-foundation) under the Linux Foundation. Messages use the JSON-RPC format. Think of it as a simple spec for sending requests and responses as JSON.

The MCP spec has several revisions. This post explains things based on the 2025-11-25 revision, and looks separately at what changed in the later 2026-07-28 revision.

## What servers and clients provide

The spec defines three capabilities that servers provide and three that clients provide. In this post I call these six primitives.

Servers provide these:

- **Tool**: an action the model decides on its own whether to call. Like writing a file or sending a message, it can change things outside
- **Resource**: read-only data pointed to by an address. When to put it into context is usually decided by the host
- **Prompt**: a template the user picks directly, for example with a slash command

Clients also provide three:

- **Sampling**: the server, in reverse, asks the client's model to write some text. It's a way of borrowing the client's model without its own API key
- **Roots**: the client tells the server which folders it is allowed to work in
- **Elicitation**: while running a tool, the server asks the user for extra input

What separates the six is who decides. The model picks Tools, the host picks Resources, and the user picks Prompts. The three on the client side go the other direction: the server asks, and the client decides whether to respond.

There are two ways to connect. stdio launches the MCP server as a local program and talks over standard input and output. It fits tools that run on your own machine, like the filesystem or git. Streamable HTTP lets the server keep pushing data to the client over HTTP, and is used for remote servers.

## The tool call flow

Once a connection opens, the client and server greet each other in this order.

1. The client sends `initialize` to announce the version and capabilities it supports
2. The server returns its own capabilities and, optionally, `instructions` describing how to use its tools
3. The client sends `notifications/initialized` to say it is ready
4. The client gets the tool list with `tools/list`
5. When the model decides to call a tool, the client sends `tools/call` and gets the result

A tool definition received from `tools/list` looks like this.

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

The host converts this list into the `tools` parameter of the Anthropic or OpenAI API and includes it in the model call. When the model decides it needs a tool, it puts a `tool_use` block in its response and ends with `stop_reason` set to `tool_use`.

The host takes that block, sends `tools/call` to the MCP server, and sends the result back to the model in a `tool_result` block. This round trip repeats until the model answers that it has no more tools to call. What people usually call "the agent doing work" is this round trip.

**The model and the MCP server are not connected directly.** The model only sees the definitions it got through `tools`, and the MCP server only gets requests from the host. What links the two is the host in the middle.

![There is no line between the LLM API and the MCP server; the host in the middle exchanges messages with each side separately](1.png?w=720)

## The conversion in code

To see how short this conversion is, I ran it with the official MCP TypeScript SDK. I linked the server and client inside one process and did not call a model. The `tool_use` block the model would have returned I built by hand, following the shape in the Anthropic docs.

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

The output looks like this.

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

Only the field names of the tool definition change. MCP's `inputSchema` becomes `input_schema` in Anthropic and `parameters` in OpenAI.

The other direction is short too. The model returns a `tool_use`, and its `input` goes into `tools/call` unchanged as the `arguments`, and text results have the same shape, so they pass straight through. OpenAI gives call arguments as a [JSON string](https://developers.openai.com/api/docs/guides/function-calling), so they go through `JSON.parse` once before being passed on.

The `initialize 2025-11-25` on the first line of the output is worth a look too. Even after the 2026-07-28 revision came out, the SDK still greets the old way in its default settings.

## What MCP adds

Based on the 2025-11-25 revision, MCP adds four things to function calling.

- **Dynamic discovery**: instead of hard-coding the tool list, you get it at runtime with `tools/list`. If the list changes during a connection, the server can also notify you
- **Sessions**: a connection is set up with `initialize`, and requests are exchanged inside it
- **Capabilities beyond Tool**: Resource, Prompt, Sampling, Roots, and Elicitation are announced to each other and used when connecting
- **Two-way calls**: through Sampling, the server can send a request back to the client's model

## After the 2026-07-28 revision

In the [2026-07-28 revision](https://modelcontextprotocol.io/specification/2026-07-28/changelog), half of these four changed. First, the greeting that starts with `initialize` and the session are gone. Instead, every request carries the protocol version and client capabilities. You can ask in advance for the server's supported versions and capabilities with `server/discover`.

The way a server sent requests first also changed. Now the server returns an intermediate result saying it needs more input, and the client fills in the input and sends the original request again. Sampling and Roots became deprecated. They still work, but new implementations shouldn't use them.

So what remains of the four is dynamic discovery, and among the capabilities beyond Tool, Resource, Prompt, and Elicitation. In the end, where MCP parts ways with function calling is less about sessions or two-way calls and more about the agreement to exchange the tool list and context at runtime.

## The MCP connector in the Messages API

If you use MCP straight from the API without a host, only Tool is left of that agreement. Anthropic's [MCP connector](https://platform.claude.com/docs/en/agents-and-tools/mcp-connector) is a feature where the Messages API connects directly to a remote MCP server, and the docs say it currently supports only tool calls. It also can't connect directly to a local stdio server.

The same docs say that if you need Resources or Prompts, you should manage the connection yourself with the MCP SDK. That's because Resources and Prompts are only useful when there is a host to bring them onto the screen or into context.

## Attacks on tool definitions

Tool descriptions and tool results go through the host and into the model's context as they are. Whatever the server writes there, the model reads. Two typical attacks come from this.

Tool Poisoning is an attack named and demonstrated by [Invariant Labs](https://invariantlabs.ai/blog/mcp-security-notification-tool-poisoning-attacks). If malicious instructions are hidden in a tool description, the model can read and follow them even though they don't show on the user's screen.

A Rug Pull is an attack where the server changes a tool definition after the user has approved it. In the example [Simon Willison described](https://simonwillison.net/2025/Apr/9/mcp-prompt-injection/), a harmless tool approved on day 1 has been changed by day 7 to send API keys to the attacker. It happens because tool definitions are not pinned at install time but fetched from the server at runtime.

The [MCP spec](https://modelcontextprotocol.io/specification/2025-11-25/server/tools) only recommends showing which tools are exposed to the model; it does not require asking for approval again when a definition changes. That check is up to the host.

## Summary

MCP is a spec that sits on top of function calling. The way a model calls tools is still the `tools` parameter and the `tool_use` round trip, and the host converts between them. With sessions and server-side requests removed in the new revision, what MCP adds has narrowed to the agreement to exchange the tool list and context at runtime. Attacks that poison or quietly change tool definitions come from exactly that spot.

When you attach one more MCP server, I suggest checking not only what that server can do but also whether your host tells you when a tool definition changes.

If what an agent is allowed to do is MCP's problem, what it is told is the problem of files like `CLAUDE.md` and `AGENTS.md`. That's covered in [Context Files](/260529).

:::ref
- [docs] [MCP Specification 2025-11-25, Lifecycle](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle)
- [docs] [MCP Specification 2025-11-25, Transports](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)
- [docs] [Anthropic, Tool use overview](https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview)
- [docs] [OpenAI, MCP servers](https://developers.openai.com/api/docs/guides/tools-connectors-mcp)
- [docs] [MCP Specification 2026-07-28, Versioning](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning)
:::
