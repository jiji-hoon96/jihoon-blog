---
emoji: 📖
title: "Domain Terms"
seoTitle: "Domain vs. Domain Model vs. Domain Object: A Frontend Guide"
date: "2026-04-13"
updatedAt: "2026-12-10"
categories: frontend Architecture DDD
description: "Four DDD terms from broad to narrow, with an income tax example: why an API response type isn't a domain model, and how to tell Entity from Value Object."
keywords: "domain model, domain object, domain object model, domain model vs data model, Entity vs Value Object, DDD terminology, frontend DDD, Eric Evans"
locale: en
translationOf: '260413'
sourceHash: 3caeaa4cbd5d2787be61ed22d3854c016fede45bbe4e5030c72beab1d44c3820
---

If you read about DDD, the words domain, domain model, domain object, and domain object model keep coming up. This post sorts out what each of the four terms refers to.

The short answer is that the four terms go from broad to narrow. The domain is the broadest, and a domain object is the most concrete. Once you know this order, you can also explain why an API response type is not a domain model.

I heard these words a lot too, but I couldn't give a clear answer to "So what exactly is a domain?" (When I first started programming, I thought a domain meant www.) All the examples in this post use income tax calculation.

## Domain

A domain is the problem area itself that a program tries to solve. If you're building a tax filing service, "tax filing" is the domain. If you're building an insurance claims platform, "insurance claims" is the domain. Eric Evans, in Domain-Driven Design (2003), also defines a domain as a sphere of knowledge or activity.

So a domain is not code. It's a problem that existed in the real world before any software.

The screens a frontend developer builds are a window that shows this domain to users and lets them work with it. If you build a tax refund service like Toss Income or Samjjeomsam, you end up putting concepts like income types, expense rates, income deductions, tax credits, and refund amounts on screen. So frontend developers also need to know what problem the service solves.

Even a single domain like "tax" has several smaller domains inside it when you look closely. Here is the order of the income tax calculation, drawn only as far as I understand it.

![The income tax calculation order, from gross income through to payment or refund, divided into four areas: income, deduction, tax, and result](1.png)

Each step is a subdomain with its own rules and data. Inside the big domain of tax, the subdomains of income, deduction, tax, and result are chained together. How to split these up in code is the question domain modeling deals with.

## Domain Model

A domain model is what you get when you pick out only the parts of the domain needed for the problem you're solving right now and organize them. It doesn't hold the whole real-world tax system, only the concepts and rules needed to show an estimated refund. It's similar to a film director picking only the scenes the story needs.

A domain model doesn't have to be code. It can be a drawing on a whiteboard, or an understanding the team shares in their heads. On the code side, [Martin Fowler](https://martinfowler.com/eaaCatalog/domainModel.html) defines a domain model as an object model that holds both data and the rules for that data.

This is where frontend developers often get confused. It's easy to look at an API response structure and think "so this is the domain model." But an API response structure is a **data model**. It only decides what shape the data takes as it moves around.

| Aspect            | Domain model                                              | Data model                                 |
| ----------------- | --------------------------------------------------------- | ------------------------------------------ |
| Purpose           | Express business concepts and rules                       | Define storage/transfer structure          |
| Language          | Business terms (taxable base, tax credit, refund amount)  | Technical terms (string, number, array)    |
| Contains          | Data + behavior (rules)                                   | Data structure only                        |
| Example           | "A 6% rate applies to a taxable base up to 14M won"       | `{ taxableBase: number, taxRate: number }` |

A data model only tells you that a number called `taxRate` arrives. A domain model also holds the rule that this number is decided by the taxable base bracket.

**If you don't separate the two, your components end up leaning directly on the API response structure.** Then every time the backend renames a single field, you have to fix things all over the frontend.

## Domain Object

A domain object is a concept from the domain model made into an object or type in code. [Jason Swett](https://www.codewithjason.com/difference-domains-domain-models-object-models-domain-objects/) calls an object in code a domain object when it also exists as a concept in the domain model.

For example, if the domain model has a concept called "global income" and the code has a type called `Income`, then `Income` is a domain object.

Not every object in code is a domain object. `HttpClient`, `LocalStorageAdapter`, and `useDebounce` are technical tools that have nothing to do with tax, so they are not domain objects.

## Entity and Value Object

Evans splits domain objects into a few kinds, and the split you see most in frontend work is Entity and Value Object. What separates them is "how do you decide whether two values are the same?"

An **Entity** is an object you identify by a unique ID. A tax return, a taxpayer, and an income record are examples. If you edit the deductions on a tax return but its ID stays the same, it's the same tax return.

A **Value Object** is an object whose value is its meaning. An amount of money, a tax rate, and a tax bracket are examples. "A 6% tax rate" is "a 6% tax rate" wherever it's used, and if all its attributes are equal, you treat it as the same thing.

```typescript
interface TaxFiling {
  id: string;
  taxpayerName: string;
  taxYear: number;
  status: FilingStatus;
}

const isSameFiling = (a: TaxFiling, b: TaxFiling) => a.id === b.id;

interface Money {
  amount: number;
  currency: "KRW" | "USD";
}

const isSameMoney = (a: Money, b: Money) =>
  a.amount === b.amount && a.currency === b.currency;
```

`TaxFiling` decides sameness by `id`, so it's an Entity. Having an `id` field doesn't make something an Entity; it becomes an Entity when you use that `id` to decide sameness. `Money` is a Value Object because two values are the same when `amount` and `currency` are both equal.

This distinction shows up right away in state management. When you change one item in a list, you find it by ID and replace it if it's an Entity, and you swap the whole value for a new one if it's a Value Object.

## Domain Object Model

Of the four terms, domain object model is the one people disagree on most. A lot of the literature uses domain model, domain object model, and conceptual model as practically the same thing.

Others see it as a code-side concept. If you call all the code objects in a system and their relationships the object model, it also includes technical tools like `HttpClient` and `useDebounce`. Take out only the objects that represent domain concepts and their relationships, and that's the domain object model.

I think the second view is more useful for frontend developers. The code we actually write always mixes domain objects and technical objects, and we need a name to tell them apart.

With this view, the four terms narrow in this order: domain, domain model, domain object model, domain object. What you actually think about when writing frontend code is the domain object model: how to split up the types that represent domain concepts and how to connect them.

## Wrapping Up

A domain is the problem area you're trying to solve, and a domain model is the concept you get by picking out and organizing only the parts you need. A domain object model, in the view I chose, is the set of types that move those concepts into code plus their relationships, and a domain object is each individual type inside it.

What difference this makes in code, and where to put rules like tax calculation outside your components, is covered in [Domain Model](/260418).

Next time you look at an API response type, I hope you'll ask yourself once: "Is this a data model or a domain model?"

:::ref
- [article] [Eric Evans, Domain-Driven Design (Book)](https://www.amazon.com/Domain-Driven-Design-Tackling-Complexity-Software/dp/0321125215)
:::
