---
emoji: 🔑
title: "queryKey"
seoTitle: "TanStack Query queryKey 완전 정복: query key factory 가이드"
date: "2026-01-04"
updatedAt: "2026-12-10"
categories: 프론트엔드 React TanStack-Query queryKey
description: "TanStack Query 의 queryKey 는 캐시를 찾는 이름이자 다시 요청할지 정하는 의존성 목록이다. 관리 방식이 인라인 배열에서 상수 객체, query key factory, v5 queryOptions 로 바뀐 이유와 각 단계가 맞는 시점을 정리한다."
keywords: "queryKey, query key factory, TanStack Query queryKey, queryKey 작성 규칙, queryOptions, setQueryData, TkDodo query keys, query-key-factory, React Query v5, 쿼리 무효화"
---

TanStack Query 를 쓰다 보면 queryKey 를 어디에 어떻게 둘지 고민하게 된다. 컴포넌트 안에 배열로 바로 적을지, 상수나 query key factory 로 모을지, v5 의 `queryOptions` 로 옮길지다. 이 글은 queryKey 가 무슨 일을 하는지 먼저 보고, 관리 방식이 어떤 문제 때문에 바뀌어 왔는지 순서대로 따라간다.

결론부터 말하면, 각 방식은 앞 방식에서 생긴 문제를 풀려고 나왔다. 그래서 가장 새로운 방식을 고르기보다, 지금 코드베이스가 어떤 문제를 겪고 있는지를 보고 고르면 된다.

필자도 queryKey 관리 방식을 몇 번이나 갈아엎었다. 처음에는 컴포넌트 안에 `['user', userId]` 같은 배열을 바로 적었다. 무효화할 때마다 같은 키를 여러 곳에 적다가 오타가 나기 시작해서 `QUERY_KEYS` 같은 상수 객체로 옮겼다. 그 뒤 TkDodo 의 글을 읽고 query key factory 로, 다시 `@lukemorales/query-key-factory` 라이브러리로 넘어갔고, v5 가 나오고는 `queryOptions` 로 또 바꿨다.

## queryKey가 없던 시절

TanStack Query 같은 라이브러리가 없을 때는 `useState`, `useEffect`, `fetch` 를 조합해 데이터를 받았다.

```tsx
function UserProfile({ userId }: { userId: string }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    fetch(`/api/users/${userId}`)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) setUser(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  // ...
}
```

이 코드에는 캐시가 없다. 그래서 같은 `userId` 를 보는 컴포넌트가 페이지에 두 개 있으면 같은 요청이 두 번 나간다. 다른 페이지에 갔다가 돌아와도 처음부터 다시 받는다. 데이터를 언제 받았는지도 모르니 "받아 둔 값을 먼저 보여 주고 뒤에서 새로 받기" 같은 동작도 만들기 어렵다.

그다음에 많이 쓴 것이 Redux 와 redux-thunk 조합이다. 받은 데이터를 store 에 넣어 두면 다른 컴포넌트도 같은 데이터를 쓸 수 있었다. 대신 데이터 하나를 받으려고 액션 타입, reducer, 로딩과 성공과 실패 상태를 매번 직접 만들어야 했다. 필자는 이 시기에 실무를 시작했는데, 데이터 하나 받는 데 왜 파일을 여러 개 만들어야 하는지 늘 의문이었다.

두 방식이 모두 부딪힌 문제는 같다. 같은 요청을 다시 하지 않으려면 이 요청이 어떤 요청인지 알아볼 수 있어야 한다. SWR 과 TanStack Query 는 요청마다 식별자를 붙이고, 식별자가 같으면 캐시를 같이 쓰게 했다. 그 식별자가 queryKey 다.

## queryKey의 역할

TanStack Query 공식 문서는 queryKey 를 이렇게 설명한다.

::::quote
:::translation
핵심적으로 TanStack Query는 query key를 기준으로 쿼리 캐싱을 관리한다. query key의 최상위 수준은 배열이어야 한다... query key가 직렬화 가능하고 **쿼리 데이터에 고유하기만 하면**, 사용할 수 있다.
:::

:::original
At its core, TanStack Query manages query caching for you based on query keys. Query keys have to be an Array at the top level... As long as the query key is serializable, and **unique to the query's data**, you can use it.
:::
::::

같은 키는 같은 데이터를 뜻하고, 다른 데이터는 다른 키를 가져야 한다는 말이다. 캐시는 이 규칙 하나로 움직인다.

queryKey 는 `useEffect` 의 의존성 배열 역할도 한다. 의존성이 바뀌면 effect 가 다시 실행되듯이, queryKey 가 바뀌면 TanStack Query 가 새 데이터를 받는다.

```tsx
const { data } = useQuery({
  queryKey: ['user', userId],
  queryFn: () => fetchUser(userId),
});
```

`userId` 가 `'A'` 에서 `'B'` 로 바뀌면 키가 달라진다. 캐시에 그 키가 없으니 새로 받는다. "userId 가 바뀌었으니 다시 받아야 한다" 는 코드를 직접 쓸 필요가 없다.

렌더링할 때마다 배열이 새로 만들어지는데도 같은 키로 알아본다. TanStack Query 가 배열을 문자열로 바꾼 값으로 비교하기 때문이다. 이 비교가 어떻게 동작하는지는 [queryKey 비교 원리](/251230)에 따로 정리했다.

## queryKey 작성 규칙

queryKey 가 캐시의 이름이자 의존성 배열이라는 것을 알면 작성 규칙은 거기서 따라 나온다. 공식 문서가 권하는 규칙은 세 가지다.

### 배열 형태

문자열로 넘겨도 내부에서 배열로 바꿔 주므로 동작은 한다. 그래도 처음부터 배열로 쓰는 편이 일관된다.

```tsx
// 비권장
useQuery({ queryKey: 'todos', queryFn });

// 권장
useQuery({ queryKey: ['todos'], queryFn });
```

### queryFn이 쓰는 변수

```tsx
// 잘못된 예: userId가 쿼리키에 없다
useQuery({
  queryKey: ['user'],
  queryFn: () => fetchUser(userId),
});

// 올바른 예
useQuery({
  queryKey: ['user', userId],
  queryFn: () => fetchUser(userId),
});
```

`useEffect` 의 의존성 배열과 같다. 함수 안에서 쓰는 변수는 모두 키에 넣는다. 빠뜨리면 사용자가 바뀌었는데도 이전 사용자의 데이터가 그대로 보이는 버그가 생기고, 이런 버그는 찾기 어렵다.

### 넓은 것에서 좁은 것 순서

```tsx
// 좋다
['todos', 'list', { filter: 'done' }]
['todos', 'detail', todoId]

// 안 좋다 (순서가 뒤집혀 있음)
[{ filter: 'done' }, 'list', 'todos']
```

무효화 때문에 이 순서가 중요하다. `invalidateQueries` 는 넘긴 키로 시작하는 쿼리를 모두 무효화한다.

```tsx
// 모든 todos 관련 쿼리 무효화
queryClient.invalidateQueries({ queryKey: ['todos'] });
// → ['todos', 'list', ...], ['todos', 'detail', ...] 모두 매치된다

// list 쿼리만 무효화
queryClient.invalidateQueries({ queryKey: ['todos', 'list'] });
// → ['todos', 'list', ...]만 매치된다
```

넓은 것부터 적어 두면 "todos 데이터를 전부 다시 받아라" 부터 "이 항목 하나만 다시 받아라" 까지 한 줄로 쓸 수 있다. 처음에는 별것 아닌 규칙 같지만, 한 번 순서를 잘못 잡아서 무효화가 엉뚱한 범위에 걸리는 일을 겪어 보면 그 가치가 와닿는다.

## queryKey 관리 방식의 변화

여기부터는 필자가 실무에서 거쳐 온 관리 방식을 시간 순서대로 본다.

### 인라인 배열

가장 단순한 방식이다. 컴포넌트 안에서 문자열과 props 값을 조합한다.

```tsx
function UserProfile({ userId }: { userId: string }) {
  const { data } = useQuery({
    queryKey: ['user', userId],
    queryFn: () => fetchUser(userId),
  });
  // ...
}

function PostList({ filter }: { filter: PostFilter }) {
  const { data } = useQuery({
    queryKey: ['posts', filter],
    queryFn: () => fetchPosts(filter),
  });
  // ...
}
```

처음에는 이걸로 충분하다.

문제는 코드가 커지면서 생긴다. 사용자 정보를 고친 뒤 무효화하려면 사용자 쿼리의 키가 무엇이었는지 매번 검색해야 한다. 어떤 곳은 `['user', userId]`, 어떤 곳은 `['users', userId]` 로 적는 일도 생긴다. 둘은 다른 캐시라서 무효화가 한쪽에만 걸린다.

### 상수 객체

오타를 막으려고 키에 쓰는 문자열을 상수로 모은다.

```tsx
// queryKeys.ts
export const QUERY_KEYS = {
  USER: 'user',
  POSTS: 'posts',
  COMMENTS: 'comments',
} as const;

// 사용처
useQuery({
  queryKey: [QUERY_KEYS.USER, userId],
  queryFn: () => fetchUser(userId),
});
```

오타는 사라진다. 하지만 키를 조립하는 일은 여전히 사용처의 몫이다. 누군가는 `[QUERY_KEYS.USER, userId, 'detail']` 로, 누군가는 `['user', 'detail', userId]` 로 쓴다. 결국 어떤 모양이 맞는지 따로 정해서 외워야 한다.

### Query Key Factory

TkDodo 가 [Effective React Query Keys](https://tkdodo.eu/blog/effective-react-query-keys)에서 정리한 방식이다. 도메인마다 키를 만드는 객체를 두고, 넓은 키에서 좁은 키로 이어지는 관계를 함수로 적는다.

```tsx
// features/todos/queries.ts
const todoKeys = {
  all: ['todos'] as const,
  lists: () => [...todoKeys.all, 'list'] as const,
  list: (filters: string) => [...todoKeys.lists(), { filters }] as const,
  details: () => [...todoKeys.all, 'detail'] as const,
  detail: (id: number) => [...todoKeys.details(), id] as const,
};

// 사용
useQuery({ queryKey: todoKeys.detail(1), queryFn: ... });
useQuery({ queryKey: todoKeys.list('done'), queryFn: ... });

// 무효화
queryClient.invalidateQueries({ queryKey: todoKeys.all });        // 전체
queryClient.invalidateQueries({ queryKey: todoKeys.lists() });    // 모든 리스트
queryClient.invalidateQueries({ queryKey: todoKeys.detail(1) });  // 특정 항목
```

이제 키를 조립하는 규칙이 코드에 있다. 사용처는 `todoKeys.detail(1)` 을 부르기만 하면 되고, 무효화할 범위도 `all`, `lists()`, `detail(1)` 중에서 고르면 된다.

TkDodo 는 이 객체를 전역 파일에 모으지 말고 기능 폴더 안에 두라고 권한다. 키와 그 키를 쓰는 훅을 같은 `queries.ts` 에 둔다.

```
src/
└── features/
    └── todos/
        ├── index.tsx
        └── queries.ts   # 키와 훅을 모두 여기에
```

이렇게 두면 todos 를 고칠 때 todos 폴더만 보면 된다. 함께 바뀌는 것을 함께 두는 것이다.

### @lukemorales/query-key-factory

Query Key Factory 를 손으로 짜다 보면 비슷한 코드가 계속 쌓인다. 여러 도메인의 키를 하나로 합쳐 관리하고 싶을 때 정해진 모양이 없는 것도 아쉽다. [@lukemorales/query-key-factory](https://github.com/lukemorales/query-key-factory)는 이 방식을 라이브러리로 만든 것이다.

```tsx
import { createQueryKeys, mergeQueryKeys } from '@lukemorales/query-key-factory';

const users = createQueryKeys('users', {
  detail: (userId: string) => ({
    queryKey: [userId],
    queryFn: () => api.getUser(userId),
  }),
  list: (filters: UserFilters) => ({
    queryKey: [{ filters }],
    queryFn: () => api.getUsers(filters),
  }),
});

const todos = createQueryKeys('todos', {
  detail: (id: number) => ({
    queryKey: [id],
    queryFn: () => api.getTodo(id),
  }),
});

export const queries = mergeQueryKeys(users, todos);

// 사용
useQuery(queries.users.detail('abc'));
useQuery(queries.todos.detail(1));

// 무효화
queryClient.invalidateQueries(queries.users._def);            // 모든 user 쿼리
queryClient.invalidateQueries(queries.users.detail('abc'));   // 특정 항목
```

`createQueryKeys` 가 도메인 이름을 키 앞에 붙여 주고, `mergeQueryKeys` 로 도메인들을 합친다. 도메인 전체 키는 `_def` 로 꺼낸다. 손으로 짤 때 매번 붙이던 `as const` 도 필요 없다.

이 라이브러리는 한동안 거의 표준처럼 쓰였고 필자도 오래 썼다. `queryOptions` 가 나오면서 상황이 바뀌었다.

### queryOptions

TanStack Query v5 는 `queryOptions` 라는 함수를 내놓았다. v5 에서는 모든 훅이 인자를 객체 하나로 받는데, `queryOptions` 는 그 객체를 따로 정의해 두고 여러 곳에서 쓰게 해 준다.

```tsx
import { queryOptions } from '@tanstack/react-query';

export const userDetailOptions = (userId: string) =>
  queryOptions({
    queryKey: ['user', userId],
    queryFn: () => fetchUser(userId),
    staleTime: 5 * 60 * 1000,
  });

// 어디서나 사용 가능
useQuery(userDetailOptions('abc'));
useSuspenseQuery(userDetailOptions('abc'));
queryClient.prefetchQuery(userDetailOptions('abc'));
queryClient.setQueryData(userDetailOptions('abc').queryKey, newUser);
```

처음 보면 객체를 함수로 한 번 감싼 것과 뭐가 다른지 의문이 든다. TkDodo 도 [The Query Options API](https://tkdodo.eu/blog/the-query-options-api)에서 런타임에는 받은 객체를 그대로 돌려줄 뿐이라고 말한다. 차이는 타입에서 생긴다.

## queryOptions의 DataTag

`queryOptions` 는 돌려주는 queryKey 에 "이 키로 찾으면 이런 타입의 데이터가 나온다" 는 표시를 붙인다. TanStack Query 안에서는 이 표시를 `DataTag` 라고 부른다. 대략 이런 모양이다.

```typescript
declare const dataTagSymbol: unique symbol;
declare const dataTagErrorSymbol: unique symbol;

export type DataTag<TType, TValue, TError = unknown> = TType & {
  [dataTagSymbol]: TValue;
  [dataTagErrorSymbol]: TError;
};
```

런타임에는 아무것도 없고 TypeScript 만 보는 표시다. TypeScript 는 이 배열을 `TValue` 타입 데이터와 연결된 배열로 본다. `unique symbol` 은 다른 어떤 선언과도 겹치지 않는 이름을 만들어서, 이 표시가 다른 코드의 속성과 부딪히지 않게 한다.

이 표시 덕분에 키만 넘겨도 데이터 타입이 따라온다.

```tsx
const data = queryClient.getQueryData(['user', 'abc']); // unknown
const data = queryClient.getQueryData(userDetailOptions('abc').queryKey); // User | undefined
```

`getQueryData` 와 `setQueryData` 는 키 하나만 받는데, 그 키에 타입이 붙어 있으니 반환 타입이 추론된다. 제네릭을 직접 넘길 필요가 없고, `setQueryData` 에 잘못된 타입을 넣으면 컴파일러가 잡는다.

**이 추론은 queryKey 와 queryFn 을 한곳에서 같이 선언해야만 동작한다.** queryFn 이 돌려주는 타입을 queryKey 에 붙이려면 둘이 같은 자리에 있어야 하기 때문이다.

그래서 v5 는 앞의 방식들과 방향이 반대다. 앞의 방식들은 queryKey 를 따로 떼어 관리하는 데 무게를 뒀고, v5 는 queryKey 와 queryFn 을 다시 한 단위로 묶는다. TkDodo 는 "QueryKey 를 QueryFunction 과 분리한 것은 실수였다" 고까지 말한다. 키는 결국 함수가 쓰는 의존성을 모은 것이라서 둘을 떼어 놓을 수 없다는 이유다.

## queryOptions와 factory 합치기

`queryOptions` 는 도메인별 factory 와 합칠 때 쓸모가 커진다. 다음처럼 쓸 수 있다.

```tsx
import { queryOptions } from '@tanstack/react-query';

export const todoQueries = {
  all: () => ['todos'] as const,
  lists: () => [...todoQueries.all(), 'list'] as const,
  list: (filters: TodoFilters) =>
    queryOptions({
      queryKey: [...todoQueries.lists(), filters],
      queryFn: () => fetchTodos(filters),
      staleTime: 30 * 1000,
    }),
  details: () => [...todoQueries.all(), 'detail'] as const,
  detail: (id: number) =>
    queryOptions({
      queryKey: [...todoQueries.details(), id],
      queryFn: () => fetchTodo(id),
      staleTime: 5 * 60 * 1000,
    }),
};
```

### 무효화용 배열과 조회용 옵션

`todoQueries.all()` 과 `todoQueries.lists()` 는 배열을 돌려주고, `todoQueries.detail(1)` 은 `queryOptions` 로 만든 옵션 객체를 돌려준다. 무효화에는 배열을, 조회에는 옵션 객체를 쓴다.

```tsx
useQuery(todoQueries.detail(1));                                // 옵션 객체
queryClient.invalidateQueries({ queryKey: todoQueries.all() }); // 배열
```

정확히 그 키 하나만 무효화하고 싶으면 `exact: true` 를 준다. 이때는 그 키로 시작하는 다른 쿼리는 건드리지 않는다.

```tsx
queryClient.invalidateQueries({
  queryKey: todoQueries.detail(1).queryKey,
  exact: true,
});
```

키를 이렇게 설계해 두면 무효화 범위가 코드의 뜻과 맞아떨어진다. todos 를 다 갱신하려면 `all()`, 리스트만이면 `lists()`, 항목 하나면 `detail(id)` 다. 키가 `['todoList']`, `['todoDetail', 1]` 처럼 흩어져 있었다면 todos 전체를 무효화하려고 두 줄을 따로 쓰거나 별도 상수를 만들어야 했을 것이다. 그리고 새 키를 추가하면서 그 상수에 넣는 것을 깜빡하면 무효화에서 빠진다.

### 컴포넌트별 옵션 덮어쓰기

`queryOptions` 가 돌려주는 것은 객체라서 쓰는 자리에서 옵션을 더할 수 있다.

```tsx
const { data: title } = useQuery({
  ...todoQueries.detail(1),
  select: (todo) => todo.title,  // 컴포넌트별로 다른 select 적용
});
```

`select` 가 돌려주는 타입도 추론되어 `data` 는 `string` 이 된다. 도메인 정의는 한곳에 두고, 컴포넌트는 필요한 부분만 골라 쓴다.

### 커스텀 훅 대신 queryOptions

v4 때는 `useTodoDetail` 처럼 도메인마다 커스텀 훅을 만드는 일이 많았다. 그런데 훅은 컴포넌트 밖에서 부를 수 없다. 그래서 라우터의 loader 나 이벤트 핸들러에서 미리 받아 두려면 `queryClient.prefetchQuery` 에 키와 함수를 다시 적어야 했다.

`queryOptions` 로 정의해 두면 앞의 `userDetailOptions` 예처럼 `useQuery` 에도 `prefetchQuery` 에도 같은 정의를 넘기면 된다. 그래서 TkDodo 는 v5 에서는 훅보다 `queryOptions` 를 먼저 정의하라고 권한다. 훅은 필요할 때만 얇게 감싸는 용도가 된다.

## QueryFunctionContext와 의존성

queryFn 은 인자로 `QueryFunctionContext` 라는 객체를 받는데, 그 안에 호출할 때의 queryKey 가 들어 있다. 이걸 쓰면 키와 함수의 의존성이 어긋나는 실수를 막을 수 있다.

```tsx
queryOptions({
  queryKey: ['user', userId, { include: 'profile' }] as const,
  queryFn: ({ queryKey }) => {
    const [, id, options] = queryKey;
    return fetchUser(id, options);
  },
});
```

먼저 실수하는 코드를 보자. [TkDodo 의 글](https://tkdodo.eu/blog/leveraging-the-query-function-context)에 나오는 예다.

```tsx
const sortBy = 'name';

queryOptions({
  queryKey: ['users'],
  queryFn: () => fetchUsers({ sortBy }),
});
```

queryFn 이 바깥 변수 `sortBy` 를 쓰는데 키에는 없다. 그래서 `sortBy` 가 바뀌어도 캐시가 갱신되지 않는다. queryFn 이 바깥 변수를 끌어다 쓰는 한 이런 실수는 언제든 생긴다.

그래서 queryFn 이 바깥 변수를 쓰지 않게 만든다. 필요한 값을 모두 queryKey 에서 꺼내 쓰면, 키에 넣지 않은 값은 함수 안에서 쓸 방법이 없다.

```tsx
queryOptions({
  queryKey: ['users', { sortBy }] as const,
  queryFn: ({ queryKey: [, { sortBy }] }) => fetchUsers({ sortBy }),
});
```

새 의존성을 키에 넣지 않고 쓰려고 하면 컴파일러가 그런 값이 없다고 잡는다. 키와 함수를 맞추는 일을 팀의 약속 대신 타입 검사에 맡기는 셈이다.

## 마무리

queryKey 는 TanStack Query 가 데이터를 알아보고 캐시하는 단위다. 이 작은 배열이 캐시의 이름, 의존성 배열, 무효화 범위를 함께 맡고, v5 부터는 데이터 타입까지 담는다. 맡은 일이 많은 만큼 어떻게 쓰고 관리하느냐가 코드베이스 전체를 읽기 쉽게도 어렵게도 만든다.

관리 방식의 각 단계는 그때 누군가 실제로 겪은 문제에 대한 답이었다. 그렇다고 모든 쿼리를 `queryOptions` 로 빼야 하는 것은 아니다. 한 번만 쓰는 쿼리를 도메인 factory 로 빼면 읽는 사람이 파일 두 개를 오가야 할 뿐이다. 필요해졌을 때 한 단계씩 올라가면 된다.

여러분의 프로젝트에서도 한 번 살펴보면 좋겠다. queryKey 가 코드 곳곳에 어떻게 흩어져 있는지, 무효화는 어떻게 하고 있는지, 그 구조가 지금의 팀 규모와 도메인에 맞는지 말이다.

:::ref
- [docs] [TanStack Query, Query Keys](https://tanstack.com/query/latest/docs/framework/react/guides/query-keys)
- [docs] [TanStack Query, Query Options](https://tanstack.com/query/v5/docs/framework/react/guides/query-options)
- [docs] [TanStack Query, TypeScript](https://tanstack.com/query/v5/docs/framework/react/typescript)
- [article] [TanStack, Announcing TanStack Query v5](https://tanstack.com/blog/announcing-tanstack-query-v5)
:::
