---
emoji: 🧮
title: "queryKey 比较原理"
seoTitle: "TanStack Query 如何比较 queryKey：hashKey 序列化与键顺序"
date: "2025-12-30"
updatedAt: '2026-12-10'
categories: 前端 React TanStack-Query queryKey
description: "TanStack Query 用 hashKey 把 queryKey 转成字符串来查找缓存，所以对象的键顺序会被忽略，数组的顺序会保留。本文还整理了 undefined、Map 等值悄悄变成别的值的情况，以及过滤器是怎样比较键的，帮助你避开缓存键冲突。"
keywords: "queryKey 比较, hashKey, queryHash, TanStack Query 缓存键, React Query queryKey 顺序, queryKeyHashFn, JSON.stringify 键排序, QueryCache"
locale: zh-CN
translationOf: '251230'
sourceHash: 1f9f2ec4ca3732d035233c3ab005dce0ec035b6341cdc1ed1a7dea3a2e250636
---

TanStack Query 不会直接比较 queryKey 数组。它用一个叫 `hashKey` 的函数把 queryKey 转成字符串，再用这个字符串查找缓存。本文整理这个转换是怎样发生的，以及因此哪些键会被当成同一个键。

先说结论：对象里键的顺序不影响缓存，数组里元素的顺序会影响。而且像 `undefined`、`Map` 这样 JSON 无法表示的值，会不报错地变成别的值，所以不同的键也可能变成同一个键。

queryKey 是 TanStack Query 管理缓存的依据。在 `['user', userId]` 里，`userId` 一变，键就变了，缓存里没有，于是重新获取数据。可是每次渲染都会创建新数组，为什么不会每次都重新获取？这就是本文要回答的问题。

## 转成字符串的原因

TanStack Query 的缓存是放在内存里的一个 `Map`。看 [v5 的实现](https://github.com/TanStack/query/blob/%40tanstack%2Fquery-core%405.104.1/packages/query-core/src/queryCache.ts)，它是 `Map<string, Query>`：键是把 queryKey 转成字符串后的 `queryHash`，值是装着该查询数据和状态的 `Query` 对象。

调用 `useQuery` 时，它把 queryKey 转成字符串，再用这个字符串在 `Map` 里查找。找到就用那个 `Query`，找不到就新建一个放进去。

之所以不直接把数组当作 `Map` 的键，是因为 `Map` 按引用比较键。即使内容相同，分别创建的数组也会被当成不同的键。

```js
const m = new Map();
m.set(['user', 1], 'alice');
m.get(['user', 1]); // undefined. 새로 만든 배열은 다른 참조다
```

在 React 组件里，`useQuery({ queryKey: ['user', userId] })` 每次渲染都会创建新数组。如果直接用数组当键，看同一份数据的组件每次渲染都会找不到缓存。

所以 TanStack Query 只根据 queryKey 的内容生成字符串，并用这个字符串当键。内容相同就得到相同的字符串，也就成了同一个键。

## hashKey 的键排序

生成字符串的函数是 [`hashKey`](https://github.com/TanStack/query/blob/%40tanstack%2Fquery-core%405.104.1/packages/query-core/src/utils.ts#L284-L295)。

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

它用 `JSON.stringify` 生成字符串，但遇到对象时，会先把键排好序再转成字符串。

之所以排序，是因为 `JSON.stringify` 按键加入的顺序输出。不排序的话，`{ a: 1, b: 2 }` 和 `{ b: 2, a: 1 }` 会变成不同的字符串，同一份数据就会请求两次。把键排好序，不管按什么顺序写，得到的都是同一个字符串。

数组不排序。数组的顺序本身就有意义，排序会丢失信息。对象的键顺序是偶然形成的，数组的顺序是写代码的人定的。

```tsx
useQuery({ queryKey: ['todos', { status: 'done', page: 1 }], queryFn });
useQuery({ queryKey: ['todos', { page: 1, status: 'done' }], queryFn });
// 키 순서만 다른 객체다. 두 쿼리는 같은 캐시를 쓴다

useQuery({ queryKey: ['todos', status, page], queryFn });
useQuery({ queryKey: ['todos', page, status], queryFn });
// 배열 순서가 다르다. 두 쿼리는 다른 캐시다
```

维护者 TkDodo 在 [Effective React Query Keys](https://tkdodo.eu/blog/effective-react-query-keys) 里建议按从宽到窄的顺序写 queryKey，也是因为数组顺序有意义。这样写的话，开头相同的键可以用一个 `['todos']` 一次性失效。这种比较会在后面的「过滤器的键比较」里讲。

只有像 `{ foo: 1 }` 这样的普通对象才会对键排序。用 `class User { ... }` 创建的实例不排序，所以字段加入的顺序不同时，即使值相同，也可能得到不同的字符串。

## 序列化会改变的值

对象里的 `undefined` 在转成字符串的过程中会消失。所以 `{ a: 1, b: undefined }` 和 `{ a: 1 }` 是同一个键。（笔者曾经不知道这一点，犯过“我明确写了 undefined，那肯定是另一个缓存！”这样的错误。）

数组里的 `undefined` 不会消失，而是变成 `null`。所以 `['user', undefined]` 和 `['user', null]` 是同一个键，和 `['user']` 则是不同的键。`['user', userId]` 里 `userId` 还没有值的情况就属于这种。即使用 `enabled: false` 挡住了请求，缓存里也会出现一个叫 `["user",null]` 的条目。

不只是 `undefined`。`hashKey` 用的是 `JSON.stringify`，所以 JSON 无法表示的值大多会不报错地变成别的值。下面的注释是实际运行得到的输出。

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

其他值也整理如下。

| 放进键里的值 | 变成的结果 | 被当成同一个键的 |
|---|---|---|
| 数组里的 `undefined`、`NaN`、`Infinity`、函数 | `null` | 在那个位置放 `null` 的键 |
| 对象里的 `undefined`、函数 | 属性消失 | 没有该属性的键 |
| `Map`、`Set` | `{}` | 与内容无关，所有 `Map`、`Set` 和空对象 |
| `Date` | ISO 字符串 | 同一时刻的 `Date` |
| `BigInt` | 抛出错误 | 无 |
| 引用自身的对象 | 抛出错误 | 无 |

最危险的是 `Map` 和 `Set`。在上面的代码里，用 `new Map([['a', 1]])` 存进去的数据，用 `new Map([['b', 2]])` 查到了。因为不报错，即使页面上显示的是别的数据，也没有线索能察觉。

`Date` 只要是同一时刻就会得到同一个字符串，所以算比较安全。笔者有一次直接把 `Date` 放了进去，结果纳闷了很久：“明明是同一个时间点，缓存为什么会刷新？”看起来是同一个时间点，实际上时刻并不一样。如果在渲染时创建 `new Date()`，每次渲染都会放进一个毫秒级不同的时刻，每次都成了新键。

所以 queryKey 里只放字符串、数字、布尔值、`null`，以及由它们组成的数组和普通对象，会更安全。

## queryKeyHashFn

用 `queryKeyHashFn` 选项，可以用自己写的函数代替 `hashKey` 生成字符串。当需要把 `BigInt` 这类默认函数会抛错的值放进键里时，可以用它。

不过它是整个替换掉 `hashKey`，所以前面看到的键排序也会一起消失。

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

`BigInt` 现在可以用作键了，但它会和装着同一个数字的字符串成为同一个键。像最后一行那样，只有键顺序不同的对象，也不再被当成同一个键。

注册在哪里也会改变结果。像上面那样放进 `QueryClient` 的默认选项，`setQueryData` 和 `getQueryData` 也会使用这个函数。但如果只写在 `useQuery` 调用上，`setQueryData` 这类函数会使用默认的 `hashKey`，同一个键在缓存里会分成两个条目。

所以与其用这个选项，不如在生成 queryKey 时，先把值换成转成字符串后意义不变的值再放进去，这样更安全。用自己写的函数，就得同时顾及键排序和注册位置。

## 过滤器的键比较

`invalidateQueries` 这类过滤器用另一种方式比较键。前面说的“同一个键”指的是字符串相同，这种比较用在查找缓存时，以及给过滤器传 `exact: true` 时。过滤器默认用 `partialMatchKey` 比较，这个函数比较的不是字符串，而是从前往后对照原始的 queryKey。对于对象，它只看过滤器一侧写出的键。

```js
import { partialMatchKey } from '@tanstack/query-core'

const queryKey = ['todos', { status: 'done', page: 1 }]
console.log(partialMatchKey(queryKey, ['todos'])) // true
console.log(partialMatchKey(queryKey, ['todos', { status: 'done' }])) // true
console.log(partialMatchKey(queryKey, [{ status: 'done' }])) // false
console.log(partialMatchKey(queryKey, ['todos', { status: 'todo' }])) // false
```

所以，在缓存里是同一个键，并不保证在过滤器里也相同。用 `['user', undefined]` 创建的查询，作为字符串和 `['user', null]` 相同，却不会被 `['user', null]` 过滤器匹配到。反过来，如果把 `Date` 或 `Map` 放进过滤器，因为没有可比较的属性，它会判断和同一位置上的任何 `Date` 或对象都匹配。

## 结语

TanStack Query 不比较 queryKey 数组的引用。`hashKey` 一边对对象的键排序，一边把 queryKey 转成字符串，再用这个字符串查找缓存。所以对象的键顺序不影响缓存，数组的顺序会影响。JSON 无法表示的值会不报错地变成别的值，不同的键也可能悄悄变成同一个键。

失效这类过滤器对照的是键的开头部分，所以最好不要指望在缓存里相同的键在过滤器里也相同。归根结底，只要 queryKey 里只放转成字符串后意义不变的简单值，两种比较都会按预期工作。

queryKey 该怎么写、怎么管理，以及从内联数组经过 query key factory 走到 `queryOptions` 的过程，在 [queryKey](/260104) 里讲。

下次往 queryKey 里放对象或 `Map` 时，不妨想一想这个值会变成什么样的字符串。

:::ref
- [docs] [TanStack Query, Query Keys](https://tanstack.com/query/latest/docs/framework/react/guides/query-keys)
- [docs] [TanStack Query, QueryClient](https://tanstack.com/query/latest/docs/framework/react/reference/classes/QueryClient)
:::
