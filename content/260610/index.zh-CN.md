---
emoji: 🔬
title: 'Token 的工作原理'
seoTitle: 'LLM Token 工作原理：从 BPE tokenizer 与 KV cache 看 AI 成本根源'
date: '2026-06-10'
updatedAt: '2026-12-10'
categories: AI Token
description: 'AI Token 既不是单词也不是字符。本文依次讲解 BPE tokenizer 如何生成 Token、Token 如何变成数字进入模型、为什么输出比输入贵、缓存为什么能降低价格，以及长上下文为什么更贵，帮你理解 AI 计费背后的原理。'
keywords: 'LLM Token 原理, BPE, Byte Pair Encoding, tokenizer, token embedding, prefill decode, KV cache, prompt caching, context window, self-attention, 输入输出 Token 成本, 什么是 AI Token'
locale: zh-CN
translationOf: '260610'
sourceHash: 414dc678bbcc16a405964bab528e0ef1a2a5d7bd34db2719734696fcd4e81caa
---

用 AI 时，你是按 Token 付费的。这篇文章解释 Token 是什么，以及为什么输出比输入贵、用缓存为什么会便宜、对话变长为什么会变贵。

先说结论：这些价格都来自模型处理 Token 的方式。输出贵，是因为必须一个 Token 一个 Token 地生成。缓存便宜，是因为不用重做已经做过的计算。长对话贵，是因为 Token 之间互相参考的计算量随 Token 数的平方增长。

我写过好几次怎么使用 AI 工具，但想写降低成本的话题时，发现得先弄清 Token 是怎么计费的。所以先把这个基础整理一下。

## Token 这个单位

**Token 既不是单词，也不是字符**。它是把训练数据中经常一起出现的字符组合打包成一个的单位。所以同样是一个单词，有的会变成一个 Token，有的会被拆成好几个。

生成这种打包的方法叫 BPE（Byte Pair Encoding）。现在几乎所有 LLM 都用这个方法。它原本是 Philip Gage 在 1994 年提出的[数据压缩](/240706)技术，后来爱丁堡大学的 Sennrich 研究团队把它用到了翻译模型上。原因是它能把词表里没有的词也拆成小片段来表示。

BPE 生成打包的过程很简单。

1. 一开始，一个字符就是一个 Token
2. 在训练数据中找出最常相邻出现的两个 Token
3. 把这两个合并成一个新 Token
4. 重复第 2 步和第 3 步，直到达到设定的数量

这样一来，"th"、"the"、"tion" 这类常见组合会逐渐变成一个 Token。

![BPE 反复合并经常相邻出现的字符对、逐步增加 Token 的过程](2.webp?w=500)

GPT 系列不是对字符，而是对字节应用 BPE。计算机里的任何字符都能用字节表示，所以即使是表情符号或汉字这类没见过的字符，也能转成 Token。

## 同样的文本，不同的 Token 数

Token 怎么打包，每个 tokenizer 都不一样。tokenizer 是把文本拆成 Token 的工具。所以同一句话，换一个 tokenizer，Token 数就会不同。

![用 o200k_base 和 cl100k_base 拆分同一文本的 Token 数对比。在英语以外的语言中，o200k_base 的 Token 更少](3.png)

从 [OpenAI 随 GPT-4o 一起公开的资料](https://openai.com/index/hello-gpt-4o/)来看，新 tokenizer 在英语上和旧的差别不大，但韩语句子用的 Token 少了约 1.7 倍。对韩语用户来说，tokenizer 更换的效果更大。

反过来也有变多的情况。Anthropic 从 Opus 4.7 开始使用新 tokenizer，并在价格文档中写明，同样的文本可能会比以前多算最多 35% 的 Token。即使每 Token 的价格不变，Token 数一多，账单也会增加。所以比较模型时，要把每 Token 价格和预计 Token 数放在一起看。

## Token 进入模型的过程

模型不能直接处理文字，只会计算数字。所以 Token 在进入模型之前，会先变成一组数字。

1. tokenizer 把文本拆成 Token
2. 每个 Token 得到它在词表里的编号（Token ID）
3. 用这个编号从一张很大的表里取出一行。这一行就是承载 Token 含义的一组数字（embedding 向量）
4. 再加上表示这是第几个 Token 的位置信息

之所以需要第 4 步，是因为不做处理的话，模型不知道顺序。它会把"我喜欢你"和"你喜欢我"看成一样的东西。

![用 Token ID 从 embedding 表中取出一行并转换为向量的结构](4.png)

账单上的 Token 数，就是这个过程第一步的结果，也就是文本被拆成了多少个 Token。

## 输出为什么贵

看价格表，输出 Token 比输入 Token 贵好几倍。Anthropic 的所有模型，输出都是输入的 5 倍。同样是 Token，价格却不同，是因为模型处理输入和输出的方式不一样。

输入是一次性处理的。提示词的 Token 不管是一千个还是一万个，GPU 都同时计算。这个阶段叫 prefill。

输出是一个 Token 一个 Token 生成的。生成一个 Token 后，把它接到输入末尾，再生成下一个 Token，一直重复到回答结束。这个阶段叫 decode。

decode 效率低，是因为每生成一个 Token，都要把整个模型从内存里重新读一遍。根据 [Databricks 的分析](https://www.databricks.com/blog/llm-inference-performance-engineering-best-practices)，这时 GPU 明明还有计算能力，却在等数据从内存送过来。相当于把昂贵的 GPU 占用了更长时间。

价格里大概也掺杂了商业上的原因，但从技术上看，这个差异就是输出贵的背景。所以让输出短一些，就能减少最贵的那个阶段。

## KV cache 与 prompt caching

prompt caching 是把每次都一样发送的开头部分存起来，在下一次调用时便宜地复用的功能。按照 [Anthropic 文档](https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching)，从缓存读取的输入只需支付原价的 10%。第一次存储时要多付一点。之所以能给这么大的折扣，原因在于模型内部一个叫 KV cache 的结构。

模型要计算每个 Token 应该在多大程度上参考其他 Token，为此会给每个 Token 生成两个中间值（Key 和 Value）。要生成新 Token，就需要前面所有 Token 的这些值。如果每次都从头重算，就会无休止地重复同样的计算。

![Transformer 中 KV cache 的工作结构](1.webp)

KV cache 就是把算过一次的 Key 和 Value 存起来，再取出来复用的结构。它最初是为了在生成一个回答的过程中加快 decode 而设计的。

prompt caching 把这些存储值也用在调用与调用之间。它把系统提示词、工具定义这类每次都一样的开头部分的 Key 和 Value 保留几分钟到一小时，如果下一次调用以同样的开头开始，就跳过计算。这不是给 Token 打折，而是计算这些 Token 的工作本身消失了。

因为这个结构，缓存只有在开头部分一个字都不差时才能用。每个 Token 的 Key 和 Value 取决于它前面的 Token，所以前面哪怕只改一处，后面的值就全变了。只要在提示词最前面放一行每次都变的时间，后面的缓存就全部作废。

Anthropic 的缓存按工具定义、系统提示词、对话的顺序读取。所以要把不变的内容放在前面，把每次都变的内容放在后面，缓存才能保持。另外也值得知道，太短的提示词即使设置了缓存也不会被存储。

## 上下文窗口

模型一次能接收的 Token 数有上限。这个上限叫上下文窗口。之所以有上限，是因为 Token 之间互相参考的计算量随 Token 数的平方增长。

模型会让每个 Token 都参考其他所有 Token 一次。Token 有 n 个，配对就有 n × n 个。Token 数翻倍，这部分计算就变成 4 倍。并不是模型的所有计算都这样，是 Token 之间互相参考的那部分这样。

![每个 Token 都参考其他所有 Token、形成 n × n 个格子的结构](5.png)

从 [HuggingFace 的估算](https://huggingface.co/docs/transformers/en/llm_tutorial_optimization)可以看出增长有多陡。不做优化的话，装下这部分计算，一千个 Token 大约 50MB 就够，但 10 万个 Token 需要将近 1TB。前面说的 KV cache 也会按 Token 数占用内存。

所以如果一直拖着长对话不处理，发送的 Token 会增加，计算量也会快速增长。而且上下文越长，模型准确处理信息的能力也越差。让上下文保持轻量，对成本和准确度都有好处。

## 总结

Token 是 BPE 把常见字符组合打包而成的单位，变成一组数字后进入模型。输入一次性处理，输出却要一个 Token 一个 Token 地生成，所以更贵。缓存便宜，是因为已经算好的 Key 和 Value 不用重算，开头部分必须完全一样这个条件也由此而来。长对话贵，是因为 Token 之间互相参考的计算量随 Token 数的平方增长。

了解这些原理后，就能明白为什么会有让输出短一点、把不变的内容放前面、让上下文保持轻量这些省钱方法。实际应用并测量这些方法的经过，我整理在了 [AI Token 节省方法](/260611)里。

:::ref
- [paper] [Philip Gage, A New Algorithm for Data Compression (1994)](https://en.wikipedia.org/wiki/Byte-pair_encoding)
- [paper] [Sennrich, Haddow, Birch, Neural Machine Translation of Rare Words with Subword Units (ACL 2016)](https://arxiv.org/abs/1508.07909)
- [article] [Jay Alammar, The Illustrated Transformer](https://jalammar.github.io/illustrated-transformer/)
- [docs] [HuggingFace, Byte-Pair Encoding tokenization](https://huggingface.co/learn/nlp-course/en/chapter6/5)
- [docs] [HuggingFace, Transformers KV Cache strategies](https://huggingface.co/docs/transformers/en/kv_cache)
- [repo] [OpenAI, tiktoken](https://github.com/openai/tiktoken)
- [article] [Yennie Jun, All languages are NOT created (tokenized) equal](https://www.artfish.ai/p/all-languages-are-not-created-tokenized)
- [article] [Baseten, A guide to LLM inference and performance](https://www.baseten.co/blog/llm-transformer-inference-guide/)
:::
