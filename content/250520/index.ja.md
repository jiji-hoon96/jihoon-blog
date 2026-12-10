---
emoji: ⚛️
title: 'React Fiber完全攻略'
seoTitle: 'React Fiber完全攻略: アーキテクチャとConcurrent Renderingの仕組み'
date: '2025-05-20'
updatedAt: '2026-12-10'
categories: フロントエンド React
description: "React Fiberがなぜ登場し、Fiberノードがどんな形をしているからレンダリングを止めて再開できるのかを整理する。二つのツリーを交互に使う方式、Lane優先度、RenderとCommitの二段階まで、Reactのソースコードで追いかける。"
keywords: "React Fiber, React Fiberアーキテクチャ, Stack Reconciler, Concurrent Mode, React 18 concurrency, useTransition, useDeferredValue, Suspense, Reactレンダリングの仕組み, Reactソースコード解析, Virtual DOM, Reconciliation, Lane優先度, フロントエンド面接"
locale: ja
translationOf: '250520'
sourceHash: 9a6857635a923c99cb623b6747ab4619fa8e1e0566aef7c76765ba9bada82f0c
---

最近 React に触れた開発者なら、ほとんどが一度は「Fiber」という言葉を聞いたことがあるはずだ。面接でよく出るテーマなので、「作業単位を分けて処理する」という説明には馴染みがあるかもしれない。けれども、Fiber がなぜ導入されたのか、それ以前の React はどう動いていたのか、Fiber がどう設計されているのかは、よく知らないことが多い。

この記事は、その三つを React のソースコードを追いながら整理したものだ。一言で言えば、Fiber は再帰で行っていたレンダリングをループに変え、どこまで進んだかを Fiber ノードというオブジェクトに書き留めておくことで、レンダリングを止めて再開できるようにした構造だ。

筆者も最初は Fiber を面接の定番質問くらいにしか思っておらず、一行の定義がすべてだと思っていた。ソースコードを覗いてみて初めて、Fiber が React のレンダリング全体を動かす構造だと分かった。

## Fiber 以前の Stack Reconciler

React 15 までは Stack Reconciler がレンダリングを担っていた。名前のとおり再帰呼び出しでコンポーネントツリーを上から下へなめていく方式なので、一度レンダリングを始めると、ツリーの最後まで処理しないと止まれなかった。

そのため、次のような限界があった。

- **レンダリング中に中断できない**: ツリー全体を一度に処理しなければならず、複雑な画面ではその間ブラウザが他のことをできなかった
- **優先度がない**: ボタンのクリックでもバックグラウンドのデータ更新でも、すべての更新を同じように処理した
- **アニメーションへの対応が難しい**: 画面が滑らかに動くには一フレームの中で作業が終わる必要があるが、再帰レンダリングはそれを保証できなかった
- **エラーが起きるとアプリ全体が止まる**: ツリーのどこかでエラーが起きると、アプリ全体が止まった

React チームは、作業を分け、優先度を付け、必要なら止めてまた再開できる新しい実行方式を考えた。そうして生まれたのが Fiber だ。設計の出発点は Andrew Clark が書いた [react-fiber-architecture](https://github.com/acdlite/react-fiber-architecture) というドキュメントだ。(このドキュメントを書いてまもなく React チームに加わったようだ。)

## Stack と Fiber の違い

Stack 方式は、子コンポーネントに出会うとすぐに再帰呼び出しで入っていく。

```jsx
function renderComponent(component) {
  const element = component.render();
  element.props.children.forEach(child => renderComponent(child)); // 재귀 호출
}
```

再帰呼び出しは JavaScript のコールスタックに積まれる。ツリーが深ければコールスタックも深くなり、その呼び出しがすべて終わるまで、ブラウザのメインスレッドは他のことができない。レンダリングが深くなると画面が固まるのはこのためだ。下の動画でその様子を見られる。

<video width="640" height="480" controls>
  <source src="/content/250520/stack.mov" type="video/mp4">
</video>

Fiber は再帰をループに変えた。コールスタックに任せていた「今どこまで進んだか」を、Fiber ノードという普通のオブジェクトに書き留めておく。オブジェクトは関数呼び出しが終わっても残るので、いつでも止めて、そのノードからまた再開できる。

```jsx
function performWork(deadline) {
  while (nextUnitOfWork && deadline.timeRemaining() > 5) {
    nextUnitOfWork = performUnitOfWork(nextUnitOfWork);
  }
  requestIdleCallback(performWork); // 나눠서 실행
}
```

`while` 文で一度に作業を一つずつ処理し、時間が足りなくなるとループを抜けてブラウザに順番を譲る。だからレンダリング中でも、ボタンのクリックのようなユーザー入力に反応できる。

<video width="640" height="480" controls>
  <source src="/content/250520/fiber.mov" type="video/mp4">
</video>

このコードは概念を見せるために `requestIdleCallback` を使ったが、実際の React はこの関数を使わない。この関数はブラウザが暇なときにしか呼ばれないので、メインスレッドが忙しいページでは React の作業がずっと後回しにされうる、と筆者は見ている。実際には React の Scheduler パッケージが `MessageChannel` で次の作業を予約する。理由は [React が MessageChannel を使う理由](/250515) に別途まとめておいた。

二つの方式の動きを自分で比べてみたいなら、<a href="https://animated-lollipop-2b6cbb.netlify.app/" target="_blank" rel="noopener noreferrer">ここを</a>クリックすればいい。

Andrew Clark のドキュメントは、Fiber の目標をこうまとめている。

- 作業を止めて、後でまた再開できる
- 作業ごとに異なる優先度を付けられる
- すでに終えた作業を再利用できる
- もう必要なくなった作業は捨てられる

## Fiber ノードの構造

Fiber ノードは、コンポーネント一つについて「何を、どこまで、どれくらい急いで」処理すべきかを書き留めたオブジェクトだ。React チームは内部構造を公式ドキュメントにまとめていないので、Andrew Clark のドキュメントと React のソースコード (`ReactFiber.js`) を見ながら、主なフィールドだけを見ていく。

### ReactElement と FiberNode

まず ReactElement と FiberNode を区別する必要がある。この二つはよく混同されるが、役割が違う。

```ts
// ReactElement: React.createElement()가 반환하는 가벼운 객체
export interface ReactElement {
  type: string | Function; // 문자열(HTML 태그) 또는 함수(컴포넌트)
  props: {
    [key: string]: any;
    children: ReactElement[];
  };
  key: string | null;
  ref: any;
  _owner: FiberNode | null;
}
```

ReactElement は「このコンポーネントをこの props で描いてほしい」という設計図にすぎない。状態やレンダリングの進み具合は持っていない。

FiberNode は、React がこの設計図を見て作る作業単位だ。状態、子と親とのつながり、優先度のように、レンダリングを進めるのに必要な情報がここにある。コンポーネントが関数なのか、クラスなのか、`div` のような HTML タグなのかも `tag` という数値で記録しておき、React はこの値を見てどんな処理をするかを選ぶ。

### type と key

`type` は、前回のレンダリングと比べるときに React が最初に見る値だ。

- 前回も `div` で今回も `div` なら、React はその Fiber ノードを再利用して props だけを変える
- 前回は `div` だったのに今回は `span` なら、既存の Fiber を捨てて新しく作る

`key` は主にリストをレンダリングするときに使う。key がないと、アイテムの順序が変わったときに、どのアイテムがどこへ移ったのかを React が知ることができない。すると DOM を必要以上にたくさん書き換えたり、コンポーネントの状態が違うアイテムに残ったり消えたりすることがある。

### child、sibling、return

Fiber が再帰なしにツリーを巡れる理由が、この三つのフィールドにある。

```js
function 부모() {
  return [<자식1/>, <자식2/>];
}
```

- **child**: 最初の子を指す。上の例では `부모` の child は `<자식1/>` だ
- **sibling**: 同じ親を持つ次の兄弟を指す。`<자식1/>` の sibling は `<자식2/>` だ
- **return**: 処理が終わった後に戻る親を指す。`<자식1/>` と `<자식2/>` の return はどちらも `부모` だ

普通のツリーなら子を配列 (`children[]`) で持つところだが、Fiber はあえてこうして一方向につながる連結リストにした。配列だと、止めてから再開するときに何番目の子まで処理したかを別に覚えておく必要がある。連結リストなら、今のノード一つを覚えておくだけで、そこから続けて巡れる。

React はこの構造でツリーを深さ優先で巡る。child をたどって下り、それ以上下りる場所がなければ sibling へ移り、兄弟もいなければ return をたどって親へ上がる。

### pendingProps と memoizedProps

`pendingProps` は今回のレンダリングに入ってきた新しい props で、`memoizedProps` は前回のレンダリングで使った props だ。

二つの値が同じなら、React はこのコンポーネントに変わったものはないとみなし、前回の結果をそのまま使う。このようにスキップすることを bailout と呼ぶ。

同じように、`memoizedState` にはフックの状態が、`updateQueue` にはまだ処理していない `setState` の呼び出しが入っている。`stateNode` は実際の対象を指す。`div` のようなタグなら実際の DOM ノード、クラスコンポーネントならそのインスタンスだ。

## current ツリーと workInProgress ツリー

React は Fiber ツリーを二つ持っている。今画面に描かれている current ツリーと、次の画面を準備する workInProgress ツリーだ。

ビデオゲームで画面のちらつきを防ぐ方法と同じだ。今見えている画面に直接描くと、描きかけの画面がユーザーに見えてしまう。そこで見えない場所で次の画面を描き終えてから、一度に差し替える。この方法をダブルバッファリングと呼ぶ。

React もすべての変更を workInProgress ツリーで行う。作業が終わると、`root.current = finishedWork` の一行で二つのツリーを入れ替える。だからレンダリングを途中で止めても、ユーザーが見ている画面は壊れない。

二つのツリーの同じ位置にあるノードは、`alternate` フィールドで互いを指している。

```js
currentFiber.alternate === workInProgressFiber;
workInProgressFiber.alternate === currentFiber;
```

React はレンダリングのたびに Fiber オブジェクトを新しく作るのではなく、`alternate` でつながった前回のオブジェクトを再利用する。

```js
function createWorkInProgress(current, pendingProps) {
  let workInProgress = current.alternate;
  if (workInProgress === null) {
    // 최초 렌더: 새 Fiber를 생성하고 alternate를 연결
    workInProgress = createFiber(current.tag, pendingProps, current.key, current.mode);
    workInProgress.stateNode = current.stateNode; // DOM 노드는 공유!
    workInProgress.alternate = current;
    current.alternate = workInProgress;
  } else {
    // 재렌더: 기존 alternate를 재사용, effect만 초기화
    workInProgress.pendingProps = pendingProps;
    workInProgress.flags = NoFlags;
    workInProgress.subtreeFlags = NoFlags;
    workInProgress.deletions = null;
  }
  // lanes, child, memoizedState 등을 복사
  workInProgress.childLanes = current.childLanes;
  workInProgress.child = current.child;
  // ...
}
```

最初のレンダリングのときだけ新しく作り、それ以降は既存のオブジェクトに変わった値だけを入れる。実際の DOM ノード (`stateNode`) は二つのツリーで共有する。オブジェクトを毎回新しく作らないので、メモリの後片付けの負担が減る。

## Lane 優先度

Fiber は更新ごとに優先度を付けて、急ぐものから処理する。その優先度を表す方式が Lane だ。

初期の Fiber は優先度を一つの数値で表していた。数値一つでは、「この更新だけを選んで先に処理する」といったことが難しかった。そこで Andrew Clark が [PR #18796](https://github.com/facebook/react/pull/18796) で Lane を導入した。

Lane は高速道路の車線に似ている。追い越し車線、走行車線のように車線ごとに用途があり、車両 (更新) は性質に合った車線に入る。管理システム (スケジューラー) は、どの車線の車を先に通すかを決める。

React はこの車線を数値のビット一つで表す。

```js
// 각 업데이트는 하나의 lane(단일 비트)을 가진다
const SyncLane =             /*  */ 0b0000000000000000000000000000010;
const InputContinuousLane =  /*  */ 0b0000000000000000000000000001000;
const DefaultLane =          /*  */ 0b0000000000000000000000000100000;
const TransitionLane1 =      /*  */ 0b0000000000000000000000100000000;
const IdleLane =             /*  */ 0b0001000000000000000000000000000;

// 배치(batch)는 여러 비트의 OR 조합이다
const SyncUpdateLanes = SyncLane | InputContinuousLane | DefaultLane;

// 특정 lane이 batch에 포함되는지 확인은 단순 비트 연산
const isIncluded = (lane & lanes) !== 0;
```

右のビットほど急ぐ。複数の更新を一まとまりとして扱いたければビットを OR で合わせ、ある更新がそのまとまりに含まれているかは AND 一回で確かめる。だから次に何を処理するかを素早く選べる。

優先度が低いからといって、永遠に後回しにされるわけではない。Lane ごとに待てる時間が決まっていて、その時間が過ぎると、それ以上先送りせずにすぐ処理する。

## Fiber の output

この節の output は、Andrew Clark のドキュメントが Fiber を説明するために使った概念だ。今の React のソースに `output` というフィールドがあるわけではないが、レンダリング結果が下から上へ集まる流れを見るにはこの説明が分かりやすい。

output は、実際の DOM に付けられる DOM ノードの情報だ。この output を作るのは、`div`、`img` のような HTML タグ、つまりホストコンポーネントだけだ。

```jsx
// 사용자 정의 컴포넌트: output 없음
function 아바타() {
  return <img src="profile.jpg" />;
}

// 호스트 컴포넌트: output 생성
<img src="profile.jpg" />
<div className="프로필" />
```

ブラウザは `<아바타/>` が何なのかを知らない。ユーザーが作ったコンポーネントは、最終的に HTML タグに展開されないとブラウザには理解できない。下のコンポーネントで見てみよう。

```jsx
function 프로필() {
  return (
    <div className="프로필">
      <아바타 />
      <유저정보 />
    </div>
  );
}

function 아바타() {
  return <img src="profile.jpg" alt="프로필" />;
}

function 유저정보() {
  return (
    <div>
      <h2>홍길동</h2>
      <p>개발자</p>
    </div>
  );
}
```

これらのコンポーネントが作る Fiber ツリーと output はこうなる。

```
프로필 (출력: 없음, 컴포넌트 함수)
  │
  └─► div.프로필 (출력: <div class="프로필">...</div>)
       │
       ├─► 아바타 (출력: 없음, 컴포넌트 함수)
       │    │
       │    └─► img (출력: <img src="profile.jpg" alt="프로필">)
       │
       └─► 유저정보 (출력: 없음, 컴포넌트 함수)
            │
            └─► div (출력: <div>...</div>)
                 │
                 ├─► h2 (출력: <h2>홍길동</h2>)
                 │
                 └─► p (출력: <p>개발자</p>)
```

output は下から上へ集まる。いちばん下の `img`、`h2`、`p` が先に DOM 情報を作り、その上の `div` が子の output を集める。ユーザーコンポーネントは自分の output を持たないので、子のものをそのまま上へ渡す。

```js
// 사용자 정의 컴포넌트는 자식의 출력을 위로 전달
아바타_fiber.output = img_fiber.output;
유저정보_fiber.output = 유저정보_div_fiber.output;
프로필_fiber.output = 프로필_div_fiber.output;
```

## Work Loop

作業を実際に分けるのは、`ReactFiberWorkLoop.js` の Work Loop だ。React は状況に応じて二種類のループを使う。

```js
// 동기 렌더링: 중단 없이 모든 Fiber를 처리
function workLoopSync() {
  while (workInProgress !== null) {
    performUnitOfWork(workInProgress);
  }
}

// 동시성 렌더링: Scheduler가 양보하라고 할 때까지 처리
function workLoopConcurrentByScheduler() {
  while (workInProgress !== null && !shouldYield()) {
    performUnitOfWork(workInProgress);
  }
}
```

`workLoopSync` は残りの Fiber がなくなるまで止まらない。`workLoopConcurrentByScheduler` は Fiber を一つ処理するたびに `shouldYield()` で Scheduler に尋ね、譲れと言われたらループを抜ける。Scheduler は、今回の作業を始めてから 5ms が過ぎたかどうかを見て答える。

ここで止まれるのは、次に処理する Fiber が `workInProgress` 変数に残っているからだ。次にループがまた回るとき、そのノードから続けて処理する。

Fiber を一つ処理する関数が `performUnitOfWork` だ。

```js
function performUnitOfWork(unitOfWork) {
  const current = unitOfWork.alternate;
  const next = beginWork(current, unitOfWork, renderLanes);
  unitOfWork.memoizedProps = unitOfWork.pendingProps;

  if (next !== null) {
    workInProgress = next;
  } else {
    completeUnitOfWork(unitOfWork);
  }
}
```

`beginWork` が今のノードを処理し、最初の子を返す。子があれば次の番はその子で、なければ `completeUnitOfWork` でこのノードを仕上げる。仕上げた後は、兄弟がいれば兄弟へ、いなければ親へ上がる。先ほど見た child、sibling、return をたどって巡る順序が、このコードだ。

## Render Phase と Commit Phase

Fiber のレンダリングは二段階に分かれる。Render Phase で何を変えるべきかを計算し、Commit Phase でその結果を実際の DOM に一度に反映する。計算は止められ、反映は止まらない。

Fiber がどんな順序で動くかは、下の画像をクリックすると自分で見られる。

[![React Fiber の動作順序を段階ごとに見せる可視化デモ](/content/250520/2.png)](https://storied-centaur-55230f.netlify.app/)

### Render Phase

Render Phase は、画面にどんな変更が必要かを計算するだけで、DOM には触れない。だからいつ止めて再開しても、ユーザーに中途半端に変わった画面が見えることはない。

先ほど見た `beginWork` と `completeWork` がこの段階を担う。

- **beginWork**: 下りながら、Fiber の種類に合った処理をし、子の Fiber を作ってつなぐ。props と context が前回と同じなら、その下のツリーを丸ごとスキップする
- **completeWork**: 上がりながら仕上げる。HTML タグなら DOM ノードを作り、コミットのときにやることを親のほうへ集めておく

```js
function beginWork(current, workInProgress, renderLanes) {
  // bailout 체크: props와 context가 변경되지 않았다면 스킵
  if (current !== null) {
    const oldProps = current.memoizedProps;
    const newProps = workInProgress.pendingProps;
    if (oldProps === newProps && !hasContextChanged()) {
      return bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
    }
  }

  switch (workInProgress.tag) {
    case FunctionComponent:
      return updateFunctionComponent(current, workInProgress, ...);
    case ClassComponent:
      return updateClassComponent(current, workInProgress, ...);
    case HostComponent:
      return updateHostComponent(current, workInProgress, ...);
    case SuspenseComponent:
      return updateSuspenseComponent(current, workInProgress, ...);
    // ... 약 25가지 이상의 케이스
  }
}
```

`completeWork` がやることを集めておくおかげで、Commit Phase は変わったもののない部分を丸ごとスキップできる。

### Commit Phase

Commit Phase は、計算された変更を実際の DOM に反映する。中途半端に変わった画面をユーザーが見ないように、一度始めたら最後まで止まらない。順序はこうだ。

1. **DOM を変える前**: 変わる前のスクロール位置のような値を読む。`getSnapshotBeforeUpdate` がここで実行される
2. **DOM の変更**: ノードを入れ、直し、消す。`componentWillUnmount` もこのときに実行される
3. **ツリーの入れ替え**: `root.current = finishedWork` で workInProgress ツリーが current ツリーになる
4. **Layout**: 変わった DOM を基準に `componentDidMount`、`componentDidUpdate`、`useLayoutEffect` が実行される
5. **Passive**: `useEffect` は別に予約されて後で実行される。だからブラウザが先に画面を描ける

ツリーの入れ替えが 2 と 4 の間にあるのには理由がある。`componentWillUnmount` は前のツリーを読む必要があり、`componentDidMount` は新しいツリーを読む必要があるからだ。

## Fiber の上に載った機能

React 18 以降の並行機能は、どれもここまで見てきた構造の上で動いている。

`startTransition(() => setState(...))` で包んだ更新には、優先度の低い Transition Lane が付く。そのレンダリングの途中でユーザー入力のような急ぎの更新が入ってくると、React はやっていたレンダリングを止めて、急ぎのものから処理する。止めた作業は workInProgress ツリーにしかなかったので、ユーザーが見ている画面はそのままだ。`isPending` でまだ終わっていないことが分かるので、ローディング表示を出せる。

`useDeferredValue` も同じ原理だ。違うのは、更新を送る側ではなく、値を受け取る側で使う点だ。検索ボックスの文字はすぐに変え、検索結果のリストは後で描く、といった使い方だ。

`<Suspense>` の中のコンポーネントがデータを待つと、React は return をたどって上がり、いちばん近い Suspense 境界を見つけて、そこに fallback を表示する。その間、兄弟ノードはレンダリングを続けられる。sibling へすぐに移れる連結リスト構造のおかげだ。

## おわりに

React Fiber は、再帰をループに変え、どこまで進んだかを Fiber ノードというオブジェクトに書き留めておくことで、レンダリングを止めて再開できるようにした構造だ。

その上に、連結リストでつないだツリー、二つのツリーを交互に使う方式、Lane 優先度、止められる Render と止まらない Commit が順に載っている。どれもユーザー入力により速く反応するためのものだ。

Fiber の内部実装は React のバージョンが上がるたびに変わっているので、この記事のコードもある時点の姿だ。それでも、作業を分け、優先度を付け、止めてまた再開するという考え方は、これからも変わらないだろうと筆者は考えている。

Fiber が面接で覚える一行の定義よりずっと大きく、React の機能を支える構造だということが伝わっていればうれしい。この記事を読んだ皆さんも、ソースコードを自分で覗きながら、それぞれの理解を積み上げていってほしい。

:::ref
- [repo] [React ソースコード, ReactFiberWorkLoop.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberWorkLoop.js)
- [repo] [React ソースコード, ReactFiberBeginWork.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberBeginWork.js)
- [repo] [React ソースコード, ReactFiberCompleteWork.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberCompleteWork.js)
- [repo] [React ソースコード, ReactFiberLane.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberLane.js)
- [repo] [React ソースコード, ReactFiber.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiber.js)
- [repo] [React ソースコード, Scheduler.js](https://github.com/facebook/react/blob/main/packages/scheduler/src/forks/Scheduler.js)
- [repo] [Issue #7942, Fiber Principles](https://github.com/facebook/react/issues/7942)
- [docs] [React 18 WG, New Suspense SSR Architecture](https://github.com/reactwg/react-18/discussions/37)
- [docs] [React 18 WG, Concurrent Scheduling](https://github.com/reactwg/react-18/discussions/27)
- [docs] [React v18.0 Blog Post](https://react.dev/blog/2022/03/29/react-v18)
:::
