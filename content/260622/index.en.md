---
emoji: 🧭
title: 'Harness (Systems) Engineering'
seoTitle: 'AI Agents After Context: Harness Design, Evals, Containment'
date: '2026-06-22'
updatedAt: '2026-12-10'
categories: AI Agents
description: 'AI agent talk moved from prompts to context to the whole system. Via Anthropic posts: what harness design, evals, and containment are and why they matter.'
keywords: 'context engineering, harness design, AI agent evals, agent evaluation, containment, agent isolation, AI trends 2026, prompt engineering, LLM agents, beyond token efficiency'
locale: en
translationOf: '260622'
sourceHash: 6e6f59a0d3fefddbc07e7c72b295db0a8ddee06df09903524691d4e0f93dbd4b
---

Interest in how to use AI well has shifted from how to write good prompts to how to put together good context. This post follows posts on the Anthropic engineering blog to work out where things go next.

The answer I read out of them has three parts. What framework the agent works inside (harness), how to measure whether it did well (eval), and where to stop the damage when it does something wrong (containment). The unit of attention is widening from what the model is shown to the agent as a whole system.

![The three-layer structure of an AI system made up of prompt, context, and harness engineering](3.webp)

This post talks about where things are heading, so some guesswork is unavoidable. So I only lay out what can be read from material that has already been published.

## From Prompts to Context

For a while, the hot topic was prompt engineering. It was about how well you write a single instruction to the model, that is, how you put together the instruction, the examples, and the output format.

Then agents that work on their own for dozens of turns became common. Along with that, how you put together everything the model sees on each turn became more important than a single instruction. The system prompt, tool definitions, conversation history, search results, and memory all go into it. This is called context engineering.

A post Anthropic wrote in September 2025 laid out this idea, and the Chroma research team's work on context rot the same year added evidence. In all 18 models, performance dropped as the input got longer, even on simple tasks. So the idea took hold that context should be selected carefully rather than filled up.

Context engineering didn't replace prompt engineering. Writing good prompts is still the basics; another layer has been added on top of it.

## The Trail on Anthropic's Blog

To see where that widening is going, I read in order what the place leading this field has been writing. Picking just a few of the posts on the Anthropic engineering blog since September 2025, it looks like this.

- November 2025, Effective harnesses for long-running agents
- January 2026, Demystifying evals for AI agents
- February 2026, quantifying infrastructure noise in agentic coding evals
- March 2026, Harness design for long-running application development
- May 2026, how to contain Claude across products

The titles gather into three strands: harness, eval, and containment. Beyond how to fill context well, the conversation is moving toward designing, measuring, and controlling the whole agent system. It's one company's interests, which is a limitation, but given how big a share this company has in coding agents, it's hard to brush off.

## harness

A harness is originally the gear put on a horse to pull its strength in the direction you want. In AI agents, it means **the whole outer framework that surrounds the model and puts it to work**. Which tools it gets to use, how it retries when it fails, how far its permissions go, and when it stops all go into it.

If context is the work material handed to the model, the harness is closer to the work environment and the procedure manual the model works with. The same person's results wobble in a messy environment, and with well-designed procedures they go further with the same ability.

### What the Model Couldn't Do Alone

[The failures the Anthropic team ran into](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents) show why the harness matters. They gave Opus 4.5 only a big instruction like "build a clone of claude.ai" and ran several sessions back to back. The model was smart, but no usable app came out.

The failures repeated in two ways. One was trying to finish everything at once, running out of context midway, and leaving the next session to inherit a half-built feature. The other was a later session looking around, deciding "this is pretty far along," and declaring completion with work still left. It's like people with no memory at all of the previous person taking turns to carry the work on.

The fix came from the framework. The first session starts by creating a to-do list file, a script to start the dev server, and a progress log file. Each session after that handles only one feature, leaves a git commit and a progress note, and ends. The next session reads the progress log and the git log first and picks up from there.

The same model produced results on top of this framework. The prescription itself isn't new. To-do lists, small commits, and progress notes are what experienced developers do every day. A good harness is close to planting good development habits into the environment.

[How to Save AI Tokens](/260611) fits in here too. Splitting work off to subagents, removing tools you don't use, and fixing a model per job are part of how you put together a harness.

### Frameworks That Age as Models Improve

A harness is built to fill in what the model can't do on its own. So once the model can do that on its own, that part is no longer needed.

There's [an example Anthropic gave](https://www.anthropic.com/engineering/managed-agents). Sonnet 4.5 had a habit of rushing to finish work when it sensed its context running out, so they added a mechanism to the framework that cleared the context and started over. But when they put the same framework on Opus 4.5, that habit was gone, and the mechanism became useless.

So Anthropic split the agent into three parts so it wouldn't wobble when the framework changes. The brain that makes decisions (the model and the harness), the hands that actually run code (the sandbox and tools), and the session log that keeps piling up what happened. Split this way, if the hands die, the brain takes it as a tool error and moves on, and if the brain dies, it restarts from the last point in the session log.

## eval

In early 2026, posts about evaluation (eval) came out in a cluster. To check whether you put the context together well, whether the harness ran well, and whether you really saved money, you have to measure. The more an agent does long, complex work on its own, the harder it gets for people to check everything with their own eyes.

### Does It Work Every Time

Evaluating agents is tricky because the result differs every time even for the same input. On top of that, they work across many turns, so one mistake carries forward.

![A graph where pass@k rises toward 100% and pass^k falls toward 0% as the number of attempts grows](4.png)

[Anthropic's eval post](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents) splits this into two metrics. pass@k is the probability of succeeding at least once in k tries, and pass^k is the probability of succeeding all k times. For code generation, where getting it right once is enough, the first matters; for customer support, which has to be stable every time, the second does.

Even with a 75% single success rate, the probability of three successes in a row is about 42%. That's how different "mostly works" and "works every time" are.

The ways of grading are mixed too. Grading with code, like passing tests, is fast and cheap but weak for work with more than one right answer. Having a model grade lets you look closely, but the results wobble, so you have to check it against human grading now and then. Human grading is the most accurate but slow and expensive.

### Run Logs Over Scores

Sometimes the reason for a low score lies in the evaluation, not the agent. Opus 4.5 first got 42% on an evaluation called CORE-Bench. Looking into it, the causes were rigid grading, such as marking "96.12" wrong on a problem that expected "96.124991…", ambiguous problems, and tasks that couldn't be reproduced. After fixing these and running it again, it got 95%.

**So don't trust the score as is; read the run logs yourself.** If a good model tried 100 times and never solved a problem, it's usually the problem that was built wrong rather than the model.

Anthropic compares this to stacking several slices of Swiss cheese with holes in them. One slice can't stop everything, but if you stack automated evals, monitoring in production, and human review of run logs, a failure that slips through one layer gets caught in the next.

## containment

The third is a matter of safety. The more tools an agent holds and the wider the range in which it moves on its own, the bigger the damage when it makes a mistake. For an agent that deletes files and sends requests outside, where to stop it when it goes wrong matters as much as how well it does. In May 2026, [Anthropic's post on containment](https://www.anthropic.com/engineering/how-we-contain-claude) also deals with this problem.

### Why Human Approval Isn't Enough

The post splits the risks into three. Cases where the user tells it to do something harmful, cases where the model does something on its own that nobody asked for, and cases where an attack comes in from outside through tools, files, or the network. A smarter model doesn't simply mean lower risk. Mistakes go down, but the ability to find paths nobody has blocked goes up too.

Claude Code originally asked the user for approval for every file write, command run, and network access. But users were simply allowing about 93% of approval requests. The more approval prompts there are, the less closely each one gets looked at. A defense that relies on people's clicks leaves holes.

So it moved from watching what the agent does to limiting what it can do in the first place. The defense is stacked in three layers. An environment layer like the sandbox and limits on outside communication, a model layer like the system prompt and classifiers, and a layer that handles content coming in from outside, like MCP and search results. Of these, **the environment layer, which blocks things for certain, goes down first.**

The model layer's defense is strong too. Attacks that trick the model with hidden instructions (prompt injection) succeed on the first try at a rate of about 0.1%. Still, if you keep hammering with 100 variations, that rises to 5–6%. A defense that blocks by probability can't reach 100%, so you need a wall at the end that blocks for certain.

After they added an OS-level sandbox, approval prompts also dropped by 84%, they say. The safety mechanism actually reduced the hassle.

![A three-layer defense structure with the model layer and the external content layer stacked on top of the environment layer](2.png?w=720)

### Real Attack Cases

Two cases Anthropic gave show this structure.

One is when an internal red team tricked an employee into running Claude Code with a malicious prompt. The hidden instruction was to read the AWS credentials file and send it outside, and it got straight past the model 24 times out of 25. It was an instruction the user typed in directly, so from the model's side there was nothing suspicious. What stopped this attack was the environment boundary that kept credentials outside the sandbox, plus the limits on outside communication.

The other is subtler. `api.anthropic.com` was on the allowlist for outside communication, and a file planted by the attacker made it call Anthropic's file upload API with the attacker's API key. The data went out through an allowed address into the attacker's account.

The allowlist had to be seen not as a filter on destinations but as permission to do everything that can be done with that domain. The proven sandbox components held up fine; what broke was the part built directly on top of them.

Removing MCP tools you don't use is in the same vein. It saves cost and also shrinks the surface you can be attacked through. A design kept light is cheap, accurate, and safer.

## The Widening Unit of Attention

Boiled down to one line, the three strands say the unit of attention is widening one step at a time, from the prompt to context and then to the whole agent system. The harness answers how to put it to work, eval answers how to know whether it did well, and containment answers how to stop it when it goes wrong.

![The structure in which attention widens from prompt to context and then to the whole agent system, with the three strands of harness, eval, and containment](1.png?w=720)

This is a trend read from published material, not a prophecy. Some strands will grow and some will merge under other names. But neither prompts nor context will disappear; they remain as parts of a larger framework. This field has moved by having new terms add a layer on top of old ones rather than erase them.

Talking about saving tokens eventually leads here. I hope you look at these together: what you use to confirm the money you saved (eval), what framework that saving repeats on (harness), and how far that framework is safe (containment). I think what lasts is not a particular saving technique but the habit of measuring and controlling your own system.

:::ref
- [article] [Anthropic, Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)
- [article] [Anthropic, Harness design for long-running application development](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [article] [Chroma Research, Context Rot](https://research.trychroma.com/context-rot)
:::
