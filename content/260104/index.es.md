---
emoji: 🔑
title: "queryKey"
seoTitle: "queryKey en TanStack Query: guía de query key factory"
date: "2026-01-04"
updatedAt: "2026-12-10"
categories: frontend React TanStack-Query queryKey
description: "queryKey en TanStack Query: nombre de la caché y lista de dependencias. Por qué su gestión pasó de arreglos en línea a queryOptions y cuándo usar cada una."
keywords: "queryKey, fábrica de claves de consulta, queryKey de TanStack Query, reglas para escribir queryKey, queryOptions, setQueryData, claves de consulta de TkDodo, query-key-factory, React Query v5, invalidación de consultas"
locale: es
translationOf: '260104'
sourceHash: 1d747813023ed1e115ee0bb61dbbebb9b095d2f7d151e46c5714e2718ac6e460
---

Cuando usas TanStack Query un tiempo, acabas dudando dónde y cómo poner las queryKey. ¿Las escribes como arreglos directamente dentro del componente, las reúnes en constantes o en una query key factory, o las mueves a `queryOptions` de v5? Este artículo primero mira qué hace una queryKey y luego sigue, en orden, los problemas que fueron cambiando la forma de gestionarlas.

Para adelantar la conclusión: cada enfoque surgió para resolver un problema que creó el anterior. Así que, en lugar de elegir el más nuevo, basta con mirar qué problema tiene tu código ahora y elegir según eso.

Yo también rehíce varias veces mi forma de gestionar las queryKey. Al principio escribía arreglos como `['user', userId]` directamente dentro de los componentes. Como escribía la misma clave en varios sitios cada vez que invalidaba, empezaron a aparecer errores de tipeo, así que pasé a un objeto de constantes como `QUERY_KEYS`. Después leí el artículo de TkDodo y pasé a una query key factory, luego a la librería `@lukemorales/query-key-factory`, y cuando salió v5 cambié otra vez a `queryOptions`.

## Antes de queryKey

Antes de librerías como TanStack Query, obteníamos datos combinando `useState`, `useEffect` y `fetch`.

```tsx
function UserProfile({ userId }: { userId: string }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    fetch(`/api/users/${userId}`)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) setUser(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  // ...
}
```

Este código no tiene caché. Por eso, si en una página hay dos componentes que miran el mismo `userId`, la misma petición sale dos veces. Si vas a otra página y vuelves, se vuelve a pedir todo desde cero. Como tampoco sabes cuándo se obtuvieron los datos, es difícil construir algo como "mostrar primero lo que ya tienes y volver a pedirlo por detrás".

Lo siguiente que más se usó fue la combinación de Redux y redux-thunk. Si guardabas los datos en el store, otros componentes podían usar los mismos datos. A cambio, para obtener un solo dato tenías que escribir a mano cada vez los tipos de acción, el reducer y los estados de carga, éxito y error. Yo empecé a trabajar en esa época, y siempre me preguntaba por qué hacían falta varios archivos para obtener un solo dato.

Los dos enfoques chocaban con el mismo problema. Para no repetir la misma petición, tienes que poder reconocer qué petición es. SWR y TanStack Query le ponen un identificador a cada petición y, si los identificadores coinciden, comparten la caché. Ese identificador es la queryKey.

## El papel de queryKey

La documentación oficial de TanStack Query describe queryKey así.

::::quote
:::translation
En esencia, TanStack Query gestiona el almacenamiento en caché de las consultas a partir de sus claves. En el nivel superior, las claves de consulta deben ser un arreglo... Siempre que la clave de consulta se pueda serializar y sea **exclusiva de los datos de la consulta**, puede utilizarse.
:::

:::original
At its core, TanStack Query manages query caching for you based on query keys. Query keys have to be an Array at the top level... As long as the query key is serializable, and **unique to the query's data**, you can use it.
:::
::::

Quiere decir que la misma clave significa los mismos datos, y que datos distintos deben tener claves distintas. La caché funciona con esta única regla.

La queryKey también cumple el papel del arreglo de dependencias de `useEffect`. Igual que un effect se vuelve a ejecutar cuando cambian sus dependencias, TanStack Query obtiene datos nuevos cuando cambia la queryKey.

```tsx
const { data } = useQuery({
  queryKey: ['user', userId],
  queryFn: () => fetchUser(userId),
});
```

Si `userId` cambia de `'A'` a `'B'`, la clave cambia. Esa clave no está en la caché, así que se piden datos nuevos. No hace falta escribir tú mismo el código de "userId cambió, así que hay que volver a pedir".

Aunque en cada render se crea un arreglo nuevo, se reconoce como la misma clave. Es porque TanStack Query compara los arreglos por el texto en que los convierte. Cómo funciona esa comparación lo expliqué aparte en [cómo se comparan las queryKey](/251230).

## Reglas para escribir queryKey

Si sabes que la queryKey es a la vez el nombre de la caché y un arreglo de dependencias, las reglas salen solas. La documentación oficial recomienda tres.

### Forma de arreglo

Si pasas un string, se convierte en arreglo internamente, así que funciona. Aun así, es más coherente escribir un arreglo desde el principio.

```tsx
// 비권장
useQuery({ queryKey: 'todos', queryFn });

// 권장
useQuery({ queryKey: ['todos'], queryFn });
```

### Variables que usa queryFn

```tsx
// 잘못된 예: userId가 쿼리키에 없다
useQuery({
  queryKey: ['user'],
  queryFn: () => fetchUser(userId),
});

// 올바른 예
useQuery({
  queryKey: ['user', userId],
  queryFn: () => fetchUser(userId),
});
```

Es igual que el arreglo de dependencias de `useEffect`. Toda variable que uses dentro de la función va en la clave. Si te olvidas de una, aparece un bug en el que, aunque el usuario cambie, se siguen viendo los datos del usuario anterior, y ese tipo de bug es difícil de encontrar.

### De lo amplio a lo específico

```tsx
// 좋다
['todos', 'list', { filter: 'done' }]
['todos', 'detail', todoId]

// 안 좋다 (순서가 뒤집혀 있음)
[{ filter: 'done' }, 'list', 'todos']
```

Este orden importa por la invalidación. `invalidateQueries` invalida todas las consultas que empiezan con la clave que le pasas.

```tsx
// 모든 todos 관련 쿼리 무효화
queryClient.invalidateQueries({ queryKey: ['todos'] });
// → ['todos', 'list', ...], ['todos', 'detail', ...] 모두 매치된다

// list 쿼리만 무효화
queryClient.invalidateQueries({ queryKey: ['todos', 'list'] });
// → ['todos', 'list', ...]만 매치된다
```

Si escribes primero lo amplio, puedes expresar en una sola línea desde "vuelve a pedir todos los datos de todos" hasta "vuelve a pedir solo este elemento". Al principio parece una regla menor, pero cuando una vez te equivocas de orden y ves que la invalidación cae sobre un rango equivocado, entiendes lo que vale.

## Cómo cambió la gestión de queryKey

A partir de aquí veremos, en orden cronológico, los enfoques por los que pasé en el trabajo.

### Arreglos en línea

Es el enfoque más simple. Combinas strings y valores de props dentro del componente.

```tsx
function UserProfile({ userId }: { userId: string }) {
  const { data } = useQuery({
    queryKey: ['user', userId],
    queryFn: () => fetchUser(userId),
  });
  // ...
}

function PostList({ filter }: { filter: PostFilter }) {
  const { data } = useQuery({
    queryKey: ['posts', filter],
    queryFn: () => fetchPosts(filter),
  });
  // ...
}
```

Al principio con esto basta.

El problema aparece cuando el código crece. Para invalidar después de modificar los datos de un usuario, tienes que buscar cada vez cuál era la clave de la consulta de usuario. También pasa que en un sitio se escribe `['user', userId]` y en otro `['users', userId]`. Son cachés distintas, así que la invalidación solo alcanza a una.

### Objeto de constantes

Para evitar errores de tipeo, reúnes en constantes los strings que se usan en las claves.

```tsx
// queryKeys.ts
export const QUERY_KEYS = {
  USER: 'user',
  POSTS: 'posts',
  COMMENTS: 'comments',
} as const;

// 사용처
useQuery({
  queryKey: [QUERY_KEYS.USER, userId],
  queryFn: () => fetchUser(userId),
});
```

Los errores de tipeo desaparecen. Pero armar la clave sigue siendo tarea de cada lugar de uso. Alguien escribe `[QUERY_KEYS.USER, userId, 'detail']` y alguien más `['user', 'detail', userId]`. Al final hay que decidir aparte qué forma es la correcta y memorizarla.

### Query Key Factory

Es el enfoque que TkDodo explicó en [Effective React Query Keys](https://tkdodo.eu/blog/effective-react-query-keys). Cada dominio tiene un objeto que crea claves, y la relación que va de las claves amplias a las específicas se escribe con funciones.

```tsx
// features/todos/queries.ts
const todoKeys = {
  all: ['todos'] as const,
  lists: () => [...todoKeys.all, 'list'] as const,
  list: (filters: string) => [...todoKeys.lists(), { filters }] as const,
  details: () => [...todoKeys.all, 'detail'] as const,
  detail: (id: number) => [...todoKeys.details(), id] as const,
};

// 사용
useQuery({ queryKey: todoKeys.detail(1), queryFn: ... });
useQuery({ queryKey: todoKeys.list('done'), queryFn: ... });

// 무효화
queryClient.invalidateQueries({ queryKey: todoKeys.all });        // 전체
queryClient.invalidateQueries({ queryKey: todoKeys.lists() });    // 모든 리스트
queryClient.invalidateQueries({ queryKey: todoKeys.detail(1) });  // 특정 항목
```

Ahora las reglas para armar claves están en el código. El lugar de uso solo llama a `todoKeys.detail(1)`, y el rango de invalidación se elige entre `all`, `lists()` y `detail(1)`.

TkDodo recomienda no reunir este objeto en un archivo global, sino dejarlo dentro de la carpeta de la funcionalidad. Las claves y los hooks que las usan van en el mismo `queries.ts`.

```
src/
└── features/
    └── todos/
        ├── index.tsx
        └── queries.ts   # 키와 훅을 모두 여기에
```

Así, cuando cambias todos, solo tienes que mirar la carpeta todos. Se trata de poner juntas las cosas que cambian juntas.

### @lukemorales/query-key-factory

Cuando escribes una Query Key Factory a mano, se va acumulando código parecido. También es una pena que no haya una forma fija cuando quieres gestionar juntas las claves de varios dominios. [@lukemorales/query-key-factory](https://github.com/lukemorales/query-key-factory) convierte este enfoque en una librería.

```tsx
import { createQueryKeys, mergeQueryKeys } from '@lukemorales/query-key-factory';

const users = createQueryKeys('users', {
  detail: (userId: string) => ({
    queryKey: [userId],
    queryFn: () => api.getUser(userId),
  }),
  list: (filters: UserFilters) => ({
    queryKey: [{ filters }],
    queryFn: () => api.getUsers(filters),
  }),
});

const todos = createQueryKeys('todos', {
  detail: (id: number) => ({
    queryKey: [id],
    queryFn: () => api.getTodo(id),
  }),
});

export const queries = mergeQueryKeys(users, todos);

// 사용
useQuery(queries.users.detail('abc'));
useQuery(queries.todos.detail(1));

// 무효화
queryClient.invalidateQueries(queries.users._def);            // 모든 user 쿼리
queryClient.invalidateQueries(queries.users.detail('abc'));   // 특정 항목
```

`createQueryKeys` antepone el nombre del dominio a las claves, y `mergeQueryKeys` une los dominios. La clave de todo un dominio se saca con `_def`. Tampoco hace falta el `as const` que añadías cada vez al escribirlo a mano.

Durante un tiempo esta librería se usó casi como un estándar, y yo también la usé mucho tiempo. Con `queryOptions`, la situación cambió.

### queryOptions

TanStack Query v5 presentó una función llamada `queryOptions`. En v5 todos los hooks reciben un único objeto como argumento, y `queryOptions` permite definir ese objeto aparte y usarlo en varios sitios.

```tsx
import { queryOptions } from '@tanstack/react-query';

export const userDetailOptions = (userId: string) =>
  queryOptions({
    queryKey: ['user', userId],
    queryFn: () => fetchUser(userId),
    staleTime: 5 * 60 * 1000,
  });

// 어디서나 사용 가능
useQuery(userDetailOptions('abc'));
useSuspenseQuery(userDetailOptions('abc'));
queryClient.prefetchQuery(userDetailOptions('abc'));
queryClient.setQueryData(userDetailOptions('abc').queryKey, newUser);
```

Al verla por primera vez, te preguntas en qué se diferencia de envolver un objeto en una función. TkDodo también dice en [The Query Options API](https://tkdodo.eu/blog/the-query-options-api) que en tiempo de ejecución solo devuelve tal cual el objeto que recibe. La diferencia está en los tipos.

## El DataTag de queryOptions

`queryOptions` le pone a la queryKey que devuelve una marca que dice "si buscas con esta clave, obtienes datos de este tipo". Dentro de TanStack Query, esa marca se llama `DataTag`. Tiene más o menos esta forma.

```typescript
declare const dataTagSymbol: unique symbol;
declare const dataTagErrorSymbol: unique symbol;

export type DataTag<TType, TValue, TError = unknown> = TType & {
  [dataTagSymbol]: TValue;
  [dataTagErrorSymbol]: TError;
};
```

En tiempo de ejecución no hay nada; es una marca que solo ve TypeScript. TypeScript trata este arreglo como uno ligado a datos del tipo `TValue`. Un `unique symbol` crea un nombre que no coincide con ninguna otra declaración, así que esta marca no choca con propiedades de otro código.

Gracias a esta marca, basta con pasar la clave para que venga el tipo de los datos.

```tsx
const data = queryClient.getQueryData(['user', 'abc']); // unknown
const data = queryClient.getQueryData(userDetailOptions('abc').queryKey); // User | undefined
```

`getQueryData` y `setQueryData` solo reciben una clave, pero como esa clave lleva un tipo, se infiere el tipo de retorno. No hace falta pasar un genérico a mano, y si metes un tipo incorrecto en `setQueryData`, el compilador lo detecta.

**Esta inferencia solo funciona si queryKey y queryFn se declaran juntas en un mismo lugar.** Para pegarle a la queryKey el tipo que devuelve queryFn, las dos tienen que estar en el mismo sitio.

Por eso v5 va en dirección contraria a los enfoques anteriores. Los anteriores ponían el peso en separar la queryKey y gestionarla aparte; v5 vuelve a atar queryKey y queryFn en una sola unidad. TkDodo llega a decir que "separar queryKey y queryFn fue un error". Su razón es que una clave, al final, es el conjunto de dependencias que usa la función, así que no se pueden separar.

## Combinar queryOptions con una factory

`queryOptions` se vuelve más útil cuando se combina con una factory por dominio. Se puede escribir así.

```tsx
import { queryOptions } from '@tanstack/react-query';

export const todoQueries = {
  all: () => ['todos'] as const,
  lists: () => [...todoQueries.all(), 'list'] as const,
  list: (filters: TodoFilters) =>
    queryOptions({
      queryKey: [...todoQueries.lists(), filters],
      queryFn: () => fetchTodos(filters),
      staleTime: 30 * 1000,
    }),
  details: () => [...todoQueries.all(), 'detail'] as const,
  detail: (id: number) =>
    queryOptions({
      queryKey: [...todoQueries.details(), id],
      queryFn: () => fetchTodo(id),
      staleTime: 5 * 60 * 1000,
    }),
};
```

### Arreglos para invalidar, opciones para consultar

`todoQueries.all()` y `todoQueries.lists()` devuelven arreglos, y `todoQueries.detail(1)` devuelve un objeto de opciones creado con `queryOptions`. Para invalidar se usan los arreglos, y para consultar, los objetos de opciones.

```tsx
useQuery(todoQueries.detail(1));                                // 옵션 객체
queryClient.invalidateQueries({ queryKey: todoQueries.all() }); // 배열
```

Si quieres invalidar exactamente esa única clave, pasa `exact: true`. Así no se tocan las otras consultas que empiezan con esa clave.

```tsx
queryClient.invalidateQueries({
  queryKey: todoQueries.detail(1).queryKey,
  exact: true,
});
```

Si diseñas las claves así, el rango de invalidación coincide con lo que significa el código. Para actualizar todos los todos es `all()`, solo las listas `lists()`, un solo elemento `detail(id)`. Si las claves hubieran estado dispersas como `['todoList']` y `['todoDetail', 1]`, para invalidar todos los todos habrías tenido que escribir dos líneas por separado o crear una constante aparte. Y si al añadir una clave nueva olvidabas meterla en esa constante, quedaba fuera de la invalidación.

### Sobrescribir opciones por componente

Lo que devuelve `queryOptions` es un objeto, así que puedes añadir opciones donde lo usas.

```tsx
const { data: title } = useQuery({
  ...todoQueries.detail(1),
  select: (todo) => todo.title,  // 컴포넌트별로 다른 select 적용
});
```

El tipo que devuelve `select` también se infiere, así que `data` pasa a ser `string`. La definición del dominio queda en un solo lugar, y los componentes eligen solo la parte que necesitan.

### queryOptions en vez de hooks personalizados

En v4 era común crear un hook personalizado por dominio, como `useTodoDetail`. Pero los hooks no se pueden llamar fuera de los componentes. Así que, para precargar en el loader de un router o en un manejador de eventos, había que volver a escribir la clave y la función en `queryClient.prefetchQuery`.

Si lo defines con `queryOptions`, como en el ejemplo anterior de `userDetailOptions`, puedes pasar la misma definición tanto a `useQuery` como a `prefetchQuery`. Por eso TkDodo recomienda que en v5 se defina `queryOptions` antes que los hooks. Los hooks pasan a ser envoltorios finos que se añaden solo cuando hace falta.

## QueryFunctionContext y las dependencias

queryFn recibe como argumento un objeto llamado `QueryFunctionContext`, y dentro está la queryKey del momento de la llamada. Si lo usas, evitas el error de que las dependencias de la clave y de la función se desalineen.

```tsx
queryOptions({
  queryKey: ['user', userId, { include: 'profile' }] as const,
  queryFn: ({ queryKey }) => {
    const [, id, options] = queryKey;
    return fetchUser(id, options);
  },
});
```

Primero veamos código que comete ese error. Es un ejemplo del [artículo de TkDodo](https://tkdodo.eu/blog/leveraging-the-query-function-context).

```tsx
const sortBy = 'name';

queryOptions({
  queryKey: ['users'],
  queryFn: () => fetchUsers({ sortBy }),
});
```

queryFn usa la variable externa `sortBy`, pero la clave no la incluye. Por eso, aunque `sortBy` cambie, la caché no se actualiza. Mientras queryFn tome variables de fuera, este error puede ocurrir en cualquier momento.

Así que haz que queryFn no use variables externas. Si sacas de la queryKey todos los valores que necesitas, no hay forma de usar dentro de la función un valor que no pusiste en la clave.

```tsx
queryOptions({
  queryKey: ['users', { sortBy }] as const,
  queryFn: ({ queryKey: [, { sortBy }] }) => fetchUsers({ sortBy }),
});
```

Si intentas usar una dependencia nueva sin meterla en la clave, el compilador avisa de que ese valor no existe. Es dejar la tarea de alinear clave y función en manos de la comprobación de tipos, en lugar de un acuerdo del equipo.

## Para terminar

La queryKey es la unidad con la que TanStack Query reconoce y guarda en caché los datos. Este pequeño arreglo hace a la vez de nombre de la caché, arreglo de dependencias y rango de invalidación, y desde v5 también lleva el tipo de los datos. Como hace tantas cosas, cómo la escribes y la gestionas puede hacer que todo el código sea más fácil o más difícil de leer.

Cada etapa de la gestión fue la respuesta a un problema que alguien tuvo de verdad en su momento. Eso no significa que haya que sacar todas las consultas a `queryOptions`. Sacar a una factory de dominio una consulta que se usa una sola vez solo obliga a quien lee a ir y venir entre dos archivos. Basta con subir una etapa cada vez cuando haga falta.

Vale la pena echarle un vistazo a tu propio proyecto. Cómo están repartidas las queryKey por el código, cómo haces la invalidación y si esa estructura encaja con el tamaño actual del equipo y con el dominio.

:::ref
- [docs] [TanStack Query, Query Keys](https://tanstack.com/query/latest/docs/framework/react/guides/query-keys)
- [docs] [TanStack Query, Query Options](https://tanstack.com/query/v5/docs/framework/react/guides/query-options)
- [docs] [TanStack Query, TypeScript](https://tanstack.com/query/v5/docs/framework/react/typescript)
- [article] [TanStack, Announcing TanStack Query v5](https://tanstack.com/blog/announcing-tanstack-query-v5)
:::
