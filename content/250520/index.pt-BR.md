---
emoji: ⚛️
title: 'Dominando o React Fiber por completo'
seoTitle: "React Fiber: arquitetura e renderização concorrente"
date: '2025-05-20'
updatedAt: '2026-12-10'
categories: frontend React
description: "Por que o React Fiber surgiu e como um nó Fiber permite pausar e retomar o render, seguindo o código do React: duas árvores, Lanes, render e commit."
keywords: "React Fiber, arquitetura React Fiber, Stack Reconciler, Concurrent Mode, concorrência no React 18, useTransition, useDeferredValue, Suspense, renderização do React, análise do código-fonte do React, Virtual DOM, Reconciliation, prioridade de Lane, entrevista de frontend"
locale: pt-BR
translationOf: '250520'
sourceHash: 9a6857635a923c99cb623b6747ab4619fa8e1e0566aef7c76765ba9bada82f0c
---

Se você começou com React há pouco tempo, muito provavelmente já ouviu o termo "Fiber" pelo menos uma vez. É um assunto que aparece bastante em entrevistas, então a explicação "divide o trabalho em unidades" talvez soe familiar. Mas muita gente não sabe direito por que o Fiber foi introduzido, como o React funcionava antes dele, nem como o Fiber é projetado.

Este artigo percorre essas três coisas seguindo o código-fonte do React. Em uma linha: o Fiber é uma estrutura que troca o render recursivo por um loop e anota até onde chegou em um objeto chamado nó Fiber, para que o render possa pausar e retomar.

No começo eu também conhecia o Fiber só como uma pergunta clássica de entrevista e achava que a definição de uma linha era tudo. Só depois de mergulhar no código-fonte percebi que o Fiber é a estrutura que move todo o render do React.

## O Stack Reconciler antes do Fiber

Até o React 15, o Stack Reconciler cuidava do render. Como o nome diz, ele percorre a árvore de componentes de cima para baixo com chamadas recursivas, então, depois que o render começava, ele não podia parar até chegar ao fim da árvore.

Isso trazia estes limites.

- **Sem pausa durante o render**: A árvore inteira tinha de ser processada de uma vez, então, em uma tela complexa, o navegador não conseguia fazer mais nada nesse meio-tempo
- **Sem prioridades**: Toda atualização era tratada do mesmo jeito, fosse um clique em um botão ou uma atualização de dados em segundo plano
- **Difícil acompanhar animações**: Para a tela se mover com fluidez, o trabalho precisa terminar dentro de um frame, e o render recursivo não conseguia garantir isso
- **O app inteiro para em caso de erro**: Se um erro acontecia em qualquer parte da árvore, o app inteiro parava

O time do React pensou em uma nova forma de executar o trabalho que pudesse dividi-lo, dar prioridades e, quando necessário, pausar e retomar. O que saiu disso foi o Fiber. O ponto de partida do design é o documento [react-fiber-architecture](https://github.com/acdlite/react-fiber-architecture), escrito por Andrew Clark. (Parece que ele entrou no time do React pouco depois de escrevê-lo.)

## A diferença entre Stack e Fiber

A abordagem Stack entra direto em uma chamada recursiva quando encontra um componente filho.

```jsx
function renderComponent(component) {
  const element = component.render();
  element.props.children.forEach(child => renderComponent(child)); // 재귀 호출
}
```

Chamadas recursivas se acumulam na pilha de chamadas do JavaScript. Quando a árvore é profunda, a pilha de chamadas fica profunda, e até todas essas chamadas terminarem, a thread principal do navegador não consegue fazer mais nada. É por isso que a tela trava quando o render fica profundo. Dá para ver isso no vídeo abaixo.

<video width="640" height="480" controls>
  <source src="/content/250520/stack.mov" type="video/mp4">
</video>

O Fiber trocou a recursão por um loop. O "até onde já cheguei", que antes ficava por conta da pilha de chamadas, é anotado em um objeto comum chamado nó Fiber. Um objeto continua existindo mesmo depois que a chamada de função termina, então dá para pausar a qualquer momento e retomar a partir daquele nó.

```jsx
function performWork(deadline) {
  while (nextUnitOfWork && deadline.timeRemaining() > 5) {
    nextUnitOfWork = performUnitOfWork(nextUnitOfWork);
  }
  requestIdleCallback(performWork); // 나눠서 실행
}
```

O loop `while` processa uma unidade de trabalho por vez e, quando o tempo fica curto, sai do loop e devolve a vez ao navegador. É por isso que o React consegue responder a entradas do usuário, como um clique em um botão, mesmo no meio de um render.

<video width="640" height="480" controls>
  <source src="/content/250520/fiber.mov" type="video/mp4">
</video>

Esse código usa `requestIdleCallback` para mostrar o conceito; o React de verdade não usa essa função. Ela só é chamada quando o navegador está ocioso, então, em uma página com a thread principal ocupada, o trabalho do React poderia continuar sendo adiado, na minha avaliação. Na prática, o pacote Scheduler do React agenda o próximo trabalho com `MessageChannel`. Expliquei o motivo separadamente em [Por que o React usa MessageChannel](/250515).

Se quiser comparar você mesmo como as duas abordagens se comportam, clique <a href="https://animated-lollipop-2b6cbb.netlify.app/" target="_blank" rel="noopener noreferrer">aqui</a>.

O documento de Andrew Clark resume os objetivos do Fiber assim.

- Pausar o trabalho e voltar a ele depois
- Dar prioridades diferentes a cada tipo de trabalho
- Reaproveitar trabalho já concluído
- Descartar trabalho que não é mais necessário

## A estrutura de um nó Fiber

Um nó Fiber é um objeto que anota, para um componente, "o quê, até onde e com que urgência" ele precisa ser processado. O time do React não documentou oficialmente a estrutura interna, então vamos ver só os campos principais com base no documento de Andrew Clark e no código-fonte do React (`ReactFiber.js`).

### ReactElement e FiberNode

Primeiro é preciso distinguir ReactElement e FiberNode. Os dois costumam ser confundidos, mas fazem trabalhos diferentes.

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

Um ReactElement é só uma planta que diz "desenhe este componente com estas props". Ele não guarda estado nem o progresso do render.

Um FiberNode é a unidade de trabalho que o React monta a partir dessa planta. É aqui que fica a informação necessária para fazer o render avançar: estado, ligações com filhos e pai, prioridade. Se o componente é uma função, uma classe ou uma tag HTML como `div` também fica registrado como um número chamado `tag`, e o React olha esse valor para decidir o que fazer.

### type e key

`type` é o primeiro valor que o React olha ao comparar com o render anterior.

- Se antes era um `div` e agora também é um `div`, o React reaproveita aquele nó Fiber e só troca as props
- Se antes era um `div` e agora é um `span`, ele descarta o Fiber antigo e cria um novo

`key` é usado principalmente ao renderizar listas. Sem key, quando a ordem dos itens muda, o React não consegue saber qual item foi para onde. Aí ele pode mexer no DOM mais do que o necessário, ou o estado de um componente pode ficar no item errado ou sumir.

### child, sibling, return

Esses três campos são o motivo pelo qual o Fiber consegue percorrer a árvore sem recursão.

```js
function 부모() {
  return [<자식1/>, <자식2/>];
}
```

- **child**: Aponta para o primeiro filho. No exemplo acima, o child de `부모` é `<자식1/>`
- **sibling**: Aponta para o próximo irmão com o mesmo pai. O sibling de `<자식1/>` é `<자식2/>`
- **return**: Aponta para o pai ao qual voltar depois que o processamento termina. O return de `<자식1/>` e de `<자식2/>` é `부모`

Uma árvore comum guardaria os filhos em um array (`children[]`), mas o Fiber os transforma de propósito em uma lista ligada que segue em uma só direção. Com um array, ao pausar e recomeçar, seria preciso lembrar à parte até qual filho já foi processado. Com uma lista ligada, basta lembrar o nó atual para continuar dali.

Com essa estrutura, o React percorre a árvore em profundidade. Desce seguindo child; quando não há mais para onde descer, passa para sibling; e, se também não houver irmãos, sobe para o pai seguindo return.

### pendingProps e memoizedProps

`pendingProps` são as props novas que chegam neste render, e `memoizedProps` são as props usadas no render anterior.

Se as duas forem iguais, o React considera que nada mudou nesse componente e reaproveita o resultado anterior do jeito que está. Pular assim se chama bailout.

Do mesmo jeito, `memoizedState` guarda o estado dos hooks, e `updateQueue` guarda as chamadas de `setState` que ainda não foram processadas. `stateNode` aponta para o alvo real: o nó do DOM real para uma tag como `div`, ou a instância para um componente de classe.

## A árvore current e a árvore workInProgress

O React mantém duas árvores Fiber: a árvore current, que é o que está desenhado na tela agora, e a árvore workInProgress, que prepara a próxima tela.

É o mesmo truque que os videogames usam para evitar que a tela pisque. Se você desenha direto na tela visível, o usuário vê uma tela pela metade. Então você termina de desenhar a próxima tela onde ninguém vê e troca tudo de uma vez. Isso se chama double buffering.

O React também faz todas as mudanças na árvore workInProgress. Quando o trabalho termina, a linha única `root.current = finishedWork` troca as duas árvores. Por isso, mesmo que o render pare no meio, a tela que o usuário vê não quebra.

Os nós na mesma posição das duas árvores apontam um para o outro pelo campo `alternate`.

```js
currentFiber.alternate === workInProgressFiber;
workInProgressFiber.alternate === currentFiber;
```

O React não cria objetos Fiber novos a cada render; ele reaproveita o objeto da vez anterior, ligado por `alternate`.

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

Ele só cria objetos novos no primeiro render; depois disso, apenas coloca os valores que mudaram no objeto que já existe. O nó do DOM real (`stateNode`) é compartilhado pelas duas árvores. Como os objetos não são criados de novo toda vez, a carga de limpeza de memória diminui.

## Prioridade de Lane

O Fiber atribui uma prioridade a cada atualização e processa primeiro as urgentes. Lane é o jeito de representar essa prioridade.

O Fiber inicial representava a prioridade com um único número. Com um único número era difícil fazer coisas como "escolher só estas atualizações e processá-las primeiro". Por isso Andrew Clark introduziu o Lane no [PR #18796](https://github.com/facebook/react/pull/18796).

Lanes são parecidas com as faixas de uma rodovia. Cada faixa tem um uso, como a faixa de ultrapassagem ou a faixa normal, e os veículos (atualizações) entram na faixa que combina com eles. O sistema de controle (o scheduler) decide qual faixa anda primeiro.

O React representa essas faixas com um único bit de um número.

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

Quanto mais à direita o bit, mais urgente. Para tratar várias atualizações como um grupo, os bits são combinados com OR, e para saber se uma atualização está nesse grupo basta um AND. Assim dá para escolher rápido o que processar em seguida.

Ter prioridade baixa não significa ser adiado para sempre. Cada Lane tem um tempo de espera definido e, quando esse tempo passa, o trabalho não é mais adiado e é processado na hora.

## O output do Fiber

O output desta seção é um conceito que o documento de Andrew Clark usa para explicar o Fiber. Não existe um campo chamado `output` no código atual do React, mas essa explicação facilita ver como os resultados do render se juntam de baixo para cima.

O output é a informação de nó DOM que pode ser anexada ao DOM real. Só as tags HTML como `div` e `img`, ou seja, os componentes host, produzem esse output.

```jsx
// 사용자 정의 컴포넌트: output 없음
function 아바타() {
  return <img src="profile.jpg" />;
}

// 호스트 컴포넌트: output 생성
<img src="profile.jpg" />
<div className="프로필" />
```

O navegador não sabe o que é `<아바타/>`. Componentes que o usuário escreve precisam, no fim, virar tags HTML para que o navegador os entenda. Vamos ver isso com o componente abaixo.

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

A árvore Fiber e o output que esses componentes produzem ficam assim.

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

O output se junta de baixo para cima. Os `img`, `h2` e `p` lá embaixo geram primeiro a informação do DOM, e o `div` acima deles reúne o output dos filhos. Componentes de usuário não têm output próprio, então repassam para cima o dos filhos do jeito que está.

```js
// 사용자 정의 컴포넌트는 자식의 출력을 위로 전달
아바타_fiber.output = img_fiber.output;
유저정보_fiber.output = 유저정보_div_fiber.output;
프로필_fiber.output = 프로필_div_fiber.output;
```

## Work Loop

O lugar onde o trabalho é de fato dividido é o Work Loop de `ReactFiberWorkLoop.js`. O React usa dois tipos de loop, conforme a situação.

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

`workLoopSync` não para até não sobrar nenhum Fiber. `workLoopConcurrentByScheduler` pergunta ao Scheduler com `shouldYield()` a cada Fiber processado e sai do loop quando ele manda ceder. O Scheduler responde olhando se já se passaram 5ms desde que este trabalho começou.

Ele consegue parar aqui porque o próximo Fiber a processar fica guardado na variável `workInProgress`. Na próxima vez que o loop rodar, ele continua a partir desse nó.

A função que processa um único Fiber é `performUnitOfWork`.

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

`beginWork` processa o nó atual e devolve o primeiro filho. Se houver filho, a próxima vez é dele; se não, `completeUnitOfWork` finaliza este nó. Depois de finalizar, vai para o irmão se houver um, ou sobe para o pai se não houver. Esse código é a ordem de percorrer child, sibling e return que vimos antes.

## Render Phase e Commit Phase

O render do Fiber se divide em duas fases. Na Render Phase ele calcula o que precisa mudar, e na Commit Phase aplica esse resultado ao DOM real de uma só vez. O cálculo pode pausar; a aplicação, não.

Clique na imagem abaixo para ver você mesmo em que ordem o Fiber funciona.

[![Demo visual que mostra passo a passo a ordem em que o React Fiber funciona](/content/250520/2.png)](https://storied-centaur-55230f.netlify.app/)

### Render Phase

A Render Phase só calcula quais mudanças a tela precisa e não mexe no DOM. Por isso, não importa quando ela pause e recomece, o usuário nunca vê uma tela mudada pela metade.

Os `beginWork` e `completeWork` que vimos antes cuidam desta fase.

- **beginWork**: Na descida, faz o trabalho que combina com o tipo de Fiber e cria e liga os Fibers filhos. Se as props e o context forem os mesmos da vez anterior, pula inteira a árvore abaixo
- **completeWork**: Na subida, finaliza. Se for uma tag HTML, cria o nó do DOM e vai reunindo em direção ao pai o que será preciso fazer no commit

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

Graças a `completeWork` reunir o que precisa ser feito, a Commit Phase pode pular inteiras as partes em que nada mudou.

### Commit Phase

A Commit Phase aplica ao DOM real as mudanças calculadas. Para que o usuário não veja uma tela mudada pela metade, depois que começa ela não para até o fim. A ordem é esta:

1. **Antes de mudar o DOM**: Lê valores de antes da mudança, como a posição de rolagem. `getSnapshotBeforeUpdate` roda aqui
2. **Mudanças no DOM**: Insere, altera e remove nós. `componentWillUnmount` também roda nesse momento
3. **Troca de árvores**: Com `root.current = finishedWork`, a árvore workInProgress vira a árvore current
4. **Layout**: Com base no DOM já alterado, rodam `componentDidMount`, `componentDidUpdate` e `useLayoutEffect`
5. **Passive**: `useEffect` é agendado à parte e roda depois. Assim o navegador pode pintar a tela primeiro

Há um motivo para a troca de árvores ficar entre 2 e 4. `componentWillUnmount` precisa ler a árvore anterior, e `componentDidMount` precisa ler a árvore nova.

## Recursos construídos sobre o Fiber

Os recursos concorrentes do React 18 em diante rodam todos sobre a estrutura que vimos até aqui.

Uma atualização envolvida em `startTransition(() => setState(...))` recebe uma Transition Lane de baixa prioridade. Se, durante esse render, chegar uma atualização urgente, como uma entrada do usuário, o React para o render que estava fazendo e processa primeiro a urgente. O trabalho interrompido só existia na árvore workInProgress, então a tela que o usuário vê continua igual. Com `isPending` dá para saber que ainda não terminou, então você pode mostrar um indicador de carregamento.

`useDeferredValue` segue o mesmo princípio. A diferença é que ele é usado do lado que recebe um valor, não do lado que envia a atualização. Por exemplo, o texto de uma caixa de busca muda na hora, e a lista de resultados é desenhada depois.

Quando um componente dentro de `<Suspense>` espera por dados, o React sobe por return até encontrar a fronteira de Suspense mais próxima e mostra o fallback ali. Enquanto isso, os nós irmãos podem continuar renderizando. É graças à estrutura de lista ligada, que permite passar direto para sibling.

## Para fechar

O React Fiber é uma estrutura que troca a recursão por um loop e anota até onde chegou em um objeto chamado nó Fiber, para que o render possa pausar e retomar.

Em cima disso se empilham, um após o outro, uma árvore ligada como lista ligada, o jeito de alternar entre duas árvores, a prioridade de Lane, e um Render que pode pausar e um Commit que não para. Tudo isso existe para responder mais rápido à entrada do usuário.

A implementação interna do Fiber muda a cada versão do React, então o código deste artigo também é um retrato de um momento específico. Mas acredito que a ideia de dividir o trabalho, dar prioridades e pausar e retomar não vai mudar daqui para frente.

Espero ter passado a ideia de que o Fiber é muito maior do que a definição de uma linha que se decora para entrevistas, e que ele é a estrutura que sustenta os recursos do React. Espero que você também mergulhe no código-fonte e vá construindo o seu próprio entendimento.

:::ref
- [repo] [Código-fonte do React, ReactFiberWorkLoop.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberWorkLoop.js)
- [repo] [Código-fonte do React, ReactFiberBeginWork.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberBeginWork.js)
- [repo] [Código-fonte do React, ReactFiberCompleteWork.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberCompleteWork.js)
- [repo] [Código-fonte do React, ReactFiberLane.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberLane.js)
- [repo] [Código-fonte do React, ReactFiber.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiber.js)
- [repo] [Código-fonte do React, Scheduler.js](https://github.com/facebook/react/blob/main/packages/scheduler/src/forks/Scheduler.js)
- [repo] [Issue #7942, Fiber Principles](https://github.com/facebook/react/issues/7942)
- [docs] [React 18 WG, New Suspense SSR Architecture](https://github.com/reactwg/react-18/discussions/37)
- [docs] [React 18 WG, Concurrent Scheduling](https://github.com/reactwg/react-18/discussions/27)
- [docs] [React v18.0 Blog Post](https://react.dev/blog/2022/03/29/react-v18)
:::
