---
emoji: 🧩
title: "Domain Models"
seoTitle: "Frontend Domain Model Design Guide: Applying DDD"
date: "2026-04-18"
updatedAt: "2026-12-10"
categories: frontend Architecture DDD
description: "Where to put business rules like tax calculation in frontend code, shown with an income tax example: pure functions, anemic models, mappers, ViewModels."
keywords: "frontend domain model, domain-driven design, frontend DDD, Frontend DDD, domain logic separation, Anemic Domain Model, Clean Architecture frontend, Martin Fowler, React design patterns, frontend architecture, ViewModel separation, Bounded Context"
locale: en
translationOf: '260418'
sourceHash: 62fb5844055f27f452fe9ba9c401e64993d057b0e7e705437f00b75b1c84c146
---

When rules like tax calculation or filing-status checks are scattered across components, hooks, and utils, every rule change sends you hunting through several files to fix it. This post is about where to put those rules in frontend code.

Here is my answer. Pull the rules out of components and put them next to the types as pure functions that have nothing to do with React. Convert API responses into frontend types in one place, and keep the conversions for display separate. I also cover where to stop this separation.

All the examples use income tax calculation. It's a domain I'm interested in.

## Domain logic on the frontend

First, let's agree on one term. In this post, a **domain model** means code that holds a business concept together with that concept's rules. It's different from a data model, like an API response type, which only defines the shape of the data passed around. I wrote up the differences between four domain terms separately in [Domain Terms](/260413).

Some say business rules are the backend's responsibility. That's true. The final source of truth for the rules should live on the backend.

[Khalil Stemmler](https://khalilstemmler.com/about/), who writes about software design, also said at first that business logic doesn't belong on the frontend. Later he changed his position: almost everything we do in backend design can and should be done on the frontend too.

I agree with his new position. That's because some domain logic has to live only on the frontend.

Think of a screen that shows the expected refund right away as the user types their income. If this calculation exists only on the backend, every single digit the user changes means another API call.

The screen waits until the response arrives, and a fast typist sends a pile of needless requests. Even with debounce, a screen that updates hundreds of milliseconds late is hard to call "showing it right away." **So a calculation whose result has to show up instantly should be done by the frontend itself.**

### Tax calculation mixed into a component

Below is a screen that shows the expected tax when you enter your income. The tax rules and the screen code are mixed in one component.

```tsx
function TaxPreviewPage() {
  const [총수입, set총수입] = useState(0);
  const [경비율, set경비율] = useState(0.641); 
  const [인적공제대상인원, set인적공제대상인원] = useState(1); 

  const 종합소득금액 = 총수입 - 총수입 * 경비율;

  const 소득공제합계 = 인적공제대상인원 * 1_500_000;
  const 과세표준 = Math.max(0, 종합소득금액 - 소득공제합계);

  let calculatedTax = 0;
  if (과세표준 <= 14_000_000) {
    calculatedTax = 과세표준 * 0.06;
  } else if (과세표준 <= 50_000_000) {
    calculatedTax = 과세표준 * 0.15 - 1_260_000;
  } else if (과세표준 <= 88_000_000) {
    calculatedTax = 과세표준 * 0.24 - 5_760_000;
  } else if (과세표준 <= 150_000_000) {
    calculatedTax = 과세표준 * 0.35 - 15_440_000;
  } else {
    calculatedTax = 과세표준 * 0.38 - 19_940_000;
  }

  const 기납부세액 = 총수입 * 0.033;
  const refundOrPayment = 기납부세액 - calculatedTax;

  return <div>...</div>;
}
```

"A personal deduction of 1.5 million won per person," "progressive tax brackets," and "3.3% withholding" are rules set by tax law, yet they sit as-is inside a React component. Tax law changes every year. If rules like these are scattered across many components, every revision sends you searching for the places to fix.

Over time it gets hard to tell where the screen code ends and the tax rules begin. Conditionals and custom hooks get tangled together.

### Splitting into pure functions

The fix is to move the tax rules into pure functions that know nothing about React. Alex Bespoyasov describes the domain as the part that doesn't change even if you move from React to Angular. Tax calculation is exactly that kind of part.

First, gather the types and constants used for tax into one file.

```typescript
export interface Income {
  grossAmount: number;
  expenseRate: number;
}

export interface Deductions {
  personalCount: number;
  pensionPaid: number;
  additionalDeductions: number;
}

const PERSONAL_DEDUCTION_PER_PERSON = 1_500_000;
const WITHHOLDING_RATE = 0.033;
const TAX_BRACKETS = [
  { limit: 14_000_000, rate: 0.06, progressiveDeduction: 0 },
  /** ...구간들... **/
] as const;
```

Then move the process of calculating income, deductions, taxable base, tax, and refund into a function called `computeFullTax`. Each step is split again into small pure functions. If you infer the result type with `ReturnType<typeof computeFullTax>`, you don't need to declare it separately.

The component just calls this function.

```tsx
import { computeFullTax } from "../domain/tax";

function TaxPreviewPage() {
  const [income, setIncome] = useState<Income>({
    grossAmount: 0,
    expenseRate: 0.641,
  });
  const [deductions, setDeductions] = useState<Deductions>({
    personalCount: 1,
    pensionPaid: 0,
    additionalDeductions: 0,
  });

  const result = computeFullTax(income, deductions);

  return (
    <div>
      <IncomeForm value={income} onChange={setIncome} />
      <DeductionForm value={deductions} onChange={setDeductions} />
      <TaxResultSummary result={result} />
    </div>
  );
}
```

Split this way, when a tax rate changes you only fix `domain/tax.ts`. The component only cares about how to show the result. Even if you later move to a framework other than React, you can take `domain/tax.ts` with you as is. I bundled everything into one function because this is an example, but in a real project it's better to split income, deduction, and tax calculation further by purpose.

Testing gets easier too. A pure function needs neither `render` nor `screen.getByText`; you pass in an input and check the result, and you're done. Cases like "6% rate at 14 million won or less" and "zero tax when the taxable base is zero" can each be a one-line `it`. In a tax service this matters a lot, because when the calculation is wrong, the user's money is wrong.

## Anemic Domain Model

While separating rules, it's easy to make the mistake of moving only the types and leaving the rules scattered as before. Martin Fowler calls this state an **Anemic Domain Model**. The types are well defined in domain language, but the rules that handle those types are spread around outside.

Domain logic isn't only calculation. Decisions like "Can this filing be edited now?" or "Can it be submitted?" are domain logic too. Take a tax filing type as an example. The type itself is clean.

```typescript
// types/filing.ts
export interface TaxFiling {
  id: string;
  status: "draft" | "submitted" | "reviewing" | "completed" | "amended";
  taxYear: number;
  filingType: "regular" | "late" | "amendment";
  determinedTax: number;
}
```

But the decisions about this type are scattered across other files.

```typescript
// utils/filingHelpers.ts
export function canAmendFiling(filing: TaxFiling) {
  return filing.status === "completed" && filing.filingType !== "amendment";
}

// components/FilingDetail.tsx
function FilingDetail({ filing }: { filing: TaxFiling }) {
  // 같은 도메인 규칙을 컴포넌트 안에 다시 작성한다
  const canEdit = filing.status === "draft" || filing.status === "reviewing";
  // ...
}

// hooks/useSubmitFiling.ts
export function handleSubmitFiling(filing: TaxFiling) {
  if (filing.status !== "draft") return;
  // ...
}
```

The same rule exists in three places, utils, a component, and a hook, each in a different shape. If the edit condition changes, you have to find and fix all three, and if you miss one, only that screen makes the wrong decision. Fowler criticized this kind of code as looking like objects but being no different from procedural code.

**The fix is the same as in the previous section: put the rules next to the type.** Gathering the filing type and its decision rules in one file looks like this.

```typescript
export interface TaxFiling {
  id: string;
  status: FilingStatus;
  taxYear: number;
  filingType: FilingType;
  determinedTax: number;
}

export type FilingStatus =
  | "draft"
  | "submitted"
  | "reviewing"
  | "completed"
  | "amended";

export type FilingType = "regular" | "late" | "amendment";

// 도메인 규칙은 도메인 옆에 둔다
export function canEdit(filing: TaxFiling): boolean {
  return filing.status === "draft";
}

export function canSubmit(filing: TaxFiling): boolean {
  return filing.status === "draft" && filing.determinedTax >= 0;
}

export function canAmend(filing: TaxFiling): boolean {
  return filing.status === "completed" && filing.filingType !== "amendment";
}
```

Now the filing rules live in one file, `domain/filing.ts`. Any component can just call `canAmend(filing)`, and when a rule changes you only fix this file. If you put only the types in the domain folder and leave the rules in utils, it may look organized, but it's still anemic.

## The API response conversion layer

The structure of a backend API response often differs from the shape the frontend wants to use. That's even more true for a tax service that integrates with Hometax, Korea's National Tax Service portal. Hometax data has lots of abbreviations and code values, so it likely won't arrive in a shape that's convenient for the frontend.

So instead of passing the API response all the way down to components, we convert it once into a frontend type and use that. The function that does this conversion is called a mapper. One pure function is enough.

```typescript
import type { Income } from "../domain/tax";

interface HometaxIncomeResponse {
  총수입금액: number;
  경비율: number;
  소득유형코드: string;
  // ... 나머지 약어 필드들
}

export function toIncome(response: HometaxIncomeResponse): Income {
  return {
    grossAmount: response.총수입금액,
    expenseRate: response.경비율,
  };
}
```

If Hometax renames a field, you only fix the one mapper. For a field like the income type code, whose code values need to be turned into meaningful values, you can keep a small lookup table inside the mapper.

## Utility functions and domain logic

While separating rules, you often run into the question "Isn't this just a utility function?" Look at the two functions below.

```typescript
function formatCurrency(amount: number): string {
  return `${amount.toLocaleString()}원`;
}

function calculateTax(taxableBase: number): number {
  const bracket = TAX_BRACKETS.find((bracket) => taxableBase <= bracket.limit);
  return Math.floor(taxableBase * bracket.rate - bracket.progressiveDeduction);
}
```

`formatCurrency` adds commas to a number and appends "won." That's presentation logic about how to show something to the user. `calculateTax` holds a tax law rule, progressive rates. It's domain logic that must hold the same way even without a screen.

**The test I use at work is "If this logic disappeared, would the business break, or only the screen?"** If the business breaks, it's domain logic; if only the screen breaks, it's presentation logic. Most cases can be settled with this one question.

| Criterion                        | Domain logic                                  | Utility/presentation logic      |
| -------------------------------- | --------------------------------------------- | ------------------------------- |
| What breaks without it?          | Wrong tax calculation                         | The screen (UI) looks off       |
| If the framework changes?        | Stays the same                                | May change                      |
| Is it in the spec?               | "Taxable base × rate − progressive deduction" | "Amounts use comma separators"  |
| Same logic on the backend?       | Exists, or should                             | No (a frontend-only concern)    |

The most confusing cases are presentation logic that looks like domain logic. The two functions below take a `FilingStatus`, so they were put in `domain/filing.ts`.

```typescript
// domain/filing.ts
function getStatusBadgeColor(status: FilingStatus): string {
  const colors: Record<FilingStatus, string> = {
    draft: "gray",
    submitted: "blue",
    reviewing: "yellow",
    completed: "green",
    amended: "purple",
  };
  return colors[status];
}

function getStatusDisplayText(status: FilingStatus): string {
  const labels: Record<FilingStatus, string> = {
    draft: "작성 중",
    submitted: "제출 완료",
    reviewing: "검토 중",
    completed: "신고 완료",
    amended: "경정청구",
  };
  return labels[status];
}
```

But a badge color changing doesn't break the business. The two functions only take a domain concept; what they do is screen presentation. If you keep adding functions like these to `domain/filing.ts`, that file keeps growing and the real rules get mixed with presentation code.

## Separating the domain model and the ViewModel

So the presentation code goes into a different file in the same folder. I give this file a `.viewModel.ts` suffix, because the name makes it clear that this is where domain data gets shaped for the screen. It plays the same role as the ViewModel in the MVVM pattern.

```
domains/
└── filing/
    ├── filing.ts              # 순수 도메인 모델 + 도메인 로직
    ├── filing.viewModel.ts    # ViewModel (표현 변환 계층)
    ├── filing.test.ts         # 도메인 로직 테스트
    └── filingMapper.ts        # API ↔ 도메인 변환
```

The `getStatusBadgeColor` and `getStatusDisplayText` we saw earlier move to `filing.viewModel.ts`. Functions like `getFilingTypeLabel(type: FilingType): string`, which turns a filing type into a Korean label, also gather here. `filing.ts` handles only business rules, and `filing.viewModel.ts` handles only screen presentation.

**Imports go in one direction only.** `filing.viewModel.ts` uses `filing.ts`, but `filing.ts` doesn't import `filing.viewModel.ts`. That way, changing the screen presentation doesn't affect the business rules.

The two files sit in the same folder because they change together. If `FilingStatus` gets a new value like `'rejected'`, you have to fix both `filing.ts` and `filing.viewModel.ts`. With both in the same folder, the scope of the fix is visible at a glance.

## Where to split types

Where you split types matters as much as where you put the rules. The data the frontend handles comes from roughly four places.

- **Server data**: what you received in an API response
- **Derived data**: what you calculated from server data
- **UI state**: what controls the screen, the user's interactions
- **User input**: what is being typed into a form

Mix these four into one type, and the domain model gets pushed around by the screen's needs.

```typescript
// 안티패턴: 모든 것이 섞인 타입
interface TaxFiling {
  // 서버 데이터 (도메인)
  id: string;
  status: FilingStatus;
  determinedTax: number;

  // 파생 데이터 (도메인)
  refundAmount: number;
  canAmend: boolean;

  // UI 상태 (표현)
  isExpanded: boolean;
  activeStep: number;

  // 임시 상태
  editingDeductions: Deduction[];
}
```

With this type, just changing the form step (`activeStep`) changes the filing object. That happens even though moving to the next form step isn't something that happened to the filing.

So we split the types. The filing type holds only business concepts like `id`, `status`, and `determinedTax`; screen control (`isExpanded`, `activeStep`) goes into `FilingFormViewState`, and values being typed go into `DeductionEditForm`.

Split this way, each type is left with only one reason to change. You touch the filing type only when tax law changes, the screen state only when the screen design changes, and the form state only when the input method changes.

## Data and rules that change together

The question I use when splitting files is "When A changes, must B change too?" If yes, put them in the same file; if not, split them. It's a principle borrowed from the DDD concept called an Aggregate, and on the frontend, taking just this principle is enough.

In a tax service, income (`Income`) and expense rate (`ExpenseRate`) always change together. When the income type changes, the expense rate changes, and so does the gross income calculation. So both go, together with the tax brackets (`TaxBracket`), into `domain/tax.ts`.

On the other hand, the status rules of a filing (`TaxFiling`) change separately from tax calculation. Even if when a filing can be edited changes, the tax rate calculation stays the same. So they're split into `domain/filing.ts`.

## Class vs. functional

So far we've written everything with `interface` and pure functions. Wouldn't writing it as a class make it clearer that the data and rules belong together, since they're bound into one object? That's a fair point.

```typescript
class TaxFilingModel {
  constructor(
    public readonly id: string,
    public readonly status: FilingStatus,
    public readonly taxYear: number,
    public readonly filingType: FilingType,
    public readonly determinedTax: number,
  ) {}

  canEdit(): boolean {
    return this.status === "draft";
  }

  canAmend(): boolean {
    return this.status === "completed" && this.filingType !== "amendment";
  }

  canSubmit(): boolean {
    return this.status === "draft" && this.determinedTax >= 0;
  }
}

const filing = new TaxFilingModel(
  "F-001",
  "completed",
  2025,
  "regular",
  547200,
);

filing.canAmend();
```

With a class, the subject is clear. `filing.canAmend()` reads right away as "Can the filing be amended?" It's like how `jihoon.eat('감자탕')` reads right away as "Jihoon eats gamjatang."

In functional style, it looks like this.

```typescript
canAmend(filing);
eat("jihoon", "감자탕");
```

In functional style, the data lives outside the function and comes in as an argument. So to know that `canAmend` is a function about filings, you have to open the file or check the type. If one file mixes `canAmend(filing)`, `canEdit(filing)`, and `calculateTax(taxableBase)`, it's hard to see at a glance which function belongs to which domain.

## Friction when using classes

So should we use classes? I think it depends on the situation. But in a React and TypeScript environment, there are two reasons classes get awkward.

### Serialization

A class instance loses its methods when you turn it into JSON and back. Putting a class instance into `useState` is itself fine. Even after a state update, `filing` is still a `TaxFilingModel`.

```typescript
const [filing, setFiling] = useState(
  new TaxFilingModel("F-001", "draft", 2025, "regular", 0),
);
```

The problem comes when state is saved as JSON and restored, as with the persistence features of Redux or Zustand. The restored value is a plain object with no methods, so a carelessly called `filing.canAmend()` throws a runtime error. Passing props from a React Server Component to a Client Component also allows only serializable values, so class instances can't be passed at all.

### Immutability

React decides whether state changed by whether the reference changed. If a class method mutates internals directly, like `this.items.push(...)`, the reference stays the same and the screen doesn't re-render.

So you have to write `addDeduction(item)` to return a new instance every time, like `return new DeductionList([...this.items, item])`. Then the advantage that was the reason for using a class, "the object changes its own state," disappears, and the code isn't much different from functional code.

## Raising cohesion in functional style

Even in functional style, you can reduce the problem of a blurry subject, as in `eat('jihoon', '감자탕')`. There are three approaches I've tried and liked.

### Module namespaces

Make one file one domain, and give it a name when you import it. You can use the `domain/filing.ts` we built earlier as is.

```typescript
import * as FilingModel from "../domain/filing";

FilingModel.canEdit(filing);
FilingModel.canAmend(filing);
FilingModel.canSubmit(filing);
```

It's not quite `filing.canAmend()`, but `FilingModel.canAmend(filing)` shows right in the code that this function is about filings.

### Subject as the first argument

Always make the first argument of a function the subject of the action. If you align signatures like `canAmend(filing)` and `calculateTotalIncome(income)`, then `canAmend(filing)` reads as "ask canAmend about the filing."

### Factory functions

When you want to write `filing.canAmend()` like with a class, make a function that returns an object holding both the data and the functions.

```typescript
export function createFilingModel(data: TaxFiling) {
  return {
    ...data,
    canEdit: () => data.status === "draft",
    canSubmit: () => data.status === "draft" && data.determinedTax >= 0,
    canAmend: () =>
      data.status === "completed" && data.filingType !== "amendment",
  } as const;
}

const filing = createFilingModel(rawFiling);
filing.canAmend();
filing.canEdit();
```

This reads like a class while still letting you use a plain object. But since it contains functions, this object can't be saved as JSON either. There's a cost to creating the functions anew every time, but at the data volumes the frontend handles, it's rarely a problem.

## When to stop separating

Read Clean Architecture and you'll find a structure split into three or four layers. But apply that structure to every project and the structure grows bigger than the problem.

There are three things I keep at minimum.

- **Domain types**: Keep them separate from API response types. Define the concepts the frontend uses in their own file
- **Business rules**: Pull them out of components. They don't have to be in a `domain/` folder, but make them pure functions that have nothing to do with React
- **Response conversion**: Do it in one place. Whether it's a mapper function or a Zod schema, make it so that's the only place you need to fix

As a project grows, you can consider two more.

- **Bounded Context**: Splitting a large domain like tax into folders by subdomain. Just looking at an import path tells you which domain the code belongs to. The [Toss Frontend Chapter](https://frontend-fundamentals.com/) also says to put files that change together in the same folder
- **Use Case layer**: When a flow chaining several rules, like "fetch income, apply expense rate, calculate deductions, calculate tax, finalize refund," gets complicated, add a layer that bundles that flow into one function

```
src/
├── domains/
│   ├── tax/
│   │   ├── tax.ts                  # 세액 계산 도메인 (세율, 공제, 계산 파이프라인)
│   │   ├── tax.viewModel.ts        # 세액 표현 (금액 포맷, 구간 라벨)
│   │   ├── tax.test.ts             # 세액 계산 테스트
│   │   └── incomeMapper.ts         # 홈택스 API ↔ 도메인 변환
│   ├── filing/
│   │   ├── filing.ts               # 신고 상태 도메인 (상태 전이, 권한)
│   │   ├── filing.viewModel.ts     # 신고 표현 (상태 배지, 라벨)
│   │   ├── filing.test.ts
│   │   └── filingMapper.ts
│   └── deduction/
│       ├── deduction.ts            # 공제 항목 도메인 (자격 조건, 한도)
│       └── deduction.viewModel.ts
├── hooks/                           # React 의존 로직
├── components/                      # UI 컴포넌트
└── api/                             # API 호출
```

Within the tax domain, tax calculation (tax), filing management (filing), and deduction items (deduction) each get their own folder. When tax rates change, the filing status rules stay the same, and when deduction items are added, the filing submission flow stays the same.

## Wrapping up

The frontend has its own domain logic too. Those rules go not in components but in pure functions next to the types. Convert API responses into frontend types in one place, the mapper; split screen presentation into a ViewModel file; and keep what changes together, together.

That said, not every project needs every layer. Bring four layers and the Factory pattern into a simple CRUD app and the tail ends up wagging the dog. Whether to use classes or functional style also depends on the project's complexity and the team's situation.

I hope you'll ask yourself once, in your own project: "What's the domain here, and where should this code live?"

:::ref
- [article] [Eric Evans, Domain-Driven Design (Book)](https://www.amazon.com/Domain-Driven-Design-Tackling-Complexity-Software/dp/0321125215)
- [article] [Robert C. Martin, Clean Architecture](https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html)
- [article] [Khalil Stemmler, Does DDD Belong on the Frontend?](https://khalilstemmler.com/articles/typescript-domain-driven-design/ddd-frontend/)
- [article] [Alex Bespoyasov, Clean Architecture on Frontend](https://bespoyasov.me/blog/clean-architecture-on-frontend/)
- [article] [Toss, The Journey to E2E Automation](https://toss.tech/article/income-qa-e2e-automation)
:::
