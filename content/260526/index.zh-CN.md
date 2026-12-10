---
emoji: 🔎
title: "代码智能的四个层级"
seoTitle: "AI 编程智能体的代码检索成本: Repomix、Aider、CodeGraph、Serena 对比"
date: "2026-05-26"
updatedAt: "2026-12-10"
locale: zh-CN
translationOf: '260526'
sourceHash: e3b300cc7f6bf82fa6da4e7cda7128784feddf8a1d8b3e0df5db2a469a12b23f
categories: AI 开发工具 Claude MCP CodeGraph
description: "按照对代码理解的深度，把降低 AI 编程智能体代码检索成本的工具分成四个层级。Repomix、Aider、Serena 在本博客的仓库上实际跑过，CodeGraph 参考了开发方的测量，结果发现每个层级降低的成本各不相同。"
keywords: "代码智能, CodeGraph, Serena MCP, tree-sitter, LSP, Repomix, Aider repo map, AI 编程智能体 节省 token"
---

AI 编程智能体在改代码之前，会先去找相关的代码。用 grep 找、读文件、再 grep，如此反复，一路消耗 token。号称能降低这项成本的工具很多，我按照它们对代码理解的深度分成四个层级，并在这个博客的仓库上亲自跑了其中三个。

先说结果：每个层级降低的成本不一样。有的工具减少放进模型的文本，有的工具减少工具调用次数，但代价是留在 context 里的量变多。所以选工具时，应该先看眼下哪种成本才是问题，而不是看层级有多深。

我看到 `codegraph` 上了 GitHub Trending 并装来试了之后，就好奇这类工具是靠什么原理省 token 的。

## 检索成本的三种

"成本"这个词指的不是一样东西。模型处理的 token、智能体调用工具的次数（tool call），以及工作结束后仍留在 context window 里的 token，三者各自变化。一个工具可能降低其中一项，同时抬高另一项。

本文的四个层级是 context packing、tree-sitter repo map、知识图谱和 LSP。这不是业界公认的分类，而是我自己划分的。越往下，工具对代码的理解越深。

本文的 token 数是用 OpenAI 的 tokenizer 统计的。它和 Claude 统计的值不同，所以只用于工具之间的比较。

## Context packing

最简单的方法是把整个仓库打包成一段文本，整个交给模型。代表工具是 [Repomix](https://github.com/yamadashy/repomix)。它把仓库里的文件做成一整块 XML。GitIngest 和 code2prompt 做的也是同样的事。

rtk 的方向略有不同。它不打包仓库，而是把智能体执行的 `git status` 这类命令的输出缩短后再返回。[README](https://github.com/rtk-ai/rtk) 补充说，即使命令输出大幅缩短，费用也不会按同样比例下降。因为命令输出只是进入模型的输入的一部分。

这一层的局限是，仓库一大就会碰到模型的输入上限。光是打包这个博客的 `src/` 文件夹就有约 9.5 万 token。这个量还放得下，但如果是有几千个文件的仓库，马上就会碰到上限。

Repomix 用 `--compress` 选项缓解这个问题。做法是只保留函数和类的声明部分，丢掉函数体。在同一个 `src/` 上打开它，减到了约 3 万 token。

不过压缩版里，函数体内部的调用就没了。能看到哪个文件导入了什么，却看不出哪个函数调用了哪个函数。这一层和下一层的分界就在这里。从下一层开始，可以查询代码之间的关系。

## tree-sitter repo map

tree-sitter 是一个读取代码、把语法结构构建成树的库。GitHub 的代码导航功能也用它。这一层的工具用 tree-sitter 读取代码结构，但不另外启动服务器。

在终端里使用的 AI 编程工具 Aider 是代表。Aider 会为每个文件提取函数和类在哪里定义、在哪里使用。然后，如果 A 文件用了 B 文件的函数，就从 A 向 B 画一条线，以这种方式做出文件之间的关系图。

从这张关系图里挑选重要文件时，它用的是 PageRank。被其他文件引用得越多的文件，分数越高。在此基础上，再给当前对话里出现过的文件和名字加权。按分数从高到低，把函数声明装到规定的 token 预算为止，得到的就是 repo map。

预算由所用的模型决定，聊天里没有添加文件时最多会翻倍。[Aider 文档](https://aider.chat/docs/repomap.html)写的默认值是 1k，但实际代码取模型输入上限的八分之一，并限制在 1,024 到 4,096 之间。在这个仓库的 `src/` 上跑出来是这样的。

| 条件 | 预算 | 生成的 map | 收录的文件 |
|---|---|---|---|
| 默认值，聊天中无文件 | 4,096 | 7,370 tokens | 61 个 |
| 预算 1,024，聊天中无文件 | 1,024 | 2,019 tokens | 27 个 |
| 预算 1,024，把 `filter-posts.ts` 加入聊天 | 1,024 | 983 tokens | 12 个 |

往聊天里加了一个文件，map 就缩到了预算以内。前面 27 个文件里只剩 10 个，`PostList.tsx` 和 `SearchModal.tsx` 新进来补了位。**repo map 不是对仓库做过一次的摘要，而是按当前对话随时抽取的摘录**。

同一层还有 [ast-grep](https://github.com/ast-grep/ast-grep)。它不按字符，而是按语法结构搜索代码。搜索 `console.log($A)`，不管换行和空格怎样，都能找到所有以一个参数调用 `console.log` 的地方。不过它不知道 `$A` 的类型，也不知道 `console` 这个名字从哪里来。

## 知识图谱

第三层是事先读完整个代码库、把关系存起来，再让智能体去查询这个存储的方式。最近最受关注的工具是 CodeGraph。

[CodeGraph README](https://github.com/colbymchenry/codegraph/blob/b635dd467f0578926a9c01a37b9d28d2b26689f1/README.md) 描述的结构很简单。用 tree-sitter 读取代码，提取函数、类以及它们之间的调用关系，存进本机的 SQLite 文件。智能体通过 MCP 向这个存储提出"谁调用了这个函数"之类的问题。

这个过程中没有 LLM 参与。所以同样的代码总是得到同样的结果。如果让 LLM 总结代码来建立关系，每次运行结果都会不同，还可能混进并不存在的关系，而这里不会发生这种事。

不过，结果相同并不代表能找全。对于 Django 这种依赖命名约定或运行时行为的框架，README 自己也写着只能找到大约 74~84% 的路由。因为有些关系只读代码、不运行是无从得知的。

性能数字是 CodeGraph 自己测的。他们对 7 个开源仓库各提一个关于结构的问题，打开 CodeGraph 的一方平均成本降低 44%，处理 token 降低 62%，tool call 降低 88%。降幅的大小与其说取决于仓库大小，不如说取决于这个问题需要多少检索。

同一份 README 也写了反方向的数字。多轮会话结束时，留在 context window 里的检索结果，CodeGraph 一方多了约 80%。因为它一次返回密集的代码原文，这些内容原样留在 window 里。CodeGraph 减少了 tool call 和处理 token，代价是留在 window 里的量增加了。

Cursor 走过另一条路，后来又改了方向。[2026 年 1 月的 Cursor 博客](https://cursor.com/blog/secure-codebase-indexing)介绍的索引，是把代码片段转换成向量，查找语义相近的代码。

可是在 2026 年 7 月，Cursor 的员工在[论坛](https://forum.cursor.com/t/what-do-you-think-about-cursor-removing-the-codebase-indexing-settings/165899)上回答说，正在把这种方式换成基于 grep 的搜索。理由是模型越来越会用 grep，以前的方式已经帮不上多大忙了。

现在的 [Cursor 文档](https://cursor.com/docs/context/codebase-indexing)介绍的是在本地建立文本索引的 Instant Grep。

## LSP

最后一层使用语言服务器。在编辑器里点"转到定义"或"查找引用"时负责回答的程序就是语言服务器，编辑器和语言服务器之间通信的规范是 [LSP（Language Server Protocol）](https://microsoft.github.io/language-server-protocol/)。如果说 tree-sitter 知道某个名字存在于代码中，语言服务器还知道这个名字指向什么。

[Serena](https://github.com/oraios/serena) 就是这一层的 MCP 服务器。它以函数和类为单位向智能体展示代码，并借助语言服务器回答"谁在用这个函数"之类的问题。

我用两种方法查找了这个仓库里过滤非公开文章的函数 `isHiddenPost` 在哪里被使用。grep 在 9 个文件里找到了 16 处。其中 11 处是代码，5 处是 `CLAUDE.md` 这类文档里的句子。

Serena 返回了 10 处，正好等于 grep 找到的 11 处代码去掉定义它的那一行。Serena 没有返回文档。

Serena 会给每个找到的位置附上前后各一行。所以我把 grep 也分成只返回行号和连同前后一行一起返回两种情况，统计了输出的 token。

| 输出 | 找到的位置 | tokens |
|---|---|---|
| grep，只有行号 | 16 处（代码 11，文档 5） | 703 |
| grep，含前后一行 | 16 处（代码 11，文档 5） | 1,575（代码 733，文档 841） |
| Serena | 10 处 | 892 |

比起附带前后一行的 grep，Serena 少了 683 个 token。这个差距来自它不返回那 5 处文档。

只看代码部分，Serena 反而稍多一些。因为它会给每个找到的位置附上 JSON 格式的函数名和位置。即使和只返回行号的 grep 相比，Serena 也更大。

**在这个仓库里，Serena 省下的不是检索结果，而是检索之后再去读文件的那一步**。如果智能体把 grep 命中的 9 个文件整个读一遍，大约是 4.7 万 token，其中 4.3 万 token 是那 5 个文档。用 Serena 的话，这些文档根本不会出现在结果里。当然这是上限。`CLAUDE.md` 通常已经在 context 里，很可能不会再读一遍。

## 总结

四个层级按对代码理解的深度划分，降低的成本也各不相同。

Context packing 减少放进模型的文本。repo map 给放进去的量设定预算，并按当前对话填满它。知识图谱减少 tool call 和处理 token，但即便按开发方自己的测量，留在 window 里的量反而增加了。LSP 在这个仓库里过滤掉了文档中的同名内容，减少了检索之后再读文件的量。

所以我选工具时，先看眼下哪种成本才是问题，而不是看层级有多深。如果会话太长、window 被填满是问题，就看留下的量；如果往返太慢是问题，就看 tool call 的次数。如果是文档和代码大量共用同一批名字的仓库，就看 grep 之后还要多读多少文件。Cursor 拿掉语义搜索、转向 grep，在我看来也是一个信号：昂贵的索引并不总是比模型自己去找更好。

如果说这些工具降低的是找代码的成本，那么把智能体一开始就该知道的项目规则写在哪里、写多少，就是另一个问题了。相关内容见 [上下文文件](/260529)。

:::ref
- [repo] [ast-grep/ast-grep-mcp](https://github.com/ast-grep/ast-grep-mcp)
- [docs] [tree-sitter](https://tree-sitter.github.io/tree-sitter/)
- [repo] [Aider, repomap.py](https://github.com/Aider-AI/aider/blob/5dc9490bb35f9729ef2c95d00a19ccd30c26339c/aider/repomap.py)
:::
