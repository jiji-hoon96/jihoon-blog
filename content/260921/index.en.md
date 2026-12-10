---
emoji: 🪟
title: 'overlay-kit'
seoTitle: 'overlay-kit: Declarative React Modals and the openAsync Core'
date: '2026-09-21'
updatedAt: '2026-12-10'
categories: frontend React Library
description: "I replaced store-driven modals with a single await. Then I read overlay-kit's source to compare JSX at the call site with opening modals by string key."
keywords: 'overlay-kit, React modal state management, declarative interface, openAsync, useOverlay, promise based modal, React overlay, nice-modal-react'
locale: en
translationOf: '260921'
sourceHash: d2aedd220a07b1aa962b4ee538ad694b48a25bc39879da1f664ed3236140512a
---

This post is a record of fixing the modal code on a screen I own at work. Originally, whether a modal was open lived in a global store, and whoever opened the modal closed it directly. I changed that so a modal opens with a single `await` line and hands back its result.

While fixing it, I read the source code of [overlay-kit](https://github.com/toss/overlay-kit), which has a similar interface. I learned two things along the way.

What I fixed was not where the state lives but who writes the closing code. And when you write the modal JSX right at the call site, as overlay-kit does, it reads well, but the JSX you pass is stored as a function and can't be changed from outside. That's also why reopening with the same id ignores the newly passed JSX.

I like declarative code. I think showing a modal, closing it, and handling async work inside it are jobs the modal side should own.

## Modals held as state

In my [State Management](/260518) post, I used whether a modal is open as the simplest example of local state. I wrote that it's used only inside one component, and the outside has no need or right to know about it. But once there are dozens of kinds of modals, they stack on top of each other, and they need to return results to the caller, that state doesn't stay inside a component.

The code I ran into kept the list of open modals in a global store. It's internal code, so the example below has renamed identifiers and keeps only the structure.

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

With this code, the caller had to write three things to show one modal: the code that opens it, the callbacks that receive the result, and the code that closes it.

The open function has to be pulled out of the store, so you can only get it inside a component. So to show a modal from places that can't use hooks, like where API responses are intercepted or in the router, you had to pass this function down as an argument.

The result comes back through two callbacks, `onSubmit` and `onClose`. If there's work to do after showing the modal, that work goes inside the callback, and if you show two modals in a row, you get a callback inside a callback.

Closing is the caller's job too. Whoever opened the modal remembers its type and closes it with `closePopup(PopupType.ADD_NOTE)`. So the same constant appears three times in one function. If you write another modal's constant by mistake, it passes the type check because it's the same type, and the wrong modal closes.

## An interface that waits for the result

My fix was to open a modal with a function call and have that function return the modal's final result as a Promise.

```tsx
const result = await openModalAsync('ADD_NOTE', { itemId });
if (result.reason !== 'confirmed') return;

await saveNote(result.value);
```

After this change, three things were different. The open function became a plain function, not a hook, so it can be called outside components. The result comes back as a return value, so the work that follows can go right after it in the same function. And the modal closes itself.

A Promise settles only once. So everything about how the modal ended had to fit into that one result, and I split `reason` into five cases: whether the user confirmed, cancelled, just closed it, had it replaced by a new modal of the same kind, or had it force-closed while the whole screen was being cleaned up. With just true or false, "cancelled" and "the whole screen was cleaned up" become the same value, but screens that needed cleanup work had to tell them apart.

On the other hand, if the Promise never settles, the caller waits forever. Not calling a callback does no harm, but an `await` stays stuck. So whenever a new path for removing a modal from the screen appeared, I had to check that it also settles the Promise. That's why replacement and forced closing each have their own `reason`.

## overlay-kit's call site

Opening a modal in overlay-kit looks like this.

```tsx
const confirmed = await overlay.openAsync<boolean>(({ isOpen, close }) => (
  <ConfirmDialog
    open={isOpen}
    onConfirm={() => close(true)}
    onCancel={() => close(false)}
  />
));
```

I saw three good things in this interface.

First, what opens is visible at the call site. In mine, you pass a string key, `'ADD_NOTE'`, and a separate file knows which component that key means. It's a file that pairs each key with the `import()` function that loads its modal.

```tsx
export const modalImporters = {
  ADD_NOTE: () => import('.../add-note-modal'),
  CONFIRM: () => import('.../confirm-modal'),
  // 모달 종류만큼 이어진다
} as const;
```

overlay-kit writes the JSX right there, so whoever reads the code knows what will show up without jumping to another file.

Second, the result type is decided at the call site. In `openAsync<boolean>`, the `boolean` is both the type of the value passed to `close` and the type of the `await` result. There's no need to declare and register a result type for each modal.

Third, closing and removing are separate. `close` only flips `isOpen` to `false` and leaves the component in place. What actually removes it is `unmount`.

The [official docs](https://overlay-kit.slash.page/ko/docs/guides/introduction) explain that the overlay stays in memory even after `close` so the closing animation can play. In mine, a modal drops out of the list as soon as it closes, so the closing animation is left to the UI library's component.

## From overlay.open to render

I liked the interface, so I read the internals too. I was curious how a single function called outside components draws a modal inside the React tree.

### Events and the reducer

`overlay.open` doesn't change state directly. It sends an event.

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

The receiver of the event is the `OverlayProvider` that wraps the app. The Provider holds the overlay list with `useReducer`, and when an event arrives, it does an `ADD` of the new overlay to the list. At this point `isOpen` is set to `false`.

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

Then, in the frame after the overlay is attached to the screen, it sends `OPEN` to flip `isOpen` to `true`.

```tsx
// packages/src/context/provider/content-overlay-controller.tsx
useEffect(() => {
  requestAnimationFrame(() => {
    overlayDispatch({ type: 'OPEN', overlayId });
  });
}, [overlayDispatch, overlayId]);
```

Since it's a function you call outside components, I assumed the state also lived outside React. In fact it's in the `useReducer` inside the Provider, and the only thing outside React is an event channel that holds no state. overlay-kit also once moved its state into a store outside React, then [moved it back](https://github.com/toss/overlay-kit/issues/148) because it didn't work well with Suspense. Only the calling point lives outside; the state stays inside React.

On the caller's side it's a single `overlay.open()` line, but inside there's a fixed sequence: send the event, `ADD`, wait one frame, then `OPEN`. A declarative interface doesn't make imperative code disappear; it moves it inside the library.

### Animation on open and close

Waiting one frame before opening, and splitting `close` from `unmount`, come from the same reason. A CSS animation only runs when both the starting look and the ending look are actually drawn on screen. [MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_transitions/Using_CSS_transitions) also warns that a newly added element is treated as if it had been in its end state from the start.

So opening and closing each need a different workaround.

| | On open | On close |
|---|---|---|
| Problem | There's no starting look | It disappears before the ending look is drawn |
| Fix | Attach it closed first, then open it in the next frame | Turn off only `isOpen` and remove it later |
| Who knows the timing | The library | The user |

Opening only needs to wait one frame, so the library handles it. For closing, the library can't know how long the animation takes, so the user has to call `unmount` after the animation ends.

### openAsync wrapped in a Promise

`openAsync` is a thin wrapper around `open`.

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

All it does is swap out the `close` passed to the modal. The new `close` takes a value, settles the Promise, and then calls the original `close`. This is also why the result type can be decided at the call site. `T` is both the type of the value passed to `close` and the type of the Promise.

But the Promise only settles when `close` is called. If you remove the overlay with `unmount` alone, the Promise never settles. This was raised as [issue #169](https://github.com/toss/overlay-kit/issues/169) and is still open.

Also, the Promise settles when closing starts, without waiting for the closing animation to finish. That's fine for a flow that gets confirmation and then calls an API, but for a flow that gets confirmation and then opens the next modal, the next modal comes up while the previous one is still disappearing.

## Reopening with the same id

While reading the reducer, I found one odd spot. If you close and then reopen with the same id, it throws away the newly passed JSX and reopens the old one as is.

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

If you open an overlay with an `overlayId`, `close` it, and reopen it with the same id, you hit this branch. The state returned here reuses the old `overlay` as is and never looks at the incoming `action.overlay`. The newly passed component isn't used anywhere.

Reading the code alone didn't make me sure, so I added a test to the library's repository. I opened two components that render different text, one after the other, with the same id.

```tsx
const ControllerA = ({ isOpen }: { isOpen: boolean }) => (isOpen ? <div data-testid="b">AAA</div> : null);
const ControllerB = ({ isOpen }: { isOpen: boolean }) => (isOpen ? <div data-testid="b">BBB</div> : null);

overlay.open(ControllerA, { overlayId: 'id-close' });
overlay.close('id-close');
overlay.open(ControllerB, { overlayId: 'id-close' });
```

| Steps | What showed on screen |
|---|---|
| Open A, `close` it, then reopen with B | `AAA`. B is discarded |
| Open A, `unmount` it, then reopen with B | `BBB`. Replaced correctly |
| Increment a counter to 1, `close`, then reopen | `1`. Component state is preserved |

The third row is behavior the docs describe as a feature, so it was expected. The problem is the first row.

Further down the same reducer, there's a comment and code saying that closing and reopening brings the overlay to the front. But the earlier branch returns first, so this code never runs. I opened two overlays stacked on top of each other, closed the one underneath, and reopened it, and the DOM order didn't change.

In mine, I left this situation up to an option. When reopening a modal of the same kind, the caller chooses whether to keep the existing one or replace it with new props. If they choose to replace, the existing Promise settles with `replaced`.

**The difference between the two designs is whether a modal is treated as data or as a function.** In my approach, the string key and props live in the store, so they can be swapped or updated later. overlay-kit stores the JSX function you pass as is, so once it's stored, there's no way to change its contents from outside.

## The cost of JSX at the call site

Writing JSX at the call site is not always better than the string key approach. It comes with three costs.

### Code splitting isn't the default

To write JSX at the call site, you have to import the modal component right there. If the modal is a heavy editing screen and few users press that button, its weight ships in the list screen's file too.

You can split it with `React.lazy`. When I tried it, the module wasn't loaded before `open`, and on opening, a loading screen showed first and then the content.

```tsx
const Heavy = React.lazy(() => import('./HeavyModal'));

overlay.open(({ isOpen, close }) => isOpen ? (
  <Suspense fallback={<Spinner />}><Heavy onClose={close} /></Suspense>
) : null);
```

The difference is in the default. In mine, every value in the key file is an `import()`, so the code is split automatically. With overlay-kit, you have to write it yourself at every call site.

### Where to call unmount

If you only call `close` and stop there, the overlay's data stays in memory. So the user has to decide when to call `unmount`. The official docs also give separate guidance for each design system on where to hook `unmount`.

For MUI and Mantine, you hook it to the callback that fires when the animation ends, and if there's no such callback, they suggest a timer as long as the animation. The very fact that the guidance is split per library is a cost of this design.

### Rendering at the Provider

Overlays are drawn right next to `OverlayProvider`. It doesn't use portals, so the same code runs in React Native too. In exchange, contexts provided deeper than `OverlayProvider` aren't visible inside overlays. If a modal relies on a router or form context, check this first.

## What declarative covers

I started this post by calling this interface declarative, yet `overlay.openAsync(...)` is plainly a function call.

The [React docs](https://react.dev/learn/reacting-to-input-with-state) describe the declarative approach as saying what you want to show, instead of turning parts of the UI on and off directly, and letting React update it. They also use an analogy: imperative is calling out every turn to the driver, and declarative is getting in a taxi and just saying where you're going. overlay-kit, as we saw, is the same. The caller writes one line, but inside, a procedure runs that sends an event and dispatches twice.

The overlay-kit docs call code that holds the open flag in `useState` and flips it in event handlers imperative. A [post on declarative code](https://toss.tech/article/frontend-declarative-code) on the Toss tech blog goes broader and calls code with a higher level of abstraction declarative.

I decided to narrow the word to mean that the caller doesn't write the closing code. The modal side decides when to close and what to keep around while it closes, and the caller only writes what to show and what it gets back as a result.

By this standard, code that uses `useState` to hold `isOpen`, and code that keeps an open list in a global store while the caller closes modals, are on the same side. Only the storage location differs; in both, the caller writes the closing code.

## Wrapping up

What I fixed in the code at work was not where the state is stored but who writes the closing code. Even with the global store, the state was already outside the component, but the opening and closing code was still on the caller's side. Only after switching to a single `await` line did the closing code move into the modal.

overlay-kit arrived at the same place and then went one step further. It has you write even what to show at the call site. That reads well, but in exchange the modal becomes a function, and once stored, it can't be changed from outside. That's also where the new JSX being ignored when you reopen with the same id comes from.

Handling modals by string key instead makes them data, so you can swap them, update them, and split the code, but the caller only knows a name.

The feeling that you like an interface is fairly trustworthy. But it's worth putting into words, at least once, exactly what that feeling points to. I hope you try doing that, at least once, for the library you're using now.

:::ref
- [repo] [desko27/react-call](https://github.com/desko27/react-call)
:::
