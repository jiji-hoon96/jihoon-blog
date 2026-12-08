---
emoji: 🧹
title: '[Tradução] A lista de slop no código de LLMs'
seoTitle: 'Ohad Ravid: 10 padrões de AI slop em código gerado por LLM'
date: '2026-12-02'
categories: IA Ferramentas-de-desenvolvimento
description: 'Tradução de "The Big List of Slop", de Ohad Ravid: 10 padrões de slop em código de LLM, avaliados por quão artificiais e nocivos são, com remédios.'
keywords: 'AI slop, código gerado por IA, code review com LLM, antipadrões em code review, Parse don''t validate, change-detector test, Ohad Ravid, The Big List of Slop'
locale: pt-BR
translationOf: '261202'
sourceHash: 48ec49ed851b4ce4948e718dc7c775a4d98bfef8ed18caefb7f661047bd26acc
---

Neste post, quero traduzir o artigo de Ohad Ravid [The Big List of Slop](https://ohadravid.github.io/posts/2026-11-list-of-slop/).

Ele é para desenvolvedores que, ao revisar código escrito por um LLM, já sentiram que não há nada errado, mas que de algum jeito aquilo não serve para nada. O autor chama esse código de slop, reúne 10 padrões que viu na prática e classifica cada um por quão artificial parece e quão nocivo é. Cada padrão vem com um exemplo curto de código e um remédio, então dá para levar direto para as suas revisões: o que apontar e como pedir a correção.

Ohad Ravid é um desenvolvedor que escreve sobre software, desempenho, Rust e Python no blog Tea and Bits. O original foi publicado em 30 de novembro de 2026.

Mantive os nomes dos padrões em inglês. Os próprios nomes são trocadilhos que distorcem termos já existentes, e traduzi-los tiraria a graça. Não mexi nos blocos de código, nem mesmo nos comentários, e a imagem é a mesma do original. Fiz o rascunho da tradução com o Claude e o conferi com o original parágrafo por parágrafo. Deixo isso registrado porque o original foi escrito sem LLM. Daqui para baixo vem a tradução do original, e o "eu" do texto é o autor.

## Sobre esta lista

Slop é código estatisticamente provável, mas que não agrega valor nenhum. O mesmo vale para textos que não são código.

Claro que os LLMs, por design, geram mais slop do que humanos[carece de fontes]. É por isso que hoje existe tanto.

Eu ainda leio o código (por que ainda leio? Principalmente [porque gosto disso](https://ohadravid.github.io/posts/2026-10-love-of-the-game/)), e não pretendo parar agora. Por isso decidi reunir os padrões de slop que encontrei na prática, junto com os remédios que se mostraram úteis.

E como isto aqui é a internet, **decidi ranqueá-los**. Pelo menos não é uma tier list!

- **🤖🤖🤖**: Quanto cheira a slop. Vai de "pode ter sido escrito por um humano" até "slop puro".
- **😐☣️💥**: Quanto estrago faz. 😐 é mais ou menos, quase um detalhe; ☣️ é perigoso; e 💥 é uma bomba-relógio.

Chega de introdução: aqui começa a minha Big List of Slop. Começo pela minha favorita, a MacGyver Class.

![Bob Esponja aponta pela janela e mostra ao Patrick uma montanha de lixo. A montanha é feita de logotipos do Claude e do ChatGPT](1.png?w=720)

Aliás, embora o código deste post seja obviamente inspirado em LLMs, nada aqui, nem o código nem o texto, foi gerado com um LLM.

## 💥 MacGyver Class (🤖🤖⚪)

É uma versão moderna que mistura NIH (Not Invented Here, a atitude de não querer usar nada que outra pessoa fez) com uma god class.

E leva as duas coisas um passo além. Junta peças comuns de qualquer jeito para criar primitivas estranhas com cara de baixo nível, sem um propósito claro. Algo assim é praticamente impossível de fazer direito ou de lapidar até virar algo reutilizável.

```python
class LockableSocket:
   socket: socket.Socket
   lock: threading.Lock
```

Não importa o que você esteja tentando fazer, a chance de alguém **realmente precisar ∧ ainda por cima construir corretamente** algo reutilizável feito só de um lock e um socket é praticamente zero.

- **🤖🤖⚪**: É slop, sem dúvida. Mas costuma estar tão bem disfarçado que, se você não procurar de propósito, passa por código de verdade.
- **💥**: Causa bugs difíceis de pegar e, se outra pessoa começar a usar, pode ficar consagrado para sempre na codebase.

**Remédio**: Às vezes você realmente trabalha construindo serviços com formato de socket com lock. Mas, se trabalha com outras pessoas, é bem mais provável que alguém já tenha construído isso. Se não, que tal pelo menos separar em outro PR?

Com mais frequência, isso é sintoma de um bug de design. Conserte o design! Não documente o socket com lock para tentar me convencer de que ele é a próxima grande novidade em gerenciamento de microsserviços.

## 😐 Validate, Don’t Parse (🤖🤖⚪)

É o inverso de [Parse, don’t validate](https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/). O código faz um trabalho de preparação necessário para a corretude, mas não registra esse resultado no sistema de tipos.

Por exemplo, digamos que você cria ou lê uma lista que precisa estar ordenada.

```python
def make_sorted_list():
    return [1,2,4]

data = make_sorted_list()
bisect(data, 3)
```

O slop típico é adicionar aqui uma verificação de que a lista está mesmo ordenada.

```diff
 def make_sorted_list():
     return [1,2,4]

+def validate_list_is_sorted(input):
+    assert sorted(input) == input

 data = make_sorted_list()
+validate_list_is_sorted(data)
 bisect(data, 3)
```

- **🤖🤖⚪**: Slop clássico, que não agrega valor mas também não está errado, e até pegaria uma versão desgarrada de `make_sorted_list`. Provavelmente é por isso que parte do código TDD tem essa cara.
- **😐**: Há mais linhas para ler e mais testes para rodar, e ainda assim alguns edge cases podem escapar (só parece que não podem).

**Remédio**: Dependendo de quão expressiva é a sua linguagem, apague a verificação ou use um tipo que garanta que a lista está ordenada.

```rust
struct SortedVec<T>(Vec<T>);
fn make_sorted_list(...) -> SortedVec<u8> { ... }
fn bisect(data: SortedVec<u8>, needle: u8) -> usize { ... }
```

Variações comuns: inserir um item em um dicionário e depois verificar se ele está lá, adicionar um item a uma lista e depois verificar se a lista não está vazia, ou manipular uma string com algo como trim e depois validar se a nova string tem um tamanho específico, etc.

## 😐 Load-bearing Façade (🤖🤖⚪)

Era uma vez um padrão de projeto de má fama: o [Facade](https://en.wikipedia.org/wiki/Facade_pattern).
Qualquer ação que tenha uma ou mais etapas pode ser encoberta por um Facade.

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

- **🤖🤖⚪**: Facades sempre foram quase slop. Mas os avanços recentes na geração de slop empurraram os limites dessa área ainda mais longe.

O que acontece quando uma refatoração faz com que `Foo` não precise mais de um `Bar`?

```diff
 class Foo:
-    bar: Bar
+    baz: Baz
```

Agora `make_bar` virou uma parede estrutural (load bearing): se você tirar, o prédio desaba 🙄. É usado nos testes, continua fazendo parte de `get_foo` e talvez `with_timeout` tenha efeitos colaterais inesperados. Etc., etc. "Melhor deixar."

```python
def test_make_foo():
    bar = make_bar()
    assert make_foo(bar) is not None
```

- **😐**: Código de enfeite nunca matou ninguém. Provavelmente.

**Remédio**: Esfolie. Facades são comuns, e por isso são a desculpa clássica para manter ~~cabos~~ código velho só de enfeite. Sempre verifique se aquilo que alega ainda precisar de algo continua, ele mesmo, sendo necessário.

## ☣️ Paranoia-Driven Tests (🤖🤖⚪)

Testes! Testes são incríveis. Mas como você decide o que testar?

Sempre dá para adicionar mais um teste que verifica coisas que não acontecem. Mas de que servem esses testes?

```python
def sum(a, b): ...

def test_sum():
    with pytest.raises(ValueError, match="must be a number"):
        sum("1", None)
    assert sum(1, 2) != 5
```

E, indo ainda mais ao extremo, que tal testar a lógica de validação para coisas que não acontecem?

```python
def validate_stuff() -> str: ...

def test_validate_stuff():
    assert "boogieman" not in validate_stuff()
```

- **🤖🤖⚪**: Os LLMs [popularizaram](https://tvtropes.org/pmwiki/pmwiki.php/Main/GenrePopularizer) esse gênero. Mas o `Mock.assert_not_called` já vinha no Python 3.5 (2014), então é difícil dizer quem é o [criador do tropo (Trope Maker)](https://tvtropes.org/pmwiki/pmwiki.php/Main/TropeMakers) desse clichê.
- **☣️**: Veja [Change-Detector Tests Considered Harmful](https://testing.googleblog.com/2015/01/testing-on-toilet-change-detector-tests.html).

**Remédio**: Todo teste precisa gerar valor para o acionista. O acionista é você. Apague os testes que não geram valor.

## ☣️ Insanity-Driven Tests (🤖🤖🤖)

Se você aumentar o volume da paranoia até o 11, dá para testar também cada uma das linhas de uma função.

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

Você deve achar que nenhum humano ~~são~~ nem bot escreveria isso, mas considere o seguinte.

- Isso estava nos dados de treinamento.
- Eu mesmo já vi isso em código antigo.
- O [`assertLogs`](https://docs.python.org/3/library/unittest.html#unittest.TestCase.assertLogs) vem embutido no `unittest`.
- Já vi [coisa muito, muito pior](https://ohadravid.github.io/posts/2025-04-19-frank/).

Esses testes são a variante definitiva dos Change-Detector Tests. Eles pegam o TDD e agem como se estivéssemos na Guerra Fria e os soviéticos estivessem sabotando a codebase.

**Remédio**: O mesmo do item anterior. Apague e siga em frente.

## 💥 Sneaky Dict Side Dish (🤖⚪⚪)

Uma variação sutil e sinistra da tradicional **Dict Soup**.

```python
# Party like it’s 2005.
def foo(): return {"foo": 1}
def foo_with_db(): return {"foo": 1, "db": ...}
```

- **🤖⚪⚪**: Saiu de moda há anos, mas voltou na forma de um side channel. Tudo o que dá trabalho demais para colocar na API "de verdade" passa por esse canal.

```python
# Party like it’s 2025.
def foo_with_extra_stuff(idx: int, stuff: dict):
     return Foo(idx, db, stuff=stuff)

def process_bar(bar: Bar) -> (int, dict):
    ...
    return 1, {"task_took_ms": now() - t0, "missed": ...}
```

- **💥**: É dos ruins, e saiu de moda por um bom motivo. Se subir isso para produção, você vai se arrepender, então evite a todo custo.

**Remédio**: Faça ou não faça (Do or do not). Se algo é importante, precisa ter tipo, documentação, atenção e esforço. Se não é, precisa ser removido.

## ☣️ Thesaurus-Oriented Naming (🤖🤖⚪)

Digamos que você esteja procurando "uma palavra para duas coisas conectadas pelo meio".

Um dicionário de sinônimos, ou uma pessoa criativa, talvez sugira nomes como Coupler, Junction, Nexus ou Conduit.
Essas coisas podem fazer link, couple, entwine, intersect, unite e attach umas com as outras.

Mas provavelmente a única resposta correta é esta.

```python
def connect(source, dest) -> Connection: ...
```

Não precisa abrir o dicionário de sinônimos.

E se precisarmos mesmo, mesmo, mesmo de algo que tenha aquela nuance específica de "no meio"?

```python
def connect_mid(source, dest) -> MiddleConnection: ...
```

Mas, sinceramente? A menos que também exista uma conexão que não seja pelo meio, chame só de `Connection`. Menos é mais.

- **☣️**: É o que mais prejudica quem lê o código. Impede que as pessoas o entendam e, com isso, consolida uma situação em que só LLMs mexem no código.

## 😐 Pinching Keystrokes (🤖⚪⚪)

Como os desenvolvedores C de antigamente, os LLMs das safras mais recentes também foram treinados com RL (aprendizado por reforço) para gastar menos tokens.

```c
// Ahh, the good old days (?).
int *x, *p, *q, **dd;
```

Para nomes longos, como os de pacotes, existe até alguma desculpa para abreviar. E foi assim que chegamos a isto.

```python
import numpy as np # good, honorable, classy

import json as j # evil, lazy, rowdy
```

**Remédio**: A menos que seja uma abreviação comum e bem documentada, use sempre o nome completo. Sempre.

## ☣️ Parsing XML with Regexes (🤖🤖⚪)

[Não dá para fazer parsing de XML com expressões regulares](https://stackoverflow.com/questions/8577060/why-is-it-such-a-bad-idea-to-parse-xml-with-regex). Mesmo assim, gerações de `{beginners,LLMs}` continuaram tentando.

Às vezes é só arrancar um valor de uma string JSON.

```python
data = '{"name": "Bob"}'
name = re.search(r'"name"\s*:\s*"([^"]*)"', data).group(1)
```

Às vezes é uma versão mais sorrateira, como escapar strings no improviso com `replace`.

```terraform
replace(
    var.some_url,
    var.some_str_template, 
    urlencode(
        replace(replace(replace(var.some_value, "\\", "\\\\"), "\"", "\\\""), "\n", "\\n")
    )
)
```

- **☣️**: Num cenário específico, pode até cobrir todos os casos. Mas é um bug esperando para disparar!

**Remédio**: Evite. Mas, assim como na MacGyver Class, esse tipo de código costuma ser sinal de que algo deu errado em outro lugar. Corrigir o problema de raiz provavelmente ajuda mais do que importar a biblioteca certa.

## ☣️ Disposable Reusable {Closure,Struct,Interface} (🤖🤖⚪)

Você tem uma [caixa de cabos da qual não quer se desfazer](https://blog.jim-nielsen.com/2026/hands-off-my-cables/)? Os LLMs tratam todo tipo de construção de código (construct) de um jeito parecido. Dão nome, documentam e até testam, mas só usam uma vez.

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

- **🤖🤖⚪**: Código bom talvez também faça isso quando faz sentido no contexto. Mas deve ser usado com moderação.
- **☣️**: É um bom jeito de transformar o código em espaguete e torná-lo difícil de entender.

Na mesma linha estão as classes descartáveis com dois campos usadas em um só lugar, e as interfaces com uma única função usadas por um só módulo.

P.S. Estou pensando em atualizar esta lista conforme a gente for inventando (descobrindo?) formas de slop mais interessantes e estranhas. Então mande o slop que você encontrar para `slop@bikinibottom.io`!
Temos que pegar todos (Gotta catch them all)!

## Minha opinião

Quando você usa IA, acaba deixando passar coisas sem verificar em lugares que nem esperava. Não é preciso verificar tudo. Mas, se o que você deixa passar vai se acumulando, vira um monte de lixo como o da imagem acima.

A IA é usada com vários objetivos. Às vezes para se livrar do legado, às vezes para que eu deixe de ser o gargalo. Mas, se você avança olhando só para o objetivo e nunca olha para o caminho que percorreu, esse caminho fica sujo rapidinho e, no fim, alguém vai ter que gastar tempo limpando.

Por isso acho que, em vez de se dedicar só a caçar e apagar slop, é melhor conferir os resultados em intervalos curtos e deixar claro onde focar agora, o que precisa ser feito agora e no que continuar prestando atenção.

O que este post aborda é só uma pequena parte disso. Já existem muitos artigos e skills sobre como barrar o slop, então vale a pena procurar em algum momento.

Por fim, sinto que a internet anda perdendo muito do seu toque humano. Há criações e citações feitas com IA demais. É hora de pensar que rumo tomar nesse ambiente e quais necessidades precisamos saber enxergar.
