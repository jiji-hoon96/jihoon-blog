---
emoji: 🧬
title: "La diferencia entre LZ77 y LZ78"
seoTitle: "LZ77 vs LZ78: ventana deslizante, diccionario y DEFLATE"
date: "2024-07-01"
updatedAt: "2026-12-10"
categories: curiosidades software
description: "LZ77 y LZ78 cambian repeticiones por referencias cortas. Comprimimos la misma cadena con ambos para ver qué los separa y por qué zip y gzip vienen de LZ77."
keywords: "LZ77, LZ78, diferencia LZ77 LZ78, algoritmo LZ77, compresión sliding window, LZW, cómo funciona DEFLATE, compresión basada en diccionario"
locale: es
translationOf: '240701'
sourceHash: b647ac2e9b3a1349ab99a9223479d4270f79fe4f7f12fd0140eee37821316357
---

LZ77 y LZ78 reducen el tamaño de los datos cambiando los fragmentos repetidos por una referencia corta que dice "eso que vimos antes". La diferencia está en dónde guardan "lo que vimos antes". LZ77 usa como diccionario, tal cual, los datos por los que acaba de pasar. LZ78 numera cada fragmento que ve y lo guarda aparte.

Este artículo explica esa diferencia comprimiendo la misma cadena de las dos maneras. También explica por qué zip, gzip y zstd, los formatos que usamos hoy, salieron todos del lado de LZ77.

Cuando comparas en qué formato comprimir los artefactos de build, acabas remontándote a estos dos algoritmos. Por eso quiero dejarlos ordenados por separado.

## Compresión basada en diccionario

La compresión sin pérdida es la que, al descomprimir, devuelve exactamente el original, sin un solo bit distinto. Las imágenes y el audio aguantan que se emborronen un poco, así que usan compresión con pérdida. El código fuente y los artefactos de build no admiten ni un carácter distinto, así que usan compresión sin pérdida.

La compresión sin pérdida reduce el tamaño buscando las partes que se repiten dentro de los datos y escribiéndolas de forma más corta. La familia más usada de este tipo es la compresión basada en diccionario.

Por ejemplo, si la palabra "Linux" aparece 100 veces, a partir de la segunda no vuelves a escribir la palabra, sino una referencia corta que apunta a "ese fragmento que vimos antes". Si la referencia es más corta que la palabra original, el conjunto se hace más pequeño. El lugar que permite volver a encontrar los fragmentos vistos se llama diccionario.

Jacob Ziv y Abraham Lempel propusieron este enfoque por primera vez en un [artículo](https://doi.org/10.1109/TIT.1977.1055714) de 1977 (LZ77) y, al año siguiente, presentaron otro método en un [segundo artículo](https://doi.org/10.1109/TIT.1978.1055934) (LZ78). LZ viene de las iniciales de sus apellidos. DEFLATE, LZMA, LZ4 y Zstd, que llegaron después, partieron todos de estos dos algoritmos.

## La sliding window de LZ77

LZ77 no construye un diccionario aparte. Usa como diccionario, tal cual, un tramo fijo de los datos que acaba de comprimir. Ese tramo se llama sliding window (ventana deslizante), porque la ventana avanza tanto como los datos procesados.

El compresor busca si la parte que va a comprimir ya apareció en algún lugar dentro de la ventana. Si es así, sustituye esa parte por tres valores: (distancia, longitud, siguiente carácter). Significa: retrocede tantos caracteres, copia tantos y luego añade este carácter.

Al comprimir `"banana_banana"` de esta forma salen cinco tokens.

```text
(0,0,b) (0,0,a) (0,0,n) (2,3,_) (7,5,a)
```

Los tres primeros son caracteres vistos por primera vez, así que no hay nada que copiar y solo contienen el carácter. El segundo `"banana"` se resuelve con un solo token, el último, `(7,5,a)`. Significa "retrocede 7 caracteres, copia 5 y añade `a`". No copia los seis caracteres porque el código de ejemplo de este artículo está escrito para dejar siempre el último carácter de la entrada en la posición de "siguiente carácter".

`(2,3,_)` parece un poco raro. Dice retroceder 2 caracteres y copiar 3, pero 2 caracteres atrás solo hay 2 caracteres. Aun así funciona. La copia se hace carácter a carácter, así que al copiar el tercero se vuelve a leer el carácter que se acaba de copiar.

| Paso | Carácter leído | Salida |
|---|---|---|
| Inicio | Ninguno | `ban` |
| Copia 1 | La `a` de 2 caracteres atrás | `bana` |
| Copia 2 | La `n` de 2 caracteres atrás | `banan` |
| Copia 3 | La `a` escrita en la copia 1 | `banana` |
| Siguiente carácter | El `_` del token | `banana_` |

LZ77 no envía el diccionario por separado. El lado que descomprime también construye por sí mismo la misma ventana a medida que descomprime desde el principio. El diccionario son, sin más, los datos que acaba de descomprimir.

A cambio, la distancia a la que puede apuntar una referencia tiene un límite. DEFLATE, que usan zip y gzip, solo puede apuntar hasta 32KB atrás según el [RFC 1951](https://www.rfc-editor.org/rfc/rfc1951). Una ventana grande capta repeticiones más alejadas y hace la salida más pequeña, pero usa más memoria y tiene más candidatos que revisar, así que suele ser más lenta.

## El diccionario explícito de LZ78

LZ78 construye un diccionario aparte en lugar de una ventana. Da un número a cada fragmento que ha visto, lo mete en el diccionario y, cuando el mismo fragmento vuelve a aparecer, lo sustituye por ese número.

Un token tiene dos valores: (número de diccionario, siguiente carácter). El compresor busca la entrada del diccionario que coincide en mayor longitud y emite su número y el carácter inmediatamente siguiente. Después añade "entrada coincidente + siguiente carácter" al diccionario como entrada nueva. Así el diccionario crece de carácter en carácter.

Al comprimir la misma `"banana_banana"` con LZ78 salen ocho tokens, y en el diccionario se acumulan siete entradas.

```text
토큰 (0,b) (0,a) (0,n) (2,n) (2,_) (1,a) (3,a) (7,)
사전 1:b 2:a 3:n 4:an 5:a_ 6:ba 7:na
```

El segundo `"banana"` se divide en tres tokens: `ba`, `na`, `na`. Es la parte que LZ77 resolvió con un solo token. Como las entradas del diccionario solo se alargan un carácter cada vez, hay que ver la misma palabra varias veces para que exista una entrada larga. El último, `(7,)`, es el caso en que la entrada ha terminado y no queda siguiente carácter que añadir.

LZ78 tampoco envía el diccionario. El lado que descomprime añade entradas en el mismo orden que el compresor mientras lee los tokens, así que se reconstruye el mismo diccionario.

Puedes generar tú mismo los tokens de arriba con el código de abajo. Guárdalo en un archivo y ejecútalo con `node`. Los dos decodificadores reciben solo los tokens, no el diccionario.

```js
// LZ77: (거리, 길이, 다음 문자). 가장 긴 일치를 고르고, 겹친 복사를 허용한다
function lz77(s, win = 4096) {
  const out = []
  let i = 0
  while (i < s.length) {
    let best = { d: 0, l: 0 }
    for (let j = Math.max(0, i - win); j < i; j++) {
      let l = 0
      // 입력의 마지막 글자는 매치에 넣지 않고 다음 문자로 남긴다
      while (i + l < s.length - 1 && s[j + l] === s[i + l]) l++
      if (l > best.l) best = { d: i - j, l }
    }
    out.push([best.d, best.l, s[i + best.l]])
    i += best.l + 1
  }
  return out
}

// LZ78: (사전 인덱스, 다음 문자). 인덱스 0 은 빈 문자열이다
function lz78(s) {
  const dict = new Map()
  const out = []
  let w = ''
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (dict.has(w + c)) {
      if (i < s.length - 1) { w += c; continue }
      out.push([dict.get(w + c), '']) // 입력이 끝나 다음 문자가 없다
      break
    }
    out.push([w ? dict.get(w) : 0, c])
    dict.set(w + c, dict.size + 1)
    w = ''
  }
  return { out, dict: [...dict.keys()] }
}

// 두 디코더 모두 토큰만 받는다. 사전은 전달받지 않는다
function unlz77(tokens) {
  let o = ''
  for (const [d, l, c] of tokens) {
    for (let k = 0; k < l; k++) o += o[o.length - d] // 방금 쓴 글자도 다시 읽는다
    o += c
  }
  return o
}
function unlz78(tokens) {
  const dict = ['']
  let o = ''
  for (const [i, c] of tokens) {
    const entry = dict[i] + c
    o += entry
    dict.push(entry) // 인코더와 같은 순서로 사전을 다시 쌓는다
  }
  return o
}

const s = 'banana_banana'
const a = lz77(s)
const b = lz78(s)
console.log('LZ77', a.map(([d, l, c]) => `(${d},${l},${c})`).join(' '), unlz77(a) === s)
console.log('LZ78', b.out.map(([i, c]) => `(${i},${c})`).join(' '), unlz78(b.out) === s)
console.log('사전', b.dict.map((e, k) => `${k + 1}:${e}`).join(' '))
```

```text
LZ77 (0,0,b) (0,0,a) (0,0,n) (2,3,_) (7,5,a) true
LZ78 (0,b) (0,a) (0,n) (2,n) (2,_) (1,a) (3,a) (7,) true
사전 1:b 2:a 3:n 4:an 5:a_ 6:ba 7:na
```

Este código no empaqueta los tokens en bits, así que no se puede comparar la tasa de compresión de los dos métodos por el número de tokens.

## Cómo olvidan lo antiguo

En no enviar el diccionario, los dos métodos coinciden. Donde se separan es en cómo olvidan el contenido antiguo.

La ventana de LZ77 olvida los datos antiguos por sí sola a medida que avanza. El diccionario de LZ78, si se deja tal cual, crece sin fin. Por eso el artículo original vaciaba el diccionario entero cada cierta longitud fija, y las implementaciones reales ponen un límite al tamaño del diccionario y, cuando se llena, lo vacían o dejan de ampliarlo.

La variante más conocida de LZ78 es LZW, que Terry Welch refinó en 1984. Las imágenes GIF y el comando `compress` de Unix (archivos `.Z`) usan LZW.

Ambos tienen un límite de diccionario. La [especificación GIF89a](https://www.w3.org/Graphics/GIF/spec-gif89a.txt) limita los números del diccionario a 4095 como máximo y tiene una señal aparte que devuelve el diccionario a su estado inicial. [compress](https://github.com/vapier/ncompress/blob/v5.0/compress.1) desecha el diccionario y vuelve a construirlo desde cero cuando, ya lleno, la tasa de compresión empieza a bajar.

## Los descendientes de LZ77

La mayoría de los compresores que se usan hoy salieron del lado de LZ77.

LZSS, que Storer y Szymanski presentaron en 1982, es una pequeña modificación de LZ77. Cuando la coincidencia es tan corta que la referencia sería más larga que los caracteres originales, escribe los caracteres tal cual en vez de la referencia.

Phil Katz creó DEFLATE para PKZIP 2, y en 1996 quedó recogido en el RFC 1951. Convierte las repeticiones en referencias con LZ77 y luego reduce el resultado una vez más con la codificación de Huffman, que da códigos de bits más cortos a los símbolos frecuentes. La mayoría de los archivos zip, gzip y PNG usan este DEFLATE. Los `.zip`, `.gz` y `.png` que tocamos a diario son, en la práctica, descendientes directos de LZ77.

Una de las razones por las que el lado de LZ77 se volvió dominante son las patentes. El RFC 1951 afirma que DEFLATE se puede implementar sin chocar con patentes. La [especificación PNG](https://www.w3.org/TR/png-3/) presenta PNG como un reemplazo de GIF libre de patentes, y lo que usa GIF es el LZW que vimos antes.

LZMA (7-Zip, xz), LZ4 y Zstd, que vinieron después, también partieron de la sliding window de LZ77. LZMA y Zstd mejoraron a la vez la forma de buscar repeticiones y la forma de reducir los bits después, mientras que LZ4 eliminó por completo la etapa posterior y eligió la velocidad. El lado de LZ78 sigue vivo en forma de LZW en formatos como GIF.

## Para terminar

LZ77 y LZ78 partieron de la misma idea: cambiar los fragmentos repetidos por referencias cortas. Ninguno envía el diccionario; el lado que descomprime lo reconstruye. Pero LZ77 apunta a una posición en los datos ya recorridos y LZ78 apunta a un número de un diccionario que construye aparte. También olvidan lo antiguo de forma distinta: la ventana de LZ77 avanza sola, mientras que el diccionario de LZ78 hay que vaciarlo explícitamente.

Los compresores que usamos hoy, como zip, gzip y zstd, son descendientes de LZ77. La comparación de velocidad y tasa de compresión de estos formatos, y qué elegir para los artefactos de build, está en [Cómo funcionan los algoritmos de compresión](/240706).

La próxima vez que descomprimas un archivo `.zip` o `.gz`, ojalá recuerdes, aunque sea una vez, que dentro van y vienen instrucciones del tipo "retrocede tantos caracteres y copia tantos".

:::ref
- [paper] [Storer, Szymanski, Data compression via textual substitution (1982)](https://doi.org/10.1145/322344.322346)
- [paper] [Welch, A Technique for High-Performance Data Compression (1984)](https://doi.org/10.1109/MC.1984.1659158)
- [docs] [PKWARE, APPNOTE.TXT: .ZIP File Format Specification](https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT)
:::
