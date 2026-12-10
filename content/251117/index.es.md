---
emoji: 🛡️
title: 'Propagación de errores'
seoTitle: "Propagación de errores en React: qué recibe ErrorBoundary"
date: '2025-11-17'
updatedAt: '2026-12-10'
categories: frontend React TanStack-Query manejo-de-errores
description: 'Si lanzas el mismo error en siete lugares, solo cuatro llegan a ErrorBoundary. A dónde van los errores de render, efectos, queries, loader, lazy y eventos.'
keywords: "manejo de errores en React, propagación de errores, React ErrorBoundary, qué no captura ErrorBoundary, error en startTransition, unhandledrejection, window onerror, React 19 onCaughtError, TanStack Query throwOnError, error en useSuspenseQuery, react-router loader ErrorBoundary, React.lazy fallo al cargar chunk, fetch no rechaza con 404"
locale: es
translationOf: '251117'
sourceHash: c96bb88ab7f668ce378884bc667c9de8ab866c0d061fafe081c92413263f49c1
---

En React, si lanzas el mismo `new Error('boom')` en siete lugares, solo cuatro llegan al `ErrorBoundary`. Los otros tres se lanzan dentro del `ErrorBoundary` y, aun así, pasan de largo y salen al ámbito global del navegador. Este artículo explica por qué existe esa diferencia y quién recibe un fallo del servidor o un fallo al cambiar de página.

La "propagación" del título se refiere a hasta dónde sube un error lanzado y quién lo recibe. El lugar donde se lanza y el lugar donde se recibe no siempre son el mismo. Si envuelves cada pantalla en un `ErrorBoundary`, parece que no quedan huecos, pero hay que saber aparte qué llega de verdad hasta ahí.

En el widget de abajo, elige un lugar a la izquierda y se lanzará un error de verdad dentro de la caja punteada. La caja punteada es un `ErrorBoundary`, y cuando recibe un error su interior se convierte en el fallback. Un error que no se recibe no cambia nada en pantalla, así que el widget escribe debajo a dónde fue ese error.

:::widget-error-propagation
:::

## Qué recibe ErrorBoundary

Un `ErrorBoundary` solo recibe los errores que React capturó dentro del árbol y le pasó. En realidad es un componente de clase con dos métodos.

```js
static getDerivedStateFromError(e) { ... }
componentDidCatch(e, t) { ... }
```

`getDerivedStateFromError` crea el estado para dibujar el fallback, y `componentDidCatch` se encarga de dejar el registro. Librerías como `react-error-boundary` también crean esta clase una vez y la esconden.

La documentación de React describe así lo que un `ErrorBoundary` no recibe.

::::quote
:::translation
Manejadores de eventos, renderizado en el servidor, lo que lanza el propio `ErrorBoundary`, código asíncrono (por ejemplo, callbacks de `setTimeout` o `requestAnimationFrame`); hay una excepción: el Hook `useTransition` devuelve la función `startTransition`, y lo que se lanza dentro de esa función de transición sí lo captura un Error Boundary.
:::

:::original
Event handlers, Server side rendering, Errors thrown in the error boundary itself (rather than its children), Asynchronous code (e.g. `setTimeout` or `requestAnimationFrame` callbacks); an exception is the usage of the `startTransition` function returned by the `useTransition` Hook. Errors thrown inside the transition function are caught by error boundaries
:::
::::

Los resultados del widget coinciden con esta frase. Durante el render, dentro de `useEffect`, dentro de `startTransition` y un import fallido de `lazy` van al `ErrorBoundary`. Un manejador `onClick`, un callback de `setTimeout` y un rechazo de Promise sin manejar van a `window`.

![De siete lugares donde se lanza, cuatro van a ErrorBoundary y tres van a window](1.png?w=720)

Lo que decide es si React está al lado cuando se ejecuta ese código. El trabajo dentro de `startTransition` lo ejecuta React directamente, así que si hay un error puede capturarlo y devolverlo al árbol. Un callback de `setTimeout` lo ejecuta más tarde el navegador, sin relación con React, así que React no puede capturarlo.

También conviene saber que no se puede crear un `ErrorBoundary` con un componente de función. Cuando ocurre un error, React sube hacia los padres buscando un componente que lo reciba, pero solo se detiene en componentes de clase; los componentes de función los pasa de largo. Los números de la figura son los que React asigna a cada tipo de componente.

![Un error pasa de largo dos componentes de función y se detiene en un ErrorBoundary de clase](2.png?w=720)

Por eso, aunque añadas `getDerivedStateFromError` a un componente de función, no se llama. Un error que no encuentra dónde ser recibido sube hasta la raíz, y React desmonta toda la pantalla.

## Donde termina la comprobación de tipos

Los errores de tipos no llegan al usuario. Se detienen en la build, y el código detenido no se despliega. La pregunta es hasta dónde te protege la comprobación de tipos.

```ts
async function getComments(postId: string): Promise<Comment[]> {
  const res = await fetch(`/api/posts/${postId}/comments`)
  const data = await res.json()
  return data.comments
}
```

Como el tipo de retorno dice `Promise<Comment[]>`, el código que llama a esta función cree que recibe un array. Pero el tipo de `res.json()` es `Promise<any>`. El compilador no sabe qué envió realmente el servidor, y el tipo que se escribe después es solo una promesa que nadie comprobó.

Por eso, si el servidor responde 200 con `{ comments: null }`, la línea que lee `comments.length` lanza un `TypeError` durante el render. HTTP tuvo éxito, la comprobación de tipos pasó y aun así la pantalla se rompe.

**Donde termina la comprobación de tipos hay que poner una comprobación en tiempo de ejecución.** Dónde la pongas decide a dónde va el mismo fallo. Si explota al leer durante el render, se convierte en un error de render y va al `ErrorBoundary`; si la función que recibe los datos comprueba primero y lanza, se convierte en un fallo de esa petición.

## Render y useEffect

Un error lanzado dentro del árbol de React lo recibe el `ErrorBoundary` más cercano. Leer una propiedad de `null` durante el render o llamar a `map` sobre algo que no es un array siempre cae aquí.

Los errores lanzados dentro de `useEffect` también se reciben, porque los efectos los ejecuta React directamente. Pero un temporizador creado dentro de un efecto es distinto.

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

Los dos fragmentos están dentro del mismo `useEffect`. Pero el callback del segundo lo ejecuta más tarde el navegador, así que no llega al `ErrorBoundary`. Importa más quién ejecuta el código que dónde está escrito.

## Datos del servidor

Aunque el servidor falle, el error no se lanza solo. Aquí es donde el manejo de fallos se complica en el frontend.

### fetch y errores del servidor

`fetch` solo se rechaza cuando falla la propia petición, como cuando se corta la red. Aunque el servidor responda con 404 o 500, desde el punto de vista de `fetch` recibió una respuesta, así que es un éxito. Por eso, si solo usas `fetch`, una respuesta 500 pasa sin que nadie se entere. `axios` lanza por su cuenta ante esas respuestas, pero `fetch` no.

Convertir un fallo del servidor en un error es algo que tienes que hacer tú.

```ts
const response = await fetch('/todos/' + todoId)
if (!response.ok) {
  throw new Error('Network response was not ok')
}
```

Sin estas tres líneas, todo lo que sigue no tiene sentido. Un error que no se lanzó no va a ninguna parte.

### Cinco destinos del mismo 500

Con TanStack Query, un mismo 500 se reparte en cinco lugares según cómo hayas llamado al hook. Lo que sigue supone que no tocaste las opciones.

`useQuery` no lanza el error. El fallo se guarda en `query.error` y el componente se renderiza como siempre. El `ErrorBoundary` de fuera no sabe que hubo un fallo.

`useSuspenseQuery` lanza, pero solo cuando la caché no tiene datos que mostrar. La comprobación es una línea.

```js
const defaultThrowOnError = (_error, query) => query.state.data === void 0;
```

Un usuario que entra por primera vez tiene la caché vacía, así que si falla ve el fallback. En cambio, si un usuario que ya estaba viendo la pantalla se va a otra pestaña, vuelve y la nueva carga falla, hay datos viejos en la caché, así que no se lanza. La pantalla sigue mostrando los valores viejos, sin ninguna señal de que algo falló. Como la pantalla no se rompe, en general es un buen comportamiento, pero conviene elegirlo sabiendo que el usuario no se entera del fallo.

Las dos funciones que devuelve una mutation no van al `ErrorBoundary`. `mutate` no lanza el error aunque falle; el fallo se guarda en `mutation.error`.

```js
observer.mutate(args[0], args[1]).catch(noop);
```

`mutateAsync` devuelve el fallo al lugar donde hiciste `await`, así que tienes que recibirlo ahí con `catch`. No se lanza durante el render, así que esta tampoco tiene que ver con el `ErrorBoundary`.

En `useQuery` y `useMutation`, si activas la opción `throwOnError`, lanzan durante el render cuando fallan, y entonces va al `ErrorBoundary`. `useSuspenseQuery` ignora esta opción aunque se la pases y usa la comprobación de arriba.

![Un solo 500 del servidor pasa por useQuery, useSuspenseQuery, un hook con throwOnError activado, mutate y mutateAsync y se reparte en cinco lugares, de los que solo dos van a ErrorBoundary](3.png?w=720)

En resumen, el mismo 500 va a `query.error`, a `mutation.error`, al `catch` del lugar donde se llamó y a dos casos de `ErrorBoundary`. Solo va al `ErrorBoundary` cuando `useSuspenseQuery` falla sin caché y cuando `throwOnError` está activado. **Más que el tipo de fallo, lo que decide a dónde va es cómo llamaste al hook.**

## Cambio de página

Los fallos al moverse entre pantallas se dividen según ocurran fuera o dentro del árbol de React.

### loader fuera del árbol

El `loader` de React Router es una función que se ejecuta antes de dibujar la pantalla. No es un componente de React, así que por mucho que lo envuelvas con `react-error-boundary` no puedes recibir el fallo del loader.

En su lugar, el router tiene su propio `ErrorBoundary` aparte. Si le pones un `ErrorBoundary` a una ruta, cuando algo falla el router elige el más cercano a la ruta que falló y lo dibuja. Si pones otro en una ruta más abajo, el área donde se dibuja el fallback se reduce en esa medida.

El `ErrorBoundary` de ruta no recibe el error por props; lo saca con `useRouteError()`. Si es un error que trae un código de estado del servidor se comprueba con `isRouteErrorResponse(error)`.

### Fallo de lazy dentro del árbol

Cuando el código se descarga más tarde, como en `lazy(() => import('./Tab'))`, es al revés. Si `import()` falla, React lo recibe y lo pasa al `ErrorBoundary` más cercano. El cuarto botón del widget es este caso.

Una de las causas es el despliegue. Un nuevo despliegue elimina los archivos de código viejos, pero una pantalla abierta antes del despliegue todavía guarda las direcciones de los archivos viejos. Si en ese estado pide ese código, `import()` falla.

Y una vez que `lazy` falla, recuerda el resultado y, a partir de ahí, no vuelve a descargar sino que lanza el mismo error.

```js
throw payload._result;
```

Por eso, aunque reinicies el `ErrorBoundary` y vuelvas a dibujar, vuelve el mismo error. La única forma de deshacer este fallo es recargar la página.

Es el mismo cambio de página, pero el fallo del loader lo recibe el router y el fallo de `lazy` lo recibe React. Si colocas un `ErrorBoundary` sin distinguir entre los dos, uno de ellos no tiene dónde ser recibido.

## Manejadores globales

Los tres que el `ErrorBoundary` no recibe van a los eventos globales del navegador. Los errores lanzados en manejadores de eventos y callbacks de `setTimeout` van a `window`, a su evento `error`, y los rechazos de Promise sin manejar van al evento `unhandledrejection`. También es aquí donde la mayoría de las herramientas de monitorización recogen los errores del navegador.

React 19 añadió a `createRoot` tres opciones para recibir errores.

| Opción | Cuándo se llama |
|---|---|
| `onCaughtError` | Cuando un `ErrorBoundary` capturó el error |
| `onUncaughtError` | Cuando ningún `ErrorBoundary` capturó el error |
| `onRecoverableError` | Cuando React se recuperó por su cuenta |

**Que un manejador global reciba el error no restaura la pantalla.** Aunque un error lanzado en `onClick` lo reciba `window` y lo envíe a una herramienta de monitorización, para el usuario el botón simplemente parece no haber respondido.

## Para cerrar

Un `ErrorBoundary` solo recibe errores del código que ejecuta React. Los manejadores de eventos y los temporizadores quedan fuera, un fallo del servidor solo se convierte en error si lo lanzas tú, e incluso después de lanzarlo, quién lo recibe depende de cómo llamaste al hook. El fallo del loader lo recibe el router y el de `lazy` lo recibe React, y un error que nadie recibe va a los manejadores globales, pero la pantalla se queda como está.

Así que, antes de colocar un `ErrorBoundary`, estaría bien anotar los lugares de la pantalla que pueden fallar y marcar a dónde va cada uno. Los lugares que no puedes marcar son los huecos.

Cómo repartir `ErrorBoundary` según cada lugar que recibe se trata en [Dónde colocar ErrorBoundary](/251203), y los casos en que el botón de reintentar del fallback no hace nada, en [Por qué el botón de reintentar no hace nada](/251128).

:::ref
- [docs] [React, Error Boundary en Component](https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary)
- [docs] [React, callbacks de error de createRoot](https://react.dev/reference/react-dom/client/createRoot)
- [docs] [React, lazy](https://react.dev/reference/react/lazy)
- [docs] [React Router, Error Boundaries](https://reactrouter.com/how-to/error-boundary)
- [docs] [TanStack Query, Query Functions](https://tanstack.com/query/latest/docs/framework/react/guides/query-functions)
- [docs] [MDN, unhandledrejection](https://developer.mozilla.org/en-US/docs/Web/API/Window/unhandledrejection_event)
- [docs] [MDN, fetch](https://developer.mozilla.org/en-US/docs/Web/API/Window/fetch)
- [docs] [axios, Error handling](https://axios.rest/pages/advanced/error-handling)
- [repo] [bvaughn/react-error-boundary](https://github.com/bvaughn/react-error-boundary)
:::
