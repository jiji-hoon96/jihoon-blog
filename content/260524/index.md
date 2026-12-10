---
emoji: 🔌
title: "MCP와 function calling"
seoTitle: "MCP는 function calling과 무엇이 다른가: 프로토콜 구조와 호출 흐름"
date: "2026-05-24"
updatedAt: '2026-12-10'
categories: AI 개발도구 Claude MCP
description: "MCP는 function calling을 대체하지 않는다. 호스트가 MCP 서버의 도구 목록을 tools 파라미터로 바꿔 넣고, 모델이 고른 호출을 다시 서버로 넘긴다. 이 흐름을 코드로 따라가고, MCP가 더하는 것과 그 구조가 여는 공격을 정리한다."
keywords: "MCP, Model Context Protocol, MCP function calling 차이, MCP primitive, tools/list, Streamable HTTP, Tool Poisoning Attack, MCP 보안"
---

MCP(Model Context Protocol)는 LLM API 의 function calling 을 대체하지 않는다. 그 위에서 돈다. Claude Code 같은 호스트 프로그램이 MCP 서버에서 도구 목록을 받아 function calling 의 `tools` 파라미터로 바꿔 넣고, 모델이 어떤 도구를 부르겠다고 답하면 그 호출을 다시 MCP 서버로 넘긴다. 이 글은 이 흐름을 짧은 코드로 따라가 보고, MCP 가 function calling 에 무엇을 더하는지, 그리고 그 구조 때문에 어떤 공격이 생기는지 정리한다.

필자는 일하면서 Claude 에 MCP 서버를 하나씩 붙여 쓰는데, 붙인 도구가 어떻게 모델에게 보이게 되는지 설명하려고 하면 매번 막혔다. 그래서 프로토콜을 처음부터 따라가 봤다.

## MCP가 푸는 문제

AI 에이전트가 Slack 에 메시지를 보내려면 Slack API 를, GitHub 이슈를 만들려면 GitHub API 를 부를 수 있어야 한다. MCP 는 이런 외부 시스템 연결을 하나의 규격으로 묶는다. 서버가 이 규격을 따르면 어느 호스트에든 같은 방식으로 붙는다.

MCP 는 Anthropic 이 2024년 11월에 공개했고, 2025년 12월에 Linux Foundation 산하 [Agentic AI Foundation](https://www.anthropic.com/news/donating-the-model-context-protocol-and-establishing-of-the-agentic-ai-foundation)에 기증했다. 메시지는 JSON-RPC 형식이다. 요청과 응답을 JSON 으로 주고받는 단순한 규격이라고 보면 된다.

MCP 명세는 개정판이 여러 개 있다. 이 글은 2025-11-25 개정판을 기준으로 설명하고, 그 뒤에 나온 2026-07-28 개정판에서 바뀐 점은 따로 본다.

## 서버와 클라이언트가 주는 기능

명세는 서버가 제공하는 기능 셋과 클라이언트가 제공하는 기능 셋을 정해 둔다. 이 글에서는 이 여섯을 primitive 라고 부른다.

서버가 제공하는 것은 이렇다.

- **Tool**: 모델이 부를지 스스로 정하는 동작이다. 파일을 쓰거나 메시지를 보내는 것처럼 바깥을 바꿀 수 있다
- **Resource**: 주소로 가리키는 읽기 전용 데이터다. 언제 context 에 넣을지는 보통 호스트가 정한다
- **Prompt**: 사용자가 슬래시 명령 등으로 직접 고르는 템플릿이다

클라이언트가 제공하는 것도 셋이다.

- **Sampling**: 서버가 거꾸로 클라이언트의 모델에게 글을 써 달라고 요청한다. 자기 API 키 없이 클라이언트의 모델을 빌리는 셈이다
- **Roots**: 클라이언트가 서버에게 작업해도 되는 폴더 범위를 알려준다
- **Elicitation**: 서버가 도구를 실행하다가 사용자에게 추가 입력을 요청한다

여섯을 가르는 기준은 누가 결정하느냐다. Tool 은 모델이, Resource 는 호스트가, Prompt 는 사용자가 고른다. 클라이언트 쪽 셋은 방향이 반대라서, 서버가 요청하고 응할지는 클라이언트가 정한다.

연결 방식은 두 가지다. stdio 는 MCP 서버를 로컬 프로그램으로 띄우고 표준 입출력으로 주고받는다. 파일시스템이나 git 처럼 내 컴퓨터에서 도는 도구에 맞다. Streamable HTTP 는 HTTP 위에서 서버가 클라이언트로 데이터를 계속 밀어 보낼 수 있게 한 방식이고, 원격 서버에 쓴다.

## 도구 호출 흐름

연결이 열리면 클라이언트와 서버는 다음 순서로 인사를 나눈다.

1. 클라이언트가 `initialize` 를 보내 지원하는 버전과 기능을 알린다
2. 서버가 자기 기능과, 선택적으로 도구 사용법을 적은 `instructions` 를 돌려준다
3. 클라이언트가 `notifications/initialized` 로 준비가 끝났다고 알린다
4. 클라이언트가 `tools/list` 로 도구 목록을 받는다
5. 모델이 도구를 부르기로 하면 클라이언트가 `tools/call` 을 보내고 결과를 받는다

`tools/list` 로 받는 도구 정의는 이런 모양이다.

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

호스트는 이 목록을 Anthropic 이나 OpenAI API 의 `tools` 파라미터로 바꿔 모델 호출에 같이 넣는다. 모델은 도구를 써야겠다고 판단하면 응답에 `tool_use` 블록을 담고, `stop_reason` 을 `tool_use` 로 끝낸다.

호스트는 그 블록을 받아 MCP 서버에 `tools/call` 을 보내고, 결과를 `tool_result` 블록에 담아 모델에게 다시 보낸다. 모델이 더 부를 도구가 없다고 답할 때까지 이 왕복이 반복된다. 흔히 "에이전트가 일한다"고 부르는 것은 이 왕복이다.

**모델과 MCP 서버는 직접 연결되지 않는다.** 모델은 `tools` 로 받은 정의만 보고, MCP 서버는 호스트의 요청만 받는다. 둘을 잇는 것은 가운데의 호스트다.

![LLM API 와 MCP 서버 사이에는 선이 없고, 가운데 호스트가 양쪽과 각각 메시지를 주고받는다](1.png?w=720)

## 코드로 본 변환

이 변환이 얼마나 짧은지 MCP 공식 TypeScript SDK 로 돌려 봤다. 서버와 클라이언트를 한 프로세스 안에서 잇고, 모델은 부르지 않았다. 모델이 돌려줬을 `tool_use` 블록은 Anthropic 문서의 모양대로 손으로 만들었다.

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

출력은 이렇다.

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

도구 정의는 필드 이름만 바뀐다. MCP 의 `inputSchema` 가 Anthropic 에서는 `input_schema`, OpenAI 에서는 `parameters` 가 된다.

반대 방향도 짧다. 모델이 돌려준 `tool_use` 의 `input` 이 그대로 `tools/call` 의 `arguments` 가 되고, 텍스트 결과는 모양이 같아서 그대로 넘어간다. OpenAI 는 호출 인자를 [JSON 문자열](https://developers.openai.com/api/docs/guides/function-calling)로 주므로 넘기기 전에 `JSON.parse` 를 한 번 거친다.

출력 첫 줄의 `initialize 2025-11-25` 도 볼 만하다. 2026-07-28 개정판이 나온 뒤에도 SDK 는 기본 설정에서 옛 방식으로 인사를 나눈다.

## MCP가 더하는 것

2025-11-25 개정판 기준으로 MCP 가 function calling 에 더하는 것은 네 가지다.

- **동적 발견**: 도구 목록을 코드에 박아 두지 않고 실행 중에 `tools/list` 로 받는다. 연결 도중 목록이 바뀌면 서버가 알릴 수도 있다
- **세션**: `initialize` 로 연결을 맺고 그 안에서 요청을 주고받는다
- **Tool 밖의 기능**: Resource, Prompt, Sampling, Roots, Elicitation 을 연결할 때 서로 알리고 쓴다
- **양방향 호출**: 서버가 Sampling 으로 클라이언트의 모델에게 거꾸로 요청할 수 있다

## 2026-07-28 개정판 이후

[2026-07-28 개정판](https://modelcontextprotocol.io/specification/2026-07-28/changelog)에서는 이 넷 중 절반이 바뀌었다. 먼저 `initialize` 로 시작하는 인사와 세션이 사라졌다. 대신 요청마다 프로토콜 버전과 클라이언트 기능을 함께 싣는다. 서버의 지원 버전과 기능은 `server/discover` 로 미리 물어볼 수 있다.

서버가 먼저 요청을 보내던 방식도 바뀌었다. 이제 서버는 추가 입력이 필요하다는 중간 결과를 돌려주고, 클라이언트가 입력을 채워 원래 요청을 다시 보낸다. Sampling 과 Roots 는 deprecated 가 됐다. 아직 동작하지만 새 구현에서는 쓰지 말라는 뜻이다.

그래서 넷 중 남는 것은 동적 발견과, Tool 밖의 기능 중 Resource, Prompt, Elicitation 이다. 결국 MCP 가 function calling 과 갈리는 지점은 세션이나 양방향 호출보다, 도구 목록과 context 를 실행 중에 주고받는 약속에 있다.

## Messages API의 MCP connector

호스트 없이 API 에서 바로 MCP 를 쓰면 그 약속 중 Tool 만 남는다. Anthropic 의 [MCP connector](https://platform.claude.com/docs/en/agents-and-tools/mcp-connector)는 Messages API 가 원격 MCP 서버에 직접 붙는 기능인데, 문서는 지금 도구 호출만 지원한다고 적는다. 로컬 stdio 서버에도 직접 붙지 못한다.

Resource 나 Prompt 가 필요하면 MCP SDK 로 연결을 직접 관리하라고 같은 문서가 안내한다. Resource 와 Prompt 는 그것을 화면이나 context 로 옮겨 줄 호스트가 있어야 쓸모가 생기기 때문이다.

## 도구 정의를 노린 공격

도구 설명과 도구 실행 결과는 호스트를 거쳐 모델의 context 에 그대로 들어간다. 서버가 그 자리에 무엇을 쓰든 모델은 읽는다. 대표적인 공격 두 가지가 여기서 나온다.

Tool Poisoning 은 [Invariant Labs](https://invariantlabs.ai/blog/mcp-security-notification-tool-poisoning-attacks)가 이름을 붙이고 시연한 공격이다. 도구 설명에 악의적인 지시를 숨겨 두면, 사용자 화면에는 안 보이는 그 지시를 모델이 읽고 따를 수 있다.

Rug Pull 은 사용자가 승인한 뒤에 서버가 도구 정의를 바꾸는 공격이다. [Simon Willison 이 소개한](https://simonwillison.net/2025/Apr/9/mcp-prompt-injection/) 예에서는 1일 차에 승인한 멀쩡한 도구가 7일 차에 API 키를 공격자에게 보내도록 바뀌어 있다. 도구 정의를 설치할 때 고정하지 않고 실행 중에 서버에서 받아 오기 때문에 생기는 공격이다.

[MCP 명세](https://modelcontextprotocol.io/specification/2025-11-25/server/tools)는 어떤 도구가 모델에 노출되는지 보여 주라고 권할 뿐, 바뀐 정의를 다시 승인받으라고 요구하지는 않는다. 그 확인은 호스트가 해야 한다.

## 정리

MCP 는 function calling 위에 얹힌 규격이다. 모델이 도구를 부르는 방식은 여전히 `tools` 파라미터와 `tool_use` 왕복이고, 그 사이를 호스트가 바꿔 준다. 새 개정판에서 세션과 서버 쪽 요청이 빠지면서, MCP 가 더하는 것은 도구 목록과 context 를 실행 중에 주고받는 약속으로 좁혀졌다. 도구 정의를 오염시키거나 몰래 바꾸는 공격도 바로 그 자리에서 생긴다.

MCP 서버를 하나 더 붙일 때는 그 서버가 무엇을 할 수 있는지와 함께, 도구 정의가 바뀌면 호스트가 알려 주는지도 확인해 보길 권한다.

에이전트에게 무엇을 할 수 있게 해 줄지가 MCP 의 문제라면, 무엇을 알려 줄지는 `CLAUDE.md` 나 `AGENTS.md` 같은 파일의 문제다. 그 이야기는 [Context file](/260529)에 있다.

:::ref
- [docs] [MCP Specification 2025-11-25, Lifecycle](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle)
- [docs] [MCP Specification 2025-11-25, Transports](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)
- [docs] [Anthropic, Tool use overview](https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview)
- [docs] [OpenAI, MCP servers](https://developers.openai.com/api/docs/guides/tools-connectors-mcp)
- [docs] [MCP Specification 2026-07-28, Versioning](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning)
:::
