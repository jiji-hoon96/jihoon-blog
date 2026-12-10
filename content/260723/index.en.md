---
emoji: 🗣️
title: 'Shared Language'
seoTitle: 'Cross-Functional Communication: Ubiquitous Language'
date: '2026-07-23'
updatedAt: '2026-12-10'
categories: collaboration domain DDD communication
description: 'When PMs and developers mean different things by one word: why that is the default, ubiquitous language, grounding, and tools like Example Mapping.'
keywords: 'ubiquitous language, shared domain language, cross-functional communication, gathering requirements, product manager developer communication, grounding common ground, Example Mapping, breadboarding, bounded context, psychological safety engineering team'
locale: en
translationOf: '260723'
sourceHash: 3d8d03d041e6a9a3c43bdbebf4d73df568bf17542ac980221441e02624b3c8a8
---

Product managers and developers often use the same word to mean different things. This post looks at why that mismatch happens and what a developer can do about it in the moment.

The conclusion I reached is that this isn't only a matter of attitude. Inside an organization, it's natural for the same word to be understood differently, and keeping it aligned takes deliberate effort. DDD offers one way to do that, the ubiquitous language, and there are a few tools you can use in a meeting right away.

What got me into this topic was James Samuel's post [Engineering Leaders' Day-to-Day Activities](https://softwareleads.substack.com/p/engineering-leaders-day-to-day-activities). He splits a leader's work into six activities and covers information gathering first, because every decision starts from knowing accurately what is going on right now.

![Six linked circles: information gathering, planning, leading, influencing decisions, making decisions, and information sharing](1.png)

I'd like to take on a leadership role someday, and when I read that part, I thought the practitioner's version of a leader's information gathering is understanding requirements. The way I handle requirements now will probably become the way I handle an organization's information later. So instead of leadership, I'm writing about communicating with other functions as a practitioner today.

## Same Word, Different Meanings

In his [Bounded Context](https://martinfowler.com/bliki/BoundedContext.html) post, Martin Fowler gives the example of an electricity utility. There, the word "meter" meant slightly different things in different parts of the organization. It could be the connection between the grid and a location, the connection between the grid and a customer, or the physical meter itself. A lot of the mismatches I've run into had this shape.

This doesn't happen because the people in the meeting are bad at meetings. When an organization has different contexts inside it, it's natural for the same word to split.

And the difference doesn't stay in the conversation. In his 1968 paper [How Do Committees Invent?](https://melconway.com/Home/Committees_Paper.html), Mel Conway wrote that because an organization can't easily change its communication structure, that structure gets stamped onto what it designs. If people build things while understanding the scope of "meter" differently, the difference ends up in table names, API response fields, and UI copy. From then on, fixing it costs far more than having one more conversation would have.

Cognitive science says the same thing. Herbert Clark and Susan Brennan's 1991 paper [Grounding in Communication](https://web.stanford.edu/~clark/1990s/Clark,%20H.H.%20_%20Brennan,%20S.E.%20_Grounding%20in%20communication_%201991.pdf) uses a piano duet as an example. The two players have to assume they already share a lot before they can start playing together. The authors call this mutual knowledge, beliefs, and assumptions common ground, and say all collaboration rests on it.

**Put the two side by side, and mismatched terms aren't an accident but the default state.** Being aligned is the exception, something that takes effort to maintain. So the remaining question is who puts in that effort, and how.

## Ubiquitous Language and the Developer's Part

In Domain-Driven Design, published in 2003, Eric Evans proposes a **ubiquitous language**. It's often summed up as "developers and domain experts should use the same terms," but the book is more specific. It asks the team to commit to using the same language relentlessly in all its conversations and code. Then comes the sentence that mattered most to me.

::::quote
:::translation
Domain experts raise objections to terms or structures that are awkward or inadequate for conveying an understanding of the domain, while developers stay alert to any ambiguity or inconsistency that will trip up the design.
:::

:::original
Domain experts object to terms or structures that are awkward or inadequate to convey domain understanding, while developers watch for ambiguity or inconsistency that will trip up design.
:::
::::

Reading this made me rethink my role. Until then, I'd seen myself as the receiver in requirements meetings. I thought my job was to take the plan exactly as it was decided and implement it.

But the developer's part Evans describes is to find the ambiguous spots first and hand them back.

Evans also tells you how to find ambiguity. If you keep using the term in conversation, the places where people understood it differently come out.

No matter how carefully you read a spec, you won't see that "meter" means several things. It only splits when you apply the word to real cases several times. That's when a question like "How is everyone else understanding meter here?" comes up.

## Why We Stop Asking

Yet even knowing this, there are times we don't keep asking. Clark and Brennan's paper explains why.

The authors call the process of aligning each other's understanding grounding, and say people try to put in only as much effort as the process needs. They call this the principle of least collaborative effort. But what costs effort varies a lot by medium. A check that's easy face to face can be hard or much more expensive in another medium.

The paper was written in 1991 and compares media such as face-to-face conversation, the telephone, and letters. It doesn't cover Slack or Notion. What follows is my own reading of that framework applied to today's work channels.

When you receive specs in writing and confirm things in writing, sending a message for every unclear spot is expensive. You don't know when the answer will come, and you worry that asking several times will make it look like you didn't understand. So you naturally move on with your own interpretation.

By the principle, people just pick a cheaper way to check; they don't stop checking. Giving up on checking and moving on with a guess is grounding failing. And that the guess was wrong only shows up after implementation is done.

## When Understanding Is Enough

That said, you can't ask about every unclear thing. I've never seen anyone do that.

The paper gives a criterion here too. It's called the grounding criterion: the state in which both sides believe they understand each other well enough for the current purpose. The authors add that perfect understanding is impossible to begin with.

**You don't need to understand the requirements perfectly; it's enough that both sides can believe they understand each other well enough for what you're doing now.** And when the purpose changes, the criterion changes too.

In practice, this becomes the criterion for how carefully to check. If you hold on to "What does meter mean here?" while you're still finding direction, the conversation can't move forward. At that stage, you only need to agree on what you're trying to do and why.

Right before implementation, on the other hand, that question has to come up. If at that point you can't trust that everyone pictures the same scope for "meter," code piles up on a wrong premise.

So I handle the same ambiguity differently depending on which stage we're in. While finding direction, I write it on a list and move on; right before implementation, I open that list and close the items one by one. Postponing a check is different from giving it up.

If people in a meeting each think it's at a different stage, the conversation goes off track. Matthew Skelton and Manuel Pais's Team Topologies divides how teams collaborate into modes such as discovering something new together and one side using what the other side built. It's originally about organization design, but I found it useful to apply it to a single meeting.

If the PM thinks the meeting is for handing over what's decided but the developer thinks it's for figuring things out together, the developer's questions sound like nitpicking. Conversely, if the developer came to receive a finalized spec but the PM was still exploring, the developer gets frustrated that there's no spec.

So these days I ask this early in a meeting: "Is this still open, or are we here to confirm what's been decided?" That one question changes the conversation that follows.

## Mismatched Resolution

Even with the stage aligned, a problem remains. Another mismatch I've often run into is people talking at different resolutions.

Requirements a PM writes as sentences are usually too abstract. A sentence like "Let users check their reservation history easily" doesn't say how many screens there are or what leads where. A designer's mockup, on the other hand, is too concrete. With button colors and spacing already set, it's hard to talk about "Is this flow right?"

In Shape Up, Ryan Singer of Basecamp proposes [breadboarding](https://basecamp.com/shapeup/1.3-chapter-04) as a way to fill that gap. The reason is that drawing wireframes or mockups from the start traps you in details and keeps you from thinking broadly. The name comes from the breadboard in electrical engineering: a prototype with all the components and wiring but no outer shell.

A breadboard has only three things: the screens a user can go to (places), the things a user can press or enter (affordances), and lines showing where each action takes the user (connection lines).

I like this method because developers can draw it themselves. You don't have to ask the PM to write more detail or wait for a designer's mockup. You can draw the flow as you understand it on the spot and hand it back: "This is how I understood it. Is that right?"

It's a practical way to do the developer's part Evans describes. One drawing can sometimes replace several rounds of written back-and-forth.

But keeping that resolution is harder than it sounds. While drawing a flow, you slide into talk like "Wouldn't this button be better at the bottom right?" I've done it a few times myself. Once you slide down, "Is this flow right?" stops being discussed, and if the flow changes later, the whole discussion about button placement gets thrown away.

So at this stage I deliberately keep the drawing rough. If it's just boxes, arrows, and names, the other person doesn't point out details and reacts only to the flow. (Holding back the urge to make it pretty is harder than you'd think)

Just as code has levels of abstraction, so do conversations. I covered the code side in [Abstraction](/260201).

## Rules, Examples, and Questions

Another way to align resolution is to give the discussion itself a structure. In 2015, Matt Wynne, who led the Cucumber project, introduced [Example Mapping](https://cucumber.io/blog/bdd/example-mapping-introduction/). He thinks many teams struggle with requirements discussions because, without structure, they drag on and get tedious.

That was true for me. When a requirements meeting runs long, you try to keep the next one short, and when you keep it short, the unclear things stay unclear.

Example Mapping splits the discussion with cards in four colors.

- **Yellow**: the one feature you're working on now
- **Blue**: a rule or acceptance criterion for that feature
- **Green**: a concrete example that illustrates a rule
- **Red**: a question nobody knows the answer to

**I think the red card is the most important of these.** The red card makes "I don't know" an official output of the meeting. Then saying you don't know also counts as something the meeting accomplished.

In a meeting without red cards, when you hit an unclear spot, you have two choices. Hold on to it now and make the meeting longer, or move on and interpret it alone later. As we saw earlier, people usually pick the latter.

With cards, you get a third choice: write it down and move on, but without letting it disappear.

Green cards do something similar. Write only the rule and everyone agrees, but the moment you try to write an example, interpretations split. It's Evans's "use it repeatedly and it comes out" turned into a meeting format.

If you ask for three examples per rule, one of them usually brings out "Wait, what happens in this case?" (In my experience, a meeting where that question never comes up looked like everyone understood, but actually everyone understood something different)

## A Space for What You Don't Know

But pulling out a red card isn't easy. This is where psychological safety comes in.

In a 1999 [paper](https://web.mit.edu/curhan/www/docs/Articles/15341_Readings/Group_Performance/Edmondson%20Psychological%20safety.pdf), Amy Edmondson defined team psychological safety. It's a shared belief among team members that on this team it's okay to say you don't know, to disagree, or to admit a mistake. The paper studied teams at a manufacturing company and found that the stronger this belief, the more the team asked questions and learned from each other, and that this behavior was linked to team performance.

What I found most useful in the paper is the sentence right after the definition. It says this belief is usually tacit, so neither the individuals nor the team give it direct attention.

From here on, it's my guess. The paper only says the belief is tacit; it doesn't prescribe making a template because of that. But I've seen many times that something tacit doesn't change by declaration. Just saying "On our team it's fine to ask what you don't know" rarely changes much.

That's why I think the red card matters. If you turn "I don't know" into a space in a template, filling that space becomes a procedure, not an act of courage.

Of course, on a team that isn't safe, the red card space will stay empty too. I'm not claiming this tool creates safety. But with a space, the fact that it's empty becomes visible. You get a chance to ask whether it's empty because there was nothing anyone didn't know or because it was hard to speak up.

![Bounded Context Canvas template divided into purpose, strategic classification, ubiquitous language, assumptions, verification metrics, and open questions](3.jpg)

The same idea shows up in real document templates. The [Bounded Context Canvas](https://github.com/ddd-crew/bounded-context-canvas) made by the DDD community is a template for designing and documenting one area of a system, and it has separate spaces for the ubiquitous language, for assumptions, and for questions that don't have answers yet.

I think this is the most realistic way to deal with communication problems. It doesn't try to change people's attitudes; it gives a space to the things that are hard to say. Good structure doesn't demand that people do well; it makes doing well easy.

## Wrapping Up

When communication with other functions goes wrong, it's usually not only a matter of attitude. When an organization has different contexts, the same word splitting is the default state, and keeping it aligned takes effort. Ubiquitous language is how you put in that effort, and within it, the developer's part is to find ambiguous spots and hand them back.

But handing them back takes effort, and people try to minimize that effort. So instead of relying on willpower, I decided to use three things. I first ask whether a meeting is still open, I sketch the flow roughly and hand it back, and I build a space for what we don't know into the meeting template.

I'm not a leader yet, and I haven't tested what I wrote here in that role. Some of it won't work with a different team size or organizational culture. Still, I think the way I handle information later will be a grown-up version of how I handle requirements now. So these days I try not to be as embarrassed as I used to be about asking "What does that mean?" in meetings.

If a word comes to mind that you nodded along to in a recent meeting but weren't actually sure about, I suggest using that word one more time next time. Use it repeatedly and it comes out.

:::ref
- [article] [Martin Fowler, Ubiquitous Language](https://martinfowler.com/bliki/UbiquitousLanguage.html)
- [docs] [Eric Evans, Domain-Driven Design Reference](https://www.domainlanguage.com/ddd/reference/)
- [docs] [Team Topologies, Key Concepts](https://teamtopologies.com/key-concepts)
- [docs] [Basecamp, Shape Up: Set Boundaries](https://basecamp.com/shapeup/1.2-chapter-03)
- [article] [Alberto Brandolini, EventStorming](https://www.eventstorming.com/book/)
- [article] [Stefan Hofer, Henning Schwentner, Domain Storytelling](https://domainstorytelling.org/)
- [article] [Gojko Adzic, Specification by Example](https://gojko.net/books/specification-by-example/)
:::
