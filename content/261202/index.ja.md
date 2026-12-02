---
emoji: 🧹
title: '[翻訳] LLM コードの slop リスト'
seoTitle: 'Ohad Ravid翻訳、LLMが書いたコードによく出るslopパターン10選と処方'
date: '2026-12-02'
categories: AI 開発ツール
description: 'Ohad Ravid の記事「The Big List of Slop」の翻訳。LLM が書いたコードによく見られる slop パターン10個を、どれだけ機械っぽいかとどれだけ有害かで格付けし、パターンごとにコード例と処方を添えている。'
keywords: 'AI slop, LLM コードレビュー, AI生成コード, コードレビュー アンチパターン, Parse don''t validate, change-detector test, Ohad Ravid, The Big List of Slop'
locale: ja
translationOf: '261202'
sourceHash: c29bd69e281a0ddff4e722404742094cbad08e6b0f6c3c25b67b4128ffaa8fba
---

今回の記事では、Ohad Ravid の記事 [The Big List of Slop](https://ohadravid.github.io/posts/2026-11-list-of-slop/) を翻訳してみたい。

LLM が書いたコードをレビューしていて、間違いはないのにどこか役に立たないと感じたことのある開発者のための記事だ。著者はそういうコードを slop と呼び、実際に目にしたパターン10個を集めて、それぞれをどれだけ機械っぽいかとどれだけ有害かで格付けしている。パターンごとに短いコード例と処方が付いているので、レビューのときに何を指摘し、どう直すよう伝えればいいかをそのまま持ち帰って使える。

Ohad Ravid はブログ Tea and Bits にソフトウェア、パフォーマンス、Rust、Python についての記事を書いている開発者だ。原文は2026年11月30日に公開された。

パターン名は原語のまま残した。名前そのものが既存の用語をもじった言葉遊びなので、訳すとその味が消えてしまうからだ。コードブロックはコメントまで手を加えず、図は原文に載っていたものをそのまま持ってきた。翻訳の下書きは Claude で作り、原文と段落単位で突き合わせた。原文は LLM を使わずに書かれた記事なので、このことを明記しておく。ここから下は原文を訳したもので、文中の「私」は著者である。

## このリストについて

slop とは、統計的にはいかにも出てきそうなのに、何の価値もないコードのことだ。コード以外の文章も同じである。

もちろん LLM は、設計上、人間より多くの slop を生み出す[要出典]。最近 slop がこれほど増えた理由だ。

私はまだコードを読んでいる(なぜまだ読むのかといえば、だいたいは[その仕事が好きだから](https://ohadravid.github.io/posts/2026-10-love-of-the-game/)だ)。そして今さらやめるつもりもない。そこで、実際に出くわした slop のパターンと、使ってみて役に立った処方を集めてみることにした。

ここはインターネットなので、**ランキングをつけることにした**。少なくとも Tier 表ではない！

- **🤖🤖🤖**: どれだけ slop っぽいか。「人間が書いたかもしれない」から「純粋な slop」までだ。
- **😐☣️💥**: どれだけ有害か。😐 はまあまあで、ほとんど揚げ足取りに近い。☣️ は危険、💥 は時限爆弾だ。

前置きはこのくらいにして、私の Big List of Slop を始めよう。まずは私のいちばんのお気に入り、MacGyver Class からだ。

![スポンジ・ボブが窓の外を指さし、パトリックにゴミの山を見せている場面。ゴミの山は Claude と ChatGPT のロゴでできている](1.png?w=720)

ちなみに、この記事のコードは誰が見ても LLM から着想を得たものだが、コードも文章も LLM で作ったものは一つもない。

## 💥 MacGyver Class (🤖🤖⚪)

NIH(Not Invented Here、他人が作ったものは使いたがらない態度)と god class を混ぜて、今風に作り直したものだ。

そして、そのどちらよりも一段先を行く。ありふれた部品を寄せ集めて、低レベルっぽく見える妙な primitive を作るのだが、その目的がはっきりしない。こういうものは、正しく作ることも、再利用できる形に整えることも事実上不可能だ。

```python
class LockableSocket:
   socket: socket.Socket
   lock: threading.Lock
```

何をしようとしているにせよ、ロック一つとソケット一つだけでできた再利用可能な何かを、誰かが**本当に必要としていて ∧ しかもそれを正しく作れる**確率は、事実上ゼロだ。

- **🤖🤖⚪**: slop で間違いない。ただ、たいていはうまく偽装されているので、わざわざ探さなければ本物のコードとして通ってしまう。
- **💥**: 見つけにくいバグを生み、ほかの誰かが使い始めたら、コードベースに永遠に祀られかねない。

**処方**: ときには、本当にロック付きソケットの形をしたサービスを作る仕事をしていることもあるだろう。しかし、ほかの人たちと一緒に働いているなら、誰かがすでにそれを作っている可能性のほうがずっと高い。もしなければ、せめて別の PR に切り出してはどうだろう？

それよりよくあるのは、こうしたものが設計バグの症状であるケースだ。設計を直せ！ロック付きソケットにドキュメントを付けて、これがマイクロサービス管理の次の大本命だと私を説得しようとしないでくれ。

## 😐 Validate, Don’t Parse (🤖🤖⚪)

[Parse, don’t validate](https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/) をひっくり返したものだ。コードは正しさのために必要な下準備はするのだが、その結果を型システムに載せない。

たとえば、ソートされていなければならないリストを作るか読み込むとしよう。

```python
def make_sorted_list():
    return [1,2,4]

data = make_sorted_list()
bisect(data, 3)
```

典型的な slop は、ここにリストが本当にソートされているかを確かめるチェックを追加することだ。

```diff
 def make_sorted_list():
     return [1,2,4]

+def validate_list_is_sorted(input):
+    assert sorted(input) == input

 data = make_sorted_list()
+validate_list_is_sorted(data)
 bisect(data, 3)
```

- **🤖🤖⚪**: 典型的な slop だ。価値はないが間違ってもいないし、`make_sorted_list` のおかしなバージョンが出てきても捕まえてくれるだろう。一部の TDD のコードがこういう形をしているのも、おそらくそのせいだろう。
- **😐**: 読む行が増え、走らせるテストも増えるのに、一部の edge case は相変わらずすり抜けうる(すり抜けられないように見えるだけだ)。

**処方**: 使っている言語の表現力に応じて、チェックを消すか、リストがソート済みであることを保証する型を使え。

```rust
struct SortedVec<T>(Vec<T>);
fn make_sorted_list(...) -> SortedVec<u8> { ... }
fn bisect(data: SortedVec<u8>, needle: u8) -> usize { ... }
```

よくある変種はこうだ。辞書に項目を入れたあとでその項目があるか確かめる、リストに項目を追加したあとでリストが空でないか確かめる、trim のような文字列操作をしたあとで新しい文字列の長さが特定の値か検証する、などだ。

## 😐 Load-bearing Façade (🤖🤖⚪)

昔々、悪名高いデザインパターンがあった。その名も [Facade](https://en.wikipedia.org/wiki/Facade_pattern) である。
ステップが一つ以上ある動作なら、何でも Facade で覆うことができる。

```python
class Bar: ...
class Foo:
    bar: Bar

def make_bar() -> Bar: ...
def make_foo(bar: Bar) -> Foo: ...

# `get_foo` is a facade.
def get_foo() -> Foo:
    bar = make_bar()
    bar = bar.with_timeout(1)
    foo = make_foo(bar)
    foo.start()
    return foo
```

- **🤖🤖⚪**: Facade はもともとほとんど slop だった。ところが最近の slop 生成技術の進歩が、この分野の限界をさらに押し広げた。

リファクタリングで `Foo` がもう `Bar` を必要としなくなったらどうなるか？

```diff
 class Foo:
-    bar: Bar
+    baz: Baz
```

これで `make_bar` は、抜くと建物が崩れる耐力壁(load bearing)になった 🙄。テストで使われているし、まだ `get_foo` の一部だし、`with_timeout` には予想外の副作用があるかもしれない。などなど。「そのままにしておくのがいいだろう」。

```python
def test_make_foo():
    bar = make_bar()
    assert make_foo(bar) is not None
```

- **😐**: 余計なコードのせいで死んだ人はいない。たぶん。

**処方**: 角質を落とせ。Facade はよくある。だからこそ、古い~~ケーブル~~コードを飾りとして残しておく代表的な言い訳になる。何かがまだ必要だと主張している側が、そもそも自分自身はまだ必要なのか、常に確かめよう。

## ☣️ Paranoia-Driven Tests (🤖🤖⚪)

テスト！テストは素晴らしい。では、何をテストするかはどうやって決めるのか？

起きないことを確かめるテストは、いつでももう一つ追加できる。だが、こういうテストは何の役に立つのだろう？

```python
def sum(a, b): ...

def test_sum():
    with pytest.raises(ValueError, match="must be a number"):
        sum("1", None)
    assert sum(1, 2) != 5
```

さらに極端に、起きないことについて検証ロジックをテストするのはどうだろう？

```python
def validate_stuff() -> str: ...

def test_validate_stuff():
    assert "boogieman" not in validate_stuff()
```

- **🤖🤖⚪**: LLM がこのジャンルを[大衆化した](https://tvtropes.org/pmwiki/pmwiki.php/Main/GenrePopularizer)。とはいえ `Mock.assert_not_called` は Python 3.5(2014年)にすでに入っていたので、この定番ネタの[元祖(Trope Maker)](https://tvtropes.org/pmwiki/pmwiki.php/Main/TropeMakers)が誰なのかは言いにくい。
- **☣️**: [Change-Detector Tests Considered Harmful](https://testing.googleblog.com/2015/01/testing-on-toilet-change-detector-tests.html) を見てほしい。

**処方**: すべてのテストは株主価値を生まなければならない。株主はあなただ。価値を生まないテストは消せ。

### ☣️ Insanity-Driven Tests (🤖🤖🤖)

パラノイアのボリュームを11まで上げれば、関数のすべての行を一行ずつテストすることもできる。

```python
def do_request():
    ...
    request_took_metric.observe(took_ms) 
    logger.info("Request done.")

def test_request():
    do_request()
    assert request_took_metric.get_value() > 0
    assert logger.called_with(level=INFO, message="Request done.")
```

~~正気の~~人間でもボットでも、こんなものは書かないだろうと思うかもしれないが、次のことを考えてみてほしい。

- 学習データにこういうコードがあった。
- 私は古いコードでこういうものを実際に見たことがある。
- [`assertLogs`](https://docs.python.org/3/library/unittest.html#unittest.TestCase.assertLogs) は `unittest` に標準で入っている。
- 私は[もっと、もっとひどいもの](https://ohadravid.github.io/posts/2025-04-19-frank/)も見た。

こういうテストは Change-Detector Tests の最終形態だ。TDD を持ってきて、今が冷戦時代でソ連がコードベースを破壊工作しているかのように振る舞う。

**処方**: 前の項目と同じだ。消して先へ進め。

## 💥 Sneaky Dict Side Dish (🤖⚪⚪)

由緒ある **Dict Soup** の、巧妙で陰険な変種だ。

```python
# Party like it’s 2005.
def foo(): return {"foo": 1}
def foo_with_db(): return {"foo": 1, "db": ...}
```

- **🤖⚪⚪**: 何年も前に流行が過ぎたのに、side channel という姿で戻ってきた。「本物の」API に入れるには面倒すぎるものは、全部この通り道で運ばれる。

```python
# Party like it’s 2025.
def foo_with_extra_stuff(idx: int, stuff: dict):
     return Foo(idx, db, stuff=stuff)

def process_bar(bar: Bar) -> (int, dict):
    ...
    return 1, {"task_took_ms": now() - t0, "missed": ...}
```

- **💥**: とても悪いやつで、流行が過ぎたのにはそれなりの理由がある。何としてでも避けよ。これを本番に上げたら後悔することになる。

**処方**: やるか、やらないかだ(Do or do not)。何かが重要なら、型を付け、ドキュメントを書き、関心と労力を注ぐべきだ。重要でないなら消すべきだ。

## ☣️ Thesaurus-Oriented Naming (🤖🤖⚪)

「真ん中でつながった二つのものを指す言葉」を探しているとしよう。

類語辞典や創造的な人なら、Coupler、Junction、Nexus、Conduit といった名前を提案するかもしれない。
これらは互いを link し、couple し、entwine し、intersect し、unite し、attach できる。

だが、おそらく正解はこれ一つだけだ。

```python
def connect(source, dest) -> Connection: ...
```

類語辞典を開く必要はない。

本当に、本当に、本当に「真ん中」という特定のニュアンスがどうしても必要な何かが要るとしたら？

```python
def connect_mid(source, dest) -> MiddleConnection: ...
```

でも正直なところ？真ん中ではない接続も別にあるのでなければ、ただ `Connection` と呼べばいい。少ないほど良い。

- **☣️**: コードを読む人にいちばん大きな害を与える。人がコードを把握できなくなり、その結果、コードを LLM だけが直す状態が固定されてしまう。

## 😐 Pinching Keystrokes (🤖⚪⚪)

昔の C 開発者たちのように、最近の年式の LLM も、トークンを節約するよう RL(強化学習)で訓練されている。

```c
// Ahh, the good old days (?).
int *x, *p, *q, **dd;
```

パッケージ名のような長い名前なら、縮める口実が少しはある。そうしているうちに、こうなった。

```python
import numpy as np # good, honorable, classy

import json as j # evil, lazy, rowdy
```

**処方**: ドキュメントでよく整理された一般的な略語でない限り、常にフルネームを使え。常にだ。

## ☣️ Parsing XML with Regexes (🤖🤖⚪)

[XML は正規表現ではパースできない](https://stackoverflow.com/questions/8577060/why-is-it-such-a-bad-idea-to-parse-xml-with-regex)。それでも `{beginners,LLMs}` は世代を超えて挑戦し続けてきた。

ときには、JSON 文字列から値を一つ抜き出す程度のこともある。

```python
data = '{"name": "Bob"}'
name = re.search(r'"name"\s*:\s*"([^"]*)"', data).group(1)
```

ときには、`replace` でその場で文字列をエスケープする、もっと巧妙なバージョンもある。

```terraform
replace(
    var.some_url,
    var.some_str_template, 
    urlencode(
        replace(replace(replace(var.some_value, "\\", "\\\\"), "\"", "\\\""), "\n", "\\n")
    )
)
```

- **☣️**: 特定の状況では、すべてのケースを扱えることもあるかもしれない。でも、いつ爆発するかわからないバグだ！

**処方**: 避けよ。ただし MacGyver Class と同じく、こういうコードはたいてい、ほかのどこかで何かが間違っているサインだ。正しいライブラリを import するより、根本の問題を直すほうがおそらく役に立つ。

## ☣️ Disposable Reusable {Closure,Struct,Interface} (🤖🤖⚪)

[手放したくないケーブルの箱](https://blog.jim-nielsen.com/2026/hands-off-my-cables/)を持っているだろうか？LLM も、あらゆるコードの構成要素(construct)を似たように扱う。名前を付け、ドキュメントを書き、テストまでするのに、実際には一度しか使わない。

```rust
let make_i32 = |v| { v as i32 };
return optional_string.map(|s| make_i32(&s))
```

```go
process := func(x int) {
    s.actuallyDoSomething(x)
}

for _, item := range items {
    process(item)
}
```

- **🤖🤖⚪**: 良いコードでも、文脈上筋が通るときにはこうするかもしれない。だが、控えめに使うべきだ。
- **☣️**: コードをスパゲッティのように絡ませて、理解しにくくするにはうってつけの方法だ。

似たものとして、フィールドが二つで一か所でしか使われない使い捨てのクラスや、関数が一つで一つのモジュールでしか使われない interface もある。

P.S. もっと面白くて奇妙な形の slop を私たちが発明する(発見する？)たびに、このリストを更新しようかと考えている。だから、あなたが見つけた slop を `slop@bikinibottom.io` に送ってほしい！
全部集めよう(Gotta catch them all)。

## 筆者の考え

AI を使っていると、思いもよらないところで、ある内容を確かめずにそのまま通してしまうことになる。すべての内容を検証する必要はない。しかし、そうやって通したものが積み重なると、上の図のようなゴミの山になる。

AI を使う目的はいろいろある。レガシーを取り除くために使うこともあれば、筆者がボトルネックになる仕事を減らすために使うこともある。ところが、目的だけを見て進み、通ってきた道を振り返らなければ、その道はすぐに汚れ、結局は誰かがそれを片付けるのに時間を使うことになる。

だから、slop を見つけて消すことだけにしがみつくよりも、短い間隔で結果を確かめながら、今集中すべきところ、今やるべきこと、関心を持ち続けるべきことをはっきりさせておくほうがいいと考えている。

この記事が扱ったのは、そのごく一部にすぎない。slop を防ぐ方法を扱った記事や skills はすでにたくさん出ているので、一度探してみるといいと思う。

最後に、最近インターネットから人の匂いがずいぶん消えたと感じる。AI で作られた創作物や引用があまりにも多い。こうした環境で、私たちがどんな方向を定め、どんなニーズを読み取るべきか、考えてみるときだ。
