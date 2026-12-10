---
emoji: '🧭'
title: 'Biomeを2年間使った感想'
seoTitle: 'BiomeとESLintを2年間使った感想'
date: '2026-11-15'
updatedAt: '2026-12-10'
categories: フロントエンド JavaScript
description: '会社のサービス2つでBiomeを約2年使った。設定は1ファイルにまとまり全体検査は0.2秒台だったが、ESLintの検査をいくつか失った。Biome 2の新ルールを有効にした結果と、移行で出た大きなdiffも実測をもとにまとめる。'
keywords: 'Biome, ESLint, Prettier, Biome 2, Biome 移行, フロントエンド, 静的解析'
locale: ja
translationOf: '261115'
sourceHash: 111ad360e0c6a821f10c8f4c16d8adace35d6c06e1c7be337e1802c208431899
---

筆者は会社のフロントエンドサービス2つに、2024年11月と2025年1月に Biome 1.9.4 を導入し、2年近く使ってきた。この記事は、その間に得たものと失ったもの、そして Biome 2 に上げてみて出た結果をまとめた記録だ。

結果から言うと、Biome は散らばっていた設定を1つのファイルにまとめ、全体検査はファイルが2倍近くに増えても0.2秒台だった。その代わり、ESLint でしていた検査をいくつか失った。そして Biome 2 に上げるには、322個のファイルの import 順を一度に変えるコミットが必要になる。

## 1つのファイルにまとまった設定

移行前は、設定があちこちに散らばっていた。ESLint の設定は `.eslintrc.js` と `package.json` の `eslintConfig` の2か所にあったが、ESLint 8 は同じフォルダでは設定ファイルを1つしか読まない。

`package.json` 側には airbnb の設定を継承すると書かれていたが、airbnb の設定はインストールすらされていなかった。適用されていないルールが、適用されているかのように書かれていたわけだ。

Prettier のオプションも `.prettierrc` と ESLint の `prettier/prettier` ルールに分かれていて、import の並べ替えは ESLint の設定に別にあった。

Biome は lint、フォーマット、import の並べ替えを `biome.json` 1つで決める。設定が1ファイルにあるので、書かれたルールと実際に適用されるルールがずれることが減った。lint とフォーマット関連の開発依存も、2つのサービスでそれぞれ12個と10個だったものが1つになった。

今はエディタで保存するときとコミット直前に Biome がコードを直しながら検査し、CI ではファイルを直さず判定だけする `biome ci` で通過するかどうかを決めている。

## 検査速度

導入直前のコードで測ると、ESLint は全体検査に10秒余りかかり、Biome は lint、フォーマット、import の並べ替えを全部やっても0.2秒だった。ただし、両者が検査したルールがまったく同じではない。

ESLint が遅かった理由の半分は Prettier だった。Prettier を ESLint のルールとして動かしていたため、ファイルごとにもう一度パースしていたからだ。このルールを切ると5秒台に縮んだ。

ESLint もキャッシュが温まった後は1秒以内まで速くなる。しかし Biome はキャッシュなしでも0.2秒なので、キャッシュを別に管理せず毎回全体を検査してもいい。筆者にとっては、これが実務で一番大きな利点だった。

2年の間に同じサービスのファイルは751個から1,457個へと2倍近くに増えた。それでも全体検査は Biome 1.9.4 でも 2.6.8 でも0.2秒台のままだった。

## ESLint から抜けた検査

Biome に移ったことで失った検査が4つある。

- **import のパスと名前の検査**: `import/no-unresolved` と `import/named` に当たるルールが Biome 1.9 にはなかった。今はビルド時に走る `tsc` が代わりに確認している
- **フックの呼び出し位置の検査**: ESLint ではエラーだったが、Biome の `useHookAtTopLevel` は導入時にオフにしておいた
- **フォルダ名のルール**: ESLint の `check-file` では336件が引っかかっていた。Biome にはファイル名のルール(`useFilenamingConvention`)だけがあり、フォルダ名のルールはない
- **処理されていない Promise の検査**: 関数が Promise を返すかどうかを知るには型情報が必要だが、Biome 1 のルールは1ファイルのコードしか見ていなかった

## Biome 2 の型情報ルール

Biome 2 は処理されていない Promise を検出する `noFloatingPromises` を追加した。TypeScript コンパイラなしで Biome が自分で型を推論し、呼び出した関数が Promise を返すかどうかを突き止める。Biome チームは、このルールが typescript-eslint が検出するケースの約85%を検出すると説明している。

筆者のコードで有効にすると22件が出た。そのうちの1つは、Promise を返す確認コールバックを `await` せずに呼び、すぐにダイアログを閉じるコードだった。

ただ、まだすぐに有効にするのは早い。このルールは Nursery グループ、つまり実験段階なので、動作がいつでも変わりうる。有効にすると Biome がプロジェクトのファイルを走査して型を推論するため、検査時間も延びる。筆者のコードでは lint だけを走らせたときに0.1秒台だったものが0.2秒台になった。

そして Biome は型チェッカーではない。型情報を使う lint ルールができただけなので、2つのサービスの型チェックは今も `tsc` が担っている。

## project ルールの誤った診断

Biome 2 には、1ファイルを超えてプロジェクト全体を見る project ルールもできた。その中の `noUnresolvedImports` は、import した名前が実際に export されているかを確認する。ESLint の `import/no-unresolved` を復活させられるかと思って有効にしてみた。

エラーが553件出たが、すべて実際のエラーではなかった。このコードはビルドとテストを問題なく通る。そのため、今のコードではこのルールで import の検査を復活させるのは難しいと判断した。

553件のうち499件は、Vitest から読み込んだ `describe`、`it`、`expect` のような名前だった。28件は React の `Fragment`、`Suspense` で、25件は Vite の `?url`、`?worker` を付けた import で、残りの1件はあるパッケージ1つだった。

React パッケージは CommonJS の `module.exports` で export しているが、筆者は Biome がこうした export を見つけられないのだと推測している。

## Biome 2 への移行

2つのサービスはまだ Biome 1.9.4 を使っている。Biome 2 に上げるとどうなるかを見るため、コードのコピーで `biome migrate --write` を走らせてみた。

設定はこのコマンドが自動で移してくれる。たとえば `files.include` と `ignore` は `includes` 1つにまとめられ、除外するパターンは `!` で始まる。名前やグループが変わったルールも一緒に直してくれる。

問題は import の並べ替えだ。Biome 2 は import を並べ替える方式が変わったため、1.x とまったく同じ順序を作れない。移行後に検査すると、322個のファイルで import の順序が違うという診断が出て、15個のファイルでフォーマットが変わった。上げるには、この差を一度に直す大きなコミットが必要になる。

ESLint や Prettier から直接移ってくる場合は、`biome migrate eslint --write` と `biome migrate prettier --write` がある。ESLint 側は Biome に同じルールがあるものだけを移すので、公式の案内どおり結果を一度確認してから使うのがよい。

## 2年間で増えた機能

Biome はこの2年で対応範囲を大きく広げた。Vue、Svelte、Astro を実験段階でサポートし始め、Markdown、SCSS、YAML も扱う。lint ルールは816個になった。

プラグインもできたが、ESLint のプラグインをそのまま持ってくることはできない。GritQL プラグインは Biome の組み込みルールが使うコード解析情報にアクセスできず、JavaScript プラグインはまだ developer preview なので、パッチリリースでも変わる可能性がある。

## まとめ

2つのサービスで、Biome は散らばっていた設定を1つのファイルにまとめ、ファイルが2倍近くに増えても全体検査は0.2秒台だった。その代わり、import の検査、フックの呼び出し位置、フォルダ名のルールといった ESLint の検査を失った。Biome 2 の新しいルールがその一部を埋めるが、筆者のコードではまだ実験段階だったり、誤った診断が多かったりした。

移行を迷っているなら、速度だけを見ずに、今使っているルールのうち何が抜けるのかと、実際に migrate を走らせたときの diff をまず確認してみることを勧める。導入時に ESLint、Prettier と直接比較した記録は [BiomeはESLintとPrettierを置き換えられるか？](/241201) にある。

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
