---
emoji: ⏱️
title: "Por que o React usa MessageChannel"
seoTitle: "Por que o React usa MessageChannel e não requestIdleCallback"
date: "2025-05-15"
updatedAt: "2026-12-10"
categories: frontend React
description: "O React Scheduler agenda o próximo trabalho com MessageChannel, não com requestIdleCallback nem setTimeout. Os PRs explicam por quê, e medimos os 4ms."
keywords: "requestIdleCallback, MessageChannel, React Scheduler, setTimeout 4ms, como funciona o React Scheduler, shouldYieldToHost, requestAnimationFrame, React Fiber"
locale: pt-BR
translationOf: '250515'
sourceHash: 805b21cff1079c21d7db2d6b9702cd78702a036484f2abf58097bd36898ee356
---

O Scheduler do React executa o trabalho de renderização em pedaços curtos e agenda o próximo pedaço com `MessageChannel`. Isso porque `requestIdleCallback` não era chamado com a frequência que o React queria, e `setTimeout`, encadeado muitas vezes, parava mais de 4ms a cada vez. Este post acompanha as abordagens que o React descartou até chegar a essa conclusão e mede quanto esses 4ms realmente pesam.

Quando você estuda Fiber, vê com frequência exemplos de `requestIdleCallback` junto com a explicação de que "o React trabalha aos poucos quando o navegador está ocioso". Mas, quando abre de fato o código-fonte do React, aparece `MessageChannel`. Eu também me confundi nesse ponto, e foi por isso que fui atrás do motivo.

## Abordagens de agendamento descartadas

No começo, o React usou de fato `requestIdleCallback`. Essa API chama o callback quando o navegador não tem nada para fazer. Depois, passou por alguns PRs até chegar à forma atual.

1. Janeiro de 2017: usava o `requestIdleCallback` nativo e, nos navegadores que não o tinham, uma implementação alternativa que o imitava com `requestAnimationFrame` e `postMessage` ([PR #8833](https://github.com/facebook/react/pull/8833)). O Safari [ainda não suporta essa API](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestIdleCallback#browser_compatibility).
2. Março e abril de 2018: mudou para usar a implementação alternativa mesmo quando a API nativa existia ([PR #12385](https://github.com/facebook/react/pull/12385), [PR #12648](https://github.com/facebook/react/pull/12648)). Havia um problema em que o trabalho do React não ganhava chance de rodar e ficava sendo adiado.
3. Novembro de 2018: as mensagens que a implementação alternativa enviava para `window` passaram para `MessageChannel`. Enviando para `window`, até os outros handlers de mensagem da página eram chamados a cada frame ([PR #14234](https://github.com/facebook/react/pull/14234)).
4. De julho a novembro de 2019: abandonou o jeito de adivinhar o fim do frame e passou a trabalhar 5ms dentro de uma única mensagem e então ceder ([PR #16214](https://github.com/facebook/react/pull/16214), [PR #17252](https://github.com/facebook/react/pull/17252)). Foi aí que `requestAnimationFrame` também saiu por completo.

Acho que o motivo de o trabalho ser adiado com `requestIdleCallback` é que quem decide quando essa API é chamada é o navegador. A [especificação do W3C](https://w3c.github.io/requestidlecallback/) dá como exemplo o tempo livre entre um frame e outro. Quando a main thread está ocupada com outras coisas, o tempo livre diminui, e o trabalho do React é adiado na mesma medida.

Dan Abramov [escreveu](https://github.com/facebook/react/issues/11171#issuecomment-417349573) que o React parou de usar essa API porque "it's not as aggressive as we need". Quer dizer que ela não era chamada com a agressividade que o React queria.

O motivo de abandonar a abordagem de `requestAnimationFrame` está no PR #16214. Essa abordagem precisava adivinhar quando a tela seria atualizada da próxima vez e parar o trabalho antes disso. O React começava supondo que um frame tinha 33ms e, se o intervalo real entre frames fosse menor, reduzia na mesma medida. Como só havia regra para reduzir, ele percebia quando a taxa de atualização da tela subia depois que a página abria, mas não quando ela descia.

A abordagem de ceder a cada 5ms não adivinha quando um frame termina. Por isso o PR esperava que ela não bloqueasse a main thread nem em telas com taxas de atualização muito altas.

## MessageChannel

O Scheduler atual agenda o próximo trabalho com o código abaixo. É o [Scheduler.js](https://github.com/facebook/react/blob/v19.3.0/packages/scheduler/src/forks/Scheduler.js#L530-L561) do React v19.3.0, com os comentários reduzidos.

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

São três ramos. O `setImmediate` do primeiro ramo só existe no Node.js e no IE antigo, então nos navegadores atuais é usado o segundo ramo, `MessageChannel`. O comentário diz o motivo diretamente: por causa do limite de 4ms do `setTimeout`, usa-se `MessageChannel`.

O objetivo de o Scheduler dividir o trabalho e agendá-lo em partes é devolver a main thread ao navegador. Enquanto o JavaScript segura a main thread, o navegador não consegue nem processar cliques nem pintar a tela. Então ele trabalha um pouco, passa a vez para o navegador e volta a trabalhar.

Quanto trabalhar antes de passar a vez é decidido pelo tempo. Toda vez que o React processa uma Fiber, ele pergunta ao Scheduler "já devo ceder?", e o Scheduler responde que sim se já se passaram 5ms desde o início desta tarefa (`frameYieldMs` em [SchedulerFeatureFlags.js](https://github.com/facebook/react/blob/v19.3.0/packages/scheduler/src/SchedulerFeatureFlags.js#L11)). Isso não quer dizer que o trabalho seja cortado em unidades de 5ms. Se renderizar um componente leva 20ms, esses 20ms não são divididos.

Nem todo render cede no meio do caminho assim. A resposta a um clique ou um `setState` comum renderiza até o fim sem ceder, e só os renders marcados como não urgentes, como uma Transition, cedem a cada 5ms ([ReactFiberWorkLoop.js](https://github.com/facebook/react/blob/v19.3.0/packages/react-reconciler/src/ReactFiberWorkLoop.js#L1168)).

## O atraso de 4ms do setTimeout

Eis por que não se deve agendar o próximo pedaço com `setTimeout(fn, 0)`. A [especificação HTML](https://html.spec.whatwg.org/multipage/timers-and-user-prompts.html#timer-initialisation-steps) diz que, quando se aninha um `setTimeout` dentro de outro `setTimeout` mais de cinco vezes, dali em diante o atraso sobe para no mínimo 4ms. Medindo de fato no Chrome, as seis primeiras chamadas rodaram quase na hora e, a partir da sétima, 4~5ms foram somados a cada vez. As mensagens de `MessageChannel` não têm esse atraso mínimo.

4ms parece pouco, mas num loop que trabalha 5ms e descansa, o tempo de descanso fica quase igual ao tempo de trabalho. Dividi 200ms de trabalho em 40 pedaços de 5ms e agendei o próximo pedaço com `MessageChannel` e com `setTimeout(work, 0)`, respectivamente. Se você colar no console das ferramentas de desenvolvedor, roda do jeito que está.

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

Para comparar, também medi o caso de fazer os 200ms de uma vez, sem dividir o trabalho. Os resultados foram estes.

| Agendamento do próximo pedaço | Até terminar | Frames pintados nesse tempo |
|---|---|---|
| `MessageChannel` | Cerca de 200ms | 12~13 |
| `setTimeout(work, 0)` | Cerca de 370ms | 21~22 |
| Sem dividir | 200ms | 0 |

Sem dividir o trabalho, ele termina em 200ms, mas nesse tempo a tela não é pintada nem uma vez. Para o usuário, a tela travou.

Dividindo com `setTimeout`, a tela continua sendo pintada, mas descansa 4~5ms por pedaço, então o mesmo trabalho leva quase o dobro do tempo. Foram pintados mais frames porque o trabalho terminou tarde e o tempo medido ficou mais longo.

Dividindo com `MessageChannel`, o trabalho termina nos mesmos 200ms de quando não se divide e, nesse tempo, a tela continua sendo pintada. É exatamente esse o resultado que o React queria.

## Para encerrar

O que o React precisava não era de uma API que espera até o navegador ficar ocioso, mas de uma que permita trabalhar um pouco e agendar logo em seguida a próxima vez. `requestIdleCallback` não era chamado com frequência suficiente, a abordagem de `requestAnimationFrame` precisava adivinhar quando a tela seria atualizada, e `setTimeout` fazia descansar mais de 4ms por pedaço. `MessageChannel` foi o que evitou todas essas condições.

Como são as Fibers que o Scheduler executa em partes e como o React as percorre está em [Dominando o React Fiber por completo](/250520). Na próxima vez que você encontrar `MessageChannel` no código-fonte do React, espero que lembre, pelo menos uma vez, por que ele está ali.

:::ref
- [repo] [ReactDOMFrameScheduling.js do React 16.0.0](https://github.com/facebook/react/blob/v16.0.0/src/renderers/shared/ReactDOMFrameScheduling.js)
:::
