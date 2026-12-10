---
emoji: ⏱️
title: "React 为什么使用 MessageChannel"
seoTitle: "React Scheduler 为什么用 MessageChannel 而不是 requestIdleCallback"
date: "2025-05-15"
updatedAt: "2026-12-10"
categories: 前端 React
description: "React Scheduler 既不用 requestIdleCallback，也不用 setTimeout，而是用 MessageChannel 预约下一项工作。本文顺着 PR 记录看它放弃前几种方式的原因，并亲手测一测 setTimeout 的 4ms 延迟到底有多大。"
keywords: "requestIdleCallback, MessageChannel, React Scheduler, setTimeout 4ms, React 调度器原理, shouldYieldToHost, requestAnimationFrame, React Fiber"
locale: zh-CN
translationOf: '250515'
sourceHash: 805b21cff1079c21d7db2d6b9702cd78702a036484f2abf58097bd36898ee356
---

React 的 Scheduler 把渲染工作切成短小的片段执行，并用 `MessageChannel` 预约下一个片段。原因是 `requestIdleCallback` 被调用的频率达不到 React 想要的程度，而 `setTimeout` 连续串起来多次后，每次都会停 4ms 以上。本文跟着 React 走到这个结论之前放弃的几种方式，并亲手测一测这 4ms 实际有多大。

学习 Fiber 时，常会看到“浏览器空闲时一点一点地工作”这样的说明，配着 `requestIdleCallback` 的示例。可真打开 React 源码，出现的却是 `MessageChannel`。我也在这里犯了糊涂，于是去找了原因。

## 被放弃的预约方式

React 最初确实用过 `requestIdleCallback`。这个 API 会在浏览器无事可做时调用回调。之后经过几个 PR，才变成现在的样子。

1. 2017 年 1 月：使用原生的 `requestIdleCallback`，在没有它的浏览器里，使用用 `requestAnimationFrame` 和 `postMessage` 模拟的替代实现（[PR #8833](https://github.com/facebook/react/pull/8833)）。Safari [至今仍不支持这个 API](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestIdleCallback#browser_compatibility)。
2. 2018 年 3 月和 4 月：改为即使有原生 API 也使用替代实现（[PR #12385](https://github.com/facebook/react/pull/12385)、[PR #12648](https://github.com/facebook/react/pull/12648)）。因为存在 React 的工作得不到执行机会、一直被往后推的问题。
3. 2018 年 11 月：把替代实现发往 `window` 的消息改到 `MessageChannel`。因为发往 `window` 时，页面上其他的消息处理器也会每帧都被调用（[PR #14234](https://github.com/facebook/react/pull/14234)）。
4. 2019 年 7 月到 11 月：放弃了猜测帧何时结束的方式，改为在一条消息里工作 5ms 后让出（[PR #16214](https://github.com/facebook/react/pull/16214)、[PR #17252](https://github.com/facebook/react/pull/17252)）。`requestAnimationFrame` 也是这时被彻底去掉的。

我认为在 `requestIdleCallback` 下工作被往后推，是因为这个 API 何时被调用由浏览器决定。[W3C 规范](https://w3c.github.io/requestidlecallback/)以帧与帧之间的空闲时间为例。主线程忙于别的事时，空闲时间就会减少，React 的工作也会相应往后推。

Dan Abramov [写道](https://github.com/facebook/react/issues/11171#issuecomment-417349573)，React 不再使用这个 API 的原因是“it's not as aggressive as we need”。意思是它被调用得不如 React 想要的那样积极。

放弃 `requestAnimationFrame` 方式的原因在 PR #16214 里。这种方式必须猜测屏幕下一次何时刷新，并在那之前停下工作。React 一开始把一帧定为 33ms，如果实际帧间隔更短，就相应缩短。因为只有缩短的规则，页面打开后屏幕刷新率变高时它能察觉，变低时却察觉不到。

每 5ms 让出一次的方式不去猜测帧何时结束。所以 PR 期望即使在刷新率非常高的屏幕上，它也不会阻塞主线程。

## MessageChannel

现在的 Scheduler 用下面的代码预约下一项工作。这是从 React v19.3.0 的 [Scheduler.js](https://github.com/facebook/react/blob/v19.3.0/packages/scheduler/src/forks/Scheduler.js#L530-L561) 中删减注释后的版本。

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

分支有三个。第一个分支的 `setImmediate` 只存在于 Node.js 和旧版 IE 中，所以在现在的浏览器里用的是第二个分支的 `MessageChannel`。注释里直接写明了原因：因为 `setTimeout` 的 4ms 限制，所以使用 `MessageChannel`。

Scheduler 把工作拆开预约的目的，是把主线程还给浏览器。JavaScript 占着主线程时，浏览器既不能处理点击，也不能绘制画面。所以它工作一会儿，把轮次交给浏览器，然后再工作。

工作多久再交出去，由时间决定。React 每处理一个 Fiber，就问 Scheduler“现在该让出了吗”，Scheduler 在这次工作开始后过了 5ms 时回答该让出（[SchedulerFeatureFlags.js](https://github.com/facebook/react/blob/v19.3.0/packages/scheduler/src/SchedulerFeatureFlags.js#L11) 中的 `frameYieldMs`）。但这并不意味着工作会按 5ms 为单位切开。如果渲染一个组件要 20ms，这 20ms 不会被拆分。

并不是所有渲染都会这样中途让出。对点击的响应或普通的 `setState` 会一口气渲染到底，不会让出，只有像 Transition 这样标记为不紧急的渲染，才会每 5ms 让出一次（[ReactFiberWorkLoop.js](https://github.com/facebook/react/blob/v19.3.0/packages/react-reconciler/src/ReactFiberWorkLoop.js#L1168)）。

## setTimeout 的 4ms 延迟

不该用 `setTimeout(fn, 0)` 预约下一个片段的原因是这样的。[HTML 规范](https://html.spec.whatwg.org/multipage/timers-and-user-prompts.html#timer-initialisation-steps)规定，在 `setTimeout` 里再设 `setTimeout` 的嵌套超过五次后，之后的延迟会被提高到至少 4ms。实际在 Chrome 中测量，前六次几乎立即被调用，从第七次起每次都多出 4~5ms。`MessageChannel` 的消息没有这样的最小延迟。

4ms 看起来很小，但在工作 5ms 就休息的循环里，休息时间会和工作时间差不多长。我把 200ms 的工作切成 40 个 5ms 的片段，分别用 `MessageChannel` 和 `setTimeout(work, 0)` 预约下一个片段。粘贴到开发者工具的控制台就能直接运行。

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

为了对比，也测了不拆分、一次做完 200ms 的情况。结果如下。

| 下一个片段的预约方式 | 完成所需时间 | 期间绘制的帧数 |
|---|---|---|
| `MessageChannel` | 约 200ms | 12~13 |
| `setTimeout(work, 0)` | 约 370ms | 21~22 |
| 不拆分 | 200ms | 0 |

不拆分的话 200ms 就能做完，但这期间画面一次也没有绘制。在用户看来，就是画面卡住了。

用 `setTimeout` 拆分，画面会持续绘制，但每个片段都要停 4~5ms，同样的工作要花将近两倍的时间。绘制的帧更多，是因为工作结束得晚，测量的时间变长了。

用 `MessageChannel` 拆分，就能和不拆分时一样在 200ms 内完成工作，同时期间画面也持续绘制。这正是 React 想要的结果。

## 结语

React 需要的不是等到浏览器空闲的 API，而是能短暂工作后立刻预约下一轮的 API。`requestIdleCallback` 被调用得不够频繁，`requestAnimationFrame` 方式必须猜测屏幕何时刷新，`setTimeout` 则让每个片段都停 4ms 以上。避开所有这些条件的，就是 `MessageChannel`。

Scheduler 拆开执行的 Fiber 长什么样，React 又是如何遍历它的，在[彻底掌握 React Fiber](/250520) 里讲。下次在 React 源码里再遇到 `MessageChannel` 时，希望你能偶尔想起它为什么会在那里。

:::ref
- [repo] [React 16.0.0 的 ReactDOMFrameScheduling.js](https://github.com/facebook/react/blob/v16.0.0/src/renderers/shared/ReactDOMFrameScheduling.js)
:::
