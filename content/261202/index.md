---
emoji: 🧹
title: '[번역] LLM 코드의 slop 목록'
seoTitle: 'Ohad Ravid 번역, LLM 이 만든 코드에 자주 보이는 slop 패턴 10가지와 처방'
date: '2026-12-02'
categories: AI 개발도구
description: 'Ohad Ravid 의 글 "The Big List of Slop" 번역이다. LLM 이 만든 코드에서 자주 보이는 slop 패턴 10가지를 얼마나 기계 같은지와 얼마나 해로운지로 등급을 매기고, 패턴마다 코드 예시와 처방을 붙였다.'
keywords: 'AI slop, LLM 코드 리뷰, AI 생성 코드, 코드 리뷰 안티패턴, Parse don''t validate, change-detector test, Ohad Ravid, The Big List of Slop'
---

이번 포스팅에서는 Ohad Ravid 의 글 [The Big List of Slop](https://ohadravid.github.io/posts/2026-11-list-of-slop/)을 번역해보려고 한다.

LLM 이 짠 코드를 리뷰하면서 틀린 곳은 없는데 어딘가 쓸모없다고 느껴 본 개발자를 위한 글이다. 저자는 그런 코드를 slop 이라고 부르고, 실제로 본 패턴 10가지를 모아 각각 얼마나 기계 같은지와 얼마나 해로운지로 등급을 매긴다. 패턴마다 짧은 코드 예시와 처방이 붙어 있어서, 리뷰할 때 무엇을 지적하고 어떻게 고치라고 말할지 바로 가져다 쓸 수 있다.

Ohad Ravid 는 블로그 Tea and Bits 에 소프트웨어, 성능, Rust, Python 에 관한 글을 쓰는 개발자다. 원문은 2026년 11월 30일에 올라왔다.

패턴 이름은 원어 그대로 두었다. 이름 자체가 기존 용어를 비튼 말장난이라 옮기면 그 맛이 사라지기 때문이다. 코드 블록은 주석까지 손대지 않았고, 그림은 원문에 실린 것을 그대로 가져왔다. 번역 초안은 Claude 로 만들었고, 원문과 문단 단위로 대조했다. 원문은 LLM 없이 쓴 글이라 이 사실을 밝혀 둔다. 아래부터는 원문을 옮긴 것이고, 글 속의 "나"는 저자다.

## 이 목록에 대해

slop 은 통계적으로는 나올 법하지만 아무 가치도 없는 코드를 말한다. 코드가 아닌 글도 마찬가지다.

물론 LLM 은 설계상 사람보다 slop 을 더 많이 만들어 낸다[출처 필요]. 요즘 slop 이 이렇게 많아진 이유다.

나는 아직 코드를 읽는다(왜 아직도 읽느냐면, 대체로 [그 일이 좋아서](https://ohadravid.github.io/posts/2026-10-love-of-the-game/)다). 그리고 지금 그만둘 생각도 없다. 그래서 실제로 마주친 slop 패턴과, 써 보니 쓸모 있었던 처방을 모아 보기로 했다.

여기는 인터넷이니까 **순위를 매기기로** 했다. 적어도 티어 리스트는 아니다!

- **🤖🤖🤖**: 얼마나 slop 같은가. "사람이 썼을 수도 있다"부터 "순수한 slop"까지다.
- **😐☣️💥**: 얼마나 해로운가. 😐 는 그저 그런 수준으로 거의 트집에 가깝고, ☣️ 는 위험하며, 💥 는 시한폭탄이다.

서론은 이쯤 하고 내 Big List of Slop 을 시작한다. 내가 가장 좋아하는 MacGyver Class 부터다.

![스폰지밥이 창밖을 가리키며 뚱이에게 쓰레기 산을 보여 주는 장면. 쓰레기 산이 Claude 와 ChatGPT 로고로 이루어져 있다](1.png?w=720)

참고로, 이 글의 코드는 누가 봐도 LLM 에서 영감을 받았지만 코드도 글도 LLM 으로 만든 것은 하나도 없다.

## 💥 MacGyver Class (🤖🤖⚪)

NIH(Not Invented Here, 남이 만든 것은 쓰지 않으려는 태도)와 god class 를 섞어 요즘 식으로 다시 만든 것이다.

그리고 둘 다 한 단계 더 나간다. 흔한 부품을 얼기설기 짜 맞춰 저수준처럼 보이는 이상한 primitive 를 만드는데, 그 목적이 분명하지 않다. 이런 것은 제대로 만들기도, 재사용할 수 있는 모양으로 다듬기도 사실상 불가능하다.

```python
class LockableSocket:
   socket: socket.Socket
   lock: threading.Lock
```

무엇을 하려고 하든, 락 하나와 소켓 하나로만 된 재사용 가능한 무언가가 누군가에게 **정말 필요하고 ∧ 그걸 제대로 만들기까지 할** 확률은 사실상 0이다.

- **🤖🤖⚪**: slop 이 맞다. 그런데 대개 잘 위장되어 있어서, 일부러 찾지 않으면 진짜 코드로 통과한다.
- **💥**: 잡기 어려운 버그를 만들고, 다른 누군가가 쓰기 시작하면 코드베이스에 영원히 모셔질 수 있다.

**처방**: 가끔은 정말로 락 걸리는 소켓 모양의 서비스를 만드는 일을 하고 있을 수도 있다. 하지만 다른 사람들과 함께 일한다면 누군가 이미 그걸 만들어 두었을 가능성이 훨씬 크다. 없다면, 최소한 다른 PR 로 빼는 건 어떨까?

그보다 흔하게는, 이런 것이 설계 버그의 증상이다. 설계를 고쳐라! 락 걸리는 소켓에 문서를 달아서 이것이 마이크로서비스 관리의 차세대 대세라고 나를 설득하려 하지 마라.

## 😐 Validate, Don’t Parse (🤖🤖⚪)

[Parse, don’t validate](https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/)를 뒤집은 것이다. 코드가 정확성에 필요한 준비 작업을 하긴 하는데, 그 결과를 타입 시스템에 담지 않는다.

예를 들어 정렬되어 있어야 하는 리스트를 만들거나 읽어 온다고 하자.

```python
def make_sorted_list():
    return [1,2,4]

data = make_sorted_list()
bisect(data, 3)
```

전형적인 slop 은 여기에 리스트가 정말 정렬되어 있는지 확인하는 검사를 추가하는 것이다.

```diff
 def make_sorted_list():
     return [1,2,4]

+def validate_list_is_sorted(input):
+    assert sorted(input) == input

 data = make_sorted_list()
+validate_list_is_sorted(data)
 bisect(data, 3)
```

- **🤖🤖⚪**: 전형적인 slop 이다. 가치는 없지만 틀리지는 않았고, 엇나간 버전의 `make_sorted_list` 가 생겨도 잡아낼 것이다. 일부 TDD 코드가 이런 모양인 것도 아마 그래서일 것이다.
- **😐**: 읽을 줄이 늘고 돌릴 테스트가 늘어나는데, 어떤 edge case 는 여전히 빠져나갈 수 있다(그럴 수 없는 것처럼 보일 뿐이다).

**처방**: 쓰는 언어의 표현력에 따라, 검사를 지우거나 리스트가 정렬되어 있음을 보장하는 타입을 써라.

```rust
struct SortedVec<T>(Vec<T>);
fn make_sorted_list(...) -> SortedVec<u8> { ... }
fn bisect(data: SortedVec<u8>, needle: u8) -> usize { ... }
```

흔한 변형은 이렇다. 딕셔너리에 항목을 넣고 나서 그 항목이 있는지 확인하기, 리스트에 항목을 추가하고 나서 리스트가 비어 있지 않은지 확인하기, trim 같은 문자열 조작을 하고 나서 새 문자열의 길이가 특정 값인지 검증하기 등이다.

## 😐 Load-bearing Façade (🤖🤖⚪)

옛날 옛적에 악명 높은 디자인 패턴이 있었으니, 바로 [Facade](https://en.wikipedia.org/wiki/Facade_pattern)다.
단계가 하나 이상인 동작이라면 무엇이든 Facade 로 덮을 수 있다.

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

- **🤖🤖⚪**: Facade 는 원래부터 거의 slop 이었다. 그런데 최근 slop 생성 기술의 발전이 이 분야의 한계를 한층 더 밀어붙였다.

리팩터링으로 `Foo` 에 더 이상 `Bar` 가 필요 없어지면 어떻게 될까?

```diff
 class Foo:
-    bar: Bar
+    baz: Baz
```

이제 `make_bar` 는 빼면 건물이 무너지는 내력벽(load bearing)이 됐다 🙄. 테스트에서 쓰이고, 여전히 `get_foo` 의 일부이고, `with_timeout` 에는 예상하지 못한 부수 효과가 있을지도 모른다. 기타 등등. "그냥 두는 게 낫겠다."

```python
def test_make_foo():
    bar = make_bar()
    assert make_foo(bar) is not None
```

- **😐**: 군더더기 코드 때문에 죽은 사람은 없다. 아마도.

**처방**: 각질을 벗겨 내라. Facade 는 흔하다. 그래서 오래된 ~~케이블~~ 코드를 장식처럼 남겨 두는 대표적인 핑계가 된다. 무언가가 아직 필요하다고 주장하는 쪽이 정작 자기 자신은 아직 필요한지 늘 확인하라.

## ☣️ Paranoia-Driven Tests (🤖🤖⚪)

테스트! 테스트는 멋지다. 그런데 무엇을 테스트할지는 어떻게 정하는가?

일어나지 않는 일을 확인하는 테스트는 언제든 하나 더 추가할 수 있다. 그런데 이런 테스트가 무슨 쓸모가 있을까?

```python
def sum(a, b): ...

def test_sum():
    with pytest.raises(ValueError, match="must be a number"):
        sum("1", None)
    assert sum(1, 2) != 5
```

더 극단적으로, 일어나지 않는 일에 대해 검증 로직을 테스트하는 건 어떨까?

```python
def validate_stuff() -> str: ...

def test_validate_stuff():
    assert "boogieman" not in validate_stuff()
```

- **🤖🤖⚪**: LLM 이 이 장르를 [대중화했다](https://tvtropes.org/pmwiki/pmwiki.php/Main/GenrePopularizer). 하지만 `Mock.assert_not_called` 가 Python 3.5(2014년)에 이미 들어 있었으니, 이 클리셰의 [원조(Trope Maker)](https://tvtropes.org/pmwiki/pmwiki.php/Main/TropeMakers)가 누구인지는 말하기 어렵다.
- **☣️**: [Change-Detector Tests Considered Harmful](https://testing.googleblog.com/2015/01/testing-on-toilet-change-detector-tests.html)을 보라.

**처방**: 모든 테스트는 주주 가치를 만들어야 한다. 주주는 당신이다. 가치를 만들지 않는 테스트는 지워라.

### ☣️ Insanity-Driven Tests (🤖🤖🤖)

편집증의 볼륨을 11까지 올리면, 함수의 모든 줄 하나하나도 테스트할 수 있다.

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

~~제정신인~~ 사람이든 봇이든 이런 걸 쓰지는 않을 거라고 생각하겠지만, 다음을 생각해 보라.

- 학습 데이터에 이런 코드가 있었다.
- 나는 오래된 코드에서 이런 걸 직접 본 적이 있다.
- [`assertLogs`](https://docs.python.org/3/library/unittest.html#unittest.TestCase.assertLogs)는 `unittest` 에 기본으로 들어 있다.
- 나는 [훨씬, 훨씬 더 심한 것](https://ohadravid.github.io/posts/2025-04-19-frank/)도 봤다.

이런 테스트는 Change-Detector Tests 의 최종 변종이다. TDD 를 가져다가, 지금이 냉전 시대이고 소련이 코드베이스를 사보타주하고 있는 것처럼 군다.

**처방**: 앞의 항목과 같다. 지우고 넘어가라.

## 💥 Sneaky Dict Side Dish (🤖⚪⚪)

유서 깊은 **Dict Soup** 의 교묘하고 음흉한 변종이다.

```python
# Party like it’s 2005.
def foo(): return {"foo": 1}
def foo_with_db(): return {"foo": 1, "db": ...}
```

- **🤖⚪⚪**: 몇 년 전에 유행이 지났는데, side channel 이라는 모습으로 돌아왔다. "진짜" API 에 넣기엔 너무 번거로운 것은 전부 이 통로로 실어 나른다.

```python
# Party like it’s 2025.
def foo_with_extra_stuff(idx: int, stuff: dict):
     return Foo(idx, db, stuff=stuff)

def process_bar(bar: Bar) -> (int, dict):
    ...
    return 1, {"task_took_ms": now() - t0, "missed": ...}
```

- **💥**: 아주 나쁜 녀석이고, 유행이 지난 데는 그럴 만한 이유가 있다. 무슨 수를 써서라도 피하라. 이걸 프로덕션에 올리면 후회하게 된다.

**처방**: 하거나, 하지 않거나다(Do or do not). 무언가가 중요하다면 타입을 붙이고 문서를 달고 관심과 노력을 들여야 한다. 중요하지 않다면 지워야 한다.

## ☣️ Thesaurus-Oriented Naming (🤖🤖⚪)

"가운데에서 이어진 두 가지를 가리키는 말"을 찾고 있다고 하자.

유의어 사전이나 창의적인 사람이라면 Coupler, Junction, Nexus, Conduit 같은 이름을 제안할지도 모른다.
이런 것들은 서로를 link 하고, couple 하고, entwine 하고, intersect 하고, unite 하고, attach 할 수 있다.

하지만 아마도 정답은 이것 하나뿐이다.

```python
def connect(source, dest) -> Connection: ...
```

유의어 사전을 펼칠 필요가 없다.

정말, 정말, 정말로 "가운데"라는 특정한 뉘앙스가 꼭 있어야 하는 무언가가 필요하다면?

```python
def connect_mid(source, dest) -> MiddleConnection: ...
```

그런데 솔직히? 가운데가 아닌 연결도 따로 있는 게 아니라면 그냥 `Connection` 이라고 불러라. 적을수록 좋다.

- **☣️**: 코드를 읽는 사람에게 가장 큰 해를 끼친다. 사람이 코드를 파악하지 못하게 만들고, 그래서 코드를 LLM 만 고치는 상태가 굳어진다.

## 😐 Pinching Keystrokes (🤖⚪⚪)

옛날 C 개발자들처럼, 최근 연식의 LLM 도 토큰을 덜 쓰도록 RL(강화 학습)로 훈련되었다.

```c
// Ahh, the good old days (?).
int *x, *p, *q, **dd;
```

패키지 이름처럼 긴 이름은 줄일 핑계가 조금은 있다. 그러다 보니 이렇게 됐다.

```python
import numpy as np # good, honorable, classy

import json as j # evil, lazy, rowdy
```

**처방**: 문서로 잘 정리된 흔한 약어가 아니라면 항상 전체 이름을 써라. 항상.

## ☣️ Parsing XML with Regexes (🤖🤖⚪)

[XML 은 정규식으로 파싱할 수 없다](https://stackoverflow.com/questions/8577060/why-is-it-such-a-bad-idea-to-parse-xml-with-regex). 그래도 `{beginners,LLMs}` 는 세대를 거듭하며 계속 시도해 왔다.

때로는 JSON 문자열에서 값 하나를 뽑아내는 정도다.

```python
data = '{"name": "Bob"}'
name = re.search(r'"name"\s*:\s*"([^"]*)"', data).group(1)
```

때로는 `replace` 로 즉석에서 문자열을 이스케이프하는 더 교묘한 버전이다.

```terraform
replace(
    var.some_url,
    var.some_str_template, 
    urlencode(
        replace(replace(replace(var.some_value, "\\", "\\\\"), "\"", "\\\""), "\n", "\\n")
    )
)
```

- **☣️**: 특정 상황에서는 모든 경우를 다룰 수도 있다. 하지만 언제 터질지 모르는 버그다!

**처방**: 피하라. 다만 MacGyver Class 와 마찬가지로, 이런 코드는 대개 다른 어딘가에서 무언가 잘못됐다는 신호다. 올바른 라이브러리를 import 하는 것보다 근본 문제를 고치는 쪽이 아마 더 도움이 된다.

## ☣️ Disposable Reusable {Closure,Struct,Interface} (🤖🤖⚪)

[놓고 싶지 않은 케이블 상자](https://blog.jim-nielsen.com/2026/hands-off-my-cables/)가 있는가? LLM 도 온갖 코드 구성 요소(construct)를 비슷하게 대한다. 이름을 붙이고, 문서를 달고, 테스트까지 하는데, 정작 한 번만 쓴다.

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

- **🤖🤖⚪**: 좋은 코드도 문맥상 말이 될 때는 이렇게 할지 모른다. 하지만 아껴서 써야 한다.
- **☣️**: 코드를 스파게티로 꼬아서 이해하기 어렵게 만드는 좋은 방법이다.

비슷한 것으로, 필드가 두 개이고 한 곳에서만 쓰이는 일회용 클래스, 그리고 함수가 하나이고 한 모듈에서만 쓰이는 interface 도 있다.

P.S. 더 흥미롭고 이상한 형태의 slop 을 우리가 발명하는(발견하는?) 대로 이 목록을 업데이트할까 생각 중이다. 그러니 당신이 찾은 slop 을 `slop@bikinibottom.io` 로 보내 달라!
전부 다 모아 보자(Gotta catch them all).

## 필자의 생각

AI 를 쓰다 보면 예상하지 못한 곳에서 어떤 내용을 확인하지 않고 그냥 넘기게 된다. 모든 내용을 검증할 필요는 없다. 하지만 그렇게 넘긴 것이 쌓이면 위 그림처럼 쓰레기 더미가 된다.

AI 를 쓰는 목적은 여러 가지다. 레거시를 걷어 내려고 쓰기도 하고, 필자가 병목이 되는 일을 줄이려고 쓰기도 한다. 그런데 목적만 보고 나아가면서 지나온 길을 돌아보지 않으면 그 길은 금방 더러워지고, 결국 누군가는 그것을 치우는 데 시간을 쓰게 된다.

그래서 slop 을 찾아 지우는 일에만 매달리기보다는, 짧은 간격으로 결과를 확인하면서 지금 집중할 곳, 지금 해야 할 일, 계속 관심을 둘 것을 분명히 해 두는 편이 낫다고 생각한다.

이 글이 다룬 것은 그중 아주 일부다. slop 을 막는 방법을 다룬 글이나 skills 는 이미 많이 나와 있으니 한 번쯤 찾아보면 좋겠다.

마지막으로, 요즘 인터넷에서 사람 냄새가 많이 사라졌다고 느낀다. AI 로 만든 창작물과 인용이 너무 많다. 이런 환경에서 우리가 어떤 방향을 잡고 어떤 필요를 읽어 내야 할지 고민해 볼 때다.
