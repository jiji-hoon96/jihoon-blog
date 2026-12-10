---
emoji: 🔑
title: "queryKey"
seoTitle: "queryKey no TanStack Query: guia de query key factory"
date: "2026-01-04"
updatedAt: "2026-12-10"
categories: frontend React TanStack-Query queryKey
description: "No TanStack Query, a queryKey é o nome do cache e a lista de dependências. Por que a gestão saiu de arrays inline para queryOptions e quando usar cada uma."
keywords: "queryKey, fábrica de chaves de consulta, queryKey do TanStack Query, regras para escrever queryKey, queryOptions, setQueryData, chaves de consulta de TkDodo, query-key-factory, React Query v5, invalidação de consultas"
locale: pt-BR
translationOf: '260104'
sourceHash: 1d747813023ed1e115ee0bb61dbbebb9b095d2f7d151e46c5714e2718ac6e460
---

Depois de usar o TanStack Query por um tempo, você começa a se perguntar onde e como colocar as queryKeys. Escrever como arrays direto dentro do componente, juntar em constantes ou numa query key factory, ou mover para o `queryOptions` do v5? Este post primeiro olha o que uma queryKey faz e depois segue, em ordem, os problemas que foram mudando o jeito de gerenciá-las.

Para adiantar a conclusão: cada abordagem surgiu para resolver um problema criado pela anterior. Então, em vez de escolher a mais nova, basta olhar qual problema o seu código tem agora e escolher com base nisso.

Eu também refiz várias vezes o meu jeito de gerenciar queryKeys. No começo eu escrevia arrays como `['user', userId]` direto dentro dos componentes. Como eu escrevia a mesma chave em vários lugares toda vez que invalidava, começaram a aparecer erros de digitação, então passei para um objeto de constantes como `QUERY_KEYS`. Depois li o artigo do TkDodo e fui para uma query key factory, depois para a biblioteca `@lukemorales/query-key-factory`, e quando o v5 saiu troquei de novo para `queryOptions`.

## Antes da queryKey

Antes de bibliotecas como o TanStack Query, a gente buscava dados combinando `useState`, `useEffect` e `fetch`.

```tsx
function UserProfile({ userId }: { userId: string }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    fetch(`/api/users/${userId}`)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) setUser(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  // ...
}
```

Esse código não tem cache. Por isso, se uma página tem dois componentes olhando o mesmo `userId`, a mesma requisição sai duas vezes. Se você vai para outra página e volta, busca tudo de novo do zero. Como você também não sabe quando os dados foram buscados, fica difícil montar algo como "mostrar primeiro o que já tem e buscar de novo por trás".

O que mais se usou em seguida foi a combinação de Redux com redux-thunk. Se você colocava os dados no store, outros componentes podiam usar os mesmos dados. Em troca, para buscar um único dado, era preciso escrever na mão toda vez os tipos de ação, o reducer e os estados de carregamento, sucesso e falha. Eu comecei a trabalhar nessa época e sempre me perguntava por que buscar um único dado exigia vários arquivos.

As duas abordagens esbarravam no mesmo problema. Para não repetir a mesma requisição, você precisa conseguir reconhecer que requisição é aquela. O SWR e o TanStack Query colocam um identificador em cada requisição e, se os identificadores são iguais, compartilham o cache. Esse identificador é a queryKey.

## O papel da queryKey

A documentação oficial do TanStack Query descreve a queryKey assim.

::::quote
:::translation
Em essência, o TanStack Query gerencia o armazenamento de consultas em cache com base em chaves de consulta. No nível mais alto, as chaves de consulta precisam ser um vetor... Desde que a chave de consulta seja serializável e **exclusiva para os dados da consulta**, ela pode ser usada.
:::

:::original
At its core, TanStack Query manages query caching for you based on query keys. Query keys have to be an Array at the top level... As long as the query key is serializable, and **unique to the query's data**, you can use it.
:::
::::

Quer dizer que a mesma chave significa os mesmos dados, e dados diferentes precisam ter chaves diferentes. O cache funciona com essa única regra.

A queryKey também faz o papel do array de dependências do `useEffect`. Assim como um effect roda de novo quando as dependências mudam, o TanStack Query busca dados novos quando a queryKey muda.

```tsx
const { data } = useQuery({
  queryKey: ['user', userId],
  queryFn: () => fetchUser(userId),
});
```

Quando `userId` muda de `'A'` para `'B'`, a chave muda. Essa chave não está no cache, então ele busca dados novos. Você não precisa escrever o código de "userId mudou, então precisa buscar de novo".

Mesmo que um array novo seja criado a cada renderização, ele é reconhecido como a mesma chave. Isso porque o TanStack Query compara os arrays pelo texto em que os transforma. Como essa comparação funciona eu expliquei separadamente em [como as queryKeys são comparadas](/251230).

## Regras para escrever queryKey

Sabendo que a queryKey é ao mesmo tempo o nome do cache e um array de dependências, as regras saem daí. A documentação oficial recomenda três.

### Forma de array

Se você passar uma string, ela é convertida em array internamente, então funciona. Mesmo assim, escrever um array desde o início é mais consistente.

```tsx
// 비권장
useQuery({ queryKey: 'todos', queryFn });

// 권장
useQuery({ queryKey: ['todos'], queryFn });
```

### Variáveis usadas pela queryFn

```tsx
// 잘못된 예: userId가 쿼리키에 없다
useQuery({
  queryKey: ['user'],
  queryFn: () => fetchUser(userId),
});

// 올바른 예
useQuery({
  queryKey: ['user', userId],
  queryFn: () => fetchUser(userId),
});
```

É igual ao array de dependências do `useEffect`. Toda variável usada dentro da função vai na chave. Se faltar uma, aparece um bug em que, mesmo com o usuário trocado, os dados do usuário anterior continuam na tela, e esse tipo de bug é difícil de achar.

### Do mais amplo ao mais específico

```tsx
// 좋다
['todos', 'list', { filter: 'done' }]
['todos', 'detail', todoId]

// 안 좋다 (순서가 뒤집혀 있음)
[{ filter: 'done' }, 'list', 'todos']
```

Essa ordem importa por causa da invalidação. `invalidateQueries` invalida todas as consultas que começam com a chave passada.

```tsx
// 모든 todos 관련 쿼리 무효화
queryClient.invalidateQueries({ queryKey: ['todos'] });
// → ['todos', 'list', ...], ['todos', 'detail', ...] 모두 매치된다

// list 쿼리만 무효화
queryClient.invalidateQueries({ queryKey: ['todos', 'list'] });
// → ['todos', 'list', ...]만 매치된다
```

Se você escreve o mais amplo primeiro, consegue expressar numa linha só desde "busque de novo todos os dados de todos" até "busque de novo só este item". No começo parece uma regra sem importância, mas depois que você erra a ordem uma vez e vê a invalidação cair no alcance errado, entende o valor dela.

## Como a gestão de queryKey mudou

Daqui em diante vamos ver, em ordem cronológica, as abordagens pelas quais passei no trabalho.

### Arrays inline

É a abordagem mais simples. Você combina strings e valores de props dentro do componente.

```tsx
function UserProfile({ userId }: { userId: string }) {
  const { data } = useQuery({
    queryKey: ['user', userId],
    queryFn: () => fetchUser(userId),
  });
  // ...
}

function PostList({ filter }: { filter: PostFilter }) {
  const { data } = useQuery({
    queryKey: ['posts', filter],
    queryFn: () => fetchPosts(filter),
  });
  // ...
}
```

No começo, isso basta.

O problema aparece quando o código cresce. Para invalidar depois de alterar os dados de um usuário, você precisa procurar toda vez qual era a chave da consulta de usuário. Também acontece de um lugar escrever `['user', userId]` e outro `['users', userId]`. São caches diferentes, então a invalidação só pega um deles.

### Objeto de constantes

Para evitar erros de digitação, você junta em constantes as strings usadas nas chaves.

```tsx
// queryKeys.ts
export const QUERY_KEYS = {
  USER: 'user',
  POSTS: 'posts',
  COMMENTS: 'comments',
} as const;

// 사용처
useQuery({
  queryKey: [QUERY_KEYS.USER, userId],
  queryFn: () => fetchUser(userId),
});
```

Os erros de digitação somem. Mas montar a chave continua sendo tarefa de cada lugar que usa. Alguém escreve `[QUERY_KEYS.USER, userId, 'detail']`, outra pessoa escreve `['user', 'detail', userId]`. No fim, é preciso decidir à parte qual formato é o certo e decorar.

### Query Key Factory

É a abordagem que o TkDodo explicou em [Effective React Query Keys](https://tkdodo.eu/blog/effective-react-query-keys). Cada domínio ganha um objeto que cria chaves, e a relação que vai das chaves amplas às específicas é escrita como funções.

```tsx
// features/todos/queries.ts
const todoKeys = {
  all: ['todos'] as const,
  lists: () => [...todoKeys.all, 'list'] as const,
  list: (filters: string) => [...todoKeys.lists(), { filters }] as const,
  details: () => [...todoKeys.all, 'detail'] as const,
  detail: (id: number) => [...todoKeys.details(), id] as const,
};

// 사용
useQuery({ queryKey: todoKeys.detail(1), queryFn: ... });
useQuery({ queryKey: todoKeys.list('done'), queryFn: ... });

// 무효화
queryClient.invalidateQueries({ queryKey: todoKeys.all });        // 전체
queryClient.invalidateQueries({ queryKey: todoKeys.lists() });    // 모든 리스트
queryClient.invalidateQueries({ queryKey: todoKeys.detail(1) });  // 특정 항목
```

Agora as regras para montar chaves estão no código. Quem usa só chama `todoKeys.detail(1)`, e o alcance da invalidação é uma escolha entre `all`, `lists()` e `detail(1)`.

O TkDodo recomenda não juntar esse objeto num arquivo global, e sim deixá-lo dentro da pasta da funcionalidade. As chaves e os hooks que as usam ficam no mesmo `queries.ts`.

```
src/
└── features/
    └── todos/
        ├── index.tsx
        └── queries.ts   # 키와 훅을 모두 여기에
```

Assim, quando você mexe em todos, só precisa olhar a pasta todos. É deixar juntas as coisas que mudam juntas.

### @lukemorales/query-key-factory

Quando você escreve uma Query Key Factory na mão, código parecido vai se acumulando. Também é uma pena não haver um formato definido quando você quer gerenciar juntas as chaves de vários domínios. A [@lukemorales/query-key-factory](https://github.com/lukemorales/query-key-factory) transforma essa abordagem numa biblioteca.

```tsx
import { createQueryKeys, mergeQueryKeys } from '@lukemorales/query-key-factory';

const users = createQueryKeys('users', {
  detail: (userId: string) => ({
    queryKey: [userId],
    queryFn: () => api.getUser(userId),
  }),
  list: (filters: UserFilters) => ({
    queryKey: [{ filters }],
    queryFn: () => api.getUsers(filters),
  }),
});

const todos = createQueryKeys('todos', {
  detail: (id: number) => ({
    queryKey: [id],
    queryFn: () => api.getTodo(id),
  }),
});

export const queries = mergeQueryKeys(users, todos);

// 사용
useQuery(queries.users.detail('abc'));
useQuery(queries.todos.detail(1));

// 무효화
queryClient.invalidateQueries(queries.users._def);            // 모든 user 쿼리
queryClient.invalidateQueries(queries.users.detail('abc'));   // 특정 항목
```

`createQueryKeys` coloca o nome do domínio na frente das chaves, e `mergeQueryKeys` junta os domínios. A chave do domínio inteiro sai de `_def`. Também não precisa do `as const` que você colocava toda vez ao escrever na mão.

Por um tempo essa biblioteca foi usada quase como um padrão, e eu também usei por muito tempo. Com o `queryOptions`, a situação mudou.

### queryOptions

O TanStack Query v5 lançou uma função chamada `queryOptions`. No v5 todos os hooks recebem um único objeto como argumento, e `queryOptions` permite definir esse objeto à parte e usá-lo em vários lugares.

```tsx
import { queryOptions } from '@tanstack/react-query';

export const userDetailOptions = (userId: string) =>
  queryOptions({
    queryKey: ['user', userId],
    queryFn: () => fetchUser(userId),
    staleTime: 5 * 60 * 1000,
  });

// 어디서나 사용 가능
useQuery(userDetailOptions('abc'));
useSuspenseQuery(userDetailOptions('abc'));
queryClient.prefetchQuery(userDetailOptions('abc'));
queryClient.setQueryData(userDetailOptions('abc').queryKey, newUser);
```

À primeira vista, você se pergunta qual a diferença de embrulhar um objeto numa função. O TkDodo também diz em [The Query Options API](https://tkdodo.eu/blog/the-query-options-api) que, em tempo de execução, ela só devolve o objeto que recebeu. A diferença está nos tipos.

## O DataTag do queryOptions

`queryOptions` coloca na queryKey que devolve uma marca dizendo "se buscar com esta chave, vem um dado deste tipo". Dentro do TanStack Query, essa marca se chama `DataTag`. O formato é mais ou menos este.

```typescript
declare const dataTagSymbol: unique symbol;
declare const dataTagErrorSymbol: unique symbol;

export type DataTag<TType, TValue, TError = unknown> = TType & {
  [dataTagSymbol]: TValue;
  [dataTagErrorSymbol]: TError;
};
```

Em tempo de execução não existe nada; é uma marca que só o TypeScript vê. O TypeScript trata esse array como ligado a dados do tipo `TValue`. Um `unique symbol` cria um nome que não coincide com nenhuma outra declaração, para que essa marca não colida com propriedades de outro código.

Graças a essa marca, basta passar a chave para o tipo dos dados vir junto.

```tsx
const data = queryClient.getQueryData(['user', 'abc']); // unknown
const data = queryClient.getQueryData(userDetailOptions('abc').queryKey); // User | undefined
```

`getQueryData` e `setQueryData` recebem só uma chave, mas como essa chave carrega um tipo, o tipo de retorno é inferido. Não é preciso passar um genérico na mão, e se você colocar um tipo errado em `setQueryData`, o compilador pega.

**Essa inferência só funciona se queryKey e queryFn forem declaradas juntas num mesmo lugar.** Para colar na queryKey o tipo que a queryFn devolve, as duas precisam estar no mesmo lugar.

Por isso o v5 vai na direção oposta às abordagens anteriores. As anteriores punham o peso em separar a queryKey e gerenciá-la à parte; o v5 amarra de novo queryKey e queryFn numa unidade só. O TkDodo chega a dizer que "separar queryKey e queryFn foi um erro". O motivo é que uma chave, no fim, é o conjunto das dependências que a função usa, então as duas não podem ser separadas.

## Combinando queryOptions com uma factory

`queryOptions` fica mais útil quando combinado com uma factory por domínio. Dá para escrever assim.

```tsx
import { queryOptions } from '@tanstack/react-query';

export const todoQueries = {
  all: () => ['todos'] as const,
  lists: () => [...todoQueries.all(), 'list'] as const,
  list: (filters: TodoFilters) =>
    queryOptions({
      queryKey: [...todoQueries.lists(), filters],
      queryFn: () => fetchTodos(filters),
      staleTime: 30 * 1000,
    }),
  details: () => [...todoQueries.all(), 'detail'] as const,
  detail: (id: number) =>
    queryOptions({
      queryKey: [...todoQueries.details(), id],
      queryFn: () => fetchTodo(id),
      staleTime: 5 * 60 * 1000,
    }),
};
```

### Arrays para invalidar, opções para consultar

`todoQueries.all()` e `todoQueries.lists()` devolvem arrays, e `todoQueries.detail(1)` devolve um objeto de opções criado com `queryOptions`. Para invalidar usam-se os arrays; para consultar, os objetos de opções.

```tsx
useQuery(todoQueries.detail(1));                                // 옵션 객체
queryClient.invalidateQueries({ queryKey: todoQueries.all() }); // 배열
```

Se quiser invalidar exatamente aquela única chave, passe `exact: true`. Aí as outras consultas que começam com essa chave não são tocadas.

```tsx
queryClient.invalidateQueries({
  queryKey: todoQueries.detail(1).queryKey,
  exact: true,
});
```

Desenhando as chaves assim, o alcance da invalidação bate com o que o código quer dizer. Para atualizar todos os todos é `all()`, só as listas `lists()`, um item só `detail(id)`. Se as chaves estivessem espalhadas como `['todoList']` e `['todoDetail', 1]`, para invalidar todos os todos você teria de escrever duas linhas separadas ou criar uma constante à parte. E se esquecesse de colocar uma chave nova nessa constante, ela ficaria de fora da invalidação.

### Sobrescrevendo opções por componente

O que `queryOptions` devolve é um objeto, então dá para acrescentar opções onde ele é usado.

```tsx
const { data: title } = useQuery({
  ...todoQueries.detail(1),
  select: (todo) => todo.title,  // 컴포넌트별로 다른 select 적용
});
```

O tipo que `select` devolve também é inferido, então `data` passa a ser `string`. A definição do domínio fica num só lugar, e os componentes escolhem só a parte de que precisam.

### queryOptions em vez de hooks personalizados

No v4 era comum criar um hook personalizado por domínio, como `useTodoDetail`. Mas hooks não podem ser chamados fora de componentes. Então, para buscar antes num loader do router ou num manipulador de eventos, era preciso escrever de novo a chave e a função em `queryClient.prefetchQuery`.

Se você define com `queryOptions`, como no exemplo anterior de `userDetailOptions`, pode passar a mesma definição tanto para `useQuery` quanto para `prefetchQuery`. Por isso o TkDodo recomenda definir `queryOptions` antes dos hooks no v5. Os hooks viram embrulhos finos que você acrescenta só quando precisa.

## QueryFunctionContext e as dependências

A queryFn recebe como argumento um objeto chamado `QueryFunctionContext`, e nele está a queryKey do momento da chamada. Usando isso, você evita o erro de as dependências da chave e da função saírem de sincronia.

```tsx
queryOptions({
  queryKey: ['user', userId, { include: 'profile' }] as const,
  queryFn: ({ queryKey }) => {
    const [, id, options] = queryKey;
    return fetchUser(id, options);
  },
});
```

Primeiro, veja um código que comete esse erro. É um exemplo do [artigo do TkDodo](https://tkdodo.eu/blog/leveraging-the-query-function-context).

```tsx
const sortBy = 'name';

queryOptions({
  queryKey: ['users'],
  queryFn: () => fetchUsers({ sortBy }),
});
```

A queryFn usa a variável externa `sortBy`, mas a chave não a inclui. Por isso, mesmo que `sortBy` mude, o cache não é atualizado. Enquanto a queryFn puxar variáveis de fora, esse erro pode acontecer a qualquer momento.

Então faça a queryFn não usar variáveis externas. Se todos os valores necessários saírem da queryKey, não há como usar dentro da função um valor que você não colocou na chave.

```tsx
queryOptions({
  queryKey: ['users', { sortBy }] as const,
  queryFn: ({ queryKey: [, { sortBy }] }) => fetchUsers({ sortBy }),
});
```

Se você tentar usar uma dependência nova sem colocá-la na chave, o compilador aponta que esse valor não existe. É entregar o trabalho de manter chave e função alinhadas à checagem de tipos, em vez de um combinado do time.

## Para fechar

A queryKey é a unidade com que o TanStack Query reconhece e guarda dados em cache. Esse pequeno array faz ao mesmo tempo o papel de nome do cache, array de dependências e alcance de invalidação, e a partir do v5 também carrega o tipo dos dados. Como faz tanta coisa, o jeito de escrevê-la e gerenciá-la pode deixar o código todo mais fácil ou mais difícil de ler.

Cada etapa da gestão foi a resposta a um problema que alguém de fato enfrentou na época. Isso não quer dizer que toda consulta deva ser tirada para `queryOptions`. Tirar para uma factory de domínio uma consulta usada uma única vez só faz quem lê pular entre dois arquivos. Basta subir uma etapa de cada vez quando precisar.

Vale dar uma olhada no seu próprio projeto. Como as queryKeys estão espalhadas pelo código, como você faz a invalidação e se essa estrutura combina com o tamanho atual do time e com o domínio.

:::ref
- [docs] [TanStack Query, Query Keys](https://tanstack.com/query/latest/docs/framework/react/guides/query-keys)
- [docs] [TanStack Query, Query Options](https://tanstack.com/query/v5/docs/framework/react/guides/query-options)
- [docs] [TanStack Query, TypeScript](https://tanstack.com/query/v5/docs/framework/react/typescript)
- [article] [TanStack, Announcing TanStack Query v5](https://tanstack.com/blog/announcing-tanstack-query-v5)
:::
