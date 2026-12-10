---
emoji: ⏱️
title: "ReactがMessageChannelを使う理由"
seoTitle: "React SchedulerはなぜrequestIdleCallbackではなくMessageChannelを使うのか"
date: "2025-05-15"
updatedAt: "2026-12-10"
categories: フロントエンド React
description: "React SchedulerはrequestIdleCallbackでもsetTimeoutでもなく、MessageChannelで次の作業を予約する。それ以前の方式を捨てた理由をPRの記録でたどり、setTimeoutの4ms遅延がどれほど大きいかを実際に測ってみる。"
keywords: "requestIdleCallback, MessageChannel, React Scheduler, setTimeout 4ms, React スケジューラ 仕組み, shouldYieldToHost, requestAnimationFrame, React Fiber"
locale: ja
translationOf: '250515'
sourceHash: 805b21cff1079c21d7db2d6b9702cd78702a036484f2abf58097bd36898ee356
---

ReactのSchedulerはレンダリング作業を短く分けて実行し、次の断片を `MessageChannel` で予約する。`requestIdleCallback` はReactが望むほど頻繁に呼ばれず、`setTimeout` は何度も続けて設定すると毎回4ms以上休んでしまったからだ。この記事では、Reactがこの結論にたどり着くまでに捨てた方式を追い、その4msが実際にどれほど大きいかを測ってみる。

Fiberを勉強すると、「ブラウザが暇なときに少しずつ働く」という説明と一緒に `requestIdleCallback` の例をよく見かける。ところが、いざReactのソースコードを開くと `MessageChannel` が出てくる。筆者もここで混乱して、理由を調べることになった。

## 捨てられた予約方式

Reactは最初、実際に `requestIdleCallback` を使っていた。このAPIは、ブラウザにやることがないときにコールバックを呼んでくれる。その後いくつかのPRを経て、今の形になった。

1. 2017年1月: ネイティブの `requestIdleCallback` を使い、ないブラウザでは `requestAnimationFrame` と `postMessage` で真似た代替実装を使った（[PR #8833](https://github.com/facebook/react/pull/8833)）。Safariは[今もこのAPIをサポートしていない](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestIdleCallback#browser_compatibility)。
2. 2018年3月と4月: ネイティブAPIがあっても代替実装を使うように変えた（[PR #12385](https://github.com/facebook/react/pull/12385)、[PR #12648](https://github.com/facebook/react/pull/12648)）。Reactの作業が実行の機会を得られず、後回しにされ続ける問題があったからだ。
3. 2018年11月: 代替実装が `window` に送っていたメッセージを `MessageChannel` に移した。`window` に送ると、ページの他のメッセージハンドラまで毎フレーム呼ばれていたからだ（[PR #14234](https://github.com/facebook/react/pull/14234)）。
4. 2019年7月から11月: フレームの終わりを推測する方式をやめ、メッセージ一つの中で5ms働いてから譲る方式に変えた（[PR #16214](https://github.com/facebook/react/pull/16214)、[PR #17252](https://github.com/facebook/react/pull/17252)）。このとき `requestAnimationFrame` も完全に外れた。

`requestIdleCallback` で作業が後回しにされた理由は、このAPIがいつ呼ばれるかをブラウザが決めるからだと筆者は見ている。[W3Cの仕様](https://w3c.github.io/requestidlecallback/)は、フレームとフレームの間の空き時間をその例として挙げている。メインスレッドが他の仕事で忙しいと空き時間が減り、Reactの作業もその分後ろにずれる。

Dan Abramovは、ReactがこのAPIを使うのをやめた理由を「it's not as aggressive as we need」と[書いている](https://github.com/facebook/react/issues/11171#issuecomment-417349573)。Reactが望むほど積極的には呼ばれなかったという意味だ。

`requestAnimationFrame` 方式を捨てた理由はPR #16214にある。この方式は、画面が次にいつ更新されるかを推測して、その前に作業を止めなければならなかった。Reactは最初に1フレームを33msと見なし、実際のフレーム間隔がそれより短ければその分縮めた。縮めるルールしかなかったので、ページが開いた後に画面のリフレッシュレートが上がることには気づけても、下がることには気づけなかった。

5msごとに譲る方式は、フレームがいつ終わるかを推測しない。そのため、リフレッシュレートが非常に高い画面でもメインスレッドをブロックしないだろうとPRは期待していた。

## MessageChannel

今のSchedulerは、下のコードで次の作業を予約する。React v19.3.0の[Scheduler.js](https://github.com/facebook/react/blob/v19.3.0/packages/scheduler/src/forks/Scheduler.js#L530-L561)から、コメントを減らしたものだ。

```js
let schedulePerformWorkUntilDeadline;
if (typeof localSetImmediate === 'function') {
  // Node.js and old IE.
  schedulePerformWorkUntilDeadline = () => {
    localSetImmediate(performWorkUntilDeadline);
  };
} else if (typeof MessageChannel !== 'undefined') {
  // DOM and Worker environments.
  // We prefer MessageChannel because of the 4ms setTimeout clamping.
  const channel = new MessageChannel();
  const port = channel.port2;
  channel.port1.onmessage = performWorkUntilDeadline;
  schedulePerformWorkUntilDeadline = () => {
    port.postMessage(null);
  };
} else {
  // We should only fallback here in non-browser environments.
  schedulePerformWorkUntilDeadline = () => {
    localSetTimeout(performWorkUntilDeadline, 0);
  };
}
```

分岐は三つある。最初の分岐の `setImmediate` はNode.jsと古いIEにしかないので、今のブラウザでは二つ目の分岐の `MessageChannel` が使われる。コメントに理由がそのまま書いてある。`setTimeout` の4ms制限のために `MessageChannel` を使う、ということだ。

Schedulerが作業を分けて予約する目的は、メインスレッドをブラウザに返すことだ。JavaScriptがメインスレッドを握っている間、ブラウザはクリックを処理することも、画面を描くこともできない。だから少し働いて、ブラウザに順番を渡し、また働く。

どれだけ働いてから渡すかは、時間で決める。ReactはFiberを一つ処理するたびにSchedulerに「そろそろ譲ろうか」と尋ね、Schedulerは今回の作業を始めてから5msが過ぎていれば譲れと答える（[SchedulerFeatureFlags.js](https://github.com/facebook/react/blob/v19.3.0/packages/scheduler/src/SchedulerFeatureFlags.js#L11)の `frameYieldMs`）。だからといって、作業が5ms単位で切られるわけではない。コンポーネント一つのレンダリングに20msかかれば、その20msは分割されない。

すべてのレンダーがこうして途中で譲るわけではない。クリックへの応答や普通の `setState` は譲らずに最後までレンダーし、Transitionのように急がないと印を付けたレンダーだけが5msごとに譲る（[ReactFiberWorkLoop.js](https://github.com/facebook/react/blob/v19.3.0/packages/react-reconciler/src/ReactFiberWorkLoop.js#L1168)）。

## setTimeoutの4ms遅延

次の断片を `setTimeout(fn, 0)` で予約してはいけない理由はこうだ。[HTMLの仕様](https://html.spec.whatwg.org/multipage/timers-and-user-prompts.html#timer-initialisation-steps)では、`setTimeout` の中でまた `setTimeout` を設定することが5回を超えると、それ以降は遅延を最低4msに引き上げる。実際にChromeで測ってみると、最初の6回はほぼすぐに呼ばれ、7回目から毎回4〜5msが加わった。`MessageChannel` のメッセージには、このような最低遅延がない。

4msは小さく見えるが、5ms働いて休むループでは、休む時間が働く時間とほぼ同じになる。200ms分の作業を5msの断片40個に分け、次の断片を `MessageChannel` と `setTimeout(work, 0)` でそれぞれ予約してみた。開発者ツールのコンソールに貼り付ければ、そのまま動く。

```js
function busy(ms) { const s = performance.now(); while (performance.now() - s < ms) {} }
const ch = new MessageChannel();
let done = 0, frames = 0;
const raf = () => { frames++; if (done < 200) requestAnimationFrame(raf); };
const start = performance.now();
const work = () => {
  busy(5); done += 5;
  if (done < 200) schedule();
  else console.log(Math.round(performance.now() - start), 'ms,', frames, 'frames');
};
ch.port1.onmessage = work;
const schedule = () => ch.port2.postMessage(null); // setTimeout(work, 0) 로 바꿔 비교
requestAnimationFrame(raf);
schedule();
```

比較のために、作業を分けずに200msを一度にやる場合も測った。結果はこうだ。

| 次の断片の予約 | 終わるまで | その間に描いたフレーム |
|---|---|---|
| `MessageChannel` | 約200ms | 12〜13 |
| `setTimeout(work, 0)` | 約370ms | 21〜22 |
| 分けない | 200ms | 0 |

作業を分けなければ200msで終わるが、その間画面は一度も描かれない。ユーザーから見れば、画面が止まったということだ。

`setTimeout` で分けると画面は描かれ続けるが、断片ごとに4〜5msずつ休むので、同じ作業にほぼ2倍の時間がかかる。描いたフレームが多いのは、作業が遅く終わって測る時間が長くなったからだ。

`MessageChannel` で分けると、分けなかったときと同じ200msで作業を終えながら、その間も画面を描き続ける。Reactが望んだのはまさにこの結果だ。

## おわりに

Reactに必要だったのは、ブラウザが暇になるまで待つAPIではなく、短く働いてすぐに次の順番を予約できるAPIだった。`requestIdleCallback` は十分に頻繁には呼ばれず、`requestAnimationFrame` 方式は画面がいつ更新されるかを推測しなければならず、`setTimeout` は断片ごとに4ms以上休ませた。そのすべての条件を避けたのが `MessageChannel` だ。

Schedulerが分けて実行するFiberがどんな形をしていて、Reactがそれをどう巡回するのかは[React Fiber完全攻略](/250520)で扱う。Reactのソースコードで `MessageChannel` にまた出会ったら、なぜそこにそれがあるのかを一度くらい思い出してもらえたらうれしい。

:::ref
- [repo] [React 16.0.0のReactDOMFrameScheduling.js](https://github.com/facebook/react/blob/v16.0.0/src/renderers/shared/ReactDOMFrameScheduling.js)
:::
