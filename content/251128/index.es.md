---
emoji: 🔁
title: "Por qué el botón de reintentar no hace nada"
seoTitle: "Por qué no funciona el botón de reintentar de ErrorBoundary"
date: '2025-11-28'
updatedAt: '2026-12-10'
categories: frontend React TanStack-Query manejo-de-errores
description: "Tres casos en que reintentar en un ErrorBoundary trae el mismo fallback: errores de query en caché, errores de render por datos y fallos de React.lazy."
keywords: "ErrorBoundary no reintenta, QueryErrorResetBoundary, retryOnMount, resetErrorBoundary, onReset, React.lazy error al cargar chunk, error en useSuspenseQuery, react-error-boundary"
locale: es
translationOf: '251128'
sourceHash: bde1894c94f92124ac87dd31fcc90261fa4e8975bf0543067ba7d2177a3812ff
---

Pones un botón de reintentar en el fallback de `react-error-boundary` y, a veces, al pulsarlo vuelve a aparecer la misma pantalla. Es porque el `ErrorBoundary` solo reinicia su propio estado, y el estado que causó el fallo sigue tal cual en el lado que lanzó el error. Este artículo reúne los tres casos en que pasa esto y cómo resolver cada uno.

El ejemplo es una pantalla que usa TanStack Query y `react-error-boundary` juntos. En cada uno de los tres casos, el estado fallido queda en un sitio distinto: la caché de queries, el valor que envió el servidor y `React.lazy`.

## Errores de query que quedan en la caché

El primero es cuando una query falla y va al `ErrorBoundary`. El botón de reintentar llama a `resetErrorBoundary()`, y esta función devuelve el `ErrorBoundary` al estado "sin error" y vuelve a dibujar los componentes de dentro. El hook de query que se vuelve a dibujar lee la caché, y esa query sigue en la caché como error. Así que el hook no vuelve a pedir nada: lanza el mismo error de inmediato y la pantalla vuelve a ser el fallback.

No vuelve a pedir porque TanStack Query lo bloquea así.

```js
if (options.suspense || throwOnError) {
  if (!errorResetBoundary.isReset()) options.retryOnMount = false;
}
```

Una query que lanza errores, como `useSuspenseQuery`, no vuelve a enviar la petición al dibujarse de nuevo si no hay una señal de reinicio. `useQuery`, que no lanza errores, no entra en este caso. Además, este problema aparece en queries que fallaron en la primera carga. Una query que ya tenía datos vuelve a pedir al dibujarse de nuevo.

Un código que olvidó `onReset` a veces funciona si pulsas el botón mucho después. Mientras se muestra el fallback ningún componente usa esa query, así que, según [los valores por defecto de TanStack Query](https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults), se borra de la caché a los 5 minutos. Si la reproducción es irregular, puede ser por esto.

![Comparación del flujo en que, sin conectar onReset, reintentar vuelve al mismo fallback, y en que, conectándolo, llega hasta una nueva petición](1.png?w=720)

Quien envía la señal de reinicio es `QueryErrorResetBoundary`, con su `reset`. Al llamar a `reset` se activa una marca que dice "esta vez sí se puede volver a pedir", y el hook de query que se vuelve a dibujar envía la petición otra vez en lugar de lanzar el error de la caché. Después, el hook de query vuelve a desactivar la marca, así que el reintento ocurre solo esa vez que se pulsó el botón.

Por eso basta con conectar este `reset` al `ErrorBoundary`, en su `onReset`. `onReset` es la función que el `ErrorBoundary` llama justo antes de volver a dibujar su interior cuando se pulsa el botón de reintentar. La documentación de TanStack Query también muestra como ejemplo un código conectado así.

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

Si en vez de envolver con `QueryErrorResetBoundary` usas `useQueryErrorResetBoundary()` para sacar `reset`, el reintento también funciona. Pero entonces, como explica la [guía de Suspense](https://tanstack.com/query/latest/docs/framework/react/guides/suspense), el reinicio afecta a toda la app.

## Errores de render de una query exitosa

El segundo es cuando el servidor responde 200 con un valor de forma distinta a la esperada y el render que lo lee lanza un `TypeError`. Aunque tengas `onReset` conectado, reintentar no hace nada.

Lo que `reset` resuelve es una query en estado de error. Pero esta query tuvo éxito. La caché guarda el valor del servidor como datos normales, y lo que lanzó el error fue el render que leyó ese valor.

Así que `reset` no tiene nada que resolver, y el componente que se vuelve a dibujar lee el mismo valor de la caché y vuelve a lanzar en la misma línea. Aunque pase el tiempo y se borre la caché, mientras el servidor envíe el mismo valor el resultado es el mismo.

Lo que hay que arreglar es `queryFn`.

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

El tipo de `res.json()` es `Promise<any>`, así que tienes que comprobar tú si el valor del servidor tiene la forma correcta. Si pones esa comprobación en `queryFn`, el mismo fallo se convierte en un error de la query. Entonces queda en la caché como error, `reset` lo resuelve y el reintento vuelve a pedir.

Si aplazas la comprobación del valor porque el `ErrorBoundary` lo va a recibir, obtienes un fallback que sí lo recibe pero que no se puede deshacer.

## lazy que solo se arregla recargando

El tercero es cuando `React.lazy` falla al descargar un archivo de código. Esta vez el estado fallido lo guarda el propio `lazy`, así que ni `reset` ni `queryFn` tienen que ver.

Una vez que `lazy` falla, recuerda el resultado y, a partir de ahí, no vuelve a descargar sino que lanza el mismo error.

```js
throw payload._result;
```

`lazy()` se ejecuta una sola vez al principio del archivo, así que este recuerdo dura hasta que se cierra la página. Por eso, aunque reinicies el `ErrorBoundary` y vuelvas a dibujar, vuelve el mismo error.

En builds que descargan los archivos de código con el `import()` del navegador, como Vite, crear un `lazy` nuevo y volver a llamar a `import()` a menudo no sirve. El navegador también recuerda la dirección del módulo que falló y no vuelve a descargar la misma dirección. Hubo un [cambio en la especificación HTML](https://github.com/whatwg/html/pull/10327) para cambiar este comportamiento, pero al comprobarlo en octubre de 2026 Chrome todavía no lo había incorporado. webpack vuelve a pedir el archivo que falló, así que no tiene este problema.

Aunque el navegador llegue a volver a descargar, no se resuelve todo. Un fallo al cargar un chunk puede ocurrir porque se cortó la red, pero, como explica la [documentación de Vite](https://vite.dev/guide/build#load-error-handling), también porque un nuevo despliegue borró los archivos viejos. Un archivo borrado sigue sin existir aunque lo vuelvas a pedir. Por eso este fallo se resuelve recargando la página.

Desde la pantalla no se puede saber cuál de las dos causas fue, así que es mejor que el texto del fallback recomiende recargar en vez de afirmar que "salió una nueva versión".

## Para cerrar

Si el botón de reintentar no hace nada, antes de mirar el botón o el `ErrorBoundary`, mira qué lanzó el error y dónde quedó ese estado. Un error de query que queda en la caché se resuelve conectando `reset` a `onReset`, un error de render al leer un valor del servidor se resuelve convirtiéndolo antes en error de la query en `queryFn`, y un fallo de `lazy` se resuelve recargando.

Dónde poner `ErrorBoundary` en la pantalla y cuántos, y qué fallos no deberían llevar botón de reintentar en absoluto, se trata en [Dónde colocar ErrorBoundary](/251203).

:::ref
- [docs] [TanStack Query, QueryErrorResetBoundary](https://tanstack.com/query/latest/docs/framework/react/reference/QueryErrorResetBoundary)
- [repo] [bvaughn/react-error-boundary](https://github.com/bvaughn/react-error-boundary)
:::
