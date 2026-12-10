---
emoji: 🧮
title: "Como as queryKey são comparadas"
seoTitle: "queryKey no TanStack Query: hashKey e a ordem das chaves"
date: "2025-12-30"
updatedAt: '2026-12-10'
categories: frontend React TanStack-Query queryKey
description: "O TanStack Query converte a queryKey em texto com hashKey: ignora a ordem das chaves de um objeto, mantém a de um array e altera undefined ou Map."
keywords: "comparação de queryKey, hashKey, queryHash, chave de cache do TanStack Query, ordem da queryKey no React Query, queryKeyHashFn, JSON.stringify chaves ordenadas, QueryCache"
locale: pt-BR
translationOf: '251230'
sourceHash: 1f9f2ec4ca3732d035233c3ab005dce0ec035b6341cdc1ed1a7dea3a2e250636
---

O TanStack Query não compara os arrays de queryKey do jeito que estão. Ele converte a queryKey em uma string com uma função chamada `hashKey` e procura no cache usando essa string. Este artigo explica como essa conversão acontece e, por consequência, quais chaves são tratadas como a mesma chave.

Indo direto ao ponto: a ordem das chaves de um objeto não afeta o cache, mas a ordem dos elementos de um array afeta. E valores que o JSON não consegue representar, como `undefined` ou `Map`, viram outros valores sem nenhum erro, então chaves diferentes podem acabar sendo a mesma chave.

A queryKey é o que o TanStack Query usa para gerenciar o cache. Em `['user', userId]`, quando `userId` muda, a chave muda, e como ela não está no cache, os dados são buscados de novo. Mas um array novo é criado a cada render, então por que os dados não são buscados de novo toda vez? Essa é a pergunta deste artigo.

## Por que vira uma string

O cache do TanStack Query é um único `Map` mantido em memória. Na [implementação da v5](https://github.com/TanStack/query/blob/%40tanstack%2Fquery-core%405.104.1/packages/query-core/src/queryCache.ts) ele é um `Map<string, Query>`: a chave é `queryHash`, a queryKey convertida em string, e o valor é um objeto `Query` com os dados e o estado daquela query.

Quando `useQuery` é chamado, ele converte a queryKey em string e procura no `Map`. Se encontrar, usa esse `Query`; se não, cria um novo e o coloca lá.

O array não é usado diretamente como chave do `Map` porque um `Map` compara as chaves por referência. Mesmo com o mesmo conteúdo, dois arrays criados separadamente são chaves diferentes.

```js
const m = new Map();
m.set(['user', 1], 'alice');
m.get(['user', 1]); // undefined. 새로 만든 배열은 다른 참조다
```

Em um componente React, `useQuery({ queryKey: ['user', userId] })` cria um array novo a cada render. Se o array fosse usado diretamente como chave, um componente que olha para os mesmos dados não encontraria o cache em nenhum render.

Por isso o TanStack Query monta uma string só a partir do conteúdo da queryKey e usa essa string como chave. Mesmo conteúdo, mesma string, então é a mesma chave.

## A ordenação das chaves no hashKey

A função que monta a string é [`hashKey`](https://github.com/TanStack/query/blob/%40tanstack%2Fquery-core%405.104.1/packages/query-core/src/utils.ts#L284-L295).

```typescript
export function hashKey(queryKey: QueryKey | MutationKey): string {
  return JSON.stringify(queryKey, (_, val) =>
    isPlainObject(val)
      ? Object.keys(val)
          .sort()
          .reduce((result, key) => {
            result[key] = val[key]
            return result
          }, {} as any)
      : val,
  )
}
```

Ela monta a string com `JSON.stringify`, mas sempre que encontra um objeto, ordena as chaves antes de convertê-lo em string.

Ela ordena porque `JSON.stringify` escreve as chaves na ordem em que foram adicionadas. Sem ordenar, `{ a: 1, b: 2 }` e `{ b: 2, a: 1 }` virariam strings diferentes, e os mesmos dados seriam pedidos duas vezes. Com as chaves ordenadas, sai a mesma string não importa em que ordem você as escreveu.

Arrays não são ordenados. Em um array a ordem tem significado, então ordená-lo faria perder informação. A ordem das chaves de um objeto é obra do acaso; a ordem de um array é decidida por quem o escreve.

```tsx
useQuery({ queryKey: ['todos', { status: 'done', page: 1 }], queryFn });
useQuery({ queryKey: ['todos', { page: 1, status: 'done' }], queryFn });
// 키 순서만 다른 객체다. 두 쿼리는 같은 캐시를 쓴다

useQuery({ queryKey: ['todos', status, page], queryFn });
useQuery({ queryKey: ['todos', page, status], queryFn });
// 배열 순서가 다르다. 두 쿼리는 다른 캐시다
```

O mantenedor TkDodo recomenda em [Effective React Query Keys](https://tkdodo.eu/blog/effective-react-query-keys) escrever a queryKey do mais amplo para o mais específico, e isso também é porque a ordem do array tem significado. Escrevendo assim, as chaves que começam igual podem ser invalidadas de uma vez com um único `['todos']`. Essa comparação aparece mais adiante em "Como os filtros comparam as chaves".

Só as chaves de objetos simples como `{ foo: 1 }` são ordenadas. Instâncias criadas com `class User { ... }` não são ordenadas, então, se os campos foram adicionados em outra ordem, pode sair uma string diferente mesmo com os valores iguais.

## Valores que a serialização muda

Um `undefined` dentro de um objeto some quando é convertido em string. Por isso `{ a: 1, b: undefined }` e `{ a: 1 }` são a mesma chave. (Uma vez, sem saber disso, cometi o erro de pensar "coloquei undefined explicitamente, então tem que ser outro cache!".)

Um `undefined` dentro de um array não some: vira `null`. Por isso `['user', undefined]` e `['user', null]` são a mesma chave, e uma chave diferente de `['user']`. É o que acontece com `['user', userId]` enquanto `userId` ainda não existe. Mesmo que você bloqueie a requisição com `enabled: false`, uma entrada chamada `["user",null]` é criada no cache.

Não é só `undefined`. Como `hashKey` usa `JSON.stringify`, a maioria dos valores que o JSON não consegue representar vira outro valor sem nenhum erro. Os comentários abaixo são a saída de rodar o código de verdade.

```js
import { hashKey, QueryClient } from '@tanstack/query-core'

console.log(hashKey(['user', undefined])) // ["user",null]
console.log(hashKey(['user', null])) // ["user",null]
console.log(hashKey(['user'])) // ["user"]
console.log(hashKey(['f', { cb: () => 1 }])) // ["f",{}]
console.log(hashKey(['m', new Map([['a', 1]])])) // ["m",{}]
console.log(hashKey(['d', new Date('2025-12-30T00:00:00Z')])) // ["d","2025-12-30T00:00:00.000Z"]

const queryClient = new QueryClient()
queryClient.setQueryData(['m', new Map([['a', 1]])], 'mapA')
console.log(queryClient.getQueryData(['m', new Map([['b', 2]])])) // mapA
```

Resumindo também outros valores:

| Valor colocado na chave | No que ele vira | O que é tratado como a mesma chave |
|---|---|---|
| `undefined`, `NaN`, `Infinity`, funções dentro de um array | `null` | Uma chave com `null` naquela posição |
| `undefined`, funções dentro de um objeto | A propriedade some | Uma chave sem essa propriedade |
| `Map`, `Set` | `{}` | Todo `Map`, `Set` e objeto vazio, independentemente do conteúdo |
| `Date` | String ISO | Um `Date` com o mesmo horário |
| `BigInt` | Lança um erro | Nenhum |
| Um objeto que referencia a si mesmo | Lança um erro | Nenhum |

Os mais perigosos são `Map` e `Set`. No código acima, os dados guardados com `new Map([['a', 1]])` foram lidos com `new Map([['b', 2]])`. Como nenhum erro aparece, não há pista para perceber mesmo quando a tela está mostrando outros dados.

`Date` é relativamente seguro, porque o mesmo horário gera a mesma string. Uma vez coloquei um `Date` do jeito que estava e passei um bom tempo me perguntando "por que o cache atualiza se é o mesmo momento?". Parecia o mesmo momento, mas na verdade o horário era diferente. Se você cria `new Date()` durante o render, cada render coloca um horário diferente em milissegundos, e cada um vira uma chave nova.

Por isso é mais seguro colocar na queryKey só strings, números, booleanos, `null`, e arrays e objetos simples feitos com eles.

## queryKeyHashFn

Com a opção `queryKeyHashFn`, você pode montar a string com sua própria função em vez de `hashKey`. Ela é útil quando você precisa colocar na chave um valor com o qual a função padrão lança erro, como `BigInt`.

Mas, como ela substitui `hashKey` por inteiro, a ordenação de chaves que vimos antes também some.

```js
import { QueryClient } from '@tanstack/query-core'

const bigintSafeHash = (queryKey) =>
  JSON.stringify(queryKey, (_, v) => (typeof v === 'bigint' ? v.toString() : v))

const queryClient = new QueryClient({
  defaultOptions: { queries: { queryKeyHashFn: bigintSafeHash } },
})

queryClient.setQueryData(['order', 9007199254740993n], 'ok')
console.log(queryClient.getQueryData(['order', 9007199254740993n])) // ok
console.log(queryClient.getQueryData(['order', '9007199254740993'])) // ok

queryClient.setQueryData(['todos', { status: 'done', page: 1 }], 'A')
console.log(queryClient.getQueryData(['todos', { page: 1, status: 'done' }])) // undefined
```

Agora `BigInt` pode ser usado em uma chave, mas vira a mesma chave que uma string com o mesmo número. E, como mostra a última linha, objetos que diferem só na ordem das chaves deixam de ser vistos como a mesma chave.

Onde você registra a função também muda o resultado. Se colocá-la nas opções padrão do `QueryClient`, como acima, `setQueryData` e `getQueryData` também usam essa função. Mas se você a definir só em uma chamada de `useQuery`, funções como `setQueryData` usam o `hashKey` padrão, e a mesma chave se divide em duas entradas no cache.

Por isso, em vez de usar essa opção, é mais seguro converter os valores ao montar a queryKey em outros cujo significado não muda ao virar string. Com uma função própria, você precisa cuidar tanto da ordenação das chaves quanto do lugar onde a registra.

## Como os filtros comparam as chaves

Filtros como `invalidateQueries` comparam as chaves de outro jeito. A "mesma chave" de que falamos até agora significa que as strings são iguais, e essa comparação é usada ao procurar no cache e quando você passa `exact: true` para um filtro. Por padrão, um filtro compara com `partialMatchKey`, e essa função compara a queryKey original a partir do início, não a string. Em objetos, ela só olha as chaves escritas no filtro.

```js
import { partialMatchKey } from '@tanstack/query-core'

const queryKey = ['todos', { status: 'done', page: 1 }]
console.log(partialMatchKey(queryKey, ['todos'])) // true
console.log(partialMatchKey(queryKey, ['todos', { status: 'done' }])) // true
console.log(partialMatchKey(queryKey, [{ status: 'done' }])) // false
console.log(partialMatchKey(queryKey, ['todos', { status: 'todo' }])) // false
```

Então não há garantia de que chaves iguais no cache também sejam iguais para um filtro. Uma query criada com `['user', undefined]` é igual a `['user', null]` como string, mas um filtro `['user', null]` não a pega. Ao contrário, se você colocar um `Date` ou `Map` em um filtro, não há propriedades para comparar, então ele considera que combina com qualquer `Date` ou objeto na mesma posição.

## Para fechar

O TanStack Query não compara a referência do array de queryKey. `hashKey` converte a queryKey em string ordenando as chaves dos objetos, e essa string é usada para procurar no cache. Por isso a ordem das chaves de um objeto não afeta o cache, e a ordem de um array afeta. Valores que o JSON não consegue representar viram outros valores sem nenhum erro, e chaves diferentes podem silenciosamente virar a mesma chave.

Filtros como a invalidação comparam o começo da chave, então é melhor não esperar que chaves iguais no cache também sejam iguais para um filtro. No fim, se você colocar na queryKey só valores simples cujo significado não muda ao virar string, as duas comparações se comportam como o esperado.

Como escrever e gerenciar queryKeys, e como se chegou dos arrays inline às query key factories e depois a `queryOptions`, é o assunto de [queryKey](/260104).

Na próxima vez que você colocar um objeto ou um `Map` em uma queryKey, pense por um momento em qual string esse valor vai virar.

:::ref
- [docs] [TanStack Query, Query Keys](https://tanstack.com/query/latest/docs/framework/react/guides/query-keys)
- [docs] [TanStack Query, QueryClient](https://tanstack.com/query/latest/docs/framework/react/reference/classes/QueryClient)
:::
