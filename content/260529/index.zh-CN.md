---
emoji: 🧭
title: '上下文文件'
seoTitle: "CLAUDE.md、AGENTS.md 与 SKILL.md 的区别: AI 编程智能体上下文文件"
date: '2026-05-29'
updatedAt: '2026-12-10'
locale: zh-CN
translationOf: '260529'
sourceHash: 5c06489820d85e4131fc7f8080e598a07ebd53f91dead15d506eb9e83bbe794c
categories: AI 开发工具 Claude MCP CodeGraph
description: "梳理 CLAUDE.md、AGENTS.md、SKILL.md 和 Cursor rules 分别在什么时候、以什么方式被智能体读取。这些文件并不保证会被遵守，写得越长只会越费钱，所以最好只在里面写模型自己无从得知的内容。"
keywords: "CLAUDE.md, AGENTS.md, SKILL.md, MEMORY.md, Cursor rules, copilot-instructions.md, 上下文文件, AI 编程智能体, Claude Code, ETH Zurich AGENTS.md 研究"
---

AI 编程智能体在会话结束后什么都不记得。所以要在项目里放一些每次开始会话时自动读取的文件。这些文件包括 `CLAUDE.md`、`AGENTS.md`、`SKILL.md`、`.cursor/rules` 等，本文把它们统称为 context file。

本文梳理每种文件在什么时候被读取，以及智能体如何接收其中的内容。先说结论：这些文件是不保证会被遵守的参考文档。写得越长成本越高，效果却不大，所以最好只写模型自己无从得知的内容。

我在工作中每天都用 Claude，不知不觉间，项目根目录下已经并排放着 `CLAUDE.md`、不知是谁建的 `AGENTS.md`，还有以前的 `.cursorrules`。回过神来，写着类似内容的文件已经有五个左右了。

## 每个工具各有一套文件

放一个每次会话都读取的文件，这个想法是一样的，可每个工具都另外搞了自己的文件。Claude Code 读 `CLAUDE.md`，Cursor 读 `.cursor/rules`，GitHub Copilot 读 `.github/copilot-instructions.md`，OpenAI Codex 读 `AGENTS.md`。一个团队如果用好几个工具，就得把同样的内容复制到四个地方。

### CLAUDE.md

`CLAUDE.md` 是 Claude Code 在会话开始时读取的文件。根据[官方文档](https://code.claude.com/docs/en/memory)，它会在三个位置查找这个文件。

- **用户**：`~/.claude/CLAUDE.md`。适用于本机上的所有项目
- **项目**：项目根目录下的 `CLAUDE.md`。提交到 git，团队共用
- **子文件夹**：只有在该文件夹里工作时才额外读取

三个位置都有时，它不会挑一个，而是全部拼接起来读。所以如果把同一主题的规则分散在好几个地方，它们可能互相冲突，而这时听哪一个是没有保证的。

Claude Code 会从当前工作的文件夹一路向上到仓库根目录，读取沿途遇到的所有 `CLAUDE.md`。也就是说，在 monorepo 的 `packages/ui/` 里工作时，它会同时读取根目录的文件和 `packages/ui/CLAUDE.md`。这很方便，但 context 可能在不知不觉中膨胀。

### AGENTS.md

`AGENTS.md` 是为了解决每个工具各用一套文件的问题而制定的通用格式。OpenAI 在 2025 年 12 月把这个格式捐赠给了 Linux Foundation 旗下的 [Agentic AI Foundation](https://www.linuxfoundation.org/press/linux-foundation-announces-the-formation-of-the-agentic-ai-foundation)。官方网站写着有超过 6 万个开源仓库在使用这个文件。

Codex、GitHub Copilot、Cursor、Aider、Gemini CLI 等许多工具都会读取 `AGENTS.md`。Claude Code 从 v2.1.277 起也会直接读取 `AGENTS.md`。不过在默认设置下，如果同一文件夹或上层有 `CLAUDE.md`，它就只读取 `CLAUDE.md`。Next.js 仓库也在根目录放了 `AGENTS.md` 并实际在用。

所以常见的做法是把内容集中写在 `AGENTS.md` 里，`CLAUDE.md` 里只写一行 `@AGENTS.md` 和只有 Claude Code 才需要的指示。在 `CLAUDE.md` 里写 `@파일경로`（@ 加文件路径），那个文件的内容就会在原处展开并一起被读取。这样内容只存在于一处，Claude Code 也能读到 `AGENTS.md`。

### SKILL.md

`SKILL.md` 的用途和前面两个文件不同。如果说 `CLAUDE.md` 和 `AGENTS.md` 是整个会话期间一直放在 context 里的指示，那么 skill 就是需要时才拿出来用的操作手册。

一个 skill 就是一个文件夹。里面有 `SKILL.md`，以及这个 skill 用到的脚本或文档。只有当前在做的事和 skill 的 `description` 对得上时，Claude 才会读取这个文件夹的内容。

从"需要时只展示需要的部分"这个意义上，这叫作 progressive disclosure。得益于此，即使 skill 很多，占用的 context 也更少。

`SKILL.md` 的最上方要写这样一些设置。

- **`description`**：写明什么情况下需要这个 skill。模型看这句话来决定要不要用这个 skill
- **`allowed-tools`**：限制 skill 内部可以使用的工具
- **`disable-model-invocation: true`**：模型不能调用，只有用户能通过斜杠命令调用。用于部署、提交这类难以撤销的操作
- **`user-invocable: false`**：不出现在斜杠菜单里，只由 Claude 自行调用。用于背景知识

### 其他工具的文件

Cursor 已经不再推荐以前的 `.cursorrules`，而是让人在 `.cursor/rules/` 文件夹里放多个规则文件。每个文件的最上方写说明（`description`）、处理哪些文件时附加（`globs`）、是否总是附加（`alwaysApply`）。GitHub Copilot 也类似。整个仓库的指示放在 `.github/copilot-instructions.md`，按路径区分的指示放在 `.github/instructions/` 下的文件里。

其他工具也在向类似的形式靠拢。

| 工具 | 文件 | 特点 |
|------|------|------|
| Claude Code | `CLAUDE.md` | 沿着文件夹向上全部读取 |
| Cursor | `.cursor/rules/*.mdc` | 用文件模式确定范围 |
| GitHub Copilot | `.github/copilot-instructions.md` | 另设按路径区分的指示文件 |
| Cline | `.clinerules/` | 合并文件夹内的所有文件 |
| Aider | `CONVENTIONS.md` | 每次请求都会带上，所以建议控制在 200 行以内 |
| 通用格式 | `AGENTS.md` | 多个工具都会读取 |

Aider 文档建议控制在 200 行以内，是因为每次请求都会把这个文件整个放进去。越长，每次的成本就越高。

### MEMORY.md

`MEMORY.md` 也很常见。它不是官方格式，而是大家用着用着形成的惯例。按日期记录做了什么决定、犯过什么错误。如果说 `CLAUDE.md` 或 `AGENTS.md` 是写当前规则的地方，那么 `MEMORY.md` 就是写这些规则为什么会产生的地方。

## 文件的读取方式

看过有哪些文件之后，接下来该看智能体如何接收这些内容了。了解这一点，就能理解在后面要看的研究里，context file 为什么没有被很好地遵守。

**`CLAUDE.md` 不是作为系统提示词，而是作为用户消息进入的**。官方文档是这样写的。

::::quote
:::translation
CLAUDE.md 的内容会在 system prompt 之后以 user message 的形式传递，而不是作为 system prompt 的一部分。Claude 会读取并尝试遵循它，但不保证严格执行。
:::

:::original
CLAUDE.md content is delivered as a user message after the system prompt, not as part of the system prompt itself. Claude reads it and tries to follow it, but there's no guarantee of strict compliance.
:::
::::

也就是说，模型是把它当作参考资料来读的。如果一定要阻止或强制某种行为，官方指南也建议使用 `PreToolUse` 钩子这类在工具执行前进行检查的独立机制。

读取顺序是从大范围到小范围。依次是组织设置、用户文件、项目文件、本地文件（`CLAUDE.local.md`），所以离得最近的文件夹里的指示最后进入。

文件长度没有固定上限，有多少就读多少。不过官方文档建议每个文件控制在 200 行以内。文档写道，越长占用的 context 越多，指示也可能越不容易被遵守。

其他工具的读取方式又不一样。Cursor 的规则要么总是附加，要么由智能体看说明后选择附加，要么只在处理特定文件时附加，要么要等用户用 `@규칙이름`（@ 加规则名）调用才附加。

Codex 会收集从仓库根目录到当前文件夹的 `AGENTS.md`，放在用户提示词的紧前面。Copilot 把指示文件放在 context 的中间位置附近。即使是同一个 `AGENTS.md`，各个工具读取的时机和位置也不同，所以不能保证效果相同。

## 埋在中间的指示

明明放在 context 里的指示，模型却只遵守一部分，这是有原因的。[Stanford 研究团队（Liu et al.）](https://arxiv.org/abs/2307.03172)通过实验表明：所需信息位于输入的最前面或最后面时，模型利用得最好；埋在中间时，性能会大幅下降。

context file 恰好就放在这个位置。`CLAUDE.md` 放在系统提示词之后，对话越长，后面堆积的消息越多，文件里的指示就越被挤向中间。

**context file 和进入模型的其他文本受到完全一样的对待**。并没有让模型遵守指示的专门机制。所以文件越长、对话越长，指示就越难被遵守。

## ETH Zurich 的研究

那么，在文件里尽可能多写一些会更好吗？ETH Zurich 研究团队 2026 年 2 月发表的[论文](https://arxiv.org/abs/2602.11988)给出了相反的结果。研究团队让 Claude Code、Codex、Qwen Code 等四个智能体去完成由真实 Python 工作构建的任务，比较了有 context file 和没有 context file 时的情况。

结果如下。

- 由 LLM 自动生成的 context file 反而让任务成功率略有下降
- 即便是人亲手写的文件，平均也只提升了 4% 左右
- 加入 context file 后，成本增加了 20% 以上
- 模型越强，效果越小。模型本来就知道很多，补充的内容帮不上忙

例外是写上了非标准工具的时候。写明要使用 Python 包管理器 `uv` 之后，原本几乎不用的 `uv` 变成了每个任务都会用上一次以上。因为这是模型自己无从得知的信息。

我从这个结果里得出三点。

- **避免自动生成的长文件**：如果在一个 300 行的 `CLAUDE.md` 里塞进编码规范、结构和流程，智能体只会遵守一部分，其余的就忽略了
- **只写推断不出来的东西**：非标准工具、这个项目特有的规则、过去犯过的错误。通用的编码原则模型早就知道
- **把文件拆开**：内容集中写在 `AGENTS.md`，`CLAUDE.md` 里只放工具专用的指示，冗长的操作流程拆成 skill

## 总结

context file 在不同工具里名字、位置和读取时机都不一样。哪个工具读哪个文件也一直在变，所以背下文件清单很快就会过时。相比之下，了解文件是怎么被读取的更持久。`CLAUDE.md` 作为用户消息进入，不保证会被遵守；对话一长，它会被挤到中间，更难被遵守。

所以，把文件写长和把文件写好是两回事。模型已经知道很多。最好只留下项目特有的规则、非标准工具、过去的错误这类模型无从得知的内容，其余的都去掉。在加长 `CLAUDE.md` 之前，建议先确认一下你正在用的工具会在什么时候、把这个文件读到哪里。

如果说 context file 解决的是告诉智能体什么，那么让它能做什么在 [MCP 与 function calling](/260524) 里讨论，找代码的成本在 [代码智能的四个层级](/260526) 里讨论。

:::ref
- [docs] [Cursor Rules Documentation](https://cursor.com/docs/context/rules)
- [article] [Simon Willison, "Claude Skills are awesome"](https://simonwillison.net/2025/Oct/16/claude-skills/)
:::
