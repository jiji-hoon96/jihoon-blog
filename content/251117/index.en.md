---
emoji: 🛡️
title: 'Error Propagation'
seoTitle: "How React Errors Propagate: What ErrorBoundary Catches"
date: '2025-11-17'
updatedAt: '2026-12-10'
categories: frontend React TanStack-Query error-handling
description: 'Throw the same error from seven places in React and only four reach an ErrorBoundary. Where render, effect, query, loader, lazy and event errors go.'
keywords: "React error handling, error propagation, React ErrorBoundary, what ErrorBoundary cannot catch, startTransition error, unhandledrejection, window onerror, React 19 onCaughtError, TanStack Query throwOnError, useSuspenseQuery error, react-router loader ErrorBoundary, React.lazy chunk load failed, fetch does not reject on 404"
locale: en
translationOf: '251117'
sourceHash: c96bb88ab7f668ce378884bc667c9de8ab866c0d061fafe081c92413263f49c1
---

In React, if you throw the same `new Error('boom')` from seven places, only four of them reach the `ErrorBoundary`. The other three are thrown inside the `ErrorBoundary`, yet they pass right by it and go out to the browser's global scope. This post explains why that difference exists, and who receives a server failure or a failed page transition.

The "propagation" in the title means how far a thrown error climbs and who receives it. The place an error is thrown and the place it is received are not always the same. If you wrap every screen in an `ErrorBoundary`, it looks like there are no gaps, but you still have to know what actually reaches it.

In the widget below, pick a place on the left and an error is actually thrown inside the dashed box. The dashed box is an `ErrorBoundary`, and when it receives an error, its inside turns into the fallback. An error that is not received changes nothing on screen, so the widget writes below where that error went.

:::widget-error-propagation
:::

## What ErrorBoundary receives

An `ErrorBoundary` only receives errors that React caught inside the tree and handed over. What it really is: a class component with two methods.

```js
static getDerivedStateFromError(e) { ... }
componentDidCatch(e, t) { ... }
```

`getDerivedStateFromError` builds the state for drawing the fallback, and `componentDidCatch` takes care of logging. Libraries like `react-error-boundary` also just build this class once and hide it.

The React docs list what an `ErrorBoundary` does not receive like this.

::::quote
:::translation
Event handlers, server side rendering, errors thrown by the `ErrorBoundary` itself, asynchronous code (for example `setTimeout` or `requestAnimationFrame` callbacks); there is one exception, the `useTransition` Hook's `startTransition` function. Errors thrown inside that transition function are caught by error boundaries.
:::

:::original
Event handlers, Server side rendering, Errors thrown in the error boundary itself (rather than its children), Asynchronous code (e.g. `setTimeout` or `requestAnimationFrame` callbacks); an exception is the usage of the `startTransition` function returned by the `useTransition` Hook. Errors thrown inside the transition function are caught by error boundaries
:::
::::

The widget's results match this sentence. During render, inside `useEffect`, inside `startTransition`, and a failed import in `lazy` go to the `ErrorBoundary`. An `onClick` handler, a `setTimeout` callback, and an unhandled Promise rejection go to `window`.

![Of seven throw sites, four go to ErrorBoundary and three go to window](1.png?w=720)

What decides it is whether React is right there when the code runs. Work inside `startTransition` is run by React itself, so if an error happens React can catch it and send it back into the tree. A `setTimeout` callback is run later by the browser, with nothing to do with React, so React cannot catch it.

It is also worth knowing that you cannot make an `ErrorBoundary` out of a function component. When an error happens, React climbs toward the parents looking for a component to receive it, and it only stops at class components; it passes by function components. The numbers in the figure are the numbers React attaches to each kind of component.

![An error passes two function components and stops at a class component ErrorBoundary](2.png?w=720)

So even if you attach `getDerivedStateFromError` to a function component, it is never called. An error that finds nowhere to be received climbs all the way to the root, and React tears down the whole screen.

## Where type checking ends

Type errors don't reach users. They are stopped at build time, and code that is stopped never gets deployed. The question is how far type checking actually protects you.

```ts
async function getComments(postId: string): Promise<Comment[]> {
  const res = await fetch(`/api/posts/${postId}/comments`)
  const data = await res.json()
  return data.comments
}
```

The return type says `Promise<Comment[]>`, so code that calls this function believes it gets an array. But the type of `res.json()` is `Promise<any>`. The compiler does not know what the server actually sent, and the type written after that is just a promise nobody checked.

So if the server responds 200 with `{ comments: null }`, the line that reads `comments.length` throws a `TypeError` during render. HTTP succeeded, type checking passed, and the screen still breaks.

**Where type checking ends, you need a runtime check.** Where you put that check decides where the same failure goes. If it blows up while reading during render, it becomes a render error and goes to the `ErrorBoundary`. If the function that receives the data checks first and throws, it becomes a failure of that request.

## Render and useEffect

An error thrown inside the React tree is received by the closest `ErrorBoundary`. Reading a property of `null` during render, or calling `map` on something that isn't an array, always lands here.

Errors thrown inside `useEffect` are received too, because React runs effects itself. But a timer set up inside an effect is different.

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

Both pieces of code are inside the same `useEffect`. But the callback in the second one is run later by the browser, so it never reaches the `ErrorBoundary`. Who runs the code matters more than where it is written.

## Server data

When the server fails, no error is thrown on its own. This is where failure handling gets tricky in the frontend.

### fetch and server errors

`fetch` only rejects when the request itself fails, like when the network drops. Even if the server responds with 404 or 500, from the point of view of `fetch` it got a response, so it's a success. That's why, if you only use `fetch`, a 500 response goes by without anyone knowing. `axios` throws on such responses by itself, but `fetch` does not.

Turning a server failure into an error is something you have to do yourself.

```ts
const response = await fetch('/todos/' + todoId)
if (!response.ok) {
  throw new Error('Network response was not ok')
}
```

Without these three lines, everything below is meaningless. An error that was never thrown goes nowhere.

### Five places the same 500 goes

With TanStack Query, the same single 500 splits into five places depending on how you called the hook. What follows assumes you haven't touched the options.

`useQuery` does not throw. The failure is stored in `query.error` and the component renders as usual. The `ErrorBoundary` outside does not know there was a failure.

`useSuspenseQuery` throws, but only when the cache has no data to show. The check is one line.

```js
const defaultThrowOnError = (_error, query) => query.state.data === void 0;
```

A user arriving for the first time has an empty cache, so on failure they see the fallback. On the other hand, if a user who was already looking at the screen goes to another tab, comes back, and the refetch fails, there is old data in the cache, so nothing is thrown. The screen keeps showing the old values, with no sign that anything failed. Since the screen doesn't break, this is mostly fine behavior, but you should choose it knowing that users won't know about the failure.

The two functions a mutation returns don't go to the `ErrorBoundary`. `mutate` does not throw even when it fails; the failure is stored in `mutation.error`.

```js
observer.mutate(args[0], args[1]).catch(noop);
```

`mutateAsync` hands the failure back to where you used `await`, so you have to receive it there with `catch`. It isn't thrown during render, so this one also has nothing to do with the `ErrorBoundary`.

For `useQuery` and `useMutation`, if you turn on the `throwOnError` option, they throw during render on failure, and then it goes to the `ErrorBoundary`. `useSuspenseQuery` ignores this option even if you pass it, and uses the check above.

![A single server 500 passes through useQuery, useSuspenseQuery, a hook with throwOnError on, mutate and mutateAsync and splits into five places, only two of which go to ErrorBoundary](3.png?w=720)

To sum up, the same 500 goes to `query.error`, `mutation.error`, the `catch` where it was called, and two cases of `ErrorBoundary`. It only goes to the `ErrorBoundary` when `useSuspenseQuery` fails with no cache and when `throwOnError` is on. **How you called the hook decides where a failure goes more than the kind of failure does.**

## Page transitions

Failures when moving between screens split by whether they happen outside the React tree or inside it.

### loader outside the tree

React Router's `loader` is a function that runs before the screen is drawn. It's not a React component, so no matter how you wrap it with `react-error-boundary`, you cannot receive a loader failure.

Instead, the router has its own separate `ErrorBoundary`. If you attach an `ErrorBoundary` to a route, then on failure the router picks the closest one to the failed route and draws it. Attach one more to a lower route and the area where the fallback is drawn gets that much smaller.

A route `ErrorBoundary` does not get the error as props; it pulls it out with `useRouteError()`. Whether it's an error carrying a status code from the server, you check with `isRouteErrorResponse(error)`.

### lazy failure inside the tree

When code is fetched later, like `lazy(() => import('./Tab'))`, it's the opposite. If `import()` fails, React receives it and passes it to the closest `ErrorBoundary`. The widget's fourth button is this case.

One cause is deployment. A new deploy removes the old code files, but a screen opened before the deploy still holds the old file addresses. If it asks for that code in that state, `import()` fails.

And once `lazy` fails, it remembers the result, and from then on it doesn't fetch again but throws the same error.

```js
throw payload._result;
```

So even if you reset the `ErrorBoundary` and draw again, the same error comes back. The only way to undo this failure is to reload the page.

It's the same page transition, but a loader failure is received by the router and a `lazy` failure is received by React. If you place an `ErrorBoundary` without telling these two apart, one of them has nowhere to be received.

## Global handlers

The three that an `ErrorBoundary` doesn't receive go to the browser's global events. Errors thrown in event handlers and `setTimeout` callbacks go to `window`'s `error` event, and unhandled Promise rejections go to the `unhandledrejection` event. This is also where most error monitoring tools collect browser errors.

React 19 added three options to `createRoot` for receiving errors.

| Option | When it is called |
|---|---|
| `onCaughtError` | When an `ErrorBoundary` caught the error |
| `onUncaughtError` | When no `ErrorBoundary` caught the error |
| `onRecoverableError` | When React recovered on its own |

**A global handler receiving an error does not restore the screen.** Even if `onClick` throws and `window` receives it and sends it to a monitoring tool, to the user the button just looks like it didn't work.

## Wrapping up

An `ErrorBoundary` only receives errors from code that React runs. Event handlers and timers are outside that, a server failure only becomes an error if you throw it yourself, and even after it's thrown, where it's received depends on how you called the hook. A loader failure is received by the router and a `lazy` failure by React, and an error nobody receives goes to the global handlers, but the screen stays as it is.

So before placing an `ErrorBoundary`, it would be good to write down the places on screen that can fail and mark where each one goes. The places you can't mark are the gaps.

How to split `ErrorBoundary` up for each receiving spot is covered in [Placing ErrorBoundary](/251203), and when the fallback's retry button doesn't work is covered in [Why the Retry Button Does Nothing](/251128).

:::ref
- [docs] [React, Error Boundary in Component](https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary)
- [docs] [React, createRoot error callbacks](https://react.dev/reference/react-dom/client/createRoot)
- [docs] [React, lazy](https://react.dev/reference/react/lazy)
- [docs] [React Router, Error Boundaries](https://reactrouter.com/how-to/error-boundary)
- [docs] [TanStack Query, Query Functions](https://tanstack.com/query/latest/docs/framework/react/guides/query-functions)
- [docs] [MDN, unhandledrejection](https://developer.mozilla.org/en-US/docs/Web/API/Window/unhandledrejection_event)
- [docs] [MDN, fetch](https://developer.mozilla.org/en-US/docs/Web/API/Window/fetch)
- [docs] [axios, Error handling](https://axios.rest/pages/advanced/error-handling)
- [repo] [bvaughn/react-error-boundary](https://github.com/bvaughn/react-error-boundary)
:::
