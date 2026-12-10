---
emoji: 🧠
title: "状态管理"
seoTitle: "前端状态管理：7 类状态与 React 中的放置原则"
date: "2026-05-18"
updatedAt: '2026-12-10'
categories: 前端 状态管理 React 架构
description: '把前端状态分为局部、全局、服务端、表单、URL、外部存储和守卫七类，逐一说明每一类状态应该放在哪里、需要注意什么。最后把这些内容归纳为在创建一个状态之前应该先问自己的四个问题，帮助你在 React 项目中更清楚地判断状态该放在哪里。'
keywords: "前端状态管理, React 状态管理, TanStack Query, 服务端状态 客户端状态, URL 状态, 表单状态, State Colocation, 单一数据源"
locale: zh-CN
translationOf: '260518'
sourceHash: 884ee3e85e44c59a6fdf0fe5ca7c6213f376694073bccb7f65cec281fb029b63
---

这篇文章把前端状态分成七类，逐一整理每一类应该放在哪里、需要注意什么。文章不比较哪个库更好。最后会把内容归纳为创建一个状态之前要问的四个问题。

选这个主题的理由很简单。每当我问前端同事和其他岗位的同事“前端里最棘手的工作是什么？”，听到最多的回答都是“管理状态流”。

如今 AI 会替我们写代码，逐行看代码的时间变少了。所以我认为，我们更需要一双眼睛，能看出 AI 写的代码里状态被放错了地方。

## 什么是状态

状态是会影响界面、并且随时间变化的值。

[hoseung.me](https://blog.hoseung.me/2021-12-05-state-management) 的文章把状态描述为“所有可能影响 UI 的数据”。点赞数、购物车列表、弹窗是否打开、输入值、当前登录用户、选中的标签页、是否正在加载，这些都是状态。

React 官方文档把状态称为[“组件的记忆”](https://react.dev/learn/state-a-components-memory)。意思是，组件重新渲染后仍然记得这个值，值变化时会通知 React 重新渲染。同一个组件在页面上出现十次，状态也会分别生成十份。

所以不会变化的常量不是状态。构建时就确定的设计令牌不是状态，但用户可以开关的暗色模式是状态。

状态也不一定只存在于组件内部。Cookie、localStorage、URL 里的值也是状态，从服务器取回并保存着的数据同样是状态。

## 状态为什么棘手

状态之所以棘手，是因为众多状态在哪里产生、由谁修改、什么时候消失，我们无法一眼看清。

想想你现在负责的服务里的一个页面，组件有几十到几百个。有的组件拥有自己的状态，有的和兄弟组件共享状态，有的从父组件接收状态。有些状态刷新后也要保留，有些状态在关闭标签页后就该消失。

于是就产生了看不见的连锁反应。点击 A 会重新拉取 B 的数据，因此 C 被关闭，C 关闭时正在填写的表单内容也随之消失。如果这条连锁在代码里哪儿都没写，修 bug 时就只能在脑子里重新画一遍。

我认为，理清这条连锁的第一步，是知道状态是分种类的。

## 状态的七种类型

最先要分开的是服务端状态和客户端状态。

[Kent C. Dodds](https://kentcdodds.com/blog/application-state-management-with-react) 把状态分为两类：为了快速使用服务器信息而持有的部分（Server Cache），以及为了界面运行而只存在于界面上的部分（UI State）。[TanStack Query 文档](https://tanstack.com/query/latest/docs/framework/react/guides/does-this-replace-client-state)也把自己归为服务端状态库，把 Redux、MobX、Zustand 归为客户端状态库。

两者性质不同。

服务端状态是异步到来的，可能被其他用户修改，时间一长就会过时。客户端状态会立即变化，由我们自己控制，刷新后回到初始值。

如果用同一种工具处理这两者，什么时候丢弃缓存、什么时候在后台重新拉取这类代码，全都得自己写。

我在此基础上再细分，把状态看成七类。这七类的划分标准不止一个，所以一个状态可能同时属于两类。与其说这是一张完美的分类表，不如把它看作决定如何处理状态时要问的问题。

- **局部状态（Local State）**：只在一个组件或一棵较小的子树内使用的状态
- **全局状态（Global State）**：整个应用共同使用的状态
- **服务端状态（Server State）**：原始数据在服务器上，客户端只持有副本的状态
- **表单状态（Form State）**：只在用户输入期间存在的状态
- **URL 状态（URL State）**：位于地址栏中，可以分享，刷新后也会保留的状态
- **外部状态（External State）**：像 Cookie、localStorage、sessionStorage、IndexedDB 这样位于 React 之外的状态
- **状态守卫（State Guard）**：不是状态本身，而是根据状态来阻止或允许访问的逻辑

除此之外，还有需要用状态机处理的复杂流程和实时协作状态，但本文不涉及。

## 局部状态

局部状态只在一个组件内部使用，外部既没必要知道，也没有权利知道。比如弹窗是否打开、开关是否开启、正在输入的搜索词。

```tsx
function SearchBox() {
  const [query, setQuery] = useState("");
  return <input value={query} onChange={(e) => setQuery(e.target.value)} />;
}
```

局部状态的难点在于把它放在哪个组件里。

如果两个兄弟组件需要看到同一个值，就把状态提升到共同的父组件，再通过 props 传下去。到这一步大家都会很自然地做。

可是后来代码变了，只剩一个子组件在用这个状态时，人们很少会把状态再移回那个子组件。[Kent C. Dodds 的 State Colocation](https://kentcdodds.com/blog/state-colocation-will-make-your-react-app-faster) 一文指出的就是这个问题。

这样一来，父组件里会堆积与自己无关的状态，而每当这个状态变化，父组件下面的所有子组件都会重新渲染。

**所以，状态要尽量放在使用它的代码附近**。如果只有一个子组件使用某个状态，就把它移到那个子组件里。父组件也会因此变轻。

## 全局状态

全局状态是应用中任何地方都要能读取的状态。登录信息、主题、语言、通知都是候选。

创建一个全局状态，就相当于承诺应用里任何地方都可以用这个名字读取这个值。哪些组件依赖这个值，在代码里看不出来，所以整个应用会多出一条看不见的联系。因此在创建全局状态之前，我会再怀疑一次：真的需要整个应用都用到它吗？

## 服务端状态

服务端状态棘手的原因在于数据本身的性质。

如果把 API 返回的数据放进 `useState`，再用 boolean 自己管理加载和错误，就会在每个页面里反复写同样的代码。TanStack 的作者 Tanner Linsley 说，客户端状态是同步的、可预测的。相反，服务端状态是异步到来的，并且由多个组件共同使用，所以缓存、重新拉取和错误都必须谨慎处理。因此不要用同一种工具处理两者。

客户端持有的服务器数据，是某个时刻拍下的一张照片。时间一长，它就会和服务器上的实际值不一致。请求也可能失败，所以还会额外附带等待中、失败、成功之类的状态。

最重要的是，无法保证响应按照请求发出的顺序返回。在搜索框里快速输入“react”，r、re、rea、reac、react 的请求会依次发出。但如果“react”的响应先到，“rea”的响应后到，界面上留下的就是“rea”的结果。要防止这个问题，每次都得写代码去取消上一个请求，或者给每个请求编号。

## 表单状态

表单状态在输入期间变化非常频繁，提交之后通常就会消失。它不和别处共享，大多数情况下也没有需要保存的地方。

问题在于它变化频繁。如果每按一次键就重新渲染界面，在大型表单里会明显感觉到输入变慢。而且表单里不只有值。校验、是否修改过、是否正在提交、错误信息、进行到第几步，全都一起放在一个表单里。

如果是分成好几步的支付表单，用户会期望中途刷新后已完成的步骤还在。只放在 `useState` 里，一刷新就全没了。所以只需在标签页内保留的值放进 sessionStorage，需要分享的步骤放进 URL。表单状态就是这样，根据需要保留多久，和外部状态或 URL 状态一起使用。

## URL 状态

设想在搜索页面上选择分类、排序方式和页码。如果把这些值放在 `useState` 里，会出现三个问题。

- 刷新后筛选条件回到初始状态
- 把地址发给朋友，朋友看到的是没有筛选条件的页面
- 点击后退也回不到之前的筛选条件

**这类值要放进 URL**。刷新、分享、后退，URL 都能处理，不需要另外写代码。

```
/products?category=shoes&sort=price-desc&page=2
```

这一行地址就包含了“鞋类分类、按价格从高到低排序的第 2 页”的全部信息。

不过 URL 是谁都看得到的地方。密码、认证令牌这类不能让别人看到的值不要放进去。

如果把每输入一次就变化的搜索词直接放进 URL，浏览记录会按字符数一条条堆积。这时可以等输入停下后再写入，或者不用会新增一条记录的 `push`，而改用替换当前记录的 `replace`。

URL 里的值永远是字符串。要放数字或数组，就需要先转成字符串再转回来的代码；韩文或 `&` 这样的字符还必须[按照规定的规则改写](https://developer.mozilla.org/en-US/docs/Web/API/URLSearchParams)。每次都手写这些代码，很容易出 bug。

```tsx
const params = new URLSearchParams(location.search);
const page = Number(params.get("page") ?? "1");
params.set("page", String(page + 1));
navigate(`?${params.toString()}`);

const [page, setPage] = useQueryState("page", parseAsInteger.withDefault(1));
```

上面四行是手写的代码，最后一行是使用 [nuqs](https://nuqs.dev/) 的代码。在 nuqs 里，`parseAsInteger` 这样的解析器负责字符串转换和类型。它可以在 Next.js、React Router、TanStack Router、Remix 等大多数环境中使用。

URL 还有长度限制。服务器、浏览器、生成分享预览的服务各自接受的长度都不同，有些地方截断得比想象中还短。所以 URL 里只放需要分享的核心筛选条件，其余交给 sessionStorage 或服务器。

## 外部状态

外部状态是像 Cookie、localStorage、sessionStorage、IndexedDB 这样位于 React 之外的状态。即使 React 把组件移除后重新渲染，这些值也会原样保留。

用哪种存储，要看它需要保留多久、有多大、是否需要立即读取、是否需要安全性。

- **认证令牌**：[OWASP](https://owasp.org/www-community/HttpOnly) 首先推荐 JavaScript 无法读取的 HttpOnly、Secure Cookie。localStorage 可以被 JavaScript 读取，一旦混入恶意脚本，令牌就会被原样拿走
- **需要长期保留且不敏感的值**：放进 localStorage
- **关闭标签页后消失也无妨的值**：放进 sessionStorage
- **离线缓存、大型数据、文件**：放进 IndexedDB

Cookie、localStorage 和 sessionStorage 只能保存字符串。要存对象，就得先用 `JSON.stringify` 转换，再用 `JSON.parse` 转回来，而这个过程中值会发生变化或丢失。

```ts
JSON.stringify({ when: new Date() });
// → { "when": "2026-05-19T..." } — Date becomes a string

JSON.stringify({ map: new Map([["a", 1]]) });
// → { "map": {} } — Map is lost entirely

JSON.stringify({ value: undefined });
// → "{}" — the undefined field is omitted
```

`Date` 会变成字符串，`Map`、`Set`、`undefined` 会消失。`BigInt` 则直接报错。所以往外部存储里放对象时，要清楚哪些值会被破坏，必要时加一层转换代码。

更大的问题是，React 不知道外部状态发生了变化。往 localStorage 写入值，组件并不会重新渲染。解决这个问题通常有三种方法。

- **自定义 Hook**：用 `useLocalStorage` 这样的 Hook 包一层，让它和 React 状态保持一致。它很轻量，但多个标签页、服务端渲染这类情况都得自己处理
- **`useSyncExternalStore`**：React 18 引入的 Hook，读取 React 之外的值时，可以防止界面上只有一部分显示旧值的问题
- **库提供的功能**：像 Zustand 的 `persist`、Jotai 的 `atomWithStorage` 这样，状态库默认提供与存储的对接

**一旦把外部状态引入 React，让两者保持一致的责任就落到了我们身上**。其他标签页可能修改这个值，服务器可能修改 Cookie，用户也可能在开发者工具里直接改 localStorage。大 bug 常常就出在这些情况里。

## 状态守卫

状态守卫是根据状态来阻止或允许页面跳转或某个操作的逻辑。最常见的例子是阻止未登录用户的认证守卫。

```tsx
function ProtectedRoute({ children }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) return <Spinner />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
}
```

此外还有只放行特定角色的权限守卫、区分进入路径的流程守卫，以及要求完成前一步才开放下一步的校验守卫。

守卫很容易集中到一个地方。一个组件里塞进了“没登录就去登录页，没权限就去 403，购物车为空就去商品页，被封禁的用户就去提示页”。一旦变得这么大，就很难找出到底是哪个条件拦住了。

**所以，一个守卫只检查一件事，多个守卫用嵌套包裹的方式组合**。像下面这样写。

```tsx
<AuthGuard>
  <RoleGuard role="admin">
    <FlowGuard require={["cartHasItems"]}>
      <CheckoutPage />
    </FlowGuard>
  </RoleGuard>
</AuthGuard>
```

这样一来，添加新守卫时就不用修改已有的守卫。

写守卫时，比起怎么拦，更该多想想拦下之后要把用户送到哪里。只拦不送，用户就会看到白屏或永远结束不了的加载。

最常见的 bug 是检查完成之前，受保护的页面短暂地露了出来。确认登录大多要询问服务器，需要时间，这段时间里 `isAuthenticated` 会暂时是 `false`。如果不单独处理加载中的情况，受保护的页面就会在这个空档露出来，或者已登录的用户被错误地送到登录页。

```tsx
// Ignores loading and handles only missing data => incorrect
if (!user) return <Navigate to="/login" />;

// Treat loading as a first-class state (early return) => correct
if (isLoading) return <Spinner />;
if (!user) return <Navigate to="/login" replace />;
return children;
```

权限守卫通常使用两种方式。

- **RBAC**：按角色授予权限。简单，但角色拆得越细，角色数量就增长得越多
- **ABAC**：像“是作者、同一团队或 admin 就允许”这样组合属性来决定权限。表达很自由，但实现和修改都很难

我推荐像 [TanStack Router 的 RBAC 指南](https://tanstack.com/router/v1/docs/framework/react/how-to/setup-rbac)那样，在路由层面进入页面之前检查权限。不要把权限检查散落在代码各处，而是把它保存为角色和权限列表这样的数据，这样即使策略变化，也只需要修改数据。

## 结语

状态管理之所以难，是因为我们常常忘记状态有不同种类，而每一种都需要不同的工具和不同的思考方式。

局部状态放在使用它的地方附近，全局状态要再怀疑一次是否真的必须是全局的。服务端状态当作服务器数据的副本来处理，表单放在与它需要保留多久相匹配的地方。需要分享的值放进 URL，并记住让外部存储保持一致是我们的责任。守卫要一个个拆小再组合。

把这些归纳成四个问题，就是这样。

- 这份数据的原始来源在哪里？
- 这个值能计算出来吗，真的需要存储吗？
- 这些状态的组合中，有没有不可能出现的组合？
- 这个状态真的应该放在这里吗？

让 AI “在这里再加一个 `useState`”很容易。但这一行会给应用里看不见的连锁反应增加什么，只有读代码的人才知道。下次写下一行 `useState` 之前，希望你能先停一下，问问自己：“这是哪一种状态？”

:::ref
- [docs] [React, Choosing the State Structure](https://react.dev/learn/choosing-the-state-structure)
- [docs] [React, You Probably Don't Need Derived State](https://legacy.reactjs.org/blog/2018/06/07/you-probably-dont-need-derived-state.html)
- [docs] [XState](https://xstate.js.org/)
:::
