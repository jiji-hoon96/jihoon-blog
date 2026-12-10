---
emoji: 🧠
title: "Gestión del estado"
seoTitle: "Gestión del estado en frontend: 7 tipos de estado en React"
date: "2026-05-18"
updatedAt: '2026-12-10'
categories: frontend gestión-del-estado React arquitectura
description: "El estado en frontend en siete tipos: local, global, servidor, formulario, URL, externo y guards. Dónde va cada uno, qué vigilar y cuatro preguntas clave."
keywords: "gestión del estado frontend, gestión del estado React, TanStack Query, estado del servidor vs estado del cliente, estado en la URL, estado de formularios, State Colocation, fuente única de verdad"
locale: es
translationOf: '260518'
sourceHash: 884ee3e85e44c59a6fdf0fe5ca7c6213f376694073bccb7f65cec281fb029b63
---

Este artículo divide el estado del frontend en siete tipos y explica, para cada uno, dónde debe vivir y qué hay que vigilar. No compara qué librería es mejor. Al final lo resume todo en cuatro preguntas que conviene hacerse antes de crear un estado.

Elegí este tema por una razón sencilla. Cada vez que preguntaba a compañeros de frontend y de otros roles «¿qué es lo más complicado del trabajo en frontend?», la respuesta que más escuchaba era «gestionar el flujo del estado».

Hoy la IA escribe código por nosotros, así que pasamos menos tiempo mirando el código línea por línea. Por eso creo que hace más falta un buen ojo para notar cuándo el código generado por la IA deja un estado en el lugar equivocado.

## Qué es el estado

El estado es un valor que afecta a la pantalla y cambia con el tiempo.

Un artículo de [hoseung.me](https://blog.hoseung.me/2021-12-05-state-management) describe el estado como «todos los datos que pueden afectar a la UI». El número de «me gusta», los productos del carrito, si un modal está abierto, los valores de entrada, el usuario con sesión iniciada, la pestaña seleccionada, si algo está cargando: todo eso es estado.

La documentación oficial de React llama al estado [«la memoria de un componente»](https://react.dev/learn/state-a-components-memory). Es decir, un mecanismo que recuerda un valor aunque el componente se vuelva a renderizar y que avisa a React para que vuelva a renderizar cuando el valor cambia. Si el mismo componente aparece diez veces en una página, se crean diez copias separadas de su estado.

Por eso una constante que no cambia no es estado. Un design token que se fija al compilar no es estado, pero el modo oscuro que el usuario activa y desactiva sí lo es.

Tampoco hace falta que el estado viva dentro de un componente. Los valores de las cookies, de localStorage y de la URL también son estado, y los datos que recibiste del servidor y estás guardando también lo son.

## Por qué el estado es complicado

El estado es complicado porque no se puede ver de un vistazo dónde se crean todos esos estados, quién los cambia y cuándo desaparecen.

Piensa en una sola página del servicio en el que trabajas: tiene de decenas a cientos de componentes. Algunos tienen su propio estado, otros comparten estado con sus hermanos y otros lo reciben del padre. Hay estado que debe sobrevivir a una recarga y estado que debe desaparecer al cerrar la pestaña.

Así aparecen cadenas invisibles. Al hacer clic en A se vuelven a pedir los datos de B, eso cierra C, y al cerrarse C se pierde lo que estabas escribiendo en el formulario. Si esta cadena no está escrita en ningún lugar del código, tienes que volver a dibujarla en tu cabeza cada vez que corriges un bug.

Creo que el primer paso para ordenar estas cadenas es saber que el estado tiene tipos.

## Los siete tipos de estado

Lo primero que hay que separar es el estado del servidor y el estado del cliente.

[Kent C. Dodds](https://kentcdodds.com/blog/application-state-management-with-react) divide el estado en lo que guardas para usar rápido la información del servidor (Server Cache) y lo que existe solo en pantalla para que la interfaz funcione (UI State). La [documentación de TanStack Query](https://tanstack.com/query/latest/docs/framework/react/guides/does-this-replace-client-state) también se presenta como una librería de estado del servidor y clasifica a Redux, MobX y Zustand como librerías de estado del cliente.

Los dos se comportan de forma distinta.

El estado del servidor llega de forma asíncrona, otros usuarios pueden cambiarlo y se queda desactualizado con el tiempo. El estado del cliente cambia al instante, lo controlamos nosotros y vuelve a su valor inicial al recargar.

Si manejas los dos con la misma herramienta, acabas escribiendo tú mismo todo el código para cosas como cuándo descartar la caché o cuándo volver a pedir los datos en segundo plano.

Yo los divido aún más, en siete tipos. Estos siete no siguen un único criterio, así que un mismo estado puede caer en dos tipos. Más que una clasificación perfecta, tómalos como preguntas que te haces al decidir cómo manejar un estado.

- **Estado local (Local State)**: estado que solo se usa dentro de un componente o de un árbol pequeño
- **Estado global (Global State)**: estado que comparte toda la app
- **Estado del servidor (Server State)**: estado cuyo original está en el servidor y del que el cliente guarda una copia
- **Estado de formulario (Form State)**: estado que solo existe mientras el usuario escribe
- **Estado en la URL (URL State)**: estado que está en la barra de direcciones, así que se puede compartir y sobrevive a una recarga
- **Estado externo (External State)**: estado que está fuera de React, como cookies, localStorage, sessionStorage e IndexedDB
- **Guard de estado (State Guard)**: no es estado en sí, sino la lógica que mira el estado para bloquear o permitir el acceso

También existen flujos complejos que conviene manejar con una máquina de estados y estado de colaboración en tiempo real, pero este artículo no los trata.

## Estado local

El estado local se usa solo dentro de un componente, y desde fuera nadie necesita ni tiene derecho a conocerlo. Cosas como si un modal está abierto, si un toggle está activado o el término de búsqueda que se está escribiendo.

```tsx
function SearchBox() {
  const [query, setQuery] = useState("");
  return <input value={query} onChange={(e) => setQuery(e.target.value)} />;
}
```

Lo difícil del estado local es decidir en qué componente ponerlo.

Si dos componentes hermanos necesitan ver el mismo valor, subes el estado a su padre común y lo pasas hacia abajo como props. Hasta aquí, todo el mundo lo hace con naturalidad.

Pero cuando más adelante el código cambia y solo un hijo usa ese estado, casi nadie lo vuelve a bajar a ese hijo. Ese es el problema que señala el artículo [State Colocation de Kent C. Dodds](https://kentcdodds.com/blog/state-colocation-will-make-your-react-app-faster).

Entonces el padre acumula estado que no tiene nada que ver con él, y cada vez que ese estado cambia, se vuelven a renderizar todos los hijos que tiene debajo.

**Por eso el estado se coloca lo más cerca posible del código que lo usa.** Si solo un hijo usa un estado, muévelo dentro de ese hijo. El padre se aligera en la misma medida.

## Estado global

El estado global es el que tiene que poder leerse desde cualquier parte de la app. Los datos de sesión, el tema, el idioma y las notificaciones son candidatos.

Crear un estado global equivale a prometer que cualquier parte de la app puede leer este valor con este nombre. El código no muestra qué componentes dependen de ese valor, así que la app gana una conexión invisible más. Por eso, antes de crear un estado global, vuelvo a dudar una vez más de si de verdad toda la app lo necesita.

## Estado del servidor

Lo que hace complicado al estado del servidor es la naturaleza de los datos.

Si metes los datos de la API en `useState` y gestionas tú mismo la carga y los errores con booleanos, acabas escribiendo el mismo código una y otra vez en cada pantalla. Tanner Linsley, creador de TanStack, dice que el estado del cliente es síncrono y predecible. En cambio, el estado del servidor llega de forma asíncrona y lo comparten varios componentes, así que la caché, las nuevas peticiones y los errores deben manejarse con cuidado. Por eso no se manejan los dos con la misma herramienta.

Los datos del servidor que guarda el cliente son una foto tomada en un momento dado. Con el tiempo se alejan del valor real del servidor. Además, las peticiones pueden fallar, así que se añaden estados aparte como esperando, fallido y correcto.

Sobre todo, no hay garantía de que las respuestas vuelvan en el orden en que se enviaron las peticiones. Si escribes «react» rápido en un buscador, salen una tras otra las peticiones de r, re, rea, reac y react. Pero si la respuesta de «react» llega primero y la de «rea» llega después, en pantalla se quedan los resultados de «rea». Para evitarlo, hay que escribir cada vez código que cancele la petición anterior o que numere cada petición.

## Estado de formulario

El estado de formulario cambia muchísimo mientras se escribe y, normalmente, desaparece al enviarlo. No se comparte con ningún otro lugar y, la mayoría de las veces, tampoco hay dónde guardarlo.

El problema es que cambia mucho. Si vuelves a renderizar en cada pulsación, en un formulario grande se nota que la escritura se ralentiza. Además, un formulario no tiene solo valores. La validación, si se ha editado, si se está enviando, los mensajes de error y en qué paso va el usuario conviven dentro de un mismo formulario.

En un formulario de pago dividido en varios pasos, el usuario espera que los pasos completados sigan ahí aunque recargue a mitad. Si lo guardas solo en `useState`, una recarga lo borra todo. Por eso, los valores que solo deben durar dentro de la pestaña van en sessionStorage, y los pasos que hay que compartir van en la URL. Así, el estado de formulario se usa junto con el estado externo o el estado en la URL según cuánto tiempo deba durar.

## Estado en la URL

Imagina que en una página de búsqueda eliges una categoría, un orden y un número de página. Si guardas esos valores en `useState`, aparecen tres problemas.

- Al recargar, los filtros vuelven al principio
- Si envías la dirección a un amigo, ve la página sin filtros
- Al pulsar atrás no vuelves a los filtros anteriores

**Este tipo de valores van en la URL.** La URL se encarga de la recarga, de compartir y del botón atrás sin que tengas que escribir código aparte.

```
/products?category=shoes&sort=price-desc&page=2
```

Esta sola línea de dirección contiene «la página 2 de la categoría de zapatos, ordenada por precio de mayor a menor».

Eso sí, la URL está a la vista de todos. No pongas en ella valores que otros no deban ver, como contraseñas o tokens de autenticación.

Si metes en la URL tal cual un término de búsqueda que cambia con cada pulsación, el historial acumula una entrada por cada carácter. En ese caso, aplícalo cuando el usuario deje de escribir o, en lugar de `push`, que añade una nueva entrada al historial, usa `replace`, que reemplaza la actual.

Los valores de la URL siempre son cadenas. Para guardar números o arrays necesitas código que los convierta en cadenas y luego los devuelva a su forma original, y caracteres como el coreano o `&` deben [reescribirse según unas reglas establecidas](https://developer.mozilla.org/en-US/docs/Web/API/URLSearchParams). Escribir esto a mano cada vez hace que sea fácil introducir bugs.

```tsx
const params = new URLSearchParams(location.search);
const page = Number(params.get("page") ?? "1");
params.set("page", String(page + 1));
navigate(`?${params.toString()}`);

const [page, setPage] = useQueryState("page", parseAsInteger.withDefault(1));
```

Las cuatro líneas de arriba son código escrito a mano, y la última línea usa [nuqs](https://nuqs.dev/). En nuqs, parsers como `parseAsInteger` se encargan de la conversión de cadenas y de los tipos. Funciona en la mayoría de entornos, como Next.js, React Router, TanStack Router y Remix.

Las URL también tienen límite de longitud. Los servidores, los navegadores y los servicios que generan vistas previas para compartir aceptan longitudes distintas, y algunos las cortan antes de lo que esperarías. Por eso, en la URL deja solo los filtros clave que hay que compartir y confía el resto a sessionStorage o al servidor.

## Estado externo

El estado externo es el que está fuera de React, como las cookies, localStorage, sessionStorage e IndexedDB. Aunque React elimine un componente y lo vuelva a renderizar, estos valores se quedan como estaban.

Qué almacenamiento usar depende de cuánto tiempo deba durar el valor, de su tamaño, de si hay que leerlo al instante y de si necesita seguridad.

- **Tokens de autenticación**: [OWASP](https://owasp.org/www-community/HttpOnly) recomienda primero las cookies HttpOnly y Secure, que JavaScript no puede leer. localStorage se puede leer desde JavaScript, así que si entra un script malicioso, se lleva el token tal cual
- **Valores que deben durar y no son sensibles**: van en localStorage
- **Valores que pueden desaparecer al cerrar la pestaña**: van en sessionStorage
- **Caché offline, datos grandes, archivos**: van en IndexedDB

Las cookies, localStorage y sessionStorage solo guardan cadenas. Para guardar un objeto hay que convertirlo con `JSON.stringify` y devolverlo con `JSON.parse`, y en ese proceso hay valores que cambian o se pierden.

```ts
JSON.stringify({ when: new Date() });
// → { "when": "2026-05-19T..." } — Date becomes a string

JSON.stringify({ map: new Map([["a", 1]]) });
// → { "map": {} } — Map is lost entirely

JSON.stringify({ value: undefined });
// → "{}" — the undefined field is omitted
```

`Date` se convierte en cadena, y `Map`, `Set` y `undefined` desaparecen. `BigInt` directamente lanza un error. Por eso, al guardar objetos en un almacenamiento externo hay que saber qué valores se rompen y, si hace falta, añadir una capa de conversión.

El problema mayor es que React no se entera de los cambios del estado externo. Escribir un valor en localStorage no vuelve a renderizar el componente. Normalmente hay tres formas de resolverlo.

- **Hook personalizado**: envolverlo en un hook como `useLocalStorage` para mantenerlo sincronizado con el estado de React. Es ligero, pero casos como varias pestañas o el renderizado en servidor tienes que resolverlos tú
- **`useSyncExternalStore`**: un hook que llegó con React 18 y que, al leer valores de fuera de React, evita que solo una parte de la pantalla muestre un valor antiguo
- **Funciones de la librería**: librerías de estado como Zustand con `persist` y Jotai con `atomWithStorage` ofrecen de serie la integración con el almacenamiento

**Cuando traes estado externo a React, mantener los dos sincronizados pasa a ser responsabilidad nuestra.** Otra pestaña puede cambiar el valor, el servidor puede cambiar una cookie o el usuario puede editar localStorage directamente desde las herramientas de desarrollo. En casos así suelen aparecer bugs graves.

## Guards de estado

Un guard de estado es la lógica que mira el estado para bloquear o permitir una navegación o una acción. El ejemplo más común es el guard de autenticación, que bloquea a los usuarios que no han iniciado sesión.

```tsx
function ProtectedRoute({ children }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) return <Spinner />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
}
```

También hay guards de permisos que solo dejan pasar a ciertos roles, guards de flujo que separan las rutas de entrada y guards de validación que abren el paso siguiente solo cuando se ha completado el anterior.

Los guards tienden a acumularse en un solo lugar. Un único componente acaba conteniendo «si no ha iniciado sesión, a la página de login; si no tiene permiso, al 403; si el carrito está vacío, a la página de productos; si el usuario está suspendido, a una página de aviso». Cuando crece así, cuesta encontrar qué condición te bloqueó.

**Por eso cada guard comprueba una sola cosa, y varios guards se combinan envolviéndolos.** Se escribe así.

```tsx
<AuthGuard>
  <RoleGuard role="admin">
    <FlowGuard require={["cartHasItems"]}>
      <CheckoutPage />
    </FlowGuard>
  </RoleGuard>
</AuthGuard>
```

Así, para añadir un guard nuevo no hace falta modificar los existentes.

Al escribir un guard hay que pensar más en adónde enviar al usuario después de bloquearlo que en el bloqueo en sí. Si solo bloqueas y no hay adónde enviarlo, el usuario ve una pantalla en blanco o una carga que nunca termina.

El bug más común es que la pantalla protegida se vea un instante antes de que termine la comprobación. Comprobar la sesión casi siempre exige preguntar al servidor, lo que lleva tiempo, y mientras tanto `isAuthenticated` es `false` por un momento. Si no manejas aparte el caso de carga, en ese hueco se ve la pantalla protegida o un usuario con sesión iniciada acaba enviado por error a la página de login.

```tsx
// Ignores loading and handles only missing data => incorrect
if (!user) return <Navigate to="/login" />;

// Treat loading as a first-class state (early return) => correct
if (isLoading) return <Spinner />;
if (!user) return <Navigate to="/login" replace />;
return children;
```

En los guards de permisos se suelen usar dos enfoques.

- **RBAC**: concede permisos por rol. Es simple, pero cuanto más finos haces los roles, más crece su número
- **ABAC**: decide los permisos combinando atributos, como «si es el autor, del mismo equipo o admin». Es flexible para expresar reglas, pero difícil de construir y de modificar

Recomiendo comprobar los permisos en el router antes de entrar en una pantalla, como en la [guía de RBAC de TanStack Router](https://tanstack.com/router/v1/docs/framework/react/how-to/setup-rbac). Si en lugar de dispersar las comprobaciones de permisos por todo el código las guardas como datos, una lista de roles y permisos, cuando cambie la política solo tendrás que modificar los datos.

## Para terminar

La gestión del estado es difícil porque a menudo olvidamos que el estado tiene tipos y que cada tipo necesita herramientas distintas y una forma distinta de pensar.

Mantén el estado local cerca de donde se usa, y duda una vez más de si el estado global de verdad tiene que ser global. Trata el estado del servidor como una copia de los datos del servidor, y pon los formularios en el lugar que corresponda a cuánto tiempo deben durar. Pon en la URL los valores que hay que compartir, y recuerda que mantener sincronizado el almacenamiento externo es responsabilidad nuestra. Divide los guards en piezas pequeñas y combínalos.

Resumido en cuatro preguntas, queda así.

- ¿Dónde está el original de estos datos?
- ¿Se puede calcular este valor, o de verdad hay que guardarlo?
- Entre las combinaciones de estos estados, ¿hay alguna que no debería poder darse?
- ¿De verdad este estado debe estar en este lugar?

Es fácil pedirle a la IA «créame un `useState` más aquí». Pero qué añade esa línea a las cadenas invisibles de la app solo lo sabe quien lee el código. La próxima vez que vayas a escribir un `useState`, espero que te detengas un momento y te preguntes: «¿Qué tipo de estado es este?».

:::ref
- [docs] [React, Choosing the State Structure](https://react.dev/learn/choosing-the-state-structure)
- [docs] [React, You Probably Don't Need Derived State](https://legacy.reactjs.org/blog/2018/06/07/you-probably-dont-need-derived-state.html)
- [docs] [XState](https://xstate.js.org/)
:::
