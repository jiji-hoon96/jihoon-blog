---
emoji: 🔤
title: '韩文网页字体子集与 next/font'
seoTitle: '韩文网页字体优化：从子集到 next/font、font-display 的实测对比'
date: '2026-10-19'
updatedAt: '2026-12-10'
categories: 前端 性能
description: '把一个使用四种字体的韩文页面分别用 TTF、woff2、子集、直连 Google 和 next/font 部署，测量字体传输量和耗时。把 17MB 降到 0.6MB 的是子集，其他选择在时间上几乎没有拉开差距。还顺带看了韩国五家大型服务的字体加载情况。'
keywords: '韩文网页字体优化, unicode-range, woff2, 字体子集, 可变字体, next/font, font-display, Google Fonts 自托管, 缓存分区, Noto Sans KR, Pretendard'
locale: zh-CN
translationOf: '261019'
sourceHash: 0c9ecb2ca55e9932452457bacc244196133643ca762ed4a33958b8423034dc1a
---

让韩文网页字体变轻的方法有很多。常被提到的有转成 woff2、拆成子集、直接从 Google 服务器加载、使用 `next/font`、选择 `font-display` 的值。我拿一个使用四种字体的韩文页面，按这些方法分别部署，测量它要下载多少字体、全部下载完要多久。

先说结果：真正拉开差距的只有子集。字体传输量从 17MB 降到 0.6MB，在慢速移动网络下原本要 18 秒，变成了 2 秒。其他方法带来的差异，比同一个页面多次打开时的波动还小。所以想给网页字体瘦身，先看子集就行。

演示和测量脚本在 [jiji-hoon96/blog-labs](https://github.com/jiji-hoon96/blog-labs/tree/main/web-fonts)，部署好的页面可以在 [hooninedev-web-fonts.netlify.app](https://hooninedev-web-fonts.netlify.app/full-d-google/) 直接打开看。

## 使用四种字体的页面

实验页面原样搬用了本博客 [overlay-kit 那篇文章](/260921)的正文。之所以选一篇真实文章而不是简短示例，是因为要下载多少韩文字体，取决于页面上用到了哪些字。

![实验页面各部分使用的字体。标题是 Noto Serif KR，正文是 Inter 和 Noto Sans KR，代码是 JetBrains Mono](1.png?w=720)

和技术博客里常见的做法一样，页面分开使用四种字体。正文的英文用 Inter，韩文用 Noto Sans KR，字重有四种。标题用明朝体系的 Noto Serif KR，代码用等宽的 JetBrains Mono。把字重和样式都算上，这个页面需要十一个字体文件。

## 子集

子集是把一个字体按字符范围切成的小文件。本文把切出来的每一个文件叫作"切片"。

浏览器不会一读到 CSS 就下载字体，而是在绘制文本、需要用到那个字体时才去下载。如果在 CSS 里用 `unicode-range` 写明每个字体文件包含哪些字，浏览器就只下载含有页面上用到的字的切片。[CSS Fonts 规范](https://www.w3.org/TR/css-fonts-4/#unicode-range-desc)就是这样规定的。

下面是这次实验里用到的一个切片的规则。里面有 `U+ac00`(가)、`U+c774`(이)、`U+d558`(하) 这类常用韩文字，还有一部分英文字符。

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

![把一个字体拆成多个切片，只下载含有页面上用到的字的切片的示意图](2.png?w=720)

对韩文字体来说，这个差距必然很大。Noto Sans KR 连汉字在内共有 2 万 3 千个字。没有子集的话，为了画一篇文章就要把这些字全部下载下来。

## 对比的五个页面

我把同一个页面只改字体的提供方式，做了五份。起点是 Google Fonts。Google 会根据发起请求的浏览器返回不同的字体。对 curl 这类它认不出是浏览器的客户端，每个字重返回一个 TTF 文件；对最新版 Chrome，返回拆成切片的 woff2。

- **A (TTF)**: 把 Google 返回的 TTF 文件原样放上去
- **B (woff2)**: 只把 A 的 TTF 转成 woff2，没有子集
- **C (自己切的切片)**: 把 A 的 TTF 按和 Google 相同的字符范围切开，每个字重分别切
- **D (Google 的响应)**: 把 Google 返回给最新版 Chrome 的 CSS 和切片原样放上去
- **D-range**: 和 D 相同，但请求字重时不是逐个列出，而是用范围

从 A 到 B 只变了文件格式，从 B 到 C 只变了子集。所以能分别看出各自省了多少。五份都放在同一个 Netlify 站点上，避免混入因下载来源不同造成的差异。

## 下载的字体量

五份页面下载的字体量如下。

| 页面 | 字体文件数 | 字体传输量 |
|---|---|---|
| A. TTF | 11 | 17.2MB |
| B. woff2 | 11 | 12.0MB |
| C. 自己切的切片 | 58 | 679kB |
| D. Google 的响应 | 28 | 579kB |
| D-range | 28 | 579kB |

转成 woff2 后 17MB 变成 12MB，拆成子集后变成 0.7MB。省下的量大部分来自子集。

### TTF 与 woff2

A 的一个韩文字体文件就超过 2.8MB。不管页面上有多少字，文件里都装着全部 2 万 3 千个字。

![A 页面的 Network 面板。下载了十一个 TTF 文件，合计 17,206kB](3.png?w=720)

最大的文件是标题字体。光 Noto Serif KR 一个就有 4.9MB，而用这个字体画的韩文只有九个标题里的 50 个字。

像 B 那样转成 woff2，会减少 30%，变成 12MB。即便如此，为了画一篇文章还是要下载 12MB。每个文件里装着全部的字，所以换了格式，下载的字数也不变。

![B 页面的同一面板。下载了十一个 woff2 文件，合计 12,045kB](4.png?w=720)

这 30% 取决于服务器怎样发送 TTF。Netlify 发送 TTF 时做了压缩，所以 A 本来就已经不到原始大小的一半。如果你的服务器发送 TTF 时没有压缩，用户就要原样下载解压后的 40MB。是哪一种，在 Network 面板里看响应头 Content-Encoding 就知道。

### 拆成子集的 C

C 把同样的 TTF 按 Google 使用的字符范围切开。韩文字体被切成 124 片：最常用的 2,000 个字分到 20 片里，其余的分到 100 片里。Google Fonts 团队在[宣布支持日文的文章](https://developers.googleblog.com/en/google-fonts-launches-japanese-support/)里公开了这个标准。

![C 页面的同一面板按名称排序。每个字重下载了几个切片，共 58 个，合计 679kB](5.png?w=720)

CSS 里有 661 条切片规则，但浏览器只下载了 58 个。大部分是装着常用字的切片。原本 4.9MB 的标题字体，变成了包含标题 50 个字的 6 个切片，共 113kB。

有时一个字就会让浏览器下载一整个切片。这个页面里落在第 56 号切片的字只有"나눴다"(分开了)里的"눴"一个，就因为这一个字，下载了这个切片。

### 使用 Google 响应的 D

D 下载的范围和 C 相同，文件数却只有一半。因为 Google 的切片是可变字体(variable font)。可变字体是一个文件就能画出多种字重的字体。

![D 页面的同一面板。下载了 28 个切片，合计 579kB](6.png?w=720)

C 为 Noto Sans KR 的四种字重分别下载切片，共 46 个。D 用一个切片画出全部四种字重，所以 19 个就够了。

但下载量没有想象中减少得多。因为一个可变切片比单一字重的切片大将近一倍。所以只看 Noto Sans KR，文件从 46 个减到 19 个，下载量却只从 441kB 降到 370kB，减少了 16%。

D-range 和 D 下载的字体文件相同。用范围请求字重时，Google 不再为每个字重各写一条 CSS 规则，而是每个切片只写一条，所以只有 CSS 变小。压缩后这点差异也几乎消失，就下载量而言可以看作和 D 一样。

## 耗时

下载量不同，耗时也相应不同。我用 Chrome 开发者工具的 Fast 4G 设置模拟慢速移动网络，测量下载完最后一个字体所需的时间。

![Fast 4G 下最后一个字体到达的时间。A 是 18.5 秒，B 是 13.2 秒，C、D、D-range 在 2 秒左右](9.png?w=720)

A 用了 18.5 秒，B 用了 13.2 秒。和下载量除以网速得到的值几乎一样。有子集的 C、D、D-range 都在 2 秒左右。转成 woff2 省下 5 秒，子集省下 11 秒。

C、D、D-range 之间排不出先后。同一个页面多打开几次，每次都会在 1.5 秒到 3 秒之间波动，这种波动比页面之间的差异还大。

波动大多出现在文件不在 Netlify CDN 上、要一路回到源服务器的那几次。所以 C 和 D 只比较下载量和文件数。

这些页面都写了 `font-display: swap`。这个设置的意思是在字体到达之前先用别的字体绘制。所以 A 的用户也能在 1 秒内开始读文章，之后的 17 秒里，字体陆续到达，字形也随之变化。

## 子集的代价

子集也有代价。

首先是 CSS 变大。A 的字体 CSS 是 0.4kB，C 和 D 则是 107kB。因为 661 条规则各自写着自己的字符范围。

浏览器在下载完这份 CSS 之前不会绘制画面。所以如果自己托管，最好事先把 CSS 高强度压缩好。这份 CSS 在 Netlify 发送时的大小和事先用最高级别压缩后的大小相差七倍。

请求数也会增加。原本 11 个文件变成了 58 个。从 HTTP/2 开始，一个连接可以同时发送多个请求，多一个请求的代价很小，但不是没有。

范围以外的字不会用网页字体绘制。Google 的范围没有覆盖 Noto Sans KR 里的全部字，漏掉的大多是不常用的汉字。这个页面没有受影响，但如果你的服务里人名或地名会夹杂汉字，最好确认一下。

在输入框、聊天这类字是后来才出现的界面里，新字出现时才去下载它所在的切片。翻到下一篇文章时也可能下载新的切片。在首屏测到的量并不是全部。

## 应用子集的方法

如果用 Google Fonts，直接引用 Google 的 CSS 地址就行。Next.js 的 `next/font/google` 也会在构建时取得这份响应，再从你自己的站点提供。

如果自己托管字体，Fontsource 这类 npm 包会把子集一起提供。`@fontsource/noto-sans-kr` 像 C 一样按和 Google 相同的范围拆分，`@fontsource-variable/noto-sans-kr` 则像 D 一样是可变切片。不同版本的结构曾经有过差异，所以打开你所用版本的 CSS，看看有没有 `unicode-range` 更稳妥。

如果字体不在 Google 上，就自己切。C 就是这种情况。用字体工具 fontTools 按范围切开、存成 woff2，再为每个切片写一条带 `unicode-range` 的规则。演示仓库的 `scripts/` 里有这个脚本。

自己的服务处于什么状态，在 Network 面板里打开 Font 过滤器就能看到。如果每个字重各有一个 MB 级的文件，就是没有子集。如果有很多几十 kB 的切片，就是在用子集。实际服务的文件名是哈希，光看名字看不出来，要看大小和数量。

## 直接从 Google 服务器加载

拆完子集之后的选择，几乎改变不了下载量。它们改变的是从哪里、在什么时候下载字体。第一个选择是直接从 Google 服务器加载，还是从自己的站点提供。

直接引用 Google 的 CSS 地址的话，浏览器要新连接 Google 的两台服务器。为了看这个代价，我又做了两个直接从 Google 加载和 D 相同字体的页面。一个只加了 CSS 链接，另一个再加上提前建立连接的 `preconnect`。

| 页面 | 字体传输量 | 最后一个字体到达 |
|---|---|---|
| D，从自己的站点加载 | 579kB | 1.74 秒 |
| 直接从 Google 加载 | 576kB | 1.73 秒 |
| 直接从 Google 加载，加 preconnect | 576kB | 1.76 秒 |

三者几乎一样。这张表和前面的图不是同一天测的，D 的数值也不同，所以只在这张表内部比较。

![从自己的站点加载与直接从 Google 加载时的连接顺序](11.png?w=720)

并不是没有连接代价。第一次连接 Google 的 CSS 服务器花了 0.1 到 0.2 秒。而连接字体服务器则没有花时间。因为 Google 在 CSS 响应里放了一个让浏览器提前连接字体服务器的头，浏览器在下载 CSS 的同时就提前建立了到字体服务器的连接。

不过，这次测量会让多一个连接的代价显得偏小。Fast 4G 设置只是给每个请求加延迟，并不会让建立连接的过程变慢。如果是真正的慢速网络，多一个连接目标的代价也会更大。

以前，直接从 Google 加载有一个好处。很多站点使用相同的 Google 字体地址，所以在别的站点已经下载过的字体可以从缓存里复用。

现在不行了。[Chrome 从 86 开始按站点划分缓存](https://developer.chrome.com/blog/http-cache-partitioning)，地址相同但站点不同也要重新下载。我实际在另一个站点打开同一个页面，28 个字体又从头下载了一遍。

## next/font

`next/font` 会在构建时替你做这些选择。它取得 Google 的 CSS 和字体，从你自己的站点提供；让字体提前下载(preload)；并把字体到达前使用的备用字体的大小调整得和网页字体一致。它从 Google 取来的 CSS 和切片与 D 几乎相同。不过 Inter 斜体来的是可变文件而不是 D 的静态文件，大了 26kB；再加上提前下载的 Noto Sans KR 拉丁切片 26kB，下载量为 631kB，比 D 多 52kB。

我用同样的正文做了一个 Next.js 页面来测，最后一个字体在 1.81 秒到达。和前面表里的 D 相差 0.07 秒，比多次打开时的波动还小。因为在韩文页面上，preload 和备用字体校准都不作用于韩文。

preload 只作用于拉丁切片。因为 `next/font` 的 `subsets` 选项里选不了韩文。不过韩文并不会因此缺失。`subsets` 只决定提前下载哪些切片，韩文切片照样留在 CSS 里。

反倒是提前下载的切片里，Noto Sans KR 的拉丁切片是这个页面用不到的文件。因为拉丁字母由排在前面的 Inter 来画。

备用字体校准也只作用于拉丁字母。`next/font` 以 Arial 为基础调整大小，而 Arial 里没有韩文。所以韩文会在没有校准的情况下，先用 macOS 默认的韩文字体 Apple SD Gothic Neo 绘制。

即便如此，还是有理由使用 `next/font`。[Next.js 13 的发布文章](https://nextjs.org/blog/next-13)在介绍这个工具时，强调了浏览器不会向 Google 发送任何请求。同一年年初，德国[慕尼黑地方法院](https://www.gesetze-bayern.de/Content/Document/Y-300-Z-GRURRS-B-2022-N-612)认定，网站在加载 Google Fonts 时未经同意把访客的 IP 地址传给 Google 是违法的。从自己的站点提供就不会有这种问题。

共享缓存的好处现在也没有了，所以从自己的站点提供更好。只是，如果手动去做取得 Google 响应、改写地址、加上 preload、校准备用字体这些事，就像本文的演示一样需要好几个脚本。`next/font` 把这些工作缩减成一次函数调用。

## 字体迟到时的画面

`font-display` 决定字体到达之前画什么。不写的话，[Chrome 和 Firefox 会等待字体，最长 3 秒不绘制文字](https://web.dev/articles/font-best-practices)。Google 的 CSS 也是，如果不在地址后加 `display=swap`，返回的规则就没有这个设置。

`swap` 先用备用字体绘制，字体到达后再替换。替换时如果字宽和行高不同，段落就会被挤动。衡量这种挤动的值就是 CLS。

使用 `swap` 的 D，CLS 在 0.02 左右，远低于 [web.dev](https://web.dev/articles/cls) 认为良好的 0.1。不管打开还是关闭 `next/font` 的备用字体校准，CLS 都一样。校准所作用的拉丁字母和挤动无关。

换成 `optional` 的话，挤动几乎为 0。代价是首次访问的用户即使字体已经下载完，也会一直看到备用字体。按照[规范](https://www.w3.org/TR/css-fonts-4/#font-display-desc)，`optional` 在绘制首屏时如果字体还没准备好，这个页面就不再使用它。下载好的字体会留在缓存里，下次访问时使用。

所以要在两者之间选：用 `swap` 接受轻微的挤动，还是用 `optional` 在首次访问时显示备用字体。这里的 CLS 是用 macOS 的备用字体测的，在 Windows 的 Malgun Gothic 下可能不同。

## 韩国服务的字体

我像首次访问那样打开几家韩国服务的首页，测量它们下载多少字体。

| 服务 | 字体 | 子集 | 字体传输量 |
|---|---|---|---|
| Musinsa | Pretendard，四种字重 | 无 | 3.3MB |
| Toss | Toss Product Sans，四种字重 | 无 | 2.0MB |
| Kakao 公司介绍 | 两款 Kakao 字体，各两种字重 | 无 | 1.4MB |
| Kurly | Pretendard 可变字体 | 有 | 501kB |
| Daangn | Pretendard 可变字体 | 有 | 262kB |

![韩国服务首页首次访问时的字体传输量。没有子集的三家为灰色，使用子集的两家为蓝色](12.png?w=720)

没有子集的三家和本文的 B 处于同样的状态。虽然是 woff2，但一个文件里装着一种字重的全部字。Kurly 和 Daangn 使用把 Pretendard 拆成切片的 CSS，只下载含有页面上用到的字的切片。

按 Fast 4G 的速度算，3.3MB 要 3 秒多，262kB 是 0.3 秒。这比直接从 Google 加载与否、加不加 preload 带来的差异大十倍以上。不过，每个字重一个文件的方式，下载一次后下次访问也会走缓存，所以回访用户多的服务，差距会变小。

## 总结

没有子集的字体，不管页面用了几个字，都要下载全部的字。在这个使用四种字体的页面上，即使是 woff2 也要 12MB、13 秒。拆成子集后，下载量减少到只有页面上用到的那些字，变成 0.6MB、2 秒。

拆完子集之后的选择，几乎没有带来时间差异。直接从 Google 加载与否、加不加 preload、校不校准备用字体，造成的差异都比同一页面多次打开时的波动还小。所以这些选择可以按别的标准来定。从个人信息和缓存来看，从自己的站点提供更好，而帮你省掉这些工作的工具就是 `next/font`。

韩国的大型服务里，仍有一些没有子集、每个字重发送一个大文件。希望你也在自己服务的 Network 面板里打开 Font 过滤器，看看有没有 MB 级的字体文件。如果有，先看子集，再考虑 `next/font` 或 preload。

:::ref
- [docs] [MDN, unicode-range](https://developer.mozilla.org/en-US/docs/Web/CSS/@font-face/unicode-range)
- [repo] [Fontsource](https://github.com/fontsource/fontsource)
- [docs] [fontTools, pyftsubset](https://fonttools.readthedocs.io/en/latest/subset/index.html)
- [article] [HTTP Archive, 2024 Web Almanac 字体章节](https://almanac.httparchive.org/en/2024/fonts)
:::
