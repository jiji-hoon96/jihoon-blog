---
emoji: 🪟
title: 'overlay-kit'
seoTitle: 'overlay-kit：以声明式接口打开 React 模态框与 openAsync 核心结构'
date: '2026-09-21'
updatedAt: '2026-12-10'
categories: 前端 React 库
description: '把打开状态放在全局 store、由调用方负责开关的模态框，改成了一行 await。我还把接口相似的 overlay-kit 一直读到源码，整理了在调用处直接写 JSX 和用字符串 key 打开这两种方式各自得到了什么、又失去了什么。'
keywords: 'overlay-kit, React 模态框状态管理, 声明式接口, openAsync, useOverlay, Promise 模态框, React overlay, nice-modal-react'
locale: zh-CN
translationOf: '260921'
sourceHash: d2aedd220a07b1aa962b4ee538ad694b48a25bc39879da1f664ed3236140512a
---

这篇文章记录的是我修改公司里自己负责的页面中模态框代码的过程。原来的做法是把模态框是否打开放在全局 store 里，由打开模态框的一方自己关闭它。我把它改成了用一行 `await` 打开并拿到结果的方式。

修改期间，我把接口相似的 [overlay-kit](https://github.com/toss/overlay-kit) 一直读到了源码。这个过程中弄明白了两件事。

我改的不是状态放在哪里，而是关闭的代码由谁来写。另外，像 overlay-kit 那样在调用处直接写模态框的 JSX，读起来很舒服，但传进去的 JSX 会被存成函数，外部无法再修改。用同一个 id 重新打开时，新传入的 JSX 会被忽略，原因也在这里。

我喜欢声明式的代码。我认为弹出模态框、关闭它、在里面做异步处理，这些事交给模态框那一侧更好。

## 作为状态保存的模态框

我在[状态管理](/260518)一文中，把模态框是否打开当作最简单的局部状态例子。我写的是，它只在一个组件内部使用，外部既没必要知道，也没有权利知道。但当模态框多到几十种、会互相叠在一起弹出、还要把结果返回给调用方时，这个状态就不会老老实实待在组件里了。

我遇到的代码把已打开的模态框列表放在全局 store 里。因为是公司内部代码，下面的例子改了名字，只保留了结构。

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

用这段代码弹出一个模态框，调用方得写三样东西：打开的代码、接收结果的回调、关闭的代码。

打开函数必须从 store 里取出来，所以只能在组件内部拿到。于是，想在拦截 API 响应的地方或路由这类不能用 Hook 的地方弹出模态框，就得把这个函数当作参数一路传下去。

结果通过 `onSubmit` 和 `onClose` 两个回调返回。如果弹出模态框之后还有事要做，这些事就会进到回调里；连续弹出两个模态框，就会出现回调套回调。

关闭也由调用方负责。打开模态框的一方要记住模态框的类型，再用 `closePopup(PopupType.ADD_NOTE)` 关闭它。所以同一个常量会在一个函数里出现三次。就算写错成别的模态框的常量，因为类型相同，也能通过类型检查，结果关掉的是另一个模态框。

## 等待结果的接口

我的改法是用函数调用打开模态框，并让这个函数以 Promise 返回模态框结束时的结果。

```tsx
const result = await openModalAsync('ADD_NOTE', { itemId });
if (result.reason !== 'confirmed') return;

await saveNote(result.value);
```

这样一改，有三处变了。打开函数不再是 Hook，而是普通函数，在组件外也能调用。结果以返回值的形式回来，所以之后要做的事可以在同一个函数里接着写。关闭则由模态框自己完成。

Promise 只能结束一次。所以模态框以什么方式结束，必须全部装进这一个结果里，我把 `reason` 分成了五种：用户确认了、取消了、只是关掉了、被同类型的新模态框替换了，还是在清理整个页面时被强制关闭了。如果只用一个真假值，“取消”和“整个页面被清理”就会变成同一个值，而需要做善后处理的页面必须区分这两者。

反过来，如果 Promise 一直不结束，调用方就会永远等下去。回调不调用也不会出什么事，但 `await` 会一直卡在那里。所以每当出现一条把模态框从页面上撤下的新路径，都得确认这条路径也会结束 Promise。替换和强制关闭各自拥有一个 `reason`，原因就在这里。

## overlay-kit的调用处

在 overlay-kit 里打开模态框的代码长这样。

```tsx
const confirmed = await overlay.openAsync<boolean>(({ isOpen, close }) => (
  <ConfirmDialog
    open={isOpen}
    onConfirm={() => close(true)}
    onCancel={() => close(false)}
  />
));
```

我在这个接口里看到了三个优点。

第一，打开的是什么，在调用处就能看到。我做的那一套传的是 `'ADD_NOTE'` 这样的字符串 key，这个 key 对应哪个组件，由另一个文件掌握。那是一个把 key 和加载对应模态框的 `import()` 函数配成对的文件。

```tsx
export const modalImporters = {
  ADD_NOTE: () => import('.../add-note-modal'),
  CONFIRM: () => import('.../confirm-modal'),
  // 모달 종류만큼 이어진다
} as const;
```

overlay-kit 直接在那个位置写 JSX，所以读代码的人不用跳到别的文件，也知道会弹出什么。

第二，结果类型在调用处决定。`openAsync<boolean>` 里的 `boolean`，既是传给 `close` 的值的类型，也是 `await` 结果的类型。不需要为每个模态框单独声明并注册结果类型。

第三，关闭和移除是分开的。`close` 只把 `isOpen` 改成 `false`，组件仍然保留。真正移除它的是 `unmount`。

[官方文档](https://overlay-kit.slash.page/ko/docs/guides/introduction)说明，为了展示关闭动画，`close` 之后它仍会留在内存里。我做的那一套一关闭就立刻从列表里移除，所以关闭动画交给了 UI 库的组件。

## 从overlay.open到渲染

因为喜欢这个接口，我也读了它的内部。我很好奇，一个在组件外调用的函数，是怎样在 React 界面里画出模态框的。

### 事件与 reducer

`overlay.open` 不直接修改状态，而是发出一个事件。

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

接收事件的是包裹整个应用的 `OverlayProvider`。Provider 用 `useReducer` 保存 overlay 列表，事件到来时，就把新的 overlay `ADD` 进列表。这时 `isOpen` 设为 `false`。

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

然后在 overlay 挂到页面上的下一帧发送 `OPEN`，把 `isOpen` 改成 `true`。

```tsx
// packages/src/context/provider/content-overlay-controller.tsx
useEffect(() => {
  requestAnimationFrame(() => {
    overlayDispatch({ type: 'OPEN', overlayId });
  });
}, [overlayDispatch, overlayId]);
```

我原以为既然是在组件外打开的函数，状态也会在 React 外面。实际上状态在 Provider 内部的 `useReducer` 里，React 外面只有一条不保存状态的事件通道。overlay-kit 也曾经把状态挪到 React 外的 store 里，后来因为和 Suspense 配合得不好，又[改了回来](https://github.com/toss/overlay-kit/issues/148)。只把调用的位置放在外面，状态仍然留在 React 里面。

在调用方看来只是一行 `overlay.open()`，但内部有固定的顺序：发出事件，`ADD`，等一帧，再 `OPEN`。声明式的接口并没有让命令式代码消失，只是把它挪到了库的内部。

### 打开和关闭时的动画

等一帧再打开，以及把 `close` 和 `unmount` 分开，都出于同一个原因。CSS 动画只有在起始样子和结束样子都真正被画到页面上时才会运行。[MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_transitions/Using_CSS_transitions)也提醒说，刚添加的元素会被当作一开始就处于结束样子来处理。

所以打开和关闭时，各自的应对方法不同。

| | 打开时 | 关闭时 |
|---|---|---|
| 问题 | 没有起始样子 | 还没画出结束样子就消失了 |
| 解决办法 | 先以关闭状态挂上，下一帧再打开 | 只关掉 `isOpen`，之后再移除 |
| 知道时机的一方 | 库 | 使用者 |

打开只需要等一帧，所以由库来处理。关闭时，库无从知道动画要持续多久，所以使用者必须在动画结束后调用 `unmount`。

### 用Promise包裹的openAsync

`openAsync` 是在 `open` 外面包了一层。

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

它做的只是把传给模态框的 `close` 偷偷换掉。新的 `close` 接收一个值，结束 Promise 之后再调用原来的 `close`。结果类型能在调用处决定，原因也在这里。`T` 既是传给 `close` 的值的类型，也是 Promise 的类型。

不过，Promise 只有在调用 `close` 时才会结束。如果只用 `unmount` 移除 overlay，Promise 就永远不会结束。这个问题已经作为 [issue #169](https://github.com/toss/overlay-kit/issues/169) 提出，至今仍未关闭。

另外，Promise 不会等关闭动画结束，而是在开始关闭时就结束。如果是确认后调用 API 的流程，这没有关系；但如果是确认后打开下一个模态框的流程，前一个模态框还在消失，后一个就已经弹上来了。

## 用同一个id重新打开时

读 reducer 时，我发现了一处奇怪的地方。用同一个 id 关闭后再重新打开，它会丢掉新传入的 JSX，原样重新打开以前那个。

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

指定 `overlayId` 打开的 overlay，在 `close` 之后用同一个 id 重新打开，就会走进这个分支。这里返回的状态原样沿用以前的 `overlay`，完全不看新传入的 `action.overlay`。新传入的组件哪里都没有用到。

光读代码我还没有把握，于是在库的仓库里加了测试。我用同一个 id，先后打开了两个渲染不同文字的组件。

```tsx
const ControllerA = ({ isOpen }: { isOpen: boolean }) => (isOpen ? <div data-testid="b">AAA</div> : null);
const ControllerB = ({ isOpen }: { isOpen: boolean }) => (isOpen ? <div data-testid="b">BBB</div> : null);

overlay.open(ControllerA, { overlayId: 'id-close' });
overlay.close('id-close');
overlay.open(ControllerB, { overlayId: 'id-close' });
```

| 步骤 | 页面上显示的内容 |
|---|---|
| 打开 A，`close` 后再用 B 重新打开 | `AAA`。B 被丢弃 |
| 打开 A，`unmount` 后再用 B 重新打开 | `BBB`。正常替换 |
| 计数器加到 1，`close` 后重新打开 | `1`。组件状态被保留 |

第三行是文档作为功能来介绍的行为，符合预期。问题在第一行。

同一个 reducer 的后半部分，有注释和代码说关闭后重新打开会把它移到最前面。可是前面的分支先返回了，所以这段代码不会执行。我叠着打开两个 overlay，把压在下面的那个关闭后再重新打开，DOM 顺序并没有改变。

我做的那一套把这种情况留给了选项。重新打开同类型的模态框时，由调用方选择是保留已有的那个，还是换成新的 props。如果选择替换，原来的 Promise 会以 `replaced` 结束。

**两种设计的区别在于，把模态框当作数据来处理，还是当作函数来处理**。我的方式中，字符串 key 和 props 都在 store 里，所以之后可以替换或更新。overlay-kit 原样保存传入的 JSX 函数，一旦存进去，外部就没有办法修改它的内容。

## 调用处写JSX的代价

在调用处写 JSX 的方式，并不总是比字符串 key 的方式好。它要付出三项代价。

### 默认不做的代码分割

要在调用处写 JSX，就得在那个位置 import 模态框组件。如果模态框是一个很重的编辑页面，而点那个按钮的用户又很少，这份重量也会一起打进列表页面的文件里。

可以用 `React.lazy` 来拆分。我亲自试了一下，`open` 之前不会加载模块，打开时先显示加载界面，然后才出现正文。

```tsx
const Heavy = React.lazy(() => import('./HeavyModal'));

overlay.open(({ isOpen, close }) => isOpen ? (
  <Suspense fallback={<Spinner />}><Heavy onClose={close} /></Suspense>
) : null);
```

区别在于默认值。我做的那一套里，key 文件的值全都是 `import()`，所以代码会自动拆分。overlay-kit 则要在每个调用处自己写。

### 调用 unmount 的位置

如果只调用 `close` 就结束，overlay 的信息会留在内存里。所以 `unmount` 什么时候调用，得由使用者决定。官方文档也针对每个设计系统分别说明了应该在哪里调用 `unmount`。

MUI 和 Mantine 只要在动画结束时触发的回调里调用就行，如果没有这样的回调，文档建议设置一个和动画时长相同的定时器。说明要按库分开写，这件事本身就是这种设计的成本。

### 在 Provider 位置渲染

overlay 会画在 `OverlayProvider` 的旁边。它不使用 portal，所以在 React Native 里同样的代码也能运行。代价是，在 `OverlayProvider` 内层提供的 context，在 overlay 里看不到。如果模态框依赖路由或表单的 context，要先确认这一点。

## 声明式一词的范围

我在文章开头把这个接口称为声明式，可 `overlay.openAsync(...)` 怎么看都是一个函数调用。

[React 官方文档](https://react.dev/learn/reacting-to-input-with-state)把声明式的方式解释为：不直接开关界面的各个部分，而是说出想要展示的内容，由 React 自己去更新。文档还打了个比方：命令式是给开车的人逐个指路，声明式是坐上出租车只说目的地。前面看到的 overlay-kit 也是这样。调用方只写一行，但内部在执行发出事件、dispatch 两次的流程。

overlay-kit 的文档把用 `useState` 保存是否打开、在事件处理函数里切换的代码称为命令式。Toss 技术博客上[关于声明式代码的文章](https://toss.tech/article/frontend-declarative-code)范围更广，把抽象层次提高了的代码都称为声明式。

我决定把这个词收窄来用，意思是调用方不写关闭的代码。什么时候关闭、关闭期间留下什么，由模态框一侧决定，调用方只写要弹出什么、结果会拿到什么。

按这个标准看，用 `useState` 保存 `isOpen` 的代码，和把已打开列表放在全局 store、由调用方关闭的代码，属于同一边。只是保存的位置不同，关闭的代码都由调用方来写，这一点是一样的。

## 结语

我在公司代码里改的，不是状态的保存位置，而是关闭的代码由谁来写。用全局 store 的时候，状态其实已经在组件之外了，但打开和关闭的代码依然在调用方。直到改成一行 `await`，关闭的代码才进入了模态框内部。

overlay-kit 到达同一个地方之后，又往前走了一步。它让你连要弹出什么都写在调用处。读起来很舒服，但相应地，模态框变成了函数，一旦存进去，外部就无法修改。用同一个 id 重新打开时新 JSX 被忽略，也是由此而来。

反过来，用字符串 key 来处理，模态框就成了数据，可以替换、更新、拆分代码，但调用方只知道一个名字。

觉得一个接口用着顺手，这种感觉相当可靠。不过，这种感觉到底指的是什么，至少要用语言表达一次。希望你也对现在正在用的库试着这样做一次。

:::ref
- [repo] [desko27/react-call](https://github.com/desko27/react-call)
:::
