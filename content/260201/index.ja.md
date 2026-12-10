---
emoji: 🧩
title: "抽象化"
seoTitle: "フロントエンドの抽象化: 良いコードのための設計原則"
date: "2026-02-01"
updatedAt: "2026-12-10"
categories: フロントエンド 設計 抽象化
description: "抽象化とは、コードを読む人が知るべき文脈を減らすことだ。抽象化レベルをそろえる、意図が伝わる名前を付ける、部品を組み立てるコンポーネント設計を React の例で整理し、早すぎる抽象化を避けていつ分離するかを判断するシグナルを扱う。"
keywords: "フロントエンド抽象化, Reactコンポーネント抽象化, Clean Code抽象化, 抽象化レベル, Level of Abstraction, 良いコードの書き方, 意図が伝わる名前, Composed Method, 漏れのある抽象化の法則, コンポーネント設計, カスタムフック設計, フロントエンドアーキテクチャ, Kent Beck, Robert C. Martin"
locale: ja
translationOf: '260201'
sourceHash: 3e94e6d197909e73c10664e002f6ca04e38805fcf423454921870a0db57c5558
---

この記事では、プログラミングにおける抽象化とは何か、良い抽象化をどう見分けるかを整理する。筆者の結論はこうだ。抽象化とは、コードを読む人が知るべき文脈を減らすことだ。分離したのに文脈が減らないなら、まだ分離するときではない。

筆者はフロントエンド開発をしながら、「このロジックをどこまで分離すべきか」「このコンポーネントをどんな単位で分けるべきか」を数えきれないほど悩んできた。最初は、共通部分を抜き出すことが抽象化だと思っていた。繰り返すコードは関数にし、似たコンポーネントは一つにまとめた。ところが、そうして作ったコードが時間とともに手を付けられない怪物になるのを何度か経験して、抽象化を考え直すようになった。

## 抽象と抽象化

二つの言葉は似て見えるが、一つは状態で、もう一つは行為だ。

抽象（Abstract）は、具体的な細部が抜けて核心だけが残った状態だ。TypeScript で `abstract` が付いたクラスやメソッドがそうだ。実装はまだ埋まっておらず、形だけが決まっている。

抽象化（Abstraction）は、複雑な対象から核心だけを残して残りを取り除く過程だ。コードを設計するときにやっているのがこれだ。複雑な実装は隠し、使う人に必要なインターフェースだけを残す。

日常で「抽象的だ」はよく「あいまいだ」という意味で使われる。プログラミングの抽象化は逆だ。その文脈に必要な情報は残し、不要な情報は忘れて、各レベルで何をするのかを正確に決めることだ。

## 抽象化が必要な理由

抽象化が必要なのは、より複雑なものを作るためだ。扱う要素が多すぎると、人はそのすべてを覚えて扱うことができない。だから要素をまとめて一つの単純な概念にする。

React がそうだ。コンポーネントを一つ描くために、React の中では Virtual DOM を作り、前の結果と比較し、実際の DOM を書き換えることが起きている。しかし下のように書く人は、その過程を知らなくても画面を作れる。

```tsx
<UserProfile name="jihoon" />
```

バンドラーも同じだ。以前は Webpack の設定を自分でいじるのが日常だったが、今は Next.js や Vite がその設定を隠してくれる。その分空いた時間を、ビジネスロジックやユーザー体験に注げる。だから筆者は、フロントエンド開発者にとって抽象化は特に重要な概念だと考えている。

複雑なものを隠して、それぞれが自分の領域だけに集中できるようにすること。そのおかげで、一人ですべてを理解しなくても大きなソフトウェアを作れる。では、抽象化は多ければ多いほど良いのだろうか。何を目標に抽象化すべきかから見ていこう。

## 文脈を減らす

抽象化を「共通部分を抜き出すこと」だと思っている開発者は多い。間違いではないが、それは抽象化のやり方の一つにすぎない。

**筆者が考える抽象化の目的は、コードを読む人が知るべき文脈を適切に減らすことだ**。例を一つ見てみよう。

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

このコードがやろうとしていることは「完了した注文の合計を求める」という一文だ。それなのに読む人は、ループの始まりと終わり、インデックスで取り出す要素、条件分岐、外側の変数が積み上がっていく様子まで、一度に頭に入れなければならない。

```typescript
const total = orders
  .filter((order) => order.status === "completed")
  .reduce((sum, order) => sum + order.amount, 0);
```

`filter` と `reduce` を使えば、「完了した注文だけを選ぶ」と「金額を足す」の二つだけを追えばいい。インデックスと累積用の変数はコードから消える。

さらに一歩進めることもできる。

```typescript
const total = sumCompletedOrders(orders);
```

これで読む人は、配列を回っていることすら知らなくていい。どう計算するかは隠れ、何を計算するかだけが残る。

普段書いている React のコードも、こうした抽象化が何層にも重なったものだ。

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

`emotion`、`date-fns`、`react` の内部コードがこのファイルに全部広げられていたら、どこがビジネスロジックでどこがライブラリなのか見分けにくいだろう。各ライブラリが自分の文脈を隠してくれるおかげで、このコンポーネントを読む人は「今日の日付を表示する」だけを見ればいい。

## 抽象化レベル

抽象化レベル（Level of Abstraction）が低いコードは、コンピューターが行う手順に近い。文字列を直接パースし、インデックスで配列を回し、DOM を直接書き換える。どう動くのかがそのまま見える。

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

抽象化レベルが高いコードは、ビジネスの言葉で書かれる。`processPayment(order)`、`sendNotification(user, message)` のようなものだ。何をするのかは見え、どうやるのかは隠れる。

Robert C. Martin は『Clean Code』で、これを「関数ごとに一つの抽象化レベル」という原則にまとめた。一つの関数の中に高いレベルと低いレベルが混ざっていると、読む人は一行ごとに、これが中心の流れなのか細かい実装なのかを判断しなければならないからだ。下の関数がそうだ。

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

ユーザー登録の流れを追って読んでいると、急にハッシュバッファ、SQL、メールテンプレートへと降りていき、また `sendWelcomeEmail` へと上がってくる。レベルが上下するたびに、読む人の頭の中も一緒に上下する。

レベルをそろえて書き直すとこうなる。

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

これで、すべての行が同じ高さで話している。ハッシュのアルゴリズムやメール送信の方法はそれぞれの関数が受け持ち、この関数を読む人は登録の流れだけを見ればいい。Kent Beck が『Smalltalk Best Practice Patterns』で Composed Method と呼んだものも同じ考えだ。

**一つの関数は、一つの抽象化レベルでだけ話すべきだ**。これを守るだけでも、コードは目に見えて読みやすくなる。

## 共通点の抽出と部品の組み立て

よく「具体的なものの共通点を抜き出して抽象を作れ」と言われる。間違った方法ではないが、このやり方だけに頼ると、今の要件に閉じ込められた設計になりやすい。

トースト通知を例にしてみよう。最初の要望は「保存が終わったら、下に短い案内メッセージを出してください」だ。今の要望から共通点を抜き出すとこうなる。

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

今の要望はすべて解決できる。

ところが数日後、企画担当が「成功と警告に応じて左にアイコンを入れてください」と言う。`hasIcon`、`iconName` が増える。すぐに「アップロードの進捗バーが付いたトーストも必要です」が来る。また `progress` が増える。

何度か繰り返すと、`Toast` は props が十個を超え、この組み合わせは使えてあの組み合わせは使えないという規則まで覚えなければならないコンポーネントになる。その規則はたいていコメントにすら残らない。「トーストはこういう形だ」という今の姿から出発したので、変わるたびに崩れたのだ。

だから筆者は逆の方向が好きだ。共通点を抜き出す代わりに小さな部品を先に考え、その部品を組み立てて具体的なものを作る。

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

「トーストは何かを入れる浅い箱」という変わりにくい部分と、「その中に何が入るか」というよく変わる部分が分かれた。これで `Toast` の中に手を入れずに、新しい部品を足したり、既存の部品を別の形で組み合わせたりできる。どの props の組み合わせが使えるかを覚える必要もない。入れたいものを入れればいい。

経験の多い開発者なら、最初から制御の反転（IoC）で設計すればいいのでは、と言うかもしれない。その通りだ。ただ、そういう判断は、どこがよく変わるかという感覚があってこそ出てくる。その感覚がまだ足りないなら、「この機能はどんな部品でできていて、部品をどう組み立てるか」から出発するほうが、変えやすい設計をずっと作りやすい。

では、部品はどんな基準で分け、外にはどう見せるべきだろうか。

## 良い抽象化の三つの条件

### 名前と型

よく抽象化されたモジュールは、ソースコードを開かなくても何をするのかがわからなければならない。Kent Beck は『Implementation Patterns』でこれを「意図が伝わる名前（Intention-Revealing Name）」と呼んだ。ここで使える道具が名前と型だ。

```typescript
// 도대체 뭘 하는 건지 알 수 없는 함수
function calculate(price: number, rate: number): number;

// 이름과 타입만으로 동작을 유추할 수 있는 함수
function calculateDiscountedPrice(originalPrice: number, discountRate: number): number;
```

`calculateDiscountedPrice` は、名前を見るだけで、元の価格と割引率を受け取って割引後の価格を返すとわかる。中でどう計算しているかは知らなくていい。`calculate` は何を計算するのかわからないので、結局ソースを開かないと使えない。抽象化した意味がなくなる。

名前に選ぶ動詞も、その関数の抽象化レベルを表す。ただし動詞だけでレベルが決まるわけではなく、一緒に来る名詞まで見る必要がある。

- **低いレベル**: `parse`、`encode`、`decode`、`serialize`、`convert` のように、データを直接変換したりデータ構造を扱ったりする動詞
- **中間のレベル**: `get`、`save`、`load`、`validate` のように、技術的な動作だが意図がある程度見える動詞
- **高いレベル**: `register`、`refund`、`confirm`、`cancel` のように、ビジネスの言葉なので中の手順が見えない動詞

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

Martin は、一つの概念には一つの単語を使えとも言った。同じ動作に `fetch`、`retrieve`、`get` を混ぜて使うと、読む人は三つが別の動作なのか迷う。

コンポーネント名も同じだ。`Button` はどこでも使う低いレベルの UI 部品で、`SubmitOrderButton` は注文を送信するというビジネスの意図が見える高いレベルの名前だ。

[Coding Horror](https://blog.codinghorror.com/) の Jeff Atwood は、`Manager` という接尾辞を問題に挙げたことがある。`UrlManager` は URL を集めておくのか、検査するのか、作るのかがわからない。`UrlBuilder`、`UrlValidator`、`UrlPool` のように役割を表すほうがいい。名前があいまいなら、そのモジュールが受け持つ仕事そのものがあいまいだというシグナルかもしれない。

### 入力の自由度

モジュールを設計するときは、外に機能をどこまで開くかを決めなければならない。この決定によって、使う人の体験は大きく変わる。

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

一つ目のボタンは `children` だけを受け取る。`onClick` も `disabled` も渡せないが、使う人は悩むことがない。

二つ目のボタンは `button` 要素の属性をすべて受け取る。自由だが、使う人は何十個もある prop のうちどれを使うべきか悩まなければならない。筆者はこういう状況を「コンポーネントが開発者に悩みを押し付けている」と表現する。

正解はなく、誰がどんな目的で使うかに合わせて決める。デザインシステムの基本ボタンなら props を制限して一貫性を守るほうがよく、汎用のユーティリティコンポーネントなら広く開くほうがいい。細部を知らなくていい人にあまり開きすぎると混乱が増えるだけで、いろいろな場面で使う人にあまり閉じすぎると使い道がふさがれる。

### 抽象化の単位

どこまでを一つのモジュールにまとめるかも悩みどころだ。フロントエンドでよくある間違いは、カスタムフックを抜き出しすぎることだ。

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

一つのコンポーネントでしか使わないロジックをフックに切り出すと、読む人は二つのファイルを行き来しながら文脈をつなぎ合わせなければならない。文脈を減らすはずの抽象化が、かえって文脈を増やした。

逆に、一つのフックに詰め込みすぎるのも問題だ。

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

こういうフックはテストしにくく、一つを直すと関係のない部分まで影響を受けることがある。

適切な単位を見分ける基準は一つだ。その分離は、読む人の文脈を実際に減らしているか。分離した結果、文脈が散らばってかえって把握しにくくなったなら、まだその抽象化をするときではない。

## 早すぎる抽象化

では、抽象化はいつするべきだろうか。**筆者の基本の前提は、抽象化を急がないことだ**。

はっきりしたシグナルがないなら、コードをそのままにしておくほうが、間違って抽象化してあとでほどくよりましだ。間違った抽象化はたいていこうして生まれる。

1. コード A とコード B に似たパターンが見える。
2. 「DRY 原則だから共通関数に抜き出さなきゃ!」と抽象化する。
3. コード C でも同じ関数を使うが、少し違う動作のためにパラメータを一つ足す。
4. コード D、E でも使ううちに、条件分岐とパラメータがどんどん増える。
5. ついにこの関数は、あらゆる場所で使われているのに誰も触るのを怖がるコードになる。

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

こうなったら、後戻りするのが一番早い。抽象化したコードを各使用箇所にもう一度展開し、使用箇所ごとに要らないコードを消す。きれいになった状態で本当の共通点が見えたら、そのときにもう一度抽象化する。

筆者が抽象化するときだと感じるシグナルはこういうものだ。

- **一貫性が崩れるとき**: 同じロジックが、ある場所ではインラインで、ある場所では関数で散らばっている
- **内部構造が漏れ出すとき**: 外から知る必要のない細かい実装を、呼び出す側がいちいち扱っている
- **自分の手順を隠せないとき**: モジュールが中の手順を隠せず、使う側がその手順をそのままなぞらなければならない

こうしたシグナルは気づきやすい。難しいのは無視しないことだ。スケジュールに追われると「とりあえず動くからあとで整理しよう」となり、その「あと」はなかなか来ない。

チームの中で基準が同じであることも必要だ。同じ種類のロジックが、ある場所ではインライン、ある場所では関数、ある場所ではカスタムフックに分かれていると、新しく読む人はその違いに意図があるのか迷う。抽象化するにしてもしないにしても、基準は一貫しているべきだ。

Joel Spolsky が 2002 年に唱えた「漏れのある抽象化の法則（The Law of Leaky Abstractions）」も覚えておく価値がある。抽象化は複雑な実装を隠そうとするが、その細部は結局外に漏れ出すという法則だ。知らなくていいようにしたのに、実際には知らないとちゃんと使えない瞬間が来る。

TCP は不安定なネットワークを安定した接続のように見せるが、ケーブルが切れればその約束は破れる。React は画面の更新を宣言的に書けるようにしてくれるが、再レンダリングを最適化するには結局中の動きを知る必要がある。完璧な抽象化はないので、抽象化するときは、その抽象化が壊れたときに使う人が対応できるかまで考えなければならない。抽象化は働く時間は減らしてくれるが、学ぶ時間までは減らしてくれない。

## 体得

同僚と抽象化について話したことがあるが、そのとき聞いた言葉が印象に残っている。抽象化のシグナルに気づき、適切なときに適切なレベルで分けるのは、結局は感覚の領域だというのだ。

先に挙げた原則はたしかに重要だ。しかし、コードを書いている瞬間に原則を一つずつ思い浮かべて「これを分離するかしないか」を考えていると、かえって流れが途切れる。試合中にジャブを打ちながら肘の角度を意識すると、タイミングを逃すのと同じだ。

コードを書き進めていると、抵抗感がこみ上げる瞬間がある。「このロジックはここにあってはいけない気がする」「このコンポーネントは知りすぎている気がする」という感覚だ。その感覚が抽象化のシグナルであり、それに自然に気づいて反応することが体得だ。

この感覚は一朝一夕には身につかない。いろいろなパターンを学び、他人のコードをたくさん読み、自分で試行錯誤してみて初めて身につく。あとで同僚に「なんでこれを分離したの?」と聞かれたとき、「これは〇〇だから分離した」と自然に答えられれば、体得したということだ。

## おわりに

プログラミングにおける抽象化とは、複雑なものを隠して単純に見せ、コードを読む人が必要な文脈だけに集中できるようにすることだ。良い抽象化のために覚えておくことを、もう一度書くとこうなる。

- 焦って抽象化せず、はっきりしたシグナルが見えたときに分離する。
- 一つの関数は、一つの抽象化レベルでだけ話す。
- 名前と型で動作を表し、ソースを開かなくても使えるようにする。
- 入力の自由度を、モジュールの目的と使う人に合わせて決める。
- 間違った抽象化の上に付け足すより、ほどいてやり直す。
- これらすべてが意識しなくても出てくるよう、いろいろなパターンを体に染み込ませる。

適切な抽象化レベルは、ビジネスの状況、チームの構成、プロジェクトの性格によって変わる。ただ、抽象化の目的が人にとって理解しやすいコードを作ることだという点は変わらない。

皆さんも、それぞれのコードで「この抽象化は本当に文脈を減らしているか」と一度問いかけてみてほしい。その問い一つだけでも、コードを見る目が少しは変わるはずだ。

:::ref
- [article] [Evan Moon, 抽象、そして抽象化](https://evan-moon.github.io/2023/01/15/what-is-abstract/)
- [docs] [React, Reusing Logic with Custom Hooks](https://react.dev/learn/reusing-logic-with-custom-hooks)
:::
