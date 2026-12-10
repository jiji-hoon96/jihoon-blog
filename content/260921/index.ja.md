---
emoji: 🪟
title: 'overlay-kit'
seoTitle: 'overlay-kit、Reactモーダルを宣言的に開くインターフェースとopenAsyncの構造'
date: '2026-09-21'
updatedAt: '2026-12-10'
categories: フロントエンド React ライブラリ
description: '開いているかどうかをグローバルストアに置き、呼び出し側が開閉していたモーダルを await 一行に置き換えた。似たインターフェースの overlay-kit をソースまで読み、呼び出し側に JSX を書く方式と文字列 key で開く方式がそれぞれ何を得て何を失うかを整理した。'
keywords: 'overlay-kit, Reactモーダル 状態管理, 宣言的インターフェース, openAsync, useOverlay, Promise モーダル, Reactオーバーレイ, nice-modal-react'
locale: ja
translationOf: '260921'
sourceHash: d2aedd220a07b1aa962b4ee538ad694b48a25bc39879da1f664ed3236140512a
---

この記事は、会社で担当している画面のモーダルのコードを直した記録だ。もともとはモーダルが開いているかどうかをグローバルストアに置き、モーダルを開いた側が自分で閉じていた。これを `await` 一行で開いて結果を受け取る方式に変えた。

直している間に、似たインターフェースを持つ [overlay-kit](https://github.com/toss/overlay-kit) をソースコードまで読んでみた。そこで分かったことは二つある。

筆者が直したのは、状態をどこに置くかではなく、閉じるコードを誰が書くかだった。そして overlay-kit のように呼び出す場所にモーダルの JSX を直接書くと読みやすいが、渡した JSX が関数として保存され、外から変えられない。同じ id で開き直すと新しく渡した JSX が無視されるのもそのためだ。

筆者は宣言的なコードが好きだ。モーダルを出し、閉じ、その中で非同期処理をする仕事は、モーダル側が受け持つほうがいいと考えている。

## 状態として持っていたモーダル

筆者は[状態管理](/260518)の記事で、モーダルが開いているかどうかをいちばん単純なローカル状態の例として挙げた。一つのコンポーネントの中でだけ使い、外側は知る必要も知る権利もない状態だと書いた。しかし、モーダルが数十種類になり、互いに重なって開き、結果を呼び出し元に返さなければならなくなると、その状態はコンポーネントの中にとどまっていない。

筆者が出会ったコードは、開いているモーダルの一覧をグローバルストアに置いていた。社内のコードなので、下の例は名前を変えて構造だけを移している。

```tsx
const [openPopup, closePopup] = useModalStore(
  useShallow((state) => [state.openPopup, state.closePopup]),
);

const handleAddNote = useCallback(() => {
  openPopup(PopupType.ADD_NOTE, {
    itemId,
    onClose: () => closePopup(PopupType.ADD_NOTE),
    onSubmit: (note) => {
      closePopup(PopupType.ADD_NOTE);
      saveNote(note);
    },
  });
}, [closePopup, openPopup, itemId]);
```

このコードでは、モーダルを一つ出すのに呼び出す側が三つのものを書く必要があった。開くコード、結果を受け取るコールバック、閉じるコードだ。

開く関数はストアから取り出す必要があるので、コンポーネントの中でしか手に入らない。そのため、API のレスポンスを横取りする場所やルーターのようにフックを使えない場所でモーダルを出すには、この関数を引数として渡していく必要があった。

結果は `onSubmit` と `onClose` の二つのコールバックで返ってくる。モーダルを出したあとにやることがあればその処理がコールバックの中に入り、モーダルを二つ続けて出すとコールバックの中にコールバックができる。

閉じるのも呼び出す側の仕事だ。モーダルを開いた側がモーダルの種類を覚えておき、`closePopup(PopupType.ADD_NOTE)` で閉じる。だから同じ定数が一つの関数の中に三回出てくる。別のモーダルの定数を書き間違えても同じ型なので型チェックを通り、関係ないモーダルが閉じる。

## 結果を待つインターフェース

筆者が直した方式は、モーダルを関数呼び出しで開き、その関数がモーダルの終わった結果を Promise で返すようにするものだ。

```tsx
const result = await openModalAsync('ADD_NOTE', { itemId });
if (result.reason !== 'confirmed') return;

await saveNote(result.value);
```

こう変えると三つのことが変わった。開く関数がフックではなく普通の関数になり、コンポーネントの外からも呼べる。結果が戻り値として返ってくるので、そのあとの処理を同じ関数の中に続けて書ける。閉じるのはモーダルが自分でやる。

Promise は一度しか終わらない。だから、モーダルがどう終わったのかをその結果一つにすべて詰める必要があり、`reason` を五つに分けた。ユーザーが確認したのか、キャンセルしたのか、ただ閉じたのか、同じ種類の新しいモーダルに置き換わったのか、画面全体を片付ける途中で強制的に閉じられたのかだ。真偽値一つだけにすると「キャンセル」と「画面がまるごと片付けられた」が同じ値になるが、後処理が必要な画面では二つを区別する必要があった。

逆に Promise を終わらせなければ、呼び出した側は永遠に待つ。コールバックは呼ばなくても何も起きないが、`await` は止まったまま残る。だから、モーダルを画面から取り除く経路が増えるたびに、その経路も Promise を終わらせるかを確認する必要があった。置き換えと強制終了がそれぞれ `reason` を一つずつ持っているのはそのためだ。

## overlay-kitの呼び出し側

overlay-kit でモーダルを開くコードはこうなっている。

```tsx
const confirmed = await overlay.openAsync<boolean>(({ isOpen, close }) => (
  <ConfirmDialog
    open={isOpen}
    onConfirm={() => close(true)}
    onCancel={() => close(false)}
  />
));
```

筆者はこのインターフェースに良い点を三つ見た。

一つ目に、何が開くのかが呼び出す場所に見える。筆者が作った側は `'ADD_NOTE'` という文字列 key を渡し、その key がどのコンポーネントなのかは別のファイルが知っている。key と、そのモーダルを読み込む `import()` 関数を対にしたファイルだ。

```tsx
export const modalImporters = {
  ADD_NOTE: () => import('.../add-note-modal'),
  CONFIRM: () => import('.../confirm-modal'),
  // 모달 종류만큼 이어진다
} as const;
```

overlay-kit はその場所に JSX を直接書くので、コードを読む人は別のファイルに移動しなくても何が出るのかが分かる。

二つ目に、結果の型を呼び出す場所で決める。`openAsync<boolean>` の `boolean` が、そのまま `close` に渡す値の型であり `await` の結果の型だ。モーダルごとに結果の型を別に宣言して登録する必要がない。

三つ目に、閉じることと消すことが分かれている。`close` は `isOpen` だけを `false` に変え、コンポーネントはそのまま残す。実際に消すのは `unmount` だ。

[公式ドキュメント](https://overlay-kit.slash.page/ko/docs/guides/introduction)は、閉じるアニメーションを見せるために `close` のあともメモリに残しておくと説明している。筆者が作った側は閉じるとすぐ一覧から外れるので、閉じるアニメーションは UI ライブラリのコンポーネントに任せている。

## overlay.openからレンダーまで

インターフェースが気に入ったので、内側も読んでみた。コンポーネントの外で呼ぶ関数一つが、どうやって React の画面の中にモーダルを描くのかが気になった。

### イベントとリデューサー

`overlay.open` は状態を直接変えず、イベントを一つ送る。

```ts
// packages/src/event.ts
const open = (controller: OverlayControllerComponent, options?: OpenOverlayOptions) => {
  const overlayId = options?.overlayId ?? randomId();
  const componentKey = randomId();
  const dispatchOpenEvent = createEvent('open');

  dispatchOpenEvent({ controller, overlayId, componentKey });
  return overlayId;
};
```

イベントを受け取るのは、アプリを包む `OverlayProvider` だ。Provider は `useReducer` でオーバーレイの一覧を持っていて、イベントが来ると一覧に新しいオーバーレイを `ADD` する。このとき `isOpen` は `false` で入れる。

```tsx
// packages/src/context/provider/index.tsx
const [overlayState, overlayDispatch] = useReducer(overlayReducer, {
  current: null,
  overlayOrderList: [],
  overlayData: {},
});

const open: OverlayEvent['open'] = useCallback(({ controller, overlayId, componentKey }) => {
  overlayDispatch({
    type: 'ADD',
    overlay: { id: overlayId, componentKey, isOpen: false, isMounted: false, controller },
  });
}, []);
```

そして、オーバーレイが画面に付いた次のフレームで `OPEN` を送り、`isOpen` を `true` に変える。

```tsx
// packages/src/context/provider/content-overlay-controller.tsx
useEffect(() => {
  requestAnimationFrame(() => {
    overlayDispatch({ type: 'OPEN', overlayId });
  });
}, [overlayDispatch, overlayId]);
```

筆者は、コンポーネントの外で開く関数なのだから状態も React の外にあるのだろうと思っていた。実際には Provider の中の `useReducer` にあり、React の外にあるのは状態を持たないイベントの通り道だけだ。overlay-kit も一時期、状態を React の外のストアに移したが、Suspense とうまく合わず[元に戻した](https://github.com/toss/overlay-kit/issues/148)。呼ぶ場所だけを外に置き、状態は React の中に置いたわけだ。

呼び出す側から見れば `overlay.open()` 一行だが、中ではイベントを送り、`ADD` し、1フレーム待ってから `OPEN` するという順序が決まっている。宣言的なインターフェースだからといって命令的なコードが消えたわけではなく、ライブラリの内側に移ったのだ。

### 開閉時のアニメーション

1フレーム待ってから開くことと、`close` と `unmount` を分けたことは、同じ理由から来ている。CSS アニメーションは、開始の見た目と終了の見た目の両方が実際に画面に描かれないと動かない。[MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_transitions/Using_CSS_transitions)も、追加したばかりの要素は最初から終了の見た目だったかのように扱われると警告している。

そのため、開くときと閉じるときで、それぞれ防ぎ方が違う。

| | 開くとき | 閉じるとき |
|---|---|---|
| 問題 | 開始の見た目がない | 終了の見た目を描く前に消える |
| 解決策 | 閉じた状態で先に付け、次のフレームで開く | `isOpen` だけを切り、あとで消す |
| タイミングを知っている側 | ライブラリ | 利用者 |

開く側は1フレーム待つだけでいいので、ライブラリが処理する。閉じる側はアニメーションにどれだけかかるかをライブラリが知りようがないので、利用者がアニメーションの終わったあとに `unmount` を呼ぶ必要がある。

### Promiseで包んだopenAsync

`openAsync` は `open` を一枚包んだものだ。

```ts
// packages/src/event.ts
const openAsync = async <T>(controller: OverlayAsyncControllerComponent<T>, options?: OpenOverlayOptions) => {
  return new Promise<T>((_resolve, _reject) => {
    open((overlayProps, ...deprecatedLegacyContext) => {
      const close = (param: T) => {
        _resolve(param);
        overlayProps.close();
      };
      const reject = (reason?: unknown) => {
        _reject(reason);
        overlayProps.close();
      };
      const props: OverlayAsyncControllerProps<T> = { ...overlayProps, close, reject };
      return controller(props, ...deprecatedLegacyContext);
    }, options);
  });
};
```

モーダルに渡す `close` をすり替えているだけだ。新しい `close` は値を受け取って Promise を終わらせたあと、元の `close` を呼ぶ。結果の型を呼び出す場所で決められる理由もここにある。`T` が `close` に渡す値の型であり、Promise の型でもある。

ただし、Promise は `close` を呼んだときにしか終わらない。オーバーレイを `unmount` だけで消すと、Promise は永遠に終わらない。この問題は [issue #169](https://github.com/toss/overlay-kit/issues/169) として上がっていて、まだ開いたままだ。

また、Promise は閉じるアニメーションの終わりを待たず、閉じ始めたときに終わる。確認を受けて API を呼ぶ流れなら問題ないが、確認を受けて次のモーダルを開く流れだと、前のモーダルが消えていく間に次のモーダルが出てくる。

## 同じidで開き直したとき

リデューサーを読んでいて、おかしな箇所を一つ見つけた。同じ id で閉じてから開き直すと、新しく渡した JSX を捨てて、前のものをそのまま開き直す。

```ts
// packages/src/context/reducer.ts
case 'ADD': {
  if (state.overlayData[action.overlay.id] != null && state.overlayData[action.overlay.id].isOpen === false) {
    const overlay = state.overlayData[action.overlay.id];
    if (overlay == null || overlay.isOpen) {
      return state;
    }
    return {
      ...state,
      current: action.overlay.id,
      overlayData: { ...state.overlayData, [action.overlay.id]: { ...overlay, isOpen: true } },
    };
  }
  // ...
```

`overlayId` を指定して開いたオーバーレイを `close` したあと、同じ id で開き直すとこの分岐に入る。ここで返す状態は前の `overlay` をそのまま使い、新しく入ってきた `action.overlay` は見ない。新しく渡したコンポーネントはどこにも使われない。

コードを読むだけでは確信が持てなかったので、ライブラリのリポジトリにテストを足してみた。違う文字を描くコンポーネント二つを、同じ id で順に開いた。

```tsx
const ControllerA = ({ isOpen }: { isOpen: boolean }) => (isOpen ? <div data-testid="b">AAA</div> : null);
const ControllerB = ({ isOpen }: { isOpen: boolean }) => (isOpen ? <div data-testid="b">BBB</div> : null);

overlay.open(ControllerA, { overlayId: 'id-close' });
overlay.close('id-close');
overlay.open(ControllerB, { overlayId: 'id-close' });
```

| 手順 | 画面に出たもの |
|---|---|
| A を開いて `close` したあと B で開き直す | `AAA`。B が捨てられる |
| A を開いて `unmount` したあと B で開き直す | `BBB`。正しく替わる |
| カウンターを1上げて `close` したあと開き直す | `1`。コンポーネントの状態が残っている |

三行目はドキュメントが機能として説明している動作なので、予想どおりだ。問題は一行目だ。

同じリデューサーの後半には、閉じてから開き直すといちばん前に持ってくるというコメントとコードがある。ところが、前の分岐が先に終わってしまうので、このコードは実行されない。オーバーレイを二つ重ねて開き、下に敷かれた側を閉じて開き直してみたが、DOM の順序は変わらなかった。

筆者が作った側は、この状況をオプションで選べるようにしておいた。同じ種類のモーダルを開き直すときに、既存のものを残すか新しい props に替えるかを呼び出す側が選ぶ。替えるほうを選ぶと、既存の Promise は `replaced` で終わる。

**二つの設計の違いは、モーダルをデータとして扱うか関数として扱うかにある**。筆者の方式は文字列 key と props がストアにあるので、あとで替えたり更新したりできる。overlay-kit は渡した JSX の関数をそのまま保存するので、一度保存されると外からその中身を変える方法がない。

## 呼び出し側JSXの代償

呼び出す場所に JSX を書く方式が、文字列 key の方式よりいつも優れているわけではない。払うコストが三つある。

### 標準では効かないコード分割

呼び出す場所に JSX を書くには、その場所でモーダルのコンポーネントを import する必要がある。モーダルが重い編集画面で、そのボタンを押すユーザーが少ないなら、その重さが一覧画面のファイルに一緒に載る。

`React.lazy` で分けることはできる。実際に試すと、`open` の前にはモジュールを読み込まず、開いたときにローディング画面が先に出てから本体が出た。

```tsx
const Heavy = React.lazy(() => import('./HeavyModal'));

overlay.open(({ isOpen, close }) => isOpen ? (
  <Suspense fallback={<Spinner />}><Heavy onClose={close} /></Suspense>
) : null);
```

違いはデフォルトにある。筆者が作った側は key ファイルの値がすべて `import()` なので、コードが自動で分かれる。overlay-kit は呼び出す場所ごとに自分で書く必要がある。

### unmount を呼ぶ場所

`close` だけ呼んで終わると、オーバーレイの情報がメモリに残る。だから `unmount` をいつ呼ぶかを利用者が決める必要がある。公式ドキュメントも、デザインシステムごとにどこで `unmount` を呼ぶべきかを別々に案内している。

MUI と Mantine はアニメーションが終わったときに呼ばれるコールバックで呼べばよく、そういうコールバックがなければアニメーションの長さぶんのタイマーを置くよう案内している。案内がライブラリごとに分かれていること自体が、この設計のコストだ。

### Provider の位置でのレンダー

オーバーレイは `OverlayProvider` のすぐ隣に描かれる。ポータルを使わないので、React Native でも同じコードが動く。その代わり、`OverlayProvider` より内側で提供したコンテキストはオーバーレイの中から見えない。ルーターやフォームのコンテキストに頼るモーダルなら、この点をまず確認する必要がある。

## 宣言的という言葉の範囲

筆者はこのインターフェースを宣言的と呼んで記事を始めたが、`overlay.openAsync(...)` は誰が見ても関数呼び出しだ。

[React の公式ドキュメント](https://react.dev/learn/reacting-to-input-with-state)は、宣言的な方式を、画面を直接オンオフする代わりに見せたいものを伝えると React がうまく変えてくれる方式だと説明している。命令的なのは車に乗った人に道を一つずつ指示することで、宣言的なのはタクシーに乗って目的地だけを告げることだというたとえも挙げている。前で見た overlay-kit もそうだ。呼び出す側は一行だが、中ではイベントを送り、二回 dispatch する手続きが動いている。

overlay-kit のドキュメントは、`useState` で開いているかどうかを持ち、イベントハンドラーで切り替えるコードを命令的と呼んでいる。Toss の技術ブログの[宣言的なコードについての記事](https://toss.tech/article/frontend-declarative-code)はもっと広く、抽象化のレベルが上がったコードを宣言的と呼んでいる。

筆者はこの言葉を、呼び出す側が閉じるコードを書かないという意味に絞って使うことにした。いつ閉じるか、閉じる間に何を残すかはモーダル側が決め、呼び出す側は何を出すかと結果として何を受け取るかだけを書く。

この基準で見ると、`useState` で `isOpen` を持っているコードと、グローバルストアに開いている一覧を置いて呼び出す側が閉じるコードは同じ側にいる。保存場所が違うだけで、閉じるコードを呼び出す側が書くという点は同じだ。

## おわりに

筆者が会社のコードで直したのは、状態の保存場所ではなく、閉じるコードを誰が書くかだった。グローバルストアを使っていたときも状態はすでにコンポーネントの外にあったが、開閉のコードは相変わらず呼び出す側にあった。`await` 一行に変えて初めて、閉じるコードがモーダルの中に入った。

overlay-kit は同じ場所にたどり着いたあと、さらに一歩進んだ。何を出すかまで呼び出す場所に書かせたのだ。読みやすいが、そのぶんモーダルが関数になり、一度保存されると外から変えられない。同じ id で開き直したときに新しい JSX が無視されるのも、ここから来ている。

逆に文字列 key で扱うと、モーダルがデータになって替えたり更新したりコードを分けたりできるが、呼び出す側は名前しか知らなくなる。

インターフェースが気に入ったという感覚はかなり信頼できる。ただ、その感覚が正確に何を指しているのかは、一度は言葉にしてみる必要がある。いま使っているライブラリについても、一度はそうしてみてほしい。

:::ref
- [repo] [desko27/react-call](https://github.com/desko27/react-call)
:::
