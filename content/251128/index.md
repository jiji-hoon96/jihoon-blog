---
emoji: 🔁
title: "재시도 버튼이 안 듣는 이유"
seoTitle: "React ErrorBoundary 재시도 버튼이 안 될 때 확인할 세 가지 원인"
date: '2025-11-28'
updatedAt: '2026-12-10'
categories: 프론트엔드 React TanStack-Query 에러핸들링
description: "ErrorBoundary 의 재시도 버튼을 눌러도 같은 fallback 이 다시 뜨는 세 경우를 정리했다. 캐시에 남은 쿼리 에러는 QueryErrorResetBoundary 로, 렌더 에러는 queryFn 검사로, React.lazy 청크 실패는 새로 고침으로 푼다."
keywords: "ErrorBoundary 재시도 안 됨, QueryErrorResetBoundary, retryOnMount, resetErrorBoundary, onReset, React.lazy 청크 로드 실패, useSuspenseQuery 에러, react-error-boundary"
---

`react-error-boundary` 의 fallback 에 재시도 버튼을 달았는데, 눌러도 같은 화면이 다시 뜰 때가 있다. `ErrorBoundary` 는 자기 상태만 처음으로 되돌리고, 실패를 만든 상태는 에러를 던진 쪽에 그대로 남아 있기 때문이다. 이 글은 그런 일이 생기는 세 경우와 각각 푸는 방법을 정리한다.

예시는 TanStack Query 와 `react-error-boundary` 를 함께 쓰는 화면이다. 세 경우는 실패한 상태가 남아 있는 곳이 서로 다르다. 쿼리 캐시, 서버가 준 값, 그리고 `React.lazy` 다.

## 캐시에 남은 쿼리 에러

첫 번째는 쿼리가 실패해서 `ErrorBoundary` 로 간 경우다. 재시도 버튼은 `resetErrorBoundary()` 를 부르고, 이 함수는 `ErrorBoundary` 를 "에러 없음" 상태로 되돌려 안쪽 컴포넌트를 다시 그린다. 다시 그려진 쿼리 훅은 캐시를 읽는데, 그 쿼리는 캐시에 여전히 에러로 남아 있다. 그래서 훅은 다시 요청하지 않고 같은 에러를 바로 던지고, 화면은 다시 fallback 이 된다.

다시 요청하지 않는 것은 TanStack Query 가 그렇게 막아 두었기 때문이다.

```js
if (options.suspense || throwOnError) {
  if (!errorResetBoundary.isReset()) options.retryOnMount = false;
}
```

`useSuspenseQuery` 처럼 에러를 던지는 쿼리는, 리셋 신호가 없으면 다시 그려질 때 요청을 다시 보내지 않는다. 에러를 던지지 않는 `useQuery` 는 여기에 해당하지 않는다. 그리고 이 문제는 처음 불러올 때 실패한 쿼리에서 생긴다. 이미 데이터가 있던 쿼리는 다시 그려질 때 새로 요청한다.

`onReset` 을 빠뜨린 코드도 한참 뒤에 누르면 될 때가 있다. fallback 이 떠 있는 동안 그 쿼리를 쓰는 컴포넌트가 없으니, [TanStack Query 의 기본값](https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults)대로 5분 뒤 캐시에서 지워지기 때문이다. 재현이 들쭉날쭉하다면 이 때문일 수 있다.

![onReset 을 잇지 않으면 재시도가 같은 fallback 으로 되돌아오고, 이으면 다시 요청까지 이어지는 흐름을 비교한 그림](1.png?w=720)

리셋 신호를 보내는 것이 `QueryErrorResetBoundary` 의 `reset` 이다. `reset` 을 부르면 "이번 한 번은 다시 요청해도 된다" 는 표시가 켜지고, 다시 그려진 쿼리 훅은 캐시의 에러를 던지는 대신 요청을 다시 보낸다. 표시는 그 뒤에 쿼리 훅이 다시 끄므로, 재시도는 버튼을 누른 한 번만 일어난다.

그래서 이 `reset` 을 `ErrorBoundary` 의 `onReset` 에 이어 주면 된다. `onReset` 은 재시도 버튼을 눌렀을 때 `ErrorBoundary` 가 안쪽을 다시 그리기 직전에 부르는 함수다. TanStack Query 문서도 이렇게 잇는 코드를 예제로 싣고 있다.

```tsx
export function QueryAsyncBoundary({ children, pendingFallback }: Props) {
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <ErrorBoundary
          onReset={reset}
          fallbackRender={({ error, resetErrorBoundary }) => (
            <ErrorFallback error={error} onRetry={resetErrorBoundary} />
          )}
        >
          <Suspense fallback={pendingFallback}>{children}</Suspense>
        </ErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  )
}
```

`QueryErrorResetBoundary` 로 감싸지 않고 `useQueryErrorResetBoundary()` 로 `reset` 을 꺼내 써도 재시도는 된다. 다만 그때는 [Suspense 가이드](https://tanstack.com/query/latest/docs/framework/react/guides/suspense)가 설명하듯 리셋이 앱 전체에 걸린다.

## 성공한 쿼리의 렌더 에러

두 번째는 서버가 200 으로 예상과 다른 모양의 값을 주고, 그 값을 읽는 렌더가 `TypeError` 를 던지는 경우다. `onReset` 을 이어 두었는데도 재시도가 안 듣는다.

`reset` 이 푸는 것은 에러 상태인 쿼리다. 그런데 이 쿼리는 성공했다. 캐시에는 서버가 준 값이 정상 데이터로 들어 있고, 에러를 낸 것은 그 값을 읽은 렌더다.

그래서 `reset` 은 풀 것이 없고, 다시 그려진 컴포넌트는 캐시의 같은 값을 읽다가 같은 줄에서 또 던진다. 시간이 지나 캐시가 지워져도, 서버가 같은 값을 주는 한 결과는 같다.

고칠 곳은 `queryFn` 이다.

```ts
queryFn: async () => {
  const res = await fetch(`/api/posts/${postId}/comments`)
  const data = await res.json()
  if (!Array.isArray(data.comments)) {
    throw new TypeError('comments 가 배열이 아니다')
  }
  return data.comments
},
```

`res.json()` 의 타입은 `Promise<any>` 라서, 서버가 준 값이 맞는 모양인지는 직접 확인해야 한다. 그 확인을 `queryFn` 에 두면 같은 실패가 쿼리의 에러가 된다. 그러면 캐시에 에러로 남고, `reset` 이 그것을 풀고, 재시도가 다시 요청한다.

`ErrorBoundary` 가 받아 준다고 값 확인을 미루면, 받기는 하는데 되돌릴 수 없는 fallback 이 생긴다.

## 새로 고침만 푸는 lazy

세 번째는 `React.lazy` 가 코드 파일을 받다가 실패한 경우다. 이번에는 실패한 상태를 `lazy` 자신이 들고 있어서, `reset` 도 `queryFn` 도 상관이 없다.

`lazy` 는 한 번 실패하면 그 결과를 기억해 두고, 그 뒤로는 다시 받지 않고 같은 에러를 던진다.

```js
throw payload._result;
```

`lazy()` 는 파일 맨 위에서 한 번만 실행되므로 이 기억은 페이지를 닫을 때까지 남는다. 그래서 `ErrorBoundary` 를 풀고 다시 그려도 같은 에러가 다시 온다.

Vite 처럼 브라우저의 `import()` 로 코드 파일을 받는 빌드에서는, `lazy` 를 새로 만들어 `import()` 를 다시 불러도 소용없는 경우가 많다. 브라우저도 실패한 모듈 주소를 기억해 두고 같은 주소를 다시 받지 않기 때문이다. 이 동작을 바꾸는 [HTML 명세 변경](https://github.com/whatwg/html/pull/10327)이 있었지만, 2026년 10월에 확인했을 때 Chrome 은 아직 반영하지 않았다. webpack 은 실패한 파일을 다시 요청하므로 이 문제가 없다.

브라우저가 다시 받아 주게 되어도 다 풀리지는 않는다. 청크 로드 실패는 네트워크가 끊겨서도 나지만, [Vite 문서](https://vite.dev/guide/build#load-error-handling)가 설명하듯 새 배포가 옛 파일을 지워서도 난다. 지워진 파일은 다시 요청해도 없다. 그래서 이 실패는 페이지를 새로 고치는 것으로 푼다.

원인이 둘 중 무엇인지 화면에서는 알 수 없으므로, fallback 문구도 "새 버전이 나왔다" 고 단정하기보다 새로 고침을 권하는 편이 낫다.

## 마무리

재시도 버튼이 안 듣는다면 버튼이나 `ErrorBoundary` 보다 먼저, 무엇이 에러를 던졌고 그 상태가 어디에 남아 있는지를 보면 된다. 쿼리 캐시에 남은 에러는 `reset` 을 `onReset` 에 이어서 풀고, 서버 값을 읽다 난 렌더 에러는 `queryFn` 에서 미리 쿼리의 에러로 바꿔서 풀고, `lazy` 의 실패는 새로 고침으로 푼다.

`ErrorBoundary` 를 화면의 어디에 몇 개 둘지, 재시도 버튼을 아예 달지 않을 실패는 무엇인지는 [ErrorBoundary 배치](/251203)에서 다룬다.

:::ref
- [docs] [TanStack Query, QueryErrorResetBoundary](https://tanstack.com/query/latest/docs/framework/react/reference/QueryErrorResetBoundary)
- [repo] [bvaughn/react-error-boundary](https://github.com/bvaughn/react-error-boundary)
:::
