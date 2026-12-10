---
emoji: 🛠️
title: 'Toss Frontend Fundamentals 모의고사 2회차 리팩토링 후기'
seoTitle: 'Toss Frontend Fundamentals 2회차 리팩토링: 컴포넌트 분리와 도메인 로직 추출'
date: '2026-03-28'
updatedAt: '2026-12-10'
categories: 프론트엔드 React 리팩토링
description: 'Toss Frontend Fundamentals 모의고사 2회차에서 회의실 예약 앱을 이틀 동안 리팩토링했다. 서버 코드와 유틸, 도메인 모델, 컴포넌트 순으로 나눈 이유와 함수 이름으로 추상화를 정한 기준, URL 을 상태로 쓴 판단을 정리했다.'
keywords: "Toss Frontend Fundamentals, 프론트엔드 리팩토링, React 컴포넌트 분리, 코드 리뷰, 토스 모의고사, 프론트엔드 설계"
---

토스가 공개한 Frontend Fundamentals 모의고사 2회차에서 회의실 예약 앱을 이틀 동안 리팩토링했다. 한 파일에 수백 줄씩 몰려 있던 두 페이지를 서버 코드와 유틸, 도메인 모델, 컴포넌트 순서로 나눴다. 이 글은 그 순서를 고른 이유와, 어디까지 추상화할지 정한 기준을 정리한 것이다.

필자는 평소 코드 리뷰와 리팩토링에 관심이 있었다. 이 과제는 회의실 예약 앱이 주어지고 그것을 리팩토링하는 형식이었다. 테스트 코드가 함께 있어서, 고치는 도중에 기능이 깨졌는지 바로 확인할 수 있었다.

## 처음 본 코드

코드를 열고 가장 먼저 테스트 스펙을 읽었다. 이 앱이 무엇을 해야 하는지 가장 정직하게 알려주는 문서가 테스트이기 때문이다. `App.easy.spec.tsx` 와 `App.hard.spec.tsx` 를 훑으며 전체 요구사항을 파악했다.

실제 코드에서는 두 컴포넌트가 눈에 들어왔다.

- `ReservationStatusPage` 는 385줄이었다. 날짜 선택, 타임라인, 예약 상세 툴팁, 내 예약 목록, 취소 기능이 한 파일에 전부 들어 있었다.
- `RoomBookingPage` 는 300여 줄이었다. 필터, 방 목록, 예약 생성, URL 파라미터 동기화가 한데 얽혀 있었다.

바로 고치기 전에 코드를 성격별로 먼저 나눠 봤다. 비즈니스 정보를 담은 코드, 유틸 성격의 코드, 서버 상태를 다루는 코드, 화면만 그리는 코드를 구분했다.

```typescript
// 도메인 정보: 장비 라벨, 타임 슬롯 등 비즈니스 상수
const EQUIPMENT_LABELS: Record<string, string> = {
  tv: 'TV', whiteboard: '화이트보드', video: '화상장비', speaker: '스피커',
};

// 유틸리티: 날짜 포맷, 시간 변환
function formatDate(date: Date): string { ... }
function timeToMinutes(time: string): number { ... }

// 서버 상태: 인라인 useQuery, useMutation 호출
const { data: rooms = [] } = useQuery(['rooms'], getRooms);
const { data: reservations = [] } = useQuery(['reservations', date], () => getReservations(date));

// UI + 비즈니스 로직 혼재: 필터링, 정렬, 충돌 감지가 JSX 사이에 산재
```

이렇게 나눠 두니 어디부터 손댈지가 보였다. 영역마다 주석으로 개선 방향을 메모해 뒀다. (지금 회사에 입사했을 때 jquery 기반 프로젝트를 마이그레이션 하던 때와 비슷한 기분이었다)

## 리팩토링 순서

리팩토링은 이 순서로 하기로 했다.

1. **서버 코드 핸들링**: query, mutation 분리
2. **도메인 로직 분리**: Equipment, Room, Reservation 모델
3. **타입 선언**: 도메인 모델 기반의 타입 체계 정리
4. **유틸 함수 분리**: 날짜 포맷, 타임라인 계산 등
5. **UI 레이어 분리**: 컴포넌트를 관심사별로 나누기
6. **추상화 및 관심사 분리**: 에러/로딩 처리, 쿼리 키 관리

서버 코드와 유틸을 먼저 정리하고, 도메인 모델을 세운 뒤, UI 를 마지막에 다듬는 순서다. UI 부터 나누면 아직 정리되지 않은 도메인 로직과 쿼리 코드를 여러 컴포넌트로 옮겨 다녀야 한다. 다른 코드가 기대는 쪽부터 정리해 두면 그런 일이 없다.

## 서버 코드와 유틸 정리

### 날짜 표시 유틸

처음 손댄 곳은 `formatDate` 였다. 두 페이지에 같은 함수가 각각 들어 있었다.

```typescript
// utils/formatYYYYMMDD.ts
export function formatYYYYMMDD(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
```

작은 변경이지만 첫 커밋으로 의미가 있었다. 다른 코드에 영향이 가장 적은 곳부터 고쳐서 테스트가 그대로 통과하는지 확인하는 워밍업이었다.

### React Query 훅

다음으로 컴포넌트 안에 있던 `useQuery`, `useMutation` 호출을 별도 파일로 뺐다. `queryOptions` 로 쿼리 설정을 재사용할 수 있게 만들었다.

이때 `remotes.ts` 의 API 응답 타입도 정의했다. `any` 로 흘러가던 값들이 `GetRoomsResponse`, `GetReservationsResponse` 같은 타입을 갖게 됐다.

## 도메인 모델 분리

리팩토링에서 가장 중요한 전환점은 도메인 모델을 `models/` 디렉토리로 뺀 것이었다.

원래는 `EQUIPMENT_LABELS`, `TIME_SLOTS` 같은 비즈니스 상수가 컴포넌트 파일 위쪽에 있었다. `Room` 과 `Reservation` 의 타입은 서버 핸들러(`_tosslib/server/types.ts`)에만 있었고, 클라이언트 코드에서는 `any` 에 가깝게 쓰이고 있었다.

```ts
// models/equipment.ts
export const EQUIPMENT_LABELS = {
  tv: 'TV', whiteboard: '화이트보드', video: '화상장비', speaker: '스피커',
} as const;

export type Equipment = keyof typeof EQUIPMENT_LABELS;
export const ALL_EQUIPMENT = Object.keys(EQUIPMENT_LABELS) as Equipment[];
```

```ts
// models/reservation.ts
export interface Room {
  id: string;
  name: string;
  floor: number;
  capacity: number;
  equipment: Equipment[];
}

export interface Reservation {
  id: string;
  roomId: string;
  date: string;
  start: string;
  end: string;
  attendees: number;
  equipment: Equipment[];
}
```

비즈니스 로직이 컴포넌트 안에 있으면, 규칙 하나를 바꿀 때도 렌더링 코드까지 같이 읽어야 한다. `models/` 에 따로 있으면 화면을 건드리지 않고 규칙만 바꿀 수 있다. 완벽하게 떼어 내기는 어렵지만, 적어도 "이 로직은 여기 있겠지" 하고 찾아갈 수 있는 구조는 만들어야 한다.

## 컴포넌트 분리

### ReservationStatusPage

시간이 가장 많이 들었고 변화도 가장 컸던 작업이다. 385줄짜리 컴포넌트를 이렇게 나눴다.

```
ReservationStatusPage/
├── index.tsx                    # 페이지 레벨
└── components/
    ├── DateSelector.tsx         # 날짜 선택 UI
    ├── ReservationTimeline.tsx  # 타임라인
    └── MyReservation.tsx        # 내 예약 목록 + 취소
```

나눈 기준은 "이 코드가 혼자서도 의미가 있는가"였다. 타임라인은 날짜별 예약을 받아 그리드를 그리는 일이고, 내 예약 목록은 사용자의 예약을 불러오고 취소하는 일이다. 둘이 한 파일에 있을 이유가 없었다.

나눈 뒤 `index.tsx` 는 하위 컴포넌트를 조합하고 상태와 메시지를 관리하는 일만 한다. 데이터를 불러오고 그리는 일은 하위 컴포넌트가 맡는다.

### RoomBookingPage

예약 페이지도 같은 기준으로 나눴다.

```
RoomBookingPage/
├── index.tsx                    # 페이지 레벨
├── components/
│   ├── BookingFilter.tsx        # 날짜, 시간, 인원, 장비, 층 UI
│   └── AvailableRoomList.tsx    # 예약 가능 방 목록
└── hooks/
    └── useBookingParams.ts      # URL searchParams 기반 상태 관리
```

처음에는 `react-hook-form` 과 `zod` 로 폼 검증을 넣었다가, 결국 걷어내고 커스텀 훅 `useBookingParams` 로 바꿨다. 이유는 아래에서 이야기한다.

## 추상화의 적정선

이번 모의고사에서 가장 많이 고민한 부분이다.

### 조건 함수의 이름

방을 예약할 수 있는지 판단하려면 조건 네 개를 봐야 한다. 인원이 들어가는지, 필요한 장비가 있는지, 원하는 층인지, 시간이 겹치지 않는지다. 원본에서는 이 조건이 전부 `filter` 콜백 하나에 들어 있었다.

이것을 `models/roomFilter.ts` 로 옮기면서 조건마다 이름 있는 함수로 나눴다.

```typescript
const isEnoughCapacity = (room: Room, attendees: number) => room.capacity >= attendees;
const hasRequiredEquipment = (room: Room, equipment: Equipment[]) =>
  equipment.every(eq => room.equipment.includes(eq));
const isOnPreferredFloor = (room: Room, floor: number | null) =>
  floor === null || room.floor === floor;
const hasNoTimeConflict = (room: Room, reservations: Reservation[], date: string, start: string, end: string) =>
  !reservations.some(reservation => reservation.roomId === room.id && reservation.date === date && reservation.start < end && reservation.end > start);

export function filterAvailableRooms(rooms: Room[], reservations: Reservation[], params: Params): Room[] {
  return rooms
    .filter(room =>
      isEnoughCapacity(room, params.attendees) &&
      hasRequiredEquipment(room, params.equipment) &&
      isOnPreferredFloor(room, params.floor) &&
      hasNoTimeConflict(room, reservations, params.date, params.startTime, params.endTime)
    )
    .sort((a, b) => {
      if (a.floor !== b.floor) return a.floor - b.floor;
      return a.name.localeCompare(b.name);
    });
}
```

**이름이 분명하게 붙는 경우에만 함수로 뺐다.** `isEnoughCapacity`, `hasRequiredEquipment` 는 구현을 보지 않아도 무엇을 하는지 안다. 반대로 `processRoomConditions` 처럼 이름이 흐려질 수밖에 없다면, 그 함수는 읽는 사람에게 짐만 더한다. 그럴 때는 그냥 안에 두는 편이 읽기 쉽다.

이것이 정답이라는 뜻은 아니다. 필자의 기준은 "이 함수 이름만 보고 동작을 예측할 수 있는가"였다.

### searchParams 와 폼 상태

필터 상태를 어디에 둘지도 많이 고민했다. 원본은 필터 값마다 `useState` 를 두고, `useEffect` 로 URL 의 searchParams 와 맞추고 있었다.

```typescript
// 원본: useState + useEffect 동기화 방식
const [date, setDate] = useState(searchParams.get('date') || formatDate(new Date()));
const [startTime, setStartTime] = useState(searchParams.get('startTime') || '');

// ... 6개의 개별 상태
useEffect(() => {
  const params: Record<string, string> = {};
  if (date) params.date = date;

  // ... 모든 상태를 searchParams에 동기화
  setSearchParams(params, { replace: true });
}, [date, startTime, endTime, ...]);
```

처음에는 `react-hook-form` 과 `zod` 로 폼처럼 관리해 봤다. 결국 이것을 걷어내고, searchParams 하나만 상태로 쓰는 `useBookingParams` 훅으로 바꿨다.

```typescript
// useBookingParams: searchParams가 곧 상태
export function useBookingParams() {
  const [searchParams, setSearchParams] = useSearchParams();

  const params = useMemo<BookingParams>(() => ({
    date: searchParams.get('date') || formatYYYYMMDD(new Date()),
    startTime: searchParams.get('startTime') || '',
    // ...
  }), [searchParams]);

  const updateParam = useCallback(<K extends keyof BookingParams>(key: K, value: BookingParams[K]) => {
    setSearchParams(prev => {
      // 기존 파라미터 병합 후 업데이트
      return result;
    }, { replace: true });
  }, [setSearchParams]);

  return { params, updateParam };
}
```

같은 값을 두 곳에 들고 있으면 언젠가 어긋나기 때문이다. `useState` 와 searchParams 가 따로 상태를 가지면, 맞추는 시점에 따라 둘이 달라질 수 있다. searchParams 만 쓰면 URL 이 곧 상태라서 맞출 일 자체가 없다. URL 을 공유하면 같은 필터가 그대로 열리는 것은 덤이다.

다른 참가자들의 후기에서도 비슷한 고민이 보였다. URL 을 유일한 상태로 삼았다는 사람도 있었고, 흩어진 필터 props 를 `filter` 객체 하나로 묶었다는 사람도 있었다. 방법은 달라도 흩어진 상태를 하나로 모아야 한다는 생각은 같았다.

## 에러와 로딩 처리

### Suspense 와 ErrorBoundary

에러와 로딩 처리는 컴포넌트 구조가 정해진 뒤에 넣었다. 경계를 어디에 둘지는 컴포넌트 트리가 정해져야 알 수 있기 때문이다.

`react-error-boundary` 로 데이터를 따로 불러오는 영역마다 `ErrorBoundary` 와 `Suspense` 를 감쌌다. 타임라인이 실패해도 내 예약 목록은 보여야 하고, 그 반대도 마찬가지이기 때문이다.

```tsx
{/* 각 영역이 독립적으로 에러/로딩을 처리 */}
<ErrorBoundary FallbackComponent={ErrorFallback} resetKeys={[date]}>
  <Suspense fallback={<Loading message="예약 현황을 불러오는 중..." />}>
    <ReservationTimeline date={date} />
  </Suspense>
</ErrorBoundary>

<ErrorBoundary FallbackComponent={ErrorFallback}>
  <Suspense fallback={<Loading message="내 예약을 불러오는 중..." />}>
    <MyReservation onCancel={handleCancel} />
  </Suspense>
</ErrorBoundary>
```

### Query Key 관리

쿼리 훅을 나누다 보니 query key 가 여러 파일로 흩어졌다. 예약을 만들거나 취소한 뒤 어떤 key 의 캐시를 비워야 하는지 찾기 어려워졌다.

그래서 `@lukemorales/query-key-factory` 로 쿼리 키를 한곳에서 관리하게 바꿨다.

```typescript
// queries/queryKeys.ts
export const roomKeys = createQueryKeys('rooms', {
  list: { queryKey: null, queryFn: () => remotes.getRooms() },
});

export const reservationKeys = createQueryKeys('reservations', {
  list: (date: string) => ({ queryKey: [date], queryFn: () => remotes.getReservations(date) }),
  my: { queryKey: null, queryFn: () => remotes.getMyReservations() },
});
```

이제 `useSuspenseQueries({ queries: [roomKeys.list, reservationKeys.list(date)] })` 처럼 쓰면 쿼리 키와 데이터를 불러오는 함수가 늘 같이 다닌다. 라우트 경로도 `PATHS` 상수로 빼서 문자열을 직접 쓰지 않게 했다.

## 출제 의도

리팩토링을 마치고, 이 모의고사가 무엇을 보려 했는지 생각해 봤다.

다른 참가자들의 후기에는 공통된 문장이 있었다. "코드는 읽는 것이 아니라 예측하는 것이다." 사람은 코드를 한 줄씩 해석하지 않고, 경험으로 쌓은 패턴으로 다음을 예측하며 읽는다. 그 예측이 빗나갈 때 읽기가 확 어려워진다.

그렇게 보면 이 모의고사가 보려 한 것은 코딩 실력보다, 동료가 읽을 코드를 얼마나 예측하기 쉽게 만드는가였다고 생각한다. (출제자와 동료의 마음을 읽는 것이야말로 진정한 소프트웨어 엔지니어의 역량일지도 모른다)

"남이 작성한 코드를 이해하는 것은 쉽지 않다", "인터페이스를 먼저 설계하는 것이 중요하지만, 방대한 기존 코드 앞에서는 그 접근이 흔들릴 수 있다"는 후기에도 공감했다. 필자도 그랬다. 이미 돌아가는 코드 앞에서는 "굳이?" 하며 그 구조를 합리화하고 싶어진다. 하지만 이번에는 그 생각을 넘어, 다른 사람이 이 코드를 읽었을 때 얼마나 빨리 파악할 수 있는지를 기준으로 판단해야 했다.

## 배운 것

정리하면 세 가지다.

- **순서**: 다른 코드가 기대는 쪽(서버 코드, 유틸, 도메인 모델)부터 정리하니 컴포넌트를 나눌 때 각 컴포넌트가 무엇에 기대는지가 분명했다.
- **추상화**: 이름이 동작을 설명하면 함수로 빼고, 이름이 흐려지면 그냥 둔다.
- **상태의 위치**: 같이 움직여야 하는 상태는 한곳에 둔다. `useState` 와 searchParams 를 맞추는 것보다 searchParams 하나만 쓰는 편이 낫다.

## 마무리

과제를 마치고 동료 2명과 이야기를 나눴다. 혼자 볼 때는 안 보이던 것이 대화하면서 드러났다. 필자가 당연하게 넘긴 선택에 "왜 그렇게 했어?"라는 질문이 들어오자, 미처 의식하지 못한 판단의 빈틈이 보였다.

AI 가 코드를 쓰고 리뷰하는 시간을 크게 줄여 주는 것은 사실이다. 그래도 필자가 코드 리뷰와 데일리 미팅이 여전히 중요하다고 생각하는 이유가 이런 경험이다. AI 는 코드가 맞는지 확인해 줄 수 있지만, "네가 놓친 관점은 이거야"라고 짚어 주는 것은 같은 맥락을 공유하는 동료다.

코드를 짜는 데 정답은 없다. 같은 모의고사를 푼 다른 참가자들도 각자 다른 길을 골랐고, 각자의 근거가 있었다. **중요한 것은 "왜 이렇게 짰는가"를 설명할 수 있느냐다.** 이 글을 읽는 분들도 한 번쯤 자기 코드를 처음 보는 사람의 눈으로 읽어 보시길 권한다.
