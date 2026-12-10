---
emoji: 💸
title: 'How to Save AI Tokens'
seoTitle: 'How to Save AI Tokens: Proven Ways to Cut Claude Code Costs'
date: '2026-06-11'
updatedAt: '2026-12-10'
categories: AI Tokens
description: 'Where AI coding token costs come from and how to cut them. I measured MCP tools making a call about 12x pricier, then cover prompt caching and Batch API.'
keywords: 'save AI tokens, Claude Code cost, reduce token costs, prompt caching, context engineering, subagent, MCP tokens, Cursor Composer, model routing, context rot, LLM cost optimization'
locale: en
translationOf: '260611'
sourceHash: 15fa12b0b7c921c3334ef0a0d324506c07c6801dca465f5708a2bc08733f783a
---

When you use AI coding tools, token costs pile up faster than you expect. This post covers where those costs come from and what you can do to cut them. For some of them, I made the calls myself and measured the token counts.

The short answer is that the saving methods fall into three groups. For the same job, send less. For the same input, send it more cheaply. For the same answer, hand it to a cheaper model. The methods below differ only in which of these three they reduce.

For the first few months, I didn't think about cost either: when I ran out of tokens, I paid and moved to a pricier subscription. Then came a point where the monthly fee became a burden for individuals, and the total cost for companies. So I decided to look at the cost side on its own.

## Where Token Costs Come From

A model has no memory. So on every call, you send the system prompt, the tool definitions, and the whole conversation so far all over again. Everything you send this way becomes input tokens, and the answer the model produces becomes output tokens. That's where cost starts.

The Anthropic SDK response splits the token count into four fields.

![The usage object in an Anthropic SDK response. Input, cache write, cache read, and output tokens are reported separately](1.png)

- `input_tokens`: the part of the input you sent that wasn't read from the cache
- `output_tokens`: the answer the model produced
- `cache_creation_input_tokens`: tokens written to the cache for the first time in this call
- `cache_read_input_tokens`: tokens read back from a stored cache

Each of the four has a different price. The most expensive is output, and the cheapest is input read from the cache.

At Anthropic, reading from the cache costs only 10% of the normal input price. Writing it the first time costs 1.25 times. You pay a bit more once, and save 90% from then on.

### When the Cache Holds

The cache only works when the opening part of the prompt is identical to the previous call. If even one character differs near the front, everything after it is computed fresh. Anthropic reads the cache in the order tool definitions, system prompt, conversation, so changing a single tool definition invalidates all the cache after it.

![The prompt cache has to match in order from the start, and when something near the front changes, the cache after it is invalidated](2.webp)

So you need to put what doesn't change first and what changes every time last. Put a single line with the current time at the front of the prompt, and the cache breaks every time. Why this condition exists is covered in [How Tokens Work](/260610).

In a conversation the input changes every turn, so you'd think the cache would break every time, but it doesn't. A conversation leaves the earlier content as is and only adds the new question at the end. Compared from the front with the previous input, the first difference is always at the very end. Tools like Claude Code are built to work this way, so there's nothing the user needs to set up.

### Prices by Model

Put the price lists from Anthropic, OpenAI, and Google side by side, and at all three, output costs 5–6 times more than input. Even within the same tier, prices differ by 3–6 times between models.

**So the main line of saving is getting shorter output, using a cheaper model when it gives the same answer, and putting input that doesn't change into the cache.** Each of these three comes back in the saving methods below.

### Tokenizer Differences

A tokenizer is the tool that splits text into tokens. With a different tokenizer, the same sentence gets a different token count.

I split the same sentences with OpenAI's old tokenizer (cl100k_base) and its new one (o200k_base). For English sentences the two were the same. For Korean sentences, the old tokenizer used 31–43% more tokens.

![Token counts for Korean and English sentences by tokenizer](3.png?w=720)

That's because the old tokenizer breaks Korean into small pieces, while the new one groups frequently used chunks like "개발" and "입니다" into a single token. If you work in Korean, your bill can differ quite a bit because of the tokenizer, even at the same price per token.

## Patterns That Waste Tokens

The ways I and the developers around me waste tokens come down to a few.

### Too Many MCP Tools

[MCP](/260524) is a protocol that connects agents to external systems. Once you attach an MCP server, you rarely detach it. But the descriptions and usage of the attached tools ride along in the input on every call. The same goes for tools you don't use.

I measured how big this difference is. I sent the same question once with no MCP at all, and once with the 27 MCP tools I normally use attached. In both cases, the model never used a tool.

![Results of sending the same question without MCP and with 27 MCP tools attached. Input tokens grew from 41 to 10,335](6.png)

Input tokens went from 41 to about 10,000, and the cost of a single call became about 12 times higher. The answer was the same. Without using a tool even once, just having them attached costs this much every time.

Because of this problem, Claude Code turns on MCP Tool Search by default. At first it sends only tool names and server descriptions, and sends a tool's detailed usage when that tool is actually used. Since this measurement, I detach MCP servers I don't use.

### Long Context

If you keep dragging a long conversation along, tokens grow and the accuracy of answers drops.

![The first page of the "Lost in the Middle" paper. It shows a U-shaped curve where accuracy is lowest when the document with the answer is in the middle](4.jpg)

In the "Lost in the Middle" paper, Liu's team at Stanford showed that models find important information well when it is at the start or end, but poorly when it is in the middle.

![A graph showing accuracy dropping for Claude, Qwen, OpenAI, and Gemini models as input gets longer](5.png)

[The Chroma research team](https://research.trychroma.com/context-rot) calls this context rot. They gave 18 models the same task and made the input longer, and every model's accuracy dropped. You spend more tokens and get worse answers. So keeping the context light protects cost and accuracy at the same time.

### Overusing Subagents and Tools

A subagent is an agent that, when you hand it a task, opens a separate new conversation to handle it. Because it starts fresh, it loads the system prompt and tool definitions all over again. Hand it something light, like a short shell command, and this startup cost is bigger than the work.

According to [Anthropic's report](https://www.anthropic.com/engineering/multi-agent-research-system), compared with a normal chat, a single agent uses about 4 times the tokens, and multiple agents together use about 15 times. It's only worth delegating when the answer gets that much better.

Tools are similar. Turning everything on in case you need it seems safe, but when I measured it, it wasn't. I asked the same questions about React's reconciler code and measured accuracy and cost in three setups.

- No tools
- One code search tool attached (CodeGraph, Serena, ripgrep, and grep, one at a time)
- All four tools attached at once

![Accuracy and tokens for each combination of code search tools](9.png?w=500)

Here, recall means how few of the answers you needed to find were missed.

- **No tools**: recall of 0.31; it missed many answers
- **Serena alone**: recall of 1.00 at a cost of $0.38; the most efficient
- **All four tools**: recall actually dropped to 0.89, and cost rose to $0.47

With all four tools attached, the model leaned on one of them and inherited that tool's weaknesses as is. **Picking the one tool that fits the task is cheaper and more accurate than turning them all on.**

## Proven Ways to Save

Each saving method reduces a different place. Some cut how much you send, some send the same input more cheaply, and some hand the same job to a cheaper model.

### Prompt caching

This is the method with the most immediate effect. Gather the parts that are the same every time (tool definitions, code, reference docs) at the front and move the parts that change every time (this question, the tool result you just got) to the back, and from the second call on you pay 10% for the front part. If you use the API directly, just keeping this arrangement gets you most of the savings. Tools like Claude Code arrange things this way on their own.

### Batch API

If a job doesn't need its result right away, the Batch API can cut the price in half. Anthropic, OpenAI, and Google all give a 50% discount on input and output, and in return deliver results within 24 hours at most. The content of the call stays the same and only the price drops by half.

This discount multiplies with the cache discount. I assumed processing 100 identical jobs in four ways and calculated with Opus 4.8 prices.

![Cost comparison of Batch API and prompt caching. The two discounts multiply](12.png?w=720)

Caching alone cut 57%, batching alone cut 50%, and using both cut 79%. That's because both discounts apply on top of each other to the input that doesn't change. Output can't be cached, so the more output a job has, the smaller the reduction.

There are more jobs than you'd think where no one waits for the result: overnight codebase indexing, evaluating posts before publishing, data extraction, regular reports. On the other hand, it doesn't fit work where you have to see the answer to decide your next move, like a back-and-forth conversation with a coding agent. Just splitting jobs into "need to see now" and "fine to get tomorrow" halves the price of the second group.

### Offloading Long Output to a Subagent

Some jobs pour out a lot of output just to get one line of answer, like running tests, searching docs, or analyzing logs. Hand them to a subagent, and the intermediate steps stay inside the subagent while only the final result comes back.

![A subagent working in a separate context and returning only a summary to the parent](7.webp?w=500)

According to [Anthropic's context engineering post](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents), even when a subagent spends tens of thousands of tokens searching, it usually returns only a 1,000–2,000 token summary to the parent. The original conversation stays light.

That said, a subagent doesn't reduce the total tokens. As we saw earlier, there's a startup cost. A subagent is a device that pulls useless output out of an expensive long conversation to protect accuracy and the cost of the original conversation. For short jobs, handling them directly is cheaper.

In coding, you also need to be careful with setups that run multiple agents together. In the same report, Anthropic wrote that multiple agents don't fit work where the agents need to share the same context, and that coding is such a case. In code, fixing one function affects other functions. For coding, one agent plus one subagent for exploration is a safe setup.

### compact and Skills

Claude Code's `/compact` is a command that summarizes the conversation so far and starts fresh from that summary. It keeps the work in progress and recent changes, and drops things you're unlikely to look at again, like repeated tool output. It also runs automatically when the context is nearly full. Cleaning up a long session once midway stops the input from piling up.

If `/compact` shrinks what has already piled up, Skills keep it from piling up in the first place. At session start, only a skill's name and one-line description (about 100 tokens) go in, and the body goes in when the skill is used. So even if you install dozens of skills, the context at startup barely grows.

### Model Routing

Opus 4.8 and Haiku 4.5 differ by 5 times in input price. Handling search, exploration, and even short summaries with the biggest model is a loss. Giving easy jobs to a small model and only heavy reasoning to a big one is called model routing.

![Models plotted on cost and performance axes. The ideal router sits at the point that is both cheap and high-performing](13.png)

[LMSYS's RouteLLM research](https://lmsys.org/blog/2024-07-01-routellm/) showed a router that kept 95% of GPT-4's quality while cutting calls to the strong model to 14%. That said, it was measured on general reasoning, not coding.

The API doesn't pick a model for you. It runs exactly the model name you wrote. Automatic selection exists only in products like Cursor's Auto, so if you want routing, you have to build it yourself.

But if you add a router that switches models on every call, the cache breaks. The cache only works for the same model with the same opening part. The money saved by routing can leak back out because you can't use the cache.

So it's better to fix a model per type of job than to choose per call. Claude Code's subagents do this. The Explore subagent, which handles code exploration, always runs on Haiku. Because each job type has a fixed model, each model's cache builds up separately and gets used as is.

### Cursor Composer 2.5

Another option is to use a coding-specific model made by a tool like Cursor.

![A graph of CursorBench scores and average cost per task. Composer 2.5 is at the cheapest end with a score close to the top](10.webp)

[Composer 2.5, released by Cursor in May 2026](https://cursor.com/blog/composer-2-5), is the open-source model Kimi K2.5 further trained for coding. Cursor said that on its own benchmark it delivers coding performance similar to Claude Opus 4.7 at about one tenth the price. The price is $0.50 for input and $2.50 for output, an order of magnitude below Opus 4.8's $5 input and $25 output.

The benchmark was measured by Cursor itself, so rather than trusting the numbers as is, it's safer to read them as a trend: models trained specifically for coding deliver similar performance for much less.

### Context Loaded Only When Needed

There's also the approach of not loading all material up front and pulling it in when needed. Anthropic calls this just in time context. Claude Code not loading the whole codebase, but finding and reading files whenever it needs them, is this approach.

The memory tool and context editing that Anthropic released come from the same idea. The memory tool lets the model write and read files directly in a set folder. Those files remain after the conversation ends, so the next session can pick up from them. Context editing automatically clears old tool results that are no longer used when the context gets close to its limit.

According to [Anthropic's announcement](https://www.anthropic.com/news/context-management), turning on context editing alone cut token use by 84% in a 100-turn web search evaluation. You have to keep in mind that it's a company measuring its own product, but the direction is clear: clearing the context is becoming more important than filling it.

## Wrapping Up

![A comparison of prompt engineering and context engineering. The agent picks what to include from documents, tools, and memory](14.webp)

Saving tokens comes down to three things. **For the same job, send less. For the same input, send it more cheaply. For the same answer, hand it to a cheaper model.** Prompt caching, the Batch API, subagents, `/compact`, model routing, and coding-specific models differ only in which of these three they reduce. And keeping the context light helps not only cost but accuracy.

Models and price lists change fast, so it's hard to assume a saving method that worked yesterday still works today. I think the habit of making calls on your own work and measuring the token counts is the saving method that lasts longest. I wrote about extending this kind of measuring to the whole agent in [Harness (Systems) Engineering](/260622).

:::ref
- [docs] [Anthropic Prompt Caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)
- [docs] [Anthropic Batch Processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing)
- [docs] [Anthropic Claude API Pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- [docs] [Anthropic Claude Code Subagents](https://code.claude.com/docs/en/sub-agents)
- [docs] [Anthropic Claude Code MCP Tool Search](https://docs.claude.com/en/docs/claude-code/mcp)
- [docs] [Anthropic Agent Skills](https://docs.claude.com/en/docs/agents-and-tools/agent-skills/overview)
- [docs] [OpenAI Prompt Caching](https://developers.openai.com/api/docs/guides/prompt-caching)
- [docs] [OpenAI API Pricing](https://openai.com/api/pricing/)
- [docs] [Google Gemini Context Caching](https://ai.google.dev/gemini-api/docs/caching)
- [docs] [Google Gemini API Pricing](https://ai.google.dev/pricing)
- [paper] [LLMRouterBench (Findings of ACL 2026)](https://arxiv.org/abs/2601.07206)
- [paper] [VILA-Lab, Dive into Claude Code](https://arxiv.org/abs/2604.14228)
:::
