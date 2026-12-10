---
emoji: 🔁
title: "再試行ボタンが効かない理由"
seoTitle: "React ErrorBoundary の再試行ボタンが効かないときに確認する3つの原因"
date: '2025-11-28'
updatedAt: '2026-12-10'
categories: フロントエンド React TanStack-Query エラーハンドリング
description: "ErrorBoundary の再試行ボタンを押しても同じ fallback がまた出る三つの場合をまとめた。キャッシュに残ったクエリのエラーは QueryErrorResetBoundary で、レンダーエラーは queryFn の検査で、React.lazy のチャンク失敗は再読み込みで解く。"
keywords: "ErrorBoundary 再試行が効かない, QueryErrorResetBoundary, retryOnMount, resetErrorBoundary, onReset, React.lazy チャンク読み込み失敗, useSuspenseQuery エラー, react-error-boundary"
locale: ja
translationOf: '251128'
sourceHash: bde1894c94f92124ac87dd31fcc90261fa4e8975bf0543067ba7d2177a3812ff
---

`react-error-boundary` の fallback に再試行ボタンを付けたのに、押しても同じ画面がまた出ることがある。`ErrorBoundary` は自分の状態だけを最初に戻し、失敗を生んだ状態はエラーを投げた側にそのまま残っているからだ。この記事では、そうなる三つの場合と、それぞれの解き方をまとめる。

例は TanStack Query と `react-error-boundary` を一緒に使う画面だ。三つの場合は、失敗した状態が残っている場所がそれぞれ違う。クエリキャッシュ、サーバーが返した値、そして `React.lazy` だ。

## キャッシュに残ったクエリのエラー

一つ目は、クエリが失敗して `ErrorBoundary` へ行った場合だ。再試行ボタンは `resetErrorBoundary()` を呼び、この関数は `ErrorBoundary` を「エラーなし」の状態に戻して中のコンポーネントを描き直す。描き直されたクエリフックはキャッシュを読むが、そのクエリはキャッシュにまだエラーとして残っている。だからフックはリクエストし直さずに同じエラーをすぐ投げ、画面はまた fallback になる。

リクエストし直さないのは、TanStack Query がそう止めているからだ。

```js
if (options.suspense || throwOnError) {
  if (!errorResetBoundary.isReset()) options.retryOnMount = false;
}
```

`useSuspenseQuery` のようにエラーを投げるクエリは、リセットの合図がなければ、描き直されたときにリクエストを送り直さない。エラーを投げない `useQuery` はこれに当たらない。そしてこの問題は、最初の読み込みで失敗したクエリで起きる。すでにデータがあったクエリは、描き直されたときに新しくリクエストする。

`onReset` を付け忘れたコードでも、しばらく経ってから押すと効くことがある。fallback が出ている間はそのクエリを使うコンポーネントがないので、[TanStack Query のデフォルト値](https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults)どおり 5 分後にキャッシュから消されるからだ。再現がまちまちなら、これが原因かもしれない。

![onReset をつながないと再試行が同じ fallback に戻り、つなぐと再リクエストまで進む流れを比べた図](1.png?w=720)

リセットの合図を送るのが `QueryErrorResetBoundary` の `reset` だ。`reset` を呼ぶと「今回一回だけはリクエストし直してよい」という印が立ち、描き直されたクエリフックはキャッシュのエラーを投げる代わりにリクエストを送り直す。印はその後クエリフックがまた下ろすので、再試行はボタンを押したその一回だけ起きる。

だから、この `reset` を `ErrorBoundary` の `onReset` につなげばよい。`onReset` は、再試行ボタンが押されたときに `ErrorBoundary` が中を描き直す直前に呼ぶ関数だ。TanStack Query のドキュメントも、こうつなぐコードを例として載せている。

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

`QueryErrorResetBoundary` で包まずに、`useQueryErrorResetBoundary()` で `reset` を取り出して使っても再試行はできる。ただしその場合は、[Suspense ガイド](https://tanstack.com/query/latest/docs/framework/react/guides/suspense)が説明するように、リセットがアプリ全体にかかる。

## 成功したクエリのレンダーエラー

二つ目は、サーバーが 200 で想定と違う形の値を返し、その値を読むレンダーが `TypeError` を投げる場合だ。`onReset` をつないでおいたのに、再試行が効かない。

`reset` が解くのはエラー状態のクエリだ。ところがこのクエリは成功している。キャッシュにはサーバーが返した値が正常なデータとして入っていて、エラーを出したのはその値を読んだレンダーだ。

だから `reset` には解くものがなく、描き直されたコンポーネントはキャッシュの同じ値を読んで、同じ行でまた投げる。時間が経ってキャッシュが消えても、サーバーが同じ値を返すかぎり結果は同じだ。

直す場所は `queryFn` だ。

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

`res.json()` の型は `Promise<any>` なので、サーバーが返した値が正しい形かどうかは自分で確かめる必要がある。その確認を `queryFn` に置くと、同じ失敗がクエリのエラーになる。するとキャッシュにエラーとして残り、`reset` がそれを解き、再試行がリクエストし直す。

`ErrorBoundary` が受け取ってくれるからと値の確認を後回しにすると、受け取りはするが元に戻せない fallback が生まれる。

## 再読み込みでしか解けない lazy

三つ目は、`React.lazy` がコードファイルを取得していて失敗した場合だ。今回は失敗した状態を `lazy` 自身が持っているので、`reset` も `queryFn` も関係ない。

`lazy` は一度失敗するとその結果を覚えておき、それ以降は取得し直さずに同じエラーを投げる。

```js
throw payload._result;
```

`lazy()` はファイルの先頭で一度だけ実行されるので、この記憶はページを閉じるまで残る。だから `ErrorBoundary` をリセットして描き直しても、同じエラーがまた来る。

Vite のようにブラウザの `import()` でコードファイルを取得するビルドでは、`lazy` を新しく作って `import()` を呼び直しても効かないことが多い。ブラウザも失敗したモジュールのアドレスを覚えておき、同じアドレスを取得し直さないからだ。この挙動を変える [HTML 仕様の変更](https://github.com/whatwg/html/pull/10327)はあったが、2026 年 10 月に確認したとき、Chrome はまだ反映していなかった。webpack は失敗したファイルをリクエストし直すので、この問題はない。

ブラウザが取得し直してくれるようになっても、すべてが解けるわけではない。チャンクの読み込み失敗はネットワークが切れても起きるが、[Vite のドキュメント](https://vite.dev/guide/build#load-error-handling)が説明するように、新しいデプロイが古いファイルを消しても起きる。消えたファイルはリクエストし直しても存在しない。だからこの失敗はページを再読み込みすることで解く。

原因が二つのうちどちらなのかは画面からはわからないので、fallback の文言も「新しいバージョンが出た」と断定するより、再読み込みを勧めるほうがよい。

## まとめ

再試行ボタンが効かないなら、ボタンや `ErrorBoundary` より先に、何がエラーを投げ、その状態がどこに残っているのかを見ればよい。クエリキャッシュに残ったエラーは `reset` を `onReset` につないで解き、サーバーの値を読んで出たレンダーエラーは `queryFn` で前もってクエリのエラーに変えて解き、`lazy` の失敗は再読み込みで解く。

`ErrorBoundary` を画面のどこにいくつ置くか、再試行ボタンをそもそも付けない失敗は何かは、[ErrorBoundary の配置](/251203)で扱う。

:::ref
- [docs] [TanStack Query, QueryErrorResetBoundary](https://tanstack.com/query/latest/docs/framework/react/reference/QueryErrorResetBoundary)
- [repo] [bvaughn/react-error-boundary](https://github.com/bvaughn/react-error-boundary)
:::
