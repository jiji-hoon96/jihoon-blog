---
emoji: 🧩
title: "Abstracción"
seoTitle: "Abstracción en frontend: principios de buen diseño"
date: "2026-02-01"
updatedAt: "2026-12-10"
categories: frontend diseño abstracción
description: "Abstraer es reducir el contexto que debe conocer quien lee el código. Niveles de abstracción, nombres claros, componentes ensamblables y cuándo separar."
keywords: "abstracción en frontend, abstracción de componentes React, abstracción en Clean Code, nivel de abstracción, Level of Abstraction, cómo escribir buen código, nombres que revelan la intención, Composed Method, ley de las abstracciones con fugas, diseño de componentes, diseño de hooks personalizados, arquitectura frontend, Kent Beck, Robert C. Martin"
locale: es
translationOf: '260201'
sourceHash: 3e94e6d197909e73c10664e002f6ca04e38805fcf423454921870a0db57c5558
---

Este artículo explica qué es la abstracción en programación y cómo reconocer una buena. Mi conclusión es esta. Abstraer es reducir el contexto que tiene que conocer quien lee el código. Si separas algo y el contexto no se reduce, todavía no es momento de separarlo.

Trabajando en frontend me he preguntado incontables veces "¿hasta dónde debería separar esta lógica?" y "¿en qué unidades debería dividir este componente?". Al principio pensaba que abstraer era sacar las partes comunes. Convertía el código repetido en funciones y unía los componentes parecidos en uno. Pero después de ver varias veces cómo ese código se volvía con el tiempo un monstruo que nadie se atrevía a tocar, empecé a repensar la abstracción.

## Lo abstracto y la abstracción

Las dos palabras se parecen, pero una es un estado y la otra una acción.

Lo abstracto (Abstract) es el estado en que faltan los detalles concretos y solo queda lo esencial. En TypeScript, una clase o un método marcado con `abstract` es así. La implementación todavía no está; solo está definida la forma.

La abstracción (Abstraction) es el proceso de dejar solo lo esencial de algo complejo y quitar el resto. Es lo que haces al diseñar código. Escondes la implementación compleja y dejas solo la interfaz que necesita quien lo usa.

En el día a día, "abstracto" suele significar "vago". La abstracción en programación es lo contrario. Consiste en conservar la información que ese contexto necesita y olvidar la que no, para definir con precisión qué se hace en cada nivel.

## Por qué necesitamos la abstracción

Necesitamos la abstracción para construir cosas más complejas. Cuando hay demasiados elementos que manejar, una persona no puede recordarlos ni manejarlos todos. Por eso agrupamos los elementos en un solo concepto simple.

React es un ejemplo. Para dibujar un componente, dentro de React se crea un Virtual DOM, se compara con el resultado anterior y se modifica el DOM real. Pero quien escribe como abajo puede construir una pantalla sin conocer ese proceso.

```tsx
<UserProfile name="jihoon" />
```

Con los bundlers pasa lo mismo. Antes tocar la configuración de Webpack a mano era lo normal, pero ahora Next.js o Vite la esconden. El tiempo que queda libre se puede dedicar a la lógica de negocio y a la experiencia de usuario. Por eso creo que la abstracción es un concepto especialmente importante para quien hace frontend.

Esconder lo complejo para que cada uno se concentre solo en su área; gracias a eso se puede construir software grande sin que una sola persona lo entienda todo. Entonces, ¿cuanta más abstracción, mejor? Veamos primero qué debería buscar la abstracción.

## Reducir el contexto

Muchos desarrolladores entienden la abstracción como "sacar las partes comunes". No es incorrecto, pero es solo una manera de abstraer.

**Para mí, el propósito de la abstracción es reducir en la medida justa el contexto que tiene que conocer quien lee el código.** Veamos un ejemplo.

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

Lo que este código quiere hacer cabe en una frase: "sumar los pedidos completados". Sin embargo, quien lo lee tiene que tener en la cabeza a la vez el inicio y el fin del bucle, el elemento sacado por índice, la rama condicional y cómo se va acumulando una variable externa.

```typescript
const total = orders
  .filter((order) => order.status === "completed")
  .reduce((sum, order) => sum + order.amount, 0);
```

Con `filter` y `reduce`, solo hay que seguir dos cosas: "elegir solo los pedidos completados" y "sumar los importes". El índice y la variable acumuladora desaparecen del código.

Se puede dar un paso más.

```typescript
const total = sumCompletedOrders(orders);
```

Ahora quien lee ni siquiera necesita saber que se recorre un arreglo. Cómo se calcula queda escondido y solo queda qué se calcula.

El código React que escribes a diario también es una pila de capas de este tipo de abstracción.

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

Si el código interno de `emotion`, `date-fns` y `react` estuviera todo desplegado en este archivo, sería difícil distinguir qué es lógica de negocio y qué es librería. Como cada librería esconde su propio contexto, quien lee este componente solo tiene que ver "mostrar la fecha de hoy".

## Niveles de abstracción

El código con un nivel de abstracción (Level of Abstraction) bajo se parece a los pasos que sigue la computadora. Analiza strings directamente, recorre arreglos por índice y modifica el DOM directamente. Se ve tal cual cómo funciona.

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

El código con un nivel de abstracción alto se escribe en el lenguaje del negocio. Cosas como `processPayment(order)` o `sendNotification(user, message)`. Qué hace queda a la vista, y cómo lo hace queda escondido.

En Clean Code, Robert C. Martin resumió esto en el principio de "un nivel de abstracción por función". Si dentro de una función se mezclan niveles altos y bajos, quien lee tiene que decidir en cada línea si es el flujo principal o un detalle de implementación. La función de abajo es así.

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

Vas siguiendo el flujo de registro de usuarios y de repente bajas a buffers de hash, SQL y plantillas de correo, y luego vuelves a subir a `sendWelcomeEmail`. Cuanto sube y baja el nivel, tanto sube y baja la cabeza de quien lee.

Si la reescribes con niveles coherentes, queda así.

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

Ahora todas las líneas hablan desde la misma altura. Cada función se encarga del algoritmo de hash o de cómo se envía el correo, y quien lee esta función solo tiene que seguir el flujo de registro. Lo que Kent Beck llamó Composed Method en Smalltalk Best Practice Patterns es la misma idea.

**Una función debe hablar en un solo nivel de abstracción.** Con solo cumplir esto, el código se vuelve notablemente más fácil de leer.

## Extraer lo común y ensamblar piezas

Se suele decir "extrae lo común de las cosas concretas para crear una abstracción". No es un método equivocado, pero si dependes solo de él, es fácil acabar con un diseño encerrado en los requisitos de hoy.

Tomemos como ejemplo las notificaciones toast. La primera petición es "cuando termine de guardar, muestra abajo un mensaje breve". Si extraes lo común de la petición actual, queda así.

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

Resuelve todo lo que se pide ahora.

Pero unos días después alguien de producto dice "pon un icono a la izquierda según sea éxito o advertencia". Aparecen `hasIcon` e `iconName`. Pronto llega "también necesitamos un toast con barra de progreso de subida". Aparece otro más, `progress`.

Repite esto unas cuantas veces y `Toast` se convierte en un componente con más de diez props, en el que hasta hay que memorizar que esta combinación funciona y aquella no. Esas reglas casi nunca quedan ni en un comentario. Como partió de su forma actual, "un toast es así", se derrumbó con cada cambio.

Por eso prefiero la dirección contraria. En lugar de extraer lo común, pienso primero en piezas pequeñas y las ensamblo para construir algo concreto.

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

Quedaron separadas la parte que casi no cambia, "un toast es una caja poco profunda que contiene algo", y la que cambia a menudo, "qué va dentro". Ahora puedes añadir piezas nuevas o combinar las existentes de otra forma sin tocar el interior de `Toast`. Tampoco hace falta memorizar qué combinaciones de props funcionan. Pones lo que quieras poner.

Alguien con experiencia podría decir: ¿por qué no diseñar desde el principio con inversión de control (IoC)? Tiene razón. Pero ese tipo de decisión solo sale si tienes intuición sobre qué partes cambian a menudo. Si todavía te falta esa intuición, partir de "¿de qué piezas está hecha esta funcionalidad y cómo las ensamblo?" hace mucho más fácil lograr un diseño fácil de cambiar.

Entonces, ¿con qué criterio se dividen las piezas y cómo deberían verse desde fuera?

## Tres condiciones de una buena abstracción

### Nombres y tipos

Un módulo bien abstraído debería dejarte saber qué hace sin abrir su código fuente. En Implementation Patterns, Kent Beck lo llamó "nombre que revela la intención (Intention-Revealing Name)". Las herramientas que puedes usar aquí son los nombres y los tipos.

```typescript
// 도대체 뭘 하는 건지 알 수 없는 함수
function calculate(price: number, rate: number): number;

// 이름과 타입만으로 동작을 유추할 수 있는 함수
function calculateDiscountedPrice(originalPrice: number, discountRate: number): number;
```

Con solo ver el nombre `calculateDiscountedPrice`, sabes que recibe el precio original y la tasa de descuento y devuelve el precio con descuento. No necesitas saber cómo calcula por dentro. Con `calculate` no sabes qué calcula, así que al final tienes que abrir el código para usarla. Se pierde el sentido de haber abstraído.

El verbo que eliges para un nombre también muestra el nivel de abstracción de la función. Pero el verbo solo no fija el nivel; también hay que mirar el sustantivo que lo acompaña.

- **Nivel bajo**: verbos como `parse`, `encode`, `decode`, `serialize` y `convert`, que transforman datos directamente o manejan estructuras de datos
- **Nivel medio**: verbos como `get`, `save`, `load` y `validate`, que son operaciones técnicas pero dejan ver algo de intención
- **Nivel alto**: verbos como `register`, `refund`, `confirm` y `cancel`, que son palabras del negocio y no dejan ver los pasos de dentro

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

Martin también dijo que se use una palabra por concepto. Si mezclas `fetch`, `retrieve` y `get` para la misma operación, quien lee duda si son tres operaciones distintas.

Con los nombres de componentes pasa igual. `Button` es una pieza de UI de nivel bajo que se usa en todas partes, y `SubmitOrderButton` es un nombre de nivel alto que deja ver la intención de negocio de enviar un pedido.

Jeff Atwood, de [Coding Horror](https://blog.codinghorror.com/), señaló una vez el sufijo `Manager` como un problema. Con `UrlManager` no sabes si guarda URLs, si las comprueba o si las crea. Es mejor mostrar el papel, como `UrlBuilder`, `UrlValidator` o `UrlPool`. Un nombre vago puede ser señal de que lo que hace el módulo también es vago.

### Libertad de entrada

Al diseñar un módulo, tienes que decidir hasta dónde abrir su funcionalidad hacia fuera. Esta decisión cambia mucho la experiencia de quien lo usa.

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

El primer botón solo recibe `children`. No puedes pasarle `onClick` ni `disabled`, pero quien lo usa no tiene nada que pensar.

El segundo botón recibe todos los atributos del elemento `button`. Es libre, pero quien lo usa tiene que pensar cuál de las decenas de props usar. Yo describo esta situación como "el componente le impone decisiones al desarrollador".

No hay una respuesta correcta; se decide según quién lo usa y para qué. Para el botón base de un design system, conviene limitar las props y mantener la coherencia; para un componente utilitario de uso general, conviene abrirlo más. Abrir demasiado a quien no necesita conocer los detalles solo aumenta la confusión, y cerrar demasiado a quien tiene que usarlo en muchas situaciones le cierra usos.

### Unidad de abstracción

Decidir cuánto agrupar en un módulo también da que pensar. Un error común en frontend es sacar demasiados hooks personalizados.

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

Si sacas a un hook una lógica que solo usa un componente, quien lee tiene que ir y venir entre dos archivos para juntar el contexto. Una abstracción pensada para reducir el contexto acabó aumentándolo.

Al revés, meter demasiado en un solo hook también es un problema.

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

Hooks así son difíciles de probar, y cambiar una cosa puede afectar a partes que no tienen nada que ver.

Hay un solo criterio para encontrar la unidad adecuada. ¿Esta separación reduce de verdad el contexto de quien lee? Si al separar el contexto quedó disperso y es más difícil de entender, todavía no es momento de esa abstracción.

## Abstracción prematura

Entonces, ¿cuándo hay que abstraer? **Mi premisa básica es no apresurarse a abstraer.**

Sin una señal clara, dejar el código como está es mejor que abstraerlo mal y deshacerlo después. Una abstracción equivocada suele nacer así.

1. Ves un patrón parecido en el código A y el código B.
2. Piensas "¡es el principio DRY, tengo que sacarlo a una función común!" y lo abstraes.
3. El código C también usa la misma función, y añades un parámetro más para un comportamiento algo distinto.
4. Al usarla también en D y E, las condiciones y los parámetros no paran de crecer.
5. Ahora esta función se usa en todas partes, pero se ha vuelto un código que nadie se atreve a tocar.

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

Si se llegó a esto, lo más rápido es volver atrás. Vuelve a desplegar el código abstraído en cada lugar de uso y borra en cada uno el código que no necesita. Si con todo limpio aparece algo común de verdad, abstráelo de nuevo entonces.

Estas son las señales que me dicen que es momento de abstraer.

- **Cuando se rompe la coherencia**: la misma lógica está dispersa, en línea en unos sitios y como función en otros
- **Cuando se filtra la estructura interna**: quien llama maneja uno por uno detalles de implementación que desde fuera no hace falta conocer
- **Cuando un módulo no puede esconder sus propios pasos**: el módulo no logra esconder sus pasos internos, así que quien lo usa tiene que seguirlos tal cual

Estas señales son fáciles de notar. Lo difícil es no ignorarlas. Cuando te persigue un plazo, todo se vuelve "por ahora funciona, ya lo ordenaremos después", y ese después casi nunca llega.

Dentro del equipo, el criterio también tiene que ser el mismo. Si el mismo tipo de lógica está en línea en un sitio, como función en otro y como hook personalizado en otro, quien lo lee por primera vez duda si esa diferencia es intencional. Se abstraiga o no, el criterio debe ser coherente.

También vale la pena recordar "la ley de las abstracciones con fugas (The Law of Leaky Abstractions)" que Joel Spolsky formuló en 2002. Es la ley según la cual una abstracción intenta esconder una implementación compleja, pero esos detalles acaban filtrándose. Lo hiciste para que no hiciera falta saberlo, pero llega un momento en que en realidad hay que saberlo para usarlo bien.

TCP hace que una red inestable parezca una conexión estable, pero si se corta el cable, esa promesa se rompe. React te deja escribir de forma declarativa las actualizaciones de pantalla, pero para optimizar los re-renders al final tienes que saber cómo funciona por dentro. No existe la abstracción perfecta, así que al abstraer hay que pensar también si quien la usa podrá reaccionar cuando la abstracción se rompa. La abstracción te ahorra tiempo de trabajo, pero no te ahorra tiempo de aprendizaje.

## Interiorizarlo

Una vez hablé de abstracción con un compañero y me quedó grabado algo que dijo. Notar las señales de abstracción y dividir en el momento justo y al nivel justo es, al final, cuestión de intuición.

Los principios de arriba sin duda importan. Pero si, mientras escribes código, recuerdas cada principio uno por uno y te preguntas "¿lo separo o no?", lo que pasa es que se corta el flujo. Es como perder el momento en un combate por pensar en el ángulo del codo mientras lanzas un jab.

Cuando vas escribiendo código, hay momentos en que surge un rechazo. Sensaciones como "esta lógica no debería estar aquí" o "este componente parece saber demasiado". Esa sensación es la señal de abstracción, y notarla y reaccionar a ella con naturalidad es interiorizarlo.

Esta intuición no aparece de la noche a la mañana. Sale de aprender muchos patrones, leer mucho código ajeno y equivocarte tú mismo. Si más adelante un compañero te pregunta "¿por qué separaste esto?" y puedes responder con naturalidad "lo separé por tal motivo", es que lo has interiorizado.

## Para terminar

En programación, abstraer es esconder lo complejo para que parezca simple y dejar que quien lee el código se concentre solo en el contexto que necesita. Esto es, una vez más, lo que conviene recordar para una buena abstracción.

- No abstraigas con prisa; separa cuando veas una señal clara.
- Una función habla en un solo nivel de abstracción.
- Muestra el comportamiento con nombres y tipos para que se pueda usar sin abrir el código.
- Ajusta la libertad de entrada al propósito del módulo y a quien lo usa.
- En lugar de añadir encima de una abstracción equivocada, deshazla y empieza de nuevo.
- Interioriza muchos patrones para que todo esto salga sin pensarlo.

El nivel de abstracción adecuado cambia según la situación del negocio, la composición del equipo y el carácter del proyecto. Pero que el propósito de la abstracción es hacer código fácil de entender para las personas no cambia.

Ojalá te preguntes en tu propio código: "¿esta abstracción de verdad está reduciendo el contexto?". Con esa sola pregunta, tu forma de mirar el código puede cambiar un poco.

:::ref
- [article] [Evan Moon, 추상, 그리고 추상화](https://evan-moon.github.io/2023/01/15/what-is-abstract/)
- [docs] [React, Reusing Logic with Custom Hooks](https://react.dev/learn/reusing-logic-with-custom-hooks)
:::
