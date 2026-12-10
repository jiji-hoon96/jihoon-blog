---
emoji: 🤯
title: 'Zustand, 너 뭔데 ProviderLess 인 거야?'
seoTitle: 'Zustand는 왜 Provider가 없을까: useSyncExternalStore 기반 동작 원리 분석'
date: '2024-08-18'
updatedAt: '2026-12-10'
categories: 프론트엔드 React
description: 'Zustand 가 Provider 없이 상태를 공유하는 이유를 소스 코드로 따라간다. 스토어가 React 트리 밖 모듈에 있기 때문이다. 그래서 생기는 한계와, 그때 Context 로 스토어를 내려 주는 방법까지 정리한다.'
keywords: "Zustand 원리, Zustand Provider 없는 이유, React 상태관리 라이브러리, Zustand 소스코드 분석, useSyncExternalStore, React Context API"
---

Zustand 는 Provider 로 앱을 감싸지 않아도 어느 컴포넌트에서나 같은 상태를 쓸 수 있다. 이 글은 Zustand 의 소스 코드를 따라가며 그게 어떻게 가능한지 정리한 기록이다. 답부터 말하면, Zustand 의 스토어가 React 컴포넌트 트리 밖, JavaScript 모듈 안에 있기 때문이다.

필자는 Zustand 를 쓰면서 늘 당연하게 Provider 없이 상태를 관리해 왔다. 그러다 문득 "왜?? 어떻게 동작하기에 Provider 가 필요하지 않을까?" 하는 생각이 들었다.

React Query 는 `QueryClientProvider` 로, overlay-kit 은 `OverlayProvider` 로 감싸야 쓸 수 있고, React 의 Context API 도 Provider 가 있어야 동작한다. 그런데 Zustand 에는 그런 과정이 없다.

## React 의 상태 전달

일반적인 React 애플리케이션에서 상태는 아래 그림처럼 흐른다.

![데이터는 props 로 아래로 흐르고 이벤트는 위로 올라가는 React 데이터 흐름 그림](3.png)

컴포넌트 안의 상태는 `useState` 나 `useReducer` 로 관리하고, 아래 컴포넌트에는 props 로 넘긴다.

멀리 떨어진 컴포넌트끼리 상태를 나눠 써야 할 때 React 가 주는 방법이 Context API 다. 그리고 Context 는 Provider 로 하위 트리를 감싸야 동작한다.

## Context 에 Provider 가 필요한 이유

Context 의 값은 컴포넌트 트리를 따라 전달된다. 그래서 트리 안에 값을 내려 줄 자리, 곧 Provider 가 있어야 한다.

`useContext` 를 부른 컴포넌트는 자기 위쪽으로 트리를 거슬러 올라가며 가장 가까운 Provider 를 찾는다. Provider 가 없으면 `createContext` 에 넣은 기본값을 쓴다.

값이 바뀔 때도 트리를 쓴다. React 는 컴포넌트 트리를 Fiber 라는 내부 구조로 관리하는데, Context 값이 바뀌면 이 트리를 내려가며 그 Context 를 쓰는 컴포넌트를 찾아 다시 그린다.

즉 Context 는 상태를 저장하고, 전달하고, 바뀐 것을 알리는 일을 모두 React 컴포넌트 트리 안에서 한다.

## 모듈에 있는 스토어

Zustand 는 스토어를 컴포넌트 트리 밖에 둔다. 스토어는 아래처럼 만든다.

```typescript
import { create } from 'zustand';

const useStore = create((set) => ({
  count: 0,
  increment: () => set((state) => ({ count: state.count + 1 })),
}));
```

`create` 는 이 파일이 처음 import 될 때 실행된다. React 가 렌더링을 시작하기도 전에 스토어가 이미 메모리에 만들어진다.

JavaScript 모듈은 처음 한 번만 실행되고, 그 뒤로 같은 모듈을 import 하면 처음 만든 결과를 그대로 돌려준다. 그래서 컴포넌트 A 와 B 가 각각 `useStore` 를 import 해도 둘은 같은 스토어를 본다. 싱글톤 클래스를 만들거나 `window` 에 스토어를 매달 필요가 없다.

Provider 가 하던 "모두가 같은 것을 보게 하는 일" 을 모듈 시스템이 대신하는 셈이다. Zustand 에서 자주 말하는 "컴포넌트 트리 외부" 가 이 뜻이다.

![Action, Dispatcher, Store, View 가 한 방향으로 이어지는 Flux 패턴 그림](4.png)

Zustand 는 Flux 패턴으로 동작한다. 클로저 안의 `state` 가 Store, 사용자가 정의한 함수가 Action, `set` 함수가 Dispatcher, React 컴포넌트가 View 역할을 한다.

이 스토어의 실제 코드는 [Zustand 저장소](https://github.com/pmndrs/zustand/tree/main/src)의 두 파일에 있다. `vanilla.ts` 가 스토어 본체이고, `react.ts` 가 그 스토어를 React 에 연결한다.

## vanilla.ts 의 스토어

[vanilla.ts](https://github.com/pmndrs/zustand/blob/main/src/vanilla.ts) 를 열어 보면 스토어는 클로저에 갇힌 변수 하나와, 그 변수를 읽고 쓰고 구독하는 함수 몇 개가 전부다.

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

`state` 는 `createStoreImpl` 의 지역 변수다. 함수가 끝난 뒤에도 `setState` 와 `getState` 가 이 변수를 참조하고 있어서 사라지지 않는다. 바깥에서는 `state` 를 직접 건드릴 수 없고, `getState()` 로 읽고 `setState()` 로 바꿀 수만 있다.

구독자는 `listeners` 라는 Set 하나에 모인다. `subscribe` 를 부르면 Set 에 들어가고, 돌려받은 함수를 부르면 빠진다. `setState` 가 상태를 바꾸면 Set 에 있는 구독자 모두에게 알린다.

이 부분에서 Context 와 갈린다. Context 는 값이 바뀌면 React 가 트리를 돌며 구독자를 찾는다. Zustand 는 스토어가 구독자 목록을 직접 들고 있으므로 트리를 볼 필요가 없다.

마지막 줄은 초기 상태를 만들어 `state` 와 `initialState` 두 변수에 함께 넣는다. `state` 는 `setState` 가 불릴 때마다 바뀌고, `initialState` 는 스토어를 만든 순간의 상태로 계속 남는다. 이 `initialState` 는 뒤의 `react.ts` 에서 서버 렌더링에 쓰인다.

## 새 객체를 돌려주는 selector

`setState` 는 새 상태가 이전 상태와 같은 객체면(`Object.is`) 아무것도 하지 않는다. 컴포넌트가 다시 그려질지도 같은 방식으로 판단하는데, 이것 때문에 쓰는 쪽에서 조심할 곳이 하나 있다.

selector 가 값 하나를 꺼내면 문제가 없다. 그런데 아래처럼 객체를 만들어 돌려주면 값이 같아도 매번 새 객체가 생기므로, Zustand 는 상태가 바뀌었다고 보고 매번 다시 그린다.

```typescript
const { count, name } = useStore((state) => ({
  count: state.count,
  name: state.name,
}));
```

이럴 때는 `useShallow` 로 감싼다. 돌려준 객체의 바로 아래 값들을 하나씩 비교해서, 실제로 값이 바뀐 경우에만 다시 그린다. 중첩된 객체 안쪽까지는 비교하지 않는다.

```typescript
import { useShallow } from 'zustand/react/shallow';

const { count, name } = useStore(
  useShallow((state) => ({ count: state.count, name: state.name }))
);
```

## react.ts 의 연결

[react.ts](https://github.com/pmndrs/zustand/blob/main/src/react.ts) 는 위의 스토어를 React 의 `useSyncExternalStore` 하나로 연결한다.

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

`useSyncExternalStore` 는 React 18 에서 생긴 훅으로, React 밖에 있는 저장소를 React 렌더링에 연결할 때 쓴다. 세 인자는 이런 뜻이다.

- **`api.subscribe`**: 상태가 바뀌면 알려 달라고 스토어에 등록한다
- **`selector(api.getState())`**: 지금 상태에서 컴포넌트가 쓸 값을 꺼낸다
- **`selector(api.getInitialState())`**: 서버에서 렌더링할 때 쓸 값이다. 서버와 브라우저가 같은 초기 상태로 그리므로 hydration 때 결과가 어긋나지 않는다

이 훅을 쓰는 이유가 하나 더 있다. React 18 부터는 렌더링을 중간에 멈췄다가 이어 갈 수 있다. 그 사이에 스토어 값이 바뀌면 먼저 그린 컴포넌트는 옛 값을, 나중에 그린 컴포넌트는 새 값을 보여 줄 수 있다. 이것을 **tearing** 이라고 한다.

`useSyncExternalStore` 는 렌더링 도중 스토어 값이 바뀐 것을 알아채면 다시 그려서, 모든 컴포넌트가 같은 값을 보게 한다.

우리가 쓰는 `create` 는 이 둘을 묶은 것이다.

```typescript
const createImpl = <T>(createState: StateCreator<T, [], []>) => {
  const api = createStore(createState)
  const useBoundStore: any = (selector?: any) => useStore(api, selector)
  Object.assign(useBoundStore, api)
  return useBoundStore
}
```

vanilla 스토어를 만들고, `useStore` 를 부르는 훅으로 감싼 뒤, 스토어의 `getState`, `setState`, `subscribe` 를 그 훅에 붙인다. 그래서 `create` 가 돌려준 함수는 컴포넌트에서 훅으로 부를 수도 있고, `useStore.getState()` 처럼 스토어로 쓸 수도 있다. (함수인데 메서드도 있는, 꽤나 JavaScript 다운 모양이다)

## Provider 가 없어서 생기는 한계

스토어가 모듈에 하나뿐이라는 점은 그대로 한계가 된다. [TkDodo 의 글](https://tkdodo.eu/blog/zustand-and-react-context)이 세 가지를 꼽는다.

- **props 로 초기화할 수 없다**: 스토어가 모듈을 불러올 때 만들어지므로, 서버에서 받은 데이터나 부모의 props 를 초기값으로 넣을 수 없다
- **테스트끼리 상태가 섞인다**: 앞 테스트가 바꾼 상태가 다음 테스트에 남는다
- **같은 컴포넌트를 두 번 쓰면 상태를 같이 쓴다**: 같은 구조의 컴포넌트 두 개를 한 페이지에 그리면 둘이 한 스토어를 본다

테스트는 매번 스토어를 처음 상태로 되돌려서 버틸 수 있다.

```typescript
beforeEach(() => {
  useStore.setState(useStore.getInitialState());
});
```

서버에서는 문제가 하나 더 있다. Node.js 서버는 여러 사용자의 요청을 한 프로세스에서 처리하고, 모듈은 그 프로세스에서 한 번만 실행된다. 그래서 서로 다른 사용자의 요청이 같은 스토어를 볼 수 있다. 앞에서 본 서버용 초기값은 hydration 결과를 맞추는 장치라서 이 문제는 풀어 주지 않는다.

## Context 로 내려 주는 스토어

이런 경우에는 Zustand 도 Provider 를 쓴다. `createStore` 로 스토어를 만드는 함수를 두고, React Context 로 그 스토어를 내려 주는 방법이다. 흔히 스코프드 스토어(scoped store) 라고 부른다.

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

Provider 마다 스토어를 따로 만들므로, 같은 컴포넌트를 한 페이지에 여러 번 그려도 서로 상태가 섞이지 않는다.

```tsx
// 각 SelectionProvider가 자신만의 스토어 인스턴스를 가진다
<SelectionProvider initialItems={['A', 'B', 'C']}>
  <MultiSelect />
</SelectionProvider>

<SelectionProvider initialItems={['X', 'Y', 'Z']}>
  <MultiSelect />  {/* 위 컴포넌트와 상태가 완전히 독립 */}
</SelectionProvider>
```

앞의 세 한계도 같이 풀린다. props 로 초기값을 넣을 수 있고, 테스트마다 새 스토어를 넣으면 되고, 서버에서도 요청마다 새 스토어를 만들 수 있다.

이때 Context 에는 상태 값 대신 스토어 객체가 실린다. 상태가 바뀌어도 스토어 객체는 그대로이므로, Context 때문에 다시 그려지는 컴포넌트는 없다. 무엇을 다시 그릴지는 여전히 `useStore` 가 selector 로 판단한다.

Redux 의 Provider 도 같은 일을 한다. Redux 스토어도 모듈에서 만들지만, `<Provider store={store}>` 가 Context 로 스토어 객체를 내려 주고 `useSelector` 가 그 Context 에서 스토어를 꺼낸다. 상태 구독은 스토어 안에서 따로 처리한다.

Jotai 는 그 중간쯤이다. 기본은 Provider 없이 전역 스토어를 쓰고, 필요하면 `<Provider>` 로 감싸서 따로 떨어진 스토어를 만든다.

## 정리

Zustand 가 Provider 없이 동작하는 것은 스토어를 React 트리 밖 모듈에 두기 때문이다. 모듈은 한 번만 실행되니 어디서 import 해도 같은 스토어를 보고, 스토어가 구독자 목록을 직접 들고 있으니 트리를 거치지 않고 바뀐 것을 알릴 수 있다. React 와는 `useSyncExternalStore` 하나로 연결한다.

대신 스토어가 하나뿐이라 초기값, 테스트, 여러 인스턴스, 서버 요청에서 한계가 생긴다. 그때는 Context 로 스토어를 내려 주는 Provider 를 다시 쓴다. Redux 는 처음부터 그 방식을 골랐고, Zustand 는 필요할 때만 쓰게 한 것이다.

쓰고 있는 라이브러리의 소스 코드를 한 번쯤 열어 보길 권한다. 문서만 봐서는 몰랐던 구조가 보인다.

!["여기서 잠깐!!" 이라고 말하는 손그림 캐릭터](7.jpeg)

## Zustand v5

위 내용을 찾아보다 알게 된 사실인데, Zustand v5.0.0 이 2024년 10월에 정식 릴리스됐다.

v5 에는 새 기능이 거의 없다. v4 에서 deprecated 로 표시해 둔 API 를 정리한 릴리스에 가깝다. 주요 변경은 아래와 같다. (자세한 내용은 [릴리스 페이지](https://github.com/pmndrs/zustand/releases)와 [마이그레이션 가이드](https://zustand.docs.pmnd.rs/reference/migrations/migrating-to-v5)에 있다)

- React 18, TypeScript 4.5 이상이 필요하다
- `getServerState` 가 없어졌다. `useSyncExternalStore` 의 세 번째 인자가 그 일을 한다
- ES5 지원이 끝났다
- `create` 에 비교 함수를 직접 넘기는 기능이 없어졌다
- `shallow` 가 반복 가능한 객체도 비교한다

v4 에서 올릴 때는 먼저 v4 최신 버전으로 올려 deprecation 경고를 없앤 뒤 v5 로 가면 무리 없이 옮길 수 있다.

:::ref
- [docs] [React useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore)
- [docs] [Jotai Comparison](https://jotai.org/docs/basics/comparison)
- [article] [InterBolt, Concurrent React, External Stores, and Tearing](https://interbolt.org/blog/react-ui-tearing/)
:::
