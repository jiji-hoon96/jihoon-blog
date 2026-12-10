---
emoji: ⚛️
title: '彻底掌握 React Fiber'
seoTitle: '彻底掌握 React Fiber: 架构与并发渲染原理分析'
date: '2025-05-20'
updatedAt: '2026-12-10'
categories: 前端 React
description: "整理 React Fiber 为什么会出现，以及 Fiber 节点长什么样，才能让渲染停下来再接着进行。从交替使用两棵树的方式、Lane 优先级，到 Render 与 Commit 两个阶段，都跟着 React 源码一步步看下去，适合准备前端面试或想读懂 React 内部的读者。"
keywords: "React Fiber, React Fiber 架构, Stack Reconciler, Concurrent Mode, React 18 并发, useTransition, useDeferredValue, Suspense, React 渲染原理, React 源码分析, Virtual DOM, Reconciliation, Lane 优先级, 前端面试"
locale: zh-CN
translationOf: '250520'
sourceHash: 9a6857635a923c99cb623b6747ab4619fa8e1e0566aef7c76765ba9bada82f0c
---

最近才接触 React 的开发者，大多至少听过一次“Fiber”这个词。它是面试里常考的主题，所以“把工作拆成单元来处理”这种说法可能并不陌生。但 Fiber 为什么被引入、在它之前 React 是怎么工作的、Fiber 又是怎么设计的，很多人其实并不清楚。

本文跟着 React 源码，把这三件事整理了一遍。用一句话说，Fiber 是这样一种结构：把原本用递归做的渲染改成循环，并把做到哪一步记在一个叫 Fiber 节点的对象里，从而让渲染可以停下来再接着进行。

笔者一开始也只把 Fiber 当成面试常见题，以为那一句定义就是全部。直到去看了源码，才明白 Fiber 是驱动整个 React 渲染的结构。

## Fiber 之前的 Stack Reconciler

到 React 15 为止，渲染由 Stack Reconciler 负责。正如名字所示，它用递归调用从上到下遍历组件树，所以一旦开始渲染，就必须处理到树的末尾才能停下。

因此它有这些局限。

- **渲染中无法中断**: 必须一次处理完整棵树，在复杂的页面上，这段时间里浏览器什么别的事都做不了
- **没有优先级**: 不管是按钮点击还是后台数据更新，所有更新都一视同仁地处理
- **难以应对动画**: 画面要流畅地动起来，工作就得在一帧之内完成，而递归渲染无法保证这一点
- **出错时整个应用停止**: 树中任何地方出错，整个应用都会停下来

React 团队开始构思一种新的执行方式：能把工作拆开、排出优先级，必要时还能停下来再接着做。由此诞生的就是 Fiber。设计的起点是 Andrew Clark 写的 [react-fiber-architecture](https://github.com/acdlite/react-fiber-architecture) 文档。（他似乎在写完这份文档后不久就加入了 React 团队。）

## Stack 与 Fiber 的区别

Stack 方式一遇到子组件，就立刻通过递归调用进去。

```jsx
function renderComponent(component) {
  const element = component.render();
  element.props.children.forEach(child => renderComponent(child)); // 재귀 호출
}
```

递归调用会堆在 JavaScript 的调用栈上。树越深，调用栈就越深，在这些调用全部结束之前，浏览器的主线程什么别的事都做不了。渲染一深页面就卡住，原因就在这里。下面的视频里可以看到这种情况。

<video width="640" height="480" controls>
  <source src="/content/250520/stack.mov" type="video/mp4">
</video>

Fiber 把递归改成了循环。原来交给调用栈记住的“现在做到哪里了”，被记在一个叫 Fiber 节点的普通对象里。对象在函数调用结束后依然存在，所以随时可以停下来，再从那个节点接着做。

```jsx
function performWork(deadline) {
  while (nextUnitOfWork && deadline.timeRemaining() > 5) {
    nextUnitOfWork = performUnitOfWork(nextUnitOfWork);
  }
  requestIdleCallback(performWork); // 나눠서 실행
}
```

`while` 循环一次处理一个工作，时间不够时就跳出循环，把机会让给浏览器。所以即使在渲染过程中，也能响应按钮点击这类用户输入。

<video width="640" height="480" controls>
  <source src="/content/250520/fiber.mov" type="video/mp4">
</video>

这段代码为了展示概念用了 `requestIdleCallback`，实际的 React 并不使用这个函数。这个函数只在浏览器空闲时才被调用，所以笔者认为，在主线程繁忙的页面上，React 的工作可能会一直被推迟。实际上是 React 的 Scheduler 包用 `MessageChannel` 来预约下一个工作。原因另外整理在 [React 为什么使用 MessageChannel](/250515) 里。

如果想亲自比较两种方式的表现，可以点击<a href="https://animated-lollipop-2b6cbb.netlify.app/" target="_blank" rel="noopener noreferrer">这里</a>。

Andrew Clark 的文档把 Fiber 的目标归纳如下。

- 可以暂停工作，之后再接着做
- 可以给不同的工作分配不同的优先级
- 可以复用已经完成的工作
- 可以丢弃不再需要的工作

## Fiber 节点的结构

Fiber 节点是一个对象，针对一个组件记下它需要处理“什么、到哪一步、有多急”。React 团队并没有用官方文档整理过内部结构，所以下面参照 Andrew Clark 的文档和 React 源码（`ReactFiber.js`），只看主要的字段。

### ReactElement 与 FiberNode

首先要区分 ReactElement 和 FiberNode。两者经常被混淆，但做的事情不同。

```ts
// ReactElement: React.createElement()가 반환하는 가벼운 객체
export interface ReactElement {
  type: string | Function; // 문자열(HTML 태그) 또는 함수(컴포넌트)
  props: {
    [key: string]: any;
    children: ReactElement[];
  };
  key: string | null;
  ref: any;
  _owner: FiberNode | null;
}
```

ReactElement 只是一张“请用这些 props 画出这个组件”的设计图。它不保存状态，也不保存渲染进度。

FiberNode 是 React 根据这张设计图生成的工作单元。状态、与子节点和父节点的连接、优先级这类推进渲染所需的信息都在这里。组件是函数、类，还是像 `div` 这样的 HTML 标签，也用一个叫 `tag` 的数字记下来，React 会看这个值来决定怎么处理。

### type 与 key

`type` 是 React 与上一次渲染比较时最先看的值。

- 如果上次是 `div`，这次也是 `div`，React 就复用那个 Fiber 节点，只修改 props
- 如果上次是 `div`，这次变成了 `span`，就丢掉原来的 Fiber，重新创建

`key` 主要在渲染列表时使用。没有 key 的话，当列表项的顺序变了，React 就无法知道哪一项去了哪里。这样可能会对 DOM 做多余的修改，或者组件的状态留在了错误的项上，甚至丢失。

### child、sibling、return

Fiber 能够不用递归遍历树，原因就在这三个字段上。

```js
function 부모() {
  return [<자식1/>, <자식2/>];
}
```

- **child**: 指向第一个子节点。在上面的例子里，`부모` 的 child 是 `<자식1/>`
- **sibling**: 指向同一个父节点下的下一个兄弟。`<자식1/>` 的 sibling 是 `<자식2/>`
- **return**: 指向处理完之后要返回的父节点。`<자식1/>` 和 `<자식2/>` 的 return 都是 `부모`

普通的树会用数组（`children[]`）保存子节点，而 Fiber 特意把它们做成了单向连接的链表。如果是数组，停下来再重新开始时，还得另外记住处理到了第几个子节点。在链表里，只要记住当前这一个节点，就能从那里接着遍历。

React 用这个结构对树进行深度优先遍历。沿着 child 往下走，没有更深的地方可去时就移到 sibling，兄弟也没有了，就沿着 return 回到父节点。

### pendingProps 与 memoizedProps

`pendingProps` 是这次渲染传入的新 props，`memoizedProps` 是上次渲染用过的 props。

两个值相同时，React 认为这个组件没有任何变化，直接沿用上次的结果。这样跳过的做法叫作 bailout。

同样，`memoizedState` 里放着 Hook 的状态，`updateQueue` 里放着还没处理的 `setState` 调用。`stateNode` 指向实际的目标：如果是 `div` 这样的标签，就是真实的 DOM 节点；如果是类组件，就是它的实例。

## current 树与 workInProgress 树

React 同时持有两棵 Fiber 树：一棵是当前画在屏幕上的 current 树，另一棵是准备下一个画面的 workInProgress 树。

这和电子游戏防止画面闪烁的方法一样。如果直接在当前可见的画面上画，用户就会看到画了一半的画面。所以要在看不见的地方把下一个画面画完，再一次性换上去。这种方法叫作双缓冲。

React 也把所有修改都放在 workInProgress 树里做。工作完成后，用 `root.current = finishedWork` 这一行交换两棵树。所以即使渲染中途停下，用户看到的画面也不会坏掉。

两棵树中相同位置的节点，通过 `alternate` 字段互相指向。

```js
currentFiber.alternate === workInProgressFiber;
workInProgressFiber.alternate === currentFiber;
```

React 不会在每次渲染时都新建 Fiber 对象，而是复用通过 `alternate` 连接的上一次的对象。

```js
function createWorkInProgress(current, pendingProps) {
  let workInProgress = current.alternate;
  if (workInProgress === null) {
    // 최초 렌더: 새 Fiber를 생성하고 alternate를 연결
    workInProgress = createFiber(current.tag, pendingProps, current.key, current.mode);
    workInProgress.stateNode = current.stateNode; // DOM 노드는 공유!
    workInProgress.alternate = current;
    current.alternate = workInProgress;
  } else {
    // 재렌더: 기존 alternate를 재사용, effect만 초기화
    workInProgress.pendingProps = pendingProps;
    workInProgress.flags = NoFlags;
    workInProgress.subtreeFlags = NoFlags;
    workInProgress.deletions = null;
  }
  // lanes, child, memoizedState 등을 복사
  workInProgress.childLanes = current.childLanes;
  workInProgress.child = current.child;
  // ...
}
```

只有第一次渲染时才新建，之后只往已有的对象里放入变化的值。真实的 DOM 节点（`stateNode`）由两棵树共用。因为不用每次都新建对象，内存回收的负担就减轻了。

## Lane 优先级

Fiber 给每个更新加上优先级，先处理急的。表示这种优先级的方式就是 Lane。

早期的 Fiber 用一个数字表示优先级。只有一个数字，就很难做到“只挑出这些更新先处理”这样的事。所以 Andrew Clark 在 [PR #18796](https://github.com/facebook/react/pull/18796) 里引入了 Lane。

Lane 类似高速公路的车道。超车道、行车道，每条车道都有各自的用途，车辆（更新）按照自己的性质进入合适的车道。管理系统（调度器）决定先放哪条车道的车通过。

React 用数字中的一个比特来表示一条车道。

```js
// 각 업데이트는 하나의 lane(단일 비트)을 가진다
const SyncLane =             /*  */ 0b0000000000000000000000000000010;
const InputContinuousLane =  /*  */ 0b0000000000000000000000000001000;
const DefaultLane =          /*  */ 0b0000000000000000000000000100000;
const TransitionLane1 =      /*  */ 0b0000000000000000000000100000000;
const IdleLane =             /*  */ 0b0001000000000000000000000000000;

// 배치(batch)는 여러 비트의 OR 조합이다
const SyncUpdateLanes = SyncLane | InputContinuousLane | DefaultLane;

// 특정 lane이 batch에 포함되는지 확인은 단순 비트 연산
const isIncluded = (lane & lanes) !== 0;
```

越靠右的比特越急。想把多个更新当作一组来处理，就用 OR 把比特合起来；某个更新是否在这一组里，用一次 AND 就能确认。所以能很快选出下一步要处理什么。

优先级低并不意味着会被永远推迟。每个 Lane 都规定了可以等待的时间，超过这个时间后就不再推迟，立即处理。

## Fiber 的 output

本节的 output 是 Andrew Clark 的文档为了解释 Fiber 而使用的概念。现在的 React 源码里并没有一个叫 `output` 的字段，但要看渲染结果自下而上汇集的过程，这个说法比较好懂。

output 是可以挂到真实 DOM 上的 DOM 节点信息。只有 `div`、`img` 这样的 HTML 标签，也就是宿主组件，才会生成这个 output。

```jsx
// 사용자 정의 컴포넌트: output 없음
function 아바타() {
  return <img src="profile.jpg" />;
}

// 호스트 컴포넌트: output 생성
<img src="profile.jpg" />
<div className="프로필" />
```

浏览器不知道 `<아바타/>` 是什么。用户自己写的组件，最终必须展开成 HTML 标签，浏览器才能理解。下面用这个组件来看一看。

```jsx
function 프로필() {
  return (
    <div className="프로필">
      <아바타 />
      <유저정보 />
    </div>
  );
}

function 아바타() {
  return <img src="profile.jpg" alt="프로필" />;
}

function 유저정보() {
  return (
    <div>
      <h2>홍길동</h2>
      <p>개발자</p>
    </div>
  );
}
```

这些组件生成的 Fiber 树和 output 如下。

```
프로필 (출력: 없음, 컴포넌트 함수)
  │
  └─► div.프로필 (출력: <div class="프로필">...</div>)
       │
       ├─► 아바타 (출력: 없음, 컴포넌트 함수)
       │    │
       │    └─► img (출력: <img src="profile.jpg" alt="프로필">)
       │
       └─► 유저정보 (출력: 없음, 컴포넌트 함수)
            │
            └─► div (출력: <div>...</div>)
                 │
                 ├─► h2 (출력: <h2>홍길동</h2>)
                 │
                 └─► p (출력: <p>개발자</p>)
```

output 是自下而上汇集的。最底层的 `img`、`h2`、`p` 先生成 DOM 信息，它们上面的 `div` 再收集子节点的 output。用户组件没有自己的 output，就把子节点的直接往上传。

```js
// 사용자 정의 컴포넌트는 자식의 출력을 위로 전달
아바타_fiber.output = img_fiber.output;
유저정보_fiber.output = 유저정보_div_fiber.output;
프로필_fiber.output = 프로필_div_fiber.output;
```

## Work Loop

真正把工作拆开的地方，是 `ReactFiberWorkLoop.js` 里的 Work Loop。React 根据情况使用两种循环。

```js
// 동기 렌더링: 중단 없이 모든 Fiber를 처리
function workLoopSync() {
  while (workInProgress !== null) {
    performUnitOfWork(workInProgress);
  }
}

// 동시성 렌더링: Scheduler가 양보하라고 할 때까지 처리
function workLoopConcurrentByScheduler() {
  while (workInProgress !== null && !shouldYield()) {
    performUnitOfWork(workInProgress);
  }
}
```

`workLoopSync` 在没有剩余的 Fiber 之前不会停下。`workLoopConcurrentByScheduler` 每处理一个 Fiber，就用 `shouldYield()` 问一次 Scheduler，被告知要让出时就跳出循环。Scheduler 根据这次工作开始后是否已经过了 5ms 来回答。

之所以能在这里停下，是因为下一个要处理的 Fiber 还留在 `workInProgress` 变量里。下次循环再跑起来时，就从那个节点接着处理。

处理一个 Fiber 的函数是 `performUnitOfWork`。

```js
function performUnitOfWork(unitOfWork) {
  const current = unitOfWork.alternate;
  const next = beginWork(current, unitOfWork, renderLanes);
  unitOfWork.memoizedProps = unitOfWork.pendingProps;

  if (next !== null) {
    workInProgress = next;
  } else {
    completeUnitOfWork(unitOfWork);
  }
}
```

`beginWork` 处理当前节点并返回第一个子节点。有子节点的话，下一个就轮到它；没有的话，就用 `completeUnitOfWork` 收尾这个节点。收尾之后，有兄弟就去兄弟，没有就回到父节点。前面看到的沿着 child、sibling、return 遍历的顺序，就是这段代码。

## Render Phase 与 Commit Phase

Fiber 的渲染分为两个阶段。在 Render Phase 计算需要改什么，在 Commit Phase 把结果一次性应用到真实 DOM 上。计算可以暂停，应用不会暂停。

点击下面的图片，可以亲眼看到 Fiber 按什么顺序工作。

[![分步骤展示 React Fiber 工作顺序的可视化演示](/content/250520/2.png)](https://storied-centaur-55230f.netlify.app/)

### Render Phase

Render Phase 只计算画面需要哪些变化，不碰 DOM。所以无论何时停下再重新开始，用户都不会看到改了一半的画面。

前面看到的 `beginWork` 和 `completeWork` 负责这个阶段。

- **beginWork**: 往下走时，做符合该 Fiber 类型的工作，并创建、连接子 Fiber。如果 props 和 context 与上次相同，就整个跳过下面的子树
- **completeWork**: 往上走时收尾。如果是 HTML 标签，就创建 DOM 节点，并把提交时要做的事往父节点那边汇集

```js
function beginWork(current, workInProgress, renderLanes) {
  // bailout 체크: props와 context가 변경되지 않았다면 스킵
  if (current !== null) {
    const oldProps = current.memoizedProps;
    const newProps = workInProgress.pendingProps;
    if (oldProps === newProps && !hasContextChanged()) {
      return bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
    }
  }

  switch (workInProgress.tag) {
    case FunctionComponent:
      return updateFunctionComponent(current, workInProgress, ...);
    case ClassComponent:
      return updateClassComponent(current, workInProgress, ...);
    case HostComponent:
      return updateHostComponent(current, workInProgress, ...);
    case SuspenseComponent:
      return updateSuspenseComponent(current, workInProgress, ...);
    // ... 약 25가지 이상의 케이스
  }
}
```

多亏 `completeWork` 把要做的事汇集起来，Commit Phase 才能整个跳过没有变化的部分。

### Commit Phase

Commit Phase 把计算好的变化应用到真实 DOM 上。为了不让用户看到改了一半的画面，它一旦开始就会一直做到结束。顺序如下。

1. **修改 DOM 之前**: 读取修改前的滚动位置这类值。`getSnapshotBeforeUpdate` 在这里执行
2. **修改 DOM**: 插入、修改、删除节点。`componentWillUnmount` 也在这时执行
3. **交换树**: 通过 `root.current = finishedWork`，workInProgress 树变成 current 树
4. **Layout**: 以修改后的 DOM 为准，执行 `componentDidMount`、`componentDidUpdate`、`useLayoutEffect`
5. **Passive**: `useEffect` 被另外预约，稍后执行。这样浏览器可以先把画面画出来

交换树放在 2 和 4 之间是有原因的。`componentWillUnmount` 需要读取之前的树，而 `componentDidMount` 需要读取新的树。

## 建立在 Fiber 之上的功能

React 18 之后的并发功能，都运行在前面看到的这套结构之上。

用 `startTransition(() => setState(...))` 包起来的更新，会被加上优先级较低的 Transition Lane。如果在这次渲染过程中进来了用户输入这类紧急更新，React 会停下正在进行的渲染，先处理紧急的。被停下的工作只存在于 workInProgress 树里，所以用户看到的画面保持不变。通过 `isPending` 可以知道还没结束，因此可以显示加载提示。

`useDeferredValue` 也是同样的原理。不同之处在于，它用在接收值的一侧，而不是发出更新的一侧。比如搜索框里的文字立刻更新，搜索结果列表稍后再画。

当 `<Suspense>` 里的组件在等待数据时，React 会沿着 return 往上找到最近的 Suspense 边界，在那里显示 fallback。这段时间里，兄弟节点可以继续渲染。这要归功于可以直接移到 sibling 的链表结构。

## 结语

React Fiber 是这样一种结构：把递归改成循环，并把做到哪一步记在叫 Fiber 节点的对象里，让渲染可以停下来再接着进行。

在它之上，依次叠加了用链表连接的树、交替使用两棵树的方式、Lane 优先级，以及可以暂停的 Render 和不会暂停的 Commit。这些都是为了更快地响应用户输入。

Fiber 的内部实现随着 React 版本升级不断变化，所以本文的代码也只是某个时间点的样子。不过，笔者认为把工作拆开、排出优先级、停下来再接着做这个思路，今后也不会改变。

希望本文能让你感受到，Fiber 远比面试时背的那一句定义要大，它是支撑 React 各项功能的结构。也希望读到这里的各位，能亲自去看源码，一点点积累自己的理解。

:::ref
- [repo] [React 源码, ReactFiberWorkLoop.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberWorkLoop.js)
- [repo] [React 源码, ReactFiberBeginWork.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberBeginWork.js)
- [repo] [React 源码, ReactFiberCompleteWork.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberCompleteWork.js)
- [repo] [React 源码, ReactFiberLane.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberLane.js)
- [repo] [React 源码, ReactFiber.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiber.js)
- [repo] [React 源码, Scheduler.js](https://github.com/facebook/react/blob/main/packages/scheduler/src/forks/Scheduler.js)
- [repo] [Issue #7942, Fiber Principles](https://github.com/facebook/react/issues/7942)
- [docs] [React 18 WG, New Suspense SSR Architecture](https://github.com/reactwg/react-18/discussions/37)
- [docs] [React 18 WG, Concurrent Scheduling](https://github.com/reactwg/react-18/discussions/27)
- [docs] [React v18.0 Blog Post](https://react.dev/blog/2022/03/29/react-v18)
:::
