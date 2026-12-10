---
emoji: 📅
title: 'Kalyx'
seoTitle: 'React DatePicker timezone 하루 밀림을 막는 headless 라이브러리 Kalyx 설계'
date: '2026-06-17'
updatedAt: '2026-12-10'
categories: 라이브러리 React DatePicker 오픈소스
description: 'React headless DatePicker Kalyx를 만들고 다시 확인해 보니, 남은 차이는 기능 수나 크기보다 값을 다루는 방식이었다. 날짜를 UTC 시각 문자열로 고정하고 모든 timezone에서 테스트한 과정과 그 비용을 정리했다.'
keywords: 'Kalyx, React DatePicker, headless DatePicker, React DatePicker timezone, ISO 8601 UTC, DST 버그, fast-check 속성 테스트, react-day-picker 비교'
---

필자는 React 날짜 선택 라이브러리 [Kalyx](https://github.com/jiji-hoon96/kalyx)를 만들었다. 처음에는 "일곱 picker를 하나의 API로, 경쟁 라이브러리의 calendar 하나보다 작게"를 내세웠는데, 다시 확인해 보니 절반은 틀렸고 절반은 차별점이 아니었다. 이 글은 2026년 6월에 쓴 회고를 다시 쓴 것이다.

남은 차이는 값을 다루는 방식이다. Kalyx는 날짜를 항상 UTC 시각 문자열 하나로 주고받고, 달력의 칸과 실제 시각을 서로 바꾸는 일을 함수 두 개에만 맡긴다. 그리고 그 변환이 모든 timezone에서 맞는지 테스트로 확인한다. 이 글은 그렇게 정한 이유와, 그것을 지키는 데 든 비용을 정리한 것이다.

Kalyx는 headless 라이브러리다. 스타일 없이 동작만 제공하고, 모양은 쓰는 쪽이 정한다.

## 만든 이유

만든 이유는 두 가지였다. 쓰기 어려운 날짜 라이브러리를 더 단순하게 쓰고 싶었고, 그런 라이브러리가 안에서 어떻게 만들어지는지 공부하고 싶었다.

쓰기 어려웠던 첫 번째 지점은 기능을 prop으로 켜는 방식이다. react-datepicker는 시간 선택을 `showTimeSelect`, 월 선택을 `showMonthYearPicker`, 범위 선택을 `selectsRange`로 켠다. 한 컴포넌트가 prop 조합에 따라 다른 물건이 되니, 쓰는 쪽은 prop 이름만 보고 지금 어떤 조합인지 떠올려야 한다. 타입도 그만큼 복잡해져서 `selectsRange` 값에 따라 `onChange`가 받는 값의 모양이 달라진다.

필자는 "입력 칸, popover, calendar"가 JSX 구조만 보고 읽히길 원했다.

두 번째는 날짜가 하루씩 밀리는 문제다. react-datepicker와 react-day-picker는 JavaScript의 `Date`를 주고받는데, `Date`는 코드를 실행하는 컴퓨터의 timezone으로 해석된다. 서울에서 4월 15일을 고르면 `new Date(2026, 3, 15)`가 되고, 이것을 서버로 보내려고 `toISOString()`으로 바꾸면 `2026-04-14T15:00:00.000Z`가 된다. 4월 15일을 골랐는데 서버에는 14일로 보인다.

react-datepicker의 ["Date Selected is One Day Off"](https://github.com/Hacker0x01/react-datepicker/issues/1018) 이슈는 2017년 9월에 열려 2025년 12월에야 닫혔다.

Ark UI와 React Aria는 이 문제를 피하려고 `@internationalized/date`라는 라이브러리의 날짜 객체를 쓴다. 뜻은 정확하지만, 폼 상태와 서버 응답이 전부 문자열인 앱에서는 주고받을 때마다 변환 코드를 써야 한다.

날짜 선택은 작아 보이지만 달력 계산, 언어별 표기, timezone과 서머타임, 키보드 조작이 전부 들어 있다. 만들면서 이것들을 배우고, 값이 어디서 바뀌는지 설명할 수 있는 라이브러리를 만드는 것을 목표로 잡았다.

## 이미 있던 선택지

만들기 시작할 때 필자는 headless이면서 여러 종류의 picker를 갖춘 라이브러리가 없다고 믿었다. 다시 조사해 보니 그 전제가 틀렸다. Ark UI와 React Aria가 이미 그런 라이브러리다.

[Ark UI](https://ark-ui.com/docs/components/date-picker)는 `DatePicker.Root`처럼 부품을 조립하는 API로 단일, 다중, 범위 선택과 월, 연 단위 선택을 제공한다. [React Aria](https://react-aria.adobe.com/DatePicker)는 Adobe가 접근성을 중심에 두고 만든 구현이다. 그래서 Kalyx가 설 자리는 처음 생각보다 좁다.

| 라이브러리 | headless | 값 타입 | 시간 입력 |
| --- | --- | --- | --- |
| react-day-picker | 아니오 | `Date` | 없음 |
| react-datepicker | 아니오 | `Date` | `showTimeSelect` |
| MUI X | 아니오 | adapter 객체 | TimePicker |
| Ark UI | 예 | `@internationalized/date` | 별도 `DateInput` |
| React Aria | 예 | `@internationalized/date` | `TimeField` |
| Kalyx | 예 | ISO 8601 UTC 문자열 | 목록에서 고르는 TimePicker |

Ark UI, React Aria와 비교하면 차이는 둘이다. Kalyx는 값을 JSON에 그대로 실리는 UTC 시각 문자열로 주고받고, 시간은 목록에서 고르게 한다. 다른 둘은 날짜 객체를 쓰고, 시간은 시와 분 칸에 직접 입력하게 한다.

다만 "값이 문자열이라 좋다"는 약한 주장이다. `@internationalized/date`의 객체도 `toString()` 한 번이면 문자열이 된다. Kalyx가 정말 다른 점은 그 문자열이 항상 실제 시각을 가리키고 달력의 칸과 섞이지 않는다는 약속, 그리고 그 약속을 지키는 테스트에 있다. 이 부분은 다음 절에서 설명한다.

번들 크기도 다시 쟀다. README 배지에 적은 약 19.5KB는 Kalyx 파일 하나의 크기였고, Kalyx가 가져다 쓰는 다른 라이브러리는 빠져 있었다. 그 숫자를 의존성까지 포함한 다른 라이브러리의 크기 옆에 세워 둔 것이다. 그래서 앱에서 import 한 줄을 추가했을 때 번들이 얼마나 커지는지로 모두 다시 쟀다.

![같은 방법으로 잰 번들 크기. Kalyx DatePicker 18.9KB, react-day-picker 20.0KB, Kalyx 전부 25.6KB, Ark UI 42.7KB, react-datepicker 45.4KB, React Aria 75.3KB, MUI X 113.1KB 순이다](1.png?w=720)

같은 방법으로 재면 Kalyx의 DatePicker 하나(18.9KB)는 react-day-picker(20.0KB)와 비슷하고, 일곱 종 전부(25.6KB)는 그보다 크다. 일곱 picker가 다른 라이브러리의 calendar 하나보다 작다는 처음 주장은 틀렸다. 크기는 Kalyx를 고를 이유가 되지 못한다.

## Kalyx의 값 모델

Kalyx는 모든 입력과 출력을 UTC 시각 문자열로 주고받는다. 쓰는 쪽에서는 이렇게 생겼다. `value`와 `onChange`는 문자열이고, `displayTimezone`은 어느 지역의 달력으로 보여줄지 정한다.

```tsx
<DatePicker value={iso} onChange={setIso} displayTimezone="America/New_York">
  <DatePicker.Input />
  <DatePicker.Popover>
    <DatePicker.Calendar />
  </DatePicker.Popover>
</DatePicker>
```

### 달력의 칸과 실제 시각

Kalyx 안에는 모양은 같지만 뜻이 다른 문자열 두 종류가 다닌다.

하나는 달력의 칸이다. 1월 15일 칸은 `2026-01-15T00:00:00.000Z`로 적지만, 여기에는 timezone이 없다. 그냥 "1월 15일"이라는 칸의 이름이다. 이 글에서는 이것을 **좌표**라고 부른다.

다른 하나는 `onChange`로 나가는 값으로, 그 지역에서 그날 0시가 되는 실제 시각이다. 이것을 **시점**이라고 부른다. 같은 1월 15일이 뉴욕에서는 `2026-01-15T05:00:00.000Z`, 서울에서는 `2026-01-14T15:00:00.000Z`다.

![좌표 2026-01-15T00:00:00.000Z가 뉴욕과 서울의 시점으로 바뀌었다가 다시 좌표로 돌아오는 그림](2.png?w=720)

둘을 바꾸는 함수는 `@kalyx/core`의 두 개뿐이다. 좌표를 시점으로 바꾸는 `civilMidnightFromUtcDay`와, 시점을 좌표로 되돌리는 `calendarDayFromInstant`다. 사용자가 칸을 골라 값을 내보낼 때는 좌표를 시점으로 바꾸고, 저장된 값으로 어느 달을 보여줄지 정할 때는 시점을 좌표로 바꾼다. 날짜를 고르거나 보여줄 달을 정하는 코드는 모두 이 둘 중 하나를 거친다.

이 약속은 테스트로 지킨다. 어떤 날짜든, 어떤 지역이든 좌표를 시점으로 바꿨다가 다시 좌표로 되돌리면 처음 값이 나와야 한다.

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

[fast-check](https://fast-check.dev/)는 입력을 무작위로 만들어 같은 검사를 여러 번 돌리는 테스트 도구다. 이 테스트는 2020년에서 2045년 사이의 날짜를 무작위로 만들어, 카트만두(+5:45)나 키리티마티(+14)처럼 까다로운 지역 14곳과 묶어 300번 검사한다. 바로 다음 테스트는 실행 환경이 아는 모든 timezone에 대해 같은 검사를 한다. 필자의 컴퓨터에서는 418개였다.

라이브러리가 알아서 고쳐 주지 못하는 부분도 있다. 사용자가 `"2026-01-15T00:00:00.000Z"`를 넘기면, 그것이 좌표인지 시점인지 문자열만 보고는 알 수 없다. 이미 시점인 서울 값 `2026-01-14T15:00:00.000Z`를 좌표로 착각해 한 번 더 바꾸면 `2026-01-13T15:00:00.000Z`가 되고, 화면을 다시 그릴 때마다 하루씩 계속 밀린다.

그래서 자동으로 고치는 것을 포기하고 문서에 약속으로 적었다. 쓰는 쪽은 picker가 내보낸 값을 그대로 다시 넘겨야 한다. 쓰는 쪽에 떠넘긴 비용이고, 좌표와 시점이 타입으로는 똑같은 `string`이라 컴파일러도 막아 주지 못한다.

### 서머타임 처리

좌표를 시점으로 바꾸려면 그 지역의 그날 0시가 UTC로 언제인지 알아야 한다. 서머타임이 있는 지역에서는 이것이 까다롭다. 서머타임이 시작하는 날에는 시계가 한 시간을 건너뛰어 존재하지 않는 시각이 생기고, 끝나는 날에는 같은 시각이 두 번 온다.

Kalyx는 다른 라이브러리 없이 브라우저에 들어 있는 `Intl.DateTimeFormat`만으로 이것을 푼다. 원하는 시각의 하루 전과 하루 뒤에서 그 지역과 UTC의 시차를 읽는다. 두 값이 같으면 그 사이에 서머타임 전환이 없으니 바로 답이 나온다. 다르면 전환이 끼어 있다는 뜻이라 두 후보를 다시 확인한다.

규칙은 두 가지다. 없는 시각은 건너뛴 만큼 앞으로 민다. 두 번 오는 시각은 이른 쪽을 고른다. 뉴욕에서 2026년 3월 8일 2시 30분을 요청하면 3시 30분이 되고, 11월 1일 1시 30분을 요청하면 두 번 오는 1시 30분 중 첫 번째가 된다. 이 규칙은 JavaScript의 새 날짜 API인 [Temporal의 기본 규칙](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal/ZonedDateTime)과 같다.

### 문자열로 주고받는 adapter

timezone 계산은 Kalyx가 직접 하고, 날짜 더하기나 문자열 해석 같은 나머지 일은 date-fns, dayjs, luxon 같은 날짜 라이브러리에 맡긴다. 둘을 잇는 부분을 adapter라고 부르는데, Kalyx의 adapter는 날짜를 전부 ISO 문자열로 주고받는다. timezone이 필요한 계산은 adapter도 Kalyx에 다시 넘기므로, 어떤 날짜 라이브러리를 쓰든 timezone 계산은 같은 코드에서 나온다.

이 방식에는 대가가 있었다. 필자는 2026년 6월에 Temporal adapter를 접었다. Temporal의 장점은 "날짜만"(`PlainDate`)과 "특정 순간"(`Instant`)을 서로 다른 타입으로 나누는 데 있다. 그런데 adapter가 문자열로 주고받으면 그 구분이 넘어오지 못한다.

돌아보면 앞에서 본 "좌표와 시점이 같은 `string`" 문제가 바로 Temporal이 타입으로 푸는 문제다. 문자열로 주고받기로 해서 날짜 라이브러리는 쉽게 바꿀 수 있게 됐지만, 그 문제를 타입으로 풀 길은 막혔다.

### 일곱 picker와 컨텍스트 세 개

Kalyx의 picker는 DatePicker, RangePicker, TimePicker, DateTimePicker, MonthPicker, YearPicker, WeekPicker 일곱 종이지만 하나씩 따로 만든 것이 아니다. 상태를 나눠 주는 React 컨텍스트는 날짜, 범위, 시간 세 개뿐이다.

MonthPicker는 DatePicker에 "월 단위로 고른다"는 설정을 넘긴 것이고, WeekPicker는 RangePicker의 달력을 주 단위로 고르게 한 것이다. DateTimePicker는 날짜와 시간 컨텍스트를 겹쳐 쓴다.

그래서 한 곳을 고치면 그 부품을 쓰는 picker 전부가 고쳐지고, 한 곳에 결함이 있으면 전부에 퍼진다. DatePicker 하나(18.9KB)가 일곱 종 전부(25.6KB)와 크게 차이 나지 않는 것도 대부분을 나눠 쓰기 때문이다.

## 약속을 지키는 데 든 비용

1.0 이후 석 달은 새 기능보다 이 약속을 확인하는 데 썼다. 그동안 평범한 예제 테스트로는 지나갔을 결함이 세 번 나왔다.

### 시드니의 서머타임 시작일

첫 번째는 무작위 테스트가 찾았다. "그 지역의 하루 시작을 구하면 0시 정각이 나와야 한다"는 검사가 시드니에서 깨졌다.

시드니는 2034년 10월 1일 2시에 서머타임이 시작된다. 그날 0시는 아직 서머타임 전인데, 당시 코드는 시차를 한 번만 읽었고 하필 서머타임이 시작된 뒤의 시차를 읽었다. 그래서 10월 1일 0시 대신 전날 23시를 돌려줬다. 이 경우는 회귀 테스트로 남겨 뒀다.

### 서울에서만 통과하던 테스트

두 번째는 2026년 8월 3일 코드 교차 검토에서 나왔다. 달력에서 선택된 칸을 표시하는 코드가 변환을 두 번 하고 있었다. 칸은 이미 좌표인데 그것을 한 번 더 바꾼 것이다. 1월 15일을 고르면 이렇게 됐다.

| 지역 | 저장값 | 선택 표시된 칸 |
| --- | --- | --- |
| `Asia/Seoul` (+9) | `2026-01-14T15:00:00.000Z` | 15일 (맞음) |
| `America/New_York` (-5) | `2026-01-15T05:00:00.000Z` | 16일 (틀림) |

서울처럼 UTC보다 시계가 앞선 지역에서는 두 번의 밀림이 서로 상쇄돼 우연히 맞았는데, 기존 테스트는 서울만 확인하고 있었다. 같은 검토에서 반대 방향 실수도 나왔다. 서울에서 1월 1일을 값으로 주면 12월 달력이 열렸다.

두 실수 모두 같은 규칙을 어겼다. 변환은 방향마다 정해진 함수로 한 번만 해야 한다. 이 일 뒤로 core의 왕복 테스트를 대표 지역 몇 곳에서 실행 환경이 아는 지역 전부로 넓혔다. React 쪽 컴포넌트 테스트는 아직 `America/New_York` 같은 대표 지역을 쓴다.

### 런던의 1시 30분

세 번째는 이 글을 다시 쓰면서 서머타임 처리를 다른 지역으로 넓혀 확인하다가 나왔다. 1.4.7은 런던에서 서머타임이 끝나는 2026년 10월 25일 1시 30분을 요청하면, 두 번 오는 1시 30분 중 늦은 쪽을 골랐다. 규칙대로라면 이른 쪽이어야 한다.

418개 지역의 2020~2045년 서머타임 전환을 Temporal 구현과 하나씩 대조해 보니, 같은 시각이 두 번 오는 전환 3,395건 중 1,908건에서 늦은 쪽을 골랐다. 시계가 UTC보다 늦은 뉴욕에서는 우연히 맞았다. 이번에도 테스트가 한쪽 지역에 몰려 있었던 것이다.

[#226](https://github.com/jiji-hoon96/kalyx/pull/226)에서 하루 전과 하루 뒤의 시차를 읽도록 고쳐 `@kalyx/core` 1.4.8로 배포했고, 같은 대조를 테스트로 남겼다. 앞의 서머타임 처리 설명은 고친 뒤의 방식이다.

### 정확성에 쓴 3KB

이 수정들에는 코드가 들었다. Kalyx는 번들 크기에 상한을 두고, 상한을 넘기는 PR은 CI에서 실패한다. 2026년 8월에 timezone 처리를 전면 수정하면서 이 상한을 17KB에서 20KB로 한 번에 올렸다. 2026년 9월 기준으로 남은 여유는 221B라서, 다음 기능은 다른 곳에서 바이트를 줄여야 들어올 수 있다.

크기는 README 배지에 걸어 둔 자랑거리였다. 그래도 뉴욕에서 날짜가 하루씩 밀리는 picker는 작아도 쓸 수 없다. **작은 것과 맞는 것 중 하나를 골라야 한다면 맞는 쪽을 고른다.**

## 처음 생각과 달라진 결론

필자가 원한 것은 복잡한 날짜 라이브러리를 단순하게 쓰는 것이었다. 만들고 보니 조립형 API와 headless 라이브러리는 이미 있었다. 남은 차이는 더 안쪽에 있었다. Kalyx는 값을 실제 시각 하나로 고정하고, 달력 칸과 시각 사이의 변환을 함수 두 개로 좁히고, 그 변환을 모든 timezone에서 테스트로 확인한다.

공부로서 가장 크게 배운 것은 "맞다"를 말하는 방법이었다. 처음 글의 번들 비교는 서로 다른 것을 재고 있었고, 서울에서 통과하던 테스트는 뉴욕에서 틀리고 있었다. 무엇을 어떤 범위에서 확인했는지 함께 적지 않으면 숫자는 쉽게 자랑이 된다.

한계도 있다. 메인테이너는 필자 한 명이고, React 19에서만 동작하며, `@kalyx/react`의 npm 다운로드는 2026년 9월 5일부터 11일까지 200회였다. 좌표와 시점을 타입으로 가르지 못하는 문제는 문서로만 막고 있다. 접근성은 키보드 탐색과 자동 접근성 검사를 갖췄지만, React Aria만큼 검증됐다고 말할 근거는 아직 없다.

그래서 이미 MUI를 쓰는 앱이라면 MUI X를, 검증된 접근성이 우선이라면 React Aria를, 달력 하나만 필요하면 react-day-picker를 먼저 보는 편이 맞다. 값이 JSON으로 오가는 폼에서 날짜가 하루씩 밀리는 문제를 겪어 봤다면 그때 Kalyx를 살펴봐 주면 좋겠다. 더 좋은 방법을 알고 있다면 GitHub Issue로 알려 주면 감사하겠다.

```bash
pnpm add @kalyx/react
```

문서 사이트의 [Playground](https://kalyx-docs-site.vercel.app/playground)에서 일곱 picker와 언어, timezone 설정을 직접 바꿔 볼 수 있다.

:::ref

- [docs] [Kalyx 공식 문서 사이트](https://kalyx-docs-site.vercel.app/)

- [docs] [MUI, Date and Time Pickers Timezone](https://mui.com/x/react-date-pickers/timezone/)

- [docs] [Floating UI 공식 문서](https://floating-ui.com/)

:::
