---
emoji: 🧩
title: "Modelo de domínio"
seoTitle: "Guia de design de modelo de domínio no frontend com DDD"
date: "2026-04-18"
updatedAt: "2026-12-10"
categories: frontend arquitetura DDD
description: "Onde colocar regras de negócio como o cálculo de impostos no frontend: funções puras, modelo anêmico, mappers, ViewModel, classes e quando parar."
keywords: "modelo de domínio no frontend, design orientado a domínio, DDD no frontend, Frontend DDD, separação da lógica de domínio, Anemic Domain Model, modelo de domínio anêmico, Clean Architecture no frontend, Martin Fowler, padrões de design React, arquitetura frontend, separação de ViewModel, Bounded Context"
locale: pt-BR
translationOf: '260418'
sourceHash: 62fb5844055f27f452fe9ba9c401e64993d057b0e7e705437f00b75b1c84c146
---

Quando regras como o cálculo de impostos ou a verificação do status de uma declaração estão espalhadas por componentes, hooks e utils, cada mudança de regra obriga você a caçar e corrigir vários arquivos. Este artigo é sobre onde colocar essas regras no código frontend.

Minha resposta é esta. Tire as regras dos componentes e coloque-as ao lado dos tipos, como funções puras que não têm nada a ver com React. Converta as respostas da API em tipos do frontend em um só lugar, e deixe separadas as conversões feitas para exibir dados na tela. Também vou tratar de onde parar essa separação.

Todos os exemplos usam o cálculo do imposto de renda global da Coreia. É um domínio que me interessa.

## Lógica de domínio no frontend

Primeiro, vamos alinhar um termo. Neste artigo, um **modelo de domínio** é o código que reúne um conceito de negócio e as regras desse conceito. É diferente de um modelo de dados, como o tipo de uma resposta de API, que só define o formato em que os dados trafegam. As diferenças entre quatro termos de domínio estão explicadas à parte em [Termos de domínio](/260413).

Há quem diga que as regras de negócio são responsabilidade do backend. É verdade. A fonte final da verdade das regras deve ficar no backend.

[Khalil Stemmler](https://khalilstemmler.com/about/), que escreve sobre design de software, também disse no início que a lógica de negócio não pertence ao frontend. Depois mudou de posição: quase tudo o que fazemos no design do backend pode e deve ser feito também no frontend.

Eu também concordo com a nova posição dele. Porque existe lógica de domínio que só deve existir no frontend.

Pense numa tela que mostra na hora a restituição estimada enquanto o usuário digita a renda. Se esse cálculo só existir no backend, cada dígito alterado exige uma chamada à API.

A tela fica esperando até a resposta chegar, e com um usuário que digita rápido as requisições se multiplicam à toa. Mesmo com debounce, é difícil dizer que uma tela que muda com centenas de milissegundos de atraso "mostra na hora". **Por isso, um cálculo cujo resultado precisa aparecer imediatamente deve ser feito pelo próprio frontend.**

### Cálculo de impostos misturado no componente

Abaixo está uma tela que mostra o imposto estimado quando você informa a renda. As regras tributárias e o código da tela estão misturados em um só componente.

```tsx
function TaxPreviewPage() {
  const [총수입, set총수입] = useState(0);
  const [경비율, set경비율] = useState(0.641); 
  const [인적공제대상인원, set인적공제대상인원] = useState(1); 

  const 종합소득금액 = 총수입 - 총수입 * 경비율;

  const 소득공제합계 = 인적공제대상인원 * 1_500_000;
  const 과세표준 = Math.max(0, 종합소득금액 - 소득공제합계);

  let calculatedTax = 0;
  if (과세표준 <= 14_000_000) {
    calculatedTax = 과세표준 * 0.06;
  } else if (과세표준 <= 50_000_000) {
    calculatedTax = 과세표준 * 0.15 - 1_260_000;
  } else if (과세표준 <= 88_000_000) {
    calculatedTax = 과세표준 * 0.24 - 5_760_000;
  } else if (과세표준 <= 150_000_000) {
    calculatedTax = 과세표준 * 0.35 - 15_440_000;
  } else {
    calculatedTax = 과세표준 * 0.38 - 19_940_000;
  }

  const 기납부세액 = 총수입 * 0.033;
  const refundOrPayment = 기납부세액 - calculatedTax;

  return <div>...</div>;
}
```

"Dedução pessoal de 1,5 milhão de wons por pessoa", "faixas da alíquota progressiva" e "retenção na fonte de 3,3%" são regras definidas pela lei tributária, mas estão do jeito que são dentro de um componente React. A lei tributária muda todo ano. Se regras assim estão espalhadas por vários componentes, a cada mudança na lei você sai procurando os lugares para corrigir.

Com o tempo fica difícil distinguir onde termina o código da tela e onde começam as regras tributárias. Condicionais e hooks customizados se embaraçam uns nos outros.

### Separar em funções puras

A solução é tirar as regras tributárias para funções puras que não sabem nada de React. Alex Bespoyasov descreve o domínio como a parte que não muda mesmo que você troque React por Angular. O cálculo de impostos é exatamente esse tipo de parte.

Primeiro, reúna num arquivo os tipos e constantes usados no imposto.

```typescript
export interface Income {
  grossAmount: number;
  expenseRate: number;
}

export interface Deductions {
  personalCount: number;
  pensionPaid: number;
  additionalDeductions: number;
}

const PERSONAL_DEDUCTION_PER_PERSON = 1_500_000;
const WITHHOLDING_RATE = 0.033;
const TAX_BRACKETS = [
  { limit: 14_000_000, rate: 0.06, progressiveDeduction: 0 },
  /** ...구간들... **/
] as const;
```

Depois leve o processo de calcular renda, deduções, base de cálculo, imposto e restituição para uma função chamada `computeFullTax`. Cada etapa é dividida de novo em funções puras pequenas. Se você inferir o tipo do resultado com `ReturnType<typeof computeFullTax>`, não precisa declará-lo à parte.

O componente só chama essa função.

```tsx
import { computeFullTax } from "../domain/tax";

function TaxPreviewPage() {
  const [income, setIncome] = useState<Income>({
    grossAmount: 0,
    expenseRate: 0.641,
  });
  const [deductions, setDeductions] = useState<Deductions>({
    personalCount: 1,
    pensionPaid: 0,
    additionalDeductions: 0,
  });

  const result = computeFullTax(income, deductions);

  return (
    <div>
      <IncomeForm value={income} onChange={setIncome} />
      <DeductionForm value={deductions} onChange={setDeductions} />
      <TaxResultSummary result={result} />
    </div>
  );
}
```

Dividindo assim, quando uma alíquota muda, basta corrigir `domain/tax.ts`. O componente só se preocupa em como mostrar o resultado. Mesmo que mais tarde você migre para um framework que não seja React, pode levar `domain/tax.ts` do jeito que está. Juntei tudo numa função por ser um exemplo, mas num projeto real é melhor dividir ainda mais o cálculo de renda, deduções e imposto por finalidade.

Os testes também ficam mais fáceis. Uma função pura não precisa de `render` nem de `screen.getByText`: você passa uma entrada, confere o resultado e pronto. Casos como "alíquota de 6% até 14 milhões de wons" e "se a base de cálculo for zero, o imposto também é zero" cabem cada um num `it` de uma linha. Num serviço de impostos isso é especialmente importante, porque se o cálculo estiver errado, o dinheiro do usuário está errado.

## Modelo de domínio anêmico

Ao separar regras, é fácil cometer o erro de mover só os tipos e deixar as regras espalhadas como estavam. Martin Fowler chama esse estado de **modelo de domínio anêmico (Anemic Domain Model)**. Os tipos estão bem definidos na linguagem do domínio, mas as regras que lidam com eles ficam do lado de fora, aqui e ali.

Lógica de domínio não é só cálculo. Decisões como "Esta declaração pode ser editada agora?" ou "Pode ser enviada?" também são lógica de domínio. Vamos tomar como exemplo o tipo de uma declaração de imposto. O tipo em si é limpo.

```typescript
// types/filing.ts
export interface TaxFiling {
  id: string;
  status: "draft" | "submitted" | "reviewing" | "completed" | "amended";
  taxYear: number;
  filingType: "regular" | "late" | "amendment";
  determinedTax: number;
}
```

Mas as decisões sobre esse tipo estão espalhadas por outros arquivos.

```typescript
// utils/filingHelpers.ts
export function canAmendFiling(filing: TaxFiling) {
  return filing.status === "completed" && filing.filingType !== "amendment";
}

// components/FilingDetail.tsx
function FilingDetail({ filing }: { filing: TaxFiling }) {
  // 같은 도메인 규칙을 컴포넌트 안에 다시 작성한다
  const canEdit = filing.status === "draft" || filing.status === "reviewing";
  // ...
}

// hooks/useSubmitFiling.ts
export function handleSubmitFiling(filing: TaxFiling) {
  if (filing.status !== "draft") return;
  // ...
}
```

A mesma regra está em três lugares, utils, um componente e um hook, cada um com um formato diferente. Se a condição de edição mudar, é preciso achar e corrigir os três, e se você esquecer um, só aquela tela toma a decisão errada. Fowler criticou esse tipo de código por parecer orientado a objetos mas, na prática, não ser diferente de código procedural.

**A solução é a mesma da seção anterior: colocar as regras ao lado do tipo.** Reunindo num arquivo o tipo da declaração e suas regras de decisão, fica assim.

```typescript
export interface TaxFiling {
  id: string;
  status: FilingStatus;
  taxYear: number;
  filingType: FilingType;
  determinedTax: number;
}

export type FilingStatus =
  | "draft"
  | "submitted"
  | "reviewing"
  | "completed"
  | "amended";

export type FilingType = "regular" | "late" | "amendment";

// 도메인 규칙은 도메인 옆에 둔다
export function canEdit(filing: TaxFiling): boolean {
  return filing.status === "draft";
}

export function canSubmit(filing: TaxFiling): boolean {
  return filing.status === "draft" && filing.determinedTax >= 0;
}

export function canAmend(filing: TaxFiling): boolean {
  return filing.status === "completed" && filing.filingType !== "amendment";
}
```

Agora as regras da declaração estão num só arquivo, `domain/filing.ts`. Em qualquer componente basta chamar `canAmend(filing)`, e quando uma regra muda, basta corrigir esse arquivo. Se você colocar só os tipos na pasta de domínio e deixar as regras em utils, pode parecer organizado, mas continua anêmico.

## Camada de conversão das respostas da API

A estrutura de uma resposta da API do backend muitas vezes difere do formato que o frontend quer usar. Ainda mais num serviço de impostos integrado ao Hometax, o portal da Receita Federal da Coreia. Os dados do Hometax têm muitas abreviações e códigos, então é provável que não cheguem num formato cômodo para o frontend.

Por isso, em vez de passar a resposta da API direto até os componentes, nós a convertemos uma vez num tipo do frontend e usamos esse. A função que faz essa conversão se chama mapper. Uma função pura basta.

```typescript
import type { Income } from "../domain/tax";

interface HometaxIncomeResponse {
  총수입금액: number;
  경비율: number;
  소득유형코드: string;
  // ... 나머지 약어 필드들
}

export function toIncome(response: HometaxIncomeResponse): Income {
  return {
    grossAmount: response.총수입금액,
    expenseRate: response.경비율,
  };
}
```

Se o Hometax mudar o nome de um campo, basta corrigir aquele mapper. Para um campo como o código do tipo de renda, cujos códigos precisam virar valores com significado, basta manter uma pequena tabela dentro do mapper.

## Funções utilitárias e lógica de domínio

Ao separar regras, muitas vezes surge a pergunta "Isso não é só uma função utilitária?". Veja as duas funções abaixo.

```typescript
function formatCurrency(amount: number): string {
  return `${amount.toLocaleString()}원`;
}

function calculateTax(taxableBase: number): number {
  const bracket = TAX_BRACKETS.find((bracket) => taxableBase <= bracket.limit);
  return Math.floor(taxableBase * bracket.rate - bracket.progressiveDeduction);
}
```

`formatCurrency` coloca vírgulas num número e acrescenta "won". É lógica de apresentação, sobre como mostrar algo ao usuário. `calculateTax` contém uma regra da lei tributária, a alíquota progressiva. É lógica de domínio que precisa valer do mesmo jeito mesmo sem tela.

**O critério que uso no trabalho é: "Se essa lógica sumisse, o negócio quebraria ou só a tela?"** Se o negócio quebra, é lógica de domínio; se só a tela quebra, é lógica de apresentação. A maioria dos casos se resolve com essa única pergunta.

| Critério                              | Lógica de domínio                                 | Lógica utilitária/de apresentação  |
| ------------------------------------- | ------------------------------------------------- | ---------------------------------- |
| O que quebra sem ela?                 | Erro no cálculo do imposto                        | A tela (UI) fica estranha          |
| E se o framework mudar?               | Continua igual                                    | Pode mudar                         |
| Está na especificação?                | "Base de cálculo × alíquota − dedução progressiva"| "Valores com separador de milhar"  |
| A mesma lógica existe no backend?     | Existe ou deveria existir                         | Não (preocupação só do frontend)   |

O mais confuso é a lógica de apresentação que parece lógica de domínio. As duas funções abaixo recebem um `FilingStatus`, por isso foram colocadas em `domain/filing.ts`.

```typescript
// domain/filing.ts
function getStatusBadgeColor(status: FilingStatus): string {
  const colors: Record<FilingStatus, string> = {
    draft: "gray",
    submitted: "blue",
    reviewing: "yellow",
    completed: "green",
    amended: "purple",
  };
  return colors[status];
}

function getStatusDisplayText(status: FilingStatus): string {
  const labels: Record<FilingStatus, string> = {
    draft: "작성 중",
    submitted: "제출 완료",
    reviewing: "검토 중",
    completed: "신고 완료",
    amended: "경정청구",
  };
  return labels[status];
}
```

Mas a cor de um badge mudar não quebra o negócio. As duas funções só recebem um conceito do domínio; o que elas fazem é apresentação na tela. Se você continuar colocando funções assim em `domain/filing.ts`, esse arquivo cresce cada vez mais e as regras de verdade se misturam com código de apresentação.

## Separando o modelo de domínio e o ViewModel

Por isso o código de apresentação vai para outro arquivo na mesma pasta. Eu dou a esse arquivo o nome `.viewModel.ts`, porque o nome deixa claro que é ali que os dados do domínio são adaptados para a tela. Ele tem o mesmo papel do ViewModel no padrão MVVM.

```
domains/
└── filing/
    ├── filing.ts              # 순수 도메인 모델 + 도메인 로직
    ├── filing.viewModel.ts    # ViewModel (표현 변환 계층)
    ├── filing.test.ts         # 도메인 로직 테스트
    └── filingMapper.ts        # API ↔ 도메인 변환
```

As funções `getStatusBadgeColor` e `getStatusDisplayText` que vimos antes vão para `filing.viewModel.ts`. Funções como `getFilingTypeLabel(type: FilingType): string`, que transforma o tipo de declaração num rótulo em coreano, também ficam aqui. `filing.ts` cuida só das regras de negócio, e `filing.viewModel.ts` só da apresentação na tela.

**Os imports vão numa só direção.** `filing.viewModel.ts` usa `filing.ts`, mas `filing.ts` não importa `filing.viewModel.ts`. Assim, mudar a apresentação na tela não afeta as regras de negócio.

Os dois arquivos ficam na mesma pasta porque mudam juntos. Se `FilingStatus` ganhar um valor novo como `'rejected'`, é preciso corrigir tanto `filing.ts` quanto `filing.viewModel.ts`. Estando na mesma pasta, o alcance da correção fica visível de relance.

## Onde dividir os tipos

Onde dividir os tipos importa tanto quanto onde colocar as regras. Os dados com que o frontend lida vêm, grosso modo, de quatro lugares.

- **Dados do servidor**: o que veio numa resposta da API
- **Dados derivados**: o que foi calculado a partir dos dados do servidor
- **Estado da UI**: o que serve para controlar a tela, as ações do usuário
- **Entrada do usuário**: o que está sendo digitado num formulário

Misture esses quatro num só tipo, e o modelo de domínio fica à mercê das necessidades da tela.

```typescript
// 안티패턴: 모든 것이 섞인 타입
interface TaxFiling {
  // 서버 데이터 (도메인)
  id: string;
  status: FilingStatus;
  determinedTax: number;

  // 파생 데이터 (도메인)
  refundAmount: number;
  canAmend: boolean;

  // UI 상태 (표현)
  isExpanded: boolean;
  activeStep: number;

  // 임시 상태
  editingDeductions: Deduction[];
}
```

Com esse tipo, basta a etapa do formulário (`activeStep`) mudar para o objeto da declaração mudar. Isso mesmo que avançar uma etapa do formulário não seja algo que aconteceu com a declaração.

Por isso dividimos os tipos. O tipo da declaração guarda só conceitos de negócio como `id`, `status` e `determinedTax`; o controle de tela (`isExpanded`, `activeStep`) vai para `FilingFormViewState`, e os valores sendo digitados vão para `DeductionEditForm`.

Dividindo assim, sobra para cada tipo um único motivo para mudar. O tipo da declaração só muda quando a lei tributária muda, o estado da tela só quando o design da tela muda, e o estado do formulário só quando o modo de entrada muda.

## Dados e regras que mudam juntos

A pergunta que uso para dividir arquivos é "Quando A muda, B precisa obrigatoriamente mudar também?". Se sim, ficam no mesmo arquivo; se não, separo. É um princípio emprestado do conceito de DDD chamado Aggregate, e no frontend basta trazer só esse princípio.

Num serviço de impostos, a renda (`Income`) e o coeficiente de despesas (`ExpenseRate`) sempre mudam juntos. Quando o tipo de renda muda, o coeficiente de despesas muda, e o cálculo da renda global também. Por isso os dois ficam, junto com as faixas de tributação (`TaxBracket`), em `domain/tax.ts`.

Já as regras de status da declaração (`TaxFiling`) mudam separadamente do cálculo do imposto. Mesmo que mude quando uma declaração pode ser editada, o cálculo da alíquota continua igual. Por isso elas vão separadas para `domain/filing.ts`.

## Class e estilo funcional

Até aqui escrevemos tudo com `interface` e funções puras. Escrever com uma classe, que amarra dados e regras num só objeto, não deixaria mais claro que eles andam juntos? É um bom argumento.

```typescript
class TaxFilingModel {
  constructor(
    public readonly id: string,
    public readonly status: FilingStatus,
    public readonly taxYear: number,
    public readonly filingType: FilingType,
    public readonly determinedTax: number,
  ) {}

  canEdit(): boolean {
    return this.status === "draft";
  }

  canAmend(): boolean {
    return this.status === "completed" && this.filingType !== "amendment";
  }

  canSubmit(): boolean {
    return this.status === "draft" && this.determinedTax >= 0;
  }
}

const filing = new TaxFilingModel(
  "F-001",
  "completed",
  2025,
  "regular",
  547200,
);

filing.canAmend();
```

Com uma classe, o sujeito fica claro. `filing.canAmend()` se lê direto como "A declaração pode ser retificada?". É como `jihoon.eat('감자탕')`, que se lê direto como "Jihoon come gamjatang".

Em estilo funcional, fica assim.

```typescript
canAmend(filing);
eat("jihoon", "감자탕");
```

No estilo funcional, os dados ficam fora da função e entram como argumento. Por isso, para saber que `canAmend` é uma função sobre declarações, você precisa abrir o arquivo ou conferir o tipo. Se um arquivo mistura `canAmend(filing)`, `canEdit(filing)` e `calculateTax(taxableBase)`, fica difícil ver de relance qual função pertence a qual domínio.

## Atrito ao usar classes

Então devemos usar classes? Acho que depende da situação. Mas num ambiente React e TypeScript há dois motivos para as classes ficarem incômodas.

### Serialização

Uma instância de classe perde seus métodos quando você a converte para JSON e de volta. Colocar uma instância de classe em `useState` em si não é problema. Mesmo depois de atualizar o estado, `filing` continua sendo um `TaxFilingModel`.

```typescript
const [filing, setFiling] = useState(
  new TaxFilingModel("F-001", "draft", 2025, "regular", 0),
);
```

O problema aparece quando o estado é salvo como JSON e restaurado, como nos recursos de persistência do Redux ou do Zustand. O valor restaurado é um objeto comum sem métodos, então um `filing.canAmend()` chamado sem pensar gera um erro em tempo de execução. Ao passar props de um React Server Component para um Client Component, também só é possível passar valores serializáveis, então instâncias de classe nem podem ser passadas.

### Imutabilidade

O React decide se o estado mudou pela mudança de referência. Se um método de classe altera o interior diretamente, como `this.items.push(...)`, a referência continua a mesma e a tela não é renderizada de novo.

Por isso é preciso escrever `addDeduction(item)` para devolver uma nova instância toda vez, como `return new DeductionList([...this.items, item])`. Aí some a vantagem que justificava usar uma classe, "o objeto muda o próprio estado", e o código fica pouco diferente do escrito em estilo funcional.

## Como aumentar a coesão no estilo funcional

Mesmo no estilo funcional dá para reduzir o problema do sujeito ficar vago, como em `eat('jihoon', '감자탕')`. Há três maneiras que testei e de que gostei.

### Namespace de módulo

Faça de um arquivo um domínio e dê um nome a ele na importação. Dá para usar do jeito que está o `domain/filing.ts` que criamos antes.

```typescript
import * as FilingModel from "../domain/filing";

FilingModel.canEdit(filing);
FilingModel.canAmend(filing);
FilingModel.canSubmit(filing);
```

Não chega a ser `filing.canAmend()`, mas `FilingModel.canAmend(filing)` mostra direto no código que essa função é sobre declarações.

### Sujeito no primeiro argumento

Sempre coloque como primeiro argumento da função o sujeito da ação. Alinhando as assinaturas como `canAmend(filing)` e `calculateTotalIncome(income)`, `canAmend(filing)` se lê como "perguntar canAmend sobre filing".

### Funções Factory

Quando você quiser escrever `filing.canAmend()` como numa classe, crie uma função que devolve um objeto com os dados e as funções juntos.

```typescript
export function createFilingModel(data: TaxFiling) {
  return {
    ...data,
    canEdit: () => data.status === "draft",
    canSubmit: () => data.status === "draft" && data.determinedTax >= 0,
    canAmend: () =>
      data.status === "completed" && data.filingType !== "amendment",
  } as const;
}

const filing = createFilingModel(rawFiling);
filing.canAmend();
filing.canEdit();
```

Assim, o código se lê como uma classe e ainda usa um objeto comum. Mas, como contém funções, esse objeto também não pode ser salvo como JSON. Criar as funções de novo toda vez tem um custo, mas com o volume de dados que o frontend manipula isso quase nunca é problema.

## Quando parar de separar

Lendo Clean Architecture, você encontra uma estrutura dividida em três ou quatro camadas. Mas, se aplicar essa estrutura a todo projeto, a estrutura fica maior do que o problema.

Há três coisas que mantenho como mínimo.

- **Tipos de domínio**: separe-os dos tipos de resposta da API. Defina num arquivo próprio os conceitos que o frontend usa
- **Regras de negócio**: tire-as dos componentes. Não precisam estar numa pasta `domain/`, mas transforme-as em funções puras que não tenham nada a ver com React
- **Conversão de respostas**: faça num só lugar. Seja uma função mapper ou um schema do Zod, faça com que só seja preciso corrigir ali

Quando o projeto cresce, dá para considerar mais duas coisas.

- **Bounded Context**: dividir um domínio grande como o de impostos em pastas por subdomínio. Só de olhar o caminho do import já se vê a que domínio o código pertence. O [capítulo de frontend da Toss](https://frontend-fundamentals.com/) também recomenda colocar na mesma pasta os arquivos que mudam juntos
- **Camada de Use Case**: quando um fluxo que encadeia várias regras, como "consultar renda, aplicar coeficiente de despesas, calcular deduções, calcular imposto, fechar a restituição", fica complexo, crie uma camada que agrupe esse fluxo numa só função

```
src/
├── domains/
│   ├── tax/
│   │   ├── tax.ts                  # 세액 계산 도메인 (세율, 공제, 계산 파이프라인)
│   │   ├── tax.viewModel.ts        # 세액 표현 (금액 포맷, 구간 라벨)
│   │   ├── tax.test.ts             # 세액 계산 테스트
│   │   └── incomeMapper.ts         # 홈택스 API ↔ 도메인 변환
│   ├── filing/
│   │   ├── filing.ts               # 신고 상태 도메인 (상태 전이, 권한)
│   │   ├── filing.viewModel.ts     # 신고 표현 (상태 배지, 라벨)
│   │   ├── filing.test.ts
│   │   └── filingMapper.ts
│   └── deduction/
│       ├── deduction.ts            # 공제 항목 도메인 (자격 조건, 한도)
│       └── deduction.viewModel.ts
├── hooks/                           # React 의존 로직
├── components/                      # UI 컴포넌트
└── api/                             # API 호출
```

Dentro do domínio de impostos, o cálculo do imposto (tax), a gestão de declarações (filing) e os itens de dedução (deduction) têm cada um sua pasta. Mesmo que as alíquotas mudem, as regras de status da declaração continuam iguais, e mesmo que surjam novos itens de dedução, o fluxo de envio da declaração continua igual.

## Conclusão

O frontend também tem a sua própria lógica de domínio. Essas regras não ficam nos componentes, e sim em funções puras ao lado dos tipos. As respostas da API são convertidas em tipos do frontend num só lugar, o mapper; a apresentação na tela é separada num arquivo de ViewModel; e o que muda junto fica junto.

Dito isso, nem todo projeto precisa de todas as camadas. Levar quatro camadas e o padrão Factory para um app CRUD simples é como gastar mais com a embalagem do que com o produto. Usar classes ou estilo funcional também depende da complexidade do projeto e da situação do time.

Espero que você faça uma vez, no seu próprio projeto, esta pergunta: "Qual é o domínio aqui, e onde este código deveria estar?"

:::ref
- [article] [Eric Evans, Domain-Driven Design (Book)](https://www.amazon.com/Domain-Driven-Design-Tackling-Complexity-Software/dp/0321125215)
- [article] [Robert C. Martin, Clean Architecture](https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html)
- [article] [Khalil Stemmler, Does DDD Belong on the Frontend?](https://khalilstemmler.com/articles/typescript-domain-driven-design/ddd-frontend/)
- [article] [Alex Bespoyasov, Clean Architecture on Frontend](https://bespoyasov.me/blog/clean-architecture-on-frontend/)
- [article] [토스, E2E 자동화 여정](https://toss.tech/article/income-qa-e2e-automation)
:::
