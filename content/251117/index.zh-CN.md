---
emoji: 🛡️
title: '错误的传播'
seoTitle: "前端错误的传播路径，ErrorBoundary 与 throwOnError 接住的东西"
date: '2025-11-17'
updatedAt: '2026-12-10'
categories: 前端 React TanStack-Query 错误处理
description: '把同一个错误放在七个位置抛出，只有四个能到达 ErrorBoundary。本文整理了渲染、useEffect、服务器响应、TanStack Query、路由 loader、lazy 和事件处理函数中出现的错误分别由谁接住，以及没人接住的错误会去哪里，帮助你找出错误处理的空白。'
keywords: "前端错误处理, 错误传播, React ErrorBoundary, ErrorBoundary 捕获不到的错误, startTransition 错误, unhandledrejection, window onerror, React 19 onCaughtError, TanStack Query throwOnError, useSuspenseQuery 错误, react-router ErrorBoundary loader, React.lazy chunk 加载失败, fetch 遇到 404 不会 reject"
locale: zh-CN
translationOf: '251117'
sourceHash: c96bb88ab7f668ce378884bc667c9de8ab866c0d061fafe081c92413263f49c1
---

在 React 里把同一个 `new Error('boom')` 放在七个位置抛出，能到达 `ErrorBoundary` 的只有四个。剩下三个明明是在 `ErrorBoundary` 里面抛出的，却直接越过它，跑到浏览器的全局去了。这篇文章整理这种差别为什么会出现，以及服务器失败和页面切换失败由谁来接。

标题里的"传播"，指的是抛出的错误往上走到哪里、由谁接住。抛出的位置和接住的位置并不总是相同。给每个页面都包上 `ErrorBoundary`，看起来没有空白，但实际有什么能到达那里，还得另外弄清楚。

在下面的组件里选左边的位置，虚线框里就会真的抛出错误。虚线框就是 `ErrorBoundary`，接到错误后里面会换成 fallback。没被接住的错误在屏幕上没有任何变化，所以组件会在下方写出那个错误去了哪里。

:::widget-error-propagation
:::

## ErrorBoundary 接住什么

`ErrorBoundary` 只接 React 在树内捕获后交过来的错误。它的真面目是一个带有两个方法的类组件。

```js
static getDerivedStateFromError(e) { ... }
componentDidCatch(e, t) { ... }
```

`getDerivedStateFromError` 负责生成绘制 fallback 用的状态，`componentDidCatch` 负责记录日志。`react-error-boundary` 这类库，也只是把这个类做好一次再藏起来。

React 文档这样写出了 `ErrorBoundary` 不接的东西。

::::quote
:::translation
事件处理函数、服务端渲染、`ErrorBoundary` 自身抛出的错误、异步代码（例如 `setTimeout` 或 `requestAnimationFrame` 回调）；有一个例外，就是 `useTransition` Hook 返回的 `startTransition` 函数。在那个 transition 函数里抛出的错误会被 Error Boundary 捕获。
:::

:::original
Event handlers, Server side rendering, Errors thrown in the error boundary itself (rather than its children), Asynchronous code (e.g. `setTimeout` or `requestAnimationFrame` callbacks); an exception is the usage of the `startTransition` function returned by the `useTransition` Hook. Errors thrown inside the transition function are caught by error boundaries
:::
::::

组件的结果也和这段话一致。渲染中、`useEffect` 里、`startTransition` 里，以及 `lazy` 的 import 失败，会去 `ErrorBoundary`。`onClick` 处理函数、`setTimeout` 回调、没有处理的 Promise 拒绝，会去 `window`。

![七个抛出位置中，四个去 ErrorBoundary，三个去 window 的示意图](1.png?w=720)

分界在于这段代码执行时 React 在不在旁边。`startTransition` 里的工作由 React 直接执行，所以出错时 React 可以捕获并送回树里。`setTimeout` 回调是之后由浏览器执行的，与 React 无关，所以 React 捕获不到。

还有一点值得知道：函数组件做不成 `ErrorBoundary`。出错时 React 会往父组件方向一路向上寻找能接住的组件，但只会停在类组件上，函数组件会被直接越过。图中的数字是 React 给每种组件标的编号。

![错误越过两个函数组件，停在类组件 ErrorBoundary 上的示意图](2.png?w=720)

所以就算给函数组件加上 `getDerivedStateFromError`，它也不会被调用。找不到接收者的错误会一直上到根部，React 会把整个页面撤掉。

## 类型检查结束的地方

类型错误到不了用户那里。它会在构建时被拦下，被拦下的代码不会部署。问题在于类型检查能保护到哪里。

```ts
async function getComments(postId: string): Promise<Comment[]> {
  const res = await fetch(`/api/posts/${postId}/comments`)
  const data = await res.json()
  return data.comments
}
```

返回类型写的是 `Promise<Comment[]>`，所以调用这个函数的代码相信自己拿到的是数组。可是 `res.json()` 的类型是 `Promise<any>`。服务器实际给了什么，编译器并不知道，之后写上的类型只是一个没人确认过的约定。

所以服务器如果以 200 返回 `{ comments: null }`，读取 `comments.length` 的那一行就会在渲染中抛出 `TypeError`。HTTP 成功了，类型检查也通过了，页面却坏了。

**类型检查结束的地方，需要放上运行时检查**。这个检查放在哪里，决定了同一个失败去往哪里。如果在渲染中读取时出错，它就成了渲染错误，去 `ErrorBoundary`；如果在接收数据的函数里先检查并抛出，它就成了那次请求的失败。

## 渲染与 useEffect

在 React 树里抛出的错误，由最近的 `ErrorBoundary` 接住。渲染中读取 `null` 的属性，或者对不是数组的值调用 `map`，总是落在这一边。

在 `useEffect` 里抛出的错误也能接住，因为 effect 是 React 直接执行的。但 effect 里设置的定时器就不一样了。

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

两段代码都在同一个 `useEffect` 里。但第二段的回调之后由浏览器执行，所以到不了 `ErrorBoundary`。比起代码写在哪里，由谁执行更重要。

## 服务器数据

服务器失败了，错误也不会自己抛出来。前端处理失败麻烦的地方就在这里。

### fetch 与服务器错误

`fetch` 只有在请求本身失败时才会拒绝，比如网络断开。服务器就算以 404 或 500 响应，在 `fetch` 看来也是收到了响应，所以算成功。因此只用 `fetch` 的话，500 响应会在没人知道的情况下过去。`axios` 遇到这类响应会自己抛出，`fetch` 则不会。

把服务器失败变成错误，这件事得自己来做。

```ts
const response = await fetch('/todos/' + todoId)
if (!response.ok) {
  throw new Error('Network response was not ok')
}
```

没有这三行，下面的内容就没有意义。没有抛出的错误哪里也去不了。

### 同一个 500 去往的五个地方

用 TanStack Query 时，同一次 500 会根据你怎么调用 hook 分成五个去处。下面说的是没有改动选项时的情况。

`useQuery` 不会抛出错误。失败会存进 `query.error`，组件照常渲染。外面的 `ErrorBoundary` 不知道发生过失败。

`useSuspenseQuery` 会抛出，但只在缓存里没有可显示的数据时才抛出。判断只有一行。

```js
const defaultThrowOnError = (_error, query) => query.state.data === void 0;
```

第一次进来的用户缓存是空的，所以失败时会看到 fallback。反过来，已经在看页面的用户切到别的标签页再回来，重新获取时失败，因为缓存里有旧数据，所以不会抛出。页面继续显示旧值，也没有任何失败的提示。页面不会坏，所以大体上是不错的行为，但用户不知道失败了这一点，要心里有数再做选择。

mutation 返回的两个函数不会去 `ErrorBoundary`。`mutate` 失败了也不抛出错误，失败会存进 `mutation.error`。

```js
observer.mutate(args[0], args[1]).catch(noop);
```

`mutateAsync` 会把失败交回 `await` 的位置，所以要在那里用 `catch` 接住。它不是在渲染中抛出的，所以这边也和 `ErrorBoundary` 无关。

给 `useQuery` 和 `useMutation` 打开 `throwOnError` 选项后，失败时会在渲染中抛出，这样就会去 `ErrorBoundary`。`useSuspenseQuery` 即使传了这个选项也会忽略，照样用上面的判断。

![一次服务器 500 经过 useQuery、useSuspenseQuery、打开 throwOnError 的 hook、mutate、mutateAsync 分成五个去处，其中只有两个去 ErrorBoundary 的示意图](3.png?w=720)

总结一下，同一个 500 会去 `query.error`、`mutation.error`、调用处的 `catch`，以及 `ErrorBoundary` 的两种情况。去 `ErrorBoundary` 的只有 `useSuspenseQuery` 在没有缓存时失败，以及打开了 `throwOnError` 这两种。**比起失败的种类，调用 hook 的方式决定了失败的去处**。

## 页面切换

切换页面时出现的失败，按发生在 React 树外还是树内来区分。

### 树外的 loader

React Router 的 `loader` 是在绘制页面之前执行的函数。它不是 React 组件，所以不管用 `react-error-boundary` 怎么包，都接不住 loader 的失败。

作为替代，路由器自己另有 `ErrorBoundary`。给路由加上 `ErrorBoundary` 后，失败时路由器会从失败的路由出发挑最近的一个来绘制。在下层路由再加一个，fallback 绘制的范围就会相应变小。

路由 `ErrorBoundary` 不通过 props 接收错误，而是用 `useRouteError()` 取出。是不是带有服务器状态码的错误，用 `isRouteErrorResponse(error)` 来确认。

### 树内的 lazy 失败

像 `lazy(() => import('./Tab'))` 这样之后再获取代码的情况正好相反。`import()` 失败时，React 会接住并交给最近的 `ErrorBoundary`。组件的第四个按钮就是这种情况。

原因之一是部署。新部署会删掉旧的代码文件，但部署前打开的页面仍然拿着旧文件的地址。在这种状态下请求那段代码，`import()` 就会失败。

而且 `lazy` 失败一次后会记住这个结果，之后不再重新获取，而是抛出同样的错误。

```js
throw payload._result;
```

所以就算重置 `ErrorBoundary` 再重新绘制，同样的错误还会再来。要撤销这个失败，只能刷新页面。

同样是页面切换，loader 的失败由路由器接，`lazy` 的失败由 React 接。不区分这两者就放 `ErrorBoundary`，其中一个就没有地方接。

## 全局处理函数

`ErrorBoundary` 没接住的那三个，会去浏览器的全局事件。事件处理函数和 `setTimeout` 回调中抛出的错误去 `window` 的 `error` 事件，没有处理的 Promise 拒绝去 `unhandledrejection` 事件。错误监控工具收集浏览器错误的地方，大多也在这里。

React 19 给 `createRoot` 增加了三个接收错误的选项。

| 选项 | 什么时候调用 |
|---|---|
| `onCaughtError` | `ErrorBoundary` 捕获了错误时 |
| `onUncaughtError` | 没有 `ErrorBoundary` 捕获错误时 |
| `onRecoverableError` | React 自行恢复时 |

**全局处理函数接到错误，并不代表页面会恢复**。就算 `onClick` 里抛出的错误被 `window` 接住并发送到监控工具，在用户眼里，按钮也只是没按下去而已。

## 结语

`ErrorBoundary` 只接 React 执行的代码中出现的错误。事件处理函数和定时器在这之外，服务器失败要自己抛出才会成为错误，抛出之后还要看 hook 是怎么调用的，接收的地方也不一样。loader 的失败由路由器接，`lazy` 的失败由 React 接，没人接住的错误会去全局处理函数，但页面保持原样。

所以在放 `ErrorBoundary` 之前，不妨把页面上可能失败的位置写下来，标出每一个会去哪里。标不出来的位置就是空白。

在每个接收的位置怎样划分 `ErrorBoundary`，在 [ErrorBoundary 放在哪里](/251203)中讨论；fallback 的重试按钮不起作用的情况，在 [重试按钮为什么不起作用](/251128)中讨论。

:::ref
- [docs] [React, Component 的 Error Boundary](https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary)
- [docs] [React, createRoot 的错误回调](https://react.dev/reference/react-dom/client/createRoot)
- [docs] [React, lazy](https://react.dev/reference/react/lazy)
- [docs] [React Router, Error Boundaries](https://reactrouter.com/how-to/error-boundary)
- [docs] [TanStack Query, Query Functions](https://tanstack.com/query/latest/docs/framework/react/guides/query-functions)
- [docs] [MDN, unhandledrejection](https://developer.mozilla.org/en-US/docs/Web/API/Window/unhandledrejection_event)
- [docs] [MDN, fetch](https://developer.mozilla.org/en-US/docs/Web/API/Window/fetch)
- [docs] [axios, Error handling](https://axios.rest/pages/advanced/error-handling)
- [repo] [bvaughn/react-error-boundary](https://github.com/bvaughn/react-error-boundary)
:::
