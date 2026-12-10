---
emoji: 🤯
title: 'Zustand, ¿qué eres y por qué eres ProviderLess?'
seoTitle: "Por qué Zustand no necesita Provider: useSyncExternalStore"
date: '2024-08-18'
updatedAt: '2026-12-10'
categories: frontend React
description: "Por qué Zustand comparte estado sin Provider, según su código: el store vive en un módulo fuera del árbol de React. Sus límites y los scoped stores."
keywords: "cómo funciona Zustand, por qué Zustand no necesita Provider, análisis del código fuente de Zustand, gestión de estado en React, useSyncExternalStore, scoped store Zustand, React Context API"
locale: es
translationOf: '240818'
sourceHash: 93c6d74b927f0bc19be89a56acdfc03555660c22221d0c37b877308da477b6db
---

Con Zustand, cualquier componente puede usar el mismo estado sin envolver la app en un Provider. Este artículo sigue el código fuente de Zustand para ver cómo es posible. La respuesta corta: el store de Zustand vive fuera del árbol de componentes de React, dentro de un módulo de JavaScript.

Siempre había gestionado el estado con Zustand sin Provider y lo daba por hecho. Hasta que un día me pregunté: "¿¿Por qué?? ¿Cómo funciona para no necesitar un Provider?".

React Query hay que envolverlo en `QueryClientProvider` y overlay-kit en `OverlayProvider` para poder usarlos, y la Context API de React también necesita un Provider para funcionar. Pero Zustand no tiene ese paso.

## Cómo pasa el estado React

En una aplicación React típica, el estado fluye como en la figura de abajo.

![Flujo de datos en React: los datos bajan por props y los eventos suben](3.png)

El estado dentro de un componente se gestiona con `useState` o `useReducer` y se pasa a los componentes hijos como props.

Cuando componentes alejados entre sí necesitan compartir estado, la herramienta que ofrece React es la Context API. Y Context solo funciona si un Provider envuelve el subárbol.

## Por qué Context necesita un Provider

El valor de un Context se transmite a lo largo del árbol de componentes. Por eso el árbol necesita un lugar desde donde pasar el valor hacia abajo, que es el Provider.

Un componente que llama a `useContext` sube por el árbol buscando el Provider más cercano. Si no hay Provider, usa el valor por defecto que se pasó a `createContext`.

Los cambios también usan el árbol. React gestiona el árbol de componentes en una estructura interna llamada Fiber, y cuando cambia el valor de un Context, recorre ese árbol hacia abajo para encontrar los componentes que usan ese Context y volver a renderizarlos.

Es decir, Context guarda el estado, lo transmite y avisa de los cambios, todo dentro del árbol de componentes de React.

## Un store que vive en un módulo

Zustand pone el store fuera del árbol de componentes. Un store se crea así.

```typescript
import { create } from 'zustand';

const useStore = create((set) => ({
  count: 0,
  increment: () => set((state) => ({ count: state.count + 1 })),
}));
```

`create` se ejecuta la primera vez que se importa este archivo. El store ya existe en memoria antes incluso de que React empiece a renderizar.

Un módulo de JavaScript se ejecuta solo una vez, la primera, y después importar el mismo módulo devuelve el resultado de esa primera ejecución. Así que, aunque los componentes A y B importen cada uno `useStore`, los dos ven el mismo store. No hace falta crear una clase singleton ni colgar el store de `window`.

El sistema de módulos asume el trabajo del Provider de "hacer que todos vean lo mismo". Eso es lo que se quiere decir cuando se dice que Zustand funciona "fuera del árbol de componentes".

![Patrón Flux: Action, Dispatcher, Store y View conectados en una sola dirección](4.png)

Zustand funciona con el patrón Flux. El `state` dentro de un closure es el Store, las funciones que define el usuario son las Actions, la función `set` es el Dispatcher y los componentes de React son la View.

El código real de este store está en dos archivos del [repositorio de Zustand](https://github.com/pmndrs/zustand/tree/main/src). `vanilla.ts` es el store en sí, y `react.ts` conecta ese store con React.

## El store en vanilla.ts

Si abres [vanilla.ts](https://github.com/pmndrs/zustand/blob/main/src/vanilla.ts), el store es solo una variable encerrada en un closure y unas pocas funciones que la leen, la escriben y se suscriben a ella.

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

`state` es una variable local de `createStoreImpl`. No desaparece aunque la función termine, porque `setState` y `getState` siguen haciendo referencia a ella. Desde fuera no se puede tocar `state` directamente; solo se puede leer con `getState()` y cambiar con `setState()`.

Los suscriptores se reúnen en un único Set llamado `listeners`. Al llamar a `subscribe` entras en el Set, y al llamar a la función que devuelve sales. Cuando `setState` cambia el estado, avisa a todos los suscriptores del Set.

Aquí es donde se separa de Context. Con Context, cuando cambia un valor, React recorre el árbol para encontrar a los suscriptores. En Zustand, el store guarda la lista de suscriptores él mismo, así que no necesita mirar el árbol.

La última línea crea el estado inicial y lo guarda a la vez en dos variables, `state` e `initialState`. `state` cambia cada vez que se llama a `setState`, mientras que `initialState` se queda como el estado del momento en que se creó el store. Este `initialState` se usa más adelante en `react.ts` para el renderizado en servidor.

## Selectors que devuelven un objeto nuevo

`setState` no hace nada si el nuevo estado es el mismo objeto que el anterior (`Object.is`). Si un componente se vuelve a renderizar se decide de la misma forma, y eso deja un punto donde quien lo usa debe tener cuidado.

Si un selector extrae un solo valor, no hay problema. Pero si construye y devuelve un objeto como abajo, se crea un objeto nuevo cada vez aunque los valores sean iguales, así que Zustand considera que el estado cambió y vuelve a renderizar cada vez.

```typescript
const { count, name } = useStore((state) => ({
  count: state.count,
  name: state.name,
}));
```

En ese caso, envuélvelo en `useShallow`. Compara uno por uno los valores que están justo debajo del objeto devuelto y solo vuelve a renderizar cuando un valor cambió de verdad. No compara dentro de objetos anidados.

```typescript
import { useShallow } from 'zustand/react/shallow';

const { count, name } = useStore(
  useShallow((state) => ({ count: state.count, name: state.name }))
);
```

## La conexión en react.ts

[react.ts](https://github.com/pmndrs/zustand/blob/main/src/react.ts) conecta el store de arriba con React mediante un solo `useSyncExternalStore`.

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

`useSyncExternalStore` es un hook añadido en React 18 que se usa para conectar al renderizado de React un store que vive fuera de React. Sus tres argumentos significan esto.

- **`api.subscribe`**: se registra en el store para recibir aviso cuando cambie el estado
- **`selector(api.getState())`**: extrae del estado actual el valor que usa el componente
- **`selector(api.getInitialState())`**: es el valor que se usa al renderizar en el servidor. Como el servidor y el navegador renderizan desde el mismo estado inicial, los resultados no se desajustan durante la hydration

Hay otra razón para usar este hook. Desde React 18, el renderizado puede pausarse a mitad y reanudarse. Si el valor del store cambia entretanto, un componente renderizado antes puede mostrar el valor viejo y uno renderizado después el nuevo. A esto se le llama **tearing**.

Cuando `useSyncExternalStore` detecta que el valor del store cambió durante el renderizado, vuelve a renderizar para que todos los componentes vean el mismo valor.

El `create` que usamos une estas dos piezas.

```typescript
const createImpl = <T>(createState: StateCreator<T, [], []>) => {
  const api = createStore(createState)
  const useBoundStore: any = (selector?: any) => useStore(api, selector)
  Object.assign(useBoundStore, api)
  return useBoundStore
}
```

Crea el store vanilla, lo envuelve en un hook que llama a `useStore` y luego le pega a ese hook `getState`, `setState` y `subscribe` del store. Por eso la función que devuelve `create` se puede llamar como hook en un componente o usar como store, como en `useStore.getState()`. (Una función que además tiene métodos, una forma muy de JavaScript)

## Límites de no tener Provider

Que haya un solo store en el módulo se convierte directamente en una limitación. [El artículo de TkDodo](https://tkdodo.eu/blog/zustand-and-react-context) señala tres.

- **No se puede inicializar desde props**: el store se crea al cargar el módulo, así que no puedes usar como valor inicial datos del servidor ni las props de un padre
- **El estado se mezcla entre tests**: el estado que cambió un test se queda para el siguiente
- **Usar el mismo componente dos veces comparte el estado**: si renderizas dos componentes con la misma estructura en una página, los dos ven un solo store

Con los tests se puede salir del paso devolviendo el store a su estado inicial cada vez.

```typescript
beforeEach(() => {
  useStore.setState(useStore.getInitialState());
});
```

En el servidor hay un problema más. Un servidor Node.js atiende las peticiones de muchos usuarios en un solo proceso, y un módulo se ejecuta una sola vez en ese proceso. Así que peticiones de usuarios distintos pueden ver el mismo store. El valor inicial para servidor que vimos antes es un mecanismo para que coincidan los resultados de la hydration, así que no resuelve este problema.

## Un store pasado por Context

En estos casos, Zustand también usa un Provider. Se escribe una función que crea un store con `createStore` y se pasa ese store hacia abajo con React Context. Se suele llamar scoped store.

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

Como cada Provider crea su propio store, el estado no se mezcla aunque renderices el mismo componente varias veces en una página.

```tsx
// 각 SelectionProvider가 자신만의 스토어 인스턴스를 가진다
<SelectionProvider initialItems={['A', 'B', 'C']}>
  <MultiSelect />
</SelectionProvider>

<SelectionProvider initialItems={['X', 'Y', 'Z']}>
  <MultiSelect />  {/* 위 컴포넌트와 상태가 완전히 독립 */}
</SelectionProvider>
```

Los tres límites de antes también se resuelven. Puedes pasar valores iniciales por props, dar a cada test un store nuevo y crear un store nuevo por petición en el servidor.

Aquí, lo que lleva el Context es el objeto store, no el valor del estado. El objeto store sigue siendo el mismo aunque cambie el estado, así que ningún componente se vuelve a renderizar por culpa del Context. Qué se vuelve a renderizar lo sigue decidiendo `useStore` mediante el selector.

El Provider de Redux hace lo mismo. Un store de Redux también se crea en un módulo, pero `<Provider store={store}>` pasa el objeto store hacia abajo por Context, y `useSelector` saca el store de ese Context. Las suscripciones al estado se gestionan aparte dentro del store.

Jotai está más o menos en medio. Por defecto usa un store global sin Provider y, cuando hace falta, se envuelve en `<Provider>` para crear un store separado.

## Resumen

Zustand funciona sin Provider porque guarda el store en un módulo fuera del árbol de React. Un módulo se ejecuta solo una vez, así que desde donde lo importes ves el mismo store, y el store guarda él mismo su lista de suscriptores, así que puede avisar de los cambios sin pasar por el árbol. Se conecta con React mediante un solo `useSyncExternalStore`.

A cambio, al haber un solo store, aparecen límites con los valores iniciales, los tests, las múltiples instancias y las peticiones en servidor. Entonces se vuelve a usar un Provider que pasa el store por Context. Redux eligió ese enfoque desde el principio; Zustand deja usarlo solo cuando hace falta.

Te recomiendo abrir al menos una vez el código fuente de alguna librería que uses. Verás una estructura que no habrías descubierto solo con la documentación.

![Personaje dibujado a mano que dice "¡¡Un momento!!"](7.jpeg)

## Zustand v5

Algo que descubrí mientras investigaba todo lo anterior: Zustand v5.0.0 se publicó oficialmente en octubre de 2024.

v5 casi no trae funciones nuevas. Se parece más a una versión que limpia las API marcadas como deprecated en v4. Los cambios principales son estos. (Los detalles están en la [página de releases](https://github.com/pmndrs/zustand/releases) y en la [guía de migración](https://zustand.docs.pmnd.rs/reference/migrations/migrating-to-v5))

- Requiere React 18 y TypeScript 4.5 o superior
- Desaparece `getServerState`. El tercer argumento de `useSyncExternalStore` hace ese trabajo
- Se acabó el soporte de ES5
- Ya no se puede pasar una función de comparación directamente a `create`
- `shallow` también compara objetos iterables

Al actualizar desde v4, primero sube a la última versión de v4 y elimina los avisos de deprecation, y después pasa a v5; así la migración no debería dar problemas.

:::ref
- [docs] [React useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore)
- [docs] [Jotai Comparison](https://jotai.org/docs/basics/comparison)
- [article] [InterBolt, Concurrent React, External Stores, and Tearing](https://interbolt.org/blog/react-ui-tearing/)
:::
