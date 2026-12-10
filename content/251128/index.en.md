---
emoji: 🔁
title: "Why the Retry Button Does Nothing"
seoTitle: "ErrorBoundary Retry Button Not Working? 3 Causes to Check"
date: '2025-11-28'
updatedAt: '2026-12-10'
categories: frontend React TanStack-Query error-handling
description: "Three cases where an ErrorBoundary retry brings back the same fallback: cached query errors, render errors from bad data, and React.lazy chunk failures."
keywords: "ErrorBoundary retry not working, QueryErrorResetBoundary, retryOnMount, resetErrorBoundary, onReset, React.lazy chunk load error, useSuspenseQuery error, react-error-boundary"
locale: en
translationOf: '251128'
sourceHash: bde1894c94f92124ac87dd31fcc90261fa4e8975bf0543067ba7d2177a3812ff
---

You put a retry button in a `react-error-boundary` fallback, and sometimes pressing it just brings the same screen back. That's because the `ErrorBoundary` only resets its own state, while the state that caused the failure stays where the error was thrown. This post covers the three cases where that happens and how to fix each one.

The example is a screen that uses TanStack Query and `react-error-boundary` together. In each of the three cases, the failed state is left in a different place: the query cache, the value the server sent, and `React.lazy`.

## Query errors left in the cache

The first case is when a query fails and goes to the `ErrorBoundary`. The retry button calls `resetErrorBoundary()`, and this function puts the `ErrorBoundary` back into a "no error" state and draws its children again. The query hook that's drawn again reads the cache, and that query is still sitting in the cache as an error. So the hook doesn't send a new request; it throws the same error right away, and the screen becomes the fallback again.

It doesn't send a new request because TanStack Query blocks it that way.

```js
if (options.suspense || throwOnError) {
  if (!errorResetBoundary.isReset()) options.retryOnMount = false;
}
```

A query that throws errors, like `useSuspenseQuery`, does not send the request again when it's drawn again unless there's a reset signal. `useQuery`, which doesn't throw errors, isn't affected by this. Also, this problem happens with queries that failed on their first load. A query that already had data sends a new request when it's drawn again.

Code that forgot `onReset` sometimes works if you press the button much later. While the fallback is showing, no component is using that query, so by [TanStack Query's defaults](https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults) it's removed from the cache after 5 minutes. If your repro is inconsistent, this may be why.

![Comparing the flow where retry goes back to the same fallback without onReset connected, and where it goes on to a new request with it connected](1.png?w=720)

What sends the reset signal is `QueryErrorResetBoundary`'s `reset`. Calling `reset` turns on a flag that says "it's OK to request again just this once", and the query hook that's drawn again sends the request again instead of throwing the error from the cache. The query hook turns the flag off again afterward, so the retry happens only once, for that button press.

So all you need is to connect this `reset` to the `ErrorBoundary`'s `onReset`. `onReset` is the function the `ErrorBoundary` calls right before it draws its children again when the retry button is pressed. The TanStack Query docs also show code wired up this way as an example.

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

Retry also works if, instead of wrapping with `QueryErrorResetBoundary`, you use `useQueryErrorResetBoundary()` to get `reset`. But in that case, as the [Suspense guide](https://tanstack.com/query/latest/docs/framework/react/guides/suspense) explains, the reset applies to the whole app.

## Render errors from a successful query

The second case is when the server responds 200 with a value shaped differently than expected, and the render that reads it throws a `TypeError`. Even with `onReset` connected, retry does nothing.

What `reset` clears is a query in an error state. But this query succeeded. The cache holds the server's value as normal data, and what threw the error was the render that read it.

So `reset` has nothing to clear, and the component drawn again reads the same value from the cache and throws again on the same line. Even after time passes and the cache is cleared, the result is the same as long as the server sends the same value.

The place to fix is `queryFn`.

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

The type of `res.json()` is `Promise<any>`, so you have to check yourself whether the server's value has the right shape. If you put that check in `queryFn`, the same failure becomes an error of the query. Then it stays in the cache as an error, `reset` clears it, and retry requests again.

If you put off checking the value because the `ErrorBoundary` will catch it, you get a fallback that does catch it but can't be undone.

## lazy that only a reload fixes

The third case is when `React.lazy` fails while fetching a code file. This time `lazy` itself holds the failed state, so neither `reset` nor `queryFn` has anything to do with it.

Once `lazy` fails, it remembers the result, and from then on it doesn't fetch again but throws the same error.

```js
throw payload._result;
```

`lazy()` runs only once at the top of the file, so this memory stays until the page is closed. That's why, even if you reset the `ErrorBoundary` and draw again, the same error comes back.

In builds that fetch code files with the browser's `import()`, like Vite, creating a new `lazy` and calling `import()` again often doesn't help. The browser also remembers the failed module address and doesn't fetch the same address again. There was an [HTML spec change](https://github.com/whatwg/html/pull/10327) to change this behavior, but when checked in October 2026, Chrome had not shipped it yet. webpack requests the failed file again, so it doesn't have this problem.

Even once browsers do fetch again, that doesn't fix everything. A chunk load failure can happen because the network dropped, but as the [Vite docs](https://vite.dev/guide/build#load-error-handling) explain, it can also happen because a new deploy removed the old files. A removed file is still gone when you request it again. So this failure is fixed by reloading the page.

The screen can't tell which of the two caused it, so it's better for the fallback text to suggest a reload than to assert that "a new version is out".

## Wrapping up

If the retry button does nothing, before looking at the button or the `ErrorBoundary`, look at what threw the error and where that state is left. A query error left in the cache is fixed by connecting `reset` to `onReset`, a render error from reading a server value is fixed by turning it into a query error in `queryFn` beforehand, and a `lazy` failure is fixed by reloading.

Where on the screen to put `ErrorBoundary` and how many, and which failures shouldn't get a retry button at all, are covered in [Placing ErrorBoundary](/251203).

:::ref
- [docs] [TanStack Query, QueryErrorResetBoundary](https://tanstack.com/query/latest/docs/framework/react/reference/QueryErrorResetBoundary)
- [repo] [bvaughn/react-error-boundary](https://github.com/bvaughn/react-error-boundary)
:::
