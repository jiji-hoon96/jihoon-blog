---
emoji: 🧱
title: 'Onde colocar o ErrorBoundary'
seoTitle: "Onde colocar o ErrorBoundary: rota, tela e região"
date: '2025-12-03'
updatedAt: '2026-12-10'
categories: frontend React TanStack-Query tratamento-de-erros
description: "Quantos ErrorBoundary usar e onde com React Router e TanStack Query: camadas pelo que deve ficar na tela, um fallback comum e regras de nova tentativa."
keywords: "onde colocar ErrorBoundary no React, ErrorBoundary em rotas aninhadas, design de ErrorBoundary, fallbackRender, useRouteError, revalidate, tratamento de erros com useSuspenseQuery, condição de retry no TanStack Query"
locale: pt-BR
translationOf: '251203'
sourceHash: 08d958cc3aeddda447236522a832086452cc2ddf1c4726d0d0190819e9f1f786
---

Ao montar telas com React Router e TanStack Query, você precisa decidir se vai receber uma falha no `ErrorBoundary` da rota, com `react-error-boundary` ou com o `useQuery` e o seu `isError`. Este post reúne os critérios para decidir onde colocar o `ErrorBoundary` e quantos, e como alinhar o fallback e a nova tentativa em cada lugar.

Começando pela conclusão, o número de `ErrorBoundary` é decidido por duas coisas: o que deve ficar na tela quando aquilo falha e o que lança o erro.

## Quanto da tela deve ficar

Ao pensar onde colocar um `ErrorBoundary`, a gente costuma pensar em qual componente envolver. Mas sempre há vários componentes que dá para envolver, e qualquer um que você escolha, o código roda. Por isso essa pergunta não leva a uma resposta.

Em vez disso, pergunte "se isto falhar, o que deve ficar na tela?". Na falha, a parte que o `ErrorBoundary` envolve é trocada inteira pelo fallback. Tudo o que está envolvido some, então a posição do `ErrorBoundary` é decidida pelo trecho que pode sumir.

A resposta muda de lugar para lugar. Se faltam os dados que formam o esqueleto de uma tela, essa tela não faz sentido. Por outro lado, se uma lista lateral falha e você cobre a tela inteira, o usuário perde o resto que ele conseguiria ver sem problema. Se uma ação difícil de desfazer falha, é preciso avisar ali mesmo onde o botão foi clicado.

Por isso os lugares que recebem são divididos em quatro níveis.

| Camada | O que recebe | Como se recupera |
|---|---|---|
| Rota | O que o loader lançou e o que ninguém recebeu mais abaixo | `revalidate()` |
| Tela | O que foi lançado durante o render | `resetErrorBoundary()` |
| Região | O que foi lançado dentro daquela região | `resetErrorBoundary()` |
| Dentro do componente | Falhas de `useQuery` e de mutations | `refetch()`, toast |

![ErrorBoundary de rota, tela e região dispostos em camadas, com cada falha recebida por uma camada diferente](1.png?w=720)

Só a camada de rota é um `ErrorBoundary` fornecido pelo router. Tela e região são o mesmo `react-error-boundary` colocado em lugares diferentes, e dentro do componente quer dizer que o próprio componente desenha a tela de falha, sem `ErrorBoundary`.

## Por que as três camadas são necessárias

Se você usa `react-error-boundary`, parece que dá para apagar o `ErrorBoundary` da rota. Os nomes são iguais, então parece que fazem a mesma coisa. Mas apagar qualquer uma entre rota, tela e região causa problema.

### Falhas do loader

`react-error-boundary` só recebe erros lançados dentro da árvore do React. O loader é uma função que roda fora da árvore antes de a tela ser desenhada, então, por mais que você envolva, ele não recebe a falha do loader. Para onde um erro vai conforme o lugar onde é lançado está organizado em [Propagação de erros](/251117).

Por isso, se pelo menos uma rota usa loader, você não pode apagar o `ErrorBoundary` de rota. Se apagar, essa falha fica sem lugar para ser recebida.

### O cache de queries

Ao contrário, só o `ErrorBoundary` de rota também não basta. A nova tentativa do `ErrorBoundary` de rota é `revalidate()`, e essa função só roda o loader de novo; não mexe no cache de queries.

Se `useSuspenseQuery` falhar numa tela sem loader, esse erro também acaba sendo recebido pelo `ErrorBoundary` de rota. Mas, ao clicar em tentar de novo, não há loader para rodar de novo, e o erro que ficou no cache continua lá. **Receber e recuperar precisam ser cuidados separadamente.** Se você não olhar os dois juntos, surge um fallback que recebe o erro mas do qual ninguém consegue se recuperar.

### Um ErrorBoundary mais abaixo

O terceiro é o problema de perder demais. O router sobe a partir da rota que falhou, escolhe a primeira rota que tem `ErrorBoundary` e, se não houver nenhuma, usa o da raiz.

Se a raiz recebe, a tela inteira some. Só uma região interna falhou, mas o cabeçalho e o menu somem junto. Se você colocar um `ErrorBoundary` na rota filha, o fallback é desenhado só no lugar dessa rota filha.

Então colocar mais um `ErrorBoundary` embaixo não é receber a mesma falha duas vezes. É decidir até onde apagar.

## ErrorBoundary de região e useQuery

Depois de dividir as camadas, resta uma última decisão: se uma região sem a qual a tela se sustenta vai ser recebida com um `ErrorBoundary` ou dentro daquele componente. De qualquer jeito você perde só aquela região e preserva o resto. A diferença é o que é desenhado no lugar dela.

Receber com um `ErrorBoundary` reduz o código. Se você usa `useSuspenseQuery` dentro, o carregamento fica com o `Suspense` de fora e a falha com o `ErrorBoundary` de fora, então o componente só precisa desenhar quando há dados. O `QueryAsyncBoundary` abaixo é um componente que junta num só o `Suspense`, o `ErrorBoundary` e o `QueryErrorResetBoundary` do TanStack Query, que a nova tentativa exige.

```tsx
<section>
  <h2>댓글</h2>
  <QueryAsyncBoundary pendingFallback={<p>불러오는 중</p>}>
    <CommentList postId={postId} />
  </QueryAsyncBoundary>
</section>
```

Em troca, se falhar, a região inteira vira o fallback. Num lugar como uma lista, onde não há nada a preservar se ela sumir inteira, não há problema.

Receber dentro do componente é o contrário. Você usa `useQuery` e desenha você mesmo os quatro estados: carregando, falha, resultado vazio e resultado. Há mais ramificações, mas dá para colocar textos e botões adequados àquele lugar. Se você quer um botãozinho de tentar de novo só na linha que falhou, é por aqui.

**Se a região pode sumir inteira, receba com um `ErrorBoundary`; se precisa de texto ou comportamento ajustado àquele lugar, receba com `useQuery`.** Se decidir receber com `useQuery`, precisa tratar os quatro estados.

```tsx
const { data, isPending, isError, refetch, isRefetching } = useQuery(commentsOptions(postId))

if (isPending) return <p>불러오는 중</p>

if (isError) {
  return (
    <div role="alert">
      <p>댓글을 불러오지 못했어요</p>
      <button onClick={() => refetch()} disabled={isRefetching}>재시도</button>
    </div>
  )
}

if (data.length === 0) return <p>아직 댓글이 없어요</p>
```

Se você esquecer o `isError`, uma falha parece um resultado vazio. O `data` de uma query que falhou é `undefined`, e uma checagem como `data == null || data.length === 0` não distingue `undefined` de um array vazio. O servidor está devolvendo 500 e a tela mostra "Ainda não há comentários".

## O mesmo fallback em cada camada

Se você dividir em quatro camadas, o usuário também pode ver quatro telas de falha diferentes. Por isso, faz-se um único componente de fallback compartilhado por todas as camadas. O `ErrorBoundary` de rota e o `react-error-boundary` passam o erro de jeitos diferentes, então é preciso igualar essa diferença.

O `ErrorBoundary` de rota não recebe o erro como argumento: ele o lê diretamente com `useRouteError()`. A função de nova tentativa ele também busca sozinho.

```tsx
export function RootErrorBoundary() {
  const error = useRouteError()
  const { revalidate, state } = useRevalidator()

  return <ErrorFallback error={error} onRetry={revalidate} retrying={state === 'loading'} />
}
```

O `react-error-boundary`, ao contrário, guarda ele mesmo o erro e a função de nova tentativa, então precisa passá-los ao fallback. Há três jeitos de passar.

- **`fallback`**: Desenha um elemento pronto do jeito que está. Não passa nem o erro nem a função de nova tentativa, então serve para mostrar só um texto fixo
- **`FallbackComponent`**: Passa `error` e `resetErrorBoundary` a um componente como props. Os nomes das props são fixos, então quem recebe precisa usar esses nomes
- **`fallbackRender`**: Recebe uma função e desenha na hora. Dá para trocar os nomes ao passar

Eu escolhi `fallbackRender`, porque ali mesmo consigo passar o `resetErrorBoundary` com o nome `onRetry`.

```tsx
<ErrorBoundary
  onReset={reset}
  fallbackRender={({ error, resetErrorBoundary }) => (
    <ErrorFallback error={error} onRetry={resetErrorBoundary} />
  )}
>
```

Assim o `ErrorFallback` vira um componente que só conhece `error` e `onRetry`. A camada de rota, cuja nova tentativa é `revalidate`, e as camadas de tela e região, cuja nova tentativa é `resetErrorBoundary`, usam o mesmo fallback, então, mesmo com quatro camadas, o usuário vê uma única tela de falha.

O `reset` do código é uma função que o `QueryErrorResetBoundary` passa para baixo. Se você não o conectar ao `onReset`, a query não faz nova requisição mesmo quando se clica em tentar de novo.

## Falhas sem nova tentativa

Colocar um botão de tentar de novo não resolve todas as falhas. Isso porque o `ErrorBoundary` só volta o próprio estado, e o estado da falha fica do lado que lançou o erro. Um erro de query só se resolve conectando o `reset`, um erro de render ao ler um valor do servidor só se resolve checando antes no `queryFn`, e uma falha ao carregar um chunk do `React.lazy` só se resolve recarregando. Os três casos estão organizados à parte em [Por que o botão de tentar de novo não funciona](/251128).

Mostrar um botão de tentar de novo para uma falha que não vai se resolver é pedir ao usuário uma ação inútil. Clicar em tentar de novo num 404 traz o mesmo 404, e o mesmo vale para um 403 recebido por falta de permissão.

Por isso, dentro do fallback compartilhado, as falhas são separadas uma vez.

```tsx
function describe(error: unknown) {
  if (isChunkLoadError(error)) {
    return { title: '페이지를 새로 고쳐 주세요', description: '새로 고침하면 이어서 볼 수 있어요.', action: 'reload' }
  }

  const status = isHttpError(error) ? error.status : isRouteErrorResponse(error) ? error.status : undefined

  if (status === 404) {
    return { title: '찾을 수 없어요', description: '주소가 바뀌었거나 삭제된 항목이에요.', action: null }
  }
  if (status !== undefined && status >= 400 && status < 500) {
    return { title: '요청을 처리할 수 없어요', description: '입력한 내용을 다시 확인해 주세요.', action: null }
  }
  return { title: '불러오지 못했어요', description: '잠시 후 다시 시도해 주세요.', action: 'retry' }
}
```

Como a camada de rota e as outras compartilham o fallback, essa função recebe tanto os erros lançados pelo router quanto os erros HTTP que você mesmo cria. Os dois leem o código de status de jeitos diferentes, então o `isRouteErrorResponse` também é usado.

Não é preciso fazer as ramificações grandes desde o início. Basta separar as falhas em que clicar de novo pode mudar o resultado daquelas em que não pode.

## Condições de nova tentativa

O `ErrorBoundary` só vê uma falha depois que todas as novas tentativas automáticas do TanStack Query terminam. Por isso, quantas vezes e quais falhas tentar de novo também entram no design do `ErrorBoundary`.

Os padrões são diferentes para queries e mutations. Queries tentam de novo três vezes no navegador, e mutations não tentam de novo. Não ter nova tentativa em ações difíceis de desfazer é um padrão seguro. Mas, se mandar a mesma requisição duas vezes dá o mesmo resultado, mandar mais uma vez é melhor para o usuário.

Por isso se escreve a mesma condição para queries e mutations.

```ts
const MAX_RETRY = 2

export function retryOnServerError(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_RETRY) return false
  return !isHttpError(error) || error.status >= 500
}
```

`failureCount` é 0 na primeira falha, então, com `MAX_RETRY` em 2, ele manda três vezes, contando a primeira requisição, e para.

Essa condição não tenta de novo os 4xx. A própria requisição estava errada, então, não importa quantas vezes você mande, volta a mesma resposta. Além disso, a espera entre tentativas cresce para 1 segundo e depois 2, então só com duas novas tentativas já se passam 3 segundos. Tentar de novo também os 4xx é mostrar ao usuário, 3 segundos atrasado, uma falha que não tem conserto.

Erros de render e falhas de chunk não têm essa espera. Nenhuma requisição é enviada de novo, então o `ErrorBoundary` os recebe no instante em que são lançados. Por isso o mesmo fallback aparece depois de 3 segundos para algumas falhas e na hora para outras.

Antes de ativar a nova tentativa, confira se não há problema em mandar aquela requisição duas vezes. Se o servidor não garante isso, a nova tentativa acaba criando bugs.

## Fechando

A posição de um `ErrorBoundary` é decidida pelo trecho que pode sumir quando algo falha. As três camadas, rota, tela e região, recebem falhas diferentes e se recuperam de jeitos diferentes, então tirar qualquer uma deixa uma brecha. Uma região que pode sumir inteira é recebida com um `ErrorBoundary`, e uma que precisa do texto do seu lugar, com `useQuery`. Se você alinhar o nome da função de nova tentativa com `fallbackRender`, mesmo com camadas diferentes o fallback é um só, e dentro desse fallback você mostra o botão de tentar de novo só para as falhas que se resolvem clicando de novo.

Num produto com só uma ou duas telas, um `ErrorBoundary` e um toast podem bastar. Quem decide o número de camadas é o produto. Mas, quantas você tiver, as falhas do loader não vão para o `ErrorBoundary` da árvore, e a nova tentativa só funciona se resolver o estado do lado que lançou. Dá para reduzir as camadas, mas essas duas coisas continuam.

:::ref
- [docs] [TanStack Query, QueryErrorResetBoundary](https://tanstack.com/query/latest/docs/framework/react/reference/QueryErrorResetBoundary)
- [docs] [TanStack Query, Suspense](https://tanstack.com/query/latest/docs/framework/react/guides/suspense)
- [docs] [React Router, Error Boundaries](https://reactrouter.com/how-to/error-boundary)
- [repo] [bvaughn/react-error-boundary](https://github.com/bvaughn/react-error-boundary)
- [article] [TkDodo, React Query Error Handling](https://tkdodo.eu/blog/react-query-error-handling)
- [article] [TkDodo, Mastering Mutations in React Query](https://tkdodo.eu/blog/mastering-mutations-in-react-query)
:::
