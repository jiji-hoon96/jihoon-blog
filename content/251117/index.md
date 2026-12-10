---
emoji: 🛡️
title: '에러 전이'
seoTitle: "프론트엔드 에러 전이 경로, ErrorBoundary 와 throwOnError 가 받는 것"
date: '2025-11-17'
updatedAt: '2026-12-10'
categories: 프론트엔드 React TanStack-Query 에러핸들링
description: '같은 에러를 일곱 자리에서 던져 보면 넷만 ErrorBoundary 에 닿는다. 렌더, useEffect, 서버 응답, TanStack Query, 라우터 loader, lazy, 이벤트 핸들러에서 난 에러가 각각 누구에게 가는지, 받지 못한 에러는 어디로 가는지 정리했다.'
keywords: "프론트엔드 에러 핸들링, 에러 전파, React ErrorBoundary, ErrorBoundary 가 못 잡는 것, startTransition 에러, unhandledrejection, window onerror, React 19 onCaughtError, TanStack Query throwOnError, useSuspenseQuery 에러, react-router ErrorBoundary loader, React.lazy 청크 로드 실패, fetch 는 404 에 거부하지 않는다"
---

React 에서 같은 `new Error('boom')` 을 일곱 자리에서 던져 보면, `ErrorBoundary` 에 닿는 것은 넷뿐이다. 나머지 셋은 `ErrorBoundary` 안에서 던졌는데도 그냥 지나쳐 브라우저 전역으로 나간다. 이 글은 그 차이가 왜 생기는지, 그리고 서버 실패나 페이지 전환 실패는 누가 받는지를 정리한다.

제목의 "전이" 는 던진 에러가 어디까지 올라가서 누가 받는지를 말한다. 던진 자리와 받는 자리가 늘 같지는 않다. `ErrorBoundary` 를 화면마다 둘러 두면 빈틈이 없어 보이지만, 무엇이 실제로 거기에 닿는지는 따로 알아야 한다.

아래 위젯에서 왼쪽의 자리를 고르면 점선 상자 안에서 실제로 에러가 던져진다. 점선 상자가 `ErrorBoundary` 이고, 에러를 받으면 안쪽이 fallback 으로 바뀐다. 받지 못한 에러는 화면에 아무 변화가 없으므로, 위젯이 그 에러가 어디로 갔는지 아래에 적어 준다.

:::widget-error-propagation
:::

## ErrorBoundary 가 받는 것

`ErrorBoundary` 는 React 가 트리 안에서 잡아서 넘겨준 에러만 받는다. 그 정체는 메서드 두 개를 가진 클래스 컴포넌트다.

```js
static getDerivedStateFromError(e) { ... }
componentDidCatch(e, t) { ... }
```

`getDerivedStateFromError` 는 fallback 을 그릴 상태를 만들고, `componentDidCatch` 는 로그를 남기는 일을 맡는다. `react-error-boundary` 같은 라이브러리도 이 클래스를 한 번 만들어 감춰 둔 것이다.

React 문서는 `ErrorBoundary` 가 받지 않는 것을 이렇게 적어 두었다.

::::quote
:::translation
이벤트 핸들러, 서버 렌더링, `ErrorBoundary` 자신이 던진 것, 비동기 코드(예를 들어 `setTimeout` 이나 `requestAnimationFrame` 콜백); 예외가 하나 있는데 `useTransition` 훅이 돌려주는 `startTransition` 함수다. 그 transition 함수 안에서 던진 것은 Error Boundary 가 잡는다.
:::

:::original
Event handlers, Server side rendering, Errors thrown in the error boundary itself (rather than its children), Asynchronous code (e.g. `setTimeout` or `requestAnimationFrame` callbacks); an exception is the usage of the `startTransition` function returned by the `useTransition` Hook. Errors thrown inside the transition function are caught by error boundaries
:::
::::

위젯의 결과도 이 문장과 같다. 렌더 중, `useEffect` 안, `startTransition` 안, `lazy` 의 import 실패는 `ErrorBoundary` 로 간다. `onClick` 핸들러, `setTimeout` 콜백, 처리하지 않은 Promise 거부는 `window` 로 간다.

![던진 자리 일곱 개 중 넷은 ErrorBoundary 로, 셋은 window 로 가는 그림](1.png?w=720)

갈리는 기준은 그 코드가 실행될 때 React 가 옆에 있느냐다. `startTransition` 안의 작업은 React 가 직접 실행하므로 에러가 나면 잡아서 트리로 돌려보낼 수 있다. `setTimeout` 콜백은 React 와 상관없이 나중에 브라우저가 실행하므로 React 가 잡을 수 없다.

함수 컴포넌트로는 `ErrorBoundary` 를 만들 수 없다는 것도 알아 둘 만하다. 에러가 나면 React 는 부모 쪽으로 올라가며 받을 컴포넌트를 찾는데, 클래스 컴포넌트에서만 멈추고 함수 컴포넌트는 지나친다. 그림의 숫자는 React 가 컴포넌트 종류마다 붙이는 번호다.

![에러가 함수 컴포넌트 둘을 지나쳐 클래스 컴포넌트 ErrorBoundary 에서 멈추는 그림](2.png?w=720)

그래서 함수 컴포넌트에 `getDerivedStateFromError` 를 붙여도 불리지 않는다. 받을 곳을 찾지 못한 에러는 루트까지 올라가고, React 는 화면 전체를 걷어낸다.

## 타입 검사가 끝나는 자리

타입 에러는 사용자에게 닿지 않는다. 빌드에서 막히고, 막힌 코드는 배포되지 않기 때문이다. 문제는 타입 검사가 어디까지 지켜 주느냐다.

```ts
async function getComments(postId: string): Promise<Comment[]> {
  const res = await fetch(`/api/posts/${postId}/comments`)
  const data = await res.json()
  return data.comments
}
```

반환 타입에 `Promise<Comment[]>` 라고 적었으니 이 함수를 부르는 코드는 배열을 받는다고 믿는다. 그런데 `res.json()` 의 타입은 `Promise<any>` 다. 서버가 실제로 무엇을 줬는지 컴파일러는 모르고, 그 뒤에 적은 타입은 아무도 확인하지 않은 약속일 뿐이다.

그래서 서버가 200 으로 `{ comments: null }` 을 주면, `comments.length` 를 읽는 줄이 렌더 중에 `TypeError` 를 던진다. HTTP 도 성공했고 타입 검사도 통과했는데 화면이 깨진다.

**타입 검사가 끝나는 자리에 런타임 검사를 둬야 한다.** 그 검사를 어디에 두느냐에 따라 같은 실패가 다른 곳으로 간다. 렌더에서 읽다가 터지면 렌더 에러가 되어 `ErrorBoundary` 로 가고, 데이터를 받는 함수에서 먼저 검사해 던지면 그 요청의 실패가 된다.

## 렌더와 useEffect

React 트리 안에서 던진 에러는 가장 가까운 `ErrorBoundary` 가 받는다. 렌더 중에 `null` 의 속성을 읽거나 배열이 아닌 값에 `map` 을 부르면 항상 이쪽이다.

`useEffect` 안에서 던진 에러도 받는다. effect 는 React 가 직접 실행하기 때문이다. 하지만 effect 안에서 건 타이머는 다르다.

```tsx
useEffect(() => {
  throw new Error('boom')          // ErrorBoundary 가 받는다
}, [])

useEffect(() => {
  setTimeout(() => {
    throw new Error('boom')        // ErrorBoundary 를 지나친다
  }, 0)
}, [])
```

두 코드 모두 같은 `useEffect` 안에 있다. 그런데 두 번째의 콜백은 나중에 브라우저가 실행하므로 `ErrorBoundary` 에 닿지 않는다. 코드가 어디에 적혀 있는지보다 누가 실행하는지가 중요하다.

## 서버 데이터

서버가 실패해도 에러가 저절로 던져지지는 않는다. 프론트엔드에서 실패 처리가 까다로운 곳이 여기다.

### fetch 와 서버 오류

`fetch` 는 네트워크가 끊기는 것처럼 요청 자체가 실패할 때만 거부된다. 서버가 404 나 500 으로 응답해도 `fetch` 입장에서는 응답을 받았으니 성공이다. 그래서 `fetch` 만 쓰면 500 응답은 아무도 모르고 지나간다. `axios` 는 이런 응답에 알아서 던지지만 `fetch` 는 그렇지 않다.

서버 실패를 에러로 바꾸는 일은 직접 해야 한다.

```ts
const response = await fetch('/todos/' + todoId)
if (!response.ok) {
  throw new Error('Network response was not ok')
}
```

이 세 줄이 없으면 아래 내용은 의미가 없다. 던지지 않은 에러는 어디로도 가지 않는다.

### 같은 500 이 가는 다섯 곳

TanStack Query 를 쓰면, 같은 500 한 번이 훅을 어떻게 불렀느냐에 따라 다섯 곳으로 나뉜다. 아래는 옵션을 건드리지 않았을 때 이야기다.

`useQuery` 는 에러를 던지지 않는다. 실패는 `query.error` 에 담기고 컴포넌트는 평소처럼 렌더된다. 바깥의 `ErrorBoundary` 는 실패가 있었는지 모른다.

`useSuspenseQuery` 는 던지지만, 캐시에 보여줄 데이터가 없을 때만 던진다. 판정은 한 줄이다.

```js
const defaultThrowOnError = (_error, query) => query.state.data === void 0;
```

처음 들어온 사용자는 캐시가 비어 있으니 실패하면 fallback 을 본다. 반면 이미 화면을 보고 있던 사용자가 다른 탭에 갔다 돌아와서 다시 받다가 실패하면, 캐시에 옛 데이터가 있으니 던지지 않는다. 화면은 옛 값을 그대로 보여주고, 실패했다는 표시도 없다. 화면이 깨지지 않으니 대체로 괜찮은 동작이지만, 사용자가 실패를 모른다는 점은 알고 골라야 한다.

mutation 이 돌려주는 두 함수는 `ErrorBoundary` 로 가지 않는다. `mutate` 는 실패해도 에러를 던지지 않고, 실패는 `mutation.error` 에 담긴다.

```js
observer.mutate(args[0], args[1]).catch(noop);
```

`mutateAsync` 는 실패를 `await` 한 자리로 돌려주므로, 거기서 `catch` 로 받아야 한다. 렌더 중에 던지는 것이 아니므로 이쪽도 `ErrorBoundary` 와는 상관이 없다.

`useQuery` 와 `useMutation` 에 `throwOnError` 옵션을 켜면 실패했을 때 렌더 중에 던지고, 그러면 `ErrorBoundary` 로 간다. `useSuspenseQuery` 는 이 옵션을 넘겨도 무시하고 위의 판정을 쓴다.

![서버 500 하나가 useQuery, useSuspenseQuery, throwOnError 를 켠 훅, mutate, mutateAsync 를 거쳐 다섯 곳으로 나뉘고, 그중 둘만 ErrorBoundary 로 가는 그림](3.png?w=720)

정리하면 같은 500 이 `query.error`, `mutation.error`, 호출한 자리의 `catch`, 그리고 `ErrorBoundary` 두 경우로 간다. `ErrorBoundary` 로 가는 것은 `useSuspenseQuery` 가 캐시 없이 실패했을 때와 `throwOnError` 를 켰을 때뿐이다. **실패의 종류보다 훅을 부른 방식이 실패가 갈 곳을 정한다.**

## 페이지 전환

화면을 옮길 때 나는 실패는 React 트리 밖에서 나느냐 안에서 나느냐로 갈린다.

### 트리 밖의 loader

React Router 의 `loader` 는 화면을 그리기 전에 실행되는 함수다. React 컴포넌트가 아니므로 `react-error-boundary` 로 아무리 감싸도 loader 의 실패는 받을 수 없다.

대신 라우터가 자기 `ErrorBoundary` 를 따로 갖는다. 라우트에 `ErrorBoundary` 를 붙여 두면, 실패했을 때 라우터가 실패한 라우트에서 가장 가까운 것을 골라 그린다. 아래쪽 라우트에 하나 더 붙이면 fallback 이 그려지는 범위가 그만큼 좁아진다.

라우트 `ErrorBoundary` 는 에러를 props 로 받지 않고 `useRouteError()` 로 꺼낸다. 서버가 준 상태 코드가 실린 에러인지는 `isRouteErrorResponse(error)` 로 확인한다.

### 트리 안의 lazy 실패

`lazy(() => import('./Tab'))` 처럼 코드를 나중에 받는 경우는 반대다. `import()` 가 실패하면 React 가 받아서 가장 가까운 `ErrorBoundary` 로 넘긴다. 위젯의 네 번째 버튼이 이 경우다.

원인 중 하나는 배포다. 새로 배포하면 옛 코드 파일이 사라지는데, 배포 전에 열어 둔 화면은 여전히 옛 파일 주소를 들고 있다. 그 상태로 그 코드를 요구하면 `import()` 가 실패한다.

그리고 `lazy` 는 한 번 실패하면 그 결과를 기억해 두고, 그 뒤로는 다시 받지 않고 같은 에러를 던진다.

```js
throw payload._result;
```

그래서 `ErrorBoundary` 를 풀고 다시 그려도 같은 에러가 다시 온다. 이 실패를 되돌리는 방법은 페이지를 새로 고치는 것뿐이다.

같은 페이지 전환인데 loader 의 실패는 라우터가 받고 `lazy` 의 실패는 React 가 받는다. 이 둘을 구분하지 않고 `ErrorBoundary` 를 놓으면 둘 중 하나는 받을 곳이 없다.

## 전역 핸들러

`ErrorBoundary` 가 받지 못한 셋은 브라우저의 전역 이벤트로 간다. 이벤트 핸들러와 `setTimeout` 콜백에서 던진 에러는 `window` 의 `error` 이벤트로, 처리하지 않은 Promise 거부는 `unhandledrejection` 이벤트로 간다. 에러 모니터링 도구가 브라우저 에러를 모으는 곳도 대부분 여기다.

React 19 는 `createRoot` 에 에러를 받는 옵션 셋을 더했다.

| 옵션 | 언제 부르나 |
|---|---|
| `onCaughtError` | `ErrorBoundary` 가 에러를 잡았을 때 |
| `onUncaughtError` | 에러를 잡은 `ErrorBoundary` 가 없을 때 |
| `onRecoverableError` | React 가 스스로 복구했을 때 |

**전역 핸들러가 에러를 받았다고 화면이 복구되지는 않는다.** `onClick` 에서 던진 에러를 `window` 가 받아 모니터링 도구로 보내도, 사용자 눈에는 버튼이 그냥 안 눌린 것으로 보인다.

## 마무리

`ErrorBoundary` 는 React 가 실행하는 코드에서 난 에러만 받는다. 이벤트 핸들러와 타이머는 그 밖이고, 서버 실패는 직접 던져야 에러가 되며, 던진 뒤에도 훅을 어떻게 불렀느냐에 따라 받는 곳이 달라진다. loader 의 실패는 라우터가, `lazy` 의 실패는 React 가 받고, 아무도 받지 못한 에러는 전역 핸들러로 가지만 화면은 그대로다.

그래서 `ErrorBoundary` 를 놓기 전에, 화면에서 실패할 수 있는 자리를 적고 각각이 어디로 가는지 표시해 보면 좋겠다. 표시되지 않는 자리가 빈틈이다.

받을 곳마다 `ErrorBoundary` 를 어떻게 나눠 둘지는 [ErrorBoundary 배치](/251203)에서, fallback 의 다시 시도 버튼이 안 듣는 경우는 [재시도 버튼이 안 듣는 이유](/251128)에서 다룬다.

:::ref
- [docs] [React, Component 의 Error Boundary](https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary)
- [docs] [React, createRoot 의 에러 콜백](https://react.dev/reference/react-dom/client/createRoot)
- [docs] [React, lazy](https://react.dev/reference/react/lazy)
- [docs] [React Router, Error Boundaries](https://reactrouter.com/how-to/error-boundary)
- [docs] [TanStack Query, Query Functions](https://tanstack.com/query/latest/docs/framework/react/guides/query-functions)
- [docs] [MDN, unhandledrejection](https://developer.mozilla.org/en-US/docs/Web/API/Window/unhandledrejection_event)
- [docs] [MDN, fetch](https://developer.mozilla.org/en-US/docs/Web/API/Window/fetch)
- [docs] [axios, Error handling](https://axios.rest/pages/advanced/error-handling)
- [repo] [bvaughn/react-error-boundary](https://github.com/bvaughn/react-error-boundary)
:::
