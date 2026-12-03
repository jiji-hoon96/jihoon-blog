---
emoji: '🛠️'
title: 'Chrome DevToolsシリーズ目次'
seoTitle: 'Chrome DevToolsパフォーマンス調査シリーズ目次、遅い画面の原因を探す9本'
date: '2026-11-19'
updatedAt: '2026-12-02'
categories: フロントエンド DevTools
description: 'Chrome DevToolsシリーズで、画面が遅いときに原因を探すNetwork、Performance、Lighthouse、Coverage、Applicationパネルを疑問ごとに紹介します。9本の目次と読む順序、公開画面の観察範囲と測定方法をまとめました。'
keywords: 'Chrome DevTools, DevTools 使い方, Networkパネル, Performanceパネル, Lighthouse, Coverage, Webパフォーマンス 計測, フロントエンド パフォーマンス改善'
locale: ja
translationOf: '261119'
sourceHash: 449eeb9b90b9bce798924cc7b49ee380ca50abedfb5e52e314dfb89f9bcd4f47
---

画面が遅いことは分かっていても、どこから原因を探せばよいか分からないフロントエンド開発者は、このシリーズでDevToolsのパフォーマンス関連パネルを疑問ごとに探せる。各記事では一つの疑問を設定し、答えを見つけるために使う機能を扱う。

私は会社で画面のパフォーマンスを調べるとき、毎日Networkパネルを開く。最初は、ElementsやSources、ConsoleからRecorderまで、すべてのパネルを一つずつ掘り下げる32本を計画していた。しかし、パフォーマンスの問題を抱えてDevToolsを開く場面は、たいてい同じ疑問から始まる。何をどれだけ受信しているのか、その時間がどこに使われたのか、メインスレッドが何で忙しかったのか、という疑問だ。そこで、これらの疑問に答えるパネルだけを残し、目次を9本に絞った。公式ドキュメントや専門資料をもとに説明し、実際のブラウザ画面のスクリーンショットも載せる。

## 疑問ごとに分けた9本

このシリーズの目次は、タブ名ではなく、読者がタブを開くときの疑問ごとに分けている。機能を列挙した記事は、最後の節で前の節を一つの判断につなげられず、機能カタログになってしまう。各記事では一つの疑問を設定し、その答えを見つけるために使う機能だけを集めた。

各記事は前の記事を読まなくても読める。残したパネルの中でも、パフォーマンスの疑問に答えない機能は外した。一つのパネルが一つの疑問で収まらない場合は、サブシリーズに分ける。

### Network

- **最初の画面では何をどれだけ受信するのか**: リクエスト一覧、フィルター、列、Size、Initiator。[Networkパネルで追った42 MB](/261120)
- **一つのリクエストにかかる時間は何に使われるのか**: Waterfall、Timingの各段階、Priority、Protocol、Connection ID
- **条件を変えて原因を絞り込む方法**: throttling、Request conditions、Overrides、Copy as、HAR

### Performance

- **記録する前に何を見るのか**: Local metrics、Field metrics、Environment settings
- **記録結果のトラックをどう読むのか**: 概要、Main flame chart、Network、Frames、Interactions、Layout shifts
- **遅い原因をどう絞り込むのか**: Summary、Bottom-up、Call tree、Event log、Insights

### Lighthouse

- **スコア以外に何を読むのか**: 3つのモード、throttlingの方式、結果

### Coverage

- **受信したコードのうち実際に実行されたのはどれだけか**: Coverage

### Application

- **戻る操作と次のページを速くする仕組み**: bfcache、Speculative loads、Frames

## 扱わないこと

- **デバッグ用のパネル**: Elements、Console、Sourcesは画面が正しく動かないときに開くパネルなので、このシリーズの疑問とは異なる
- **メモリとリアルタイム指標**: MemoryとPerformance monitorは、長時間開いたままの画面で起きる問題を扱う。このシリーズは最初の画面とインタラクションの速さを扱うので外した
- **Networkのリクエスト内容**: 詳細タブ、Cookie、preflight、WebSocket、EventStreamは、速さよりも動作を確認するときに使う
- **Performanceの詳細な記録**: Capture settings、Layers、Selector stats、Annotations、拡張APIはこのシリーズでは扱わない
- **その他のパネル**: Security、Issues、Recorder、Rendering、Layers、Animations、Device mode、Sensors、AI assistance、Media、WebAudio、WebAuthn、Autofill、CSS overview

このシリーズが終わったら、ネイティブ開発向けのモバイル編を別に書く。

## 観察範囲と実測方法

観察対象はトスバンクとトス証券の公開画面だ。ログインせず新しいプロファイルで開いて確認し、ログイン画面やアカウントデータはキャプチャしない。サービスがなぜそのように作られているのか、私には分からないので判断しない。パネルに表示される数値と、その数値が生じる仕組みを扱う。

実際のサービス画面はデプロイによって、同じ日でも変わる。そのためすべての数値に測定日とChromeのバージョンを記載し、一つの記事で使う数値とキャプチャは、一度に続けて測定したものだけにする。サービスのバンドルは圧縮されているため、読者が同じ過程をたどりにくい記事では、同じ構造を再現した小さなデモを作り、一緒に測定する。

## 読む順序

まずNetworkの3本を書く。Networkの読み方が分かると、PerformanceのNetworkトラックを読みやすい。その次にPerformanceの3本、Lighthouse、Coverage、Applicationの順で書く。LighthouseをPerformanceのあとに置くのは、Performanceの最初の記事でLocal metricsとField metricsの違いを扱うからだ。その違いが分かってはじめて、Lighthouseのスコアが実際のユーザーの値となぜ違うのかが読み取れる。

記事を公開するたびに、この目次にリンクを追加する。各記事で扱うパネルや機能を確認したい読者は、上の項目をたどればよい。

:::ref
- [docs] [Chrome for Developers、Chrome DevTools](https://developer.chrome.com/docs/devtools)
:::
