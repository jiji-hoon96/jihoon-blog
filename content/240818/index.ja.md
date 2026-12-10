---
emoji: 🤯
title: 'Zustand、お前は何者で、なぜProviderLessなんだ？'
seoTitle: 'なぜZustandにはProviderがないのか: useSyncExternalStoreに基づく動作原理の分析'
date: '2024-08-18'
updatedAt: '2026-12-10'
categories: フロントエンド React
description: "ZustandがProviderなしで状態を共有できる理由をソースコードで追う。ストアがReactツリーの外、モジュールの中にあるからだ。そこから生じる限界と、その場合にContextでストアを渡す方法まで、コードとともにまとめる。"
keywords: "Zustandの仕組み, ZustandにProviderがない理由, Zustandソースコード分析, React状態管理ライブラリ, useSyncExternalStore, React Context API"
locale: ja
translationOf: '240818'
sourceHash: 93c6d74b927f0bc19be89a56acdfc03555660c22221d0c37b877308da477b6db
---

Zustand は Provider でアプリを包まなくても、どのコンポーネントからでも同じ状態を使える。この記事は Zustand のソースコードを追いながら、それがどうして可能なのかをまとめた記録だ。答えから言うと、Zustand のストアが React コンポーネントツリーの外、JavaScript モジュールの中にあるからだ。

筆者は Zustand を使いながら、いつも当たり前のように Provider なしで状態を管理してきた。そんなある日ふと、「なぜ？？ どう動いていて Provider が要らないんだろう？」と思った。

React Query は `QueryClientProvider` で、overlay-kit は `OverlayProvider` で包まないと使えないし、React の Context API も Provider がないと動かない。ところが Zustand にはそういう手順がない。

## React の状態の受け渡し

一般的な React アプリケーションでは、状態は下の図のように流れる。

![データは props で下へ流れ、イベントは上へ上がる React のデータフローの図](3.png)

コンポーネントの中の状態は `useState` や `useReducer` で管理し、下のコンポーネントには props で渡す。

離れたコンポーネント同士で状態を共有しなければならないときに React が用意している方法が Context API だ。そして Context は Provider で下位ツリーを包まないと動かない。

## Context に Provider が必要な理由

Context の値はコンポーネントツリーに沿って渡される。だからツリーの中に値を渡す場所、つまり Provider が必要になる。

`useContext` を呼んだコンポーネントは、自分の上へツリーをさかのぼって一番近い Provider を探す。Provider がなければ `createContext` に渡したデフォルト値を使う。

値が変わるときもツリーを使う。React はコンポーネントツリーを Fiber という内部構造で管理していて、Context の値が変わるとこのツリーを下りながら、その Context を使うコンポーネントを探して再レンダリングする。

つまり Context は、状態を保存し、渡し、変わったことを知らせる仕事をすべて React コンポーネントツリーの中で行う。

## モジュールにあるストア

Zustand はストアをコンポーネントツリーの外に置く。ストアは下のように作る。

```typescript
import { create } from 'zustand';

const useStore = create((set) => ({
  count: 0,
  increment: () => set((state) => ({ count: state.count + 1 })),
}));
```

`create` はこのファイルが初めて import されたときに実行される。React がレンダリングを始める前に、ストアはもうメモリ上に作られている。

JavaScript モジュールは最初の一回だけ実行され、その後に同じモジュールを import すると最初に作った結果をそのまま返す。だからコンポーネント A と B がそれぞれ `useStore` を import しても、2つは同じストアを見る。シングルトンクラスを作ったり、`window` にストアをぶら下げたりする必要はない。

Provider がしていた「みんなに同じものを見せる仕事」を、モジュールシステムが代わりに担っているわけだ。Zustand でよく言われる「コンポーネントツリーの外部」とはこの意味だ。

![Action、Dispatcher、Store、View が一方向につながる Flux パターンの図](4.png)

Zustand は Flux パターンで動く。クロージャの中の `state` が Store、ユーザーが定義した関数が Action、`set` 関数が Dispatcher、React コンポーネントが View の役割を担う。

このストアの実際のコードは [Zustand リポジトリ](https://github.com/pmndrs/zustand/tree/main/src)の2つのファイルにある。`vanilla.ts` がストア本体で、`react.ts` がそのストアを React につなぐ。

## vanilla.ts のストア

[vanilla.ts](https://github.com/pmndrs/zustand/blob/main/src/vanilla.ts) を開いてみると、ストアはクロージャに閉じ込められた変数1つと、その変数を読み書きして購読する関数がいくつかあるだけだ。

```typescript
const createStoreImpl: CreateStoreImpl = (createState) => {
  type TState = ReturnType<typeof createState>
  type Listener = (state: TState, prevState: TState) => void
  let state: TState
  const listeners: Set<Listener> = new Set()

  const setState: StoreApi<TState>['setState'] = (partial, replace) => {
    const nextState =
      typeof partial === 'function'
        ? (partial as (state: TState) => TState)(state)
        : partial
    if (!Object.is(nextState, state)) {
      const previousState = state
      state =
        (replace ?? (typeof nextState !== 'object' || nextState === null))
          ? (nextState as TState)
          : Object.assign({}, state, nextState)
      listeners.forEach((listener) => listener(state, previousState))
    }
  }

  const getState: StoreApi<TState>['getState'] = () => state

  const getInitialState: StoreApi<TState>['getInitialState'] = () =>
    initialState

  const subscribe: StoreApi<TState>['subscribe'] = (listener) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }

  const api = { setState, getState, getInitialState, subscribe }
  const initialState = (state = createState(setState, getState, api))
  return api as any
}
```

`state` は `createStoreImpl` のローカル変数だ。関数が終わった後も `setState` と `getState` がこの変数を参照しているので消えない。外からは `state` に直接触れられず、`getState()` で読み、`setState()` で変えることしかできない。

購読者は `listeners` という Set 1つに集まる。`subscribe` を呼ぶと Set に入り、返ってきた関数を呼ぶと抜ける。`setState` が状態を変えると、Set にいる購読者全員に知らせる。

ここで Context と分かれる。Context は値が変わると React がツリーを回って購読者を探す。Zustand はストアが購読者のリストを直接持っているので、ツリーを見る必要がない。

最後の行は初期状態を作り、`state` と `initialState` の2つの変数に一緒に入れる。`state` は `setState` が呼ばれるたびに変わり、`initialState` はストアを作った瞬間の状態のまま残る。この `initialState` は後で見る `react.ts` でサーバーレンダリングに使われる。

## 新しいオブジェクトを返す selector

`setState` は、新しい状態が前の状態と同じオブジェクト(`Object.is`)なら何もしない。コンポーネントを再レンダリングするかどうかも同じ方法で判断するのだが、そのせいで使う側が気をつけるべきところが1つある。

selector が値を1つ取り出すなら問題はない。ところが下のようにオブジェクトを作って返すと、値が同じでも毎回新しいオブジェクトができるので、Zustand は状態が変わったとみなして毎回再レンダリングする。

```typescript
const { count, name } = useStore((state) => ({
  count: state.count,
  name: state.name,
}));
```

こういうときは `useShallow` で包む。返したオブジェクトの直下の値を1つずつ比べて、実際に値が変わったときだけ再レンダリングする。ネストしたオブジェクトの内側までは比べない。

```typescript
import { useShallow } from 'zustand/react/shallow';

const { count, name } = useStore(
  useShallow((state) => ({ count: state.count, name: state.name }))
);
```

## react.ts での接続

[react.ts](https://github.com/pmndrs/zustand/blob/main/src/react.ts) は、上のストアを React の `useSyncExternalStore` 1つでつなぐ。

```typescript
export function useStore<TState, StateSlice>(
  api: ReadonlyStoreApi<TState>,
  selector: (state: TState) => StateSlice = identity as any,
) {
  const slice = React.useSyncExternalStore(
    api.subscribe,
    React.useCallback(() => selector(api.getState()), [api, selector]),
    React.useCallback(() => selector(api.getInitialState()), [api, selector]),
  )
  React.useDebugValue(slice)
  return slice
}
```

`useSyncExternalStore` は React 18 で追加されたフックで、React の外にあるストアを React のレンダリングにつなぐときに使う。3つの引数の意味はこうだ。

- **`api.subscribe`**: 状態が変わったら知らせてくれるようストアに登録する
- **`selector(api.getState())`**: 今の状態からコンポーネントが使う値を取り出す
- **`selector(api.getInitialState())`**: サーバーでレンダリングするときに使う値だ。サーバーとブラウザが同じ初期状態で描くので、hydration のときに結果がずれない

このフックを使う理由がもう1つある。React 18 からはレンダリングを途中で止めて、また続けられるようになった。その間にストアの値が変わると、先に描いたコンポーネントは古い値を、後から描いたコンポーネントは新しい値を表示しうる。これを **tearing** という。

`useSyncExternalStore` は、レンダリングの途中でストアの値が変わったことに気づくと描き直して、すべてのコンポーネントが同じ値を見るようにする。

私たちが使う `create` は、この2つを束ねたものだ。

```typescript
const createImpl = <T>(createState: StateCreator<T, [], []>) => {
  const api = createStore(createState)
  const useBoundStore: any = (selector?: any) => useStore(api, selector)
  Object.assign(useBoundStore, api)
  return useBoundStore
}
```

vanilla ストアを作り、`useStore` を呼ぶフックで包んだうえで、ストアの `getState`、`setState`、`subscribe` をそのフックにくっつける。だから `create` が返した関数は、コンポーネントでフックとして呼ぶこともできるし、`useStore.getState()` のようにストアとして使うこともできる。(関数なのにメソッドもある、なかなか JavaScript らしい形だ)

## Provider がないことで生じる限界

ストアがモジュールに1つしかないという点は、そのまま限界になる。[TkDodo の記事](https://tkdodo.eu/blog/zustand-and-react-context)が3つ挙げている。

- **props で初期化できない**: ストアはモジュールを読み込むときに作られるので、サーバーから受け取ったデータや親の props を初期値に入れられない
- **テスト同士で状態が混ざる**: 前のテストが変えた状態が次のテストに残る
- **同じコンポーネントを2回使うと状態を共有する**: 同じ構造のコンポーネント2つを1ページに描くと、2つが1つのストアを見る

テストは、毎回ストアを最初の状態に戻せばしのげる。

```typescript
beforeEach(() => {
  useStore.setState(useStore.getInitialState());
});
```

サーバーではもう1つ問題がある。Node.js サーバーは複数ユーザーのリクエストを1つのプロセスで処理し、モジュールはそのプロセスで1回だけ実行される。だから別々のユーザーのリクエストが同じストアを見ることがある。先に見たサーバー用の初期値は hydration の結果を合わせるための仕組みなので、この問題は解決してくれない。

## Context で渡すストア

こういう場合は Zustand も Provider を使う。`createStore` でストアを作る関数を用意し、React Context でそのストアを渡す方法だ。よくスコープドストア(scoped store)と呼ばれる。

```typescript
import { createStore, useStore } from 'zustand';
import { createContext, useContext, useState } from 'react';

// 1. 스토어 팩토리 함수: props를 받아 스토어를 생성
const createSelectionStore = (initialItems: string[]) =>
  createStore<SelectionState>((set) => ({
    items: initialItems,
    selected: new Set<string>(),
    toggle: (id) =>
      set((state) => {
        const next = new Set(state.selected);
        next.has(id) ? next.delete(id) : next.add(id);
        return { selected: next };
      }),
  }));

// 2. Context 생성
type SelectionStore = ReturnType<typeof createSelectionStore>;
const SelectionContext = createContext<SelectionStore | null>(null);

// 3. Provider: useState로 스토어를 한 번만 생성
const SelectionProvider = ({
  children,
  initialItems,
}: {
  children: React.ReactNode;
  initialItems: string[];
}) => {
  const [store] = useState(() => createSelectionStore(initialItems));
  return (
    <SelectionContext.Provider value={store}>
      {children}
    </SelectionContext.Provider>
  );
};

// 4. 커스텀 훅: Context에서 스토어를 꺼내 useStore로 구독
const useSelectionStore = <T,>(selector: (state: SelectionState) => T) => {
  const store = useContext(SelectionContext);
  if (!store) throw new Error('SelectionProvider가 필요합니다');
  return useStore(store, selector);
};
```

Provider ごとにストアを別に作るので、同じコンポーネントを1ページに何度描いても状態が混ざらない。

```tsx
// 각 SelectionProvider가 자신만의 스토어 인스턴스를 가진다
<SelectionProvider initialItems={['A', 'B', 'C']}>
  <MultiSelect />
</SelectionProvider>

<SelectionProvider initialItems={['X', 'Y', 'Z']}>
  <MultiSelect />  {/* 위 컴포넌트와 상태가 완전히 독립 */}
</SelectionProvider>
```

前の3つの限界も一緒に解ける。props で初期値を入れられるし、テストごとに新しいストアを入れればいいし、サーバーでもリクエストごとに新しいストアを作れる。

このとき Context に載るのは状態の値ではなくストアオブジェクトだ。状態が変わってもストアオブジェクトはそのままなので、Context のせいで再レンダリングされるコンポーネントはない。何を再レンダリングするかは、相変わらず `useStore` が selector で判断する。

Redux の Provider も同じことをしている。Redux のストアもモジュールで作るが、`<Provider store={store}>` が Context でストアオブジェクトを渡し、`useSelector` がその Context からストアを取り出す。状態の購読はストアの中で別に処理する。

Jotai はその中間あたりだ。基本は Provider なしでグローバルストアを使い、必要なら `<Provider>` で包んで切り離されたストアを作る。

## まとめ

Zustand が Provider なしで動くのは、ストアを React ツリーの外のモジュールに置いているからだ。モジュールは一度しか実行されないので、どこから import しても同じストアを見るし、ストアが購読者のリストを直接持っているので、ツリーを経由せずに変化を知らせられる。React とは `useSyncExternalStore` 1つでつながる。

その代わりストアが1つしかないので、初期値、テスト、複数インスタンス、サーバーリクエストで限界が出る。そのときは Context でストアを渡す Provider をまた使う。Redux は最初からその方式を選び、Zustand は必要なときだけ使えるようにしたわけだ。

使っているライブラリのソースコードを一度は開いてみることを勧める。ドキュメントを見ているだけでは分からなかった構造が見えてくる。

![「ちょっと待って!!」と言う手描きのキャラクター](7.jpeg)

## Zustand v5

上の内容を調べているうちに知ったことだが、Zustand v5.0.0 が2024年10月に正式リリースされた。

v5 には新機能がほとんどない。v4 で deprecated と表示していた API を整理したリリースに近い。主な変更は下のとおりだ。(詳しくは[リリースページ](https://github.com/pmndrs/zustand/releases)と[移行ガイド](https://zustand.docs.pmnd.rs/reference/migrations/migrating-to-v5)にある)

- React 18、TypeScript 4.5 以上が必要になる
- `getServerState` がなくなった。`useSyncExternalStore` の3番目の引数がその役目を果たす
- ES5 のサポートが終わった
- `create` に比較関数を直接渡す機能がなくなった
- `shallow` が反復可能なオブジェクトも比べる

v4 から上げるときは、まず v4 の最新バージョンに上げて deprecation の警告をなくしてから v5 に行けば、無理なく移行できる。

:::ref
- [docs] [React useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore)
- [docs] [Jotai Comparison](https://jotai.org/docs/basics/comparison)
- [article] [InterBolt, Concurrent React, External Stores, and Tearing](https://interbolt.org/blog/react-ui-tearing/)
:::
