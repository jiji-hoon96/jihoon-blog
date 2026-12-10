---
emoji: 🧩
title: "领域模型"
seoTitle: "前端领域模型设计指南: DDD 实践"
date: "2026-04-18"
updatedAt: "2026-12-10"
categories: 前端 架构 DDD
description: "以综合所得税为例，讨论税额计算这类业务规则该放在前端代码的哪里：把规则从组件中拿出来写成纯函数，并依次讲到贫血领域模型、API 响应的 mapper、ViewModel 分离、Class 与函数式的差异，以及拆分该在哪里停下。"
keywords: "前端领域模型, 领域驱动设计, DDD 前端, 前端 DDD, 领域逻辑分离, 贫血领域模型, Clean Architecture 前端, Martin Fowler, React 设计模式, 前端架构, ViewModel 分离, 限界上下文"
locale: zh-CN
translationOf: '260418'
sourceHash: 62fb5844055f27f452fe9ba9c401e64993d057b0e7e705437f00b75b1c84c146
---

如果税额计算、申报状态判断这类规则散落在组件、Hook 和 utils 里，每改一条规则，就得在好几个文件之间来回找着改。这篇文章整理的是：这些规则应该放在前端代码的哪里。

我的答案是这样的。把规则从组件中拿出来，写成和 React 无关的纯函数，放在类型旁边。API 响应在一个地方转换成前端类型，为了在界面上展示而做的转换另外拆开。另外也会谈到这种拆分该在哪里停下。

例子全部用综合所得税的计算。这是我比较关注的一个领域。

## 前端的领域逻辑

先统一一个术语。本文中的 **领域模型**，指的是把业务概念和这个概念的规则放在一起的代码。它和 API 响应类型那样只规定数据以什么形状传来传去的数据模型不同。四个领域术语的区别，我另外整理在[领域术语](/260413)里。

有人说业务规则应该由后端负责。这话没错。规则的最终标准应该在后端。

写软件设计文章的 [Khalil Stemmler](https://khalilstemmler.com/about/) 起初也说业务逻辑不属于前端。后来他改变了立场：后端做的设计，几乎所有都可以、也应该在前端做。

我也同意他改变后的立场。因为有些领域逻辑只应该存在于前端。

设想一个页面：用户一边输入收入，一边立刻显示预计退税额。如果这个计算只在后端，那么用户每改一个数字都得调用一次 API。

页面要等到响应回来，遇到输入快的用户，请求还会白白变多。即使加了 debounce，每次都晚几百毫秒才变化的页面，也很难说是"立刻显示"。**所以，需要立即显示结果的计算，应该由前端自己来做。**

### 混在组件里的税额计算

下面是一个输入收入后显示预计税额的页面。税务规则和页面代码混在同一个组件里。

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

"人均人身扣除 150 万韩元""累进税率区间""3.3% 预扣"都是税法规定的规则，却原样写在 React 组件里。税法每年都会变。这样的规则如果散落在多个组件中，每次修订都得到处找要改的地方。

时间一长，就很难分清哪里是页面代码、哪里开始是税务规则。条件语句和自定义 Hook 相互缠在一起。

### 拆成纯函数

解决办法是把税务规则拿出来，写成不知道 React 的纯函数。Alex Bespoyasov 把领域解释为即使从 React 换到 Angular 也不会变的部分。税额计算正是这样的部分。

先把税务用到的类型和常量集中到一个文件里。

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

然后把计算收入、扣除、应纳税所得额、税额、退税额的过程移到一个叫 `computeFullTax` 的函数里。每一步再拆成更小的纯函数。结果类型用 `ReturnType<typeof computeFullTax>` 推断，就不用另外声明。

组件只调用这个函数。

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

这样拆开后，税率变了只要改 `domain/tax.ts`。组件只关心怎么展示结果。以后即使换成 React 以外的框架，`domain/tax.ts` 也能原样带走。因为是示例，我把它合成了一个函数，但在实际项目里，把收入、扣除、税额的计算按用途再拆细会更好。

测试也变简单了。纯函数既不需要 `render` 也不需要 `screen.getByText`，传入输入、检查结果就结束了。"1,400 万韩元以下税率 6%""应纳税所得额为 0 时税额也为 0"这样的用例，各写成一行的 `it` 就行。在税务服务里这一点尤其重要，因为计算错了，用户的钱就错了。

## 贫血领域模型

拆分规则时，很容易犯一个错误：只把类型挪走，规则还照旧散落各处。Martin Fowler 把这种状态叫作 **贫血领域模型（Anemic Domain Model）**。类型用领域语言定义得很好，但处理这些类型的规则却散在外面各个地方。

领域逻辑不只有计算。"这份申报表现在能修改吗？""能提交吗？"这样的判断也是领域逻辑。拿税务申报表的类型举例。类型本身很干净。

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

但关于这个类型的判断却散落在别的文件里。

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

同一条规则以不同的形状存在于 utils、组件、Hook 三个地方。可修改的条件一变，三处都得找出来改，漏掉一处，就只有那个页面做出错误的判断。Fowler 批评说，这样的代码看起来像对象，实际上和过程式代码没有区别。

**解决办法和上一节一样：把规则放在类型旁边。** 把申报表类型和它的判断规则集中到一个文件里，就是这样。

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

现在申报表的规则都在 `domain/filing.ts` 这一个文件里。任何组件调用 `canAmend(filing)` 就行，规则变了也只要改这个文件。如果只把类型放进领域文件夹、规则还留在 utils 里，看起来像是整理好了，其实仍然是贫血的状态。

## API 响应转换层

后端 API 响应的结构，常常和前端想用的形状不一样。如果是对接韩国国税厅 Hometax 的税务服务，就更是如此。Hometax 的数据缩写和代码值很多，很可能不会以方便前端使用的形状传过来。

所以不把 API 响应原样一路传到组件，而是先转换成前端类型再用。做这个转换的函数叫作 mapper。一个纯函数就够了。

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

Hometax 的字段名变了，也只要改这一个 mapper。像所得类型代码这样需要把代码值翻译成有意义的值的字段，在 mapper 里放一张小对照表来转换就行。

## 工具函数与领域逻辑

拆分规则时，常会遇到"这不就是个工具函数吗？"这样的疑问。看下面两个函数。

```typescript
function formatCurrency(amount: number): string {
  return `${amount.toLocaleString()}원`;
}

function calculateTax(taxableBase: number): number {
  const bracket = TAX_BRACKETS.find((bracket) => taxableBase <= bracket.limit);
  return Math.floor(taxableBase * bracket.rate - bracket.progressiveDeduction);
}
```

`formatCurrency` 给数字加上逗号，再加上"韩元"。这是关于怎么展示给用户的表现逻辑。`calculateTax` 承载的是累进税率这条税法规则。这是即使没有页面也必须同样遵守的领域逻辑。

**我在工作中用的标准是"这段逻辑没了，坏的是业务，还是只有页面？"。** 业务坏了就是领域逻辑，只有页面坏了就是表现逻辑。大多数情况靠这一个问题就能分开。

| 判断标准                 | 领域逻辑                       | 工具/表现逻辑            |
| ------------------------ | ------------------------------ | ------------------------ |
| 没有它会坏掉什么？       | 税额计算出错                   | 页面（UI）变得奇怪       |
| 框架换了会怎样？         | 保持不变                       | 可能会变                 |
| 需求文档里写明了吗？     | "应纳税所得额 × 税率 - 速算扣除" | "金额用逗号分隔"         |
| 后端也有同样的逻辑吗？   | 有，或者应该有                 | 没有（只是前端的关注点） |

最容易混淆的，是看起来像领域逻辑的表现逻辑。下面两个函数因为接收 `FilingStatus`，被放进了 `domain/filing.ts`。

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

可是徽章颜色变了，业务并不会坏。这两个函数只是接收领域概念，做的事却是页面表现。这样的函数一直往 `domain/filing.ts` 里放，那个文件就会越来越大，真正的规则和表现代码也会混在一起。

## 领域模型与 ViewModel 的分离

所以把表现代码拆到同一个文件夹里的另一个文件。我给这个文件起名叫 `.viewModel.ts`。因为从名字就能看出，这是把领域数据转换成适合页面的地方。它和 MVVM 模式里的 ViewModel 是同一个角色。

```
domains/
└── filing/
    ├── filing.ts              # 순수 도메인 모델 + 도메인 로직
    ├── filing.viewModel.ts    # ViewModel (표현 변환 계층)
    ├── filing.test.ts         # 도메인 로직 테스트
    └── filingMapper.ts        # API ↔ 도메인 변환
```

前面看到的 `getStatusBadgeColor` 和 `getStatusDisplayText` 移到 `filing.viewModel.ts`。把申报类型转换成韩文标签的 `getFilingTypeLabel(type: FilingType): string` 这类函数也集中在这里。`filing.ts` 只负责业务规则，`filing.viewModel.ts` 只负责页面表现。

**import 只朝一个方向。** `filing.viewModel.ts` 会引用 `filing.ts`，但 `filing.ts` 不引用 `filing.viewModel.ts`。这样改页面表现时才不会影响业务规则。

两个文件放在同一个文件夹，是因为它们会一起变。`FilingStatus` 里加了 `'rejected'` 这样的值，`filing.ts` 和 `filing.viewModel.ts` 都得改。放在同一个文件夹里，要改的范围一目了然。

## 拆分类型的边界

类型在哪里拆开，和规则放在哪里同样重要。前端处理的数据大致来自四个地方。

- **服务器数据**：通过 API 响应拿到的
- **派生数据**：用服务器数据计算出来的
- **UI 状态**：用来控制页面的，用户的操作
- **用户输入**：正在表单里输入的

把这四种混进一个类型，领域模型就会被页面的需要牵着走。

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

在这个类型里，只是表单的步骤（`activeStep`）变了，申报表对象也会跟着变。尽管翻到下一个表单步骤，并不是申报表发生了什么事。

所以要把类型拆开。申报表类型里只放 `id`、`status`、`determinedTax` 这样的业务概念，页面控制（`isExpanded`、`activeStep`）放进 `FilingFormViewState`，正在输入的值放进 `DeductionEditForm`。

这样拆开后，每个类型变化的理由都只剩一个。申报表类型只在税法变了时改，页面状态只在页面设计变了时改，表单状态只在输入方式变了时改。

## 一起变化的数据和规则

拆文件时我用的问题是"A 变的时候，B 是不是也一定要变？"。是的话放在同一个文件，不是就拆开。这是从 DDD 里叫作 Aggregate 的概念借来的原则，在前端只拿这条原则来用就够了。

在税务服务里，收入（`Income`）和费用率（`ExpenseRate`）总是一起变。所得类型变了，费用率就会变，综合所得金额的计算也会不同。所以两者和课税区间（`TaxBracket`）一起放在 `domain/tax.ts`。

相反，申报表（`TaxFiling`）的状态规则和税额计算是分开变化的。申报表什么时候可以修改变了，税率计算也照旧。所以拆到 `domain/filing.ts`。

## Class 与函数式

到目前为止都是用 `interface` 和纯函数写的。如果用 Class 写，数据和规则绑在一个对象里，它们在一起这件事不是更明显吗？这话没错。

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

用 Class 写，主语很清楚。`filing.canAmend()` 直接读成"申报表能不能修改"。就像写成 `jihoon.eat('감자탕')`，直接就能读成"志勋吃土豆排骨汤"。

用函数式写是这样的。

```typescript
canAmend(filing);
eat("jihoon", "감자탕");
```

函数式里，数据在函数外面，作为参数传进来。所以要知道 `canAmend` 是关于申报表的函数，就得打开文件或者查看类型。一个文件里混着 `canAmend(filing)`、`canEdit(filing)`、`calculateTax(taxableBase)` 时，很难一眼看出哪个函数属于哪个领域。

## 使用 Class 时的摩擦

那么该用 Class 吗？我认为要看情况。不过在 React 和 TypeScript 环境里，Class 会变得别扭的原因有两个。

### 序列化

Class 实例转换成 JSON 再还原，就会丢掉方法。把 Class 实例放进 `useState` 本身没有问题。更新状态之后，`filing` 仍然是 `TaxFilingModel`。

```typescript
const [filing, setFiling] = useState(
  new TaxFilingModel("F-001", "draft", 2025, "regular", 0),
);
```

问题出在像 Redux 或 Zustand 的持久化功能那样，把状态存成 JSON 再还原的时候。还原后的值是没有方法的普通对象，随手调用的 `filing.canAmend()` 就会报运行时错误。从 React Server Component 向 Client Component 传 props 时，也只能传可序列化的值，所以 Class 实例根本传不过去。

### 不可变性

React 通过引用有没有变来判断状态有没有变。如果 Class 方法像 `this.items.push(...)` 这样直接修改内部，引用不变，页面就不会重新渲染。

所以得让 `addDeduction(item)` 像 `return new DeductionList([...this.items, item])` 这样，每次都返回新实例。这样一来，使用 Class 的理由，也就是"对象自己改变自己的状态"这个优点就没了，和用函数式写的代码差别不大。

## 在函数式中提高内聚的方法

即使用函数式写，也能减轻 `eat('jihoon', '감자탕')` 这种主语变模糊的问题。我试过、觉得不错的方法有三种。

### 模块命名空间

让一个文件对应一个领域，导入时给它起个名字。直接用前面写好的 `domain/filing.ts` 就行。

```typescript
import * as FilingModel from "../domain/filing";

FilingModel.canEdit(filing);
FilingModel.canAmend(filing);
FilingModel.canSubmit(filing);
```

虽然比不上 `filing.canAmend()`，但 `FilingModel.canAmend(filing)` 能在代码里直接表明这个函数是关于申报表的。

### 第一个参数放主语

始终把函数的第一个参数作为动作的主语。像 `canAmend(filing)`、`calculateTotalIncome(income)` 这样统一签名后，`canAmend(filing)` 就读成"对 filing 询问 canAmend"。

### Factory 函数

想像 Class 一样写成 `filing.canAmend()` 时，就写一个函数，返回同时包含数据和函数的对象。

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

这样既能读起来像 Class，又能用普通对象。不过因为里面有函数，这个对象同样不能存成 JSON。每次都要重新创建函数，有一定开销，但以前端处理的数据量来说，几乎不成问题。

## 停止拆分的标准

读 Clean Architecture 会看到把层拆成三四层的结构。但如果所有项目都套用这种结构，结构就会比问题还大。

我最低限度坚持的有三点。

- **领域类型**：和 API 响应类型分开放。把前端使用的概念定义在单独的文件里
- **业务规则**：从组件里拿出来。不一定要放在 `domain/` 文件夹，但要写成和 React 无关的纯函数
- **响应转换**：在一个地方做。不管是 mapper 函数还是 Zod schema，都要做到只改那里就行

项目变大后，还可以考虑两件事。

- **Bounded Context**：把税务这样的大领域按子领域拆成文件夹。只看 import 路径就知道是哪个领域的代码。[Toss 前端分会](https://frontend-fundamentals.com/)也提倡把一起变化的文件放在同一个文件夹
- **Use Case 层**：当"查询收入、套用费用率、计算扣除、计算税额、确定退税额"这样串起多条规则的流程变复杂时，加一层把这个流程合成一个函数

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

在税务这个领域里，税额计算（tax）、申报管理（filing）、扣除项目（deduction）各有各的文件夹。税率变了，申报表的状态规则照旧；扣除项目增加了，申报表的提交流程也照旧。

## 结语

前端也有前端自己的领域逻辑。这些规则不放在组件里，而是放在类型旁边的纯函数里。API 响应在 mapper 这一个地方转换成前端类型，页面表现拆到 ViewModel 文件里，一起变化的东西放在一起。

不过，并不是每个项目都需要把各层配齐。在简单的 CRUD 应用里引入四层和 Factory 模式，就是本末倒置。用 Class 还是函数式，也要看项目的复杂度和团队的情况。

希望你在自己的项目里，试着问一次："这里的领域是什么？这段代码又该放在哪里？"

:::ref
- [article] [Eric Evans，《领域驱动设计》（书籍）](https://www.amazon.com/Domain-Driven-Design-Tackling-Complexity-Software/dp/0321125215)
- [article] [Robert C. Martin，Clean Architecture](https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html)
- [article] [Khalil Stemmler，DDD 属于前端吗？](https://khalilstemmler.com/articles/typescript-domain-driven-design/ddd-frontend/)
- [article] [Alex Bespoyasov，前端 Clean Architecture](https://bespoyasov.me/blog/clean-architecture-on-frontend/)
- [article] [Toss，端到端自动化之旅](https://toss.tech/article/income-qa-e2e-automation)
:::
