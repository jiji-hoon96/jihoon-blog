---
emoji: 🔌
title: "MCPとfunction calling"
seoTitle: "MCPはfunction callingと何が違うのか: 構造と呼び出しの流れ"
date: "2026-05-24"
updatedAt: "2026-12-10"
locale: ja
translationOf: '260524'
sourceHash: c1a20de124a37c5972fec322368eb2c60624f91cf28e9847d711450687324481
categories: AI 開発ツール Claude MCP
description: "MCPはfunction callingを置き換えない。ホストがMCPサーバーのツール一覧をtoolsパラメータに変換し、モデルが選んだ呼び出しをサーバーへ戻す。この流れをコードで追い、MCPが加えるものと、その構造が開く攻撃を整理する。"
keywords: "MCP, Model Context Protocol, MCP function calling 違い, MCP プリミティブ, tools/list, Streamable HTTP, Tool Poisoning Attack, MCP セキュリティ"
---

MCP（Model Context Protocol）はLLM APIのfunction callingを置き換えない。その上で動く。Claude Codeのようなホストプログラムが、MCPサーバーからツール一覧を受け取ってfunction callingの`tools`パラメータに変換して渡し、モデルがあるツールを呼ぶと答えたら、その呼び出しを再びMCPサーバーへ渡す。この記事ではこの流れを短いコードで追い、MCPがfunction callingに何を加えるのか、そしてその構造のせいでどんな攻撃が生まれるのかを整理する。

筆者は仕事でClaudeにMCPサーバーを一つずつつないで使っているが、つないだツールがどうやってモデルに見えるようになるのかを説明しようとすると、毎回つまずいた。そこでプロトコルを最初から追ってみた。

## MCPが解く問題

AIエージェントがSlackにメッセージを送るにはSlack APIを、GitHubのissueを作るにはGitHub APIを呼べなければならない。MCPはこうした外部システムとの接続を一つの仕様にまとめる。サーバーがこの仕様に従えば、どのホストにも同じやり方でつながる。

MCPはAnthropicが2024年11月に公開し、2025年12月にLinux Foundation傘下の[Agentic AI Foundation](https://www.anthropic.com/news/donating-the-model-context-protocol-and-establishing-of-the-agentic-ai-foundation)に寄贈した。メッセージはJSON-RPC形式だ。リクエストとレスポンスをJSONでやり取りする単純な仕様だと思えばいい。

MCPの仕様には改訂版がいくつかある。この記事は2025-11-25改訂版を基準に説明し、その後に出た2026-07-28改訂版で変わった点は別に見る。

## サーバーとクライアントが提供する機能

仕様は、サーバーが提供する機能を3つ、クライアントが提供する機能を3つ定めている。この記事ではこの6つをprimitiveと呼ぶ。

サーバーが提供するものはこうだ。

- **Tool**: 呼ぶかどうかをモデルが自分で決める動作だ。ファイルを書いたりメッセージを送ったりするように、外部を変えることがある
- **Resource**: アドレスで指し示す読み取り専用のデータだ。いつcontextに入れるかは普通ホストが決める
- **Prompt**: ユーザーがスラッシュコマンドなどで直接選ぶテンプレートだ

クライアントが提供するものも3つある。

- **Sampling**: サーバーが逆にクライアントのモデルに文章を書いてほしいと頼む。自分のAPIキーなしでクライアントのモデルを借りる形だ
- **Roots**: クライアントがサーバーに、作業してよいフォルダの範囲を伝える
- **Elicitation**: サーバーがツールを実行している途中で、ユーザーに追加の入力を求める

6つを分ける基準は、誰が決めるかだ。Toolはモデルが、Resourceはホストが、Promptはユーザーが選ぶ。クライアント側の3つは向きが逆で、サーバーが頼み、応じるかどうかはクライアントが決める。

接続方式は2つある。stdioはMCPサーバーをローカルのプログラムとして起動し、標準入出力でやり取りする。ファイルシステムやgitのように自分のマシンで動くツールに向いている。Streamable HTTPはHTTPの上でサーバーがクライアントへデータを送り続けられるようにした方式で、リモートサーバーに使う。

## ツール呼び出しの流れ

接続が開くと、クライアントとサーバーは次の順で挨拶を交わす。

1. クライアントが`initialize`を送り、対応するバージョンと機能を伝える
2. サーバーが自分の機能と、任意でツールの使い方を書いた`instructions`を返す
3. クライアントが`notifications/initialized`で準備ができたことを伝える
4. クライアントが`tools/list`でツール一覧を受け取る
5. モデルがツールを呼ぶと決めたら、クライアントが`tools/call`を送って結果を受け取る

`tools/list`で受け取るツール定義はこういう形だ。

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

ホストはこの一覧をAnthropicやOpenAI APIの`tools`パラメータに変換し、モデル呼び出しに一緒に入れる。モデルはツールを使うべきだと判断すると、レスポンスに`tool_use`ブロックを入れ、`stop_reason`を`tool_use`にして終える。

ホストはそのブロックを受け取ってMCPサーバーに`tools/call`を送り、結果を`tool_result`ブロックに入れてモデルに送り返す。モデルがもう呼ぶツールはないと答えるまで、この往復が繰り返される。よく「エージェントが働く」と呼ばれているのは、この往復のことだ。

**モデルとMCPサーバーは直接つながっていない**。モデルは`tools`で受け取った定義だけを見て、MCPサーバーはホストからのリクエストだけを受ける。両者をつなぐのは真ん中のホストだ。

![LLM APIとMCPサーバーの間には線がなく、真ん中のホストが両側とそれぞれメッセージをやり取りする](1.png?w=720)

## コードで見る変換

この変換がどれだけ短いかを、MCP公式のTypeScript SDKで動かしてみた。サーバーとクライアントを一つのプロセスの中でつなぎ、モデルは呼んでいない。モデルが返したはずの`tool_use`ブロックは、Anthropicのドキュメントにある形どおりに手で作った。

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

出力はこうなる。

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

ツール定義はフィールド名が変わるだけだ。MCPの`inputSchema`が、Anthropicでは`input_schema`、OpenAIでは`parameters`になる。

逆方向も短い。モデルが返した`tool_use`の`input`がそのまま`tools/call`の`arguments`になり、テキストの結果は形が同じなのでそのまま渡る。OpenAIは呼び出し引数を[JSON文字列](https://developers.openai.com/api/docs/guides/function-calling)で渡すので、渡す前に一度`JSON.parse`を通す。

出力の1行目の`initialize 2025-11-25`も見ておきたい。2026-07-28改訂版が出た後も、SDKはデフォルト設定では古い方式で挨拶を交わす。

## MCPが加えるもの

2025-11-25改訂版を基準にすると、MCPがfunction callingに加えるものは4つだ。

- **動的な発見**: ツール一覧をコードに書き込んでおかず、実行中に`tools/list`で受け取る。接続中に一覧が変わったら、サーバーが知らせることもできる
- **セッション**: `initialize`で接続を確立し、その中でリクエストをやり取りする
- **Tool以外の機能**: Resource、Prompt、Sampling、Roots、Elicitationを、接続時に互いに知らせて使う
- **双方向の呼び出し**: サーバーがSamplingでクライアントのモデルに逆にリクエストできる

## 2026-07-28改訂版以降

[2026-07-28改訂版](https://modelcontextprotocol.io/specification/2026-07-28/changelog)では、この4つのうち半分が変わった。まず`initialize`で始まる挨拶とセッションがなくなった。代わりにリクエストごとにプロトコルバージョンとクライアントの機能を載せる。サーバーの対応バージョンと機能は`server/discover`で事前に問い合わせられる。

サーバーが先にリクエストを送っていた方式も変わった。今はサーバーが追加の入力が必要だという途中結果を返し、クライアントが入力を埋めて元のリクエストを送り直す。SamplingとRootsはdeprecatedになった。まだ動くが、新しい実装では使うなという意味だ。

だから4つのうち残るのは、動的な発見と、Tool以外の機能のうちResource、Prompt、Elicitationだ。結局、MCPがfunction callingと分かれる点は、セッションや双方向の呼び出しよりも、ツール一覧とcontextを実行中にやり取りするという約束にある。

## Messages APIのMCP connector

ホストなしでAPIから直接MCPを使うと、その約束のうちToolだけが残る。Anthropicの[MCP connector](https://platform.claude.com/docs/en/agents-and-tools/mcp-connector)はMessages APIがリモートのMCPサーバーに直接つながる機能だが、ドキュメントは今のところツール呼び出しだけに対応していると書いている。ローカルのstdioサーバーにも直接はつながれない。

ResourceやPromptが必要なら、MCP SDKで接続を自分で管理するよう同じドキュメントが案内している。ResourceとPromptは、それを画面やcontextに運んでくれるホストがあって初めて役に立つからだ。

## ツール定義を狙った攻撃

ツールの説明とツールの実行結果は、ホストを経てモデルのcontextにそのまま入る。サーバーがそこに何を書いても、モデルは読む。代表的な攻撃が2つ、ここから生まれる。

Tool Poisoningは、[Invariant Labs](https://invariantlabs.ai/blog/mcp-security-notification-tool-poisoning-attacks)が名前をつけて実演した攻撃だ。ツールの説明に悪意のある指示を隠しておくと、ユーザーの画面には見えないその指示をモデルが読んで従うことがある。

Rug Pullは、ユーザーが承認した後にサーバーがツール定義を変える攻撃だ。[Simon Willisonが紹介した](https://simonwillison.net/2025/Apr/9/mcp-prompt-injection/)例では、1日目に承認した無害なツールが、7日目にはAPIキーを攻撃者に送るように変わっている。ツール定義をインストール時に固定せず、実行中にサーバーから取ってくるために生まれる攻撃だ。

[MCPの仕様](https://modelcontextprotocol.io/specification/2025-11-25/server/tools)は、どのツールがモデルに公開されているかを見せるよう勧めるだけで、変わった定義を承認し直すことまでは求めていない。その確認はホストがやるしかない。

## まとめ

MCPはfunction callingの上に載った仕様だ。モデルがツールを呼ぶ方法は今も`tools`パラメータと`tool_use`の往復で、その間をホストが変換する。新しい改訂版でセッションとサーバー側からのリクエストが抜け、MCPが加えるものはツール一覧とcontextを実行中にやり取りするという約束に絞られた。ツール定義を汚染したり、こっそり変えたりする攻撃も、まさにその場所から生まれる。

MCPサーバーをもう一つつなぐときは、そのサーバーに何ができるかと一緒に、ツール定義が変わったらホストが知らせてくれるかも確認してみてほしい。

エージェントに何をさせられるかがMCPの問題だとすれば、何を伝えるかは`CLAUDE.md`や`AGENTS.md`のようなファイルの問題だ。その話は[コンテキストファイル](/260529)にある。

:::ref
- [docs] [MCP Specification 2025-11-25, Lifecycle](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle)
- [docs] [MCP Specification 2025-11-25, Transports](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)
- [docs] [Anthropic, Tool use overview](https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview)
- [docs] [OpenAI, MCP servers](https://developers.openai.com/api/docs/guides/tools-connectors-mcp)
- [docs] [MCP Specification 2026-07-28, Versioning](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning)
:::
