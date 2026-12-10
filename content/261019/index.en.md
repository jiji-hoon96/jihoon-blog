---
emoji: 🔤
title: 'Korean Web Font Subsets and next/font'
seoTitle: 'Korean Web Font Optimization: Subsets, next/font, and More'
date: '2026-10-19'
updatedAt: '2026-12-10'
categories: frontend Performance
description: 'I measured a Korean page with four fonts as TTF, woff2, subsets, Google-hosted, and next/font. Subsets cut 17MB to 0.6MB; the rest barely changed timing.'
keywords: 'Korean web font optimization, unicode-range, woff2, font subsetting, variable fonts, next/font, font-display, self-hosting Google Fonts, cache partitioning, Noto Sans KR, Pretendard'
locale: en
translationOf: '261019'
sourceHash: 0c9ecb2ca55e9932452457bacc244196133643ca762ed4a33958b8423034dc1a
---

There are many ways to make Korean web fonts lighter. The usual ones are converting to woff2, splitting into subsets, loading straight from Google's servers, using `next/font`, and picking a `font-display` value. I took one Korean page that uses four fonts, deployed it separately for each of these methods, and measured how much font data it downloads and how long it takes to get all of it.

To give the result first: the only thing that made a difference was subsetting. Font transfer dropped from 17MB to 0.6MB, and on a slow mobile connection what took 18 seconds came down to 2. The other methods made differences smaller than the variation you get from opening the same page several times. So if you want to shrink your web fonts, look at subsetting first.

The demo and measurement scripts are in [jiji-hoon96/blog-labs](https://github.com/jiji-hoon96/blog-labs/tree/main/web-fonts), and you can open the deployed pages yourself at [hooninedev-web-fonts.netlify.app](https://hooninedev-web-fonts.netlify.app/full-d-google/).

## A Page with Four Fonts

The test page is a straight copy of the body of this blog's [overlay-kit post](/260921). I chose a real post instead of a short sample because how much Korean font data you download depends on which characters appear on the page.

![Fonts by part of the test page. Headings use Noto Serif KR, body text uses Inter and Noto Sans KR, and code uses JetBrains Mono](1.png?w=720)

As you often see on tech blogs, the page splits text across four fonts. Body text uses Inter for Latin and Noto Sans KR for Korean, in four weights. Headings use Noto Serif KR, a serif (Myeongjo) family, and code uses the monospaced JetBrains Mono. Counting weights and styles, the page needs eleven font files.

## Subsets

A subset is a font split into small files by character range. In this post I call each of those files a slice.

The browser doesn't download a font as soon as it reads the CSS. It downloads it when it is drawing text and finds that it needs that font. And if the CSS states with `unicode-range` which characters each font file contains, the browser downloads only the slices that contain characters used on the page. The [CSS Fonts specification](https://www.w3.org/TR/css-fonts-4/#unicode-range-desc) defines it that way.

Below is the rule for one slice used in this experiment. It holds frequently used Korean characters such as `U+ac00` (가), `U+c774` (이), and `U+d558` (하), along with some Latin characters.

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

![A font split into many slices, with only the slices containing characters used on the page being downloaded](2.png?w=720)

With Korean fonts this difference is bound to be large. Noto Sans KR contains 23,000 characters, Hanja included. Without subsets, you download every one of them to draw a single post.

## The Five Pages Compared

I made five copies of the same page, changing only how fonts are delivered. The starting point is Google Fonts. Google serves different fonts depending on the requesting browser. To clients it doesn't recognize as a browser, such as curl, it serves one TTF file per weight; to the latest Chrome it serves woff2 split into slices.

- **A (TTF)**: the TTF files Google serves, uploaded as is
- **B (woff2)**: A's TTF files only converted to woff2. No subsets
- **C (self-cut slices)**: A's TTF files cut into the same character ranges Google uses. Each weight is cut separately
- **D (Google response)**: the CSS and slices Google serves to the latest Chrome, uploaded as is
- **D-range**: same as D, but the weights were requested as a range instead of listed one by one

From A to B only the file format changes, and from B to C only subsetting changes. So you can see separately how much each one saved. All five copies are on the same Netlify site, so differences from downloading from different places don't get mixed in.

## How Much Font Data Is Downloaded

Here is how much font data each of the five copies downloads.

| Page | Font files | Font transfer |
|---|---|---|
| A. TTF | 11 | 17.2MB |
| B. woff2 | 11 | 12.0MB |
| C. Self-cut slices | 58 | 679kB |
| D. Google response | 28 | 579kB |
| D-range | 28 | 579kB |

Converting to woff2 turns 17MB into 12MB, and splitting into subsets turns it into 0.7MB. Most of the savings came from subsetting.

### TTF and woff2

In A, a single Korean font file is over 2.8MB. However few characters the page has, the file contains all 23,000 of them.

![Network panel for page A. It downloads eleven TTF files, totaling 17,206kB](3.png?w=720)

The biggest file was the heading font. Noto Serif KR alone is 4.9MB, yet the only Korean it draws is the 50 characters in nine headings.

Converting to woff2 as in B brings it down 30% to 12MB. Still, you download 12MB to draw one post. Each file contains every character, so changing the format doesn't change how many characters you download.

![The same panel for page B. It downloads eleven woff2 files, totaling 12,045kB](4.png?w=720)

This 30% depends on how the server sends TTF. Netlify sent TTF compressed, so A was already less than half its original size. If your server sends TTF uncompressed, users download the full uncompressed size of 40MB. You can tell which it is by checking the Content-Encoding response header in the Network panel.

### C, Split into Subsets

C cuts the same TTF files along the character ranges Google uses. The Korean font becomes 124 slices: the 2,000 most used characters are split across 20 slices, and the rest across 100. The Google Fonts team explained this scheme in [the post announcing Japanese support](https://developers.googleblog.com/en/google-fonts-launches-japanese-support/).

![The same panel for page C sorted by name. It downloads a few slices per weight, 58 in total, for 679kB](5.png?w=720)

The CSS has 661 slice rules, but the browser downloaded only 58. Most of them are slices holding frequently used characters. The heading font, which was 4.9MB, became 6 slices containing the 50 heading characters, 113kB.

Sometimes a single character pulls in a whole slice. On this page, the only character that falls in slice 56 is "눴" from "나눴다" ("divided"), and that one character was enough to download the slice.

### D, Using Google's Response

D downloads the same range as C but with half as many files. That's because Google's slices are variable fonts. A variable font is a font where a single file can draw several weights.

![The same panel for page D. It downloads 28 slices, totaling 579kB](6.png?w=720)

C downloaded separate slices for each of Noto Sans KR's four weights, 46 in all. D draws all four weights from one slice, so 19 are enough.

But the amount downloaded dropped less than you might expect. A variable slice is nearly twice as large as a single-weight slice. So looking at Noto Sans KR alone, files dropped from 46 to 19, but the download went from 441kB to 370kB, only 16% less.

D-range downloads the same font files as D. When you request weights as a range, Google writes one CSS rule per slice instead of one per weight, so only the CSS gets smaller. After compression that difference nearly disappears too, so in terms of download size you can treat it as the same as D.

## Time Taken

Since the download sizes differed, the times differed accordingly. I used the Fast 4G setting in Chrome DevTools to emulate a slow mobile connection and measured the time until the last font arrived.

![Time the last font arrived on Fast 4G. A takes 18.5 seconds, B 13.2 seconds, and C, D, and D-range around 2 seconds](9.png?w=720)

A took 18.5 seconds and B took 13.2 seconds. That's nearly the same as the download size divided by the connection speed. C, D, and D-range, which have subsets, took around 2 seconds. Converting to woff2 saved 5 seconds; subsetting saved 11.

I couldn't rank C, D, and D-range. Opening the same page repeatedly swung anywhere from 1.5 to 3 seconds each time, and this swing was larger than the differences between pages.

Most of the swing came from runs where the file wasn't on the Netlify CDN and the request had to go all the way to the origin server. So I compare C and D only by download size and file count.

All of these pages set `font-display: swap`. It tells the browser to draw with another typeface first until the font arrives. So even A's users start reading within 1 second, and over the next 17 seconds the letter shapes change as fonts arrive.

## The Cost of Subsets

Subsets have costs too.

First, the CSS gets bigger. A's font CSS is 0.4kB, while C's and D's are 107kB. That's because each of the 661 rules lists its own character range.

The browser doesn't draw the screen until it has downloaded all of this CSS. So if you host it yourself, it's better to compress the CSS heavily ahead of time. For this CSS, the size Netlify sent and the size pre-compressed at the highest level differed by a factor of seven.

The number of requests also grows. Eleven files became 58. From HTTP/2 on, many requests go out at once over one connection, so the cost of one more request is small, but it isn't zero.

Characters outside the ranges aren't drawn with the web font. Google's ranges don't cover every character in Noto Sans KR, and most of what's left out is rarely used Hanja. It had no effect on this page, but if your service mixes Hanja into personal or place names, you should check.

On screens where characters come in later, like input fields or chat, the slice for a new character is downloaded when that character appears. Moving on to the next post can also download new slices. The amount measured on the first screen isn't the whole story.

## How to Apply Subsets

If you use Google Fonts, just link Google's CSS URL as is. Next.js's `next/font/google` also fetches this response at build time and serves it from your own site.

If you host fonts yourself, npm packages like Fontsource come with subsets. `@fontsource/noto-sans-kr` is split into the same ranges as Google, like C, and `@fontsource-variable/noto-sans-kr` is variable slices, like D. The structure has differed between versions in the past, so it's safer to open the CSS of the version you use and check that `unicode-range` is there.

If the font isn't on Google, cut it yourself. That's the case of C. Use the font tool fontTools to cut the font per range and save each piece as woff2, then write a rule per slice with its `unicode-range`. The script for this is in `scripts/` in the demo repo.

You can see where your own service stands by turning on the Font filter in the Network panel. If there's one MB-sized file per weight, there are no subsets. If there are many slices of a few dozen kB each, you're using subsets. File names in real services are hashes, so you can't tell from the names alone; look at the size and count.

## Loading Straight from Google's Servers

The choices after subsetting barely change how much is downloaded. Instead, they change where and when fonts are downloaded. The first of these is whether to load straight from Google's servers or serve from your own site.

If you link Google's CSS URL as is, the browser has to open new connections to two of Google's servers. To see that cost, I made two more pages that load the same fonts as D straight from Google. One only links the CSS, and the other adds `preconnect`, which opens the connection ahead of time.

| Page | Font transfer | Last font arrived |
|---|---|---|
| D, served from own site | 579kB | 1.74s |
| Loaded straight from Google | 576kB | 1.73s |
| Loaded straight from Google, with preconnect | 576kB | 1.76s |

The three were almost the same. These were measured on a different day from the earlier figure, so D's value also differs; compare only within this table.

![Connection order when serving from your own site versus loading straight from Google](11.png?w=720)

It isn't that there was no connection cost. The first connection to Google's CSS server took 0.1 to 0.2 seconds. The connection to the font server, on the other hand, took no time. Google puts a header in the CSS response telling the browser to connect to the font server in advance, so the browser opens that connection while it's downloading the CSS.

That said, this measurement understates the cost of extra connections. The Fast 4G setting only adds latency to each request; it doesn't slow down the process of establishing a connection. On a really slow connection, one more place to connect to costs more.

Loading straight from Google used to have one advantage. Since many sites used the same Google font URLs, a font already downloaded on another site could be reused from the cache.

Not anymore. [Since version 86, Chrome partitions the cache per site](https://developer.chrome.com/blog/http-cache-partitioning), so even with the same URL, a different site downloads it again. When I actually opened the same page from a different site, it downloaded all 28 fonts again from scratch.

## next/font

`next/font` makes these choices for you at build time. It fetches Google's CSS and fonts and serves them from your own site, preloads the fonts, and adjusts the size of the fallback typeface used before the font arrives to match the web font. The CSS and slices it fetches from Google are almost the same as D. But Inter italic came as a variable file instead of D's static file and was 26kB larger, and the preloaded Latin slice of Noto Sans KR added another 26kB, so it downloaded 631kB, 52kB more than D.

When I built a Next.js page with the same body text and measured it, the last font arrived at 1.81 seconds. That's 0.07 seconds off from D in the previous table, smaller than the swing between repeated loads. On a Korean page, preload and fallback adjustment don't apply to Korean.

Preload applies only to Latin slices. That's because you can't choose Korean in `next/font`'s `subsets` option. Korean isn't dropped, though. `subsets` only decides which slices to preload; the Korean slices stay in the CSS as they are.

If anything, among the preloaded slices, Noto Sans KR's Latin slice was a file this page didn't need. Latin characters are drawn by Inter, which is listed first.

Fallback adjustment also applies only to Latin. `next/font` adjusts sizes based on Arial, and Arial has no Korean. So Korean is first drawn without adjustment in Apple SD Gothic Neo, the default Korean font on macOS.

Even so, there are reasons to use `next/font`. When [the Next.js 13 announcement](https://nextjs.org/blog/next-13) introduced this tool, it stressed that the browser sends no requests to Google at all. Earlier that same year, a [regional court in Munich](https://www.gesetze-bayern.de/Content/Document/Y-300-Z-GRURRS-B-2022-N-612), Germany, held it unlawful for a website to pass visitors' IP addresses to Google without consent while loading Google Fonts. Serving from your own site avoids this problem.

The benefit of sharing the cache is gone now too, so serving from your own site is better. But doing it by hand, fetching Google's response, rewriting the URLs, adding preload, and adjusting the fallback typeface, takes several scripts, as in this post's demo. `next/font` reduces that work to a single function call.

## The Screen When Fonts Arrive Late

`font-display` decides what to draw before the font arrives. If you leave it out, [Chrome and Firefox wait for the font and don't draw text for up to 3 seconds](https://web.dev/articles/font-best-practices). Google's CSS, too, gives you rules without this setting unless you add `display=swap` to the URL.

`swap` draws with the fallback typeface first and switches when the font arrives. If letter widths and line heights differ at the switch, paragraphs get pushed around. The measured value of this shifting is CLS.

D, using `swap`, had a CLS of around 0.02, well below the 0.1 that [web.dev](https://web.dev/articles/cls) considers good. CLS was the same whether `next/font`'s fallback adjustment was on or off. The Latin characters the adjustment applies to had nothing to do with the shifting.

Switching to `optional` brings shifting to almost 0. In exchange, first-time visitors see the fallback typeface the whole time, even after the font has downloaded. Per [the specification](https://www.w3.org/TR/css-fonts-4/#font-display-desc), `optional` doesn't use a font on that page if it isn't ready when the first screen is drawn. The downloaded font stays in the cache and is used on the next visit.

So you choose between accepting a small shift with `swap` and showing the fallback typeface on the first visit with `optional`. This CLS was measured with the macOS fallback typeface, so it may differ with Malgun Gothic on Windows.

## Fonts on Korean Services

I opened the home pages of a few Korean services as if visiting for the first time and measured how much font data they download.

| Service | Fonts | Subsets | Font transfer |
|---|---|---|---|
| Musinsa | Pretendard, four weights | No | 3.3MB |
| Toss | Toss Product Sans, four weights | No | 2.0MB |
| Kakao company site | Two Kakao typefaces, two weights each | No | 1.4MB |
| Kurly | Pretendard variable font | Yes | 501kB |
| Daangn | Pretendard variable font | Yes | 262kB |

![First-visit font transfer on Korean service home pages. The three without subsets are gray, the two using subsets are blue](12.png?w=720)

The three without subsets are in the same state as B in this post. They use woff2, but one file holds every character for one weight. Kurly and Daangn use CSS that splits Pretendard into slices, so they download only the slices containing characters used on the page.

At Fast 4G speeds, 3.3MB is a little over 3 seconds and 262kB is 0.3 seconds. That's more than ten times the difference from choosing whether to load straight from Google or add preload. That said, one file per weight is also served from the cache on the next visit once downloaded, so for services with many returning users the difference gets smaller.

## Summary

A font without subsets downloads every character, however few the page uses. On this four-font page that was 12MB and 13 seconds even with woff2. Splitting into subsets cut the download to just the characters used on the page: 0.6MB and 2 seconds.

The choices after subsetting made almost no difference in time. Whether to load straight from Google, add preload, or adjust the fallback typeface made less difference than opening the same page several times. So you can pick these by other criteria. For privacy and caching, serving from your own site is better, and `next/font` is the tool that takes that work off your hands.

Some large Korean services still send one big file per weight without subsets. I'd like you to turn on the Font filter in your service's Network panel and check whether there are MB-sized font files. If there are, look at subsetting before `next/font` or preload.

:::ref
- [docs] [MDN, unicode-range](https://developer.mozilla.org/en-US/docs/Web/CSS/@font-face/unicode-range)
- [repo] [Fontsource](https://github.com/fontsource/fontsource)
- [docs] [fontTools, pyftsubset](https://fonttools.readthedocs.io/en/latest/subset/index.html)
- [article] [HTTP Archive, 2024 Web Almanac Fonts chapter](https://almanac.httparchive.org/en/2024/fonts)
:::
