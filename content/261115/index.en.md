---
emoji: '🧭'
title: 'Two Years of Using Biome: A Review'
seoTitle: 'Two Years with Biome and ESLint: A Review'
date: '2026-11-15'
updatedAt: '2026-12-10'
categories: frontend JavaScript
description: 'Nearly two years of Biome on two services: one config file and 0.2s full checks, but some ESLint checks lost. Plus Biome 2 rules and migration diffs.'
keywords: 'Biome, ESLint, Prettier, Biome 2, Biome migration, ESLint alternative, frontend tooling, static analysis'
locale: en
translationOf: '261115'
sourceHash: 111ad360e0c6a821f10c8f4c16d8adace35d6c06e1c7be337e1802c208431899
---

I introduced Biome 1.9.4 to two of my company's frontend services in November 2024 and January 2025, and have used it for nearly two years. This post records what I gained and what I lost in that time, and what happened when I tried upgrading to Biome 2.

To start with the results: Biome gathered scattered config into one file, and a full check stayed in the 0.2-second range even as the number of files nearly doubled. In exchange, I lost a few checks that ESLint used to do. And upgrading to Biome 2 takes a commit that changes the import order of 322 files at once.

## Config in one file

Before the move, config was scattered across several places. The ESLint config lived in two places, `.eslintrc.js` and `package.json` (under `eslintConfig`), yet ESLint 8 reads only one config file per folder.

The `package.json` side said it extended the airbnb config, but the airbnb config wasn't even installed. Rules that weren't applied were written down as if they were.

Prettier options were also split between `.prettierrc` and ESLint's `prettier/prettier` rule, and import sorting sat separately in the ESLint config.

Biome sets lint, formatting, and import sorting in a single `biome.json`. With config in one file, there's less room for the written rules and the rules actually applied to drift apart. The lint and formatting dev dependencies also went from 12 and 10 in the two services down to one.

Now Biome fixes and checks code on save in the editor and right before a commit, and in CI, `biome ci`, which only reports without changing files, decides pass or fail.

## Check speed

Measured on the code just before adoption, ESLint took a little over 10 seconds for a full check, while Biome took 0.2 seconds even doing lint, formatting, and import sorting. The two didn't check exactly the same rules, though.

Half of why ESLint was slow was Prettier. Running Prettier as an ESLint rule meant parsing every file one more time. Turning that rule off brought it down to around 5 seconds.

ESLint also gets under a second once its cache is warm. But Biome takes 0.2 seconds with no cache, so you can check everything every time without managing a cache. For me, that was the biggest practical advantage.

Over two years, the same service grew from 751 files to 1,457, nearly double. Even so, a full check stayed in the 0.2-second range on both Biome 1.9.4 and 2.6.8.

## Checks lost from ESLint

I lost four checks by moving to Biome.

- **Import path and name checks**: Biome 1.9 had no rules matching `import/no-unresolved` and `import/named`. Now `tsc`, which runs at build time, checks this instead
- **Hook call location check**: it was an error in ESLint, but I turned Biome's `useHookAtTopLevel` off at adoption
- **Folder naming rules**: ESLint's `check-file` had flagged 336 cases. Biome only has a file naming rule (`useFilenamingConvention`) and no folder naming rule
- **Unhandled Promise check**: knowing whether a function returns a Promise needs type information, but Biome 1's rules only looked at the code of a single file

## Type-aware rules in Biome 2

Biome 2 added `noFloatingPromises`, which catches unhandled Promises. Without the TypeScript compiler, Biome infers types itself to find out whether a called function returns a Promise. The Biome team says this rule catches about 85% of the cases typescript-eslint catches.

When I turned it on in my code, it found 22 cases. One of them called a confirm callback that returns a Promise without `await` and then closed the dialog right away.

It's still too early to just turn it on, though. The rule is in the Nursery group, meaning it's experimental and its behavior can change at any time. Turning it on also makes checks slower, since Biome scans project files and infers types. In my code, lint alone went from the 0.1-second range to the 0.2-second range.

And Biome isn't a type checker. It just gained lint rules that use type information, so `tsc` still handles type checking in both services.

## False diagnostics from project rules

Biome 2 also added project rules that look at the whole project beyond a single file. One of them, `noUnresolvedImports`, checks whether an imported name is actually exported. I turned it on to see whether it could bring back ESLint's `import/no-unresolved`.

It reported 553 errors, and none were real. This code passes build and tests without problems. So I concluded that on the current code, it's hard to bring back import checks with this rule.

Of the 553, 499 were names imported from Vitest, such as `describe`, `it`, and `expect`. 28 were React's `Fragment` and `Suspense`, 25 were Vite imports with `?url` or `?worker` attached, and the remaining one was a single package.

The React package exports through CommonJS `module.exports`, and my guess is that Biome can't find exports like that.

## Biome 2 migration

Both services still use Biome 1.9.4. To see what happens on Biome 2, I ran `biome migrate --write` on a copy of the code.

The command moves the config over for you. For example, `files.include` and `ignore` merge into a single `includes`, and patterns to exclude start with `!`. It also fixes rules whose names or groups changed.

The problem is import sorting. Biome 2 changed how it sorts imports, so it can't produce exactly the same order as 1.x. Checking after the migration, 322 files got diagnostics saying the import order differed, and formatting changed in 15 files. Upgrading takes one large commit that fixes these differences all at once.

If you're coming straight from ESLint or Prettier, there are `biome migrate eslint --write` and `biome migrate prettier --write`. The ESLint one only moves rules that Biome has an equivalent for, so as the official guide says, it's good to review the result once before using it.

## Features added over two years

Biome broadened its coverage a lot in two years. It started experimental support for Vue, Svelte, and Astro, and it also handles Markdown, SCSS, and YAML. It now has 816 lint rules.

Plugins arrived too, but you can't bring ESLint plugins over as they are. GritQL plugins can't access the code analysis information that Biome's built-in rules use, and JavaScript plugins are still a developer preview, so they can change even in patch releases.

## Wrap-up

In both services, Biome gathered scattered config into one file, and a full check stayed in the 0.2-second range even as files nearly doubled. In exchange, I lost ESLint checks such as import checks, hook call location, and folder naming rules. Biome 2's new rules fill some of that, but in my code they were still experimental or produced many false diagnostics.

If you're thinking about moving, don't look only at speed. I'd suggest first checking which of the rules you use now would go missing, and what diff you get when you actually run migrate. My record of comparing it directly with ESLint and Prettier at adoption is in [Could Biome replace ESLint and Prettier?](/241201).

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
