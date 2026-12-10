---
emoji: ⏱️
title: "Why React Uses MessageChannel"
seoTitle: "Why React Uses MessageChannel Instead of requestIdleCallback"
date: "2025-05-15"
updatedAt: "2026-12-10"
categories: frontend React
description: "React Scheduler schedules work with MessageChannel, not requestIdleCallback or setTimeout. The PRs that dropped the others, and a timing of the 4ms delay."
keywords: "requestIdleCallback, MessageChannel, React Scheduler, setTimeout 4ms clamping, how React Scheduler works, shouldYieldToHost, requestAnimationFrame, React Fiber"
locale: en
translationOf: '250515'
sourceHash: 805b21cff1079c21d7db2d6b9702cd78702a036484f2abf58097bd36898ee356
---

React's Scheduler runs rendering work in short pieces and schedules the next piece with `MessageChannel`. That's because `requestIdleCallback` wasn't called as often as React wanted, and `setTimeout`, when chained many times, paused for more than 4ms every time. This post follows the approaches React threw away on the way to that conclusion, and measures how big that 4ms actually is.

When you study Fiber, you often see `requestIdleCallback` examples along with the explanation that "React works a little at a time when the browser is idle." But when you actually open the React source code, you find `MessageChannel`. I got confused at this point too, and that's why I went looking for the reason.

## Discarded scheduling approaches

At first, React actually used `requestIdleCallback`. This API calls your callback when the browser has nothing to do. After that, it went through several PRs to reach its current shape.

1. January 2017: React used the native `requestIdleCallback`, and in browsers without it, a fallback that imitated it with `requestAnimationFrame` and `postMessage` ([PR #8833](https://github.com/facebook/react/pull/8833)). Safari [still doesn't support this API](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestIdleCallback#browser_compatibility).
2. March and April 2018: React switched to using the fallback even when the native API existed ([PR #12385](https://github.com/facebook/react/pull/12385), [PR #12648](https://github.com/facebook/react/pull/12648)). There was a problem where React's work didn't get a chance to run and kept getting pushed back.
3. November 2018: The messages the fallback sent to `window` were moved to `MessageChannel`. Sending to `window` meant the page's other message handlers were called every frame too ([PR #14234](https://github.com/facebook/react/pull/14234)).
4. July to November 2019: React dropped the approach of guessing where the frame ends, and switched to working for 5ms inside a single message and then yielding ([PR #16214](https://github.com/facebook/react/pull/16214), [PR #17252](https://github.com/facebook/react/pull/17252)). This is when `requestAnimationFrame` was removed completely, too.

I think the reason work got pushed back with `requestIdleCallback` is that the browser decides when this API gets called. The [W3C spec](https://w3c.github.io/requestidlecallback/) gives the spare time between frames as an example. When the main thread is busy with other work, the spare time shrinks, and React's work gets pushed back by that much.

Dan Abramov [wrote](https://github.com/facebook/react/issues/11171#issuecomment-417349573) that React stopped using this API because "it's not as aggressive as we need." It means the API wasn't called as aggressively as React wanted.

The reason for dropping the `requestAnimationFrame` approach is in PR #16214. This approach had to guess when the screen would next update and stop working before then. React started by assuming a frame was 33ms, and shortened it if the actual frame interval was shorter. Because it only had a rule for shortening, it noticed when the screen's refresh rate went up after the page opened, but not when it went down.

The approach of yielding every 5ms doesn't guess when a frame ends. So the PR expected it not to block the main thread even on screens with very high refresh rates.

## MessageChannel

Today's Scheduler schedules its next work with the code below. It is from React v19.3.0's [Scheduler.js](https://github.com/facebook/react/blob/v19.3.0/packages/scheduler/src/forks/Scheduler.js#L530-L561), with the comments trimmed.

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

There are three branches. `setImmediate` in the first branch exists only in Node.js and old IE, so in today's browsers the second branch, `MessageChannel`, is used. The comment states the reason directly: because of the 4ms limit on `setTimeout`, it uses `MessageChannel`.

The purpose of the Scheduler splitting work into pieces and scheduling them is to give the main thread back to the browser. While JavaScript holds the main thread, the browser can neither handle clicks nor paint the screen. So it works for a moment, hands the turn to the browser, and works again.

How long to work before handing over is decided by time. Every time React processes one Fiber, it asks the Scheduler "should I yield now?", and the Scheduler answers yes if 5ms have passed since this task started (`frameYieldMs` in [SchedulerFeatureFlags.js](https://github.com/facebook/react/blob/v19.3.0/packages/scheduler/src/SchedulerFeatureFlags.js#L11)). That doesn't mean work is cut into 5ms units. If rendering one component takes 20ms, those 20ms aren't split.

Not every render yields midway like this. A response to a click or an ordinary `setState` renders to the end without yielding, and only renders marked as not urgent, like a Transition, yield every 5ms ([ReactFiberWorkLoop.js](https://github.com/facebook/react/blob/v19.3.0/packages/react-reconciler/src/ReactFiberWorkLoop.js#L1168)).

## The 4ms delay of setTimeout

Here's why you shouldn't schedule the next piece with `setTimeout(fn, 0)`. The [HTML spec](https://html.spec.whatwg.org/multipage/timers-and-user-prompts.html#timer-initialisation-steps) says that once a `setTimeout` set inside another `setTimeout` is nested more than five levels deep, the delay from then on is raised to at least 4ms. When I actually measured in Chrome, the first six calls ran almost immediately, and from the seventh on, 4~5ms was added each time. `MessageChannel` messages have no such minimum delay.

4ms looks small, but in a loop that works for 5ms and then rests, the resting time becomes about as long as the working time. I split 200ms of work into 40 pieces of 5ms and scheduled the next piece with `MessageChannel` and with `setTimeout(work, 0)`, respectively. If you paste it into the DevTools console, it runs as is.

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

For comparison, I also measured doing the 200ms all at once without splitting. Here are the results.

| Scheduling the next piece | Time to finish | Frames painted meanwhile |
|---|---|---|
| `MessageChannel` | About 200ms | 12~13 |
| `setTimeout(work, 0)` | About 370ms | 21~22 |
| Not split | 200ms | 0 |

Without splitting, it finishes in 200ms, but the screen isn't painted even once in that time. To the user, the screen has frozen.

If you split with `setTimeout`, the screen keeps being painted, but it rests 4~5ms per piece, so the same work takes almost twice as long. More frames were painted because the work finished late and the measured time got longer.

If you split with `MessageChannel`, the work finishes in the same 200ms as without splitting, while the screen keeps being painted in the meantime. This is exactly the result React wanted.

## Wrapping up

What React needed was not an API that waits until the browser is idle, but one that lets it work briefly and immediately schedule its next turn. `requestIdleCallback` wasn't called often enough, the `requestAnimationFrame` approach had to guess when the screen would update, and `setTimeout` made it rest more than 4ms per piece. `MessageChannel` is what avoided all of those conditions.

What the Fibers that the Scheduler runs in pieces look like, and how React walks through them, is covered in [Mastering React Fiber](/250520). The next time you come across `MessageChannel` in the React source code, I hope you'll remember, just once, why it is there.

:::ref
- [repo] [ReactDOMFrameScheduling.js in React 16.0.0](https://github.com/facebook/react/blob/v16.0.0/src/renderers/shared/ReactDOMFrameScheduling.js)
:::
