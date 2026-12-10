---
emoji: 🔎
title: 'Networkパネルで追った42 MB'
seoTitle: 'DevTools Networkパネル実践、InitiatorでToss Bankの42 MBを追う'
date: '2026-11-20'
updatedAt: '2026-12-10'
categories: フロントエンド パフォーマンス DevTools
description: 'Toss Bankのホームを開くと42MBをダウンロードする。Chrome DevToolsのNetworkパネルの下部サマリー行、Size、Initiatorをたどり、そのうち27MBがカード背景色の1ピクセルを読むために取得した元画像だと突き止めた。lazyがこのリクエストを止められなかった理由も扱う。'
keywords: 'Chrome DevTools Networkパネル, DevTools Networkタブの使い方, Initiator 非同期スタック, Disable cache 初回訪問, loading lazy 画像, canvas getImageData, 画像転送量の最適化'
locale: ja
translationOf: '261120'
sourceHash: e8cbafab8273946892d797f358448be2d3145df3ad8eb3fca8d3cd80eb5106f0
---
Toss Bankのホームを初めて開くと、ブラウザは42MBをダウンロードする。Webページ一つとしてはかなり多い量だ。この記事は、Chrome DevToolsのNetworkパネルだけを使って、この42MBがどこから来たのかをたどった記録だ。

結果から言うと、42MBのうち27MBはカードの背景色を決めるためにダウンロードした画像だった。カード画像の端の1ピクセルの色を読むために、元画像を丸ごとダウンロードしていた。このことは画像のサイズを見るだけでは分からず、NetworkパネルのInitiatorという項目を開いてみて初めて分かった。

筆者は会社でNetworkパネルを毎日使っているが、失敗したAPIを探すとき以外はあまりじっくり見ていなかった。そこで、ログインなしで誰でも開けるToss Bankのホーム（`www.tossbank.com`）で、最初から最後までたどってみることにした。Toss Bankがなぜこう作ったのかは分からないので、パネルに見えることだけを話す。

## 下部のサマリー行

Networkパネルを開いてページを再読み込みすると、パネルの一番下に、このページがダウンロードしたファイルの数とサイズが表示される。Toss Bankのホームは156ファイル、42MBだった。

画像だけを見たいときは、上のフィルタでImgを押す。すると一番下の行が画像だけを合計した値に変わる。画像は57個、40MBだった。

42MBのうち40MBが画像で、残りの2MBがHTML、JavaScript、フォントなどほかのファイルだ。だから、サイズの大きい画像から見ていく。

一番下の行にはサイズが二つ表示される。transferredは実際にネットワークでダウンロードしたサイズで、resourcesは展開したときのサイズだ。この記事では実際にダウンロードした量が知りたいので、transferredだけを見る。

Toss Bankのホームはよく変わるので、今開くと数字が少し違うかもしれない。この記事の数字は2026年11月20日に測ったものだ。

## Size列

ImgフィルタをオンにしたままSize列の見出しを押すと、大きいファイルから並ぶ。一番上には上部のバナーがあり、その下にフィードカードのサムネイル画像が集まっていた。

![Toss BankのホームのNetworkパネルでImgフィルタをオンにしてSizeで並べ替えた画面。一番上のバナーのInitiatorはParserで、その下のカードのサムネイルのInitiatorはScriptだ](1.png?w=720)

どちらも画面に描かれるサイズよりはるかに大きい元画像だった。上部のバナーは元画像が5120x2800だが、画面には1600x1000で描かれる。カードのサムネイルは元画像が3200x2160だが、画面には302x170で描かれる。Retinaディスプレイのようにピクセルを2倍で描く画面を基準にしても、カードは幅604pxあれば十分なのに、3200pxのものをダウンロードしていることになる。

ロゴのSVG一つが2MBなのも目についた。ファイルの中にPNGが2枚、base64で入っていたからだ。

ここまではよくある画像最適化の話だ。ところがInitiator列を見ると、カードのサムネイルは画面の`<img>`ではなく、JavaScriptがリクエストしたものだった。

## Initiator列

Initiator列は、このリクエストを誰が作ったのかを示す。バナーはParserだ。ブラウザがHTMLを読んでいる途中で`<img>`タグに出会い、リクエストしたという意味だ。

カードのサムネイルはScriptだ。JavaScriptが実行される途中でリクエストを送ったという意味だ。

画面に見えるカードは確かに`<img>`なのに、なぜScriptなのか。リクエストをクリックしてInitiatorタブを開くと、このリクエストがどのコードを経て出てきたのか、呼び出しの順序が表示される。

![同じリクエストのInitiatorタブ。リクエストを作った呼び出しの順序が、Image、setTimeout、await in fetchの三つのまとまりに分かれて表示される](2.png?w=720)

下から上に読むと、起きた順番になる。データを待っていた関数が続きを実行し（`await in fetch`）、状態を変えたあとにタイマーをセットする（`setTimeout`）。タイマーが動くと、関数`T`が画像にアドレスを入れる（`Image`）。一番上の行の`index-8989962b29fa3f03.js:1`をクリックすると、Sourcesパネルがそのコードを開いてくれる。

## 1ピクセルを読むために取得した元画像

関数`T`がしていることはこうだ。

1. `new Image()`でカードのサムネイルの元画像をダウンロードする
2. ダウンロードした画像を同じサイズのcanvasに描く
3. 右上の角の近くのピクセルを一つ読む
4. その色をカードの背景色として使う

サムネイルの端の色でカードの背景を塗ろうとするコードだ。ところが、ピクセル一つを読むために3200x2160の元画像を丸ごとダウンロードする。最初の画面でこうしてダウンロードしたサムネイルが24枚、27MBだった。画像40MBの3分の2だ。

![同じ元画像を二つの経路でリクエストする図。カードのimgは画面に近づくとリクエストし、スクリプトのnew Image()は24枚をまとめてリクエストしてcanvasに描いたあと、ピクセルを一つ読む](3.png?w=720)

問題はダウンロード量だけではない。3200x2160の画像を同じサイズのcanvasに描くと、計算上、メモリに約27MBの画像が一つできる。これをサムネイルごとに繰り返す。

## lazyが止められなかったリクエスト

カードの`<img>`には`loading="lazy"`が付いている。画面に近づくまで画像をダウンロードするなという意味だ。それでも最初の画面で24枚すべてをダウンロードした。

lazyはその`<img>`タグのリクエストだけを遅らせるからだ。同じアドレスをJavaScriptが別にリクエストすれば、lazyとは関係なくすぐにダウンロードする。

`<img>`の基準では、まだダウンロードする時ではないカードが12枚あった。[Chromeはlazy画像が画面の下1,250px以内に入ると先にダウンロードするが](https://web.dev/articles/browser-level-image-lazy-loading)、それよりさらに下にあるカードだ。スクリプトはこの12枚、17MBを先にダウンロードした。モバイルの画面ではカードが1行に1枚ずつ並び、より多くのカードが画面の外に押し出されるので、こうして先にダウンロードした量は24MBに増えた。

上部のバナーも、画面に見えない画像をダウンロードしていた。モバイルの画面ではデスクトップ用のバナー4枚10MBを、デスクトップではモバイル用のバナー4枚1.4MBをダウンロードした。`display: none`で隠しておいた`<img>`も、ブラウザはダウンロードするからだ。

## Disable cacheで測った数字

NetworkパネルのDisable cacheをオンにすると、キャッシュを使わずにページをダウンロードする。[Chromeのドキュメント](https://developer.chrome.com/docs/devtools/network/reference)がこの機能を「初回訪問者のエミュレート」と紹介しているので、初回訪問のパフォーマンスを測るときによくオンにする。Toss Bankのホームでオンにして測り直すと、42MBが52MBに増えた。

![Disable cacheをオンにすると、同じサムネイルがParserとScriptで2回ダウンロードされ、一番下の行の転送量が52MBに増える](4.png?w=720)

増えた10MBは、同じサムネイルを2回ダウンロードした分だ。キャッシュをオンにしておくと、スクリプトが先にダウンロードしたサムネイルを、後から来た`<img>`がそのまま再利用する。Disable cacheをオンにすると、その再利用まで止まるので、同じファイルをもう一度ダウンロードする。画面で同じファイル名がParserとScriptで2回出てくる行がそのケースだ。

ところが、初めて来る訪問者も同じページの中ではキャッシュを使う。キャッシュが空なだけで、キャッシュがないわけではないからだ。だから、同じファイルを2回リクエストするページなら、Disable cacheをオンにして測った値は実際の初回訪問より大きく出る。

こういうページで初回訪問を測るには、リクエスト一覧を右クリックしてClear browser cacheでキャッシュを空にしたあと、Disable cacheはオフのまま再読み込みする。こうして測ると、最初に開いたときと同じ42MBが出た。

## 同じ構造のデモ

Toss Bankのホームは変わり続けるので、同じ構造を[デモ](https://github.com/jiji-hoon96/blog-labs/tree/main/image-color-sampling)として作って測り直した。大きなカード画像を24枚置き、カードの背景色を決める方法だけを3通りに変えた。色を読むコードはToss Bankの`T`と同じやり方だ。

```js
async function sampleColor(src, x, y) {
  const img = await new Promise((ok) => {
    const i = new Image();
    i.crossOrigin = 'anonymous';
    i.onload = () => ok(i);
    i.onerror = () => ok(null);
    i.src = src;
  });
  if (!img) return null;
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const [r, g, b] = ctx.getImageData(img.width - x, y, 1, 1).data;
  return { r, g, b };
}
```

- **元画像から読む**: Toss Bankのように元画像で色を読む
- **サムネイルから読む**: 64x43の小さなサムネイルで色を読む
- **事前に計算した色**: 色を事前に計算してJSONで受け取る

ダウンロード量は、元画像から読むが16.8MB、サムネイルから読むが8.0MB、事前に計算した色が7.9MBだった。元画像から読むと画面から遠いカードまでダウンロードするので2倍になる。小さなサムネイルから読むと0.1MBしか増えない。Disable cacheをオンにすると、元画像から読むだけが24.7MBに増えた。

## まとめ

Toss Bankのホームがダウンロードする42MBのうち40MBが画像で、そのうち27MBはカード背景色の1ピクセルを読むためにスクリプトがダウンロードした元画像だった。このリクエストはJavaScriptが送ったものなので`loading="lazy"`が止められず、そのため画面から遠いカードまで最初の画面でダウンロードした。

これを見つけるのに使った機能はいくつもない。下部のサマリー行で全体の量を見て、Imgフィルタで画像だけを残し、Sizeで並べ替えて大きいものから見た。ここまでは、画像が大きいということしか分からなかった。なぜダウンロードするのかは、Initiatorを開いて初めて分かった。

皆さんのサービスでも、ImgフィルタをオンにしてSizeで並べ替えたあと、上のほうの画像のInitiatorがParserなのかScriptなのか、一度見てみてほしい。Scriptなら、そのリクエストには`loading="lazy"`も`srcset`も効かない。

:::ref
- [docs] [MDN, Allowing cross-origin use of images and canvas](https://developer.mozilla.org/en-US/docs/Web/HTML/How_to/CORS_enabled_image)
- [docs] [Chrome DevTools, Inspect network activity](https://developer.chrome.com/docs/devtools/network)
:::
