---
emoji: ⏱️
title: "React가 MessageChannel을 쓰는 이유"
seoTitle: "React Scheduler는 왜 requestIdleCallback 대신 MessageChannel을 쓸까"
date: "2025-05-15"
updatedAt: "2026-12-10"
categories: 프론트엔드 React
description: "React Scheduler는 requestIdleCallback도 setTimeout도 아닌 MessageChannel로 다음 작업을 예약한다. 앞의 방식들을 버린 이유를 PR 기록으로 따라가고, setTimeout의 4ms 지연이 얼마나 큰지 직접 재 본다."
keywords: "requestIdleCallback, MessageChannel, React Scheduler, setTimeout 4ms, React 스케줄러 원리, shouldYieldToHost, requestAnimationFrame, React Fiber"
---

React 의 Scheduler 는 렌더링 작업을 짧게 나눠 실행하고, 다음 조각을 `MessageChannel` 로 예약한다. `requestIdleCallback` 은 React 가 원하는 만큼 자주 불리지 않았고, `setTimeout` 은 여러 번 이어 걸면 매번 4ms 넘게 쉬었기 때문이다. 이 글은 React 가 이 결론에 이르기까지 버린 방식들을 따라가고, 그 4ms 가 실제로 얼마나 큰지 직접 재 본다.

Fiber 를 공부하면 "브라우저가 한가할 때 조금씩 일한다"는 설명과 함께 `requestIdleCallback` 예제를 자주 본다. 그런데 정작 React 소스코드를 열면 `MessageChannel` 이 나온다. 필자도 여기서 헷갈려서 이유를 찾아보게 됐다.

## 버려진 예약 방식들

React 는 처음에 `requestIdleCallback` 을 실제로 썼다. 이 API 는 브라우저가 할 일이 없을 때 콜백을 불러 준다. 그 뒤 몇 번의 PR 을 거쳐 지금의 모양이 됐다.

1. 2017년 1월: 네이티브 `requestIdleCallback` 을 쓰고, 없는 브라우저에서는 `requestAnimationFrame` 과 `postMessage` 로 흉내 낸 대체 구현을 썼다([PR #8833](https://github.com/facebook/react/pull/8833)). Safari 는 [지금도 이 API 를 지원하지 않는다](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestIdleCallback#browser_compatibility).
2. 2018년 3월과 4월: 네이티브 API 가 있어도 대체 구현을 쓰도록 바꿨다([PR #12385](https://github.com/facebook/react/pull/12385), [PR #12648](https://github.com/facebook/react/pull/12648)). React 작업이 실행 기회를 얻지 못하고 계속 밀리는 문제가 있었기 때문이다.
3. 2018년 11월: 대체 구현이 `window` 로 보내던 메시지를 `MessageChannel` 로 옮겼다. `window` 로 보내면 페이지의 다른 메시지 핸들러까지 매 프레임 불렸기 때문이다([PR #14234](https://github.com/facebook/react/pull/14234)).
4. 2019년 7월부터 11월: 프레임 끝을 추측하던 방식을 버리고, 메시지 하나 안에서 5ms 일하고 양보하는 방식으로 바꿨다([PR #16214](https://github.com/facebook/react/pull/16214), [PR #17252](https://github.com/facebook/react/pull/17252)). 이때 `requestAnimationFrame` 도 완전히 빠졌다.

`requestIdleCallback` 에서 작업이 밀린 이유는 이 API 가 언제 불릴지를 브라우저가 정하기 때문이라고 필자는 본다. [W3C 명세](https://w3c.github.io/requestidlecallback/)는 프레임과 프레임 사이의 남는 시간을 그 예로 든다. 메인 스레드가 다른 일로 바쁘면 남는 시간이 줄고, React 작업도 그만큼 뒤로 밀린다.

Dan Abramov 는 React 가 이 API 를 그만 쓴 이유를 "it's not as aggressive as we need" 라고 [적었다](https://github.com/facebook/react/issues/11171#issuecomment-417349573). React 가 원하는 만큼 적극적으로 불리지 않았다는 뜻이다.

`requestAnimationFrame` 방식을 버린 이유는 PR #16214 에 있다. 이 방식은 화면이 다음에 언제 갱신될지 추측해서 그 전에 일을 멈춰야 했다. React 는 처음에 한 프레임을 33ms 로 잡고, 실제 프레임 간격이 더 짧으면 그만큼 줄였다. 줄이는 규칙만 있어서, 페이지가 열린 뒤 화면 주사율이 올라가는 것은 알아챘지만 내려가는 것은 알아채지 못했다.

5ms 마다 양보하는 방식은 프레임이 언제 끝나는지 추측하지 않는다. 그래서 주사율이 아주 높은 화면에서도 메인 스레드를 막지 않을 것이라고 PR 은 기대했다.

## MessageChannel

지금의 Scheduler 는 아래 코드로 다음 작업을 예약한다. React v19.3.0 의 [Scheduler.js](https://github.com/facebook/react/blob/v19.3.0/packages/scheduler/src/forks/Scheduler.js#L530-L561)에서 주석을 줄인 것이다.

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

분기는 셋이다. 첫 분기의 `setImmediate` 는 Node.js 와 옛 IE 에만 있으므로, 지금의 브라우저에서는 두 번째 분기의 `MessageChannel` 이 쓰인다. 주석에 이유가 그대로 적혀 있다. `setTimeout` 의 4ms 제한 때문에 `MessageChannel` 을 쓴다는 것이다.

Scheduler 가 작업을 나눠서 예약하는 목적은 메인 스레드를 브라우저에 돌려주는 것이다. 자바스크립트가 메인 스레드를 쥐고 있는 동안 브라우저는 클릭을 처리하지도, 화면을 그리지도 못한다. 그래서 잠깐 일하고, 브라우저에 차례를 넘기고, 다시 일한다.

얼마나 일하고 넘길지는 시간으로 정한다. React 는 Fiber 하나를 처리할 때마다 Scheduler 에 "이제 양보할까" 를 묻고, Scheduler 는 이번 작업을 시작한 뒤 5ms 가 지났으면 양보하라고 답한다([SchedulerFeatureFlags.js](https://github.com/facebook/react/blob/v19.3.0/packages/scheduler/src/SchedulerFeatureFlags.js#L11)의 `frameYieldMs`). 그렇다고 작업이 5ms 단위로 잘리지는 않는다. 컴포넌트 하나를 렌더링하는 데 20ms 가 걸리면 그 20ms 는 쪼개지지 않는다.

모든 렌더가 이렇게 중간에 양보하지는 않는다. 클릭에 대한 응답이나 보통의 `setState` 는 양보 없이 끝까지 렌더하고, Transition 처럼 급하지 않다고 표시한 렌더만 5ms 마다 양보한다([ReactFiberWorkLoop.js](https://github.com/facebook/react/blob/v19.3.0/packages/react-reconciler/src/ReactFiberWorkLoop.js#L1168)).

## setTimeout의 4ms 지연

다음 조각을 `setTimeout(fn, 0)` 으로 예약하면 안 되는 이유는 이렇다. [HTML 명세](https://html.spec.whatwg.org/multipage/timers-and-user-prompts.html#timer-initialisation-steps)는 `setTimeout` 안에서 다시 `setTimeout` 을 거는 일이 다섯 번을 넘으면, 그 뒤로는 지연을 최소 4ms 로 올린다. 실제로 Chrome 에서 재 보면 처음 여섯 번은 거의 바로 불리고, 일곱 번째부터 매번 4~5ms 가 붙었다. `MessageChannel` 메시지에는 이런 최소 지연이 없다.

4ms 는 작아 보이지만, 5ms 일하고 쉬는 루프에서는 쉬는 시간이 일하는 시간과 비슷해진다. 200ms 분량의 일을 5ms 조각 40개로 나누고, 다음 조각을 `MessageChannel` 과 `setTimeout(work, 0)` 으로 각각 예약해 봤다. 개발자 도구 콘솔에 붙여 넣으면 그대로 돈다.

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

비교를 위해 일을 쪼개지 않고 200ms 를 한 번에 하는 경우도 쟀다. 결과는 이렇다.

| 다음 조각 예약 | 끝날 때까지 | 그동안 그린 프레임 |
|---|---|---|
| `MessageChannel` | 약 200ms | 12~13 |
| `setTimeout(work, 0)` | 약 370ms | 21~22 |
| 쪼개지 않음 | 200ms | 0 |

일을 쪼개지 않으면 200ms 에 끝나지만, 그동안 화면이 한 번도 그려지지 않는다. 사용자가 보기에는 화면이 멈춘 것이다.

`setTimeout` 으로 쪼개면 화면은 계속 그려지지만, 조각마다 4~5ms 씩 쉬어서 같은 일이 거의 두 배 오래 걸린다. 그린 프레임이 더 많은 것은 일이 늦게 끝나 재는 시간이 길어졌기 때문이다.

`MessageChannel` 로 쪼개면 쪼개지 않았을 때와 같은 200ms 에 일을 끝내면서, 그동안 화면도 계속 그린다. React 가 원한 것이 바로 이 결과다.

## 마치며

React 에 필요했던 것은 브라우저가 한가해질 때까지 기다리는 API 가 아니라, 짧게 일하고 곧바로 다음 차례를 예약할 수 있는 API 였다. `requestIdleCallback` 은 충분히 자주 불리지 않았고, `requestAnimationFrame` 방식은 화면이 언제 갱신될지 추측해야 했고, `setTimeout` 은 조각마다 4ms 넘게 쉬게 만들었다. 그 조건을 모두 피한 것이 `MessageChannel` 이다.

Scheduler 가 나눠 실행하는 Fiber 가 어떻게 생겼고 React 가 그것을 어떻게 순회하는지는 [React Fiber 완전 정복](/250520)에서 다룬다. React 소스코드에서 `MessageChannel` 을 다시 만나면, 그 자리에 왜 그것이 있는지 한 번쯤 떠올려 보기를 바란다.

:::ref
- [repo] [React 16.0.0의 ReactDOMFrameScheduling.js](https://github.com/facebook/react/blob/v16.0.0/src/renderers/shared/ReactDOMFrameScheduling.js)
:::
