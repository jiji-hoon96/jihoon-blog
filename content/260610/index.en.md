---
emoji: 🔬
title: 'How Tokens Work'
seoTitle: 'How LLM Tokens Work: BPE Tokenizers, KV Cache, and AI Costs'
date: '2026-06-10'
updatedAt: '2026-12-10'
categories: AI Tokens
description: 'AI tokens are neither words nor characters. How BPE builds them, why output costs more than input, why caching is cheaper, and why long context costs more.'
keywords: 'how LLM tokens work, BPE, Byte Pair Encoding, tokenizer, token embedding, prefill decode, KV cache, prompt caching, context window, self-attention, input output token costs, what is an AI token'
locale: en
translationOf: '260610'
sourceHash: 414dc678bbcc16a405964bab528e0ef1a2a5d7bd34db2719734696fcd4e81caa
---

When you use AI, you pay per token. This post explains what a token is, and why output costs more than input, why caching makes things cheaper, and why long conversations get expensive.

The short answer is that these prices come from the way a model processes tokens. Output is expensive because it has to be produced one token at a time. Caching is cheap because the model doesn't redo work it has already done. Long conversations are expensive because the computation where tokens look at each other grows with the square of the token count.

I've written several times about how to use AI tools, but when I tried to write about cutting costs, I realized I first had to understand how tokens are billed. So I'm laying that groundwork first.

## The Unit Called a Token

**A token is neither a word nor a character.** It is a unit made by grouping character combinations that often appeared together in the training data. So one word may become a single token, while another word gets split into several.

The method that builds these groups is BPE (Byte Pair Encoding). Almost every modern LLM uses it. It started as a [data compression](/240706) technique proposed by Philip Gage in 1994, and Sennrich's team at the University of Edinburgh brought it to translation models. The reason was that it can represent even words missing from the vocabulary by splitting them into small pieces.

The way BPE builds these groups is simple.

1. At first, one character is one token
2. Find the two tokens that appear next to each other most often in the training data
3. Merge those two into one new token
4. Repeat steps 2 and 3 until you reach the target count

Do this and frequent combinations like "th", "the", and "tion" gradually become single tokens.

![BPE repeatedly merging frequently adjacent character pairs to grow its set of tokens](2.webp?w=500)

The GPT family applies BPE to bytes instead of characters. Any character on a computer can be expressed as bytes, so even characters the tokenizer has never seen, such as emoji or Chinese characters, can be turned into tokens.

## Same Text, Different Token Counts

How tokens are grouped differs from tokenizer to tokenizer. A tokenizer is the tool that splits text into tokens. So the same sentence can have a different token count depending on the tokenizer.

![Token counts for the same text split with o200k_base and cl100k_base. In languages other than English, o200k_base produces fewer tokens](3.png)

According to [the material OpenAI released with GPT-4o](https://openai.com/index/hello-gpt-4o/), the new tokenizer is not much different from the old one for English, but it uses about 1.7 times fewer tokens for Korean sentences. For Korean users, the tokenizer change has a bigger effect.

It can go the other way too. Anthropic started using a new tokenizer with Opus 4.7, and its pricing docs note that the same text may be billed as up to 35% more tokens than before. Even if the price per token stays the same, more tokens means a bigger bill. So when you compare models, look at the price per token and the expected token count together.

## How Tokens Enter a Model

A model can't handle characters directly; it only computes with numbers. So tokens are turned into bundles of numbers before they go into the model.

1. The tokenizer splits the text into tokens
2. Each token gets its own number in the vocabulary (the token ID)
3. That number is used to pull one row out of a large table. This row is the bundle of numbers that carries the token's meaning (the embedding vector)
4. Position information, telling the model which token this is in the sequence, is added to it

Step 4 is needed because, left alone, the model doesn't know order. It would see "I like you" and "you like I" as the same thing.

![Structure of pulling one row from the embedding table with a token ID and turning it into a vector](4.png)

The token count on your bill is the result of the first step of this process: how many tokens the text was split into.

## Why Output Costs More

On a price list, output tokens cost several times more than input tokens. At Anthropic, output is 5 times input for every model. They are the same tokens, but the price differs because the model processes input and output differently.

Input is processed all at once. Whether the prompt has a thousand tokens or ten thousand, the GPU computes them at the same time. This stage is called prefill.

Output is produced one token at a time. Once the model makes a token, it appends it to the end of the input to make the next token, and repeats until the answer is done. This stage is called decode.

Decode is inefficient because every time the model makes one token, it has to read the whole model from memory again. According to [Databricks' analysis](https://www.databricks.com/blog/llm-inference-performance-engineering-best-practices), the GPU has compute to spare at this point but sits waiting for data to arrive from memory. In effect, it ties up an expensive GPU for that much longer.

Commercial reasons are probably mixed into the price too, but technically this difference is the background for why output is expensive. So getting shorter output cuts down the most expensive stage.

## KV Cache and Prompt Caching

Prompt caching is a feature that stores the opening part you send the same way every time and reuses it cheaply on the next call. According to [Anthropic's docs](https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching), input read from the cache costs only 10% of the normal price. You pay a little more the first time it is stored. The reason such a large discount is possible lies in a structure inside the model called the KV cache.

The model calculates how much each token should look at every other token, and for that it creates two intermediate values for each token (Key and Value). To make a new token, it needs these values for every token before it. Recomputing them from scratch every time would mean repeating the same calculation endlessly.

![How the KV cache works in a Transformer](1.webp)

The KV cache stores the Key and Value once they are computed and pulls them out again for reuse. It was originally built to speed up decode while producing a single answer.

Prompt caching uses these stored values across calls as well. It holds the Key and Value of an opening part that is the same every time, such as the system prompt or tool definitions, for a few minutes up to an hour, and if the next call starts with the same opening part, it skips the computation. It isn't a discount on the token price; the work of computing those tokens simply disappears.

Because of this structure, the cache only works if the opening part doesn't differ by even a single character. Each token's Key and Value depend on the tokens before it, so if even one thing changes near the front, every value after it changes. Put a single line with the current time at the very start of the prompt, and all the cache after it becomes useless.

Anthropic's cache is read in the order tool definitions, system prompt, conversation. So you need to put what doesn't change first and what changes every time last to keep the cache. It's also worth knowing that a prompt that is too short won't be stored even if you set up caching.

## Context Window

There is a limit to how many tokens a model can take at once. This limit is called the context window. The limit exists because the computation where tokens look at each other grows with the square of the token count.

The model has every token look at every other token once. With n tokens, there are n × n pairs. When the token count doubles, this computation becomes 4 times larger. Not every computation in the model is like this; it's the part where tokens look at each other.

![Structure in which every token looks at every other token, creating n × n cells](5.png)

[HuggingFace's estimate](https://huggingface.co/docs/transformers/en/llm_tutorial_optimization) shows how steep this is. Without optimization, holding this computation takes about 50MB for a thousand tokens, but close to 1TB for 100,000. The KV cache we saw earlier also takes up memory in proportion to the token count.

So if you keep dragging a long conversation along, the tokens you send grow and the computation grows quickly too. On top of that, the longer the context, the worse the model gets at handling information accurately. Keeping the context light helps both cost and accuracy.

## Wrapping Up

A token is a unit BPE makes by grouping frequent character combinations, and it enters the model after being turned into a bundle of numbers. Input is processed all at once, but output is made one token at a time, so it costs more. Caching is cheap because already computed Keys and Values aren't computed again, and that is also where the requirement that the opening part be identical comes from. Long conversations are expensive because the computation where tokens look at each other grows with the square of the token count.

Once you know these principles, you can see where the saving tips come from: get shorter output, put content that doesn't change first, and keep the context light. I wrote about actually applying and measuring those tips in [How to Save AI Tokens](/260611).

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
