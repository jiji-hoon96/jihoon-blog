---
emoji: 🧮
title: "How queryKey Comparison Works"
seoTitle: "How TanStack Query Compares queryKeys: hashKey and Key Order"
date: "2025-12-30"
updatedAt: '2026-12-10'
categories: frontend React TanStack-Query queryKey
description: "TanStack Query turns a queryKey into a string with hashKey, so object key order is ignored, array order is kept, and undefined or Map quietly change."
keywords: "queryKey comparison, hashKey, queryHash, TanStack Query cache key, React Query queryKey order, queryKeyHashFn, JSON.stringify sorted keys, QueryCache"
locale: en
translationOf: '251230'
sourceHash: 1f9f2ec4ca3732d035233c3ab005dce0ec035b6341cdc1ed1a7dea3a2e250636
---

TanStack Query does not compare queryKey arrays as they are. It turns the queryKey into a string with a function called `hashKey` and uses that string to look up the cache. This post covers how that conversion happens and, as a result, which keys are treated as the same key.

The short answer: the order of keys in an object does not affect the cache, but the order of elements in an array does. And values that JSON can't represent, like `undefined` or `Map`, turn into other values without an error, so different keys can end up as the same key.

The queryKey is what TanStack Query uses to manage its cache. In `['user', userId]`, when `userId` changes the key changes, and since it isn't in the cache, the data is fetched again. But a new array is created on every render, so why isn't the data fetched again every time? That is the question of this post.

## Why it becomes a string

TanStack Query's cache is a single `Map` held in memory. In the [v5 implementation](https://github.com/TanStack/query/blob/%40tanstack%2Fquery-core%405.104.1/packages/query-core/src/queryCache.ts) it is a `Map<string, Query>`: the key is `queryHash`, the queryKey turned into a string, and the value is a `Query` object holding that query's data and state.

When `useQuery` is called, it turns the queryKey into a string and looks it up in the `Map`. If it's there, it uses that `Query`; if not, it creates a new one and puts it in.

The array isn't used directly as the key of the `Map` because a `Map` compares keys by reference. Two arrays created separately are different keys even if their contents are the same.

```js
const m = new Map();
m.set(['user', 1], 'alice');
m.get(['user', 1]); // undefined. 새로 만든 배열은 다른 참조다
```

In a React component, `useQuery({ queryKey: ['user', userId] })` creates a new array on every render. If the array were used as the key directly, a component looking at the same data would miss the cache on every render.

So TanStack Query builds a string from the contents of the queryKey alone and uses that string as the key. Same contents give the same string, so they become the same key.

## Key sorting in hashKey

The function that builds the string is [`hashKey`](https://github.com/TanStack/query/blob/%40tanstack%2Fquery-core%405.104.1/packages/query-core/src/utils.ts#L284-L295).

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

It builds the string with `JSON.stringify`, but whenever it meets an object, it sorts the keys before turning it into a string.

It sorts because `JSON.stringify` writes keys in the order they were added. Without sorting, `{ a: 1, b: 2 }` and `{ b: 2, a: 1 }` would become different strings, and the same data would be requested twice. With the keys sorted, you get the same string no matter what order you wrote them in.

Arrays are not sorted. An array's order carries meaning, so sorting it would lose information. The key order of an object is set by accident; the order of an array is set by whoever writes it.

```tsx
useQuery({ queryKey: ['todos', { status: 'done', page: 1 }], queryFn });
useQuery({ queryKey: ['todos', { page: 1, status: 'done' }], queryFn });
// 키 순서만 다른 객체다. 두 쿼리는 같은 캐시를 쓴다

useQuery({ queryKey: ['todos', status, page], queryFn });
useQuery({ queryKey: ['todos', page, status], queryFn });
// 배열 순서가 다르다. 두 쿼리는 다른 캐시다
```

The maintainer TkDodo recommends in [Effective React Query Keys](https://tkdodo.eu/blog/effective-react-query-keys) that you write a queryKey from the broadest part to the narrowest, and that is also because array order has meaning. Written that way, keys that share the same beginning can all be invalidated at once with a single `['todos']`. This comparison is covered later in "How filters compare keys".

Only plain objects like `{ foo: 1 }` get their keys sorted. Instances created with `class User { ... }` are not sorted, so if the fields were added in a different order, you can get a different string even when the values are the same.

## Values that serialization changes

An `undefined` inside an object disappears when it's turned into a string. So `{ a: 1, b: undefined }` and `{ a: 1 }` are the same key. (I once made the mistake of thinking "I explicitly put undefined in there, so it must be a different cache!" without knowing this.)

An `undefined` inside an array doesn't disappear; it becomes `null`. So `['user', undefined]` and `['user', null]` are the same key, and a different key from `['user']`. This is what happens with `['user', userId]` while `userId` doesn't exist yet. Even if you block the request with `enabled: false`, an entry called `["user",null]` is created in the cache.

It isn't only `undefined`. Because `hashKey` uses `JSON.stringify`, most values JSON can't represent turn into other values without an error. The comments below are the output from actually running it.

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

Here is a summary of other values too.

| Value put in the key | What it becomes | What is treated as the same key |
|---|---|---|
| `undefined`, `NaN`, `Infinity`, functions inside an array | `null` | A key with `null` in that position |
| `undefined`, functions inside an object | The property disappears | A key without that property |
| `Map`, `Set` | `{}` | Every `Map`, `Set`, and empty object, regardless of contents |
| `Date` | ISO string | A `Date` with the same time |
| `BigInt` | Throws an error | None |
| An object that references itself | Throws an error | None |

The most dangerous are `Map` and `Set`. In the code above, data stored with `new Map([['a', 1]])` was read back with `new Map([['b', 2]])`. Since no error is thrown, there's no clue to notice even when the screen is showing different data.

`Date` is fairly safe, since the same time gives the same string. I once put a `Date` in as is and spent a long time wondering "why is the cache refreshing when it's the same point in time?" It looked like the same point in time, but the time was actually different. If you create `new Date()` during rendering, every render puts in a time that differs by milliseconds, and each one becomes a new key.

So it's safer to put only strings, numbers, booleans, `null`, and arrays and plain objects made of these into a queryKey.

## queryKeyHashFn

With the `queryKeyHashFn` option, you can build the string with your own function instead of `hashKey`. It's useful when you need to put a value in the key that the default function throws on, like `BigInt`.

But since it replaces `hashKey` entirely, the key sorting we saw earlier goes away too.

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

`BigInt` can now be used in a key, but it becomes the same key as a string holding the same number. And as the last line shows, objects that differ only in key order are no longer seen as the same key.

Where you register it also changes the result. If you put it in the `QueryClient` default options as above, `setQueryData` and `getQueryData` also use this function. But if you only set it on a `useQuery` call, functions like `setQueryData` use the default `hashKey`, and the same key splits into two entries in the cache.

So rather than using this option, it's safer to convert values when you build the queryKey into ones whose meaning doesn't change when turned into a string. With your own function, you have to take care of both key sorting and where it's registered.

## How filters compare keys

Filters like `invalidateQueries` compare keys a different way. The "same key" we've talked about so far means the strings are equal, and that comparison is used when looking up the cache and when you pass `exact: true` to a filter. By default a filter compares with `partialMatchKey`, and this function matches the original queryKey from the front, not the string. For objects, it only looks at the keys written on the filter side.

```js
import { partialMatchKey } from '@tanstack/query-core'

const queryKey = ['todos', { status: 'done', page: 1 }]
console.log(partialMatchKey(queryKey, ['todos'])) // true
console.log(partialMatchKey(queryKey, ['todos', { status: 'done' }])) // true
console.log(partialMatchKey(queryKey, [{ status: 'done' }])) // false
console.log(partialMatchKey(queryKey, ['todos', { status: 'todo' }])) // false
```

So there's no guarantee that keys that are the same in the cache are also the same for a filter. A query created with `['user', undefined]` is the same as `['user', null]` as a string, but it isn't caught by a `['user', null]` filter. Conversely, if you put a `Date` or `Map` in a filter, there are no properties to compare, so it matches any `Date` or object in the same position.

## Wrapping up

TanStack Query doesn't compare the reference of the queryKey array. `hashKey` turns the queryKey into a string while sorting object keys, and that string is used to look up the cache. So the key order of an object doesn't affect the cache, and the order of an array does. Values JSON can't represent turn into other values without an error, and different keys can quietly become the same key.

Filters like invalidation match the beginning of a key, so it's better not to expect that keys that are the same in the cache are also the same for a filter. In the end, if you put only simple values whose meaning doesn't change when turned into a string into a queryKey, both comparisons behave as expected.

How to write and manage queryKeys, and how things went from inline arrays through query key factories to `queryOptions`, is covered in [queryKey](/260104).

Next time you put an object or a `Map` into a queryKey, take a moment to think about what string that value will turn into.

:::ref
- [docs] [TanStack Query, Query Keys](https://tanstack.com/query/latest/docs/framework/react/guides/query-keys)
- [docs] [TanStack Query, QueryClient](https://tanstack.com/query/latest/docs/framework/react/reference/classes/QueryClient)
:::
