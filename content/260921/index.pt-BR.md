---
emoji: 🪟
title: 'overlay-kit'
seoTitle: 'overlay-kit: modais declarativos em React e openAsync'
date: '2026-09-21'
updatedAt: '2026-12-10'
categories: frontend React bibliotecas
description: 'Troquei modais controlados por um store global por um único await. Depois li o código do overlay-kit para comparar JSX na chamada com abrir por chave.'
keywords: 'overlay-kit, gerenciamento de estado de modais em React, interface declarativa, openAsync, useOverlay, modal com Promise, overlay React, nice-modal-react'
locale: pt-BR
translationOf: '260921'
sourceHash: d2aedd220a07b1aa962b4ee538ad694b48a25bc39879da1f664ed3236140512a
---

Este post é o registro de como corrigi o código dos modais de uma tela pela qual sou responsável no trabalho. Antes, se um modal estava aberto ficava guardado em um store global, e quem abria o modal o fechava diretamente. Mudei isso para abrir com uma única linha `await` e receber o resultado.

Enquanto corrigia, li até o código-fonte do [overlay-kit](https://github.com/toss/overlay-kit), que tem uma interface parecida. No caminho, aprendi duas coisas.

O que corrigi não foi onde o estado fica, e sim quem escreve o código que fecha o modal. E, quando você escreve o JSX do modal direto no ponto de chamada, como faz o overlay-kit, a leitura fica boa, mas o JSX que você passa é guardado como uma função e não pode ser alterado de fora. É também por isso que, ao reabrir com o mesmo id, o JSX novo que você passa é ignorado.

Gosto de código declarativo. Acho que mostrar um modal, fechá-lo e fazer trabalho assíncrono dentro dele são tarefas que cabem melhor ao lado do modal.

## Modais guardados como estado

No meu post sobre [gerenciamento de estado](/260518), usei se um modal está aberto como o exemplo mais simples de estado local. Escrevi que ele é usado só dentro de um componente e que quem está de fora não precisa nem tem o direito de saber dele. Mas quando há dezenas de tipos de modais, eles se empilham uns sobre os outros e precisam devolver resultados para quem os chamou, esse estado não fica dentro de um componente.

O código que encontrei guardava a lista de modais abertos em um store global. É código interno, então o exemplo abaixo está com os nomes trocados e só mantém a estrutura.

```tsx
const [openPopup, closePopup] = useModalStore(
  useShallow((state) => [state.openPopup, state.closePopup]),
);

const handleAddNote = useCallback(() => {
  openPopup(PopupType.ADD_NOTE, {
    itemId,
    onClose: () => closePopup(PopupType.ADD_NOTE),
    onSubmit: (note) => {
      closePopup(PopupType.ADD_NOTE);
      saveNote(note);
    },
  });
}, [closePopup, openPopup, itemId]);
```

Com esse código, para mostrar um modal, quem chamava precisava escrever três coisas: o código que abre, os callbacks que recebem o resultado e o código que fecha.

A função de abrir precisa ser tirada do store, então só dá para obtê-la dentro de um componente. Por isso, para mostrar um modal em lugares que não podem usar hooks, como onde as respostas da API são interceptadas ou no router, era preciso passar essa função para baixo como argumento.

O resultado volta por dois callbacks, `onSubmit` e `onClose`. Se há algo a fazer depois de mostrar o modal, esse trabalho vai para dentro do callback, e se você mostra dois modais seguidos, acaba com um callback dentro de outro.

Fechar também é tarefa de quem chama. Quem abriu o modal lembra o tipo dele e o fecha com `closePopup(PopupType.ADD_NOTE)`. Por isso a mesma constante aparece três vezes em uma função. Se você escreve por engano a constante de outro modal, ela passa na checagem de tipos porque é do mesmo tipo, e o modal errado fecha.

## Uma interface que espera o resultado

Minha correção foi abrir o modal com uma chamada de função e fazer essa função devolver, como Promise, o resultado final do modal.

```tsx
const result = await openModalAsync('ADD_NOTE', { itemId });
if (result.reason !== 'confirmed') return;

await saveNote(result.value);
```

Com essa mudança, três coisas ficaram diferentes. A função de abrir virou uma função comum, não um hook, então pode ser chamada fora dos componentes. O resultado chega como valor de retorno, então o que vem depois pode ser escrito em seguida na mesma função. E o modal se fecha sozinho.

Uma Promise só termina uma vez. Então tudo sobre como o modal terminou precisava caber nesse único resultado, e dividi `reason` em cinco casos: se o usuário confirmou, cancelou, só fechou, se foi substituído por um modal novo do mesmo tipo ou se foi fechado à força enquanto a tela inteira era limpa. Com um único verdadeiro ou falso, "cancelado" e "a tela inteira foi limpa" viram o mesmo valor, mas as telas que precisavam fazer limpeza tinham que diferenciar os dois.

Por outro lado, se a Promise nunca termina, quem chamou espera para sempre. Não chamar um callback não causa nada, mas um `await` fica travado. Por isso, sempre que surgia um novo caminho para tirar um modal da tela, eu precisava checar se esse caminho também terminava a Promise. É por isso que a substituição e o fechamento forçado têm cada um o seu próprio `reason`.

## O ponto de chamada do overlay-kit

Abrir um modal no overlay-kit fica assim.

```tsx
const confirmed = await overlay.openAsync<boolean>(({ isOpen, close }) => (
  <ConfirmDialog
    open={isOpen}
    onConfirm={() => close(true)}
    onCancel={() => close(false)}
  />
));
```

Vi três coisas boas nessa interface.

Primeiro, o que vai abrir fica visível no ponto de chamada. No que eu fiz, você passa uma chave de texto, `'ADD_NOTE'`, e um arquivo separado sabe a qual componente essa chave corresponde. É um arquivo que junta cada chave com a função `import()` que carrega o modal correspondente.

```tsx
export const modalImporters = {
  ADD_NOTE: () => import('.../add-note-modal'),
  CONFIRM: () => import('.../confirm-modal'),
  // 모달 종류만큼 이어진다
} as const;
```

O overlay-kit escreve o JSX ali mesmo, então quem lê o código sabe o que vai aparecer sem pular para outro arquivo.

Segundo, o tipo do resultado é definido no ponto de chamada. Em `openAsync<boolean>`, o `boolean` é ao mesmo tempo o tipo do valor passado para `close` e o tipo do resultado do `await`. Não é preciso declarar e registrar um tipo de resultado para cada modal.

Terceiro, fechar e remover são coisas separadas. `close` só muda `isOpen` para `false` e deixa o componente onde está. Quem de fato o remove é `unmount`.

A [documentação oficial](https://overlay-kit.slash.page/ko/docs/guides/introduction) explica que o overlay continua na memória mesmo depois de `close` para que a animação de fechamento apareça. No que eu fiz, o modal sai da lista assim que fecha, então a animação de fechamento fica por conta do componente da biblioteca de UI.

## De overlay.open até o render

Gostei da interface, então li também como ela funciona por dentro. Fiquei curioso para saber como uma única função chamada fora dos componentes desenha um modal dentro da tela do React.

### Eventos e reducer

`overlay.open` não muda o estado diretamente. Ele envia um evento.

```ts
// packages/src/event.ts
const open = (controller: OverlayControllerComponent, options?: OpenOverlayOptions) => {
  const overlayId = options?.overlayId ?? randomId();
  const componentKey = randomId();
  const dispatchOpenEvent = createEvent('open');

  dispatchOpenEvent({ controller, overlayId, componentKey });
  return overlayId;
};
```

Quem recebe o evento é o `OverlayProvider` que envolve o app. O Provider guarda a lista de overlays com `useReducer` e, quando chega um evento, faz um `ADD` do novo overlay na lista. Nesse momento, `isOpen` é colocado como `false`.

```tsx
// packages/src/context/provider/index.tsx
const [overlayState, overlayDispatch] = useReducer(overlayReducer, {
  current: null,
  overlayOrderList: [],
  overlayData: {},
});

const open: OverlayEvent['open'] = useCallback(({ controller, overlayId, componentKey }) => {
  overlayDispatch({
    type: 'ADD',
    overlay: { id: overlayId, componentKey, isOpen: false, isMounted: false, controller },
  });
}, []);
```

Depois, no frame seguinte ao overlay ser montado na tela, ele envia `OPEN` para mudar `isOpen` para `true`.

```tsx
// packages/src/context/provider/content-overlay-controller.tsx
useEffect(() => {
  requestAnimationFrame(() => {
    overlayDispatch({ type: 'OPEN', overlayId });
  });
}, [overlayDispatch, overlayId]);
```

Como é uma função chamada fora dos componentes, imaginei que o estado também ficasse fora do React. Na verdade, ele fica no `useReducer` dentro do Provider, e a única coisa fora do React é um canal de eventos que não guarda estado. O overlay-kit também chegou a mover o estado para um store fora do React, mas [voltou atrás](https://github.com/toss/overlay-kit/issues/148) porque isso não combinava bem com Suspense. Só o ponto de chamada fica fora; o estado continua dentro do React.

Do lado de quem chama, é uma única linha `overlay.open()`, mas por dentro há uma ordem fixa: enviar o evento, fazer `ADD`, esperar um frame e então fazer `OPEN`. Uma interface declarativa não faz o código imperativo sumir; ela o leva para dentro da biblioteca.

### A animação ao abrir e fechar

Esperar um frame antes de abrir e separar `close` de `unmount` vêm do mesmo motivo. Uma animação CSS só roda quando tanto a aparência inicial quanto a final são de fato desenhadas na tela. O [MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_transitions/Using_CSS_transitions) também avisa que um elemento recém-adicionado é tratado como se estivesse na aparência final desde o começo.

Por isso, abrir e fechar pedem soluções diferentes.

| | Ao abrir | Ao fechar |
|---|---|---|
| Problema | Não há aparência inicial | Some antes de a aparência final ser desenhada |
| Solução | Montar fechado primeiro e abrir no frame seguinte | Desligar só `isOpen` e remover depois |
| Quem sabe o momento | A biblioteca | O usuário |

Para abrir, basta esperar um frame, então a biblioteca cuida disso. Para fechar, a biblioteca não tem como saber quanto tempo a animação leva, então o usuário precisa chamar `unmount` depois que a animação terminar.

### openAsync envolvido em uma Promise

`openAsync` é uma camada fina em volta de `open`.

```ts
// packages/src/event.ts
const openAsync = async <T>(controller: OverlayAsyncControllerComponent<T>, options?: OpenOverlayOptions) => {
  return new Promise<T>((_resolve, _reject) => {
    open((overlayProps, ...deprecatedLegacyContext) => {
      const close = (param: T) => {
        _resolve(param);
        overlayProps.close();
      };
      const reject = (reason?: unknown) => {
        _reject(reason);
        overlayProps.close();
      };
      const props: OverlayAsyncControllerProps<T> = { ...overlayProps, close, reject };
      return controller(props, ...deprecatedLegacyContext);
    }, options);
  });
};
```

Tudo o que ele faz é trocar o `close` passado para o modal. O novo `close` recebe um valor, termina a Promise e depois chama o `close` original. É também por isso que o tipo do resultado pode ser definido no ponto de chamada. `T` é ao mesmo tempo o tipo do valor passado para `close` e o tipo da Promise.

Mas a Promise só termina quando `close` é chamado. Se você remove o overlay só com `unmount`, a Promise nunca termina. Esse problema foi levantado na [issue #169](https://github.com/toss/overlay-kit/issues/169) e continua aberto.

Além disso, a Promise termina quando o fechamento começa, sem esperar a animação de fechamento acabar. Em um fluxo que recebe a confirmação e depois chama uma API, isso não importa, mas em um fluxo que recebe a confirmação e depois abre o próximo modal, o próximo sobe enquanto o anterior ainda está sumindo.

## Reabrir com o mesmo id

Lendo o reducer, encontrei um ponto estranho. Se você fecha e reabre com o mesmo id, ele joga fora o JSX novo que você passou e reabre o antigo do jeito que estava.

```ts
// packages/src/context/reducer.ts
case 'ADD': {
  if (state.overlayData[action.overlay.id] != null && state.overlayData[action.overlay.id].isOpen === false) {
    const overlay = state.overlayData[action.overlay.id];
    if (overlay == null || overlay.isOpen) {
      return state;
    }
    return {
      ...state,
      current: action.overlay.id,
      overlayData: { ...state.overlayData, [action.overlay.id]: { ...overlay, isOpen: true } },
    };
  }
  // ...
```

Se você abre um overlay informando um `overlayId`, faz `close` e o reabre com o mesmo id, cai neste ramo. O estado devolvido aqui reaproveita o `overlay` antigo do jeito que está e não olha o `action.overlay` que acabou de chegar. O componente novo que você passou não é usado em lugar nenhum.

Só lendo o código eu não tinha certeza, então adicionei um teste no repositório da biblioteca. Abri, um depois do outro e com o mesmo id, dois componentes que desenham textos diferentes.

```tsx
const ControllerA = ({ isOpen }: { isOpen: boolean }) => (isOpen ? <div data-testid="b">AAA</div> : null);
const ControllerB = ({ isOpen }: { isOpen: boolean }) => (isOpen ? <div data-testid="b">BBB</div> : null);

overlay.open(ControllerA, { overlayId: 'id-close' });
overlay.close('id-close');
overlay.open(ControllerB, { overlayId: 'id-close' });
```

| Passos | O que apareceu na tela |
|---|---|
| Abrir A, fazer `close` e reabrir com B | `AAA`. B é descartado |
| Abrir A, fazer `unmount` e reabrir com B | `BBB`. Substitui corretamente |
| Subir um contador para 1, fazer `close` e reabrir | `1`. O estado do componente é mantido |

A terceira linha é um comportamento que a documentação descreve como recurso, então era o esperado. O problema é a primeira linha.

Mais abaixo, no mesmo reducer, há um comentário e um código dizendo que fechar e reabrir traz o overlay para a frente. Mas o ramo anterior termina antes, então esse código nunca roda. Abri dois overlays empilhados, fechei o que estava embaixo e o reabri, e a ordem no DOM não mudou.

No que eu fiz, deixei essa situação a cargo de uma opção. Ao reabrir um modal do mesmo tipo, quem chama escolhe se mantém o existente ou se o troca por props novas. Se escolher trocar, a Promise existente termina com `replaced`.

**A diferença entre os dois designs está em tratar o modal como dados ou como uma função.** Na minha abordagem, a chave de texto e as props ficam no store, então podem ser trocadas ou atualizadas depois. O overlay-kit guarda do jeito que está a função JSX que você passa, então, depois de guardada, não há como mudar o conteúdo dela de fora.

## O preço do JSX no ponto de chamada

Escrever JSX no ponto de chamada nem sempre é melhor que a abordagem com chave de texto. Ela tem três custos.

### Code splitting que não vem por padrão

Para escrever JSX no ponto de chamada, você precisa importar o componente do modal ali mesmo. Se o modal é uma tela de edição pesada e poucos usuários apertam aquele botão, esse peso vai junto no arquivo da tela de lista.

Dá para dividir com `React.lazy`. Quando testei, o módulo não era carregado antes de `open`, e ao abrir aparecia primeiro uma tela de carregamento e depois o conteúdo.

```tsx
const Heavy = React.lazy(() => import('./HeavyModal'));

overlay.open(({ isOpen, close }) => isOpen ? (
  <Suspense fallback={<Spinner />}><Heavy onClose={close} /></Suspense>
) : null);
```

A diferença está no padrão. No que eu fiz, todos os valores do arquivo de chaves são `import()`, então o código é dividido automaticamente. No overlay-kit, você precisa escrever isso em cada ponto de chamada.

### Onde chamar unmount

Se você só chama `close` e para por aí, os dados do overlay ficam na memória. Por isso o usuário precisa decidir quando chamar `unmount`. A documentação oficial também explica separadamente, para cada design system, onde ligar o `unmount`.

No MUI e no Mantine, basta ligá-lo ao callback disparado quando a animação termina e, se não houver esse callback, a recomendação é usar um timer com a mesma duração da animação. O próprio fato de a orientação ser dividida por biblioteca já é um custo desse design.

### O render na posição do Provider

Os overlays são desenhados logo ao lado do `OverlayProvider`. Ele não usa portais, então o mesmo código roda também no React Native. Em troca, os contextos fornecidos mais para dentro do que o `OverlayProvider` não são visíveis dentro dos overlays. Se um modal depende do contexto do router ou de um formulário, verifique isso primeiro.

## O alcance de "declarativo"

Comecei este post chamando essa interface de declarativa, mas `overlay.openAsync(...)` é, olhando de qualquer jeito, uma chamada de função.

A [documentação do React](https://react.dev/learn/reacting-to-input-with-state) descreve a abordagem declarativa como dizer o que você quer mostrar, em vez de ligar e desligar partes da tela diretamente, e deixar o React atualizar. Ela também usa uma analogia: o imperativo é ir dizendo cada curva para quem está dirigindo, e o declarativo é entrar em um táxi e dizer só o destino. O overlay-kit que vimos antes é igual. Quem chama escreve uma linha, mas por dentro roda um procedimento que envia um evento e faz dispatch duas vezes.

A documentação do overlay-kit chama de imperativo o código que guarda se está aberto em `useState` e o inverte nos handlers de eventos. Um [post sobre código declarativo](https://toss.tech/article/frontend-declarative-code) do blog técnico da Toss vai além e chama de declarativo o código com um nível de abstração mais alto.

Decidi restringir a palavra para significar que quem chama não escreve o código de fechamento. Quando fechar e o que manter enquanto fecha são decididos pelo lado do modal, e quem chama só escreve o que mostrar e o que recebe como resultado.

Por esse critério, o código que usa `useState` para guardar `isOpen` e o código que guarda a lista de abertos em um store global enquanto quem chama fecha os modais estão do mesmo lado. Só muda onde fica guardado; nos dois, quem chama escreve o código de fechamento.

## Para fechar

O que corrigi no código do trabalho não foi onde o estado fica guardado, e sim quem escreve o código de fechamento. Mesmo com o store global, o estado já estava fora do componente, mas o código de abrir e fechar continuava do lado de quem chama. Só depois de trocar por uma linha `await` o código de fechamento passou para dentro do modal.

O overlay-kit chegou ao mesmo lugar e depois deu mais um passo. Ele faz até o que vai ser mostrado ser escrito no ponto de chamada. A leitura fica boa, mas, em troca, o modal vira uma função e, depois de guardado, não pode ser alterado de fora. É daí também que vem o JSX novo ser ignorado ao reabrir com o mesmo id.

Por outro lado, se você trata os modais por chave de texto, eles viram dados, então dá para trocar, atualizar e dividir o código, mas quem chama só conhece um nome.

A sensação de gostar de uma interface é bem confiável. Mas vale colocar em palavras, pelo menos uma vez, a que exatamente essa sensação se refere. Espero que você tente fazer isso, pelo menos uma vez, com a biblioteca que está usando agora.

:::ref
- [repo] [desko27/react-call](https://github.com/desko27/react-call)
:::
