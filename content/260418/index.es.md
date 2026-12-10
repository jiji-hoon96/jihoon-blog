---
emoji: 🧩
title: "Modelo de dominio"
seoTitle: "Guía de diseño del modelo de dominio en frontend con DDD"
date: "2026-04-18"
updatedAt: "2026-12-10"
categories: frontend arquitectura DDD
description: "Dónde poner reglas de negocio como el cálculo de impuestos en el frontend: funciones puras, modelo anémico, mappers, ViewModel, clases y cuándo parar."
keywords: "modelo de dominio en frontend, diseño guiado por el dominio, DDD en frontend, Frontend DDD, separación de lógica de dominio, Anemic Domain Model, modelo de dominio anémico, Clean Architecture en frontend, Martin Fowler, patrones de diseño en React, arquitectura frontend, separación del ViewModel, Bounded Context"
locale: es
translationOf: '260418'
sourceHash: 62fb5844055f27f452fe9ba9c401e64993d057b0e7e705437f00b75b1c84c146
---

Cuando reglas como el cálculo de impuestos o la comprobación del estado de una declaración están repartidas entre componentes, hooks y utils, cada vez que cambia una regla toca ir buscando por varios archivos para corregirla. Este artículo trata de dónde poner esas reglas en el código frontend.

Mi respuesta es esta. Saca las reglas de los componentes y ponlas junto a los tipos como funciones puras que no tienen nada que ver con React. Convierte las respuestas de la API a tipos del frontend en un solo lugar, y deja aparte las conversiones que sirven para mostrar datos en pantalla. También veremos dónde detener esta separación.

Todos los ejemplos usan el cálculo del impuesto sobre la renta global de Corea. Es un dominio que me interesa.

## La lógica de dominio en el frontend

Primero, pongámonos de acuerdo en un término. En este artículo, un **modelo de dominio** es el código que reúne un concepto de negocio y las reglas de ese concepto. Es distinto de un modelo de datos, como el tipo de una respuesta de API, que solo define la forma en que viajan los datos. Las diferencias entre cuatro términos de dominio las expliqué aparte en [Términos de dominio](/260413).

Hay quien dice que las reglas de negocio son responsabilidad del backend. Es cierto. La fuente de verdad final de las reglas debe estar en el backend.

[Khalil Stemmler](https://khalilstemmler.com/about/), que escribe sobre diseño de software, también dijo al principio que la lógica de negocio no pertenece al frontend. Más tarde cambió de postura: casi todo lo que hacemos en el diseño del backend se puede y se debe hacer también en el frontend.

Yo también estoy de acuerdo con su nueva postura. Porque hay lógica de dominio que solo debe existir en el frontend.

Piensa en una pantalla que muestra al instante la devolución estimada mientras el usuario escribe sus ingresos. Si este cálculo solo existe en el backend, cada dígito que se cambie obliga a llamar a la API.

La pantalla espera hasta que llega la respuesta, y con un usuario que escribe rápido las peticiones se multiplican sin necesidad. Aunque uses debounce, es difícil decir que una pantalla que cambia con cientos de milisegundos de retraso "lo muestra al instante". **Por eso, un cálculo cuyo resultado debe verse de inmediato lo tiene que hacer el propio frontend.**

### Cálculo de impuestos mezclado en un componente

Abajo hay una pantalla que muestra el impuesto estimado al introducir los ingresos. Las reglas fiscales y el código de pantalla están mezclados en un solo componente.

```tsx
function TaxPreviewPage() {
  const [총수입, set총수입] = useState(0);
  const [경비율, set경비율] = useState(0.641); 
  const [인적공제대상인원, set인적공제대상인원] = useState(1); 

  const 종합소득금액 = 총수입 - 총수입 * 경비율;

  const 소득공제합계 = 인적공제대상인원 * 1_500_000;
  const 과세표준 = Math.max(0, 종합소득금액 - 소득공제합계);

  let calculatedTax = 0;
  if (과세표준 <= 14_000_000) {
    calculatedTax = 과세표준 * 0.06;
  } else if (과세표준 <= 50_000_000) {
    calculatedTax = 과세표준 * 0.15 - 1_260_000;
  } else if (과세표준 <= 88_000_000) {
    calculatedTax = 과세표준 * 0.24 - 5_760_000;
  } else if (과세표준 <= 150_000_000) {
    calculatedTax = 과세표준 * 0.35 - 15_440_000;
  } else {
    calculatedTax = 과세표준 * 0.38 - 19_940_000;
  }

  const 기납부세액 = 총수입 * 0.033;
  const refundOrPayment = 기납부세액 - calculatedTax;

  return <div>...</div>;
}
```

"Deducción personal de 1,5 millones de wones por persona", "tramos del tipo progresivo" y "retención del 3,3 %" son reglas que fija la ley fiscal, pero están tal cual dentro de un componente de React. La ley fiscal cambia cada año. Si reglas así están repartidas entre muchos componentes, con cada reforma toca ir buscando los sitios que corregir.

Con el tiempo cuesta distinguir dónde termina el código de pantalla y dónde empiezan las reglas fiscales. Los condicionales y los hooks personalizados se enredan entre sí.

### Separar en funciones puras

La solución es sacar las reglas fiscales a funciones puras que no saben nada de React. Alex Bespoyasov describe el dominio como la parte que no cambia aunque pases de React a Angular. El cálculo de impuestos es justo ese tipo de parte.

Primero, reúne en un archivo los tipos y constantes que se usan para el impuesto.

```typescript
export interface Income {
  grossAmount: number;
  expenseRate: number;
}

export interface Deductions {
  personalCount: number;
  pensionPaid: number;
  additionalDeductions: number;
}

const PERSONAL_DEDUCTION_PER_PERSON = 1_500_000;
const WITHHOLDING_RATE = 0.033;
const TAX_BRACKETS = [
  { limit: 14_000_000, rate: 0.06, progressiveDeduction: 0 },
  /** ...구간들... **/
] as const;
```

Luego lleva el proceso de calcular ingresos, deducciones, base imponible, impuesto y devolución a una función llamada `computeFullTax`. Cada paso se divide a su vez en funciones puras pequeñas. Si infieres el tipo del resultado con `ReturnType<typeof computeFullTax>`, no hace falta declararlo aparte.

El componente solo llama a esta función.

```tsx
import { computeFullTax } from "../domain/tax";

function TaxPreviewPage() {
  const [income, setIncome] = useState<Income>({
    grossAmount: 0,
    expenseRate: 0.641,
  });
  const [deductions, setDeductions] = useState<Deductions>({
    personalCount: 1,
    pensionPaid: 0,
    additionalDeductions: 0,
  });

  const result = computeFullTax(income, deductions);

  return (
    <div>
      <IncomeForm value={income} onChange={setIncome} />
      <DeductionForm value={deductions} onChange={setDeductions} />
      <TaxResultSummary result={result} />
    </div>
  );
}
```

Dividido así, si cambia un tipo impositivo solo hay que corregir `domain/tax.ts`. El componente solo se ocupa de cómo mostrar el resultado. Aunque más adelante pases a un framework que no sea React, puedes llevarte `domain/tax.ts` tal cual. Lo junté todo en una función porque es un ejemplo, pero en un proyecto real es mejor dividir aún más el cálculo de ingresos, deducciones e impuesto según su propósito.

Las pruebas también se simplifican. Una función pura no necesita ni `render` ni `screen.getByText`: le pasas una entrada, compruebas el resultado y listo. Casos como "tipo del 6 % hasta 14 millones de wones" o "si la base imponible es 0, el impuesto también es 0" se pueden escribir cada uno en un `it` de una línea. En un servicio fiscal esto importa especialmente, porque si el cálculo está mal, el dinero del usuario está mal.

## Modelo de dominio anémico

Al separar reglas es fácil cometer el error de mover solo los tipos y dejar las reglas dispersas como estaban. Martin Fowler llama a este estado **modelo de dominio anémico (Anemic Domain Model)**. Los tipos están bien definidos en el lenguaje del dominio, pero las reglas que los manejan están fuera, aquí y allá.

La lógica de dominio no es solo cálculo. Decisiones como "¿se puede modificar esta declaración ahora?" o "¿se puede presentar?" también son lógica de dominio. Tomemos como ejemplo el tipo de una declaración de impuestos. El tipo en sí está limpio.

```typescript
// types/filing.ts
export interface TaxFiling {
  id: string;
  status: "draft" | "submitted" | "reviewing" | "completed" | "amended";
  taxYear: number;
  filingType: "regular" | "late" | "amendment";
  determinedTax: number;
}
```

Pero las decisiones sobre este tipo están repartidas en otros archivos.

```typescript
// utils/filingHelpers.ts
export function canAmendFiling(filing: TaxFiling) {
  return filing.status === "completed" && filing.filingType !== "amendment";
}

// components/FilingDetail.tsx
function FilingDetail({ filing }: { filing: TaxFiling }) {
  // 같은 도메인 규칙을 컴포넌트 안에 다시 작성한다
  const canEdit = filing.status === "draft" || filing.status === "reviewing";
  // ...
}

// hooks/useSubmitFiling.ts
export function handleSubmitFiling(filing: TaxFiling) {
  if (filing.status !== "draft") return;
  // ...
}
```

La misma regla está en tres sitios, utils, un componente y un hook, y en cada uno con una forma distinta. Si cambia la condición para poder modificar, hay que buscar y corregir los tres, y si se te escapa uno, solo esa pantalla toma la decisión equivocada. Fowler criticó que este código parece orientado a objetos pero en realidad no se diferencia del código procedimental.

**La solución es la misma que en la sección anterior: poner las reglas junto al tipo.** Si reúnes en un archivo el tipo de la declaración y sus reglas de decisión, queda así.

```typescript
export interface TaxFiling {
  id: string;
  status: FilingStatus;
  taxYear: number;
  filingType: FilingType;
  determinedTax: number;
}

export type FilingStatus =
  | "draft"
  | "submitted"
  | "reviewing"
  | "completed"
  | "amended";

export type FilingType = "regular" | "late" | "amendment";

// 도메인 규칙은 도메인 옆에 둔다
export function canEdit(filing: TaxFiling): boolean {
  return filing.status === "draft";
}

export function canSubmit(filing: TaxFiling): boolean {
  return filing.status === "draft" && filing.determinedTax >= 0;
}

export function canAmend(filing: TaxFiling): boolean {
  return filing.status === "completed" && filing.filingType !== "amendment";
}
```

Ahora las reglas de la declaración están en un solo archivo, `domain/filing.ts`. Desde cualquier componente basta con llamar a `canAmend(filing)`, y si cambia una regla solo hay que corregir este archivo. Si pones solo los tipos en la carpeta de dominio y dejas las reglas en utils, puede parecer ordenado, pero sigue siendo anémico.

## Capa de conversión de respuestas de la API

La estructura de una respuesta de la API del backend suele diferir de la forma que el frontend quiere usar. Más aún en un servicio fiscal que se integra con Hometax, el portal de la Agencia Tributaria de Corea. Los datos de Hometax tienen muchas abreviaturas y códigos, así que es probable que no lleguen con una forma cómoda para el frontend.

Por eso, en vez de pasar la respuesta de la API tal cual hasta los componentes, la convertimos una vez a un tipo del frontend y usamos ese. La función que hace esta conversión se llama mapper. Basta con una función pura.

```typescript
import type { Income } from "../domain/tax";

interface HometaxIncomeResponse {
  총수입금액: number;
  경비율: number;
  소득유형코드: string;
  // ... 나머지 약어 필드들
}

export function toIncome(response: HometaxIncomeResponse): Income {
  return {
    grossAmount: response.총수입금액,
    expenseRate: response.경비율,
  };
}
```

Si Hometax cambia el nombre de un campo, solo hay que corregir ese mapper. Para un campo como el código de tipo de ingreso, cuyos códigos hay que traducir a valores con significado, basta con una pequeña tabla dentro del mapper.

## Funciones de utilidad y lógica de dominio

Al separar reglas, a menudo surge la pregunta "¿esto no es simplemente una función de utilidad?". Mira las dos funciones de abajo.

```typescript
function formatCurrency(amount: number): string {
  return `${amount.toLocaleString()}원`;
}

function calculateTax(taxableBase: number): number {
  const bracket = TAX_BRACKETS.find((bracket) => taxableBase <= bracket.limit);
  return Math.floor(taxableBase * bracket.rate - bracket.progressiveDeduction);
}
```

`formatCurrency` pone comas en un número y le añade "wones". Es lógica de presentación sobre cómo mostrar algo al usuario. `calculateTax` contiene una regla de la ley fiscal, el tipo progresivo. Es lógica de dominio que debe cumplirse igual aunque no haya pantalla.

**El criterio que uso en el trabajo es: "Si esta lógica desapareciera, ¿se rompería el negocio o solo la pantalla?".** Si se rompe el negocio, es lógica de dominio; si solo se rompe la pantalla, es lógica de presentación. La mayoría de los casos se resuelven con esta pregunta.

| Criterio                              | Lógica de dominio                                     | Lógica de utilidad/presentación      |
| ------------------------------------- | ----------------------------------------------------- | ------------------------------------ |
| ¿Qué se rompe sin ella?               | Error en el cálculo del impuesto                      | La pantalla (UI) se ve mal           |
| ¿Y si cambia el framework?            | Se mantiene                                           | Puede cambiar                        |
| ¿Está en las especificaciones?        | "Base imponible × tipo − deducción progresiva"        | "Los importes con separador de miles"|
| ¿Existe la misma lógica en el backend?| Existe o debería existir                              | No (asunto solo del frontend)        |

Lo más confuso es la lógica de presentación que parece lógica de dominio. Las dos funciones de abajo reciben un `FilingStatus`, así que las puse en `domain/filing.ts`.

```typescript
// domain/filing.ts
function getStatusBadgeColor(status: FilingStatus): string {
  const colors: Record<FilingStatus, string> = {
    draft: "gray",
    submitted: "blue",
    reviewing: "yellow",
    completed: "green",
    amended: "purple",
  };
  return colors[status];
}

function getStatusDisplayText(status: FilingStatus): string {
  const labels: Record<FilingStatus, string> = {
    draft: "작성 중",
    submitted: "제출 완료",
    reviewing: "검토 중",
    completed: "신고 완료",
    amended: "경정청구",
  };
  return labels[status];
}
```

Pero que cambie el color de una insignia no rompe el negocio. Las dos funciones solo reciben un concepto del dominio; lo que hacen es presentación en pantalla. Si sigues metiendo funciones así en `domain/filing.ts`, ese archivo crece cada vez más y las reglas de verdad se mezclan con el código de presentación.

## Separar el modelo de dominio y el ViewModel

Por eso el código de presentación va a otro archivo dentro de la misma carpeta. Yo le pongo a este archivo el nombre `.viewModel.ts`, porque el nombre deja claro que es el lugar donde los datos del dominio se adaptan a la pantalla. Cumple el mismo papel que el ViewModel del patrón MVVM.

```
domains/
└── filing/
    ├── filing.ts              # 순수 도메인 모델 + 도메인 로직
    ├── filing.viewModel.ts    # ViewModel (표현 변환 계층)
    ├── filing.test.ts         # 도메인 로직 테스트
    └── filingMapper.ts        # API ↔ 도메인 변환
```

Las funciones `getStatusBadgeColor` y `getStatusDisplayText` que vimos antes se mueven a `filing.viewModel.ts`. Funciones como `getFilingTypeLabel(type: FilingType): string`, que convierte el tipo de declaración en una etiqueta en coreano, también se reúnen aquí. `filing.ts` se encarga solo de las reglas de negocio, y `filing.viewModel.ts` solo de la presentación en pantalla.

**Los imports van en una sola dirección.** `filing.viewModel.ts` usa `filing.ts`, pero `filing.ts` no importa `filing.viewModel.ts`. Así, cambiar la presentación en pantalla no afecta a las reglas de negocio.

Los dos archivos están en la misma carpeta porque cambian juntos. Si `FilingStatus` recibe un valor nuevo como `'rejected'`, hay que corregir tanto `filing.ts` como `filing.viewModel.ts`. Si están en la misma carpeta, el alcance del cambio se ve de un vistazo.

## Dónde dividir los tipos

Dónde dividir los tipos importa tanto como dónde poner las reglas. Los datos que maneja el frontend vienen, a grandes rasgos, de cuatro sitios.

- **Datos del servidor**: lo que se recibe en una respuesta de la API
- **Datos derivados**: lo que se calcula a partir de los datos del servidor
- **Estado de la UI**: lo que sirve para controlar la pantalla, las acciones del usuario
- **Entrada del usuario**: lo que se está escribiendo en un formulario

Si mezclas estos cuatro en un solo tipo, el modelo de dominio queda a merced de las necesidades de la pantalla.

```typescript
// 안티패턴: 모든 것이 섞인 타입
interface TaxFiling {
  // 서버 데이터 (도메인)
  id: string;
  status: FilingStatus;
  determinedTax: number;

  // 파생 데이터 (도메인)
  refundAmount: number;
  canAmend: boolean;

  // UI 상태 (표현)
  isExpanded: boolean;
  activeStep: number;

  // 임시 상태
  editingDeductions: Deduction[];
}
```

Con este tipo, basta con que cambie el paso del formulario (`activeStep`) para que cambie el objeto de la declaración. Y eso aunque pasar de paso en el formulario no sea algo que le haya ocurrido a la declaración.

Por eso dividimos los tipos. El tipo de la declaración contiene solo conceptos de negocio como `id`, `status` y `determinedTax`; el control de pantalla (`isExpanded`, `activeStep`) va en `FilingFormViewState`, y los valores que se están escribiendo en `DeductionEditForm`.

Divididos así, a cada tipo le queda una sola razón para cambiar. El tipo de la declaración se toca solo cuando cambia la ley fiscal, el estado de pantalla solo cuando cambia el diseño de la pantalla y el estado del formulario solo cuando cambia la forma de introducir datos.

## Datos y reglas que cambian juntos

La pregunta que uso al dividir archivos es "Cuando cambia A, ¿tiene que cambiar B sí o sí?". Si es así, van en el mismo archivo; si no, se separan. Es un principio tomado del concepto de DDD llamado Aggregate, y en el frontend basta con quedarse con este principio.

En un servicio fiscal, los ingresos (`Income`) y el coeficiente de gastos (`ExpenseRate`) siempre cambian juntos. Si cambia el tipo de ingreso, cambia el coeficiente de gastos, y también el cálculo de la renta global. Por eso ambos van, junto con los tramos impositivos (`TaxBracket`), en `domain/tax.ts`.

En cambio, las reglas de estado de la declaración (`TaxFiling`) cambian por separado del cálculo del impuesto. Aunque cambie cuándo se puede modificar una declaración, el cálculo del tipo impositivo sigue igual. Por eso se separan en `domain/filing.ts`.

## Class y estilo funcional

Hasta ahora lo hemos escrito con `interface` y funciones puras. ¿No se vería mejor que datos y reglas van juntos si lo escribiéramos con una clase, que los ata en un solo objeto? Es un buen argumento.

```typescript
class TaxFilingModel {
  constructor(
    public readonly id: string,
    public readonly status: FilingStatus,
    public readonly taxYear: number,
    public readonly filingType: FilingType,
    public readonly determinedTax: number,
  ) {}

  canEdit(): boolean {
    return this.status === "draft";
  }

  canAmend(): boolean {
    return this.status === "completed" && this.filingType !== "amendment";
  }

  canSubmit(): boolean {
    return this.status === "draft" && this.determinedTax >= 0;
  }
}

const filing = new TaxFilingModel(
  "F-001",
  "completed",
  2025,
  "regular",
  547200,
);

filing.canAmend();
```

Con una clase, el sujeto está claro. `filing.canAmend()` se lee directamente como "¿se puede rectificar la declaración?". Es como cuando `jihoon.eat('감자탕')` se lee directamente como "Jihoon come gamjatang".

En estilo funcional queda así.

```typescript
canAmend(filing);
eat("jihoon", "감자탕");
```

En estilo funcional, los datos están fuera de la función y entran como argumento. Por eso, para saber que `canAmend` es una función sobre declaraciones, tienes que abrir el archivo o mirar el tipo. Si en un archivo se mezclan `canAmend(filing)`, `canEdit(filing)` y `calculateTax(taxableBase)`, cuesta ver de un vistazo qué función pertenece a qué dominio.

## Fricción al usar clases

Entonces, ¿hay que usar clases? Creo que depende de la situación. Pero en un entorno de React y TypeScript hay dos motivos por los que las clases se vuelven incómodas.

### Serialización

Una instancia de clase pierde sus métodos cuando la conviertes a JSON y de vuelta. Meter una instancia de clase en `useState` no es un problema en sí. Aunque actualices el estado, `filing` sigue siendo un `TaxFilingModel`.

```typescript
const [filing, setFiling] = useState(
  new TaxFilingModel("F-001", "draft", 2025, "regular", 0),
);
```

El problema aparece cuando el estado se guarda como JSON y se restaura, como con las funciones de persistencia de Redux o Zustand. El valor restaurado es un objeto normal sin métodos, así que un `filing.canAmend()` llamado sin pensar lanza un error en tiempo de ejecución. Al pasar props de un React Server Component a un Client Component también solo se pueden pasar valores serializables, así que las instancias de clase directamente no se pueden pasar.

### Inmutabilidad

React decide si el estado cambió según si cambió la referencia. Si un método de clase modifica el interior directamente, como `this.items.push(...)`, la referencia sigue igual y la pantalla no se vuelve a renderizar.

Por eso hay que escribir `addDeduction(item)` para que devuelva una instancia nueva cada vez, como `return new DeductionList([...this.items, item])`. Entonces desaparece la ventaja que justificaba usar una clase, "el objeto cambia su propio estado", y el código apenas se diferencia del escrito en estilo funcional.

## Cómo aumentar la cohesión en estilo funcional

Incluso en estilo funcional se puede reducir el problema de que el sujeto se difumine, como en `eat('jihoon', '감자탕')`. Hay tres métodos que he probado y me han funcionado bien.

### Espacios de nombres de módulo

Haz que un archivo sea un dominio y ponle un nombre al importarlo. Puedes usar tal cual el `domain/filing.ts` que creamos antes.

```typescript
import * as FilingModel from "../domain/filing";

FilingModel.canEdit(filing);
FilingModel.canAmend(filing);
FilingModel.canSubmit(filing);
```

No llega a `filing.canAmend()`, pero `FilingModel.canAmend(filing)` muestra directamente en el código que esta función trata de declaraciones.

### El sujeto como primer argumento

Pon siempre como primer argumento de la función el sujeto de la acción. Si alineas las firmas como `canAmend(filing)` y `calculateTotalIncome(income)`, `canAmend(filing)` se lee como "preguntar canAmend sobre filing".

### Funciones Factory

Cuando quieras escribir `filing.canAmend()` como con una clase, crea una función que devuelva un objeto con los datos y las funciones juntos.

```typescript
export function createFilingModel(data: TaxFiling) {
  return {
    ...data,
    canEdit: () => data.status === "draft",
    canSubmit: () => data.status === "draft" && data.determinedTax >= 0,
    canAmend: () =>
      data.status === "completed" && data.filingType !== "amendment",
  } as const;
}

const filing = createFilingModel(rawFiling);
filing.canAmend();
filing.canEdit();
```

Así se lee como una clase y a la vez usas un objeto normal. Eso sí, como contiene funciones, este objeto tampoco se puede guardar como JSON. Crear las funciones de nuevo cada vez tiene un coste, pero con el volumen de datos que maneja el frontend casi nunca es un problema.

## Cuándo dejar de separar

Si lees Clean Architecture, encontrarás una estructura dividida en tres o cuatro capas. Pero si aplicas esa estructura a todos los proyectos, la estructura acaba siendo más grande que el problema.

Hay tres cosas que mantengo como mínimo.

- **Tipos de dominio**: sepáralos de los tipos de respuesta de la API. Define en un archivo propio los conceptos que usa el frontend
- **Reglas de negocio**: sácalas de los componentes. No hace falta que estén en una carpeta `domain/`, pero conviértelas en funciones puras que no tengan nada que ver con React
- **Conversión de respuestas**: hazla en un solo lugar. Sea una función mapper o un esquema de Zod, que solo haya que corregir ese sitio

Cuando el proyecto crece, puedes plantearte dos cosas más.

- **Bounded Context**: dividir un dominio grande como el fiscal en carpetas por subdominio. Con solo mirar la ruta del import se ve a qué dominio pertenece el código. El [capítulo de frontend de Toss](https://frontend-fundamentals.com/) también recomienda poner en la misma carpeta los archivos que cambian juntos
- **Capa de Use Case**: cuando se complica un flujo que encadena varias reglas, como "consultar ingresos, aplicar el coeficiente de gastos, calcular deducciones, calcular el impuesto, fijar la devolución", añade una capa que agrupe ese flujo en una sola función

```
src/
├── domains/
│   ├── tax/
│   │   ├── tax.ts                  # 세액 계산 도메인 (세율, 공제, 계산 파이프라인)
│   │   ├── tax.viewModel.ts        # 세액 표현 (금액 포맷, 구간 라벨)
│   │   ├── tax.test.ts             # 세액 계산 테스트
│   │   └── incomeMapper.ts         # 홈택스 API ↔ 도메인 변환
│   ├── filing/
│   │   ├── filing.ts               # 신고 상태 도메인 (상태 전이, 권한)
│   │   ├── filing.viewModel.ts     # 신고 표현 (상태 배지, 라벨)
│   │   ├── filing.test.ts
│   │   └── filingMapper.ts
│   └── deduction/
│       ├── deduction.ts            # 공제 항목 도메인 (자격 조건, 한도)
│       └── deduction.viewModel.ts
├── hooks/                           # React 의존 로직
├── components/                      # UI 컴포넌트
└── api/                             # API 호출
```

Dentro del dominio fiscal, el cálculo del impuesto (tax), la gestión de declaraciones (filing) y las partidas deducibles (deduction) tienen cada uno su carpeta. Aunque cambien los tipos impositivos, las reglas de estado de la declaración siguen igual, y aunque aumenten las partidas deducibles, el flujo de presentación de la declaración sigue igual.

## Conclusión

El frontend también tiene su propia lógica de dominio. Esas reglas no van en los componentes sino en funciones puras junto a los tipos. Las respuestas de la API se convierten a tipos del frontend en un solo lugar, el mapper; la presentación en pantalla se separa en un archivo ViewModel, y lo que cambia junto se mantiene junto.

Eso sí, no todos los proyectos necesitan todas las capas. Si metes cuatro capas y el patrón Factory en una app CRUD sencilla, sale más cara la salsa que los caracoles. Si usar clases o estilo funcional también depende de la complejidad del proyecto y de la situación del equipo.

Te animo a hacerte una vez, en tu propio proyecto, esta pregunta: "¿Cuál es aquí el dominio, y dónde debería estar este código?".

:::ref
- [article] [Eric Evans, Domain-Driven Design (Book)](https://www.amazon.com/Domain-Driven-Design-Tackling-Complexity-Software/dp/0321125215)
- [article] [Robert C. Martin, Clean Architecture](https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html)
- [article] [Khalil Stemmler, Does DDD Belong on the Frontend?](https://khalilstemmler.com/articles/typescript-domain-driven-design/ddd-frontend/)
- [article] [Alex Bespoyasov, Clean Architecture on Frontend](https://bespoyasov.me/blog/clean-architecture-on-frontend/)
- [article] [토스, E2E 자동화 여정](https://toss.tech/article/income-qa-e2e-automation)
:::
