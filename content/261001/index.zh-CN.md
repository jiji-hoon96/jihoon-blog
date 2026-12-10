---
emoji: 🧱
title: 'React 应用的分层'
seoTitle: 'React 应用分层：用 hook、domain object 和 Strategy 重构支付页面'
date: '2026-10-01'
updatedAt: '2026-12-10'
categories: 前端 React 架构
description: '跟着 Juntao Qiu 的文章，把一个支付页面依次拆成 hook、domain object、Strategy 和 fetch 函数。也整理了每一步的哪种不便成为下一步的理由，以及把示例仓库原样搬过来时会在哪里出问题。'
keywords: 'React 分层架构, React 架构设计, 自定义 hook 拆分, domain object, React 策略模式, Presentation Domain Data 分层, React 重构'
locale: zh-CN
translationOf: '261001'
sourceHash: f77f140726bfd34fc7eeb3724295879a4dba0c83973d1189014cde6d1ee48357
---

这篇文章记录了我把一个支付页面拆成几块的过程。这个页面里，一个 component 包办了 fetch、计算和画界面。拆分的顺序是 hook、只负责绘制的 component、domain object、Strategy、fetch 函数。每一步里出现的不便，都会成为进入下一步的理由。

先说结论：这个顺序值得照着走，但不必走到底。看看你现在遇到的不便属于哪一步，停在那里就行。另外，如果把示例代码原样照搬，会在创建 Strategy 对象的地方和 effect 里的 fetch 上出问题。

骨架是 Thoughtworks 的 Juntao Qiu 在 martinfowler.com 上写的 [Modularizing React Applications with Established UI Patterns](https://martinfowler.com/articles/modularizing-react-apps.html)。我用自己的话重新讲了一遍原文，文中的图都取自这篇原文。在此之上，我还补充了亲自运行作者的[示例仓库](https://github.com/abruzzi/payment-round-up-refactoring)得到的结果。

## React 是 view library

作者的出发点是：React 应用也只是普通的 JavaScript 应用。React 只是一个画界面的 library，计算和业务规则放在哪里，从一开始就不是它关心的事。

既然如此，就可以直接沿用从早年桌面程序时代就在用的做法：把代码分成界面(presentation)、业务规则(domain)、数据访问(data)三层。

不分层的话，同一个文件里，请求订单状态的那行后面跟着一行裁掉字符串空格的代码，再后面又是一行跳转到别的页面的代码。读的人得在层次完全不同的事情之间来回切换。

分层的理由有两个。界面比业务规则变得更频繁。而且把两者分开后，一次只需要想一件事。Martin Fowler 在 [PresentationDomainDataLayering](https://martinfowler.com/bliki/PresentationDomainDataLayering.html) 中也把第二个理由列为最大的好处。

## 应用成长的五个阶段

进入重构之前，作者先用五张图展示应用在成长过程中结构如何变化。推动进入下一阶段的，是当前阶段出现的不便。

五张图的配色都一样。浅绿是带 state 的 component，深绿是只负责绘制的 component，紫色是 hook，蓝色是 domain object，橙色是网络之类的外部连接。

一开始，一个 component 包办网络请求、state、计算和绘制。小应用这样就够了。等代码变长，读懂里面发生了什么开始要花时间时，就进入下一阶段。

![一个 component 包办网络请求、state、计算和绘制的结构](1.png?w=720)

界面变大后，按照界面的形状拆分 component。只负责绘制的 component 被拆了出来，但网络请求和数据转换仍然留在最上层的 component 里。

![只负责绘制的 component 被拆出，但上层 component 里仍留着网络请求和计算的结构](2.png?w=720)

接着把 state 抽到 custom hook 里。于是 hook 里留下了和 state 无关的计算。

![网络请求和计算移到了 hook 中，但在 hook 里混在一起的结构](3.png?w=720)

把这些计算抽到一个和 React 无关的对象里，就有了 domain object。数据格式转换、null 检查、默认值都放到这里。

![hook 里只剩 state，计算分到 Domain 对象，网络请求分到 Fetcher 的结构](4.png?w=720)

最后，把那些既不关心界面、也不关心数据从哪里来的对象单独归到一起，就成了 model layer。

![中间的横带是 model layer，component 和 hook 在上方，Fetcher 这样的外部连接在下方的结构](5.png?w=720)

下面用真实代码把这五个阶段走一遍。作者选的例子是一个在线订单的支付页面。

## 从一个支付页面出发

支付方式从服务器获取，每个国家不同。只要服务器返回至少一种，就在末尾加上现金支付并默认选中；一种都没有时，什么都不显示。

![订单详情下方有 apple、google、现金支付三个单选按钮，现金支付处于选中状态的页面](6.png?w=600)

最初的代码是教程里常见的样子。在 `useEffect` 里 fetch，把响应转换成界面用的格式，加上现金支付，再画出单选按钮列表。下面是我精简后的版本。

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

这个规模下没有问题。但要修改这个 component，得同时理解四件事：请求怎么发，服务器数据怎么转换成界面用的格式，一种支付方式怎么画，整个支付区域怎么画。代码一变大，读的人就得在这四件事之间不停来回。

## hook 与 pure component

第一个要抽出来的是 state 和 fetch。和绘制界面无关的代码超过 component 的一半时，就把它抽到 hook 里。`usePaymentMethods` 负责 fetch 和转换，component 只接收 hook 给的数组并绘制。

第二个是绘制列表的 JSX。看到只靠 props 就能画出来的一块时，就把它拆成 component。`PaymentMethods` 是只接收支付方式数组并绘制的 pure component，所以容易测试，也容易复用。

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

作者把这两步都称为 [Extract Function](https://refactoring.com/catalog/extractFunction.html)，也就是把一个函数拆成两个的重构。因为在 React 里 component 也是函数。并没有引入什么新概念。

不过还剩两处。界面里有"如果是现金就默认选中"的判断，hook 里有把响应转换成界面格式的代码。业务规则漏到了界面和 hook 里。

## 归入 domain object 的规则

第三步，关于同一份数据的判断如果散落在界面和 hook 里，就把它们收进一个 `PaymentMethod` class。就像本博客[领域模型](/260418)一文里讲的那样，把规则放在数据旁边。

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

现在界面上的单选按钮只需用 `defaultChecked={method.isDefaultMethod}` 去问对象。现金支付也是同一个 class 的实例，所以界面不必区分哪些是服务器给的、哪些是应用加的。

![Payment 调用 usePaymentMethods，hook 创建 PaymentMethod，PaymentMethods 只负责绘制的结构](7.png?w=720)

作者说这样做测试会变容易。容易到什么程度，看代码更快。下面是我写的测试，既不需要 React，也不需要渲染界面，更不需要模拟 fetch。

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

在最初的代码里，要验证同样的规则，得先渲染 component，拦截 fetch，再等单选按钮出现。把规则抽到对象里之后，一行函数调用就能验证。

这时的文件结构如下。新需求来了，代码该放在哪里已经定好了。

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

## 捐款功能与 useRoundUp

为了看看这个结构是不是真的撑得住，作者又加了一个功能：把订单金额向上取整，让用户捐出差额。19.80 美元的订单会询问是否捐 0.20 美元，同意的话按钮显示 20 美元。

![支付方式下方新增了 0.2 美元捐款复选框的支付页面](8.png?w=600)

作者故意一开始把是否同意和计算都放进支付 component 里。于是 component 又变重了。整理的顺序和前面一样：state 和计算放进 `useRoundUp` hook，拼文案放进 helper 函数，复选框放进 `DonationCheckbox` component。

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

`toPrecision(10)` 是用来去掉小数运算误差的代码。直接算 `20 - 19.8`，得到的不是 0.2，而是 `0.1999999999999993`。

作者把这样的 hook 看作界面背后的 state machine。界面上来了点击，就生成新的 state，新的 state 再让界面重新绘制。作者的立场是：即使只在一个地方用，它也能让 component 专注于绘制，所以值得抽出来。

整理完后，支付 component 变成了调用两个 hook、摆上两个子 component 和一个按钮的样子。功能多了一个，支付 component 做的事却没变。

![Payment 下方是 useRoundUp 和 usePaymentMethods 两个 hook，以及 PaymentMethods 和 DonationCheckbox 两个 component 的结构](9.png?w=720)

## 各国规则与 shotgun surgery

下一个需求是让每个国家的取整单位不同。日本按 100 日元，丹麦按 10 克朗。作者故意先展示看起来最省事的做法：把国家代码当作 prop 传进来，到处加分支。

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

同一个 `countryCode === "JP"` 判断进了 hook、helper、按钮三个地方。加上丹麦，三处都得再改一遍。像这样一个改动要同时修改多个文件的状态，叫作 shotgun surgery。

![代表各国规则的色条散落在多个 component、hook 和 domain object 中的图](10.png?w=720)

和前面几个阶段不同，这一阶段光看代码是看不出问题的。三个分支并不难读。只有数一数再加一个国家要改几处，问题才会显现。

## 归入 Strategy 的国家差异

作者把国家之间的差异本身做成对象。先建一个 interface 和每个国家各一个 class，用 class 取代分支。这对应重构目录里的 [Extract Class](https://refactoring.com/catalog/extractClass.html) 和 [Replace Conditional with Polymorphism](https://refactoring.com/catalog/replaceConditionalWithPolymorphism.html)。

```ts
interface PaymentStrategy {
  getRoundUpAmount(amount: number): number;
  getTip(amount: number): number;
}

class PaymentStrategyAU implements PaymentStrategy { /* 1달러 단위 */ }
class PaymentStrategyJP implements PaymentStrategy { /* 100엔 단위 */ }
```

做出来一看，各国不同的只有货币符号和取整计算两样。于是作者用 [Inline Class](https://refactoring.com/catalog/inlineClass.html) 把这些 class 合成一个，只把不同的部分通过构造函数传进来。JavaScript 里函数可以像值一样传递，所以取整计算用函数传进来就行。下面是我把结果精简后的写法。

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

现在 hook 和 component 都不知道国家的存在。它们接收这一个对象，只使用 `strategy.getRoundUpAmount(amount)` 和 `strategy.currencySign`。要加一个国家，多建一个对象就行，不用改任何文件。

![component 只看 PaymentStrategy 一个，三个国家的实现集中在它背后的结构](11.png?w=720)

先建 interface 又合回去的过程，可能看起来是多余的。我认为这是原文里最值得学的部分。给每个国家各建一个 class 之后，共同点和差异就显现了；看到差异缩小到只剩一个函数，就把 class 拿掉了。比起引入模式，判断什么时候把它拿掉更难。

## 把 fetch 移出 hook

最后，把 `usePaymentMethods` 里的 fetch 和转换抽成普通函数。hook 只能在 React 里用，加上错误处理或重试后很快就会变大。普通函数在哪里都能用。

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

这样一来，服务器响应结构变了，也只需改这一个函数。作者写道这个函数像 Anti-Corruption Layer 或 Gateway 那样工作，但我认为把外部系统访问包在一处的 [Gateway](https://martinfowler.com/articles/gateway-pattern.html) 更适合这个例子。因为服务器响应只有 `{ name }` 一个字段，几乎没有需要翻译另一个模型含义的地方。

最终结构是这样的：绘制在 component 里，state 在 hook 里，规则在 domain object 里，网络请求在函数里。

![Payment 和子 component、两个 hook、PaymentStrategy 和 PaymentMethod、Fetcher 各自放在各自格子里的最终结构](12.png?w=720)

作者列出了这样拆分的五个好处：容易找到出问题的地方，代码容易复用和组合，容易阅读，加功能不会动摇整体，可以只替换界面 layer。关于最后一点，作者自己补充说，在大多数项目里这是非常少见的事。

## 运行示例后看到的东西

把作者的示例仓库拉下来跑类型检查和测试，全部通过。但仔细看结构，原样照搬之前有三件事需要知道。两件已经存在于仓库代码里，一件在扩展结构时才会出现。

### 每次 render 都新建的 Strategy

支付 component 通过 prop 接收 Strategy，没传的话就用 `new` 创建默认值。而 `useRoundUp` 把计算放进 `useMemo`，让它只在这个 Strategy 变化时重新计算。

```tsx
export const Payment = ({
  amount,
  strategy = new PaymentStrategy("$", roundUpToNearestInteger),
}: { amount: number; strategy?: PaymentStrategy }) => {
  const { total, tip } = useRoundUp(amount, strategy); // 안에서 [agreeToDonate, amount, strategy]
  // ...
};
```

问题在于 JavaScript 的默认值[每次调用函数时都会重新创建](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/Default_parameters)。每次重绘界面都会生成新的 Strategy，所以 `useMemo` 每次都认为它变了并重新计算。传入同一个实例的话只计算一次。仓库里的 `App.tsx` 没有传 Strategy，所以应用实际上走的就是这条路径。

这个例子的计算只是几次加法，不会变慢。问题在于谁在哪里创建 Strategy 再传进去，文章和仓库都没有定下来。换作我，会在文件顶部把实例建成常量，再按国家代码取出来传进去。

```ts
const strategies = {
  AU: new CountryPayment("$", (n) => Math.floor(n + 1)),
  JP: new CountryPayment("¥", (n) => Math.floor(n / 100 + 1) * 100),
} as const;

<Payment amount={amount} strategy={strategies[countryCode]} />
```

### 没有 dependency 数组的 fetch

原文文章里的 `useEffect` 带着 `[]`，但仓库里的 `usePaymentMethods` 没有 dependency 数组。没有数组的 effect 每次渲染都会重新执行。

所以 fetch 停不下来。响应一到就改 state，state 变了就重绘界面，重绘了 effect 又去 fetch。`convertPaymentMethods` 每次都返回一个新数组，所以 React 认为 state 变了。

把 fetch 换成立即响应的假实现并统计调用次数，短时间内就被调用了一百多次。加上 `[]` 就只有一次。仓库的测试只检查文案有没有出现在界面上，所以抓不到这种反复。照着原文文章敲代码的人没事，只有原样拿仓库代码来用时才会中招。

### 把国家代码作为 prop 时出现的 race

原文的 fetch effect 也没有清理代码。现在只在一开始 fetch 一次，所以没问题。但一旦把 URL 里的 `countryCode=AU` 改成通过 prop 传入，问题就来了。

每次国家变化都会发出新请求，而晚到的上一个国家的响应可能覆盖新国家的响应。React 官方文档的 [Synchronizing with Effects](https://react.dev/learn/synchronizing-with-effects) 说，这种情况要用 `ignore` 标志丢弃之前的响应。我搬用这个结构时，会从一开始就这样写。

```ts
useEffect(() => {
  let ignore = false;
  fetchPaymentMethods(countryCode).then((methods) => {
    if (!ignore) setPaymentMethods(methods);
  });
  return () => { ignore = true; };
}, [countryCode]);
```

原文的取整计算 `Math.floor(amount + 1)` 在金额已经是整数时会再加 1，于是 20 美元变成 21 美元。要搬到真实服务里，得先确定这是不是有意为之。

## 这种结构什么时候用

作者自己也说，这样拆分不是固定规则。小而内聚的 component 放在一个文件里更好理解。Todo 应用或只有一个表单的应用，全部放在 component 里也没关系；他还说明，示例是为了多展示一些模式而故意做复杂的。

Fowler 在同一篇文章里也说，这种划分只用在小的单元上。应用变大后，顶层文件夹按业务领域划分，在每个领域内部再分层。如果把前面看到的 `components/`、`hooks/`、`models/` 文件夹原样搬成大型应用的顶层结构，就成了 Fowler 说要避免的样子。

Dan Abramov 也走过类似的路。2015 年他[写文章主张拆分](https://medium.com/@dan_abramov/smart-and-dumb-components-7ca2f9a7c7d0)带 state 的 component 和只负责绘制的 component，2019 年又在文章开头加了一句，说现在不再推荐这样做。因为 Hooks 不必强行拆分也能做到同样的事。

原文的 hook 抽取也接近这种方式。没有单独设一个带 state 的 component，而是由调用 hook 的 `Payment` 一并承担这个角色。

关于 fetch，React 官方文档又往前走了一步。[You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect) 说把 fetch 抽到 custom hook 里以后更容易迁移，但最先推荐的是 framework 自带的数据获取功能或 TanStack Query 这类工具。像原文那样把 fetch 抽成普通函数，就能把这个函数直接交给 TanStack Query，前面看到的 race 和反复调用都由 library 处理。键和函数怎么绑在一起，我在 [queryKey](/260104) 里另外讲过。

总结一下，原文的顺序，也就是 hook、pure component、domain object、Strategy、fetch 函数，值得照着走。因为每一步里该步的不便都会成为下一步的理由。但不必走到底。和界面无关的代码多，就走到 hook；同样的判断四处散落，就走到 domain object；一个改动要改多个文件，就走到 Strategy。

另外，用 Strategy 的话，先定好在哪里创建实例；把 fetch 放在 effect 里的话，先写清理代码和 dependency 数组。原文省略的这两点，正是实际搬用时最先坏掉的地方。希望你花点时间看看，自己的代码现在正处于第几步的不便之中。

:::ref
- [docs] [Microsoft Azure Architecture Center, Anti-corruption Layer pattern](https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer)
- [article] [Juntao Qiu, Headless Component](https://martinfowler.com/articles/headless-component.html)
- [article] [Juntao Qiu, Data Fetching Patterns in Single-Page Applications](https://martinfowler.com/articles/data-fetch-spa.html)
:::
