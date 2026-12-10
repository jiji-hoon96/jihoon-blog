---
emoji: 🔑
title: "queryKey"
seoTitle: "TanStack Query queryKey 完全攻略: query key factory ガイド"
date: "2026-01-04"
updatedAt: "2026-12-10"
categories: フロントエンド React TanStack-Query queryKey
description: "TanStack Query の queryKey は、キャッシュを探す名前であり、再取得するかを決める依存配列でもある。インライン配列から定数オブジェクト、query key factory、v5 の queryOptions へと管理方法が変わった理由と、それぞれが合う場面を整理する。"
keywords: "queryKey, クエリキーファクトリー, TanStack Query queryKey, queryKey 記述規則, queryOptions, setQueryData, TkDodo クエリキー, query-key-factory, React Query v5, クエリの無効化"
locale: ja
translationOf: '260104'
sourceHash: 1d747813023ed1e115ee0bb61dbbebb9b095d2f7d151e46c5714e2718ac6e460
---

TanStack Query を使っていると、queryKey をどこにどう置くかで悩むことになる。コンポーネントの中に配列で直接書くか、定数や query key factory にまとめるか、v5 の `queryOptions` に移すかだ。この記事では、まず queryKey が何をしているのかを見て、管理方法がどんな問題のせいで変わってきたのかを順に追っていく。

結論から言うと、それぞれの方法は前の方法で生じた問題を解くために出てきた。だから一番新しい方法を選ぶより、今のコードベースがどんな問題を抱えているかを見て選べばいい。

筆者も queryKey の管理方法を何度も作り直した。最初はコンポーネントの中に `['user', userId]` のような配列を直接書いていた。無効化のたびに同じキーをあちこちに書いているうちにタイプミスが出始めて、`QUERY_KEYS` のような定数オブジェクトに移した。その後 TkDodo の記事を読んで query key factory に、さらに `@lukemorales/query-key-factory` ライブラリに移り、v5 が出てからは `queryOptions` にまた変えた。

## queryKey がなかった頃

TanStack Query のようなライブラリがなかった頃は、`useState`、`useEffect`、`fetch` を組み合わせてデータを取得していた。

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

このコードにはキャッシュがない。だから同じ `userId` を見るコンポーネントがページに二つあると、同じリクエストが二回飛ぶ。別のページに行って戻ってきても、最初から取得し直す。データをいつ取得したのかもわからないので、「取得済みの値を先に見せて裏で新しく取得する」といった動作も作りにくい。

その次によく使われたのが Redux と redux-thunk の組み合わせだ。取得したデータを store に入れておけば、他のコンポーネントも同じデータを使えた。その代わり、データを一つ取得するためにアクションタイプ、reducer、ローディングと成功と失敗の状態を毎回自分で作らなければならなかった。筆者はこの時期に実務を始めたが、データを一つ取得するのになぜファイルをいくつも作る必要があるのか、いつも疑問だった。

二つの方法がぶつかった問題は同じだ。同じリクエストを繰り返さないためには、そのリクエストがどのリクエストなのかを見分けられなければならない。SWR と TanStack Query はリクエストごとに識別子を付け、識別子が同じならキャッシュを共有するようにした。その識別子が queryKey だ。

## queryKey の役割

TanStack Query の公式ドキュメントは queryKey をこう説明している。

::::quote
:::translation
TanStack Query は、その中核において、クエリキーに基づいてクエリのキャッシュを管理する。クエリキーの最上位は配列でなければならない……クエリキーがシリアライズ可能で、かつ**クエリのデータに対して一意である限り**、使用できる。
:::

:::original
At its core, TanStack Query manages query caching for you based on query keys. Query keys have to be an Array at the top level... As long as the query key is serializable, and **unique to the query's data**, you can use it.
:::
::::

同じキーは同じデータを意味し、違うデータは違うキーを持たなければならないということだ。キャッシュはこの一つのルールで動く。

queryKey は `useEffect` の依存配列の役割も果たす。依存値が変わると effect が再実行されるように、queryKey が変わると TanStack Query が新しいデータを取得する。

```tsx
const { data } = useQuery({
  queryKey: ['user', userId],
  queryFn: () => fetchUser(userId),
});
```

`userId` が `'A'` から `'B'` に変わるとキーが変わる。キャッシュにそのキーはないので、新しく取得する。「userId が変わったから取得し直す」というコードを自分で書く必要はない。

レンダリングのたびに配列が新しく作られるのに、同じキーとして認識される。TanStack Query が配列を文字列に変えた値で比較しているからだ。この比較がどう動くのかは [queryKey の比較の仕組み](/251230)に別途まとめた。

## queryKey の記述規則

queryKey がキャッシュの名前であり依存配列でもあるとわかれば、記述規則はそこから自然に出てくる。公式ドキュメントが勧める規則は三つだ。

### 配列の形

文字列で渡しても内部で配列に変えてくれるので、動きはする。それでも最初から配列で書くほうが一貫する。

```tsx
// 비권장
useQuery({ queryKey: 'todos', queryFn });

// 권장
useQuery({ queryKey: ['todos'], queryFn });
```

### queryFn が使う変数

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

`useEffect` の依存配列と同じだ。関数の中で使う変数はすべてキーに入れる。抜けると、ユーザーが変わったのに前のユーザーのデータがそのまま表示されるバグが生じ、この手のバグは見つけにくい。

### 広いものから狭いものへの順序

```tsx
// 좋다
['todos', 'list', { filter: 'done' }]
['todos', 'detail', todoId]

// 안 좋다 (순서가 뒤집혀 있음)
[{ filter: 'done' }, 'list', 'todos']
```

無効化のためにこの順序が重要になる。`invalidateQueries` は、渡したキーで始まるクエリをすべて無効化する。

```tsx
// 모든 todos 관련 쿼리 무효화
queryClient.invalidateQueries({ queryKey: ['todos'] });
// → ['todos', 'list', ...], ['todos', 'detail', ...] 모두 매치된다

// list 쿼리만 무효화
queryClient.invalidateQueries({ queryKey: ['todos', 'list'] });
// → ['todos', 'list', ...]만 매치된다
```

広いものから書いておけば、「todos のデータを全部取得し直せ」から「この項目一つだけ取得し直せ」まで一行で書ける。最初は大したことのない規則に見えるが、一度順序を間違えて無効化が見当違いの範囲にかかる経験をすると、その価値が身にしみる。

## queryKey 管理方法の変化

ここからは、筆者が実務で経てきた管理方法を時系列で見ていく。

### インライン配列

一番単純な方法だ。コンポーネントの中で文字列と props の値を組み合わせる。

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

最初はこれで十分だ。

問題はコードが大きくなるにつれて出てくる。ユーザー情報を更新したあとに無効化しようとすると、ユーザークエリのキーが何だったかを毎回検索しなければならない。ある場所では `['user', userId]`、別の場所では `['users', userId]` と書いてしまうこともある。この二つは別のキャッシュなので、無効化は片方にしかかからない。

### 定数オブジェクト

タイプミスを防ぐために、キーに使う文字列を定数にまとめる。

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

タイプミスはなくなる。しかしキーを組み立てる作業は相変わらず使う側の仕事だ。ある人は `[QUERY_KEYS.USER, userId, 'detail']` と書き、ある人は `['user', 'detail', userId]` と書く。結局、どの形が正しいかを別に決めて覚えておかなければならない。

### Query Key Factory

TkDodo が [Effective React Query Keys](https://tkdodo.eu/blog/effective-react-query-keys) でまとめた方法だ。ドメインごとにキーを作るオブジェクトを置き、広いキーから狭いキーへとつながる関係を関数で書く。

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

これでキーを組み立てる規則がコードの中にある。使う側は `todoKeys.detail(1)` を呼ぶだけでよく、無効化する範囲も `all`、`lists()`、`detail(1)` の中から選べばいい。

TkDodo は、このオブジェクトをグローバルなファイルに集めず、機能フォルダの中に置くよう勧めている。キーとそのキーを使うフックを同じ `queries.ts` に置く。

```
src/
└── features/
    └── todos/
        ├── index.tsx
        └── queries.ts   # 키와 훅을 모두 여기에
```

こうしておけば、todos を直すときは todos フォルダだけ見ればいい。一緒に変わるものを一緒に置くということだ。

### @lukemorales/query-key-factory

Query Key Factory を手で書いていると、似たコードがどんどん溜まっていく。複数のドメインのキーを一つにまとめて管理したいときに、決まった形がないのも惜しい。[@lukemorales/query-key-factory](https://github.com/lukemorales/query-key-factory) は、この方法をライブラリにしたものだ。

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

`createQueryKeys` がドメイン名をキーの先頭に付けてくれて、`mergeQueryKeys` でドメインをまとめる。ドメイン全体のキーは `_def` で取り出す。手で書くときに毎回付けていた `as const` も要らない。

このライブラリはしばらくほぼ標準のように使われていて、筆者も長く使った。`queryOptions` が出てきて状況が変わった。

### queryOptions

TanStack Query v5 は `queryOptions` という関数を出した。v5 ではすべてのフックが引数をオブジェクト一つで受け取るが、`queryOptions` はそのオブジェクトを別に定義しておき、複数の場所で使えるようにしてくれる。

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

最初に見ると、オブジェクトを関数で一回包んだのと何が違うのか疑問に思う。TkDodo も [The Query Options API](https://tkdodo.eu/blog/the-query-options-api) で、実行時には受け取ったオブジェクトをそのまま返すだけだと言っている。違いは型で生まれる。

## queryOptions の DataTag

`queryOptions` は、返す queryKey に「このキーで探すとこういう型のデータが出てくる」という印を付ける。TanStack Query の中では、この印を `DataTag` と呼ぶ。おおよそこういう形だ。

```typescript
declare const dataTagSymbol: unique symbol;
declare const dataTagErrorSymbol: unique symbol;

export type DataTag<TType, TValue, TError = unknown> = TType & {
  [dataTagSymbol]: TValue;
  [dataTagErrorSymbol]: TError;
};
```

実行時には何もなく、TypeScript だけが見る印だ。TypeScript はこの配列を `TValue` 型のデータと結び付いた配列として扱う。`unique symbol` は他のどの宣言とも重ならない名前を作り、この印が他のコードのプロパティとぶつからないようにする。

この印のおかげで、キーを渡すだけでデータの型が付いてくる。

```tsx
const data = queryClient.getQueryData(['user', 'abc']); // unknown
const data = queryClient.getQueryData(userDetailOptions('abc').queryKey); // User | undefined
```

`getQueryData` と `setQueryData` はキーしか受け取らないが、そのキーに型が付いているので戻り値の型が推論される。ジェネリクスを自分で渡す必要がなく、`setQueryData` に間違った型を入れるとコンパイラが捕まえてくれる。

**この推論は、queryKey と queryFn を一か所で一緒に宣言したときにしか動かない**。queryFn が返す型を queryKey に付けるには、二つが同じ場所になければならないからだ。

だから v5 は、それまでの方法と方向が逆だ。それまでの方法は queryKey を切り離して管理することに重きを置いていたが、v5 は queryKey と queryFn を再び一つの単位にまとめる。TkDodo は「queryKey と queryFn を分けたのは間違いだった」とまで言っている。キーは結局、関数が使う依存値を集めたものなので、二つを切り離せないという理由だ。

## queryOptions と factory を組み合わせる

`queryOptions` は、ドメインごとの factory と組み合わせると使いどころが広がる。次のように書ける。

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

### 無効化用の配列と取得用のオプション

`todoQueries.all()` と `todoQueries.lists()` は配列を返し、`todoQueries.detail(1)` は `queryOptions` で作ったオプションオブジェクトを返す。無効化には配列を、取得にはオプションオブジェクトを使う。

```tsx
useQuery(todoQueries.detail(1));                                // 옵션 객체
queryClient.invalidateQueries({ queryKey: todoQueries.all() }); // 배열
```

そのキー一つだけを正確に無効化したいなら `exact: true` を渡す。このときは、そのキーで始まる他のクエリには触れない。

```tsx
queryClient.invalidateQueries({
  queryKey: todoQueries.detail(1).queryKey,
  exact: true,
});
```

キーをこう設計しておくと、無効化の範囲がコードの意味と一致する。todos を全部更新するなら `all()`、リストだけなら `lists()`、項目一つなら `detail(id)` だ。キーが `['todoList']`、`['todoDetail', 1]` のように散らばっていたら、todos 全体を無効化するために二行を別々に書くか、別の定数を作らなければならなかっただろう。そして新しいキーを追加するときにその定数へ入れ忘れると、無効化から漏れる。

### コンポーネントごとのオプションの上書き

`queryOptions` が返すのはオブジェクトなので、使う場所でオプションを足せる。

```tsx
const { data: title } = useQuery({
  ...todoQueries.detail(1),
  select: (todo) => todo.title,  // 컴포넌트별로 다른 select 적용
});
```

`select` が返す型も推論され、`data` は `string` になる。ドメインの定義は一か所に置き、コンポーネントは必要な部分だけを選んで使う。

### カスタムフックの代わりに queryOptions

v4 の頃は、`useTodoDetail` のようにドメインごとにカスタムフックを作ることが多かった。ところがフックはコンポーネントの外では呼べない。だからルーターの loader やイベントハンドラーで先に取得しておくには、`queryClient.prefetchQuery` にキーと関数をもう一度書かなければならなかった。

`queryOptions` で定義しておけば、先ほどの `userDetailOptions` の例のように、`useQuery` にも `prefetchQuery` にも同じ定義を渡せばいい。だから TkDodo は、v5 ではフックより先に `queryOptions` を定義するよう勧めている。フックは必要なときだけ薄く包む用途になる。

## QueryFunctionContext と依存関係

queryFn は引数として `QueryFunctionContext` というオブジェクトを受け取り、その中に呼び出し時の queryKey が入っている。これを使えば、キーと関数の依存関係がずれるミスを防げる。

```tsx
queryOptions({
  queryKey: ['user', userId, { include: 'profile' }] as const,
  queryFn: ({ queryKey }) => {
    const [, id, options] = queryKey;
    return fetchUser(id, options);
  },
});
```

まずミスをするコードを見てみよう。[TkDodo の記事](https://tkdodo.eu/blog/leveraging-the-query-function-context)に出てくる例だ。

```tsx
const sortBy = 'name';

queryOptions({
  queryKey: ['users'],
  queryFn: () => fetchUsers({ sortBy }),
});
```

queryFn が外側の変数 `sortBy` を使っているのに、キーには入っていない。だから `sortBy` が変わってもキャッシュが更新されない。queryFn が外側の変数を引っ張ってきて使う限り、このミスはいつでも起こる。

そこで queryFn が外側の変数を使わないようにする。必要な値をすべて queryKey から取り出して使えば、キーに入れていない値を関数の中で使う方法がなくなる。

```tsx
queryOptions({
  queryKey: ['users', { sortBy }] as const,
  queryFn: ({ queryKey: [, { sortBy }] }) => fetchUsers({ sortBy }),
});
```

新しい依存値をキーに入れずに使おうとすると、コンパイラがそんな値はないと指摘する。キーと関数を合わせる作業を、チームの約束ではなく型チェックに任せるわけだ。

## まとめ

queryKey は、TanStack Query がデータを見分けてキャッシュする単位だ。この小さな配列がキャッシュの名前、依存配列、無効化の範囲を一緒に担い、v5 からはデータの型まで持つ。担う仕事が多い分、どう書いてどう管理するかで、コードベース全体が読みやすくも読みにくくもなる。

管理方法の各段階は、その時々に誰かが実際にぶつかった問題への答えだった。だからといって、すべてのクエリを `queryOptions` に切り出すべきだというわけではない。一度しか使わないクエリをドメインの factory に切り出しても、読む人が二つのファイルを行き来することになるだけだ。必要になったときに一段ずつ上がればいい。

皆さんのプロジェクトでも一度見てみるといいと思う。queryKey がコードのあちこちにどう散らばっているか、無効化はどうしているか、その構造が今のチームの規模とドメインに合っているか、だ。

:::ref
- [docs] [TanStack Query, Query Keys](https://tanstack.com/query/latest/docs/framework/react/guides/query-keys)
- [docs] [TanStack Query, Query Options](https://tanstack.com/query/v5/docs/framework/react/guides/query-options)
- [docs] [TanStack Query, TypeScript](https://tanstack.com/query/v5/docs/framework/react/typescript)
- [article] [TanStack, Announcing TanStack Query v5](https://tanstack.com/blog/announcing-tanstack-query-v5)
:::
