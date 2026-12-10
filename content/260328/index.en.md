---
emoji: 🛠️
title: 'Reflections on Refactoring the Second Toss Frontend Fundamentals Mock Exam'
seoTitle: "Refactoring the Toss Frontend Fundamentals Mock Exam 2"
date: '2026-03-28'
updatedAt: '2026-12-10'
categories: frontend React refactoring
description: "Two days refactoring a meeting room booking app for Toss Frontend Fundamentals: the order I split it in, when to abstract, and using the URL as state."
keywords: "Toss Frontend Fundamentals, frontend refactoring, React component decomposition, code review, Toss mock exam, frontend architecture"
locale: en
translationOf: '260328'
sourceHash: a2c135f05ba0e0ed877d7c888f7e6247511056604ee8c74a41900946d9867a60
---

I spent two days refactoring a meeting room booking app in the second mock exam of Frontend Fundamentals, published by Toss. I split two pages, each with hundreds of lines packed into one file, in this order: server code and utilities, domain models, then components. This post explains why I chose that order and the criteria I used to decide how far to abstract.

I've long been interested in code review and refactoring. The exam gave you a meeting room booking app and asked you to refactor it. It came with test code, so I could check right away whether I'd broken anything while making changes.

## The code at first sight

When I opened the code, the first thing I read was the test specs, because tests are the most honest document of what the app is supposed to do. I skimmed `App.easy.spec.tsx` and `App.hard.spec.tsx` to get the full set of requirements.

In the actual code, two components stood out.

- `ReservationStatusPage` was 385 lines. Date selection, the timeline, the reservation detail tooltip, my reservation list, and cancellation were all in one file.
- `RoomBookingPage` was around 300 lines. Filters, the room list, reservation creation, and URL parameter syncing were all tangled together.

Before fixing anything, I first sorted the code by its nature. I separated code holding business information, utility-like code, code handling server state, and code that only draws the screen.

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

Once it was split up like this, I could see where to start. I left notes in comments on how to improve each area. (It felt similar to when I joined my current company and was migrating a jQuery-based project)

## Refactoring order

I decided to refactor in this order.

1. **Server code handling**: separating queries and mutations
2. **Domain logic separation**: Equipment, Room, and Reservation models
3. **Type declarations**: organizing a type system based on the domain models
4. **Utility function separation**: date formatting, timeline calculations, and so on
5. **UI layer separation**: splitting components by concern
6. **Abstraction and separation of concerns**: error/loading handling, query key management

The order is: clean up server code and utilities first, establish the domain models, and polish the UI last. If you split the UI first, you end up carrying domain logic and query code that haven't been cleaned up yet across several components. Cleaning up what other code depends on first avoids that.

## Cleaning up server code and utilities

### Date display utility

The first thing I touched was `formatDate`. Both pages had their own copy of the same function.

```typescript
// utils/formatYYYYMMDD.ts
export function formatYYYYMMDD(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
```

It was a small change, but it meant something as a first commit. It was a warm-up: fix the place with the least impact on other code first, and check that the tests still pass.

### React Query hooks

Next, I moved the `useQuery` and `useMutation` calls inside components into separate files. I used `queryOptions` so the query settings could be reused.

At this point I also defined the API response types in `remotes.ts`. Values that had been flowing around as `any` got types like `GetRoomsResponse` and `GetReservationsResponse`.

## Separating the domain models

The most important turning point in the refactoring was moving the domain models into a `models/` directory.

Originally, business constants like `EQUIPMENT_LABELS` and `TIME_SLOTS` sat at the top of component files. The types for `Room` and `Reservation` existed only in the server handler (`_tosslib/server/types.ts`), and client code was using them as something close to `any`.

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

When business logic lives inside a component, even changing one rule means reading the rendering code along with it. If it lives separately in `models/`, you can change just the rule without touching the screen. Separating it perfectly is hard, but you should at least build a structure where you can go looking with "this logic is probably here."

## Splitting the components

### ReservationStatusPage

This took the most time and changed the most. I split the 385-line component like this.

```
ReservationStatusPage/
├── index.tsx                    # 페이지 레벨
└── components/
    ├── DateSelector.tsx         # 날짜 선택 UI
    ├── ReservationTimeline.tsx  # 타임라인
    └── MyReservation.tsx        # 내 예약 목록 + 취소
```

The criterion was "does this code mean something on its own?" The timeline takes reservations by date and draws a grid, and my reservation list loads and cancels the user's reservations. There was no reason for the two to be in one file.

After the split, `index.tsx` only composes the child components and manages state and messages. Loading and drawing data is the child components' job.

### RoomBookingPage

I split the booking page by the same criterion.

```
RoomBookingPage/
├── index.tsx                    # 페이지 레벨
├── components/
│   ├── BookingFilter.tsx        # 날짜, 시간, 인원, 장비, 층 UI
│   └── AvailableRoomList.tsx    # 예약 가능 방 목록
└── hooks/
    └── useBookingParams.ts      # URL searchParams 기반 상태 관리
```

At first I added form validation with `react-hook-form` and `zod`, but in the end I took them out and switched to a custom hook, `useBookingParams`. I'll explain why below.

## How far to abstract

This is what I thought about most in this mock exam.

### Names for condition functions

To decide whether a room can be booked, you have to check four conditions: whether the attendees fit, whether it has the required equipment, whether it's on the preferred floor, and whether the time doesn't overlap. In the original, all of these conditions were in a single `filter` callback.

When I moved this to `models/roomFilter.ts`, I split each condition into a named function.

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

**I only pulled out a function when it could get a clear name.** With `isEnoughCapacity` and `hasRequiredEquipment`, you know what they do without looking at the implementation. On the other hand, if the name is bound to be vague, like `processRoomConditions`, that function only adds a burden for the reader. In that case it's easier to read if you just leave the code inline.

That doesn't mean this is the right answer. My criterion was "can you predict the behavior just from this function's name?"

### searchParams and form state

I also thought a lot about where to keep the filter state. The original had a `useState` for each filter value and synced them with the URL's searchParams through `useEffect`.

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

At first I tried managing it like a form with `react-hook-form` and `zod`. In the end I took that out and switched to a `useBookingParams` hook that uses only searchParams as state.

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

The reason is that if you hold the same value in two places, they'll drift apart sooner or later. If `useState` and searchParams each hold their own state, the two can differ depending on when they're synced. If you only use searchParams, the URL is the state, so there's nothing to sync in the first place. As a bonus, sharing the URL opens the same filters as they are.

I saw similar concerns in other participants' write-ups. One person made the URL the single source of state, and another bundled scattered filter props into a single `filter` object. The methods differed, but the idea that scattered state needs to be gathered into one place was the same.

## Error and loading handling

### Suspense and ErrorBoundary

I added error and loading handling after the component structure was settled, because you can only tell where to put boundaries once the component tree is decided.

Using `react-error-boundary`, I wrapped each area that loads its own data in `ErrorBoundary` and `Suspense`. If the timeline fails, my reservation list should still show, and vice versa.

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

### Query key management

As I split up the query hooks, query keys got scattered across several files. It became hard to find which key's cache to clear after creating or canceling a reservation.

So I switched to managing query keys in one place with `@lukemorales/query-key-factory`.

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

Now, writing something like `useSuspenseQueries({ queries: [roomKeys.list, reservationKeys.list(date)] })` keeps the query key and the function that loads the data always together. I also pulled route paths into a `PATHS` constant so strings aren't written directly.

## What the exam was looking for

After finishing the refactoring, I thought about what this mock exam was trying to see.

Other participants' write-ups shared a common line: "Code isn't something you read; it's something you predict." People don't interpret code line by line; they read by predicting what comes next from patterns built up through experience. When that prediction misses, reading suddenly gets much harder.

Seen that way, I think what this exam wanted to see was less coding skill and more how predictable you can make code that your colleagues will read. (Reading the minds of the examiner and your colleagues might be the true skill of a software engineer)

I also related to write-ups saying "understanding code someone else wrote isn't easy" and "designing the interface first matters, but in front of a huge existing codebase that approach can waver." That was me too. In front of code that already works, you want to rationalize its structure with "is it really necessary?" But this time I had to get past that thought and judge by how quickly someone else could understand this code when reading it.

## What I learned

To sum up, three things.

- **Order**: cleaning up what other code depends on first (server code, utilities, domain models) made it clear what each component depended on when I split the components.
- **Abstraction**: if the name explains the behavior, pull it into a function; if the name gets vague, leave it.
- **Where state lives**: keep state that has to move together in one place. Using only searchParams is better than syncing `useState` with searchParams.

## Closing

After finishing the exam, I talked it over with two colleagues. Things I couldn't see on my own came out in conversation. When a "why did you do it that way?" landed on a choice I'd taken for granted, I saw gaps in judgment I hadn't been aware of.

It's true that AI greatly cuts the time spent writing and reviewing code. Still, experiences like this are why I think code review and daily meetings still matter. AI can check whether code is correct, but the one who points out "here's the angle you missed" is a colleague who shares the same context.

There's no single right answer in writing code. Other participants who took the same mock exam each chose a different path, and each had their reasons. **What matters is whether you can explain "why you wrote it this way."** I'd encourage you, too, to read your own code at least once through the eyes of someone seeing it for the first time.
