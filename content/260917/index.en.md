---
emoji: 🎯
title: "LLM Calibration and Overconfidence"
seoTitle: "LLM Calibration and ECE: Why Probabilities Drift After RLHF"
date: "2026-09-17"
updatedAt: "2026-12-10"
categories: AI Calibration
description: "Can you trust a model's stated probability? Calibration, how ECE measures the gap in code, GPT-4's ECE going 0.007 to 0.074 after RLHF, and what's known."
keywords: "model calibration, ECE, expected calibration error, RLHF overconfidence, LLM overconfidence, calibration vs accuracy, GPT-4 calibration"
locale: en
translationOf: '260917'
sourceHash: 3426ecfd522d0691c2508fbbfc0e56fc6388ce9c9f06d1adc22bf945c0759d45
---

When a model says "there's a 90% chance this answer is right," can you trust that 90%? This post covers calibration, the concept for checking that, and ECE, which puts the gap into a number. Then it looks at how much is known about why models refined with human feedback report probabilities higher than reality.

To give the conclusion first: after GPT-4 was refined with human feedback, its ECE got worse, from 0.007 to 0.074. The cause hasn't been settled. So if you want to use a probability a model returns as a threshold in your code, you have to measure it again on your own data.

I had to sort out this concept first while checking the claims of Jev, a decision model. Jev returns a probability for each option and puts calibration forward as its training goal.

## Accuracy and calibration

Accuracy is how often you're right; :term[calibration]{key="calibration"} is whether you know how often you'll be right. A weather forecast makes it easy. If you gather only the days with a 70% chance of rain and it actually rained on seven out of ten of them, that forecast is well calibrated.

**A model that is right only 60% of the time is perfectly calibrated if it says 60% itself.** Good calibration is closer to knowing your own limits than to being highly accurate.

There are two directions to be off. If the stated probability is higher than the actual hit rate, that's overconfidence; if lower, underconfidence. Plot stated probability on the horizontal axis and actual hit rate on the vertical axis, and you can see at a glance which one it is. This plot is called a reliability diagram.

![The horizontal axis is the probability the model stated, the vertical axis is the actual hit rate, and a curve sagging below the diagonal is overconfidence](1.png?w=720)

If the curve hugs the diagonal, the model was right as often as it said; the further it sags below the diagonal, the less often it was right than it said.

## ECE

The metric that measures this gap as a single number is :term[ECE]{key="ece"} (expected calibration error). You split the probabilities into bins, take the difference between "stated probability" and "actual hit rate" in each bin, and average them weighted by the number of questions in each bin. Zero is perfect. I followed the definition in [Guo et al. 2017](https://arxiv.org/abs/1706.04599).

The code below transcribes that formula. It compares a model that gets 6 of 10 questions right when it says 0.6 every time versus 0.95 every time.

```js
// Guo et al. 2017 의 식 (3). 구간은 등간격 10개(논문 실험은 15개), 경계는 왼쪽 닫힘
function ece(preds, M = 10) {
  const bins = Array.from({ length: M }, () => ({ n: 0, hit: 0, conf: 0 }))
  for (const { p, correct } of preds) {
    const b = bins[Math.min(M - 1, Math.floor(p * M))]
    b.n++
    b.hit += correct ? 1 : 0
    b.conf += p
  }
  return bins.reduce(
    (sum, b) => (b.n ? sum + (b.n / preds.length) * Math.abs(b.hit / b.n - b.conf / b.n) : sum),
    0,
  )
}

// 10문제 중 6문제를 맞힌다
const answers = Array.from({ length: 10 }, (_, i) => ({ correct: i < 6 }))
console.log(ece(answers.map((a) => ({ ...a, p: 0.6 }))).toFixed(3)) // 매번 0.6 이라고 말할 때
console.log(ece(answers.map((a) => ({ ...a, p: 0.95 }))).toFixed(3)) // 매번 0.95 라고 말할 때
```

Running it gives this.

```text
0.000
0.350
```

Accuracy is 0.6 in both cases, but just changing the stated probability raised ECE from 0 to 0.35.

ECE measures only the size of the gap, not its direction. The formula has an absolute value in it, so if the model says 0.25 every time and still gets 6 questions right, ECE is the same 0.35. To know whether it's overconfidence or underconfidence, you have to look at the reliability diagram or subtract accuracy from average confidence.

## GPT-4's calibration getting worse

GPT-4 is the best-known case of this scale drifting in a model refined with human feedback. Figure 8 of the [GPT-4 technical report](https://arxiv.org/pdf/2303.08774v6#page=12) shows reliability diagrams before and after refinement with human feedback side by side. The model's ECE was 0.007 before refinement and 0.074 after, more than ten times worse. The report says in the caption that the refinement process hurt calibration significantly.

This value was measured on MMLU, a multiple-choice exam, using the probability the model assigned to each of options A, B, C, and D. That's a different method from the code above, which measures with the probability of the one chosen answer, so I don't put 0.074 and 0.35 on the same scale for comparison.

The shape of the plot is also a bit different from plain overconfidence. Bins at probability 0.4 and above sit below the diagonal, but bins between 0.1 and 0.3 sit above it. It's a shape where the actual hit rate barely rises as the probability the model states goes up.

## The score RLHF pushes up

The method of refining a model with human feedback is called :term[RLHF]{key="rlhf"} (reinforcement learning from human feedback). You have people pick which of two answers is better, build a scoring model that imitates those choices, then train the language model to raise that scoring model's score. [InstructGPT](https://arxiv.org/abs/2203.02155) used this method to build a model that follows instructions.

So what the model pushes up is a score that imitates human preference. That's the right goal for a chatbot. The problem is that human preference leans away from uncertain-sounding wording.

[Zhou et al. 2024](https://arxiv.org/abs/2401.06730) showed in four public preference datasets that people pick answers containing phrases like "I'm not sure, but probably" less often. The difference was small but statistically significant. However, people did not pick answers containing confidence-emphasizing phrases more often.

[Leng et al. 2025](https://arxiv.org/abs/2410.09724) showed that scoring models give higher scores to answers that state high confidence, regardless of the answer's actual quality.

Both studies dealt with confidence expressions written in the answer text. GPT-4's Figure 8 measured the probability the model assigns to each token, so the two are different values.

The clue closest to the cause is Anthropic's [Kadavath et al. 2022](https://arxiv.org/abs/2207.05221). When they applied RLHF to their own model, calibration got much worse. The paper says this isn't surprising, since this kind of training tends to push predictions toward the answer that gets the most reward.

In the same paper, applying the same temperature of 2.5 to every evaluation mostly fixed the calibration problem on three evaluations. Temperature is a value that sets how much the model's probabilities are pushed to one side; setting it above 1 spreads the probabilities out evenly while keeping the order of answers the same.

I read the result that one value mostly fixed it as meaning the probabilities were skewed to one side across the board. But the paper adds that stronger training might break it in a way that can't be fixed like this.

This is a result from Anthropic's model, so you can't say directly that it's the cause for GPT-4. There's also no evidence yet that directly connects the research showing people avoid uncertain wording to the drift in token probabilities. OpenAI didn't write a cause in its report either.

## Two kinds of probability your code gets

There are two ways for code to get a model's confidence. One is to ask the API for per-token probabilities. Per the [spec](https://github.com/openai/openai-openapi/blob/506aff0a8099581b50e119b87f8f2692cdad043f/openapi.yaml), OpenAI's Chat Completions returns each token's probability when you set `logprobs` to `true`. The other is to have the model state its confidence as a number along with the answer. They're different values, and their calibration comes out differently too.

[Tian et al. 2023](https://arxiv.org/abs/2305.14975) reported that in RLHF models like ChatGPT, GPT-4, and Claude, stated confidence was generally better calibrated than the model's internal probability. In this study, though, the probability for models whose weights aren't public was estimated not from API token probabilities but by asking the same question 10 times and taking the share of times that answer came up.

On the other hand, Leng et al. reported that compared with pre-RLHF models, RLHF models are more overconfident in stated confidence. The two studies compared different pairs, so both results can hold at once.

And 0.074 is a value from the 2023 GPT-4 on part of MMLU, so you can't carry it over as is to the models you call through the API today.

## Wrapping up

Calibration is less about how often you're right and more about whether you know how often you'll be right, and ECE is a number that measures the size of that gap. Which direction it's off has to be checked separately with the plot or with the difference between average confidence and accuracy.

After GPT-4 was refined with human feedback, its ECE got worse from 0.007 to 0.074. There's an explanation that RLHF pushes predictions toward high-reward answers, and research showing that people and scoring models prefer confident answers, but the cause hasn't been settled. Results also differ depending on whether the value your code gets is a token probability or stated confidence.

Whether the probabilities of Jev, a decision model that puts calibration forward as its training goal, are actually trustworthy is covered in [Decision Models, Jev and Kev](/260922).

Before you hard-code a probability a model returns as a threshold in your code, I recommend measuring once whether that probability matches the actual hit rate on your own data.
