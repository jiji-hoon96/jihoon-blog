---
emoji: 🛠️
title: 'Toss Frontend Fundamentals 模擬試験 第2回のリファクタリングを終えて'
seoTitle: "Toss Frontend Fundamentals 模擬試験 第2回のリファクタリング"
date: '2026-03-28'
updatedAt: '2026-12-10'
categories: フロントエンド React リファクタリング
description: "Toss Frontend Fundamentals 模擬試験 第2回で、会議室予約アプリを2日間リファクタリングした。サーバーコードとユーティリティ、ドメインモデル、コンポーネントの順に分けた理由、関数名で抽象化を決めた基準、URLを状態として使った判断をまとめた。"
keywords: "Toss Frontend Fundamentals, フロントエンドのリファクタリング, Reactコンポーネントの分割, コードレビュー, Toss模擬試験, フロントエンド設計"
locale: ja
translationOf: '260328'
sourceHash: a2c135f05ba0e0ed877d7c888f7e6247511056604ee8c74a41900946d9867a60
---

Toss が公開した Frontend Fundamentals 模擬試験の第2回で、会議室予約アプリを2日間リファクタリングした。1ファイルに数百行ずつ詰め込まれていた2つのページを、サーバーコードとユーティリティ、ドメインモデル、コンポーネントの順に分けた。この記事は、その順序を選んだ理由と、どこまで抽象化するかを決めた基準をまとめたものだ。

筆者は普段からコードレビューとリファクタリングに関心があった。この課題は会議室予約アプリが与えられ、それをリファクタリングする形式だった。テストコードも一緒にあったので、直している途中で機能が壊れたかどうかをすぐに確認できた。

## 最初に見たコード

コードを開いて、まずテストの仕様を読んだ。このアプリが何をすべきかを一番正直に教えてくれるドキュメントがテストだからだ。`App.easy.spec.tsx` と `App.hard.spec.tsx` にざっと目を通して、全体の要件を把握した。

実際のコードでは、2つのコンポーネントが目についた。

- `ReservationStatusPage` は385行だった。日付選択、タイムライン、予約詳細のツールチップ、自分の予約一覧、キャンセル機能が1ファイルに全部入っていた。
- `RoomBookingPage` は300行ほどだった。フィルター、部屋一覧、予約作成、URL パラメータの同期がひとまとめに絡み合っていた。

すぐに直す前に、まずコードを性質ごとに分けてみた。ビジネス情報を持つコード、ユーティリティ的なコード、サーバー状態を扱うコード、画面を描くだけのコードを区別した。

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

こうして分けてみると、どこから手をつけるかが見えた。領域ごとにコメントで改善の方向をメモしておいた。(今の会社に入社したとき、jQuery ベースのプロジェクトを移行していたころと似た気分だった)

## リファクタリングの順序

リファクタリングはこの順序で進めることにした。

1. **サーバーコードのハンドリング**: query、mutation の分離
2. **ドメインロジックの分離**: Equipment、Room、Reservation モデル
3. **型宣言**: ドメインモデルに基づく型体系の整理
4. **ユーティリティ関数の分離**: 日付フォーマット、タイムライン計算など
5. **UI レイヤーの分離**: コンポーネントを関心ごとに分ける
6. **抽象化と関心の分離**: エラー/ローディング処理、クエリキーの管理

サーバーコードとユーティリティを先に整理し、ドメインモデルを立ててから、UI を最後に整える順序だ。UI から分けると、まだ整理されていないドメインロジックとクエリのコードを複数のコンポーネントへ持ち回ることになる。他のコードが頼っている側から整理しておけば、そうはならない。

## サーバーコードとユーティリティの整理

### 日付表示のユーティリティ

最初に手をつけたのは `formatDate` だった。2つのページに同じ関数がそれぞれ入っていた。

```typescript
// utils/formatYYYYMMDD.ts
export function formatYYYYMMDD(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
```

小さな変更だが、最初のコミットとして意味があった。他のコードへの影響が一番小さいところから直して、テストがそのまま通るかを確認するウォーミングアップだった。

### React Query のフック

次に、コンポーネントの中にあった `useQuery`、`useMutation` の呼び出しを別ファイルに切り出した。`queryOptions` でクエリの設定を再利用できるようにした。

このとき `remotes.ts` の API レスポンスの型も定義した。`any` で流れていた値が、`GetRoomsResponse`、`GetReservationsResponse` のような型を持つようになった。

## ドメインモデルの分離

リファクタリングで一番重要な転換点は、ドメインモデルを `models/` ディレクトリに切り出したことだった。

もともとは `EQUIPMENT_LABELS`、`TIME_SLOTS` のようなビジネス定数がコンポーネントファイルの上のほうにあった。`Room` と `Reservation` の型はサーバーハンドラー(`_tosslib/server/types.ts`)にしかなく、クライアントのコードでは `any` に近い形で使われていた。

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

ビジネスロジックがコンポーネントの中にあると、ルールを1つ変えるときにもレンダリングのコードまで一緒に読まなければならない。`models/` に別にあれば、画面に触れずにルールだけを変えられる。完璧に切り離すのは難しいが、少なくとも「このロジックはここにあるだろう」とたどり着ける構造は作るべきだ。

## コンポーネントの分割

### ReservationStatusPage

一番時間がかかり、変化も一番大きかった作業だ。385行のコンポーネントをこう分けた。

```
ReservationStatusPage/
├── index.tsx                    # 페이지 레벨
└── components/
    ├── DateSelector.tsx         # 날짜 선택 UI
    ├── ReservationTimeline.tsx  # 타임라인
    └── MyReservation.tsx        # 내 예약 목록 + 취소
```

分けた基準は「このコードは単独でも意味があるか」だった。タイムラインは日付ごとの予約を受け取ってグリッドを描く仕事で、自分の予約一覧はユーザーの予約を読み込んでキャンセルする仕事だ。2つが1ファイルにある理由はなかった。

分けた後、`index.tsx` は下位コンポーネントを組み合わせ、状態とメッセージを管理することだけをする。データを読み込んで描く仕事は下位コンポーネントが担う。

### RoomBookingPage

予約ページも同じ基準で分けた。

```
RoomBookingPage/
├── index.tsx                    # 페이지 레벨
├── components/
│   ├── BookingFilter.tsx        # 날짜, 시간, 인원, 장비, 층 UI
│   └── AvailableRoomList.tsx    # 예약 가능 방 목록
└── hooks/
    └── useBookingParams.ts      # URL searchParams 기반 상태 관리
```

最初は `react-hook-form` と `zod` でフォームのバリデーションを入れたが、結局取り除いてカスタムフック `useBookingParams` に変えた。理由は後で話す。

## 抽象化の適正ライン

今回の模擬試験で一番悩んだ部分だ。

### 条件関数の名前

部屋を予約できるかを判断するには、条件を4つ見る必要がある。人数が収まるか、必要な設備があるか、希望の階か、時間が重ならないかだ。元のコードでは、この条件がすべて `filter` のコールバック1つに入っていた。

これを `models/roomFilter.ts` に移しながら、条件ごとに名前のある関数に分けた。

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

**名前がはっきり付く場合にだけ関数に切り出した**。`isEnoughCapacity`、`hasRequiredEquipment` は実装を見なくても何をするか分かる。逆に `processRoomConditions` のように名前がぼやけざるをえないなら、その関数は読む人の負担を増やすだけだ。そういうときは、そのまま中に置いておくほうが読みやすい。

これが正解だという意味ではない。筆者の基準は「この関数名だけを見て動作を予測できるか」だった。

### searchParams とフォームの状態

フィルターの状態をどこに置くかもかなり悩んだ。元のコードはフィルターの値ごとに `useState` を置き、`useEffect` で URL の searchParams と同期していた。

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

最初は `react-hook-form` と `zod` でフォームのように管理してみた。結局それを取り除き、searchParams だけを状態として使う `useBookingParams` フックに変えた。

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

同じ値を2か所で持っていると、いつかずれるからだ。`useState` と searchParams が別々に状態を持つと、同期するタイミングによって2つが食い違うことがある。searchParams だけを使えば URL がそのまま状態なので、同期すること自体がない。URL を共有すれば同じフィルターがそのまま開くのはおまけだ。

他の参加者の感想にも似た悩みが見えた。URL を唯一の状態にしたという人もいれば、散らばったフィルターの props を `filter` オブジェクト1つにまとめたという人もいた。方法は違っても、散らばった状態を1つに集めるべきだという考えは同じだった。

## エラーとローディングの処理

### Suspense と ErrorBoundary

エラーとローディングの処理は、コンポーネントの構造が決まった後に入れた。境界をどこに置くかは、コンポーネントツリーが決まらないと分からないからだ。

`react-error-boundary` で、データを別々に読み込む領域ごとに `ErrorBoundary` と `Suspense` で包んだ。タイムラインが失敗しても自分の予約一覧は表示されるべきだし、その逆も同じだからだ。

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

### Query Key の管理

クエリのフックを分けていくうちに、query key が複数のファイルに散らばった。予約を作成したりキャンセルしたりした後に、どの key のキャッシュを消すべきかを探しにくくなった。

そこで `@lukemorales/query-key-factory` で、クエリキーを1か所で管理するように変えた。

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

これで `useSuspenseQueries({ queries: [roomKeys.list, reservationKeys.list(date)] })` のように書けば、クエリキーとデータを読み込む関数がいつも一緒に動く。ルートのパスも `PATHS` 定数に切り出して、文字列を直接書かないようにした。

## 出題の意図

リファクタリングを終えて、この模擬試験が何を見ようとしていたのかを考えてみた。

他の参加者の感想には共通する一文があった。「コードは読むものではなく、予測するものだ。」人はコードを1行ずつ解釈するのではなく、経験で積み上げたパターンで次を予測しながら読む。その予測が外れたとき、読むのが一気に難しくなる。

そう考えると、この模擬試験が見ようとしたのはコーディングの実力よりも、同僚が読むコードをどれだけ予測しやすく作れるかだったと思う。(出題者と同僚の心を読むことこそ、本当のソフトウェアエンジニアの力量なのかもしれない)

「他人が書いたコードを理解するのは簡単ではない」「インターフェースを先に設計することが大事だが、膨大な既存コードの前ではそのアプローチが揺らぐこともある」という感想にも共感した。筆者もそうだった。すでに動いているコードの前では「わざわざ？」と、その構造を正当化したくなる。でも今回はその考えを越えて、他の人がこのコードを読んだときにどれだけ早く把握できるかを基準に判断しなければならなかった。

## 学んだこと

まとめると3つだ。

- **順序**: 他のコードが頼っている側(サーバーコード、ユーティリティ、ドメインモデル)から整理したので、コンポーネントを分けるときに各コンポーネントが何に頼っているのかがはっきりしていた。
- **抽象化**: 名前が動作を説明するなら関数に切り出し、名前がぼやけるならそのままにする。
- **状態の置き場所**: 一緒に動くべき状態は1か所に置く。`useState` と searchParams を同期するより、searchParams だけを使うほうがいい。

## おわりに

課題を終えて、同僚2人と話をした。1人で見ていたときには見えなかったものが、会話の中で浮かび上がった。筆者が当たり前に流した選択に「なぜそうしたの？」という質問が入ると、意識できていなかった判断の隙間が見えた。

AI がコードを書いたりレビューしたりする時間を大きく減らしてくれるのは事実だ。それでも、筆者がコードレビューとデイリーミーティングが今も重要だと考える理由は、こうした経験にある。AI はコードが正しいかを確認してくれるが、「君が見落とした観点はこれだよ」と指摘してくれるのは、同じ文脈を共有する同僚だ。

コードを書くことに正解はない。同じ模擬試験を解いた他の参加者も、それぞれ違う道を選び、それぞれに根拠があった。**大事なのは「なぜこう書いたのか」を説明できるかどうかだ**。この記事を読んでいる方も、一度は自分のコードを初めて見る人の目で読んでみてほしい。
