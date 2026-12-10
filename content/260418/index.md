---
emoji: 🧩
title: "도메인 모델"
seoTitle: "프론트엔드 도메인 모델 설계 가이드: DDD 적용기"
date: "2026-04-18"
updatedAt: "2026-12-10"
categories: 프론트엔드 아키텍처 DDD
description: "세금 계산 같은 비즈니스 규칙을 프론트엔드 코드의 어디에 둘지 종합소득세 예시로 정리한다. 규칙을 컴포넌트 밖 순수 함수로 빼고, 빈약한 도메인 모델, API 응답 mapper, ViewModel 분리, Class와 함수형의 차이, 분리를 멈출 기준까지 다룬다."
keywords: "프론트엔드 도메인 모델, 도메인 주도 설계, DDD 프론트엔드, Frontend DDD, 도메인 로직 분리, Anemic Domain Model, 빈약한 도메인 모델, Clean Architecture 프론트엔드, Martin Fowler, React 설계 패턴, 프론트엔드 아키텍처, ViewModel 분리, Bounded Context"
---

세금 계산이나 신고 상태 판단 같은 규칙이 컴포넌트와 훅, utils 에 흩어져 있으면, 규칙 하나가 바뀔 때마다 여러 파일을 찾아다니며 고치게 된다. 이 글은 그런 규칙을 프론트엔드 코드의 어디에 둘지 정리한 글이다.

필자가 내린 답은 이렇다. 규칙은 컴포넌트 밖으로 빼서, React 와 상관없는 순수 함수로 타입 옆에 둔다. API 응답은 한 곳에서 프론트엔드 타입으로 바꾸고, 화면에 보여주기 위한 변환은 따로 떼어 둔다. 그리고 이 분리를 어디서 멈출지도 함께 다룬다.

예시는 모두 종합소득세 계산으로 든다. 필자가 관심을 두고 있는 도메인이다.

## 프론트엔드의 도메인 로직

먼저 용어 하나를 맞춰 둔다. 이 글에서 **도메인 모델**은 비즈니스 개념과 그 개념의 규칙을 함께 담은 코드를 말한다. API 응답 타입처럼 데이터가 어떤 모양으로 오가는지만 정하는 데이터 모델과는 다르다. 네 가지 도메인 용어의 차이는 [도메인 용어](/260413)에 따로 정리해 두었다.

비즈니스 규칙은 백엔드가 책임져야 한다는 말이 있다. 맞는 말이다. 규칙의 최종 기준은 백엔드에 있어야 한다.

소프트웨어 설계 글을 쓰는 [Khalil Stemmler](https://khalilstemmler.com/about/)도 처음에는 비즈니스 로직이 프론트엔드에 속하지 않는다고 했다. 그러다 나중에는 백엔드에서 하는 설계의 거의 모든 것을 프론트엔드에서도 할 수 있고 해야 한다고 입장을 바꿨다.

필자도 바뀐 입장에 동의한다. 프론트엔드에만 있어야 하는 도메인 로직이 있기 때문이다.

사용자가 소득을 입력하는 대로 예상 환급액을 바로 보여주는 화면을 생각해 보자. 이 계산이 백엔드에만 있으면 숫자 한 글자를 고칠 때마다 API 를 불러야 한다.

응답이 올 때까지 화면이 기다리고, 입력이 빠른 사용자라면 요청이 쓸데없이 많아진다. debounce 를 걸어도 수백 밀리초씩 늦게 바뀌는 화면은 "바로 보여준다"고 하기 어렵다. **그래서 즉시 결과를 보여줘야 하는 계산은 프론트엔드가 직접 해야 한다.**

### 컴포넌트에 섞인 세금 계산

아래는 소득을 입력하면 예상 세액을 보여주는 화면이다. 세금 규칙과 화면 코드가 한 컴포넌트에 섞여 있다.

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

"인적공제 1인당 150만원", "누진세율 구간", "3.3% 원천징수"는 세법이 정한 규칙인데 React 컴포넌트 안에 그대로 들어 있다. 세법은 매년 바뀐다. 이런 규칙이 여러 컴포넌트에 흩어져 있으면 개정될 때마다 고칠 곳을 찾아 헤매게 된다.

시간이 지나면 어디까지가 화면 코드이고 어디부터가 세금 규칙인지 구분하기 어려워진다. 조건문과 커스텀 훅이 서로 엉킨다.

### 순수 함수로 분리

해법은 세금 규칙을 React 를 모르는 순수 함수로 빼는 것이다. Alex Bespoyasov 는 도메인을 React 에서 Angular 로 옮겨도 바뀌지 않는 부분이라고 설명한다. 세금 계산이 딱 그런 부분이다.

먼저 세금에 쓰이는 타입과 상수를 한 파일에 모은다.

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

그리고 소득, 공제, 과세표준, 세액, 환급액을 계산하는 과정을 `computeFullTax` 라는 함수로 옮긴다. 각 단계는 다시 작은 순수 함수로 나눈다. 결과 타입은 `ReturnType<typeof computeFullTax>` 로 추론하면 따로 선언하지 않아도 된다.

컴포넌트는 이 함수를 부르기만 한다.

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

이렇게 나누면 세율이 바뀌어도 `domain/tax.ts` 만 고치면 된다. 컴포넌트는 결과를 어떻게 보여줄지만 신경 쓴다. 나중에 React 가 아닌 프레임워크로 옮기더라도 `domain/tax.ts` 는 그대로 가져갈 수 있다. 예시라서 한 함수로 묶었지만, 실제 프로젝트에서는 소득, 공제, 세액 계산을 목적별로 더 나누는 편이 낫다.

테스트도 쉬워진다. 순수 함수에는 `render` 도 `screen.getByText` 도 필요 없고, 입력을 넣고 결과를 확인하면 끝이다. "1,400만원 이하는 세율 6%", "과세표준이 0원이면 세액도 0원" 같은 케이스를 한 줄짜리 `it` 으로 쓸 수 있다. 세금 서비스에서는 계산이 틀리면 사용자의 돈이 틀리기 때문에 이 점이 특히 중요하다.

## 빈약한 도메인 모델

규칙을 분리하다 보면 타입만 옮기고 규칙은 그대로 흩어 두는 실수를 하기 쉽다. Martin Fowler 는 이런 상태를 **빈약한 도메인 모델(Anemic Domain Model)** 이라고 부른다. 타입은 도메인 언어로 잘 정의했는데, 그 타입을 다루는 규칙은 바깥 여기저기에 있는 상태다.

도메인 로직에는 계산만 있는 것이 아니다. "이 신고서를 지금 수정할 수 있나?", "제출할 수 있나?" 같은 판단도 도메인 로직이다. 세금 신고서 타입을 예로 들어 보자. 타입 자체는 깔끔하다.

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

그런데 이 타입에 대한 판단은 다른 파일들에 흩어져 있다.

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

같은 규칙이 utils, 컴포넌트, 훅 세 곳에 서로 다른 모양으로 있다. 수정 가능 조건이 바뀌면 세 곳을 다 찾아 고쳐야 하고, 한 곳을 빠뜨리면 그 화면만 틀린 판단을 한다. Fowler 는 이런 코드가 객체처럼 보여도 실제로는 절차적 코드와 다르지 않다고 비판했다.

**해법은 앞 절과 같다. 규칙을 타입 옆에 둔다.** 신고서 타입과 그 판단 규칙을 한 파일에 모으면 이렇게 된다.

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

이제 신고서 규칙은 `domain/filing.ts` 한 파일에 있다. 어느 컴포넌트에서든 `canAmend(filing)` 을 부르면 되고, 규칙이 바뀌면 이 파일만 고치면 된다. 타입만 도메인 폴더에 두고 규칙은 utils 에 남겨 두면 겉보기엔 정리된 것 같아도 여전히 빈약한 상태다.

## API 응답 변환 계층

백엔드 API 응답 구조는 프론트엔드에서 쓰고 싶은 모양과 다를 때가 많다. 국세청 홈택스와 연동하는 세금 서비스라면 더 그렇다. 홈택스 데이터는 약어와 코드값이 많아서 프론트엔드가 쓰기 좋은 모양으로 오지 않을 가능성이 크다.

그래서 API 응답을 컴포넌트까지 그대로 흘려보내지 않고, 한 번 프론트엔드 타입으로 바꾼 뒤 쓴다. 이 변환을 하는 함수를 mapper 라고 부른다. 순수 함수 하나면 된다.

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

홈택스의 필드 이름이 바뀌어도 mapper 하나만 고치면 된다. 소득유형코드처럼 코드값을 의미 있는 값으로 풀어야 하는 필드는 mapper 안에 작은 표를 두고 바꾸면 된다.

## 유틸 함수와 도메인 로직

규칙을 분리하다 보면 "이건 그냥 유틸 함수 아닌가?"라는 질문을 자주 만난다. 아래 두 함수를 보자.

```typescript
function formatCurrency(amount: number): string {
  return `${amount.toLocaleString()}원`;
}

function calculateTax(taxableBase: number): number {
  const bracket = TAX_BRACKETS.find((bracket) => taxableBase <= bracket.limit);
  return Math.floor(taxableBase * bracket.rate - bracket.progressiveDeduction);
}
```

`formatCurrency` 는 숫자에 콤마를 찍고 "원"을 붙인다. 사용자에게 어떻게 보여줄지에 관한 표현 로직이다. `calculateTax` 는 누진세율이라는 세법 규칙을 담고 있다. 화면이 없어도 똑같이 지켜져야 하는 도메인 로직이다.

**필자가 실무에서 쓰는 기준은 "이 로직이 사라지면 비즈니스가 깨지는가, 화면만 깨지는가?"다.** 비즈니스가 깨지면 도메인 로직이고, 화면만 깨지면 표현 로직이다. 대부분은 이 질문 하나로 가를 수 있다.

| 판단 기준               | 도메인 로직                  | 유틸/표현 로직           |
| ----------------------- | ---------------------------- | ------------------------ |
| 없으면 뭐가 깨지나?     | 세금 계산 오류               | 화면(UI)이 이상해짐      |
| 프레임워크가 바뀌면?    | 그대로 유지                  | 바뀔 수 있음             |
| 기획서에 명시되어 있나? | "과세표준 × 세율 - 누진공제" | "금액은 콤마 구분"       |
| 백엔드에도 같은 로직이? | 있거나 있어야 함             | 없음 (프론트만의 관심사) |

가장 헷갈리는 것은 도메인 로직처럼 생긴 표현 로직이다. 아래 두 함수는 `FilingStatus` 를 받기 때문에 `domain/filing.ts` 에 넣어 두었다.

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

그런데 배지 색이 바뀐다고 비즈니스가 깨지지는 않는다. 두 함수는 도메인 개념을 받을 뿐 하는 일은 화면 표현이다. 이런 함수를 `domain/filing.ts` 에 계속 넣으면 그 파일이 점점 커지고 진짜 규칙과 표현 코드가 섞인다.

## 도메인 모델과 ViewModel의 분리

그래서 표현 코드는 같은 폴더 안의 다른 파일로 뺀다. 필자는 이 파일에 `.viewModel.ts` 라는 이름을 붙인다. 도메인 데이터를 화면에 맞게 바꾸는 곳이라는 뜻이 이름에서 드러나기 때문이다. MVVM 패턴의 ViewModel 과 같은 역할이다.

```
domains/
└── filing/
    ├── filing.ts              # 순수 도메인 모델 + 도메인 로직
    ├── filing.viewModel.ts    # ViewModel (표현 변환 계층)
    ├── filing.test.ts         # 도메인 로직 테스트
    └── filingMapper.ts        # API ↔ 도메인 변환
```

앞에서 본 `getStatusBadgeColor` 와 `getStatusDisplayText` 는 `filing.viewModel.ts` 로 옮긴다. 신고 유형을 한국어 라벨로 바꾸는 `getFilingTypeLabel(type: FilingType): string` 같은 함수도 여기에 모은다. `filing.ts` 는 비즈니스 규칙만, `filing.viewModel.ts` 는 화면 표현만 맡는다.

**import 는 한쪽으로만 한다.** `filing.viewModel.ts` 는 `filing.ts` 를 가져다 쓰지만, `filing.ts` 는 `filing.viewModel.ts` 를 가져오지 않는다. 그래야 화면 표현을 바꿔도 비즈니스 규칙에는 영향이 없다.

두 파일을 같은 폴더에 두는 이유는 함께 바뀌기 때문이다. `FilingStatus` 에 `'rejected'` 같은 값이 추가되면 `filing.ts` 와 `filing.viewModel.ts` 를 모두 고쳐야 한다. 같은 폴더에 있으면 고칠 범위가 한눈에 보인다.

## 타입을 나누는 경계

규칙을 어디에 둘지만큼 타입을 어디서 나눌지도 중요하다. 프론트엔드가 다루는 데이터는 대략 네 군데에서 온다.

- **서버 데이터**: API 응답으로 받은 것
- **파생 데이터**: 서버 데이터로 계산한 것
- **UI 상태**: 화면을 제어하기 위한 것, 사용자의 조작
- **사용자 입력**: 폼에서 입력 중인 것

이 넷을 한 타입에 섞으면 도메인 모델이 화면 사정에 휘둘린다.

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

이 타입에서는 폼의 단계(`activeStep`)만 바뀌어도 신고서 객체가 바뀐다. 폼 단계가 넘어가는 것은 신고서에 일어난 일이 아닌데도 그렇다.

그래서 타입을 나눈다. 신고서 타입에는 `id`, `status`, `determinedTax` 같은 비즈니스 개념만 두고, 화면 제어(`isExpanded`, `activeStep`)는 `FilingFormViewState` 에, 입력 중인 값은 `DeductionEditForm` 에 둔다.

이렇게 나누면 각 타입이 바뀌는 이유가 하나씩만 남는다. 신고서 타입은 세법이 바뀔 때, 화면 상태는 화면 설계가 바뀔 때, 폼 상태는 입력 방식이 바뀔 때만 고친다.

## 함께 변하는 데이터와 규칙

파일을 나눌 때 필자가 쓰는 질문은 "A 가 바뀔 때 B 도 반드시 바뀌어야 하는가?"다. 그렇다면 같은 파일에 두고, 아니라면 나눈다. DDD 에서 Aggregate 라고 부르는 개념에서 빌려 온 원칙인데, 프론트엔드에서는 이 원칙만 가져와도 충분하다.

세금 서비스에서 소득(`Income`)과 경비율(`ExpenseRate`)은 항상 같이 바뀐다. 소득 유형이 바뀌면 경비율이 바뀌고, 종합소득금액 계산도 달라진다. 그래서 둘은 과세 구간(`TaxBracket`)과 함께 `domain/tax.ts` 에 둔다.

반면 신고서(`TaxFiling`)의 상태 규칙은 세액 계산과 따로 바뀐다. 신고서를 언제 수정할 수 있는지가 바뀌어도 세율 계산은 그대로다. 그래서 `domain/filing.ts` 로 나눈다.

## Class와 함수형

지금까지는 `interface` 와 순수 함수로 썼다. Class 로 쓰면 데이터와 규칙이 한 객체에 묶여서 같이 있다는 것이 더 잘 보이지 않을까. 맞는 말이다.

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

Class 로 쓰면 주어가 분명하다. `filing.canAmend()` 는 "신고서가 수정 가능한가"로 바로 읽힌다. `jihoon.eat('감자탕')` 이라고 쓰면 "지훈이가 감자탕을 먹는다"가 바로 읽히는 것과 같다.

함수형으로 쓰면 이렇게 된다.

```typescript
canAmend(filing);
eat("jihoon", "감자탕");
```

함수형에서는 데이터가 함수 밖에 있고 인자로 들어온다. 그래서 `canAmend` 가 신고서에 관한 함수라는 것을 알려면 파일을 열거나 타입을 확인해야 한다. 한 파일에 `canAmend(filing)`, `canEdit(filing)`, `calculateTax(taxableBase)` 가 섞여 있으면 어떤 함수가 어느 도메인 것인지 한눈에 보기 어렵다.

## Class를 쓸 때의 마찰

그렇다면 Class 를 써야 할까. 필자는 상황에 따라 다르다고 본다. 다만 React 와 TypeScript 환경에서는 Class 가 불편해지는 이유가 두 가지 있다.

### 직렬화

Class 인스턴스는 JSON 으로 바꿨다가 되돌리면 메서드를 잃는다. `useState` 에 Class 인스턴스를 넣는 것 자체는 문제가 없다. 상태를 업데이트해도 `filing` 은 여전히 `TaxFilingModel` 이다.

```typescript
const [filing, setFiling] = useState(
  new TaxFilingModel("F-001", "draft", 2025, "regular", 0),
);
```

문제는 Redux 나 Zustand 의 영속화 기능처럼 상태를 JSON 으로 저장했다가 복원할 때다. 복원된 값은 메서드가 없는 평범한 객체라서, 무심코 부른 `filing.canAmend()` 가 런타임 에러를 낸다. React Server Component 에서 Client Component 로 props 를 넘길 때도 직렬화할 수 있는 값만 넘길 수 있어서, Class 인스턴스는 아예 넘기지 못한다.

### 불변성

React 는 상태가 바뀌었는지를 참조가 바뀌었는지로 판단한다. Class 메서드가 `this.items.push(...)` 처럼 내부를 직접 바꾸면 참조가 그대로라서 화면이 다시 그려지지 않는다.

그래서 `addDeduction(item)` 이 `return new DeductionList([...this.items, item])` 처럼 매번 새 인스턴스를 돌려주게 짜야 한다. 그러면 Class 를 쓰는 이유였던 "객체가 자기 상태를 스스로 바꾼다"는 장점이 사라지고, 함수형으로 쓴 코드와 별 차이가 없어진다.

## 함수형에서 응집을 높이는 방법

함수형으로 쓰면서도 `eat('jihoon', '감자탕')` 처럼 주어가 흐려지는 문제는 줄일 수 있다. 필자가 써 보고 괜찮았던 방법은 세 가지다.

### 모듈 네임스페이스

파일 하나를 도메인 하나로 만들고, 가져올 때 이름을 붙인다. 앞에서 만든 `domain/filing.ts` 를 그대로 쓰면 된다.

```typescript
import * as FilingModel from "../domain/filing";

FilingModel.canEdit(filing);
FilingModel.canAmend(filing);
FilingModel.canSubmit(filing);
```

`filing.canAmend()` 만큼은 아니어도, `FilingModel.canAmend(filing)` 은 이 함수가 신고서에 관한 함수라는 것을 코드에서 바로 보여준다.

### 첫 인자에 주어

함수의 첫 번째 인자를 항상 행동의 주어로 둔다. `canAmend(filing)`, `calculateTotalIncome(income)` 처럼 시그니처를 맞추면 `canAmend(filing)` 이 "filing 에 대해 canAmend 를 묻는다"로 읽힌다.

### Factory 함수

Class 처럼 `filing.canAmend()` 로 쓰고 싶을 때는 데이터와 함수를 함께 담은 객체를 돌려주는 함수를 만든다.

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

이렇게 하면 Class 처럼 읽히면서 평범한 객체를 쓸 수 있다. 다만 함수가 들어 있으므로 이 객체도 JSON 으로 저장할 수는 없다. 매번 함수를 새로 만드는 비용이 있지만, 프론트엔드가 다루는 데이터 양에서는 거의 문제가 되지 않는다.

## 분리를 멈추는 기준

Clean Architecture 를 읽으면 레이어를 서너 개로 나누는 구조가 나온다. 하지만 모든 프로젝트에 그 구조를 적용하면 문제보다 구조가 더 커진다.

필자가 최소한으로 지키는 것은 세 가지다.

- **도메인 타입**: API 응답 타입과 따로 둔다. 프론트엔드가 쓰는 개념을 별도 파일에 정의한다
- **비즈니스 규칙**: 컴포넌트 밖으로 뺀다. `domain/` 폴더가 아니어도 되니 React 와 상관없는 순수 함수로 만든다
- **응답 변환**: 한 곳에서 한다. mapper 함수든 Zod 스키마든, 그곳만 고치면 되게 만든다

프로젝트가 커지면 두 가지를 더 생각해 볼 수 있다.

- **Bounded Context**: 세금처럼 큰 도메인을 하위 도메인별 폴더로 나누는 것이다. import 경로만 봐도 어느 도메인 코드인지 보인다. [토스 프론트엔드 챕터](https://frontend-fundamentals.com/)도 함께 바뀌는 파일을 같은 폴더에 두라고 말한다
- **Use Case 계층**: "소득 조회, 경비율 적용, 공제 계산, 세액 계산, 환급액 확정"처럼 여러 규칙을 이어 붙이는 흐름이 복잡해지면, 그 흐름을 함수 하나로 묶는 계층을 둔다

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

세금이라는 도메인 안에서 세액 계산(tax), 신고 관리(filing), 공제 항목(deduction)이 각자 폴더를 가진다. 세율이 바뀌어도 신고서 상태 규칙은 그대로고, 공제 항목이 늘어도 신고서 제출 흐름은 그대로다.

## 마무리

프론트엔드에도 프론트엔드만의 도메인 로직이 있다. 그 규칙은 컴포넌트가 아니라 타입 옆의 순수 함수에 둔다. API 응답은 mapper 한 곳에서 프론트엔드 타입으로 바꾸고, 화면 표현은 ViewModel 파일로 떼어 내고, 함께 바뀌는 것은 함께 둔다.

다만 모든 프로젝트에 레이어를 다 갖출 필요는 없다. 단순한 CRUD 앱에 레이어 네 개와 Factory 패턴을 들이면 배보다 배꼽이 더 커진다. Class 와 함수형 중 무엇을 쓸지도 프로젝트의 복잡도와 팀 상황에 따라 다르다.

자신의 프로젝트에서 "여기서 도메인은 뭘까, 그리고 이 코드는 어디에 있어야 할까?"라는 질문을 한 번 던져 보시길 바란다.

:::ref
- [article] [Eric Evans, Domain-Driven Design (Book)](https://www.amazon.com/Domain-Driven-Design-Tackling-Complexity-Software/dp/0321125215)
- [article] [Robert C. Martin, Clean Architecture](https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html)
- [article] [Khalil Stemmler, Does DDD Belong on the Frontend?](https://khalilstemmler.com/articles/typescript-domain-driven-design/ddd-frontend/)
- [article] [Alex Bespoyasov, Clean Architecture on Frontend](https://bespoyasov.me/blog/clean-architecture-on-frontend/)
- [article] [토스, E2E 자동화 여정](https://toss.tech/article/income-qa-e2e-automation)
:::
