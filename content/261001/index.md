---
emoji: 🧱
title: 'React 앱의 layer'
seoTitle: 'React 앱 layer 분리, hook과 domain object와 Strategy로 결제 화면 리팩토링'
date: '2026-10-01'
updatedAt: '2026-12-10'
categories: 프론트엔드 React 아키텍처
description: 'Juntao Qiu 의 글을 따라 결제 화면 하나를 hook, domain object, Strategy, fetch 함수로 차례로 나눠 봤다. 단계마다 어떤 불편이 다음 단계의 이유가 되는지, 예제 저장소를 그대로 옮기면 어디서 깨지는지도 정리했다.'
keywords: 'React layer 분리, React 아키텍처, custom hook 분리, domain object, Strategy 패턴 React, Presentation Domain Data layering, React 리팩토링'
---

이 글은 component 하나에 fetch, 계산, 화면 그리기가 다 들어 있는 결제 화면을 여러 조각으로 나눠 본 기록이다. 순서는 hook, 그리기만 하는 component, domain object, Strategy, fetch 함수다. 단계마다 그 단계에서 생긴 불편이 다음 단계로 넘어갈 이유가 된다.

결론부터 말하면 이 순서는 따를 만하지만 끝까지 갈 필요는 없다. 지금 겪는 불편이 어느 단계의 것인지 보고 거기서 멈추면 된다. 그리고 예제 코드를 그대로 옮기면 Strategy 객체를 만드는 자리와 effect 안의 fetch 에서 문제가 생긴다.

뼈대는 Thoughtworks 의 Juntao Qiu 가 martinfowler.com 에 쓴 [Modularizing React Applications with Established UI Patterns](https://martinfowler.com/articles/modularizing-react-apps.html)다. 원문을 필자의 말로 다시 풀었고, 본문의 그림은 모두 이 원문에서 가져왔다. 여기에 저자의 [예제 저장소](https://github.com/abruzzi/payment-round-up-refactoring)를 직접 돌려 본 결과를 덧붙였다.

## React는 view library

저자의 출발점은 React 앱도 평범한 JavaScript 앱이라는 것이다. React 는 화면을 그리는 library 일 뿐이고, 계산이나 업무 규칙을 어디에 둘지는 처음부터 관심사가 아니다.

그렇다면 오래전 데스크톱 프로그램 시절부터 써 온 방식을 그대로 쓸 수 있다. 코드를 화면(presentation), 업무 규칙(domain), 데이터 접근(data) 세 층으로 나누는 것이다.

나누지 않으면 한 파일 안에서 주문 상태를 요청하는 줄 다음에 문자열 공백을 자르는 줄이 오고, 그다음에 다른 화면으로 이동하는 줄이 온다. 읽는 사람은 전혀 다른 수준의 일을 오가며 읽어야 한다.

나누는 이유는 두 가지다. 화면은 업무 규칙보다 자주 바뀐다. 그리고 둘을 떼어 두면 한 번에 한 가지만 생각하면 된다. Martin Fowler 도 [PresentationDomainDataLayering](https://martinfowler.com/bliki/PresentationDomainDataLayering.html)에서 이 두 번째 이유를 가장 큰 이점으로 든다.

## 앱이 자라는 다섯 단계

저자는 리팩토링에 들어가기 전에 앱이 자라면서 구조가 어떻게 바뀌는지를 그림 다섯 장으로 보여 준다. 다음 단계로 넘어가는 계기는 그 단계에서 생기는 불편이다.

그림의 색은 다섯 장 모두 같다. 연두는 state 를 가진 component, 진한 초록은 그리기만 하는 component, 보라는 hook, 파랑은 domain object, 주황은 네트워크 같은 바깥 연결이다.

처음에는 component 하나가 네트워크 요청, state, 계산, 그리기를 모두 한다. 작은 앱에서는 이것으로 충분하다. 코드가 길어져서 무슨 일이 일어나는지 읽는 데 시간이 들기 시작하면 다음 단계로 간다.

![component 하나가 네트워크 요청, state, 계산, 그리기를 모두 하는 구조](1.png?w=720)

화면이 커지면 화면 모양을 따라 component 를 나눈다. 그리기만 하는 component 가 떨어져 나오지만, 맨 위 component 에는 네트워크 요청과 데이터 변환이 그대로 남는다.

![그리기만 하는 component 가 분리됐지만 위쪽 component 에 네트워크 요청과 계산이 남은 구조](2.png?w=720)

그다음 state 를 custom hook 으로 뺀다. 그러자 hook 안에 state 와 상관없는 계산이 남는다.

![네트워크 요청과 계산이 hook 으로 옮겨 갔지만 hook 안에서 섞여 있는 구조](3.png?w=720)

그 계산을 React 와 상관없는 객체로 빼면 domain object 가 생긴다. 데이터 형식 변환, null 검사, 기본값이 여기로 온다.

![hook 에는 state 만 남고 계산은 Domain 객체로, 네트워크 요청은 Fetcher 로 갈라진 구조](4.png?w=720)

마지막으로 화면과도 상관없고 데이터가 어디서 오는지도 상관없는 객체들을 따로 묶으면 model layer 가 된다.

![가운데 띠가 model layer 이고 component 와 hook 은 위에, Fetcher 같은 바깥 연결은 아래에 놓인 구조](5.png?w=720)

이 다섯 단계를 실제 코드로 지나가 보자. 저자가 고른 예제는 온라인 주문의 결제 화면이다.

## 결제 화면 하나에서 출발

결제 수단은 서버에서 받아 오고 나라마다 다르다. 서버가 하나라도 돌려주면 그 끝에 현금 결제를 붙여 기본으로 선택해 두고, 하나도 없으면 아무것도 보여 주지 않는다.

![주문 상세 아래에 apple, google, 현금 결제 라디오가 있고 현금 결제가 선택된 화면](6.png?w=600)

처음 코드는 튜토리얼에서 흔히 보는 모양이다. `useEffect` 안에서 fetch 하고, 응답을 화면용으로 바꾸고, 현금 결제를 붙이고, 라디오 목록을 그린다. 아래는 필자가 줄여 옮긴 것이다.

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

이 크기에서는 문제가 없다. 하지만 이 component 를 고치려면 네 가지를 함께 이해해야 한다. 요청을 어떻게 보내는지, 서버 데이터를 화면용으로 어떻게 바꾸는지, 결제 수단 하나를 어떻게 그리는지, 결제 영역 전체를 어떻게 그리는지다. 코드가 커지면 읽는 사람은 이 넷 사이를 계속 오가야 한다.

## hook과 pure component

첫 번째로 꺼내는 것은 state 와 fetch 다. 화면 그리기와 상관없는 코드가 component 의 절반을 넘으면 hook 으로 뺀다. `usePaymentMethods` 가 fetch 와 변환을 맡고, component 는 hook 이 준 배열을 받아 그리기만 한다.

두 번째는 목록을 그리는 JSX 다. props 만 받아서 그릴 수 있는 덩어리가 보이면 component 로 뗀다. `PaymentMethods` 는 결제 수단 배열만 받아 그리는 pure component 라서 테스트하기도, 다시 쓰기도 쉽다.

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

저자는 두 작업을 모두 [Extract Function](https://refactoring.com/catalog/extractFunction.html), 즉 함수 하나를 둘로 나누는 리팩토링이라고 부른다. React 에서는 component 도 함수이기 때문이다. 새 개념을 들여온 것이 아니다.

그런데 아직 두 군데가 남아 있다. 화면 안에는 "현금이면 기본 선택" 이라는 판단이 있고, hook 안에는 응답을 화면용으로 바꾸는 코드가 있다. 업무 규칙이 화면과 hook 으로 새어 나와 있는 것이다.

## domain object로 모은 규칙

세 번째로, 같은 데이터에 대한 판단이 화면과 hook 에 흩어져 있으면 그것을 `PaymentMethod` class 하나로 모은다. 이 블로그의 [도메인 모델](/260418)에서 다룬 것처럼 규칙을 데이터 옆에 둔다.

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

이제 화면의 라디오는 `defaultChecked={method.isDefaultMethod}` 로 객체에게 묻기만 한다. 현금 결제도 같은 class 의 인스턴스라서, 화면은 서버가 준 것과 앱이 붙인 것을 구분할 필요가 없다.

![Payment 가 usePaymentMethods 를 부르고, hook 이 PaymentMethod 를 만들고, PaymentMethods 는 그리기만 하는 구조](7.png?w=720)

저자는 이렇게 하면 테스트가 쉬워진다고 한다. 얼마나 쉬워지는지는 코드로 보는 편이 빠르다. 아래는 필자가 쓴 테스트인데, React 도 화면 렌더링도 fetch 흉내도 필요 없다.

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

처음 코드에서 같은 규칙을 확인하려면 component 를 그리고, fetch 를 가로채고, 라디오가 나타날 때까지 기다려야 했다. 규칙을 객체로 빼자 함수 호출 한 줄로 확인할 수 있게 됐다.

이 시점의 파일 구조는 이렇다. 새 요구가 오면 어디에 코드를 둘지 정해져 있다.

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

## 기부 기능과 useRoundUp

이 구조가 정말 버티는지 보려고 저자는 기능을 하나 더한다. 주문 금액을 올림해서 그 차액을 기부하게 하는 기능이다. 19.80달러 주문이면 0.20달러 기부를 묻고, 동의하면 버튼에 20달러를 보인다.

![결제 수단 아래에 0.2달러 기부 체크박스가 추가된 결제 화면](8.png?w=600)

저자는 일부러 처음에는 동의 여부와 계산을 결제 component 안에 넣는다. 그러자 component 가 다시 무거워진다. 정리하는 순서는 앞과 같다. state 와 계산은 `useRoundUp` hook 으로, 문구 만들기는 helper 함수로, 체크박스는 `DonationCheckbox` component 로 간다.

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

`toPrecision(10)` 은 소수 계산 오차를 걷어 내는 코드다. `20 - 19.8` 을 그냥 계산하면 0.2 가 아니라 `0.1999999999999993` 이 나온다.

저자는 이런 hook 을 화면 뒤의 state machine 으로 본다. 화면에서 클릭이 오면 새 state 를 만들고, 새 state 가 다시 화면을 그리게 한다. 쓰는 곳이 하나뿐이어도 component 가 그리기에만 집중하게 해 주므로 뺄 가치가 있다는 것이 저자의 입장이다.

정리가 끝나면 결제 component 는 hook 둘을 부르고 하위 component 둘과 버튼 하나를 늘어놓는 모양이 된다. 기능이 하나 늘었는데 결제 component 가 하는 일은 그대로다.

![Payment 아래에 useRoundUp 과 usePaymentMethods 두 hook, PaymentMethods 와 DonationCheckbox 두 component 가 놓인 구조](9.png?w=720)

## 나라별 규칙과 shotgun surgery

다음 요구는 나라마다 올림 단위를 다르게 하는 것이다. 일본은 100엔 단위, 덴마크는 10크로네 단위다. 저자는 쉬운 길처럼 보이는 방법을 일부러 먼저 보여 준다. 나라 코드를 prop 으로 받아 곳곳에 분기를 넣는 것이다.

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

같은 `countryCode === "JP"` 판단이 hook, helper, 버튼 세 곳에 들어갔다. 덴마크를 더하면 세 곳을 모두 다시 고쳐야 한다. 이렇게 변경 하나에 여러 파일을 동시에 고쳐야 하는 상태를 shotgun surgery 라고 부른다.

![나라별 규칙을 뜻하는 색 막대가 여러 component, hook, domain object 에 흩어져 있는 그림](10.png?w=720)

이 단계는 앞의 단계들과 달리 코드만 봐서는 문제가 안 보인다. 분기 세 개는 읽기 어렵지 않다. 나라를 하나 더할 때 몇 군데를 고쳐야 하는지 세어 봐야 문제가 보인다.

## Strategy로 모은 나라별 차이

저자는 나라별 차이 자체를 객체로 만든다. 먼저 interface 하나와 나라별 class 를 만들어 분기를 class 로 바꾼다. 리팩토링 카탈로그의 [Extract Class](https://refactoring.com/catalog/extractClass.html)와 [Replace Conditional with Polymorphism](https://refactoring.com/catalog/replaceConditionalWithPolymorphism.html)이다.

```ts
interface PaymentStrategy {
  getRoundUpAmount(amount: number): number;
  getTip(amount: number): number;
}

class PaymentStrategyAU implements PaymentStrategy { /* 1달러 단위 */ }
class PaymentStrategyJP implements PaymentStrategy { /* 100엔 단위 */ }
```

만들고 보니 나라마다 다른 것은 통화 기호와 올림 계산 둘뿐이었다. 그래서 저자는 [Inline Class](https://refactoring.com/catalog/inlineClass.html)로 class 들을 하나로 합치고, 다른 부분만 생성자로 받는다. JavaScript 에서는 함수를 값처럼 넘길 수 있으므로 올림 계산을 함수로 받으면 된다. 아래는 그 결과를 필자가 줄여 쓴 것이다.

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

이제 hook 과 component 는 나라를 모른다. 이 객체 하나를 받아 `strategy.getRoundUpAmount(amount)` 와 `strategy.currencySign` 을 쓸 뿐이다. 나라를 하나 더하려면 객체를 하나 더 만들면 되고, 고칠 파일은 없다.

![component 가 PaymentStrategy 하나만 바라보고 나라별 구현 셋이 그 뒤에 모인 구조](11.png?w=720)

interface 를 만들었다가 다시 합친 과정이 군더더기처럼 보일 수 있다. 필자는 이 부분이 원문에서 가장 배울 만하다고 본다. 나라마다 class 를 만들어 보니 공통점과 차이점이 드러났고, 차이가 함수 하나로 줄어든 것이 보이자 class 를 걷어 냈다. 패턴을 들여오는 것보다 언제 다시 걷어 낼지 판단하는 것이 더 어렵다.

## fetch를 hook 밖으로

마지막으로 `usePaymentMethods` 안의 fetch 와 변환을 일반 함수로 꺼낸다. hook 은 React 에서만 쓸 수 있고, 에러 처리나 재시도를 넣으면 금방 커진다. 일반 함수는 어디서든 쓸 수 있다.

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

이렇게 두면 서버 응답 구조가 바뀌어도 이 함수 하나만 고치면 된다. 저자는 이 함수를 Anti-Corruption Layer 나 Gateway 처럼 동작한다고 쓰는데, 필자는 외부 시스템 접근을 한곳에 감싸는 [Gateway](https://martinfowler.com/articles/gateway-pattern.html)가 이 예제에 더 맞는 이름이라고 본다. 서버 응답이 `{ name }` 하나뿐이라 다른 모델의 뜻을 번역해 줄 일이 거의 없기 때문이다.

최종 구조는 이렇다. 그리기는 component 에, state 는 hook 에, 규칙은 domain object 에, 네트워크 요청은 함수에 있다.

![Payment 와 하위 component, 두 hook, PaymentStrategy 와 PaymentMethod, Fetcher 가 각자의 칸에 놓인 최종 구조](12.png?w=720)

저자는 이렇게 나눈 이점으로 다섯 가지를 든다. 문제가 있는 곳을 찾기 쉽고, 코드를 다시 쓰고 조합하기 쉽고, 읽기 쉽고, 기능을 더해도 전체가 흔들리지 않고, 화면 layer 만 갈아 끼울 수 있다. 마지막 것은 저자 스스로 대부분의 프로젝트에서 매우 드문 일이라고 덧붙인다.

## 예제를 돌려 보면 보이는 것

저자의 예제 저장소를 받아 타입 검사와 테스트를 돌리면 모두 통과한다. 그런데 구조를 들여다보면 그대로 옮겨 쓰기 전에 알아야 할 것이 셋 있다. 둘은 저장소 코드에 이미 있고, 하나는 구조를 넓힐 때 생긴다.

### 매 render마다 새로 만드는 Strategy

결제 component 는 Strategy 를 prop 으로 받고, 넘기지 않으면 기본값을 `new` 로 만든다. 그리고 `useRoundUp` 은 그 Strategy 가 바뀌었을 때만 계산을 다시 하도록 `useMemo` 에 넣는다.

```tsx
export const Payment = ({
  amount,
  strategy = new PaymentStrategy("$", roundUpToNearestInteger),
}: { amount: number; strategy?: PaymentStrategy }) => {
  const { total, tip } = useRoundUp(amount, strategy); // 안에서 [agreeToDonate, amount, strategy]
  // ...
};
```

문제는 JavaScript 의 기본값이 [함수를 부를 때마다 새로 만들어진다](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/Default_parameters)는 점이다. 화면을 다시 그릴 때마다 새 Strategy 가 생기니 `useMemo` 는 매번 바뀌었다고 보고 계산을 다시 한다. 같은 인스턴스를 넘기면 한 번만 계산한다. 저장소의 `App.tsx` 는 Strategy 를 넘기지 않으므로 앱이 실제로 이 경로를 탄다.

이 예제의 계산은 덧셈 몇 번이라 느려지지는 않는다. 문제는 Strategy 를 누가 어디서 만들어 넘기는지가 글에도 저장소에도 정해져 있지 않다는 점이다. 필자라면 인스턴스를 파일 맨 위에 상수로 만들어 두고 나라 코드로 꺼내 넘기겠다.

```ts
const strategies = {
  AU: new CountryPayment("$", (n) => Math.floor(n + 1)),
  JP: new CountryPayment("¥", (n) => Math.floor(n / 100 + 1) * 100),
} as const;

<Payment amount={amount} strategy={strategies[countryCode]} />
```

### dependency 배열 없는 fetch

원문 글의 `useEffect` 에는 `[]` 가 있지만, 저장소의 `usePaymentMethods` 에는 dependency 배열이 없다. 배열이 없는 effect 는 화면을 그릴 때마다 다시 돈다.

그래서 fetch 가 멈추지 않는다. 응답이 오면 state 를 바꾸고, state 가 바뀌니 화면을 다시 그리고, 다시 그리니 effect 가 또 fetch 한다. `convertPaymentMethods` 가 매번 새 배열을 돌려주므로 React 는 state 가 바뀌었다고 본다.

fetch 를 바로 응답하는 가짜로 바꾸고 호출 수를 세어 보면 짧은 시간에 백 번 넘게 불린다. `[]` 를 넣으면 한 번이다. 저장소의 테스트는 화면에 문구가 뜨는지만 보므로 이 반복을 잡지 못한다. 원문 글을 보고 따라 친 사람은 괜찮고, 저장소 코드를 그대로 가져다 쓸 때만 걸린다.

### 국가 코드를 prop으로 받으면 생기는 race

원문의 fetch effect 에는 정리 코드도 없다. 지금은 처음 한 번만 fetch 하므로 괜찮다. 하지만 URL 의 `countryCode=AU` 를 prop 으로 받는 순간 문제가 생긴다.

나라가 바뀔 때마다 새 요청이 나가는데, 늦게 도착한 이전 나라의 응답이 새 나라의 응답을 덮을 수 있다. React 공식 문서의 [Synchronizing with Effects](https://react.dev/learn/synchronizing-with-effects)는 이럴 때 `ignore` 플래그로 이전 응답을 버리라고 한다. 필자는 이 구조를 옮길 때 처음부터 이렇게 쓰겠다.

```ts
useEffect(() => {
  let ignore = false;
  fetchPaymentMethods(countryCode).then((methods) => {
    if (!ignore) setPaymentMethods(methods);
  });
  return () => { ignore = true; };
}, [countryCode]);
```

원문의 올림 계산 `Math.floor(amount + 1)` 은 금액이 이미 정수면 1을 더 올려서 20달러가 21달러가 되는데, 실제 서비스에 옮긴다면 이것이 의도인지부터 정해야 한다.

## 이 구조는 언제 쓰는가

저자 스스로 이렇게 나누는 것이 고정 규칙은 아니라고 말한다. 작고 잘 뭉쳐진 component 는 한 파일에 두는 편이 이해하기 쉽다. Todo 앱이나 폼 하나짜리 앱은 전부 component 에 넣어도 괜찮고, 예제는 패턴을 많이 보여 주려고 일부러 복잡하게 만들었다고 밝힌다.

Fowler 도 같은 글에서 이 구분을 작은 단위에만 쓰라고 한다. 앱이 커지면 맨 위 폴더는 업무 영역별로 나누고, 그 안에서 층을 나누라는 것이다. 앞에서 본 `components/`, `hooks/`, `models/` 폴더를 큰 앱의 맨 위 구조로 그대로 옮기면 Fowler 가 피하라고 한 모양이 된다.

Dan Abramov 도 비슷한 길을 걸었다. 2015년에 state 를 가진 component 와 그리기만 하는 component 를 [나누자고 썼다가](https://medium.com/@dan_abramov/smart-and-dumb-components-7ca2f9a7c7d0), 2019년에 글 맨 위에 이제는 권하지 않는다는 문장을 붙였다. Hooks 가 같은 일을 억지로 나누지 않고도 해 주기 때문이다.

원문의 hook 추출도 이 방식에 가깝다. state 를 가진 component 를 따로 두지 않고, hook 을 부르는 `Payment` 가 그 역할을 함께 맡는다.

fetch 에 대해서는 React 공식 문서가 한 걸음 더 간다. [You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect)는 fetch 를 custom hook 으로 빼 두면 나중에 옮기기 쉽다고 하면서도, 가장 먼저 framework 의 데이터 불러오기 기능이나 TanStack Query 같은 도구를 권한다. 원문처럼 fetch 를 일반 함수로 빼 두면 그 함수를 TanStack Query 에 그대로 넘길 수 있고, 앞에서 본 race 와 반복 호출은 library 가 맡아 준다. 키와 함수를 묶는 방식은 [queryKey](/260104)에서 따로 다뤘다.

정리하면, 원문의 순서인 hook, pure component, domain object, Strategy, fetch 함수는 그대로 따를 만하다. 단계마다 그 단계의 불편이 다음 단계의 이유가 되기 때문이다. 다만 끝까지 갈 필요는 없다. 화면과 상관없는 코드가 많으면 hook 까지, 같은 판단이 흩어져 있으면 domain object 까지, 변경 하나에 여러 파일을 고치고 있으면 Strategy 까지 가면 된다.

그리고 Strategy 를 쓴다면 인스턴스를 만드는 자리를 먼저 정하고, fetch 를 effect 에 둔다면 정리 코드와 dependency 배열부터 쓴다. 원문이 생략한 이 두 가지가 실제로 옮겨 쓸 때 가장 먼저 깨진다. 지금 내 코드가 몇 번째 단계의 불편을 겪고 있는지 한 번 짚어 보기를 바란다.

:::ref
- [docs] [Microsoft Azure Architecture Center, Anti-corruption Layer pattern](https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer)
- [article] [Juntao Qiu, Headless Component](https://martinfowler.com/articles/headless-component.html)
- [article] [Juntao Qiu, Data Fetching Patterns in Single-Page Applications](https://martinfowler.com/articles/data-fetch-spa.html)
:::
