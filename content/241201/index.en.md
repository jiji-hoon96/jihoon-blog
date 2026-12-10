---
emoji: 🔧
title: 'Can Biome Replace ESLint and Prettier?'
seoTitle: 'Biome vs ESLint vs Prettier: Speed Benchmark and Migration'
date: '2024-12-01'
updatedAt: '2026-12-10'
categories: frontend JavaScript
description: 'Our team evaluated Biome to replace ESLint and Prettier. On one project, linting took 0.79s vs 16.32s. Setup, why it is fast, and its plugin limits.'
keywords: "Biome vs ESLint, Biome vs Prettier, Biome migration, JavaScript linter comparison, Rust-based linter, frontend development tools"
locale: en
translationOf: '241201'
sourceHash: e2a6489a312b1a3e1f811d571c9fdc7bbcfffe12cb59b71f3fafd7565aa5384d
---

My team evaluated Biome as a replacement for ESLint and Prettier, and decided to adopt it. This post records what Biome is, how much faster it is than ESLint and Prettier on the same project, and why. When I measured it myself, the biggest gap was in linting: Biome took 0.79 seconds, ESLint took 16.32 seconds.

It started with code style. Team members used different IDEs such as WebStorm and VSCode, so keeping a consistent code style was hard, and we had to maintain separate config files for each IDE. Formatting differences also led to frequent code review comments that had nothing to do with the logic.

Then ESLint's formatting rules were deprecated, and we had to find another way. Using Prettier and ESLint together meant extra configuration to keep the two tools from clashing, and @stylistic/eslint-plugin-ts was still at an early community stage, so it was hard to trust its stability. That is how Biome caught our interest.

## What Biome is

Biome is a toolchain for web projects that does formatting and linting in one tool. It handles JavaScript, TypeScript, JSX, CSS, JSON, and GraphQL. The idea is to do with a single binary what ESLint and Prettier used to split between them.

Biome forked off from a tool called Rome. In 2023, the company building Rome let all its employees go and archived the repository, so the core contributors forked the project and restarted it as Biome in August 2023.

Its biggest characteristic is that it is written in Rust. I cover what difference that makes to speed later on.

## Why we chose Biome

First, it is one tool. Using ESLint and Prettier together meant adding configuration like `eslint-config-prettier` so the rules of the two tools would not clash. Biome is one tool from the start, so it needs no such setup.

Next is speed. According to the official benchmark, it is about 35 times faster than Prettier and about 15 times faster than ESLint.

![Formatting speed comparison from the official Biome homepage. Biome 0.41s, Prettier 14.35s](1.png)

Last, migrating is relatively easy. Biome says its formatting output matches Prettier's 97%, and it ships ESLint's major rules plus the rules of commonly used plugins like `eslint-plugin-react-hooks` and `eslint-plugin-jsx-a11y`.

## Installation and setup

Setup is simple. The [official docs](https://biomejs.dev/guides/getting-started/) explain it clearly.

First, install Biome.

```bash
npm install --save-dev --save-exact @biomejs/biome
```

Next, create a config file.

```bash
npx @biomejs/biome init
```

This creates `biome.json`. Write your team's formatting and linting rules here.

Install the IDE extension too. For VSCode, install [VSCode Biome](https://marketplace.visualstudio.com/items?itemName=biomejs.biome); for WebStorm, install the [WebStorm Biome](https://plugins.jetbrains.com/plugin/22761-biome) plugin.

Finally, add the settings below to VSCode's `settings.json` and formatting and linting run every time you save.

```json
{
  "editor.defaultFormatter": "biomejs.biome",
  "editor.codeActionsOnSave": {
    "quickfix.biome": "explicit",
    "source.organizeImports.biome": "explicit"
  }
}
```

## Results of a direct comparison

"It's fast" alone doesn't really land, so I compared Biome with ESLint and Prettier directly on the same project. The difference was small for the dev server and the build, and large for linting. In every image below, Biome is on the left and ESLint and Prettier are on the right.

### Starting the Vite dev server

![Vite dev server with Biome ready in 506ms](biome1.png)  ![Vite dev server with ESLint and Prettier ready in 630ms](lint1.png)

Biome took 506ms, ESLint and Prettier took 630ms. Biome was about 20% faster.

### Vite build

![Vite build with Biome taking 117.13s](biome2.png) ![Vite build with ESLint and Prettier taking 131.48s](lint2.png)

Biome took 117.13 seconds, ESLint and Prettier took 131.48 seconds. Biome was about 10% faster.

### Linting

![Biome linting taking 0.79s](biome3.png) ![ESLint linting taking 16.32s](lint3.png)

The biggest difference was in linting. Biome took 0.79 seconds and ESLint took 16.32 seconds, so **Biome was about 20 times faster.**

The difference you feel on every save during development is already big, but when CI checks hundreds of files, the gap grows even wider.

![Patrick Star resting his chin on his hand, deep in thought](3.jpeg)

Hmm...

## Why it is fast

"It's fast because it's written in Rust" is true, but that alone doesn't explain enough. I also only knew it was fast because it was Rust-based, but when I looked into it, there were a few more reasons.

### Rust as a language

| ![Average CPU usage by number of concurrent connections. Node.js stays within one core while Rust uses several cores](5.webp) | ![Average memory usage under the same conditions. Rust uses far less](6.webp) |
| --- | --- |

The images above compare servers built with Node.js and Rust under the same conditions. The Rust side uses more CPU cores and far less memory.

Rust manages memory without a garbage collector. So there are no pauses while the program runs to clean up unused memory.

ESLint and Prettier are written in JavaScript and run on Node.js. The V8 engine optimizes JavaScript, but it can't fully avoid the cost of garbage collection.

### Parsing only once

Biome reads the code once to build a syntax tree, and uses that tree for both formatting and linting.

When you use ESLint and Prettier together, ESLint reads the code and builds a tree, then Prettier reads the same code again and builds another tree. In effect, the same file is parsed twice.

### Processing across multiple threads

Biome splits files across multiple threads and processes them at the same time. It breaks work into small units that idle threads pick up, so it uses CPU cores evenly.

Node.js runs on a single thread by default. You can use multiple threads with Worker Threads, but creating threads and passing messages between them costs extra.

![Diagram comparing synchronous and asynchronous processing. Synchronous alternates request and response; asynchronous sends requests back to back and then receives responses](7.png)

### A syntax tree that uses less memory

![Example syntax trees representing the unary operator -1 and the binary operator 1 + 2 as operator nodes and integer nodes](4.svg)

Biome uses a syntax tree that keeps comments and whitespace as they are, and it packs the tree's nodes together in one place in memory. So it uses less memory and can walk the tree faster.

In tools written in JavaScript, each node is a separate object, so memory is scattered and the garbage collector has more to clean up.

## What to check before adopting

Biome's speed and simple setup are clearly attractive. But I don't think adding it to every project is automatically the right answer.

Biome fits well in these cases:

- The codebase is large and build and lint speed matter
- You want to cut code-check time in CI
- You are tired of complex ESLint and Prettier configuration
- You are starting a new project and want simple tool setup

My team also ran a large project where linting took a lot of time in CI, and developers were frustrated with slow linting, so we decided to adopt Biome.

**The biggest limitation is plugins.** ESLint has thousands of community plugins, but Biome only works with its built-in rules. Even though many rules from major plugins are included, not every rule has been ported, and as of December 2024, when I wrote this post, the plugin system was still experimental. If your project really needs framework-specific rules like `@next/eslint-plugin-next`, look carefully.

Check language support too. When I wrote this post, Biome supported JavaScript, TypeScript, JSX, CSS, JSON, and GraphQL well, but for Vue and Svelte files it only partly supported the `<script>` section. It did not support HTML, YAML, or Markdown.

The archiving of Rome is also worth remembering. I heard that existing users had a hard time back then, and when choosing a tool, you should also consider whether the project will keep being maintained.

![One-year weekly download chart from npm trends. Compared with eslint and prettier, biome sits flat against the bottom of the axis](8.png)

Looking at npm trends, it still has a long way to go compared with ESLint and Prettier. Even so, I expect more people to use Biome going forward.

## Wrapping up

To the question of whether Biome can fully replace ESLint and Prettier, my answer is "not yet, but it is a very strong alternative."

On the same project, linting was about 20 times faster, and the configuration fits in a single file. But the lack of plugins and the unsupported languages can be obstacles depending on the project. I recommend checking the plugins and languages you use now before deciding to adopt it.

I wrote up what it was like after nearly two years of using it in a product, and what changed as of 2026, in [Two years with Biome](/261115).
