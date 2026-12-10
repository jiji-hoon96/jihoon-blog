---
emoji: 🧱
title: 'ErrorBoundary 放在哪里'
seoTitle: "ErrorBoundary 放在哪里：按路由、屏幕与区域划分的标准"
date: '2025-12-03'
updatedAt: '2026-12-10'
categories: 前端 React TanStack-Query 错误处理
description: "整理了在使用 React Router 和 TanStack Query 的页面上，决定 ErrorBoundary 放在哪里、放几个的标准：按失败时屏幕上必须留下什么来分层，每一层统一使用同一个 fallback，再挑选重试按钮和重试条件。"
keywords: "React ErrorBoundary 位置, 嵌套路由 ErrorBoundary, ErrorBoundary 设计, fallbackRender, useRouteError, revalidate, useSuspenseQuery 错误处理, TanStack Query retry 条件"
locale: zh-CN
translationOf: '251203'
sourceHash: 08d958cc3aeddda447236522a832086452cc2ddf1c4726d0d0190819e9f1f786
---

用 React Router 和 TanStack Query 做页面时，得决定失败是交给路由的 `ErrorBoundary` 接，用 `react-error-boundary` 接，还是用 `useQuery` 的 `isError` 接。这篇文章整理决定 `ErrorBoundary` 放在哪里、放几个的标准，以及在每个位置统一 fallback 和重试的方法。

先说结论，`ErrorBoundary` 的数量由两件事决定：它失败时屏幕上必须留下什么，以及是什么在抛出错误。

## 必须留下的屏幕范围

考虑 `ErrorBoundary` 放在哪里时，一般会想要包住哪个组件。可是能包的组件总是有好几个，选哪个代码都能跑。所以这个问题得不出答案。

换个问法："这个失败了，屏幕上必须留下什么？"因为一旦失败，`ErrorBoundary` 包住的部分会整个换成 fallback。包了多少就消失多少，所以 `ErrorBoundary` 的位置要按可以消失的范围来定。

答案因位置而异。构成页面骨架的数据没有了，这个页面就没有意义。反过来，旁边的一个列表失败就把整个页面盖住，用户会失去本来可以正常看的其余部分。难以撤销的操作失败了，就应该在用户按下按钮的那个位置告诉他。

所以把接收的位置分成四个层级。

| 层 | 接什么 | 用什么恢复 |
|---|---|---|
| 路由 | loader 抛出的，以及下面没人接的 | `revalidate()` |
| 屏幕 | 渲染中抛出的 | `resetErrorBoundary()` |
| 区域 | 在该区域内抛出的 | `resetErrorBoundary()` |
| 组件内部 | `useQuery` 和 mutation 的失败 | `refetch()`、toast |

![路由、屏幕、区域的 ErrorBoundary 层层嵌套，不同失败由不同层接住的示意图](1.png?w=720)

只有路由层是路由器提供的 `ErrorBoundary`。屏幕和区域是把同一个 `react-error-boundary` 放在不同位置，组件内部则是不用 `ErrorBoundary`，由组件自己绘制失败画面。

## 三层都需要的原因

用了 `react-error-boundary`，路由的 `ErrorBoundary` 看起来就可以删掉。名字一样，做的事看起来也一样。可是路由、屏幕、区域删掉哪一个都会出问题。

### loader 的失败

`react-error-boundary` 只接在 React 树里抛出的错误。loader 是在绘制页面之前、在树外执行的函数，所以怎么包都接不住 loader 的失败。错误按抛出位置会去哪里，整理在 [错误的传播](/251117)中。

所以只要有一个路由用了 loader，路由的 `ErrorBoundary` 就删不掉。删了，那个失败就没有地方接。

### 查询缓存

反过来，只有路由的 `ErrorBoundary` 也不够。路由 `ErrorBoundary` 的重试是 `revalidate()`，这个函数只会重新执行 loader，不会碰查询缓存。

在没有 loader 的页面上 `useSuspenseQuery` 失败时，这个错误最终也确实会被路由的 `ErrorBoundary` 接住。但按下重试也没有 loader 可以重新执行，缓存里残留的错误也还在。**接住和恢复要分别照顾**。不把两者放在一起看，就会出现接住了却没人能恢复的 fallback。

### 下层的 ErrorBoundary

第三个是丢失太多的问题。路由器会从失败的路由往上走，挑第一个带 `ErrorBoundary` 的路由，哪里都没有就用根路由的。

如果由根路由接住，整个页面都会消失。失败的只是里面的一个区域，头部和菜单却一起没了。给子路由加上 `ErrorBoundary`，fallback 就只会画在那个子路由的位置。

所以在下面再放一个 `ErrorBoundary`，并不是把同一个失败接两次，而是在决定要抹掉多少。

## 区域 ErrorBoundary 与 useQuery

分好层之后，还有最后一件事要决定：一个没有它页面也成立的区域，是用 `ErrorBoundary` 接，还是在那个组件内部接。无论哪种，都只失去那个区域，其余部分得以保留。区别在于那个位置改画什么。

用 `ErrorBoundary` 接，代码会变少。在里面使用 `useSuspenseQuery`，加载由外层的 `Suspense` 负责，失败由外层的 `ErrorBoundary` 负责，组件只要在有数据时绘制就行。下面的 `QueryAsyncBoundary` 是把 `Suspense`、`ErrorBoundary`，以及重试所需的 TanStack Query 的 `QueryErrorResetBoundary` 打包成一个的组件。

```tsx
<section>
  <h2>댓글</h2>
  <QueryAsyncBoundary pendingFallback={<p>불러오는 중</p>}>
    <CommentList postId={postId} />
  </QueryAsyncBoundary>
</section>
```

代价是失败时那个区域会整个换成 fallback。像列表这种整个消失也没什么可保留的位置，就没有问题。

在组件内部接则正好相反。使用 `useQuery`，自己绘制加载、失败、空结果、结果这四种状态。分支变多，但可以放上适合那个位置的文案和按钮。如果只想在失败的那一行加一个小小的重试按钮，就选这种。

**区域整个消失也无妨，就用 `ErrorBoundary` 接；需要适合那个位置的文案或操作，就用 `useQuery` 接**。既然决定用 `useQuery` 接，四种状态都要处理。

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

漏掉 `isError`，失败就会看起来像空结果。失败的查询的 `data` 是 `undefined`，而 `data == null || data.length === 0` 这样的检查不区分 `undefined` 和空数组。服务器正在返回 500，屏幕上却显示"还没有评论"。

## 每一层用同一个 fallback

分成四层，用户看到的失败画面也可能有四种。所以让所有层共用一个 fallback 组件。路由的 `ErrorBoundary` 和 `react-error-boundary` 传递错误的方式不同，需要把这个差异抹平。

路由的 `ErrorBoundary` 不会被传入错误，而是用 `useRouteError()` 直接读取。重试函数也自己去拿。

```tsx
export function RootErrorBoundary() {
  const error = useRouteError()
  const { revalidate, state } = useRevalidator()

  return <ErrorFallback error={error} onRetry={revalidate} retrying={state === 'loading'} />
}
```

`react-error-boundary` 则相反，错误和重试函数由它自己持有，所以要传给 fallback。传递方法有三种。

- **`fallback`**：直接绘制一个现成的元素。错误和重试函数都不传，所以只显示固定文案时使用
- **`FallbackComponent`**：把 `error` 和 `resetErrorBoundary` 作为 props 传给组件。props 名字是固定的，接收方必须用这些名字
- **`fallbackRender`**：接收一个函数，当场绘制。传递时可以改名

笔者选了 `fallbackRender`，因为可以当场把 `resetErrorBoundary` 改名为 `onRetry` 传下去。

```tsx
<ErrorBoundary
  onReset={reset}
  fallbackRender={({ error, resetErrorBoundary }) => (
    <ErrorFallback error={error} onRetry={resetErrorBoundary} />
  )}
>
```

这样 `ErrorFallback` 就成了只认识 `error` 和 `onRetry` 的组件。重试是 `revalidate` 的路由层，和重试是 `resetErrorBoundary` 的屏幕层、区域层用的是同一个 fallback，所以即使有四层，用户看到的失败画面也只有一个。

代码里的 `reset` 是 `QueryErrorResetBoundary` 传下来的函数。不把它接到 `onReset` 上，按下重试查询也不会重新请求。

## 不加重试的失败

加了重试按钮，也不是所有失败都能解决。因为 `ErrorBoundary` 只恢复自己的状态，失败的状态留在抛出错误的那一边。查询错误要接上 `reset` 才能解决，读取服务器给的值时出现的渲染错误要在 `queryFn` 里提前检查才能解决，`React.lazy` 的 chunk 加载失败只能靠刷新解决。这三种情况另外整理在 [重试按钮为什么不起作用](/251128)中。

对解决不了的失败显示重试按钮，等于让用户做无用的操作。在 404 上按重试，来的还是同一个 404，因为没有权限而收到的 403 也一样。

所以在共用的 fallback 里把失败分一次类。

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

路由层和其他层共用 fallback，所以这个函数既要接路由器抛出的错误，也要接自己创建的 HTTP 错误。两者读取状态码的方法不同，所以也一起用上 `isRouteErrorResponse`。

不需要一开始就把分支做得很大。只要把再按一次结果可能不同的失败和不会不同的失败分开就行。

## 重试条件

`ErrorBoundary` 要等 TanStack Query 的自动重试全部结束后才看到失败。所以重试几次、重试哪些失败，也是 `ErrorBoundary` 设计的一部分。

查询和 mutation 的默认值不同。查询在浏览器中重试三次，mutation 不重试。难以撤销的操作没有重试，是安全的默认值。不过，如果同一个请求发两次结果也一样，那再多发一次对用户更好。

所以给查询和 mutation 写上同样的条件。

```ts
const MAX_RETRY = 2

export function retryOnServerError(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_RETRY) return false
  return !isHttpError(error) || error.status >= 500
}
```

`failureCount` 在第一次失败时是 0，所以 `MAX_RETRY` 为 2 时，连同第一次请求一共发三次后停止。

这个条件不会重试 4xx。请求本身就错了，发多少次都会得到同样的答复。而且重试之间的等待时间会增加到 1 秒、2 秒，只重试两次就过去了 3 秒。连 4xx 也重试，就等于把无法解决的失败晚 3 秒才给用户看。

渲染错误和 chunk 失败没有这个等待。不会重新发请求，所以抛出的瞬间就被 `ErrorBoundary` 接住。因此同一个 fallback，有的失败 3 秒后才出现，有的失败马上出现。

打开重试之前，先确认那个请求发两次是否没问题。如果服务器不保证这一点，重试反而会制造 bug。

## 结语

`ErrorBoundary` 的位置按失败时可以消失的范围来定。路由、屏幕、区域三层，各自接的失败和恢复的方法都不同，删掉任何一层都会出现空白。区域如果整个消失也无妨就用 `ErrorBoundary` 接，需要那个位置的文案就用 `useQuery` 接。用 `fallbackRender` 统一重试函数的名字，层不同 fallback 也只有一个，并且在那个 fallback 里，只对再按一次就能解决的失败显示重试按钮。

如果是只有一两个页面的产品，一个 `ErrorBoundary` 加 toast 可能就够了。层的数量由产品决定。不过不管放几个，loader 的失败都不会去树里的 `ErrorBoundary`，重试也要解开抛出那一边的状态才会起作用。层可以减少，这两点始终不变。

:::ref
- [docs] [TanStack Query, QueryErrorResetBoundary](https://tanstack.com/query/latest/docs/framework/react/reference/QueryErrorResetBoundary)
- [docs] [TanStack Query, Suspense](https://tanstack.com/query/latest/docs/framework/react/guides/suspense)
- [docs] [React Router, Error Boundaries](https://reactrouter.com/how-to/error-boundary)
- [repo] [bvaughn/react-error-boundary](https://github.com/bvaughn/react-error-boundary)
- [article] [TkDodo, React Query Error Handling](https://tkdodo.eu/blog/react-query-error-handling)
- [article] [TkDodo, Mastering Mutations in React Query](https://tkdodo.eu/blog/mastering-mutations-in-react-query)
:::
