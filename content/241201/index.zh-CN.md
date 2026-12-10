---
emoji: 🔧
title: 'Biome 能取代 ESLint 和 Prettier 吗？'
seoTitle: 'Biome vs ESLint vs Prettier：Rust 工具链速度对比与迁移'
date: '2024-12-01'
updatedAt: '2026-12-10'
categories: 前端 JavaScript
description: '我们团队评估了用 Biome 替代 ESLint 和 Prettier。在同一个项目里，lint 耗时 0.79 秒对 16.32 秒，快了很多。本文整理安装方法、它快的原因，以及引入前要确认的插件和语言支持方面的限制，适合正在考虑从 ESLint 和 Prettier 迁移到 Biome 的开发者参考。'
keywords: "Biome vs ESLint, Biome vs Prettier, Biome 迁移, JavaScript linter 对比, Rust linter, 前端开发工具"
locale: zh-CN
translationOf: '241201'
sourceHash: e2a6489a312b1a3e1f811d571c9fdc7bbcfffe12cb59b71f3fafd7565aa5384d
---

笔者的团队评估了用 Biome 代替 ESLint 和 Prettier，并决定引入。本文记录 Biome 是什么样的工具、在同一个项目里和 ESLint、Prettier 相比快多少，以及为什么快。亲自测下来，差距最大的是 lint：Biome 用了 0.79 秒，ESLint 用了 16.32 秒。

起因是代码风格。团队成员用的 IDE 各不相同，比如 WebStorm 和 VSCode，代码风格很难统一，还得为每个 IDE 分别维护配置文件。因为格式差异，代码评审里也经常出现和逻辑无关的意见。

就在这时，ESLint 的格式化规则被标为 Deprecated，我们只好另找办法。Prettier 和 ESLint 一起用的话，得额外配置才能让两个工具不冲突，而 @stylistic/eslint-plugin-ts 还处在社区早期阶段，稳定性难以信任。于是我们开始关注 Biome。

## Biome 是什么

Biome 是一款用一个工具完成格式化和 lint 的 Web 项目工具链。它支持 JavaScript、TypeScript、JSX、CSS、JSON、GraphQL。它想用一个二进制文件完成 ESLint 和 Prettier 原本分工去做的事。

Biome 是从一个叫 Rome 的工具分出来的。2023 年，开发 Rome 的公司解雇了全部员工并归档了仓库，核心贡献者们于是 fork 了项目，在 2023 年 8 月以 Biome 的名字重新开始。

它最大的特点是用 Rust 编写。这一点对速度有什么影响，后面再讲。

## 选择 Biome 的理由

首先，它只有一个工具。ESLint 和 Prettier 一起用时，得加上 `eslint-config-prettier` 这类配置，避免两个工具的规则冲突。Biome 从一开始就是一个工具，不需要这种配置。

其次是速度。根据官方基准测试，它比 Prettier 快约 35 倍，比 ESLint 快约 15 倍。

![Biome 官网上的格式化速度对比。Biome 0.41 秒，Prettier 14.35 秒](1.png)

最后，迁移相对容易。Biome 表示它的格式化结果与 Prettier 有 97% 一致，并且内置了 ESLint 的主要规则，以及 `eslint-plugin-react-hooks`、`eslint-plugin-jsx-a11y` 等常用插件的规则。

## 安装与配置

配置很简单，[官方文档](https://biomejs.dev/guides/getting-started/)写得很清楚。

先安装 Biome。

```bash
npm install --save-dev --save-exact @biomejs/biome
```

接着创建配置文件。

```bash
npx @biomejs/biome init
```

这样会生成 `biome.json`。在这里写上团队的格式化和 lint 规则。

IDE 扩展也要装上。用 VSCode 的话装 [VSCode Biome](https://marketplace.visualstudio.com/items?itemName=biomejs.biome)，用 WebStorm 的话装 [WebStorm Biome](https://plugins.jetbrains.com/plugin/22761-biome) 插件即可。

最后，在 VSCode 的 `settings.json` 里加入下面的配置，每次保存时就会执行格式化和 lint。

```json
{
  "editor.defaultFormatter": "biomejs.biome",
  "editor.codeActionsOnSave": {
    "quickfix.biome": "explicit",
    "source.organizeImports.biome": "explicit"
  }
}
```

## 直接对比的结果

光说快不够直观，所以笔者在同一个项目里直接对比了 Biome 和 ESLint、Prettier。开发服务器和构建的差距不大，lint 的差距则拉得很开。下面的图片都是左边为 Biome，右边为 ESLint 和 Prettier。

### 启动 Vite 开发服务器

![使用 Biome 的 Vite 开发服务器 506ms 就绪的画面](biome1.png)  ![使用 ESLint 和 Prettier 的 Vite 开发服务器 630ms 就绪的画面](lint1.png)

Biome 是 506ms，ESLint 和 Prettier 是 630ms。Biome 快了约 20%。

### Vite 构建

![使用 Biome 的 Vite 构建耗时 117.13 秒的画面](biome2.png) ![使用 ESLint 和 Prettier 的 Vite 构建耗时 131.48 秒的画面](lint2.png)

Biome 是 117.13 秒，ESLint 和 Prettier 是 131.48 秒。Biome 快了约 10%。

### Lint

![Biome 的 lint 耗时 0.79 秒的画面](biome3.png) ![ESLint 的 lint 耗时 16.32 秒的画面](lint3.png)

差距最大的是 lint。Biome 用了 0.79 秒，ESLint 用了 16.32 秒，**Biome 快了约 20 倍**。

开发时每次保存都能感受到的差距已经很大，而在 CI 里检查几百个文件时，这个差距会拉得更大。

![托着下巴陷入沉思的派大星](3.jpeg)

嗯……

## 快的原因

"因为用 Rust 写的所以快"没错，但光这一点解释得还不够。笔者原来也只知道它基于 Rust 所以快，查了之后发现还有几个原因。

### Rust 这门语言

| ![按并发连接数比较平均 CPU 使用率。Node.js 停留在一个核心内，Rust 使用多个核心](5.webp) | ![相同条件下的平均内存使用量比较。Rust 少得多](6.webp) |
| --- | --- |

上图是在相同条件下比较用 Node.js 和 Rust 编写的服务器。Rust 用了更多 CPU 核心，内存却少得多。

Rust 不靠垃圾回收器管理内存。所以程序运行过程中不会因为清理不用的内存而停顿。

ESLint 和 Prettier 用 JavaScript 编写，运行在 Node.js 上。V8 引擎会优化 JavaScript，但无法完全避开垃圾回收的开销。

### 只解析一次

Biome 只读一次代码来构建语法树，并把这棵树同时用于格式化和 lint。

ESLint 和 Prettier 一起用时，ESLint 读代码建一棵树，Prettier 再读同样的代码又建一棵树。相当于同一个文件解析了两次。

### 多线程处理

Biome 把文件分给多个线程同时处理。它把任务切成小块，让空闲的线程去领取，因此能均匀地使用 CPU 核心。

Node.js 默认在单个线程上运行。虽然可以用 Worker Threads 使用多个线程，但创建线程和线程之间互发消息会带来额外开销。

![比较同步处理和异步处理的示意图。同步是请求和响应交替进行，异步是连续发出请求之后再接收响应](7.png)

### 占用内存少的语法树

![用运算符节点和整数节点表示一元运算符 -1 和二元运算符 1 + 2 的语法树示例](4.svg)

Biome 使用连注释和空白都原样保留的语法树，并把树的节点集中放在内存的同一处。因此占用的内存更少，遍历树也更快。

用 JavaScript 编写的工具，每个节点都是彼此分开的对象，内存分散，垃圾回收器要清理的东西也更多。

## 引入前要看的事

Biome 的速度和简单的配置确实很有吸引力。但笔者认为，并不是所有项目都无条件引入才是正确答案。

Biome 适合的情况如下：

- 代码库很大，构建和 lint 速度很重要
- 想缩短 CI 里的代码检查时间
- 被 ESLint 和 Prettier 复杂的配置搞累了
- 开始新项目，想让工具配置保持简单

笔者的团队也在维护一个大型项目，CI 里的 lint 很耗时，开发者们也对缓慢的 lint 感到不便，所以决定引入 Biome。

**最大的限制是插件**。ESLint 有数千个社区插件，而 Biome 只靠内置规则工作。虽然包含了主要插件的不少规则，但并不是所有规则都移植过来了，而且在笔者写这篇文章的 2024 年 12 月，插件系统也还处于实验阶段。如果项目确实需要 `@next/eslint-plugin-next` 这样的框架专用规则，就要慎重考虑。

语言支持也要确认。写这篇文章时，Biome 对 JavaScript、TypeScript、JSX、CSS、JSON、GraphQL 支持得很好，但对 Vue 和 Svelte 文件只部分支持 `<script>` 部分。HTML、YAML、Markdown 则不支持。

Rome 被归档这件事也值得记住。笔者听说当时的老用户吃了不少苦头，选工具时也要看这个项目能否持续维护下去。

![npm trends 一年的每周下载量图表。和 eslint、prettier 相比，biome 紧贴在坐标轴底部](8.png)

从 npm trends 来看，它和 ESLint、Prettier 相比还有很长的路要走。尽管如此，笔者认为今后会有更多人使用 Biome。

## 结语

对于 Biome 能否完全取代 ESLint 和 Prettier 这个问题，笔者的回答是"还不能，但已经是很有力的替代方案"。

在同一个项目里 lint 快了约 20 倍，配置一个文件就能搞定。不过插件不足、还有不支持的语言，视项目情况可能会成为障碍。建议先确认目前在用的插件和语言，再决定是否引入。

在产品中用了将近两年之后的记录，以及到 2026 年为止发生的变化，笔者整理在了[使用 Biome 两年后的体验](/261115)里。
