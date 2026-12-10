---
emoji: 🛠️
title: 'Toss Frontend Fundamentals 模拟考试第 2 期重构复盘'
seoTitle: 'Toss Frontend Fundamentals 模拟考试第 2 期重构: 拆分组件与提取领域逻辑'
date: '2026-03-28'
updatedAt: '2026-12-10'
categories: 前端 React 重构
description: "我在 Toss Frontend Fundamentals 模拟考试第 2 期中，花两天时间重构了一个会议室预订应用。本文整理了按服务端代码与工具函数、领域模型、组件的顺序拆分的原因，用函数名决定抽象程度的标准，以及把 URL 当作状态的判断。"
keywords: "Toss Frontend Fundamentals, 前端重构, React 组件拆分, 代码审查, Toss 模拟考试, 前端设计"
locale: zh-CN
translationOf: '260328'
sourceHash: a2c135f05ba0e0ed877d7c888f7e6247511056604ee8c74a41900946d9867a60
---

在 Toss 公开的 Frontend Fundamentals 模拟考试第 2 期中，我花两天时间重构了一个会议室预订应用。两个页面各自有几百行代码挤在一个文件里，我按服务端代码与工具函数、领域模型、组件的顺序把它们拆开了。这篇文章整理了选择这个顺序的原因，以及决定抽象到什么程度的标准。

我平时就对代码审查和重构感兴趣。这道题给出一个会议室预订应用，要求对它进行重构。题目附带测试代码，所以修改过程中功能有没有被改坏，可以马上确认。

## 初见代码

打开代码后，我先读了测试规格。因为测试是最诚实地告诉你这个应用该做什么的文档。我浏览了 `App.easy.spec.tsx` 和 `App.hard.spec.tsx`，掌握了全部需求。

在实际代码中，有两个组件很显眼。

- `ReservationStatusPage` 有 385 行。日期选择、时间轴、预订详情提示框、我的预订列表、取消功能全都在一个文件里。
- `RoomBookingPage` 有 300 多行。筛选、会议室列表、创建预订、URL 参数同步全都纠缠在一起。

在动手修改之前，我先按性质把代码分了类。区分出承载业务信息的代码、工具性质的代码、处理服务端状态的代码，以及只负责绘制界面的代码。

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

这样分好之后，就看出该从哪里下手了。我在每个区域用注释记下了改进方向。（感觉就像刚进现在这家公司时，迁移基于 jQuery 的项目那会儿）

## 重构顺序

我决定按这个顺序重构。

1. **处理服务端代码**：拆分 query 和 mutation
2. **拆分领域逻辑**：Equipment、Room、Reservation 模型
3. **类型声明**：基于领域模型整理类型体系
4. **拆分工具函数**：日期格式化、时间轴计算等
5. **拆分 UI 层**：按关注点拆分组件
6. **抽象与关注点分离**：错误/加载处理、查询键管理

顺序是先整理服务端代码和工具函数，再建立领域模型，最后打磨 UI。如果先拆 UI，就得把还没整理好的领域逻辑和查询代码在多个组件之间搬来搬去。先整理其他代码所依赖的部分，就不会这样。

## 整理服务端代码与工具函数

### 日期显示工具函数

我最先动的是 `formatDate`。两个页面里各有一份同样的函数。

```typescript
// utils/formatYYYYMMDD.ts
export function formatYYYYMMDD(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
```

改动虽小，但作为第一个提交是有意义的。这是一次热身：先改对其他代码影响最小的地方，确认测试是否照样通过。

### React Query Hook

接着，我把组件里的 `useQuery`、`useMutation` 调用抽到了单独的文件中，并用 `queryOptions` 让查询配置可以复用。

这时我也定义了 `remotes.ts` 的 API 响应类型。原本以 `any` 到处流动的值，有了 `GetRoomsResponse`、`GetReservationsResponse` 这样的类型。

## 拆分领域模型

重构中最重要的转折点，是把领域模型抽到 `models/` 目录。

原来 `EQUIPMENT_LABELS`、`TIME_SLOTS` 这样的业务常量放在组件文件的顶部。`Room` 和 `Reservation` 的类型只存在于服务端处理器（`_tosslib/server/types.ts`）中，客户端代码里几乎是当作 `any` 在用。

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

业务逻辑放在组件里时，哪怕只改一条规则，也得连带读渲染代码。如果单独放在 `models/` 里，就可以不碰界面只改规则。要完全分开很难，但至少要搭出一个能凭“这段逻辑应该在这里”找过去的结构。

## 拆分组件

### ReservationStatusPage

这是花时间最多、变化也最大的工作。我把 385 行的组件拆成了这样。

```
ReservationStatusPage/
├── index.tsx                    # 페이지 레벨
└── components/
    ├── DateSelector.tsx         # 날짜 선택 UI
    ├── ReservationTimeline.tsx  # 타임라인
    └── MyReservation.tsx        # 내 예약 목록 + 취소
```

拆分的标准是“这段代码单独存在时是否有意义”。时间轴负责接收按日期的预订并绘制网格，我的预订列表负责加载和取消用户的预订。两者没有理由放在一个文件里。

拆分之后，`index.tsx` 只负责组合子组件、管理状态和消息。加载和绘制数据的工作由子组件承担。

### RoomBookingPage

预订页面也按同样的标准拆分。

```
RoomBookingPage/
├── index.tsx                    # 페이지 레벨
├── components/
│   ├── BookingFilter.tsx        # 날짜, 시간, 인원, 장비, 층 UI
│   └── AvailableRoomList.tsx    # 예약 가능 방 목록
└── hooks/
    └── useBookingParams.ts      # URL searchParams 기반 상태 관리
```

一开始我用 `react-hook-form` 和 `zod` 加了表单校验，最后又把它们去掉，换成了自定义 Hook `useBookingParams`。原因在下面说。

## 抽象的适当界限

这是这次模拟考试中我最纠结的部分。

### 条件函数的名字

要判断一个会议室能否预订，需要看四个条件：人数能否容纳、有没有所需设备、是不是想要的楼层、时间是否不冲突。原代码里，这些条件全都写在一个 `filter` 回调里。

我把它移到 `models/roomFilter.ts` 时，把每个条件拆成了有名字的函数。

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

**只有能起出清晰名字时，我才把它抽成函数**。`isEnoughCapacity`、`hasRequiredEquipment` 不看实现也知道它们做什么。反过来，如果名字注定模糊，比如 `processRoomConditions`，这个函数只会给读的人增加负担。这种时候直接留在原处反而更好读。

这并不是说这就是正确答案。我的标准是“只看这个函数名，能不能预测它的行为”。

### searchParams 与表单状态

筛选状态放在哪里，我也纠结了很久。原代码为每个筛选值各设一个 `useState`，再用 `useEffect` 与 URL 的 searchParams 同步。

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

一开始我试着用 `react-hook-form` 和 `zod` 像表单一样管理。最后把它去掉，换成了只把 searchParams 当作状态的 `useBookingParams` Hook。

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

因为同一个值放在两个地方，迟早会对不上。`useState` 和 searchParams 各自持有状态时，两者可能因同步时机不同而不一致。只用 searchParams 的话，URL 就是状态，根本不存在同步这回事。分享 URL 就能原样打开同样的筛选条件，算是附带的好处。

其他参与者的复盘里也能看到类似的纠结。有人把 URL 作为唯一的状态，也有人把分散的筛选 props 合并成了一个 `filter` 对象。方法不同，但都认为分散的状态应该集中到一处。

## 错误与加载处理

### Suspense 与 ErrorBoundary

错误和加载处理是在组件结构定下来之后才加的。因为边界放在哪里，要等组件树确定了才知道。

我用 `react-error-boundary`，给每个单独加载数据的区域包上 `ErrorBoundary` 和 `Suspense`。因为时间轴失败了，我的预订列表也应该照常显示，反过来也一样。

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

### Query Key 管理

拆分查询 Hook 的过程中，query key 散落到了多个文件里。创建或取消预订后该清除哪个 key 的缓存，变得很难找。

于是我改用 `@lukemorales/query-key-factory` 在一个地方集中管理查询键。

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

现在只要写成 `useSuspenseQueries({ queries: [roomKeys.list, reservationKeys.list(date)] })` 这样，查询键和加载数据的函数就总是在一起。路由路径也抽成了 `PATHS` 常量，不再直接写字符串。

## 出题意图

重构完成后，我想了想这次模拟考试想考察什么。

其他参与者的复盘里有一句共同的话：“代码不是用来读的，而是用来预测的。”人不会逐行解释代码，而是凭经验积累的模式一边预测接下来的内容一边读。预测落空的时候，读起来就会一下子变难。

这样看来，我认为这次模拟考试想看的与其说是编码能力，不如说是能把同事要读的代码写得多容易预测。（读懂出题人和同事的心思，或许才是真正的软件工程师的能力）

“理解别人写的代码并不容易”“先设计接口很重要，但面对庞大的既有代码，这种做法可能会动摇”，这些复盘我也很有共鸣。我也是这样。面对已经能跑的代码，总会想用一句“有必要吗？”来为它的结构找理由。但这次我必须越过这个念头，以别人读这段代码时能多快理解为标准来判断。

## 学到的东西

总结起来有三点。

- **顺序**：先整理其他代码所依赖的部分（服务端代码、工具函数、领域模型），拆分组件时每个组件依赖什么就很清楚。
- **抽象**：名字能说明行为就抽成函数，名字变得模糊就保持原样。
- **状态的位置**：需要一起变化的状态放在一处。与其同步 `useState` 和 searchParams，不如只用 searchParams。

## 结语

做完题后，我和两位同事聊了聊。一个人看时看不到的东西，在交谈中浮现了出来。当一个我理所当然放过的选择被问到“为什么这么做？”时，我看到了自己没意识到的判断漏洞。

AI 大大缩短了写代码和审查代码的时间，这是事实。尽管如此，我仍然认为代码审查和每日例会很重要，原因就是这样的经历。AI 能帮你确认代码对不对，但能指出“你漏掉的视角是这个”的，是共享同一语境的同事。

写代码没有标准答案。做同一套模拟考试的其他参与者也各自选了不同的路，各有各的依据。**重要的是能不能说明“为什么这样写”**。也建议读到这篇文章的你，至少用第一次看到它的人的眼光读一次自己的代码。
