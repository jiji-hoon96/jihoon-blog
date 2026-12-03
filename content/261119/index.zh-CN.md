---
emoji: '🛠️'
title: 'Chrome DevTools 系列目录'
seoTitle: 'Chrome DevTools 性能系列目录：排查页面卡慢原因的 9 篇文章'
date: '2026-11-19'
updatedAt: '2026-12-02'
categories: 前端 DevTools
description: '本系列按问题介绍页面变慢时用来排查原因的 Chrome DevTools 面板：Network、Performance、Lighthouse、Coverage 和 Application。这里列出 9 篇文章、阅读顺序、公开页面的观察范围与测量方法。'
keywords: 'Chrome DevTools 教程, DevTools 性能分析, Network 面板, Performance 面板, Lighthouse, Coverage 面板, 网页性能测量, 前端性能优化'
locale: zh-CN
translationOf: '261119'
sourceHash: 449eeb9b90b9bce798924cc7b49ee380ca50abedfb5e52e314dfb89f9bcd4f47
---

知道页面很慢，却不知道该从哪里开始找原因的前端开发者，可以在本系列中按问题查找 DevTools 的性能面板。每篇文章围绕一个问题展开，介绍用于寻找答案的功能。

我在公司处理页面性能时每天都会打开 Network 面板。最初我计划写 32 篇，从 Elements、Sources、Console 到 Recorder，逐一深入介绍所有面板。但带着性能问题打开 DevTools 时，往往是从相同的几个问题开始的：接收了什么、接收了多少，这些时间花在了哪里，主线程在忙些什么。因此我只保留了回答这些问题的面板，把目录精简为 9 篇。我会以官方文档和专业资料为依据进行讲解，也会加入真实浏览器界面的截图。

## 按问题划分的 9 篇文章

本系列的目录不是按标签页名称划分，而是围绕读者打开标签页时提出的问题组织。罗列功能的文章会变成一份功能目录，因为最后一节无法用一个决定把前面的章节串联起来。每篇文章聚焦一个问题，只整理回答该问题所需的功能。

每篇文章都可以独立阅读，不必先读前一篇。即使在保留下来的面板中，不回答性能问题的功能也已删去；如果一个面板无法通过一个问题讲完，就会拆分成子系列。

### Network

- **首屏会接收什么，接收多少**：请求列表、筛选器、列、Size、Initiator。[通过 Network 面板追踪 42 MB](/261120)
- **一个请求的时间花在哪里**：Waterfall、Timing 阶段、Priority、Protocol、Connection ID
- **如何通过改变条件缩小原因范围**：throttling、Request conditions、Overrides、Copy as、HAR

### Performance

- **录制前看什么**：Local metrics、Field metrics、Environment settings
- **如何阅读录制结果中的轨道**：概览、Main flame chart、Network、Frames、Interactions、Layout shifts
- **如何缩小变慢原因的范围**：Summary、Bottom-up、Call tree、Event log、Insights

### Lighthouse

- **除了分数，还要看什么**：3 种模式、throttling 方式、结果

### Coverage

- **接收的代码中有多少实际运行了**：Coverage

### Application

- **让返回和前往下一页更快的机制**：bfcache、Speculative loads、Frames

## 不涵盖的内容

- **调试面板**：Elements、Console、Sources 是在页面行为出错时打开的面板，与本系列的问题不同
- **内存与实时指标**：Memory 和 Performance monitor 处理的是页面长时间打开后出现的问题。本系列关注首屏和交互的速度，因此没有纳入
- **Network 中的请求内容**：详情标签页、Cookie、preflight、WebSocket、EventStream 更多用于确认行为，而不是速度
- **Performance 的深入录制**：本系列不介绍 Capture settings、Layers、Selector stats、Annotations 和扩展 API
- **其余面板**：Security、Issues、Recorder、Rendering、Layers、Animations、Device mode、Sensors、AI assistance、Media、WebAudio、WebAuthn、Autofill、CSS overview

本系列结束后，我会另写一篇面向原生开发的移动端文章。

## 观察范围与实测方法

观察对象是 Toss Bank 和 Toss Securities 的公开页面。我不登录账号，而是使用新建的配置文件打开页面查看，也不会截图登录页面和账户数据。我无法知道服务为何采用这样的设计，因此不会对此做出判断。我会介绍面板显示的数字，以及这些数字的产生原理。

真实服务的页面会随着部署变化，甚至同一天内也可能变化。因此，我会为所有数值标注测量日期和 Chrome 版本，同一篇文章中使用的数值和截图也只采用一次连续测量所得的内容。服务 bundle 已经过压缩，在读者难以照着同样过程操作的文章中，我会制作复现相同结构的小型演示，并一并测量。

## 阅读顺序

我会先写 Network 的三篇文章。读懂 Network 后，就更容易查看 Performance 的 Network 轨道。接下来按 Performance 三篇、Lighthouse、Coverage、Application 的顺序撰写。之所以把 Lighthouse 放在 Performance 之后，是因为 Performance 的第一篇文章会讲 Local metrics 与 Field metrics 的区别。理解了这一区别，才能读懂 Lighthouse 分数为什么会与真实用户的数值不同。

每发布一篇文章，我都会在本目录中添加链接。想了解每篇文章涵盖的面板和功能，可以按照上面的条目查看。

:::ref
- [docs] [Chrome for Developers，Chrome DevTools](https://developer.chrome.com/docs/devtools)
:::
