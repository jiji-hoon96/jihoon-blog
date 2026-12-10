---
emoji: 📅
title: 'Kalyx'
seoTitle: 'Kalyx: evitando que a timezone desloque um dia no React'
date: '2026-06-17'
updatedAt: '2026-12-10'
categories: bibliotecas React DatePicker código-aberto
description: 'Revendo o Kalyx, meu DatePicker headless para React, a diferença real é o modelo de valores: datas como strings UTC, testadas em todas as timezones.'
keywords: 'Kalyx, React DatePicker, DatePicker headless, React DatePicker fuso horário, ISO 8601 UTC, data deslocada um dia, bug DST JavaScript, fast-check testes de propriedade, alternativa ao react-day-picker'
locale: pt-BR
translationOf: '260617'
sourceHash: c22e3c3015566cb6505c91cd75504bfbe174f94b2c603fc5dc49cc14bd06ec53
---

Eu criei o [Kalyx](https://github.com/jiji-hoon96/kalyx), uma biblioteca de seleção de datas para React. No começo eu o apresentei como "sete pickers com uma só API, menor que um único calendar de uma biblioteca concorrente". Quando conferi de novo, metade disso estava errada e a outra metade não era um diferencial. Este post reescreve uma retrospectiva que publiquei em junho de 2026.

O que sobra é o jeito de lidar com valores. O Kalyx sempre passa uma data como uma única string de horário UTC, e deixa o trabalho de converter entre as células do calendário e os momentos reais para apenas duas funções. Depois, confere com testes se essa conversão está certa em todas as timezones. Este post explica por que decidi assim e quanto custou manter isso.

O Kalyx é uma biblioteca headless. Ela entrega o comportamento sem estilos, e quem usa decide a aparência.

## Por que eu criei

Eu tinha dois motivos. Queria usar de forma mais simples bibliotecas de datas difíceis de usar, e queria aprender como essas bibliotecas são construídas por dentro.

O primeiro ponto difícil era ligar funcionalidades com props. O react-datepicker liga a seleção de horário com `showTimeSelect`, a de mês com `showMonthYearPicker` e a de intervalo com `selectsRange`. Um mesmo componente vira outra coisa conforme a combinação de props, então quem usa precisa olhar os nomes das props e deduzir em que combinação está. Os tipos ficam igualmente complicados: conforme o valor de `selectsRange`, muda o formato do que `onChange` recebe.

Eu queria que "input, popover, calendar" desse para ler só olhando a estrutura do JSX.

O segundo era a data se deslocar um dia. O react-datepicker e o react-day-picker passam o `Date` do JavaScript, e `Date` é interpretado na timezone do computador que roda o código. Se você escolhe 15 de abril em Seul, obtém `new Date(2026, 3, 15)`; se converte com `toISOString()` para mandar ao servidor, vira `2026-04-14T15:00:00.000Z`. Você escolheu 15 de abril, mas o servidor vê o dia 14.

A issue ["Date Selected is One Day Off"](https://github.com/Hacker0x01/react-datepicker/issues/1018) do react-datepicker foi aberta em setembro de 2017 e só foi fechada em dezembro de 2025.

O Ark UI e o React Aria evitam esse problema usando objetos de data de uma biblioteca chamada `@internationalized/date`. O significado é preciso, mas num app em que o estado dos formulários e as respostas do servidor são todos strings, é preciso escrever código de conversão toda vez que os valores vão e voltam.

Escolher uma data parece pequeno, mas envolve cálculo de calendário, formatação por idioma, timezones e horário de verão, e interação por teclado. Meu objetivo foi aprender tudo isso enquanto construía e fazer uma biblioteca em que eu conseguisse explicar onde um valor muda.

## Opções que já existiam

Quando comecei, eu acreditava que não havia biblioteca que fosse headless e também tivesse vários tipos de picker. Pesquisando de novo, essa premissa estava errada. O Ark UI e o React Aria já são bibliotecas assim.

O [Ark UI](https://ark-ui.com/docs/components/date-picker) oferece seleção única, múltipla e por intervalo, além de seleção por mês e por ano, com uma API em que você monta peças como `DatePicker.Root`. O [React Aria](https://react-aria.adobe.com/DatePicker) é a implementação da Adobe construída em torno da acessibilidade. Então o espaço para o Kalyx é mais estreito do que eu pensava no começo.

| Biblioteca | headless | Tipo de valor | Entrada de horário |
| --- | --- | --- | --- |
| react-day-picker | Não | `Date` | Nenhuma |
| react-datepicker | Não | `Date` | `showTimeSelect` |
| MUI X | Não | objeto adapter | TimePicker |
| Ark UI | Sim | `@internationalized/date` | `DateInput` separado |
| React Aria | Sim | `@internationalized/date` | `TimeField` |
| Kalyx | Sim | string ISO 8601 UTC | TimePicker que escolhe de uma lista |

Comparado ao Ark UI e ao React Aria, há duas diferenças. O Kalyx passa os valores como strings de horário UTC que entram no JSON do jeito que estão, e deixa escolher o horário de uma lista. Os outros dois usam objetos de data e pedem que você digite o horário em campos de hora e minuto.

Mesmo assim, "o valor é string, então é melhor" é um argumento fraco. Um objeto de `@internationalized/date` também vira string com um único `toString()`. O que realmente diferencia o Kalyx é a promessa de que essa string sempre aponta para um momento real e nunca se mistura com uma célula do calendário, e os testes que mantêm essa promessa. A próxima seção explica isso.

Também medi de novo o tamanho do bundle. Os cerca de 19.5KB do badge do README eram o tamanho só do arquivo do Kalyx, sem as outras bibliotecas que o Kalyx usa. Eu tinha colocado esse número ao lado de tamanhos de outras bibliotecas que incluíam as dependências. Então medi tudo de novo pelo quanto o bundle cresce quando você adiciona uma linha de import a um app.

![Tamanhos de bundle medidos do mesmo jeito: Kalyx DatePicker 18.9KB, react-day-picker 20.0KB, Kalyx inteiro 25.6KB, Ark UI 42.7KB, react-datepicker 45.4KB, React Aria 75.3KB, MUI X 113.1KB](1.png?w=720)

Medido do mesmo jeito, só o DatePicker do Kalyx (18.9KB) fica parecido com o react-day-picker (20.0KB), e os sete tipos juntos (25.6KB) são maiores que isso. Minha afirmação inicial de que sete pickers eram menores que um calendar de outra biblioteca estava errada. Tamanho não é motivo para escolher o Kalyx.

## O modelo de valores do Kalyx

O Kalyx passa toda entrada e saída como string de horário UTC. Do lado de quem usa, fica assim. `value` e `onChange` são strings, e `displayTimezone` define de qual região é o calendário mostrado.

```tsx
<DatePicker value={iso} onChange={setIso} displayTimezone="America/New_York">
  <DatePicker.Input />
  <DatePicker.Popover>
    <DatePicker.Calendar />
  </DatePicker.Popover>
</DatePicker>
```

### Células do calendário e momentos reais

Dentro do Kalyx circulam dois tipos de string que parecem iguais mas significam coisas diferentes.

Um é a célula do calendário. A célula de 15 de janeiro é escrita como `2026-01-15T00:00:00.000Z`, mas não tem timezone. É só o nome da célula "15 de janeiro". Neste post eu chamo isso de **coordenada**.

O outro é o valor que sai por `onChange`: o momento real em que aquele dia chega à meia-noite naquela região. Eu chamo isso de **instante**. O mesmo 15 de janeiro é `2026-01-15T05:00:00.000Z` em Nova York e `2026-01-14T15:00:00.000Z` em Seul.

![A coordenada 2026-01-15T00:00:00.000Z virando os instantes de Nova York e Seul e voltando a ser coordenada](2.png?w=720)

Só duas funções de `@kalyx/core` convertem entre os dois: `civilMidnightFromUtcDay`, que transforma coordenada em instante, e `calendarDayFromInstant`, que transforma instante de volta em coordenada. Quando o usuário escolhe uma célula e o valor sai, a coordenada vira instante; quando um valor salvo define qual mês mostrar, o instante vira coordenada. Todo código que escolhe uma data ou define qual mês mostrar passa por uma dessas duas.

Os testes mantêm essa promessa. Para qualquer data e qualquer região, transformar uma coordenada em instante e de volta em coordenada tem que dar o valor original.

```ts
// packages/core/src/__tests__/timezone.property.test.ts:86-94
it('round-trips every UTC calendar coordinate through civil midnight', () => {
  fc.assert(
    fc.property(utcCalendarCoordinate(), zone(), (coordinate, timeZone) => {
      const instant = civilMidnightFromUtcDay(coordinate, timeZone);
      expect(calendarDayFromInstant(instant, timeZone)).toBe(coordinate);
    }),
    RUNS,
  );
});
```

O [fast-check](https://fast-check.dev/) é uma ferramenta de teste que gera entradas aleatórias e roda a mesma verificação muitas vezes. Este teste gera datas aleatórias entre 2020 e 2045, combina com 14 regiões complicadas como Katmandu (+5:45) e Kiritimati (+14) e verifica 300 vezes. O teste logo seguinte faz a mesma verificação para todas as timezones que o ambiente de execução conhece. No meu computador eram 418.

Há uma parte que a biblioteca não consegue corrigir sozinha. Se o usuário passa `"2026-01-15T00:00:00.000Z"`, não dá para saber só pela string se é uma coordenada ou um instante. Se você confunde com coordenada o valor de Seul `2026-01-14T15:00:00.000Z`, que já é um instante, e converte de novo, obtém `2026-01-13T15:00:00.000Z`, e a cada nova renderização ele se desloca mais um dia.

Por isso desisti de corrigir automaticamente e escrevi isso na documentação como contrato. Quem usa deve devolver exatamente o valor que o picker emitiu. É um custo empurrado para quem usa, e como coordenadas e instantes são o mesmo tipo `string`, o compilador também não consegue impedir.

### Tratamento do horário de verão

Para transformar uma coordenada em instante, é preciso saber quando é, em UTC, a meia-noite daquele dia naquela região. Em regiões com horário de verão isso é complicado. No dia em que ele começa, o relógio pula uma hora e surge um horário que não existe; no dia em que termina, o mesmo horário acontece duas vezes.

O Kalyx resolve isso só com `Intl.DateTimeFormat`, que já vem nos navegadores, sem outra biblioteca. Ele lê a diferença entre aquela região e UTC um dia antes e um dia depois do horário pedido. Se os dois valores são iguais, não há mudança de horário entre eles, e a resposta sai direto. Se são diferentes, há uma mudança no meio, então ele confere de novo os dois candidatos.

São duas regras. Um horário que não existe é empurrado para a frente pelo tanto que foi pulado. Um horário que acontece duas vezes fica com o mais cedo. Em Nova York, pedir 2:30 de 8 de março de 2026 dá 3:30, e pedir 1:30 de 1º de novembro dá o primeiro dos dois 1:30. Essas regras são iguais às [regras padrão do Temporal](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal/ZonedDateTime), a nova API de datas do JavaScript.

### Um adapter que passa strings

O Kalyx faz o cálculo de timezone por conta própria e deixa o resto, como somar dias ou interpretar strings, para bibliotecas de datas como date-fns, dayjs e luxon. A parte que liga as duas se chama adapter, e os adapters do Kalyx passam todas as datas como strings ISO. Os adapters devolvem ao Kalyx os cálculos que dependem de timezone, então, seja qual for a biblioteca de datas, o cálculo de timezone sai do mesmo código.

Essa abordagem teve um preço. Em junho de 2026 eu abandonei o adapter do Temporal. A vantagem do Temporal é separar "só uma data" (`PlainDate`) e "um momento específico" (`Instant`) em tipos diferentes. Mas quando o adapter passa strings, essa distinção não chega do outro lado.

Olhando para trás, o problema visto antes, de "coordenadas e instantes são o mesmo `string`", é exatamente o problema que o Temporal resolve com tipos. Escolher strings deixou fácil trocar de biblioteca de datas, mas fechou o caminho para resolver esse problema com tipos.

### Sete pickers e três contextos

O Kalyx tem sete pickers: DatePicker, RangePicker, TimePicker, DateTimePicker, MonthPicker, YearPicker e WeekPicker. Mas eles não foram feitos um por um. Só existem três contextos de React que distribuem estado: data, intervalo e horário.

O MonthPicker é o DatePicker com a configuração "escolher por mês", e o WeekPicker é o calendário do RangePicker feito para escolher por semana. O DateTimePicker sobrepõe os contextos de data e horário.

Por isso, corrigir um lugar corrige todos os pickers que usam aquela peça, e um defeito num lugar se espalha para todos. Um DatePicker (18.9KB) não ficar longe dos sete juntos (25.6KB) também é porque quase tudo é compartilhado.

## O custo de manter a promessa

Nos três meses depois da 1.0, gastei mais tempo conferindo essa promessa do que adicionando funcionalidades. Nesse período apareceram três defeitos que testes de exemplo comuns teriam deixado passar.

### O início do horário de verão em Sydney

O primeiro foi encontrado pelo teste aleatório. A verificação "o início do dia naquela região tem que ser meia-noite em ponto" quebrou em Sydney.

Sydney começa o horário de verão às 2:00 de 1º de outubro de 2034. A meia-noite desse dia ainda é antes do horário de verão, mas o código da época lia a diferença só uma vez, e justamente lia a diferença de depois do início do horário de verão. Então, em vez da meia-noite de 1º de outubro, devolvia 23:00 do dia anterior. Deixei esse caso como teste de regressão.

### Um teste que só passava em Seul

O segundo saiu de uma revisão cruzada de código em 3 de agosto de 2026. O código que marca a célula selecionada no calendário convertia duas vezes. A célula já era uma coordenada e ele a convertia mais uma vez. Escolhendo 15 de janeiro, acontecia isto:

| Região | Valor salvo | Célula marcada como selecionada |
| --- | --- | --- |
| `Asia/Seoul` (+9) | `2026-01-14T15:00:00.000Z` | dia 15 (certo) |
| `America/New_York` (-5) | `2026-01-15T05:00:00.000Z` | dia 16 (errado) |

Em regiões cujo relógio está à frente de UTC, como Seul, os dois deslocamentos se cancelavam e o resultado acertava por acaso, e os testes existentes só conferiam Seul. Na mesma revisão apareceu também um erro na direção oposta. Em Seul, passar 1º de janeiro como valor abria o calendário de dezembro.

Os dois erros quebravam a mesma regra. A conversão tem que acontecer uma única vez, pela função definida para cada direção. Depois disso, ampliei o teste de ida e volta do core de algumas regiões representativas para todas as regiões que o ambiente de execução conhece. Os testes de componente do lado do React ainda usam regiões representativas como `America/New_York`.

### 1:30 em Londres

O terceiro apareceu enquanto eu reescrevia este post, quando ampliei a verificação do horário de verão para outras regiões. A 1.4.7, em Londres, escolhia o mais tarde dos dois 1:30 quando se pedia 1:30 de 25 de outubro de 2026, o dia em que o horário de verão termina lá. Pela regra, deveria ser o mais cedo.

Comparando uma a uma as mudanças de horário de 418 regiões entre 2020 e 2045 com a implementação do Temporal, ele escolhia o mais tarde em 1,908 das 3,395 mudanças em que o mesmo horário acontece duas vezes. Em Nova York, cujo relógio está atrás de UTC, acertava por acaso. De novo, os testes estavam concentrados num lado do mundo.

No [#226](https://github.com/jiji-hoon96/kalyx/pull/226) corrigi para ler a diferença um dia antes e um dia depois, publiquei como `@kalyx/core` 1.4.8 e deixei a mesma comparação como teste. A explicação do horário de verão mais acima descreve o jeito corrigido.

### 3KB gastos com correção

Essas correções custaram código. O Kalyx tem um limite máximo de tamanho de bundle, e um PR que passa dele falha no CI. Quando refiz por completo o tratamento de timezone em agosto de 2026, subi esse limite de 17KB para 20KB de uma vez. Em setembro de 2026 sobravam 221B de folga, então a próxima funcionalidade só entra se bytes forem cortados em outro lugar.

O tamanho era o motivo de orgulho no badge do README. Mesmo assim, um picker que desloca a data um dia em Nova York não serve, por menor que seja. **Se eu tiver que escolher entre pequeno e correto, escolho correto.**

## Uma conclusão diferente da inicial

O que eu queria era usar de forma simples uma biblioteca de datas complicada. Depois de construir, vi que APIs de peças montáveis e bibliotecas headless já existiam. A diferença que sobrou estava mais para dentro. O Kalyx fixa um valor num único momento real, reduz a conversão entre células do calendário e momentos a duas funções, e confere essa conversão com testes em todas as timezones.

O que mais aprendi, como estudo, foi como dizer "está correto". A comparação de bundles do post original media coisas diferentes, e o teste que passava em Seul estava errado em Nova York. Se você não escreve o que conferiu e em que alcance, um número vira facilmente motivo de vaidade.

Também há limites. Sou o único mantenedor, só funciona no React 19, e o `@kalyx/react` teve 200 downloads no npm de 5 a 11 de setembro de 2026. O problema de não separar coordenadas e instantes por tipo só é contido pela documentação. Em acessibilidade há navegação por teclado e verificações automáticas de acessibilidade, mas ainda não tenho base para dizer que está tão verificado quanto o React Aria.

Por isso, se o seu app já usa MUI, vale olhar primeiro o MUI X; se acessibilidade verificada vem primeiro, o React Aria; e se você só precisa de um calendário, o react-day-picker. Se você já passou por datas que se deslocam um dia em formulários onde os valores trafegam como JSON, aí eu gostaria que você desse uma olhada no Kalyx. Se você conhece um jeito melhor, eu agradeceria se me contasse numa GitHub Issue.

```bash
pnpm add @kalyx/react
```

No [Playground](https://kalyx-docs-site.vercel.app/playground) do site de documentação, você pode testar os sete pickers e mudar o idioma e a timezone por conta própria.

:::ref

- [docs] [Site oficial de documentação do Kalyx](https://kalyx-docs-site.vercel.app/)

- [docs] [MUI, Date and Time Pickers Timezone](https://mui.com/x/react-date-pickers/timezone/)

- [docs] [Documentação oficial do Floating UI](https://floating-ui.com/)

:::
