---
emoji: 🧹
title: '[翻译] LLM 代码的 slop 清单'
seoTitle: 'Ohad Ravid 译文：LLM 生成代码中常见的 10 种 slop 模式及对策'
date: '2026-12-02'
categories: AI 开发工具
description: 'Ohad Ravid 的文章「The Big List of Slop」中文译文。整理了 LLM 生成代码中常见的 10 种 slop 模式，按有多像机器写的、危害有多大分级，并为每种模式附上代码示例和对策，代码审查时可以直接参考。'
keywords: 'AI slop, LLM 代码审查, AI 生成代码, 代码审查 反模式, Parse don''t validate, change-detector test, Ohad Ravid, The Big List of Slop'
locale: zh-CN
translationOf: '261202'
sourceHash: c29bd69e281a0ddff4e722404742094cbad08e6b0f6c3c25b67b4128ffaa8fba
---

这篇文章想翻译 Ohad Ravid 的文章 [The Big List of Slop](https://ohadravid.github.io/posts/2026-11-list-of-slop/)。

审查 LLM 写的代码时，明明挑不出错，却总觉得哪里没用，有过这种感受的开发者就是这篇文章的读者。作者把这样的代码叫作 slop，收集了亲眼见过的 10 种模式，并按有多像机器写的、危害有多大给每一种分级。每种模式都附有简短的代码示例和对策，审查时该指出什么、该怎么建议修改，可以直接拿来用。

Ohad Ravid 是一位在博客 Tea and Bits 上撰写软件、性能、Rust 和 Python 相关文章的开发者。原文发布于 2026 年 11 月 30 日。

模式名称保留了原文。这些名字本身就是对既有术语的文字游戏，翻译过来就没了那个味道。代码块连注释都没有改动，配图直接沿用原文中的图片。译文初稿由 Claude 生成，并逐段与原文对照过。原文是没有借助 LLM 写成的，所以在此说明这一点。下面是原文的译文，文中的“我”指作者。

## 关于这份清单

slop 指的是统计上看起来很可能出现、却毫无价值的代码。代码以外的文字也一样。

当然，LLM 从设计上就会比人类产出更多的 slop[来源请求]。这就是如今 slop 这么多的原因。

我仍然在读代码(要问为什么还在读，大体上是因为[我喜欢这件事](https://ohadravid.github.io/posts/2026-10-love-of-the-game/))，而且现在也不打算停下来。所以我决定把实际遇到的 slop 模式，连同用过之后觉得有用的对策，收集起来。

这里是互联网，所以我决定**给它们排个名**。至少这不是一张梯队榜！

- **🤖🤖🤖**: 有多像 slop。从“可能是人写的”到“纯正的 slop”。
- **😐☣️💥**: 有多大危害。😐 表示一般般，几乎算是吹毛求疵；☣️ 表示危险；💥 表示定时炸弹。

闲话少说，下面开始我的 Big List of Slop。先从我最喜欢的 MacGyver Class 说起。

![海绵宝宝指着窗外，给派大星看一座垃圾山的场景。垃圾山由 Claude 和 ChatGPT 的标志堆成](1.png?w=720)

顺便说一句，这篇文章里的代码谁看都知道是受了 LLM 的启发，但无论代码还是文字，没有一样是用 LLM 生成的。

## 💥 MacGyver Class (🤖🤖⚪)

这是把 NIH(Not Invented Here，不愿使用别人做的东西的态度)和 god class 混在一起，用现代方式重新做出来的东西。

而且它比这两者都更进一步。它把常见的零件七拼八凑，做出看起来像底层的奇怪 primitive，可目的并不明确。这样的东西既几乎不可能做对，也几乎不可能打磨成可复用的形态。

```python
class LockableSocket:
   socket: socket.Socket
   lock: threading.Lock
```

不管你想做什么，有人**真的需要 ∧ 还能把它做对**一个只由一把锁和一个 socket 组成的可复用的东西，这个概率实际上为零。

- **🤖🤖⚪**: 确实是 slop。但它通常伪装得很好，如果不刻意去找，就会被当成真正的代码放过去。
- **💥**: 它会造成难以发现的 bug，一旦别人开始用，就可能被永远供奉在代码库里。

**对策**: 有时候，你也许真的在做一个形状像带锁 socket 的服务。但如果你和其他人一起工作，远更可能的是已经有人做过了。如果没有，至少把它拆到另一个 PR 里怎么样？

更常见的情况是，这类东西是设计 bug 的症状。去修设计！别给带锁的 socket 写文档，试图说服我它是微服务管理领域的下一个大热门。

## 😐 Validate, Don’t Parse (🤖🤖⚪)

这是把 [Parse, don’t validate](https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/) 反过来的做法。代码确实做了保证正确性所需的准备工作，却没有把结果放进类型系统里。

举个例子，假设你要生成或读取一个必须有序的列表。

```python
def make_sorted_list():
    return [1,2,4]

data = make_sorted_list()
bisect(data, 3)
```

典型的 slop 是在这里加一个检查，确认列表真的已经排好序。

```diff
 def make_sorted_list():
     return [1,2,4]

+def validate_list_is_sorted(input):
+    assert sorted(input) == input

 data = make_sorted_list()
+validate_list_is_sorted(data)
 bisect(data, 3)
```

- **🤖🤖⚪**: 典型的 slop。没有价值，但也没错，甚至能抓住跑偏版本的 `make_sorted_list`。有些 TDD 代码长成这样，大概也是这个原因。
- **😐**: 要读的行变多了，要跑的测试也变多了，可某些 edge case 依然可能漏过去(只是看起来漏不过去而已)。

**对策**: 根据你所用语言的表达能力，要么删掉检查，要么使用能保证列表有序的类型。

```rust
struct SortedVec<T>(Vec<T>);
fn make_sorted_list(...) -> SortedVec<u8> { ... }
fn bisect(data: SortedVec<u8>, needle: u8) -> usize { ... }
```

常见的变体是这样的：往字典里放入一项后再检查这一项是否存在，往列表里添加一项后再检查列表是否非空，做了 trim 之类的字符串操作后再验证新字符串的长度是否为某个特定值，等等。

## 😐 Load-bearing Façade (🤖🤖⚪)

很久很久以前，有一个臭名昭著的设计模式，叫作 [Facade](https://en.wikipedia.org/wiki/Facade_pattern)。
任何包含一个以上步骤的操作，都可以用 Facade 包起来。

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

- **🤖🤖⚪**: Facade 本来就差不多是 slop。而最近 slop 生成技术的进步，又把这个领域的极限往前推了一大步。

如果一次重构让 `Foo` 不再需要 `Bar`，会发生什么？

```diff
 class Foo:
-    bar: Bar
+    baz: Baz
```

现在 `make_bar` 成了一抽掉楼就会塌的承重墙(load bearing) 🙄。测试里在用它，它仍然是 `get_foo` 的一部分，`with_timeout` 也许还有意想不到的副作用。诸如此类。“还是留着吧。”

```python
def test_make_foo():
    bar = make_bar()
    assert make_foo(bar) is not None
```

- **😐**: 没有人因为多余的代码而死。大概吧。

**对策**: 去角质。Facade 很常见，所以它成了把旧~~电缆~~代码当摆设留着的典型借口。总要确认一下：声称某样东西仍然被需要的那一方，它自己是不是还被需要。

## ☣️ Paranoia-Driven Tests (🤖🤖⚪)

测试！测试很棒。可是要测什么，又是怎么决定的？

检查不会发生的事情的测试，随时都能再加一个。可是这样的测试有什么用呢？

```python
def sum(a, b): ...

def test_sum():
    with pytest.raises(ValueError, match="must be a number"):
        sum("1", None)
    assert sum(1, 2) != 5
```

再极端一点，针对不会发生的事情去测试验证逻辑，怎么样？

```python
def validate_stuff() -> str: ...

def test_validate_stuff():
    assert "boogieman" not in validate_stuff()
```

- **🤖🤖⚪**: LLM [让这个类型流行了起来](https://tvtropes.org/pmwiki/pmwiki.php/Main/GenrePopularizer)。不过 `Mock.assert_not_called` 早在 Python 3.5(2014 年)就已经有了，所以很难说这个套路的[开创者(Trope Maker)](https://tvtropes.org/pmwiki/pmwiki.php/Main/TropeMakers)是谁。
- **☣️**: 请看 [Change-Detector Tests Considered Harmful](https://testing.googleblog.com/2015/01/testing-on-toilet-change-detector-tests.html)。

**对策**: 每个测试都必须创造股东价值。股东就是你。删掉不创造价值的测试。

### ☣️ Insanity-Driven Tests (🤖🤖🤖)

把偏执的音量调到 11，连函数里的每一行都可以测试。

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

你也许会想，不管是~~正常的~~人还是机器人，都不会写这种东西，但请想一想下面这些。

- 训练数据里有这样的代码。
- 我亲眼在老代码里见过这种东西。
- [`assertLogs`](https://docs.python.org/3/library/unittest.html#unittest.TestCase.assertLogs) 是 `unittest` 里自带的。
- 我还见过[糟糕得多、多得多的东西](https://ohadravid.github.io/posts/2025-04-19-frank/)。

这类测试是 Change-Detector Tests 的终极变种。它们拿来 TDD，然后表现得好像现在是冷战时期，苏联正在破坏代码库一样。

**对策**: 和上一项相同。删掉，继续往前走。

## 💥 Sneaky Dict Side Dish (🤖⚪⚪)

这是历史悠久的 **Dict Soup** 的一个隐蔽而阴险的变种。

```python
# Party like it’s 2005.
def foo(): return {"foo": 1}
def foo_with_db(): return {"foo": 1, "db": ...}
```

- **🤖⚪⚪**: 几年前就已经过时了，却以 side channel 的面目卷土重来。凡是放进“真正的”API 太麻烦的东西，全都通过这条通道来运送。

```python
# Party like it’s 2025.
def foo_with_extra_stuff(idx: int, stuff: dict):
     return Foo(idx, db, stuff=stuff)

def process_bar(bar: Bar) -> (int, dict):
    ...
    return 1, {"task_took_ms": now() - t0, "missed": ...}
```

- **💥**: 非常糟糕的家伙，它过时是有充分理由的。不惜一切代价避开它。把它推上生产环境，你会后悔的。

**对策**: 要么做，要么不做(Do or do not)。如果某样东西很重要，就应该给它加上类型、写好文档，投入关注和精力。如果不重要，就应该删掉。

## ☣️ Thesaurus-Oriented Naming (🤖🤖⚪)

假设你在找“一个表示两样东西在中间连接起来的词”。

同义词词典或者有创意的人，也许会提议 Coupler、Junction、Nexus、Conduit 这样的名字。
这些东西可以彼此 link、couple、entwine、intersect、unite、attach。

但正确答案大概只有这一个。

```python
def connect(source, dest) -> Connection: ...
```

根本不需要翻开同义词词典。

如果真的、真的、真的需要一个必须带有“中间”这一特定含义的东西呢？

```python
def connect_mid(source, dest) -> MiddleConnection: ...
```

不过说实话？除非另外还有不在中间的连接，否则就直接叫它 `Connection`。越少越好。

- **☣️**: 对读代码的人伤害最大。它让人难以理解代码，于是只有 LLM 在改代码的状态就固定了下来。

## 😐 Pinching Keystrokes (🤖⚪⚪)

就像从前的 C 开发者一样，近几年款的 LLM 也被 RL(强化学习)训练得尽量少用 token。

```c
// Ahh, the good old days (?).
int *x, *p, *q, **dd;
```

像包名这样的长名字，多少还有个缩短的借口。结果就变成了这样。

```python
import numpy as np # good, honorable, classy

import json as j # evil, lazy, rowdy
```

**对策**: 除非是文档里写得清清楚楚的常见缩写，否则一律使用全名。一律。

## ☣️ Parsing XML with Regexes (🤖🤖⚪)

[XML 是没法用正则表达式解析的](https://stackoverflow.com/questions/8577060/why-is-it-such-a-bad-idea-to-parse-xml-with-regex)。可 `{beginners,LLMs}` 还是一代又一代地不断尝试。

有时只是从 JSON 字符串里抠出一个值。

```python
data = '{"name": "Bob"}'
name = re.search(r'"name"\s*:\s*"([^"]*)"', data).group(1)
```

有时则是更狡猾的版本，用 `replace` 当场给字符串做转义。

```terraform
replace(
    var.some_url,
    var.some_str_template, 
    urlencode(
        replace(replace(replace(var.some_value, "\\", "\\\\"), "\"", "\\\""), "\n", "\\n")
    )
)
```

- **☣️**: 在特定情况下，也许能覆盖所有情形。但这是个不知道什么时候会爆炸的 bug！

**对策**: 避开它。不过和 MacGyver Class 一样，这种代码通常说明别的地方出了问题。比起 import 正确的库，修好根本问题大概更有帮助。

## ☣️ Disposable Reusable {Closure,Struct,Interface} (🤖🤖⚪)

你有没有一箱[舍不得放手的电缆](https://blog.jim-nielsen.com/2026/hands-off-my-cables/)？LLM 对待各种代码构件(construct)的方式也差不多。起名字、写文档，甚至还写测试，结果却只用一次。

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

- **🤖🤖⚪**: 好的代码在上下文说得通的时候，也可能这么做。但应该省着用。
- **☣️**: 这是把代码缠成一团意大利面、让人难以理解的好办法。

类似的还有：只有两个字段、只在一个地方用到的一次性类，以及只有一个函数、只在一个模块里用到的 interface。

P.S. 我在考虑，等我们发明(发现？)出更有趣、更古怪的 slop 形态时，就更新这份清单。所以请把你发现的 slop 发到 `slop@bikinibottom.io`！
把它们统统收集起来吧(Gotta catch them all)。

## 笔者的想法

用 AI 的时候，总会在意想不到的地方，对某些内容不加确认就放过去。并不是所有内容都需要验证。但这样放过去的东西一旦堆积起来，就会变成上面那张图里的垃圾堆。

使用 AI 的目的多种多样。有时是为了清理遗留代码，有时是为了减少笔者自己成为瓶颈的工作。可是如果只盯着目的往前走，不回头看走过的路，那条路很快就会变脏，最后总得有人花时间去收拾。

所以笔者认为，与其只顾着找出 slop 再删掉，不如每隔一小段时间就检查一下结果，把眼下该专注的地方、眼下该做的事、需要持续关注的东西都明确下来，这样更好。

这篇文章涉及的只是其中很小的一部分。讨论如何防止 slop 的文章和 skills 已经有很多了，不妨找来看看。

最后，我感觉最近互联网上人味儿淡了许多。用 AI 做出来的创作和引用实在太多了。在这样的环境里，是时候想一想我们该定下什么方向、读懂什么需求了。
