---
emoji: 🧭
title: 'Context Files'
seoTitle: "CLAUDE.md, AGENTS.md, SKILL.md: AI Agent Context Files"
date: '2026-05-29'
updatedAt: '2026-12-10'
locale: en
translationOf: '260529'
sourceHash: 5c06489820d85e4131fc7f8080e598a07ebd53f91dead15d506eb9e83bbe794c
categories: AI Developer-Tools Claude MCP CodeGraph
description: "When and how agents read CLAUDE.md, AGENTS.md, SKILL.md, and Cursor rules. They may be ignored and length adds cost: write only what models can't infer."
keywords: "CLAUDE.md, AGENTS.md, SKILL.md, MEMORY.md, Cursor rules, copilot-instructions.md, context files, AI coding agents, Claude Code, ETH Zurich AGENTS.md study"
---

An AI coding agent remembers nothing once a session ends. So you put files in the project that it reads automatically at the start of every session. These are files like `CLAUDE.md`, `AGENTS.md`, `SKILL.md`, and `.cursor/rules`, and in this post I call them context files.

This post covers when each file is read and how the agent takes in its contents. To give the conclusion first: these files are reference documents with no guarantee they'll be followed. The longer you write them, the more they cost and the less they help, so it's better to write only what the model can't figure out on its own.

I use Claude every day at work, and at some point the project root had a `CLAUDE.md`, an `AGENTS.md` someone had made, and an old `.cursorrules` sitting side by side. Before I knew it, there were about five files saying similar things.

## A different file for each tool

The idea of a file read every session is the same, but each tool made its own file. Claude Code reads `CLAUDE.md`, Cursor reads `.cursor/rules`, GitHub Copilot reads `.github/copilot-instructions.md`, and OpenAI Codex reads `AGENTS.md`. If a team uses several tools, it has to copy the same content into four places.

### CLAUDE.md

`CLAUDE.md` is the file Claude Code reads when a session starts. According to the [official docs](https://code.claude.com/docs/en/memory), it looks for this file in three places.

- **User**: `~/.claude/CLAUDE.md`. Applies to every project on your machine
- **Project**: `CLAUDE.md` at the project root. Committed to git and shared by the team
- **Subfolder**: read additionally only when working in that folder

If all three exist, it doesn't pick one; it concatenates them all and reads them. So if you scatter rules on the same topic across several places, they can conflict, and which one it follows is not guaranteed.

Claude Code reads every `CLAUDE.md` it meets going up from the current working folder to the repo root. That means if you work in `packages/ui/` of a monorepo, it reads both the root file and `packages/ui/CLAUDE.md`. It's convenient, but the context can grow without you noticing.

### AGENTS.md

`AGENTS.md` is a common format made to solve the problem of each tool having its own file. In December 2025, OpenAI donated this format to the [Agentic AI Foundation](https://www.linuxfoundation.org/press/linux-foundation-announces-the-formation-of-the-agentic-ai-foundation) under the Linux Foundation. The official site says more than 60,000 open-source repositories use this file.

Many tools read `AGENTS.md`, including Codex, GitHub Copilot, Cursor, Aider, and Gemini CLI. Claude Code also reads `AGENTS.md` directly since v2.1.277. By default, though, if there is a `CLAUDE.md` in the same folder or above, it reads only `CLAUDE.md`. The Next.js repository also keeps an `AGENTS.md` at its root and actually uses it.

So a common approach is to gather the content in `AGENTS.md`, and in `CLAUDE.md` write only an `@AGENTS.md` line plus Claude Code–specific instructions. In `CLAUDE.md`, if you write `@파일경로` (an @ followed by a file path), that file's content is expanded in place and read along with it. That way the content lives in one place, and Claude Code ends up reading `AGENTS.md` too.

### SKILL.md

`SKILL.md` serves a different purpose from the two files above. If `CLAUDE.md` and `AGENTS.md` are instructions that sit in the context for the whole session, a skill is a work manual you pull out only when needed.

A skill is a folder. Inside are `SKILL.md` and the scripts or documents that skill uses. Claude reads the folder's contents only when what it's doing matches the skill's `description`.

Because it shows only what's needed, when it's needed, this is called progressive disclosure. Thanks to it, even with many skills, less context is used.

At the top of `SKILL.md` you write settings like these.

- **`description`**: describes the situations where this skill is needed. The model reads this sentence to decide whether to use the skill
- **`allowed-tools`**: limits which tools can be used inside the skill
- **`disable-model-invocation: true`**: the model can't call it; only the user can, via a slash command. Used for hard-to-undo work like deploys or commits
- **`user-invocable: false`**: hidden from the slash menu, and only Claude calls it on its own. Meant for background knowledge

### Other tools' files

Cursor no longer recommends the old `.cursorrules`, and has you keep several rule files in a `.cursor/rules/` folder. At the top of each file you write a description (`description`), which files to attach it to (`globs`), and whether to always attach it (`alwaysApply`). GitHub Copilot is similar. Repo-wide instructions go in `.github/copilot-instructions.md`, and path-specific instructions go in files under `.github/instructions/`.

Other tools are converging on a similar shape.

| Tool | File | Notes |
|------|------|------|
| Claude Code | `CLAUDE.md` | Reads every one going up the folders |
| Cursor | `.cursor/rules/*.mdc` | Scope set by file patterns |
| GitHub Copilot | `.github/copilot-instructions.md` | Separate path-specific instruction files |
| Cline | `.clinerules/` | Merges all files in the folder |
| Aider | `CONVENTIONS.md` | Recommends under 200 lines since it's sent with every request |
| Common format | `AGENTS.md` | Read by many tools |

The reason the Aider docs recommend under 200 lines is that this file is sent whole with every request. The longer it is, the more it costs every time.

### MEMORY.md

You also see `MEMORY.md` a lot. It's not an official format but a convention that grew out of use. You write down, by date, what you decided and what mistakes you made. If `CLAUDE.md` or `AGENTS.md` is where you write the current rules, `MEMORY.md` is where you write why those rules came about.

## How the files are read

Now that we've seen which files exist, let's look at how the agent takes in their contents. Knowing this helps explain why, in the study we'll look at later, context files weren't followed well.

**`CLAUDE.md` goes in as a user message, not as the system prompt.** The official docs put it this way.

::::quote
:::translation
CLAUDE.md content is delivered as a user message after the system prompt, not as part of the system prompt itself. Claude reads it and tries to follow it, but there's no guarantee of strict compliance.
:::

:::original
CLAUDE.md content is delivered as a user message after the system prompt, not as part of the system prompt itself. Claude reads it and tries to follow it, but there's no guarantee of strict compliance.
:::
::::

That means the model reads it as reference material. If you really need to block or force some behavior, the official guide also recommends a separate mechanism like the `PreToolUse` hook, which checks right before a tool runs.

The reading order goes from broad to narrow scope. It's organization settings, user file, project file, then local file (`CLAUDE.local.md`), so instructions from the nearest folder go in last.

There's no fixed length limit, so if a file exists it's read in full. But the official docs recommend under 200 lines per file. They say the longer it is, the more context it uses, and the less reliably instructions may be followed.

Other tools read things differently again. A Cursor rule is attached always, or when the agent picks it based on its description, or only when working with certain files, or only when the user calls it with `@규칙이름` (an @ followed by the rule name).

Codex gathers the `AGENTS.md` files from the repo root down to the current folder and puts them right before the user prompt. Copilot puts instruction files somewhere around the middle of the context. Even the same `AGENTS.md` is read at a different time and in a different position by each tool, so there's no guarantee it has the same effect.

## Instructions buried in the middle

There's a reason a model follows only some of the instructions clearly present in its context. [A Stanford team (Liu et al.)](https://arxiv.org/abs/2307.03172) showed experimentally that models use needed information best when it's at the very beginning or very end of the input, and that performance drops sharply when it's buried in the middle.

Context files sit exactly in that spot. `CLAUDE.md` goes in after the system prompt, and as the conversation grows longer, messages pile up after it and the file's instructions get pushed further toward the middle.

**Context files are handled the same way as any other text that goes into the model.** There's no separate mechanism that makes the model follow the instructions. So the longer the file and the longer the conversation, the less the instructions are followed.

## The ETH Zurich study

Then would it be better to write down as much as possible in the file? A [paper](https://arxiv.org/abs/2602.11988) an ETH Zurich team published in February 2026 showed the opposite. The team had four agents, including Claude Code, Codex, and Qwen Code, solve tasks built from real Python work, and compared runs with and without a context file.

The results were these.

- Context files auto-generated by an LLM actually lowered task success rates slightly
- Files written by hand improved things by only about 4% on average
- Adding a context file raised costs by more than 20%
- The stronger the model, the smaller the effect. The model already knew a lot, so the added content didn't help

The exception was when the file mentioned a non-standard tool. When told to use the Python package manager `uv`, agents that had barely used `uv` started using it more than once per task. It was information the model couldn't have known on its own.

I take three things from these results.

- **Avoid long auto-generated files**: if you put coding standards, structure, and procedures all into a 300-line `CLAUDE.md`, the agent follows some of it and ignores the rest
- **Write only what can't be inferred**: non-standard tools, rules unique to this project, past mistakes. The model already knows general coding principles
- **Split the files**: gather the content in `AGENTS.md`, keep only tool-specific instructions in `CLAUDE.md`, and move long work procedures into skills

## Summary

Context files differ by tool in name, location, and when they're read. Which tool reads which file also keeps changing, so a memorized list of files goes stale fast. Knowing how the files are read lasts longer. `CLAUDE.md` goes in as a user message with no guarantee it's followed, and as the conversation grows it gets pushed toward the middle and is followed less.

So writing a long file and writing a good file are different things. The model already knows a lot. It's better to keep only what the model can't know, like rules unique to the project, non-standard tools, and past mistakes, and strip out the rest. Before you grow your `CLAUDE.md`, I suggest first checking when and where the tool you use reads that file.

If context files are about what to tell an agent, what to let it do is covered in [MCP and Function Calling](/260524), and the cost of finding code in [Four Tiers of Code Intelligence](/260526).

:::ref
- [docs] [Cursor Rules Documentation](https://cursor.com/docs/context/rules)
- [article] [Simon Willison, "Claude Skills are awesome"](https://simonwillison.net/2025/Oct/16/claude-skills/)
:::
