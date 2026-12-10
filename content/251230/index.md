---
emoji: 🧮
title: "queryKey 비교 원리"
seoTitle: "TanStack Query queryKey 비교 원리: hashKey 직렬화와 키 순서"
date: "2025-12-30"
updatedAt: '2026-12-10'
categories: 프론트엔드 React TanStack-Query queryKey
description: "TanStack Query는 queryKey를 hashKey로 문자열로 바꿔 캐시를 찾는다. 그래서 객체의 키 순서는 무시되고 배열의 순서는 남는다. undefined, Map 같은 값이 조용히 다른 값으로 바뀌는 경우와 필터가 키를 비교하는 방식도 정리한다."
keywords: "queryKey 비교, hashKey, queryHash, TanStack Query 캐시 키, React Query queryKey 순서, queryKeyHashFn, JSON.stringify 키 정렬, QueryCache"
---

TanStack Query는 queryKey 배열을 그대로 비교하지 않는다. `hashKey` 라는 함수로 queryKey를 문자열로 바꾸고, 그 문자열로 캐시를 찾는다. 이 글은 그 변환이 어떻게 일어나고, 그래서 어떤 키가 같은 키로 취급되는지 정리한 것이다.

결론부터 말하면 객체의 키 순서는 캐시에 영향을 주지 않고, 배열의 요소 순서는 영향을 준다. 그리고 `undefined` 나 `Map` 처럼 JSON으로 표현할 수 없는 값은 에러 없이 다른 값으로 바뀌어서, 서로 다른 키가 같은 키가 되기도 한다.

queryKey는 TanStack Query가 캐시를 관리하는 기준이다. `['user', userId]` 에서 `userId` 가 바뀌면 키가 달라지고, 캐시에 없으니 새로 데이터를 가져온다. 그런데 렌더링할 때마다 새 배열을 만드는데도 왜 매번 새로 가져오지 않는지가 이 글의 질문이다.

## 문자열로 바꾸는 이유

TanStack Query의 캐시는 메모리에 들고 있는 `Map` 하나다. [v5 구현](https://github.com/TanStack/query/blob/%40tanstack%2Fquery-core%405.104.1/packages/query-core/src/queryCache.ts)을 보면 `Map<string, Query>` 이고, 키는 queryKey를 문자열로 바꾼 `queryHash`, 값은 그 쿼리의 데이터와 상태를 담은 `Query` 객체다.

`useQuery` 가 호출되면 queryKey를 문자열로 바꾸고, 그 문자열로 `Map` 에서 찾는다. 있으면 그 `Query` 를 쓰고, 없으면 새로 만들어 넣는다.

배열을 그대로 `Map` 의 키로 쓰지 않는 이유는 `Map` 이 키를 참조로 비교하기 때문이다. 내용이 같아도 따로 만든 배열이면 다른 키로 본다.

```js
const m = new Map();
m.set(['user', 1], 'alice');
m.get(['user', 1]); // undefined. 새로 만든 배열은 다른 참조다
```

React 컴포넌트에서 `useQuery({ queryKey: ['user', userId] })` 는 렌더링할 때마다 새 배열을 만든다. 배열을 그대로 키로 썼다면 같은 데이터를 보는 컴포넌트가 렌더링할 때마다 캐시를 못 찾았을 것이다.

그래서 TanStack Query는 queryKey의 내용만으로 문자열을 만들고, 그 문자열을 키로 쓴다. 내용이 같으면 같은 문자열이 나오므로 같은 키가 된다.

## hashKey의 키 정렬

문자열을 만드는 함수가 [`hashKey`](https://github.com/TanStack/query/blob/%40tanstack%2Fquery-core%405.104.1/packages/query-core/src/utils.ts#L284-L295)다.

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

`JSON.stringify` 로 문자열을 만들되, 객체를 만나면 키를 정렬한 뒤에 문자열로 바꾼다.

정렬하는 이유는 `JSON.stringify` 가 키를 들어온 순서대로 쓰기 때문이다. 정렬하지 않으면 `{ a: 1, b: 2 }` 와 `{ b: 2, a: 1 }` 이 서로 다른 문자열이 되고, 같은 데이터를 두 번 요청하게 된다. 키를 정렬해 두면 어떤 순서로 썼든 같은 문자열이 나온다.

배열은 정렬하지 않는다. 배열은 순서 자체에 뜻이 있어서, 정렬하면 정보가 사라진다. 객체의 키 순서는 우연히 정해진 것이고, 배열의 순서는 쓰는 사람이 정한 것이다.

```tsx
useQuery({ queryKey: ['todos', { status: 'done', page: 1 }], queryFn });
useQuery({ queryKey: ['todos', { page: 1, status: 'done' }], queryFn });
// 키 순서만 다른 객체다. 두 쿼리는 같은 캐시를 쓴다

useQuery({ queryKey: ['todos', status, page], queryFn });
useQuery({ queryKey: ['todos', page, status], queryFn });
// 배열 순서가 다르다. 두 쿼리는 다른 캐시다
```

메인테이너 TkDodo가 [Effective React Query Keys](https://tkdodo.eu/blog/effective-react-query-keys)에서 queryKey를 넓은 것부터 좁은 것 순서로 쓰라고 권하는 것도 배열 순서에 뜻이 있기 때문이다. 그렇게 쓰면 앞부분이 같은 키들을 `['todos']` 하나로 한꺼번에 무효화할 수 있다. 이 비교는 뒤의 "필터의 키 비교"에서 다룬다.

키를 정렬하는 대상은 `{ foo: 1 }` 같은 일반 객체뿐이다. `class User { ... }` 로 만든 인스턴스는 정렬하지 않으므로, 필드를 넣은 순서가 다르면 값이 같아도 다른 문자열이 나올 수 있다.

## 직렬화가 바꾸는 값

객체 안의 `undefined` 는 문자열로 바꾸는 과정에서 사라진다. 그래서 `{ a: 1, b: undefined }` 와 `{ a: 1 }` 은 같은 키다. (필자는 이걸 모르고 "undefined를 명시적으로 넣었으니 다른 캐시지!"라고 생각한 실수를 한 적이 있다.)

배열 안의 `undefined` 는 사라지지 않고 `null` 이 된다. 그래서 `['user', undefined]` 와 `['user', null]` 은 같은 키이고, `['user']` 와는 다른 키다. `['user', userId]` 에서 `userId` 가 아직 없는 경우가 여기에 해당한다. `enabled: false` 로 요청을 막아 두어도 캐시에는 `["user",null]` 이라는 항목이 생긴다.

`undefined` 만 그런 것이 아니다. `hashKey` 는 `JSON.stringify` 를 쓰므로, JSON으로 표현할 수 없는 값은 대부분 에러 없이 다른 값으로 바뀐다. 아래 주석이 실제로 돌려 본 출력이다.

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

다른 값들도 정리하면 이렇다.

| 키에 넣은 값 | 바뀐 결과 | 같은 키로 취급되는 것 |
|---|---|---|
| 배열 안의 `undefined`, `NaN`, `Infinity`, 함수 | `null` | 그 자리에 `null` 을 넣은 키 |
| 객체 안의 `undefined`, 함수 | 속성이 사라진다 | 그 속성이 없는 키 |
| `Map`, `Set` | `{}` | 내용과 상관없이 모든 `Map`, `Set`, 빈 객체 |
| `Date` | ISO 문자열 | 같은 시각의 `Date` |
| `BigInt` | 에러를 던진다 | 없음 |
| 자기 자신을 참조하는 객체 | 에러를 던진다 | 없음 |

가장 위험한 것은 `Map` 과 `Set` 이다. 위 코드에서 `new Map([['a', 1]])` 로 넣은 데이터가 `new Map([['b', 2]])` 로 조회됐다. 에러가 나지 않으니, 화면에 다른 데이터를 그리고 있어도 알아챌 단서가 없다.

`Date` 는 같은 시각이면 같은 문자열이 되므로 안전한 편이다. 필자는 한 번 `Date` 를 그대로 넣어 두고 "왜 같은 시점인데 캐시가 갱신되지?" 하며 한참 헤맨 적이 있다. 같은 시점처럼 보여도 실제로는 시각이 달랐던 것이다. 렌더링 중에 `new Date()` 를 만들면 렌더링마다 밀리초 단위로 다른 시각이 들어가고, 그때마다 새 키가 된다.

그래서 queryKey에는 문자열, 숫자, 불리언, `null`, 그리고 이것들로 만든 배열과 일반 객체만 넣는 편이 안전하다.

## queryKeyHashFn

`queryKeyHashFn` 옵션을 쓰면 `hashKey` 대신 직접 만든 함수로 문자열을 만들 수 있다. `BigInt` 처럼 기본 함수가 에러를 던지는 값을 키에 넣어야 할 때 쓸 만하다.

다만 `hashKey` 를 통째로 바꾸는 것이라, 앞에서 본 키 정렬도 같이 사라진다.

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

`BigInt` 는 이제 키로 쓸 수 있지만, 같은 숫자를 담은 문자열과 같은 키가 된다. 마지막 줄처럼 키 순서만 다른 객체도 더는 같은 키로 보지 않는다.

어디에 등록하느냐도 결과를 바꾼다. 위처럼 `QueryClient` 의 기본 옵션에 넣으면 `setQueryData` 와 `getQueryData` 도 이 함수를 쓴다. 그런데 `useQuery` 호출에만 적으면 `setQueryData` 같은 함수는 기본 `hashKey` 를 써서, 같은 키가 캐시 안에서 두 항목으로 갈린다.

그래서 이 옵션을 쓰기보다, queryKey를 만들 때 문자열로 바꿔도 뜻이 변하지 않는 값으로 미리 바꿔 넣는 편이 안전하다. 직접 만든 함수를 쓰면 키 정렬과 등록 위치를 모두 챙겨야 하기 때문이다.

## 필터의 키 비교

`invalidateQueries` 같은 필터는 키를 다른 방식으로 비교한다. 지금까지 말한 "같은 키"는 문자열이 같다는 뜻이고, 이 비교는 캐시를 찾을 때와 필터에 `exact: true` 를 줬을 때 쓰인다. 필터는 기본적으로 `partialMatchKey` 로 비교하는데, 이 함수는 문자열이 아니라 원래 queryKey를 앞에서부터 맞춰 본다. 객체는 필터 쪽에 적힌 키만 본다.

```js
import { partialMatchKey } from '@tanstack/query-core'

const queryKey = ['todos', { status: 'done', page: 1 }]
console.log(partialMatchKey(queryKey, ['todos'])) // true
console.log(partialMatchKey(queryKey, ['todos', { status: 'done' }])) // true
console.log(partialMatchKey(queryKey, [{ status: 'done' }])) // false
console.log(partialMatchKey(queryKey, ['todos', { status: 'todo' }])) // false
```

그래서 캐시에서 같은 키가 필터에서도 같다는 보장은 없다. `['user', undefined]` 로 만든 쿼리는 문자열로는 `['user', null]` 과 같지만, `['user', null]` 필터에는 걸리지 않는다. 반대로 `Date` 나 `Map` 을 필터에 넣으면 비교할 속성이 없어서, 같은 자리에 있는 어떤 `Date` 나 객체와도 맞는다고 판단한다.

## 마무리

TanStack Query는 queryKey 배열의 참조를 비교하지 않는다. `hashKey` 가 객체의 키를 정렬하며 queryKey를 문자열로 바꾸고, 그 문자열로 캐시를 찾는다. 그래서 객체의 키 순서는 캐시에 영향을 주지 않고, 배열의 순서는 영향을 준다. JSON으로 표현할 수 없는 값은 에러 없이 다른 값으로 바뀌어, 서로 다른 키가 조용히 같은 키가 되기도 한다.

무효화 같은 필터는 키의 앞부분을 맞춰 보므로, 캐시에서 같은 키가 필터에서도 같다고 기대하지 않는 편이 좋다. 결국 queryKey에 문자열로 바꿔도 뜻이 변하지 않는 단순한 값만 넣으면 두 비교가 모두 예상대로 동작한다.

queryKey를 어떻게 작성하고 관리할지, 인라인 배열에서 query key factory를 거쳐 `queryOptions` 까지 오게 된 흐름은 [queryKey](/260104)에서 다룬다.

다음에 queryKey에 객체나 `Map` 을 넣을 때, 그 값이 어떤 문자열로 바뀔지 한 번쯤 떠올려 보시길 바란다.

:::ref
- [docs] [TanStack Query, Query Keys](https://tanstack.com/query/latest/docs/framework/react/guides/query-keys)
- [docs] [TanStack Query, QueryClient](https://tanstack.com/query/latest/docs/framework/react/reference/classes/QueryClient)
:::
