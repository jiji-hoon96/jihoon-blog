---
emoji: 🔧
title: 'BiomeはESLintとPrettierを置き換えられるのか？'
seoTitle: 'Biome vs ESLint vs Prettier: Rust製ツールの速度比較と移行'
date: '2024-12-01'
updatedAt: '2026-12-10'
categories: フロントエンド JavaScript
description: 'チームでESLintとPrettierの代わりとしてBiomeを検討した。同じプロジェクトでLintは0.79秒対16.32秒と大きく速かった。インストール手順、速い理由、導入前に確認したいプラグインと言語サポートの限界をまとめる。Biomeへの移行を考えている人向けの記録だ。'
keywords: "Biome vs ESLint, Biome vs Prettier, Biome移行, JavaScriptリンター比較, Rust製リンター, フロントエンド開発ツール"
locale: ja
translationOf: '241201'
sourceHash: e2a6489a312b1a3e1f811d571c9fdc7bbcfffe12cb59b71f3fafd7565aa5384d
---

筆者のチームはESLintとPrettierの代わりに使うツールとしてBiomeを検討し、導入を決めた。この記事は、Biomeがどんなツールなのか、同じプロジェクトでESLintやPrettierと比べてどれくらい速いのか、なぜ速いのかをまとめた記録だ。実際に測ってみると一番大きな差が出たのはLintで、Biomeは0.79秒、ESLintは16.32秒かかった。

きっかけはコードスタイルだった。チームメンバーがWebStorm、VSCodeのように別々のIDEを使っていたのでコードスタイルを揃えるのが難しく、IDEごとに設定ファイルを別々に管理する必要があった。フォーマットの違いのせいで、ロジックと関係のないコードレビューの指摘もよく出た。

そんな中、ESLintのフォーマットルールがDeprecatedになり、別の方法を探す必要が出てきた。PrettierとESLintを一緒に使うには二つのツールがぶつからないよう設定を追加しなければならず、@stylistic/eslint-plugin-tsはまだコミュニティの初期段階で、安定性を信頼しにくかった。それでBiomeに関心を持つようになった。

## Biomeとは

Biomeは、フォーマットとLintを一つのツールで行うWebプロジェクト向けのツールチェーンだ。JavaScript、TypeScript、JSX、CSS、JSON、GraphQLを扱う。ESLintとPrettierが分担していた仕事をバイナリ一つでこなそうというツールだ。

BiomeはRomeというツールから分かれて生まれた。Romeを作っていた会社が2023年に社員を全員解雇してリポジトリをアーカイブすると、主要なコントリビューターたちがプロジェクトをフォークし、2023年8月にBiomeとして再出発した。

最大の特徴はRustで作られている点だ。これが速度にどんな違いを生むのかは後で扱う。

## Biomeを選んだ理由

まず、ツールが一つだ。ESLintとPrettierを一緒に使うと、二つのツールのルールがぶつからないよう`eslint-config-prettier`のような設定を足す必要があった。Biomeは最初から一つのツールなので、そうした設定はいらない。

次に速度だ。公式ベンチマークによると、Prettierより約35倍、ESLintより約15倍速い。

![Biome公式サイトのフォーマット速度比較。Biome 0.41秒、Prettier 14.35秒](1.png)

最後に、移行が比較的簡単だ。BiomeはPrettierとフォーマット結果が97%一致すると公表していて、ESLintの主要ルールと、`eslint-plugin-react-hooks`、`eslint-plugin-jsx-a11y`のようなよく使うプラグインのルールも内蔵している。

## インストールと設定

設定は簡単だ。[公式ドキュメント](https://biomejs.dev/guides/getting-started/)に丁寧に書かれている。

まずBiomeをインストールする。

```bash
npm install --save-dev --save-exact @biomejs/biome
```

続いて設定ファイルを作る。

```bash
npx @biomejs/biome init
```

すると`biome.json`ができる。ここにチームのフォーマットとLintのルールを書く。

IDEの拡張機能もインストールする。VSCodeなら[VSCode Biome](https://marketplace.visualstudio.com/items?itemName=biomejs.biome)を、WebStormなら[WebStorm Biome](https://plugins.jetbrains.com/plugin/22761-biome)プラグインをインストールすればいい。

最後にVSCodeの`settings.json`に下の設定を入れると、保存するたびにフォーマットとLintが適用される。

```json
{
  "editor.defaultFormatter": "biomejs.biome",
  "editor.codeActionsOnSave": {
    "quickfix.biome": "explicit",
    "source.organizeImports.biome": "explicit"
  }
}
```

## 実際に比較した結果

速いと言われるだけではピンとこないので、同じプロジェクトでBiomeとESLint、Prettierを直接比較した。開発サーバーとビルドでは差が小さく、Lintで大きく開いた。下の画像はすべて左がBiome、右がESLintとPrettierだ。

### Vite開発サーバーの起動

![Biomeを使ったVite開発サーバーが506msで準備できた画面](biome1.png)  ![ESLintとPrettierを使ったVite開発サーバーが630msで準備できた画面](lint1.png)

Biomeは506ms、ESLintとPrettierは630msだった。Biomeのほうが約20%速かった。

### Viteビルド

![Biomeを使ったViteビルドが117.13秒かかった画面](biome2.png) ![ESLintとPrettierを使ったViteビルドが131.48秒かかった画面](lint2.png)

Biomeは117.13秒、ESLintとPrettierは131.48秒だった。Biomeのほうが約10%速かった。

### Lint

![BiomeのLintが0.79秒かかった画面](biome3.png) ![ESLintのLintが16.32秒かかった画面](lint3.png)

一番大きな差はLintで出た。Biomeは0.79秒、ESLintは16.32秒で、**Biomeが約20倍速かった**。

開発中に保存するたびに感じる差も大きいが、CIで数百ファイルを検査するときはこの差がさらに開く。

![頬杖をついてじっと考え込むパトリックのキャラクター](3.jpeg)

うーん…

## 速い理由

「Rustで作られているから速い」は正しいが、それだけでは説明が足りない。筆者もRustベースだから速いとだけ思っていたが、調べてみると理由がいくつかあった。

### Rustという言語

| ![同時接続数ごとの平均CPU使用率の比較。Node.jsは1コアの中にとどまり、Rustは複数のコアを使う](5.webp) | ![同じ条件での平均メモリ使用量の比較。Rustのほうがずっと少ない](6.webp) |
| --- | --- |

上の画像は、Node.jsとRustで作ったサーバーを同じ条件で比較したものだ。RustのほうがCPUコアを多く使い、メモリはずっと少なく使う。

Rustはガベージコレクタなしでメモリを管理する。そのため、プログラムの実行中に使っていないメモリを片付けるために止まる時間がない。

ESLintとPrettierはJavaScriptで作られていて、Node.jsの上で動く。V8エンジンがJavaScriptを最適化してくれるが、ガベージコレクションのコストを完全に避けることはできない。

### 一度だけのパース

Biomeはコードを一度だけ読んで構文木を作り、その木をフォーマットとLintの両方に使う。

ESLintとPrettierを一緒に使うと、ESLintがコードを読んで木を作り、Prettierが同じコードをもう一度読んで木をまた作る。同じファイルを二回パースしているわけだ。

### 複数スレッドでの処理

Biomeはファイルを複数のスレッドに分けて同時に処理する。作業を小さな単位に分けて、手の空いたスレッドが取っていくようにするので、CPUコアを均等に使う。

Node.jsは基本的に一つのスレッドで動く。Worker Threadsで複数のスレッドを使うことはできるが、スレッドを作って互いにメッセージをやり取りするコストが余計にかかる。

![同期処理と非同期処理を比較した図。同期はリクエストとレスポンスが交互に来て、非同期はリクエストを続けて送ったあとにレスポンスを受け取る](7.png)

### メモリを少なく使う構文木

![単項演算子 -1 と二項演算子 1 + 2 を演算子ノードと整数ノードで表した構文木の例](4.svg)

Biomeはコメントや空白までそのまま保持する構文木を使い、木のノードをメモリの一か所にまとめて置く。そのためメモリの使用量が少なく、木をより速くたどれる。

JavaScriptで作られたツールはノード一つひとつが別々のオブジェクトなのでメモリが散らばり、ガベージコレクタが片付けるものも増える。

## 導入前に確認すること

Biomeの速度と簡単な設定は確かに魅力的だ。ただ、すべてのプロジェクトに無条件で入れるのが正解だとは思わない。

Biomeがよく合うのは次のような場合だ。

- コードベースが大きく、ビルドとLintの速度が重要な場合
- CIでのコード検査時間を減らしたい場合
- ESLintとPrettierの設定が複雑で疲れている場合
- 新しいプロジェクトを始めるにあたって、ツールの設定をシンプルにしたい場合

筆者のチームも大きなプロジェクトを運用していてCIのLintに時間がかかっており、開発者たちが遅いLintを不便に感じていたので、Biomeを導入することにした。

**最大の限界はプラグインだ**。ESLintにはコミュニティのプラグインが数千個あるが、Biomeは内蔵のルールだけで動く。主要プラグインのルールがかなり入っているとはいえ、すべてのルールが移植されたわけではなく、この記事を書いた2024年12月の時点ではプラグインシステムも実験段階だった。`@next/eslint-plugin-next`のようにフレームワーク専用のルールがどうしても必要なプロジェクトなら、慎重に検討したほうがいい。

言語サポートも確認が必要だ。この記事を書いた時点で、BiomeはJavaScript、TypeScript、JSX、CSS、JSON、GraphQLはよくサポートしていたが、VueとSvelteのファイルは`<script>`部分だけを一部サポートしていた。HTML、YAML、Markdownはサポートしていなかった。

Romeがアーカイブされた件も覚えておく価値がある。そのとき既存のユーザーが不便を強いられたという話を聞いたが、ツールを選ぶときはそのプロジェクトが今後も維持されるかどうかも見るべきだ。

![npm trendsの1年間の週間ダウンロード数のグラフ。eslintとprettierに比べ、biomeは軸の底に張り付いている](8.png)

npm trendsを見ると、ESLintやPrettierと比べてまだ先は長い。それでも、これからもっと多くの人がBiomeを使うようになると見ている。

## おわりに

BiomeがESLintとPrettierを完全に置き換えられるかという問いへの筆者の答えは、「まだだが、十分に有力な代替手段」だ。

同じプロジェクトでLintが約20倍速く、設定はファイル一つで済む。ただ、プラグインが足りず、サポートしていない言語もあるので、プロジェクトによっては障害になりうる。いま使っているプラグインと言語をまず確認してから導入を決めることをおすすめする。

2年近くプロダクトで使ってみたあとの記録と、2026年時点で変わった点は[Biomeを2年間使った感想](/261115)にまとめた。
