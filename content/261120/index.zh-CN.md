---
emoji: 🔎
title: '用 Network 面板追踪 42 MB'
seoTitle: 'DevTools Network 实战：用 Initiator 追踪 Toss Bank 的 42 MB'
date: '2026-11-20'
updatedAt: '2026-12-10'
categories: 前端 性能 DevTools
description: '打开 Toss Bank 首页会下载 42MB。顺着 Chrome DevTools Network 面板底部的汇总行、Size 和 Initiator 往下追，发现其中 27MB 是为了读取卡片背景色的一个像素而下载的原图。文中也讲了 lazy 为什么没能拦住这些请求。'
keywords: 'Chrome DevTools Network 面板用法，开发者工具 Network 请求分析，Initiator 调用栈，Disable cache 首次访问，loading lazy 图片，canvas getImageData，图片传输量优化'
locale: zh-CN
translationOf: '261120'
sourceHash: e8cbafab8273946892d797f358448be2d3145df3ad8eb3fca8d3cd80eb5106f0
---
第一次打开 Toss Bank 首页时，浏览器会下载 42MB。对一个网页来说，这个量相当大。这篇文章记录的是只用 Chrome 开发者工具的 Network 面板，追查这 42MB 从哪里来的过程。

先说结果：42MB 中有 27MB 是为了确定卡片背景色而下载的图片。为了读取卡片图片边缘一个像素的颜色，页面把原图整张下载了下来。只看图片大小是看不出这一点的，打开 Network 面板里一个叫 Initiator 的项目之后才知道。

我在公司每天都用 Network 面板，但除了找失败的 API 之外，很少仔细看。所以我决定用不登录谁都能打开的 Toss Bank 首页（`www.tossbank.com`），从头到尾追一遍。Toss Bank 为什么这样做我无从得知，所以只讲面板上看得到的东西。

## 底部汇总行

打开 Network 面板并刷新页面，面板最下方会显示这个页面下载的文件数量和大小。Toss Bank 首页是 156 个文件，42MB。

如果只想看图片，就点上方筛选栏里的 Img。这时最下面一行会变成只统计图片的值。图片是 57 张，40MB。

42MB 中 40MB 是图片，剩下的 2MB 是 HTML、JavaScript、字体等其他文件。所以先从大的图片看起。

最下面一行有两个大小。transferred 是实际通过网络下载的大小，resources 是解压后的大小。这篇文章关心的是实际下载了多少，所以只看 transferred。

Toss Bank 首页经常变化，现在打开的话数字可能会略有不同。本文的数字是 2026 年 11 月 20 日测的。

## Size 列

在开着 Img 筛选的状态下点击 Size 列的表头，文件会从大到小排列。最上面是顶部横幅，下面聚集着信息流卡片的缩略图。

![在 Toss Bank 首页的 Network 面板中打开 Img 筛选并按 Size 排序的画面。最上面横幅的 Initiator 是 Parser，下面卡片缩略图的 Initiator 是 Script](1.png?w=720)

两者都是比屏幕上绘制尺寸大得多的原图。顶部横幅的原图是 5120x2800，屏幕上却按 1600x1000 绘制。卡片缩略图的原图是 3200x2160，屏幕上却按 302x170 绘制。即使以 Retina 这类按两倍像素绘制的屏幕为准，卡片宽 604px 就够了，实际却下载了 3200px 的图。

一个 2MB 的 logo SVG 也很显眼。原因是文件里用 base64 塞了两张 PNG。

到这里还是常见的图片优化话题。可是看 Initiator 列会发现，卡片缩略图不是屏幕上的 `<img>` 请求的，而是 JavaScript 请求的。

## Initiator 列

Initiator 列显示是谁发起了这个请求。横幅是 Parser。意思是浏览器在读取 HTML 时遇到了 `<img>` 标签，于是发起了请求。

卡片缩略图是 Script。意思是 JavaScript 在运行过程中发出了请求。

屏幕上的卡片明明是 `<img>`，为什么是 Script？点击请求、打开 Initiator 标签页，就能看到这个请求经过了哪些代码，也就是调用顺序。

![同一个请求的 Initiator 标签页。发起请求的调用顺序分成 Image、setTimeout、await in fetch 三组显示](2.png?w=720)

从下往上读，就是事情发生的顺序。等待数据的函数继续执行（`await in fetch`），修改状态后设置一个定时器（`setTimeout`）。定时器触发后，函数 `T` 把地址填进图片（`Image`）。点击最上面一行的 `index-8989962b29fa3f03.js:1`，Sources 面板就会打开那段代码。

## 为读一个像素下载的原图

函数 `T` 做的事情是这样的。

1. 用 `new Image()` 下载卡片缩略图的原图
2. 把下载的图片画到同样大小的 canvas 上
3. 读取右上角附近的一个像素
4. 把这个颜色用作卡片背景色

这是想用缩略图边缘的颜色来填充卡片背景的代码。可是为了读一个像素，它把 3200x2160 的原图整张下载下来。首屏这样下载的缩略图有 24 张，27MB。是 40MB 图片的三分之二。

![同一张原图经由两条路径被请求的示意图。卡片的 img 在接近屏幕时才请求，脚本的 new Image() 则一次性请求 24 张，画到 canvas 上后读取一个像素](3.png?w=720)

问题也不只是下载量。把 3200x2160 的图片画到同样大小的 canvas 上，按计算会在内存里生成一张约 27MB 的图。每张缩略图都要重复一次。

## lazy 没能拦住的请求

卡片的 `<img>` 上带着 `loading="lazy"`。意思是在接近屏幕之前不要下载图片。即便如此，首屏还是把 24 张全下载了。

因为 lazy 只推迟那个 `<img>` 标签自己的请求。如果 JavaScript 另外请求同一个地址，就会不管 lazy 立刻下载。

按 `<img>` 的标准，有 12 张卡片还没到该下载的时候。[Chrome 会在 lazy 图片进入屏幕下方 1,250px 范围内时提前下载](https://web.dev/articles/browser-level-image-lazy-loading)，这些卡片在比这更靠下的位置。脚本把这 12 张、17MB 提前下载了。在移动端屏幕上，卡片一行只放一张，更多卡片被挤到屏幕外，所以这样提前下载的量增加到了 24MB。

顶部横幅也在下载屏幕上看不到的图片。在移动端屏幕上，它下载了四张桌面端横幅，10MB；在桌面端，下载了四张移动端横幅，1.4MB。因为用 `display: none` 藏起来的 `<img>`，浏览器也会下载。

## 用 Disable cache 测的数字

打开 Network 面板的 Disable cache，页面会在不使用缓存的情况下下载。[Chrome 文档](https://developer.chrome.com/docs/devtools/network/reference)把这个功能介绍为“模拟首次访问的用户”，所以测首次访问性能时常会打开它。在 Toss Bank 首页打开它重新测，42MB 增加到了 52MB。

![打开 Disable cache 后，同一张缩略图以 Parser 和 Script 被下载两次，最下面一行的传输量增加到 52MB](4.png?w=720)

多出的 10MB 是同一批缩略图被下载了两次。开着缓存时，后来的 `<img>` 会直接复用脚本先下载好的缩略图。打开 Disable cache 后，这种复用也被挡住，同一个文件就会再下载一次。画面上同一个文件名以 Parser 和 Script 出现两次的行，就是这种情况。

可是，即使是第一次来的访客，在同一个页面里也会用缓存。缓存只是空的，并不是没有缓存。所以对于会把同一个文件请求两次的页面，打开 Disable cache 测出的值会比真实的首次访问大。

要在这种页面上测首次访问，可以在请求列表上右键，用 Clear browser cache 清空缓存，然后在关闭 Disable cache 的状态下刷新。这样测，得到的是和第一次打开时一样的 42MB。

## 同样结构的演示

Toss Bank 首页一直在变，所以我把同样的结构做成了[演示](https://github.com/jiji-hoon96/blog-labs/tree/main/image-color-sampling)，重新测了一遍。放了 24 张大卡片图片，只把确定卡片背景色的方法换成三种。读取颜色的代码和 Toss Bank 的 `T` 是同样的方式。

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

- **从原图读取**: 像 Toss Bank 一样用原图读取颜色
- **从缩略图读取**: 用 64x43 的小缩略图读取颜色
- **预先算好的颜色**: 预先计算颜色，用 JSON 接收

下载量分别是：从原图读取 16.8MB，从缩略图读取 8.0MB，预先算好的颜色 7.9MB。从原图读取会把离屏幕很远的卡片也下载下来，所以翻了一倍。从小缩略图读取只多出 0.1MB。打开 Disable cache 后，只有从原图读取增加到了 24.7MB。

## 总结

Toss Bank 首页下载的 42MB 中有 40MB 是图片，其中 27MB 是脚本为了读取卡片背景色的一个像素而下载的原图。这些请求是 JavaScript 发出的，所以 `loading="lazy"` 拦不住，离屏幕很远的卡片也在首屏就被下载了。

找到这个问题用到的功能没几个。用底部汇总行看总量，用 Img 筛选只留下图片，按 Size 排序从大的看起。到这一步，只能知道图片很大。为什么要下载，是打开 Initiator 之后才知道的。

希望你也在自己的服务里打开 Img 筛选、按 Size 排序，然后看一看靠上的图片的 Initiator 是 Parser 还是 Script。如果是 Script，那个请求对 `loading="lazy"` 和 `srcset` 都不起作用。

:::ref
- [docs] [MDN, Allowing cross-origin use of images and canvas](https://developer.mozilla.org/en-US/docs/Web/HTML/How_to/CORS_enabled_image)
- [docs] [Chrome DevTools, Inspect network activity](https://developer.chrome.com/docs/devtools/network)
:::
