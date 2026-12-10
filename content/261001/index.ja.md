---
emoji: 🧱
title: 'React アプリの layer'
seoTitle: 'Reactアプリのレイヤー分割、hookとdomain objectとStrategyで決済画面をリファクタリング'
date: '2026-10-01'
updatedAt: '2026-12-10'
categories: フロントエンド React アーキテクチャ
description: 'Juntao Qiu の記事に沿って、決済画面一つを hook、domain object、Strategy、fetch 関数へ順に分けてみた。各段階でどんな不便が次の段階の理由になるのか、サンプルリポジトリをそのまま持ち込むとどこで壊れるのかもまとめた。'
keywords: 'React レイヤー分割, React アーキテクチャ, カスタムフック 分離, domain object, Strategy パターン React, Presentation Domain Data layering, React リファクタリング'
locale: ja
translationOf: '261001'
sourceHash: f77f140726bfd34fc7eeb3724295879a4dba0c83973d1189014cde6d1ee48357
---

この記事は、component 一つに fetch、計算、画面の描画が全部入っている決済画面を、いくつかのかけらに分けてみた記録だ。順番は hook、描画だけをする component、domain object、Strategy、fetch 関数だ。各段階で、その段階で生じた不便が次の段階に進む理由になる。

結論から言うと、この順番は従う価値があるが、最後まで行く必要はない。いま抱えている不便がどの段階のものかを見て、そこで止まればいい。そして、サンプルコードをそのまま持ち込むと、Strategy オブジェクトを作る場所と effect の中の fetch で問題が起きる。

骨組みは Thoughtworks の Juntao Qiu が martinfowler.com に書いた [Modularizing React Applications with Established UI Patterns](https://martinfowler.com/articles/modularizing-react-apps.html) だ。原文を筆者の言葉で言い直しており、本文の図はすべてこの原文から持ってきた。そこに、著者の[サンプルリポジトリ](https://github.com/abruzzi/payment-round-up-refactoring)を実際に動かしてみた結果を付け加えた。

## React は view library

著者の出発点は、React アプリも普通の JavaScript アプリだということだ。React は画面を描く library にすぎず、計算や業務ルールをどこに置くかは最初から関心の外にある。

それなら、昔のデスクトッププログラムの時代から使われてきたやり方をそのまま使える。コードを画面(presentation)、業務ルール(domain)、データアクセス(data)の三つの層に分けることだ。

分けないと、一つのファイルの中で注文状態をリクエストする行の次に文字列の空白を削る行が来て、その次に別の画面へ移動する行が来る。読む人はまったく違うレベルの仕事を行き来しながら読まなければならない。

分ける理由は二つある。画面は業務ルールより頻繁に変わる。そして二つを切り離しておけば、一度に一つのことだけを考えればよい。Martin Fowler も [PresentationDomainDataLayering](https://martinfowler.com/bliki/PresentationDomainDataLayering.html) で、この二つ目の理由を最大の利点に挙げている。

## アプリが育つ五つの段階

著者はリファクタリングに入る前に、アプリが育つにつれて構造がどう変わるかを五枚の図で見せる。次の段階に進むきっかけは、その段階で生じる不便だ。

図の色は五枚とも同じだ。黄緑は state を持つ component、濃い緑は描画だけをする component、紫は hook、青は domain object、オレンジはネットワークのような外部との接続だ。

最初は component 一つがネットワークリクエスト、state、計算、描画をすべて行う。小さなアプリならこれで十分だ。コードが長くなって、何が起きているのかを読むのに時間がかかり始めたら次の段階に進む。

![component 一つがネットワークリクエスト、state、計算、描画をすべて行う構造](1.png?w=720)

画面が大きくなると、画面の形に沿って component を分ける。描画だけをする component は切り出されるが、一番上の component にはネットワークリクエストとデータ変換がそのまま残る。

![描画だけをする component は分離されたが、上の component にネットワークリクエストと計算が残った構造](2.png?w=720)

次に state を custom hook に出す。すると hook の中に、state と関係のない計算が残る。

![ネットワークリクエストと計算は hook に移ったが、hook の中で混ざっている構造](3.png?w=720)

その計算を React と関係のないオブジェクトに出すと domain object ができる。データ形式の変換、null チェック、デフォルト値がここに来る。

![hook には state だけが残り、計算は Domain オブジェクトへ、ネットワークリクエストは Fetcher へ分かれた構造](4.png?w=720)

最後に、画面とも関係なく、データがどこから来るかとも関係のないオブジェクトを別にまとめると model layer になる。

![真ん中の帯が model layer で、component と hook はその上に、Fetcher のような外部との接続はその下に置かれた構造](5.png?w=720)

この五つの段階を実際のコードで通ってみよう。著者が選んだ例は、オンライン注文の決済画面だ。

## 決済画面一つから出発

決済手段はサーバーから受け取り、国ごとに違う。サーバーが一つでも返せばその末尾に現金払いを付けてデフォルトで選択しておき、一つもなければ何も表示しない。

![注文詳細の下に apple、google、現金払いのラジオがあり、現金払いが選択された画面](6.png?w=600)

最初のコードはチュートリアルでよく見る形だ。`useEffect` の中で fetch し、レスポンスを画面用に変え、現金払いを付け、ラジオのリストを描く。以下は筆者が短くして写したものだ。

```tsx
export const Payment = ({ amount }: { amount: number }) => {
  const [paymentMethods, setPaymentMethods] = useState<LocalPaymentMethod[]>([]);

  useEffect(() => {
    fetch(url)
      .then((res) => res.json())
      .then((methods: RemotePaymentMethod[]) => {
        if (methods.length === 0) return setPaymentMethods([]);
        const extended = methods.map((m) => ({ provider: m.name, label: `Pay with ${m.name}` }));
        extended.push({ provider: "cash", label: "Pay in cash" });
        setPaymentMethods(extended);
      });
  }, []);

  return (
    <div>
      {paymentMethods.map((method) => (
        <label key={method.provider}>
          <input type="radio" defaultChecked={method.provider === "cash"} />
          {method.label}
        </label>
      ))}
      <button>${amount}</button>
    </div>
  );
};
```

この大きさなら問題はない。しかしこの component を直すには、四つのことを一緒に理解しなければならない。リクエストをどう送るか、サーバーのデータを画面用にどう変えるか、決済手段一つをどう描くか、決済エリア全体をどう描くかだ。コードが大きくなると、読む人はこの四つの間を行き来し続けることになる。

## hook と pure component

最初に取り出すのは state と fetch だ。画面の描画と関係のないコードが component の半分を超えたら hook に出す。`usePaymentMethods` が fetch と変換を受け持ち、component は hook がくれた配列を受け取って描くだけになる。

二つ目はリストを描く JSX だ。props だけを受け取って描ける塊が見えたら component として切り出す。`PaymentMethods` は決済手段の配列だけを受け取って描く pure component なので、テストしやすく、再利用もしやすい。

```tsx
const usePaymentMethods = () => {
  const [paymentMethods, setPaymentMethods] = useState<LocalPaymentMethod[]>([]);
  useEffect(() => { /* 위의 fetch와 변환 */ }, []);
  return { paymentMethods };
};

export const Payment = ({ amount }: { amount: number }) => {
  const { paymentMethods } = usePaymentMethods();
  return (
    <div>
      <PaymentMethods paymentMethods={paymentMethods} />
      <button>${amount}</button>
    </div>
  );
};
```

著者はどちらの作業も [Extract Function](https://refactoring.com/catalog/extractFunction.html)、つまり一つの関数を二つに分けるリファクタリングだと呼ぶ。React では component も関数だからだ。新しい概念を持ち込んだわけではない。

ところが、まだ二か所が残っている。画面の中には「現金ならデフォルトで選択」という判断があり、hook の中にはレスポンスを画面用に変えるコードがある。業務ルールが画面と hook に漏れ出しているのだ。

## domain object に集めたルール

三つ目として、同じデータについての判断が画面と hook に散らばっていたら、それを `PaymentMethod` class 一つにまとめる。このブログの[ドメインモデル](/260418)で扱ったように、ルールをデータのそばに置く。

```ts
class PaymentMethod {
  constructor(private remote: RemotePaymentMethod) {}
  get provider() { return this.remote.name; }
  get label() { return this.provider === "cash" ? "Pay in cash" : `Pay with ${this.provider}`; }
  get isDefaultMethod() { return this.provider === "cash"; }
}

const convertPaymentMethods = (methods: RemotePaymentMethod[]) =>
  methods.length === 0
    ? []
    : [...methods.map((m) => new PaymentMethod(m)), new PaymentMethod({ name: "cash" })];
```

これで画面のラジオは `defaultChecked={method.isDefaultMethod}` でオブジェクトに尋ねるだけになる。現金払いも同じ class のインスタンスなので、画面はサーバーがくれたものとアプリが付けたものを区別する必要がない。

![Payment が usePaymentMethods を呼び、hook が PaymentMethod を作り、PaymentMethods は描画だけをする構造](7.png?w=720)

著者は、こうするとテストが楽になると言う。どれだけ楽になるかはコードで見るほうが早い。以下は筆者が書いたテストで、React も画面のレンダリングも fetch のモックも要らない。

```ts
test("서버가 준 결제 수단 끝에 현금 결제를 기본값으로 붙인다", () => {
  const methods = convertPaymentMethods([{ name: "apple" }, { name: "google" }]);

  expect(methods.map((m) => m.label)).toEqual(["Pay with apple", "Pay with google", "Pay in cash"]);
  expect(methods.filter((m) => m.isDefaultMethod).map((m) => m.provider)).toEqual(["cash"]);
});

test("서버가 아무것도 주지 않으면 현금 결제도 보여 주지 않는다", () => {
  expect(convertPaymentMethods([])).toEqual([]);
});
```

最初のコードで同じルールを確かめるには、component を描き、fetch を横取りし、ラジオが現れるまで待たなければならなかった。ルールをオブジェクトに出したら、関数呼び出し一行で確かめられるようになった。

この時点のファイル構成はこうだ。新しい要求が来たら、どこにコードを置くかが決まっている。

```text
src
├── components
│   ├── Payment.tsx
│   └── PaymentMethods.tsx
├── hooks
│   └── usePaymentMethods.ts
└── models
    └── PaymentMethod.ts
```

## 寄付機能と useRoundUp

この構造が本当に持ちこたえるかを見るために、著者は機能をもう一つ加える。注文金額を切り上げて、その差額を寄付できるようにする機能だ。19.80ドルの注文なら0.20ドルの寄付を尋ね、同意するとボタンに20ドルと表示する。

![決済手段の下に0.2ドルの寄付チェックボックスが追加された決済画面](8.png?w=600)

著者はわざと、最初は同意の有無と計算を決済 component の中に入れる。すると component がまた重くなる。整理する順番は前と同じだ。state と計算は `useRoundUp` hook へ、文言づくりは helper 関数へ、チェックボックスは `DonationCheckbox` component へ移る。

```ts
export const useRoundUp = (amount: number) => {
  const [agreeToDonate, setAgreeToDonate] = useState(false);

  const { total, tip } = useMemo(() => ({
    total: agreeToDonate ? Math.floor(amount + 1) : amount,
    tip: parseFloat((Math.floor(amount + 1) - amount).toPrecision(10)),
  }), [amount, agreeToDonate]);

  const updateAgreeToDonate = () => setAgreeToDonate((v) => !v);
  return { total, tip, agreeToDonate, updateAgreeToDonate };
};
```

`toPrecision(10)` は小数計算の誤差を取り除くコードだ。`20 - 19.8` をそのまま計算すると、0.2 ではなく `0.1999999999999993` が出る。

著者はこうした hook を、画面の裏にある state machine と見る。画面からクリックが来ると新しい state を作り、新しい state がまた画面を描かせる。使う場所が一つだけでも、component を描画に集中させてくれるので取り出す価値がある、というのが著者の立場だ。

整理が終わると、決済 component は hook を二つ呼び、子 component 二つとボタン一つを並べる形になる。機能が一つ増えたのに、決済 component がやることは変わらない。

![Payment の下に useRoundUp と usePaymentMethods の二つの hook、PaymentMethods と DonationCheckbox の二つの component が置かれた構造](9.png?w=720)

## 国別ルールと shotgun surgery

次の要求は、国ごとに切り上げ単位を変えることだ。日本は100円単位、デンマークは10クローネ単位だ。著者は簡単な道に見える方法を、わざと先に見せる。国コードを prop で受け取り、あちこちに分岐を入れる方法だ。

```tsx
// useRoundUp 안
total: agreeToDonate
  ? countryCode === "JP" ? Math.floor(amount / 100 + 1) * 100 : Math.floor(amount + 1)
  : amount,

// 체크박스 문구 helper 안
const currencySign = countryCode === "JP" ? "¥" : "$";

// 버튼 JSX 안
<button>{countryCode === "JP" ? "¥" : "$"}{total}</button>
```

同じ `countryCode === "JP"` の判断が、hook、helper、ボタンの三か所に入った。デンマークを加えると、三か所すべてをまた直さなければならない。このように一つの変更のために複数のファイルを同時に直さなければならない状態を shotgun surgery と呼ぶ。

![国別ルールを表す色の棒が、複数の component、hook、domain object に散らばっている図](10.png?w=720)

この段階は前の段階と違って、コードを見ただけでは問題が見えない。分岐三つは読みにくくない。国をもう一つ加えるときに何か所直さなければならないかを数えてみて、はじめて問題が見える。

## Strategy に集めた国別の違い

著者は国ごとの違いそのものをオブジェクトにする。まず interface 一つと国ごとの class を作り、分岐を class に置き換える。リファクタリングカタログの [Extract Class](https://refactoring.com/catalog/extractClass.html) と [Replace Conditional with Polymorphism](https://refactoring.com/catalog/replaceConditionalWithPolymorphism.html) だ。

```ts
interface PaymentStrategy {
  getRoundUpAmount(amount: number): number;
  getTip(amount: number): number;
}

class PaymentStrategyAU implements PaymentStrategy { /* 1달러 단위 */ }
class PaymentStrategyJP implements PaymentStrategy { /* 100엔 단위 */ }
```

作ってみると、国ごとに違うのは通貨記号と切り上げ計算の二つだけだった。そこで著者は [Inline Class](https://refactoring.com/catalog/inlineClass.html) で class を一つにまとめ、違う部分だけをコンストラクタで受け取る。JavaScript では関数を値のように渡せるので、切り上げ計算は関数で受け取ればいい。以下はその結果を筆者が短くして書いたものだ。

```ts
class CountryPayment {
  constructor(readonly currencySign: string, private roundUp: (n: number) => number) {}
  getRoundUpAmount(n: number) { return this.roundUp(n); }
  getTip(n: number) { return parseFloat((this.getRoundUpAmount(n) - n).toPrecision(10)); }
}

const japan = new CountryPayment("¥", (n) => Math.floor(n / 100 + 1) * 100);
japan.getRoundUpAmount(3312); // 3400
japan.getTip(3312);           // 88
```

これで hook と component は国を知らない。このオブジェクト一つを受け取って、`strategy.getRoundUpAmount(amount)` と `strategy.currencySign` を使うだけだ。国を一つ加えるにはオブジェクトをもう一つ作ればよく、直すファイルはない。

![component が PaymentStrategy 一つだけを見て、国別の実装三つがその後ろに集まった構造](11.png?w=720)

interface を作ってからまたまとめ直した過程は、無駄に見えるかもしれない。筆者はこの部分が原文で一番学ぶ価値があると考える。国ごとに class を作ってみたら共通点と違いが見えてきて、違いが関数一つにまで縮んだのが見えたところで class を取り払った。パターンを持ち込むことより、いつ取り払うかを判断することのほうが難しい。

## fetch を hook の外へ

最後に、`usePaymentMethods` の中の fetch と変換を普通の関数として取り出す。hook は React の中でしか使えず、エラー処理やリトライを入れるとすぐ大きくなる。普通の関数ならどこでも使える。

```ts
const fetchPaymentMethods = async () => {
  const response = await fetch(`${API}/payment-methods?countryCode=AU`);
  return convertPaymentMethods(await response.json());
};

export const usePaymentMethods = () => {
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  useEffect(() => {
    fetchPaymentMethods().then(setPaymentMethods);
  }, []);
  return { paymentMethods };
};
```

こうしておけば、サーバーのレスポンス構造が変わってもこの関数一つを直せばいい。著者はこの関数が Anti-Corruption Layer や Gateway のように動くと書いているが、筆者は外部システムへのアクセスを一か所で包む [Gateway](https://martinfowler.com/articles/gateway-pattern.html) のほうがこの例に合う名前だと考える。サーバーのレスポンスが `{ name }` 一つだけなので、別のモデルの意味を翻訳してやることがほとんどないからだ。

最終的な構造はこうだ。描画は component に、state は hook に、ルールは domain object に、ネットワークリクエストは関数にある。

![Payment と子 component、二つの hook、PaymentStrategy と PaymentMethod、Fetcher がそれぞれの枠に置かれた最終構造](12.png?w=720)

著者はこう分けた利点として五つを挙げる。問題のある場所を見つけやすい、コードを再利用し組み合わせやすい、読みやすい、機能を加えても全体が揺らがない、画面の layer だけを差し替えられる。最後のものについては、ほとんどのプロジェクトではきわめてまれなことだと著者自ら付け加えている。

## サンプルを動かすと見えること

著者のサンプルリポジトリを取ってきて型チェックとテストを走らせると、すべて通る。ところが構造をのぞいてみると、そのまま持ち込む前に知っておくべきことが三つある。二つはリポジトリのコードにすでにあり、一つは構造を広げるときに生じる。

### render のたびに新しく作られる Strategy

決済 component は Strategy を prop で受け取り、渡されなければデフォルト値を `new` で作る。そして `useRoundUp` は、その Strategy が変わったときだけ計算し直すように `useMemo` に入れている。

```tsx
export const Payment = ({
  amount,
  strategy = new PaymentStrategy("$", roundUpToNearestInteger),
}: { amount: number; strategy?: PaymentStrategy }) => {
  const { total, tip } = useRoundUp(amount, strategy); // 안에서 [agreeToDonate, amount, strategy]
  // ...
};
```

問題は、JavaScript のデフォルト値が[関数を呼ぶたびに新しく作られる](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/Default_parameters)という点だ。画面を描き直すたびに新しい Strategy ができるので、`useMemo` は毎回変わったと見て計算し直す。同じインスタンスを渡せば一度だけ計算する。リポジトリの `App.tsx` は Strategy を渡さないので、アプリは実際にこの経路を通る。

この例の計算は足し算が数回なので遅くはならない。問題は、Strategy を誰がどこで作って渡すのかが、記事にもリポジトリにも決められていないことだ。筆者なら、インスタンスをファイルの先頭に定数として作っておき、国コードで取り出して渡す。

```ts
const strategies = {
  AU: new CountryPayment("$", (n) => Math.floor(n + 1)),
  JP: new CountryPayment("¥", (n) => Math.floor(n / 100 + 1) * 100),
} as const;

<Payment amount={amount} strategy={strategies[countryCode]} />
```

### dependency 配列のない fetch

原文の記事の `useEffect` には `[]` があるが、リポジトリの `usePaymentMethods` には dependency 配列がない。配列のない effect は、画面を描くたびにまた走る。

そのため fetch が止まらない。レスポンスが来ると state を変え、state が変わったので画面を描き直し、描き直したので effect がまた fetch する。`convertPaymentMethods` が毎回新しい配列を返すので、React は state が変わったと見なす。

fetch をすぐに応答する偽物に替えて呼び出し回数を数えると、短い時間で百回以上呼ばれる。`[]` を入れれば一回だ。リポジトリのテストは画面に文言が出るかだけを見るので、この繰り返しを捕まえられない。原文の記事を見て写経した人は大丈夫で、リポジトリのコードをそのまま持ってきて使うときだけ引っかかる。

### 国コードを prop で受け取ると生じる race

原文の fetch effect には後片付けのコードもない。今は最初に一度だけ fetch するので問題ない。しかし URL の `countryCode=AU` を prop で受け取った瞬間に問題が生じる。

国が変わるたびに新しいリクエストが出るが、遅れて届いた前の国のレスポンスが新しい国のレスポンスを上書きすることがある。React 公式ドキュメントの [Synchronizing with Effects](https://react.dev/learn/synchronizing-with-effects) は、こういうときは `ignore` フラグで前のレスポンスを捨てるようにと言う。筆者はこの構造を持ち込むとき、最初からこう書く。

```ts
useEffect(() => {
  let ignore = false;
  fetchPaymentMethods(countryCode).then((methods) => {
    if (!ignore) setPaymentMethods(methods);
  });
  return () => { ignore = true; };
}, [countryCode]);
```

原文の切り上げ計算 `Math.floor(amount + 1)` は、金額がすでに整数だとさらに1を足して20ドルが21ドルになる。実際のサービスに持ち込むなら、これが意図したものかどうかから決める必要がある。

## この構造はいつ使うのか

著者自身、こう分けるのは固定のルールではないと言う。小さくまとまった component は一つのファイルに置くほうが理解しやすい。Todo アプリやフォーム一つだけのアプリは全部 component に入れても構わないし、例はパターンをたくさん見せるためにわざと複雑にしたと明かしている。

Fowler も同じ記事で、この区分は小さな単位にだけ使えと言う。アプリが大きくなったら、一番上のフォルダは業務領域ごとに分け、その中で層を分けろということだ。先ほど見た `components/`、`hooks/`、`models/` フォルダを大きなアプリの一番上の構造にそのまま持ち込むと、Fowler が避けろと言った形になる。

Dan Abramov も似た道をたどった。2015年に、state を持つ component と描画だけをする component を[分けようと書いた](https://medium.com/@dan_abramov/smart-and-dumb-components-7ca2f9a7c7d0)が、2019年に記事の一番上に、今はもう勧めないという一文を付けた。Hooks が同じことを無理に分けずにやってくれるからだ。

原文の hook の抽出もこのやり方に近い。state を持つ component を別に置かず、hook を呼ぶ `Payment` がその役割も一緒に担う。

fetch については React 公式ドキュメントがもう一歩進む。[You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect) は、fetch を custom hook に出しておけば後で移しやすいと言いながらも、まず最初に framework のデータ取得機能や TanStack Query のようなツールを勧める。原文のように fetch を普通の関数に出しておけば、その関数を TanStack Query にそのまま渡せて、先ほど見た race と繰り返しの呼び出しは library が引き受けてくれる。キーと関数をまとめる方法は [queryKey](/260104) で別に扱った。

まとめると、原文の順番である hook、pure component、domain object、Strategy、fetch 関数はそのまま従う価値がある。各段階で、その段階の不便が次の段階の理由になるからだ。ただし最後まで行く必要はない。画面と関係のないコードが多ければ hook まで、同じ判断が散らばっていれば domain object まで、一つの変更で複数のファイルを直しているなら Strategy まで行けばいい。

そして Strategy を使うならインスタンスを作る場所を先に決め、fetch を effect に置くなら後片付けのコードと dependency 配列から書く。原文が省いたこの二つが、実際に持ち込んで使うときに真っ先に壊れる。いま自分のコードが何番目の段階の不便を抱えているのか、一度確かめてみてほしい。

:::ref
- [docs] [Microsoft Azure Architecture Center, Anti-corruption Layer pattern](https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer)
- [article] [Juntao Qiu, Headless Component](https://martinfowler.com/articles/headless-component.html)
- [article] [Juntao Qiu, Data Fetching Patterns in Single-Page Applications](https://martinfowler.com/articles/data-fetch-spa.html)
:::
