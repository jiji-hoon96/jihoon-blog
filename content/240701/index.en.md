---
emoji: 🧬
title: "The Difference Between LZ77 and LZ78"
seoTitle: "LZ77 vs LZ78: Sliding Window, Explicit Dictionary, DEFLATE"
date: "2024-07-01"
updatedAt: "2026-12-10"
categories: curiosities software
description: "LZ77 and LZ78 both replace repeats with short references. Compressing one string both ways shows how they differ, and why zip and gzip descend from LZ77."
keywords: "LZ77, LZ78, LZ77 vs LZ78, LZ77 algorithm, sliding window compression, LZW, how DEFLATE works, dictionary-based compression"
locale: en
translationOf: '240701'
sourceHash: b647ac2e9b3a1349ab99a9223479d4270f79fe4f7f12fd0140eee37821316357
---

LZ77 and LZ78 both shrink data by replacing repeated pieces with a short reference that says "that thing we saw earlier." The difference is where they keep that "thing we saw earlier." LZ77 uses the data it just passed through as the dictionary, as is. LZ78 numbers each piece it sees and stores it separately.

This post explains that difference by compressing the same string both ways. It also covers why zip, gzip, and zstd, the formats we use today, all came from the LZ77 side.

When you compare formats for compressing build artifacts, you end up tracing them back to these two algorithms. So I want to write them down on their own.

## Dictionary-based compression

Lossless compression means that when you decompress, you get back exactly the original, not one bit different. Images and audio can tolerate a little blurring, so they use lossy compression. Source code and build artifacts break if even one character changes, so they use lossless compression.

Lossless compression shrinks data by finding parts that repeat and writing them in a shorter form. The most widely used family of this kind is dictionary-based compression.

Say the word "Linux" appears 100 times. From the second time on, instead of writing the word again, you write a short reference that points to "that piece we saw earlier." If the reference is shorter than the word, the whole thing gets smaller. The place that lets you find earlier pieces again is called the dictionary.

Jacob Ziv and Abraham Lempel first proposed this approach in a 1977 [paper](https://doi.org/10.1109/TIT.1977.1055714) (LZ77), and the next year they presented a different method in a [second paper](https://doi.org/10.1109/TIT.1978.1055934) (LZ78). LZ comes from the first letters of their names. DEFLATE, LZMA, LZ4, and Zstd, which came later, all started from these two algorithms.

## LZ77's sliding window

LZ77 doesn't build a separate dictionary. It uses a fixed stretch of the data it just compressed as the dictionary. This stretch is called the sliding window, because the window moves forward as much as the data processed.

The compressor checks whether the part it is about to compress already appeared somewhere inside the window. If it did, it replaces that part with three values: (distance, length, next character). That means: go back this many characters, copy this many, then append this character.

Compressing `"banana_banana"` this way produces five tokens.

```text
(0,0,b) (0,0,a) (0,0,n) (2,3,_) (7,5,a)
```

The first three are characters seen for the first time, so there is nothing to copy and each token holds just the character. The second `"banana"` is done with a single last token, `(7,5,a)`. It means "go back 7 characters, copy 5, and append `a`." It doesn't copy all six characters because the example code in this post is written to always leave the last character of the input in the "next character" slot.

`(2,3,_)` looks a little odd. It says go back 2 characters and copy 3, but there are only 2 characters going back 2. It still works. Copying happens one character at a time, so when it copies the third character, it reads the character it just copied in.

| Step | Character read | Output |
|---|---|---|
| Start | None | `ban` |
| Copy 1 | `a`, 2 characters back | `bana` |
| Copy 2 | `n`, 2 characters back | `banan` |
| Copy 3 | `a` written in copy 1 | `banana` |
| Next character | The token's `_` | `banana_` |

LZ77 doesn't send the dictionary separately. The decompressing side builds the same window by itself as it decodes from the front. The dictionary is simply the data it just decoded.

The trade-off is a limit on how far back a reference can point. DEFLATE, which zip and gzip use, can point at most 32KB back according to [RFC 1951](https://www.rfc-editor.org/rfc/rfc1951). A bigger window catches repeats that are farther apart and makes the output smaller, but it uses more memory and has more candidates to check, so it is usually slower.

## LZ78's explicit dictionary

LZ78 builds a separate dictionary instead of a window. It gives each piece it has seen a number, puts it in the dictionary, and when the same piece shows up again, replaces it with that number.

A token has two values: (dictionary index, next character). The compressor finds the longest matching entry in the dictionary and outputs its number plus the very next character. Then it adds "matched entry + next character" to the dictionary as a new entry. This way the dictionary grows one character at a time.

Compressing the same `"banana_banana"` with LZ78 produces eight tokens, and seven entries pile up in the dictionary.

```text
토큰 (0,b) (0,a) (0,n) (2,n) (2,_) (1,a) (3,a) (7,)
사전 1:b 2:a 3:n 4:an 5:a_ 6:ba 7:na
```

The second `"banana"` is split into three tokens: `ba`, `na`, `na`. This is the part LZ77 finished with one token. Dictionary entries grow only one character at a time, so you have to see the same word several times before a long entry exists. The last token, `(7,)`, is the case where the input has ended and there is no next character to append.

LZ78 doesn't send its dictionary either. The decompressing side adds entries in the same order as the compressor while reading the tokens, so the same dictionary is rebuilt.

You can produce the tokens above yourself with the code below. Save it as a file and run it with `node`. Both decoders take only the tokens, not the dictionary.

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

This code doesn't pack tokens into bits, so you can't compare the compression ratio of the two methods by counting tokens.

## How they forget old data

The two methods are alike in not sending the dictionary. Where they split is how they forget old content.

LZ77's window forgets old data on its own as it slides forward. LZ78's dictionary grows without end if you leave it alone. So the original paper cleared the whole dictionary after every fixed length, and real implementations cap the dictionary size and, when it is full, either clear it or stop adding to it.

The best-known variant of LZ78 is LZW, which Terry Welch refined in 1984. GIF images and the Unix `compress` command (`.Z` files) use LZW.

Both cap the dictionary. The [GIF89a spec](https://www.w3.org/Graphics/GIF/spec-gif89a.txt) limits dictionary codes to at most 4095 and has a separate signal that resets the dictionary to its initial state. [compress](https://github.com/vapier/ncompress/blob/v5.0/compress.1) throws away the dictionary and starts building it again once the dictionary is full and the compression ratio drops.

## Descendants of LZ77

Most of the compressors in use today came from the LZ77 side.

LZSS, which Storer and Szymanski presented in 1982, is a small modification of LZ77. When a match is so short that the reference would be longer than the original characters, it writes the characters as is instead of a reference.

Phil Katz created DEFLATE for PKZIP 2, and it was written up as RFC 1951 in 1996. It turns repeats into references with LZ77, then shrinks the result once more with Huffman coding, which gives shorter bit codes to symbols that appear often. Most zip files, gzip, and PNG use this DEFLATE. The `.zip`, `.gz`, and `.png` files we touch every day are, in effect, direct descendants of LZ77.

One reason the LZ77 side became mainstream is patents. RFC 1951 states that DEFLATE can be implemented without running into patents. The [PNG spec](https://www.w3.org/TR/png-3/) introduces PNG as a patent-free replacement for GIF, and what GIF uses is the LZW we saw above.

LZMA (7-Zip, xz), LZ4, and Zstd, which came after, also started from LZ77's sliding window. LZMA and Zstd improved both how they find repeats and how they shrink the bits afterward, while LZ4 dropped the later stage entirely and chose speed. The LZ78 side lives on as LZW in formats like GIF.

## Wrapping up

LZ77 and LZ78 started from the same idea of replacing repeated pieces with short references. Neither sends its dictionary; the decompressing side rebuilds it. But LZ77 points to a position in the data already passed, and LZ78 points to an index in a dictionary it builds separately. They also forget old content differently: LZ77's window slides along on its own, while LZ78's dictionary has to be cleared explicitly.

The compressors we use now, like zip, gzip, and zstd, are LZ77's descendants. Comparing the speed and compression ratio of these formats and choosing one for build artifacts is covered in [Understanding Compression Algorithms](/240706).

The next time you extract a `.zip` or `.gz` file, I hope you remember, just once, that instructions like "go back this many characters and copy this many" are passing back and forth inside it.

:::ref
- [paper] [Storer, Szymanski, Data compression via textual substitution (1982)](https://doi.org/10.1145/322344.322346)
- [paper] [Welch, A Technique for High-Performance Data Compression (1984)](https://doi.org/10.1109/MC.1984.1659158)
- [docs] [PKWARE, APPNOTE.TXT: .ZIP File Format Specification](https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT)
:::
