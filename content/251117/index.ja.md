---
emoji: 🛡️
title: 'エラーの伝播'
seoTitle: "フロントエンドのエラー伝播経路、ErrorBoundary と throwOnError が受け取るもの"
date: '2025-11-17'
updatedAt: '2026-12-10'
categories: フロントエンド React TanStack-Query エラーハンドリング
description: '同じエラーを七つの場所で投げると ErrorBoundary に届くのは四つだけだ。レンダー、useEffect、サーバー応答、TanStack Query、ルーターの loader、lazy、イベントハンドラで出たエラーがそれぞれ誰に届くのか、受け取られなかったエラーはどこへ行くのかをまとめた。'
keywords: "フロントエンド エラーハンドリング, エラー伝播, React ErrorBoundary, ErrorBoundary が捕まえられないもの, startTransition エラー, unhandledrejection, window onerror, React 19 onCaughtError, TanStack Query throwOnError, useSuspenseQuery エラー, react-router ErrorBoundary loader, React.lazy チャンク読み込み失敗, fetch は 404 で reject しない"
locale: ja
translationOf: '251117'
sourceHash: c96bb88ab7f668ce378884bc667c9de8ab866c0d061fafe081c92413263f49c1
---

React で同じ `new Error('boom')` を七つの場所で投げてみると、`ErrorBoundary` に届くのは四つだけだ。残りの三つは `ErrorBoundary` の中で投げたのに、そのまま素通りしてブラウザのグローバルへ出ていく。この記事では、その違いがなぜ生まれるのか、そしてサーバーの失敗やページ遷移の失敗は誰が受け取るのかをまとめる。

タイトルの「伝播」は、投げたエラーがどこまで上がって誰が受け取るのかを指す。投げた場所と受け取る場所はいつも同じとは限らない。`ErrorBoundary` を画面ごとに巻いておけば隙間はなさそうに見えるが、何が実際にそこへ届くのかは別に知っておく必要がある。

下のウィジェットで左の場所を選ぶと、点線の箱の中で実際にエラーが投げられる。点線の箱が `ErrorBoundary` で、エラーを受け取ると中が fallback に変わる。受け取られなかったエラーは画面に何の変化もないので、そのエラーがどこへ行ったのかをウィジェットが下に書いてくれる。

:::widget-error-propagation
:::

## ErrorBoundary が受け取るもの

`ErrorBoundary` は、React がツリーの中で捕まえて渡してくれたエラーだけを受け取る。その正体はメソッドを二つ持つクラスコンポーネントだ。

```js
static getDerivedStateFromError(e) { ... }
componentDidCatch(e, t) { ... }
```

`getDerivedStateFromError` は fallback を描くための状態を作り、`componentDidCatch` はログを残す役目を担う。`react-error-boundary` のようなライブラリも、このクラスを一度作って隠しておいたものだ。

React のドキュメントは、`ErrorBoundary` が受け取らないものをこう書いている。

::::quote
:::translation
イベントハンドラ、サーバーレンダリング、`ErrorBoundary` 自身が投げたもの、非同期コード(たとえば `setTimeout` や `requestAnimationFrame` のコールバック)。例外が一つあり、`useTransition` フックが返す `startTransition` 関数だ。その transition 関数の中で投げたものは Error Boundary が捕まえる。
:::

:::original
Event handlers, Server side rendering, Errors thrown in the error boundary itself (rather than its children), Asynchronous code (e.g. `setTimeout` or `requestAnimationFrame` callbacks); an exception is the usage of the `startTransition` function returned by the `useTransition` Hook. Errors thrown inside the transition function are caught by error boundaries
:::
::::

ウィジェットの結果もこの文と同じだ。レンダー中、`useEffect` の中、`startTransition` の中、`lazy` の import 失敗は `ErrorBoundary` へ行く。`onClick` ハンドラ、`setTimeout` のコールバック、処理されなかった Promise の reject は `window` へ行く。

![投げた場所七つのうち四つは ErrorBoundary へ、三つは window へ行く図](1.png?w=720)

分かれ目は、そのコードが実行されるときに React がそばにいるかどうかだ。`startTransition` の中の処理は React が直接実行するので、エラーが出れば捕まえてツリーへ戻せる。`setTimeout` のコールバックは React と関係なく後でブラウザが実行するので、React は捕まえられない。

関数コンポーネントでは `ErrorBoundary` を作れないことも知っておくとよい。エラーが出ると React は親のほうへ上がりながら受け取るコンポーネントを探すが、止まるのはクラスコンポーネントだけで、関数コンポーネントは素通りする。図の数字は React がコンポーネントの種類ごとに付ける番号だ。

![エラーが関数コンポーネント二つを素通りし、クラスコンポーネントの ErrorBoundary で止まる図](2.png?w=720)

だから関数コンポーネントに `getDerivedStateFromError` を付けても呼ばれない。受け取る場所を見つけられなかったエラーはルートまで上がり、React は画面全体を取り払う。

## 型検査が終わる場所

型エラーはユーザーには届かない。ビルドで止まり、止まったコードはデプロイされないからだ。問題は、型検査がどこまで守ってくれるかだ。

```ts
async function getComments(postId: string): Promise<Comment[]> {
  const res = await fetch(`/api/posts/${postId}/comments`)
  const data = await res.json()
  return data.comments
}
```

戻り値の型に `Promise<Comment[]>` と書いたので、この関数を呼ぶコードは配列を受け取ると信じる。ところが `res.json()` の型は `Promise<any>` だ。サーバーが実際に何を返したのかをコンパイラは知らず、その後に書いた型は誰も確かめていない約束にすぎない。

だからサーバーが 200 で `{ comments: null }` を返すと、`comments.length` を読む行がレンダー中に `TypeError` を投げる。HTTP も成功し、型検査も通ったのに画面が壊れる。

**型検査が終わる場所には、ランタイムの検査を置く必要がある**。その検査をどこに置くかで、同じ失敗が別の場所へ行く。レンダーで読んでいて壊れればレンダーエラーになって `ErrorBoundary` へ行き、データを受け取る関数で先に検査して投げれば、そのリクエストの失敗になる。

## レンダーと useEffect

React ツリーの中で投げたエラーは、いちばん近い `ErrorBoundary` が受け取る。レンダー中に `null` のプロパティを読んだり、配列でない値に `map` を呼んだりすると、いつもこちらだ。

`useEffect` の中で投げたエラーも受け取る。effect は React が直接実行するからだ。ただし effect の中で仕掛けたタイマーは違う。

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

どちらのコードも同じ `useEffect` の中にある。それでも二つ目のコールバックは後でブラウザが実行するので、`ErrorBoundary` には届かない。コードがどこに書いてあるかより、誰が実行するかが大事だ。

## サーバーデータ

サーバーが失敗しても、エラーがひとりでに投げられるわけではない。フロントエンドで失敗の処理が厄介なのはここだ。

### fetch とサーバーエラー

`fetch` が reject するのは、ネットワークが切れたときのようにリクエストそのものが失敗したときだけだ。サーバーが 404 や 500 で応答しても、`fetch` からすれば応答を受け取ったので成功だ。だから `fetch` だけを使うと、500 の応答は誰にも気づかれずに過ぎていく。`axios` はこうした応答で自分から投げるが、`fetch` はそうしない。

サーバーの失敗をエラーに変える作業は自分でやる必要がある。

```ts
const response = await fetch('/todos/' + todoId)
if (!response.ok) {
  throw new Error('Network response was not ok')
}
```

この三行がなければ、以下の内容は意味がない。投げられなかったエラーはどこへも行かない。

### 同じ 500 が行く五つの場所

TanStack Query を使うと、同じ 500 一回が、フックをどう呼んだかによって五つの場所に分かれる。以下はオプションに手を付けていない場合の話だ。

`useQuery` はエラーを投げない。失敗は `query.error` に入り、コンポーネントはいつもどおりレンダーされる。外側の `ErrorBoundary` は失敗があったことを知らない。

`useSuspenseQuery` は投げるが、キャッシュに見せるデータがないときだけ投げる。判定は一行だ。

```js
const defaultThrowOnError = (_error, query) => query.state.data === void 0;
```

初めて来たユーザーはキャッシュが空なので、失敗すると fallback を見る。一方、すでに画面を見ていたユーザーが別のタブへ行って戻ってきて、再取得に失敗した場合は、キャッシュに古いデータがあるので投げない。画面は古い値をそのまま見せ、失敗したという表示もない。画面が壊れないのでおおむね問題のない動作だが、ユーザーが失敗に気づかないという点はわかったうえで選ぶべきだ。

mutation が返す二つの関数は `ErrorBoundary` へは行かない。`mutate` は失敗してもエラーを投げず、失敗は `mutation.error` に入る。

```js
observer.mutate(args[0], args[1]).catch(noop);
```

`mutateAsync` は失敗を `await` した場所へ返すので、そこで `catch` で受け取る必要がある。レンダー中に投げるわけではないので、こちらも `ErrorBoundary` とは関係がない。

`useQuery` と `useMutation` で `throwOnError` オプションを有効にすると、失敗したときにレンダー中に投げ、そうなると `ErrorBoundary` へ行く。`useSuspenseQuery` はこのオプションを渡しても無視し、上の判定を使う。

![サーバーの 500 一つが useQuery、useSuspenseQuery、throwOnError を有効にしたフック、mutate、mutateAsync を通って五つの場所に分かれ、そのうち二つだけが ErrorBoundary へ行く図](3.png?w=720)

まとめると、同じ 500 が `query.error`、`mutation.error`、呼び出した場所の `catch`、そして `ErrorBoundary` の二つのケースへ行く。`ErrorBoundary` へ行くのは、`useSuspenseQuery` がキャッシュなしで失敗したときと、`throwOnError` を有効にしたときだけだ。**失敗の種類より、フックを呼んだ方法が失敗の行き先を決める**。

## ページ遷移

画面を移るときに出る失敗は、React ツリーの外で出るか中で出るかで分かれる。

### ツリーの外の loader

React Router の `loader` は、画面を描く前に実行される関数だ。React コンポーネントではないので、`react-error-boundary` でいくら巻いても loader の失敗は受け取れない。

その代わり、ルーターが自分の `ErrorBoundary` を別に持っている。ルートに `ErrorBoundary` を付けておくと、失敗したときにルーターが失敗したルートからいちばん近いものを選んで描く。下のほうのルートにもう一つ付ければ、fallback が描かれる範囲はその分狭くなる。

ルートの `ErrorBoundary` はエラーを props で受け取らず、`useRouteError()` で取り出す。サーバーが返したステータスコードが載ったエラーかどうかは `isRouteErrorResponse(error)` で確かめる。

### ツリーの中の lazy 失敗

`lazy(() => import('./Tab'))` のようにコードを後で取得する場合は逆だ。`import()` が失敗すると React が受け取り、いちばん近い `ErrorBoundary` へ渡す。ウィジェットの四つ目のボタンがこのケースだ。

原因の一つはデプロイだ。新しくデプロイすると古いコードファイルは消えるが、デプロイ前に開いておいた画面はまだ古いファイルのアドレスを持っている。その状態でそのコードを求めると `import()` が失敗する。

そして `lazy` は一度失敗するとその結果を覚えておき、それ以降は取得し直さずに同じエラーを投げる。

```js
throw payload._result;
```

だから `ErrorBoundary` をリセットして描き直しても、同じエラーがまた来る。この失敗を戻す方法はページを再読み込みすることだけだ。

同じページ遷移なのに、loader の失敗はルーターが受け取り、`lazy` の失敗は React が受け取る。この二つを区別せずに `ErrorBoundary` を置くと、どちらか一方は受け取る場所がない。

## グローバルハンドラ

`ErrorBoundary` が受け取れなかった三つは、ブラウザのグローバルイベントへ行く。イベントハンドラと `setTimeout` のコールバックで投げたエラーは `window` の `error` イベントへ、処理されなかった Promise の reject は `unhandledrejection` イベントへ行く。エラーモニタリングツールがブラウザのエラーを集める場所も、ほとんどがここだ。

React 19 は `createRoot` にエラーを受け取るオプションを三つ加えた。

| オプション | いつ呼ばれるか |
|---|---|
| `onCaughtError` | `ErrorBoundary` がエラーを捕まえたとき |
| `onUncaughtError` | エラーを捕まえた `ErrorBoundary` がないとき |
| `onRecoverableError` | React が自分で回復したとき |

**グローバルハンドラがエラーを受け取っても、画面が回復するわけではない**。`onClick` で投げたエラーを `window` が受け取ってモニタリングツールへ送っても、ユーザーの目にはボタンがただ押せなかったように見える。

## まとめ

`ErrorBoundary` は、React が実行するコードで出たエラーだけを受け取る。イベントハンドラとタイマーはその外で、サーバーの失敗は自分で投げないとエラーにならず、投げた後もフックをどう呼んだかで受け取る場所が変わる。loader の失敗はルーターが、`lazy` の失敗は React が受け取り、誰も受け取らなかったエラーはグローバルハンドラへ行くが、画面はそのままだ。

だから `ErrorBoundary` を置く前に、画面で失敗しうる場所を書き出して、それぞれがどこへ行くのかを印を付けてみるとよい。印を付けられない場所が隙間だ。

受け取る場所ごとに `ErrorBoundary` をどう分けておくかは [ErrorBoundary の配置](/251203)で、fallback の再試行ボタンが効かないケースは [再試行ボタンが効かない理由](/251128)で扱う。

:::ref
- [docs] [React, Component の Error Boundary](https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary)
- [docs] [React, createRoot のエラーコールバック](https://react.dev/reference/react-dom/client/createRoot)
- [docs] [React, lazy](https://react.dev/reference/react/lazy)
- [docs] [React Router, Error Boundaries](https://reactrouter.com/how-to/error-boundary)
- [docs] [TanStack Query, Query Functions](https://tanstack.com/query/latest/docs/framework/react/guides/query-functions)
- [docs] [MDN, unhandledrejection](https://developer.mozilla.org/en-US/docs/Web/API/Window/unhandledrejection_event)
- [docs] [MDN, fetch](https://developer.mozilla.org/en-US/docs/Web/API/Window/fetch)
- [docs] [axios, Error handling](https://axios.rest/pages/advanced/error-handling)
- [repo] [bvaughn/react-error-boundary](https://github.com/bvaughn/react-error-boundary)
:::
