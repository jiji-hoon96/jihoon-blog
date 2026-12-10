---
emoji: 🪟
title: 'overlay-kit'
seoTitle: 'overlay-kit: modales declarativos en React y openAsync'
date: '2026-09-21'
updatedAt: '2026-12-10'
categories: frontend React bibliotecas
description: 'Cambié modales controlados por un store global por un solo await. Luego leí el código de overlay-kit para comparar JSX en la llamada con abrir por clave.'
keywords: 'overlay-kit, gestión de estado de modales en React, interfaz declarativa, openAsync, useOverlay, modal con Promise, overlay React, nice-modal-react'
locale: es
translationOf: '260921'
sourceHash: d2aedd220a07b1aa962b4ee538ad694b48a25bc39879da1f664ed3236140512a
---

Este artículo es el registro de cómo arreglé el código de los modales de una pantalla de la que me encargo en el trabajo. Antes, si un modal estaba abierto o no se guardaba en un store global, y quien abría el modal lo cerraba directamente. Lo cambié para abrirlo con una sola línea `await` y recibir su resultado.

Mientras lo arreglaba, leí hasta el código fuente de [overlay-kit](https://github.com/toss/overlay-kit), que tiene una interfaz parecida. En el camino aprendí dos cosas.

Lo que arreglé no fue dónde vive el estado, sino quién escribe el código que cierra el modal. Y si escribes el JSX del modal directamente en el punto de llamada, como hace overlay-kit, se lee bien, pero el JSX que pasas se guarda como una función y no se puede cambiar desde fuera. Por eso mismo, al reabrir con el mismo id se ignora el JSX nuevo que pasas.

Me gusta el código declarativo. Creo que mostrar un modal, cerrarlo y hacer trabajo asíncrono dentro de él son tareas que le corresponden al lado del modal.

## Modales guardados como estado

En mi artículo sobre [gestión del estado](/260518) usé si un modal está abierto como el ejemplo más simple de estado local. Escribí que se usa solo dentro de un componente y que desde fuera nadie necesita ni tiene derecho a conocerlo. Pero cuando hay decenas de tipos de modales, se apilan unos sobre otros y tienen que devolver resultados a quien los llamó, ese estado no se queda dentro de un componente.

El código con el que me encontré guardaba la lista de modales abiertos en un store global. Es código interno, así que el ejemplo de abajo tiene los nombres cambiados y solo conserva la estructura.

```tsx
const [openPopup, closePopup] = useModalStore(
  useShallow((state) => [state.openPopup, state.closePopup]),
);

const handleAddNote = useCallback(() => {
  openPopup(PopupType.ADD_NOTE, {
    itemId,
    onClose: () => closePopup(PopupType.ADD_NOTE),
    onSubmit: (note) => {
      closePopup(PopupType.ADD_NOTE);
      saveNote(note);
    },
  });
}, [closePopup, openPopup, itemId]);
```

Con este código, para mostrar un modal quien lo llamaba tenía que escribir tres cosas: el código que lo abre, los callbacks que reciben el resultado y el código que lo cierra.

La función para abrir hay que sacarla del store, así que solo se puede obtener dentro de un componente. Por eso, para mostrar un modal desde lugares donde no se pueden usar hooks, como donde se interceptan las respuestas de la API o en el router, había que pasar esta función hacia abajo como argumento.

El resultado vuelve por dos callbacks, `onSubmit` y `onClose`. Si hay algo que hacer después de mostrar el modal, ese trabajo entra dentro del callback, y si muestras dos modales seguidos, acabas con un callback dentro de otro.

Cerrar también le toca a quien llama. Quien abrió el modal recuerda su tipo y lo cierra con `closePopup(PopupType.ADD_NOTE)`. Por eso la misma constante aparece tres veces en una función. Si escribes por error la constante de otro modal, pasa la comprobación de tipos porque es del mismo tipo, y se cierra el modal equivocado.

## Una interfaz que espera el resultado

Mi solución fue abrir el modal con una llamada a función y hacer que esa función devuelva como Promise el resultado final del modal.

```tsx
const result = await openModalAsync('ADD_NOTE', { itemId });
if (result.reason !== 'confirmed') return;

await saveNote(result.value);
```

Con este cambio, tres cosas fueron distintas. La función para abrir pasó a ser una función normal, no un hook, así que se puede llamar fuera de los componentes. El resultado llega como valor de retorno, así que lo que viene después se puede escribir a continuación en la misma función. Y el modal se cierra solo.

Una Promise se resuelve una sola vez. Así que todo lo relativo a cómo terminó el modal tenía que caber en ese único resultado, y dividí `reason` en cinco casos: si el usuario confirmó, canceló, simplemente lo cerró, si lo reemplazó un modal nuevo del mismo tipo o si se cerró a la fuerza mientras se limpiaba toda la pantalla. Con un solo verdadero o falso, «cancelado» y «toda la pantalla se limpió» se convierten en el mismo valor, pero las pantallas que necesitaban hacer limpieza tenían que distinguirlos.

Al revés, si la Promise nunca se resuelve, quien llamó espera para siempre. No llamar a un callback no causa ningún problema, pero un `await` se queda atascado. Por eso, cada vez que aparecía un nuevo camino para quitar un modal de la pantalla, tenía que comprobar que ese camino también resolviera la Promise. Esa es la razón por la que el reemplazo y el cierre forzado tienen cada uno su propio `reason`.

## El punto de llamada de overlay-kit

Abrir un modal en overlay-kit se ve así.

```tsx
const confirmed = await overlay.openAsync<boolean>(({ isOpen, close }) => (
  <ConfirmDialog
    open={isOpen}
    onConfirm={() => close(true)}
    onCancel={() => close(false)}
  />
));
```

Vi tres cosas buenas en esta interfaz.

Primero, lo que se abre se ve en el punto de llamada. En lo que hice yo, pasas una clave de texto, `'ADD_NOTE'`, y un archivo aparte sabe a qué componente corresponde esa clave. Es un archivo que empareja cada clave con la función `import()` que carga su modal.

```tsx
export const modalImporters = {
  ADD_NOTE: () => import('.../add-note-modal'),
  CONFIRM: () => import('.../confirm-modal'),
  // 모달 종류만큼 이어진다
} as const;
```

overlay-kit escribe el JSX ahí mismo, así que quien lee el código sabe qué va a aparecer sin saltar a otro archivo.

Segundo, el tipo del resultado se decide en el punto de llamada. En `openAsync<boolean>`, el `boolean` es a la vez el tipo del valor que se pasa a `close` y el tipo del resultado del `await`. No hace falta declarar y registrar un tipo de resultado para cada modal.

Tercero, cerrar y eliminar están separados. `close` solo cambia `isOpen` a `false` y deja el componente donde está. Lo que de verdad lo elimina es `unmount`.

La [documentación oficial](https://overlay-kit.slash.page/ko/docs/guides/introduction) explica que el overlay se queda en memoria incluso después de `close` para que se vea la animación de cierre. En lo que hice yo, el modal sale de la lista en cuanto se cierra, así que la animación de cierre queda a cargo del componente de la librería de UI.

## De overlay.open al render

Me gustó la interfaz, así que también leí cómo funciona por dentro. Tenía curiosidad por saber cómo una sola función llamada fuera de los componentes dibuja un modal dentro de la pantalla de React.

### Eventos y reducer

`overlay.open` no cambia el estado directamente. Envía un evento.

```ts
// packages/src/event.ts
const open = (controller: OverlayControllerComponent, options?: OpenOverlayOptions) => {
  const overlayId = options?.overlayId ?? randomId();
  const componentKey = randomId();
  const dispatchOpenEvent = createEvent('open');

  dispatchOpenEvent({ controller, overlayId, componentKey });
  return overlayId;
};
```

Quien recibe el evento es el `OverlayProvider` que envuelve la app. El Provider guarda la lista de overlays con `useReducer` y, cuando llega un evento, hace un `ADD` del nuevo overlay a la lista. En ese momento `isOpen` se guarda como `false`.

```tsx
// packages/src/context/provider/index.tsx
const [overlayState, overlayDispatch] = useReducer(overlayReducer, {
  current: null,
  overlayOrderList: [],
  overlayData: {},
});

const open: OverlayEvent['open'] = useCallback(({ controller, overlayId, componentKey }) => {
  overlayDispatch({
    type: 'ADD',
    overlay: { id: overlayId, componentKey, isOpen: false, isMounted: false, controller },
  });
}, []);
```

Luego, en el frame siguiente a que el overlay se monte en pantalla, envía `OPEN` para cambiar `isOpen` a `true`.

```tsx
// packages/src/context/provider/content-overlay-controller.tsx
useEffect(() => {
  requestAnimationFrame(() => {
    overlayDispatch({ type: 'OPEN', overlayId });
  });
}, [overlayDispatch, overlayId]);
```

Como es una función que se llama fuera de los componentes, supuse que el estado también estaba fuera de React. En realidad está en el `useReducer` dentro del Provider, y lo único que hay fuera de React es un canal de eventos que no guarda estado. overlay-kit también llegó a mover su estado a un store fuera de React, pero lo [volvió a dejar como estaba](https://github.com/toss/overlay-kit/issues/148) porque no encajaba bien con Suspense. Solo el punto de llamada queda fuera; el estado se queda dentro de React.

Desde el lado de quien llama es una sola línea `overlay.open()`, pero por dentro hay un orden fijo: enviar el evento, hacer `ADD`, esperar un frame y luego hacer `OPEN`. Que la interfaz sea declarativa no hace desaparecer el código imperativo; lo traslada al interior de la librería.

### La animación al abrir y al cerrar

Esperar un frame antes de abrir y separar `close` de `unmount` vienen de la misma razón. Una animación CSS solo se ejecuta cuando tanto el aspecto inicial como el final se dibujan de verdad en pantalla. [MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_transitions/Using_CSS_transitions) también advierte que un elemento recién añadido se trata como si hubiera estado en su aspecto final desde el principio.

Por eso, al abrir y al cerrar se necesita una solución distinta.

| | Al abrir | Al cerrar |
|---|---|---|
| Problema | No hay aspecto inicial | Desaparece antes de dibujar el aspecto final |
| Solución | Montarlo cerrado primero y abrirlo en el siguiente frame | Apagar solo `isOpen` y eliminarlo después |
| Quién conoce el momento | La librería | El usuario |

Para abrir basta con esperar un frame, así que lo resuelve la librería. Para cerrar, la librería no puede saber cuánto dura la animación, así que el usuario tiene que llamar a `unmount` cuando la animación termine.

### openAsync envuelto en una Promise

`openAsync` es una capa fina alrededor de `open`.

```ts
// packages/src/event.ts
const openAsync = async <T>(controller: OverlayAsyncControllerComponent<T>, options?: OpenOverlayOptions) => {
  return new Promise<T>((_resolve, _reject) => {
    open((overlayProps, ...deprecatedLegacyContext) => {
      const close = (param: T) => {
        _resolve(param);
        overlayProps.close();
      };
      const reject = (reason?: unknown) => {
        _reject(reason);
        overlayProps.close();
      };
      const props: OverlayAsyncControllerProps<T> = { ...overlayProps, close, reject };
      return controller(props, ...deprecatedLegacyContext);
    }, options);
  });
};
```

Lo único que hace es sustituir el `close` que se pasa al modal. El nuevo `close` recibe un valor, resuelve la Promise y después llama al `close` original. Aquí está también la razón por la que el tipo del resultado se puede decidir en el punto de llamada. `T` es a la vez el tipo del valor que se pasa a `close` y el tipo de la Promise.

Pero la Promise solo se resuelve cuando se llama a `close`. Si eliminas el overlay solo con `unmount`, la Promise nunca se resuelve. Este problema se planteó en el [issue #169](https://github.com/toss/overlay-kit/issues/169) y sigue abierto.

Además, la Promise se resuelve cuando empieza el cierre, sin esperar a que termine la animación de cierre. En un flujo que pide confirmación y luego llama a una API no importa, pero en un flujo que pide confirmación y luego abre el siguiente modal, el siguiente aparece mientras el anterior todavía está desapareciendo.

## Reabrir con el mismo id

Leyendo el reducer encontré un punto raro. Si cierras y vuelves a abrir con el mismo id, descarta el JSX nuevo que pasaste y vuelve a abrir el anterior tal cual.

```ts
// packages/src/context/reducer.ts
case 'ADD': {
  if (state.overlayData[action.overlay.id] != null && state.overlayData[action.overlay.id].isOpen === false) {
    const overlay = state.overlayData[action.overlay.id];
    if (overlay == null || overlay.isOpen) {
      return state;
    }
    return {
      ...state,
      current: action.overlay.id,
      overlayData: { ...state.overlayData, [action.overlay.id]: { ...overlay, isOpen: true } },
    };
  }
  // ...
```

Si abres un overlay indicando un `overlayId`, haces `close` y lo vuelves a abrir con el mismo id, entras en esta rama. El estado que se devuelve aquí reutiliza el `overlay` anterior tal cual y no mira el `action.overlay` que acaba de llegar. El componente nuevo que pasaste no se usa en ningún sitio.

Solo leyendo el código no estaba seguro, así que añadí una prueba al repositorio de la librería. Abrí uno tras otro, con el mismo id, dos componentes que dibujan textos distintos.

```tsx
const ControllerA = ({ isOpen }: { isOpen: boolean }) => (isOpen ? <div data-testid="b">AAA</div> : null);
const ControllerB = ({ isOpen }: { isOpen: boolean }) => (isOpen ? <div data-testid="b">BBB</div> : null);

overlay.open(ControllerA, { overlayId: 'id-close' });
overlay.close('id-close');
overlay.open(ControllerB, { overlayId: 'id-close' });
```

| Pasos | Lo que apareció en pantalla |
|---|---|
| Abrir A, hacer `close` y volver a abrir con B | `AAA`. B se descarta |
| Abrir A, hacer `unmount` y volver a abrir con B | `BBB`. Se reemplaza bien |
| Subir un contador a 1, hacer `close` y volver a abrir | `1`. El estado del componente se conserva |

La tercera fila es un comportamiento que la documentación describe como una función, así que era lo esperado. El problema es la primera fila.

Más abajo, en el mismo reducer, hay un comentario y un código que dicen que al cerrar y volver a abrir, el overlay pasa al frente. Pero la rama anterior termina antes, así que ese código nunca se ejecuta. Abrí dos overlays apilados, cerré el de abajo y lo volví a abrir, y el orden del DOM no cambió.

En lo que hice yo, dejé esta situación a una opción. Al volver a abrir un modal del mismo tipo, quien llama elige si mantener el existente o reemplazarlo con props nuevas. Si elige reemplazar, la Promise existente se resuelve con `replaced`.

**La diferencia entre los dos diseños está en si el modal se trata como datos o como una función.** En mi enfoque, la clave de texto y las props están en el store, así que se pueden cambiar o actualizar más tarde. overlay-kit guarda tal cual la función JSX que le pasas, así que una vez guardada no hay forma de cambiar su contenido desde fuera.

## El precio del JSX en el punto de llamada

Escribir JSX en el punto de llamada no siempre es mejor que el enfoque con clave de texto. Tiene tres costes.

### Code splitting que no viene por defecto

Para escribir JSX en el punto de llamada, tienes que importar ahí mismo el componente del modal. Si el modal es una pantalla de edición pesada y pocos usuarios pulsan ese botón, ese peso viaja también en el archivo de la pantalla de lista.

Se puede dividir con `React.lazy`. Al probarlo, el módulo no se cargaba antes de `open`, y al abrir aparecía primero una pantalla de carga y después el contenido.

```tsx
const Heavy = React.lazy(() => import('./HeavyModal'));

overlay.open(({ isOpen, close }) => isOpen ? (
  <Suspense fallback={<Spinner />}><Heavy onClose={close} /></Suspense>
) : null);
```

La diferencia está en el valor por defecto. En lo que hice yo, todos los valores del archivo de claves son `import()`, así que el código se divide automáticamente. Con overlay-kit tienes que escribirlo tú en cada punto de llamada.

### Dónde llamar a unmount

Si solo llamas a `close` y lo dejas ahí, los datos del overlay se quedan en memoria. Por eso el usuario tiene que decidir cuándo llamar a `unmount`. La documentación oficial también explica por separado, para cada design system, dónde enganchar `unmount`.

En MUI y Mantine basta con engancharlo al callback que se dispara cuando termina la animación, y si no existe ese callback, recomiendan poner un temporizador tan largo como la animación. Que la guía esté dividida por librería ya es en sí un coste de este diseño.

### El render en la posición del Provider

Los overlays se dibujan justo al lado de `OverlayProvider`. No usa portales, así que el mismo código funciona también en React Native. A cambio, los contextos proporcionados más adentro que `OverlayProvider` no se ven dentro de los overlays. Si un modal depende del contexto del router o de un formulario, hay que comprobar esto primero.

## El alcance de «declarativo»

Empecé este artículo llamando declarativa a esta interfaz, pero `overlay.openAsync(...)` es, se mire como se mire, una llamada a función.

La [documentación de React](https://react.dev/learn/reacting-to-input-with-state) describe el enfoque declarativo como decir qué quieres mostrar, en lugar de encender y apagar partes de la pantalla directamente, y dejar que React lo actualice. También usa una analogía: lo imperativo es ir indicándole cada giro a quien conduce, y lo declarativo es subirse a un taxi y decir solo el destino. overlay-kit, como vimos antes, es igual. Quien llama escribe una línea, pero por dentro se ejecuta un procedimiento que envía un evento y hace dispatch dos veces.

La documentación de overlay-kit llama imperativo al código que guarda si está abierto en `useState` y lo invierte en los manejadores de eventos. Un [artículo sobre código declarativo](https://toss.tech/article/frontend-declarative-code) del blog técnico de Toss va más allá y llama declarativo al código con un nivel de abstracción más alto.

Decidí acotar la palabra para que signifique que quien llama no escribe el código de cierre. Cuándo cerrar y qué mantener mientras se cierra lo decide el lado del modal, y quien llama solo escribe qué mostrar y qué recibe como resultado.

Con este criterio, el código que usa `useState` para guardar `isOpen` y el código que guarda la lista de abiertos en un store global mientras quien llama cierra los modales están en el mismo lado. Solo cambia dónde se guarda; en ambos, quien llama escribe el código de cierre.

## Para terminar

Lo que arreglé en el código del trabajo no fue dónde se guarda el estado, sino quién escribe el código de cierre. Incluso con el store global, el estado ya estaba fuera del componente, pero el código para abrir y cerrar seguía en el lado de quien llama. Solo después de cambiarlo por una línea `await`, el código de cierre pasó a estar dentro del modal.

overlay-kit llegó al mismo sitio y luego dio un paso más. Hace que incluso lo que se va a mostrar se escriba en el punto de llamada. Se lee bien, pero a cambio el modal se convierte en una función y, una vez guardado, no se puede cambiar desde fuera. De ahí viene también que el JSX nuevo se ignore al reabrir con el mismo id.

En cambio, si se manejan con claves de texto, los modales se convierten en datos, así que se pueden reemplazar, actualizar y dividir en código aparte, pero quien llama solo conoce un nombre.

La sensación de que una interfaz te gusta es bastante fiable. Pero conviene poner en palabras, al menos una vez, a qué apunta exactamente esa sensación. Espero que lo intentes, al menos una vez, con la librería que usas ahora.

:::ref
- [repo] [desko27/react-call](https://github.com/desko27/react-call)
:::
