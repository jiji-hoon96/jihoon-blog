---
emoji: ⚛️
title: 'React Fiber 완전 정복'
seoTitle: 'React Fiber 완전 정복: 아키텍처와 동시성 렌더링 원리 분석'
date: '2025-05-20'
updatedAt: '2026-12-10'
categories: 프론트엔드 React
description: "React Fiber가 왜 등장했고, Fiber 노드가 어떻게 생겼기에 렌더링을 멈췄다가 이어 갈 수 있는지 정리한다. 두 트리를 번갈아 쓰는 방식, Lane 우선순위, Render와 Commit 두 단계까지 React 소스코드로 따라간다."
keywords: "React Fiber, 리액트 파이버, React Fiber 아키텍처, Stack Reconciler, Concurrent Mode, React 18 동시성, useTransition, useDeferredValue, Suspense, React 렌더링 원리, React 소스코드 분석, Virtual DOM, Reconciliation, Lane 우선순위, 프론트엔드 면접"
---

React를 최근에 접한 개발자라면 대부분 한 번쯤은 "Fiber"라는 용어를 들어봤을 것이다. 면접에서 자주 나오는 주제라서 "작업 단위를 나누어 처리한다"는 설명은 익숙할 수 있다. 하지만 Fiber가 왜 도입되었는지, 이전에는 React가 어떻게 동작했는지, Fiber가 어떻게 설계되어 있는지는 잘 모르는 경우가 많다.

이 글은 그 세 가지를 React 소스코드를 따라가며 정리한 것이다. 한 줄로 말하면 Fiber는 재귀로 하던 렌더링을 반복문으로 바꾸고, 어디까지 했는지를 Fiber 노드라는 객체에 적어 두어서, 렌더링을 멈췄다가 이어 갈 수 있게 만든 구조다.

필자도 처음에는 Fiber를 면접 단골 질문 정도로만 알았고, 한 줄짜리 정의가 전부인 줄 알았다. 소스코드를 들여다보고 나서야 Fiber가 React 렌더링 전체를 움직이는 구조라는 것을 알았다.

## Fiber 이전의 Stack Reconciler

React 15까지는 Stack Reconciler가 렌더링을 맡았다. 이름처럼 재귀 호출로 컴포넌트 트리를 위에서 아래로 훑는 방식이라, 한 번 렌더링을 시작하면 트리 끝까지 처리해야 멈출 수 있었다.

그래서 이런 한계가 있었다.

- **렌더링 중 중단 불가**: 트리 전체를 한 번에 처리해야 해서, 복잡한 화면에서는 그동안 브라우저가 다른 일을 못 했다
- **우선순위 없음**: 버튼 클릭이든 백그라운드 데이터 갱신이든 모든 업데이트를 똑같이 처리했다
- **애니메이션 대응 어려움**: 화면이 부드럽게 움직이려면 한 프레임 안에 작업이 끝나야 하는데, 재귀 렌더링은 이를 보장할 수 없었다
- **에러 발생 시 전체 앱 중단**: 트리 어딘가에서 에러가 나면 앱 전체가 멈췄다

React 팀은 작업을 쪼개고, 우선순위를 매기고, 필요하면 멈췄다가 다시 이어 갈 수 있는 새 실행 방식을 고민했다. 그렇게 나온 것이 Fiber다. 설계의 출발점은 Andrew Clark이 쓴 [react-fiber-architecture](https://github.com/acdlite/react-fiber-architecture) 문서다. (이 문서를 쓰고 얼마 안 되어 React 팀에 합류한 것으로 보인다.)

## Stack과 Fiber의 차이

Stack 방식은 자식 컴포넌트를 만나면 바로 재귀 호출로 들어간다.

```jsx
function renderComponent(component) {
  const element = component.render();
  element.props.children.forEach(child => renderComponent(child)); // 재귀 호출
}
```

재귀 호출은 자바스크립트의 콜 스택에 쌓인다. 트리가 깊으면 콜 스택이 깊어지고, 그 호출이 전부 끝날 때까지 브라우저의 메인 스레드는 다른 일을 할 수 없다. 렌더링이 깊어지면 화면이 멈추는 이유다. 아래 영상에서 그 모습을 볼 수 있다.

<video width="640" height="480" controls>
  <source src="/content/250520/stack.mov" type="video/mp4">
</video>

Fiber는 재귀를 반복문으로 바꿨다. 콜 스택에 맡기던 "지금 어디까지 했는지"를 Fiber 노드라는 일반 객체에 적어 둔다. 객체는 함수 호출이 끝나도 남아 있으므로, 언제든 멈췄다가 그 노드부터 다시 이어 갈 수 있다.

```jsx
function performWork(deadline) {
  while (nextUnitOfWork && deadline.timeRemaining() > 5) {
    nextUnitOfWork = performUnitOfWork(nextUnitOfWork);
  }
  requestIdleCallback(performWork); // 나눠서 실행
}
```

`while` 문에서 한 번에 작업 하나씩 처리하고, 시간이 모자라면 루프를 빠져나와 브라우저에 차례를 넘긴다. 그래서 렌더링 중에도 버튼 클릭 같은 사용자 입력에 반응할 수 있다.

<video width="640" height="480" controls>
  <source src="/content/250520/fiber.mov" type="video/mp4">
</video>

이 코드는 개념을 보여주려고 `requestIdleCallback` 을 썼고, 실제 React는 이 함수를 쓰지 않는다. 이 함수는 브라우저가 한가할 때만 불리므로, 메인 스레드가 바쁜 페이지에서는 React 작업이 계속 밀릴 수 있다고 필자는 본다. 실제로는 React의 Scheduler 패키지가 `MessageChannel` 로 다음 작업을 예약한다. 이유는 [React가 MessageChannel을 쓰는 이유](/250515)에 따로 정리해 두었다.

두 방식의 동작을 직접 비교해 보고 싶다면 <a href="https://animated-lollipop-2b6cbb.netlify.app/" target="_blank" rel="noopener noreferrer">여기를</a> 클릭하면 된다.

Andrew Clark의 문서는 Fiber의 목표를 이렇게 정리한다.

- 작업을 멈췄다가 나중에 다시 이어 갈 수 있다
- 작업마다 우선순위를 다르게 줄 수 있다
- 이미 끝낸 작업을 다시 쓸 수 있다
- 더 필요 없어진 작업은 버릴 수 있다

## Fiber 노드의 구조

Fiber 노드는 컴포넌트 하나에 대해 "무엇을, 어디까지, 얼마나 급하게" 처리해야 하는지 적어 둔 객체다. React 팀이 내부 구조를 공식 문서로 정리해 두지는 않았으므로, Andrew Clark의 문서와 React 소스코드(`ReactFiber.js`)를 보며 주요 필드만 살펴본다.

### ReactElement와 FiberNode

먼저 ReactElement와 FiberNode를 구분해야 한다. 둘은 자주 헷갈리지만 하는 일이 다르다.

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

ReactElement는 "이 컴포넌트를 이 props로 그려 달라"는 설계도일 뿐이다. 상태나 렌더링 진행 상황은 담고 있지 않다.

FiberNode는 React가 이 설계도를 보고 만드는 작업 단위다. 상태, 자식과 부모 연결, 우선순위처럼 렌더링을 진행하는 데 필요한 정보가 여기에 있다. 컴포넌트가 함수형인지, 클래스인지, `div` 같은 HTML 태그인지도 `tag` 라는 숫자로 기록해 두고, React는 이 값을 보고 어떤 처리를 할지 고른다.

### type과 key

`type` 은 이전 렌더링과 비교할 때 React가 가장 먼저 보는 값이다.

- 이전에도 `div` 였고 이번에도 `div` 라면, React는 그 Fiber 노드를 다시 쓰고 props만 바꾼다
- 이전에는 `div` 였는데 이번에는 `span` 이라면, 기존 Fiber를 버리고 새로 만든다

`key` 는 주로 리스트를 렌더링할 때 쓴다. key가 없으면 아이템 순서가 바뀌었을 때 어떤 아이템이 어디로 갔는지 React가 알 수 없다. 그러면 DOM을 필요 이상으로 많이 고치거나, 컴포넌트의 상태가 엉뚱한 아이템에 남거나 사라질 수 있다.

### child, sibling, return

Fiber가 재귀 없이 트리를 돌 수 있는 이유가 이 세 필드에 있다.

```js
function 부모() {
  return [<자식1/>, <자식2/>];
}
```

- **child**: 첫 번째 자식을 가리킨다. 위 예제에서 `부모` 의 child는 `<자식1/>` 이다
- **sibling**: 같은 부모를 둔 다음 형제를 가리킨다. `<자식1/>` 의 sibling은 `<자식2/>` 다
- **return**: 처리가 끝난 뒤 돌아갈 부모를 가리킨다. `<자식1/>` 과 `<자식2/>` 의 return은 모두 `부모` 다

보통 트리라면 자식을 배열(`children[]`)로 들고 있겠지만, Fiber는 일부러 이렇게 한 방향으로 이어지는 연결 리스트로 만들었다. 배열이면 멈췄다 다시 시작할 때 몇 번째 자식까지 처리했는지 따로 기억해야 한다. 연결 리스트에서는 지금 노드 하나만 기억하면 거기서부터 이어서 돌 수 있다.

React는 이 구조로 트리를 깊이 우선으로 돈다. child를 따라 내려가고, 더 내려갈 곳이 없으면 sibling으로 옮기고, 형제도 없으면 return을 따라 부모로 올라간다.

### pendingProps와 memoizedProps

`pendingProps` 는 이번 렌더링에 들어온 새 props이고, `memoizedProps` 는 지난 렌더링에서 쓴 props다.

두 값이 같으면 React는 이 컴포넌트에 바뀐 것이 없다고 보고 지난 결과를 그대로 쓴다. 이렇게 건너뛰는 것을 bailout이라고 부른다.

같은 방식으로 `memoizedState` 에는 훅의 상태가, `updateQueue` 에는 아직 처리하지 않은 `setState` 호출들이 들어 있다. `stateNode` 는 실제 대상을 가리킨다. `div` 같은 태그라면 실제 DOM 노드, 클래스 컴포넌트라면 그 인스턴스다.

## current 트리와 workInProgress 트리

React는 Fiber 트리를 두 개 들고 있다. 지금 화면에 그려진 current 트리, 그리고 다음 화면을 준비하는 workInProgress 트리다.

비디오 게임에서 화면이 깜빡이는 것을 막는 방법과 같다. 지금 보이는 화면에 바로 그리면 반쯤 그린 화면이 사용자에게 보인다. 그래서 보이지 않는 곳에 다음 화면을 다 그린 뒤 한 번에 바꿔 끼운다. 이 방법을 더블 버퍼링이라고 부른다.

React도 모든 변경을 workInProgress 트리에서 한다. 작업이 끝나면 `root.current = finishedWork` 한 줄로 두 트리를 바꾼다. 그래서 렌더링을 중간에 멈춰도 사용자가 보는 화면은 망가지지 않는다.

두 트리의 같은 위치 노드는 `alternate` 필드로 서로를 가리킨다.

```js
currentFiber.alternate === workInProgressFiber;
workInProgressFiber.alternate === currentFiber;
```

React는 렌더링할 때마다 Fiber 객체를 새로 만들지 않고, `alternate` 로 연결된 지난번 객체를 다시 쓴다.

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

처음 렌더링할 때만 새로 만들고, 그다음부터는 있던 객체에 바뀐 값만 넣는다. 실제 DOM 노드(`stateNode`)는 두 트리가 같이 쓴다. 객체를 매번 새로 만들지 않으니 메모리 정리 부담이 줄어든다.

## Lane 우선순위

Fiber는 업데이트마다 우선순위를 붙여 급한 것부터 처리한다. 그 우선순위를 나타내는 방식이 Lane이다.

초기 Fiber는 우선순위를 숫자 하나로 나타냈다. 숫자 하나로는 "이 업데이트들만 골라서 먼저 처리한다" 같은 일을 하기 어려웠다. 그래서 Andrew Clark이 [PR #18796](https://github.com/facebook/react/pull/18796)에서 Lane을 도입했다.

Lane은 고속도로 차선과 비슷하다. 추월 차선, 주행 차선처럼 차선마다 용도가 있고, 차량(업데이트)은 성격에 맞는 차선에 들어간다. 관리 시스템(스케줄러)은 어느 차선의 차를 먼저 보낼지 정한다.

React는 이 차선을 숫자의 비트 하나로 나타낸다.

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

오른쪽 비트일수록 급하다. 여러 업데이트를 한 묶음으로 다루고 싶으면 비트를 OR로 합치고, 어떤 업데이트가 그 묶음에 들어 있는지는 AND 한 번으로 확인한다. 그래서 다음에 무엇을 처리할지 빠르게 고를 수 있다.

우선순위가 낮다고 영원히 밀리지는 않는다. Lane마다 기다릴 수 있는 시간이 정해져 있고, 그 시간이 지나면 더 미루지 않고 바로 처리한다.

## Fiber의 output

이 절의 output 은 Andrew Clark 의 문서가 Fiber 를 설명하려고 쓴 개념이다. 지금 React 소스에 `output` 이라는 필드가 있는 것은 아니지만, 렌더 결과가 아래에서 위로 모이는 흐름을 보기에는 이 설명이 쉽다.

output은 실제 DOM에 붙일 수 있는 DOM 노드 정보다. 이 output은 `div`, `img` 같은 HTML 태그, 즉 호스트 컴포넌트만 만든다.

```jsx
// 사용자 정의 컴포넌트: output 없음
function 아바타() {
  return <img src="profile.jpg" />;
}

// 호스트 컴포넌트: output 생성
<img src="profile.jpg" />
<div className="프로필" />
```

브라우저는 `<아바타/>` 가 뭔지 모른다. 사용자가 만든 컴포넌트는 결국 HTML 태그로 풀려야 브라우저가 이해할 수 있다. 아래 컴포넌트로 살펴보자.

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

이 컴포넌트들이 만드는 Fiber 트리와 output은 이렇다.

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

output은 아래에서 위로 모인다. 맨 아래의 `img`, `h2`, `p` 가 먼저 DOM 정보를 만들고, 그 위의 `div` 가 자식들의 output을 모은다. 사용자 컴포넌트는 자기 output이 없으니 자식의 것을 그대로 위로 넘긴다.

```js
// 사용자 정의 컴포넌트는 자식의 출력을 위로 전달
아바타_fiber.output = img_fiber.output;
유저정보_fiber.output = 유저정보_div_fiber.output;
프로필_fiber.output = 프로필_div_fiber.output;
```

## Work Loop

작업을 실제로 쪼개는 곳은 `ReactFiberWorkLoop.js` 의 Work Loop다. React는 상황에 따라 두 가지 루프를 쓴다.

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

`workLoopSync` 는 남은 Fiber가 없을 때까지 멈추지 않는다. `workLoopConcurrentByScheduler` 는 Fiber 하나를 처리할 때마다 `shouldYield()` 로 Scheduler에게 물어보고, 양보하라고 하면 루프를 빠져나온다. Scheduler는 이번 작업을 시작한 지 5ms가 지났는지를 보고 답한다.

여기서 멈출 수 있는 이유는 다음에 처리할 Fiber가 `workInProgress` 변수에 남아 있기 때문이다. 다음에 루프가 다시 돌면 그 노드부터 이어서 처리한다.

Fiber 하나를 처리하는 함수가 `performUnitOfWork` 다.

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

`beginWork` 가 지금 노드를 처리하고 첫 번째 자식을 돌려준다. 자식이 있으면 다음 차례는 그 자식이고, 없으면 `completeUnitOfWork` 로 이 노드를 마무리한다. 마무리한 뒤에는 형제가 있으면 형제로, 없으면 부모로 올라간다. 앞에서 본 child, sibling, return을 따라 도는 순서가 이 코드다.

## Render Phase와 Commit Phase

Fiber의 렌더링은 두 단계로 나뉜다. Render Phase에서 무엇을 바꿔야 하는지 계산하고, Commit Phase에서 그 결과를 실제 DOM에 한 번에 반영한다. 계산은 멈출 수 있고, 반영은 멈추지 않는다.

Fiber가 어떤 순서로 동작하는지는 아래 이미지를 클릭하면 직접 볼 수 있다.

[![React Fiber 작동 순서를 단계별로 보여주는 시각화 데모](/content/250520/2.png)](https://storied-centaur-55230f.netlify.app/)

### Render Phase

Render Phase는 화면에 어떤 변경이 필요한지 계산만 하고, DOM은 건드리지 않는다. 그래서 언제 멈췄다가 다시 시작해도 사용자에게 반쯤 바뀐 화면이 보이지 않는다.

앞에서 본 `beginWork` 와 `completeWork` 가 이 단계를 맡는다.

- **beginWork**: 내려가면서 Fiber의 종류에 맞는 일을 하고, 자식 Fiber를 만들어 연결한다. props와 context가 지난번과 같으면 그 아래 트리를 통째로 건너뛴다
- **completeWork**: 올라가면서 마무리한다. HTML 태그라면 DOM 노드를 만들고, 커밋 때 할 일을 부모 쪽으로 모아 둔다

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

`completeWork` 가 할 일을 모아 두는 덕분에, Commit Phase는 바뀐 것이 없는 부분을 통째로 건너뛸 수 있다.

### Commit Phase

Commit Phase는 계산된 변경을 실제 DOM에 반영한다. 반쯤 바뀐 화면을 사용자가 보지 않도록, 한 번 시작하면 끝까지 멈추지 않는다. 순서는 이렇다.

1. **DOM을 바꾸기 전**: 바뀌기 전의 스크롤 위치 같은 값을 읽는다. `getSnapshotBeforeUpdate` 가 여기서 실행된다
2. **DOM 변경**: 노드를 넣고, 고치고, 지운다. `componentWillUnmount` 도 이때 실행된다
3. **트리 교체**: `root.current = finishedWork` 로 workInProgress 트리가 current 트리가 된다
4. **Layout**: 바뀐 DOM을 기준으로 `componentDidMount`, `componentDidUpdate`, `useLayoutEffect` 가 실행된다
5. **Passive**: `useEffect` 는 따로 예약되어 나중에 실행된다. 그래서 브라우저가 화면을 먼저 그릴 수 있다

트리 교체가 2와 4 사이에 있는 이유가 있다. `componentWillUnmount` 는 이전 트리를 읽어야 하고, `componentDidMount` 는 새 트리를 읽어야 하기 때문이다.

## Fiber 위에 올라간 기능

React 18 이후의 동시성 기능들은 모두 지금까지 본 구조 위에서 동작한다.

`startTransition(() => setState(...))` 으로 감싼 업데이트에는 우선순위가 낮은 Transition Lane이 붙는다. 그 렌더링 도중 사용자 입력처럼 급한 업데이트가 들어오면, React는 하던 렌더링을 멈추고 급한 것부터 처리한다. 멈춘 작업은 workInProgress 트리에만 있었으므로 사용자가 보는 화면은 그대로다. `isPending` 으로 아직 끝나지 않았다는 것을 알 수 있어서 로딩 표시를 띄울 수 있다.

`useDeferredValue` 도 같은 원리다. 업데이트를 보내는 쪽이 아니라 값을 받는 쪽에서 쓴다는 점이 다르다. 검색창의 글자는 바로 바꾸고, 검색 결과 목록은 나중에 그리는 식이다.

`<Suspense>` 안의 컴포넌트가 데이터를 기다리면, React는 return을 따라 올라가 가장 가까운 Suspense 경계를 찾고 거기에 fallback을 보여준다. 그동안 형제 노드들은 계속 렌더링할 수 있다. sibling으로 바로 옮겨 갈 수 있는 연결 리스트 구조 덕분이다.

## 마치며

React Fiber는 재귀를 반복문으로 바꾸고, 어디까지 했는지를 Fiber 노드라는 객체에 적어 두어, 렌더링을 멈췄다가 이어 갈 수 있게 만든 구조다.

그 위에 연결 리스트로 이은 트리, 두 트리를 번갈아 쓰는 방식, Lane 우선순위, 멈출 수 있는 Render와 멈추지 않는 Commit이 차례로 올라가 있다. 모두 사용자 입력에 더 빨리 반응하기 위한 것이다.

Fiber의 내부 구현은 React 버전이 올라갈 때마다 바뀌고 있어서, 이 글의 코드도 특정 시점의 모습이다. 하지만 작업을 나누고, 우선순위를 매기고, 멈췄다가 이어 간다는 생각은 앞으로도 변하지 않을 것이라 생각한다.

Fiber가 면접에서 외우는 한 줄 정의보다 훨씬 크고, React의 기능들을 떠받치는 구조라는 점이 전달되었기를 바란다. 이 글을 읽는 독자분들도 소스코드를 직접 들여다보며 각자의 이해를 쌓아 가기를 바란다.

:::ref
- [repo] [React 소스코드, ReactFiberWorkLoop.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberWorkLoop.js)
- [repo] [React 소스코드, ReactFiberBeginWork.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberBeginWork.js)
- [repo] [React 소스코드, ReactFiberCompleteWork.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberCompleteWork.js)
- [repo] [React 소스코드, ReactFiberLane.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberLane.js)
- [repo] [React 소스코드, ReactFiber.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiber.js)
- [repo] [React 소스코드, Scheduler.js](https://github.com/facebook/react/blob/main/packages/scheduler/src/forks/Scheduler.js)
- [repo] [Issue #7942, Fiber Principles](https://github.com/facebook/react/issues/7942)
- [docs] [React 18 WG, New Suspense SSR Architecture](https://github.com/reactwg/react-18/discussions/37)
- [docs] [React 18 WG, Concurrent Scheduling](https://github.com/reactwg/react-18/discussions/27)
- [docs] [React v18.0 Blog Post](https://react.dev/blog/2022/03/29/react-v18)
:::
