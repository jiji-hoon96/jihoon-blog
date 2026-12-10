---
emoji: 📅
title: 'Kalyx'
seoTitle: '防止 React DatePicker 因时区错一天的 headless 库 Kalyx 设计'
date: '2026-06-17'
updatedAt: '2026-12-10'
categories: 库 React DatePicker 开源
description: '做完 React headless DatePicker Kalyx 再回头检查，发现剩下的差别不在功能数量或体积，而在处理值的方式。本文整理了把日期固定为 UTC 时刻字符串、在所有时区下测试的过程，以及为此付出的代价，供遇到日期错一天问题的开发者参考。'
keywords: 'Kalyx, React DatePicker, headless DatePicker, React 日期 时区, ISO 8601 UTC, 日期 差一天, DST 夏令时 bug, fast-check 属性测试, react-day-picker 对比'
locale: zh-CN
translationOf: '260617'
sourceHash: c22e3c3015566cb6505c91cd75504bfbe174f94b2c603fc5dc49cc14bd06ec53
---

笔者做了一个 React 日期选择库 [Kalyx](https://github.com/jiji-hoon96/kalyx)。一开始主打的是"七种 picker 用一套 API，比竞品库的一个 calendar 还小"，可重新检查后发现，一半是错的，另一半算不上差异点。本文是对 2026 年 6 月所写回顾的重写。

剩下的差别在于处理值的方式。Kalyx 始终用一个 UTC 时刻字符串来传递日期，并且只让两个函数负责日历格子和实际时刻之间的相互转换。然后用测试确认这种转换在所有时区下都正确。本文整理的是这样决定的理由，以及守住它所花的代价。

Kalyx 是 headless 库。它只提供行为，不带样式，外观由使用方决定。

## 做它的理由

理由有两个。一是想把难用的日期库用得更简单，二是想学习这类库内部是怎么做出来的。

难用的第一点是用 prop 打开功能的方式。react-datepicker 用 `showTimeSelect` 打开时间选择，用 `showMonthYearPicker` 打开月份选择，用 `selectsRange` 打开范围选择。同一个组件会因 prop 组合不同而变成不同的东西，使用方只能看着 prop 名去推想现在是哪种组合。类型也随之变复杂：根据 `selectsRange` 的值，`onChange` 收到的值的形状会变。

笔者希望"输入框、popover、calendar"光看 JSX 结构就能读懂。

第二点是日期错一天的问题。react-datepicker 和 react-day-picker 传递的是 JavaScript 的 `Date`，而 `Date` 会按运行代码的电脑所在的时区来解释。在首尔选 4 月 15 日，得到的是 `new Date(2026, 3, 15)`，为了发给服务器用 `toISOString()` 转换后，就变成 `2026-04-14T15:00:00.000Z`。选的是 4 月 15 日，服务器看到的却是 14 日。

react-datepicker 的 ["Date Selected is One Day Off"](https://github.com/Hacker0x01/react-datepicker/issues/1018) 这个 issue 在 2017 年 9 月开启，直到 2025 年 12 月才关闭。

Ark UI 和 React Aria 为了避开这个问题，使用一个叫 `@internationalized/date` 的库的日期对象。语义是准确的，但在表单状态和服务器响应全是字符串的应用里，每次传递都要写转换代码。

日期选择看起来很小，里面却有日历计算、各语言的写法、时区与夏令时、键盘操作。笔者的目标是边做边学这些，做一个能说清值在哪里发生变化的库。

## 已有的选择

开始做的时候，笔者以为没有既是 headless、又备齐多种 picker 的库。重新调查后发现这个前提错了。Ark UI 和 React Aria 已经是这样的库。

[Ark UI](https://ark-ui.com/docs/components/date-picker) 用 `DatePicker.Root` 这种组装部件的 API，提供单选、多选、范围选择，以及按月、按年的选择。[React Aria](https://react-aria.adobe.com/DatePicker) 是 Adobe 以无障碍为中心做的实现。所以 Kalyx 的立足之地比最初想的要窄。

| 库 | headless | 值类型 | 时间输入 |
| --- | --- | --- | --- |
| react-day-picker | 否 | `Date` | 无 |
| react-datepicker | 否 | `Date` | `showTimeSelect` |
| MUI X | 否 | adapter 对象 | TimePicker |
| Ark UI | 是 | `@internationalized/date` | 另有 `DateInput` |
| React Aria | 是 | `@internationalized/date` | `TimeField` |
| Kalyx | 是 | ISO 8601 UTC 字符串 | 从列表中选的 TimePicker |

和 Ark UI、React Aria 相比，差别有两个。Kalyx 用可以原样放进 JSON 的 UTC 时刻字符串传递值，时间则让人从列表里选。另外两个用日期对象，时间让人在时和分的输入框里直接输入。

不过"值是字符串所以好"是个弱论点。`@internationalized/date` 的对象调用一次 `toString()` 也会变成字符串。Kalyx 真正不同的地方，在于那个字符串始终指向实际时刻、不会和日历格子混在一起的约定，以及守住这个约定的测试。这部分在下一节说明。

包体积也重新量了。README 徽章上写的约 19.5KB 只是 Kalyx 一个文件的大小，没有算上 Kalyx 引用的其他库。笔者却把这个数字和包含依赖的其他库的体积放在了一起。所以全部改用"在应用里加一行 import 后包体积增加多少"重新测量。

![用同一方法测得的包体积。依次为 Kalyx DatePicker 18.9KB、react-day-picker 20.0KB、Kalyx 全部 25.6KB、Ark UI 42.7KB、react-datepicker 45.4KB、React Aria 75.3KB、MUI X 113.1KB](1.png?w=720)

用同一方法测量，Kalyx 的一个 DatePicker（18.9KB）和 react-day-picker（20.0KB）差不多，七种全部（25.6KB）则比它大。七种 picker 比其他库的一个 calendar 还小，这个最初的说法是错的。体积不能成为选择 Kalyx 的理由。

## Kalyx 的值模型

Kalyx 的所有输入和输出都用 UTC 时刻字符串传递。在使用方看来是这样的。`value` 和 `onChange` 是字符串，`displayTimezone` 决定用哪个地区的日历来显示。

```tsx
<DatePicker value={iso} onChange={setIso} displayTimezone="America/New_York">
  <DatePicker.Input />
  <DatePicker.Popover>
    <DatePicker.Calendar />
  </DatePicker.Popover>
</DatePicker>
```

### 日历格子与实际时刻

Kalyx 内部流动着两种形状相同、含义不同的字符串。

一种是日历格子。1 月 15 日的格子写作 `2026-01-15T00:00:00.000Z`，但它没有时区，只是"1 月 15 日"这个格子的名字。本文把它叫作 **坐标**。

另一种是通过 `onChange` 送出去的值，即在那个地区那天 0 点所对应的实际时刻。本文把它叫作 **时点**。同一个 1 月 15 日，在纽约是 `2026-01-15T05:00:00.000Z`，在首尔是 `2026-01-14T15:00:00.000Z`。

![坐标 2026-01-15T00:00:00.000Z 变成纽约和首尔的时点，再变回坐标的示意图](2.png?w=720)

在两者之间转换的函数只有 `@kalyx/core` 里的两个：把坐标变成时点的 `civilMidnightFromUtcDay`，和把时点变回坐标的 `calendarDayFromInstant`。用户选中格子、要把值送出去时，把坐标变成时点；根据保存的值决定显示哪个月时，把时点变成坐标。选日期的代码和决定显示月份的代码，都要经过这两个之一。

这个约定由测试来守。无论什么日期、什么地区，把坐标变成时点再变回坐标，都必须得到原来的值。

```ts
// packages/core/src/__tests__/timezone.property.test.ts:86-94
it('round-trips every UTC calendar coordinate through civil midnight', () => {
  fc.assert(
    fc.property(utcCalendarCoordinate(), zone(), (coordinate, timeZone) => {
      const instant = civilMidnightFromUtcDay(coordinate, timeZone);
      expect(calendarDayFromInstant(instant, timeZone)).toBe(coordinate);
    }),
    RUNS,
  );
});
```

[fast-check](https://fast-check.dev/) 是一种随机生成输入、把同一检查跑很多遍的测试工具。这个测试随机生成 2020 年到 2045 年之间的日期，和加德满都（+5:45）、基里蒂马蒂（+14）这类棘手的 14 个地区组合，检查 300 次。紧接着的下一个测试，会对运行环境知道的所有时区做同样的检查。在笔者的电脑上是 418 个。

也有库没法自动修正的部分。用户传入 `"2026-01-15T00:00:00.000Z"` 时，光看字符串分不出它是坐标还是时点。如果把本来就是时点的首尔值 `2026-01-14T15:00:00.000Z` 误当成坐标再转换一次，就会变成 `2026-01-13T15:00:00.000Z`，而且每次重新渲染都会再错一天。

所以笔者放弃了自动修正，把它作为约定写进文档。使用方必须把 picker 送出的值原样传回来。这是推给使用方的代价，而且坐标和时点在类型上都是同一个 `string`，编译器也拦不住。

### 夏令时的处理

要把坐标变成时点，就得知道那个地区那天的 0 点在 UTC 是什么时候。在有夏令时的地区，这件事很棘手。夏令时开始那天，时钟会跳过一小时，出现不存在的时刻；结束那天，同一个时刻会出现两次。

Kalyx 不依赖其他库，只用浏览器自带的 `Intl.DateTimeFormat` 来解决这个问题。它在目标时刻的前一天和后一天，分别读取那个地区和 UTC 的时差。两个值相同，说明中间没有夏令时切换，答案直接就出来了。不同，说明中间夹着切换，就重新确认两个候选。

规则有两条。不存在的时刻，按跳过的量往后推。出现两次的时刻，选较早的那个。在纽约请求 2026 年 3 月 8 日 2 点 30 分会得到 3 点 30 分，请求 11 月 1 日 1 点 30 分会得到两次 1 点 30 分中的第一次。这些规则和 JavaScript 新的日期 API [Temporal 的默认规则](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal/ZonedDateTime)相同。

### 用字符串传递的 adapter

时区计算由 Kalyx 自己做，加天数、解析字符串这类其余工作交给 date-fns、dayjs、luxon 这样的日期库。连接两者的部分叫 adapter，Kalyx 的 adapter 把日期全部用 ISO 字符串传递。需要时区的计算，adapter 也会交回给 Kalyx，所以无论用哪个日期库，时区计算都出自同一份代码。

这种方式有代价。笔者在 2026 年 6 月放弃了 Temporal adapter。Temporal 的长处在于把"只有日期"（`PlainDate`）和"某个确切瞬间"（`Instant`）分成不同的类型。可是 adapter 用字符串传递时，这个区分就传不过来。

回头看，前面提到的"坐标和时点是同一个 `string`"的问题，正是 Temporal 用类型解决的问题。决定用字符串传递后，日期库变得容易替换，但用类型解决那个问题的路也被堵上了。

### 七种 picker 与三个 context

Kalyx 的 picker 有 DatePicker、RangePicker、TimePicker、DateTimePicker、MonthPicker、YearPicker、WeekPicker 七种，但并不是一个个分别做的。分发状态的 React context 只有日期、范围、时间三个。

MonthPicker 是给 DatePicker 传了"按月选"设置的结果，WeekPicker 是让 RangePicker 的日历按周来选。DateTimePicker 叠加使用日期和时间两个 context。

所以改一处，用到那个部件的 picker 全部跟着改好；一处有缺陷，也会扩散到全部。一个 DatePicker（18.9KB）和七种全部（25.6KB）相差不大，也是因为大部分是共用的。

## 守住约定的代价

1.0 之后的三个月，笔者比起新功能，更多时间花在确认这个约定上。这期间出现了三次普通示例测试会漏过的缺陷。

### 悉尼的夏令时开始日

第一个是随机测试找到的。"求那个地区一天的开始，结果必须是 0 点整"这个检查，在悉尼失败了。

悉尼在 2034 年 10 月 1 日 2 点开始夏令时。那天的 0 点还在夏令时之前，可当时的代码只读一次时差，偏偏读到的是夏令时开始之后的时差。于是它返回的不是 10 月 1 日 0 点，而是前一天的 23 点。这个情况已留作回归测试。

### 只在首尔通过的测试

第二个是在 2026 年 8 月 3 日的代码交叉审查中发现的。在日历里显示选中格子的代码做了两次转换。格子本来已经是坐标，却又转换了一次。选 1 月 15 日时是这样：

| 地区 | 存储值 | 显示为选中的格子 |
| --- | --- | --- |
| `Asia/Seoul` (+9) | `2026-01-14T15:00:00.000Z` | 15 日（正确） |
| `America/New_York` (-5) | `2026-01-15T05:00:00.000Z` | 16 日（错误） |

在首尔这种时钟比 UTC 快的地区，两次偏移相互抵消，碰巧是对的，而原有的测试只检查了首尔。同一次审查还发现了反方向的错误。在首尔把 1 月 1 日作为值传入，打开的却是 12 月的日历。

两个错误违反的是同一条规则：转换必须按方向用指定的函数只做一次。这件事之后，笔者把 core 的往返测试从几个代表地区扩大到运行环境知道的全部地区。React 一侧的组件测试目前仍使用 `America/New_York` 这样的代表地区。

### 伦敦的 1 点 30 分

第三个是在重写本文时，把夏令时处理扩大到其他地区检查时发现的。1.4.7 在伦敦夏令时结束的 2026 年 10 月 25 日，请求 1 点 30 分时，会选两次 1 点 30 分中较晚的那个。按规则应该选较早的那个。

把 418 个地区 2020～2045 年的夏令时切换和 Temporal 的实现逐一对照后发现，在同一时刻出现两次的 3,395 次切换中，有 1,908 次选了较晚的那个。时钟比 UTC 慢的纽约碰巧是对的。这次测试也偏向了一侧的地区。

在 [#226](https://github.com/jiji-hoon96/kalyx/pull/226) 中改成读取前一天和后一天的时差，作为 `@kalyx/core` 1.4.8 发布，并把同样的对照留作测试。前面对夏令时处理的说明，是修正之后的方式。

### 花在正确性上的 3KB

这些修正需要代码。Kalyx 给包体积设了上限，超过上限的 PR 会在 CI 中失败。2026 年 8 月全面修改时区处理时，笔者把这个上限从 17KB 一次性提到 20KB。截至 2026 年 9 月，剩下的余量是 221B，所以下一个功能要在别处减掉字节才能加进来。

体积曾是挂在 README 徽章上的卖点。即便如此，一个在纽约让日期错一天的 picker，再小也没法用。**如果必须在小和对之间选一个，就选对**。

## 和最初想法不同的结论

笔者想要的是把复杂的日期库用得简单。做下来才发现，组装式 API 和 headless 库早就有了。剩下的差别在更里面。Kalyx 把值固定为一个实际时刻，把日历格子和时刻之间的转换收窄到两个函数，并在所有时区下用测试确认这种转换。

作为学习，最大的收获是怎样说"它是对的"。最初那篇文章的包体积比较量的是不同的东西，在首尔通过的测试在纽约是错的。如果不一起写明检查了什么、在什么范围内检查，数字很容易变成炫耀。

也有局限。维护者只有笔者一人，只能在 React 19 上运行，`@kalyx/react` 在 2026 年 9 月 5 日到 11 日的 npm 下载量是 200 次。无法用类型区分坐标和时点的问题，只靠文档在挡。无障碍方面有键盘导航和自动无障碍检查，但还没有依据说它和 React Aria 一样经过验证。

所以，如果应用已经在用 MUI，先看 MUI X；如果经过验证的无障碍优先，先看 React Aria；如果只需要一个日历，先看 react-day-picker，这样更合适。如果你在值以 JSON 往来的表单里遇到过日期错一天的问题，那时希望你能看看 Kalyx。如果你知道更好的办法，欢迎通过 GitHub Issue 告诉我，不胜感激。

```bash
pnpm add @kalyx/react
```

在文档站的 [Playground](https://kalyx-docs-site.vercel.app/playground) 里，可以亲手切换七种 picker 以及语言、时区设置。

:::ref

- [docs] [Kalyx 官方文档站](https://kalyx-docs-site.vercel.app/)

- [docs] [MUI, Date and Time Pickers Timezone](https://mui.com/x/react-date-pickers/timezone/)

- [docs] [Floating UI 官方文档](https://floating-ui.com/)

:::
