---
emoji: 🤯
title: 'Zustand, afinal, por que você é ProviderLess?'
seoTitle: "Por que o Zustand não usa Provider: useSyncExternalStore"
date: '2024-08-18'
updatedAt: '2026-12-10'
categories: frontend React
description: "Por que o Zustand compartilha estado sem Provider, pelo código-fonte: a store vive num módulo fora da árvore do React. Os limites e as scoped stores."
keywords: "como o Zustand funciona, por que o Zustand não precisa de Provider, análise do código-fonte do Zustand, gerenciamento de estado React, useSyncExternalStore, scoped store Zustand, React Context API"
locale: pt-BR
translationOf: '240818'
sourceHash: 93c6d74b927f0bc19be89a56acdfc03555660c22221d0c37b877308da477b6db
---

Com o Zustand, qualquer componente pode usar o mesmo estado sem envolver o app num Provider. Este texto segue o código-fonte do Zustand para ver como isso é possível. A resposta curta: a store do Zustand fica fora da árvore de componentes do React, dentro de um módulo JavaScript.

Eu sempre gerenciei estado com o Zustand sem Provider e achava isso natural. Até que um dia me perguntei: "Por quê?? Como isso funciona para não precisar de Provider?"

O React Query precisa ser envolvido com `QueryClientProvider` e o overlay-kit com `OverlayProvider` para funcionar, e a Context API do React também precisa de um Provider. Mas o Zustand não tem esse passo.

## Como o React passa o estado

Numa aplicação React típica, o estado flui como na figura abaixo.

![Fluxo de dados do React: os dados descem por props e os eventos sobem](3.png)

O estado dentro de um componente é gerenciado com `useState` ou `useReducer` e passado aos componentes filhos como props.

Quando componentes distantes precisam compartilhar estado, a ferramenta que o React oferece é a Context API. E o Context só funciona quando um Provider envolve a subárvore.

## Por que o Context precisa de Provider

O valor de um Context é passado ao longo da árvore de componentes. Por isso a árvore precisa de um lugar de onde passar o valor para baixo, que é o Provider.

Um componente que chama `useContext` sobe pela árvore procurando o Provider mais próximo. Se não houver Provider, usa o valor padrão passado para `createContext`.

As mudanças também usam a árvore. O React gerencia a árvore de componentes numa estrutura interna chamada Fiber, e quando o valor de um Context muda, ele desce por essa árvore procurando os componentes que usam aquele Context e os renderiza de novo.

Ou seja, o Context guarda o estado, repassa e avisa das mudanças, tudo dentro da árvore de componentes do React.

## Uma store que vive num módulo

O Zustand coloca a store fora da árvore de componentes. Uma store é criada assim.

```typescript
import { create } from 'zustand';

const useStore = create((set) => ({
  count: 0,
  increment: () => set((state) => ({ count: state.count + 1 })),
}));
```

`create` roda na primeira vez que este arquivo é importado. A store já existe na memória antes mesmo de o React começar a renderizar.

Um módulo JavaScript roda só uma vez, na primeira, e depois importar o mesmo módulo devolve o resultado dessa primeira execução. Por isso, mesmo que os componentes A e B importem cada um `useStore`, os dois veem a mesma store. Não é preciso criar uma classe singleton nem pendurar a store no `window`.

O sistema de módulos assume o trabalho do Provider de "fazer todo mundo ver a mesma coisa". É isso que se quer dizer quando se fala que o Zustand funciona "fora da árvore de componentes".

![Padrão Flux: Action, Dispatcher, Store e View ligados numa só direção](4.png)

O Zustand funciona com o padrão Flux. O `state` dentro de uma closure é a Store, as funções definidas pelo usuário são as Actions, a função `set` é o Dispatcher e os componentes React são a View.

O código real dessa store está em dois arquivos do [repositório do Zustand](https://github.com/pmndrs/zustand/tree/main/src). `vanilla.ts` é a store em si, e `react.ts` liga essa store ao React.

## A store em vanilla.ts

Abrindo o [vanilla.ts](https://github.com/pmndrs/zustand/blob/main/src/vanilla.ts), a store é só uma variável presa numa closure e algumas funções que leem, escrevem e se inscrevem nela.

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

`state` é uma variável local de `createStoreImpl`. Ela não some depois que a função termina, porque `setState` e `getState` continuam referenciando essa variável. De fora não dá para mexer em `state` diretamente; só dá para ler com `getState()` e mudar com `setState()`.

Os assinantes ficam reunidos num único Set chamado `listeners`. Chamar `subscribe` coloca você no Set, e chamar a função que ele devolve tira você. Quando `setState` muda o estado, avisa todos os assinantes do Set.

É aqui que ele se separa do Context. No Context, quando um valor muda, o React percorre a árvore para achar os assinantes. No Zustand, a própria store guarda a lista de assinantes, então não precisa olhar a árvore.

A última linha cria o estado inicial e o coloca ao mesmo tempo em duas variáveis, `state` e `initialState`. `state` muda toda vez que `setState` é chamado, enquanto `initialState` continua sendo o estado do momento em que a store foi criada. Esse `initialState` é usado mais adiante em `react.ts` para a renderização no servidor.

## Selectors que devolvem um objeto novo

`setState` não faz nada se o novo estado for o mesmo objeto que o anterior (`Object.is`). Se um componente vai renderizar de novo é decidido do mesmo jeito, e isso deixa um ponto em que quem usa precisa tomar cuidado.

Se o selector tira um único valor, não há problema. Mas se ele monta e devolve um objeto como abaixo, um objeto novo é criado toda vez mesmo com os valores iguais, então o Zustand considera que o estado mudou e renderiza de novo toda vez.

```typescript
const { count, name } = useStore((state) => ({
  count: state.count,
  name: state.name,
}));
```

Nesse caso, envolva com `useShallow`. Ele compara um por um os valores logo abaixo do objeto devolvido e só renderiza de novo quando um valor realmente mudou. Não compara o interior de objetos aninhados.

```typescript
import { useShallow } from 'zustand/react/shallow';

const { count, name } = useStore(
  useShallow((state) => ({ count: state.count, name: state.name }))
);
```

## A ligação em react.ts

O [react.ts](https://github.com/pmndrs/zustand/blob/main/src/react.ts) liga a store acima ao React com um único `useSyncExternalStore`.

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

`useSyncExternalStore` é um hook que surgiu no React 18, usado para ligar à renderização do React uma store que fica fora do React. Os três argumentos significam isto.

- **`api.subscribe`**: registra na store o pedido de ser avisado quando o estado mudar
- **`selector(api.getState())`**: tira do estado atual o valor que o componente usa
- **`selector(api.getInitialState())`**: é o valor usado na renderização no servidor. Como servidor e navegador renderizam a partir do mesmo estado inicial, os resultados não divergem na hydration

Há mais um motivo para usar esse hook. A partir do React 18, a renderização pode parar no meio e continuar depois. Se o valor da store mudar nesse intervalo, um componente renderizado antes pode mostrar o valor antigo e outro renderizado depois, o novo. Isso se chama **tearing**.

Quando o `useSyncExternalStore` percebe que o valor da store mudou durante a renderização, ele renderiza de novo para que todos os componentes vejam o mesmo valor.

O `create` que usamos junta essas duas partes.

```typescript
const createImpl = <T>(createState: StateCreator<T, [], []>) => {
  const api = createStore(createState)
  const useBoundStore: any = (selector?: any) => useStore(api, selector)
  Object.assign(useBoundStore, api)
  return useBoundStore
}
```

Ele cria a store vanilla, envolve num hook que chama `useStore` e depois gruda nesse hook `getState`, `setState` e `subscribe` da store. Por isso a função que `create` devolve pode ser chamada como hook num componente ou usada como store, como em `useStore.getState()`. (Uma função que também tem métodos, um formato bem JavaScript)

## Limites de não ter Provider

Ter uma única store no módulo vira diretamente uma limitação. [O texto do TkDodo](https://tkdodo.eu/blog/zustand-and-react-context) aponta três.

- **Não dá para inicializar a partir de props**: a store é criada quando o módulo é carregado, então não dá para usar como valor inicial dados vindos do servidor ou as props de um pai
- **O estado vaza entre testes**: o estado que um teste mudou continua no teste seguinte
- **Usar o mesmo componente duas vezes compartilha o estado**: se você renderiza dois componentes com a mesma estrutura numa página, os dois veem uma só store

Nos testes, dá para contornar voltando a store ao estado inicial toda vez.

```typescript
beforeEach(() => {
  useStore.setState(useStore.getInitialState());
});
```

No servidor há mais um problema. Um servidor Node.js atende as requisições de vários usuários num só processo, e um módulo roda uma única vez nesse processo. Assim, requisições de usuários diferentes podem ver a mesma store. O valor inicial para o servidor que vimos antes é um mecanismo para fazer os resultados da hydration baterem, então não resolve esse problema.

## Uma store passada por Context

Nesses casos, o Zustand também usa Provider. Você escreve uma função que cria a store com `createStore` e passa essa store para baixo com o React Context. Isso costuma ser chamado de scoped store.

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

Como cada Provider cria a própria store, o estado não se mistura mesmo que você renderize o mesmo componente várias vezes numa página.

```tsx
// 각 SelectionProvider가 자신만의 스토어 인스턴스를 가진다
<SelectionProvider initialItems={['A', 'B', 'C']}>
  <MultiSelect />
</SelectionProvider>

<SelectionProvider initialItems={['X', 'Y', 'Z']}>
  <MultiSelect />  {/* 위 컴포넌트와 상태가 완전히 독립 */}
</SelectionProvider>
```

Os três limites de antes também se resolvem. Dá para passar valores iniciais por props, dar a cada teste uma store nova e criar uma store nova por requisição no servidor.

Aqui, o que o Context carrega é o objeto da store, não o valor do estado. O objeto da store continua o mesmo quando o estado muda, então nenhum componente renderiza de novo por causa do Context. O que renderizar de novo continua sendo decidido pelo `useStore` por meio do selector.

O Provider do Redux faz a mesma coisa. A store do Redux também é criada num módulo, mas `<Provider store={store}>` passa o objeto da store para baixo por Context, e `useSelector` tira a store desse Context. A inscrição no estado é tratada à parte dentro da store.

O Jotai fica mais ou menos no meio. Por padrão usa uma store global sem Provider e, quando precisa, você envolve com `<Provider>` para criar uma store separada.

## Resumo

O Zustand funciona sem Provider porque guarda a store num módulo fora da árvore do React. Um módulo roda só uma vez, então de onde quer que você importe vê a mesma store, e a própria store guarda a lista de assinantes, então consegue avisar das mudanças sem passar pela árvore. A ligação com o React é feita por um único `useSyncExternalStore`.

Em troca, por haver uma só store, surgem limites com valores iniciais, testes, múltiplas instâncias e requisições no servidor. Aí se volta a usar um Provider que passa a store por Context. O Redux escolheu esse caminho desde o início; o Zustand deixa usá-lo só quando precisa.

Recomendo abrir pelo menos uma vez o código-fonte de uma biblioteca que você usa. Aparece uma estrutura que só a documentação não mostraria.

![Personagem desenhado à mão dizendo "Espera aí!!"](7.jpeg)

## Zustand v5

Descobri isto enquanto pesquisava o que está acima: o Zustand v5.0.0 foi lançado oficialmente em outubro de 2024.

O v5 quase não traz recursos novos. Está mais para uma versão que limpa as APIs marcadas como deprecated no v4. As principais mudanças estão abaixo. (Os detalhes estão na [página de releases](https://github.com/pmndrs/zustand/releases) e no [guia de migração](https://zustand.docs.pmnd.rs/reference/migrations/migrating-to-v5))

- Exige React 18 e TypeScript 4.5 ou superior
- `getServerState` deixou de existir. O terceiro argumento de `useSyncExternalStore` faz esse trabalho
- O suporte a ES5 acabou
- Não é mais possível passar uma função de comparação diretamente para `create`
- `shallow` também compara objetos iteráveis

Ao subir do v4, primeiro atualize para a versão mais recente do v4 e elimine os avisos de deprecation, depois vá para o v5; assim a migração deve correr sem problemas.

:::ref
- [docs] [React useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore)
- [docs] [Jotai Comparison](https://jotai.org/docs/basics/comparison)
- [article] [InterBolt, Concurrent React, External Stores, and Tearing](https://interbolt.org/blog/react-ui-tearing/)
:::
