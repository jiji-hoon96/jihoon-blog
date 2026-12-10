---
emoji: 🧬
title: "LZ77 与 LZ78 的区别"
seoTitle: "LZ77 与 LZ78 的区别：滑动窗口、显式字典与 DEFLATE 的起源"
date: "2024-07-01"
updatedAt: "2026-12-10"
categories: 随想 软件
description: "LZ77 和 LZ78 都把重复出现的片段换成指向前面内容的短引用。本文用两种方式压缩同一个字符串，说明直接把刚刚经过的数据当作字典和另外积累字典有什么不同，以及 zip 和 gzip 为什么都是 LZ77 这一脉的后代。"
keywords: "LZ77, LZ78, LZ77 LZ78 区别, LZ77 算法, 滑动窗口压缩, LZW, DEFLATE 原理, 基于字典的压缩"
locale: zh-CN
translationOf: '240701'
sourceHash: b647ac2e9b3a1349ab99a9223479d4270f79fe4f7f12fd0140eee37821316357
---

LZ77 和 LZ78 都通过把重复出现的片段换成“前面见过的那个”这样的短引用来缩小体积。区别在于这个“前面见过的东西”放在哪里。LZ77 直接把刚刚经过的数据当作字典，LZ78 则给见过的片段编号，另外积累起来。

本文用两种方式压缩同一个字符串，借此说明这个区别。同时也会讲到，今天使用的 zip、gzip、zstd 为什么都出自 LZ77 这一边。

比较构建产物该用哪种格式压缩时，最后总会追溯到这两个算法。所以想单独整理一下。

## 基于字典的压缩

无损压缩是指解压后与原始数据一个比特都不差的压缩。图像和音频稍微失真一点也没关系，所以用有损压缩；源代码和构建产物差一个字符都不行，所以用无损压缩。

无损压缩通过找出数据中重复的部分并把它换成更短的形式来缩小体积。其中使用最广的一类是基于字典的压缩。

比如“Linux”这个词出现了 100 次，从第二次起就不再重写这个词，而是写一个指向“前面见过的那个片段”的短引用。只要引用比原来的词短，整体就会变小。这里，让人能再次找到前面见过的片段的地方，就叫作字典。

这种方法由 Jacob Ziv 和 Abraham Lempel 在 1977 年的[论文](https://doi.org/10.1109/TIT.1977.1055714)中首次提出（LZ77），第二年又在[第二篇论文](https://doi.org/10.1109/TIT.1978.1055934)中给出了另一种方法（LZ78）。LZ 取自两人名字的首字母。之后出现的 DEFLATE、LZMA、LZ4、Zstd 都是从这两个算法出发的。

## LZ77 的滑动窗口

LZ77 不另外建字典。它直接把刚刚压缩过的数据中的一段固定区间当作字典。这段区间叫作滑动窗口，因为处理了多少数据，窗口就向前移动多少。

压缩器会查找即将压缩的部分是否已经在窗口里的某处出现过。如果出现过，就把这部分换成（距离、长度、下一个字符）三个值。意思是：往回走几个字符，复制几个字符，再在后面接上哪个字符。

用这种方式压缩 `"banana_banana"`，会得到五个 token。

```text
(0,0,b) (0,0,a) (0,0,n) (2,3,_) (7,5,a)
```

前三个是第一次见到的字符，没有可复制的内容，所以只装了字符本身。第二个 `"banana"` 只用最后一个 token `(7,5,a)` 就解决了。意思是“往回走 7 个字符，复制 5 个，再接上 `a`”。之所以没有把 6 个字符全部复制，是因为本文的示例代码写成了总是把输入的最后一个字符留在“下一个字符”的位置上。

`(2,3,_)` 看起来有点怪。它说往回走 2 个字符再复制 3 个，可往回 2 个字符只有 2 个字符。但这样也没问题。复制是一个字符一个字符进行的，所以复制第三个字符时，读的是刚刚复制进去的那个字符。

| 步骤 | 读取的字符 | 输出 |
|---|---|---|
| 开始 | 无 | `ban` |
| 复制 1 | 往回 2 个字符处的 `a` | `bana` |
| 复制 2 | 往回 2 个字符处的 `n` | `banan` |
| 复制 3 | 复制 1 写入的 `a` | `banana` |
| 下一个字符 | token 里的 `_` | `banana_` |

LZ77 不单独发送字典。因为解压的一方也是从头开始解，一边解一边自己建出同样的窗口。字典就是刚刚解出来的数据。

代价是能引用的距离有上限。zip 和 gzip 使用的 DEFLATE，按 [RFC 1951](https://www.rfc-editor.org/rfc/rfc1951) 最多只能指向 32KB 之前。窗口大就能抓住相隔更远的重复，结果更小，但会用更多内存，要检查的候选也更多，所以通常更慢。

## LZ78 的显式字典

LZ78 不用窗口，而是另外积累一个字典。它给见过一次的片段编号放进字典，同样的片段再出现时，就换成那个编号。

token 是（字典编号、下一个字符）两个值。压缩器在字典中找出匹配最长的条目，输出它的编号和紧跟其后的字符。然后把“匹配的条目 + 下一个字符”作为新条目加进字典。字典就这样一次长一个字符。

用 LZ78 压缩同一个 `"banana_banana"`，会得到八个 token，字典里积累七个条目。

```text
토큰 (0,b) (0,a) (0,n) (2,n) (2,_) (1,a) (3,a) (7,)
사전 1:b 2:a 3:n 4:an 5:a_ 6:ba 7:na
```

第二个 `"banana"` 被分成 `ba`、`na`、`na` 三个 token。这正是 LZ77 用一个 token 就解决的部分。因为字典条目一次只变长一个字符，同一个词要见很多次才会出现长条目。最后的 `(7,)` 是输入已经结束、没有下一个字符可接的情况。

LZ78 也不发送字典。解压的一方一边读 token，一边按与压缩器相同的顺序添加条目，于是重新建出同样的字典。

上面的 token 可以用下面的代码亲手生成。保存成文件，用 `node` 运行即可。两个解码器都只接收 token，不接收字典。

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

这段代码没有把 token 打包成比特，所以不能用 token 的个数来比较两种方式的压缩率。

## 遗忘旧内容的方式

不发送字典这一点，两种方式相同。两者分道扬镳的地方，在于如何遗忘旧内容。

LZ77 的窗口向前移动时，会自然忘掉旧数据。LZ78 的字典如果放着不管，会无限增长。所以原论文每隔固定长度就把整个字典清空，实际的实现则给字典大小设上限，满了以后要么清空，要么不再增加。

LZ78 最有名的变体是 1984 年由 Terry Welch 改进的 LZW。GIF 图像和 Unix 的 `compress` 命令（`.Z` 文件）都使用 LZW。

两者的字典都有上限。[GIF89a 规范](https://www.w3.org/Graphics/GIF/spec-gif89a.txt)把字典编号限制在最多 4095，并另设一个把字典恢复到初始状态的信号。[compress](https://github.com/vapier/ncompress/blob/v5.0/compress.1) 则在字典满了之后、压缩率下降时，丢掉字典从头重新积累。

## LZ77 一脉的后代

今天主要使用的压缩器，大多出自 LZ77 这一边。

1982 年 Storer 和 Szymanski 提出的 LZSS，是对 LZ77 的小幅修改。当匹配的部分太短、引用反而比原字符更长时，就不用引用，直接写入字符。

DEFLATE 由 Phil Katz 为 PKZIP 2 设计，1996 年整理为 RFC 1951。它先用 LZ77 把重复换成引用，再用哈夫曼编码进一步压缩。哈夫曼编码给经常出现的符号分配较短的比特。大多数 zip 文件、gzip 和 PNG 都使用这个 DEFLATE。我们每天接触的 `.zip`、`.gz`、`.png`，可以说都是 LZ77 的直系后代。

LZ77 这一边成为主流的原因之一是专利。RFC 1951 写明 DEFLATE 可以在不触及专利的情况下实现。[PNG 规范](https://www.w3.org/TR/png-3/)把 PNG 介绍为没有专利问题的 GIF 替代格式，而 GIF 用的正是前面看到的 LZW。

之后出现的 LZMA（7-Zip、xz）、LZ4、Zstd 也都从 LZ77 的滑动窗口出发。LZMA 和 Zstd 同时改进了查找重复的方法和之后压缩比特的方法，LZ4 则干脆去掉后一个阶段，选择了速度。LZ78 这一边则以 LZW 的形式留在 GIF 这样的格式里。

## 结语

LZ77 和 LZ78 出自同一个想法：把重复出现的片段换成短引用。两者都不发送字典，由解压的一方重新建出来。不过 LZ77 指向已经经过的数据中的位置，LZ78 指向另外积累的字典中的编号。遗忘旧内容的方式也不同：LZ77 的窗口会自动向前移动，LZ78 的字典则必须显式清空。

zip、gzip、zstd 这些今天在用的压缩器，都是 LZ77 的后代。比较这些格式的速度和压缩率，以及为构建产物选哪一种，放在[理解压缩算法](/240706)里讲。

下次解压 `.zip` 或 `.gz` 文件时，希望你能偶尔想起，里面正来回传递着“往回走几个字符、复制几个字符”这样的指令。

:::ref
- [paper] [Storer, Szymanski, Data compression via textual substitution (1982)](https://doi.org/10.1145/322344.322346)
- [paper] [Welch, A Technique for High-Performance Data Compression (1984)](https://doi.org/10.1109/MC.1984.1659158)
- [docs] [PKWARE, APPNOTE.TXT: .ZIP File Format Specification](https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT)
:::
