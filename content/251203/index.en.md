---
emoji: 🧱
title: 'Placing ErrorBoundary'
seoTitle: "Where to Place ErrorBoundary: Route, Screen, and Region"
date: '2025-12-03'
updatedAt: '2026-12-10'
categories: frontend React TanStack-Query error-handling
description: "How many ErrorBoundaries to use and where, with React Router and TanStack Query: layers by what must stay on screen, one shared fallback, and retry rules."
keywords: "React ErrorBoundary placement, nested route ErrorBoundary, ErrorBoundary design, fallbackRender, useRouteError, revalidate, useSuspenseQuery error handling, TanStack Query retry condition"
locale: en
translationOf: '251203'
sourceHash: 08d958cc3aeddda447236522a832086452cc2ddf1c4726d0d0190819e9f1f786
---

When you build screens with React Router and TanStack Query, you have to decide whether to receive a failure in the route's `ErrorBoundary`, with `react-error-boundary`, or with `useQuery`'s `isError`. This post covers the criteria for deciding where to put `ErrorBoundary` and how many, and how to line up the fallback and retry for each spot.

To give the conclusion first, two things decide how many `ErrorBoundary` you need: what must stay on screen when something fails, and what throws the error.

## How much of the screen must stay

When thinking about where to put an `ErrorBoundary`, people usually think about which component to wrap. But there are always several components you could wrap, and whichever you pick, the code runs. So this question doesn't produce an answer.

Instead, ask "if this fails, what must stay on screen?" On failure, the part an `ErrorBoundary` wraps is replaced wholesale by the fallback. Whatever is wrapped disappears, so you decide the position of an `ErrorBoundary` by the range that is allowed to disappear.

The answer differs by spot. If the data that forms the backbone of a screen is missing, that screen is meaningless. On the other hand, if one side list fails and you cover the whole screen, the user loses the rest that they could have seen just fine. If an action that's hard to undo fails, you should tell the user right where they pressed the button.

So the receiving spots are split into four levels.

| Layer | What it receives | How it recovers |
|---|---|---|
| Route | What the loader threw, and what nobody below received | `revalidate()` |
| Screen | What was thrown during render | `resetErrorBoundary()` |
| Region | What was thrown inside that region | `resetErrorBoundary()` |
| Inside the component | Failures of `useQuery` and mutations | `refetch()`, toast |

![Route, screen and region ErrorBoundaries nested in layers, with each failure received by a different layer](1.png?w=720)

Only the route layer is an `ErrorBoundary` provided by the router. Screen and region are the same `react-error-boundary` placed in different spots, and inside the component means the component draws the failure state itself, with no `ErrorBoundary`.

## Why all three layers are needed

If you use `react-error-boundary`, it looks like you could delete the route's `ErrorBoundary`. They have the same name, so they seem to do the same job. But deleting any one of route, screen, or region causes a problem.

### loader failures

`react-error-boundary` only receives errors thrown inside the React tree. A loader is a function that runs outside the tree before the screen is drawn, so no matter how you wrap it, it can't receive a loader failure. Where an error goes depending on where it's thrown is laid out in [Error Propagation](/251117).

So if even one route uses a loader, you can't delete the route `ErrorBoundary`. Delete it and that failure has nowhere to be received.

### The query cache

Conversely, the route `ErrorBoundary` alone isn't enough either. The route `ErrorBoundary`'s retry is `revalidate()`, and this function only runs the loader again; it doesn't touch the query cache.

If `useSuspenseQuery` fails on a screen with no loader, that error does eventually get received by the route `ErrorBoundary`. But pressing retry has no loader to rerun, and the error left in the cache stays too. **Receiving and recovering have to be taken care of separately.** If you don't look at both together, you get a fallback that receives the error but that nobody can recover from.

### A lower ErrorBoundary

The third is the problem of losing too much. The router climbs up from the failed route, picks the first route that has an `ErrorBoundary`, and if there's none anywhere, uses the root's.

If the root receives it, the whole screen disappears. Only one inner region failed, but the header and menu vanish along with it. If you attach an `ErrorBoundary` to the child route, the fallback is drawn only in that child route's spot.

So putting one more `ErrorBoundary` below isn't receiving the same failure twice. It's deciding how much to erase.

## Region ErrorBoundary and useQuery

Once the layers are split, there's one last thing to decide: whether to receive a region the screen can do without in an `ErrorBoundary`, or inside that component. Either way you lose only that region and keep the rest. The difference is what gets drawn in its place.

Receiving it with an `ErrorBoundary` means less code. If you use `useSuspenseQuery` inside, loading is handled by the outer `Suspense` and failure by the outer `ErrorBoundary`, so the component only has to draw when there's data. The `QueryAsyncBoundary` below is a component that bundles `Suspense`, `ErrorBoundary`, and TanStack Query's `QueryErrorResetBoundary`, which retry needs, into one.

```tsx
<section>
  <h2>댓글</h2>
  <QueryAsyncBoundary pendingFallback={<p>불러오는 중</p>}>
    <CommentList postId={postId} />
  </QueryAsyncBoundary>
</section>
```

In exchange, on failure the whole region turns into the fallback. For a spot like a list, where there's nothing to keep if it disappears entirely, that's no problem.

Receiving it inside the component is the opposite. You use `useQuery` and draw the four states yourself: loading, failure, empty result, and result. There are more branches, but you can put text and buttons that fit that spot. If you want a small retry button on just the one row that failed, this is the way.

**If the region can disappear entirely, receive it with an `ErrorBoundary`; if you need text or behavior fitted to that spot, receive it with `useQuery`.** If you decide to receive it with `useQuery`, you have to handle all four states.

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

If you leave out `isError`, a failure looks like an empty result. A failed query's `data` is `undefined`, and a check like `data == null || data.length === 0` doesn't tell `undefined` apart from an empty array. The server is returning 500, and the screen says "No comments yet".

## The same fallback for every layer

If you split into four layers, the user may see four different failure screens too. So you make one fallback component that every layer shares. The route `ErrorBoundary` and `react-error-boundary` pass the error in different ways, so you have to smooth out that difference.

The route `ErrorBoundary` doesn't get the error passed in; it reads it directly with `useRouteError()`. It also gets the retry function by itself.

```tsx
export function RootErrorBoundary() {
  const error = useRouteError()
  const { revalidate, state } = useRevalidator()

  return <ErrorFallback error={error} onRetry={revalidate} retrying={state === 'loading'} />
}
```

`react-error-boundary`, on the other hand, holds the error and the retry function itself, so it has to pass them to the fallback. There are three ways to pass them.

- **`fallback`**: Draws a finished element as is. It passes neither the error nor the retry function, so you use it when showing fixed text only
- **`FallbackComponent`**: Passes `error` and `resetErrorBoundary` to a component as props. The prop names are fixed, so the receiving side has to use those names
- **`fallbackRender`**: Takes a function and draws on the spot. You can rename things when passing them

I chose `fallbackRender`, because right there I can pass `resetErrorBoundary` on renamed as `onRetry`.

```tsx
<ErrorBoundary
  onReset={reset}
  fallbackRender={({ error, resetErrorBoundary }) => (
    <ErrorFallback error={error} onRetry={resetErrorBoundary} />
  )}
>
```

This way `ErrorFallback` becomes a component that only knows `error` and `onRetry`. The route layer, whose retry is `revalidate`, and the screen and region layers, whose retry is `resetErrorBoundary`, use the same fallback, so even with four layers the user sees just one failure screen.

The `reset` in the code is a function handed down by `QueryErrorResetBoundary`. If you don't connect it to `onReset`, the query doesn't request again even when retry is pressed.

## Failures that get no retry

Putting a retry button there doesn't fix every failure. That's because the `ErrorBoundary` only resets its own state, and the failed state stays on the side that threw the error. A query error is only fixed by connecting `reset`, a render error from reading a server value is only fixed by checking beforehand in `queryFn`, and a chunk load failure in `React.lazy` is only fixed by reloading. The three cases are laid out separately in [Why the Retry Button Does Nothing](/251128).

Showing a retry button for a failure that won't be fixed is asking the user to do something useless. Pressing retry on a 404 brings the same 404, and the same goes for a 403 you got for lacking permission.

So the shared fallback splits failures once.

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

The route layer and the other layers share the fallback, so this function receives both errors thrown by the router and HTTP errors you create yourself. The two are read differently for the status code, so `isRouteErrorResponse` is used as well.

You don't need to make the branching big from the start. It's enough to separate failures where pressing again can change the result from those where it can't.

## Retry conditions

The `ErrorBoundary` only sees a failure after all of TanStack Query's automatic retries are done. So how many times, and which failures, to retry also goes into the design of the `ErrorBoundary`.

The defaults differ between queries and mutations. Queries retry three times in the browser, and mutations don't retry. Having no retry for actions that are hard to undo is a safe default. But if sending the same request twice gives the same result, sending it once more is better for the user.

So the same condition is written for both queries and mutations.

```ts
const MAX_RETRY = 2

export function retryOnServerError(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_RETRY) return false
  return !isHttpError(error) || error.status >= 500
}
```

`failureCount` is 0 on the first failure, so with `MAX_RETRY` at 2 it sends three times, including the first request, and stops.

This condition doesn't retry 4xx. The request itself was wrong, so no matter how many times you send it, the same answer comes back. Also, the wait between retries grows to 1 second, then 2 seconds, so even two retries take 3 seconds. Retrying 4xx too means showing the user a failure that can't be fixed 3 seconds late.

Render errors and chunk failures don't have this wait. No request is sent again, so the `ErrorBoundary` receives them the moment they're thrown. That's why the same fallback shows up after 3 seconds for some failures and immediately for others.

Before turning on retry, check whether it's OK to send that request twice. If the server doesn't guarantee that, retry actually creates bugs.

## Wrapping up

The position of an `ErrorBoundary` is decided by the range that's allowed to disappear on failure. The three layers, route, screen, and region, each receive different failures and recover differently, so removing any one leaves a gap. A region that can disappear entirely is received with an `ErrorBoundary`, and one that needs text for its spot with `useQuery`. Lining up the retry function's name with `fallbackRender` makes one fallback for all layers, and inside that fallback you show a retry button only for failures that pressing again can fix.

For a product with only one or two screens, one `ErrorBoundary` and a toast may be enough. The product decides the number of layers. But however many you have, loader failures don't go to an `ErrorBoundary` in the tree, and retry only works if it clears the state on the side that threw. You can cut down the layers, but these two things stay.

:::ref
- [docs] [TanStack Query, QueryErrorResetBoundary](https://tanstack.com/query/latest/docs/framework/react/reference/QueryErrorResetBoundary)
- [docs] [TanStack Query, Suspense](https://tanstack.com/query/latest/docs/framework/react/guides/suspense)
- [docs] [React Router, Error Boundaries](https://reactrouter.com/how-to/error-boundary)
- [repo] [bvaughn/react-error-boundary](https://github.com/bvaughn/react-error-boundary)
- [article] [TkDodo, React Query Error Handling](https://tkdodo.eu/blog/react-query-error-handling)
- [article] [TkDodo, Mastering Mutations in React Query](https://tkdodo.eu/blog/mastering-mutations-in-react-query)
:::
