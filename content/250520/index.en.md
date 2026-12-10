---
emoji: ⚛️
title: 'Mastering React Fiber'
seoTitle: 'React Fiber: Architecture and Concurrent Rendering'
date: '2025-05-20'
updatedAt: '2026-12-10'
categories: frontend React
description: "Why React Fiber exists and how a Fiber node lets rendering pause and resume, traced through React source: two trees, Lane priority, render and commit."
keywords: "React Fiber, React Fiber architecture, Stack Reconciler, Concurrent Mode, React 18 concurrency, useTransition, useDeferredValue, Suspense, React rendering, React source code analysis, Virtual DOM, Reconciliation, Lane priority, frontend interview"
locale: en
translationOf: '250520'
sourceHash: 9a6857635a923c99cb623b6747ab4619fa8e1e0566aef7c76765ba9bada82f0c
---

If you've picked up React recently, you've most likely heard the term "Fiber" at least once. It comes up often in interviews, so the explanation "it splits work into units" may sound familiar. But many people don't really know why Fiber was introduced, how React worked before it, or how Fiber is designed.

This post walks through those three things by following the React source code. In one line: Fiber is a structure that turns rendering from recursion into a loop and writes down how far it got in an object called a Fiber node, so that rendering can pause and resume.

At first I also knew Fiber only as a common interview question, and thought the one-line definition was all there was to it. Only after digging into the source code did I realize that Fiber is the structure that drives React's entire rendering.

## The Stack Reconciler before Fiber

Up to React 15, the Stack Reconciler handled rendering. As the name suggests, it walks the component tree from top to bottom with recursive calls, so once rendering started, it couldn't stop until it reached the end of the tree.

That came with these limits.

- **No pausing during rendering**: The whole tree had to be processed in one go, so on a complex screen the browser couldn't do anything else in the meantime
- **No priorities**: Every update was handled the same way, whether it was a button click or a background data refresh
- **Hard to keep up with animation**: For the screen to move smoothly, work has to finish within a single frame, and recursive rendering couldn't guarantee that
- **The whole app stops on an error**: If an error happened anywhere in the tree, the whole app stopped

The React team thought about a new way of running work that could split it up, give it priorities, and pause and resume it when needed. What came out of that was Fiber. The starting point of the design is the [react-fiber-architecture](https://github.com/acdlite/react-fiber-architecture) document written by Andrew Clark. (He seems to have joined the React team not long after writing it.)

## How Stack and Fiber differ

The Stack approach dives straight into a recursive call when it meets a child component.

```jsx
function renderComponent(component) {
  const element = component.render();
  element.props.children.forEach(child => renderComponent(child)); // 재귀 호출
}
```

Recursive calls pile up on JavaScript's call stack. When the tree is deep, the call stack gets deep, and until all those calls finish, the browser's main thread can't do anything else. That's why the screen freezes when rendering goes deep. You can see it in the video below.

<video width="640" height="480" controls>
  <source src="/content/250520/stack.mov" type="video/mp4">
</video>

Fiber turned recursion into a loop. The "how far have I gotten" that used to be left to the call stack is written into a plain object called a Fiber node. An object stays around even after a function call ends, so work can pause at any time and resume from that node.

```jsx
function performWork(deadline) {
  while (nextUnitOfWork && deadline.timeRemaining() > 5) {
    nextUnitOfWork = performUnitOfWork(nextUnitOfWork);
  }
  requestIdleCallback(performWork); // 나눠서 실행
}
```

The `while` loop handles one unit of work at a time, and when time runs short it exits the loop and hands the turn back to the browser. That's how React can respond to user input like button clicks even in the middle of rendering.

<video width="640" height="480" controls>
  <source src="/content/250520/fiber.mov" type="video/mp4">
</video>

This code uses `requestIdleCallback` to show the concept; real React doesn't use this function. It's only called when the browser is idle, so on a page where the main thread is busy, React's work could keep getting pushed back, as I see it. In practice, React's Scheduler package schedules the next piece of work with `MessageChannel`. I wrote up why separately in [Why React uses MessageChannel](/250515).

If you want to compare how the two approaches behave yourself, click <a href="https://animated-lollipop-2b6cbb.netlify.app/" target="_blank" rel="noopener noreferrer">here</a>.

Andrew Clark's document sums up Fiber's goals like this.

- Pause work and come back to it later
- Assign different priorities to different kinds of work
- Reuse work that's already done
- Throw away work that's no longer needed

## The structure of a Fiber node

A Fiber node is an object that records, for one component, "what, how far, and how urgently" it needs to be processed. The React team hasn't documented the internal structure officially, so we'll look at only the main fields, using Andrew Clark's document and the React source code (`ReactFiber.js`).

### ReactElement and FiberNode

First we need to tell ReactElement and FiberNode apart. They're often confused, but they do different jobs.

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

A ReactElement is just a blueprint saying "draw this component with these props". It holds no state and no rendering progress.

A FiberNode is the unit of work React builds from that blueprint. This is where the information needed to move rendering forward lives: state, links to children and parent, priority. Whether the component is a function, a class, or an HTML tag like `div` is also recorded as a number called `tag`, and React looks at this value to decide what to do.

### type and key

`type` is the first value React looks at when comparing with the previous render.

- If it was a `div` before and is a `div` again, React reuses that Fiber node and only changes the props
- If it was a `div` before and is now a `span`, React throws away the old Fiber and makes a new one

`key` is mainly used when rendering lists. Without keys, when the order of items changes, React can't tell which item went where. Then it may change the DOM more than necessary, or a component's state may stay with the wrong item or disappear.

### child, sibling, return

These three fields are why Fiber can walk the tree without recursion.

```js
function 부모() {
  return [<자식1/>, <자식2/>];
}
```

- **child**: Points to the first child. In the example above, the child of `부모` is `<자식1/>`
- **sibling**: Points to the next sibling under the same parent. The sibling of `<자식1/>` is `<자식2/>`
- **return**: Points to the parent to go back to once processing is done. The return of both `<자식1/>` and `<자식2/>` is `부모`

A typical tree would hold its children in an array (`children[]`), but Fiber deliberately makes them a linked list that runs in one direction. With an array, when you pause and restart, you'd have to separately remember which child you got up to. With a linked list, you only need to remember the current node to carry on from there.

React walks the tree depth-first with this structure. It goes down following child; when there's nowhere further down, it moves to sibling; and when there are no siblings either, it goes back up to the parent following return.

### pendingProps and memoizedProps

`pendingProps` is the new props coming into this render, and `memoizedProps` is the props used in the last render.

If the two are the same, React treats this component as unchanged and reuses the last result as is. Skipping like this is called a bailout.

In the same way, `memoizedState` holds hook state, and `updateQueue` holds `setState` calls that haven't been processed yet. `stateNode` points to the actual target: the real DOM node for a tag like `div`, or the instance for a class component.

## The current tree and the workInProgress tree

React keeps two Fiber trees: the current tree, which is what's drawn on screen now, and the workInProgress tree, which prepares the next screen.

It's the same trick video games use to stop the screen from flickering. If you draw directly on the visible screen, the user sees a half-drawn screen. So you finish drawing the next screen somewhere out of sight and swap it in all at once. This is called double buffering.

React also makes every change in the workInProgress tree. When the work is done, the single line `root.current = finishedWork` swaps the two trees. That's why the screen the user sees doesn't break even if rendering stops halfway.

Nodes at the same position in the two trees point to each other through the `alternate` field.

```js
currentFiber.alternate === workInProgressFiber;
workInProgressFiber.alternate === currentFiber;
```

React doesn't create new Fiber objects on every render; it reuses last time's object linked through `alternate`.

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

It creates new objects only on the first render, and after that just puts the changed values into the existing object. The real DOM node (`stateNode`) is shared by both trees. Since objects aren't created anew every time, the memory cleanup burden goes down.

## Lane priority

Fiber attaches a priority to each update and handles the urgent ones first. Lane is how that priority is represented.

Early Fiber represented priority as a single number. With a single number it was hard to do things like "pick just these updates and handle them first". So Andrew Clark introduced Lane in [PR #18796](https://github.com/facebook/react/pull/18796).

Lanes are like highway lanes. Each lane has a purpose, like a passing lane or a driving lane, and vehicles (updates) enter the lane that fits them. The traffic system (the scheduler) decides which lane's cars go first.

React represents these lanes as single bits of a number.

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

The further right the bit, the more urgent. To treat several updates as one group, you combine their bits with OR, and you check whether an update is in that group with a single AND. That lets React pick what to process next quickly.

Low priority doesn't mean being pushed back forever. Each Lane has a set amount of time it can wait, and once that time passes, the work isn't postponed any more and is handled right away.

## Fiber's output

The output in this section is a concept Andrew Clark's document uses to explain Fiber. There's no field called `output` in today's React source, but this explanation makes it easy to see how render results gather from the bottom up.

Output is DOM node information that can be attached to the real DOM. Only HTML tags like `div` and `img`, that is, host components, produce this output.

```jsx
// 사용자 정의 컴포넌트: output 없음
function 아바타() {
  return <img src="profile.jpg" />;
}

// 호스트 컴포넌트: output 생성
<img src="profile.jpg" />
<div className="프로필" />
```

The browser doesn't know what `<아바타/>` is. Components that users write have to resolve into HTML tags in the end before the browser can understand them. Let's look at it with the component below.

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

The Fiber tree and output these components produce look like this.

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

Output gathers from the bottom up. The `img`, `h2`, and `p` at the very bottom produce DOM information first, and the `div` above them collects its children's output. User components have no output of their own, so they pass their children's output straight up.

```js
// 사용자 정의 컴포넌트는 자식의 출력을 위로 전달
아바타_fiber.output = img_fiber.output;
유저정보_fiber.output = 유저정보_div_fiber.output;
프로필_fiber.output = 프로필_div_fiber.output;
```

## Work Loop

The place where work actually gets split up is the Work Loop in `ReactFiberWorkLoop.js`. React uses two kinds of loops depending on the situation.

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

`workLoopSync` doesn't stop until there are no Fibers left. `workLoopConcurrentByScheduler` asks the Scheduler through `shouldYield()` after each Fiber it processes, and exits the loop when told to yield. The Scheduler answers based on whether 5ms have passed since this piece of work started.

It can stop here because the next Fiber to process remains in the `workInProgress` variable. The next time the loop runs, it carries on from that node.

The function that processes a single Fiber is `performUnitOfWork`.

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

`beginWork` processes the current node and returns its first child. If there's a child, that child is next; if not, `completeUnitOfWork` finishes this node. After finishing, it moves to the sibling if there is one, or up to the parent if not. This code is the order of walking along child, sibling, and return that we saw earlier.

## Render Phase and Commit Phase

Fiber's rendering is split into two phases. The Render Phase calculates what needs to change, and the Commit Phase applies the result to the real DOM in one go. The calculation can pause; the applying doesn't.

Click the image below to see for yourself the order in which Fiber works.

[![A visual demo showing the order React Fiber works in, step by step](/content/250520/2.png)](https://storied-centaur-55230f.netlify.app/)

### Render Phase

The Render Phase only calculates what changes the screen needs and doesn't touch the DOM. So no matter when it pauses and restarts, the user never sees a half-changed screen.

The `beginWork` and `completeWork` we saw earlier handle this phase.

- **beginWork**: On the way down, it does the work that fits the kind of Fiber and creates and links child Fibers. If props and context are the same as last time, it skips the whole tree below
- **completeWork**: On the way up, it finishes things off. For an HTML tag it creates the DOM node, and it gathers the work to do at commit time toward the parent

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

Because `completeWork` gathers the work to do, the Commit Phase can skip whole parts where nothing changed.

### Commit Phase

The Commit Phase applies the calculated changes to the real DOM. So that the user never sees a half-changed screen, once it starts it doesn't stop until the end. The order is:

1. **Before changing the DOM**: It reads values like the scroll position from before the change. `getSnapshotBeforeUpdate` runs here
2. **DOM changes**: It inserts, updates, and removes nodes. `componentWillUnmount` also runs at this point
3. **Tree swap**: With `root.current = finishedWork`, the workInProgress tree becomes the current tree
4. **Layout**: Based on the changed DOM, `componentDidMount`, `componentDidUpdate`, and `useLayoutEffect` run
5. **Passive**: `useEffect` is scheduled separately and runs later. That way the browser can paint the screen first

There's a reason the tree swap sits between 2 and 4. `componentWillUnmount` needs to read the previous tree, and `componentDidMount` needs to read the new tree.

## Features built on top of Fiber

The concurrent features from React 18 onward all run on the structure we've seen so far.

An update wrapped in `startTransition(() => setState(...))` gets a low-priority Transition Lane. If an urgent update like user input comes in during that render, React stops the render it was doing and handles the urgent one first. The stopped work only existed in the workInProgress tree, so the screen the user sees stays the same. With `isPending` you can tell it's not finished yet, so you can show a loading indicator.

`useDeferredValue` works on the same principle. The difference is that it's used on the side that receives a value, not the side that sends the update. For example, the text in a search box changes right away, and the list of search results is drawn later.

When a component inside `<Suspense>` waits for data, React goes up along return to find the nearest Suspense boundary and shows the fallback there. Meanwhile, sibling nodes can keep rendering. That's thanks to the linked list structure, which lets React move straight over to sibling.

## Wrapping up

React Fiber is a structure that turns recursion into a loop and writes down how far it got in an object called a Fiber node, so that rendering can pause and resume.

On top of that sit, one after another, a tree linked as a linked list, the approach of alternating between two trees, Lane priority, and a Render that can pause and a Commit that doesn't. All of them are there to respond to user input faster.

Fiber's internal implementation keeps changing with each React version, so the code in this post is also a snapshot of a particular point in time. But I think the idea of splitting work, assigning priorities, and pausing and resuming won't change going forward.

I hope it came across that Fiber is much bigger than the one-line definition you memorize for interviews, and that it's the structure holding up React's features. I hope you, too, dig into the source code yourself and build up your own understanding.

:::ref
- [repo] [React source code, ReactFiberWorkLoop.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberWorkLoop.js)
- [repo] [React source code, ReactFiberBeginWork.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberBeginWork.js)
- [repo] [React source code, ReactFiberCompleteWork.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberCompleteWork.js)
- [repo] [React source code, ReactFiberLane.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberLane.js)
- [repo] [React source code, ReactFiber.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiber.js)
- [repo] [React source code, Scheduler.js](https://github.com/facebook/react/blob/main/packages/scheduler/src/forks/Scheduler.js)
- [repo] [Issue #7942, Fiber Principles](https://github.com/facebook/react/issues/7942)
- [docs] [React 18 WG, New Suspense SSR Architecture](https://github.com/reactwg/react-18/discussions/37)
- [docs] [React 18 WG, Concurrent Scheduling](https://github.com/reactwg/react-18/discussions/27)
- [docs] [React v18.0 Blog Post](https://react.dev/blog/2022/03/29/react-v18)
:::
