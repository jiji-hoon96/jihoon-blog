---
emoji: '🧭'
title: '使用 Biome 两年后的体验'
seoTitle: 'Biome 与 ESLint：两年使用体验'
date: '2026-11-15'
updatedAt: '2026-12-10'
categories: 前端 JavaScript
description: '我在公司的两个服务中使用 Biome 近两年。配置集中到一个文件，全量检查在 0.2 秒左右，但失去了 ESLint 的几项检查。本文也整理了开启 Biome 2 新规则的结果，以及迁移时产生的大规模 diff，供考虑迁移的团队参考。'
keywords: 'Biome, ESLint, Prettier, Biome 2, Biome 迁移, 前端, 静态分析'
locale: zh-CN
translationOf: '261115'
sourceHash: 111ad360e0c6a821f10c8f4c16d8adace35d6c06e1c7be337e1802c208431899
---

我在 2024 年 11 月和 2025 年 1 月分别给公司的两个前端服务引入了 Biome 1.9.4，用了将近两年。这篇文章记录了这段时间得到了什么、失去了什么，以及尝试升级到 Biome 2 时得到的结果。

先说结果：Biome 把分散的配置集中到了一个文件里，即使文件数量增加了将近一倍，全量检查仍然在 0.2 秒左右。代价是失去了 ESLint 原本做的几项检查。而且要升级到 Biome 2，需要一个一次性改动 322 个文件 import 顺序的提交。

## 集中到一个文件的配置

迁移之前，配置分散在好几个地方。ESLint 的配置在 `.eslintrc.js` 和 `package.json` 的 `eslintConfig` 两处，而 ESLint 8 在同一个文件夹里只会读取一个配置文件。

`package.json` 那边写着继承 airbnb 的配置，可 airbnb 的配置根本没有安装。没有生效的规则被写得好像生效了一样。

Prettier 的选项也分散在 `.prettierrc` 和 ESLint 的 `prettier/prettier` 规则里，import 排序则另外写在 ESLint 配置中。

Biome 在一个 `biome.json` 里决定 lint、格式化和 import 排序。配置都在一个文件里，写下来的规则和实际生效的规则对不上的情况就少了。与 lint 和格式化相关的开发依赖，也从两个服务各自的 12 个和 10 个减少到了一个。

现在，在编辑器里保存时和提交前，Biome 会一边修改代码一边检查；在 CI 中则用不修改文件、只做判定的 `biome ci` 来决定是否通过。

## 检查速度

用引入前的代码测量，ESLint 全量检查要 10 秒多一点，而 Biome 把 lint、格式化和 import 排序都做完也只要 0.2 秒。不过，两边检查的规则并不完全相同。

ESLint 慢的原因有一半在 Prettier。把 Prettier 作为 ESLint 规则来跑，每个文件都要多解析一次。关掉这条规则后，时间降到了 5 秒左右。

ESLint 在缓存填满之后也能快到 1 秒以内。但 Biome 不用缓存也只要 0.2 秒，所以不必单独管理缓存，每次全量检查也没问题。对我来说，这是实际工作中最大的好处。

两年里，同一个服务的文件从 751 个增加到 1,457 个，接近翻倍。即便如此，Biome 1.9.4 和 2.6.8 的全量检查都仍然在 0.2 秒左右。

## ESLint 中缺失的检查

迁移到 Biome 后，我失去了四项检查。

- **import 路径和名称检查**：Biome 1.9 没有相当于 `import/no-unresolved` 和 `import/named` 的规则。现在由构建时运行的 `tsc` 代为检查
- **Hook 调用位置检查**：在 ESLint 中是错误，但 Biome 的 `useHookAtTopLevel` 在引入时被我关掉了
- **文件夹命名规则**：ESLint 的 `check-file` 曾经报出 336 处。Biome 只有文件命名规则（`useFilenamingConvention`），没有文件夹命名规则
- **未处理的 Promise 检查**：要知道一个函数是否返回 Promise，需要类型信息，但 Biome 1 的规则只看单个文件的代码

## Biome 2 的类型信息规则

Biome 2 新增了捕获未处理 Promise 的 `noFloatingPromises`。它不依赖 TypeScript 编译器，而是由 Biome 自己推断类型，判断被调用的函数是否返回 Promise。Biome 团队表示，这条规则能捕获 typescript-eslint 所能捕获情况的约 85%。

在我的代码上开启后，报出了 22 处。其中一处是在没有 `await` 的情况下调用一个返回 Promise 的确认回调，然后立刻关闭对话框。

不过现在直接开启还为时过早。这条规则在 Nursery 组，也就是实验阶段，行为随时可能改变。开启后 Biome 要扫描项目文件并推断类型，检查时间也会变长。在我的代码上，只跑 lint 时从 0.1 秒左右变成了 0.2 秒左右。

另外，Biome 不是类型检查器。它只是多了使用类型信息的 lint 规则，两个服务的类型检查仍然由 `tsc` 负责。

## project 规则的错误诊断

Biome 2 还新增了超出单个文件、查看整个项目的 project 规则。其中的 `noUnresolvedImports` 会检查 import 的名称是否真的被 export。我开启它，想看看能不能找回 ESLint 的 `import/no-unresolved`。

结果报出了 553 个错误，全都不是真正的错误。这份代码能顺利通过构建和测试。所以我判断，在现在的代码上，很难用这条规则找回 import 检查。

553 个中有 499 个是从 Vitest 导入的 `describe`、`it`、`expect` 这类名称。28 个是 React 的 `Fragment`、`Suspense`，25 个是 Vite 中带 `?url`、`?worker` 的 import，剩下的一个是某个包。

React 包通过 CommonJS 的 `module.exports` 导出，我推测 Biome 找不到这类 export。

## 迁移到 Biome 2

两个服务目前仍在使用 Biome 1.9.4。为了看看升级到 Biome 2 会怎样，我在代码副本上运行了 `biome migrate --write`。

配置会由这条命令自动迁移。例如 `files.include` 和 `ignore` 会合并成一个 `includes`，要排除的模式以 `!` 开头。名称或分组变了的规则也会一并修改。

问题在 import 排序。Biome 2 改变了 import 的排序方式，无法生成和 1.x 完全相同的顺序。迁移后检查，322 个文件报出 import 顺序不同的诊断，15 个文件的格式发生了变化。要升级，就需要一个一次性修正这些差异的大提交。

如果直接从 ESLint 或 Prettier 迁移过来，可以用 `biome migrate eslint --write` 和 `biome migrate prettier --write`。ESLint 那边只会迁移 Biome 中有对应规则的部分，所以最好按官方说明先检查一遍结果再用。

## 两年间新增的功能

Biome 在两年里大幅扩展了支持范围。它开始以实验阶段支持 Vue、Svelte、Astro，也能处理 Markdown、SCSS、YAML。lint 规则已经达到 816 条。

插件也有了，但不能把 ESLint 插件原样拿过来。GritQL 插件无法访问 Biome 内置规则使用的代码分析信息，JavaScript 插件还处于 developer preview 阶段，即使是补丁版本也可能改变。

## 总结

在两个服务中，Biome 把分散的配置集中到一个文件里，即使文件数量接近翻倍，全量检查也在 0.2 秒左右。代价是失去了 import 检查、Hook 调用位置、文件夹命名规则等 ESLint 的检查。Biome 2 的新规则填补了其中一部分，但在我的代码上，它们要么还在实验阶段，要么错误诊断很多。

如果你在考虑是否迁移，不要只看速度。建议先确认现在使用的规则中哪些会缺失，以及实际运行 migrate 时产生的 diff。引入时与 ESLint、Prettier 直接比较的记录在 [Biome 能替代 ESLint 和 Prettier 吗？](/241201) 中。

:::ref
- [docs] [Biome, Biome v2](https://biomejs.dev/blog/biome-v2/)
- [docs] [Biome, Migrate to Biome v2](https://biomejs.dev/guides/upgrade-to-biome-v2/)
- [docs] [Biome, Migrate from ESLint and Prettier](https://biomejs.dev/guides/migrate-eslint-prettier/)
- [docs] [Biome, Architecture](https://biomejs.dev/internals/architecture/)
- [docs] [Biome, Linter](https://biomejs.dev/linter/)
- [docs] [Biome, Linter domains](https://biomejs.dev/linter/domains/)
- [docs] [Biome, noFloatingPromises](https://biomejs.dev/linter/rules/no-floating-promises/)
- [docs] [Biome, noUnresolvedImports](https://biomejs.dev/linter/rules/no-unresolved-imports/)
- [docs] [Biome, CLI](https://biomejs.dev/reference/cli/)
:::
