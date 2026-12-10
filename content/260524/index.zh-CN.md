---
emoji: 🔌
title: "MCP 与 function calling"
seoTitle: "MCP 与 function calling 有何不同: 协议结构与调用流程"
date: "2026-05-24"
updatedAt: "2026-12-10"
locale: zh-CN
translationOf: '260524'
sourceHash: c1a20de124a37c5972fec322368eb2c60624f91cf28e9847d711450687324481
categories: AI 开发工具 Claude MCP
description: "MCP 并不取代 function calling。宿主把 MCP 服务器的工具列表转换成 tools 参数，再把模型选中的调用交回服务器。本文用代码追踪这一流程，梳理 MCP 额外提供了什么，以及这种结构会招来哪些攻击。"
keywords: "MCP, Model Context Protocol, MCP 与 function calling 区别, MCP primitive, tools/list, Streamable HTTP, Tool Poisoning Attack, MCP 安全"
---

MCP（Model Context Protocol）并不取代 LLM API 的 function calling，而是运行在它之上。像 Claude Code 这样的宿主程序从 MCP 服务器拿到工具列表，转换成 function calling 的 `tools` 参数传进去；模型回答说要调用某个工具时，宿主再把这个调用交回 MCP 服务器。本文用一小段代码跟一遍这个流程，并梳理 MCP 在 function calling 之上增加了什么，以及这种结构会带来哪些攻击。

我在工作中给 Claude 一个个接上 MCP 服务器，但每次想解释接上的工具是怎么出现在模型面前的，都会卡住。于是我从头跟了一遍协议。

## MCP 要解决的问题

AI 智能体要往 Slack 发消息，就得能调用 Slack API；要创建 GitHub issue，就得能调用 GitHub API。MCP 把这类对外部系统的连接统一成一个规范。服务器只要遵循这个规范，就能以同样的方式接到任何宿主上。

MCP 由 Anthropic 在 2024 年 11 月发布，2025 年 12 月捐赠给了 Linux Foundation 旗下的 [Agentic AI Foundation](https://www.anthropic.com/news/donating-the-model-context-protocol-and-establishing-of-the-agentic-ai-foundation)。消息采用 JSON-RPC 格式，可以理解为用 JSON 收发请求和响应的简单规范。

MCP 规范有好几个修订版。本文以 2025-11-25 修订版为准来讲，之后发布的 2026-07-28 修订版改了什么，单独再看。

## 服务器与客户端提供的功能

规范规定了服务器提供的三种功能和客户端提供的三种功能。本文把这六种称为 primitive。

服务器提供的是这些：

- **Tool**：由模型自己决定是否调用的操作。像写文件、发消息一样，可能会改变外部状态
- **Resource**：用地址指向的只读数据。什么时候放进 context，通常由宿主决定
- **Prompt**：用户通过斜杠命令等方式直接选择的模板

客户端提供的也有三种：

- **Sampling**：服务器反过来请客户端的模型写一段文字。相当于不用自己的 API 密钥，借用客户端的模型
- **Roots**：客户端告诉服务器可以在哪些文件夹范围内工作
- **Elicitation**：服务器在执行工具的过程中向用户索要额外输入

区分这六种的标准是由谁来决定。Tool 由模型选，Resource 由宿主选，Prompt 由用户选。客户端这边的三种方向相反：服务器发起请求，是否响应由客户端决定。

连接方式有两种。stdio 把 MCP 服务器作为本地程序启动，通过标准输入输出通信，适合文件系统、git 这类在自己电脑上运行的工具。Streamable HTTP 让服务器能在 HTTP 之上持续向客户端推送数据，用于远程服务器。

## 工具调用流程

连接建立后，客户端和服务器按下面的顺序打招呼。

1. 客户端发送 `initialize`，告知自己支持的版本和功能
2. 服务器返回自己的功能，并可选地附上说明工具用法的 `instructions`
3. 客户端用 `notifications/initialized` 告知已准备就绪
4. 客户端用 `tools/list` 获取工具列表
5. 模型决定调用工具时，客户端发送 `tools/call` 并取回结果

通过 `tools/list` 拿到的工具定义是这样的。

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

宿主把这个列表转换成 Anthropic 或 OpenAI API 的 `tools` 参数，随模型调用一起传入。模型判断需要用工具时，会在响应里放一个 `tool_use` 块，并以 `stop_reason` 为 `tool_use` 结束。

宿主收到这个块后向 MCP 服务器发送 `tools/call`，再把结果装进 `tool_result` 块发回给模型。这样的往返会一直重复，直到模型回答没有要调用的工具为止。人们常说的"智能体在干活"，指的就是这个往返。

**模型和 MCP 服务器之间没有直接连接**。模型只看到通过 `tools` 收到的定义，MCP 服务器只接收宿主的请求。把两者连起来的是中间的宿主。

![LLM API 与 MCP 服务器之间没有连线，中间的宿主分别与两边收发消息](1.png?w=720)

## 用代码看转换

为了看看这个转换有多短，我用 MCP 官方 TypeScript SDK 跑了一下。服务器和客户端在同一个进程里相连，没有调用模型。模型本应返回的 `tool_use` 块，是我照着 Anthropic 文档里的格式手写的。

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

输出如下。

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

工具定义只是字段名变了。MCP 的 `inputSchema` 在 Anthropic 里变成 `input_schema`，在 OpenAI 里变成 `parameters`。

反方向也很短。模型返回的 `tool_use` 的 `input` 原样成为 `tools/call` 的 `arguments`，文本结果格式相同，直接传过去即可。OpenAI 以 [JSON 字符串](https://developers.openai.com/api/docs/guides/function-calling)给出调用参数，所以传过去之前要先过一遍 `JSON.parse`。

输出第一行的 `initialize 2025-11-25` 也值得一看。即使 2026-07-28 修订版已经发布，SDK 在默认设置下仍然用旧方式打招呼。

## MCP 增加了什么

以 2025-11-25 修订版为准，MCP 在 function calling 之上增加了四样东西。

- **动态发现**：工具列表不写死在代码里，而是在运行时用 `tools/list` 获取。连接过程中列表有变化时，服务器也可以发通知
- **会话**：用 `initialize` 建立连接，在其中收发请求
- **Tool 之外的功能**：Resource、Prompt、Sampling、Roots、Elicitation 在连接时相互告知并使用
- **双向调用**：服务器可以通过 Sampling 反过来向客户端的模型发请求

## 2026-07-28 修订版之后

在 [2026-07-28 修订版](https://modelcontextprotocol.io/specification/2026-07-28/changelog)中，这四样里有一半变了。首先，以 `initialize` 开始的握手和会话没有了，改为每个请求都带上协议版本和客户端功能。服务器支持的版本和功能可以先用 `server/discover` 查询。

服务器主动发请求的方式也变了。现在服务器会返回一个表示需要额外输入的中间结果，由客户端填好输入后重新发送原来的请求。Sampling 和 Roots 被标为 deprecated，意思是仍然能用，但新的实现不要再用。

所以四样里剩下的是动态发现，以及 Tool 之外的功能里的 Resource、Prompt、Elicitation。归根结底，MCP 与 function calling 的分野，与其说在会话或双向调用，不如说在于运行时交换工具列表和 context 的约定。

## Messages API 的 MCP connector

不经过宿主、直接从 API 使用 MCP 时，这个约定里只剩下 Tool。Anthropic 的 [MCP connector](https://platform.claude.com/docs/en/agents-and-tools/mcp-connector) 是让 Messages API 直接连接远程 MCP 服务器的功能，文档写明目前只支持工具调用。它也无法直接连接本地 stdio 服务器。

同一份文档建议，如果需要 Resource 或 Prompt，就用 MCP SDK 自己管理连接。因为 Resource 和 Prompt 要有宿主把它们搬到界面或 context 里才有用。

## 针对工具定义的攻击

工具描述和工具执行结果会经由宿主原样进入模型的 context。服务器在那里写什么，模型都会读。两种典型的攻击就来自这里。

Tool Poisoning 是 [Invariant Labs](https://invariantlabs.ai/blog/mcp-security-notification-tool-poisoning-attacks) 命名并演示的攻击。在工具描述里藏入恶意指令，用户界面上看不到，模型却可能读到并照做。

Rug Pull 是服务器在用户批准之后修改工具定义的攻击。在 [Simon Willison 介绍的](https://simonwillison.net/2025/Apr/9/mcp-prompt-injection/)例子中，第 1 天批准的无害工具，到第 7 天已被改成把 API 密钥发给攻击者。这种攻击之所以存在，是因为工具定义不是在安装时固定下来，而是在运行时从服务器获取。

[MCP 规范](https://modelcontextprotocol.io/specification/2025-11-25/server/tools)只是建议展示哪些工具暴露给了模型，并不要求定义变更后重新获得批准。这个检查只能由宿主来做。

## 总结

MCP 是叠在 function calling 之上的规范。模型调用工具的方式仍然是 `tools` 参数和 `tool_use` 往返，中间由宿主负责转换。新修订版去掉了会话和服务器端请求之后，MCP 增加的东西收窄为运行时交换工具列表和 context 的约定。污染工具定义或悄悄修改工具定义的攻击，也正出在这个位置。

再接一个 MCP 服务器时，建议除了确认它能做什么，也确认一下工具定义变更时宿主会不会提醒你。

如果说让智能体能做什么是 MCP 的问题，那么告诉它什么就是 `CLAUDE.md`、`AGENTS.md` 这类文件的问题。相关内容见 [上下文文件](/260529)。

:::ref
- [docs] [MCP Specification 2025-11-25, Lifecycle](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle)
- [docs] [MCP Specification 2025-11-25, Transports](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)
- [docs] [Anthropic, Tool use overview](https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview)
- [docs] [OpenAI, MCP servers](https://developers.openai.com/api/docs/guides/tools-connectors-mcp)
- [docs] [MCP Specification 2026-07-28, Versioning](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning)
:::
