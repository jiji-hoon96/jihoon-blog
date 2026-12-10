---
emoji: 🧱
title: 'ErrorBoundary 배치'
seoTitle: "프론트엔드 ErrorBoundary 배치, 라우트와 화면과 영역으로 나누는 기준"
date: '2025-12-03'
updatedAt: '2026-12-10'
categories: 프론트엔드 React TanStack-Query 에러핸들링
description: "React Router 와 TanStack Query 를 쓰는 화면에서 ErrorBoundary 를 어디에 몇 개 둘지 정하는 기준을 정리했다. 실패했을 때 화면에 무엇이 남아야 하는지로 층을 나누고, 층마다 fallback 을 하나로 맞추고, 재시도 버튼과 재시도 조건을 고른다."
keywords: "React ErrorBoundary 위치, 중첩 라우트 ErrorBoundary, ErrorBoundary 설계, fallbackRender, useRouteError, revalidate, useSuspenseQuery 에러 처리, TanStack Query retry 조건"
---

React Router 와 TanStack Query 로 화면을 만들다 보면, 실패를 라우트의 `ErrorBoundary` 에서 받을지, `react-error-boundary` 로 받을지, `useQuery` 의 `isError` 로 받을지 정해야 한다. 이 글은 `ErrorBoundary` 를 어디에 몇 개 둘지 정하는 기준과, 자리마다 fallback 과 재시도를 맞추는 방법을 정리한다.

결론부터 말하면 `ErrorBoundary` 의 개수는 두 가지가 정한다. 그것이 실패했을 때 화면에 무엇이 남아야 하는지, 그리고 무엇이 에러를 던지는지다.

## 남겨야 할 화면 범위

`ErrorBoundary` 를 어디에 둘지 고민할 때 보통 어느 컴포넌트를 감쌀지를 생각한다. 그런데 감쌀 수 있는 컴포넌트는 언제나 여러 개고, 어느 것을 골라도 코드는 돌아간다. 그래서 이 질문으로는 답이 나오지 않는다.

대신 "이게 실패하면 화면에 무엇이 남아야 하나" 를 묻는다. 실패하면 `ErrorBoundary` 가 감싼 부분이 통째로 fallback 으로 바뀌기 때문이다. 감싼 만큼이 사라지므로, `ErrorBoundary` 의 위치는 사라져도 되는 범위로 정한다.

답은 자리마다 다르다. 화면의 뼈대가 되는 데이터가 없으면 그 화면은 의미가 없다. 반대로 곁가지 목록 하나가 실패했다고 화면 전체를 가리면, 사용자는 멀쩡히 볼 수 있던 나머지를 잃는다. 되돌리기 어려운 동작이 실패했다면 버튼을 누른 그 자리에서 알려야 한다.

그래서 받는 자리를 네 단계로 나눈다.

| 층 | 무엇을 받나 | 무엇으로 되돌리나 |
|---|---|---|
| 라우트 | loader 가 던진 것, 아래에서 아무도 안 받은 것 | `revalidate()` |
| 화면 | 렌더 중에 던진 것 | `resetErrorBoundary()` |
| 영역 | 그 영역 안에서 던진 것 | `resetErrorBoundary()` |
| 컴포넌트 안 | `useQuery` 와 mutation 의 실패 | `refetch()`, 토스트 |

![라우트, 화면, 영역 ErrorBoundary 가 겹겹이 놓이고 실패마다 받는 층이 다른 것을 보여주는 그림](1.png?w=720)

라우트 층만 라우터가 제공하는 `ErrorBoundary` 다. 화면과 영역은 같은 `react-error-boundary` 를 다른 자리에 둔 것이고, 컴포넌트 안은 `ErrorBoundary` 없이 컴포넌트가 직접 실패 화면을 그리는 것이다.

## 세 층이 다 필요한 이유

`react-error-boundary` 를 쓰면 라우트의 `ErrorBoundary` 는 지워도 될 것처럼 보인다. 이름이 같으니 하는 일도 같아 보인다. 그런데 라우트, 화면, 영역 중 어느 것을 지워도 문제가 생긴다.

### loader 의 실패

`react-error-boundary` 는 React 트리 안에서 던진 에러만 받는다. loader 는 화면을 그리기 전에 트리 밖에서 실행되는 함수라서, 아무리 감싸도 loader 의 실패는 받지 못한다. 에러가 던진 자리에 따라 어디로 가는지는 [에러 전이](/251117)에 정리해 두었다.

그래서 loader 를 쓰는 라우트가 하나라도 있으면 라우트 `ErrorBoundary` 를 지울 수 없다. 지우면 그 실패는 받을 곳이 없다.

### 쿼리 캐시

반대로 라우트 `ErrorBoundary` 만으로도 부족하다. 라우트 `ErrorBoundary` 의 재시도는 `revalidate()` 인데, 이 함수는 loader 를 다시 실행할 뿐 쿼리 캐시는 건드리지 않는다.

loader 가 없는 화면에서 `useSuspenseQuery` 가 실패하면, 그 에러도 결국 라우트 `ErrorBoundary` 가 받기는 한다. 하지만 재시도를 눌러도 다시 실행할 loader 가 없고, 캐시에 남은 에러도 그대로다. **받는 것과 되돌리는 것은 따로 챙겨야 한다.** 둘을 같이 보지 않으면 받기는 하는데 아무도 되돌리지 못하는 fallback 이 생긴다.

### 아래쪽 ErrorBoundary

세 번째는 너무 많이 잃는 문제다. 라우터는 실패한 라우트에서 위로 올라가며 `ErrorBoundary` 를 가진 첫 라우트를 고르고, 아무 데도 없으면 루트의 것을 쓴다.

루트가 받으면 화면 전체가 사라진다. 실패한 것은 안쪽 영역 하나뿐인데 헤더와 메뉴까지 같이 없어진다. 자식 라우트에 `ErrorBoundary` 를 붙이면 fallback 이 그 자식 라우트 자리에만 그려진다.

그래서 아래에 `ErrorBoundary` 를 하나 더 두는 것은 같은 실패를 두 번 받는 일이 아니다. 어디까지 지울지를 정하는 일이다.

## 영역 ErrorBoundary 와 useQuery

층을 나누고 나면 마지막으로 정할 것이 있다. 없어도 화면이 성립하는 영역 하나를 `ErrorBoundary` 로 받을지, 그 컴포넌트 안에서 받을지다. 어느 쪽이든 그 영역만 잃고 나머지는 지킨다. 다른 점은 그 자리에 무엇을 대신 그리느냐다.

`ErrorBoundary` 로 받으면 코드가 줄어든다. 안에서 `useSuspenseQuery` 를 쓰면 로딩은 바깥 `Suspense` 가, 실패는 바깥 `ErrorBoundary` 가 맡으므로 컴포넌트는 데이터가 있을 때만 그리면 된다. 아래의 `QueryAsyncBoundary` 는 `Suspense` 와 `ErrorBoundary`, 그리고 재시도에 필요한 TanStack Query 의 `QueryErrorResetBoundary` 를 하나로 묶은 컴포넌트다.

```tsx
<section>
  <h2>댓글</h2>
  <QueryAsyncBoundary pendingFallback={<p>불러오는 중</p>}>
    <CommentList postId={postId} />
  </QueryAsyncBoundary>
</section>
```

대신 실패하면 그 영역이 통째로 fallback 으로 바뀐다. 목록처럼 통째로 사라져도 남길 것이 없는 자리라면 문제가 없다.

컴포넌트 안에서 받으면 반대다. `useQuery` 를 쓰고 로딩, 실패, 빈 결과, 결과 네 가지를 직접 그린다. 분기는 늘지만 그 자리에 맞는 문구와 버튼을 둘 수 있다. 실패한 한 줄에만 작은 재시도 버튼을 붙이고 싶다면 이쪽이다.

**영역이 통째로 사라져도 되면 `ErrorBoundary` 로, 그 자리에 맞춘 문구나 동작이 필요하면 `useQuery` 로 받는다.** `useQuery` 로 받기로 했다면 네 가지 상태를 모두 다뤄야 한다.

```tsx
const { data, isPending, isError, refetch, isRefetching } = useQuery(commentsOptions(postId))

if (isPending) return <p>불러오는 중</p>

if (isError) {
  return (
    <div role="alert">
      <p>댓글을 불러오지 못했어요</p>
      <button onClick={() => refetch()} disabled={isRefetching}>재시도</button>
    </div>
  )
}

if (data.length === 0) return <p>아직 댓글이 없어요</p>
```

`isError` 를 빠뜨리면 실패가 빈 결과처럼 보인다. 실패한 쿼리의 `data` 는 `undefined` 인데, `data == null || data.length === 0` 같은 검사는 `undefined` 와 빈 배열을 구분하지 않기 때문이다. 서버가 500 을 주고 있는데 화면에는 "아직 댓글이 없어요" 가 뜬다.

## 층마다 같은 fallback

층을 넷으로 나누면 사용자가 보는 실패 화면도 넷이 될 수 있다. 그래서 fallback 컴포넌트 하나를 모든 층이 같이 쓰게 만든다. 라우트 `ErrorBoundary` 와 `react-error-boundary` 는 에러를 전달하는 방식이 달라서, 그 차이를 맞춰 줘야 한다.

라우트 `ErrorBoundary` 는 에러를 넘겨받지 않고 `useRouteError()` 로 직접 읽는다. 재시도 함수도 스스로 가져온다.

```tsx
export function RootErrorBoundary() {
  const error = useRouteError()
  const { revalidate, state } = useRevalidator()

  return <ErrorFallback error={error} onRetry={revalidate} retrying={state === 'loading'} />
}
```

`react-error-boundary` 는 반대로 에러와 재시도 함수를 자기가 들고 있어서 fallback 에 넘겨줘야 한다. 넘기는 방법은 세 가지다.

- **`fallback`**: 완성된 엘리먼트를 그대로 그린다. 에러도 재시도 함수도 넘기지 않으므로 고정된 문구만 보여줄 때 쓴다
- **`FallbackComponent`**: 컴포넌트에 `error` 와 `resetErrorBoundary` 를 props 로 넘긴다. props 이름이 정해져 있어서 받는 쪽이 그 이름을 써야 한다
- **`fallbackRender`**: 함수를 받아 그 자리에서 그린다. 넘길 때 이름을 바꿀 수 있다

필자는 `fallbackRender` 를 골랐다. 그 자리에서 `resetErrorBoundary` 를 `onRetry` 로 바꿔 넘길 수 있기 때문이다.

```tsx
<ErrorBoundary
  onReset={reset}
  fallbackRender={({ error, resetErrorBoundary }) => (
    <ErrorFallback error={error} onRetry={resetErrorBoundary} />
  )}
>
```

이렇게 하면 `ErrorFallback` 은 `error` 와 `onRetry` 만 아는 컴포넌트가 된다. 재시도가 `revalidate` 인 라우트 층과 `resetErrorBoundary` 인 화면, 영역 층이 같은 fallback 을 쓰므로, 층이 넷이어도 사용자가 보는 실패 화면은 하나다.

코드의 `reset` 은 `QueryErrorResetBoundary` 가 내려주는 함수다. 이것을 `onReset` 에 잇지 않으면 재시도를 눌러도 쿼리가 다시 요청되지 않는다.

## 재시도를 붙이지 않을 실패

재시도 버튼을 달아도 모든 실패가 풀리지는 않는다. `ErrorBoundary` 는 자기 상태만 되돌리고, 실패한 상태는 에러를 던진 쪽에 남기 때문이다. 쿼리 에러는 `reset` 을 이어야 풀리고, 서버가 준 값을 읽다 난 렌더 에러는 `queryFn` 에서 미리 검사해야 풀리고, `React.lazy` 의 청크 로드 실패는 새로 고침으로만 풀린다. 세 경우는 [재시도 버튼이 안 듣는 이유](/251128)에 따로 정리했다.

풀리지 않는 실패에 재시도 버튼을 보여주면, 사용자에게 소용없는 행동을 시키는 셈이다. 404 에서 재시도를 눌러도 같은 404 가 오고, 권한이 없어 받은 403 도 같다.

그래서 공유하는 fallback 안에서 실패를 한 번 나눈다.

```tsx
function describe(error: unknown) {
  if (isChunkLoadError(error)) {
    return { title: '페이지를 새로 고쳐 주세요', description: '새로 고침하면 이어서 볼 수 있어요.', action: 'reload' }
  }

  const status = isHttpError(error) ? error.status : isRouteErrorResponse(error) ? error.status : undefined

  if (status === 404) {
    return { title: '찾을 수 없어요', description: '주소가 바뀌었거나 삭제된 항목이에요.', action: null }
  }
  if (status !== undefined && status >= 400 && status < 500) {
    return { title: '요청을 처리할 수 없어요', description: '입력한 내용을 다시 확인해 주세요.', action: null }
  }
  return { title: '불러오지 못했어요', description: '잠시 후 다시 시도해 주세요.', action: 'retry' }
}
```

라우트 층과 다른 층이 fallback 을 같이 쓰므로, 이 함수는 라우터가 던진 에러와 직접 만든 HTTP 에러를 모두 받는다. 둘은 상태 코드를 읽는 방법이 달라서 `isRouteErrorResponse` 도 같이 쓴다.

처음부터 분기를 크게 만들 필요는 없다. 다시 눌러서 결과가 달라질 실패와 그렇지 않은 실패만 나눠 두면 된다.

## 재시도 조건

`ErrorBoundary` 는 TanStack Query 의 자동 재시도가 모두 끝난 뒤에야 실패를 본다. 그래서 몇 번, 어떤 실패를 다시 시도할지도 `ErrorBoundary` 설계에 들어간다.

기본값은 쿼리와 mutation 이 다르다. 쿼리는 브라우저에서 세 번 다시 시도하고, mutation 은 다시 시도하지 않는다. 되돌리기 어려운 동작에 재시도가 없는 것은 안전한 기본값이다. 다만 같은 요청을 두 번 보내도 결과가 같은 동작이라면 한 번쯤 더 보내는 편이 사용자에게 낫다.

그래서 쿼리와 mutation 에 같은 조건을 적어 둔다.

```ts
const MAX_RETRY = 2

export function retryOnServerError(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_RETRY) return false
  return !isHttpError(error) || error.status >= 500
}
```

`failureCount` 는 첫 실패 때 0 이므로, `MAX_RETRY` 가 2 면 처음 요청까지 세 번 보내고 멈춘다.

이 조건은 4xx 를 다시 시도하지 않는다. 요청 자체가 틀렸으니 몇 번 보내도 같은 답이 온다. 그리고 재시도 사이의 대기 시간이 1초, 2초로 늘어나서, 두 번만 다시 시도해도 3초가 지난다. 4xx 까지 다시 시도하면 고칠 수 없는 실패를 사용자에게 3초 늦게 보여주는 셈이다.

렌더 에러와 청크 실패에는 이 대기가 없다. 요청을 다시 보내지 않으니 던지는 순간 `ErrorBoundary` 가 받는다. 그래서 같은 fallback 이 어떤 실패에는 3초 뒤에, 어떤 실패에는 바로 뜬다.

재시도를 켜기 전에는 그 요청을 두 번 보내도 괜찮은지 확인한다. 서버가 그것을 보장하지 않으면 재시도가 오히려 버그를 만든다.

## 마무리

`ErrorBoundary` 의 위치는 실패했을 때 사라져도 되는 범위로 정한다. 라우트, 화면, 영역 세 층은 각자 받는 실패와 되돌리는 방법이 달라서 어느 하나를 지우면 빈틈이 생긴다. 영역은 통째로 사라져도 되면 `ErrorBoundary` 로, 그 자리의 문구가 필요하면 `useQuery` 로 받는다. `fallbackRender` 로 재시도 함수의 이름을 맞추면 층이 달라도 fallback 은 하나가 되고, 그 fallback 안에서 다시 눌러 풀리는 실패에만 재시도 버튼을 보여준다.

화면이 한두 개인 제품이라면 `ErrorBoundary` 하나와 토스트로 충분할 수 있다. 층의 개수는 제품이 정한다. 다만 몇 개를 두든 loader 의 실패는 트리의 `ErrorBoundary` 로 가지 않고, 재시도는 던진 쪽의 상태를 풀어야 듣는다. 층은 줄일 수 있어도 이 두 가지는 그대로 남는다.

:::ref
- [docs] [TanStack Query, QueryErrorResetBoundary](https://tanstack.com/query/latest/docs/framework/react/reference/QueryErrorResetBoundary)
- [docs] [TanStack Query, Suspense](https://tanstack.com/query/latest/docs/framework/react/guides/suspense)
- [docs] [React Router, Error Boundaries](https://reactrouter.com/how-to/error-boundary)
- [repo] [bvaughn/react-error-boundary](https://github.com/bvaughn/react-error-boundary)
- [article] [TkDodo, React Query Error Handling](https://tkdodo.eu/blog/react-query-error-handling)
- [article] [TkDodo, Mastering Mutations in React Query](https://tkdodo.eu/blog/mastering-mutations-in-react-query)
:::
