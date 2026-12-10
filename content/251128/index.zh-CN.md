---
emoji: 🔁
title: "重试按钮为什么不起作用"
seoTitle: "React ErrorBoundary 重试按钮不起作用时要检查的三个原因"
date: '2025-11-28'
updatedAt: '2026-12-10'
categories: 前端 React TanStack-Query 错误处理
description: "整理了按下 ErrorBoundary 的重试按钮却又出现同一个 fallback 的三种情况：缓存里残留的查询错误用 QueryErrorResetBoundary 解决，渲染错误靠 queryFn 里的检查解决，React.lazy 的 chunk 加载失败只能靠刷新页面解决。"
keywords: "ErrorBoundary 重试不起作用, QueryErrorResetBoundary, retryOnMount, resetErrorBoundary, onReset, React.lazy chunk 加载失败, useSuspenseQuery 错误, react-error-boundary"
locale: zh-CN
translationOf: '251128'
sourceHash: bde1894c94f92124ac87dd31fcc90261fa4e8975bf0543067ba7d2177a3812ff
---

给 `react-error-boundary` 的 fallback 加了重试按钮，可有时按下去还是出现同一个画面。这是因为 `ErrorBoundary` 只把自己的状态恢复到初始，造成失败的状态还原样留在抛出错误的那一边。这篇文章整理会出现这种情况的三种场景，以及各自的解决方法。

示例是同时使用 TanStack Query 和 `react-error-boundary` 的页面。三种场景里，失败状态残留的位置各不相同：查询缓存、服务器给的值，以及 `React.lazy`。

## 缓存里残留的查询错误

第一种是查询失败后去了 `ErrorBoundary` 的情况。重试按钮会调用 `resetErrorBoundary()`，这个函数把 `ErrorBoundary` 恢复成"没有错误"的状态，并重新绘制里面的组件。重新绘制的查询 hook 会读缓存，而那个查询在缓存里仍然是错误状态。所以 hook 不会重新请求，而是立刻抛出同一个错误，页面又变回 fallback。

之所以不重新请求，是因为 TanStack Query 特意这样拦住了。

```js
if (options.suspense || throwOnError) {
  if (!errorResetBoundary.isReset()) options.retryOnMount = false;
}
```

像 `useSuspenseQuery` 这样会抛出错误的查询，如果没有重置信号，重新绘制时就不会重新发请求。不抛出错误的 `useQuery` 不属于这种情况。而且这个问题出现在首次加载就失败的查询上。已经有数据的查询，重新绘制时会重新请求。

漏掉 `onReset` 的代码，过一阵子再按有时也能成功。因为 fallback 显示期间没有组件在用那个查询，按照 [TanStack Query 的默认值](https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults)，5 分钟后它会从缓存中删除。如果复现时好时坏，可能就是这个原因。

![对比不接上 onReset 时重试回到同一个 fallback，接上后会一直走到重新请求的流程图](1.png?w=720)

发送重置信号的是 `QueryErrorResetBoundary` 的 `reset`。调用 `reset` 会打开一个"这一次可以重新请求"的标记，重新绘制的查询 hook 就不再抛出缓存里的错误，而是重新发请求。之后查询 hook 会再把标记关掉，所以重试只在按下按钮的那一次发生。

所以把这个 `reset` 接到 `ErrorBoundary` 的 `onReset` 上就行了。`onReset` 是按下重试按钮时，`ErrorBoundary` 在重新绘制内部之前调用的函数。TanStack Query 文档也把这样连接的代码作为示例。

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

不用 `QueryErrorResetBoundary` 包裹，而是用 `useQueryErrorResetBoundary()` 取出 `reset` 来用，重试也能生效。只是这时，正如 [Suspense 指南](https://tanstack.com/query/latest/docs/framework/react/guides/suspense)所说，重置会作用于整个应用。

## 成功查询的渲染错误

第二种是服务器以 200 返回了形状和预期不同的值，读取这个值的渲染抛出 `TypeError` 的情况。即使接好了 `onReset`，重试也不起作用。

`reset` 解开的是处于错误状态的查询。可这个查询是成功的。缓存里存着服务器给的值，作为正常数据，抛出错误的是读取这个值的渲染。

所以 `reset` 没有东西可解，重新绘制的组件读取缓存里同样的值，在同一行再次抛出。就算过一段时间缓存被清掉，只要服务器给的还是同样的值，结果也一样。

要改的地方是 `queryFn`。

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

`res.json()` 的类型是 `Promise<any>`，所以服务器给的值形状对不对，得自己确认。把这个确认放在 `queryFn` 里，同样的失败就会变成查询的错误。这样它会以错误状态留在缓存里，`reset` 能把它解开，重试会重新请求。

如果因为 `ErrorBoundary` 会接住就推迟检查值，就会出现接是接住了、却无法恢复的 fallback。

## 只有刷新能解决的 lazy

第三种是 `React.lazy` 在获取代码文件时失败的情况。这一次失败状态由 `lazy` 自己持有，所以 `reset` 和 `queryFn` 都无关。

`lazy` 失败一次后会记住这个结果，之后不再重新获取，而是抛出同样的错误。

```js
throw payload._result;
```

`lazy()` 只在文件顶部执行一次，所以这个记忆会一直保留到关闭页面。因此就算重置 `ErrorBoundary` 再重新绘制，同样的错误还是会来。

在像 Vite 这样用浏览器的 `import()` 获取代码文件的构建里，就算新建一个 `lazy` 再调用一次 `import()`，很多时候也没用。因为浏览器也会记住失败的模块地址，不会再次获取同一个地址。曾经有过改变这一行为的 [HTML 规范变更](https://github.com/whatwg/html/pull/10327)，但 2026 年 10 月确认时，Chrome 还没有实现。webpack 会重新请求失败的文件，所以没有这个问题。

即使浏览器以后会重新获取，也不能解决全部问题。chunk 加载失败可能是网络断了，但正如 [Vite 文档](https://vite.dev/guide/build#load-error-handling)所说，也可能是新部署删掉了旧文件。被删掉的文件，再请求也还是没有。所以这种失败要靠刷新页面来解决。

从页面上无法知道原因是两者中的哪一个，所以 fallback 的文案与其断定"新版本发布了"，不如建议用户刷新。

## 结语

如果重试按钮不起作用，先别看按钮或 `ErrorBoundary`，而是看是什么抛出了错误、那个状态留在哪里。残留在查询缓存里的错误，把 `reset` 接到 `onReset` 上来解决；读取服务器值时出现的渲染错误，在 `queryFn` 里提前把它变成查询的错误来解决；`lazy` 的失败靠刷新来解决。

`ErrorBoundary` 在页面上放在哪里、放几个，哪些失败干脆不该加重试按钮，在 [ErrorBoundary 放在哪里](/251203)中讨论。

:::ref
- [docs] [TanStack Query, QueryErrorResetBoundary](https://tanstack.com/query/latest/docs/framework/react/reference/QueryErrorResetBoundary)
- [repo] [bvaughn/react-error-boundary](https://github.com/bvaughn/react-error-boundary)
:::
