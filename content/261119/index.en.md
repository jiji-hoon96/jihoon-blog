---
emoji: '🛠️'
title: 'Chrome DevTools Series Table of Contents'
seoTitle: 'Chrome DevTools Performance Series: 9 Articles on Slow Pages'
date: '2026-11-19'
updatedAt: '2026-12-02'
categories: frontend DevTools
description: 'A 9-article Chrome DevTools series on finding why a page is slow, organized by question across Network, Performance, Lighthouse, Coverage, and Application.'
keywords: 'Chrome DevTools performance, Chrome DevTools series, Network panel, Performance panel, Lighthouse, Coverage panel, web performance debugging, frontend performance'
locale: en
translationOf: '261119'
sourceHash: 449eeb9b90b9bce798924cc7b49ee380ca50abedfb5e52e314dfb89f9bcd4f47
---

Frontend developers who know a page is slow but don’t know where to start looking for the cause can use this series to find DevTools’ performance panels by question. Each article focuses on one question and covers the features used to answer it.

I open the Network panel every day when working on page performance at my company. At first, I planned 32 articles that would take an in-depth look at every panel, one by one, from Elements, Sources, and Console all the way to Recorder. But when you open DevTools with a performance problem, it usually starts with the same questions: what is being received and how much, where that time went, and what kept the main thread busy. So I kept only the panels that answer these questions and cut the index down to 9 articles. I explain them based on official documentation and specialist resources, and include screenshots from an actual browser.

## 9 Articles Organized Around Questions

The index for this series is organized around the questions readers ask when they open a tab, rather than tab names. An article that lists features becomes a feature catalog because its final section cannot tie the earlier sections together with a single decision. Each article focuses on one question and brings together only the features needed to answer it.

You can read each article without reading the one before it. Even within the panels I kept, I left out features that do not answer a performance question, and if a panel’s questions cannot be covered in one article, I split them into a subseries.

### Network

- **What does the first screen receive, and how much?**: Request list, filters, columns, Size, Initiator. [Following 42 MB through the Network panel](/261120)
- **Where does the time for a request go?**: Waterfall, Timing phases, Priority, Protocol, Connection ID
- **How can you narrow down the cause by changing conditions?**: throttling, Request conditions, Overrides, Copy as, HAR

### Performance

- **What should you look at before recording?**: Local metrics, Field metrics, Environment settings
- **How do you read the tracks in a recording?**: Overview, Main flame chart, Network, Frames, Interactions, Layout shifts
- **How do you narrow down the cause of a slowdown?**: Summary, Bottom-up, Call tree, Event log, Insights

### Lighthouse

- **What can you learn beyond the score?**: Three modes, throttling methods, results

### Coverage

- **How much of the code received was actually executed?**: Coverage

### Application

- **What makes going back and loading the next page faster?**: bfcache, Speculative loads, Frames

## What I Don’t Cover

- **Debugging panels**: Elements, Console, and Sources are panels you open when a page behaves incorrectly, so they answer different questions from this series
- **Memory and real-time metrics**: Memory and Performance monitor deal with problems that build up on pages left open for a long time. This series covers the speed of the first screen and of interactions, so I left them out
- **Request contents in Network**: Detail tabs, cookies, preflight, WebSocket, and EventStream are used to check behavior rather than speed
- **Advanced recording in Performance**: This series does not cover Capture settings, Layers, Selector stats, Annotations, or the extension API
- **Remaining panels**: Security, Issues, Recorder, Rendering, Layers, Animations, Device mode, Sensors, AI assistance, Media, WebAudio, WebAuthn, Autofill, CSS overview

After this series, I’ll write a separate mobile article for native development.

## Observation Scope and Measurement Methods

The observations focus on public screens from Toss Bank and Toss Securities. I inspect them in a fresh profile without logging in, and do not capture login screens or account data. I cannot know why the services made those choices, so I do not judge them. I cover the numbers shown by the panels and how those numbers arise.

Actual service screens can change with deployments, even on the same day. So I include the measurement date and Chrome version with every figure, and use only figures and screenshots measured consecutively in one session for each article. Service bundles are minified, so for articles where readers would find it hard to follow the same process, I also build and measure a small demo that reproduces the same structure.

## Reading Order

I’ll write the three Network articles first. Once you know how to read Network, it is easier to read the Network track in Performance. After that, I’ll write the three Performance articles, then Lighthouse, Coverage, and Application, in that order. Lighthouse comes after Performance because the first Performance article covers the difference between Local metrics and Field metrics. Once you understand that difference, you can see why a Lighthouse score differs from the values real users get.

I’ll add links to this index as each article comes out. Readers who want to check which panels and features each article covers can follow the items above.

:::ref
- [docs] [Chrome for Developers, Chrome DevTools](https://developer.chrome.com/docs/devtools)
:::
