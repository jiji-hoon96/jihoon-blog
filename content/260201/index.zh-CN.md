---
emoji: 🧩
title: "抽象"
seoTitle: "前端抽象: 编写好代码的设计原则"
date: "2026-02-01"
updatedAt: "2026-12-10"
categories: 前端 设计 抽象
description: "抽象就是减少阅读代码的人需要知道的上下文。本文用 React 示例梳理如何统一抽象层级、起能揭示意图的名字、按组装部件的思路设计组件，并讨论如何避免过早抽象，以及判断什么时候该拆分的信号，帮助你判断一次拆分是否真的减少了上下文。"
keywords: "前端抽象, React 组件抽象, Clean Code 抽象, 抽象层级, 抽象层次, 编写好代码的方法, 揭示意图的命名, 组合方法模式, 抽象泄漏定律, 组件设计, 自定义 hook 设计, 前端架构, Kent Beck, Robert C. Martin"
locale: zh-CN
translationOf: '260201'
sourceHash: 3e94e6d197909e73c10664e002f6ca04e38805fcf423454921870a0db57c5558
---

本文梳理编程中的抽象是什么，以及如何识别好的抽象。笔者的结论是这样的：抽象就是减少阅读代码的人需要知道的上下文。如果拆分之后上下文没有减少，那就还不到拆分的时候。

笔者做前端开发时，无数次纠结过“这段逻辑要拆到什么程度？”“这个组件该按什么单位拆分？”。一开始我以为抽象就是把共同的部分提取出来。重复的代码写成函数，相似的组件合成一个。可是这样写出来的代码随着时间推移变成了谁也不敢碰的怪物，这种事经历了几次之后，我开始重新思考抽象。

## 抽象与抽象化

这两个词看起来很像，但一个是状态，一个是行为。

抽象（Abstract）是具体细节被去掉、只剩核心的状态。TypeScript 里加了 `abstract` 的类或方法就是这样。实现还没有填上，只定好了形状。

抽象化（Abstraction）是从复杂的对象中只留下核心、去掉其余部分的过程。设计代码时做的就是这件事。把复杂的实现藏起来，只给使用者留下需要的接口。

日常生活中，“抽象”常被用来表示“模糊”。编程中的抽象正好相反。它保留那个上下文需要的信息，忘掉不需要的信息，从而准确地定下每个层级要做什么。

## 为什么需要抽象

需要抽象，是为了构建更复杂的东西。要处理的元素太多时，人记不住也处理不了全部。所以要把元素打包成一个简单的概念。

React 就是这样。为了画出一个组件，React 内部要生成 Virtual DOM、与上一次的结果比较、再修改真实 DOM。但像下面这样写代码的人，不了解这个过程也能做出界面。

```tsx
<UserProfile name="jihoon" />
```

打包工具也一样。以前亲手改 Webpack 配置是家常便饭，现在 Next.js 或 Vite 把这些配置藏了起来。省下的时间可以专注在业务逻辑和用户体验上。所以笔者认为，对前端开发者来说，抽象是一个尤其重要的概念。

把复杂的东西藏起来，让每个人只专注于自己的领域，正因如此，不用一个人理解所有东西也能构建大型软件。那么，抽象是越多越好吗？先看看抽象应该以什么为目标。

## 减少上下文

很多开发者把抽象理解为“提取共同的部分”。这不算错，但那只是做抽象的一种方法。

**笔者认为，抽象的目的是把阅读代码的人需要知道的上下文减少到合适的程度**。看一个例子。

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

这段代码想做的事只有一句话：“求已完成订单的总额”。可是读代码的人得同时在脑子里装下循环的开始和结束、按索引取出的元素、条件分支，以及外部变量怎样累加。

```typescript
const total = orders
  .filter((order) => order.status === "completed")
  .reduce((sum, order) => sum + order.amount, 0);
```

用 `filter` 和 `reduce` 的话，只要跟着“只挑出已完成的订单”和“把金额加起来”这两件事走就行。索引和累加变量从代码里消失了。

还可以再往前走一步。

```typescript
const total = sumCompletedOrders(orders);
```

现在读代码的人连遍历数组这件事都不需要知道。怎么计算被藏起来了，只剩下计算什么。

平时写的 React 代码，也是这种抽象一层层叠起来的。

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

如果 `emotion`、`date-fns`、`react` 的内部代码全都摊在这个文件里，就很难分清哪里是业务逻辑、哪里是库。正因为每个库都把自己的上下文藏了起来，读这个组件的人只要看到“显示今天的日期”就够了。

## 抽象层级

抽象层级（Level of Abstraction）低的代码，接近计算机执行的步骤。直接解析字符串，按索引遍历数组，直接修改 DOM。它是怎么运作的，一目了然。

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

抽象层级高的代码，用业务的语言来写。比如 `processPayment(order)`、`sendNotification(user, message)`。做什么是看得见的，怎么做是藏起来的。

Robert C. Martin 在《Clean Code》中把这一点总结为“每个函数一个抽象层级”的原则。因为一个函数里混着高层级和低层级时，读代码的人每读一行都得判断这是核心流程还是实现细节。下面这个函数就是这样。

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

顺着用户注册的流程往下读，突然就降到了哈希缓冲区、SQL 和邮件模板，然后又升回到 `sendWelcomeEmail`。层级上下起伏多少，读者的思路也跟着起伏多少。

统一层级重写后是这样的。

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

现在每一行都在同一个高度上说话。哈希算法和发送邮件的方式由各个函数负责，读这个函数的人只需要看注册流程。Kent Beck 在《Smalltalk Best Practice Patterns》中称为 Composed Method 的，也是同样的想法。

**一个函数应该只在一个抽象层级上说话**。光是守住这一条，代码就会明显变得好读。

## 提取共同点与组装部件

人们常说“提取具体事物的共同点来建立抽象”。这不是错误的方法，但只依赖这种方式，很容易做出被当前需求困住的设计。

以 toast 通知为例。最初的需求是“保存完成后，在下方显示一条简短的提示信息”。从当前需求中提取共同点，就是这样。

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

当前的需求全都解决了。

可是几天后，策划说“根据成功和警告，在左边加个图标”。于是多了 `hasIcon`、`iconName`。很快又来了“还需要带上传进度条的 toast”。又多了 `progress`。

这样重复几次，`Toast` 就变成了 props 超过十个、连哪种组合能用哪种不能用都要记住的组件。这些规则通常连注释都没留下。因为它是从“toast 就是这个样子”这一当前的样子出发的，所以每次变化都会崩塌。

所以笔者喜欢反过来。不去提取共同点，而是先想好小部件，再把部件组装成具体的东西。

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

“toast 是装东西的浅盒子”这个不太会变的部分，和“里面装什么”这个经常变的部分被分开了。现在不用碰 `Toast` 内部，就能加入新部件，或者用不同方式组合现有部件。也不用记住哪些 props 组合能用。想放什么就放什么。

经验丰富的开发者可能会说，一开始就用控制反转（IoC）来设计不就行了吗？说得对。只是这种判断，要有一种对哪里经常变化的直觉才做得出来。如果这种直觉还不够，从“这个功能由哪些部件组成，部件怎么组装”出发，要做出容易修改的设计会轻松得多。

那么，部件按什么标准来分，对外又该怎样呈现呢？

## 好的抽象的三个条件

### 名字与类型

抽象得好的模块，不打开源码也应该能知道它做什么。Kent Beck 在《Implementation Patterns》中把这称为“揭示意图的名字（Intention-Revealing Name）”。这时能用的工具就是名字和类型。

```typescript
// 도대체 뭘 하는 건지 알 수 없는 함수
function calculate(price: number, rate: number): number;

// 이름과 타입만으로 동작을 유추할 수 있는 함수
function calculateDiscountedPrice(originalPrice: number, discountRate: number): number;
```

`calculateDiscountedPrice` 光看名字就知道，它接收原价和折扣率，返回折后价格。里面怎么算的不需要知道。`calculate` 看不出算的是什么，最后还是得打开源码才能用。抽象的意义就没了。

名字里选用的动词，也体现了这个函数的抽象层级。不过光靠动词定不了层级，还要看跟它一起出现的名词。

- **低层级**: 像 `parse`、`encode`、`decode`、`serialize`、`convert` 这样直接转换数据或处理数据结构的动词
- **中层级**: 像 `get`、`save`、`load`、`validate` 这样虽是技术性动作、但能看出一定意图的动词
- **高层级**: 像 `register`、`refund`、`confirm`、`cancel` 这样属于业务语言、看不出内部步骤的动词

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

Martin 还说过，一个概念用一个词。如果同一个动作混用 `fetch`、`retrieve`、`get`，读者就会困惑这三个是不是不同的动作。

组件名也一样。`Button` 是到处都用的低层级 UI 部件，`SubmitOrderButton` 则是能看出“提交订单”这一业务意图的高层级名字。

[Coding Horror](https://blog.codinghorror.com/) 的 Jeff Atwood 曾经把 `Manager` 这个后缀列为问题。`UrlManager` 看不出是存放 URL、检查 URL 还是生成 URL。像 `UrlBuilder`、`UrlValidator`、`UrlPool` 这样表明角色会更好。名字模糊，可能说明这个模块负责的事情本身就是模糊的。

### 输入的自由度

设计模块时，要决定把功能向外部开放到什么程度。这个决定会大大改变使用者的体验。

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

第一个按钮只接收 `children`。`onClick` 和 `disabled` 都传不了，但使用者没什么可纠结的。

第二个按钮接收 `button` 元素的全部属性。很自由，但使用者得纠结几十个 prop 中该用哪个。笔者把这种情况称为“组件把纠结强加给了开发者”。

没有标准答案，要根据谁出于什么目的使用来决定。如果是设计系统的基础按钮，限制 props 来保持一致性更好；如果是通用的工具组件，开放得宽一些更好。对不需要了解细节的人开放太多，只会增加混乱；对要在多种场景使用的人限制太多，又会堵住用途。

### 抽象的单位

把多少东西打包成一个模块，也是值得琢磨的事。前端常见的错误是抽出太多自定义 hook。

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

把只在一个组件里用的逻辑抽成 hook，读代码的人就得在两个文件之间来回跳，拼凑上下文。本想减少上下文的抽象，反而增加了上下文。

反过来，一个 hook 里塞太多东西也是问题。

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

这样的 hook 很难测试，改一处就可能影响到不相干的部分。

划分合适单位的标准只有一个：这次拆分是否真的减少了读者的上下文？如果拆分的结果是上下文分散、反而更难把握，那就还不到做这个抽象的时候。

## 过早抽象

那么，什么时候该做抽象呢？**笔者的基本前提是不急于抽象**。

没有明确信号的话，让代码保持原样，比抽象错了以后再拆开要好。错误的抽象通常是这样产生的。

1. 在代码 A 和代码 B 中看到相似的模式。
2. 想着“这是 DRY 原则，得提取成公共函数！”，于是做了抽象。
3. 代码 C 也用同一个函数，为了稍有不同的行为又加了一个参数。
4. 代码 D、E 也用上之后，条件分支和参数不断增加。
5. 现在这个函数到处都在用，却成了谁都不敢碰的代码。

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

走到这一步的话，退回去是最快的。把抽象出来的代码重新展开到各个使用处，在每个使用处删掉不需要的代码。在干净的状态下如果看到了真正的共同点，那时再重新抽象。

笔者觉得该做抽象的信号是这些。

- **一致性被打破时**: 同一段逻辑有的地方是内联的，有的地方是函数，四处分散
- **内部结构泄漏出来时**: 调用方在逐一处理外部本不需要知道的实现细节
- **藏不住自身步骤时**: 模块藏不住内部的步骤，使用方只能照着这些步骤一步步走

这些信号很容易察觉。难的是不去忽视它们。被进度追着跑时，就会变成“先能跑就行，以后再整理”，而那个“以后”很少会来。

团队内部的标准也要一致。同一类逻辑如果有的地方是内联、有的地方是函数、有的地方是自定义 hook，新来读代码的人就会困惑这种差别是不是有意为之。无论做不做抽象，标准都应该一致。

Joel Spolsky 在 2002 年提出的“抽象泄漏定律（The Law of Leaky Abstractions）”也值得记住。这条定律说的是，抽象试图把复杂的实现藏起来，但这些细节最终会泄漏出来。本来做成了不需要知道，实际上却会有不知道就用不好的时候。

TCP 让不稳定的网络看起来像稳定的连接，但网线一断，这个承诺就破了。React 让你可以声明式地写界面更新，但要优化重新渲染，最终还是得了解它内部的运作。没有完美的抽象，所以做抽象时，还要考虑到这个抽象坏掉时使用者能不能应对。抽象能减少干活的时间，却不能连学习的时间也一起减少。

## 内化

笔者曾和同事聊过抽象，当时听到的一句话让我印象深刻：察觉抽象的信号，在合适的时候按合适的层级拆分，归根结底是直觉的领域。

前面说的那些原则当然重要。但在写代码的当下逐条回想原则、掂量“这个要不要拆”，反而会打断思路。就像比赛中出刺拳时还想着手肘的角度，就会错过时机一样。

一路写代码时，会有涌起抵触感的瞬间。“这段逻辑好像不该放在这里”“这个组件好像知道得太多了”这样的感觉。这种感觉就是抽象的信号，能自然地察觉并做出反应，就是内化。

这种直觉不是一朝一夕就能有的。要学习各种模式、多读别人的代码、自己亲手踩坑，才会慢慢形成。以后同事问“为什么要拆这个？”的时候，如果能自然地回答“因为这是 XX，所以拆了”，那就是内化了。

## 结语

编程中的抽象，是把复杂的东西藏起来、让它看起来简单，让读代码的人只专注于需要的上下文。为了好的抽象需要记住的东西，再写一遍就是这样。

- 不要仓促抽象，看到明确信号时再拆分。
- 一个函数只在一个抽象层级上说话。
- 用名字和类型体现行为，让人不打开源码也能使用。
- 根据模块的目的和使用者来决定输入的自由度。
- 与其在错误的抽象上继续叠加，不如拆开重新开始。
- 把各种模式练到身体里，让这一切不用刻意也能自然做到。

合适的抽象层级会随业务情况、团队构成和项目性质而变化。但抽象的目的是写出便于人理解的代码，这一点不会变。

希望你也在自己的代码里问一问：“这个抽象真的在减少上下文吗？”光是这一个问题，看代码的眼光也会有所不同。

:::ref
- [article] [Evan Moon, 抽象，以及抽象化](https://evan-moon.github.io/2023/01/15/what-is-abstract/)
- [docs] [React, Reusing Logic with Custom Hooks](https://react.dev/learn/reusing-logic-with-custom-hooks)
:::
