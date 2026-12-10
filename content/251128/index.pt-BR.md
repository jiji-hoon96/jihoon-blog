---
emoji: 🔁
title: "Por que o botão de tentar de novo não funciona"
seoTitle: "Por que o retry do ErrorBoundary não funciona: 3 causas"
date: '2025-11-28'
updatedAt: '2026-12-10'
categories: frontend React TanStack-Query tratamento-de-erros
description: "Três casos em que tentar de novo num ErrorBoundary traz o mesmo fallback: erro de query no cache, erro de render por dados e falha de chunk do React.lazy."
keywords: "ErrorBoundary não tenta de novo, QueryErrorResetBoundary, retryOnMount, resetErrorBoundary, onReset, React.lazy falha ao carregar chunk, erro no useSuspenseQuery, react-error-boundary"
locale: pt-BR
translationOf: '251128'
sourceHash: bde1894c94f92124ac87dd31fcc90261fa4e8975bf0543067ba7d2177a3812ff
---

Você coloca um botão de tentar de novo no fallback do `react-error-boundary` e, às vezes, ao clicar, a mesma tela aparece outra vez. Isso acontece porque o `ErrorBoundary` só volta o próprio estado ao início, e o estado que causou a falha continua do lado que lançou o erro. Este post reúne os três casos em que isso acontece e como resolver cada um.

O exemplo é uma tela que usa TanStack Query e `react-error-boundary` juntos. Em cada um dos três casos, o estado da falha fica num lugar diferente: o cache de queries, o valor que o servidor mandou e o `React.lazy`.

## Erro de query que fica no cache

O primeiro é quando uma query falha e vai para o `ErrorBoundary`. O botão de tentar de novo chama `resetErrorBoundary()`, e essa função volta o `ErrorBoundary` ao estado "sem erro" e desenha de novo os componentes de dentro. O hook de query desenhado de novo lê o cache, e essa query continua no cache como erro. Então o hook não faz uma nova requisição: lança o mesmo erro na hora, e a tela volta a ser o fallback.

Ele não faz uma nova requisição porque o TanStack Query bloqueia isso.

```js
if (options.suspense || throwOnError) {
  if (!errorResetBoundary.isReset()) options.retryOnMount = false;
}
```

Uma query que lança erros, como `useSuspenseQuery`, não envia a requisição de novo ao ser desenhada outra vez se não houver um sinal de reset. `useQuery`, que não lança erros, não entra nesse caso. Além disso, esse problema acontece com queries que falharam no primeiro carregamento. Uma query que já tinha dados faz uma nova requisição ao ser desenhada de novo.

Um código que esqueceu o `onReset` às vezes funciona se você clicar bem depois. Enquanto o fallback está na tela, nenhum componente usa aquela query, então, pelos [padrões do TanStack Query](https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults), ela é removida do cache depois de 5 minutos. Se a reprodução está irregular, pode ser por isso.

![Comparação do fluxo em que, sem conectar o onReset, tentar de novo volta ao mesmo fallback, e em que, conectado, segue até uma nova requisição](1.png?w=720)

Quem manda o sinal de reset é o `QueryErrorResetBoundary`, com o seu `reset`. Chamar `reset` liga uma marca que diz "desta vez pode requisitar de novo", e o hook de query desenhado de novo envia a requisição outra vez em vez de lançar o erro do cache. Depois, o hook de query desliga a marca de novo, então a nova tentativa acontece só naquela vez em que o botão foi clicado.

Por isso, basta conectar esse `reset` ao `ErrorBoundary`, no seu `onReset`. `onReset` é a função que o `ErrorBoundary` chama logo antes de desenhar de novo o seu interior quando o botão de tentar de novo é clicado. A documentação do TanStack Query também mostra como exemplo um código conectado assim.

```tsx
export function QueryAsyncBoundary({ children, pendingFallback }: Props) {
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <ErrorBoundary
          onReset={reset}
          fallbackRender={({ error, resetErrorBoundary }) => (
            <ErrorFallback error={error} onRetry={resetErrorBoundary} />
          )}
        >
          <Suspense fallback={pendingFallback}>{children}</Suspense>
        </ErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  )
}
```

Se em vez de envolver com `QueryErrorResetBoundary` você usar `useQueryErrorResetBoundary()` para pegar o `reset`, a nova tentativa também funciona. Mas aí, como o [guia de Suspense](https://tanstack.com/query/latest/docs/framework/react/guides/suspense) explica, o reset vale para o app inteiro.

## Erro de render de uma query bem-sucedida

O segundo é quando o servidor responde 200 com um valor num formato diferente do esperado, e o render que lê esse valor lança um `TypeError`. Mesmo com o `onReset` conectado, tentar de novo não funciona.

O que o `reset` resolve é uma query em estado de erro. Mas essa query deu certo. O cache guarda o valor do servidor como dado normal, e quem lançou o erro foi o render que leu esse valor.

Então o `reset` não tem o que resolver, e o componente desenhado de novo lê o mesmo valor do cache e lança de novo na mesma linha. Mesmo que o tempo passe e o cache seja limpo, enquanto o servidor mandar o mesmo valor o resultado é o mesmo.

O lugar para corrigir é o `queryFn`.

```ts
queryFn: async () => {
  const res = await fetch(`/api/posts/${postId}/comments`)
  const data = await res.json()
  if (!Array.isArray(data.comments)) {
    throw new TypeError('comments 가 배열이 아니다')
  }
  return data.comments
},
```

O tipo de `res.json()` é `Promise<any>`, então você mesmo precisa conferir se o valor do servidor tem o formato certo. Se colocar essa checagem no `queryFn`, a mesma falha vira um erro da query. Aí ela fica no cache como erro, o `reset` a resolve e a nova tentativa faz a requisição de novo.

Se você adiar a checagem do valor porque o `ErrorBoundary` vai recebê-lo, surge um fallback que até recebe, mas não pode ser desfeito.

## lazy que só o reload resolve

O terceiro é quando o `React.lazy` falha ao baixar um arquivo de código. Desta vez quem guarda o estado da falha é o próprio `lazy`, então nem o `reset` nem o `queryFn` têm a ver com isso.

Depois que o `lazy` falha uma vez, ele guarda o resultado e, daí em diante, não baixa de novo, só lança o mesmo erro.

```js
throw payload._result;
```

`lazy()` roda só uma vez no topo do arquivo, então essa memória dura até a página ser fechada. Por isso, mesmo que você resete o `ErrorBoundary` e desenhe de novo, o mesmo erro volta.

Em builds que baixam os arquivos de código com o `import()` do navegador, como o Vite, criar um `lazy` novo e chamar `import()` de novo muitas vezes não adianta. O navegador também guarda o endereço do módulo que falhou e não baixa o mesmo endereço outra vez. Houve uma [mudança na especificação HTML](https://github.com/whatwg/html/pull/10327) para alterar esse comportamento, mas, na verificação de outubro de 2026, o Chrome ainda não a tinha adotado. O webpack faz uma nova requisição do arquivo que falhou, então não tem esse problema.

Mesmo quando o navegador passar a baixar de novo, nem tudo se resolve. Uma falha ao carregar um chunk pode acontecer porque a rede caiu, mas, como a [documentação do Vite](https://vite.dev/guide/build#load-error-handling) explica, também porque um novo deploy apagou os arquivos antigos. Um arquivo apagado continua sem existir mesmo que você o peça de novo. Por isso essa falha se resolve recarregando a página.

Pela tela não dá para saber qual das duas foi a causa, então é melhor o texto do fallback sugerir recarregar do que afirmar que "saiu uma nova versão".

## Fechando

Se o botão de tentar de novo não funciona, antes de olhar o botão ou o `ErrorBoundary`, veja o que lançou o erro e onde esse estado ficou. Um erro de query que fica no cache se resolve conectando `reset` ao `onReset`, um erro de render ao ler um valor do servidor se resolve transformando-o antes num erro da query no `queryFn`, e uma falha do `lazy` se resolve recarregando.

Onde colocar o `ErrorBoundary` na tela e quantos, e quais falhas nem deveriam ter botão de tentar de novo, é assunto de [Onde colocar o ErrorBoundary](/251203).

:::ref
- [docs] [TanStack Query, QueryErrorResetBoundary](https://tanstack.com/query/latest/docs/framework/react/reference/QueryErrorResetBoundary)
- [repo] [bvaughn/react-error-boundary](https://github.com/bvaughn/react-error-boundary)
:::
