---
emoji: 🧮
title: "queryKey比較の仕組み"
seoTitle: "TanStack Query の queryKey 比較の仕組み: hashKey とキー順序"
date: "2025-12-30"
updatedAt: '2026-12-10'
categories: フロントエンド React TanStack-Query queryKey
description: "TanStack Query は queryKey を hashKey で文字列に変えてキャッシュを探す。そのためオブジェクトのキー順は無視され、配列の順序は残る。undefined や Map などの値が黙って別の値に変わるケースと、フィルターがキーを比較する方法も整理する。"
keywords: "queryKey 比較, hashKey, queryHash, TanStack Query キャッシュキー, React Query queryKey 順序, queryKeyHashFn, JSON.stringify キーのソート, QueryCache"
locale: ja
translationOf: '251230'
sourceHash: 1f9f2ec4ca3732d035233c3ab005dce0ec035b6341cdc1ed1a7dea3a2e250636
---

TanStack Query は queryKey 配列をそのまま比較しない。`hashKey` という関数で queryKey を文字列に変え、その文字列でキャッシュを探す。この記事では、その変換がどう行われ、その結果どんなキーが同じキーとして扱われるかを整理する。

結論から言うと、オブジェクトのキーの順序はキャッシュに影響せず、配列の要素の順序は影響する。そして `undefined` や `Map` のように JSON で表せない値はエラーなしに別の値に変わるので、異なるキーが同じキーになることもある。

queryKey は TanStack Query がキャッシュを管理する基準だ。`['user', userId]` で `userId` が変わるとキーが変わり、キャッシュにないのでデータを取り直す。では、レンダリングのたびに新しい配列を作っているのに、なぜ毎回取り直さないのか。これがこの記事の問いだ。

## 文字列に変える理由

TanStack Query のキャッシュは、メモリ上に持っている `Map` ひとつだ。[v5 の実装](https://github.com/TanStack/query/blob/%40tanstack%2Fquery-core%405.104.1/packages/query-core/src/queryCache.ts)を見ると `Map<string, Query>` で、キーは queryKey を文字列にした `queryHash`、値はそのクエリのデータと状態を持つ `Query` オブジェクトだ。

`useQuery` が呼ばれると、queryKey を文字列に変え、その文字列で `Map` を探す。あればその `Query` を使い、なければ新しく作って入れる。

配列をそのまま `Map` のキーに使わないのは、`Map` がキーを参照で比較するからだ。中身が同じでも、別々に作った配列なら別のキーとみなす。

```js
const m = new Map();
m.set(['user', 1], 'alice');
m.get(['user', 1]); // undefined. 새로 만든 배열은 다른 참조다
```

React コンポーネントの中で `useQuery({ queryKey: ['user', userId] })` はレンダリングのたびに新しい配列を作る。配列をそのままキーにしていたら、同じデータを見るコンポーネントがレンダリングのたびにキャッシュを見つけられなかっただろう。

そこで TanStack Query は queryKey の中身だけから文字列を作り、その文字列をキーにする。中身が同じなら同じ文字列になるので、同じキーになる。

## hashKey のキーのソート

文字列を作る関数が [`hashKey`](https://github.com/TanStack/query/blob/%40tanstack%2Fquery-core%405.104.1/packages/query-core/src/utils.ts#L284-L295) だ。

```typescript
export function hashKey(queryKey: QueryKey | MutationKey): string {
  return JSON.stringify(queryKey, (_, val) =>
    isPlainObject(val)
      ? Object.keys(val)
          .sort()
          .reduce((result, key) => {
            result[key] = val[key]
            return result
          }, {} as any)
      : val,
  )
}
```

`JSON.stringify` で文字列を作るが、オブジェクトに出会うとキーをソートしてから文字列にする。

ソートするのは、`JSON.stringify` がキーを追加された順に書くからだ。ソートしなければ `{ a: 1, b: 2 }` と `{ b: 2, a: 1 }` は別の文字列になり、同じデータを二回リクエストすることになる。キーをソートしておけば、どの順で書いても同じ文字列になる。

配列はソートしない。配列は順序そのものに意味があるので、ソートすると情報が失われる。オブジェクトのキー順はたまたま決まったもので、配列の順序は書く人が決めたものだ。

```tsx
useQuery({ queryKey: ['todos', { status: 'done', page: 1 }], queryFn });
useQuery({ queryKey: ['todos', { page: 1, status: 'done' }], queryFn });
// 키 순서만 다른 객체다. 두 쿼리는 같은 캐시를 쓴다

useQuery({ queryKey: ['todos', status, page], queryFn });
useQuery({ queryKey: ['todos', page, status], queryFn });
// 배열 순서가 다르다. 두 쿼리는 다른 캐시다
```

メンテナーの TkDodo が [Effective React Query Keys](https://tkdodo.eu/blog/effective-react-query-keys) で queryKey を広いものから狭いものの順に書くよう勧めているのも、配列の順序に意味があるからだ。そう書けば、先頭が同じキーを `['todos']` ひとつでまとめて無効化できる。この比較は後の「フィルターのキー比較」で扱う。

キーがソートされるのは `{ foo: 1 }` のようなプレーンオブジェクトだけだ。`class User { ... }` で作ったインスタンスはソートされないので、フィールドを入れた順序が違えば、値が同じでも別の文字列になることがある。

## シリアライズが変える値

オブジェクトの中の `undefined` は、文字列に変える過程で消える。だから `{ a: 1, b: undefined }` と `{ a: 1 }` は同じキーだ。(筆者はこれを知らずに「undefined を明示的に入れたんだから別のキャッシュだろう!」と思い込むミスをしたことがある。)

配列の中の `undefined` は消えずに `null` になる。だから `['user', undefined]` と `['user', null]` は同じキーで、`['user']` とは別のキーだ。`['user', userId]` で `userId` がまだないケースがこれに当たる。`enabled: false` でリクエストを止めていても、キャッシュには `["user",null]` というエントリができる。

`undefined` だけではない。`hashKey` は `JSON.stringify` を使うので、JSON で表せない値はほとんどがエラーなしに別の値に変わる。下のコメントは実際に動かした出力だ。

```js
import { hashKey, QueryClient } from '@tanstack/query-core'

console.log(hashKey(['user', undefined])) // ["user",null]
console.log(hashKey(['user', null])) // ["user",null]
console.log(hashKey(['user'])) // ["user"]
console.log(hashKey(['f', { cb: () => 1 }])) // ["f",{}]
console.log(hashKey(['m', new Map([['a', 1]])])) // ["m",{}]
console.log(hashKey(['d', new Date('2025-12-30T00:00:00Z')])) // ["d","2025-12-30T00:00:00.000Z"]

const queryClient = new QueryClient()
queryClient.setQueryData(['m', new Map([['a', 1]])], 'mapA')
console.log(queryClient.getQueryData(['m', new Map([['b', 2]])])) // mapA
```

ほかの値もまとめるとこうなる。

| キーに入れた値 | 変わった結果 | 同じキーとして扱われるもの |
|---|---|---|
| 配列の中の `undefined`、`NaN`、`Infinity`、関数 | `null` | その位置に `null` を入れたキー |
| オブジェクトの中の `undefined`、関数 | プロパティが消える | そのプロパティがないキー |
| `Map`、`Set` | `{}` | 中身に関係なく、すべての `Map`、`Set`、空オブジェクト |
| `Date` | ISO 文字列 | 同じ時刻の `Date` |
| `BigInt` | エラーを投げる | なし |
| 自分自身を参照するオブジェクト | エラーを投げる | なし |

いちばん危ないのは `Map` と `Set` だ。上のコードでは `new Map([['a', 1]])` で入れたデータが `new Map([['b', 2]])` で取り出せた。エラーが出ないので、画面に別のデータを描いていても気づく手がかりがない。

`Date` は同じ時刻なら同じ文字列になるので、比較的安全だ。筆者は一度 `Date` をそのまま入れておいて「同じ時点なのに、なぜキャッシュが更新されるんだ?」と長いこと悩んだことがある。同じ時点に見えて、実際には時刻が違っていたのだ。レンダリング中に `new Date()` を作ると、レンダリングのたびにミリ秒単位で違う時刻が入り、そのたびに新しいキーになる。

だから queryKey には文字列、数値、真偽値、`null`、そしてこれらで作った配列とプレーンオブジェクトだけを入れるほうが安全だ。

## queryKeyHashFn

`queryKeyHashFn` オプションを使うと、`hashKey` の代わりに自作の関数で文字列を作れる。`BigInt` のように標準の関数がエラーを投げる値をキーに入れたいときに使える。

ただし `hashKey` を丸ごと置き換えるので、先ほど見たキーのソートも一緒になくなる。

```js
import { QueryClient } from '@tanstack/query-core'

const bigintSafeHash = (queryKey) =>
  JSON.stringify(queryKey, (_, v) => (typeof v === 'bigint' ? v.toString() : v))

const queryClient = new QueryClient({
  defaultOptions: { queries: { queryKeyHashFn: bigintSafeHash } },
})

queryClient.setQueryData(['order', 9007199254740993n], 'ok')
console.log(queryClient.getQueryData(['order', 9007199254740993n])) // ok
console.log(queryClient.getQueryData(['order', '9007199254740993'])) // ok

queryClient.setQueryData(['todos', { status: 'done', page: 1 }], 'A')
console.log(queryClient.getQueryData(['todos', { page: 1, status: 'done' }])) // undefined
```

`BigInt` はキーに使えるようになったが、同じ数を持つ文字列と同じキーになる。最後の行のように、キー順だけが違うオブジェクトも、もう同じキーとはみなされない。

どこに登録するかでも結果が変わる。上のように `QueryClient` のデフォルトオプションに入れれば、`setQueryData` と `getQueryData` もこの関数を使う。ところが `useQuery` の呼び出しにだけ書くと、`setQueryData` などの関数は標準の `hashKey` を使うので、同じキーがキャッシュの中で二つのエントリに分かれる。

だからこのオプションを使うより、queryKey を作るときに、文字列にしても意味が変わらない値にあらかじめ変えて入れるほうが安全だ。自作の関数を使うと、キーのソートと登録場所の両方に気を配らなければならないからだ。

## フィルターのキー比較

`invalidateQueries` のようなフィルターは、キーを別の方法で比較する。ここまで言ってきた「同じキー」は文字列が同じという意味で、この比較はキャッシュを探すときと、フィルターに `exact: true` を渡したときに使われる。フィルターはデフォルトで `partialMatchKey` で比較し、この関数は文字列ではなく元の queryKey を先頭から照らし合わせる。オブジェクトは、フィルター側に書かれたキーだけを見る。

```js
import { partialMatchKey } from '@tanstack/query-core'

const queryKey = ['todos', { status: 'done', page: 1 }]
console.log(partialMatchKey(queryKey, ['todos'])) // true
console.log(partialMatchKey(queryKey, ['todos', { status: 'done' }])) // true
console.log(partialMatchKey(queryKey, [{ status: 'done' }])) // false
console.log(partialMatchKey(queryKey, ['todos', { status: 'todo' }])) // false
```

だから、キャッシュで同じキーがフィルターでも同じだという保証はない。`['user', undefined]` で作ったクエリは文字列としては `['user', null]` と同じだが、`['user', null]` のフィルターには引っかからない。逆に `Date` や `Map` をフィルターに入れると、比較するプロパティがないので、同じ位置にあるどんな `Date` やオブジェクトとも一致すると判断する。

## まとめ

TanStack Query は queryKey 配列の参照を比較しない。`hashKey` がオブジェクトのキーをソートしながら queryKey を文字列に変え、その文字列でキャッシュを探す。だからオブジェクトのキー順はキャッシュに影響せず、配列の順序は影響する。JSON で表せない値はエラーなしに別の値に変わり、異なるキーが黙って同じキーになることもある。

無効化のようなフィルターはキーの先頭を照らし合わせるので、キャッシュで同じキーがフィルターでも同じだと期待しないほうがいい。結局、queryKey に文字列にしても意味が変わらない単純な値だけを入れれば、二つの比較はどちらも期待どおりに動く。

queryKey をどう書いて管理するか、インライン配列から query key factory を経て `queryOptions` に至った流れは [queryKey](/260104) で扱う。

次に queryKey にオブジェクトや `Map` を入れるとき、その値がどんな文字列に変わるか、一度思い浮かべてみてほしい。

:::ref
- [docs] [TanStack Query, Query Keys](https://tanstack.com/query/latest/docs/framework/react/guides/query-keys)
- [docs] [TanStack Query, QueryClient](https://tanstack.com/query/latest/docs/framework/react/reference/classes/QueryClient)
:::
