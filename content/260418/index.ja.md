---
emoji: 🧩
title: "ドメインモデル"
seoTitle: "フロントエンドのドメインモデル設計ガイド: DDD実践記"
date: "2026-04-18"
updatedAt: "2026-12-10"
categories: フロントエンド アーキテクチャ DDD
description: "税金計算のようなビジネスルールをフロントエンドのコードのどこに置くかを、総合所得税の例で整理する。ルールをコンポーネントの外の純粋関数に出し、貧血ドメインモデル、APIレスポンスのmapper、ViewModelの分離、Classと関数型の違い、分離を止める基準まで扱う。"
keywords: "フロントエンド ドメインモデル, ドメイン駆動設計, DDD フロントエンド, Frontend DDD, ドメインロジック分離, Anemic Domain Model, 貧血ドメインモデル, Clean Architecture フロントエンド, Martin Fowler, React 設計パターン, フロントエンドアーキテクチャ, ViewModel 分離, Bounded Context"
locale: ja
translationOf: '260418'
sourceHash: 62fb5844055f27f452fe9ba9c401e64993d057b0e7e705437f00b75b1c84c146
---

税金計算や申告状態の判定のようなルールがコンポーネントやフック、utilsに散らばっていると、ルールが一つ変わるたびに複数のファイルを探し回って直すことになる。この記事は、そうしたルールをフロントエンドのコードのどこに置くかを整理したものだ。

筆者の答えはこうだ。ルールはコンポーネントの外に出し、Reactと関係のない純粋関数として型の隣に置く。APIレスポンスは一か所でフロントエンドの型に変換し、画面に表示するための変換は別に切り出しておく。そして、この分離をどこで止めるかもあわせて扱う。

例はすべて総合所得税の計算で挙げる。筆者が関心を持っているドメインだ。

## フロントエンドのドメインロジック

まず用語を一つそろえておく。この記事で **ドメインモデル** は、ビジネスの概念とその概念のルールを一緒に持つコードを指す。APIレスポンスの型のように、データがどんな形でやり取りされるかだけを決めるデータモデルとは違う。四つのドメイン用語の違いは[ドメイン用語](/260413)に別途まとめておいた。

ビジネスルールはバックエンドが責任を持つべきだという意見がある。そのとおりだ。ルールの最終的な基準はバックエンドにあるべきだ。

ソフトウェア設計について書いている[Khalil Stemmler](https://khalilstemmler.com/about/)も、最初はビジネスロジックはフロントエンドに属さないと言っていた。それが後になって、バックエンドでやる設計のほぼすべてはフロントエンドでもできるし、やるべきだと立場を変えた。

筆者も変わった後の立場に同意する。フロントエンドにしかあるべきでないドメインロジックがあるからだ。

ユーザーが所得を入力するそばから予想還付額をすぐに表示する画面を考えてみよう。この計算がバックエンドにしかなければ、数字を一文字直すたびにAPIを呼ばなければならない。

レスポンスが来るまで画面は待ち、入力の速いユーザーならリクエストが無駄に増える。debounceをかけても、数百ミリ秒ずつ遅れて変わる画面は「すぐに表示する」とは言いにくい。**だから、すぐに結果を見せる必要がある計算はフロントエンドが自分でやるべきだ。**

### コンポーネントに混ざった税金計算

以下は、所得を入力すると予想税額を表示する画面だ。税金のルールと画面のコードが一つのコンポーネントに混ざっている。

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

「人的控除は1人あたり150万ウォン」「累進税率の区間」「3.3%の源泉徴収」は税法が定めたルールなのに、Reactコンポーネントの中にそのまま入っている。税法は毎年変わる。こうしたルールが複数のコンポーネントに散らばっていると、改正のたびに直す場所を探し回ることになる。

時間が経つと、どこまでが画面のコードでどこからが税金のルールなのか区別しにくくなる。条件分岐とカスタムフックが互いに絡み合う。

### 純粋関数への分離

解決策は、税金のルールをReactを知らない純粋関数に出すことだ。Alex Bespoyasovは、ドメインをReactからAngularに移しても変わらない部分だと説明している。税金計算はまさにそういう部分だ。

まず、税金に使う型と定数を一つのファイルに集める。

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

そして、所得、控除、課税標準、税額、還付額を計算する過程を`computeFullTax`という関数に移す。各段階はさらに小さな純粋関数に分ける。結果の型は`ReturnType<typeof computeFullTax>`で推論すれば、別に宣言しなくてよい。

コンポーネントはこの関数を呼ぶだけだ。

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

こう分ければ、税率が変わっても`domain/tax.ts`だけを直せばよい。コンポーネントは結果をどう見せるかだけを気にする。後でReact以外のフレームワークに移っても、`domain/tax.ts`はそのまま持っていける。例なので一つの関数にまとめたが、実際のプロジェクトでは所得、控除、税額の計算を目的別にさらに分けたほうがよい。

テストも楽になる。純粋関数には`render`も`screen.getByText`も要らず、入力を渡して結果を確かめれば終わりだ。「1,400万ウォン以下は税率6%」「課税標準が0ウォンなら税額も0ウォン」のようなケースを一行の`it`で書ける。税金サービスでは計算が間違えばユーザーのお金が間違うので、この点は特に重要だ。

## 貧血ドメインモデル

ルールを分離していると、型だけを移してルールは散らばったままにする失敗をしがちだ。Martin Fowlerはこの状態を **貧血ドメインモデル（Anemic Domain Model）** と呼ぶ。型はドメインの言葉でうまく定義したのに、その型を扱うルールは外のあちこちにある状態だ。

ドメインロジックには計算だけがあるわけではない。「この申告書は今修正できるか？」「提出できるか？」のような判定もドメインロジックだ。税金の申告書の型を例に挙げてみよう。型そのものはすっきりしている。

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

ところが、この型についての判定は別のファイルに散らばっている。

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

同じルールがutils、コンポーネント、フックの三か所に、それぞれ違う形である。修正できる条件が変われば三か所すべてを探して直さなければならず、一か所でも見落とせばその画面だけが間違った判定をする。Fowlerは、こうしたコードはオブジェクトのように見えても、実際には手続き型のコードと変わらないと批判した。

**解決策は前の節と同じだ。ルールを型の隣に置く。** 申告書の型とその判定ルールを一つのファイルに集めるとこうなる。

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

これで申告書のルールは`domain/filing.ts`という一つのファイルにある。どのコンポーネントからでも`canAmend(filing)`を呼べばよく、ルールが変わればこのファイルだけを直せばよい。型だけをドメインのフォルダに置いてルールをutilsに残しておくと、見た目は整理されたようでも依然として貧血の状態だ。

## APIレスポンスの変換層

バックエンドのAPIレスポンスの構造は、フロントエンドで使いたい形と違うことが多い。韓国国税庁のホームタックスと連携する税金サービスならなおさらだ。ホームタックスのデータは略語やコード値が多く、フロントエンドが使いやすい形では来ない可能性が高い。

だから、APIレスポンスをコンポーネントまでそのまま流さず、一度フロントエンドの型に変換してから使う。この変換をする関数をmapperと呼ぶ。純粋関数が一つあれば足りる。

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

ホームタックスのフィールド名が変わっても、mapperを一つ直せばよい。所得類型コードのように、コード値を意味のある値に読み替える必要があるフィールドは、mapperの中に小さな対応表を置いて変換すればよい。

## ユーティリティ関数とドメインロジック

ルールを分離していると、「これはただのユーティリティ関数では？」という疑問によく出会う。下の二つの関数を見てみよう。

```typescript
function formatCurrency(amount: number): string {
  return `${amount.toLocaleString()}원`;
}

function calculateTax(taxableBase: number): number {
  const bracket = TAX_BRACKETS.find((bracket) => taxableBase <= bracket.limit);
  return Math.floor(taxableBase * bracket.rate - bracket.progressiveDeduction);
}
```

`formatCurrency`は数字にカンマを打って「ウォン」を付ける。ユーザーにどう見せるかに関する表現ロジックだ。`calculateTax`は累進税率という税法のルールを持っている。画面がなくても同じように守られなければならないドメインロジックだ。

**筆者が実務で使う基準は「このロジックがなくなったら、ビジネスが壊れるのか、画面だけが壊れるのか？」だ。** ビジネスが壊れるならドメインロジック、画面だけが壊れるなら表現ロジックだ。ほとんどはこの質問一つで分けられる。

| 判断基準                         | ドメインロジック                 | ユーティリティ/表現ロジック      |
| -------------------------------- | -------------------------------- | -------------------------------- |
| なければ何が壊れる？             | 税金計算の誤り                   | 画面(UI)がおかしくなる           |
| フレームワークが変わったら？     | そのまま維持                     | 変わりうる                       |
| 企画書に明記されているか？       | 「課税標準 × 税率 - 累進控除」   | 「金額はカンマ区切り」           |
| バックエンドにも同じロジックが？ | ある、またはあるべき             | ない(フロントだけの関心事)       |

いちばん紛らわしいのは、ドメインロジックのように見える表現ロジックだ。下の二つの関数は`FilingStatus`を受け取るので、`domain/filing.ts`に入れておいた。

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

ところが、バッジの色が変わってもビジネスは壊れない。二つの関数はドメインの概念を受け取るだけで、やっていることは画面の表現だ。こうした関数を`domain/filing.ts`に入れ続けると、そのファイルはどんどん大きくなり、本当のルールと表現のコードが混ざる。

## ドメインモデルとViewModelの分離

そこで、表現のコードは同じフォルダの中の別のファイルに出す。筆者はこのファイルに`.viewModel.ts`という名前を付ける。ドメインのデータを画面に合わせて変換する場所だという意味が名前から分かるからだ。MVVMパターンのViewModelと同じ役割だ。

```
domains/
└── filing/
    ├── filing.ts              # 순수 도메인 모델 + 도메인 로직
    ├── filing.viewModel.ts    # ViewModel (표현 변환 계층)
    ├── filing.test.ts         # 도메인 로직 테스트
    └── filingMapper.ts        # API ↔ 도메인 변환
```

先ほど見た`getStatusBadgeColor`と`getStatusDisplayText`は`filing.viewModel.ts`に移す。申告類型を韓国語のラベルに変える`getFilingTypeLabel(type: FilingType): string`のような関数もここに集める。`filing.ts`はビジネスルールだけを、`filing.viewModel.ts`は画面の表現だけを担う。

**importは一方向だけにする。** `filing.viewModel.ts`は`filing.ts`を使うが、`filing.ts`は`filing.viewModel.ts`をimportしない。そうしてこそ、画面の表現を変えてもビジネスルールに影響がない。

二つのファイルを同じフォルダに置く理由は、一緒に変わるからだ。`FilingStatus`に`'rejected'`のような値が追加されたら、`filing.ts`と`filing.viewModel.ts`を両方直さなければならない。同じフォルダにあれば、直す範囲がひと目で分かる。

## 型を分ける境界

ルールをどこに置くかと同じくらい、型をどこで分けるかも重要だ。フロントエンドが扱うデータは、おおよそ四つの場所から来る。

- **サーバーデータ**: APIレスポンスで受け取ったもの
- **派生データ**: サーバーデータから計算したもの
- **UI状態**: 画面を制御するためのもの、ユーザーの操作
- **ユーザー入力**: フォームで入力中のもの

この四つを一つの型に混ぜると、ドメインモデルが画面の都合に振り回される。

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

この型では、フォームのステップ(`activeStep`)が変わるだけで申告書のオブジェクトが変わる。フォームのステップが進むのは申告書に起きたことではないのに、そうなる。

だから型を分ける。申告書の型には`id`、`status`、`determinedTax`のようなビジネスの概念だけを置き、画面の制御(`isExpanded`、`activeStep`)は`FilingFormViewState`に、入力中の値は`DeductionEditForm`に置く。

こう分けると、それぞれの型が変わる理由が一つずつだけ残る。申告書の型は税法が変わったとき、画面の状態は画面設計が変わったとき、フォームの状態は入力方式が変わったときだけ直す。

## 一緒に変わるデータとルール

ファイルを分けるときに筆者が使う質問は「Aが変わるとき、Bも必ず変わらなければならないか？」だ。そうなら同じファイルに置き、そうでなければ分ける。DDDでAggregateと呼ばれる概念から借りた原則だが、フロントエンドではこの原則だけを持ってくれば十分だ。

税金サービスでは、所得(`Income`)と経費率(`ExpenseRate`)はいつも一緒に変わる。所得類型が変われば経費率が変わり、総合所得金額の計算も変わる。だから二つは課税区間(`TaxBracket`)と一緒に`domain/tax.ts`に置く。

一方、申告書(`TaxFiling`)の状態ルールは税額計算とは別に変わる。申告書をいつ修正できるかが変わっても、税率の計算はそのままだ。だから`domain/filing.ts`に分ける。

## Classと関数型

ここまでは`interface`と純粋関数で書いてきた。Classで書けばデータとルールが一つのオブジェクトにまとまって、一緒にあることがもっとよく見えるのではないか。そのとおりだ。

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

Classで書くと主語がはっきりする。`filing.canAmend()`は「申告書は修正できるか」とすぐに読める。`jihoon.eat('감자탕')`と書けば「ジフンがカムジャタンを食べる」とすぐに読めるのと同じだ。

関数型で書くとこうなる。

```typescript
canAmend(filing);
eat("jihoon", "감자탕");
```

関数型ではデータが関数の外にあり、引数として入ってくる。だから`canAmend`が申告書に関する関数だと知るには、ファイルを開くか型を確かめなければならない。一つのファイルに`canAmend(filing)`、`canEdit(filing)`、`calculateTax(taxableBase)`が混ざっていると、どの関数がどのドメインのものかひと目では分かりにくい。

## Classを使うときの摩擦

では、Classを使うべきだろうか。筆者は状況によると考える。ただ、ReactとTypeScriptの環境では、Classが不便になる理由が二つある。

### シリアライズ

Classのインスタンスは、JSONに変えてから戻すとメソッドを失う。`useState`にClassのインスタンスを入れること自体は問題ない。状態を更新しても`filing`は依然として`TaxFilingModel`だ。

```typescript
const [filing, setFiling] = useState(
  new TaxFilingModel("F-001", "draft", 2025, "regular", 0),
);
```

問題は、ReduxやZustandの永続化機能のように、状態をJSONで保存してから復元するときだ。復元された値はメソッドのないただのオブジェクトなので、うっかり呼んだ`filing.canAmend()`がランタイムエラーを起こす。React Server ComponentからClient Componentにpropsを渡すときもシリアライズできる値しか渡せないので、Classのインスタンスはそもそも渡せない。

### 不変性

Reactは、状態が変わったかどうかを参照が変わったかどうかで判断する。Classのメソッドが`this.items.push(...)`のように内部を直接変えると、参照がそのままなので画面が再描画されない。

そのため、`addDeduction(item)`が`return new DeductionList([...this.items, item])`のように毎回新しいインスタンスを返すように書く必要がある。そうすると、Classを使う理由だった「オブジェクトが自分の状態を自分で変える」という利点がなくなり、関数型で書いたコードとあまり違いがなくなる。

## 関数型で凝集度を高める方法

関数型で書きながらも、`eat('jihoon', '감자탕')`のように主語がぼやける問題は減らせる。筆者が使ってみてよかった方法は三つある。

### モジュールの名前空間

一つのファイルを一つのドメインにし、importするときに名前を付ける。先ほど作った`domain/filing.ts`をそのまま使えばよい。

```typescript
import * as FilingModel from "../domain/filing";

FilingModel.canEdit(filing);
FilingModel.canAmend(filing);
FilingModel.canSubmit(filing);
```

`filing.canAmend()`ほどではないにせよ、`FilingModel.canAmend(filing)`は、この関数が申告書に関する関数だということをコードですぐに示す。

### 第一引数に主語

関数の第一引数を常に行動の主語にする。`canAmend(filing)`、`calculateTotalIncome(income)`のようにシグネチャをそろえると、`canAmend(filing)`は「filingについてcanAmendを問う」と読める。

### Factory関数

Classのように`filing.canAmend()`と書きたいときは、データと関数を一緒に持つオブジェクトを返す関数を作る。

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

こうすると、Classのように読めながら、ただのオブジェクトを使える。ただし関数が入っているので、このオブジェクトもJSONで保存することはできない。毎回関数を新しく作るコストはあるが、フロントエンドが扱うデータ量ではほとんど問題にならない。

## 分離を止める基準

Clean Architectureを読むと、レイヤーを三つか四つに分ける構造が出てくる。しかし、すべてのプロジェクトにその構造を適用すると、問題より構造のほうが大きくなる。

筆者が最低限守っていることは三つある。

- **ドメインの型**: APIレスポンスの型とは別にする。フロントエンドが使う概念を別のファイルに定義する
- **ビジネスルール**: コンポーネントの外に出す。`domain/`フォルダでなくてもよいので、Reactと関係のない純粋関数にする
- **レスポンスの変換**: 一か所でやる。mapper関数でもZodスキーマでも、そこだけを直せばよいようにする

プロジェクトが大きくなったら、さらに二つを考えてみてよい。

- **Bounded Context**: 税金のような大きなドメインを下位ドメインごとのフォルダに分けることだ。importのパスを見るだけで、どのドメインのコードか分かる。[Tossのフロントエンドチャプター](https://frontend-fundamentals.com/)も、一緒に変わるファイルは同じフォルダに置くよう勧めている
- **Use Case層**: 「所得の照会、経費率の適用、控除の計算、税額の計算、還付額の確定」のように複数のルールをつなぐ流れが複雑になったら、その流れを一つの関数にまとめる層を置く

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

税金というドメインの中で、税額計算(tax)、申告管理(filing)、控除項目(deduction)がそれぞれフォルダを持つ。税率が変わっても申告書の状態ルールはそのままで、控除項目が増えても申告書の提出フローはそのままだ。

## まとめ

フロントエンドにも、フロントエンドならではのドメインロジックがある。そのルールはコンポーネントではなく、型の隣の純粋関数に置く。APIレスポンスはmapperという一か所でフロントエンドの型に変換し、画面の表現はViewModelのファイルに切り出し、一緒に変わるものは一緒に置く。

ただし、すべてのプロジェクトにレイヤーをすべてそろえる必要はない。単純なCRUDアプリにレイヤー四つとFactoryパターンを持ち込むと、本末転倒になる。Classと関数型のどちらを使うかも、プロジェクトの複雑さとチームの状況によって変わる。

自分のプロジェクトで「ここでのドメインは何か、そしてこのコードはどこにあるべきか？」という問いを一度投げかけてみてほしい。

:::ref
- [article] [Eric Evans, Domain-Driven Design (Book)](https://www.amazon.com/Domain-Driven-Design-Tackling-Complexity-Software/dp/0321125215)
- [article] [Robert C. Martin, Clean Architecture](https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html)
- [article] [Khalil Stemmler, Does DDD Belong on the Frontend?](https://khalilstemmler.com/articles/typescript-domain-driven-design/ddd-frontend/)
- [article] [Alex Bespoyasov, Clean Architecture on Frontend](https://bespoyasov.me/blog/clean-architecture-on-frontend/)
- [article] [토스, E2E 자동화 여정](https://toss.tech/article/income-qa-e2e-automation)
:::
