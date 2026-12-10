---
emoji: 💸
title: 'AI Token 节省方法'
seoTitle: 'AI Token 节省方法：降低 Claude Code 与 Cursor 成本的实证模式'
date: '2026-06-11'
updatedAt: '2026-12-10'
categories: AI Token
description: '整理 AI 编程工具的 Token 成本从哪里产生、又该如何降低。我实测发现接入 MCP 工具后同一问题的成本约变为 12 倍，并介绍 prompt caching、Batch API、subagent、模型路由等节省方法，帮你控制 AI 开支。'
keywords: 'AI Token 节省, Claude Code 成本, Token 成本优化, prompt caching, context engineering, subagent, MCP Token, Cursor Composer, model routing, context rot, LLM 成本优化'
locale: zh-CN
translationOf: '260611'
sourceHash: 15fa12b0b7c921c3334ef0a0d324506c07c6801dca465f5708a2bc08733f783a
---

用 AI 编程工具时，Token 成本会比想象中累积得更快。这篇文章整理这些成本从哪里产生，以及可以用哪些方法降低。其中有几项，我亲自调用并测量了 Token 数。

先说结论：节省方法可以归为三类。同样的工作，发得更少；同样的输入，发得更便宜；同样的回答，交给更便宜的模型。下面的方法只是在这三者中减少的地方不同。

我最初几个月也不在意成本，Token 不够就付费，换到更贵的订阅。后来到了个人每月付的钱、公司整体成本都成为负担的时候。所以我决定单独看看成本这一块。

## Token 成本产生的地方

模型没有记忆。所以每次调用时，都要把系统提示词、工具定义和到目前为止的对话全部重新发送。这样发出去的全部成为输入 Token，模型生成的回答成为输出 Token。成本就从这里开始。

Anthropic SDK 的响应会把 Token 数分成四栏显示。

![Anthropic SDK 响应中的 usage 对象。输入、缓存写入、缓存读取、输出 Token 分别显示](1.png)

- `input_tokens`: 发送的输入中没有从缓存读取的部分
- `output_tokens`: 模型生成的回答
- `cache_creation_input_tokens`: 本次调用中首次存入缓存的 Token
- `cache_read_input_tokens`: 从已存储的缓存中再次读取的 Token

四栏的价格各不相同。最贵的是输出，最便宜的是从缓存读取的输入。

以 Anthropic 为例，从缓存读取只需支付原输入价格的 10%。第一次存储时要付 1.25 倍。多付一次一点钱，之后就能省下 90%。

### 缓存保持的条件

只有当提示词的开头部分和上次调用完全一样时，缓存才会被使用。前面哪怕差一个字，后面的部分就全部重新计算。Anthropic 按工具定义、系统提示词、对话的顺序读取缓存，所以只要改动一个工具定义，后面的缓存就全部失效。

![提示词缓存必须从开头起按顺序一致，前面一变，后面的缓存就失效的结构](2.webp)

所以要把不变的内容放在前面，把每次都变的内容放在后面。只要在提示词前面放一行当前时间，缓存每次都会被破坏。为什么会有这个条件，我整理在了 [Token 的工作原理](/260610)里。

对话每一轮的输入都会变，看起来缓存会每次都被破坏，其实不然。因为对话会原样保留前面的内容，只在末尾加上新问题。和上次的输入从开头比较，最先出现差异的地方总是在最末尾。Claude Code 这类工具就是按这种方式设计的，用户不需要另外设置。

### 各模型的价格

把 Anthropic、OpenAI、Google 的价格表放在一起看，三家都是输出比输入贵 5~6 倍。即使在同一档次内，模型之间的价格也相差 3~6 倍。

**所以，让输出短一些、同样的回答用更便宜的模型、把不变的输入放进缓存，是节省的主线**。这三点会在下面的节省方法中逐一再次出现。

### tokenizer 的差异

tokenizer 是把文本拆成 Token 的工具。tokenizer 不同，同一句话的 Token 数也会不同。

我用 OpenAI 的旧 tokenizer（cl100k_base）和新 tokenizer（o200k_base）拆分了同样的句子。英语句子两者一样。韩语句子，旧 tokenizer 多用了 31~43% 的 Token。

![不同 tokenizer 下韩语与英语句子的 Token 数对比](3.png?w=720)

这是因为旧 tokenizer 会把韩语拆得很碎，而新 tokenizer 会把"개발"、"입니다"这类常用片段合成一个 Token。如果你用韩语工作，即使每 Token 价格相同，账单也可能因为 tokenizer 而相差不少。

## 浪费 Token 的模式

我和身边的开发者浪费 Token 的情形，可以归纳为几种。

### 太多 MCP 工具

[MCP](/260524) 是把 agent 连接到外部系统的协议。MCP 服务器一旦接上，就很少再拆掉。但接上的工具的说明和用法，每次调用都会随输入一起发送。不用的工具也一样。

我实际测了这个差异有多大。把同一个问题分别在完全没有 MCP 的状态下，以及接上我平时用的 27 个 MCP 工具的状态下发送。两种情况下，模型都一次也没有使用工具。

![同一问题在不接 MCP 和接上 27 个 MCP 工具时发送的结果。输入 Token 从 41 增加到 10,335](6.png)

输入 Token 从 41 个增加到约 1 万个，单次调用的成本约变为 12 倍。回答内容一样。一次工具都没用，光是接着就每次要付这么多。

正因为这个问题，Claude Code 默认开启了 MCP Tool Search。一开始只发送工具名和服务器说明，工具的详细用法等到真正使用该工具时才发送。我做完这次测量后，也会把不用的 MCP 服务器拆掉。

### 变长的上下文

如果一直拖着长对话，Token 会增加，回答的准确度也会下降。

!["Lost in the Middle" 论文的第一页。上面有一条 U 形曲线，当包含答案的文档位于中间时准确度最低](4.jpg)

Stanford 的 Liu 研究团队在 "Lost in the Middle" 论文中表明，重要信息在开头或结尾时模型能很好地找到，但在中间时就不太找得到。

![输入越长，Claude、Qwen、OpenAI、Gemini 模型的准确度都在下降的图表](5.png)

[Chroma 研究团队](https://research.trychroma.com/context-rot)把这个现象叫作 context rot。他们给 18 个模型同样的任务并逐渐加长输入，所有模型的准确度都下降了。等于花更多 Token，得到更差的回答。所以让上下文保持轻量，是同时守住成本和准确度的做法。

### 滥用子 agent 和工具

子 agent 是接到任务后另开一段新对话来处理的 agent。因为是重新开始，它会从头重新载入系统提示词和工具定义。如果交给它短 shell 命令这类轻活，这个启动成本反而更大。

根据 [Anthropic 的报告](https://www.anthropic.com/engineering/multi-agent-research-system)，和普通聊天相比，单个 agent 大约用 4 倍的 Token，多个 agent 一起用大约 15 倍。只有回答能好到这个程度时，才值得交给它。

工具也类似。怕万一用得上就全部打开，看起来很安全，但我实测下来并非如此。我对 React 的 reconciler 代码提出同样的问题，分三种情况测量了正确率和成本。

- 不用工具
- 只接一个代码搜索工具（CodeGraph、Serena、ripgrep、grep 逐个测试）
- 四个工具一次全部接上

![不同代码搜索工具组合的正确率与 Token 对比](9.png?w=500)

这里的召回率指的是该找到的正确答案有多少没有漏掉。

- **不用工具**: 召回率 0.31，漏掉了很多正确答案
- **只用 Serena**: 召回率 1.00，成本 $0.38，效率最高
- **四个工具全部接上**: 召回率反而降到 0.89，成本增加到 $0.47

四个工具全部接上时，模型偏向其中一个，并原样继承了那个工具的弱点。**挑一个适合任务的工具，比全部打开更便宜也更准确**。

## 经过验证的节省方法

每种节省方法减少的地方不同。有减少发送量的方法，有把同样的输入发得更便宜的方法，也有把同样的工作交给更便宜模型的方法。

### Prompt caching

这是见效最快的方法。把每次都一样的部分（工具定义、代码、参考文档）集中放在前面，把每次都变的部分（这次的问题、刚收到的工具结果）挪到后面，从第二次调用起，前面部分就只需 10% 的价格。如果直接用 API，只要守住这个排列，就能拿到大部分节省。Claude Code 这类工具会自动这样排列。

### Batch API

如果是不需要马上拿到结果的任务，用 Batch API 可以把价格减半。Anthropic、OpenAI、Google 都对输入和输出给 50% 折扣，代价是最多在 24 小时内返回结果。调用内容不变，只是价格减半。

这个折扣会和缓存折扣相乘。我假设用四种方法处理 100 个相同的任务，按 Opus 4.8 的价格计算了一下。

![Batch API 与 prompt caching 的成本对比。两种折扣相乘](12.png?w=720)

只用缓存减少了 57%，只用批处理减少了 50%，两者一起用减少了 79%。因为不变的输入同时叠加了两种折扣。输出不能缓存，所以输出越多的任务，减少的幅度越小。

夜间代码库索引、发布前的文章评估、数据提取、定期报告这类没人在等结果的工作，比想象中多。反过来，像和编程 agent 来回对话这种需要看了回答再决定下一步的工作，就不适合。只要把任务分成"需要马上看的"和"明天拿到也行的"，后者的价格就会减半。

### 用 Subagent 分离长输出

运行测试、搜索文档、分析日志这类任务，为了得到一行答案会吐出大量输出。把这类工作交给子 agent，中间过程留在子 agent 内部，只有最终结果会回来。

![子 agent 在独立上下文中工作、只把摘要返回给父级的结构](7.webp?w=500)

根据 [Anthropic 关于 context engineering 的文章](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)，子 agent 即使花几万 Token 去查找，返回给父级的通常也只有 1,000~2,000 Token 的摘要。原来的对话变轻了。

不过，子 agent 并不会减少总 Token。如前所述，它有启动成本。子 agent 是从昂贵的长对话中抽走无用输出、守住准确度和原对话成本的装置。短任务直接处理更便宜。

在编程中，也要小心同时运行多个 agent 的配置。Anthropic 在同一份报告中写道，agent 之间需要共享同一上下文的工作不适合多 agent，而编程正是这种情况。因为代码改了一个函数，其他函数就会受影响。编程时，一个 agent 加一个用于探索的子 agent 就比较稳妥。

### compact 与 Skills

Claude Code 的 `/compact` 是把到目前为止的对话做成摘要、并从这个摘要重新开始的命令。它保留进行中的工作和最近的改动，丢掉重复的工具输出这类不太会再看的内容。上下文快满时也会自动执行。长会话中途整理一次，不断累积的输入就会被截断。

如果说 `/compact` 是减少已经累积的内容，Skills 就是让内容一开始就不累积。会话开始时只载入 skill 的名称和一行说明（约 100 Token），正文等到使用该 skill 时才载入。所以即使装了几十个 skill，开始时的上下文也几乎不会增加。

### 模型路由

Opus 4.8 和 Haiku 4.5 的输入价格相差 5 倍。连搜索、探索、简短摘要都用最大的模型处理，就亏了。把简单的工作交给小模型、只把繁重的推理交给大模型，这叫模型路由。

![成本轴与性能轴上的模型分布。理想的路由器位于既便宜又高性能的位置](13.png)

[LMSYS 的 RouteLLM 研究](https://lmsys.org/blog/2024-07-01-routellm/)展示了一个路由器，能在保持 GPT-4 质量 95% 的同时，把对强模型的调用减少到 14%。不过这是用一般推理而非编程测出的结果。

API 不会自动替你选模型。它就按用户写的模型名运行。自动选择的功能只存在于 Cursor 的 Auto 这类产品中，所以要做路由，就得自己搭。

但如果加上每次调用都切换模型的路由器，缓存就会被破坏。因为缓存只有在同一模型、同一开头时才能用。路由省下的钱，可能因为用不了缓存又漏掉。

所以与其每次调用都选，不如按任务类型把模型定好。Claude Code 的子 agent 就是这样做的。负责代码探索的 Explore 子 agent 总是用 Haiku 运行。每种任务类型的模型是固定的，所以各模型的缓存也分别累积并直接被使用。

### Cursor Composer 2.5

也可以用 Cursor 这类工具推出的编程专用模型。

![CursorBench 分数与每个任务平均成本的图表。Composer 2.5 位于最便宜的一侧，分数接近最高](10.webp)

[Cursor 在 2026 年 5 月发布的 Composer 2.5](https://cursor.com/blog/composer-2-5)，是在开源模型 Kimi K2.5 的基础上针对编程进一步训练的模型。Cursor 表示，在自家基准测试中，它以约十分之一的价格达到与 Claude Opus 4.7 相近的编程性能。价格为输入 $0.50、输出 $2.50，与 Opus 4.8 的输入 $5、输出 $25 差了一个数量级。

基准测试是 Cursor 自己测的，所以与其照单全收这些数字，不如把它理解为一种趋势：专门为编程训练的模型能以便宜得多的价格达到相近的性能，这样读更稳妥。

### 只在需要时载入的上下文

还有一种方式是不预先放入所有资料，而是在需要时再取用。Anthropic 把这叫作 just in time 上下文。Claude Code 不整个载入代码库，而是每次需要时去查找并读取文件，就是这种方式。

Anthropic 推出的 memory tool 和 context editing 也出自同样的思路。memory tool 是让模型直接在指定文件夹中写入和读取文件的工具。对话结束后这些文件仍然保留，所以下一个会话可以接着用。context editing 会在上下文接近上限时，自动清掉不再使用的旧工具结果。

根据 [Anthropic 的发布](https://www.anthropic.com/news/context-management)，在 100 轮的网页搜索评估中，仅开启 context editing，Token 用量就减少了 84%。需要考虑到这是自家测自家产品的数值，但方向很明确：清空上下文正变得比填满上下文更重要。

## 总结

![提示词工程与上下文工程的对比。agent 会从文档、工具和记忆中挑选内容放入](14.webp)

Token 节省可以归纳为三点。**同样的工作，发得更少；同样的输入，发得更便宜；同样的回答，交给更便宜的模型**。prompt caching、Batch API、子 agent、`/compact`、模型路由、编程专用模型，只是在这三者中减少的地方不同。另外，让上下文保持轻量，不仅对成本，对准确度也有好处。

模型和价格表变化很快，很难假设昨天有效的节省方法今天依然有效。我认为，在自己的工作中亲自调用并测量 Token 数的习惯，才是最持久的节省方法。把这种测量扩展到整个 agent 的内容，我整理在了 [Harness（系统）工程](/260622) 里。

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
