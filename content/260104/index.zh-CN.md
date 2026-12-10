---
emoji: 🔑
title: "queryKey"
seoTitle: "彻底掌握 TanStack Query queryKey: query key factory 指南"
date: "2026-01-04"
updatedAt: "2026-12-10"
categories: 前端 React TanStack-Query queryKey
description: "TanStack Query 的 queryKey 既是查找缓存的名字，也是决定是否重新请求的依赖列表。本文梳理它的管理方式为何从内联数组演变为常量对象、query key factory 和 v5 的 queryOptions，以及每个阶段各自适合在什么时候使用，帮助你根据代码库当前遇到的问题做出选择。"
keywords: "queryKey, query key factory, TanStack Query queryKey, queryKey 编写规则, queryOptions, setQueryData, TkDodo query keys, query-key-factory, React Query v5, 查询失效"
locale: zh-CN
translationOf: '260104'
sourceHash: 1d747813023ed1e115ee0bb61dbbebb9b095d2f7d151e46c5714e2718ac6e460
---

用 TanStack Query 用久了，就会纠结 queryKey 应该放在哪里、怎么放。是直接在组件里写成数组，还是集中到常量或 query key factory 里，还是迁移到 v5 的 `queryOptions`。本文先看 queryKey 做什么，再按顺序跟着看管理方式因为哪些问题一路变过来。

先说结论：每种方式都是为了解决前一种方式带来的问题而出现的。所以与其挑最新的方式，不如看看现在的代码库遇到了什么问题，再据此选择。

笔者也好几次推翻了自己的 queryKey 管理方式。一开始是在组件里直接写 `['user', userId]` 这样的数组。每次失效时都要在好几个地方写同样的键，结果开始出现拼写错误，于是换成了 `QUERY_KEYS` 这样的常量对象。之后读了 TkDodo 的文章，换成 query key factory，又转向 `@lukemorales/query-key-factory` 这个库，v5 出来后又改成了 `queryOptions`。

## 没有 queryKey 的时候

没有 TanStack Query 这类库的时候，我们组合 `useState`、`useEffect`、`fetch` 来获取数据。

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

这段代码没有缓存。所以如果页面上有两个组件看的是同一个 `userId`，同一个请求就会发出两次。去别的页面再回来，也要从头重新获取。连数据是什么时候获取的都不知道，所以“先显示已有的值，再在后台重新获取”这样的行为也很难做出来。

之后常用的是 Redux 加 redux-thunk 的组合。把获取到的数据放进 store，其他组件也能用同一份数据。代价是为了获取一份数据，每次都得亲手写 action 类型、reducer，以及加载、成功、失败的状态。笔者正是在这个时期开始工作的，一直很疑惑为什么获取一份数据就要建好几个文件。

两种方式碰到的是同一个问题。要想不重复发同一个请求，就得能认出这个请求是哪个请求。SWR 和 TanStack Query 给每个请求加上一个标识，标识相同就共用缓存。这个标识就是 queryKey。

## queryKey 的作用

TanStack Query 官方文档这样描述 queryKey。

::::quote
:::translation
从根本上说，TanStack Query 根据 query key 管理查询缓存。query key 的顶层必须是数组……只要 query key 可序列化，并且**对查询数据而言是唯一的**，就可以使用。
:::

:::original
At its core, TanStack Query manages query caching for you based on query keys. Query keys have to be an Array at the top level... As long as the query key is serializable, and **unique to the query's data**, you can use it.
:::
::::

意思是相同的键代表相同的数据，不同的数据必须有不同的键。缓存就靠这一条规则运转。

queryKey 也起着 `useEffect` 依赖数组的作用。就像依赖变化时 effect 会重新执行一样，queryKey 变化时 TanStack Query 会获取新数据。

```tsx
const { data } = useQuery({
  queryKey: ['user', userId],
  queryFn: () => fetchUser(userId),
});
```

`userId` 从 `'A'` 变成 `'B'`，键就变了。缓存里没有这个键，于是重新获取。不需要自己写“userId 变了所以要重新获取”这样的代码。

虽然每次渲染都会新建一个数组，但仍然被认作同一个键。这是因为 TanStack Query 用数组转成的字符串来比较。这种比较如何运作，另外整理在 [queryKey 比较原理](/251230)里。

## queryKey 编写规则

知道 queryKey 既是缓存的名字又是依赖数组，编写规则就顺理成章了。官方文档推荐的规则有三条。

### 数组形式

传字符串的话内部也会转成数组，所以能运行。不过从一开始就写成数组更一致。

```tsx
// 비권장
useQuery({ queryKey: 'todos', queryFn });

// 권장
useQuery({ queryKey: ['todos'], queryFn });
```

### queryFn 用到的变量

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

和 `useEffect` 的依赖数组一样。函数里用到的变量都要放进键里。漏掉的话，就会出现用户已经换了、却仍显示前一个用户数据的 bug，而这种 bug 很难找。

### 从宽到窄的顺序

```tsx
// 좋다
['todos', 'list', { filter: 'done' }]
['todos', 'detail', todoId]

// 안 좋다 (순서가 뒤집혀 있음)
[{ filter: 'done' }, 'list', 'todos']
```

因为失效，这个顺序很重要。`invalidateQueries` 会让所有以传入的键开头的查询失效。

```tsx
// 모든 todos 관련 쿼리 무효화
queryClient.invalidateQueries({ queryKey: ['todos'] });
// → ['todos', 'list', ...], ['todos', 'detail', ...] 모두 매치된다

// list 쿼리만 무효화
queryClient.invalidateQueries({ queryKey: ['todos', 'list'] });
// → ['todos', 'list', ...]만 매치된다
```

从宽的部分开始写，从“重新获取全部 todos 数据”到“只重新获取这一项”，都能用一行写出来。一开始看起来是条无关紧要的规则，但只要有一次顺序定错、失效落到了不相干的范围上，就能体会到它的价值。

## queryKey 管理方式的变化

从这里开始，按时间顺序看看笔者在工作中经历过的管理方式。

### 内联数组

这是最简单的方式。在组件里把字符串和 props 的值组合起来。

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

一开始这样就够了。

问题随着代码变大而出现。修改用户信息后要做失效，每次都得搜一下用户查询的键是什么。还会出现有的地方写 `['user', userId]`、有的地方写 `['users', userId]` 的情况。这两个是不同的缓存，所以失效只会作用到其中一个。

### 常量对象

为了防止拼写错误，把键里用到的字符串集中成常量。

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

拼写错误没了。但组装键的工作仍然落在使用方身上。有人写 `[QUERY_KEYS.USER, userId, 'detail']`，有人写 `['user', 'detail', userId]`。最后还是得另外约定哪种形状才对，并记住它。

### Query Key Factory

这是 TkDodo 在 [Effective React Query Keys](https://tkdodo.eu/blog/effective-react-query-keys) 中整理的方式。每个领域放一个生成键的对象，用函数写出从宽的键到窄的键的关系。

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

现在组装键的规则写在代码里了。使用方只要调用 `todoKeys.detail(1)` 就行，失效的范围也只需在 `all`、`lists()`、`detail(1)` 中选一个。

TkDodo 建议不要把这个对象集中到全局文件里，而是放在功能文件夹里。键和使用这些键的 hook 放在同一个 `queries.ts` 中。

```
src/
└── features/
    └── todos/
        ├── index.tsx
        └── queries.ts   # 키와 훅을 모두 여기에
```

这样一来，改 todos 时只看 todos 文件夹就行。就是把一起变化的东西放在一起。

### @lukemorales/query-key-factory

手写 Query Key Factory 时，相似的代码会不断堆积。想把多个领域的键合在一起管理时，没有固定的形状也让人遗憾。[@lukemorales/query-key-factory](https://github.com/lukemorales/query-key-factory) 就是把这种方式做成了库。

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

`createQueryKeys` 会在键前面加上领域名，`mergeQueryKeys` 把各个领域合并起来。整个领域的键用 `_def` 取出。手写时每次都要加的 `as const` 也不需要了。

这个库有一阵子几乎被当作标准来用，笔者也用了很久。`queryOptions` 出现后，情况变了。

### queryOptions

TanStack Query v5 推出了一个叫 `queryOptions` 的函数。在 v5 中所有 hook 都只接收一个对象作为参数，`queryOptions` 让你把这个对象单独定义好，在多个地方使用。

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

第一次看会疑惑，这和用函数把对象包一层有什么区别。TkDodo 也在 [The Query Options API](https://tkdodo.eu/blog/the-query-options-api) 中说，运行时它只是把收到的对象原样返回。区别出在类型上。

## queryOptions 的 DataTag

`queryOptions` 会给它返回的 queryKey 加上一个标记，表示“用这个键查找，会得到这种类型的数据”。在 TanStack Query 内部，这个标记叫 `DataTag`。大致是这样的形状。

```typescript
declare const dataTagSymbol: unique symbol;
declare const dataTagErrorSymbol: unique symbol;

export type DataTag<TType, TValue, TError = unknown> = TType & {
  [dataTagSymbol]: TValue;
  [dataTagErrorSymbol]: TError;
};
```

运行时什么都没有，只是给 TypeScript 看的标记。TypeScript 把这个数组看作与 `TValue` 类型数据关联的数组。`unique symbol` 会生成一个不会与其他任何声明重叠的名字，让这个标记不会和其他代码的属性冲突。

有了这个标记，只传键，数据类型也会跟着过来。

```tsx
const data = queryClient.getQueryData(['user', 'abc']); // unknown
const data = queryClient.getQueryData(userDetailOptions('abc').queryKey); // User | undefined
```

`getQueryData` 和 `setQueryData` 只接收一个键，但这个键带着类型，所以返回类型能被推断出来。不需要自己传泛型，往 `setQueryData` 里放错类型时编译器也会报错。

**这种推断只有在 queryKey 和 queryFn 于同一处一起声明时才有效**。因为要把 queryFn 返回的类型附加到 queryKey 上，两者必须在同一个地方。

所以 v5 和之前的方式方向相反。之前的方式重在把 queryKey 单独拆出来管理，v5 则把 queryKey 和 queryFn 重新绑成一个单元。TkDodo 甚至说“把 queryKey 和 queryFn 分开是个错误”。理由是键归根结底是函数所用依赖的集合，两者分不开。

## 结合 queryOptions 与 factory

`queryOptions` 和按领域划分的 factory 结合时更有用。可以这样写。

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

### 用于失效的数组与用于查询的选项

`todoQueries.all()` 和 `todoQueries.lists()` 返回数组，`todoQueries.detail(1)` 返回用 `queryOptions` 生成的选项对象。失效用数组，查询用选项对象。

```tsx
useQuery(todoQueries.detail(1));                                // 옵션 객체
queryClient.invalidateQueries({ queryKey: todoQueries.all() }); // 배열
```

如果只想让那一个键精确失效，就传 `exact: true`。这时不会碰以这个键开头的其他查询。

```tsx
queryClient.invalidateQueries({
  queryKey: todoQueries.detail(1).queryKey,
  exact: true,
});
```

这样设计键，失效范围就和代码的含义对上了。要刷新全部 todos 用 `all()`，只刷新列表用 `lists()`，只刷新一项用 `detail(id)`。如果键像 `['todoList']`、`['todoDetail', 1]` 这样分散，为了让全部 todos 失效，就得分别写两行，或者另建一个常量。而且新增键时忘了把它放进那个常量，它就会被漏在失效之外。

### 按组件覆盖选项

`queryOptions` 返回的是对象，所以可以在使用的地方追加选项。

```tsx
const { data: title } = useQuery({
  ...todoQueries.detail(1),
  select: (todo) => todo.title,  // 컴포넌트별로 다른 select 적용
});
```

`select` 返回的类型也会被推断出来，`data` 就成了 `string`。领域定义放在一处，组件只挑自己需要的部分来用。

### 用 queryOptions 代替自定义 hook

v4 时经常像 `useTodoDetail` 这样给每个领域写一个自定义 hook。但 hook 不能在组件外调用。所以想在路由的 loader 或事件处理函数里预先获取，就得在 `queryClient.prefetchQuery` 里把键和函数再写一遍。

用 `queryOptions` 定义好之后，就像前面 `userDetailOptions` 的例子那样，`useQuery` 和 `prefetchQuery` 都可以传同一份定义。所以 TkDodo 建议在 v5 中先定义 `queryOptions`，而不是先写 hook。hook 变成只在需要时薄薄包一层的用途。

## QueryFunctionContext 与依赖

queryFn 接收一个叫 `QueryFunctionContext` 的对象作为参数，里面装着调用时的 queryKey。用它可以避免键和函数的依赖对不上的错误。

```tsx
queryOptions({
  queryKey: ['user', userId, { include: 'profile' }] as const,
  queryFn: ({ queryKey }) => {
    const [, id, options] = queryKey;
    return fetchUser(id, options);
  },
});
```

先看会出错的代码。这是 [TkDodo 的文章](https://tkdodo.eu/blog/leveraging-the-query-function-context)中的例子。

```tsx
const sortBy = 'name';

queryOptions({
  queryKey: ['users'],
  queryFn: () => fetchUsers({ sortBy }),
});
```

queryFn 用了外部变量 `sortBy`，键里却没有。所以即使 `sortBy` 变了，缓存也不会更新。只要 queryFn 去拿外部变量来用，这种错误随时都会发生。

所以要让 queryFn 不使用外部变量。如果需要的值全都从 queryKey 里取，那么没放进键的值就没法在函数里使用。

```tsx
queryOptions({
  queryKey: ['users', { sortBy }] as const,
  queryFn: ({ queryKey: [, { sortBy }] }) => fetchUsers({ sortBy }),
});
```

想不放进键就使用新的依赖时，编译器会指出没有这样的值。等于把让键和函数保持一致的工作，从团队约定交给了类型检查。

## 结语

queryKey 是 TanStack Query 识别并缓存数据的单位。这个小小的数组同时承担缓存的名字、依赖数组和失效范围，从 v5 开始还带上了数据类型。正因为承担的事情多，怎么写、怎么管理它，会让整个代码库变得好读或难读。

管理方式的每个阶段，都是对当时有人真实遇到的问题的回答。但这并不意味着所有查询都要抽到 `queryOptions` 里。把只用一次的查询抽到领域 factory 里，只会让读代码的人在两个文件之间来回跳。需要的时候再一步一步往上走就行。

希望你也看看自己的项目。queryKey 在代码各处是怎么分散的，失效是怎么做的，这个结构是否适合现在的团队规模和领域。

:::ref
- [docs] [TanStack Query, Query Keys](https://tanstack.com/query/latest/docs/framework/react/guides/query-keys)
- [docs] [TanStack Query, Query Options](https://tanstack.com/query/v5/docs/framework/react/guides/query-options)
- [docs] [TanStack Query, TypeScript](https://tanstack.com/query/v5/docs/framework/react/typescript)
- [article] [TanStack, Announcing TanStack Query v5](https://tanstack.com/blog/announcing-tanstack-query-v5)
:::
