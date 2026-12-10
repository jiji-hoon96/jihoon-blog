---
emoji: 🔎
title: '42 MB Traced with the Network Panel'
seoTitle: 'Chrome DevTools Network: Tracing 42 MB with Initiator'
date: '2026-11-20'
updatedAt: '2026-12-10'
categories: frontend Performance DevTools
description: 'The Toss Bank home page downloads 42MB. Using the Network panel summary row, Size, and Initiator, I found 27MB were originals fetched to read one pixel.'
keywords: 'Chrome DevTools Network panel, how to use the DevTools Network tab, Initiator async stack, Disable cache first visit, loading lazy images, canvas getImageData, image transfer size optimization'
locale: en
translationOf: '261120'
sourceHash: e8cbafab8273946892d797f358448be2d3145df3ad8eb3fca8d3cd80eb5106f0
---
When you first open the Toss Bank home page, the browser downloads 42MB. That is quite a lot for a single web page. This post is a record of tracing where those 42MB came from using only the Network panel in Chrome DevTools.

To give the result first: 27MB of the 42MB were images downloaded to decide card background colors. The page was downloading whole original images just to read the color of one pixel near the edge of each card image. You could not see this from image sizes alone. I only found out after opening a field in the Network panel called Initiator.

I use the Network panel every day at work, but apart from hunting for failed API calls, I rarely looked closely. So I decided to follow it from start to finish on the Toss Bank home page (`www.tossbank.com`), which anyone can open without logging in. I cannot know why Toss Bank built it this way, so I only talk about what the panel shows.

## The summary row at the bottom

Open the Network panel and reload the page, and the bottom of the panel shows how many files the page downloaded and how big they were. The Toss Bank home page came to 156 files and 42MB.

To look at images only, click Img in the filter bar at the top. The bottom row then switches to the total for images alone. There were 57 images, 40MB.

Of the 42MB, 40MB is images, and the remaining 2MB is other files such as HTML, JavaScript, and fonts. So I start with the biggest images.

The bottom row shows two sizes. transferred is what actually came over the network, and resources is the size after decompression. In this post I want to know how much was actually downloaded, so I only look at transferred.

The Toss Bank home page changes often, so the numbers may be a little different if you open it now. The numbers in this post were measured on November 20, 2026.

## The Size column

With the Img filter on, click the Size column header to sort the largest files to the top. At the top was the hero banner, and below it the thumbnail images of the feed cards were grouped together.

![The Network panel for the Toss Bank home page with the Img filter on and sorted by Size. The Initiator of the banner at the top is Parser, and the Initiator of the card thumbnails below it is Script](1.png?w=720)

Both were originals far larger than the size they are drawn at on screen. The hero banner's original is 5120x2800, but it is drawn at 1600x1000. The card thumbnail's original is 3200x2160, but it is drawn at 302x170. Even on a screen that draws twice the pixels, like a Retina display, a card only needs to be 604px wide, yet it downloads one that is 3200px.

A single 2MB logo SVG also stood out. That was because two PNGs were embedded in the file as base64.

So far this is an ordinary image optimization story. But the Initiator column shows that the card thumbnails were requested by JavaScript, not by an `<img>` on the screen.

## The Initiator column

The Initiator column shows what created the request. The banner says Parser. That means the browser was reading the HTML, met an `<img>` tag, and requested it.

The card thumbnails say Script. That means JavaScript sent the request while it was running.

The cards on screen are clearly `<img>`, so why Script? Click the request and open the Initiator tab, and you see the call order of the code that led to this request.

![The Initiator tab for the same request. The call order that created the request is split into three groups: Image, setTimeout, and await in fetch](2.png?w=720)

Read from bottom to top and you get the order in which things happened. A function that was waiting for data resumes (`await in fetch`), updates state, and sets a timer (`setTimeout`). When the timer fires, function `T` puts the address into an image (`Image`). Click `index-8989962b29fa3f03.js:1` on the top line and the Sources panel opens that code.

## The original downloaded to read one pixel

Here is what function `T` does.

1. Downloads the original card thumbnail with `new Image()`
2. Draws the downloaded image onto a canvas of the same size
3. Reads one pixel near the top-right corner
4. Uses that color as the card background color

It is code that fills the card background with the color at the edge of the thumbnail. But to read one pixel, it downloads the whole 3200x2160 original. On the first screen, 24 thumbnails were downloaded this way, totaling 27MB. That is two-thirds of the 40MB of images.

![A diagram of the same original image requested along two paths. The card's img requests it when it nears the screen, while the script's new Image() requests all 24 at once, draws each onto a canvas, and reads one pixel](3.png?w=720)

The amount downloaded is not the only problem. Drawing a 3200x2160 image onto a canvas of the same size creates, by calculation, a picture of about 27MB in memory. This repeats for every thumbnail.

## Requests lazy could not stop

The cards' `<img>` has `loading="lazy"`. It means don't download the image until it gets close to the screen. Even so, all 24 were downloaded on the first screen.

That is because lazy only defers the request of that `<img>` tag. If JavaScript requests the same address separately, it downloads right away regardless of lazy.

By the `<img>` rule, there were 12 cards that were not due to download yet. [Chrome fetches lazy images in advance once they come within 1,250px below the screen](https://web.dev/articles/browser-level-image-lazy-loading), and these cards sit further down than that. The script downloaded these 12, 17MB, ahead of time. On a mobile screen, cards are laid out one per row and more of them get pushed off screen, so the amount downloaded early grew to 24MB.

The hero banner was also downloading images that are not visible. On a mobile screen it downloaded four desktop banners, 10MB, and on desktop it downloaded four mobile banners, 1.4MB. That is because even when it is hidden with `display: none`, the browser still downloads an `<img>`.

## Numbers measured with Disable cache

Turn on Disable cache in the Network panel and the page loads without using the cache. [Chrome's documentation](https://developer.chrome.com/docs/devtools/network/reference) introduces this feature as a way to emulate a first-time visitor, so people often turn it on when measuring first-visit performance. When I turned it on for the Toss Bank home page and measured again, 42MB grew to 52MB.

![With Disable cache on, the same thumbnails are downloaded twice, as Parser and as Script, and the transfer total in the bottom row grows to 52MB](4.png?w=720)

The extra 10MB is the same thumbnails downloaded twice. With the cache on, the `<img>` that comes later reuses the thumbnail the script already downloaded. Turn on Disable cache and that reuse is blocked too, so the same file is downloaded once more. The rows where the same file name appears twice, as Parser and as Script, are those cases.

But even a first-time visitor uses the cache within the same page. The cache is empty, but that does not mean there is no cache. So on a page that requests the same file twice, a value measured with Disable cache on comes out larger than a real first visit.

To measure a first visit on a page like this, right-click the request list and use Clear browser cache to empty the cache, then reload with Disable cache off. Measured this way, I got the same 42MB as when first opening the page.

## A demo with the same structure

The Toss Bank home page keeps changing, so I built the same structure as a [demo](https://github.com/jiji-hoon96/blog-labs/tree/main/image-color-sampling) and measured again. It has 24 large card images and only changes how the card background color is decided, in three ways. The color-reading code works the same way as Toss Bank's `T`.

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

- **Reading from the original**: reads the color from the original image, like Toss Bank
- **Reading from a thumbnail**: reads the color from a small 64x43 thumbnail
- **Precomputed color**: computes the color ahead of time and receives it as JSON

The amount downloaded was 16.8MB for reading from the original, 8.0MB for reading from a thumbnail, and 7.9MB for the precomputed color. Reading from the original downloads even the cards far from the screen, so it doubles. Reading from a small thumbnail adds only 0.1MB. With Disable cache on, only reading from the original grew, to 24.7MB.

## Wrapping up

Of the 42MB the Toss Bank home page downloads, 40MB was images, and 27MB of that was original images the script downloaded to read one pixel of card background color. Because JavaScript sent these requests, `loading="lazy"` could not stop them, so even cards far from the screen were downloaded on the first screen.

Only a few features were needed to find this. I looked at the total with the summary row at the bottom, kept only images with the Img filter, and sorted by Size to see the biggest first. Up to that point, all I could tell was that the images were large. I only learned why they were downloaded after opening Initiator.

In your own service, too, I hope you will turn on the Img filter, sort by Size, and check whether the Initiator of the top images is Parser or Script. If it is Script, neither `loading="lazy"` nor `srcset` works on that request.

:::ref
- [docs] [MDN, Allowing cross-origin use of images and canvas](https://developer.mozilla.org/en-US/docs/Web/HTML/How_to/CORS_enabled_image)
- [docs] [Chrome DevTools, Inspect network activity](https://developer.chrome.com/docs/devtools/network)
:::
