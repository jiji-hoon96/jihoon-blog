---
emoji: 🧱
title: 'Layers in a React App'
seoTitle: 'Layering a React App: Hooks, Domain Objects, and Strategy'
date: '2026-10-01'
updatedAt: '2026-12-10'
categories: frontend React Architecture
description: 'Following Juntao Qiu, I split one React payment screen into a hook, a domain object, a Strategy, and a fetch function, and ran his example repo.'
keywords: 'React layered architecture, React application architecture, extract custom hook, domain object React, Strategy pattern React, Presentation Domain Data layering, refactoring React components'
locale: en
translationOf: '261001'
sourceHash: f77f140726bfd34fc7eeb3724295879a4dba0c83973d1189014cde6d1ee48357
---

This post is a record of splitting a payment screen, where one component does the fetch, the calculation, and the drawing, into several pieces. The order is a hook, a component that only draws, a domain object, a Strategy, and a fetch function. At each step, the pain that shows up at that step becomes the reason to move to the next one.

To give the conclusion first: this order is worth following, but you don't have to go all the way. Look at which step your current pain belongs to and stop there. Also, if you copy the example code as is, problems appear where the Strategy object is created and in the fetch inside the effect.

The backbone is [Modularizing React Applications with Established UI Patterns](https://martinfowler.com/articles/modularizing-react-apps.html), written by Juntao Qiu of Thoughtworks on martinfowler.com. I retold the original in my own words, and every figure in this post comes from it. On top of that I added what I found by actually running the author's [example repo](https://github.com/abruzzi/payment-round-up-refactoring).

## React Is a View Library

The author's starting point is that a React app is just an ordinary JavaScript app. React is only a library for drawing the screen, and where to put calculations or business rules was never its concern in the first place.

If so, we can use the approach that has been around since the old days of desktop programs. Split the code into three layers: the screen (presentation), the business rules (domain), and data access (data).

Without the split, a single file has a line that requests the order status, followed by a line that trims whitespace from a string, followed by a line that navigates to another screen. The reader has to jump between tasks at completely different levels.

There are two reasons to split. The screen changes more often than the business rules. And once the two are apart, you only have to think about one thing at a time. Martin Fowler, in [PresentationDomainDataLayering](https://martinfowler.com/bliki/PresentationDomainDataLayering.html), also names this second reason as the biggest benefit.

## Five Stages of a Growing App

Before getting into the refactoring, the author shows in five figures how the structure changes as an app grows. What triggers the move to the next stage is the pain that comes up at the current one.

The colors are the same in all five figures. Light green is a component with state, dark green is a component that only draws, purple is a hook, blue is a domain object, and orange is an outside connection such as the network.

At first, one component does the network request, the state, the calculation, and the drawing. For a small app this is enough. When the code grows long enough that it starts taking time to read what is going on, you move to the next stage.

![A structure where one component does the network request, state, calculation, and drawing](1.png?w=720)

When the screen grows, you split components along the shape of the screen. Components that only draw come apart, but the network request and data conversion stay in the top component.

![Components that only draw are split off, but the network request and calculation remain in the top component](2.png?w=720)

Next, you pull the state out into a custom hook. Then calculations that have nothing to do with state are left inside the hook.

![The network request and calculation have moved into a hook, but are mixed together inside it](3.png?w=720)

Pull those calculations out into an object that has nothing to do with React, and you get a domain object. Data format conversion, null checks, and default values go here.

![Only state remains in the hook, the calculation goes to a Domain object, and the network request goes to a Fetcher](4.png?w=720)

Finally, if you group the objects that care neither about the screen nor about where the data comes from, you get a model layer.

![The middle band is the model layer, with components and hooks above it and outside connections such as the Fetcher below it](5.png?w=720)

Let's walk through these five stages in real code. The example the author picked is the payment screen of an online order.

## Starting from One Payment Screen

Payment methods come from the server and differ by country. If the server returns at least one, cash payment is appended to the end and selected by default; if it returns none, nothing is shown.

![A screen with apple, google, and cash payment radios under the order details, with cash payment selected](6.png?w=600)

The initial code has the shape you often see in tutorials. It fetches inside `useEffect`, converts the response for the screen, appends cash payment, and draws a list of radios. Below is my shortened version.

```tsx
export const Payment = ({ amount }: { amount: number }) => {
  const [paymentMethods, setPaymentMethods] = useState<LocalPaymentMethod[]>([]);

  useEffect(() => {
    fetch(url)
      .then((res) => res.json())
      .then((methods: RemotePaymentMethod[]) => {
        if (methods.length === 0) return setPaymentMethods([]);
        const extended = methods.map((m) => ({ provider: m.name, label: `Pay with ${m.name}` }));
        extended.push({ provider: "cash", label: "Pay in cash" });
        setPaymentMethods(extended);
      });
  }, []);

  return (
    <div>
      {paymentMethods.map((method) => (
        <label key={method.provider}>
          <input type="radio" defaultChecked={method.provider === "cash"} />
          {method.label}
        </label>
      ))}
      <button>${amount}</button>
    </div>
  );
};
```

At this size there is no problem. But to change this component you have to understand four things together: how the request is sent, how server data is converted for the screen, how one payment method is drawn, and how the whole payment area is drawn. As the code grows, the reader has to keep jumping between these four.

## Hooks and Pure Components

The first thing to pull out is the state and the fetch. When code unrelated to drawing the screen takes up more than half of the component, move it into a hook. `usePaymentMethods` handles the fetch and conversion, and the component just takes the array the hook gives it and draws.

The second is the JSX that draws the list. When you see a chunk that can be drawn from props alone, split it into a component. `PaymentMethods` is a pure component that only takes an array of payment methods and draws it, so it is easy to test and easy to reuse.

```tsx
const usePaymentMethods = () => {
  const [paymentMethods, setPaymentMethods] = useState<LocalPaymentMethod[]>([]);
  useEffect(() => { /* 위의 fetch와 변환 */ }, []);
  return { paymentMethods };
};

export const Payment = ({ amount }: { amount: number }) => {
  const { paymentMethods } = usePaymentMethods();
  return (
    <div>
      <PaymentMethods paymentMethods={paymentMethods} />
      <button>${amount}</button>
    </div>
  );
};
```

The author calls both of these [Extract Function](https://refactoring.com/catalog/extractFunction.html), the refactoring that splits one function into two. That's because in React a component is also a function. No new concept was brought in.

But two spots are still left. Inside the screen there is the decision "select it by default if it's cash," and inside the hook there is code that converts the response for the screen. Business rules have leaked out into the screen and the hook.

## Rules Gathered in a Domain Object

Third, when decisions about the same data are scattered across the screen and the hook, gather them into one `PaymentMethod` class. As covered in this blog's post on [domain models](/260418), the rules live next to the data.

```ts
class PaymentMethod {
  constructor(private remote: RemotePaymentMethod) {}
  get provider() { return this.remote.name; }
  get label() { return this.provider === "cash" ? "Pay in cash" : `Pay with ${this.provider}`; }
  get isDefaultMethod() { return this.provider === "cash"; }
}

const convertPaymentMethods = (methods: RemotePaymentMethod[]) =>
  methods.length === 0
    ? []
    : [...methods.map((m) => new PaymentMethod(m)), new PaymentMethod({ name: "cash" })];
```

Now the radio on the screen just asks the object, with `defaultChecked={method.isDefaultMethod}`. Cash payment is an instance of the same class too, so the screen doesn't need to tell apart what the server sent from what the app appended.

![Payment calls usePaymentMethods, the hook creates PaymentMethod instances, and PaymentMethods only draws](7.png?w=720)

The author says this makes testing easier. Seeing how much easier is faster in code. Below is a test I wrote, and it needs no React, no screen rendering, and no fetch mocking.

```ts
test("서버가 준 결제 수단 끝에 현금 결제를 기본값으로 붙인다", () => {
  const methods = convertPaymentMethods([{ name: "apple" }, { name: "google" }]);

  expect(methods.map((m) => m.label)).toEqual(["Pay with apple", "Pay with google", "Pay in cash"]);
  expect(methods.filter((m) => m.isDefaultMethod).map((m) => m.provider)).toEqual(["cash"]);
});

test("서버가 아무것도 주지 않으면 현금 결제도 보여 주지 않는다", () => {
  expect(convertPaymentMethods([])).toEqual([]);
});
```

To check the same rule with the initial code, you had to render the component, intercept fetch, and wait for the radios to appear. Once the rule moved into an object, one function call is enough to check it.

The file structure at this point looks like this. When a new requirement comes in, it's already decided where the code goes.

```text
src
├── components
│   ├── Payment.tsx
│   └── PaymentMethods.tsx
├── hooks
│   └── usePaymentMethods.ts
└── models
    └── PaymentMethod.ts
```

## The Donation Feature and useRoundUp

To see whether this structure really holds up, the author adds one more feature: rounding up the order amount and letting the user donate the difference. For a $19.80 order it asks about a $0.20 donation, and if the user agrees, the button shows $20.

![A payment screen with a $0.2 donation checkbox added under the payment methods](8.png?w=600)

The author deliberately puts the agreement state and the calculation inside the payment component at first. The component gets heavy again. The cleanup order is the same as before: the state and calculation go into the `useRoundUp` hook, building the label text goes into a helper function, and the checkbox goes into the `DonationCheckbox` component.

```ts
export const useRoundUp = (amount: number) => {
  const [agreeToDonate, setAgreeToDonate] = useState(false);

  const { total, tip } = useMemo(() => ({
    total: agreeToDonate ? Math.floor(amount + 1) : amount,
    tip: parseFloat((Math.floor(amount + 1) - amount).toPrecision(10)),
  }), [amount, agreeToDonate]);

  const updateAgreeToDonate = () => setAgreeToDonate((v) => !v);
  return { total, tip, agreeToDonate, updateAgreeToDonate };
};
```

`toPrecision(10)` is there to strip out floating-point error. If you just compute `20 - 19.8`, you get `0.1999999999999993` instead of 0.2.

The author sees a hook like this as a state machine behind the screen. When a click comes in from the screen, it produces a new state, and the new state draws the screen again. The author's position is that even if it is used in only one place, it's worth extracting because it lets the component focus on drawing.

After the cleanup, the payment component calls two hooks and lays out two child components and a button. One feature was added, but what the payment component does stays the same.

![Under Payment sit two hooks, useRoundUp and usePaymentMethods, and two components, PaymentMethods and DonationCheckbox](9.png?w=720)

## Per-Country Rules and Shotgun Surgery

The next requirement is a different round-up unit per country. Japan rounds to 100 yen, Denmark to 10 kroner. The author deliberately shows the path that looks easy first: take the country code as a prop and put branches all over the place.

```tsx
// useRoundUp 안
total: agreeToDonate
  ? countryCode === "JP" ? Math.floor(amount / 100 + 1) * 100 : Math.floor(amount + 1)
  : amount,

// 체크박스 문구 helper 안
const currencySign = countryCode === "JP" ? "¥" : "$";

// 버튼 JSX 안
<button>{countryCode === "JP" ? "¥" : "$"}{total}</button>
```

The same `countryCode === "JP"` decision went into three places: the hook, the helper, and the button. Add Denmark and all three have to be changed again. This state, where one change forces you to edit several files at once, is called shotgun surgery.

![Color bars representing per-country rules scattered across several components, hooks, and domain objects](10.png?w=720)

Unlike the earlier stages, the problem at this stage doesn't show by looking at the code alone. Three branches aren't hard to read. The problem shows only when you count how many places you have to change to add one more country.

## Per-Country Differences Gathered in a Strategy

The author turns the per-country difference itself into an object. First, one interface and a class per country replace the branches with classes. These are [Extract Class](https://refactoring.com/catalog/extractClass.html) and [Replace Conditional with Polymorphism](https://refactoring.com/catalog/replaceConditionalWithPolymorphism.html) from the refactoring catalog.

```ts
interface PaymentStrategy {
  getRoundUpAmount(amount: number): number;
  getTip(amount: number): number;
}

class PaymentStrategyAU implements PaymentStrategy { /* 1달러 단위 */ }
class PaymentStrategyJP implements PaymentStrategy { /* 100엔 단위 */ }
```

Once built, it turned out the only things that differ by country are the currency sign and the round-up calculation. So the author merges the classes into one with [Inline Class](https://refactoring.com/catalog/inlineClass.html) and takes only the differing parts through the constructor. In JavaScript you can pass functions around like values, so the round-up calculation can simply be taken as a function. Below is my shortened version of the result.

```ts
class CountryPayment {
  constructor(readonly currencySign: string, private roundUp: (n: number) => number) {}
  getRoundUpAmount(n: number) { return this.roundUp(n); }
  getTip(n: number) { return parseFloat((this.getRoundUpAmount(n) - n).toPrecision(10)); }
}

const japan = new CountryPayment("¥", (n) => Math.floor(n / 100 + 1) * 100);
japan.getRoundUpAmount(3312); // 3400
japan.getTip(3312);           // 88
```

Now the hook and the components don't know about countries. They take this one object and just use `strategy.getRoundUpAmount(amount)` and `strategy.currencySign`. To add a country, you create one more object, and no file needs changing.

![The component looks only at PaymentStrategy, with the three per-country implementations gathered behind it](11.png?w=720)

Building an interface and then merging it back may look like wasted motion. I think this is the most instructive part of the original. Making a class per country revealed what was common and what differed, and once it was clear the difference had shrunk to a single function, the classes were taken out. Deciding when to take a pattern back out is harder than bringing it in.

## Moving fetch out of the Hook

Last, the fetch and conversion inside `usePaymentMethods` are pulled out into a plain function. A hook can only be used in React, and it grows quickly once you add error handling or retries. A plain function can be used anywhere.

```ts
const fetchPaymentMethods = async () => {
  const response = await fetch(`${API}/payment-methods?countryCode=AU`);
  return convertPaymentMethods(await response.json());
};

export const usePaymentMethods = () => {
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  useEffect(() => {
    fetchPaymentMethods().then(setPaymentMethods);
  }, []);
  return { paymentMethods };
};
```

With it set up this way, if the server response shape changes, only this one function needs fixing. The author writes that this function acts like an Anti-Corruption Layer or a Gateway, but I think [Gateway](https://martinfowler.com/articles/gateway-pattern.html), which wraps access to an external system in one place, is the better name for this example. The server response is just `{ name }`, so there is almost nothing to translate from another model's meaning.

The final structure is this: drawing in components, state in hooks, rules in domain objects, and network requests in functions.

![Payment and its child components, the two hooks, PaymentStrategy and PaymentMethod, and the Fetcher, each in its own box in the final structure](12.png?w=720)

The author lists five benefits of splitting this way: it's easy to find where a problem is, code is easy to reuse and combine, it's easy to read, adding features doesn't shake the whole, and you can swap out just the view layer. On the last one, the author himself adds that it is very rare in most projects.

## What Running the Example Shows

If you clone the author's example repo and run type checking and tests, everything passes. But looking into the structure, there are three things you should know before copying it as is. Two are already in the repo's code, and one appears when you extend the structure.

### A Strategy Created on Every Render

The payment component takes the Strategy as a prop, and if none is passed, it creates a default with `new`. And `useRoundUp` puts the calculation in `useMemo` so it reruns only when that Strategy changes.

```tsx
export const Payment = ({
  amount,
  strategy = new PaymentStrategy("$", roundUpToNearestInteger),
}: { amount: number; strategy?: PaymentStrategy }) => {
  const { total, tip } = useRoundUp(amount, strategy); // 안에서 [agreeToDonate, amount, strategy]
  // ...
};
```

The problem is that JavaScript default values [are created anew every time the function is called](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/Default_parameters). A new Strategy is created every time the screen redraws, so `useMemo` sees a change every time and recalculates. Pass the same instance and it calculates only once. The repo's `App.tsx` doesn't pass a Strategy, so the app actually takes this path.

The calculation in this example is a few additions, so it doesn't slow anything down. The problem is that neither the article nor the repo decides who creates the Strategy and where it's passed in. If it were me, I'd create the instances as constants at the top of the file and look them up by country code to pass in.

```ts
const strategies = {
  AU: new CountryPayment("$", (n) => Math.floor(n + 1)),
  JP: new CountryPayment("¥", (n) => Math.floor(n / 100 + 1) * 100),
} as const;

<Payment amount={amount} strategy={strategies[countryCode]} />
```

### A fetch Without a Dependency Array

The `useEffect` in the original article has `[]`, but `usePaymentMethods` in the repo has no dependency array. An effect without an array runs again on every render.

So the fetch never stops. When the response arrives it updates state, the state change redraws the screen, and the redraw makes the effect fetch again. `convertPaymentMethods` returns a new array every time, so React sees the state as changed.

If you replace fetch with a fake that responds immediately and count the calls, it gets called more than a hundred times in a short while. With `[]` it's once. The repo's tests only check whether the text appears on screen, so they don't catch this loop. People who typed along from the original article are fine; it only bites when you take the repo code as is.

### The Race When the Country Code Is a Prop

The original's fetch effect has no cleanup code either. Right now it fetches only once at the start, so that's fine. But the moment you take `countryCode=AU` in the URL as a prop, a problem appears.

Every time the country changes a new request goes out, and a late response for the previous country can overwrite the response for the new one. The React docs' [Synchronizing with Effects](https://react.dev/learn/synchronizing-with-effects) says to discard the old response with an `ignore` flag in this case. When I carry this structure over, I'd write it this way from the start.

```ts
useEffect(() => {
  let ignore = false;
  fetchPaymentMethods(countryCode).then((methods) => {
    if (!ignore) setPaymentMethods(methods);
  });
  return () => { ignore = true; };
}, [countryCode]);
```

The original's round-up calculation, `Math.floor(amount + 1)`, adds one more when the amount is already a whole number, so $20 becomes $21; if you carry it into a real service, you first need to decide whether that is intended.

## When to Use This Structure

The author himself says splitting this way isn't a fixed rule. Small, cohesive components are easier to understand in a single file. For a Todo app or an app with one form, it's fine to put everything in components, and he notes that the example was made deliberately complex to show many patterns.

Fowler, in the same piece, also says to use this split only at small scales. As an app grows, divide the top-level folders by business area, and split into layers inside each. If you carry the `components/`, `hooks/`, and `models/` folders we saw earlier over as the top-level structure of a large app, you end up with the shape Fowler said to avoid.

Dan Abramov went down a similar path. In 2015 he [wrote that we should split](https://medium.com/@dan_abramov/smart-and-dumb-components-7ca2f9a7c7d0) components with state from components that only draw, and in 2019 he added a sentence at the top of the post saying he no longer recommends it. Hooks do the same job without a forced split.

The original's hook extraction is close to this approach too. There's no separate component with state; `Payment`, which calls the hooks, also takes on that role.

On fetch, the React docs go a step further. [You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect) says that pulling fetch into a custom hook makes it easier to migrate later, yet it recommends first of all the framework's data fetching features or tools like TanStack Query. If you pull fetch into a plain function as the original does, you can hand that function straight to TanStack Query, and the race and repeated calls we saw earlier are taken care of by the library. How to tie keys and functions together is covered separately in [queryKey](/260104).

To sum up, the original's order of hook, pure component, domain object, Strategy, and fetch function is worth following as is, because at each step the pain of that step becomes the reason for the next. But you don't have to go all the way. If there's a lot of code unrelated to the screen, go as far as hooks; if the same decision is scattered around, go as far as domain objects; if one change has you editing several files, go as far as Strategy.

And if you use a Strategy, decide first where its instances are created, and if you put fetch in an effect, write the cleanup code and the dependency array first. These two things the original leaves out are the first to break when you actually carry it over. I hope you take a moment to check which stage's pain your code is in right now.

:::ref
- [docs] [Microsoft Azure Architecture Center, Anti-corruption Layer pattern](https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer)
- [article] [Juntao Qiu, Headless Component](https://martinfowler.com/articles/headless-component.html)
- [article] [Juntao Qiu, Data Fetching Patterns in Single-Page Applications](https://martinfowler.com/articles/data-fetch-spa.html)
:::
