---
emoji: 🧱
title: 'ErrorBoundary の配置'
seoTitle: "ErrorBoundary はどこに置くか、ルートと画面と領域で分ける基準"
date: '2025-12-03'
updatedAt: '2026-12-10'
categories: フロントエンド React TanStack-Query エラーハンドリング
description: "React Router と TanStack Query を使う画面で ErrorBoundary をどこにいくつ置くかを決める基準をまとめた。失敗したときに画面に何が残るべきかで層を分け、層ごとに fallback を一つにそろえ、再試行ボタンと再試行の条件を選ぶ。"
keywords: "React ErrorBoundary 配置, ネストしたルート ErrorBoundary, ErrorBoundary 設計, fallbackRender, useRouteError, revalidate, useSuspenseQuery エラー処理, TanStack Query retry 条件"
locale: ja
translationOf: '251203'
sourceHash: 08d958cc3aeddda447236522a832086452cc2ddf1c4726d0d0190819e9f1f786
---

React Router と TanStack Query で画面を作っていると、失敗をルートの `ErrorBoundary` で受け取るのか、`react-error-boundary` で受け取るのか、`useQuery` の `isError` で受け取るのかを決める必要がある。この記事では、`ErrorBoundary` をどこにいくつ置くかを決める基準と、場所ごとに fallback と再試行をそろえる方法をまとめる。

結論から言うと、`ErrorBoundary` の数は二つのことで決まる。それが失敗したときに画面に何が残るべきか、そして何がエラーを投げるかだ。

## 残すべき画面の範囲

`ErrorBoundary` をどこに置くかを考えるとき、ふつうはどのコンポーネントを包むかを考える。ところが包めるコンポーネントはいつも複数あり、どれを選んでもコードは動く。だからこの問いでは答えが出ない。

代わりに「これが失敗したら画面に何が残るべきか」を問う。失敗すると、`ErrorBoundary` が包んだ部分が丸ごと fallback に変わるからだ。包んだ分だけ消えるので、`ErrorBoundary` の位置は消えてもかまわない範囲で決める。

答えは場所ごとに違う。画面の骨組みになるデータがなければ、その画面は意味がない。逆に、脇にある一覧が一つ失敗しただけで画面全体を覆うと、ユーザーは問題なく見られたはずの残りを失う。元に戻しにくい操作が失敗したなら、ボタンを押したその場所で知らせるべきだ。

そこで受け取る場所を四つの段階に分ける。

| 層 | 何を受け取るか | 何で元に戻すか |
|---|---|---|
| ルート | loader が投げたもの、下で誰も受け取らなかったもの | `revalidate()` |
| 画面 | レンダー中に投げたもの | `resetErrorBoundary()` |
| 領域 | その領域の中で投げたもの | `resetErrorBoundary()` |
| コンポーネントの中 | `useQuery` と mutation の失敗 | `refetch()`、トースト |

![ルート、画面、領域の ErrorBoundary が重なって置かれ、失敗ごとに受け取る層が違うことを示す図](1.png?w=720)

ルート層だけがルーターの提供する `ErrorBoundary` だ。画面と領域は同じ `react-error-boundary` を別の場所に置いたもので、コンポーネントの中は `ErrorBoundary` なしでコンポーネントが自分で失敗画面を描くものだ。

## 三つの層がすべて必要な理由

`react-error-boundary` を使うと、ルートの `ErrorBoundary` は消してもよさそうに見える。名前が同じなので、やることも同じに見える。ところがルート、画面、領域のどれを消しても問題が起きる。

### loader の失敗

`react-error-boundary` は React ツリーの中で投げたエラーだけを受け取る。loader は画面を描く前にツリーの外で実行される関数なので、いくら包んでも loader の失敗は受け取れない。エラーが投げた場所によってどこへ行くのかは [エラーの伝播](/251117)にまとめておいた。

だから loader を使うルートが一つでもあれば、ルートの `ErrorBoundary` は消せない。消すとその失敗は受け取る場所がない。

### クエリキャッシュ

逆に、ルートの `ErrorBoundary` だけでも足りない。ルートの `ErrorBoundary` の再試行は `revalidate()` だが、この関数は loader を実行し直すだけで、クエリキャッシュには触れない。

loader のない画面で `useSuspenseQuery` が失敗すると、そのエラーも結局はルートの `ErrorBoundary` が受け取りはする。しかし再試行を押しても実行し直す loader がなく、キャッシュに残ったエラーもそのままだ。**受け取ることと元に戻すことは別々に面倒を見る必要がある**。二つを一緒に見ないと、受け取りはするが誰も元に戻せない fallback が生まれる。

### 下の ErrorBoundary

三つ目は、失うものが多すぎる問題だ。ルーターは失敗したルートから上へ上がりながら `ErrorBoundary` を持つ最初のルートを選び、どこにもなければルートのものを使う。

ルートが受け取ると画面全体が消える。失敗したのは内側の領域一つだけなのに、ヘッダーやメニューまで一緒になくなる。子ルートに `ErrorBoundary` を付ければ、fallback はその子ルートの場所にだけ描かれる。

だから下にもう一つ `ErrorBoundary` を置くことは、同じ失敗を二回受け取ることではない。どこまで消すかを決めることだ。

## 領域の ErrorBoundary と useQuery

層を分けたら、最後に決めることがある。なくても画面が成り立つ領域一つを `ErrorBoundary` で受け取るのか、そのコンポーネントの中で受け取るのかだ。どちらにしてもその領域だけを失い、残りは守る。違うのは、その場所に代わりに何を描くかだ。

`ErrorBoundary` で受け取るとコードが減る。中で `useSuspenseQuery` を使えば、ローディングは外側の `Suspense` が、失敗は外側の `ErrorBoundary` が受け持つので、コンポーネントはデータがあるときだけ描けばよい。下の `QueryAsyncBoundary` は、`Suspense` と `ErrorBoundary`、そして再試行に必要な TanStack Query の `QueryErrorResetBoundary` を一つにまとめたコンポーネントだ。

```tsx
<section>
  <h2>댓글</h2>
  <QueryAsyncBoundary pendingFallback={<p>불러오는 중</p>}>
    <CommentList postId={postId} />
  </QueryAsyncBoundary>
</section>
```

その代わり、失敗するとその領域が丸ごと fallback に変わる。一覧のように丸ごと消えても残すものがない場所なら問題はない。

コンポーネントの中で受け取ると逆になる。`useQuery` を使い、ローディング、失敗、空の結果、結果の四つを自分で描く。分岐は増えるが、その場所に合った文言とボタンを置ける。失敗した一行にだけ小さな再試行ボタンを付けたいなら、こちらだ。

**領域が丸ごと消えてもよければ `ErrorBoundary` で、その場所に合わせた文言や動作が必要なら `useQuery` で受け取る**。`useQuery` で受け取ると決めたなら、四つの状態をすべて扱う必要がある。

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

`isError` を抜かすと、失敗が空の結果のように見える。失敗したクエリの `data` は `undefined` だが、`data == null || data.length === 0` のような検査は `undefined` と空の配列を区別しないからだ。サーバーが 500 を返しているのに、画面には「まだコメントがありません」と出る。

## 層ごとに同じ fallback

層を四つに分けると、ユーザーが見る失敗画面も四つになりうる。そこで fallback コンポーネント一つをすべての層で共有するようにする。ルートの `ErrorBoundary` と `react-error-boundary` はエラーの渡し方が違うので、その違いをそろえる必要がある。

ルートの `ErrorBoundary` はエラーを渡されず、`useRouteError()` で直接読む。再試行の関数も自分で取ってくる。

```tsx
export function RootErrorBoundary() {
  const error = useRouteError()
  const { revalidate, state } = useRevalidator()

  return <ErrorFallback error={error} onRetry={revalidate} retrying={state === 'loading'} />
}
```

`react-error-boundary` は逆に、エラーと再試行の関数を自分で持っているので、fallback に渡す必要がある。渡し方は三つある。

- **`fallback`**: 完成したエレメントをそのまま描く。エラーも再試行の関数も渡さないので、固定の文言だけを見せるときに使う
- **`FallbackComponent`**: コンポーネントに `error` と `resetErrorBoundary` を props で渡す。props の名前が決まっているので、受け取る側はその名前を使う必要がある
- **`fallbackRender`**: 関数を受け取ってその場で描く。渡すときに名前を変えられる

筆者は `fallbackRender` を選んだ。その場で `resetErrorBoundary` を `onRetry` に変えて渡せるからだ。

```tsx
<ErrorBoundary
  onReset={reset}
  fallbackRender={({ error, resetErrorBoundary }) => (
    <ErrorFallback error={error} onRetry={resetErrorBoundary} />
  )}
>
```

こうすると `ErrorFallback` は `error` と `onRetry` だけを知っているコンポーネントになる。再試行が `revalidate` のルート層と、`resetErrorBoundary` の画面、領域の層が同じ fallback を使うので、層が四つあってもユーザーが見る失敗画面は一つだ。

コードの `reset` は `QueryErrorResetBoundary` が渡してくれる関数だ。これを `onReset` につながないと、再試行を押してもクエリはリクエストし直されない。

## 再試行を付けない失敗

再試行ボタンを付けても、すべての失敗が解けるわけではない。`ErrorBoundary` は自分の状態だけを元に戻し、失敗した状態はエラーを投げた側に残るからだ。クエリのエラーは `reset` をつながないと解けず、サーバーが返した値を読んで出たレンダーエラーは `queryFn` で前もって検査しないと解けず、`React.lazy` のチャンク読み込み失敗は再読み込みでしか解けない。三つの場合は [再試行ボタンが効かない理由](/251128)に別にまとめた。

解けない失敗に再試行ボタンを見せると、ユーザーに無駄な操作をさせることになる。404 で再試行を押しても同じ 404 が来るし、権限がなくて受け取った 403 も同じだ。

そこで共有する fallback の中で、失敗を一度分ける。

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

ルート層と他の層が fallback を共有するので、この関数はルーターが投げたエラーと自分で作った HTTP エラーの両方を受け取る。二つはステータスコードの読み方が違うので、`isRouteErrorResponse` も一緒に使う。

最初から分岐を大きくする必要はない。もう一度押せば結果が変わりうる失敗と、そうでない失敗だけを分けておけばよい。

## 再試行の条件

`ErrorBoundary` は、TanStack Query の自動再試行がすべて終わった後でようやく失敗を見る。だから何回、どの失敗を再試行するかも `ErrorBoundary` の設計に含まれる。

デフォルト値はクエリと mutation で違う。クエリはブラウザで三回再試行し、mutation は再試行しない。元に戻しにくい操作に再試行がないのは安全なデフォルト値だ。ただ、同じリクエストを二回送っても結果が同じ操作なら、もう一回くらい送るほうがユーザーにとってよい。

そこでクエリと mutation に同じ条件を書いておく。

```ts
const MAX_RETRY = 2

export function retryOnServerError(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_RETRY) return false
  return !isHttpError(error) || error.status >= 500
}
```

`failureCount` は最初の失敗のとき 0 なので、`MAX_RETRY` が 2 なら最初のリクエストを含めて三回送って止まる。

この条件は 4xx を再試行しない。リクエスト自体が間違っているので、何回送っても同じ答えが来る。それに再試行の間の待ち時間が 1 秒、2 秒と伸びるので、二回再試行するだけで 3 秒が過ぎる。4xx まで再試行すると、直せない失敗をユーザーに 3 秒遅れて見せることになる。

レンダーエラーとチャンクの失敗にはこの待ちがない。リクエストを送り直さないので、投げた瞬間に `ErrorBoundary` が受け取る。だから同じ fallback が、ある失敗では 3 秒後に、ある失敗ではすぐに出る。

再試行を有効にする前に、そのリクエストを二回送っても大丈夫かを確認する。サーバーがそれを保証しないなら、再試行はかえってバグを生む。

## まとめ

`ErrorBoundary` の位置は、失敗したときに消えてもかまわない範囲で決める。ルート、画面、領域の三つの層は、それぞれ受け取る失敗と元に戻す方法が違うので、どれか一つを消すと隙間ができる。領域は、丸ごと消えてもよければ `ErrorBoundary` で、その場所の文言が必要なら `useQuery` で受け取る。`fallbackRender` で再試行の関数の名前をそろえれば、層が違っても fallback は一つになり、その fallback の中で、もう一度押せば解ける失敗にだけ再試行ボタンを見せる。

画面が一つか二つの製品なら、`ErrorBoundary` 一つとトーストで十分なこともある。層の数は製品が決める。ただ、いくつ置いても loader の失敗はツリーの `ErrorBoundary` には行かず、再試行は投げた側の状態を解かないと効かない。層は減らせても、この二つはそのまま残る。

:::ref
- [docs] [TanStack Query, QueryErrorResetBoundary](https://tanstack.com/query/latest/docs/framework/react/reference/QueryErrorResetBoundary)
- [docs] [TanStack Query, Suspense](https://tanstack.com/query/latest/docs/framework/react/guides/suspense)
- [docs] [React Router, Error Boundaries](https://reactrouter.com/how-to/error-boundary)
- [repo] [bvaughn/react-error-boundary](https://github.com/bvaughn/react-error-boundary)
- [article] [TkDodo, React Query Error Handling](https://tkdodo.eu/blog/react-query-error-handling)
- [article] [TkDodo, Mastering Mutations in React Query](https://tkdodo.eu/blog/mastering-mutations-in-react-query)
:::
