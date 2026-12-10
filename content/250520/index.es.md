---
emoji: ⚛️
title: 'React Fiber al completo'
seoTitle: "React Fiber: arquitectura y renderizado concurrente"
date: '2025-05-20'
updatedAt: '2026-12-10'
categories: frontend React
description: "Por qué nació React Fiber y cómo un nodo Fiber permite pausar y reanudar el render, siguiendo el código de React: dos árboles, Lanes, render y commit."
keywords: "React Fiber, arquitectura de React Fiber, Stack Reconciler, Concurrent Mode, concurrencia en React 18, useTransition, useDeferredValue, Suspense, renderizado de React, análisis del código fuente de React, Virtual DOM, Reconciliation, prioridad por Lanes, entrevista de frontend"
locale: es
translationOf: '250520'
sourceHash: 9a6857635a923c99cb623b6747ab4619fa8e1e0566aef7c76765ba9bada82f0c
---

Si empezaste con React hace poco, lo más probable es que hayas oído alguna vez el término "Fiber". Es un tema que sale mucho en entrevistas, así que la explicación "divide el trabajo en unidades" quizá te suene. Pero muchas veces no se sabe bien por qué se introdujo Fiber, cómo funcionaba React antes ni cómo está diseñado Fiber.

Este artículo repasa esas tres cosas siguiendo el código fuente de React. En una línea: Fiber es una estructura que cambia el render de recursión a bucle y anota hasta dónde llegó en un objeto llamado nodo Fiber, para que el render pueda pausarse y reanudarse.

Al principio yo también conocía Fiber solo como una pregunta típica de entrevista, y creía que la definición de una línea era todo. Solo después de meterme en el código fuente me di cuenta de que Fiber es la estructura que mueve todo el render de React.

## El Stack Reconciler antes de Fiber

Hasta React 15, el Stack Reconciler se encargaba del render. Como su nombre indica, recorre el árbol de componentes de arriba abajo con llamadas recursivas, así que una vez que empezaba a renderizar, no podía parar hasta llegar al final del árbol.

Eso traía estos límites.

- **No se podía pausar durante el render**: Había que procesar todo el árbol de una vez, así que en una pantalla compleja el navegador no podía hacer otra cosa mientras tanto
- **Sin prioridades**: Todas las actualizaciones se trataban igual, fuera un clic en un botón o una actualización de datos en segundo plano
- **Difícil seguir el ritmo de las animaciones**: Para que la pantalla se mueva con fluidez, el trabajo tiene que terminar dentro de un frame, y el render recursivo no podía garantizarlo
- **Toda la app se detiene ante un error**: Si había un error en cualquier parte del árbol, se paraba toda la app

El equipo de React pensó en una nueva forma de ejecutar el trabajo que permitiera dividirlo, darle prioridades y, si hacía falta, pausarlo y reanudarlo. Lo que salió de ahí fue Fiber. El punto de partida del diseño es el documento [react-fiber-architecture](https://github.com/acdlite/react-fiber-architecture) que escribió Andrew Clark. (Parece que se unió al equipo de React poco después de escribirlo).

## Diferencias entre Stack y Fiber

El enfoque Stack entra directamente en una llamada recursiva cuando encuentra un componente hijo.

```jsx
function renderComponent(component) {
  const element = component.render();
  element.props.children.forEach(child => renderComponent(child)); // 재귀 호출
}
```

Las llamadas recursivas se apilan en la pila de llamadas de JavaScript. Si el árbol es profundo, la pila de llamadas se vuelve profunda, y hasta que terminan todas esas llamadas, el hilo principal del navegador no puede hacer otra cosa. Por eso la pantalla se congela cuando el render se hace profundo. Puedes verlo en el vídeo de abajo.

<video width="640" height="480" controls>
  <source src="/content/250520/stack.mov" type="video/mp4">
</video>

Fiber cambió la recursión por un bucle. El "hasta dónde he llegado", que antes se dejaba a la pila de llamadas, se anota en un objeto normal llamado nodo Fiber. Un objeto sigue existiendo aunque termine la llamada a una función, así que se puede pausar en cualquier momento y reanudar desde ese nodo.

```jsx
function performWork(deadline) {
  while (nextUnitOfWork && deadline.timeRemaining() > 5) {
    nextUnitOfWork = performUnitOfWork(nextUnitOfWork);
  }
  requestIdleCallback(performWork); // 나눠서 실행
}
```

El bucle `while` procesa una unidad de trabajo cada vez y, si se queda sin tiempo, sale del bucle y le cede el turno al navegador. Por eso React puede responder a entradas del usuario, como un clic en un botón, incluso en mitad de un render.

<video width="640" height="480" controls>
  <source src="/content/250520/fiber.mov" type="video/mp4">
</video>

Este código usa `requestIdleCallback` para mostrar el concepto; el React real no usa esta función. Solo se llama cuando el navegador está ocioso, así que en una página con el hilo principal ocupado, el trabajo de React podría quedar aplazado una y otra vez, a mi juicio. En la práctica, el paquete Scheduler de React programa el siguiente trabajo con `MessageChannel`. El porqué lo expliqué aparte en [Por qué React usa MessageChannel](/250515).

Si quieres comparar tú mismo cómo se comportan los dos enfoques, haz clic <a href="https://animated-lollipop-2b6cbb.netlify.app/" target="_blank" rel="noopener noreferrer">aquí</a>.

El documento de Andrew Clark resume así los objetivos de Fiber.

- Pausar el trabajo y retomarlo más tarde
- Dar distinta prioridad a cada tipo de trabajo
- Reutilizar trabajo ya terminado
- Descartar trabajo que ya no hace falta

## La estructura de un nodo Fiber

Un nodo Fiber es un objeto que anota, para un componente, "qué, hasta dónde y con cuánta urgencia" hay que procesarlo. El equipo de React no ha documentado oficialmente la estructura interna, así que veremos solo los campos principales a partir del documento de Andrew Clark y del código fuente de React (`ReactFiber.js`).

### ReactElement y FiberNode

Primero hay que distinguir ReactElement y FiberNode. Se confunden a menudo, pero hacen trabajos distintos.

```ts
// ReactElement: React.createElement()가 반환하는 가벼운 객체
export interface ReactElement {
  type: string | Function; // 문자열(HTML 태그) 또는 함수(컴포넌트)
  props: {
    [key: string]: any;
    children: ReactElement[];
  };
  key: string | null;
  ref: any;
  _owner: FiberNode | null;
}
```

Un ReactElement no es más que un plano que dice "dibuja este componente con estas props". No guarda estado ni el progreso del render.

Un FiberNode es la unidad de trabajo que React construye a partir de ese plano. Aquí está la información necesaria para avanzar el render: el estado, los enlaces con hijos y padre, la prioridad. Si el componente es una función, una clase o una etiqueta HTML como `div` también se guarda como un número llamado `tag`, y React mira este valor para decidir qué hacer.

### type y key

`type` es el primer valor que React mira al comparar con el render anterior.

- Si antes era un `div` y ahora también es un `div`, React reutiliza ese nodo Fiber y solo cambia las props
- Si antes era un `div` y ahora es un `span`, descarta el Fiber anterior y crea uno nuevo

`key` se usa sobre todo al renderizar listas. Sin key, cuando cambia el orden de los elementos, React no puede saber qué elemento fue a dónde. Entonces puede tocar el DOM más de lo necesario, o el estado de un componente puede quedarse en el elemento equivocado o desaparecer.

### child, sibling, return

Estos tres campos son la razón por la que Fiber puede recorrer el árbol sin recursión.

```js
function 부모() {
  return [<자식1/>, <자식2/>];
}
```

- **child**: Apunta al primer hijo. En el ejemplo de arriba, el child de `부모` es `<자식1/>`
- **sibling**: Apunta al siguiente hermano con el mismo padre. El sibling de `<자식1/>` es `<자식2/>`
- **return**: Apunta al padre al que volver cuando termina el procesamiento. El return de `<자식1/>` y de `<자식2/>` es `부모`

Un árbol normal guardaría sus hijos en un array (`children[]`), pero Fiber los convierte a propósito en una lista enlazada que va en una sola dirección. Con un array, al pausar y reanudar habría que recordar aparte hasta qué hijo se había llegado. Con una lista enlazada basta con recordar el nodo actual para seguir desde ahí.

Con esta estructura React recorre el árbol en profundidad. Baja siguiendo child; cuando ya no puede bajar más, pasa a sibling; y si tampoco hay hermanos, sube al padre siguiendo return.

### pendingProps y memoizedProps

`pendingProps` son las props nuevas que llegan en este render, y `memoizedProps` son las props usadas en el render anterior.

Si las dos son iguales, React considera que en este componente no cambió nada y reutiliza el resultado anterior tal cual. Saltarse un componente así se llama bailout.

Del mismo modo, `memoizedState` guarda el estado de los hooks, y `updateQueue` guarda las llamadas a `setState` que aún no se han procesado. `stateNode` apunta al objetivo real: el nodo del DOM real para una etiqueta como `div`, o la instancia para un componente de clase.

## El árbol current y el árbol workInProgress

React tiene dos árboles Fiber: el árbol current, que es lo que está dibujado en pantalla ahora, y el árbol workInProgress, que prepara la siguiente pantalla.

Es el mismo método que usan los videojuegos para evitar que la pantalla parpadee. Si dibujas directamente en la pantalla visible, el usuario ve una pantalla a medio dibujar. Así que terminas de dibujar la siguiente pantalla donde no se ve y la cambias de golpe. A esto se le llama doble búfer.

React también hace todos los cambios en el árbol workInProgress. Cuando termina el trabajo, una sola línea, `root.current = finishedWork`, intercambia los dos árboles. Por eso, aunque el render se detenga a mitad, la pantalla que ve el usuario no se rompe.

Los nodos en la misma posición de los dos árboles se apuntan entre sí mediante el campo `alternate`.

```js
currentFiber.alternate === workInProgressFiber;
workInProgressFiber.alternate === currentFiber;
```

React no crea objetos Fiber nuevos en cada render: reutiliza el objeto de la vez anterior, enlazado a través de `alternate`.

```js
function createWorkInProgress(current, pendingProps) {
  let workInProgress = current.alternate;
  if (workInProgress === null) {
    // 최초 렌더: 새 Fiber를 생성하고 alternate를 연결
    workInProgress = createFiber(current.tag, pendingProps, current.key, current.mode);
    workInProgress.stateNode = current.stateNode; // DOM 노드는 공유!
    workInProgress.alternate = current;
    current.alternate = workInProgress;
  } else {
    // 재렌더: 기존 alternate를 재사용, effect만 초기화
    workInProgress.pendingProps = pendingProps;
    workInProgress.flags = NoFlags;
    workInProgress.subtreeFlags = NoFlags;
    workInProgress.deletions = null;
  }
  // lanes, child, memoizedState 등을 복사
  workInProgress.childLanes = current.childLanes;
  workInProgress.child = current.child;
  // ...
}
```

Solo crea objetos nuevos en el primer render; después, únicamente pone los valores que cambiaron en el objeto existente. El nodo del DOM real (`stateNode`) lo comparten los dos árboles. Como no se crean objetos nuevos cada vez, baja la carga de limpieza de memoria.

## Prioridad por Lanes

Fiber asigna una prioridad a cada actualización y procesa primero las urgentes. Lane es la forma de representar esa prioridad.

Los primeros Fiber representaban la prioridad con un solo número. Con un solo número era difícil hacer cosas como "elegir solo estas actualizaciones y procesarlas primero". Así que Andrew Clark introdujo Lane en el [PR #18796](https://github.com/facebook/react/pull/18796).

Las Lanes se parecen a los carriles de una autopista. Cada carril tiene un uso, como el carril de adelantamiento o el carril normal, y los vehículos (actualizaciones) entran en el carril que les corresponde. El sistema de control (el scheduler) decide qué carril sale primero.

React representa estos carriles con un solo bit de un número.

```js
// 각 업데이트는 하나의 lane(단일 비트)을 가진다
const SyncLane =             /*  */ 0b0000000000000000000000000000010;
const InputContinuousLane =  /*  */ 0b0000000000000000000000000001000;
const DefaultLane =          /*  */ 0b0000000000000000000000000100000;
const TransitionLane1 =      /*  */ 0b0000000000000000000000100000000;
const IdleLane =             /*  */ 0b0001000000000000000000000000000;

// 배치(batch)는 여러 비트의 OR 조합이다
const SyncUpdateLanes = SyncLane | InputContinuousLane | DefaultLane;

// 특정 lane이 batch에 포함되는지 확인은 단순 비트 연산
const isIncluded = (lane & lanes) !== 0;
```

Cuanto más a la derecha está el bit, más urgente. Para tratar varias actualizaciones como un grupo se combinan sus bits con OR, y para saber si una actualización está en ese grupo basta un AND. Por eso se puede elegir rápido qué procesar a continuación.

Tener baja prioridad no significa quedar aplazado para siempre. Cada Lane tiene un tiempo máximo de espera, y cuando pasa ese tiempo, ya no se aplaza más y se procesa de inmediato.

## El output de Fiber

El output de esta sección es un concepto que el documento de Andrew Clark usa para explicar Fiber. En el código actual de React no hay un campo llamado `output`, pero esta explicación facilita ver cómo los resultados del render se juntan de abajo arriba.

El output es la información de nodos DOM que se puede enganchar al DOM real. Solo las etiquetas HTML como `div` e `img`, es decir, los componentes host, producen este output.

```jsx
// 사용자 정의 컴포넌트: output 없음
function 아바타() {
  return <img src="profile.jpg" />;
}

// 호스트 컴포넌트: output 생성
<img src="profile.jpg" />
<div className="프로필" />
```

El navegador no sabe qué es `<아바타/>`. Los componentes que escribe el usuario tienen que resolverse al final en etiquetas HTML para que el navegador los entienda. Veámoslo con el componente de abajo.

```jsx
function 프로필() {
  return (
    <div className="프로필">
      <아바타 />
      <유저정보 />
    </div>
  );
}

function 아바타() {
  return <img src="profile.jpg" alt="프로필" />;
}

function 유저정보() {
  return (
    <div>
      <h2>홍길동</h2>
      <p>개발자</p>
    </div>
  );
}
```

El árbol Fiber y el output que producen estos componentes son así.

```
프로필 (출력: 없음, 컴포넌트 함수)
  │
  └─► div.프로필 (출력: <div class="프로필">...</div>)
       │
       ├─► 아바타 (출력: 없음, 컴포넌트 함수)
       │    │
       │    └─► img (출력: <img src="profile.jpg" alt="프로필">)
       │
       └─► 유저정보 (출력: 없음, 컴포넌트 함수)
            │
            └─► div (출력: <div>...</div>)
                 │
                 ├─► h2 (출력: <h2>홍길동</h2>)
                 │
                 └─► p (출력: <p>개발자</p>)
```

El output se junta de abajo arriba. Los `img`, `h2` y `p` de más abajo generan primero la información del DOM, y el `div` de encima reúne el output de sus hijos. Los componentes de usuario no tienen output propio, así que pasan hacia arriba el de sus hijos tal cual.

```js
// 사용자 정의 컴포넌트는 자식의 출력을 위로 전달
아바타_fiber.output = img_fiber.output;
유저정보_fiber.output = 유저정보_div_fiber.output;
프로필_fiber.output = 프로필_div_fiber.output;
```

## Work Loop

El lugar donde de verdad se divide el trabajo es el Work Loop de `ReactFiberWorkLoop.js`. React usa dos tipos de bucle según la situación.

```js
// 동기 렌더링: 중단 없이 모든 Fiber를 처리
function workLoopSync() {
  while (workInProgress !== null) {
    performUnitOfWork(workInProgress);
  }
}

// 동시성 렌더링: Scheduler가 양보하라고 할 때까지 처리
function workLoopConcurrentByScheduler() {
  while (workInProgress !== null && !shouldYield()) {
    performUnitOfWork(workInProgress);
  }
}
```

`workLoopSync` no se detiene hasta que no quedan Fibers. `workLoopConcurrentByScheduler` le pregunta al Scheduler con `shouldYield()` cada vez que procesa un Fiber, y sale del bucle si le dice que ceda. El Scheduler responde según si han pasado 5ms desde que empezó este trabajo.

Puede detenerse aquí porque el siguiente Fiber a procesar queda guardado en la variable `workInProgress`. La próxima vez que el bucle vuelva a correr, seguirá desde ese nodo.

La función que procesa un solo Fiber es `performUnitOfWork`.

```js
function performUnitOfWork(unitOfWork) {
  const current = unitOfWork.alternate;
  const next = beginWork(current, unitOfWork, renderLanes);
  unitOfWork.memoizedProps = unitOfWork.pendingProps;

  if (next !== null) {
    workInProgress = next;
  } else {
    completeUnitOfWork(unitOfWork);
  }
}
```

`beginWork` procesa el nodo actual y devuelve su primer hijo. Si hay hijo, el siguiente turno es de ese hijo; si no, `completeUnitOfWork` termina este nodo. Después de terminarlo, pasa al hermano si lo hay, o sube al padre si no. Este código es el orden de recorrido por child, sibling y return que vimos antes.

## Render Phase y Commit Phase

El render de Fiber se divide en dos fases. En la Render Phase se calcula qué hay que cambiar, y en la Commit Phase se aplica ese resultado al DOM real de una sola vez. El cálculo se puede pausar; la aplicación no.

Haz clic en la imagen de abajo para ver por ti mismo en qué orden funciona Fiber.

[![Demo visual que muestra paso a paso el orden en que funciona React Fiber](/content/250520/2.png)](https://storied-centaur-55230f.netlify.app/)

### Render Phase

La Render Phase solo calcula qué cambios necesita la pantalla y no toca el DOM. Por eso, se pause y se reanude cuando sea, el usuario nunca ve una pantalla a medio cambiar.

Los `beginWork` y `completeWork` que vimos antes se encargan de esta fase.

- **beginWork**: Mientras baja, hace el trabajo que corresponde al tipo de Fiber y crea y enlaza los Fiber hijos. Si las props y el context son iguales que la vez anterior, se salta entero el árbol de debajo
- **completeWork**: Mientras sube, remata el trabajo. Si es una etiqueta HTML crea el nodo del DOM, y va reuniendo hacia el padre lo que habrá que hacer en el commit

```js
function beginWork(current, workInProgress, renderLanes) {
  // bailout 체크: props와 context가 변경되지 않았다면 스킵
  if (current !== null) {
    const oldProps = current.memoizedProps;
    const newProps = workInProgress.pendingProps;
    if (oldProps === newProps && !hasContextChanged()) {
      return bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
    }
  }

  switch (workInProgress.tag) {
    case FunctionComponent:
      return updateFunctionComponent(current, workInProgress, ...);
    case ClassComponent:
      return updateClassComponent(current, workInProgress, ...);
    case HostComponent:
      return updateHostComponent(current, workInProgress, ...);
    case SuspenseComponent:
      return updateSuspenseComponent(current, workInProgress, ...);
    // ... 약 25가지 이상의 케이스
  }
}
```

Gracias a que `completeWork` reúne lo que hay que hacer, la Commit Phase puede saltarse enteras las partes donde no cambió nada.

### Commit Phase

La Commit Phase aplica al DOM real los cambios calculados. Para que el usuario no vea una pantalla a medio cambiar, una vez que empieza no se detiene hasta el final. El orden es este:

1. **Antes de cambiar el DOM**: Lee valores de antes del cambio, como la posición de scroll. Aquí se ejecuta `getSnapshotBeforeUpdate`
2. **Cambios en el DOM**: Inserta, modifica y elimina nodos. `componentWillUnmount` también se ejecuta en este momento
3. **Intercambio de árboles**: Con `root.current = finishedWork`, el árbol workInProgress pasa a ser el árbol current
4. **Layout**: Con el DOM ya cambiado, se ejecutan `componentDidMount`, `componentDidUpdate` y `useLayoutEffect`
5. **Passive**: `useEffect` se programa aparte y se ejecuta más tarde. Así el navegador puede pintar la pantalla primero

Hay una razón para que el intercambio de árboles esté entre 2 y 4. `componentWillUnmount` necesita leer el árbol anterior, y `componentDidMount` necesita leer el árbol nuevo.

## Funciones construidas sobre Fiber

Las funciones concurrentes de React 18 en adelante funcionan todas sobre la estructura que hemos visto hasta aquí.

Una actualización envuelta en `startTransition(() => setState(...))` recibe una Transition Lane de baja prioridad. Si durante ese render llega una actualización urgente, como una entrada del usuario, React detiene el render que estaba haciendo y procesa primero la urgente. El trabajo detenido solo existía en el árbol workInProgress, así que la pantalla que ve el usuario sigue igual. Con `isPending` puedes saber que aún no ha terminado, así que puedes mostrar un indicador de carga.

`useDeferredValue` funciona con el mismo principio. La diferencia es que se usa en el lado que recibe un valor, no en el que envía la actualización. Por ejemplo, el texto de un buscador cambia al instante y la lista de resultados se dibuja después.

Cuando un componente dentro de `<Suspense>` espera datos, React sube por return hasta encontrar la frontera de Suspense más cercana y muestra ahí el fallback. Mientras tanto, los nodos hermanos pueden seguir renderizándose. Es gracias a la estructura de lista enlazada, que permite pasar directamente a sibling.

## Para terminar

React Fiber es una estructura que cambia la recursión por un bucle y anota hasta dónde llegó en un objeto llamado nodo Fiber, para que el render pueda pausarse y reanudarse.

Encima de eso se apilan, uno tras otro, un árbol enlazado como lista enlazada, la forma de alternar entre dos árboles, la prioridad por Lanes, y un Render que se puede pausar y un Commit que no. Todo está ahí para responder más rápido a la entrada del usuario.

La implementación interna de Fiber cambia con cada versión de React, así que el código de este artículo también es una foto de un momento concreto. Pero creo que la idea de dividir el trabajo, asignar prioridades y pausar y reanudar no va a cambiar en adelante.

Espero que haya quedado claro que Fiber es mucho más que la definición de una línea que se memoriza para las entrevistas, y que es la estructura que sostiene las funciones de React. Ojalá tú también te metas en el código fuente y vayas construyendo tu propia comprensión.

:::ref
- [repo] [Código fuente de React, ReactFiberWorkLoop.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberWorkLoop.js)
- [repo] [Código fuente de React, ReactFiberBeginWork.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberBeginWork.js)
- [repo] [Código fuente de React, ReactFiberCompleteWork.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberCompleteWork.js)
- [repo] [Código fuente de React, ReactFiberLane.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberLane.js)
- [repo] [Código fuente de React, ReactFiber.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiber.js)
- [repo] [Código fuente de React, Scheduler.js](https://github.com/facebook/react/blob/main/packages/scheduler/src/forks/Scheduler.js)
- [repo] [Issue #7942, Fiber Principles](https://github.com/facebook/react/issues/7942)
- [docs] [React 18 WG, New Suspense SSR Architecture](https://github.com/reactwg/react-18/discussions/37)
- [docs] [React 18 WG, Concurrent Scheduling](https://github.com/reactwg/react-18/discussions/27)
- [docs] [React v18.0 Blog Post](https://react.dev/blog/2022/03/29/react-v18)
:::
