---
emoji: 📖
title: "Termos de domínio"
seoTitle: "Domínio, modelo de domínio e objeto de domínio no frontend"
date: "2026-04-13"
updatedAt: "2026-12-10"
categories: frontend arquitetura DDD
description: "Quatro termos de DDD com um exemplo de imposto de renda: por que a resposta de API não é modelo de domínio e como separar Entity de Value Object."
keywords: "modelo de domínio, objeto de domínio, modelo de objetos de domínio, modelo de domínio vs modelo de dados, Entity Value Object, terminologia DDD, DDD frontend, Eric Evans"
locale: pt-BR
translationOf: '260413'
sourceHash: 3caeaa4cbd5d2787be61ed22d3854c016fede45bbe4e5030c72beab1d44c3820
---

Quem lê sobre DDD vê as palavras domínio, modelo de domínio, objeto de domínio e modelo de objetos de domínio aparecerem o tempo todo. Este texto organiza o que cada um dos quatro termos significa.

Em resumo, os quatro termos seguem uma ordem do mais amplo para o mais estreito. O domínio é o mais amplo, e o objeto de domínio é o mais concreto. E, depois de entender essa ordem, dá para explicar também por que um tipo de resposta de API não é um modelo de domínio.

Eu também ouvia essas palavras com frequência, mas não conseguia responder com clareza a "o que é um domínio, exatamente?". (Quando comecei a programar, achava que domínio queria dizer www.) Todos os exemplos usam o cálculo do imposto de renda.

## Domínio

O domínio é a própria área de problemas que um programa tenta resolver. Se você constrói um serviço de declaração de impostos, "declaração de impostos" é o domínio; se constrói uma plataforma de sinistros de seguro, "sinistros de seguro" é o domínio. Eric Evans também define, em Domain-Driven Design (2003), o domínio como uma área de conhecimento ou atividade.

Por isso o domínio não é código. É um problema que já existia no mundo real antes de qualquer software.

As telas que quem desenvolve frontend constrói são uma janela que mostra esse domínio ao usuário e permite que ele o manipule. Se você constrói um serviço de restituição de impostos como Toss Income ou 3o3, acaba levando para a tela conceitos como tipo de renda, coeficiente de despesas, dedução da renda, crédito tributário e valor da restituição. Então quem desenvolve frontend também precisa saber qual problema o serviço resolve.

Até um único domínio como "impostos", olhando por dentro, tem vários domínios menores. Desenhando a ordem do cálculo do imposto de renda só até onde eu entendo, fica assim.

![Ordem do cálculo do imposto de renda, da receita bruta até o pagamento ou a restituição, dividida em quatro áreas: renda, dedução, imposto e resultado](1.png)

Cada etapa é um subdomínio com suas próprias regras e dados. Dentro do grande domínio de impostos, os subdomínios de renda, dedução, imposto e resultado estão encadeados. Como dividir isso no código é a questão com que a modelagem de domínio se ocupa.

## Modelo de domínio

O modelo de domínio é o que se obtém ao escolher do domínio só as partes necessárias para o problema que você quer resolver agora e organizá-las. Ele não contém todo o sistema tributário real, só os conceitos e regras necessários para mostrar a restituição estimada. É parecido com um diretor de cinema que escolhe apenas as cenas de que a história precisa.

O modelo de domínio não precisa ser código. Pode ser um desenho no quadro branco ou um entendimento que a equipe compartilha na cabeça. Do lado do código, [Martin Fowler](https://martinfowler.com/eaaCatalog/domainModel.html) define o modelo de domínio como um modelo de objetos que reúne os dados e as regras desses dados.

É aqui que quem desenvolve frontend costuma se confundir. É fácil olhar a estrutura de uma resposta de API e pensar "então este é o modelo de domínio". Mas a estrutura de uma resposta de API é um **modelo de dados**. Ela só define o formato em que os dados vão e voltam.

| Categoria            | Modelo de domínio                                              | Modelo de dados                            |
| -------------------- | -------------------------------------------------------------- | ------------------------------------------ |
| Propósito            | Expressar conceitos e regras de negócio                        | Definir a estrutura de armazenamento/transmissão |
| Linguagem            | Termos de negócio (base de cálculo, crédito tributário, valor da restituição) | Termos técnicos (string, number, array) |
| Contém               | Dados + comportamento (regras)                                 | Apenas estrutura de dados                  |
| Exemplo              | "A faixa de base de cálculo de até 14 milhões de wons tem alíquota de 6%" | `{ taxableBase: number, taxRate: number }` |

O modelo de dados só informa que chega um número chamado `taxRate`. O modelo de domínio também contém a regra de que esse número é definido pela faixa da base de cálculo.

**Se você não separa os dois, os componentes passam a depender diretamente da estrutura da resposta de API.** Aí, cada vez que o backend muda o nome de um único campo, é preciso corrigir o frontend em vários lugares.

## Objeto de domínio

O objeto de domínio é um conceito do modelo de domínio transformado em objeto ou tipo no código. [Jason Swett](https://www.codewithjason.com/difference-domains-domain-models-object-models-domain-objects/) chama de objeto de domínio o objeto do código que também existe como conceito no modelo de domínio.

Por exemplo, se o modelo de domínio tem um conceito chamado "renda global" e o código tem um tipo chamado `Income`, então `Income` é um objeto de domínio.

Nem todo objeto do código é um objeto de domínio. `HttpClient`, `LocalStorageAdapter` e `useDebounce` são ferramentas técnicas que não têm nada a ver com impostos, então não são objetos de domínio.

## Entity e Value Object

Evans divide os objetos de domínio em alguns tipos, e a divisão mais usada no frontend é Entity e Value Object. O que separa os dois é "com base em quê você decide se dois valores são iguais".

Uma **Entity** é um objeto que se distingue por um ID único. Uma declaração de imposto, um contribuinte e um registro de renda são exemplos. Se você corrige as deduções de uma declaração, mas o ID dela continua o mesmo, é a mesma declaração.

Um **Value Object** é um objeto cujo valor é o próprio significado. Um valor monetário, uma alíquota e uma faixa de tributação são exemplos. "Alíquota de 6%" é "alíquota de 6%" onde quer que seja usada, e, se todos os atributos forem iguais, é considerada a mesma coisa.

```typescript
interface TaxFiling {
  id: string;
  taxpayerName: string;
  taxYear: number;
  status: FilingStatus;
}

const isSameFiling = (a: TaxFiling, b: TaxFiling) => a.id === b.id;

interface Money {
  amount: number;
  currency: "KRW" | "USD";
}

const isSameMoney = (a: Money, b: Money) =>
  a.amount === b.amount && a.currency === b.currency;
```

`TaxFiling` decide se dois são iguais pelo `id`, então é uma Entity. Ter um campo `id` não torna algo uma Entity; ele se torna Entity quando você usa esse `id` para decidir se são iguais. `Money` é um Value Object porque dois valores são iguais quando `amount` e `currency` coincidem.

Essa distinção aparece logo no gerenciamento de estado. Quando você altera um item de uma lista, se for uma Entity, você o encontra pelo ID e o substitui; se for um Value Object, troca o valor inteiro por um novo.

## Modelo de objetos de domínio

Dos quatro termos, modelo de objetos de domínio é o que mais divide opiniões. Muita literatura usa modelo de domínio, modelo de objetos de domínio e modelo conceitual (conceptual model) praticamente como sinônimos.

Outra corrente o vê como um conceito do lado do código. Se você chama de modelo de objetos todos os objetos de código de um sistema e suas relações, aí entram também ferramentas técnicas como `HttpClient` e `useDebounce`. Separando só os objetos que representam conceitos do domínio e suas relações, o que sobra é o modelo de objetos de domínio.

Acho que a segunda visão é mais útil para quem desenvolve frontend. O código que escrevemos de fato sempre mistura objetos de domínio e objetos técnicos, e precisamos de um nome para separá-los.

Com essa visão, os quatro termos se estreitam nesta ordem: domínio, modelo de domínio, modelo de objetos de domínio, objeto de domínio. O que você realmente pensa ao escrever código frontend é o modelo de objetos de domínio: como dividir os tipos que representam conceitos do domínio e como ligá-los entre si.

## Para fechar

O domínio é a área de problemas que você quer resolver, e o modelo de domínio é o conceito obtido ao escolher e organizar só as partes necessárias. O modelo de objetos de domínio, na visão que escolhi, são os tipos que levam esses conceitos para o código e suas relações, e o objeto de domínio é cada um desses tipos.

Que diferença essa distinção faz no código, e onde colocar regras como o cálculo de impostos fora dos componentes, eu trato em [Modelo de domínio](/260418).

Da próxima vez que você olhar um tipo de resposta de API, sugiro se perguntar uma vez: "isto é um modelo de dados ou um modelo de domínio?".

:::ref
- [article] [Eric Evans, Domain-Driven Design (Book)](https://www.amazon.com/Domain-Driven-Design-Tackling-Complexity-Software/dp/0321125215)
:::
