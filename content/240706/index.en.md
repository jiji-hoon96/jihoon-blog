---
emoji: 🗜️
title: "Understanding Compression Algorithms"
seoTitle: "Compression Algorithms Compared: GZIP, Zstandard, Brotli"
date: "2024-07-06"
updatedAt: "2026-12-10"
categories: curiosities software
description: "Comparing ZIP, GZIP, ZSTD, BZIP2, XZ, and Brotli for a 2GB+ build folder on S3: how they differ, why tar.gz beats zip, and why I'd now pick tar.zst."
keywords: "compression algorithm comparison, zstd compression, gzip vs zstd, tar.gz vs zip, tar.zst, Brotli, solid archive, frontend build optimization"
locale: en
translationOf: '240706'
sourceHash: dfc174ab4c15a4e66fabff5012699853cbb1d09193f20b8c2ebe2e3b8946a6e2
---

At work, I was given the job of uploading a build folder of over 2GB to S3. Once I started uploading, I saw that both the upload time and the storage cost changed with the folder size. So I started looking into how to compress it before uploading to make it efficient.

There turned out to be more kinds than I expected: zip, gzip, zstd, bzip2, xz, and so on. This post is my record of how each of these formats differs. To give the conclusion first: back then I chose tar.gz, which can be extracted anywhere. If I chose again today, I would look at tar.zst first, which produces the same size much faster.

## Two criteria for choosing compression

When you compare compression formats, you look at two things: how small the output gets (compression ratio) and how quickly it finishes (speed). Usually, making something smaller takes more computation and therefore more time. So you end up picking a reasonable point between the two.

Before the comparison, one thing is worth knowing. Almost every compressor in use today started from LZ77, which appeared in 1977. LZ77 treats the data it has already passed as a kind of dictionary and replaces repeated parts with a short reference that says "go back this many characters and copy this many." The farther back it looks, the more repeats it catches, but the more computation and memory it needs.

DEFLATE, which zip and gzip use, is LZ77 with Huffman coding added on. Huffman coding shrinks the data once more by giving shorter bit codes to symbols that appear often. How LZ77 differs from its sibling LZ78 is covered separately in [The Difference Between LZ77 and LZ78](/240701).

## ZIP

ZIP is a file format Phil Katz created in 1989. It is the compression format that even people who don't work with computers run into most easily. Its structure is a box called ZIP with a compression method called DEFLATE inside.

ZIP compresses each file separately. That makes it easy to pull out just one file from the archive. On the other hand, even if several files contain the same content, it can't take advantage of that repetition, so it can end up less compact than tar.gz, which we'll look at later.

It opens on Windows, macOS, and Linux without any extra program. If the archive has to be extracted on several operating systems, it is the safest choice.

## GZIP

GZIP uses the same DEFLATE as ZIP. The difference is that GZIP compresses only a single file. ZIP also does the job of putting several files into one box, but GZIP doesn't.

So to compress a folder with GZIP, you first bundle the files into one with TAR, then compress the result with GZIP. That is what a `.tar.gz` file is.

GZIP looks for repeats only within the last 32KB. It can't catch repeats that are farther apart than that. You can pick a compression level from 1 to 9; higher is slower but smaller.

On Unix-like systems it is used almost as a standard for distributing source code, compressing logs, and software packages. Web servers still use it a lot to compress responses, but that role is gradually moving to Brotli.

## ZSTD

ZSTD (Zstandard) was created by Yann Collet at Meta and released in 2016. Its biggest strength is that it compresses about as small as GZIP while compressing and decompressing much faster.

The stage that finds repeats is the same as in the LZ77 family. In the stage that shrinks the bits afterward, it uses a method that packs things more tightly than Huffman coding. Compression levels go from 1 to 22, so you can use a low level when you need to send fast and a high level when you're storing for a long time.

In the official zstd benchmark, comparing level 1 against level 1, ZSTD compresses about 510MB per second and zlib (the library GZIP uses) about 105MB. Compression is about 5 times faster, and ZSTD's output is slightly smaller. In other words, you don't have to give up size to get speed.

Starting with v1.5.7, released in February 2025, multi-core compression is on by default (up to 4 cores). GZIP uses only one core, so the real-world speed gap gets even wider. Major Linux distributions also use ZSTD to compress packages.

## BZIP2

BZIP2 rearranges data into an order that is easier to compress, then compresses it through several stages. It makes output smaller than GZIP, but both compression and decompression are slow.

Its last release was in 2019, and development has almost stopped. ZSTD is ahead in both compression ratio and speed, so more and more new projects choose ZSTD.

## XZ

XZ is a format that uses LZMA, from the LZ77 family. Of the formats in this post, it produces the smallest output. In exchange, compression is very slow and uses a lot of memory. It suits archiving, where saving storage space matters most.

In March 2024, a backdoor was found in xz-utils, XZ's core library (CVE-2024-3094). Someone had spent two years building trust, got maintainer access, and then planted it. Major distributions immediately rolled back to a safe version. XZ's technical value is unchanged, but it is worth knowing about when choosing tools.

## TAR

TAR (Tape Archive) is not a compression tool. It is a tool that bundles many files and folders into a single file. As the name says, it was originally made for backing up to magnetic tape, so it just appends files one after another in order.

TAR preserves Unix file information such as permissions, owner, modification time, and symbolic links as is. ZIP sometimes can't keep all of this information, so TAR is the better fit for deploying to servers.

TAR itself doesn't make anything smaller. If anything, it gets slightly bigger because of the information attached to each file.

That's why it is used together with GZIP, BZIP2, XZ, and ZSTD. `.tar.gz`, `.tar.bz2`, `.tar.xz`, and `.tar.zst` are those combinations. TAR bundles, and the compression tool shrinks.

On Windows you need a separate program such as 7-Zip.

## Brotli

If you are a frontend developer, Brotli is also worth knowing. It is a compression algorithm made by Google, used when the browser receives server responses (`Content-Encoding: br`).

All major browsers support it, and it makes text files like JavaScript, CSS, and HTML smaller than GZIP does. So on the web, "use Brotli first, and GZIP if that's not available" is the common approach.

If you upload build artifacts to S3 and serve them through a CDN, pre-compressing static files with Brotli can cut the amount of data transferred. Back then there weren't many resources on it, so I couldn't adopt it, but it is worth revisiting later.

## Why tar.gz is smaller than zip

tar.gz ends up smaller than zip because of the difference between compressing the files all at once and compressing them one by one.

With tar.gz, TAR joins all the files into one, and GZIP compresses that whole thing in one go. So if content from file A shows up again in file B, that repeat can be replaced with a single reference. This way of bundling and then compressing everything at once is called a solid archive.

zip compresses each file separately, so even if files A and B have the same code, they don't know about each other. When there are dozens of JavaScript files with similar structure, as in a build folder, this difference grows.

That said, a solid archive has two downsides.

- **Extracting a single file**: All the files are joined into one, so to get one out you have to decompress all the data in front of it
- **Corruption**: If the middle gets damaged, you can lose all the data after it. With zip, you would lose only the one damaged file

If you often need to pull specific files out of the archive, zip is the better fit.

## Choosing between tar.gz and tar.zst

In 2024 I chose tar.gz for compatibility. After uploading to S3, the archive had to be extracted in several environments, so tar.gz, which extracts anywhere, was the safe choice. This is the command I used.

```sh
# c: 묶기, z: GZIP으로 압축, v: 진행 상황 출력, f: 파일 이름 지정
tar -czvf archive.tar.gz directory/
```

If I did the same job again today, I would look at tar.zst first.

At level 1, compression speed is 105MB per second for GZIP and 510MB for ZSTD. For a 2GB build folder, a simple calculation gives about 19 seconds for GZIP and about 4 seconds for ZSTD. Using multiple cores makes it even shorter. That difference adds up with every deployment.

```sh
# tar.zst 생성
tar --zstd -cf archive.tar.zst directory/

# 압축 레벨 지정 (-T0은 쓸 수 있는 모든 코어를 쓴다)
tar -cf archive.tar.zst -I 'zstd -3 -T0' directory/
```

The size is also about the same as GZIP's or smaller, so you lose almost nothing in exchange for the speed.

But you need to check first whether the receiving side can decompress zstd. Major Linux distributions already have it installed, and on macOS you can install it with `brew install zstd`. It may be missing on older systems or minimal installs. If compatibility matters most, tar.gz is still the safe choice.

## Side-by-side comparison

| Format     | Algorithm       | Ratio     | Speed     | Notes                       |
| ---------- | --------------- | --------- | --------- | --------------------------- |
| **ZIP**    | DEFLATE         | Medium    | Fast      | Opens anywhere, compresses each file separately |
| **GZIP**   | DEFLATE         | Medium    | Fast      | Compresses one file only, used with TAR |
| **ZSTD**   | Zstandard       | High      | Very fast | Wide range of levels        |
| **BZIP2**  | BWT+MTF+Huffman | High      | Slow      | Development stopped         |
| **XZ**     | LZMA2           | Very high | Very slow | Smallest, backdoor incident |
| **Brotli** | Brotli          | High      | Medium    | Used for web response compression |

## Wrapping up

At first I thought, "Can't I just zip it up?" But after working with a build folder of over 2GB, I saw that upload time and cost changed noticeably depending on what I compressed it with.

To sum up: if it has to extract anywhere, zip or tar.gz; if it has to be made quickly, tar.zst; if it has to be stored as small as possible, xz. I also learned this time that tar combinations, which compress all the files together, come out smaller than zip. It was a question I had never thought about before, and I'm glad I got to look into it. I hope this post is a small help to someone who has to choose a compression format.
