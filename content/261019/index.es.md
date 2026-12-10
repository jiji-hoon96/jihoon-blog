---
emoji: 🔤
title: 'Subsets de fuentes web coreanas y next/font'
seoTitle: 'Fuentes web coreanas: subsets, next/font y font-display'
date: '2026-10-19'
updatedAt: '2026-12-10'
categories: frontend rendimiento
description: 'Medí una página coreana con cuatro fuentes en TTF, woff2, subsets, Google y next/font. Los subsets bajaron de 17MB a 0,6MB; el resto casi no cambió.'
keywords: 'optimización de fuentes web, fuentes web coreanas, unicode-range, woff2, subset de fuentes, fuentes variables, next/font, font-display, autoalojar Google Fonts, particionado de caché, Noto Sans KR'
locale: es
translationOf: '261019'
sourceHash: 0c9ecb2ca55e9932452457bacc244196133643ca762ed4a33958b8423034dc1a
---

Hay muchas formas de enviar fuentes web coreanas más ligeras. Las que más se mencionan son pasar a woff2, dividir en subsets, cargar directamente desde los servidores de Google, usar `next/font` y elegir un valor de `font-display`. Tomé una página en coreano que usa cuatro fuentes, la desplegué por separado con cada uno de estos métodos y medí cuántos datos de fuentes descarga y cuánto tarda en recibirlos todos.

Para empezar por el resultado: lo único que marcó la diferencia fueron los subsets. La transferencia de fuentes bajó de 17MB a 0,6MB, y en una conexión móvil lenta lo que tardaba 18 segundos pasó a 2. Los demás métodos dieron diferencias más pequeñas que la variación que aparece al abrir varias veces la misma página. Así que, si quieres reducir tus fuentes web, mira primero los subsets.

La demo y los scripts de medición están en [jiji-hoon96/blog-labs](https://github.com/jiji-hoon96/blog-labs/tree/main/web-fonts), y puedes abrir tú mismo las páginas desplegadas en [hooninedev-web-fonts.netlify.app](https://hooninedev-web-fonts.netlify.app/full-d-google/).

## Una página con cuatro fuentes

La página de prueba es una copia tal cual del cuerpo del [artículo sobre overlay-kit](/260921) de este blog. Elegí un artículo real en lugar de un ejemplo corto porque la cantidad de fuente coreana que se descarga depende de los caracteres que aparecen en la página.

![Fuentes por zona de la página de prueba. Los títulos usan Noto Serif KR, el cuerpo Inter y Noto Sans KR, y el código JetBrains Mono](1.png?w=720)

Como se ve a menudo en los blogs técnicos, la página reparte el texto entre cuatro fuentes. El cuerpo usa Inter para el alfabeto latino y Noto Sans KR para el coreano, en cuatro pesos. Los títulos usan Noto Serif KR, de la familia con serifa (Myeongjo), y el código la monoespaciada JetBrains Mono. Contando pesos y estilos, la página necesita once archivos de fuente.

## Subsets

Un subset es una fuente dividida en archivos pequeños por rango de caracteres. En este artículo llamo fragmento a cada uno de esos archivos.

El navegador no descarga una fuente en cuanto lee el CSS. La descarga cuando, al dibujar el texto, necesita esa fuente. Y si el CSS indica con `unicode-range` qué caracteres contiene cada archivo de fuente, solo descarga los fragmentos que contienen caracteres usados en la página. La [especificación CSS Fonts](https://www.w3.org/TR/css-fonts-4/#unicode-range-desc) lo define así.

Abajo está la regla de un fragmento usado en este experimento. Contiene caracteres coreanos frecuentes como `U+ac00` (가), `U+c774` (이) y `U+d558` (하), junto con parte del alfabeto latino.

```css
@font-face {
  font-family: 'Noto Sans KR';
  font-style: normal;
  font-weight: 300 700;
  font-display: swap;
  src: url(nskr-119.woff2) format('woff2');
  unicode-range: U+20-22, U+27-2a, U+2c-38, U+3a-3b, U+3f, U+41-47, U+4a-4c, U+4f-5d, U+61-7b, U+7d, U+a1, U+ab, U+ae, U+b7, U+bb, U+bf, U+2013-2014, U+201c-201d, U+2122, U+ac00, U+ace0, U+ae30, U+b2e4, U+b85c, U+b9ac, U+c0ac, U+c2a4, U+c2dc, U+c774, U+c778, U+c9c0, U+d558;
}
```

![Una fuente dividida en varios fragmentos, de los que solo se descargan los que contienen caracteres usados en la página](2.png?w=720)

Con las fuentes coreanas esta diferencia es inevitablemente grande. Noto Sans KR contiene 23.000 caracteres, hanja incluidos. Sin subsets, para dibujar un solo artículo descargas todos esos caracteres.

## Las cinco páginas comparadas

Hice cinco copias de la misma página cambiando solo la forma de enviar las fuentes. El punto de partida es Google Fonts. Google entrega fuentes distintas según el navegador que las pide. A los clientes que no reconoce como navegador, como curl, les da un archivo TTF por peso; al Chrome más reciente le da woff2 dividido en fragmentos.

- **A (TTF)**: subí tal cual los archivos TTF que da Google
- **B (woff2)**: solo convertí a woff2 los TTF de A. Sin subsets
- **C (fragmentos cortados a mano)**: corté los TTF de A con los mismos rangos de caracteres que Google. Cada peso se corta por separado
- **D (respuesta de Google)**: subí tal cual el CSS y los fragmentos que Google da al Chrome más reciente
- **D-range**: igual que D, pero pidiendo los pesos como un rango en lugar de enumerarlos uno a uno

De A a B solo cambia el formato de archivo, y de B a C solo cambian los subsets. Así se puede ver por separado cuánto ahorró cada cosa. Las cinco copias están en el mismo sitio de Netlify, para que no se mezclen diferencias por descargar desde lugares distintos.

## Cuántos datos de fuentes se descargan

Esto es lo que descarga cada una de las cinco copias.

| Página | Archivos de fuente | Transferencia de fuentes |
|---|---|---|
| A. TTF | 11 | 17.2MB |
| B. woff2 | 11 | 12.0MB |
| C. Fragmentos cortados a mano | 58 | 679kB |
| D. Respuesta de Google | 28 | 579kB |
| D-range | 28 | 579kB |

Al pasar a woff2, 17MB se convierten en 12MB, y al dividir en subsets, en 0,7MB. La mayor parte del ahorro vino de los subsets.

### TTF y woff2

En A, un solo archivo de fuente coreana supera los 2,8MB. Da igual cuántos caracteres tenga la página: el archivo contiene los 23.000.

![Panel Network de la página A. Descarga once archivos TTF, 17.206kB en total](3.png?w=720)

El archivo más grande era la fuente de los títulos. Noto Serif KR sola pesa 4,9MB, y el único coreano que dibuja son los 50 caracteres de nueve títulos.

Si se pasa a woff2 como en B, baja un 30% hasta 12MB. Aun así, se descargan 12MB para dibujar un artículo. Cada archivo contiene todos los caracteres, así que cambiar el formato no cambia cuántos caracteres se descargan.

![El mismo panel para la página B. Descarga once archivos woff2, 12.045kB en total](4.png?w=720)

Este 30% depende de cómo envía el servidor los TTF. Netlify los enviaba comprimidos, así que A ya ocupaba menos de la mitad de su tamaño original. Si tu servidor envía los TTF sin comprimir, el usuario descarga el tamaño descomprimido completo, 40MB. Para saber cuál es tu caso, mira la cabecera de respuesta Content-Encoding en el panel Network.

### C, dividido en subsets

C corta los mismos TTF según los rangos de caracteres que usa Google. La fuente coreana queda en 124 fragmentos: los 2.000 caracteres más usados se reparten en 20 fragmentos y el resto en 100. El equipo de Google Fonts explicó este criterio en [el artículo que anunciaba el soporte para japonés](https://developers.googleblog.com/en/google-fonts-launches-japanese-support/).

![El mismo panel para la página C ordenado por nombre. Descarga unos cuantos fragmentos por peso, 58 en total, con 679kB](5.png?w=720)

El CSS tiene 661 reglas de fragmentos, pero el navegador solo descargó 58. La mayoría son fragmentos con caracteres frecuentes. La fuente de los títulos, que pesaba 4,9MB, quedó en 6 fragmentos con los 50 caracteres de los títulos, 113kB.

A veces un solo carácter obliga a descargar un fragmento entero. En esta página, el único carácter que cae en el fragmento 56 es "눴", de "나눴다" ("dividió"), y por ese único carácter se descargó el fragmento.

### D, usando la respuesta de Google

D descarga el mismo rango que C, pero con la mitad de archivos. Es porque los fragmentos de Google son fuentes variables (variable fonts). Una fuente variable es una fuente en la que un solo archivo puede dibujar varios pesos.

![El mismo panel para la página D. Descarga 28 fragmentos, 579kB en total](6.png?w=720)

C descargaba fragmentos separados para cada uno de los cuatro pesos de Noto Sans KR, 46 en total. D dibuja los cuatro pesos con un solo fragmento, así que le bastan 19.

Pero la cantidad descargada bajó menos de lo esperado. Un fragmento variable pesa casi el doble que uno de un solo peso. Por eso, mirando solo Noto Sans KR, los archivos bajaron de 46 a 19, pero la descarga pasó de 441kB a 370kB, solo un 16% menos.

D-range descarga los mismos archivos de fuente que D. Si se piden los pesos como rango, Google escribe una regla CSS por fragmento en lugar de una por peso, así que solo se reduce el CSS. Con compresión esa diferencia casi desaparece, así que en cuanto a descarga se puede considerar igual que D.

## El tiempo

Como las cantidades descargadas eran distintas, los tiempos también lo fueron en la misma medida. Usé el ajuste Fast 4G de las herramientas de desarrollo de Chrome para simular una conexión móvil lenta y medí el tiempo hasta que llegó la última fuente.

![Momento en que llegó la última fuente con Fast 4G. A tarda 18,5 segundos, B 13,2 segundos y C, D y D-range alrededor de 2 segundos](9.png?w=720)

A tardó 18,5 segundos y B 13,2 segundos. Es casi lo mismo que la cantidad descargada dividida por la velocidad de la conexión. C, D y D-range, que tienen subsets, rondaron los 2 segundos. Pasar a woff2 ahorró 5 segundos; los subsets, 11.

No pude ordenar C, D y D-range. Al abrir varias veces la misma página, cada vez variaba entre 1,5 y 3 segundos, y esa variación era mayor que las diferencias entre páginas.

La mayor parte de la variación venía de las veces en que el archivo no estaba en la CDN de Netlify y había que ir hasta el servidor de origen. Por eso comparo C y D solo por cantidad descargada y número de archivos.

Todas estas páginas usan `font-display: swap`. Es el ajuste que indica dibujar primero con otra tipografía hasta que llegue la fuente. Así que incluso los usuarios de A empiezan a leer en 1 segundo, y durante los 17 segundos siguientes la forma de las letras va cambiando a medida que llegan las fuentes.

## El costo de los subsets

Los subsets también tienen costos.

Primero, el CSS crece. El CSS de fuentes de A pesa 0,4kB, mientras que el de C y D pesa 107kB. Es porque cada una de las 661 reglas escribe su propio rango de caracteres.

El navegador no dibuja la pantalla hasta descargar todo este CSS. Por eso, si lo alojas tú, conviene comprimir el CSS a fondo de antemano. En este CSS, el tamaño que envió Netlify y el tamaño precomprimido al nivel máximo se diferenciaban en un factor de siete.

También aumenta el número de peticiones. Los 11 archivos pasaron a 58. Desde HTTP/2 se envían muchas peticiones a la vez por una sola conexión, así que el costo de una petición más es pequeño, pero no es cero.

Los caracteres fuera de los rangos no se dibujan con la fuente web. Los rangos de Google no cubren todos los caracteres de Noto Sans KR, y lo que queda fuera es sobre todo hanja de uso poco frecuente. En esta página no tuvo efecto, pero si tu servicio mezcla hanja en nombres de personas o lugares, conviene comprobarlo.

En pantallas donde los caracteres llegan después, como un campo de texto o un chat, el fragmento de un carácter nuevo se descarga cuando aparece ese carácter. Al pasar al siguiente artículo también pueden descargarse fragmentos nuevos. Lo medido en la primera pantalla no es todo.

## Cómo aplicar subsets

Si usas Google Fonts, basta con enlazar tal cual la URL del CSS de Google. `next/font/google` de Next.js también descarga esta respuesta al compilar y la sirve desde tu propio sitio.

Si alojas las fuentes tú, paquetes npm como Fontsource traen los subsets incluidos. `@fontsource/noto-sans-kr` está dividido con los mismos rangos que Google, como C, y `@fontsource-variable/noto-sans-kr` son fragmentos variables, como D. La estructura ha cambiado entre versiones en algún momento, así que es más seguro abrir el CSS de la versión que uses y comprobar que tiene `unicode-range`.

Si la fuente no está en Google, córtala tú. Es el caso de C. Con la herramienta de fuentes fontTools se corta por rangos, se guarda cada pieza como woff2 y se escribe una regla por fragmento con su `unicode-range`. Ese script está en `scripts/` del repositorio de la demo.

Para ver en qué estado está tu servicio, activa el filtro Font en el panel Network. Si hay un archivo de varios MB por peso, no hay subsets. Si hay muchos fragmentos de unas decenas de kB, estás usando subsets. En los servicios reales los nombres de archivo son hashes, así que no se puede saber por el nombre; mira el tamaño y la cantidad.

## Cargar directamente desde Google

Las decisiones posteriores a los subsets apenas cambian cuánto se descarga. Lo que cambian es desde dónde y cuándo se descargan las fuentes. La primera es si cargarlas directamente desde los servidores de Google o servirlas desde tu propio sitio.

Si enlazas tal cual la URL del CSS de Google, el navegador tiene que abrir conexiones nuevas con dos servidores de Google. Para ver ese costo hice dos páginas más que cargan las mismas fuentes que D directamente desde Google. Una solo enlaza el CSS, y la otra añade `preconnect`, que abre la conexión por adelantado.

| Página | Transferencia de fuentes | Llegada de la última fuente |
|---|---|---|
| D, servida desde el propio sitio | 579kB | 1,74 s |
| Cargada directamente desde Google | 576kB | 1,73 s |
| Cargada directamente desde Google, con preconnect | 576kB | 1,76 s |

Las tres fueron casi iguales. Se midieron otro día que la figura anterior, así que el valor de D también es distinto; compara solo dentro de esta tabla.

![Orden de conexiones al servir desde el propio sitio y al cargar directamente desde Google](11.png?w=720)

No es que no hubiera costo de conexión. La primera conexión al servidor de CSS de Google tardó entre 0,1 y 0,2 segundos. En cambio, la conexión al servidor de fuentes no tardó nada. Google pone en la respuesta del CSS una cabecera que indica conectar de antemano con el servidor de fuentes, así que el navegador abre esa conexión mientras descarga el CSS.

Eso sí, esta medición hace que el costo de añadir conexiones parezca pequeño. El ajuste Fast 4G solo añade latencia a cada petición; no ralentiza el proceso de establecer una conexión. En una conexión realmente lenta, un sitio más al que conectarse cuesta más.

Antes, cargar directamente desde Google tenía una ventaja. Como muchos sitios usaban las mismas URL de fuentes de Google, una fuente ya descargada en otro sitio podía reutilizarse desde la caché.

Ya no. [Desde la versión 86, Chrome divide la caché por sitio](https://developer.chrome.com/blog/http-cache-partitioning), así que, aunque la URL sea la misma, otro sitio la vuelve a descargar. Cuando abrí la misma página desde otro sitio, descargó de nuevo las 28 fuentes desde cero.

## next/font

`next/font` toma estas decisiones por ti al compilar. Descarga el CSS y las fuentes de Google y los sirve desde tu propio sitio, hace que las fuentes se descarguen por adelantado (preload) y ajusta el tamaño de la tipografía de reserva que se usa antes de que llegue la fuente para que coincida con la fuente web. El CSS y los fragmentos que trae de Google son casi los mismos que en D. Pero la cursiva de Inter llegó como archivo variable en lugar del archivo estático de D y pesó 26kB más, y el fragmento latino de Noto Sans KR que se descarga por adelantado sumó otros 26kB, así que se descargaron 631kB, 52kB más que en D.

Hice una página de Next.js con el mismo texto y, al medirla, la última fuente llegó a los 1,81 segundos. Son 0,07 segundos de diferencia con D en la tabla anterior, menos que la variación entre cargas repetidas. Es porque, en una página coreana, el preload y el ajuste de la tipografía de reserva no se aplican al coreano.

El preload solo se aplica a los fragmentos latinos. Es porque `next/font` no deja elegir coreano en su opción `subsets`. Aun así, el coreano no se pierde. `subsets` solo decide qué fragmentos se descargan por adelantado; los fragmentos coreanos siguen en el CSS como están.

De hecho, entre los fragmentos precargados, el fragmento latino de Noto Sans KR era un archivo que esta página no necesitaba. Los caracteres latinos los dibuja Inter, que va primero en la lista.

El ajuste de la tipografía de reserva también se aplica solo al alfabeto latino. `next/font` ajusta los tamaños tomando Arial como base, y Arial no tiene coreano. Por eso el coreano se dibuja primero sin ajuste en Apple SD Gothic Neo, la fuente coreana predeterminada de macOS.

Aun así, hay motivos para usar `next/font`. El [anuncio de Next.js 13](https://nextjs.org/blog/next-13), al presentar esta herramienta, destacó que el navegador no envía ni una sola petición a Google. A principios de ese mismo año, un [tribunal regional de Múnich](https://www.gesetze-bayern.de/Content/Document/Y-300-Z-GRURRS-B-2022-N-612), en Alemania, consideró ilegal que un sitio web pasara a Google sin consentimiento la dirección IP de sus visitantes al cargar Google Fonts. Si sirves desde tu propio sitio, este problema no aparece.

La ventaja de compartir caché también ha desaparecido, así que es mejor servir desde tu propio sitio. Pero hacer a mano el trabajo de descargar la respuesta de Google, cambiar las URL, añadir preload y ajustar la tipografía de reserva exige varios scripts, como en la demo de este artículo. `next/font` reduce ese trabajo a una sola llamada a una función.

## La pantalla cuando la fuente llega tarde

`font-display` decide qué dibujar antes de que llegue la fuente. Si no lo pones, [Chrome y Firefox esperan la fuente y no dibujan texto durante hasta 3 segundos](https://web.dev/articles/font-best-practices). El CSS de Google también da reglas sin este ajuste si no añades `display=swap` a la URL.

`swap` dibuja primero con la tipografía de reserva y la cambia cuando llega la fuente. Si al cambiar difieren el ancho de las letras o la altura de línea, los párrafos se desplazan. El valor que mide ese desplazamiento es el CLS.

D, con `swap`, tuvo un CLS de alrededor de 0,02, muy por debajo del 0,1 que [web.dev](https://web.dev/articles/cls) considera bueno. El CLS fue el mismo con el ajuste de la tipografía de reserva de `next/font` activado o desactivado. Los caracteres latinos a los que se aplica el ajuste no tenían nada que ver con el desplazamiento.

Si cambias a `optional`, el desplazamiento baja casi a 0. A cambio, quien visita por primera vez ve la tipografía de reserva todo el tiempo, incluso después de descargar la fuente. Según [la especificación](https://www.w3.org/TR/css-fonts-4/#font-display-desc), `optional` no usa en esa página una fuente que no esté lista cuando se dibuja la primera pantalla. La fuente descargada queda en la caché y se usa en la siguiente visita.

Así que eliges entre aceptar un pequeño desplazamiento con `swap` o mostrar la tipografía de reserva en la primera visita con `optional`. Este CLS se midió con la tipografía de reserva de macOS, así que puede ser distinto con Malgun Gothic en Windows.

## Las fuentes de servicios coreanos

Abrí la página de inicio de algunos servicios coreanos como si los visitara por primera vez y medí cuántas fuentes descargan.

| Servicio | Fuentes | Subsets | Transferencia de fuentes |
|---|---|---|---|
| Musinsa | Pretendard, cuatro pesos | No | 3.3MB |
| Toss | Toss Product Sans, cuatro pesos | No | 2.0MB |
| Web corporativa de Kakao | Dos tipografías de Kakao, dos pesos cada una | No | 1.4MB |
| Kurly | Pretendard fuente variable | Sí | 501kB |
| Daangn | Pretendard fuente variable | Sí | 262kB |

![Transferencia de fuentes en la primera visita a la página de inicio de servicios coreanos. Los tres sin subsets en gris, los dos que usan subsets en azul](12.png?w=720)

Los tres sin subsets están en el mismo estado que B en este artículo. Usan woff2, pero un archivo contiene todos los caracteres de un peso. Kurly y Daangn usan un CSS que divide Pretendard en fragmentos, así que solo descargan los fragmentos con caracteres usados en la página.

Calculado a velocidad Fast 4G, 3,3MB son algo más de 3 segundos y 262kB son 0,3 segundos. Es más de diez veces la diferencia entre cargar directamente desde Google o no, o añadir preload o no. Eso sí, el modelo de un archivo por peso también se sirve desde la caché en la siguiente visita una vez descargado, así que en servicios con muchos usuarios recurrentes la diferencia se reduce.

## Resumen

Una fuente sin subsets descarga todos los caracteres, use la página los que use. En esta página con cuatro fuentes eso fue 12MB y 13 segundos incluso con woff2. Al dividir en subsets, la descarga se redujo a los caracteres usados en la página: 0,6MB y 2 segundos.

Las decisiones posteriores a los subsets casi no cambiaron el tiempo. Cargar directamente desde Google, añadir preload o ajustar la tipografía de reserva dio menos diferencia que abrir varias veces la misma página. Así que esas decisiones se pueden tomar con otros criterios. Pensando en la privacidad y en la caché, es mejor servir desde tu propio sitio, y `next/font` es la herramienta que te quita ese trabajo.

Algunos grandes servicios coreanos todavía envían un archivo grande por peso, sin subsets. Me gustaría que activaras el filtro Font en el panel Network de tu servicio y miraras si hay archivos de fuente de varios MB. Si los hay, mira los subsets antes que `next/font` o el preload.

:::ref
- [docs] [MDN, unicode-range](https://developer.mozilla.org/en-US/docs/Web/CSS/@font-face/unicode-range)
- [repo] [Fontsource](https://github.com/fontsource/fontsource)
- [docs] [fontTools, pyftsubset](https://fonttools.readthedocs.io/en/latest/subset/index.html)
- [article] [HTTP Archive, capítulo de fuentes del Web Almanac 2024](https://almanac.httparchive.org/en/2024/fonts)
:::
