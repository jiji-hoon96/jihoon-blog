---
emoji: 🤯
title: 'Zustand, What Makes You ProviderLess?'
seoTitle: "Why Zustand Has No Provider: useSyncExternalStore"
date: '2024-08-18'
updatedAt: '2026-12-10'
categories: frontend React
description: "Why Zustand shares state without a Provider, traced in its source: the store lives in a module outside the React tree. Its limits and scoped stores, too."
keywords: "how Zustand works, why Zustand has no Provider, Zustand source code analysis, React state management library, useSyncExternalStore, Zustand scoped store, React Context API"
locale: en
translationOf: '240818'
sourceHash: 93c6d74b927f0bc19be89a56acdfc03555660c22221d0c37b877308da477b6db
---

With Zustand, any component can use the same state without wrapping the app in a Provider. This post follows Zustand's source code to see how that works. The short answer: Zustand's store lives outside the React component tree, inside a JavaScript module.

I'd always managed state with Zustand without a Provider and taken it for granted. Then one day I wondered, "Why?? How does it work that it doesn't need a Provider?"

React Query has to be wrapped in `QueryClientProvider` and overlay-kit in `OverlayProvider` before you can use them, and React's Context API also needs a Provider to work. But Zustand has no such step.

## How React passes state

In a typical React application, state flows like the figure below.

![React data flow: data flows down through props and events go up](3.png)

State inside a component is managed with `useState` or `useReducer` and passed down to child components as props.

When components far apart need to share state, the tool React offers is the Context API. And Context only works when a Provider wraps the subtree.

## Why Context needs a Provider

A Context value is passed along the component tree. So the tree needs a place to hand the value down, which is the Provider.

A component that calls `useContext` walks up the tree above it looking for the nearest Provider. If there's no Provider, it uses the default value passed to `createContext`.

Updates use the tree too. React manages the component tree in an internal structure called Fiber, and when a Context value changes, React walks down that tree to find the components using that Context and re-renders them.

In other words, Context stores state, passes it along, and announces changes, all inside the React component tree.

## A store that lives in a module

Zustand puts the store outside the component tree. You create a store like this.

```typescript
import { create } from 'zustand';

const useStore = create((set) => ({
  count: 0,
  increment: () => set((state) => ({ count: state.count + 1 })),
}));
```

`create` runs the first time this file is imported. The store already exists in memory before React even starts rendering.

A JavaScript module runs only once, the first time, and after that importing the same module returns the result from that first run. So even if components A and B each import `useStore`, they both see the same store. There's no need to build a singleton class or hang the store on `window`.

The module system takes over the Provider's job of "making everyone see the same thing." That's what people mean when they say Zustand works "outside the component tree."

![Flux pattern: Action, Dispatcher, Store, and View connected in one direction](4.png)

Zustand works with the Flux pattern. The `state` inside a closure is the Store, the functions the user defines are Actions, the `set` function is the Dispatcher, and React components are the View.

The actual code for this store is in two files in the [Zustand repository](https://github.com/pmndrs/zustand/tree/main/src). `vanilla.ts` is the store itself, and `react.ts` connects that store to React.

## The store in vanilla.ts

Open [vanilla.ts](https://github.com/pmndrs/zustand/blob/main/src/vanilla.ts) and the store is just one variable trapped in a closure, plus a few functions that read, write, and subscribe to it.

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

`state` is a local variable of `createStoreImpl`. Even after the function returns, it doesn't disappear, because `setState` and `getState` still reference it. From outside you can't touch `state` directly; you can only read it with `getState()` and change it with `setState()`.

Subscribers gather in a single Set called `listeners`. Calling `subscribe` adds you to the Set, and calling the function it returns removes you. When `setState` changes the state, it notifies every subscriber in the Set.

This is where it parts ways with Context. With Context, when a value changes, React walks the tree to find subscribers. In Zustand, the store holds the subscriber list itself, so there's no need to look at the tree.

The last line creates the initial state and puts it into two variables, `state` and `initialState`. `state` changes every time `setState` is called, while `initialState` stays as the state at the moment the store was created. This `initialState` is used later in `react.ts` for server rendering.

## Selectors that return a new object

`setState` does nothing if the new state is the same object as the previous one (`Object.is`). Whether a component re-renders is decided the same way, and that leaves one spot where callers need to be careful.

If a selector pulls out a single value, there's no problem. But if it builds and returns an object like below, a new object is created every time even when the values are the same, so Zustand treats the state as changed and re-renders every time.

```typescript
const { count, name } = useStore((state) => ({
  count: state.count,
  name: state.name,
}));
```

In that case, wrap it in `useShallow`. It compares the values directly under the returned object one by one, and re-renders only when a value actually changed. It doesn't compare inside nested objects.

```typescript
import { useShallow } from 'zustand/react/shallow';

const { count, name } = useStore(
  useShallow((state) => ({ count: state.count, name: state.name }))
);
```

## The connection in react.ts

[react.ts](https://github.com/pmndrs/zustand/blob/main/src/react.ts) connects the store above to React with a single `useSyncExternalStore`.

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

`useSyncExternalStore` is a hook added in React 18, used to connect a store that lives outside React to React rendering. The three arguments mean this.

- **`api.subscribe`**: registers with the store to be notified when the state changes
- **`selector(api.getState())`**: pulls the value the component uses out of the current state
- **`selector(api.getInitialState())`**: the value used when rendering on the server. Since the server and the browser render from the same initial state, the results don't mismatch during hydration

There's one more reason to use this hook. Since React 18, rendering can pause midway and resume. If the store value changes in between, a component rendered earlier can show the old value while one rendered later shows the new value. This is called **tearing**.

When `useSyncExternalStore` notices that the store value changed during rendering, it renders again so that every component sees the same value.

The `create` we use ties these two together.

```typescript
const createImpl = <T>(createState: StateCreator<T, [], []>) => {
  const api = createStore(createState)
  const useBoundStore: any = (selector?: any) => useStore(api, selector)
  Object.assign(useBoundStore, api)
  return useBoundStore
}
```

It creates the vanilla store, wraps it in a hook that calls `useStore`, and then attaches the store's `getState`, `setState`, and `subscribe` to that hook. That's why the function `create` returns can be called as a hook in a component, or used as a store, as in `useStore.getState()`. (A function that also has methods, a very JavaScript-like shape)

## Limits of having no Provider

Having only one store in the module turns directly into a limitation. [TkDodo's post](https://tkdodo.eu/blog/zustand-and-react-context) lists three.

- **You can't initialize it from props**: the store is created when the module is loaded, so you can't use data from the server or a parent's props as initial values
- **State leaks between tests**: state changed by one test remains in the next
- **Using the same component twice shares state**: if you render two components with the same structure on one page, both see one store

For tests, you can get by resetting the store to its initial state each time.

```typescript
beforeEach(() => {
  useStore.setState(useStore.getInitialState());
});
```

On the server there's one more problem. A Node.js server handles requests from many users in one process, and a module runs only once in that process. So requests from different users can see the same store. The server-side initial value we saw earlier is a mechanism for making hydration results match, so it doesn't solve this.

## A store passed down through Context

In these cases, Zustand uses a Provider too. You write a function that creates a store with `createStore`, and pass that store down through React Context. This is commonly called a scoped store.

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

Since each Provider creates its own store, state doesn't mix even if you render the same component several times on one page.

```tsx
// 각 SelectionProvider가 자신만의 스토어 인스턴스를 가진다
<SelectionProvider initialItems={['A', 'B', 'C']}>
  <MultiSelect />
</SelectionProvider>

<SelectionProvider initialItems={['X', 'Y', 'Z']}>
  <MultiSelect />  {/* 위 컴포넌트와 상태가 완전히 독립 */}
</SelectionProvider>
```

The three limits above go away too. You can pass initial values through props, give each test a fresh store, and create a new store per request on the server.

Here, what Context carries is the store object, not the state value. The store object stays the same even when the state changes, so no component re-renders because of Context. What to re-render is still decided by `useStore` through the selector.

Redux's Provider does the same job. A Redux store is also created in a module, but `<Provider store={store}>` passes the store object down through Context, and `useSelector` takes the store out of that Context. State subscriptions are handled separately inside the store.

Jotai sits somewhere in between. By default it uses a global store without a Provider, and when needed you wrap things in `<Provider>` to make a separate store.

## Wrap-up

Zustand works without a Provider because it keeps the store in a module outside the React tree. A module runs only once, so wherever you import it from you see the same store, and the store holds its subscriber list itself, so it can announce changes without going through the tree. It connects to React with a single `useSyncExternalStore`.

The flip side is that with only one store, you hit limits around initial values, tests, multiple instances, and server requests. Then you go back to a Provider that passes the store down through Context. Redux chose that approach from the start; Zustand lets you use it only when you need it.

I'd recommend opening the source code of a library you use at least once. You'll see structure you'd never learn from the docs alone.

![Hand-drawn character saying "Wait a moment!!"](7.jpeg)

## Zustand v5

I learned this while looking into all of the above: Zustand v5.0.0 was officially released in October 2024.

v5 has almost no new features. It's closer to a release that cleans up the APIs marked deprecated in v4. The main changes are below. (Details are on the [releases page](https://github.com/pmndrs/zustand/releases) and in the [migration guide](https://zustand.docs.pmnd.rs/reference/migrations/migrating-to-v5))

- It requires React 18 and TypeScript 4.5 or later
- `getServerState` is gone. The third argument of `useSyncExternalStore` does that job
- ES5 support has ended
- Passing a comparison function directly to `create` is no longer supported
- `shallow` also compares iterable objects

When upgrading from v4, first move to the latest v4 and clear the deprecation warnings, then go to v5, and the move should go smoothly.

:::ref
- [docs] [React useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore)
- [docs] [Jotai Comparison](https://jotai.org/docs/basics/comparison)
- [article] [InterBolt, Concurrent React, External Stores, and Tearing](https://interbolt.org/blog/react-ui-tearing/)
:::
