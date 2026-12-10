---
emoji: ⏱️
title: "Por qué React usa MessageChannel"
seoTitle: "Por qué React usa MessageChannel y no requestIdleCallback"
date: "2025-05-15"
updatedAt: "2026-12-10"
categories: frontend React
description: "React Scheduler programa el siguiente trabajo con MessageChannel, no con requestIdleCallback ni setTimeout. Sus PRs explican por qué, y medimos los 4ms."
keywords: "requestIdleCallback, MessageChannel, React Scheduler, setTimeout 4ms, cómo funciona React Scheduler, shouldYieldToHost, requestAnimationFrame, React Fiber"
locale: es
translationOf: '250515'
sourceHash: 805b21cff1079c21d7db2d6b9702cd78702a036484f2abf58097bd36898ee356
---

El Scheduler de React ejecuta el trabajo de renderizado en trozos cortos y programa el siguiente trozo con `MessageChannel`. Es porque `requestIdleCallback` no se llamaba con la frecuencia que React quería, y `setTimeout`, encadenado muchas veces, se detenía más de 4ms cada vez. Este artículo sigue los enfoques que React descartó hasta llegar a esa conclusión y mide cuánto pesan en realidad esos 4ms.

Cuando estudias Fiber, a menudo ves ejemplos de `requestIdleCallback` junto con la explicación de que "trabaja poco a poco cuando el navegador está libre". Pero cuando abres de verdad el código fuente de React, aparece `MessageChannel`. Yo también me confundí en este punto, y por eso me puse a buscar la razón.

## Enfoques de programación descartados

Al principio, React usó de verdad `requestIdleCallback`. Esta API llama al callback cuando el navegador no tiene nada que hacer. Después pasó por varios PR hasta llegar a su forma actual.

1. Enero de 2017: usaba el `requestIdleCallback` nativo y, en los navegadores que no lo tenían, una implementación alternativa que lo imitaba con `requestAnimationFrame` y `postMessage` ([PR #8833](https://github.com/facebook/react/pull/8833)). Safari [todavía no soporta esta API](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestIdleCallback#browser_compatibility).
2. Marzo y abril de 2018: se cambió para usar la implementación alternativa incluso cuando existía la API nativa ([PR #12385](https://github.com/facebook/react/pull/12385), [PR #12648](https://github.com/facebook/react/pull/12648)). Había un problema por el que el trabajo de React no conseguía oportunidad de ejecutarse y se iba aplazando una y otra vez.
3. Noviembre de 2018: los mensajes que la implementación alternativa enviaba a `window` se pasaron a `MessageChannel`. Al enviarlos a `window`, también se llamaba en cada frame a los demás manejadores de mensajes de la página ([PR #14234](https://github.com/facebook/react/pull/14234)).
4. De julio a noviembre de 2019: se abandonó la forma de adivinar el final del frame y se pasó a trabajar 5ms dentro de un solo mensaje y luego ceder ([PR #16214](https://github.com/facebook/react/pull/16214), [PR #17252](https://github.com/facebook/react/pull/17252)). En ese momento también se eliminó por completo `requestAnimationFrame`.

Creo que la razón por la que el trabajo se aplazaba con `requestIdleCallback` es que el navegador decide cuándo se llama esta API. La [especificación del W3C](https://w3c.github.io/requestidlecallback/) pone como ejemplo el tiempo libre entre un frame y otro. Si el hilo principal está ocupado con otras cosas, el tiempo libre se reduce, y el trabajo de React se retrasa en la misma medida.

Dan Abramov [escribió](https://github.com/facebook/react/issues/11171#issuecomment-417349573) que React dejó de usar esta API porque "it's not as aggressive as we need". Quiere decir que no se llamaba con la agresividad que React quería.

La razón para abandonar el enfoque de `requestAnimationFrame` está en el PR #16214. Este enfoque tenía que adivinar cuándo se iba a actualizar la pantalla la próxima vez y parar el trabajo antes. React empezaba suponiendo que un frame duraba 33ms y, si el intervalo real entre frames era más corto, lo reducía en esa medida. Como solo tenía una regla para reducir, notaba cuando la frecuencia de refresco de la pantalla subía después de abrir la página, pero no cuando bajaba.

El enfoque de ceder cada 5ms no adivina cuándo termina un frame. Por eso el PR esperaba que no bloqueara el hilo principal ni siquiera en pantallas con frecuencias de refresco muy altas.

## MessageChannel

El Scheduler actual programa el siguiente trabajo con el código de abajo. Es el [Scheduler.js](https://github.com/facebook/react/blob/v19.3.0/packages/scheduler/src/forks/Scheduler.js#L530-L561) de React v19.3.0, con los comentarios recortados.

```js
let schedulePerformWorkUntilDeadline;
if (typeof localSetImmediate === 'function') {
  // Node.js and old IE.
  schedulePerformWorkUntilDeadline = () => {
    localSetImmediate(performWorkUntilDeadline);
  };
} else if (typeof MessageChannel !== 'undefined') {
  // DOM and Worker environments.
  // We prefer MessageChannel because of the 4ms setTimeout clamping.
  const channel = new MessageChannel();
  const port = channel.port2;
  channel.port1.onmessage = performWorkUntilDeadline;
  schedulePerformWorkUntilDeadline = () => {
    port.postMessage(null);
  };
} else {
  // We should only fallback here in non-browser environments.
  schedulePerformWorkUntilDeadline = () => {
    localSetTimeout(performWorkUntilDeadline, 0);
  };
}
```

Hay tres ramas. El `setImmediate` de la primera rama solo existe en Node.js y en IE antiguos, así que en los navegadores actuales se usa la segunda rama, `MessageChannel`. El comentario dice la razón tal cual: por el límite de 4ms de `setTimeout`, se usa `MessageChannel`.

El objetivo de que el Scheduler divida el trabajo y lo programe por partes es devolver el hilo principal al navegador. Mientras JavaScript tiene el hilo principal, el navegador no puede ni procesar clics ni pintar la pantalla. Así que trabaja un momento, le pasa el turno al navegador y vuelve a trabajar.

Cuánto trabajar antes de pasar el turno se decide por tiempo. Cada vez que React procesa una Fiber, le pregunta al Scheduler "¿cedo ya?", y el Scheduler responde que ceda si han pasado 5ms desde que empezó esta tarea (`frameYieldMs` en [SchedulerFeatureFlags.js](https://github.com/facebook/react/blob/v19.3.0/packages/scheduler/src/SchedulerFeatureFlags.js#L11)). Eso no significa que el trabajo se corte en unidades de 5ms. Si renderizar un componente tarda 20ms, esos 20ms no se dividen.

No todos los renders ceden a mitad de camino así. La respuesta a un clic o un `setState` normal se renderizan hasta el final sin ceder, y solo los renders marcados como no urgentes, como una Transition, ceden cada 5ms ([ReactFiberWorkLoop.js](https://github.com/facebook/react/blob/v19.3.0/packages/react-reconciler/src/ReactFiberWorkLoop.js#L1168)).

## El retraso de 4ms de setTimeout

Esta es la razón por la que no conviene programar el siguiente trozo con `setTimeout(fn, 0)`. La [especificación HTML](https://html.spec.whatwg.org/multipage/timers-and-user-prompts.html#timer-initialisation-steps) dice que, cuando se anida un `setTimeout` dentro de otro `setTimeout` más de cinco veces, a partir de ahí el retraso sube a un mínimo de 4ms. Al medirlo de verdad en Chrome, las seis primeras llamadas se ejecutaron casi al instante y, a partir de la séptima, se añadieron 4~5ms cada vez. Los mensajes de `MessageChannel` no tienen ese retraso mínimo.

4ms parece poco, pero en un bucle que trabaja 5ms y descansa, el tiempo de descanso llega a ser casi igual que el de trabajo. Dividí 200ms de trabajo en 40 trozos de 5ms y programé el siguiente trozo con `MessageChannel` y con `setTimeout(work, 0)`, respectivamente. Si lo pegas en la consola de las herramientas de desarrollo, funciona tal cual.

```js
function busy(ms) { const s = performance.now(); while (performance.now() - s < ms) {} }
const ch = new MessageChannel();
let done = 0, frames = 0;
const raf = () => { frames++; if (done < 200) requestAnimationFrame(raf); };
const start = performance.now();
const work = () => {
  busy(5); done += 5;
  if (done < 200) schedule();
  else console.log(Math.round(performance.now() - start), 'ms,', frames, 'frames');
};
ch.port1.onmessage = work;
const schedule = () => ch.port2.postMessage(null); // setTimeout(work, 0) 로 바꿔 비교
requestAnimationFrame(raf);
schedule();
```

Para comparar, también medí el caso de hacer los 200ms de una vez sin dividir el trabajo. Estos son los resultados.

| Programación del siguiente trozo | Hasta terminar | Frames pintados mientras tanto |
|---|---|---|
| `MessageChannel` | Unos 200ms | 12~13 |
| `setTimeout(work, 0)` | Unos 370ms | 21~22 |
| Sin dividir | 200ms | 0 |

Si no se divide el trabajo, termina en 200ms, pero durante ese tiempo la pantalla no se pinta ni una vez. Para el usuario, la pantalla se ha congelado.

Si se divide con `setTimeout`, la pantalla se sigue pintando, pero descansa 4~5ms por trozo, así que el mismo trabajo tarda casi el doble. Se pintaron más frames porque el trabajo terminó tarde y el tiempo medido fue más largo.

Si se divide con `MessageChannel`, el trabajo termina en los mismos 200ms que sin dividir y, mientras tanto, la pantalla se sigue pintando. Ese es justo el resultado que React quería.

## Para terminar

Lo que React necesitaba no era una API que espera hasta que el navegador esté libre, sino una que le permita trabajar un poco y programar enseguida su siguiente turno. `requestIdleCallback` no se llamaba con suficiente frecuencia, el enfoque de `requestAnimationFrame` tenía que adivinar cuándo se actualizaría la pantalla, y `setTimeout` lo obligaba a descansar más de 4ms por trozo. `MessageChannel` es lo que evitó todas esas condiciones.

Cómo son las Fibers que el Scheduler ejecuta por partes y cómo las recorre React se trata en [React Fiber al completo](/250520). La próxima vez que te encuentres `MessageChannel` en el código fuente de React, ojalá recuerdes, aunque sea una vez, por qué está ahí.

:::ref
- [repo] [ReactDOMFrameScheduling.js de React 16.0.0](https://github.com/facebook/react/blob/v16.0.0/src/renderers/shared/ReactDOMFrameScheduling.js)
:::
