---
emoji: 🧱
title: 'Dónde colocar ErrorBoundary'
seoTitle: "Dónde colocar ErrorBoundary: ruta, pantalla y región"
date: '2025-12-03'
updatedAt: '2026-12-10'
categories: frontend React TanStack-Query manejo-de-errores
description: "Cuántos ErrorBoundary usar y dónde con React Router y TanStack Query: capas según lo que debe quedar en pantalla, un fallback común y reglas de reintento."
keywords: "ubicación de ErrorBoundary en React, ErrorBoundary en rutas anidadas, diseño de ErrorBoundary, fallbackRender, useRouteError, revalidate, manejo de errores con useSuspenseQuery, condición de retry en TanStack Query"
locale: es
translationOf: '251203'
sourceHash: 08d958cc3aeddda447236522a832086452cc2ddf1c4726d0d0190819e9f1f786
---

Al construir pantallas con React Router y TanStack Query, hay que decidir si recibir un fallo en el `ErrorBoundary` de la ruta, con `react-error-boundary` o con `useQuery` y su `isError`. Este artículo reúne los criterios para decidir dónde poner `ErrorBoundary` y cuántos, y cómo ajustar el fallback y el reintento en cada lugar.

Para empezar por la conclusión, el número de `ErrorBoundary` lo deciden dos cosas: qué debe quedar en pantalla cuando eso falla y qué lanza el error.

## Cuánta pantalla debe quedar

Al pensar dónde poner un `ErrorBoundary`, lo habitual es pensar qué componente envolver. Pero siempre hay varios componentes que se pueden envolver, y elijas el que elijas, el código funciona. Por eso esa pregunta no da una respuesta.

En su lugar, pregunta "si esto falla, ¿qué debe quedar en pantalla?". Al fallar, la parte que envuelve el `ErrorBoundary` se sustituye entera por el fallback. Desaparece todo lo que envuelve, así que la posición del `ErrorBoundary` se decide por el rango que puede desaparecer.

La respuesta cambia según el lugar. Si faltan los datos que forman el esqueleto de una pantalla, esa pantalla no tiene sentido. Al contrario, si falla una lista lateral y tapas toda la pantalla, el usuario pierde el resto que podía ver sin problema. Si falla una acción difícil de deshacer, hay que avisar justo donde se pulsó el botón.

Por eso los lugares que reciben se dividen en cuatro niveles.

| Capa | Qué recibe | Cómo se recupera |
|---|---|---|
| Ruta | Lo que lanzó el loader y lo que nadie recibió más abajo | `revalidate()` |
| Pantalla | Lo lanzado durante el render | `resetErrorBoundary()` |
| Región | Lo lanzado dentro de esa región | `resetErrorBoundary()` |
| Dentro del componente | Fallos de `useQuery` y de mutations | `refetch()`, toast |

![ErrorBoundary de ruta, pantalla y región colocados en capas, con cada fallo recibido por una capa distinta](1.png?w=720)

Solo la capa de ruta es un `ErrorBoundary` que ofrece el router. Pantalla y región son el mismo `react-error-boundary` colocado en lugares distintos, y dentro del componente significa que el componente dibuja él mismo la pantalla de fallo, sin `ErrorBoundary`.

## Por qué hacen falta las tres capas

Si usas `react-error-boundary`, parece que se podría borrar el `ErrorBoundary` de la ruta. Tienen el mismo nombre, así que parece que hacen lo mismo. Pero borrar cualquiera de ruta, pantalla o región crea un problema.

### Fallos del loader

`react-error-boundary` solo recibe errores lanzados dentro del árbol de React. El loader es una función que se ejecuta fuera del árbol antes de dibujar la pantalla, así que por mucho que lo envuelvas no recibe el fallo del loader. A dónde va un error según dónde se lanza lo dejé explicado en [Propagación de errores](/251117).

Por eso, si aunque sea una ruta usa loader, no puedes borrar el `ErrorBoundary` de ruta. Si lo borras, ese fallo no tiene dónde ser recibido.

### La caché de queries

Al revés, el `ErrorBoundary` de ruta solo tampoco basta. El reintento del `ErrorBoundary` de ruta es `revalidate()`, y esta función solo vuelve a ejecutar el loader; no toca la caché de queries.

Si `useSuspenseQuery` falla en una pantalla sin loader, ese error también acaba recibiéndolo el `ErrorBoundary` de ruta. Pero al pulsar reintentar no hay loader que volver a ejecutar, y el error que quedó en la caché sigue ahí. **Recibir y recuperar hay que atenderlos por separado.** Si no miras las dos cosas juntas, aparece un fallback que recibe el error pero del que nadie puede recuperarse.

### Un ErrorBoundary más abajo

El tercero es el problema de perder demasiado. El router sube desde la ruta que falló, elige la primera ruta que tiene `ErrorBoundary` y, si no hay ninguna, usa el de la raíz.

Si lo recibe la raíz, desaparece toda la pantalla. Solo falló una región interior, pero el encabezado y el menú desaparecen con ella. Si le pones un `ErrorBoundary` a la ruta hija, el fallback se dibuja solo en el lugar de esa ruta hija.

Así que poner un `ErrorBoundary` más abajo no es recibir dos veces el mismo fallo. Es decidir hasta dónde borrar.

## ErrorBoundary de región y useQuery

Una vez divididas las capas, queda una última cosa por decidir: si una región sin la que la pantalla se sostiene se recibe con un `ErrorBoundary` o dentro de ese componente. De cualquier forma pierdes solo esa región y conservas el resto. La diferencia es qué se dibuja en su lugar.

Recibirla con un `ErrorBoundary` reduce el código. Si dentro usas `useSuspenseQuery`, la carga la lleva el `Suspense` de fuera y el fallo el `ErrorBoundary` de fuera, así que el componente solo tiene que dibujar cuando hay datos. El `QueryAsyncBoundary` de abajo es un componente que junta en uno `Suspense`, `ErrorBoundary` y el `QueryErrorResetBoundary` de TanStack Query que necesita el reintento.

```tsx
<section>
  <h2>댓글</h2>
  <QueryAsyncBoundary pendingFallback={<p>불러오는 중</p>}>
    <CommentList postId={postId} />
  </QueryAsyncBoundary>
</section>
```

A cambio, si falla, la región entera se convierte en el fallback. En un lugar como una lista, donde no hay nada que conservar si desaparece entera, no hay problema.

Recibirla dentro del componente es lo contrario. Usas `useQuery` y dibujas tú los cuatro estados: carga, fallo, resultado vacío y resultado. Hay más ramas, pero puedes poner textos y botones adecuados a ese lugar. Si quieres un pequeño botón de reintentar solo en la fila que falló, es por aquí.

**Si la región puede desaparecer entera, recíbela con un `ErrorBoundary`; si necesitas texto o comportamiento ajustado a ese lugar, recíbela con `useQuery`.** Si decides recibirla con `useQuery`, tienes que manejar los cuatro estados.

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

Si olvidas `isError`, un fallo parece un resultado vacío. El `data` de una query fallida es `undefined`, y una comprobación como `data == null || data.length === 0` no distingue `undefined` de un array vacío. El servidor está devolviendo 500 y la pantalla dice "Todavía no hay comentarios".

## El mismo fallback en cada capa

Si divides en cuatro capas, el usuario también puede ver cuatro pantallas de fallo distintas. Por eso se hace un único componente de fallback que comparten todas las capas. El `ErrorBoundary` de ruta y `react-error-boundary` pasan el error de forma distinta, así que hay que igualar esa diferencia.

El `ErrorBoundary` de ruta no recibe el error como argumento: lo lee directamente con `useRouteError()`. La función de reintento también la obtiene por su cuenta.

```tsx
export function RootErrorBoundary() {
  const error = useRouteError()
  const { revalidate, state } = useRevalidator()

  return <ErrorFallback error={error} onRetry={revalidate} retrying={state === 'loading'} />
}
```

`react-error-boundary`, al revés, guarda él mismo el error y la función de reintento, así que tiene que pasárselos al fallback. Hay tres formas de pasarlos.

- **`fallback`**: Dibuja un elemento ya terminado tal cual. No pasa ni el error ni la función de reintento, así que se usa para mostrar solo un texto fijo
- **`FallbackComponent`**: Pasa `error` y `resetErrorBoundary` a un componente como props. Los nombres de las props son fijos, así que quien recibe tiene que usar esos nombres
- **`fallbackRender`**: Recibe una función y dibuja en el momento. Puedes cambiar los nombres al pasarlos

Yo elegí `fallbackRender`, porque ahí mismo puedo pasar `resetErrorBoundary` con el nombre `onRetry`.

```tsx
<ErrorBoundary
  onReset={reset}
  fallbackRender={({ error, resetErrorBoundary }) => (
    <ErrorFallback error={error} onRetry={resetErrorBoundary} />
  )}
>
```

Así `ErrorFallback` se convierte en un componente que solo conoce `error` y `onRetry`. La capa de ruta, cuyo reintento es `revalidate`, y las capas de pantalla y región, cuyo reintento es `resetErrorBoundary`, usan el mismo fallback, así que aunque haya cuatro capas el usuario ve una sola pantalla de fallo.

El `reset` del código es una función que pasa `QueryErrorResetBoundary`. Si no lo conectas a `onReset`, la query no vuelve a pedir aunque se pulse reintentar.

## Fallos sin reintento

Poner un botón de reintentar no resuelve todos los fallos. Es porque el `ErrorBoundary` solo reinicia su propio estado, y el estado fallido queda en el lado que lanzó el error. Un error de query solo se resuelve conectando `reset`, un error de render al leer un valor del servidor solo se resuelve comprobando antes en `queryFn`, y un fallo al cargar un chunk de `React.lazy` solo se resuelve recargando. Los tres casos están explicados aparte en [Por qué el botón de reintentar no hace nada](/251128).

Mostrar un botón de reintentar ante un fallo que no se va a resolver es pedirle al usuario algo inútil. Si pulsas reintentar en un 404, llega el mismo 404, y lo mismo pasa con un 403 que recibiste por no tener permiso.

Por eso, dentro del fallback compartido, se separan los fallos una vez.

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

Como la capa de ruta y las demás comparten el fallback, esta función recibe tanto los errores que lanza el router como los errores HTTP que creas tú. Los dos leen el código de estado de forma distinta, así que también se usa `isRouteErrorResponse`.

No hace falta hacer grandes las ramas desde el principio. Basta con separar los fallos en los que volver a pulsar puede cambiar el resultado de los que no.

## Condiciones de reintento

El `ErrorBoundary` solo ve un fallo después de que terminen todos los reintentos automáticos de TanStack Query. Por eso cuántas veces y qué fallos reintentar también forma parte del diseño del `ErrorBoundary`.

Los valores por defecto son distintos para queries y mutations. Las queries reintentan tres veces en el navegador y las mutations no reintentan. Que no haya reintento en acciones difíciles de deshacer es un valor por defecto seguro. Pero si enviar la misma petición dos veces da el mismo resultado, enviarla una vez más es mejor para el usuario.

Por eso se escribe la misma condición para queries y mutations.

```ts
const MAX_RETRY = 2

export function retryOnServerError(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_RETRY) return false
  return !isHttpError(error) || error.status >= 500
}
```

`failureCount` vale 0 en el primer fallo, así que con `MAX_RETRY` en 2 envía tres veces, contando la primera petición, y se detiene.

Esta condición no reintenta los 4xx. La propia petición estaba mal, así que por muchas veces que la envíes llega la misma respuesta. Además, la espera entre reintentos crece a 1 segundo y luego 2, así que solo con dos reintentos pasan 3 segundos. Reintentar también los 4xx es mostrarle al usuario con 3 segundos de retraso un fallo que no tiene arreglo.

Los errores de render y los fallos de chunk no tienen esta espera. No se vuelve a enviar ninguna petición, así que el `ErrorBoundary` los recibe en el momento en que se lanzan. Por eso el mismo fallback aparece a los 3 segundos para unos fallos y de inmediato para otros.

Antes de activar el reintento, comprueba si no pasa nada por enviar esa petición dos veces. Si el servidor no lo garantiza, el reintento, al contrario, crea bugs.

## Para cerrar

La posición de un `ErrorBoundary` se decide por el rango que puede desaparecer cuando algo falla. Las tres capas, ruta, pantalla y región, reciben fallos distintos y se recuperan de forma distinta, así que quitar cualquiera deja un hueco. Una región que puede desaparecer entera se recibe con un `ErrorBoundary`, y una que necesita el texto de su lugar, con `useQuery`. Si igualas el nombre de la función de reintento con `fallbackRender`, aunque las capas sean distintas el fallback es uno solo, y dentro de ese fallback muestras el botón de reintentar solo para los fallos que se resuelven pulsando otra vez.

En un producto con solo una o dos pantallas, puede bastar con un `ErrorBoundary` y un toast. El número de capas lo decide el producto. Pero, pongas cuantos pongas, los fallos del loader no van al `ErrorBoundary` del árbol, y el reintento solo funciona si resuelve el estado del lado que lanzó. Puedes reducir las capas, pero estas dos cosas siguen ahí.

:::ref
- [docs] [TanStack Query, QueryErrorResetBoundary](https://tanstack.com/query/latest/docs/framework/react/reference/QueryErrorResetBoundary)
- [docs] [TanStack Query, Suspense](https://tanstack.com/query/latest/docs/framework/react/guides/suspense)
- [docs] [React Router, Error Boundaries](https://reactrouter.com/how-to/error-boundary)
- [repo] [bvaughn/react-error-boundary](https://github.com/bvaughn/react-error-boundary)
- [article] [TkDodo, React Query Error Handling](https://tkdodo.eu/blog/react-query-error-handling)
- [article] [TkDodo, Mastering Mutations in React Query](https://tkdodo.eu/blog/mastering-mutations-in-react-query)
:::
