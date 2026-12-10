---
emoji: 🪟
title: 'overlay-kit'
seoTitle: 'overlay-kit, React 모달을 선언적으로 여는 인터페이스와 openAsync 코어 구조'
date: '2026-09-21'
updatedAt: '2026-12-10'
categories: 프론트엔드 React 라이브러리
description: '열림 여부를 전역 스토어에 두고 호출부가 열고 닫던 모달을 await 한 줄로 바꿨다. 비슷한 인터페이스인 overlay-kit 을 소스까지 읽고, 호출부에 JSX 를 쓰는 방식과 문자열 key 로 여는 방식이 각각 무엇을 얻고 잃는지 정리했다.'
keywords: 'overlay-kit, React 모달 상태 관리, 선언적 인터페이스, openAsync, useOverlay, Promise 모달, React 오버레이, nice-modal-react'
---

이 글은 회사에서 맡은 화면의 모달 코드를 고친 기록이다. 원래는 모달이 열렸는지를 전역 스토어에 두고, 모달을 연 쪽이 직접 닫았다. 이것을 `await` 한 줄로 열고 결과를 받는 방식으로 바꿨다.

고치는 동안 비슷한 인터페이스를 가진 [overlay-kit](https://github.com/toss/overlay-kit)을 소스 코드까지 읽어 봤다. 그러면서 알게 된 것은 두 가지다.

필자가 고친 것은 상태를 어디에 두느냐가 아니라 닫는 코드를 누가 쓰느냐였다. 그리고 overlay-kit 처럼 호출하는 자리에 모달 JSX 를 직접 쓰면 읽기는 좋지만, 넘긴 JSX 가 함수로 저장되어 바깥에서 바꿀 수 없다. 같은 id 로 다시 열면 새로 넘긴 JSX 가 무시되는 것도 그래서다.

필자는 선언적인 코드를 좋아한다. 모달을 띄우고 닫고 그 안에서 비동기 처리를 하는 일은 모달 쪽이 맡는 편이 낫다고 생각한다.

## 상태로 들고 있던 모달

필자는 [상태 관리](/260518) 글에서 모달이 열렸는지를 가장 단순한 지역 상태의 예로 들었다. 한 컴포넌트 안에서만 쓰고, 바깥에서는 알 필요도 알 권리도 없는 상태라고 썼다. 하지만 모달이 수십 종류가 되고, 서로 겹쳐 뜨고, 결과를 호출한 쪽으로 돌려줘야 하면 그 상태는 컴포넌트 안에 머물러 있지 않는다.

필자가 만난 코드는 열린 모달 목록을 전역 스토어에 두고 있었다. 사내 코드라 아래 예시는 이름을 바꿔 구조만 옮겼다.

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

이 코드는 모달 하나를 띄우는 데 호출하는 쪽이 세 가지를 써야 했다. 여는 코드, 결과를 받는 콜백, 닫는 코드다.

여는 함수는 스토어에서 꺼내 와야 하므로 컴포넌트 안에서만 얻을 수 있다. 그래서 API 응답을 가로채는 곳이나 라우터처럼 훅을 쓸 수 없는 곳에서 모달을 띄우려면, 이 함수를 인자로 넘겨 내려보내야 했다.

결과는 `onSubmit` 과 `onClose` 두 콜백으로 돌아온다. 모달을 띄운 뒤에 할 일이 있으면 그 일이 콜백 안으로 들어가고, 모달을 두 개 연달아 띄우면 콜백 안에 콜백이 생긴다.

닫는 것도 호출하는 쪽이 한다. 모달을 연 쪽이 모달 종류를 기억했다가 `closePopup(PopupType.ADD_NOTE)` 로 닫는다. 그래서 같은 상수가 한 함수 안에 세 번 나온다. 다른 모달의 상수를 잘못 적어도 같은 타입이라 타입 검사를 통과하고, 엉뚱한 모달이 닫힌다.

## 결과를 기다리는 인터페이스

필자가 고친 방식은 모달을 함수 호출로 열고, 그 함수가 모달이 끝난 결과를 Promise 로 돌려주게 하는 것이다.

```tsx
const result = await openModalAsync('ADD_NOTE', { itemId });
if (result.reason !== 'confirmed') return;

await saveNote(result.value);
```

이렇게 바꾸자 세 가지가 달라졌다. 여는 함수가 훅이 아닌 일반 함수가 되어 컴포넌트 밖에서도 부를 수 있다. 결과가 반환값으로 오니 그 뒤에 할 일을 같은 함수 안에 이어서 쓸 수 있다. 닫는 일은 모달이 직접 한다.

Promise 는 한 번만 끝난다. 그래서 모달이 어떻게 끝났는지를 그 결과 하나에 다 담아야 했고, `reason` 을 다섯 가지로 나눴다. 사용자가 확인했는지, 취소했는지, 그냥 닫았는지, 같은 종류의 새 모달로 바뀌었는지, 화면 전체를 정리하면서 강제로 닫혔는지다. 참과 거짓 하나로만 두면 "취소" 와 "화면이 통째로 정리됨" 이 같은 값이 되는데, 뒤처리가 필요한 화면에서는 둘을 구분해야 했다.

반대로 Promise 를 끝내 주지 않으면 호출한 쪽은 영원히 기다린다. 콜백은 안 불러도 아무 일이 없지만 `await` 는 멈춘 채로 남는다. 그래서 모달을 화면에서 걷어 내는 경로가 생길 때마다 그 경로도 Promise 를 끝내는지 확인해야 했다. 교체와 강제 종료가 각자 `reason` 을 하나씩 가진 이유다.

## overlay-kit의 호출부

overlay-kit 에서 모달을 여는 코드는 이렇게 생겼다.

```tsx
const confirmed = await overlay.openAsync<boolean>(({ isOpen, close }) => (
  <ConfirmDialog
    open={isOpen}
    onConfirm={() => close(true)}
    onCancel={() => close(false)}
  />
));
```

필자는 이 인터페이스에서 좋은 점을 세 가지 봤다.

첫째, 무엇이 열리는지가 호출하는 자리에 보인다. 필자가 만든 쪽은 `'ADD_NOTE'` 라는 문자열 key 를 넘기고, 그 key 가 어떤 컴포넌트인지는 별도 파일이 안다. key 와 그 모달을 불러오는 `import()` 함수를 짝지어 둔 파일이다.

```tsx
export const modalImporters = {
  ADD_NOTE: () => import('.../add-note-modal'),
  CONFIRM: () => import('.../confirm-modal'),
  // 모달 종류만큼 이어진다
} as const;
```

overlay-kit 은 그 자리에 JSX 를 직접 쓰므로, 코드를 읽는 사람이 다른 파일로 이동하지 않아도 무엇이 뜨는지 안다.

둘째, 결과 타입을 호출하는 자리에서 정한다. `openAsync<boolean>` 의 `boolean` 이 곧 `close` 에 넘기는 값의 타입이고 `await` 결과의 타입이다. 모달마다 결과 타입을 따로 선언해 등록할 필요가 없다.

셋째, 닫기와 지우기가 나뉘어 있다. `close` 는 `isOpen` 만 `false` 로 바꾸고 컴포넌트는 그대로 둔다. 실제로 지우는 것은 `unmount` 다.

[공식 문서](https://overlay-kit.slash.page/ko/docs/guides/introduction)는 닫히는 애니메이션을 보여 주려고 `close` 뒤에도 메모리에 남겨 둔다고 설명한다. 필자가 만든 쪽은 닫으면 바로 목록에서 빠지므로, 닫는 애니메이션을 UI 라이브러리의 컴포넌트에 맡기고 있다.

## overlay.open에서 렌더까지

인터페이스가 마음에 들어서 안쪽도 읽어 봤다. 컴포넌트 밖에서 부르는 함수 하나가 어떻게 React 화면 안에 모달을 그리는지 궁금했다.

### 이벤트와 리듀서

`overlay.open` 은 상태를 직접 바꾸지 않고 이벤트를 하나 보낸다.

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

이벤트를 받는 쪽은 앱을 감싸는 `OverlayProvider` 다. Provider 는 `useReducer` 로 오버레이 목록을 들고 있고, 이벤트가 오면 목록에 새 오버레이를 `ADD` 한다. 이때 `isOpen` 은 `false` 로 넣는다.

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

그리고 오버레이가 화면에 붙은 다음 프레임에 `OPEN` 을 보내 `isOpen` 을 `true` 로 바꾼다.

```tsx
// packages/src/context/provider/content-overlay-controller.tsx
useEffect(() => {
  requestAnimationFrame(() => {
    overlayDispatch({ type: 'OPEN', overlayId });
  });
}, [overlayDispatch, overlayId]);
```

필자는 컴포넌트 밖에서 여는 함수니까 상태도 React 밖에 있을 줄 알았다. 실제로는 Provider 안의 `useReducer` 에 있고, React 밖에 있는 것은 상태를 들지 않는 이벤트 통로뿐이다. overlay-kit 도 한때 상태를 React 밖 스토어로 옮겼다가 Suspense 와 잘 맞지 않아 [다시 되돌렸다](https://github.com/toss/overlay-kit/issues/148). 부르는 자리만 밖에 두고 상태는 React 안에 둔 것이다.

호출하는 쪽에서는 `overlay.open()` 한 줄이지만, 안에서는 이벤트를 보내고, `ADD` 하고, 한 프레임 기다렸다가 `OPEN` 하는 순서가 정해져 있다. 선언적인 인터페이스라고 해서 명령형 코드가 사라진 것은 아니고, 라이브러리 안쪽으로 옮겨 간 것이다.

### 열고 닫을 때의 애니메이션

한 프레임 기다렸다 여는 것과 `close` 와 `unmount` 를 나눈 것은 같은 이유에서 나왔다. CSS 애니메이션은 시작 모습과 끝 모습이 둘 다 실제로 화면에 그려져야 돈다. [MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_transitions/Using_CSS_transitions)도 막 추가한 요소는 처음부터 끝 모습이었던 것처럼 처리된다고 경고한다.

그래서 열 때와 닫을 때 각각 막는 방법이 다르다.

| | 열 때 | 닫을 때 |
|---|---|---|
| 문제 | 시작 모습이 없다 | 끝 모습을 그리기 전에 사라진다 |
| 해법 | 닫힌 채로 먼저 붙이고 다음 프레임에 연다 | `isOpen` 만 끄고 나중에 지운다 |
| 타이밍을 아는 쪽 | 라이브러리 | 사용자 |

여는 쪽은 한 프레임만 기다리면 되니 라이브러리가 처리한다. 닫는 쪽은 애니메이션이 얼마나 걸리는지 라이브러리가 알 수 없으므로, 사용자가 애니메이션이 끝난 뒤 `unmount` 를 불러야 한다.

### Promise로 감싼 openAsync

`openAsync` 는 `open` 을 한 겹 감싼 것이다.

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

모달에 넘기는 `close` 를 바꿔치기하는 것이 전부다. 새 `close` 는 값을 받아 Promise 를 끝낸 뒤 원래 `close` 를 부른다. 결과 타입을 호출하는 자리에서 정할 수 있는 이유도 여기 있다. `T` 가 `close` 에 넘기는 값의 타입이자 Promise 의 타입이다.

다만 Promise 는 `close` 를 부를 때만 끝난다. 오버레이를 `unmount` 로만 지우면 Promise 는 영원히 끝나지 않는다. 이 문제는 [이슈 #169](https://github.com/toss/overlay-kit/issues/169)로 올라와 있고 아직 열려 있다.

또 Promise 는 닫는 애니메이션이 끝나기를 기다리지 않고 닫기 시작할 때 끝난다. 확인을 받고 API 를 부르는 흐름이면 상관없지만, 확인을 받고 다음 모달을 여는 흐름이면 앞 모달이 사라지는 동안 뒤 모달이 올라온다.

## 같은 id로 다시 열었을 때

리듀서를 읽다가 이상한 곳을 하나 발견했다. 같은 id 로 닫았다가 다시 열면, 새로 넘긴 JSX 를 버리고 예전 것을 그대로 다시 연다.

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

`overlayId` 를 지정해 연 오버레이를 `close` 한 뒤 같은 id 로 다시 열면 이 분기를 탄다. 여기서 돌려주는 상태는 예전 `overlay` 를 그대로 쓰고, 새로 들어온 `action.overlay` 는 보지 않는다. 새로 넘긴 컴포넌트는 어디에도 쓰이지 않는다.

코드만 읽고는 확신이 서지 않아 라이브러리 저장소에 테스트를 붙여 봤다. 서로 다른 글자를 그리는 컴포넌트 둘을 같은 id 로 차례로 열었다.

```tsx
const ControllerA = ({ isOpen }: { isOpen: boolean }) => (isOpen ? <div data-testid="b">AAA</div> : null);
const ControllerB = ({ isOpen }: { isOpen: boolean }) => (isOpen ? <div data-testid="b">BBB</div> : null);

overlay.open(ControllerA, { overlayId: 'id-close' });
overlay.close('id-close');
overlay.open(ControllerB, { overlayId: 'id-close' });
```

| 절차 | 화면에 나온 것 |
|---|---|
| A 를 열고 `close` 한 뒤 B 로 다시 열기 | `AAA`. B 가 버려진다 |
| A 를 열고 `unmount` 한 뒤 B 로 다시 열기 | `BBB`. 제대로 바뀐다 |
| 카운터를 1 올리고 `close` 한 뒤 다시 열기 | `1`. 컴포넌트 상태가 남아 있다 |

세 번째 줄은 문서가 기능으로 설명하는 동작이라 예상대로다. 문제는 첫 줄이다.

같은 리듀서 뒷부분에는 닫았다가 다시 열면 맨 앞으로 가져온다는 주석과 코드가 있다. 그런데 앞의 분기가 먼저 끝나 버려서 이 코드는 실행되지 않는다. 오버레이 둘을 겹쳐 열고 뒤에 깔린 쪽을 닫았다 다시 열어 봤더니 DOM 순서가 바뀌지 않았다.

필자가 만든 쪽은 이 상황을 옵션으로 열어 두었다. 같은 종류의 모달을 다시 열 때 기존 것을 둘지 새 props 로 바꿀지 호출하는 쪽이 고른다. 바꾸기를 고르면 기존 Promise 는 `replaced` 로 끝난다.

**두 설계의 차이는 모달을 데이터로 다루느냐 함수로 다루느냐에 있다.** 필자의 방식은 문자열 key 와 props 가 스토어에 있으니 나중에 바꾸거나 갱신할 수 있다. overlay-kit 은 넘긴 JSX 함수를 그대로 저장하므로, 한 번 저장되면 바깥에서 그 내용을 바꿀 방법이 없다.

## 호출부 JSX의 대가

호출하는 자리에 JSX 를 쓰는 방식이 문자열 key 방식보다 늘 낫지는 않다. 치르는 값이 셋 있다.

### 기본으로 되지 않는 코드 분할

호출하는 자리에 JSX 를 쓰려면 그 자리에서 모달 컴포넌트를 import 해야 한다. 모달이 무거운 편집 화면이고 그 버튼을 누르는 사용자가 적다면, 그 무게가 목록 화면의 파일에 같이 실린다.

`React.lazy` 로 나눌 수는 있다. 직접 해 보니 `open` 전에는 모듈을 불러오지 않았고, 열었을 때 로딩 화면이 먼저 뜬 뒤 본문이 나왔다.

```tsx
const Heavy = React.lazy(() => import('./HeavyModal'));

overlay.open(({ isOpen, close }) => isOpen ? (
  <Suspense fallback={<Spinner />}><Heavy onClose={close} /></Suspense>
) : null);
```

차이는 기본값에 있다. 필자가 만든 쪽은 key 파일의 값이 전부 `import()` 라서 코드가 자동으로 나뉜다. overlay-kit 은 호출하는 자리마다 직접 써야 한다.

### unmount 를 부르는 자리

`close` 만 부르고 끝내면 오버레이 정보가 메모리에 남는다. 그래서 `unmount` 를 언제 부를지 사용자가 정해야 한다. 공식 문서도 디자인 시스템마다 어디에 `unmount` 를 걸어야 하는지 따로 안내한다.

MUI 와 Mantine 은 애니메이션이 끝났을 때 불리는 콜백에 걸면 되고, 그런 콜백이 없으면 애니메이션 길이만큼 타이머를 두라고 한다. 안내가 라이브러리별로 나뉘어 있다는 것 자체가 이 설계의 비용이다.

### Provider 자리의 렌더

오버레이는 `OverlayProvider` 바로 옆에 그려진다. 포털을 쓰지 않아서 React Native 에서도 같은 코드가 돈다. 대신 `OverlayProvider` 보다 안쪽에서 제공한 컨텍스트는 오버레이 안에서 보이지 않는다. 라우터나 폼 컨텍스트에 기대는 모달이라면 이 점을 먼저 확인해야 한다.

## 선언적이라는 말의 범위

필자는 이 인터페이스를 선언적이라고 부르며 글을 시작했는데, `overlay.openAsync(...)` 는 누가 봐도 함수 호출이다.

[React 공식 문서](https://react.dev/learn/reacting-to-input-with-state)는 선언적인 방식을 화면을 직접 켜고 끄는 대신 보여 주고 싶은 것을 말하면 React 가 알아서 바꾸는 방식이라고 설명한다. 명령형은 차에 탄 사람에게 길을 하나하나 불러 주는 것이고, 선언적인 방식은 택시를 타고 목적지만 말하는 것이라는 비유도 든다. 앞에서 본 overlay-kit 도 그렇다. 호출하는 쪽은 한 줄이지만, 안에서는 이벤트를 보내고 두 번 dispatch 하는 절차가 돈다.

overlay-kit 문서는 `useState` 로 열림 여부를 들고 이벤트 핸들러에서 뒤집는 코드를 명령형이라고 부른다. 토스 기술 블로그의 [선언적인 코드에 대한 글](https://toss.tech/article/frontend-declarative-code)은 더 넓게, 추상화 수준이 높아진 코드를 선언적이라고 부른다.

필자는 이 말을 호출하는 쪽이 닫는 코드를 쓰지 않는다는 뜻으로 좁혀 쓰기로 했다. 언제 닫을지, 닫히는 동안 무엇을 남길지는 모달 쪽이 정하고, 호출하는 쪽은 무엇을 띄울지와 결과로 무엇을 받을지만 적는다.

이 기준으로 보면 `useState` 로 `isOpen` 을 들고 있는 코드와, 전역 스토어에 열린 목록을 두고 호출하는 쪽이 닫는 코드는 같은 편이다. 저장 위치만 다르고 닫는 코드를 호출하는 쪽이 쓴다는 점은 같다.

## 마치며

필자가 회사 코드에서 고친 것은 상태의 저장 위치가 아니라 닫는 코드를 누가 쓰느냐였다. 전역 스토어를 쓸 때도 상태는 이미 컴포넌트 밖에 있었지만, 열고 닫는 코드는 여전히 호출하는 쪽에 있었다. `await` 한 줄로 바꾼 뒤에야 닫는 코드가 모달 안으로 들어갔다.

overlay-kit 은 같은 곳에 도착한 뒤 한 걸음 더 갔다. 무엇을 띄울지까지 호출하는 자리에 쓰게 한 것이다. 읽기에는 좋지만, 그만큼 모달이 함수가 되어 한 번 저장되면 바깥에서 바꿀 수 없다. 같은 id 로 다시 열 때 새 JSX 가 무시되는 것도 여기서 나온다.

반대로 문자열 key 로 다루면 모달이 데이터가 되어 바꾸고 갱신하고 코드를 나눌 수 있지만, 호출하는 쪽은 이름만 알게 된다.

인터페이스가 마음에 든다는 느낌은 꽤 믿을 만하다. 다만 그 느낌이 정확히 무엇을 가리키는지 한 번은 말로 옮겨 봐야 한다. 지금 쓰고 있는 라이브러리에 대해서도 한 번쯤 그렇게 해 보기를 바란다.

:::ref
- [repo] [desko27/react-call](https://github.com/desko27/react-call)
:::
