---
emoji: 🧩
title: "추상화"
seoTitle: "프론트엔드 추상화: 좋은 코드를 위한 설계 원칙"
date: "2026-02-01"
updatedAt: "2026-12-10"
categories: 프론트엔드 설계 추상화
description: '추상화는 코드를 읽는 사람이 알아야 할 맥락을 줄이는 일이다. 추상화 수준 맞추기, 의도를 드러내는 이름, 부품을 조립하는 컴포넌트 설계를 React 예제로 정리하고, 섣부른 추상화를 피하고 언제 분리할지 판단하는 신호를 다룬다.'
keywords: "프론트엔드 추상화, React 컴포넌트 추상화, Clean Code 추상화, 추상화 수준, Level of Abstraction, 좋은 코드 작성법, 의도를 드러내는 이름, Composed Method, 새는 추상화의 법칙, 컴포넌트 설계, 커스텀 훅 설계, 프론트엔드 아키텍처, Kent Beck, Robert C. Martin"
---

이 글은 프로그래밍에서 추상화가 무엇이고, 좋은 추상화를 어떻게 알아보는지 정리한다. 필자의 결론은 이렇다. 추상화는 코드를 읽는 사람이 알아야 할 맥락을 줄이는 일이다. 분리했는데 맥락이 줄지 않으면, 아직 분리할 때가 아니다.

필자는 프론트엔드 개발을 하면서 "이 로직을 어디까지 분리해야 하지?", "이 컴포넌트를 어떤 단위로 쪼개야 하지?" 를 수도 없이 고민했다. 처음에는 공통된 부분을 뽑아내는 것이 추상화라고 생각했다. 반복되는 코드는 함수로 만들고, 비슷한 컴포넌트는 하나로 합쳤다. 그런데 그렇게 만든 코드가 시간이 지나며 손대기 어려운 괴물이 되는 일을 몇 번 겪고 나서, 추상화를 다시 생각해 보게 됐다.

## 추상과 추상화

두 말은 비슷해 보이지만 하나는 상태고 하나는 행위다.

추상(Abstract)은 구체적인 세부 사항이 빠지고 핵심만 남은 상태다. TypeScript 에서 `abstract` 가 붙은 클래스나 메서드가 그렇다. 구현은 아직 채워지지 않고 모양만 정해져 있다.

추상화(Abstraction)는 복잡한 대상에서 핵심만 남기고 나머지를 덜어 내는 과정이다. 코드를 설계할 때 하는 일이 이것이다. 복잡한 구현은 감추고, 쓰는 사람에게 필요한 인터페이스만 남긴다.

일상에서 "추상적이다" 는 흔히 "모호하다" 는 뜻으로 쓰인다. 프로그래밍의 추상화는 반대다. 그 맥락에 필요한 정보는 남기고 필요 없는 정보는 잊어서, 각 수준에서 무엇을 하는지 정확하게 정하는 일이다.

## 추상화가 필요한 이유

추상화가 필요한 이유는 더 복잡한 것을 만들기 위해서다. 다뤄야 할 요소가 너무 많으면 사람이 다 기억하고 다룰 수 없다. 그래서 요소들을 묶어 단순한 개념 하나로 만든다.

React 가 그렇다. 컴포넌트 하나를 그리려고 React 안에서는 Virtual DOM 을 만들고, 이전 결과와 비교하고, 실제 DOM 을 고치는 일이 일어난다. 하지만 아래처럼 쓰는 사람은 그 과정을 몰라도 화면을 만들 수 있다.

```tsx
<UserProfile name="jihoon" />
```

번들러도 마찬가지다. 예전에는 Webpack 설정을 직접 만지는 것이 일상이었지만, 지금은 Next.js 나 Vite 가 그 설정을 감춰 준다. 그만큼 남는 시간에 비즈니스 로직이나 사용자 경험에 집중할 수 있다. 그래서 필자는 프론트엔드 개발자에게 추상화가 특히 중요한 개념이라고 생각한다.

복잡한 것을 감춰서 각자 자기 영역에만 집중하게 해 주는 것, 그 덕분에 혼자 모든 것을 이해하지 않아도 큰 소프트웨어를 만들 수 있다. 그렇다면 추상화는 많이 할수록 좋은 걸까. 무엇을 목표로 추상화해야 하는지부터 보자.

## 맥락 줄이기

추상화를 "공통된 부분을 추려 내는 것" 으로 아는 개발자가 많다. 틀린 말은 아니지만, 그건 추상화를 하는 방법 하나일 뿐이다.

**필자가 생각하는 추상화의 목적은 코드를 읽는 사람이 알아야 할 맥락을 알맞게 줄이는 것이다.** 예를 하나 보자.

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

이 코드가 하려는 일은 "완료된 주문의 합계를 구한다" 한 문장이다. 그런데 읽는 사람은 반복문의 시작과 끝, 인덱스로 꺼내는 원소, 조건 분기, 바깥 변수가 쌓이는 방식까지 한꺼번에 머리에 담아야 한다.

```typescript
const total = orders
  .filter((order) => order.status === "completed")
  .reduce((sum, order) => sum + order.amount, 0);
```

`filter` 와 `reduce` 를 쓰면 "완료된 주문만 고른다" 와 "금액을 더한다" 두 가지만 따라가면 된다. 인덱스와 누적 변수는 코드에서 사라진다.

한 걸음 더 갈 수도 있다.

```typescript
const total = sumCompletedOrders(orders);
```

이제 읽는 사람은 배열을 돈다는 사실조차 몰라도 된다. 어떻게 계산하는지는 감춰지고, 무엇을 계산하는지만 남는다.

평소에 쓰는 React 코드도 이런 추상화가 겹겹이 쌓인 것이다.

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

`emotion`, `date-fns`, `react` 의 내부 코드가 이 파일에 다 펼쳐져 있다면 어디가 비즈니스 로직이고 어디가 라이브러리인지 구분하기 어려울 것이다. 각 라이브러리가 자기 맥락을 감춰 줘서, 이 컴포넌트를 읽는 사람은 "오늘 날짜를 보여 준다" 만 보면 된다.

## 추상화 수준

추상화 수준(Level of Abstraction)이 낮은 코드는 컴퓨터가 하는 절차에 가깝다. 문자열을 직접 파싱하고, 인덱스로 배열을 돌고, DOM 을 직접 고친다. 어떻게 동작하는지가 그대로 드러난다.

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

추상화 수준이 높은 코드는 비즈니스의 말로 쓰인다. `processPayment(order)`, `sendNotification(user, message)` 같은 것이다. 무엇을 하는지는 드러나고 어떻게 하는지는 감춰진다.

Robert C. Martin 은 『Clean Code』에서 이것을 "함수당 하나의 추상화 수준" 이라는 원칙으로 정리했다. 한 함수 안에 높은 수준과 낮은 수준이 섞여 있으면, 읽는 사람이 줄마다 이게 핵심 흐름인지 세부 구현인지 판단해야 하기 때문이다. 아래 함수가 그렇다.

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

사용자 등록 흐름을 따라 읽다가 갑자기 해시 버퍼, SQL, 이메일 템플릿으로 내려가고, 다시 `sendWelcomeEmail` 로 올라온다. 수준이 오르내리는 만큼 읽는 사람의 머릿속도 같이 오르내린다.

수준을 맞춰 다시 쓰면 이렇게 된다.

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

이제 모든 줄이 같은 높이에서 말한다. 해싱 알고리즘이나 이메일 전송 방법은 각 함수가 맡고, 이 함수를 읽는 사람은 등록 흐름 하나만 보면 된다. Kent Beck 이 『Smalltalk Best Practice Patterns』에서 Composed Method 라고 부른 것도 같은 생각이다.

**하나의 함수는 하나의 추상화 수준에서만 말해야 한다.** 이것만 지켜도 코드가 눈에 띄게 읽기 쉬워진다.

## 공통점 추출과 부품 조립

흔히 "구체적인 것들의 공통점을 뽑아 추상을 만들라" 고 한다. 틀린 방법은 아니지만, 이 방식에만 기대면 지금의 요구 사항에 갇힌 설계가 나오기 쉽다.

토스트 알림을 예로 들어 보자. 처음 요구는 "저장이 끝나면 아래에 짧은 안내 메시지를 띄워 주세요" 다. 지금 요구에서 공통점을 뽑으면 이렇게 된다.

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

지금 요구는 다 해결된다.

그런데 며칠 뒤 기획자가 "성공과 경고에 따라 왼쪽에 아이콘을 넣어 주세요" 라고 한다. `hasIcon`, `iconName` 이 생긴다. 곧 "업로드 진행률 바가 붙은 토스트도 필요해요" 가 온다. `progress` 가 또 생긴다.

몇 번 반복하면 `Toast` 는 props 가 열 개가 넘고, 이 조합은 되고 저 조합은 안 된다는 규칙까지 외워야 하는 컴포넌트가 된다. 그 규칙은 대개 주석으로도 남지 않는다. "토스트는 이런 모양이다" 라는 지금의 모습에서 출발했기 때문에 바뀔 때마다 무너진 것이다.

그래서 필자는 반대 방향을 좋아한다. 공통점을 뽑는 대신 작은 부품을 먼저 생각하고, 그 부품을 조립해 구체적인 것을 만든다.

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

"토스트는 무언가를 담는 얕은 상자" 라는 잘 바뀌지 않는 부분과, "그 안에 무엇이 들어가는가" 라는 자주 바뀌는 부분이 나뉘었다. 이제 `Toast` 안을 건드리지 않고 새 부품을 더하거나 기존 부품을 다르게 조합할 수 있다. 어떤 props 조합이 되는지 외울 필요도 없다. 넣고 싶은 것을 넣으면 된다.

경험이 많은 개발자라면 처음부터 제어의 역전(IoC)으로 설계하면 되지 않느냐고 할 수 있다. 맞는 말이다. 다만 그런 판단은 어디가 자주 바뀌는지에 대한 감각이 있어야 나온다. 그 감각이 아직 부족하다면 "이 기능은 어떤 부품으로 이루어져 있고, 부품을 어떻게 조립할까" 에서 출발하는 편이 바뀌기 쉬운 설계를 만들기 훨씬 수월하다.

그럼 부품은 어떤 기준으로 나누고, 바깥에는 어떻게 보여 줘야 할까.

## 좋은 추상화의 세 가지 조건

### 이름과 타입

잘 추상화된 모듈은 소스 코드를 열어 보지 않아도 무엇을 하는지 알 수 있어야 한다. Kent Beck 은 이것을 "의도를 드러내는 이름(Intention-Revealing Name)" 이라고 불렀고, 이름을 간결하게 지을 수 없다면 추상화 자체를 다시 생각해 보라고 했다. 이때 쓸 수 있는 도구가 이름과 타입이다.

```typescript
// 도대체 뭘 하는 건지 알 수 없는 함수
function calculate(price: number, rate: number): number;

// 이름과 타입만으로 동작을 유추할 수 있는 함수
function calculateDiscountedPrice(originalPrice: number, discountRate: number): number;
```

`calculateDiscountedPrice` 는 이름만 봐도 원가와 할인율을 받아 할인된 가격을 돌려준다는 것을 알 수 있다. 안에서 어떻게 계산하는지는 몰라도 된다. `calculate` 는 무엇을 계산하는지 알 수 없어서 결국 소스를 열어 봐야 쓸 수 있다. 추상화한 의미가 없어진다.

이름에 고르는 동사도 그 함수의 추상화 수준을 보여 준다. 다만 동사만으로 수준이 정해지지는 않고, 함께 오는 명사까지 봐야 한다.

- **낮은 수준**: `parse`, `encode`, `decode`, `serialize`, `convert` 처럼 데이터를 직접 바꾸거나 자료 구조를 다루는 동사
- **중간 수준**: `get`, `save`, `load`, `validate` 처럼 기술적인 동작이지만 의도가 어느 정도 보이는 동사
- **높은 수준**: `register`, `refund`, `confirm`, `cancel` 처럼 비즈니스의 말이라 안의 절차가 드러나지 않는 동사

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

Martin 은 하나의 개념에는 하나의 단어를 쓰라고도 했다. 같은 동작에 `fetch`, `retrieve`, `get` 을 섞어 쓰면 읽는 사람은 셋이 다른 동작인지 헷갈린다.

컴포넌트 이름도 같다. `Button` 은 어디에나 쓰는 낮은 수준의 UI 부품이고, `SubmitOrderButton` 은 주문을 제출한다는 비즈니스 의도가 드러나는 높은 수준의 이름이다.

[Coding Horror](https://blog.codinghorror.com/) 의 Jeff Atwood 는 `Manager` 라는 접미사를 문제로 꼽은 적이 있다. `UrlManager` 는 URL 을 모아 두는지, 검사하는지, 만드는지 알 수 없다. `UrlBuilder`, `UrlValidator`, `UrlPool` 처럼 역할을 드러내는 편이 낫다. 이름이 모호하면 그 모듈이 맡은 일 자체가 모호하다는 신호일 수 있다.

### 입력의 자유도

모듈을 설계할 때는 바깥에 기능을 어디까지 열어 줄지 정해야 한다. 이 결정에 따라 쓰는 사람의 경험이 크게 달라진다.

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

첫 번째 버튼은 `children` 만 받는다. `onClick` 도 `disabled` 도 넘길 수 없지만, 쓰는 사람은 고민할 것이 없다.

두 번째 버튼은 `button` 요소의 속성을 전부 받는다. 자유롭지만, 쓰는 사람은 수십 개의 prop 중 무엇을 써야 할지 고민해야 한다. 필자는 이런 상황을 "컴포넌트가 개발자에게 고민을 강요한다" 고 표현한다.

정답은 없고, 누가 어떤 목적으로 쓰는지에 맞춰 정한다. 디자인 시스템의 기본 버튼이라면 props 를 제한해 일관성을 지키는 편이 낫고, 범용 유틸리티 컴포넌트라면 넓게 열어 주는 편이 낫다. 세부를 몰라도 되는 사람에게 너무 열어 주면 혼란만 커지고, 여러 상황에 써야 하는 사람에게 너무 닫아 두면 쓸 곳이 막힌다.

### 추상화의 단위

어디까지를 한 모듈로 묶을지도 고민거리다. 프론트엔드에서 흔한 실수는 커스텀 훅을 너무 많이 뽑는 것이다.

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

컴포넌트 하나에서만 쓰는 로직을 훅으로 빼면, 읽는 사람은 파일 두 개를 오가며 맥락을 맞춰야 한다. 맥락을 줄이려던 추상화가 오히려 맥락을 늘렸다.

반대로 훅 하나에 너무 많은 것을 담아도 문제다.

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

이런 훅은 테스트하기 어렵고, 하나를 고치면 상관없는 부분까지 영향을 받을 수 있다.

알맞은 단위를 가르는 기준은 하나다. 이 분리가 읽는 사람의 맥락을 실제로 줄여 주는가. 분리한 결과 맥락이 흩어져서 더 파악하기 어려워졌다면, 아직 그 추상화를 할 때가 아니다.

## 섣부른 추상화

그럼 추상화는 언제 해야 할까. **필자의 기본 전제는 추상화를 서두르지 않는 것이다.**

분명한 신호가 없다면 코드를 그대로 두는 편이, 잘못 추상화해 놓고 나중에 풀어헤치는 것보다 낫다. 잘못된 추상화는 대개 이렇게 만들어진다.

1. 코드 A와 코드 B에서 비슷한 패턴이 보인다.
2. "DRY 원칙이니까 공통 함수로 뽑아야지!" 하고 추상화한다.
3. 코드 C에서도 같은 함수를 쓰는데, 조금 다른 동작을 위해 매개변수를 하나 더한다.
4. 코드 D, E에서도 쓰면서 조건문과 매개변수가 계속 늘어난다.
5. 이제 이 함수는 모든 곳에서 쓰이지만 아무도 건드리기 두려워하는 코드가 된다.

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

이렇게 됐다면 뒤로 돌아가는 것이 가장 빠르다. 추상화한 코드를 각 사용처에 다시 펼쳐 넣고, 사용처마다 필요 없는 코드를 지운다. 깨끗해진 상태에서 진짜 공통점이 보이면 그때 다시 추상화한다.

필자가 추상화할 때라고 느끼는 신호는 이런 것이다.

- **일관성이 깨질 때**: 같은 로직이 어떤 곳에서는 인라인으로, 어떤 곳에서는 함수로 흩어져 있다
- **내부 구조가 새어 나올 때**: 바깥에서 알 필요 없는 세부 구현을 호출하는 쪽이 일일이 다루고 있다
- **자기 절차를 감추지 못할 때**: 모듈이 안의 절차를 숨기지 못해서, 쓰는 쪽이 그 절차를 그대로 따라가야 한다

이런 신호는 알아채기 쉽다. 어려운 것은 무시하지 않는 것이다. 일정에 쫓기면 "일단 돌아가니까 나중에 정리하자" 가 되고, 그 나중은 잘 오지 않는다.

팀 안에서 기준도 같아야 한다. 같은 종류의 로직이 어디서는 인라인, 어디서는 함수, 어디서는 커스텀 훅으로 나뉘어 있으면 새로 읽는 사람은 그 차이에 의도가 있는지 헷갈린다. 추상화를 하든 안 하든 기준은 일관돼야 한다.

Joel Spolsky 가 2002년에 말한 "새는 추상화의 법칙(The Law of Leaky Abstractions)" 도 기억해 둘 만하다. 추상화는 복잡한 구현을 감추려 하지만, 그 세부가 결국 밖으로 새어 나온다는 법칙이다. 몰라도 되게 만들었는데 실제로는 알아야 제대로 쓸 수 있는 순간이 온다.

TCP 는 불안정한 네트워크를 안정적인 연결처럼 보이게 하지만, 케이블이 끊기면 그 약속은 깨진다. React 는 화면 갱신을 선언적으로 쓰게 해 주지만, 리렌더링을 최적화하려면 결국 안의 동작을 알아야 한다. 완벽한 추상화는 없으니, 추상화할 때는 이 추상화가 깨졌을 때 쓰는 사람이 대응할 수 있는지까지 생각해야 한다. 추상화는 일하는 시간은 줄여 주지만 배우는 시간까지 줄여 주지는 않는다.

## 체화

동료와 추상화 이야기를 나눈 적이 있는데, 그때 들은 말이 인상 깊었다. 추상화 신호를 알아채고 알맞은 때에 알맞은 수준으로 나누는 것은 결국 감각의 영역이라는 것이다.

앞에서 말한 원칙들은 분명 중요하다. 하지만 코드를 쓰는 순간에 원칙을 하나하나 떠올리며 "이걸 분리할까 말까" 따지면 오히려 흐름이 끊긴다. 시합 중에 잽을 던지면서 팔꿈치 각도를 의식하면 타이밍을 놓치는 것과 같다.

코드를 쭉 짜다 보면 거부감이 올라오는 순간이 있다. "이 로직이 여기 있으면 안 될 것 같은데", "이 컴포넌트가 너무 많은 걸 알고 있는 것 같은데" 하는 느낌이다. 그 느낌이 추상화 신호이고, 그것을 자연스럽게 알아채고 반응하는 것이 체화다.

이 감각은 하루아침에 생기지 않는다. 여러 패턴을 배우고, 남의 코드를 많이 읽고, 직접 삽질을 해 봐야 생긴다. 나중에 동료가 "왜 이걸 분리했어?" 라고 물었을 때 "이건 OO 이라서 분리했어" 라고 자연스럽게 답할 수 있으면 체화한 것이다.

## 마치며

프로그래밍에서 추상화는 복잡한 것을 감춰 단순하게 보이게 하고, 코드를 읽는 사람이 필요한 맥락에만 집중하게 해 주는 일이다. 좋은 추상화를 위해 기억할 것을 다시 적으면 이렇다.

- 섣불리 추상화하지 않고, 분명한 신호가 보일 때 분리한다.
- 하나의 함수는 하나의 추상화 수준에서만 말한다.
- 이름과 타입으로 동작을 드러내서, 소스를 열어 보지 않아도 쓸 수 있게 한다.
- 입력의 자유도를 모듈의 목적과 쓰는 사람에 맞게 정한다.
- 잘못된 추상화 위에 덧붙이기보다 풀어헤치고 다시 시작한다.
- 이 모든 것이 의식하지 않아도 나오도록 여러 패턴을 몸에 익힌다.

알맞은 추상화 수준은 비즈니스 상황, 팀 구성, 프로젝트 성격에 따라 달라진다. 다만 추상화의 목적이 사람이 이해하기 좋은 코드를 만드는 것이라는 점은 변하지 않는다.

여러분도 각자의 코드에서 "이 추상화가 정말 맥락을 줄여 주고 있는가?" 를 한번 물어보면 좋겠다. 그 질문 하나로도 코드를 보는 눈이 조금은 달라질 것이다.

:::ref
- [article] [Evan Moon, 추상, 그리고 추상화](https://evan-moon.github.io/2023/01/15/what-is-abstract/)
- [docs] [React, Reusing Logic with Custom Hooks](https://react.dev/learn/reusing-logic-with-custom-hooks)
:::
