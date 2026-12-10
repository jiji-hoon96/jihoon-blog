---
emoji: 🧠
title: "Gerenciamento de estado"
seoTitle: "Gerenciamento de estado no frontend: 7 tipos no React"
date: "2026-05-18"
updatedAt: '2026-12-10'
categories: frontend gerenciamento-de-estado React arquitetura
description: "O estado no frontend em sete tipos: local, global, servidor, formulário, URL, externo e guards. Onde cada um fica, o que observar e quatro perguntas."
keywords: "gerenciamento de estado no frontend, gerenciamento de estado React, TanStack Query, estado do servidor vs estado do cliente, estado na URL, estado de formulário, State Colocation, fonte única da verdade"
locale: pt-BR
translationOf: '260518'
sourceHash: 884ee3e85e44c59a6fdf0fe5ca7c6213f376694073bccb7f65cec281fb029b63
---

Este post divide o estado do frontend em sete tipos e explica, para cada um, onde ele deve ficar e com o que tomar cuidado. Ele não compara qual biblioteca é melhor. No final, resume tudo em quatro perguntas para fazer antes de criar um estado.

Escolhi este tema por um motivo simples. Sempre que eu perguntava a colegas de frontend e de outras áreas "Qual é a parte mais chata do trabalho de frontend?", a resposta que eu mais ouvia era "Gerenciar o fluxo de estado".

Hoje a IA escreve código por nós, então passamos menos tempo olhando o código linha por linha. Por isso acho que precisamos ainda mais de um olho treinado para perceber quando o código gerado pela IA deixou um estado no lugar errado.

## O que é estado

Estado é um valor que afeta a tela e muda com o tempo.

Um post do [hoseung.me](https://blog.hoseung.me/2021-12-05-state-management) descreve estado como "todos os dados que podem afetar a UI". Número de curtidas, itens do carrinho, se um modal está aberto, valores de input, o usuário logado, a aba selecionada, se algo está carregando: tudo isso é estado.

A documentação oficial do React chama o estado de ["a memória de um componente"](https://react.dev/learn/state-a-components-memory). Ou seja, um mecanismo que lembra um valor mesmo quando o componente é renderizado de novo e avisa o React para renderizar de novo quando o valor muda. Se o mesmo componente aparece dez vezes em uma página, surgem dez cópias separadas do estado.

Então uma constante que não muda não é estado. Um design token definido no build não é estado, mas o modo escuro que o usuário liga e desliga é.

O estado também não precisa morar dentro de um componente. Valores em cookies, no localStorage e na URL também são estado, e dados que você buscou do servidor e está guardando também são.

## Por que estado é complicado

Estado é complicado porque não dá para ver de relance onde todos esses estados são criados, quem os muda e quando eles somem.

Pense em uma única página do serviço em que você trabalha: ela tem de dezenas a centenas de componentes. Alguns têm o próprio estado, outros dividem estado com os irmãos, outros recebem do pai. Tem estado que precisa sobreviver a um refresh, e tem estado que precisa sumir quando a aba é fechada.

Isso cria cadeias invisíveis. Clicar em A faz os dados de B serem buscados de novo, isso fecha C, e quando C fecha, o que você estava digitando no formulário some. Se essa cadeia não estiver escrita em nenhum lugar do código, você precisa redesenhá-la na cabeça toda vez que for corrigir um bug.

Acho que o primeiro passo para organizar essas cadeias é saber que o estado tem tipos.

## Os sete tipos de estado

A primeira divisão é entre estado do servidor e estado do cliente.

[Kent C. Dodds](https://kentcdodds.com/blog/application-state-management-with-react) divide o estado entre o que você guarda para usar rápido as informações do servidor (Server Cache) e o que existe só na tela para a interface funcionar (UI State). A [documentação do TanStack Query](https://tanstack.com/query/latest/docs/framework/react/guides/does-this-replace-client-state) também se apresenta como uma biblioteca de estado do servidor e classifica Redux, MobX e Zustand como bibliotecas de estado do cliente.

Os dois se comportam de forma diferente.

O estado do servidor chega de forma assíncrona, pode ser alterado por outros usuários e fica desatualizado com o tempo. O estado do cliente muda na hora, está sob nosso controle e volta ao valor inicial no refresh.

Se você trata os dois com a mesma ferramenta, acaba escrevendo sozinho todo o código para coisas como quando descartar o cache e quando buscar de novo em segundo plano.

Eu divido ainda mais, em sete tipos. Esses sete não seguem um único critério, então um mesmo estado pode cair em dois tipos. Mais do que uma classificação perfeita, pense neles como perguntas que você faz ao decidir como lidar com um estado.

- **Estado local (Local State)**: estado usado só dentro de um componente ou de uma árvore pequena
- **Estado global (Global State)**: estado que o app inteiro compartilha
- **Estado do servidor (Server State)**: estado cujo original está no servidor, enquanto o cliente guarda uma cópia
- **Estado de formulário (Form State)**: estado que só existe enquanto o usuário está digitando
- **Estado na URL (URL State)**: estado que fica na barra de endereço, então pode ser compartilhado e sobrevive a um refresh
- **Estado externo (External State)**: estado que fica fora do React, como cookies, localStorage, sessionStorage e IndexedDB
- **Guard de estado (State Guard)**: não é estado em si, mas a lógica que olha o estado para bloquear ou permitir o acesso

Também existem fluxos complexos que pedem uma máquina de estados e estado de colaboração em tempo real, mas este post não trata deles.

## Estado local

Estado local é usado só dentro de um componente, e quem está de fora não precisa nem tem o direito de saber dele. Coisas como se um modal está aberto, se um toggle está ligado ou o termo de busca sendo digitado.

```tsx
function SearchBox() {
  const [query, setQuery] = useState("");
  return <input value={query} onChange={(e) => setQuery(e.target.value)} />;
}
```

O difícil do estado local é decidir em qual componente colocá-lo.

Se dois componentes irmãos precisam ver o mesmo valor, você sobe o estado para o pai em comum e passa para baixo como props. Até aqui, todo mundo faz isso naturalmente.

Mas quando o código muda depois e só um filho passa a usar aquele estado, quase ninguém desce o estado de volta para esse filho. É esse o problema que o post [State Colocation de Kent C. Dodds](https://kentcdodds.com/blog/state-colocation-will-make-your-react-app-faster) aponta.

Aí o pai acumula estado que não tem nada a ver com ele, e toda vez que esse estado muda, todos os filhos abaixo do pai são renderizados de novo.

**Por isso, deixe o estado o mais perto possível do código que o usa.** Se só um filho usa um estado, mova-o para dentro desse filho. O pai fica mais leve na mesma medida.

## Estado global

Estado global é o estado que precisa poder ser lido de qualquer lugar do app. Dados de login, tema, idioma e notificações são candidatos.

Criar um estado global é como prometer que qualquer lugar do app pode ler esse valor por esse nome. O código não mostra quais componentes dependem desse valor, então o app ganha mais uma ligação invisível. Por isso, antes de criar um estado global, eu questiono mais uma vez se o app inteiro realmente precisa dele.

## Estado do servidor

O que torna o estado do servidor complicado é a natureza dos dados.

Se você coloca os dados da API em `useState` e gerencia sozinho o carregamento e os erros com booleanos, acaba escrevendo o mesmo código várias vezes em cada tela. Tanner Linsley, criador do TanStack, diz que o estado do cliente é síncrono e previsível. Já o estado do servidor chega de forma assíncrona e é compartilhado por vários componentes, então cache, nova busca e erros precisam ser tratados com cuidado. Por isso os dois não são tratados com a mesma ferramenta.

Os dados do servidor que o cliente guarda são uma foto tirada em algum momento. Com o tempo, eles se afastam do valor real no servidor. As requisições também podem falhar, então surgem estados à parte como aguardando, falhou e deu certo.

Acima de tudo, não há garantia de que as respostas voltem na ordem em que as requisições foram enviadas. Se você digita "react" rápido em um campo de busca, saem uma após a outra as requisições de r, re, rea, reac e react. Mas se a resposta de "react" chega primeiro e a de "rea" chega depois, a tela fica com os resultados de "rea". Para evitar isso, você precisa escrever toda vez um código que cancele a requisição anterior ou numere cada requisição.

## Estado de formulário

O estado de formulário muda com muita frequência enquanto o usuário digita e, em geral, some depois do envio. Ele não é compartilhado com nenhum outro lugar e, na maioria das vezes, também não tem onde ser salvo.

O problema é que ele muda com frequência. Se você renderiza de novo a cada tecla, em um formulário grande dá para ver a digitação ficando lenta. Além disso, um formulário não tem só valores. Validação, se algo foi editado, se está enviando, mensagens de erro e em qual etapa o usuário está convivem juntos em um mesmo formulário.

Em um formulário de pagamento dividido em várias etapas, o usuário espera que as etapas concluídas continuem lá mesmo que ele dê refresh no meio. Se você guarda isso só em `useState`, um refresh apaga tudo. Por isso, valores que só precisam durar dentro da aba vão para o sessionStorage, e etapas que precisam ser compartilhadas vão para a URL. Assim, o estado de formulário é usado junto com o estado externo ou o estado na URL, conforme o tempo que ele precisa durar.

## Estado na URL

Imagine escolher uma categoria, uma ordenação e um número de página em uma página de busca. Se você guarda esses valores em `useState`, surgem três problemas.

- No refresh, os filtros voltam ao início
- Se você manda o endereço para um amigo, ele vê a página sem filtros
- Apertar voltar não leva aos filtros anteriores

**Coloque esse tipo de valor na URL.** A URL cuida do refresh, do compartilhamento e do botão voltar sem nenhum código extra.

```
/products?category=shoes&sort=price-desc&page=2
```

Essa única linha de endereço contém "a página 2 da categoria sapatos, ordenada do maior para o menor preço".

Só que a URL fica à vista de todo mundo. Não coloque nela valores que os outros não podem ver, como senhas ou tokens de autenticação.

Se você coloca na URL, do jeito que está, um termo de busca que muda a cada tecla, o histórico acumula uma entrada por caractere. Nesse caso, aplique depois que a digitação parar ou, em vez de `push`, que adiciona uma nova entrada no histórico, use `replace`, que substitui a atual.

Os valores da URL são sempre strings. Para guardar números ou arrays, você precisa de código que os converta em string e depois de volta, e caracteres como coreano ou `&` precisam ser [reescritos segundo regras definidas](https://developer.mozilla.org/en-US/docs/Web/API/URLSearchParams). Escrever isso à mão toda vez facilita o surgimento de bugs.

```tsx
const params = new URLSearchParams(location.search);
const page = Number(params.get("page") ?? "1");
params.set("page", String(page + 1));
navigate(`?${params.toString()}`);

const [page, setPage] = useQueryState("page", parseAsInteger.withDefault(1));
```

As quatro linhas de cima são código escrito à mão, e a última linha usa o [nuqs](https://nuqs.dev/). No nuqs, parsers como `parseAsInteger` cuidam da conversão de strings e dos tipos. Ele funciona na maioria dos ambientes, como Next.js, React Router, TanStack Router e Remix.

URLs também têm limite de tamanho. Servidores, navegadores e serviços que geram prévias de compartilhamento aceitam tamanhos diferentes, e alguns cortam antes do que você imagina. Por isso, deixe na URL só os filtros principais que precisam ser compartilhados e passe o resto para o sessionStorage ou para o servidor.

## Estado externo

Estado externo é o estado que fica fora do React, como cookies, localStorage, sessionStorage e IndexedDB. Mesmo que o React remova um componente e o renderize de novo, esses valores continuam lá.

Qual armazenamento usar depende de quanto tempo o valor precisa durar, do tamanho dele, de se ele precisa ser lido na hora e de se precisa de segurança.

- **Tokens de autenticação**: a [OWASP](https://owasp.org/www-community/HttpOnly) recomenda primeiro cookies HttpOnly e Secure, que o JavaScript não consegue ler. O localStorage pode ser lido pelo JavaScript, então, se um script malicioso entrar, ele leva o token do jeito que está
- **Valores que precisam durar e não são sensíveis**: vão para o localStorage
- **Valores que podem sumir quando a aba fecha**: vão para o sessionStorage
- **Cache offline, dados grandes, arquivos**: vão para o IndexedDB

Cookies, localStorage e sessionStorage só guardam strings. Para guardar um objeto, é preciso convertê-lo com `JSON.stringify` e trazê-lo de volta com `JSON.parse`, e nesse caminho alguns valores mudam ou se perdem.

```ts
JSON.stringify({ when: new Date() });
// → { "when": "2026-05-19T..." } — Date becomes a string

JSON.stringify({ map: new Map([["a", 1]]) });
// → { "map": {} } — Map is lost entirely

JSON.stringify({ value: undefined });
// → "{}" — the undefined field is omitted
```

`Date` vira string, e `Map`, `Set` e `undefined` somem. `BigInt` simplesmente lança um erro. Por isso, ao colocar objetos em um armazenamento externo, você precisa saber quais valores quebram e, se necessário, adicionar uma camada de conversão.

O problema maior é que o React não fica sabendo das mudanças no estado externo. Gravar um valor no localStorage não renderiza o componente de novo. Normalmente há três formas de resolver isso.

- **Hook customizado**: envolver em um hook como `useLocalStorage` para manter em sincronia com o estado do React. É leve, mas casos como várias abas ou renderização no servidor ficam por sua conta
- **`useSyncExternalStore`**: um hook que chegou no React 18 e que, ao ler valores de fora do React, evita que só uma parte da tela mostre um valor antigo
- **Recursos da biblioteca**: bibliotecas de estado oferecem integração com armazenamento por padrão, como o `persist` do Zustand e o `atomWithStorage` do Jotai

**Quando você traz estado externo para o React, manter os dois em sincronia vira responsabilidade nossa.** Outra aba pode mudar o valor, o servidor pode mudar um cookie, ou o usuário pode editar o localStorage direto nas ferramentas de desenvolvedor. Bugs graves costumam surgir em casos assim.

## Guards de estado

Um guard de estado é a lógica que olha o estado para bloquear ou permitir uma navegação ou uma ação. O exemplo mais comum é o guard de autenticação, que bloqueia usuários que não fizeram login.

```tsx
function ProtectedRoute({ children }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) return <Spinner />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
}
```

Também existem guards de permissão, que só deixam entrar certos papéis, guards de fluxo, que separam os caminhos de entrada, e guards de validação, que só liberam a próxima etapa depois que a anterior for concluída.

Guards tendem a se acumular em um só lugar. Um único componente acaba contendo "se não fez login, vai para a página de login; se não tem permissão, vai para o 403; se o carrinho está vazio, vai para a página de produtos; se o usuário está suspenso, vai para uma página de aviso". Quando cresce assim, fica difícil descobrir qual condição bloqueou você.

**Por isso, cada guard verifica uma única coisa, e vários guards são combinados envolvendo uns aos outros.** Escreva assim.

```tsx
<AuthGuard>
  <RoleGuard role="admin">
    <FlowGuard require={["cartHasItems"]}>
      <CheckoutPage />
    </FlowGuard>
  </RoleGuard>
</AuthGuard>
```

Assim, adicionar um guard novo não exige mexer nos existentes.

Ao escrever um guard, pense mais em para onde mandar o usuário depois de bloqueá-lo do que no bloqueio em si. Se você só bloqueia e não há para onde mandá-lo, o usuário vê uma tela em branco ou um carregamento que nunca termina.

O bug mais comum é a tela protegida aparecer por um instante antes de a verificação terminar. Checar o login quase sempre exige perguntar ao servidor, o que leva tempo, e nesse intervalo `isAuthenticated` fica `false` por um momento. Se você não trata o caso de carregamento separadamente, a tela protegida aparece nessa brecha, ou um usuário logado é mandado por engano para a página de login.

```tsx
// Ignores loading and handles only missing data => incorrect
if (!user) return <Navigate to="/login" />;

// Treat loading as a first-class state (early return) => correct
if (isLoading) return <Spinner />;
if (!user) return <Navigate to="/login" replace />;
return children;
```

Guards de permissão costumam usar uma de duas abordagens.

- **RBAC**: concede permissões por papel. É simples, mas quanto mais você divide os papéis, mais o número de papéis cresce
- **ABAC**: decide as permissões combinando atributos, como "se for o autor, do mesmo time ou admin". É flexível para expressar regras, mas difícil de construir e de mudar

Recomendo verificar as permissões no router antes de entrar em uma tela, como no [guia de RBAC do TanStack Router](https://tanstack.com/router/v1/docs/framework/react/how-to/setup-rbac). Se, em vez de espalhar verificações de permissão pelo código, você as mantiver como dados, uma lista de papéis e permissões, quando a política mudar basta alterar os dados.

## Para fechar

Gerenciar estado é difícil porque muitas vezes esquecemos que o estado tem tipos, e que cada tipo precisa de ferramentas diferentes e de um jeito diferente de pensar.

Deixe o estado local perto de onde ele é usado, e questione mais uma vez se o estado global realmente precisa ser global. Trate o estado do servidor como uma cópia dos dados do servidor, e coloque os formulários no lugar que combina com quanto tempo eles precisam durar. Coloque na URL os valores que precisam ser compartilhados, e lembre que manter o armazenamento externo em sincronia é responsabilidade nossa. Divida os guards em partes pequenas e combine-as.

Resumindo em quatro perguntas, fica assim.

- Onde está o original desses dados?
- Esse valor pode ser calculado, ou realmente precisa ser guardado?
- Entre as combinações desses estados, existe alguma que não deveria ser possível?
- Esse estado realmente deveria estar neste lugar?

É fácil pedir para a IA "cria mais um `useState` aqui". Mas o que essa linha acrescenta às cadeias invisíveis do app, só quem lê o código sabe. Da próxima vez que for escrever um `useState`, espero que você pare um instante e se pergunte: "Que tipo de estado é este?"

:::ref
- [docs] [React, Choosing the State Structure](https://react.dev/learn/choosing-the-state-structure)
- [docs] [React, You Probably Don't Need Derived State](https://legacy.reactjs.org/blog/2018/06/07/you-probably-dont-need-derived-state.html)
- [docs] [XState](https://xstate.js.org/)
:::
