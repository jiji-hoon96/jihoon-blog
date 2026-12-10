---
emoji: 🛡️
title: 'Propagação de erros'
seoTitle: "Propagação de erros no React: o que o ErrorBoundary recebe"
date: '2025-11-17'
updatedAt: '2026-12-10'
categories: frontend React TanStack-Query tratamento-de-erros
description: 'Lance o mesmo erro em sete lugares e só quatro chegam ao ErrorBoundary. Para onde vão os erros de render, efeitos, queries, loader, lazy e eventos.'
keywords: "tratamento de erros no React, propagação de erros, React ErrorBoundary, o que o ErrorBoundary não captura, erro em startTransition, unhandledrejection, window onerror, React 19 onCaughtError, TanStack Query throwOnError, erro no useSuspenseQuery, react-router loader ErrorBoundary, React.lazy falha ao carregar chunk, fetch não rejeita em 404"
locale: pt-BR
translationOf: '251117'
sourceHash: c96bb88ab7f668ce378884bc667c9de8ab866c0d061fafe081c92413263f49c1
---

No React, se você lançar o mesmo `new Error('boom')` em sete lugares, só quatro chegam ao `ErrorBoundary`. Os outros três são lançados dentro do `ErrorBoundary` e, mesmo assim, passam direto por ele e saem para o escopo global do navegador. Este post explica por que essa diferença existe e quem recebe uma falha do servidor ou uma falha na troca de página.

A "propagação" do título é até onde um erro lançado sobe e quem o recebe. O lugar onde ele é lançado e o lugar onde é recebido nem sempre são o mesmo. Se você envolver cada tela num `ErrorBoundary`, parece que não sobra nenhuma brecha, mas ainda é preciso saber o que de fato chega até ali.

No widget abaixo, escolha um lugar à esquerda e um erro é lançado de verdade dentro da caixa tracejada. A caixa tracejada é um `ErrorBoundary`, e quando ele recebe um erro, o interior vira o fallback. Um erro que não é recebido não muda nada na tela, então o widget escreve embaixo para onde esse erro foi.

:::widget-error-propagation
:::

## O que o ErrorBoundary recebe

O `ErrorBoundary` só recebe erros que o React capturou dentro da árvore e repassou. Na verdade, ele é um componente de classe com dois métodos.

```js
static getDerivedStateFromError(e) { ... }
componentDidCatch(e, t) { ... }
```

`getDerivedStateFromError` cria o estado para desenhar o fallback, e `componentDidCatch` cuida de registrar o log. Bibliotecas como `react-error-boundary` também só criam essa classe uma vez e a escondem.

A documentação do React descreve assim o que o `ErrorBoundary` não recebe.

::::quote
:::translation
Manipuladores de eventos, renderização no servidor, o que o próprio `ErrorBoundary` lança, código assíncrono (por exemplo, callbacks de `setTimeout` ou `requestAnimationFrame`); há uma exceção: o Hook `useTransition` retorna a função `startTransition`, e o que é lançado dentro dessa função de transição é capturado por um Error Boundary.
:::

:::original
Event handlers, Server side rendering, Errors thrown in the error boundary itself (rather than its children), Asynchronous code (e.g. `setTimeout` or `requestAnimationFrame` callbacks); an exception is the usage of the `startTransition` function returned by the `useTransition` Hook. Errors thrown inside the transition function are caught by error boundaries
:::
::::

Os resultados do widget batem com essa frase. Durante o render, dentro de `useEffect`, dentro de `startTransition` e um import que falha no `lazy` vão para o `ErrorBoundary`. Um manipulador `onClick`, um callback de `setTimeout` e uma rejeição de Promise não tratada vão para `window`.

![Dos sete lugares onde se lança, quatro vão para o ErrorBoundary e três vão para window](1.png?w=720)

O que decide é se o React está por perto quando o código roda. O trabalho dentro de `startTransition` é executado pelo próprio React, então, se der erro, ele consegue capturar e mandar de volta para a árvore. Um callback de `setTimeout` é executado depois pelo navegador, sem relação com o React, então o React não consegue capturá-lo.

Também vale saber que não dá para criar um `ErrorBoundary` com um componente de função. Quando acontece um erro, o React sobe em direção aos pais procurando um componente que o receba, mas só para em componentes de classe; os componentes de função ele pula. Os números na figura são os que o React atribui a cada tipo de componente.

![Um erro passa por dois componentes de função e para em um ErrorBoundary de classe](2.png?w=720)

Por isso, mesmo que você coloque `getDerivedStateFromError` num componente de função, ele não é chamado. Um erro que não encontra quem o receba sobe até a raiz, e o React desmonta a tela inteira.

## Onde a checagem de tipos termina

Erros de tipo não chegam ao usuário. Eles são barrados no build, e código barrado não é publicado. A questão é até onde a checagem de tipos te protege.

```ts
async function getComments(postId: string): Promise<Comment[]> {
  const res = await fetch(`/api/posts/${postId}/comments`)
  const data = await res.json()
  return data.comments
}
```

Como o tipo de retorno diz `Promise<Comment[]>`, o código que chama essa função acredita que recebe um array. Mas o tipo de `res.json()` é `Promise<any>`. O compilador não sabe o que o servidor realmente mandou, e o tipo escrito depois é só uma promessa que ninguém conferiu.

Então, se o servidor responder 200 com `{ comments: null }`, a linha que lê `comments.length` lança um `TypeError` durante o render. O HTTP deu certo, a checagem de tipos passou, e a tela quebra mesmo assim.

**Onde a checagem de tipos termina, é preciso colocar uma checagem em tempo de execução.** Onde você coloca essa checagem decide para onde vai a mesma falha. Se estourar ao ler durante o render, vira um erro de render e vai para o `ErrorBoundary`; se a função que recebe os dados checar antes e lançar, vira uma falha daquela requisição.

## Render e useEffect

Um erro lançado dentro da árvore do React é recebido pelo `ErrorBoundary` mais próximo. Ler uma propriedade de `null` durante o render ou chamar `map` em algo que não é array sempre cai aqui.

Erros lançados dentro de `useEffect` também são recebidos, porque o React executa os efeitos diretamente. Mas um timer criado dentro de um efeito é diferente.

```tsx
useEffect(() => {
  throw new Error('boom')          // ErrorBoundary 가 받는다
}, [])

useEffect(() => {
  setTimeout(() => {
    throw new Error('boom')        // ErrorBoundary 를 지나친다
  }, 0)
}, [])
```

Os dois trechos estão dentro do mesmo `useEffect`. Mas o callback do segundo é executado depois pelo navegador, então não chega ao `ErrorBoundary`. Quem executa o código importa mais do que onde ele está escrito.

## Dados do servidor

Mesmo que o servidor falhe, o erro não é lançado sozinho. É aqui que o tratamento de falhas complica no frontend.

### fetch e erros do servidor

O `fetch` só rejeita quando a própria requisição falha, como quando a rede cai. Mesmo que o servidor responda com 404 ou 500, do ponto de vista do `fetch` ele recebeu uma resposta, então é sucesso. Por isso, se você usar só `fetch`, uma resposta 500 passa sem ninguém perceber. O `axios` lança sozinho nessas respostas, mas o `fetch` não.

Transformar uma falha do servidor em erro é algo que você mesmo tem que fazer.

```ts
const response = await fetch('/todos/' + todoId)
if (!response.ok) {
  throw new Error('Network response was not ok')
}
```

Sem essas três linhas, o que vem abaixo não faz sentido. Um erro que não foi lançado não vai para lugar nenhum.

### Cinco destinos do mesmo 500

Com o TanStack Query, um mesmo 500 se divide em cinco lugares dependendo de como você chamou o hook. O que segue vale quando você não mexeu nas opções.

`useQuery` não lança o erro. A falha fica em `query.error` e o componente renderiza normalmente. O `ErrorBoundary` de fora não sabe que houve uma falha.

`useSuspenseQuery` lança, mas só quando o cache não tem dados para mostrar. A checagem é uma linha.

```js
const defaultThrowOnError = (_error, query) => query.state.data === void 0;
```

Um usuário que entra pela primeira vez tem o cache vazio, então, se falhar, vê o fallback. Já se um usuário que estava vendo a tela vai para outra aba, volta e a nova busca falha, há dados antigos no cache, então nada é lançado. A tela continua mostrando os valores antigos, sem nenhum sinal de falha. Como a tela não quebra, em geral é um comportamento bom, mas vale escolher sabendo que o usuário não fica sabendo da falha.

As duas funções que uma mutation retorna não vão para o `ErrorBoundary`. `mutate` não lança o erro mesmo quando falha; a falha fica em `mutation.error`.

```js
observer.mutate(args[0], args[1]).catch(noop);
```

`mutateAsync` devolve a falha para onde você fez `await`, então é preciso recebê-la ali com `catch`. Ela não é lançada durante o render, então essa também não tem nada a ver com o `ErrorBoundary`.

Em `useQuery` e `useMutation`, se você ativar a opção `throwOnError`, eles lançam durante o render quando falham, e aí vai para o `ErrorBoundary`. `useSuspenseQuery` ignora essa opção mesmo que você a passe e usa a checagem acima.

![Um único 500 do servidor passa por useQuery, useSuspenseQuery, um hook com throwOnError ativado, mutate e mutateAsync e se divide em cinco lugares, dos quais só dois vão para o ErrorBoundary](3.png?w=720)

Resumindo, o mesmo 500 vai para `query.error`, para `mutation.error`, para o `catch` de onde foi chamado e para dois casos de `ErrorBoundary`. Só vai para o `ErrorBoundary` quando `useSuspenseQuery` falha sem cache e quando `throwOnError` está ativado. **Mais do que o tipo de falha, é o jeito como você chamou o hook que decide para onde ela vai.**

## Troca de página

As falhas ao mudar de tela se dividem conforme acontecem fora ou dentro da árvore do React.

### loader fora da árvore

O `loader` do React Router é uma função que roda antes de a tela ser desenhada. Não é um componente React, então, por mais que você envolva com `react-error-boundary`, não consegue receber a falha do loader.

Em vez disso, o router tem seu próprio `ErrorBoundary` à parte. Se você colocar um `ErrorBoundary` numa rota, quando algo falha o router escolhe o mais próximo da rota que falhou e o desenha. Coloque mais um numa rota mais abaixo e a área onde o fallback é desenhado fica menor na mesma medida.

O `ErrorBoundary` de rota não recebe o erro por props; ele o tira com `useRouteError()`. Se é um erro que traz um código de status do servidor, você confere com `isRouteErrorResponse(error)`.

### Falha do lazy dentro da árvore

Quando o código é baixado depois, como em `lazy(() => import('./Tab'))`, é o contrário. Se `import()` falha, o React recebe e repassa para o `ErrorBoundary` mais próximo. O quarto botão do widget é esse caso.

Uma das causas é o deploy. Um novo deploy apaga os arquivos de código antigos, mas uma tela aberta antes do deploy ainda guarda os endereços dos arquivos antigos. Se ela pedir esse código nesse estado, `import()` falha.

E, depois que o `lazy` falha uma vez, ele guarda o resultado e, daí em diante, não baixa de novo, só lança o mesmo erro.

```js
throw payload._result;
```

Por isso, mesmo que você resete o `ErrorBoundary` e desenhe de novo, o mesmo erro volta. O único jeito de desfazer essa falha é recarregar a página.

É a mesma troca de página, mas a falha do loader é recebida pelo router e a falha do `lazy` é recebida pelo React. Se você colocar um `ErrorBoundary` sem distinguir os dois, um deles fica sem lugar para ser recebido.

## Handlers globais

Os três que o `ErrorBoundary` não recebe vão para os eventos globais do navegador. Erros lançados em manipuladores de eventos e callbacks de `setTimeout` vão para `window`, no evento `error`, e rejeições de Promise não tratadas vão para o evento `unhandledrejection`. É aqui também que a maioria das ferramentas de monitoramento coleta os erros do navegador.

O React 19 adicionou ao `createRoot` três opções para receber erros.

| Opção | Quando é chamada |
|---|---|
| `onCaughtError` | Quando um `ErrorBoundary` capturou o erro |
| `onUncaughtError` | Quando nenhum `ErrorBoundary` capturou o erro |
| `onRecoverableError` | Quando o React se recuperou sozinho |

**Um handler global receber o erro não restaura a tela.** Mesmo que um erro lançado no `onClick` seja recebido por `window` e enviado a uma ferramenta de monitoramento, para o usuário o botão simplesmente parece não ter funcionado.

## Fechando

O `ErrorBoundary` só recebe erros de código que o React executa. Manipuladores de eventos e timers ficam fora disso, uma falha do servidor só vira erro se você mesmo a lançar e, mesmo depois de lançada, quem a recebe depende de como você chamou o hook. A falha do loader é recebida pelo router e a do `lazy` pelo React, e um erro que ninguém recebe vai para os handlers globais, mas a tela fica como está.

Então, antes de colocar um `ErrorBoundary`, seria bom anotar os lugares da tela que podem falhar e marcar para onde cada um vai. Os lugares que você não consegue marcar são as brechas.

Como dividir o `ErrorBoundary` para cada lugar que recebe é assunto de [Onde colocar o ErrorBoundary](/251203), e os casos em que o botão de tentar de novo do fallback não funciona estão em [Por que o botão de tentar de novo não funciona](/251128).

:::ref
- [docs] [React, Error Boundary no Component](https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary)
- [docs] [React, callbacks de erro do createRoot](https://react.dev/reference/react-dom/client/createRoot)
- [docs] [React, lazy](https://react.dev/reference/react/lazy)
- [docs] [React Router, Error Boundaries](https://reactrouter.com/how-to/error-boundary)
- [docs] [TanStack Query, Query Functions](https://tanstack.com/query/latest/docs/framework/react/guides/query-functions)
- [docs] [MDN, unhandledrejection](https://developer.mozilla.org/en-US/docs/Web/API/Window/unhandledrejection_event)
- [docs] [MDN, fetch](https://developer.mozilla.org/en-US/docs/Web/API/Window/fetch)
- [docs] [axios, Error handling](https://axios.rest/pages/advanced/error-handling)
- [repo] [bvaughn/react-error-boundary](https://github.com/bvaughn/react-error-boundary)
:::
