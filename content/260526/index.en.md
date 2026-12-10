---
emoji: 🔎
title: "Four Tiers of Code Intelligence"
seoTitle: "AI Agent Code Search: Repomix, Aider, CodeGraph, Serena"
date: "2026-05-26"
updatedAt: "2026-12-10"
locale: en
translationOf: '260526'
sourceHash: e3b300cc7f6bf82fa6da4e7cda7128784feddf8a1d8b3e0df5db2a469a12b23f
categories: AI Developer-Tools Claude MCP CodeGraph
description: "Four tiers of code search tools for AI agents. I ran Repomix, Aider, and Serena on my repo and read CodeGraph's own data: each tier cuts a different cost."
keywords: "code intelligence, CodeGraph, Serena MCP, tree-sitter, LSP, Repomix, Aider repo map, AI coding agent token savings"
---

Before an AI coding agent changes code, it first looks for the related code. It greps, reads files, greps again, and spends tokens along the way. Plenty of tools claim to cut this cost. I split them into four tiers by how deeply they understand code, and ran three of them directly on this blog's repo.

To give the result first: each tier cuts a different cost. Some tools cut the text you put into the model; others cut the number of tool calls but leave more behind in the context. So when choosing a tool, you should look first at which cost is actually the problem right now, not at how deep the tier is.

After I saw `codegraph` on GitHub Trending and installed it, I got curious about how these tools save tokens.

## Three kinds of search cost

"Cost" doesn't point to one thing. The tokens the model processed, the number of times the agent called a tool (tool calls), and the tokens still sitting in the context window after the work is done all move separately. One tool can cut one of these while increasing another.

The four tiers in this post are context packing, tree-sitter repo map, knowledge graph, and LSP. This isn't an industry classification; it's my own split. The further down you go, the more deeply the tool understands code.

Token counts in this post were measured with OpenAI's tokenizer. They differ from what Claude counts, so use them only to compare tools with each other.

## Context packing

The simplest approach is to bundle the whole repo into one block of text and hand it to the model. The typical tool is [Repomix](https://github.com/yamadashy/repomix). It turns the repo's files into one chunk of XML. GitIngest and code2prompt do the same job.

rtk goes in a slightly different direction. Instead of bundling the repo, it shortens the output of commands the agent ran, like `git status`, before handing it back. Its [README](https://github.com/rtk-ai/rtk) adds that even if command output shrinks a lot, your bill doesn't shrink by the same amount. Command output is only part of the input that goes into the model.

The limit of this tier is that a big repo runs into the model's input limit. Bundling just this blog's `src/` folder came to about 95,000 tokens. That still fits, but a repo with thousands of files hits the limit right away.

Repomix eases this with the `--compress` option. It keeps only the declarations of functions and classes and drops the bodies. Turning it on for the same `src/` brought it down to about 30,000 tokens.

But the compressed version loses the calls inside function bodies. You can see which file imports what, but not which function calls which function. This is where this tier and the next one part ways. From the next tier on, you can ask about relationships between pieces of code.

## tree-sitter repo map

tree-sitter is a library that reads code and builds its syntax structure as a tree. GitHub's code navigation uses it too. Tools in this tier read code structure with tree-sitter, but don't run a separate server.

Aider, an AI coding tool used in the terminal, is the typical example. For each file, Aider extracts where functions and classes are defined and where they're used. Then, if file A uses a function from file B, it draws a line from A to B, building a map of how files relate.

To pick the important files from this map, it uses PageRank. The more other files use a file, the higher its score. On top of that, it gives extra weight to files and names that came up in the current conversation. A repo map is what you get by packing function declarations from the highest-scoring files first, up to a fixed token budget.

The budget depends on the model you use, and it can grow up to twice as large when no files have been added to the chat. The [Aider docs](https://aider.chat/docs/repomap.html) say the default is 1k, but the actual code sets it to one eighth of the model's input limit, clamped between 1,024 and 4,096. Running it on this repo's `src/` gave this.

| Condition | Budget | Resulting map | Files included |
|---|---|---|---|
| Default, no files in chat | 4,096 | 7,370 tokens | 61 |
| Budget 1,024, no files in chat | 1,024 | 2,019 tokens | 27 |
| Budget 1,024, `filter-posts.ts` added to chat | 1,024 | 983 tokens | 12 |

Adding one file to the chat brought the map within budget. Only 10 of the earlier 27 files remained, and `PostList.tsx` and `SearchModal.tsx` came in to take their place. **A repo map is not a one-time summary of the repo; it's an excerpt pulled fresh each time to fit the current conversation.**

[ast-grep](https://github.com/ast-grep/ast-grep) is in the same tier. It searches code by syntax structure instead of by characters. Searching for `console.log($A)` finds every place that calls `console.log` with one argument, no matter how the line breaks or spaces look. But it doesn't know the type of `$A`, or where the name `console` comes from.

## Knowledge graph

The third tier reads the whole codebase in advance, stores the relationships, and lets the agent query that store. The tool that has drawn the most attention lately is CodeGraph.

The structure the [CodeGraph README](https://github.com/colbymchenry/codegraph/blob/b635dd467f0578926a9c01a37b9d28d2b26689f1/README.md) describes is simple. It reads code with tree-sitter, extracts functions, classes, and the call relationships between them, and stores them in a SQLite file on your machine. The agent asks this store questions like "who calls this function" over MCP.

No LLM is involved in this process. So the same code always gives the same result. If an LLM summarized the code to build relationships, the result would change every run and relationships that don't exist could slip in, but that doesn't happen here.

Still, giving the same result doesn't mean it finds everything. For frameworks like Django that rely on naming conventions or runtime behavior, the README itself says it finds only about 74–84% of routes. Some relationships can't be known just by reading code without running it.

The performance numbers were measured by CodeGraph itself. They asked one structural question each about 7 open-source repos, and with CodeGraph turned on, average cost dropped 44%, processed tokens 62%, and tool calls 88%. How much it dropped followed how much searching the question required, more than the size of the repo.

The same README also gives a number going the other way. At the end of a multi-turn session, the search results left in the context window were about 80% larger on the CodeGraph side. It returns dense chunks of source code in one go, and those stay in the window as is. CodeGraph cut tool calls and processed tokens, but increased what stays in the window.

Cursor went a different way and then changed direction. The indexing described in a [January 2026 Cursor blog post](https://cursor.com/blog/secure-codebase-indexing) turned code chunks into vectors to find code with similar meaning.

But in July 2026, a Cursor employee replied on the [forum](https://forum.cursor.com/t/what-do-you-think-about-cursor-removing-the-codebase-indexing-settings/165899) that they were moving this to grep-based search. As models got good at using grep, the old approach no longer helped much.

The [Cursor docs](https://cursor.com/docs/context/codebase-indexing) now describe Instant Grep, which builds a text index locally.

## LSP

The last tier uses a language server. When you click "Go to Definition" or "Find References" in an editor, the program that answers is a language server, and the spec the editor and language server use to talk is the [LSP (Language Server Protocol)](https://microsoft.github.io/language-server-protocol/). If tree-sitter knows that a name exists in the code, the language server also knows what that name points to.

[Serena](https://github.com/oraios/serena) is an MCP server in this tier. It shows the agent code at the level of functions and classes, and uses a language server to answer questions like "who uses this function."

I searched for where `isHiddenPost`, the function in this repo that filters out private posts, is used, in two ways. grep found 16 places in 9 files. 11 of them were code, and 5 were sentences in docs like `CLAUDE.md`.

Serena returned 10 places, which matched grep's 11 code places minus the one line where the function is defined. Serena didn't return the docs.

Serena returns one line before and after each place it finds. So I counted output tokens for grep in two cases: line numbers only, and with one line before and after.

| Output | Places found | tokens |
|---|---|---|
| grep, line numbers only | 16 (11 code, 5 docs) | 703 |
| grep, with one line before and after | 16 (11 code, 5 docs) | 1,575 (733 code, 841 docs) |
| Serena | 10 | 892 |

Serena uses 683 fewer tokens than grep with one line before and after. The difference comes from not returning the 5 doc places.

Looking only at the code part, Serena is actually a bit larger. That's because it attaches the function name and location as JSON to each place it finds. Even compared with grep returning line numbers only, Serena is larger.

**In this repo, what Serena saves is not the search result but the step after the search where the agent reads more files.** If the agent read all 9 files grep hit, that would be about 47,000 tokens, and 43,000 of those are the 5 docs. With Serena, those docs never show up in the results in the first place. Of course, this is the upper bound. `CLAUDE.md` is usually already in the context, so it likely wouldn't be read again.

## Summary

The four tiers differ by how deeply they understand code, and they cut different costs.

Context packing cuts the text you put into the model. A repo map puts a budget on how much goes in and fills it to fit the current conversation. A knowledge graph cuts tool calls and processed tokens, but even by the maker's own measurement, what stays in the window went up. In this repo, LSP filtered out the same name appearing in docs, which cut how much the agent reads after the search.

So when I choose a tool, I look first at which cost is the problem right now, not at how deep the tier is. If a long session filling up the window is the problem, I look at what stays; if slow round trips are the problem, I look at the number of tool calls. In a repo where docs and code share many names, I look at how many files end up being read after grep. I also read Cursor dropping semantic search for grep as a sign that an expensive index isn't always better than the model searching on its own.

If these tools cut the cost of finding code, where and how much to write down the project rules an agent should know from the start is a separate question. That's covered in [Context Files](/260529).

:::ref
- [repo] [ast-grep/ast-grep-mcp](https://github.com/ast-grep/ast-grep-mcp)
- [docs] [tree-sitter](https://tree-sitter.github.io/tree-sitter/)
- [repo] [Aider, repomap.py](https://github.com/Aider-AI/aider/blob/5dc9490bb35f9729ef2c95d00a19ccd30c26339c/aider/repomap.py)
:::
