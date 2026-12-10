---
emoji: 🧮
title: "Cómo se comparan las queryKey"
seoTitle: "queryKey en TanStack Query: hashKey y el orden de las claves"
date: "2025-12-30"
updatedAt: '2026-12-10'
categories: frontend React TanStack-Query queryKey
description: "TanStack Query convierte la queryKey en texto con hashKey: ignora el orden de claves de un objeto, respeta el de un array y altera undefined o Map."
keywords: "comparación de queryKey, hashKey, queryHash, clave de caché de TanStack Query, orden de queryKey en React Query, queryKeyHashFn, JSON.stringify claves ordenadas, QueryCache"
locale: es
translationOf: '251230'
sourceHash: 1f9f2ec4ca3732d035233c3ab005dce0ec035b6341cdc1ed1a7dea3a2e250636
---

TanStack Query no compara los arrays de queryKey tal cual. Convierte la queryKey en una cadena con una función llamada `hashKey` y busca en la caché con esa cadena. Este artículo explica cómo ocurre esa conversión y, por lo tanto, qué claves se tratan como la misma clave.

Para ir al grano: el orden de las claves de un objeto no afecta a la caché, pero el orden de los elementos de un array sí. Y los valores que JSON no puede representar, como `undefined` o `Map`, se convierten en otros valores sin ningún error, así que claves distintas pueden acabar siendo la misma clave.

La queryKey es lo que TanStack Query usa para gestionar la caché. En `['user', userId]`, si `userId` cambia, la clave cambia, y como no está en la caché, se vuelven a pedir los datos. Pero en cada render se crea un array nuevo, así que ¿por qué no se vuelven a pedir los datos cada vez? Esa es la pregunta de este artículo.

## Por qué se convierte en una cadena

La caché de TanStack Query es un único `Map` que vive en memoria. En la [implementación de v5](https://github.com/TanStack/query/blob/%40tanstack%2Fquery-core%405.104.1/packages/query-core/src/queryCache.ts) es un `Map<string, Query>`: la clave es `queryHash`, la queryKey convertida en cadena, y el valor es un objeto `Query` con los datos y el estado de esa consulta.

Cuando se llama a `useQuery`, convierte la queryKey en una cadena y la busca en el `Map`. Si está, usa ese `Query`; si no, crea uno nuevo y lo guarda.

El array no se usa directamente como clave del `Map` porque un `Map` compara las claves por referencia. Aunque el contenido sea el mismo, dos arrays creados por separado son claves distintas.

```js
const m = new Map();
m.set(['user', 1], 'alice');
m.get(['user', 1]); // undefined. 새로 만든 배열은 다른 참조다
```

En un componente de React, `useQuery({ queryKey: ['user', userId] })` crea un array nuevo en cada render. Si el array se usara directamente como clave, un componente que mira los mismos datos no encontraría la caché en ningún render.

Por eso TanStack Query construye una cadena solo a partir del contenido de la queryKey y usa esa cadena como clave. Mismo contenido, misma cadena, así que es la misma clave.

## El orden de las claves en hashKey

La función que construye la cadena es [`hashKey`](https://github.com/TanStack/query/blob/%40tanstack%2Fquery-core%405.104.1/packages/query-core/src/utils.ts#L284-L295).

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

Construye la cadena con `JSON.stringify`, pero cada vez que encuentra un objeto, ordena sus claves antes de convertirlo en cadena.

Las ordena porque `JSON.stringify` escribe las claves en el orden en que se añadieron. Sin ordenarlas, `{ a: 1, b: 2 }` y `{ b: 2, a: 1 }` serían cadenas distintas y se pedirían los mismos datos dos veces. Con las claves ordenadas, sale la misma cadena sin importar en qué orden las escribiste.

Los arrays no se ordenan. En un array el orden tiene significado, así que ordenarlo haría perder información. El orden de las claves de un objeto sale por casualidad; el orden de un array lo decide quien lo escribe.

```tsx
useQuery({ queryKey: ['todos', { status: 'done', page: 1 }], queryFn });
useQuery({ queryKey: ['todos', { page: 1, status: 'done' }], queryFn });
// 키 순서만 다른 객체다. 두 쿼리는 같은 캐시를 쓴다

useQuery({ queryKey: ['todos', status, page], queryFn });
useQuery({ queryKey: ['todos', page, status], queryFn });
// 배열 순서가 다르다. 두 쿼리는 다른 캐시다
```

El mantenedor TkDodo recomienda en [Effective React Query Keys](https://tkdodo.eu/blog/effective-react-query-keys) escribir la queryKey de lo más general a lo más específico, y también es porque el orden del array tiene significado. Escrita así, las claves que comparten el mismo comienzo se pueden invalidar todas a la vez con un solo `['todos']`. Esta comparación se ve más adelante en "Cómo comparan las claves los filtros".

Solo se ordenan las claves de objetos planos como `{ foo: 1 }`. Las instancias creadas con `class User { ... }` no se ordenan, así que si los campos se añadieron en otro orden, puede salir una cadena distinta aunque los valores sean iguales.

## Valores que cambia la serialización

Un `undefined` dentro de un objeto desaparece al convertirlo en cadena. Por eso `{ a: 1, b: undefined }` y `{ a: 1 }` son la misma clave. (Una vez, sin saber esto, cometí el error de pensar "¡si puse undefined de forma explícita, tiene que ser otra caché!").

Un `undefined` dentro de un array no desaparece: se convierte en `null`. Por eso `['user', undefined]` y `['user', null]` son la misma clave, y una clave distinta de `['user']`. Es lo que pasa con `['user', userId]` mientras `userId` todavía no existe. Aunque bloquees la petición con `enabled: false`, en la caché se crea una entrada llamada `["user",null]`.

No es solo `undefined`. Como `hashKey` usa `JSON.stringify`, la mayoría de los valores que JSON no puede representar se convierten en otros valores sin ningún error. Los comentarios de abajo son la salida de ejecutarlo de verdad.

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

Resumiendo también otros valores:

| Valor puesto en la clave | En qué se convierte | Qué se trata como la misma clave |
|---|---|---|
| `undefined`, `NaN`, `Infinity`, funciones dentro de un array | `null` | Una clave con `null` en esa posición |
| `undefined`, funciones dentro de un objeto | La propiedad desaparece | Una clave sin esa propiedad |
| `Map`, `Set` | `{}` | Todos los `Map`, `Set` y objetos vacíos, sin importar su contenido |
| `Date` | Cadena ISO | Un `Date` con la misma hora |
| `BigInt` | Lanza un error | Ninguno |
| Un objeto que se referencia a sí mismo | Lanza un error | Ninguno |

Los más peligrosos son `Map` y `Set`. En el código de arriba, los datos guardados con `new Map([['a', 1]])` se leyeron con `new Map([['b', 2]])`. Como no salta ningún error, no hay ninguna pista para darse cuenta aunque la pantalla esté mostrando otros datos.

`Date` es bastante seguro, porque la misma hora da la misma cadena. Una vez metí un `Date` tal cual y pasé un buen rato preguntándome "¿por qué se refresca la caché si es el mismo momento?". Parecía el mismo momento, pero en realidad la hora era distinta. Si creas `new Date()` durante el render, cada render mete una hora que difiere en milisegundos, y cada vez es una clave nueva.

Por eso es más seguro poner en la queryKey solo cadenas, números, booleanos, `null`, y arrays y objetos planos hechos con ellos.

## queryKeyHashFn

Con la opción `queryKeyHashFn` puedes construir la cadena con tu propia función en lugar de `hashKey`. Sirve cuando necesitas poner en la clave un valor con el que la función por defecto lanza un error, como `BigInt`.

Pero como reemplaza `hashKey` por completo, también desaparece el orden de claves que vimos antes.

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

Ahora `BigInt` se puede usar en una clave, pero pasa a ser la misma clave que una cadena con el mismo número. Y, como muestra la última línea, los objetos que solo difieren en el orden de las claves ya no se consideran la misma clave.

Dónde la registras también cambia el resultado. Si la pones en las opciones por defecto de `QueryClient` como arriba, `setQueryData` y `getQueryData` también usan esta función. Pero si solo la pones en una llamada a `useQuery`, funciones como `setQueryData` usan el `hashKey` por defecto, y la misma clave se divide en dos entradas dentro de la caché.

Por eso, en vez de usar esta opción, es más seguro convertir los valores al construir la queryKey en otros cuyo significado no cambie al pasarlos a cadena. Con una función propia tienes que cuidar tanto el orden de las claves como el lugar donde la registras.

## Cómo comparan las claves los filtros

Los filtros como `invalidateQueries` comparan las claves de otra forma. La "misma clave" de la que hemos hablado hasta ahora significa que las cadenas son iguales, y esa comparación se usa al buscar en la caché y cuando pasas `exact: true` a un filtro. Por defecto, un filtro compara con `partialMatchKey`, y esta función compara la queryKey original desde el principio, no la cadena. En los objetos, solo mira las claves escritas en el filtro.

```js
import { partialMatchKey } from '@tanstack/query-core'

const queryKey = ['todos', { status: 'done', page: 1 }]
console.log(partialMatchKey(queryKey, ['todos'])) // true
console.log(partialMatchKey(queryKey, ['todos', { status: 'done' }])) // true
console.log(partialMatchKey(queryKey, [{ status: 'done' }])) // false
console.log(partialMatchKey(queryKey, ['todos', { status: 'todo' }])) // false
```

Así que no hay garantía de que las claves que son iguales en la caché también lo sean para un filtro. Una consulta creada con `['user', undefined]` es igual a `['user', null]` como cadena, pero un filtro `['user', null]` no la atrapa. Al revés, si pones un `Date` o un `Map` en un filtro, no hay propiedades que comparar, así que considera que coincide con cualquier `Date` u objeto en la misma posición.

## Para terminar

TanStack Query no compara la referencia del array de queryKey. `hashKey` convierte la queryKey en una cadena ordenando las claves de los objetos, y con esa cadena se busca en la caché. Por eso el orden de las claves de un objeto no afecta a la caché, y el orden de un array sí. Los valores que JSON no puede representar se convierten en otros sin ningún error, y claves distintas pueden volverse la misma clave en silencio.

Los filtros como la invalidación comparan el comienzo de la clave, así que es mejor no esperar que las claves iguales en la caché lo sean también para un filtro. Al final, si en la queryKey solo pones valores simples cuyo significado no cambia al pasarlos a cadena, las dos comparaciones se comportan como esperas.

Cómo escribir y gestionar las queryKey, y cómo se pasó de los arrays en línea a las query key factory y luego a `queryOptions`, se trata en [queryKey](/260104).

La próxima vez que metas un objeto o un `Map` en una queryKey, piensa un momento en qué cadena se va a convertir ese valor.

:::ref
- [docs] [TanStack Query, Query Keys](https://tanstack.com/query/latest/docs/framework/react/guides/query-keys)
- [docs] [TanStack Query, QueryClient](https://tanstack.com/query/latest/docs/framework/react/reference/classes/QueryClient)
:::
