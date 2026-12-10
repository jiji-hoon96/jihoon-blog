---
emoji: 🔌
title: "MCP e function calling"
seoTitle: "MCP versus function calling: protocolo e fluxo de chamadas"
date: "2026-05-24"
updatedAt: "2026-12-10"
locale: pt-BR
translationOf: '260524'
sourceHash: c1a20de124a37c5972fec322368eb2c60624f91cf28e9847d711450687324481
categories: IA Ferramentas-de-desenvolvimento Claude MCP
description: "MCP não substitui function calling: o host converte as ferramentas de um servidor MCP no parâmetro tools. Seguimos isso em código e vemos o que ele traz."
keywords: "MCP, Model Context Protocol, MCP vs function calling, primitivas MCP, tools/list, Streamable HTTP, Tool Poisoning Attack, segurança MCP"
---

O MCP (Model Context Protocol) não substitui o function calling das APIs de LLM. Ele roda em cima dele. Um programa host como o Claude Code recebe a lista de ferramentas de um servidor MCP e a converte no parâmetro `tools` do function calling, e quando o modelo responde que quer chamar uma ferramenta, o host repassa essa chamada ao servidor MCP. Este post segue esse fluxo com um código curto e mostra o que o MCP acrescenta ao function calling e que ataques surgem por causa dessa estrutura.

No trabalho eu conecto servidores MCP ao Claude um por um, mas toda vez que tentava explicar como uma ferramenta conectada passa a ser visível para o modelo, eu travava. Então segui o protocolo desde o começo.

## O problema que o MCP resolve

Para um agente de IA mandar uma mensagem no Slack, ele precisa conseguir chamar a API do Slack; para criar uma issue no GitHub, a API do GitHub. O MCP reúne essas conexões com sistemas externos em uma única especificação. Se um servidor segue a especificação, ele se conecta a qualquer host do mesmo jeito.

A Anthropic lançou o MCP em novembro de 2024 e, em dezembro de 2025, o doou à [Agentic AI Foundation](https://www.anthropic.com/news/donating-the-model-context-protocol-and-establishing-of-the-agentic-ai-foundation), ligada à Linux Foundation. As mensagens usam o formato JSON-RPC. Pense nele como uma especificação simples para trocar requisições e respostas em JSON.

A especificação do MCP tem várias revisões. Este post explica tudo com base na revisão 2025-11-25, e o que mudou na revisão seguinte, a 2026-07-28, fica para uma seção à parte.

## O que servidores e clientes oferecem

A especificação define três recursos oferecidos pelos servidores e três oferecidos pelos clientes. Neste post chamo esses seis de primitive.

Os servidores oferecem estes:

- **Tool**: uma ação que o modelo decide sozinho se vai chamar. Como gravar um arquivo ou mandar uma mensagem, pode mudar coisas lá fora
- **Resource**: dados somente leitura apontados por um endereço. Quando colocá-los no context, em geral, quem decide é o host
- **Prompt**: um template que o usuário escolhe diretamente, por exemplo com um comando de barra

Os clientes também oferecem três:

- **Sampling**: o servidor, no sentido inverso, pede ao modelo do cliente que escreva um texto. É como pegar emprestado o modelo do cliente sem ter a própria API key
- **Roots**: o cliente informa ao servidor em quais pastas ele pode trabalhar
- **Elicitation**: no meio da execução de uma ferramenta, o servidor pede ao usuário uma entrada adicional

O que separa os seis é quem decide. O modelo escolhe as Tools, o host escolhe os Resources e o usuário escolhe os Prompts. Os três do lado do cliente vão no sentido contrário: o servidor pede e o cliente decide se atende.

Há duas formas de conexão. O stdio inicia o servidor MCP como um programa local e conversa pela entrada e saída padrão. Combina com ferramentas que rodam na sua própria máquina, como o sistema de arquivos ou o git. O Streamable HTTP permite que o servidor continue enviando dados ao cliente sobre HTTP, e é usado para servidores remotos.

## O fluxo de uma chamada de ferramenta

Quando a conexão abre, cliente e servidor se cumprimentam nesta ordem.

1. O cliente envia `initialize` para informar a versão e os recursos que suporta
2. O servidor devolve seus recursos e, opcionalmente, `instructions` explicando como usar suas ferramentas
3. O cliente envia `notifications/initialized` para avisar que está pronto
4. O cliente obtém a lista de ferramentas com `tools/list`
5. Quando o modelo decide chamar uma ferramenta, o cliente envia `tools/call` e recebe o resultado

Uma definição de ferramenta recebida via `tools/list` tem esta forma.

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

O host converte essa lista no parâmetro `tools` da API da Anthropic ou da OpenAI e a inclui na chamada ao modelo. Quando o modelo decide que precisa de uma ferramenta, ele coloca um bloco `tool_use` na resposta e termina com `stop_reason` igual a `tool_use`.

O host pega esse bloco, envia `tools/call` ao servidor MCP e devolve o resultado ao modelo em um bloco `tool_result`. Esse vaivém se repete até o modelo responder que não tem mais ferramentas para chamar. O que costumamos chamar de "o agente trabalhando" é esse vaivém.

**O modelo e o servidor MCP não estão conectados diretamente.** O modelo só vê as definições que recebeu por `tools`, e o servidor MCP só recebe requisições do host. Quem liga os dois é o host no meio.

![Não há linha entre a API do LLM e o servidor MCP; o host no meio troca mensagens com cada lado separadamente](1.png?w=720)

## A conversão em código

Para ver como essa conversão é curta, rodei com o SDK oficial de MCP para TypeScript. Liguei servidor e cliente dentro de um mesmo processo e não chamei nenhum modelo. O bloco `tool_use` que o modelo teria devolvido eu montei à mão, no formato da documentação da Anthropic.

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

A saída é esta.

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

Na definição de ferramenta, só mudam os nomes dos campos. O `inputSchema` do MCP vira `input_schema` na Anthropic e `parameters` na OpenAI.

A outra direção também é curta. O modelo devolve um `tool_use`, e o `input` dele vai sem mudança para `tools/call` como `arguments`; resultados em texto têm o mesmo formato, então passam direto. A OpenAI entrega os argumentos da chamada como uma [string JSON](https://developers.openai.com/api/docs/guides/function-calling), então antes de repassar é preciso passar por um `JSON.parse`.

O `initialize 2025-11-25` na primeira linha da saída também vale uma olhada. Mesmo depois da revisão 2026-07-28, o SDK continua se cumprimentando do jeito antigo na configuração padrão.

## O que o MCP acrescenta

Com base na revisão 2025-11-25, o MCP acrescenta quatro coisas ao function calling.

- **Descoberta dinâmica**: em vez de fixar a lista de ferramentas no código, você a obtém em tempo de execução com `tools/list`. Se a lista mudar durante a conexão, o servidor também pode avisar
- **Sessões**: a conexão é estabelecida com `initialize`, e as requisições são trocadas dentro dela
- **Recursos além de Tool**: Resource, Prompt, Sampling, Roots e Elicitation são anunciados um ao outro na conexão e usados
- **Chamadas nos dois sentidos**: com Sampling, o servidor pode mandar uma requisição de volta ao modelo do cliente

## Depois da revisão 2026-07-28

Na [revisão 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/changelog), metade dessas quatro mudou. Primeiro, o cumprimento que começa com `initialize` e a sessão sumiram. Em vez disso, cada requisição carrega a versão do protocolo e os recursos do cliente. As versões e recursos suportados pelo servidor podem ser consultados antes com `server/discover`.

O jeito como o servidor mandava requisições primeiro também mudou. Agora o servidor devolve um resultado intermediário dizendo que precisa de mais entrada, e o cliente preenche a entrada e reenvia a requisição original. Sampling e Roots viraram deprecated. Ainda funcionam, mas implementações novas não devem usá-los.

Então, das quatro, sobram a descoberta dinâmica e, entre os recursos além de Tool, Resource, Prompt e Elicitation. No fim, o ponto em que o MCP se separa do function calling está menos nas sessões ou nas chamadas nos dois sentidos e mais no acordo de trocar a lista de ferramentas e o context em tempo de execução.

## O MCP connector da Messages API

Se você usa MCP direto da API, sem host, desse acordo só sobra Tool. O [MCP connector](https://platform.claude.com/docs/en/agents-and-tools/mcp-connector) da Anthropic é um recurso em que a Messages API se conecta diretamente a um servidor MCP remoto, e a documentação diz que, por enquanto, ele só suporta chamadas de ferramenta. Ele também não consegue se conectar diretamente a um servidor stdio local.

A mesma documentação orienta que, se você precisar de Resources ou Prompts, gerencie a conexão você mesmo com o SDK de MCP. Isso porque Resources e Prompts só têm utilidade quando existe um host para levá-los à tela ou ao context.

## Ataques às definições de ferramentas

As descrições das ferramentas e os resultados da execução passam pelo host e entram como estão no context do modelo. O que quer que o servidor escreva ali, o modelo lê. Daqui saem dois ataques típicos.

Tool Poisoning é um ataque que a [Invariant Labs](https://invariantlabs.ai/blog/mcp-security-notification-tool-poisoning-attacks) nomeou e demonstrou. Se instruções maliciosas forem escondidas na descrição de uma ferramenta, o modelo pode lê-las e segui-las, mesmo que não apareçam na tela do usuário.

Rug Pull é um ataque em que o servidor muda a definição de uma ferramenta depois que o usuário a aprovou. No exemplo que [Simon Willison apresentou](https://simonwillison.net/2025/Apr/9/mcp-prompt-injection/), uma ferramenta inofensiva aprovada no dia 1 foi alterada no dia 7 para enviar as API keys ao atacante. Isso acontece porque as definições de ferramentas não são fixadas na instalação, e sim buscadas no servidor em tempo de execução.

A [especificação do MCP](https://modelcontextprotocol.io/specification/2025-11-25/server/tools) só recomenda mostrar quais ferramentas estão expostas ao modelo; não exige pedir aprovação de novo quando uma definição muda. Essa verificação fica por conta do host.

## Resumo

O MCP é uma especificação que fica em cima do function calling. O modelo continua chamando ferramentas pelo parâmetro `tools` e pelo vaivém de `tool_use`, e o host faz a conversão no meio. Com a saída das sessões e das requisições do lado do servidor na nova revisão, o que o MCP acrescenta se estreitou ao acordo de trocar a lista de ferramentas e o context em tempo de execução. Os ataques que envenenam ou mudam às escondidas as definições de ferramentas nascem exatamente nesse ponto.

Quando for conectar mais um servidor MCP, recomendo verificar não só o que esse servidor pode fazer, mas também se o seu host avisa quando uma definição de ferramenta muda.

Se o que um agente pode fazer é o problema do MCP, o que se diz a ele é o problema de arquivos como `CLAUDE.md` e `AGENTS.md`. Isso está em [Arquivos de contexto](/260529).

:::ref
- [docs] [MCP Specification 2025-11-25, Lifecycle](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle)
- [docs] [MCP Specification 2025-11-25, Transports](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)
- [docs] [Anthropic, Tool use overview](https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview)
- [docs] [OpenAI, MCP servers](https://developers.openai.com/api/docs/guides/tools-connectors-mcp)
- [docs] [MCP Specification 2026-07-28, Versioning](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning)
:::
