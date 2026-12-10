---
emoji: 🎲
title: 'Decision Models, Jev and Kev'
seoTitle: 'Jev Decision Model Tested: Confidence Thresholds and Kev'
date: '2026-09-22'
updatedAt: '2026-12-10'
categories: AI Calibration
description: "Can you trust Jev's probabilities enough to set a threshold in code? Confidence is computed, calibration varied by dataset; I also ran Kev on my own data."
keywords: 'Jev, TypeSafe AI, System One model, RLCD, model calibration, ECE, confidence threshold, decision model, Kev open source, Jev use cases'
locale: en
translationOf: '260922'
sourceHash: 5c4afcfc9203846b336fdd39cd677c02789034e3ae3efec4ebe0d1cabb13a139
---

Jev, released by TypeSafe AI on September 15, 2026, is a model that returns a probability for each option instead of a sentence. This post is my record of checking whether you can trust those probabilities enough to draw a line in your code like "if it's above this value, handle it without a human check."

To give the conclusion first: you shouldn't trust those probabilities as is; you have to measure them again on your own data. The `confidence` Jev returns is a value made by applying one formula to the probabilities, and how honest the probabilities themselves are also varied a lot by dataset. When I ran a reproduction model on my own data, there were almost no decisions I could trust enough to handle automatically.

## What Jev returns

Jev doesn't write sentences. You define the shape of the answer in advance, and it picks from those options and returns probabilities with its pick. TypeSafe calls this a System One Model; in this post I call it a decision model. There are three question types.

| Type | What it asks | What it returns |
|---|---|---|
| `choice` | Which of these is it | Choice, `probabilities`, `confidence` |
| `score` | What level is it | Score, `legend`, `probabilities`, `confidence` |
| `noul` | Is it true | One probability between 0 and 1 |

There's no step that writes out a sentence one token at a time, so it's fast and cheap. It reads the input once and outputs probabilities right away, so there's no output charge; only input costs $0.042 per million tokens. There's also an [outside analysis](https://archerhume.com/posts/jevs-architecture-unmasked/) saying a question with 200 options comes back as fast as one with 2.

The founder, Diogo Almeida, is one of the authors of the [InstructGPT paper](https://arxiv.org/abs/2203.02155). He asks why, when models have been great at conversation for years, all the automation is missing. His point is that a chatbot a person uses while watching it and a decision running on a server with no one watching are different jobs. Jev targets the second.

TypeSafe calls its method of training toward calibrated decisions RLCD, but as of September 23, 2026, it hadn't published a paper or technical report.

## A line drawn on probabilities

The first use that caught my eye was browser automation. Browserbase opened a [PR](https://github.com/browserbase/stagehand/pull/2953) that plugs Jev into `act()` of Stagehand, its browser automation tool. It sends the :term[accessibility tree]{key="accessibility-tree"}, the list of elements on the page, and asks "which element should be clicked next?"

Across 40 tasks, the median `act()` time dropped from 1.97 seconds to 0.46 seconds, and of 147 actions, only 4 were handed to an LLM. When I wrote this post in September 2026, the PR hadn't been merged yet.

![Stagehand's act() asking Jev about candidate elements and handing off to an LLM when the probability is low](1.png?w=720)

This PR sets the bar for accepting Jev's answer at [a probability of 0.7](https://www.browserbase.com/blog/what-is-jev), and hands anything below it to an LLM. That's where this post's question came from. **Can you trust the probability a model returns and draw a threshold in code?**

When you can trust the probabilities, the model's :term[calibration]{key="calibration"} is said to be right. If you gather the answers the model said 0.9 for and nine out of ten are actually right, it's calibrated. The metric that measures the gap is :term[ECE]{key="ece"}, and 0 is perfect. There's a longer explanation in [LLM Calibration and Overconfidence](/260917).

But honest probabilities alone aren't enough to draw a threshold. A model that says 0.6 for every input has an ECE of 0 if it's actually right 60% of the time, but wherever you draw the line, nothing gets separated. So along with ECE, this post looks at "the share you can handle automatically while keeping error within 5%." You accept answers in order from the highest confidence down, and it's the share you've accepted right before the error of the accepted answers would go over 5%.

Other people's benchmarks alone made it hard to judge, so I also checked with my own data. This blog has a check that blocks Korean transliterations of English words, which I call the gate in this post. It's the rule that replaces `피커` with `picker`.

The regular expressions catch only the words that are certain, and transliterations that should stay as they are, like `멀티스레드` (multithread) or `콜 스택` (call stack), I judge by hand every time. There are only two answers, "revert to English" and "keep," and the decision has to be made inside the build with no human checking. That's the same as Stagehand's decision.

## How confidence is calculated

A Jev response holds probabilities in two shapes. `probabilities` is the probability given to each option, and `confidence` is a single number between 0 and 1. When you draw a threshold, the one you reach for first is `confidence`, but that value doesn't come from the model; it's one formula applied to `probabilities`.

![A figure showing that the model produces probabilities and confidence is a value computed from that distribution](3.png?w=720)

Here's the `choice` formula in [system-one-adapter-python](https://github.com/typesafe-ai/system-one-adapter-python), which TypeSafe published.

```python
def choice_confidence(probs: list[float]) -> float:
    """Scale peak choice probability from uniform to certainty."""
    if len(probs) == 1:
        return 1.0

    normalized_probs = _normalize(probs)
    uniform_probability = 1.0 / len(normalized_probs)
    return (max(normalized_probs) - uniform_probability) / (1.0 - uniform_probability)
```

It takes the highest probability, subtracts "the probability when you know nothing" (1/K when there are K options), and stretches the result to between 0 and 1. With three options and a top probability of 0.8, `confidence` comes out as 0.7.

![A figure that makes the confidence scale by pulling 1/K on the top-probability scale down to 0](4.png?w=720)

This repository isn't the real Jev server; it's an implementation that imitates the same API with an LLM. Still, the [TypeSafe docs](https://docs.typesafe.ai/confidence) describe `confidence` as a statistic computed from the probability distribution, and real API responses matched this formula too. A [repository](https://github.com/SamuelSacco/jev-exploration) that recorded real responses shows a response where the higher of two options was 0.52 and `confidence` came back as 0.04. Plug it into the formula and you get `(0.52 − 0.5) / (1 − 0.5) = 0.04`.

The problem is that this value reads like a calibrated probability. TypeSafe's [announcement post](https://typesafe.ai/blog/introducing-system-one-models-and-jev) says "Calibrated: higher confidence means higher accuracy," but the calibration claim is tied to `probabilities`. In an [independent measurement](https://github.com/scienthoon/jev-ood-calibration) that read `confidence` as the probability of being right and measured ECE, all three datasets came out worse than with `probabilities`.

When the number of options differs from question to question, the problem gets bigger. The same 0.8 becomes 0.6 with two options and 0.75 with five. If you use a single threshold where option counts are mixed, the real bar ends up different for each question.

Conversely, if the number of options is always the same, `confidence` is just the top probability stretched out, so the order of answers stays the same. In that case you only need to convert the threshold.

## Calibration that differs by dataset

The calibration of `probabilities` varied nearly tenfold by dataset. The repository of [Kev](https://github.com/jaredpalmer/kev), a Jev reproduction built by Jared Palmer, has records measured by calling the real Jev. Seven datasets, 5,743 items in all.

ECE was 0.011 on the best dataset and 0.105 on the worst. Same model; only the data changed.

You can see why by putting average confidence and accuracy side by side. Leaving out the one dataset with the highest accuracy, average confidence was bunched between 0.851 and 0.906. On the same six datasets, accuracy moved twice as widely, from 0.753 to 0.857. The model was about equally confident whether the data was hard or easy, and that difference became ECE directly.

![A chart where, across 7 evaluation datasets, average confidence stays nearly the same and only accuracy moves](5.png?w=720)

In fact, on all seven datasets, ECE was almost the same as average confidence minus accuracy. That means the gap was mostly in one direction: overconfidence.

Other benchmarks are similar. In a [measurement](https://github.com/anisselbd/jev-phishing-bench) on 2,000 phishing emails, Jev's accuracy was 62.6%, and Claude Haiku 4.5, used for comparison, was 81.3%. ECE was also worse for Jev, at 0.154 against Haiku's 0.097. A model that puts calibration forward as its training goal lost on calibration too.

The share you can handle automatically within 5% error also split by dataset, from 0.486 to 1.000. And this is the value when you pick the best threshold within the sample, so it's no guarantee that error will stay within 5% after you deploy. You shouldn't quote any one of these numbers like a model spec sheet.

## The transliteration experiment

When I ran a reproduction model on my transliteration gate, there were almost no decisions it could handle automatically within 5% error.

Instead of Jev, I ran Kev-9B on my own computer. It's a reproduction model with light extra training on top of Qwen3.5-9B-Base, released under Apache-2.0. So the numbers below are not Jev's numbers.

Kev was trained on English tasks, and it trails Jev even on English tasks. Jev also says [English is its main training language](https://docs.typesafe.ai/models).

I took the evaluation sentences from 18 of my blog posts. The correct answer was decided by which spelling this blog consistently uses for that word. I split the sentences into two groups.

- **Words in the gate**: 24 words the regular expressions already know, 102 sentences. 23 sentences to revert, made by turning words like `picker` into transliterations, and 79 sentences to keep, where `리렌더링` (rerendering) or `콜 스택` are used as they actually appear
- **Words not in the gate**: 13 words the regular expressions don't know, 60 sentences. 30 sentences to revert, made by transliterating `loader` and `mutation`, and 30 sentences to keep, where `리듀서` (reducer) or `스냅샷` (snapshot) are used as they actually appear

![A figure splitting words in the gate and words not in the gate into sentences to revert and sentences to keep](6.png?w=720)

The model answered "should be reverted" for all 162 sentences. It got every sentence to revert right and every sentence to keep wrong. So the 0.500 accuracy on words not in the gate is a number that comes from the sentences being split half and half, more than from the model's skill.

On words in the gate it got 0.225, lower than the 0.775 you'd get by just guessing the more common answer without reading the sentence. The current regular-expression gate gets all of these right.

And yet the model was confident. On words in the gate, 49% of its answers had confidence of 0.9 or higher, and of those answers, the share actually right was 0.240.

The share it could handle automatically within 5% error was 0.010 on words in the gate and 0 on words not in the gate. **On words not in the gate, no matter how high you raised the threshold, there wasn't a single decision it could handle automatically within 5% error.**

I also checked whether the model just says "yes" to anything. Asking "Is this sentence written in English?" about the same Korean sentence gave 0.02, and asking "Is this sentence written in Korean?" gave 0.98. The model reads Korean and can say "no." Still, the possibility remains that the wording of the gate question itself was bad.

When I asked the same decision as `noul` and as `choice`, the conclusion split on 14% to 17% of sentences. The two questions are computed separately without seeing each other. So you shouldn't take a threshold tuned for one question type and reuse it with another.

## What happened when I put the rule in state

Even when I gave it the rule as well, accuracy on words not in the gate stayed the same.

The TypeSafe docs recommend adding reference material to the input (`state`) instead of retraining the model. So I added the transliteration rule paragraph from `write-post.md` and ran it again. The longer input made response time 2.4 times longer.

On words not in the gate, accuracy stayed at 0.500. Before, it got all 30 sentences to revert right and all sentences to keep wrong; this time it got 8 sentences to revert and 22 sentences to keep right. The number right is the same 30. By word, it actually dropped from 7 of 13 to 5.

![A figure comparing the number of sentences answered correctly before and after adding the rule. Both are 30](7.png?w=720)

On words in the gate, accuracy rose from 0.225 to 0.676, but you can't call that improved skill. The rule paragraph I added names those words, so it effectively gave away the answers.

On top of that, the model didn't learn to tell them apart; it just switched its answers toward "mostly keep." There are 79 sentences to keep, so just leaning that way raises the score. It got only 1 of the 23 sentences to revert right.

It wasn't that the model didn't read the sentences. Once I gave it the rule, the probabilities scattered from sentence to sentence for the same word. It reads them but can't tell them apart.

This result also shakes the earlier interpretation. If one input sentence can flip the answers wholesale, the initial "revert everything" may also have been the question wording's fault rather than the model's limit. I couldn't rule this out.

## Where decision models do well

My experiment failed, but public benchmarks show there are places where decision models do well. Places where there are no labels and data you've never seen keeps coming in.

In a [spam measurement](https://github.com/bitnovus/jev-spam-eval), on emails similar to the training data Jev scored 98.3% and a classifier trained on word frequencies (TF-IDF regression) scored 98.4%, a tie. But on kinds of email the classifier hadn't seen in training, it was Jev 98.6% to the classifier's 73.0%, a big gap. On the other hand, in the phishing measurement above, Jev lost even to the 91.6% scored by a single rule based on a list of link addresses.

If you can collect labels, training a small classifier is cheaper, faster, and more accurate. The regular expression winning on words in my gate is the same case. Decision models fit places where situations are new every time so you can't collect labels, but a decision has to be made right away.

I think this also explains why my transliteration decision failed. That decision needs specific knowledge of which words have settled in Korean technical writing, and a 9B reproduction model trained on English tasks doesn't have it. That's also why giving it the rule in writing didn't work.

Armin Ronacher said in a [TechCrunch article](https://techcrunch.com/2026/09/18/a-new-kind-of-ai-model-from-a-chatgpt-inventor-is-thrilling-developers/) that this model hands the hallucination problem over to the user a bit. The TypeSafe docs also say calibration only holds when you gather many answers, and doesn't guarantee each individual answer is right.

[jevable.com](https://jevable.com/), which collects projects built with Jev, listed 194 as of September 23, 2026. Many are classification and routing, action choice like browser control or games, and UIs that show probabilities to people. But while 30 mention cost and 53 mention speed in their descriptions, only 7 mention accuracy or a comparison baseline. The descriptions only hold the start of each original post, so the real counts may be higher, but the gap is still large. You can tell it's fast and cheap on day one, but whether it's right you have to measure.

One of those 7, `jevcal`, is a tool that takes your data and a target accuracy and returns a threshold and an automatic handling rate. It turns the procedure in the next section into a tool.

## How to draw the threshold

**Don't read the probabilities a model returns like a spec; measure on your own data and draw the threshold.** The procedure goes like this.

1. Collect a hundred or so labeled items
2. Make a table of the share actually right in each probability bin
3. Lower the threshold from the top and look at the error rate of the answers above it
4. Decide the error you'll allow and pick the lowest threshold that keeps it. The share above it is the share you can handle automatically

If the probabilities are off evenly in one direction, a single temperature value that spreads the probabilities out can fix most of it. Kev did that too, lowering ECE from 0.106 to 0.042. But fitting a temperature needs labels for that data, and temperature can't change the order of answers, so the automatic handling rate doesn't rise by as much. That's why, in practice, the share you can handle automatically within 5% error is more useful than ECE.

If I had put the 0.9 from the docs' example straight into the code, my gate would have wrongly fixed 38 items without a single error. That's because the share actually right among answers with confidence 0.9 or higher was 0.240. The TypeSafe docs also say, right below that example, to test it with your own data.

Kev is released under Apache-2.0 and runs on a laptop. Even without a Jev key, you can start measuring today.

I'd like you to count how many calls in the service you run today ask a big model only yes or no. Before moving those calls to a decision model, I recommend measuring first where the threshold you'll need to draw after the move should be. Measuring first is what let me decide not to replace my gate. When I get a Jev key, I'll run the same data again, and if the conclusion changes, I'll write that up too.

:::ref
- [repo] [themsquared/jev-benchmark, tool-call risk judgments](https://github.com/themsquared/jev-benchmark)
:::
