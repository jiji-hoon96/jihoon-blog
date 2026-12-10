---
emoji: 🤯
title: 'Zustand，你到底为什么是 ProviderLess？'
seoTitle: '为什么 Zustand 不需要 Provider: 基于 useSyncExternalStore 的运行原理分析'
date: '2024-08-18'
updatedAt: '2026-12-10'
categories: 前端 React
description: "通过源码追踪 Zustand 不需要 Provider 就能共享状态的原因：它的 store 位于 React 树之外的模块中。本文还整理了由此带来的局限，以及在这种情况下用 Context 向下传递 store 的方法。"
keywords: "Zustand 原理, Zustand 不需要 Provider 的原因, Zustand 源码分析, React 状态管理库, useSyncExternalStore, Zustand scoped store, React Context API"
locale: zh-CN
translationOf: '240818'
sourceHash: 93c6d74b927f0bc19be89a56acdfc03555660c22221d0c37b877308da477b6db
---

使用 Zustand 时，不用拿 Provider 包裹应用，任何组件都能使用同一份状态。这篇文章顺着 Zustand 的源码，整理了这是怎么做到的。先说答案：Zustand 的 store 位于 React 组件树之外，在 JavaScript 模块里。

我在使用 Zustand 时，一直理所当然地在没有 Provider 的情况下管理状态。直到某天突然想到：“为什么？？它是怎么运作的，竟然不需要 Provider？”

React Query 要用 `QueryClientProvider` 包裹，overlay-kit 要用 `OverlayProvider` 包裹才能使用，React 的 Context API 也需要 Provider 才能工作。可 Zustand 没有这一步。

## React 的状态传递

在一般的 React 应用中，状态像下图这样流动。

![数据通过 props 向下流动、事件向上传递的 React 数据流示意图](3.png)

组件内部的状态用 `useState` 或 `useReducer` 管理，通过 props 传给下层组件。

当相隔较远的组件需要共享状态时，React 提供的方法是 Context API。而 Context 要用 Provider 包裹下层子树才能工作。

## Context 需要 Provider 的原因

Context 的值沿着组件树传递。所以树中需要一个向下传值的位置，也就是 Provider。

调用 `useContext` 的组件会沿着树向上查找最近的 Provider。如果没有 Provider，就使用传给 `createContext` 的默认值。

值发生变化时也要用到树。React 用一种叫 Fiber 的内部结构来管理组件树，Context 的值一变，React 就沿着这棵树向下找到使用该 Context 的组件并重新渲染。

也就是说，Context 保存状态、传递状态、通知变化，这些工作全都在 React 组件树内部完成。

## 位于模块中的 store

Zustand 把 store 放在组件树之外。store 是这样创建的。

```typescript
import { create } from 'zustand';

const useStore = create((set) => ({
  count: 0,
  increment: () => set((state) => ({ count: state.count + 1 })),
}));
```

`create` 会在这个文件第一次被 import 时执行。在 React 开始渲染之前，store 就已经在内存中创建好了。

JavaScript 模块只在第一次执行一次，之后再 import 同一个模块，会直接返回第一次创建的结果。所以即使组件 A 和 B 各自 import `useStore`，两者看到的也是同一个 store。不需要写单例类，也不需要把 store 挂到 `window` 上。

原本由 Provider 承担的“让所有人看到同一个东西”的工作，由模块系统代劳了。Zustand 常说的“组件树外部”就是这个意思。

![Action、Dispatcher、Store、View 单向相连的 Flux 模式示意图](4.png)

Zustand 按照 Flux 模式工作。闭包里的 `state` 是 Store，用户定义的函数是 Action，`set` 函数是 Dispatcher，React 组件是 View。

这个 store 的实际代码在 [Zustand 仓库](https://github.com/pmndrs/zustand/tree/main/src)的两个文件里。`vanilla.ts` 是 store 本体，`react.ts` 负责把这个 store 接入 React。

## vanilla.ts 中的 store

打开 [vanilla.ts](https://github.com/pmndrs/zustand/blob/main/src/vanilla.ts) 就会发现，store 只是一个被困在闭包里的变量，加上几个读取、写入和订阅这个变量的函数。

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

`state` 是 `createStoreImpl` 的局部变量。函数结束后，`setState` 和 `getState` 仍然引用着这个变量，所以它不会消失。外部无法直接改动 `state`，只能用 `getState()` 读取、用 `setState()` 修改。

订阅者都集中在一个叫 `listeners` 的 Set 里。调用 `subscribe` 就会加入 Set，调用它返回的函数就会退出。`setState` 修改状态后，会通知 Set 中的所有订阅者。

这正是它与 Context 分道扬镳的地方。Context 的值变化时，React 要遍历树去找订阅者。Zustand 的 store 自己持有订阅者列表，所以不需要看树。

最后一行创建初始状态，并同时放进 `state` 和 `initialState` 两个变量。`state` 每次调用 `setState` 都会变，`initialState` 则一直保持创建 store 那一刻的状态。这个 `initialState` 会在后面的 `react.ts` 中用于服务端渲染。

## 返回新对象的 selector

`setState` 在新状态与之前的状态是同一个对象（`Object.is`）时什么也不做。组件是否重新渲染也是用同样的方式判断的，因此使用方有一个地方需要小心。

selector 只取出一个值时没有问题。但如果像下面这样创建对象再返回，即使值相同，每次也会生成新对象，Zustand 就会认为状态变了，每次都重新渲染。

```typescript
const { count, name } = useStore((state) => ({
  count: state.count,
  name: state.name,
}));
```

这时用 `useShallow` 包一层。它会逐个比较返回对象下一层的值，只有值真正变化时才重新渲染。嵌套对象的内部不会比较。

```typescript
import { useShallow } from 'zustand/react/shallow';

const { count, name } = useStore(
  useShallow((state) => ({ count: state.count, name: state.name }))
);
```

## react.ts 中的连接

[react.ts](https://github.com/pmndrs/zustand/blob/main/src/react.ts) 只用 React 的 `useSyncExternalStore` 一个 Hook，就把上面的 store 接入了 React。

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

`useSyncExternalStore` 是 React 18 新增的 Hook，用于把 React 外部的 store 接入 React 渲染。三个参数的含义如下。

- **`api.subscribe`**：向 store 注册，状态变化时通知自己
- **`selector(api.getState())`**：从当前状态中取出组件要用的值
- **`selector(api.getInitialState())`**：在服务端渲染时使用的值。服务端和浏览器用同样的初始状态渲染，所以 hydration 时结果不会对不上

使用这个 Hook 还有一个原因。从 React 18 开始，渲染可以中途暂停再继续。如果在这期间 store 的值变了，先渲染的组件可能显示旧值，后渲染的组件显示新值。这叫作 **tearing**。

`useSyncExternalStore` 一旦发现渲染过程中 store 的值发生了变化，就会重新渲染，让所有组件看到同一个值。

我们使用的 `create` 就是把这两者绑在一起。

```typescript
const createImpl = <T>(createState: StateCreator<T, [], []>) => {
  const api = createStore(createState)
  const useBoundStore: any = (selector?: any) => useStore(api, selector)
  Object.assign(useBoundStore, api)
  return useBoundStore
}
```

它先创建 vanilla store，再用调用 `useStore` 的 Hook 包起来，然后把 store 的 `getState`、`setState`、`subscribe` 挂到这个 Hook 上。所以 `create` 返回的函数既可以在组件中当作 Hook 调用，也可以像 `useStore.getState()` 这样当作 store 使用。（明明是函数却还带着方法，相当有 JavaScript 风格）

## 没有 Provider 带来的局限

模块中只有一个 store，这一点本身就成了局限。[TkDodo 的文章](https://tkdodo.eu/blog/zustand-and-react-context)列出了三点。

- **无法通过 props 初始化**：store 在加载模块时就已创建，所以不能把从服务端拿到的数据或父组件的 props 作为初始值
- **测试之间状态会混在一起**：前一个测试改动的状态会留到下一个测试
- **同一个组件用两次会共享状态**：在一个页面上渲染两个结构相同的组件，两者看到的是同一个 store

测试的问题可以通过每次把 store 恢复到初始状态来应付。

```typescript
beforeEach(() => {
  useStore.setState(useStore.getInitialState());
});
```

在服务端还有一个问题。Node.js 服务器在一个进程里处理多个用户的请求，而模块在这个进程里只执行一次。所以不同用户的请求可能看到同一个 store。前面看到的服务端初始值是用来让 hydration 结果一致的机制，解决不了这个问题。

## 通过 Context 传递的 store

这种情况下，Zustand 也会用 Provider。做法是写一个用 `createStore` 创建 store 的函数，再通过 React Context 把这个 store 向下传。通常称为 scoped store。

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

每个 Provider 各自创建 store，所以即使在一个页面上多次渲染同一个组件，状态也不会混在一起。

```tsx
// 각 SelectionProvider가 자신만의 스토어 인스턴스를 가진다
<SelectionProvider initialItems={['A', 'B', 'C']}>
  <MultiSelect />
</SelectionProvider>

<SelectionProvider initialItems={['X', 'Y', 'Z']}>
  <MultiSelect />  {/* 위 컴포넌트와 상태가 완전히 독립 */}
</SelectionProvider>
```

前面三个局限也一并解决了。可以通过 props 传入初始值，每个测试放一个新 store 就行，在服务端也能为每个请求创建新的 store。

这时 Context 里装的不是状态值，而是 store 对象。状态变了，store 对象也保持不变，所以不会有组件因为 Context 而重新渲染。重新渲染什么，仍然由 `useStore` 通过 selector 判断。

Redux 的 Provider 做的也是同样的事。Redux 的 store 同样在模块中创建，但 `<Provider store={store}>` 通过 Context 把 store 对象向下传，`useSelector` 再从这个 Context 中取出 store。状态订阅在 store 内部另行处理。

Jotai 大概处在两者之间。默认不用 Provider、使用全局 store，需要时再用 `<Provider>` 包裹，创建独立的 store。

## 总结

Zustand 能在没有 Provider 的情况下工作，是因为它把 store 放在 React 树之外的模块里。模块只执行一次，所以无论从哪里 import 看到的都是同一个 store；store 自己持有订阅者列表，所以不经过树也能通知变化。它与 React 之间只靠 `useSyncExternalStore` 一个 Hook 连接。

代价是只有一个 store，在初始值、测试、多实例和服务端请求上会遇到局限。这时就要重新使用通过 Context 传递 store 的 Provider。Redux 从一开始就选择了这种方式，Zustand 则让你只在需要时才用。

建议你至少打开一次自己在用的库的源码。会看到光看文档时不知道的结构。

![说着“等一下!!”的手绘角色](7.jpeg)

## Zustand v5

这是我在查上面这些内容时得知的：Zustand v5.0.0 在 2024 年 10 月正式发布了。

v5 几乎没有新功能，更接近一次清理 v4 中标记为 deprecated 的 API 的版本。主要变化如下。（详情见[发布页面](https://github.com/pmndrs/zustand/releases)和[迁移指南](https://zustand.docs.pmnd.rs/reference/migrations/migrating-to-v5)）

- 需要 React 18、TypeScript 4.5 以上
- `getServerState` 被移除了。`useSyncExternalStore` 的第三个参数承担了这个工作
- 结束了对 ES5 的支持
- 不再支持直接向 `create` 传入比较函数
- `shallow` 也会比较可迭代对象

从 v4 升级时，先升到 v4 的最新版本、消除 deprecation 警告，再升到 v5，就能顺利迁移。

:::ref
- [docs] [React useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore)
- [docs] [Jotai Comparison](https://jotai.org/docs/basics/comparison)
- [article] [InterBolt, Concurrent React, External Stores, and Tearing](https://interbolt.org/blog/react-ui-tearing/)
:::
