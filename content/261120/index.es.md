---
emoji: 🔎
title: '42 MB rastreados con el panel Network'
seoTitle: 'Chrome DevTools Network: rastrear 42 MB con Initiator'
date: '2026-11-20'
updatedAt: '2026-12-10'
categories: frontend rendimiento DevTools
description: 'La portada de Toss Bank descarga 42MB. Con el resumen, Size e Initiator del panel Network vi que 27MB eran originales bajados para leer un solo píxel.'
keywords: 'Chrome DevTools Network, cómo usar la pestaña Network, pila asíncrona Initiator, Disable cache primera visita, imágenes loading lazy, canvas getImageData, optimizar transferencia de imágenes'
locale: es
translationOf: '261120'
sourceHash: e8cbafab8273946892d797f358448be2d3145df3ad8eb3fca8d3cd80eb5106f0
---
La primera vez que abres la portada de Toss Bank, el navegador descarga 42MB. Es bastante para una sola página web. Este texto es el registro de cómo rastreé de dónde salían esos 42MB usando solo el panel Network de las herramientas para desarrolladores de Chrome.

Para empezar por el resultado: de los 42MB, 27MB eran imágenes descargadas para decidir el color de fondo de las tarjetas. La página descargaba imágenes originales enteras solo para leer el color de un píxel en el borde de cada imagen de tarjeta. Esto no se veía mirando solo el tamaño de las imágenes; solo lo descubrí al abrir un campo del panel Network llamado Initiator.

Uso el panel Network a diario en el trabajo, pero aparte de buscar llamadas a la API que fallan, casi nunca lo miraba con detenimiento. Así que decidí seguirlo de principio a fin con la portada de Toss Bank (`www.tossbank.com`), que cualquiera puede abrir sin iniciar sesión. No puedo saber por qué Toss Bank lo hizo así, así que solo hablo de lo que muestra el panel.

## La fila de resumen inferior

Si abres el panel Network y recargas la página, en la parte inferior del panel aparece cuántos archivos descargó la página y cuánto pesan. La portada de Toss Bank sumaba 156 archivos y 42MB.

Para ver solo las imágenes, pulsa Img en el filtro de arriba. La fila inferior pasa entonces a mostrar el total de las imágenes solas. Eran 57 imágenes, 40MB.

De los 42MB, 40MB son imágenes y los 2MB restantes son otros archivos como HTML, JavaScript y fuentes. Por eso empiezo por las imágenes más grandes.

La fila inferior muestra dos tamaños. transferred es lo que de verdad llegó por la red, y resources es el tamaño una vez descomprimido. En este texto me interesa cuánto se descargó realmente, así que solo miro transferred.

La portada de Toss Bank cambia a menudo, así que si la abres ahora los números pueden ser un poco distintos. Los números de este texto se midieron el 20 de noviembre de 2026.

## La columna Size

Con el filtro Img activado, al pulsar la cabecera de la columna Size se ordenan de mayor a menor. Arriba del todo estaba el banner superior, y debajo se agrupaban las miniaturas de las tarjetas del feed.

![El panel Network de la portada de Toss Bank con el filtro Img activado y ordenado por Size. El Initiator del banner de arriba es Parser, y el de las miniaturas de tarjeta de debajo es Script](1.png?w=720)

Ambos eran originales mucho más grandes que el tamaño con que se dibujan en pantalla. El original del banner superior es de 5120x2800, pero en pantalla se dibuja a 1600x1000. El original de la miniatura de tarjeta es de 3200x2160, pero en pantalla se dibuja a 302x170. Incluso tomando como referencia una pantalla que dibuja el doble de píxeles, como una Retina, a la tarjeta le bastan 604px de ancho, y aun así descarga una de 3200px.

También llamaba la atención un SVG de logo de 2MB. Era porque dentro del archivo había dos PNG incrustados en base64.

Hasta aquí es la historia habitual de optimización de imágenes. Pero la columna Initiator muestra que las miniaturas de las tarjetas no las pidió el `<img>` de la pantalla, sino JavaScript.

## La columna Initiator

La columna Initiator muestra quién creó la petición. El banner dice Parser. Significa que el navegador, mientras leía el HTML, encontró una etiqueta `<img>` y la pidió.

Las miniaturas de las tarjetas dicen Script. Significa que JavaScript envió la petición mientras se ejecutaba.

Las tarjetas que se ven en pantalla son claramente `<img>`, así que ¿por qué Script? Si haces clic en la petición y abres la pestaña Initiator, aparece el orden de llamadas del código por el que pasó esta petición.

![La pestaña Initiator de la misma petición. El orden de llamadas que creó la petición aparece dividido en tres grupos: Image, setTimeout y await in fetch](2.png?w=720)

Si se lee de abajo arriba, es el orden en que ocurrió. Una función que esperaba datos continúa su ejecución (`await in fetch`), cambia el estado y programa un temporizador (`setTimeout`). Cuando salta el temporizador, la función `T` pone la dirección en una imagen (`Image`). Si haces clic en `index-8989962b29fa3f03.js:1` de la primera línea, el panel Sources abre ese código.

## El original descargado para leer un píxel

Esto es lo que hace la función `T`.

1. Descarga el original de la miniatura de la tarjeta con `new Image()`
2. Dibuja la imagen descargada en un canvas del mismo tamaño
3. Lee un píxel cerca de la esquina superior derecha
4. Usa ese color como color de fondo de la tarjeta

Es código para rellenar el fondo de la tarjeta con el color del borde de la miniatura. Pero para leer un píxel descarga entero el original de 3200x2160. En la primera pantalla se descargaron así 24 miniaturas, 27MB. Son dos tercios de los 40MB de imágenes.

![Diagrama de la misma imagen original pedida por dos caminos. El img de la tarjeta la pide cuando se acerca a la pantalla, y el new Image() del script pide las 24 de golpe, las dibuja en un canvas y lee un píxel](3.png?w=720)

El problema no es solo lo que se descarga. Al dibujar una imagen de 3200x2160 en un canvas del mismo tamaño, según el cálculo se crea en memoria una imagen de unos 27MB. Y esto se repite con cada miniatura.

## Peticiones que lazy no frenó

El `<img>` de las tarjetas lleva `loading="lazy"`. Significa que no descargue la imagen hasta que se acerque a la pantalla. Aun así, en la primera pantalla se descargaron las 24.

Es porque lazy solo aplaza la petición de esa etiqueta `<img>`. Si JavaScript pide la misma dirección por su cuenta, se descarga enseguida, sin importar lazy.

Según el criterio del `<img>`, había 12 tarjetas a las que todavía no les tocaba descargarse. [Chrome descarga por adelantado las imágenes lazy cuando entran a menos de 1,250px por debajo de la pantalla](https://web.dev/articles/browser-level-image-lazy-loading), y estas tarjetas están más abajo todavía. El script descargó antes estas 12, 17MB. En pantalla de móvil las tarjetas se colocan una por fila y más de ellas quedan fuera de la pantalla, así que lo descargado por adelantado subió a 24MB.

El banner superior también descargaba imágenes que no se ven. En pantalla de móvil descargaba cuatro banners de escritorio, 10MB, y en escritorio cuatro banners de móvil, 1.4MB. Es porque, aunque esté oculto con `display: none`, el navegador descarga igualmente un `<img>`.

## Números medidos con Disable cache

Si activas Disable cache en el panel Network, la página se descarga sin usar la caché. [La documentación de Chrome](https://developer.chrome.com/docs/devtools/network/reference) presenta esta función como una forma de emular a un visitante que llega por primera vez, por eso se suele activar al medir el rendimiento de la primera visita. Al activarla en la portada de Toss Bank y medir de nuevo, los 42MB subieron a 52MB.

![Con Disable cache activado, las mismas miniaturas se descargan dos veces, como Parser y como Script, y la transferencia de la fila inferior sube a 52MB](4.png?w=720)

Los 10MB de más son las mismas miniaturas descargadas dos veces. Con la caché activa, el `<img>` que llega después reutiliza tal cual la miniatura que el script ya descargó. Si activas Disable cache, también se bloquea esa reutilización y el mismo archivo se descarga otra vez. Las filas en las que el mismo nombre de archivo aparece dos veces, como Parser y como Script, son ese caso.

Pero incluso un visitante que llega por primera vez usa la caché dentro de la misma página. La caché está vacía, pero eso no significa que no haya caché. Por eso, en una página que pide dos veces el mismo archivo, el valor medido con Disable cache activado sale mayor que el de una primera visita real.

Para medir la primera visita en una página así, haz clic derecho en la lista de peticiones, vacía la caché con Clear browser cache y recarga con Disable cache desactivado. Medido así, salieron los mismos 42MB que al abrir la página por primera vez.

## Una demo con la misma estructura

La portada de Toss Bank cambia sin parar, así que monté la misma estructura como [demo](https://github.com/jiji-hoon96/blog-labs/tree/main/image-color-sampling) y volví a medir. Tiene 24 imágenes grandes de tarjeta y solo cambia, de tres maneras, cómo se decide el color de fondo. El código que lee el color funciona igual que la `T` de Toss Bank.

```js
async function sampleColor(src, x, y) {
  const img = await new Promise((ok) => {
    const i = new Image();
    i.crossOrigin = 'anonymous';
    i.onload = () => ok(i);
    i.onerror = () => ok(null);
    i.src = src;
  });
  if (!img) return null;
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const [r, g, b] = ctx.getImageData(img.width - x, y, 1, 1).data;
  return { r, g, b };
}
```

- **Leer del original**: lee el color de la imagen original, como Toss Bank
- **Leer de una miniatura**: lee el color de una miniatura pequeña de 64x43
- **Color precalculado**: calcula el color por adelantado y lo recibe como JSON

Lo descargado fue 16.8MB al leer del original, 8.0MB al leer de una miniatura y 7.9MB con el color precalculado. Leer del original descarga incluso las tarjetas lejos de la pantalla, así que se duplica. Leer de una miniatura pequeña solo añade 0.1MB. Con Disable cache activado, solo leer del original subió, hasta 24.7MB.

## Resumen

De los 42MB que descarga la portada de Toss Bank, 40MB eran imágenes, y de ellos 27MB eran imágenes originales que el script descargó para leer un píxel del color de fondo de las tarjetas. Como estas peticiones las envió JavaScript, `loading="lazy"` no pudo frenarlas, y por eso incluso las tarjetas lejos de la pantalla se descargaron en la primera pantalla.

Para encontrarlo hicieron falta pocas funciones. Vi el total con la fila de resumen inferior, dejé solo las imágenes con el filtro Img y ordené por Size para ver primero las más grandes. Hasta ahí solo sabía que las imágenes eran grandes. Por qué se descargaban lo supe solo al abrir Initiator.

En tu servicio también, me gustaría que activaras el filtro Img, ordenaras por Size y miraras si el Initiator de las imágenes de arriba es Parser o Script. Si es Script, a esa petición no le sirven ni `loading="lazy"` ni `srcset`.

:::ref
- [docs] [MDN, Allowing cross-origin use of images and canvas](https://developer.mozilla.org/en-US/docs/Web/HTML/How_to/CORS_enabled_image)
- [docs] [Chrome DevTools, Inspect network activity](https://developer.chrome.com/docs/devtools/network)
:::
