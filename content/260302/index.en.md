---
emoji: 🤖
title: 'The AI Frontend Engineer'
seoTitle: 'Frontend Engineering in the AI Era: Specs, Review, Judgment'
date: '2026-03-02'
updatedAt: '2026-12-10'
categories: frontend career AI
description: 'With AI writing code, what should frontend engineers build up? AI sped up output, but judgment stays human: three career tracks, key skills, how I study.'
keywords: 'frontend in the AI era, developers in the AI era, vibe coding, agentic engineering, AI coding tools, Product Engineer, frontend career roadmap'
locale: en
translationOf: '260302'
sourceHash: 83b0e4e0ad5d8b87c4fbef0d44a84278d93145d786bbf65e413a9e95f1187863
---

Now that AI writes code for us, what should frontend engineers build up? Here is my answer. What AI has made fast is the speed of churning out code; deciding what to build and judging whether what was built is right are still left to people. So I'm trying to spend more time on writing specs, verifying the code AI writes, and understanding the system as a whole.

One of the articles that made the strongest impression on me as a junior was Hwidong Bae's ["Frontend Engineer Career Roadmap: Three Specialization Tracks for Juniors"](https://kr.linkedin.com/posts/hwidongbae_%ED%94%84%EB%A1%A0%ED%8A%B8%EC%97%94%EB%93%9C-%EC%97%94%EC%A7%80%EB%8B%88%EC%96%B4-%EC%BB%A4%EB%A6%AC%EC%96%B4-%EB%A1%9C%EB%93%9C%EB%A7%B5-%EC%A3%BC%EB%8B%88%EC%96%B4%EB%A5%BC-%EC%9C%84%ED%95%9C-3%EA%B0%80%EC%A7%80-%EC%A0%84%EB%AC%B8%EC%84%B1-%ED%8A%B8%EB%9E%99-activity-7013888624140189696-XiIz). It splits a frontend engineer's career into three tracks: web specialization, product specialization, and operations specialization. Back then, my biggest worry was which skills to build up for each track. But in less than two years, the worry itself changed.

These days, when I talk with fellow engineers, I hear things like this:

- "Our company brought in AI, and if you throw it a design mockup, it builds almost everything. It's convenient, but..."
- "The hiring market is really cold."
- "I'm scared to just merge the code AI writes, but reviewing every line kills the efficiency, so I'm torn."

I'm going through the same period. Just a year or two ago, AI was a good assistant at most; now I can't picture developing without it (even while writing this post, I'm asking Claude to do research). This post is something like a sequel to Hwidong Bae's article: my own take on what has changed since then and what skills to build on top of it.

This field changes so fast that some of this may already be outdated by the time the post goes out. If you have counterpoints or something to discuss, let me know in the comments anytime.

## After vibe coding

In February 2025, OpenAI co-founder [Andrej Karpathy](https://x.com/karpathy/status/1886192184808149383) posted this on Twitter.

::::quote
:::translation
There is a new kind of coding I call “vibe coding,” where you fully surrender to the vibes, embrace exponential growth, and even forget that the code itself exists.
:::

:::original
There's a new kind of coding I call 'vibe coding', where you fully give in to the vibes, embrace exponentials, and forget that the code even exists.
:::
::::

Vibe coding is coding where you hand the keyboard to AI and just describe what you want in words. In less than a year, the term became everyday vocabulary among English-speaking developers.

A year later, in February 2026, Karpathy suggested [replacing the term with agentic engineering](https://thenewstack.io/vibe-coding-is-passe/). If vibe coding is saying what you want and accepting the result, agentic engineering is when a person first designs the system and sets the constraints, then uses AI to quickly carry out an implementation they have already worked out in their head.

A year ago, "it builds whatever you ask" was the baseline; now, the ability to design what to ask AI for and how has become an engineer's skill. Google's [Addy Osmani](https://addyosmani.com/) says the same thing in his book [Beyond Vibe Coding](https://www.amazon.com/Beyond-Vibe-Coding-AI-Era-Developer/dp/B0F6S5425Y): you are the senior developer, and AI is there to speed up your judgment.

Tools are moving in this direction too. Vercel's v0 started as a tool for building prototypes from an empty project, but now it lets you bring in an existing GitHub repository and makes it follow your design system. Vercel calls this the ["90% problem"](https://venturebeat.com/infrastructure/vercel-rebuilt-v0-to-tackle-the-90-problem-connecting-ai-generated-code-to): 90% of real development happens inside code and infrastructure that already exist.

## The illusion of being faster

If you stop here, it looks like all you need to do now is give orders. But the data tells a slightly different story.

In the [2025 Stack Overflow survey](https://survey.stackoverflow.co/2025/ai), most developers said they use or plan to use AI tools. Yet the share who view AI tools favorably actually dropped, and seniors with 10+ years of experience trusted AI output less. Everyone uses it, but trusts it less and less.

An experiment by [METR](https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/), a nonprofit research institute, is even clearer. It gave experienced open-source developers real tasks and randomly split them into tasks with AI and tasks without. The developers expected AI to make them faster, and even after finishing they felt they had been faster. But in reality, they were **19% slower.** They threw away more than half of the code AI produced, reviewing even the discarded code took time, and fixing the accepted code took time too.

Code quality isn't smooth either. When [Veracode](https://www.veracode.com/blog/genai-code-security-report/) had over 100 AI models write code, nearly half of the generated code contained well-known security vulnerabilities. In particular, the failure rate for preventing XSS (an attack that injects scripts into user input) was 86%.

In frontend, this number weighs heavily. It shows what happens if you merge a form input AI wrote as is. (If you've done a frontend security audit, even writing `dangerouslySetInnerHTML` yourself feels awkward and worrying, and one that AI quietly slipped in seems even scarier.)

## What AI replaced and what it couldn't

What AI replaced is the typing developers used to do themselves. There's less boilerplate and repetitive code to write, and with just a design mockup, a screen that follows your conventions comes out in minutes. Time spent looking up syntax and APIs has also dropped a lot.

Judgment, on the other hand, it hasn't replaced yet. More precisely, it doesn't do it as well as we hoped yet. Everyone's skill at using AI differs, but here I'm talking about the average experience.

- **Turning requirements into specs**: organizing vague business requirements into edge cases and states
- **Understanding impact on the system**: working out how this component affects bundle size or page responsiveness
- **Security and risk assessment**: finding holes like the XSS we saw earlier
- **Consistency with the design system**: checking that a new component fits existing tokens, accessibility rules, and interaction patterns
- **Customer and market context**: knowing why this feature is needed and which user flow it belongs in

[yceffort's post](https://yceffort.kr/2026/02/frontend-engineering-in-ai-era) adds one more: systems keep getting more complex, but the team's understanding of the system can't keep up. The post calls this Cognitive Debt. The faster AI grows the code, the faster this gap widens, and closing it is a job for people.

Developers aren't disappearing. The shape of what developers do is changing. The bottleneck has moved from how fast we build to how fast we decide.

## The apprenticeship ladder

Toss's ["Will developers be replaced by AI?"](https://toss.tech/article/will-ai-replace-developers) makes a heavier point. Rather than replacing people wholesale, AI is removing the apprenticeship ladder, where juniors grow by starting with easy work. Then in 10 to 20 years, when today's seniors retire, there won't be enough people to design complex systems. (I think it's a really well-written piece for a time full of worries.)

If the "first version that works" AI gives you is 70%, the remaining 30% up to "a version you can ship to real users" is up to people. The ability to fill that 30% comes from time spent getting your hands dirty writing boilerplate and simple components yourself. If that time disappears, the people who can fill the 30% disappear with it.

[Evan Moon](https://evan-moon.github.io/2026/04/18/developers-who-stopped-growing-in-ai-era/) points to a similar problem at the individual level. When AI writes the code for you, there's much less for your brain to do, and that effort was exactly the raw material for learning. The more comfortable you get, the less you grow.

Of the five capabilities of an exceptional engineer that Hwidong Bae listed (writing good code, maximizing current value, data-driven decision-making, supporting colleagues' decisions, and continuous learning), the one shaken most right now is the last, continuous learning. It's not that there's nothing left to learn; what we learn has changed. Before, we learned how to use tools; now we need to learn how the whole system works.

## Changes in the three tracks

So are the three tracks from Hwidong Bae's article meaningless now? I think the tracks are still valid, and each has shifted one step.

### Web specialization track

In the original article, the web specialization track was grouped as Software Engineer. These are people who dig deep into how the browser and HTML, CSS, and JS work, and their weapon was writing code more precisely than anyone.

AI has caught up on coding speed. But the ability to accurately evaluate code AI writes has become theirs. Looking at the same output, people see it very differently:

- **A non-developer using AI**: It's implemented the way I wanted, and it works well.
- **A developer using AI**: It works, but this dependency could cause problems, and fixing this pattern this way would match our conventions. Let's look at the related parts again too.

The people who find holes like that 86% XSS failure rate are exactly these people. So this track is moving toward a senior role responsible for the quality of AI output.

There's new work too: building interfaces for AI services, like a chat UI that streams LLM responses, a button to stop midway, and screens that render markdown and code blocks bit by bit. Attaching assistants with tools like [Vercel AI SDK](https://sdk.vercel.ai/) or [MCP](https://modelcontextprotocol.io/) belongs here as well. We now need people who know the web deeply and also understand how LLMs behave.

### Product specialization track

The product specialization track has benefited most from AI. For people who know the market and customers well and talk often with people outside the team, AI has become a powerful weapon.

The track's name has settled in too. The original article already called it Product Engineer, but back then the term was unfamiliar to me. Now it has reached the point where [Vercel changed every Fullstack Engineer in its job postings to Product Engineer](https://leerob.com/product-engineers). Vercel's Lee Robinson names fast iteration, talking directly with customers, and the pragmatism to drop technology that doesn't help product goals as the qualities of a Product Engineer.

But this track is easily seen only as "people who build fast," and that risk has grown since AI arrived, because anyone can now attach features quickly with AI. What sets a Product Engineer apart is defining the customer's problem precisely and checking it quickly with the smallest solution.

In the same vein, Design Engineer is becoming an official role. Vercel is [hiring design engineers as an official track](https://cjroth.com/blog/2026-02-18-building-an-elite-engineering-culture). Since AI draws screens quickly, people who decide what to draw and check that the result fits the design system have become more valuable.

### Operations specialization track

The operations specialization track is changing the most. The original article grouped this track as Full-Stack Engineer and described them as people who care about project structure, testing, and deployment, handle simple APIs and infrastructure themselves, and fill the gaps in an organization. On top of that comes a new job: operating AI agents themselves.

Addy Osmani named designing and operating systems that make multiple AI agents work together as one of the [2026 trends](https://beyond.addy.ie/2026-trends/). As I see it, these are the new things engineers on this track need to handle:

- **MCP**: a standard for connecting AI to external tools
- **AI governance**: managing who can use AI with what information, and making sure secrets don't leak
- **Agent evaluation**: pipelines that automatically grade what agents produce
- **AI gates**: mechanisms that automatically check security and quality before a PR is merged

The senior paths the original article listed for this track (platform team, tech lead, TPM, CTO) are still valid. You can think of roles like AI development infrastructure lead or developer productivity engineer as having been added to them.

## Skills that matter more now

There are also skills that have become more important for everyone, regardless of track. I originally wanted to think five years ahead, but at today's pace even one year feels long, so I narrowed my view to roughly next year.

### Specs

When working with AI, coding starts with the spec. The ability to write down exactly what you'll ask AI to do has become more important than the code.

A spec doesn't have to be a grand document. Tests that describe expected behavior, Storybook stories that lay out a component's scenarios, and types that define the shape of data are enough. You're laying down in advance the criteria for automatically checking what AI produces. Code with AI without this, and problems pile up.

### Verification

AI confidently produces code that looks plausible but is wrong. So the ability to review AI-written code quickly and accurately is key. That means checking that input handling and CSRF tokens weren't missed, that it can be used with the keyboard, and that there are no problems with rendering cost or bundle size.

Putting code AI churned out into a PR without review is dereliction of an engineer's duty. It's still a person who presses the merge button, and you can't hand that responsibility to AI. Seniors probably trust AI less precisely because they have the eye to catch these details.

### Understanding the system

AI handles one file at a time well, and it's also very good at grasping the flow and connections in code. But AI tends to stop at quickly fixing symptoms, while skilled developers find the root cause. As fast as code now changes, the team's understanding of the system has to be raised deliberately too. Setting aside time to review the architecture together is one way.

### Working with AI

Working with AI has also become a skill you need to learn on its own. Beyond writing good prompts, you need to handle breaking work into small units, choosing which model to use for each task, and how to roll back when an agent fails.

### Context engineering

Context engineering is designing what information to show AI, in what shape, and how much. From mid-2025, [Karpathy and Shopify CEO Tobi Lütke started using the term](https://www.faros.ai/blog/context-engineering-for-developers).

In practice, it looks like this: you write project conventions, architecture principles, and things not to do in a file like CLAUDE.md, show only the relevant files instead of all of them, and split planning, implementation, and verification into different sessions so they don't get mixed up.

[Anthropic's post](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents) calls this the new prompt engineering. It means that setting up an environment where AI always gets good information has become more important than writing one good prompt.

## How I study

Continuous learning still matters, but where we spend the time has to change.

There's study I used to spend a lot of time on that I can now cut back. On the other hand, there's study I had put off because it was hard or took a long time.

Writing test specs, performance tools like [Lighthouse](https://developer.chrome.com/docs/lighthouse), accessibility ([WCAG](https://www.w3.org/WAI/standards-guidelines/wcag/)), and security ([OWASP Top 10](https://owasp.org/www-project-top-ten/)) are like that. There are also things to learn from scratch, like Vercel AI SDK, MCP, and streaming UI. **What matters is knowing which skills you need and dividing your time accordingly.**

I also consciously manage PR size. AI spits out hundreds of lines a minute, so if you don't manage PR size and merge cadence, code review collapses. According to [Qodo's analysis](https://www.qodo.ai/blog/5-ai-code-review-pattern-predictions-in-2026/), after adopting AI, PR size grew by 18%, incidents per PR by 24%, and the change failure rate by 30%. If you write big and merge all at once, it's hard to follow the flow and reflect the intent. So I break work into small units.

For an hour or two a day, I write code without AI. I'll sketch the architecture by hand, or read unfamiliar code line by line myself. (I also write code without AI every day in the drowsy hours after lunch. It's time to keep myself from drifting away from the old familiarity.)

It's not only about not forgetting the old way. My depth doesn't grow during the time AI does the work for me. The eye for verification and the ability to understand systems come only from the time you've spent wrestling with things yourself.

## The original article's conclusion

I've written a lot, but the picture of a frontend engineer who survives the AI era isn't very different from the original article's conclusion. The original listed three things about a good senior:

- They try to stay true to the fundamentals.
- Even without being an explicit leader, they have influence through exemplary behavior.
- They aren't satisfied with just finishing the given work; they look at the surrounding context and create big impact.

Translated to today, it looks like this:

- They stay true to the fundamentals beyond the code AI makes (the web, systems, the domain).
- They set the direction themselves instead of leaving it to AI.
- They use AI not just as a personal productivity tool, but to unblock the places where the team and the system are stuck.

The agentic engineering Karpathy talks about is the same story. It's people who design the system and set the constraints, and AI speeds up the implementation. Even as tools change, the steering wheel is in human hands.

There are people who merge a screen AI built in an hour, saying "it works, so it's done," and there are people who spend 30 more minutes checking whether that screen fits accessibility, security, performance, and the system. A year from now, the one recognized as a senior will be the second. Between the 70% that works and the 30% that's actually usable, the people standing on the 30% side survive.

I hope you, too, find your own answer to "What should I study next?" No one knows the right answer, but I'm fairly confident about one thing: the more AI writes the code, the more the people who look beyond the code survive. I'd like to write about how this landscape has changed a year from now. (If this post looks too obvious or outdated a year from now, maybe that means we responded well.)
