---
emoji: 🧬
title: "A diferença entre LZ77 e LZ78"
seoTitle: "LZ77 vs LZ78: janela deslizante, dicionário e DEFLATE"
date: "2024-07-01"
updatedAt: "2026-12-10"
categories: curiosidades software
description: "LZ77 e LZ78 trocam repetições por referências curtas. Comprimimos a mesma string dos dois jeitos para ver o que os separa e por que zip e gzip vêm do LZ77."
keywords: "LZ77, LZ78, diferença LZ77 LZ78, algoritmo LZ77, compressão sliding window, LZW, como funciona o DEFLATE, compressão baseada em dicionário"
locale: pt-BR
translationOf: '240701'
sourceHash: b647ac2e9b3a1349ab99a9223479d4270f79fe4f7f12fd0140eee37821316357
---

LZ77 e LZ78 reduzem o tamanho dos dados trocando trechos repetidos por uma referência curta que diz "aquilo que vimos antes". A diferença está em onde eles guardam "o que vimos antes". O LZ77 usa como dicionário, do jeito que estão, os dados pelos quais acabou de passar. O LZ78 numera cada trecho que vê e o guarda à parte.

Este post explica essa diferença comprimindo a mesma string dos dois jeitos. Também mostra por que zip, gzip e zstd, os formatos que usamos hoje, saíram todos do lado do LZ77.

Quando você compara em que formato comprimir os artefatos de build, acaba voltando a esses dois algoritmos. Por isso quero deixá-los organizados separadamente.

## Compressão baseada em dicionário

Compressão sem perda é aquela que, ao descomprimir, devolve exatamente o original, sem nenhum bit diferente. Imagens e áudio toleram ficar um pouco borrados, então usam compressão com perda. Código-fonte e artefatos de build não podem ter nem um caractere diferente, então usam compressão sem perda.

A compressão sem perda reduz o tamanho encontrando as partes que se repetem nos dados e escrevendo-as de forma mais curta. A família mais usada desse tipo é a compressão baseada em dicionário.

Por exemplo, se a palavra "Linux" aparece 100 vezes, a partir da segunda você não escreve a palavra de novo, e sim uma referência curta que aponta para "aquele trecho que vimos antes". Se a referência for mais curta que a palavra original, o todo fica menor. O lugar que permite encontrar de novo os trechos já vistos se chama dicionário.

Jacob Ziv e Abraham Lempel propuseram essa abordagem pela primeira vez em um [artigo](https://doi.org/10.1109/TIT.1977.1055714) de 1977 (LZ77) e, no ano seguinte, apresentaram outro método em um [segundo artigo](https://doi.org/10.1109/TIT.1978.1055934) (LZ78). LZ vem das iniciais dos sobrenomes dos dois. DEFLATE, LZMA, LZ4 e Zstd, que vieram depois, partiram todos desses dois algoritmos.

## A sliding window do LZ77

O LZ77 não monta um dicionário separado. Ele usa como dicionário, do jeito que está, um trecho fixo dos dados que acabou de comprimir. Esse trecho se chama sliding window (janela deslizante), porque a janela avança tanto quanto os dados processados.

O compressor procura se a parte que vai comprimir já apareceu em algum lugar dentro da janela. Se sim, troca essa parte por três valores: (distância, comprimento, próximo caractere). Quer dizer: volte tantos caracteres, copie tantos e depois acrescente este caractere.

Comprimir `"banana_banana"` desse jeito gera cinco tokens.

```text
(0,0,b) (0,0,a) (0,0,n) (2,3,_) (7,5,a)
```

Os três primeiros são caracteres vistos pela primeira vez, então não há nada para copiar e cada um guarda só o caractere. O segundo `"banana"` é resolvido com um único token, o último, `(7,5,a)`. Quer dizer "volte 7 caracteres, copie 5 e acrescente `a`". Ele não copia os seis caracteres porque o código de exemplo deste post foi escrito para sempre deixar o último caractere da entrada na posição de "próximo caractere".

`(2,3,_)` parece um pouco estranho. Diz para voltar 2 caracteres e copiar 3, mas 2 caracteres para trás só existem 2 caracteres. Mesmo assim funciona. A cópia é feita um caractere por vez, então ao copiar o terceiro, ele lê de novo o caractere que acabou de copiar.

| Etapa | Caractere lido | Saída |
|---|---|---|
| Início | Nenhum | `ban` |
| Cópia 1 | O `a` de 2 caracteres atrás | `bana` |
| Cópia 2 | O `n` de 2 caracteres atrás | `banan` |
| Cópia 3 | O `a` escrito na cópia 1 | `banana` |
| Próximo caractere | O `_` do token | `banana_` |

O LZ77 não envia o dicionário separadamente. O lado que descomprime também monta sozinho a mesma janela enquanto descomprime a partir do início. O dicionário são simplesmente os dados que ele acabou de descomprimir.

Em troca, há um limite para a distância a que uma referência pode apontar. O DEFLATE, que zip e gzip usam, só pode apontar até 32KB para trás segundo a [RFC 1951](https://www.rfc-editor.org/rfc/rfc1951). Uma janela grande pega repetições mais distantes e deixa a saída menor, mas usa mais memória e tem mais candidatos para verificar, então costuma ser mais lenta.

## O dicionário explícito do LZ78

O LZ78 monta um dicionário separado em vez de uma janela. Ele dá um número a cada trecho que já viu, coloca no dicionário e, quando o mesmo trecho aparece de novo, troca pelo número.

Um token tem dois valores: (número do dicionário, próximo caractere). O compressor procura a entrada do dicionário que casa por mais tempo e emite o número dela e o caractere logo em seguida. Depois acrescenta "entrada casada + próximo caractere" ao dicionário como nova entrada. Assim o dicionário cresce um caractere por vez.

Comprimir a mesma `"banana_banana"` com o LZ78 gera oito tokens, e sete entradas se acumulam no dicionário.

```text
토큰 (0,b) (0,a) (0,n) (2,n) (2,_) (1,a) (3,a) (7,)
사전 1:b 2:a 3:n 4:an 5:a_ 6:ba 7:na
```

O segundo `"banana"` se divide em três tokens: `ba`, `na`, `na`. É a parte que o LZ77 resolveu com um token só. Como as entradas do dicionário só crescem um caractere por vez, é preciso ver a mesma palavra várias vezes até existir uma entrada longa. O último, `(7,)`, é o caso em que a entrada acabou e não sobrou próximo caractere para acrescentar.

O LZ78 também não envia o dicionário. O lado que descomprime acrescenta entradas na mesma ordem que o compressor enquanto lê os tokens, então o mesmo dicionário é reconstruído.

Você mesmo pode gerar os tokens acima com o código abaixo. Salve em um arquivo e rode com `node`. Os dois decodificadores recebem só os tokens, não o dicionário.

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

Este código não empacota os tokens em bits, então não dá para comparar a taxa de compressão dos dois métodos pelo número de tokens.

## Como eles esquecem o que é antigo

Em não enviar o dicionário, os dois métodos são iguais. Onde se separam é em como esquecem o conteúdo antigo.

A janela do LZ77 esquece os dados antigos sozinha enquanto avança. O dicionário do LZ78, se for deixado como está, cresce sem fim. Por isso o artigo original esvaziava o dicionário inteiro a cada comprimento fixo, e as implementações reais põem um limite no tamanho do dicionário e, quando ele enche, o esvaziam ou param de aumentá-lo.

A variante mais conhecida do LZ78 é o LZW, que Terry Welch refinou em 1984. As imagens GIF e o comando `compress` do Unix (arquivos `.Z`) usam LZW.

Os dois têm limite de dicionário. A [especificação GIF89a](https://www.w3.org/Graphics/GIF/spec-gif89a.txt) limita os números do dicionário a no máximo 4095 e tem um sinal separado que volta o dicionário ao estado inicial. O [compress](https://github.com/vapier/ncompress/blob/v5.0/compress.1) joga fora o dicionário e recomeça a montá-lo do zero quando, já cheio, a taxa de compressão começa a cair.

## Os descendentes do LZ77

A maioria dos compressores usados hoje saiu do lado do LZ77.

O LZSS, que Storer e Szymanski apresentaram em 1982, é uma pequena modificação do LZ77. Quando o trecho coincidente é tão curto que a referência ficaria mais longa que os caracteres originais, ele escreve os caracteres como estão em vez da referência.

Phil Katz criou o DEFLATE para o PKZIP 2, e em 1996 ele foi registrado na RFC 1951. Ele transforma repetições em referências com o LZ77 e depois reduz o resultado mais uma vez com a codificação de Huffman, que dá códigos de bits mais curtos aos símbolos frequentes. A maioria dos arquivos zip, o gzip e o PNG usam esse DEFLATE. Os `.zip`, `.gz` e `.png` que usamos todo dia são, na prática, descendentes diretos do LZ77.

Um dos motivos pelos quais o lado do LZ77 virou o padrão são as patentes. A RFC 1951 afirma que o DEFLATE pode ser implementado sem esbarrar em patentes. A [especificação PNG](https://www.w3.org/TR/png-3/) apresenta o PNG como um substituto do GIF livre de patentes, e o que o GIF usa é o LZW que vimos antes.

LZMA (7-Zip, xz), LZ4 e Zstd, que vieram depois, também partiram da sliding window do LZ77. LZMA e Zstd melhoraram ao mesmo tempo o jeito de encontrar repetições e o jeito de reduzir os bits depois, enquanto o LZ4 tirou a etapa posterior por completo e escolheu a velocidade. O lado do LZ78 continua vivo na forma do LZW em formatos como o GIF.

## Para encerrar

LZ77 e LZ78 partiram da mesma ideia: trocar trechos repetidos por referências curtas. Nenhum dos dois envia o dicionário; o lado que descomprime o reconstrói. Mas o LZ77 aponta para uma posição nos dados já percorridos, e o LZ78 aponta para um número de um dicionário que monta à parte. Eles também esquecem o que é antigo de jeitos diferentes: a janela do LZ77 avança sozinha, enquanto o dicionário do LZ78 precisa ser esvaziado explicitamente.

Os compressores que usamos hoje, como zip, gzip e zstd, são descendentes do LZ77. A comparação de velocidade e taxa de compressão desses formatos, e o que escolher para artefatos de build, está em [Entendendo algoritmos de compressão](/240706).

Na próxima vez que você extrair um arquivo `.zip` ou `.gz`, espero que lembre, pelo menos uma vez, que lá dentro estão indo e vindo instruções do tipo "volte tantos caracteres e copie tantos".

:::ref
- [paper] [Storer, Szymanski, Data compression via textual substitution (1982)](https://doi.org/10.1145/322344.322346)
- [paper] [Welch, A Technique for High-Performance Data Compression (1984)](https://doi.org/10.1109/MC.1984.1659158)
- [docs] [PKWARE, APPNOTE.TXT: .ZIP File Format Specification](https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT)
:::
