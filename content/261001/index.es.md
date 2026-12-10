---
emoji: 🧱
title: 'Las layers de una app React'
seoTitle: 'Capas en React: hooks, domain objects y patrón Strategy'
date: '2026-10-01'
updatedAt: '2026-12-10'
categories: frontend React arquitectura
description: 'Siguiendo a Juntao Qiu, dividí una pantalla de pago React en un hook, un domain object, un Strategy y una función fetch, y probé su repositorio de ejemplo.'
keywords: 'separar layers en React, arquitectura React, extraer custom hook, domain object, patrón Strategy en React, Presentation Domain Data layering, refactorización React'
locale: es
translationOf: '261001'
sourceHash: f77f140726bfd34fc7eeb3724295879a4dba0c83973d1189014cde6d1ee48357
---

Este artículo es el registro de cómo dividí en varias piezas una pantalla de pago en la que un solo component hace el fetch, los cálculos y el dibujo de la pantalla. El orden es un hook, un component que solo dibuja, un domain object, un Strategy y una función fetch. En cada paso, la incomodidad que aparece en ese paso se convierte en el motivo para pasar al siguiente.

Para empezar por la conclusión: vale la pena seguir este orden, pero no hace falta llegar hasta el final. Mira a qué paso pertenece la incomodidad que tienes ahora y detente ahí. Además, si copias el código de ejemplo tal cual, aparecen problemas en el lugar donde se crea el objeto Strategy y en el fetch dentro del effect.

La base es [Modularizing React Applications with Established UI Patterns](https://martinfowler.com/articles/modularizing-react-apps.html), que Juntao Qiu, de Thoughtworks, escribió en martinfowler.com. Conté el original con mis propias palabras, y todas las figuras del artículo vienen de ese original. A eso le añadí lo que encontré al ejecutar de verdad el [repositorio de ejemplo](https://github.com/abruzzi/payment-round-up-refactoring) del autor.

## React es una view library

El punto de partida del autor es que una app React también es una app JavaScript normal. React es solo una library para dibujar la pantalla, y dónde poner los cálculos o las reglas de negocio nunca fue asunto suyo.

Entonces podemos usar tal cual el enfoque que se usa desde la época de los programas de escritorio. Se trata de dividir el código en tres capas: pantalla (presentation), reglas de negocio (domain) y acceso a datos (data).

Si no se divide, en un mismo archivo una línea que pide el estado del pedido va seguida de una línea que recorta los espacios de un texto, y luego de una línea que navega a otra pantalla. Quien lee tiene que saltar entre tareas de niveles completamente distintos.

Hay dos razones para dividir. La pantalla cambia más a menudo que las reglas de negocio. Y si separas las dos, solo tienes que pensar en una cosa a la vez. Martin Fowler, en [PresentationDomainDataLayering](https://martinfowler.com/bliki/PresentationDomainDataLayering.html), también señala esta segunda razón como la mayor ventaja.

## Cinco etapas de una app que crece

Antes de entrar en la refactorización, el autor muestra con cinco figuras cómo cambia la estructura a medida que la app crece. Lo que lleva a la siguiente etapa es la incomodidad que surge en la etapa actual.

Los colores son los mismos en las cinco figuras. Verde claro es un component con state, verde oscuro es un component que solo dibuja, morado es un hook, azul es un domain object y naranja es una conexión con el exterior, como la red.

Al principio, un solo component hace la petición de red, el state, el cálculo y el dibujo. En una app pequeña esto basta. Cuando el código crece y empieza a costar tiempo leer qué está pasando, se pasa a la siguiente etapa.

![Una estructura en la que un solo component hace la petición de red, el state, el cálculo y el dibujo](1.png?w=720)

Cuando la pantalla crece, se dividen los components siguiendo la forma de la pantalla. Se separan components que solo dibujan, pero la petición de red y la conversión de datos siguen en el component de arriba.

![Los components que solo dibujan se separaron, pero la petición de red y el cálculo quedan en el component de arriba](2.png?w=720)

Después se saca el state a un custom hook. Entonces dentro del hook quedan cálculos que no tienen nada que ver con el state.

![La petición de red y el cálculo pasaron a un hook, pero están mezclados dentro de él](3.png?w=720)

Si sacas esos cálculos a un objeto que no tiene nada que ver con React, aparece el domain object. Aquí van la conversión de formatos de datos, las comprobaciones de null y los valores por defecto.

![En el hook solo queda el state; el cálculo va a un objeto Domain y la petición de red a un Fetcher](4.png?w=720)

Por último, si agrupas aparte los objetos a los que no les importa ni la pantalla ni de dónde vienen los datos, obtienes una model layer.

![La franja central es la model layer, con components y hooks encima y conexiones externas como el Fetcher debajo](5.png?w=720)

Recorramos estas cinco etapas con código real. El ejemplo que eligió el autor es la pantalla de pago de un pedido en línea.

## Partir de una pantalla de pago

Los medios de pago llegan del servidor y cambian según el país. Si el servidor devuelve al menos uno, se añade el pago en efectivo al final y se deja seleccionado por defecto; si no devuelve ninguno, no se muestra nada.

![Una pantalla con radios de apple, google y pago en efectivo bajo el detalle del pedido, con el pago en efectivo seleccionado](6.png?w=600)

El código inicial tiene la forma que se ve a menudo en los tutoriales. Hace el fetch dentro de `useEffect`, convierte la respuesta para la pantalla, añade el pago en efectivo y dibuja una lista de radios. Abajo va una versión que acorté.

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

Con este tamaño no hay problema. Pero para cambiar este component hay que entender cuatro cosas a la vez: cómo se envía la petición, cómo se convierten los datos del servidor para la pantalla, cómo se dibuja un medio de pago y cómo se dibuja toda la zona de pago. Cuando el código crece, quien lee tiene que ir y venir entre esas cuatro cosas todo el tiempo.

## Hooks y pure components

Lo primero que se saca es el state y el fetch. Cuando el código que no tiene que ver con dibujar la pantalla ocupa más de la mitad del component, se pasa a un hook. `usePaymentMethods` se encarga del fetch y la conversión, y el component solo recibe el array que le da el hook y lo dibuja.

Lo segundo es el JSX que dibuja la lista. Cuando ves un bloque que se puede dibujar solo con props, sepáralo en un component. `PaymentMethods` es un pure component que solo recibe un array de medios de pago y lo dibuja, así que es fácil de probar y de reutilizar.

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

El autor llama a ambos cambios [Extract Function](https://refactoring.com/catalog/extractFunction.html), es decir, la refactorización que divide una función en dos. Es porque en React un component también es una función. No se introdujo ningún concepto nuevo.

Pero todavía quedan dos sitios. Dentro de la pantalla está la decisión "si es efectivo, seleccionarlo por defecto", y dentro del hook está el código que convierte la respuesta para la pantalla. Las reglas de negocio se han filtrado a la pantalla y al hook.

## Reglas reunidas en un domain object

Tercero: cuando las decisiones sobre los mismos datos están repartidas entre la pantalla y el hook, se reúnen en una sola class `PaymentMethod`. Como vimos en el artículo de este blog sobre el [modelo de dominio](/260418), las reglas se ponen junto a los datos.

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

Ahora el radio de la pantalla solo le pregunta al objeto con `defaultChecked={method.isDefaultMethod}`. El pago en efectivo también es una instancia de la misma class, así que la pantalla no necesita distinguir entre lo que dio el servidor y lo que añadió la app.

![Payment llama a usePaymentMethods, el hook crea PaymentMethod y PaymentMethods solo dibuja](7.png?w=720)

El autor dice que así las pruebas se vuelven más fáciles. Cuánto más fáciles se ve antes con código. Abajo hay una prueba que escribí yo, y no necesita React, ni renderizar la pantalla, ni simular fetch.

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

Para comprobar la misma regla con el código inicial había que renderizar el component, interceptar fetch y esperar a que aparecieran los radios. Al sacar la regla a un objeto, basta con una llamada a una función para comprobarla.

La estructura de archivos en este punto es esta. Cuando llega un requisito nuevo, ya está decidido dónde va el código.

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

## La función de donación y useRoundUp

Para ver si esta estructura aguanta de verdad, el autor añade una función más: redondear hacia arriba el importe del pedido y permitir donar la diferencia. En un pedido de 19,80 dólares pregunta por una donación de 0,20 dólares y, si el usuario acepta, el botón muestra 20 dólares.

![Una pantalla de pago con una casilla de donación de 0,2 dólares añadida bajo los medios de pago](8.png?w=600)

A propósito, el autor mete al principio el estado de aceptación y el cálculo dentro del component de pago. El component vuelve a pesar. El orden para ordenarlo es el mismo que antes: el state y el cálculo van al hook `useRoundUp`, la construcción del texto va a una función helper y la casilla va al component `DonationCheckbox`.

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

`toPrecision(10)` es el código que elimina el error de los cálculos con decimales. Si calculas `20 - 19.8` sin más, sale `0.1999999999999993` en vez de 0.2.

El autor ve un hook así como una state machine detrás de la pantalla. Cuando llega un clic desde la pantalla, crea un state nuevo, y el state nuevo hace que la pantalla se vuelva a dibujar. La postura del autor es que, aunque se use en un solo sitio, vale la pena extraerlo porque permite que el component se concentre en dibujar.

Cuando termina la limpieza, el component de pago llama a dos hooks y coloca dos components hijos y un botón. Se añadió una función, pero lo que hace el component de pago sigue igual.

![Bajo Payment están los dos hooks useRoundUp y usePaymentMethods, y los dos components PaymentMethods y DonationCheckbox](9.png?w=720)

## Reglas por país y shotgun surgery

El siguiente requisito es usar una unidad de redondeo distinta según el país. Japón redondea a 100 yenes y Dinamarca a 10 coronas. El autor muestra primero, a propósito, el camino que parece fácil: recibir el código de país como prop y meter condiciones por todas partes.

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

La misma decisión `countryCode === "JP"` acabó en tres sitios: el hook, el helper y el botón. Si se añade Dinamarca, hay que volver a cambiar los tres. Este estado, en el que un solo cambio obliga a modificar varios archivos a la vez, se llama shotgun surgery.

![Barras de color que representan reglas por país repartidas por varios components, hooks y domain objects](10.png?w=720)

A diferencia de las etapas anteriores, aquí el problema no se ve solo mirando el código. Tres condiciones no son difíciles de leer. El problema aparece cuando cuentas cuántos sitios hay que cambiar para añadir un país más.

## Diferencias por país reunidas en un Strategy

El autor convierte en objeto la propia diferencia entre países. Primero crea una interface y una class por país, y cambia las condiciones por classes. Son [Extract Class](https://refactoring.com/catalog/extractClass.html) y [Replace Conditional with Polymorphism](https://refactoring.com/catalog/replaceConditionalWithPolymorphism.html) del catálogo de refactorizaciones.

```ts
interface PaymentStrategy {
  getRoundUpAmount(amount: number): number;
  getTip(amount: number): number;
}

class PaymentStrategyAU implements PaymentStrategy { /* 1달러 단위 */ }
class PaymentStrategyJP implements PaymentStrategy { /* 100엔 단위 */ }
```

Una vez hechas, resultó que lo único que cambia por país es el símbolo de moneda y el cálculo del redondeo. Así que el autor junta las classes en una con [Inline Class](https://refactoring.com/catalog/inlineClass.html) y recibe solo las partes distintas por el constructor. En JavaScript las funciones se pueden pasar como valores, así que basta con recibir el cálculo del redondeo como función. Abajo va una versión que acorté del resultado.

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

Ahora el hook y los components no saben nada de países. Reciben este único objeto y solo usan `strategy.getRoundUpAmount(amount)` y `strategy.currencySign`. Para añadir un país basta con crear un objeto más, y no hay que tocar ningún archivo.

![El component solo mira a PaymentStrategy, y las tres implementaciones por país se reúnen detrás](11.png?w=720)

Crear una interface y luego volver a juntarla puede parecer un rodeo inútil. Yo creo que esta es la parte del original de la que más se aprende. Al crear una class por país se vio qué era común y qué cambiaba, y cuando quedó claro que la diferencia se reducía a una función, se quitaron las classes. Decidir cuándo quitar un patrón es más difícil que introducirlo.

## Sacar fetch del hook

Por último, el fetch y la conversión dentro de `usePaymentMethods` se sacan a una función normal. Un hook solo se puede usar en React, y crece rápido en cuanto le añades manejo de errores o reintentos. Una función normal se puede usar en cualquier sitio.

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

Así, si cambia la estructura de la respuesta del servidor, solo hay que corregir esta función. El autor escribe que esta función funciona como una Anti-Corruption Layer o un Gateway, pero yo creo que [Gateway](https://martinfowler.com/articles/gateway-pattern.html), que envuelve en un solo sitio el acceso a un sistema externo, es el nombre que mejor encaja en este ejemplo. La respuesta del servidor es solo `{ name }`, así que casi no hay nada que traducir del significado de otro modelo.

La estructura final es esta: el dibujo en los components, el state en los hooks, las reglas en los domain objects y las peticiones de red en funciones.

![La estructura final, con Payment y sus components hijos, los dos hooks, PaymentStrategy y PaymentMethod, y el Fetcher, cada uno en su casilla](12.png?w=720)

El autor menciona cinco ventajas de dividir así: es fácil encontrar dónde está un problema, el código es fácil de reutilizar y combinar, es fácil de leer, añadir funciones no sacude el conjunto y se puede cambiar solo la view layer. Sobre lo último, el propio autor añade que es algo muy raro en la mayoría de los proyectos.

## Lo que se ve al ejecutar el ejemplo

Si descargas el repositorio de ejemplo del autor y ejecutas la comprobación de tipos y las pruebas, todo pasa. Pero al mirar la estructura, hay tres cosas que conviene saber antes de copiarlo tal cual. Dos ya están en el código del repositorio y una aparece al ampliar la estructura.

### Un Strategy nuevo en cada render

El component de pago recibe el Strategy como prop y, si no se le pasa, crea uno por defecto con `new`. Y `useRoundUp` mete el cálculo en `useMemo` para que solo se repita cuando cambie ese Strategy.

```tsx
export const Payment = ({
  amount,
  strategy = new PaymentStrategy("$", roundUpToNearestInteger),
}: { amount: number; strategy?: PaymentStrategy }) => {
  const { total, tip } = useRoundUp(amount, strategy); // 안에서 [agreeToDonate, amount, strategy]
  // ...
};
```

El problema es que en JavaScript los valores por defecto [se crean de nuevo cada vez que se llama a la función](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/Default_parameters). Cada vez que se vuelve a dibujar la pantalla se crea un Strategy nuevo, así que `useMemo` cree que cambió y recalcula cada vez. Si se pasa la misma instancia, calcula una sola vez. El `App.tsx` del repositorio no pasa ningún Strategy, así que la app sigue de verdad este camino.

El cálculo de este ejemplo son unas pocas sumas, así que no se vuelve lento. El problema es que ni el artículo ni el repositorio deciden quién crea el Strategy ni dónde se pasa. Yo crearía las instancias como constantes al principio del archivo y las sacaría por código de país para pasarlas.

```ts
const strategies = {
  AU: new CountryPayment("$", (n) => Math.floor(n + 1)),
  JP: new CountryPayment("¥", (n) => Math.floor(n / 100 + 1) * 100),
} as const;

<Payment amount={amount} strategy={strategies[countryCode]} />
```

### Un fetch sin dependency array

El `useEffect` del artículo original tiene `[]`, pero el `usePaymentMethods` del repositorio no tiene dependency array. Un effect sin array se vuelve a ejecutar en cada render.

Por eso el fetch no se detiene. Cuando llega la respuesta cambia el state, como cambió el state se vuelve a dibujar la pantalla, y como se volvió a dibujar el effect hace otro fetch. `convertPaymentMethods` devuelve un array nuevo cada vez, así que React considera que el state cambió.

Si sustituyes fetch por uno falso que responde al instante y cuentas las llamadas, se ejecuta más de cien veces en poco tiempo. Con `[]` es una vez. Las pruebas del repositorio solo miran si el texto aparece en pantalla, así que no detectan esta repetición. Quien copió a mano el código del artículo original está bien; solo te afecta si tomas el código del repositorio tal cual.

### El race al recibir el código de país como prop

El fetch effect del original tampoco tiene código de limpieza. Ahora solo hace fetch una vez al principio, así que no pasa nada. Pero en el momento en que recibes como prop el `countryCode=AU` de la URL, aparece un problema.

Cada vez que cambia el país sale una petición nueva, y una respuesta tardía del país anterior puede sobrescribir la del país nuevo. La documentación oficial de React, en [Synchronizing with Effects](https://react.dev/learn/synchronizing-with-effects), dice que en estos casos se descarte la respuesta anterior con una bandera `ignore`. Cuando yo traslade esta estructura, la escribiría así desde el principio.

```ts
useEffect(() => {
  let ignore = false;
  fetchPaymentMethods(countryCode).then((methods) => {
    if (!ignore) setPaymentMethods(methods);
  });
  return () => { ignore = true; };
}, [countryCode]);
```

El cálculo de redondeo del original, `Math.floor(amount + 1)`, suma uno más cuando el importe ya es un número entero, así que 20 dólares pasan a 21; si lo llevas a un servicio real, primero hay que decidir si eso es intencionado.

## Cuándo usar esta estructura

El propio autor dice que dividir así no es una regla fija. Los components pequeños y bien cohesionados se entienden mejor en un solo archivo. En una app de Todo o una app con un solo formulario está bien meterlo todo en components, y aclara que hizo el ejemplo complejo a propósito para mostrar muchos patrones.

Fowler, en el mismo texto, también dice que esta división se use solo en unidades pequeñas. Cuando la app crece, las carpetas de primer nivel se dividen por área de negocio y, dentro de cada una, se separan las capas. Si llevas las carpetas `components/`, `hooks/` y `models/` que vimos antes tal cual a la estructura de primer nivel de una app grande, acabas con la forma que Fowler dijo que había que evitar.

Dan Abramov recorrió un camino parecido. En 2015 [escribió que había que separar](https://medium.com/@dan_abramov/smart-and-dumb-components-7ca2f9a7c7d0) los components con state de los components que solo dibujan, y en 2019 añadió al principio del artículo una frase diciendo que ya no lo recomienda. Los Hooks hacen el mismo trabajo sin forzar la separación.

La extracción de hooks del original también se acerca a este enfoque. No hay un component con state aparte; `Payment`, que llama a los hooks, cumple también ese papel.

Sobre fetch, la documentación oficial de React va un paso más allá. [You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect) dice que sacar fetch a un custom hook facilita migrarlo después, pero recomienda antes que nada las funciones de obtención de datos del framework o herramientas como TanStack Query. Si sacas fetch a una función normal como hace el original, puedes pasar esa función tal cual a TanStack Query, y la library se encarga del race y de las llamadas repetidas que vimos. Cómo agrupar claves y funciones lo traté aparte en [queryKey](/260104).

En resumen, el orden del original, hook, pure component, domain object, Strategy y función fetch, vale la pena seguirlo tal cual, porque en cada paso la incomodidad de ese paso se convierte en el motivo del siguiente. Pero no hace falta llegar hasta el final. Si hay mucho código que no tiene que ver con la pantalla, llega hasta los hooks; si la misma decisión está repartida, hasta los domain objects; si un cambio te obliga a tocar varios archivos, hasta Strategy.

Y si usas Strategy, decide primero dónde se crean las instancias, y si pones fetch en un effect, escribe antes el código de limpieza y el dependency array. Estas dos cosas que el original omite son las primeras que se rompen al llevarlo a la práctica. Te propongo que mires un momento qué etapa de incomodidad está viviendo tu código ahora.

:::ref
- [docs] [Microsoft Azure Architecture Center, Anti-corruption Layer pattern](https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer)
- [article] [Juntao Qiu, Headless Component](https://martinfowler.com/articles/headless-component.html)
- [article] [Juntao Qiu, Data Fetching Patterns in Single-Page Applications](https://martinfowler.com/articles/data-fetch-spa.html)
:::
