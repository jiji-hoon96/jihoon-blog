---
emoji: 🧱
title: 'As layers de um app React'
seoTitle: 'Camadas no React: hooks, domain objects e padrão Strategy'
date: '2026-10-01'
updatedAt: '2026-12-10'
categories: frontend React arquitetura
description: 'Seguindo Juntao Qiu, dividi uma tela de pagamento React em um hook, um domain object, um Strategy e uma função fetch, e testei o repositório de exemplo.'
keywords: 'arquitetura React, separação em camadas React, custom hooks React, domain object, padrão Strategy React, Presentation Domain Data layering, refatoração React'
locale: pt-BR
translationOf: '261001'
sourceHash: f77f140726bfd34fc7eeb3724295879a4dba0c83973d1189014cde6d1ee48357
---

Este post é o registro de como dividi em várias partes uma tela de pagamento em que um único component faz o fetch, os cálculos e o desenho da tela. A ordem é um hook, um component que só desenha, um domain object, um Strategy e uma função fetch. Em cada etapa, o incômodo que surge naquela etapa vira o motivo para ir para a próxima.

Começando pela conclusão: vale a pena seguir essa ordem, mas não é preciso ir até o fim. Veja a qual etapa pertence o incômodo que você tem agora e pare ali. E, se você copiar o código de exemplo como está, aparecem problemas no lugar onde o objeto Strategy é criado e no fetch dentro do effect.

A base é [Modularizing React Applications with Established UI Patterns](https://martinfowler.com/articles/modularizing-react-apps.html), que Juntao Qiu, da Thoughtworks, escreveu no martinfowler.com. Recontei o original com minhas próprias palavras, e todas as figuras do post vêm dele. A isso acrescentei o que encontrei ao rodar de fato o [repositório de exemplo](https://github.com/abruzzi/payment-round-up-refactoring) do autor.

## React é uma view library

O ponto de partida do autor é que um app React também é um app JavaScript comum. React é só uma library para desenhar a tela, e onde colocar cálculos ou regras de negócio nunca foi preocupação dele.

Então dá para usar como está a abordagem que existe desde a época dos programas de desktop. Ela consiste em dividir o código em três camadas: tela (presentation), regras de negócio (domain) e acesso a dados (data).

Sem a divisão, num mesmo arquivo uma linha que pede o status do pedido vem seguida de uma linha que corta os espaços de um texto, e depois de uma linha que navega para outra tela. Quem lê precisa pular entre tarefas de níveis completamente diferentes.

Há dois motivos para dividir. A tela muda com mais frequência do que as regras de negócio. E, separando as duas, você só precisa pensar em uma coisa de cada vez. Martin Fowler, em [PresentationDomainDataLayering](https://martinfowler.com/bliki/PresentationDomainDataLayering.html), também aponta esse segundo motivo como a maior vantagem.

## Cinco estágios de um app que cresce

Antes de entrar na refatoração, o autor mostra em cinco figuras como a estrutura muda conforme o app cresce. O que leva ao próximo estágio é o incômodo que surge no estágio atual.

As cores são as mesmas nas cinco figuras. Verde-claro é um component com state, verde-escuro é um component que só desenha, roxo é um hook, azul é um domain object e laranja é uma conexão com o exterior, como a rede.

No começo, um único component faz a requisição de rede, o state, o cálculo e o desenho. Num app pequeno isso basta. Quando o código fica longo e começa a levar tempo para entender o que está acontecendo, passa-se ao próximo estágio.

![Uma estrutura em que um único component faz a requisição de rede, o state, o cálculo e o desenho](1.png?w=720)

Quando a tela cresce, os components são divididos seguindo a forma da tela. Components que só desenham se separam, mas a requisição de rede e a conversão de dados continuam no component de cima.

![Os components que só desenham foram separados, mas a requisição de rede e o cálculo ficaram no component de cima](2.png?w=720)

Em seguida, o state vai para um custom hook. Aí sobram dentro do hook cálculos que não têm nada a ver com state.

![A requisição de rede e o cálculo foram para um hook, mas estão misturados dentro dele](3.png?w=720)

Tirando esses cálculos para um objeto que não tem nada a ver com React, surge o domain object. A conversão de formato de dados, as verificações de null e os valores padrão vêm para cá.

![No hook fica só o state; o cálculo vai para um objeto Domain e a requisição de rede para um Fetcher](4.png?w=720)

Por fim, agrupando à parte os objetos que não se importam nem com a tela nem com a origem dos dados, você tem uma model layer.

![A faixa do meio é a model layer, com components e hooks acima e conexões externas como o Fetcher abaixo](5.png?w=720)

Vamos percorrer esses cinco estágios com código real. O exemplo que o autor escolheu é a tela de pagamento de um pedido online.

## Partindo de uma tela de pagamento

Os meios de pagamento vêm do servidor e variam por país. Se o servidor devolver pelo menos um, o pagamento em dinheiro é acrescentado no fim e deixado selecionado por padrão; se não devolver nenhum, nada é mostrado.

![Uma tela com radios de apple, google e pagamento em dinheiro abaixo dos detalhes do pedido, com o pagamento em dinheiro selecionado](6.png?w=600)

O código inicial tem a forma que se vê muito em tutoriais. Faz o fetch dentro do `useEffect`, converte a resposta para a tela, acrescenta o pagamento em dinheiro e desenha uma lista de radios. Abaixo está uma versão que encurtei.

```tsx
export const Payment = ({ amount }: { amount: number }) => {
  const [paymentMethods, setPaymentMethods] = useState<LocalPaymentMethod[]>([]);

  useEffect(() => {
    fetch(url)
      .then((res) => res.json())
      .then((methods: RemotePaymentMethod[]) => {
        if (methods.length === 0) return setPaymentMethods([]);
        const extended = methods.map((m) => ({ provider: m.name, label: `Pay with ${m.name}` }));
        extended.push({ provider: "cash", label: "Pay in cash" });
        setPaymentMethods(extended);
      });
  }, []);

  return (
    <div>
      {paymentMethods.map((method) => (
        <label key={method.provider}>
          <input type="radio" defaultChecked={method.provider === "cash"} />
          {method.label}
        </label>
      ))}
      <button>${amount}</button>
    </div>
  );
};
```

Nesse tamanho não há problema. Mas, para mudar esse component, é preciso entender quatro coisas juntas: como a requisição é enviada, como os dados do servidor são convertidos para a tela, como um meio de pagamento é desenhado e como a área de pagamento inteira é desenhada. Quando o código cresce, quem lê precisa ficar indo e voltando entre essas quatro coisas.

## Hooks e pure components

A primeira coisa a tirar é o state e o fetch. Quando o código que não tem a ver com desenhar a tela passa da metade do component, ele vai para um hook. `usePaymentMethods` cuida do fetch e da conversão, e o component só recebe o array que o hook entrega e desenha.

A segunda é o JSX que desenha a lista. Quando aparece um bloco que dá para desenhar só com props, separe-o em um component. `PaymentMethods` é um pure component que só recebe um array de meios de pagamento e desenha, então é fácil de testar e de reutilizar.

```tsx
const usePaymentMethods = () => {
  const [paymentMethods, setPaymentMethods] = useState<LocalPaymentMethod[]>([]);
  useEffect(() => { /* 위의 fetch와 변환 */ }, []);
  return { paymentMethods };
};

export const Payment = ({ amount }: { amount: number }) => {
  const { paymentMethods } = usePaymentMethods();
  return (
    <div>
      <PaymentMethods paymentMethods={paymentMethods} />
      <button>${amount}</button>
    </div>
  );
};
```

O autor chama as duas mudanças de [Extract Function](https://refactoring.com/catalog/extractFunction.html), ou seja, a refatoração que divide uma função em duas. Isso porque no React um component também é uma função. Nenhum conceito novo foi trazido.

Mas ainda restam dois pontos. Dentro da tela há a decisão "se for dinheiro, selecionar por padrão", e dentro do hook há o código que converte a resposta para a tela. As regras de negócio vazaram para a tela e para o hook.

## Regras reunidas em um domain object

Terceiro: quando as decisões sobre os mesmos dados estão espalhadas pela tela e pelo hook, elas são reunidas em uma única class `PaymentMethod`. Como vimos no post deste blog sobre [modelo de domínio](/260418), as regras ficam ao lado dos dados.

```ts
class PaymentMethod {
  constructor(private remote: RemotePaymentMethod) {}
  get provider() { return this.remote.name; }
  get label() { return this.provider === "cash" ? "Pay in cash" : `Pay with ${this.provider}`; }
  get isDefaultMethod() { return this.provider === "cash"; }
}

const convertPaymentMethods = (methods: RemotePaymentMethod[]) =>
  methods.length === 0
    ? []
    : [...methods.map((m) => new PaymentMethod(m)), new PaymentMethod({ name: "cash" })];
```

Agora o radio da tela só pergunta ao objeto, com `defaultChecked={method.isDefaultMethod}`. O pagamento em dinheiro também é uma instância da mesma class, então a tela não precisa distinguir o que veio do servidor do que o app acrescentou.

![Payment chama usePaymentMethods, o hook cria PaymentMethod e PaymentMethods só desenha](7.png?w=720)

O autor diz que assim os testes ficam mais fáceis. Quanto mais fáceis, é mais rápido ver no código. Abaixo está um teste que escrevi, e ele não precisa de React, nem de renderizar a tela, nem de simular o fetch.

```ts
test("서버가 준 결제 수단 끝에 현금 결제를 기본값으로 붙인다", () => {
  const methods = convertPaymentMethods([{ name: "apple" }, { name: "google" }]);

  expect(methods.map((m) => m.label)).toEqual(["Pay with apple", "Pay with google", "Pay in cash"]);
  expect(methods.filter((m) => m.isDefaultMethod).map((m) => m.provider)).toEqual(["cash"]);
});

test("서버가 아무것도 주지 않으면 현금 결제도 보여 주지 않는다", () => {
  expect(convertPaymentMethods([])).toEqual([]);
});
```

Para conferir a mesma regra com o código inicial, era preciso renderizar o component, interceptar o fetch e esperar os radios aparecerem. Com a regra tirada para um objeto, uma chamada de função basta para conferir.

A estrutura de arquivos nesse ponto é esta. Quando chega um requisito novo, já está decidido onde o código vai.

```text
src
├── components
│   ├── Payment.tsx
│   └── PaymentMethods.tsx
├── hooks
│   └── usePaymentMethods.ts
└── models
    └── PaymentMethod.ts
```

## A função de doação e useRoundUp

Para ver se essa estrutura aguenta mesmo, o autor acrescenta mais uma função: arredondar para cima o valor do pedido e deixar o usuário doar a diferença. Num pedido de 19,80 dólares, pergunta sobre uma doação de 0,20 dólar e, se o usuário concordar, o botão mostra 20 dólares.

![Uma tela de pagamento com uma caixa de doação de 0,2 dólar acrescentada abaixo dos meios de pagamento](8.png?w=600)

De propósito, o autor coloca no começo o estado de concordância e o cálculo dentro do component de pagamento. O component fica pesado de novo. A ordem para arrumar é a mesma de antes: o state e o cálculo vão para o hook `useRoundUp`, a montagem do texto vai para uma função helper e a caixa de seleção vai para o component `DonationCheckbox`.

```ts
export const useRoundUp = (amount: number) => {
  const [agreeToDonate, setAgreeToDonate] = useState(false);

  const { total, tip } = useMemo(() => ({
    total: agreeToDonate ? Math.floor(amount + 1) : amount,
    tip: parseFloat((Math.floor(amount + 1) - amount).toPrecision(10)),
  }), [amount, agreeToDonate]);

  const updateAgreeToDonate = () => setAgreeToDonate((v) => !v);
  return { total, tip, agreeToDonate, updateAgreeToDonate };
};
```

`toPrecision(10)` é o código que remove o erro de cálculo com decimais. Se você calcular `20 - 19.8` direto, sai `0.1999999999999993` em vez de 0.2.

O autor vê um hook assim como uma state machine por trás da tela. Quando chega um clique da tela, ele cria um state novo, e o state novo faz a tela ser desenhada de novo. A posição do autor é que, mesmo usado em um só lugar, vale a pena extraí-lo porque deixa o component focado em desenhar.

Terminada a arrumação, o component de pagamento chama dois hooks e enfileira dois components filhos e um botão. Uma função a mais foi adicionada, mas o que o component de pagamento faz continua igual.

![Abaixo de Payment ficam os dois hooks useRoundUp e usePaymentMethods e os dois components PaymentMethods e DonationCheckbox](9.png?w=720)

## Regras por país e shotgun surgery

O próximo requisito é usar uma unidade de arredondamento diferente por país. O Japão arredonda para 100 ienes, a Dinamarca para 10 coroas. O autor mostra primeiro, de propósito, o caminho que parece fácil: receber o código do país como prop e espalhar condicionais por toda parte.

```tsx
// useRoundUp 안
total: agreeToDonate
  ? countryCode === "JP" ? Math.floor(amount / 100 + 1) * 100 : Math.floor(amount + 1)
  : amount,

// 체크박스 문구 helper 안
const currencySign = countryCode === "JP" ? "¥" : "$";

// 버튼 JSX 안
<button>{countryCode === "JP" ? "¥" : "$"}{total}</button>
```

A mesma decisão `countryCode === "JP"` foi parar em três lugares: o hook, o helper e o botão. Acrescentando a Dinamarca, é preciso mexer de novo nos três. Esse estado, em que uma única mudança obriga a editar vários arquivos ao mesmo tempo, se chama shotgun surgery.

![Barras coloridas que representam regras por país espalhadas por vários components, hooks e domain objects](10.png?w=720)

Diferente dos estágios anteriores, aqui o problema não aparece só olhando o código. Três condicionais não são difíceis de ler. O problema só aparece quando você conta quantos lugares precisa mudar para acrescentar mais um país.

## Diferenças por país reunidas em um Strategy

O autor transforma a própria diferença entre países em objeto. Primeiro cria uma interface e uma class por país, trocando as condicionais por classes. São o [Extract Class](https://refactoring.com/catalog/extractClass.html) e o [Replace Conditional with Polymorphism](https://refactoring.com/catalog/replaceConditionalWithPolymorphism.html) do catálogo de refatorações.

```ts
interface PaymentStrategy {
  getRoundUpAmount(amount: number): number;
  getTip(amount: number): number;
}

class PaymentStrategyAU implements PaymentStrategy { /* 1달러 단위 */ }
class PaymentStrategyJP implements PaymentStrategy { /* 100엔 단위 */ }
```

Depois de prontas, ficou claro que o que muda por país é só o símbolo da moeda e o cálculo do arredondamento. Então o autor junta as classes em uma com [Inline Class](https://refactoring.com/catalog/inlineClass.html) e recebe pelo construtor só as partes que mudam. Em JavaScript dá para passar funções como valores, então basta receber o cálculo do arredondamento como função. Abaixo está uma versão que encurtei do resultado.

```ts
class CountryPayment {
  constructor(readonly currencySign: string, private roundUp: (n: number) => number) {}
  getRoundUpAmount(n: number) { return this.roundUp(n); }
  getTip(n: number) { return parseFloat((this.getRoundUpAmount(n) - n).toPrecision(10)); }
}

const japan = new CountryPayment("¥", (n) => Math.floor(n / 100 + 1) * 100);
japan.getRoundUpAmount(3312); // 3400
japan.getTip(3312);           // 88
```

Agora o hook e os components não sabem nada de países. Eles recebem esse único objeto e só usam `strategy.getRoundUpAmount(amount)` e `strategy.currencySign`. Para acrescentar um país, basta criar mais um objeto, e nenhum arquivo precisa mudar.

![O component olha só para PaymentStrategy, e as três implementações por país ficam reunidas atrás dele](11.png?w=720)

Criar uma interface e depois juntá-la de novo pode parecer um desvio inútil. Eu acho que esta é a parte do original com mais a ensinar. Criar uma class por país revelou o que era comum e o que mudava, e quando ficou claro que a diferença tinha se reduzido a uma função, as classes foram retiradas. Decidir quando retirar um padrão é mais difícil do que trazê-lo.

## Tirando o fetch do hook

Por último, o fetch e a conversão dentro de `usePaymentMethods` são tirados para uma função comum. Um hook só pode ser usado no React e cresce rápido quando você acrescenta tratamento de erro ou novas tentativas. Uma função comum pode ser usada em qualquer lugar.

```ts
const fetchPaymentMethods = async () => {
  const response = await fetch(`${API}/payment-methods?countryCode=AU`);
  return convertPaymentMethods(await response.json());
};

export const usePaymentMethods = () => {
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  useEffect(() => {
    fetchPaymentMethods().then(setPaymentMethods);
  }, []);
  return { paymentMethods };
};
```

Assim, se a estrutura da resposta do servidor mudar, só esta função precisa ser corrigida. O autor escreve que essa função age como uma Anti-Corruption Layer ou um Gateway, mas eu acho que [Gateway](https://martinfowler.com/articles/gateway-pattern.html), que envolve num só lugar o acesso a um sistema externo, é o nome que combina melhor com este exemplo. A resposta do servidor é só `{ name }`, então quase não há o que traduzir do significado de outro modelo.

A estrutura final é esta: o desenho nos components, o state nos hooks, as regras nos domain objects e as requisições de rede em funções.

![A estrutura final, com Payment e seus components filhos, os dois hooks, PaymentStrategy e PaymentMethod, e o Fetcher, cada um em seu quadro](12.png?w=720)

O autor cita cinco vantagens de dividir assim: é fácil achar onde está um problema, o código é fácil de reutilizar e combinar, é fácil de ler, acrescentar funções não abala o todo e dá para trocar só a view layer. Sobre a última, o próprio autor acrescenta que é algo muito raro na maioria dos projetos.

## O que aparece ao rodar o exemplo

Se você baixar o repositório de exemplo do autor e rodar a checagem de tipos e os testes, tudo passa. Mas, olhando a estrutura, há três coisas que vale saber antes de copiá-lo como está. Duas já estão no código do repositório, e uma aparece quando a estrutura é ampliada.

### Um Strategy novo a cada render

O component de pagamento recebe o Strategy como prop e, se nada for passado, cria um padrão com `new`. E o `useRoundUp` coloca o cálculo em `useMemo` para refazê-lo só quando esse Strategy mudar.

```tsx
export const Payment = ({
  amount,
  strategy = new PaymentStrategy("$", roundUpToNearestInteger),
}: { amount: number; strategy?: PaymentStrategy }) => {
  const { total, tip } = useRoundUp(amount, strategy); // 안에서 [agreeToDonate, amount, strategy]
  // ...
};
```

O problema é que, em JavaScript, valores padrão [são criados de novo a cada chamada da função](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/Default_parameters). A cada vez que a tela é redesenhada surge um Strategy novo, então o `useMemo` entende que mudou e recalcula toda vez. Passando a mesma instância, ele calcula uma vez só. O `App.tsx` do repositório não passa Strategy, então o app passa de fato por esse caminho.

O cálculo deste exemplo são algumas somas, então nada fica lento. O problema é que nem o artigo nem o repositório definem quem cria o Strategy e onde ele é passado. Se fosse eu, criaria as instâncias como constantes no topo do arquivo e as pegaria pelo código do país para passar.

```ts
const strategies = {
  AU: new CountryPayment("$", (n) => Math.floor(n + 1)),
  JP: new CountryPayment("¥", (n) => Math.floor(n / 100 + 1) * 100),
} as const;

<Payment amount={amount} strategy={strategies[countryCode]} />
```

### Um fetch sem dependency array

O `useEffect` do artigo original tem `[]`, mas o `usePaymentMethods` do repositório não tem dependency array. Um effect sem array roda de novo a cada render.

Por isso o fetch não para. Quando a resposta chega, o state muda; como o state mudou, a tela é redesenhada; como foi redesenhada, o effect faz fetch de novo. `convertPaymentMethods` devolve um array novo toda vez, então o React entende que o state mudou.

Se você trocar o fetch por um falso que responde na hora e contar as chamadas, ele é chamado mais de cem vezes em pouco tempo. Com `[]` é uma vez. Os testes do repositório só verificam se o texto aparece na tela, então não pegam essa repetição. Quem digitou o código acompanhando o artigo original está bem; só é afetado quem pega o código do repositório como está.

### O race ao receber o código do país como prop

O fetch effect do original também não tem código de limpeza. Agora ele faz fetch só uma vez no início, então tudo bem. Mas, no momento em que o `countryCode=AU` da URL passa a vir como prop, surge um problema.

A cada troca de país sai uma requisição nova, e uma resposta atrasada do país anterior pode sobrescrever a resposta do país novo. A documentação oficial do React, em [Synchronizing with Effects](https://react.dev/learn/synchronizing-with-effects), diz para descartar a resposta anterior com uma flag `ignore` nesses casos. Quando eu levar essa estrutura para outro projeto, escreveria assim desde o começo.

```ts
useEffect(() => {
  let ignore = false;
  fetchPaymentMethods(countryCode).then((methods) => {
    if (!ignore) setPaymentMethods(methods);
  });
  return () => { ignore = true; };
}, [countryCode]);
```

O cálculo de arredondamento do original, `Math.floor(amount + 1)`, soma mais um quando o valor já é inteiro, então 20 dólares viram 21; se for levar isso para um serviço real, primeiro é preciso decidir se isso é intencional.

## Quando usar esta estrutura

O próprio autor diz que dividir assim não é uma regra fixa. Components pequenos e bem coesos são mais fáceis de entender em um único arquivo. Num app de Todo ou num app com um só formulário, tudo bem colocar tudo em components, e ele deixa claro que fez o exemplo complexo de propósito para mostrar muitos padrões.

Fowler, no mesmo texto, também diz para usar essa divisão só em unidades pequenas. Quando o app cresce, as pastas de primeiro nível são divididas por área de negócio e, dentro de cada uma, as camadas são separadas. Se você levar as pastas `components/`, `hooks/` e `models/` que vimos antes como estão para a estrutura de primeiro nível de um app grande, chega ao formato que Fowler disse para evitar.

Dan Abramov seguiu um caminho parecido. Em 2015 ele [escreveu que deveríamos separar](https://medium.com/@dan_abramov/smart-and-dumb-components-7ca2f9a7c7d0) components com state de components que só desenham, e em 2019 acrescentou no topo do post uma frase dizendo que não recomenda mais isso. Os Hooks fazem o mesmo trabalho sem forçar a separação.

A extração de hooks do original também se aproxima dessa abordagem. Não há um component com state à parte; o `Payment`, que chama os hooks, assume esse papel junto.

Sobre o fetch, a documentação oficial do React vai um passo além. [You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect) diz que tirar o fetch para um custom hook facilita a migração depois, mas recomenda antes de tudo os recursos de busca de dados do framework ou ferramentas como TanStack Query. Se você tirar o fetch para uma função comum como faz o original, pode entregar essa função direto ao TanStack Query, e a library cuida do race e das chamadas repetidas que vimos. Como amarrar chaves e funções tratei à parte em [queryKey](/260104).

Resumindo, a ordem do original, hook, pure component, domain object, Strategy e função fetch, vale a pena seguir como está, porque em cada etapa o incômodo daquela etapa vira o motivo da próxima. Mas não é preciso ir até o fim. Se há muito código sem relação com a tela, vá até os hooks; se a mesma decisão está espalhada, até os domain objects; se uma mudança obriga você a editar vários arquivos, até o Strategy.

E, se usar Strategy, decida primeiro onde as instâncias são criadas, e, se colocar o fetch num effect, escreva antes o código de limpeza e o dependency array. São essas duas coisas que o original omite que quebram primeiro quando você leva a estrutura para a prática. Vale parar um momento para ver em qual etapa de incômodo o seu código está agora.

:::ref
- [docs] [Microsoft Azure Architecture Center, Anti-corruption Layer pattern](https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer)
- [article] [Juntao Qiu, Headless Component](https://martinfowler.com/articles/headless-component.html)
- [article] [Juntao Qiu, Data Fetching Patterns in Single-Page Applications](https://martinfowler.com/articles/data-fetch-spa.html)
:::
