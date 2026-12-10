---
emoji: 🧩
title: "Abstraction"
seoTitle: "Frontend Abstraction: Design Principles for Good Code"
date: "2026-02-01"
updatedAt: "2026-12-10"
categories: frontend design abstraction
description: "Abstraction means reducing the context a reader of your code must hold. Levels of abstraction, revealing names, composable components, and when to split."
keywords: "frontend abstraction, React component abstraction, Clean Code abstraction, level of abstraction, Level of Abstraction, writing good code, intention-revealing names, Composed Method, Law of Leaky Abstractions, component design, custom hook design, frontend architecture, Kent Beck, Robert C. Martin"
locale: en
translationOf: '260201'
sourceHash: 3e94e6d197909e73c10664e002f6ca04e38805fcf423454921870a0db57c5558
---

This post lays out what abstraction is in programming and how to recognize a good one. My conclusion is this. Abstraction is reducing the context that someone reading the code has to know. If you split something out and the context doesn't shrink, it isn't time to split yet.

Working on the frontend, I've asked myself "How far should I split this logic?" and "What unit should I break this component into?" more times than I can count. At first I thought abstraction meant pulling out the common parts. I turned repeated code into functions and merged similar components into one. But after a few times of watching that code grow, over time, into a monster nobody could touch, I started rethinking abstraction.

## Abstract and abstraction

The two words look alike, but one is a state and the other is an action.

Abstract is the state in which concrete details are gone and only the core remains. In TypeScript, a class or method marked `abstract` is like that. The implementation isn't filled in yet; only the shape is set.

Abstraction is the process of keeping only the core of something complex and taking away the rest. This is what you do when you design code. You hide the complex implementation and leave only the interface the user needs.

In everyday speech, "abstract" often means "vague." Abstraction in programming is the opposite. It keeps the information that context needs and forgets what it doesn't, so that what happens at each level is defined precisely.

## Why we need abstraction

We need abstraction to build more complex things. When there are too many elements to deal with, a person can't remember and handle them all. So we bundle elements into a single simple concept.

React is an example. To draw one component, React internally builds a Virtual DOM, compares it with the previous result, and updates the real DOM. But someone writing the code below can build a screen without knowing any of that.

```tsx
<UserProfile name="jihoon" />
```

Bundlers are the same. Tweaking Webpack config by hand used to be routine, but now Next.js and Vite hide that config. The time saved can go to business logic and user experience. That's why I think abstraction is an especially important concept for frontend developers.

Hiding complex things so each person can focus on their own area, which is what lets us build large software without anyone understanding everything alone. So is more abstraction always better? Let's start with what abstraction should aim for.

## Reducing context

Many developers know abstraction as "extracting the common parts." That isn't wrong, but it's just one way of doing abstraction.

**As I see it, the purpose of abstraction is to reduce, to the right degree, the context that someone reading the code has to know.** Let's look at an example.

```typescript
interface Order {
  id: string;
  status: "pending" | "completed";
  amount: number;
}

let total = 0;

const orders: Order[] = [
  { id: "a", status: "pending", amount: 10000 },
  { id: "b", status: "completed", amount: 5000 },
  { id: "c", status: "completed", amount: 8000 },
];

for (let i = 0; i < orders.length; i++) {
  if (orders[i].status === "completed") {
    total += orders[i].amount;
  }
}
```

What this code wants to do fits in one sentence: "sum the completed orders." Yet the reader has to hold all at once the start and end of the loop, the element pulled out by index, the conditional branch, and how an outer variable accumulates.

```typescript
const total = orders
  .filter((order) => order.status === "completed")
  .reduce((sum, order) => sum + order.amount, 0);
```

With `filter` and `reduce`, you only follow two things: "pick only completed orders" and "add up the amounts." The index and the accumulator disappear from the code.

You can go one step further.

```typescript
const total = sumCompletedOrders(orders);
```

Now the reader doesn't even need to know it loops over an array. How it calculates is hidden, and only what it calculates remains.

The React code you write every day is also layer upon layer of this kind of abstraction.

```tsx
import { css } from "@emotion/css";
import { format } from "date-fns";

const TodayHeader = () => {
  const now = new Date(); // Date 객체 생성이라는 복잡한 과정을 추상화
  const formatted = format(now, "yyyy-MM-dd"); // 날짜 포맷팅 로직을 추상화

  return (
    <h1
      className={css`
        font-size: 1.8rem;
      `}
    >
      {/* CSS-in-JS 처리 과정을 추상화 */}
      Today is {formatted}
    </h1> // React.createElement를 추상화
  );
};

// 그리고 위 모든 것을 다시 추상화
<TodayHeader />;
```

If the internal code of `emotion`, `date-fns`, and `react` were all spread out in this file, it would be hard to tell what's business logic and what's library. Because each library hides its own context, someone reading this component only needs to see "show today's date."

## Levels of abstraction

Code with a low Level of Abstraction is close to the steps the computer performs. It parses strings directly, loops over arrays by index, and modifies the DOM directly. How it works is right there in plain view.

```tsx
// 추상화 수준이 낮은 코드
const response = await fetch('/api/users');
const users = await response.json();
const filteredUsers = users.filter(user => user.status === 'active');

filteredUsers.forEach(user => {
  const element = document.getElementById(`user-${user.id}`);
  if (element) element.style.display = 'block';
});
```

Code with a high level of abstraction is written in the language of the business. Things like `processPayment(order)` and `sendNotification(user, message)`. What it does is visible, and how it does it is hidden.

In Clean Code, Robert C. Martin summed this up as the principle of "one level of abstraction per function." When high and low levels are mixed inside one function, the reader has to decide on every line whether it's the core flow or an implementation detail. The function below is like that.

```typescript
// 추상화 수준이 뒤섞인 함수
async function registerUser(name: string, email: string, password: string) {
  // ✅ 높은 수준: 비즈니스 규칙 검증
  validateUserInput({ name, email, password });
  await ensureEmailNotDuplicated(email);

  // ❌ 낮은 수준: 비밀번호 해싱 직접 구현
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashedPassword = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  // ✅ 높은 수준: 사용자 저장
  const user = await userRepository.save({ name, email, password: hashedPassword });

  // ❌ 낮은 수준: 이메일 전송 직접 구현
  const verifyToken = crypto.randomBytes(32).toString("hex");
  await db.execute(
    "INSERT INTO email_tokens (user_id, token, expires_at) VALUES (?, ?, ?)",
    [user.id, verifyToken, new Date(Date.now() + 86_400_000)]
  );
  await transporter.sendMail({
    from: "noreply@example.com",
    to: user.email,
    subject: "Welcome! Please verify your email",
    html: `<a href="/verify?token=${verifyToken}">Verify your account</a>`,
  });

  // ✅ 높은 수준: 환영 이메일 발송
  await sendWelcomeEmail(user);
}
```

You're following the user registration flow, then suddenly drop down into hash buffers, SQL, and email templates, then climb back up to `sendWelcomeEmail`. As the level goes up and down, so does the reader's mind.

Rewritten with consistent levels, it looks like this.

```typescript
// 추상화 수준이 일관된 함수
async function registerUser(name: string, email: string, password: string) {
  validateUserInput({ name, email, password });
  await ensureEmailNotDuplicated(email);

  const hashedPassword = await hashPassword(password);
  const user = await userRepository.save({ name, email, password: hashedPassword });

  await sendVerificationEmail(user);
  await sendWelcomeEmail(user);
}
```

Now every line speaks from the same height. Each function takes care of the hashing algorithm or how email is sent, and someone reading this function only needs to follow the registration flow. What Kent Beck called Composed Method in Smalltalk Best Practice Patterns is the same idea.

**A function should speak at only one level of abstraction.** Keeping just this rule makes code noticeably easier to read.

## Extracting commonalities vs. assembling parts

People often say "extract the commonalities of concrete things to build an abstraction." It isn't a wrong method, but if you rely only on it, you easily end up with a design locked into today's requirements.

Take toast notifications as an example. The first request is "When saving finishes, show a short message at the bottom." Extract the commonalities from today's request and you get this.

```tsx
// 현재 요구사항의 공통 특성에서 출발한 설계
type ToastProps = {
  message: string;
  hasAction?: boolean;
  actionLabel?: string;
  onAction?: () => void;
};

const Toast = ({ message, hasAction, actionLabel, onAction }: ToastProps) => (
  <div className="toast">
    <span>{message}</span>
    {hasAction && <button onClick={onAction}>{actionLabel}</button>}
  </div>
);
```

It covers everything asked for now.

But a few days later the planner says "Put an icon on the left depending on success or warning." Now there's `hasIcon` and `iconName`. Soon comes "We also need a toast with an upload progress bar." Another one, `progress`, appears.

Repeat this a few times and `Toast` becomes a component with more than ten props, where you even have to memorize that this combination works and that one doesn't. Those rules usually aren't even left in a comment. Because it started from what the toast looks like today, "a toast looks like this," it fell apart with every change.

That's why I prefer the opposite direction. Instead of extracting commonalities, I think of small parts first and assemble them into something concrete.

```tsx
// 부품을 조립하는 설계
const Toast = ({ children }: PropsWithChildren) => (
  <div className="toast">{children}</div>
);

Toast.Icon = ({ name }: { name: "check" | "warn" | "info" }) => {
  /* ... */
};

Toast.Message = ({ children }: PropsWithChildren) => <span>{children}</span>;

Toast.Action = ({
  children,
  onClick,
}: PropsWithChildren<{ onClick: () => void }>) => (
  <button onClick={onClick}>{children}</button>
);

Toast.Progress = ({ value }: { value: number }) => {
  /* ... */
};

// 필요한 부품만 골라 조립한다
<Toast>
  <Toast.Message>저장되었습니다</Toast.Message>
</Toast>;

<Toast>
  <Toast.Icon name="check" />
  <Toast.Message>업로드 완료</Toast.Message>
  <Toast.Action onClick={undo}>실행 취소</Toast.Action>
</Toast>;

<Toast>
  <Toast.Progress value={0.4} />
  <Toast.Message>파일 전송 중...</Toast.Message>
</Toast>;
```

The part that rarely changes, "a toast is a shallow box that holds something," is now separate from the part that changes often, "what goes inside it." You can now add new parts or combine existing ones differently without touching the inside of `Toast`. You don't need to memorize which props combinations work, either. You put in what you want.

An experienced developer might say, why not design with inversion of control (IoC) from the start? That's right. But that kind of call only comes with a sense of which parts change often. If you don't have that sense yet, starting from "what parts make up this feature, and how do I assemble them?" makes it much easier to build a design that's easy to change.

Then by what criteria should parts be divided, and how should they look from the outside?

## Three conditions for good abstraction

### Names and types

A well-abstracted module should tell you what it does without opening its source. In Implementation Patterns, Kent Beck called this an "Intention-Revealing Name." The tools you can use here are names and types.

```typescript
// 도대체 뭘 하는 건지 알 수 없는 함수
function calculate(price: number, rate: number): number;

// 이름과 타입만으로 동작을 유추할 수 있는 함수
function calculateDiscountedPrice(originalPrice: number, discountRate: number): number;
```

Just from its name, `calculateDiscountedPrice` tells you it takes an original price and a discount rate and returns the discounted price. You don't need to know how it calculates inside. With `calculate`, you can't tell what it calculates, so in the end you have to open the source to use it. That defeats the point of abstracting.

The verb you pick for a name also shows the function's level of abstraction. But the verb alone doesn't settle the level; you have to look at the noun that comes with it too.

- **Low level**: verbs like `parse`, `encode`, `decode`, `serialize`, and `convert` that transform data directly or handle data structures
- **Mid level**: verbs like `get`, `save`, `load`, and `validate` that are technical operations but show some intent
- **High level**: verbs like `register`, `refund`, `confirm`, and `cancel` that are business words, so the steps inside don't show

```typescript
// 낮은 수준: 기술적 동작이 드러남
function parseJSON(text: string): object;
function encodeBase64(data: Uint8Array): string;

// 중간 수준: 의도가 드러나되 기술적 맥락이 남아있음
function getUserById(id: string): Promise<User>;
function validateEmail(email: string): boolean;

// 높은 수준: 비즈니스 의도만 드러남
function registerUser(form: RegistrationForm): Promise<User>;
function refundPayment(orderId: OrderId, amount: Money): Promise<Refund>;
```

Martin also said to use one word per concept. If you mix `fetch`, `retrieve`, and `get` for the same operation, readers get confused about whether the three are different operations.

Component names are the same. `Button` is a low-level UI part used everywhere, while `SubmitOrderButton` is a high-level name that reveals the business intent of submitting an order.

Jeff Atwood of [Coding Horror](https://blog.codinghorror.com/) once singled out the `Manager` suffix as a problem. With `UrlManager`, you can't tell whether it stores URLs, checks them, or builds them. It's better to show the role, like `UrlBuilder`, `UrlValidator`, or `UrlPool`. A vague name can be a sign that what the module is responsible for is itself vague.

### Freedom of input

When you design a module, you have to decide how much functionality to open up to the outside. This decision changes the experience of the people using it a lot.

```tsx
// 기능이 닫힌 컴포넌트
const Button = ({ children }: {children?: React.ReactNode}) => {
  return <button>{children}</button>;
};

// 기능이 완전히 열린 컴포넌트
const Button = (props: ComponentProps<"button">) => {
  return <button {...props} />;
};
```

The first button takes only `children`. You can't pass `onClick` or `disabled`, but the user has nothing to think about.

The second button takes every attribute of the `button` element. It's flexible, but the user has to figure out which of dozens of props to use. I describe this situation as "the component forces decisions onto the developer."

There's no single right answer; you decide based on who uses it and for what. For a design system's base button, limiting props to keep consistency is better; for a general-purpose utility component, opening it wide is better. Opening too much to someone who doesn't need to know the details only adds confusion, and closing too much for someone who has to use it in many situations blocks the places it could be used.

### Units of abstraction

Deciding how much to bundle into one module is another concern. A common mistake on the frontend is extracting too many custom hooks.

```tsx
// 이 훅은 단 하나의 컴포넌트에서만 사용된다
const useUserProfileData = () => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUser()
      .then(setUser)
      .finally(() => setLoading(false));
  }, []);

  return { user, loading };
};
```

If you pull logic used in only one component into a hook, the reader has to jump between two files to piece the context together. An abstraction meant to reduce context ended up increasing it.

On the other hand, putting too much into one hook is also a problem.

```tsx
// 관련 없는 관심사가 하나의 훅에 뒤섞여 있다
const useEverything = () => {
  const auth = useAuth();
  const theme = useTheme();
  const analytics = useAnalytics();
  const toast = useToast();

  return { auth, theme, analytics, toast };
};
```

Hooks like this are hard to test, and changing one thing can affect unrelated parts.

There's one criterion for finding the right unit. Does this split actually reduce the reader's context? If splitting scattered the context and made it harder to grasp, it isn't time for that abstraction yet.

## Premature abstraction

So when should you abstract? **My basic premise is not to rush abstraction.**

Without a clear signal, leaving the code as is beats abstracting it wrong and untangling it later. A wrong abstraction is usually made like this.

1. A similar pattern shows up in code A and code B.
2. You think "DRY principle, so I should extract a shared function!" and abstract it.
3. Code C uses the same function too, and you add one more parameter for slightly different behavior.
4. As code D and E use it as well, conditionals and parameters keep piling up.
5. Now this function is used everywhere, but it has become code nobody dares to touch.

```typescript
// 처음에는 단순했던 함수가...
const formatUserName = (user: User) => `${user.firstName} ${user.lastName}`;

// 요구사항이 추가될 때마다 매개변수가 늘어나고...
const formatUserName = (
  user: User,
  includeMiddleName?: boolean,
  format?: "full" | "short" | "initials",
  locale?: string,
  honorific?: boolean,
) => {
  if (format === "initials") {
    /* ... */
  }
  if (includeMiddleName && user.middleName) {
    /* ... */
  }
  if (honorific && locale === "ko") {
    /* ... */
  }
  // ...끝없는 분기
};
```

If it has come to this, going back is fastest. Inline the abstracted code back into each call site, and delete the code each call site doesn't need. Once it's clean, if a real commonality shows up, abstract it again then.

These are the signals that tell me it's time to abstract.

- **When consistency breaks**: the same logic is scattered, inline in some places and as a function in others
- **When internal structure leaks out**: the caller is handling, one by one, implementation details the outside doesn't need to know
- **When a module can't hide its own steps**: the module fails to hide its inner steps, so the caller has to follow those steps as they are

These signals are easy to notice. The hard part is not ignoring them. When you're chased by a deadline, it becomes "it works for now, let's clean it up later," and that later rarely comes.

The criteria also need to be the same within a team. If the same kind of logic is split into inline code here, a function there, and a custom hook somewhere else, a new reader can't tell whether the difference is intentional. Whether you abstract or not, the criteria should be consistent.

"The Law of Leaky Abstractions," which Joel Spolsky stated in 2002, is also worth remembering. It's the law that an abstraction tries to hide a complex implementation, but those details eventually leak out. You made it so people don't need to know, yet a moment comes when they actually have to know to use it properly.

TCP makes an unreliable network look like a reliable connection, but when the cable is cut, that promise breaks. React lets you write screen updates declaratively, but to optimize re-rendering you eventually have to know how it works inside. There's no perfect abstraction, so when you abstract, you have to think about whether users can cope when the abstraction breaks. Abstraction saves you working time, but it doesn't save you learning time.

## Internalizing it

I once talked about abstraction with a coworker, and something they said stuck with me. Noticing the signals for abstraction and splitting at the right time and at the right level is, in the end, a matter of feel.

The principles above definitely matter. But if, while writing code, you recall each principle and weigh "should I split this or not," it breaks your flow. It's like losing your timing in a match because you're thinking about your elbow angle while throwing a jab.

When you're writing code steadily, there are moments when resistance rises up. Feelings like "this logic doesn't seem like it belongs here" or "this component seems to know too much." That feeling is the signal for abstraction, and noticing and reacting to it naturally is what internalizing means.

This sense doesn't appear overnight. It comes from learning many patterns, reading lots of other people's code, and fumbling through it yourself. If later a coworker asks "why did you split this?" and you can answer naturally, "I split it because of such-and-such," you've internalized it.

## Wrapping up

In programming, abstraction hides complex things so they look simple, and lets the reader of the code focus only on the context they need. Here, once more, is what to remember for good abstraction.

- Don't abstract prematurely; split when you see a clear signal.
- A function speaks at only one level of abstraction.
- Reveal behavior through names and types so it can be used without opening the source.
- Set the freedom of input to fit the module's purpose and its users.
- Rather than adding on top of a wrong abstraction, untangle it and start over.
- Make many patterns second nature so all of this comes out without conscious effort.

The right level of abstraction depends on the business situation, team makeup, and nature of the project. But the fact that the purpose of abstraction is to make code that's easy for people to understand doesn't change.

I hope you'll ask, in your own code, "Is this abstraction really reducing context?" Even that one question may change, a little, the way you look at code.

:::ref
- [article] [Evan Moon, Abstract and Abstraction](https://evan-moon.github.io/2023/01/15/what-is-abstract/)
- [docs] [React, Reusing Logic with Custom Hooks](https://react.dev/learn/reusing-logic-with-custom-hooks)
:::
