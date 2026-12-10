---
emoji: 🧠
title: "상태 관리"
seoTitle: "프론트엔드 상태 관리의 안목: 지역·전역·서버·폼·URL 7가지 범주와 React 설계 기준"
date: "2026-05-18"
updatedAt: '2026-12-10'
categories: 프론트엔드 상태관리 React 아키텍처
description: '프론트엔드 상태를 지역, 전역, 서버, 폼, URL, 외부 저장소, 가드 일곱 가지로 나누고, 종류마다 어디에 두고 무엇을 조심해야 하는지 정리했다. 마지막에는 상태를 하나 만들기 전에 스스로 던질 네 가지 질문으로 줄였다.'
keywords: "프론트엔드 상태관리, React 상태관리, TanStack Query, 서버 상태 클라이언트 상태, URL 상태, 폼 상태, State Colocation, 단일 진실 공급원"
---

이 글은 프론트엔드의 상태를 일곱 가지로 나누고, 종류마다 어디에 두고 무엇을 조심해야 하는지 정리한 글이다. 어떤 라이브러리가 더 좋은지 비교하지는 않는다. 마지막에는 상태를 하나 만들기 전에 던질 네 가지 질문으로 줄인다.

이 주제를 고른 이유는 단순하다. 필자가 프론트엔드 동료와 다른 직군의 동료들에게 "프론트엔드에서 제일 까다로운 작업이 뭐예요?" 라고 물을 때마다 가장 많이 들은 대답이 "상태 흐름 관리요" 였다.

요즘은 AI 가 코드를 대신 써 주므로 코드 한 줄 한 줄을 들여다보는 시간이 줄었다. 그래서 AI 가 만든 코드에서 상태가 엉뚱한 곳에 있는 것을 알아채는 눈이 더 필요하다고 필자는 생각한다.

## 상태란 무엇인가

상태는 화면에 영향을 주면서 시간에 따라 바뀌는 값이다.

[hoseung.me](https://blog.hoseung.me/2021-12-05-state-management) 의 글은 상태를 "UI에 영향을 줄 수 있는 모든 데이터"라고 설명한다. 좋아요 수, 장바구니 목록, 모달이 열렸는지, 입력값, 로그인한 사용자, 선택된 탭, 로딩 여부가 전부 상태다.

React 공식 문서는 상태를 ["컴포넌트의 기억"](https://react.dev/learn/state-a-components-memory)이라고 부른다. 컴포넌트가 다시 그려져도 값을 기억하고, 값이 바뀌면 React 에게 다시 그리라고 알리는 장치라는 뜻이다. 같은 컴포넌트가 페이지에 열 개 있으면 상태도 열 벌이 따로 생긴다.

그러니 바뀌지 않는 상수는 상태가 아니다. 빌드할 때 정해지는 디자인 토큰은 상태가 아니지만, 사용자가 켜고 끄는 다크 모드는 상태다.

상태가 꼭 컴포넌트 안에만 있는 것도 아니다. 쿠키, localStorage, URL 에 있는 값도 상태고, 서버에서 받아 와 들고 있는 데이터도 상태다.

## 상태가 까다로운 이유

상태가 까다로운 이유는 수많은 상태가 어디서 만들어지고, 누가 바꾸고, 언제 사라지는지를 한눈에 볼 수 없기 때문이다.

지금 일하는 서비스의 페이지 하나를 떠올려 보면 컴포넌트가 수십 개에서 수백 개다. 어떤 컴포넌트는 자기 상태를 갖고, 어떤 컴포넌트는 형제와 상태를 나눠 쓰고, 어떤 컴포넌트는 부모에게서 받는다. 새로고침해도 남아야 하는 상태가 있고, 탭을 닫으면 사라져야 하는 상태도 있다.

그래서 눈에 보이지 않는 연쇄가 생긴다. A 를 클릭하면 B 의 데이터가 다시 불러와지고, 그 때문에 C 가 닫히고, C 가 닫히면서 입력하던 폼 내용이 사라진다. 이 연쇄가 코드 어디에도 적혀 있지 않으면, 버그를 고칠 때 머릿속으로 다시 그려야 한다.

필자는 이 연쇄를 정리하는 첫걸음이 상태에 종류가 있다는 것을 아는 것이라고 본다.

## 상태의 일곱 가지 종류

가장 먼저 나눌 것은 서버 상태와 클라이언트 상태다.

[Kent C. Dodds](https://kentcdodds.com/blog/application-state-management-with-react) 는 상태를 서버의 정보를 빨리 쓰려고 들고 있는 것(Server Cache)과 화면 동작을 위해 화면에만 있는 것(UI State)으로 나눈다. [TanStack Query 문서](https://tanstack.com/query/latest/docs/framework/react/guides/does-this-replace-client-state)도 자신을 서버 상태 라이브러리로, Redux, MobX, Zustand 를 클라이언트 상태 라이브러리로 구분한다.

둘은 성격이 다르다.

서버 상태는 비동기로 오고, 다른 사용자가 바꿀 수 있고, 시간이 지나면 낡는다. 클라이언트 상태는 바로 바뀌고, 우리가 통제하고, 새로고침하면 처음 값으로 돌아간다.

이 둘을 같은 도구로 다루면 캐시를 언제 버릴지, 뒤에서 언제 다시 받을지 같은 코드를 전부 직접 짜야 한다.

필자는 여기서 더 나눠 일곱 가지로 본다. 이 일곱 가지는 기준이 하나가 아니라서 한 상태가 두 종류에 걸칠 수도 있다. 완벽한 분류표라기보다 상태를 어떻게 다룰지 정할 때 던지는 질문이라고 보면 된다.

- **지역 상태(Local State)**: 한 컴포넌트나 좁은 트리 안에서만 쓰는 상태
- **전역 상태(Global State)**: 앱 전체가 함께 쓰는 상태
- **서버 상태(Server State)**: 원본은 서버에 있고 클라이언트는 사본을 들고 있는 상태
- **폼 상태(Form State)**: 사용자가 입력하는 동안에만 있는 상태
- **URL 상태(URL State)**: 주소창에 있어서 공유할 수 있고 새로고침해도 남는 상태
- **외부 상태(External State)**: 쿠키, localStorage, sessionStorage, IndexedDB 처럼 React 밖에 있는 상태
- **상태 가드(State Guard)**: 상태 자체가 아니라, 상태를 보고 접근을 막거나 허용하는 로직

이 밖에 상태 머신으로 다뤄야 하는 복잡한 흐름이나 실시간 협업 상태도 있지만 이 글에서는 다루지 않는다.

## 지역 상태

지역 상태는 한 컴포넌트 안에서만 쓰고, 바깥에서는 알 필요도 알 권리도 없는 상태다. 모달이 열렸는지, 토글이 켜졌는지, 입력 중인 검색어 같은 것이다.

```tsx
function SearchBox() {
  const [query, setQuery] = useState("");
  return <input value={query} onChange={(e) => setQuery(e.target.value)} />;
}
```

지역 상태에서 어려운 것은 이 상태를 어느 컴포넌트에 둘지다.

두 형제 컴포넌트가 같은 값을 봐야 하면 상태를 공통 부모로 올려서 props 로 내려준다. 여기까지는 다들 자연스럽게 한다.

그런데 나중에 코드가 바뀌어 그 상태를 한 자식만 쓰게 돼도, 상태를 다시 그 자식으로 내리는 일은 잘 하지 않는다. [Kent C. Dodds 의 State Colocation](https://kentcdodds.com/blog/state-colocation-will-make-your-react-app-faster) 글이 짚는 문제가 이것이다.

그러면 부모에 자기와 상관없는 상태가 쌓이고, 그 상태가 바뀔 때마다 부모 아래 자식 전체가 다시 그려진다.

**그래서 상태는 그 상태를 쓰는 코드에 최대한 가까이 둔다.** 자식 하나만 쓰는 상태라면 그 자식 안으로 옮긴다. 그만큼 부모가 가벼워진다.

## 전역 상태

전역 상태는 앱 어디서나 읽을 수 있어야 하는 상태다. 로그인 정보, 테마, 언어, 알림이 후보다.

전역 상태를 하나 만들면 앱 어디서든 이 이름으로 이 값을 읽을 수 있다고 약속하는 셈이다. 어느 컴포넌트가 이 값에 기대고 있는지 코드에 드러나지 않으므로, 앱 전체에 보이지 않는 연결이 하나 더 생긴다. 그래서 전역 상태를 만들기 전에는 정말 앱 전체가 써야 하는지 한 번 더 의심한다.

## 서버 상태

서버 상태가 까다로운 이유는 데이터의 성격에 있다.

API 로 받은 데이터를 `useState` 에 넣고 로딩과 에러를 boolean 으로 직접 관리하다 보면, 화면마다 같은 코드를 반복해서 쓰게 된다. TanStack 을 만든 Tanner Linsley 는 클라이언트 상태가 동기적이고 예측할 수 있다고 말한다. 반면 서버 상태는 비동기로 오고 여러 컴포넌트가 함께 쓰므로, 캐시와 다시 받기와 에러를 신중히 다뤄야 한다. 그래서 둘을 같은 도구로 다루지 않는다.

클라이언트가 들고 있는 서버 데이터는 어느 순간 찍어 둔 사진이다. 시간이 지나면 서버의 실제 값과 달라진다. 요청은 실패할 수도 있어서 기다리는 중, 실패, 성공 같은 상태가 따로 붙는다.

무엇보다 응답이 보낸 순서대로 돌아온다는 보장이 없다. 검색창에 "react" 를 빠르게 치면 r, re, rea, reac, react 요청이 차례로 나간다. 그런데 "react" 의 응답이 먼저 오고 "rea" 의 응답이 나중에 오면, 화면에는 "rea" 의 결과가 남는다. 이 문제를 막으려면 이전 요청을 취소하거나 요청마다 번호를 붙이는 코드를 매번 짜야 한다.

## 폼 상태

폼 상태는 입력하는 동안 아주 자주 바뀌고, 제출하고 나면 대개 사라진다. 다른 곳과 공유하지도 않고, 저장할 곳도 대부분 없다.

문제는 자주 바뀐다는 점이다. 키를 누를 때마다 화면을 다시 그리면, 큰 폼에서는 입력이 느려지는 게 눈에 보인다. 게다가 폼에는 값만 있는 게 아니다. 검증, 수정했는지 여부, 제출 중인지, 에러 메시지, 몇 단계까지 왔는지가 한 폼 안에 같이 있다.

여러 단계로 나뉜 결제 폼이라면 사용자는 중간에 새로고침해도 진행한 단계가 남아 있기를 기대한다. `useState` 에만 두면 새로고침에 다 날아간다. 그래서 탭 안에서만 남기면 되는 값은 sessionStorage 에, 공유해야 하는 단계는 URL 에 둔다. 폼 상태는 이렇게 얼마나 오래 남아야 하는지에 따라 외부 상태나 URL 상태와 함께 쓰인다.

## URL 상태

검색 페이지에서 카테고리, 정렬, 페이지 번호를 고르는 상황을 생각해 보자. 이 값을 `useState` 에 두면 세 가지 문제가 생긴다.

- 새로고침하면 필터가 처음으로 돌아간다
- 주소를 친구에게 보내도 친구는 필터가 없는 페이지를 본다
- 뒤로 가기를 눌러도 이전 필터로 돌아가지 않는다

**이런 값은 URL 에 넣는다.** URL 은 새로고침, 공유, 뒤로 가기를 따로 코드를 짜지 않아도 처리해 준다.

```
/products?category=shoes&sort=price-desc&page=2
```

이 주소 한 줄에 "신발 카테고리를 가격 높은 순으로 정렬한 2페이지" 가 다 들어 있다.

다만 URL 은 누구에게나 보이는 곳이다. 비밀번호나 인증 토큰처럼 남에게 보여서는 안 되는 값은 넣지 않는다.

입력할 때마다 바뀌는 검색어를 그대로 URL 에 넣으면 방문 기록이 글자 수만큼 쌓인다. 이럴 때는 입력이 멈춘 뒤에 반영하거나, 새 기록을 쌓는 `push` 대신 지금 기록을 바꾸는 `replace` 를 쓴다.

URL 의 값은 항상 문자열이다. 숫자나 배열을 넣으려면 문자열로 바꾸고 다시 되돌리는 코드가 필요하고, 한글이나 `&` 같은 글자는 [정해진 규칙대로 바꿔 적어야](https://developer.mozilla.org/en-US/docs/Web/API/URLSearchParams) 한다. 이걸 매번 손으로 짜면 버그가 생기기 쉽다.

```tsx
const params = new URLSearchParams(location.search);
const page = Number(params.get("page") ?? "1");
params.set("page", String(page + 1));
navigate(`?${params.toString()}`);

const [page, setPage] = useQueryState("page", parseAsInteger.withDefault(1));
```

위의 네 줄이 손으로 짠 코드고, 마지막 한 줄이 [nuqs](https://nuqs.dev/) 를 쓴 코드다. nuqs 는 `parseAsInteger` 같은 파서가 문자열 변환과 타입을 맡는다. Next.js, React Router, TanStack Router, Remix 같은 대부분의 환경에서 쓸 수 있다.

URL 에는 길이 제한도 있다. 서버, 브라우저, 공유 미리보기를 만드는 서비스마다 받아 주는 길이가 다르고 생각보다 짧게 잘리는 곳도 있다. 그래서 URL 에는 공유해야 하는 핵심 필터만 두고, 나머지는 sessionStorage 나 서버에 맡긴다.

## 외부 상태

외부 상태는 쿠키, localStorage, sessionStorage, IndexedDB 처럼 React 밖에 있는 상태다. React 가 컴포넌트를 지웠다 다시 그려도 이 값들은 그대로 남는다.

어느 저장소를 쓸지는 얼마나 오래 남아야 하는지, 얼마나 큰지, 바로 읽을 수 있어야 하는지, 보안이 필요한지를 보고 고른다.

- **인증 토큰**: [OWASP](https://owasp.org/www-community/HttpOnly) 는 자바스크립트가 읽을 수 없는 HttpOnly, Secure 쿠키를 먼저 권한다. localStorage 는 자바스크립트로 읽히므로, 악성 스크립트가 들어오면 토큰을 그대로 가져간다
- **오래 남아야 하고 민감하지 않은 값**: localStorage 에 둔다
- **탭을 닫으면 사라져도 되는 값**: sessionStorage 에 둔다
- **오프라인 캐시, 큰 데이터, 파일**: IndexedDB 에 둔다

쿠키와 localStorage, sessionStorage 는 문자열만 저장한다. 객체를 넣으려면 `JSON.stringify` 로 바꿨다가 `JSON.parse` 로 되돌려야 하는데, 이때 값이 바뀌거나 사라진다.

```ts
JSON.stringify({ when: new Date() });
// → { "when": "2026-05-19T..." } — Date becomes a string

JSON.stringify({ map: new Map([["a", 1]]) });
// → { "map": {} } — Map is lost entirely

JSON.stringify({ value: undefined });
// → "{}" — the undefined field is omitted
```

`Date` 는 문자열이 되고, `Map`, `Set`, `undefined` 는 사라진다. `BigInt` 는 아예 에러가 난다. 그래서 외부 저장소에 객체를 넣을 때는 어떤 값이 깨지는지 알고 있어야 하고, 필요하면 변환 코드를 한 겹 둔다.

더 큰 문제는 React 가 외부 상태의 변화를 모른다는 것이다. localStorage 에 값을 써도 컴포넌트는 다시 그려지지 않는다. 이를 풀어 주는 방법은 보통 셋이다.

- **커스텀 훅**: `useLocalStorage` 같은 훅으로 감싸 React 상태와 맞춘다. 가볍지만 여러 탭이나 서버 렌더링 같은 경우를 직접 처리해야 한다
- **`useSyncExternalStore`**: React 18 에 들어온 훅으로, React 밖의 값을 읽을 때 화면의 일부만 옛 값을 보여 주는 문제를 막아 준다
- **라이브러리 기능**: Zustand 의 `persist`, Jotai 의 `atomWithStorage` 처럼 상태 라이브러리가 저장소 연동을 기본으로 제공한다

**외부 상태를 React 로 가져오면 둘을 맞추는 책임은 우리에게 온다.** 다른 탭에서 값을 바꾸거나, 서버가 쿠키를 바꾸거나, 사용자가 개발자 도구에서 localStorage 를 직접 고칠 수 있다. 이런 경우에 큰 버그가 자주 생긴다.

## 상태 가드

상태 가드는 상태를 보고 화면 이동이나 실행을 막거나 허용하는 로직이다. 가장 흔한 예가 로그인하지 않은 사용자를 막는 인증 가드다.

```tsx
function ProtectedRoute({ children }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) return <Spinner />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
}
```

이 밖에도 특정 역할만 들여보내는 권한 가드, 진입 경로를 나누는 흐름 가드, 앞 단계를 마쳐야 다음 단계를 여는 검증 가드가 있다.

가드는 한 곳에 몰리기 쉽다. 컴포넌트 하나에 "로그인 안 했으면 로그인 페이지로, 권한 없으면 403 으로, 장바구니가 비었으면 상품 페이지로, 정지된 사용자면 안내 페이지로" 가 다 들어간다. 이렇게 커지면 어떤 조건에서 막혔는지 찾기 어렵다.

**그래서 가드 하나는 한 가지만 검사하고, 여러 가드는 감싸서 합친다.** 아래처럼 쓴다.

```tsx
<AuthGuard>
  <RoleGuard role="admin">
    <FlowGuard require={["cartHasItems"]}>
      <CheckoutPage />
    </FlowGuard>
  </RoleGuard>
</AuthGuard>
```

이렇게 하면 새 가드를 더할 때 기존 가드를 고치지 않아도 된다.

가드를 짤 때는 막는 것보다 막은 뒤 어디로 보낼지를 더 고민해야 한다. 막기만 하고 보낼 곳이 없으면 사용자는 흰 화면이나 끝나지 않는 로딩을 보게 된다.

가장 흔한 버그는 검사가 끝나기 전에 보호된 화면이 잠깐 보이는 것이다. 로그인 확인은 대부분 서버에 물어봐야 해서 시간이 걸리고, 그동안 `isAuthenticated` 는 잠시 `false` 다. 로딩 중인 경우를 따로 처리하지 않으면 그 틈에 보호된 화면이 보이거나, 로그인한 사용자가 로그인 페이지로 잘못 보내진다.

```tsx
// Ignores loading and handles only missing data => incorrect
if (!user) return <Navigate to="/login" />;

// Treat loading as a first-class state (early return) => correct
if (isLoading) return <Spinner />;
if (!user) return <Navigate to="/login" replace />;
return children;
```

권한 가드에는 흔히 두 가지 방식을 쓴다.

- **RBAC**: 역할 단위로 권한을 준다. 단순하지만 역할을 잘게 나눌수록 역할 수가 크게 늘어난다
- **ABAC**: "작성자이거나 같은 팀이거나 admin 이면" 처럼 속성을 조합해 권한을 정한다. 표현은 자유롭지만 만들고 고치기 어렵다

[TanStack Router 의 RBAC 가이드](https://tanstack.com/router/v1/docs/framework/react/how-to/setup-rbac)처럼 라우터에서 화면에 들어가기 전에 권한을 검사하는 방식을 권한다. 권한 검사를 코드 곳곳에 흩어 두지 않고 역할과 권한 목록이라는 데이터로 두면, 정책이 바뀌어도 데이터만 고치면 된다.

## 마무리

상태 관리가 어려운 이유는 상태에 종류가 있고, 종류마다 다른 도구와 다른 생각이 필요하다는 것을 자주 잊기 때문이다.

지역 상태는 쓰는 곳 가까이 두고, 전역 상태는 정말 전역이어야 하는지 한 번 더 의심한다. 서버 상태는 서버 데이터의 사본으로 다루고, 폼은 얼마나 오래 남아야 하는지에 맞는 곳에 둔다. 공유해야 하는 값은 URL 에 넣고, 외부 저장소는 맞추는 책임이 우리에게 있다는 것을 기억한다. 가드는 하나씩 작게 나눠 합친다.

이것을 네 가지 질문으로 줄이면 이렇다.

- 이 데이터의 원본은 어디에 있는가?
- 이 값은 계산할 수 있는가, 정말 저장해야 하는가?
- 이 상태들의 조합 중 나올 수 없는 조합이 있는가?
- 이 상태는 정말 이 자리에 있어야 하는가?

AI 에게 "여기에 `useState` 하나 더 만들어 줘" 라고 시키기는 쉽다. 하지만 그 한 줄이 앱의 보이지 않는 연쇄에 무엇을 더하는지는 코드를 읽는 사람만 안다. 다음에 `useState` 를 한 줄 쓰기 전에 "이건 어떤 종류의 상태일까?" 하고 한 번 멈춰 보기를 바란다.

:::ref
- [docs] [React, Choosing the State Structure](https://react.dev/learn/choosing-the-state-structure)
- [docs] [React, You Probably Don't Need Derived State](https://legacy.reactjs.org/blog/2018/06/07/you-probably-dont-need-derived-state.html)
- [docs] [XState](https://xstate.js.org/)
:::
