---
emoji: 🔑
title: "queryKey"
seoTitle: "TanStack Query queryKey: a guide to query key factories"
date: "2026-01-04"
updatedAt: "2026-12-10"
categories: frontend React TanStack-Query queryKey
description: "A TanStack Query queryKey is both a cache name and a dependency list. Why key management moved from inline arrays to queryOptions, and when each fits."
keywords: "queryKey, query key factory, TanStack Query queryKey, queryKey best practices, queryOptions, setQueryData, TkDodo query keys, query-key-factory, React Query v5, query invalidation"
locale: en
translationOf: '260104'
sourceHash: 1d747813023ed1e115ee0bb61dbbebb9b095d2f7d151e46c5714e2718ac6e460
---

Once you use TanStack Query for a while, you start wondering where and how to keep your queryKeys. Do you write them as arrays right inside components, gather them into constants or a query key factory, or move them to v5's `queryOptions`? This post first looks at what a queryKey does, then follows, in order, the problems that changed how keys are managed.

To give the conclusion first: each approach came out to solve a problem the previous one created. So rather than picking the newest approach, look at what problem your codebase has right now and pick based on that.

I've torn up my own queryKey setup several times. At first I wrote arrays like `['user', userId]` right inside components. Writing the same key in several places every time I invalidated started causing typos, so I moved to a constant object like `QUERY_KEYS`. After that I read TkDodo's article and moved to a query key factory, then to the `@lukemorales/query-key-factory` library, and when v5 came out I switched again to `queryOptions`.

## Before queryKey

Before libraries like TanStack Query, we fetched data by combining `useState`, `useEffect`, and `fetch`.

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

This code has no cache. So if a page has two components looking at the same `userId`, the same request goes out twice. If you go to another page and come back, it fetches everything again from scratch. And since you don't know when the data was fetched, behavior like "show what you already have, then refetch in the background" is hard to build.

The next popular option was Redux with redux-thunk. If you put the fetched data in the store, other components could use the same data. In exchange, to fetch a single piece of data you had to write action types, a reducer, and loading, success, and failure states by hand every time. I started working professionally in that era, and I always wondered why fetching one piece of data needed several files.

Both approaches ran into the same problem. To avoid making the same request again, you have to be able to tell which request this is. SWR and TanStack Query attach an identifier to each request and share the cache when the identifiers match. That identifier is the queryKey.

## What queryKey does

The official TanStack Query docs describe queryKey like this.

::::quote
:::translation
At its core, TanStack Query manages query caching based on query keys. A query key must be an array at the top level... As long as the query key is serializable and **unique to the query's data**, you can use it.
:::

:::original
At its core, TanStack Query manages query caching for you based on query keys. Query keys have to be an Array at the top level... As long as the query key is serializable, and **unique to the query's data**, you can use it.
:::
::::

It means the same key stands for the same data, and different data must have a different key. The cache runs on this one rule.

A queryKey also works as the dependency array of `useEffect`. Just as an effect runs again when its dependencies change, TanStack Query fetches new data when the queryKey changes.

```tsx
const { data } = useQuery({
  queryKey: ['user', userId],
  queryFn: () => fetchUser(userId),
});
```

When `userId` changes from `'A'` to `'B'`, the key changes. That key isn't in the cache, so it fetches fresh data. You don't have to write code that says "userId changed, so fetch again."

A new array is created on every render, yet it's still recognized as the same key. That's because TanStack Query compares the arrays by the string it turns them into. How this comparison works is covered separately in [how queryKey comparison works](/251230).

## queryKey rules

Once you know a queryKey is both the cache's name and a dependency array, the rules follow from that. The official docs recommend three.

### Array form

If you pass a string, it's converted to an array internally, so it works. Still, writing an array from the start is more consistent.

```tsx
// 비권장
useQuery({ queryKey: 'todos', queryFn });

// 권장
useQuery({ queryKey: ['todos'], queryFn });
```

### Variables used by queryFn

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

It's the same as the `useEffect` dependency array. Put every variable used inside the function into the key. If you miss one, you get a bug where the previous user's data keeps showing even after the user changes, and bugs like that are hard to find.

### From broad to narrow

```tsx
// 좋다
['todos', 'list', { filter: 'done' }]
['todos', 'detail', todoId]

// 안 좋다 (순서가 뒤집혀 있음)
[{ filter: 'done' }, 'list', 'todos']
```

This order matters because of invalidation. `invalidateQueries` invalidates every query that starts with the key you pass.

```tsx
// 모든 todos 관련 쿼리 무효화
queryClient.invalidateQueries({ queryKey: ['todos'] });
// → ['todos', 'list', ...], ['todos', 'detail', ...] 모두 매치된다

// list 쿼리만 무효화
queryClient.invalidateQueries({ queryKey: ['todos', 'list'] });
// → ['todos', 'list', ...]만 매치된다
```

If you write broad parts first, everything from "refetch all todos data" to "refetch just this one item" fits in a single line. It looks like a minor rule at first, but once you get the order wrong and see invalidation hit the wrong range, its value sinks in.

## How queryKey management changed

From here on, we'll look at the approaches I went through at work, in chronological order.

### Inline arrays

This is the simplest approach. You combine strings and props values inside the component.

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

At first, this is enough.

The problem shows up as the code grows. To invalidate after updating user info, you have to search for what the user query's key was every time. Some places end up writing `['user', userId]` and others `['users', userId]`. These are different caches, so invalidation only hits one of them.

### Constant object

To prevent typos, you gather the strings used in keys into constants.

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

The typos go away. But assembling the key is still up to each call site. One person writes `[QUERY_KEYS.USER, userId, 'detail']`, another writes `['user', 'detail', userId]`. In the end you have to decide separately which shape is right and memorize it.

### Query Key Factory

This is the approach TkDodo laid out in [Effective React Query Keys](https://tkdodo.eu/blog/effective-react-query-keys). Each domain gets an object that builds keys, and the relationship from broad keys to narrow keys is written as functions.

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

Now the rules for assembling keys live in code. A call site just calls `todoKeys.detail(1)`, and the invalidation range is a choice among `all`, `lists()`, and `detail(1)`.

TkDodo recommends keeping this object inside the feature folder rather than collecting it in a global file. Keys and the hooks that use them go in the same `queries.ts`.

```
src/
└── features/
    └── todos/
        ├── index.tsx
        └── queries.ts   # 키와 훅을 모두 여기에
```

This way, when you change todos, you only need to look at the todos folder. You keep together the things that change together.

### @lukemorales/query-key-factory

When you write a Query Key Factory by hand, similar code keeps piling up. It's also a pity there's no set shape when you want to manage keys from several domains as one. [@lukemorales/query-key-factory](https://github.com/lukemorales/query-key-factory) turns this approach into a library.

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

`createQueryKeys` prefixes the domain name to the keys, and `mergeQueryKeys` combines the domains. The key for a whole domain comes out of `_def`. You also don't need the `as const` you used to add every time when writing it by hand.

For a while this library was used almost like a standard, and I used it for a long time too. With `queryOptions`, the picture changed.

### queryOptions

TanStack Query v5 introduced a function called `queryOptions`. In v5 every hook takes a single object as its argument, and `queryOptions` lets you define that object separately and use it in many places.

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

At first glance you wonder how this differs from wrapping an object in a function. TkDodo also says in [The Query Options API](https://tkdodo.eu/blog/the-query-options-api) that at runtime it just returns the object it received. The difference is in the types.

## The DataTag in queryOptions

`queryOptions` attaches a marker to the queryKey it returns, saying "look up with this key and you get data of this type." Inside TanStack Query, this marker is called `DataTag`. It looks roughly like this.

```typescript
declare const dataTagSymbol: unique symbol;
declare const dataTagErrorSymbol: unique symbol;

export type DataTag<TType, TValue, TError = unknown> = TType & {
  [dataTagSymbol]: TValue;
  [dataTagErrorSymbol]: TError;
};
```

It exists only for TypeScript and is nothing at runtime. TypeScript sees this array as one tied to data of type `TValue`. A `unique symbol` creates a name that can't collide with any other declaration, so this marker doesn't clash with properties in other code.

Thanks to this marker, passing just the key brings the data type along.

```tsx
const data = queryClient.getQueryData(['user', 'abc']); // unknown
const data = queryClient.getQueryData(userDetailOptions('abc').queryKey); // User | undefined
```

`getQueryData` and `setQueryData` take only a key, but since that key carries a type, the return type is inferred. You don't need to pass a generic yourself, and if you put the wrong type into `setQueryData`, the compiler catches it.

**This inference only works if queryKey and queryFn are declared together in one place.** To attach the type queryFn returns to the queryKey, the two have to sit in the same spot.

So v5 goes the opposite way from the earlier approaches. The earlier approaches put the weight on pulling queryKey out and managing it separately; v5 ties queryKey and queryFn back into one unit. TkDodo even says, "Separating QueryKey from QueryFunction was a mistake." His reason is that a key is ultimately the collected dependencies the function uses, so the two can't be pulled apart.

## Combining queryOptions with a factory

`queryOptions` becomes more useful when combined with a per-domain factory. You can write it like this.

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

### Arrays for invalidation, options for reading

`todoQueries.all()` and `todoQueries.lists()` return arrays, while `todoQueries.detail(1)` returns an options object made with `queryOptions`. Use the arrays for invalidation and the options objects for reading.

```tsx
useQuery(todoQueries.detail(1));                                // 옵션 객체
queryClient.invalidateQueries({ queryKey: todoQueries.all() }); // 배열
```

If you want to invalidate exactly that one key, pass `exact: true`. Then other queries that start with that key are left alone.

```tsx
queryClient.invalidateQueries({
  queryKey: todoQueries.detail(1).queryKey,
  exact: true,
});
```

Designing keys this way makes the invalidation range match what the code means. To refresh all todos it's `all()`, just the lists `lists()`, a single item `detail(id)`. If keys had been scattered like `['todoList']` and `['todoDetail', 1]`, you'd have had to write two separate lines or make a separate constant to invalidate all todos. And if you forgot to add a new key to that constant, it would be left out of invalidation.

### Overriding options per component

What `queryOptions` returns is an object, so you can add options where you use it.

```tsx
const { data: title } = useQuery({
  ...todoQueries.detail(1),
  select: (todo) => todo.title,  // 컴포넌트별로 다른 select 적용
});
```

The type `select` returns is inferred too, so `data` becomes `string`. The domain definition stays in one place, and components pick only the parts they need.

### queryOptions instead of custom hooks

In v4 it was common to make a custom hook per domain, like `useTodoDetail`. But hooks can't be called outside components. So to prefetch in a router loader or an event handler, you had to write the key and function again for `queryClient.prefetchQuery`.

If you define it with `queryOptions`, then, as in the earlier `userDetailOptions` example, you can hand the same definition to `useQuery` and to `prefetchQuery`. That's why TkDodo recommends defining `queryOptions` before hooks in v5. Hooks become thin wrappers you add only when needed.

## QueryFunctionContext and dependencies

queryFn receives an object called `QueryFunctionContext` as its argument, and it holds the queryKey at the time of the call. Using it prevents the mistake where the key and the function's dependencies drift apart.

```tsx
queryOptions({
  queryKey: ['user', userId, { include: 'profile' }] as const,
  queryFn: ({ queryKey }) => {
    const [, id, options] = queryKey;
    return fetchUser(id, options);
  },
});
```

First, look at code that makes the mistake. It's an example from [TkDodo's article](https://tkdodo.eu/blog/leveraging-the-query-function-context).

```tsx
const sortBy = 'name';

queryOptions({
  queryKey: ['users'],
  queryFn: () => fetchUsers({ sortBy }),
});
```

queryFn uses the outer variable `sortBy`, but the key doesn't include it. So even when `sortBy` changes, the cache isn't updated. As long as queryFn pulls in outer variables, this mistake can happen at any time.

So make queryFn not use outer variables. If you take every value you need from the queryKey, there's no way to use a value inside the function that you didn't put in the key.

```tsx
queryOptions({
  queryKey: ['users', { sortBy }] as const,
  queryFn: ({ queryKey: [, { sortBy }] }) => fetchUsers({ sortBy }),
});
```

If you try to use a new dependency without adding it to the key, the compiler flags that no such value exists. You're handing the job of keeping key and function in sync to the type checker instead of a team agreement.

## Wrapping up

A queryKey is the unit by which TanStack Query recognizes and caches data. This small array serves as the cache's name, the dependency array, and the invalidation range, and since v5 it carries the data type too. Because it does so much, how you write and manage it can make the whole codebase easier or harder to read.

Each stage of key management was an answer to a problem someone actually ran into at the time. That doesn't mean every query should be pulled out into `queryOptions`. Pulling a query used only once into a domain factory just makes readers jump between two files. Move up one stage at a time when you need to.

It's worth taking a look at your own project. How queryKeys are scattered across the code, how you handle invalidation, and whether that structure fits your current team size and domain.

:::ref
- [docs] [TanStack Query, Query Keys](https://tanstack.com/query/latest/docs/framework/react/guides/query-keys)
- [docs] [TanStack Query, Query Options](https://tanstack.com/query/v5/docs/framework/react/guides/query-options)
- [docs] [TanStack Query, TypeScript](https://tanstack.com/query/v5/docs/framework/react/typescript)
- [article] [TanStack, Announcing TanStack Query v5](https://tanstack.com/blog/announcing-tanstack-query-v5)
:::
