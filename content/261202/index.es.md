---
emoji: 🧹
title: '[Traducción] La lista de slop en el código de los LLM'
seoTitle: 'Ohad Ravid: 10 patrones de AI slop en código hecho por LLM'
date: '2026-12-02'
categories: IA Herramientas-de-desarrollo
description: 'Traducción de "The Big List of Slop" de Ohad Ravid: 10 patrones de slop en código de LLM, puntuados según lo artificiales y dañinos que son, con remedios.'
keywords: 'AI slop, código generado por IA, revisión de código con LLM, antipatrones en revisión de código, Parse don''t validate, change-detector test, Ohad Ravid, The Big List of Slop'
locale: es
translationOf: '261202'
sourceHash: 48ec49ed851b4ce4948e718dc7c775a4d98bfef8ed18caefb7f661047bd26acc
---

En esta publicación quiero traducir el artículo de Ohad Ravid [The Big List of Slop](https://ohadravid.github.io/posts/2026-11-list-of-slop/).

Es para desarrolladores que, al revisar código escrito por un LLM, han sentido que no hay nada incorrecto pero que, de algún modo, no sirve para nada. El autor llama slop a ese código, reúne 10 patrones que ha visto en la práctica y clasifica cada uno según lo artificial que parece y lo dañino que es. Cada patrón trae un ejemplo de código breve y un remedio, así que puedes llevártelos directamente a tus revisiones para saber qué señalar y cómo pedir que se corrija.

Ohad Ravid es un desarrollador que escribe sobre software, rendimiento, Rust y Python en su blog Tea and Bits. El original se publicó el 30 de noviembre de 2026.

Mantuve los nombres de los patrones en inglés. Los propios nombres son juegos de palabras que retuercen términos ya existentes, y al traducirlos se pierde la gracia. No toqué los bloques de código, ni siquiera los comentarios, y la imagen es la misma que aparece en el original. El borrador de la traducción lo hice con Claude y lo cotejé con el original párrafo por párrafo. Lo aclaro porque el original se escribió sin LLM. A partir de aquí va la traducción del original, y el "yo" del texto es el autor.

## Sobre esta lista

El slop es código que resulta estadísticamente probable pero no aporta ningún valor. Lo mismo vale para los textos que no son código.

Por supuesto, los LLM generan por diseño más slop que los humanos[cita requerida]. Por eso hoy en día hay tanto.

Yo todavía leo el código (¿que por qué sigo leyéndolo? Sobre todo, [porque me gusta](https://ohadravid.github.io/posts/2026-10-love-of-the-game/)), y no pienso dejarlo ahora. Así que decidí reunir los patrones de slop que me he encontrado en la práctica, junto con los remedios que me han resultado útiles.

Y como esto es internet, **decidí clasificarlos**. ¡Al menos no es una tier list!

- **🤖🤖🤖**: Cuánto huele a slop. Va de "puede que lo haya escrito un humano" a "slop puro".
- **😐☣️💥**: Cuánto daño hace. 😐 es del montón, casi una nimiedad; ☣️ es peligroso, y 💥 es una bomba de relojería.

Sin más preámbulos, aquí empieza mi Big List of Slop. Empiezo por mi favorito, la MacGyver Class.

![Bob Esponja señala por la ventana y le muestra a Patricio una montaña de basura. La montaña está hecha de logotipos de Claude y ChatGPT](1.png?w=720)

Por cierto, aunque el código de este artículo está claramente inspirado en los LLM, ni el código ni el texto se generaron con un LLM.

## 💥 MacGyver Class (🤖🤖⚪)

Es una versión moderna que mezcla el NIH (Not Invented Here, la actitud de no querer usar nada que haya hecho otro) con una god class.

Y lleva ambas cosas un paso más allá. Junta piezas comunes de cualquier manera para crear primitivas extrañas con aspecto de bajo nivel, sin un propósito claro. Algo así es prácticamente imposible de hacer bien o de pulir hasta darle una forma reutilizable.

```python
class LockableSocket:
   socket: socket.Socket
   lock: threading.Lock
```

Sea lo que sea que intentes hacer, la probabilidad de que alguien **de verdad necesite ∧ además construya correctamente** algo reutilizable hecho solo de un lock y un socket es prácticamente cero.

- **🤖🤖⚪**: Es slop, sin duda. Pero suele estar tan bien disfrazado que, si no lo buscas a propósito, pasa por código real.
- **💥**: Provoca bugs difíciles de detectar y, si otra persona empieza a usarlo, puede quedar consagrado para siempre en el codebase.

**Remedio**: A veces de verdad te dedicas a construir servicios con forma de socket con lock. Pero si trabajas con otras personas, es mucho más probable que alguien ya lo haya construido. Y si no, ¿por qué no sacarlo al menos a otro PR?

Más a menudo, esto es síntoma de un bug de diseño. ¡Arregla el diseño! No le pongas documentación al socket con lock para convencerme de que es lo próximo en gestión de microservicios.

## 😐 Validate, Don’t Parse (🤖🤖⚪)

Es la inversión de [Parse, don’t validate](https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/). El código hace un trabajo de preparación necesario para la corrección, pero no plasma ese resultado en el sistema de tipos.

Por ejemplo, supongamos que creas o lees una lista que tiene que estar ordenada.

```python
def make_sorted_list():
    return [1,2,4]

data = make_sorted_list()
bisect(data, 3)
```

El slop típico consiste en añadir aquí una comprobación de que la lista de verdad está ordenada.

```diff
 def make_sorted_list():
     return [1,2,4]

+def validate_list_is_sorted(input):
+    assert sorted(input) == input

 data = make_sorted_list()
+validate_list_is_sorted(data)
 bisect(data, 3)
```

- **🤖🤖⚪**: Es slop clásico, que no aporta valor pero tampoco es incorrecto, e incluso detectaría una versión descarriada de `make_sorted_list`. Probablemente por eso parte del código TDD tiene esta pinta.
- **😐**: Hay más líneas que leer y más tests que ejecutar, y aun así algunos edge cases pueden colarse (solo parece que no pueden).

**Remedio**: Según lo expresivo que sea tu lenguaje, borra la comprobación o usa un tipo que garantice que la lista está ordenada.

```rust
struct SortedVec<T>(Vec<T>);
fn make_sorted_list(...) -> SortedVec<u8> { ... }
fn bisect(data: SortedVec<u8>, needle: u8) -> usize { ... }
```

Variantes habituales: insertar un elemento en un diccionario y luego comprobar que está, añadir un elemento a una lista y luego comprobar que la lista no está vacía, o manipular una cadena con algo como trim y luego validar que la nueva cadena tiene una longitud concreta, etc.

## 😐 Load-bearing Façade (🤖🤖⚪)

Érase una vez un patrón de diseño tristemente célebre: el [Facade](https://en.wikipedia.org/wiki/Facade_pattern).
Cualquier acción que tenga uno o más pasos se puede tapar con un Facade.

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

- **🤖🤖⚪**: Los Facade siempre fueron casi slop. Pero los avances recientes en la generación de slop han llevado los límites de este campo todavía más lejos.

¿Qué pasa si una refactorización hace que `Foo` ya no necesite un `Bar`?

```diff
 class Foo:
-    bar: Bar
+    baz: Baz
```

Ahora `make_bar` se ha convertido en un muro de carga (load bearing): si lo quitas, se viene abajo el edificio 🙄. Se usa en los tests, sigue siendo parte de `get_foo` y puede que `with_timeout` tenga efectos secundarios inesperados. Etcétera, etcétera. "Mejor dejarlo".

```python
def test_make_foo():
    bar = make_bar()
    assert make_foo(bar) is not None
```

- **😐**: El código de relleno no ha matado a nadie. Probablemente.

**Remedio**: Exfolia. Los Facade son comunes, y por eso son la excusa por excelencia para conservar ~~cables~~ código viejo como adorno. Comprueba siempre si eso que asegura que todavía necesita algo sigue siendo necesario a su vez.

## ☣️ Paranoia-Driven Tests (🤖🤖⚪)

¡Tests! Los tests son geniales. Pero ¿cómo decides qué testear?

Siempre se puede añadir otro test que compruebe cosas que no ocurren. Pero ¿de qué sirven estos tests?

```python
def sum(a, b): ...

def test_sum():
    with pytest.raises(ValueError, match="must be a number"):
        sum("1", None)
    assert sum(1, 2) != 5
```

Y, más extremo aún, ¿qué tal testear la lógica de validación para cosas que no ocurren?

```python
def validate_stuff() -> str: ...

def test_validate_stuff():
    assert "boogieman" not in validate_stuff()
```

- **🤖🤖⚪**: Los LLM [popularizaron](https://tvtropes.org/pmwiki/pmwiki.php/Main/GenrePopularizer) este género. Pero `Mock.assert_not_called` ya venía en Python 3.5 (2014), así que es difícil decir quién es el [creador del tropo (Trope Maker)](https://tvtropes.org/pmwiki/pmwiki.php/Main/TropeMakers) de este cliché.
- **☣️**: Consulta [Change-Detector Tests Considered Harmful](https://testing.googleblog.com/2015/01/testing-on-toilet-change-detector-tests.html).

**Remedio**: Cada test debe generar valor para el accionista. El accionista eres tú. Borra los tests que no generen valor.

## ☣️ Insanity-Driven Tests (🤖🤖🤖)

Si subes el volumen de la paranoia hasta el 11, también puedes testear todas y cada una de las líneas de una función.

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

Pensarás que ningún humano ~~cuerdo~~ ni ningún bot escribiría algo así, pero ten en cuenta lo siguiente.

- Esto estaba en los datos de entrenamiento.
- Yo mismo he visto esto en código antiguo.
- [`assertLogs`](https://docs.python.org/3/library/unittest.html#unittest.TestCase.assertLogs) viene incluido de serie en `unittest`.
- He visto [cosas mucho, mucho peores](https://ohadravid.github.io/posts/2025-04-19-frank/).

Estos tests son la variante definitiva de los Change-Detector Tests. Toman el TDD y actúan como si estuviéramos en la Guerra Fría y los soviéticos estuvieran saboteando el codebase.

**Remedio**: Igual que en el punto anterior. Bórralos y sigue adelante.

## 💥 Sneaky Dict Side Dish (🤖⚪⚪)

Una variante sutil y siniestra de la venerable **Dict Soup**.

```python
# Party like it’s 2005.
def foo(): return {"foo": 1}
def foo_with_db(): return {"foo": 1, "db": ...}
```

- **🤖⚪⚪**: Pasó de moda hace años, pero ha vuelto con la forma de un side channel. Todo lo que resulta demasiado engorroso para meter en la API "de verdad" viaja por este canal.

```python
# Party like it’s 2025.
def foo_with_extra_stuff(idx: int, stuff: dict):
     return Foo(idx, db, stuff=stuff)

def process_bar(bar: Bar) -> (int, dict):
    ...
    return 1, {"task_took_ms": now() - t0, "missed": ...}
```

- **💥**: Es de los malos, y por algo pasó de moda. Si lo subes a producción te arrepentirás, así que evítalo a toda costa.

**Remedio**: Hazlo o no lo hagas (Do or do not). Si algo es importante, hay que darle tipos, documentación, atención y esfuerzo. Si no lo es, hay que eliminarlo.

## ☣️ Thesaurus-Oriented Naming (🤖🤖⚪)

Supongamos que buscas "una palabra para dos cosas conectadas por el medio".

Un diccionario de sinónimos, o una persona creativa, quizá te proponga nombres como Coupler, Junction, Nexus o Conduit.
Estas cosas pueden hacer link, couple, entwine, intersect, unite y attach entre sí.

Pero probablemente la única respuesta correcta es esta.

```python
def connect(source, dest) -> Connection: ...
```

No hace falta abrir el diccionario de sinónimos.

¿Y si de verdad, de verdad, de verdad necesitamos algo que tenga ese matiz concreto de "en el medio"?

```python
def connect_mid(source, dest) -> MiddleConnection: ...
```

¿Pero sinceramente? A menos que también exista una conexión que no sea por el medio, llámalo simplemente `Connection`. Menos es más.

- **☣️**: Es lo que más daño hace a quienes leen el código. Impide que las personas lo entiendan y, con ello, consolida una situación en la que solo los LLM tocan el código.

## 😐 Pinching Keystrokes (🤖⚪⚪)

Como los desarrolladores de C de antaño, los LLM de cosecha reciente también se entrenaron con RL (aprendizaje por refuerzo) para gastar menos tokens.

```c
// Ahh, the good old days (?).
int *x, *p, *q, **dd;
```

Con los nombres largos, como los de los paquetes, hay cierta excusa para abreviar. Y así es como llegamos a esto.

```python
import numpy as np # good, honorable, classy

import json as j # evil, lazy, rowdy
```

**Remedio**: Salvo que sea una abreviatura común y bien documentada, usa siempre el nombre completo. Siempre.

## ☣️ Parsing XML with Regexes (🤖🤖⚪)

[No se puede parsear XML con expresiones regulares](https://stackoverflow.com/questions/8577060/why-is-it-such-a-bad-idea-to-parse-xml-with-regex). Aun así, generaciones de `{beginners,LLMs}` lo han seguido intentando.

A veces se trata solo de sacar un valor de una cadena JSON.

```python
data = '{"name": "Bob"}'
name = re.search(r'"name"\s*:\s*"([^"]*)"', data).group(1)
```

Otras veces es una versión más retorcida, como escapar cadenas sobre la marcha con `replace`.

```terraform
replace(
    var.some_url,
    var.some_str_template, 
    urlencode(
        replace(replace(replace(var.some_value, "\\", "\\\\"), "\"", "\\\""), "\n", "\\n")
    )
)
```

- **☣️**: En un escenario concreto, puede que incluso cubra todos los casos. ¡Pero es un bug esperando a saltar!

**Remedio**: Evítalo. Eso sí, igual que con la MacGyver Class, este tipo de código suele ser señal de que algo salió mal en otra parte. Probablemente ayude más arreglar el problema de fondo que importar la biblioteca correcta.

## ☣️ Disposable Reusable {Closure,Struct,Interface} (🤖🤖⚪)

¿Tienes una [caja de cables de la que no quieres desprenderte](https://blog.jim-nielsen.com/2026/hands-off-my-cables/)? Los LLM tratan de forma parecida a todo tipo de construcciones de código (construct). Les ponen nombre, las documentan y hasta las testean, pero solo las usan una vez.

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

- **🤖🤖⚪**: Puede que el buen código también haga esto cuando tiene sentido en su contexto. Pero hay que usarlo con moderación.
- **☣️**: Es una buena manera de convertir el código en espagueti y hacerlo difícil de entender.

En la misma línea están las clases desechables con dos campos que solo se usan en un sitio, y las interface con una sola función que solo usa un módulo.

P.S. Estoy pensando en actualizar esta lista a medida que inventemos (¿descubramos?) formas de slop más interesantes y extrañas. ¡Así que mándame el slop que encuentres a `slop@bikinibottom.io`!
¡Hay que atraparlos a todos (Gotta catch them all)!

## Mi opinión

Cuando usas IA, en sitios que no esperas acabas dejando pasar cosas sin comprobarlas. No hace falta verificarlo todo. Pero si lo que dejas pasar se acumula, termina convertido en un montón de basura como el de la imagen de arriba.

La IA se usa con muchos fines. A veces para quitarse de encima el legado, a veces para que yo deje de ser el cuello de botella. Pero si avanzas mirando solo el objetivo y nunca vuelves la vista al camino recorrido, ese camino se ensucia enseguida y, al final, alguien tiene que dedicar tiempo a limpiarlo.

Por eso creo que, en lugar de volcarse solo en encontrar y borrar el slop, es mejor revisar los resultados a intervalos cortos y tener claro en qué centrarse ahora, qué hay que hacer ahora y a qué seguir prestando atención.

Lo que trata este artículo es solo una pequeña parte de todo eso. Ya hay muchos artículos y skills sobre cómo frenar el slop, así que vale la pena buscarlos alguna vez.

Por último, siento que últimamente internet ha perdido mucho de su toque humano. Hay demasiadas creaciones y citas hechas con IA. Es momento de pensar qué rumbo tomar en este entorno y qué necesidades tenemos que saber leer.
