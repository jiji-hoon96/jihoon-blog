---
emoji: 🛠️
title: 'Reflexões sobre a refatoração do 2º simulado do Toss Frontend Fundamentals'
seoTitle: "Refatoração do 2º simulado do Toss Frontend"
date: '2026-03-28'
updatedAt: '2026-12-10'
categories: frontend React refatoração
description: "Dois dias refatorando um app de reserva de salas no Toss Frontend Fundamentals: em que ordem dividi o código, quando abstrair e a URL como estado."
keywords: "Toss Frontend Fundamentals, refatoração de frontend, separação de componentes React, revisão de código, simulado da Toss, arquitetura frontend"
locale: pt-BR
translationOf: '260328'
sourceHash: a2c135f05ba0e0ed877d7c888f7e6247511056604ee8c74a41900946d9867a60
---

Passei dois dias refatorando um app de reserva de salas de reunião no 2º simulado do Frontend Fundamentals, publicado pela Toss. Dividi duas páginas, cada uma com centenas de linhas amontoadas num só arquivo, nesta ordem: código de servidor e utilitários, modelos de domínio e, por fim, componentes. Este texto explica por que escolhi essa ordem e o critério que usei para decidir até onde abstrair.

Sempre me interessei por revisão de código e refatoração. O exercício entregava um app de reserva de salas e pedia para refatorá-lo. Vinha com testes, então eu conseguia conferir na hora se tinha quebrado alguma funcionalidade enquanto mexia.

## O código à primeira vista

Ao abrir o código, a primeira coisa que li foram as especificações dos testes, porque os testes são o documento mais honesto sobre o que o app deve fazer. Passei por `App.easy.spec.tsx` e `App.hard.spec.tsx` para entender todos os requisitos.

No código em si, dois componentes chamaram a atenção.

- `ReservationStatusPage` tinha 385 linhas. Seleção de data, linha do tempo, tooltip com detalhes da reserva, lista das minhas reservas e cancelamento estavam todos num só arquivo.
- `RoomBookingPage` tinha cerca de 300 linhas. Filtros, lista de salas, criação de reservas e sincronização de parâmetros de URL estavam todos emaranhados.

Antes de corrigir qualquer coisa, primeiro separei o código pela natureza. Distingui o código com informação de negócio, o código de cunho utilitário, o código que lida com estado do servidor e o código que só desenha a tela.

```typescript
// 도메인 정보: 장비 라벨, 타임 슬롯 등 비즈니스 상수
const EQUIPMENT_LABELS: Record<string, string> = {
  tv: 'TV', whiteboard: '화이트보드', video: '화상장비', speaker: '스피커',
};

// 유틸리티: 날짜 포맷, 시간 변환
function formatDate(date: Date): string { ... }
function timeToMinutes(time: string): number { ... }

// 서버 상태: 인라인 useQuery, useMutation 호출
const { data: rooms = [] } = useQuery(['rooms'], getRooms);
const { data: reservations = [] } = useQuery(['reservations', date], () => getReservations(date));

// UI + 비즈니스 로직 혼재: 필터링, 정렬, 충돌 감지가 JSX 사이에 산재
```

Separando assim, deu para ver por onde começar. Deixei anotações em comentários sobre como melhorar cada área. (A sensação foi parecida com a de quando entrei na empresa atual e estava migrando um projeto baseado em jQuery)

## Ordem da refatoração

Decidi refatorar nesta ordem.

1. **Tratamento do código de servidor**: separar queries e mutations
2. **Separação da lógica de domínio**: modelos Equipment, Room e Reservation
3. **Declaração de tipos**: organizar um sistema de tipos baseado nos modelos de domínio
4. **Separação de funções utilitárias**: formatação de datas, cálculos da linha do tempo etc.
5. **Separação da camada de UI**: dividir os componentes por responsabilidade
6. **Abstração e separação de responsabilidades**: tratamento de erro/carregamento, gestão de query keys

A ordem é: organizar primeiro o código de servidor e os utilitários, depois estabelecer os modelos de domínio e deixar a UI por último. Se você divide a UI primeiro, acaba carregando por vários componentes lógica de domínio e código de queries que ainda não foram organizados. Organizar primeiro aquilo de que o resto do código depende evita isso.

## Organizando código de servidor e utilitários

### Utilitário de exibição de datas

A primeira coisa em que mexi foi `formatDate`. As duas páginas tinham cada uma sua cópia da mesma função.

```typescript
// utils/formatYYYYMMDD.ts
export function formatYYYYMMDD(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
```

Foi uma mudança pequena, mas fez sentido como primeiro commit. Era um aquecimento: corrigir primeiro o ponto com menos impacto no resto do código e conferir se os testes continuavam passando.

### Hooks do React Query

Em seguida, tirei para arquivos separados as chamadas de `useQuery` e `useMutation` que ficavam dentro dos componentes. Usei `queryOptions` para que as configurações das queries pudessem ser reaproveitadas.

Nessa hora também defini os tipos de resposta da API em `remotes.ts`. Valores que circulavam como `any` ganharam tipos como `GetRoomsResponse` e `GetReservationsResponse`.

## Separando os modelos de domínio

O ponto de virada mais importante da refatoração foi levar os modelos de domínio para o diretório `models/`.

Originalmente, constantes de negócio como `EQUIPMENT_LABELS` e `TIME_SLOTS` ficavam no topo dos arquivos de componentes. Os tipos de `Room` e `Reservation` só existiam no handler do servidor (`_tosslib/server/types.ts`), e o código do cliente os usava quase como `any`.

```ts
// models/equipment.ts
export const EQUIPMENT_LABELS = {
  tv: 'TV', whiteboard: '화이트보드', video: '화상장비', speaker: '스피커',
} as const;

export type Equipment = keyof typeof EQUIPMENT_LABELS;
export const ALL_EQUIPMENT = Object.keys(EQUIPMENT_LABELS) as Equipment[];
```

```ts
// models/reservation.ts
export interface Room {
  id: string;
  name: string;
  floor: number;
  capacity: number;
  equipment: Equipment[];
}

export interface Reservation {
  id: string;
  roomId: string;
  date: string;
  start: string;
  end: string;
  attendees: number;
  equipment: Equipment[];
}
```

Quando a lógica de negócio fica dentro de um componente, até para mudar uma regra é preciso ler junto o código de renderização. Se ela fica à parte em `models/`, dá para mudar só a regra sem tocar na tela. Separar perfeitamente é difícil, mas pelo menos é preciso montar uma estrutura em que dê para ir procurar pensando "essa lógica deve estar aqui".

## Dividindo os componentes

### ReservationStatusPage

Foi o trabalho que mais levou tempo e o que mais mudou. Dividi o componente de 385 linhas assim.

```
ReservationStatusPage/
├── index.tsx                    # 페이지 레벨
└── components/
    ├── DateSelector.tsx         # 날짜 선택 UI
    ├── ReservationTimeline.tsx  # 타임라인
    └── MyReservation.tsx        # 내 예약 목록 + 취소
```

O critério foi "esse código faz sentido sozinho?". A linha do tempo recebe as reservas por data e desenha uma grade, e a lista das minhas reservas carrega e cancela as reservas do usuário. Não havia motivo para os dois ficarem no mesmo arquivo.

Depois da divisão, `index.tsx` só combina os componentes filhos e gerencia estado e mensagens. Carregar e desenhar os dados é tarefa dos componentes filhos.

### RoomBookingPage

A página de reserva dividi com o mesmo critério.

```
RoomBookingPage/
├── index.tsx                    # 페이지 레벨
├── components/
│   ├── BookingFilter.tsx        # 날짜, 시간, 인원, 장비, 층 UI
│   └── AvailableRoomList.tsx    # 예약 가능 방 목록
└── hooks/
    └── useBookingParams.ts      # URL searchParams 기반 상태 관리
```

No começo coloquei validação de formulário com `react-hook-form` e `zod`, mas no fim tirei e troquei por um hook próprio, `useBookingParams`. Explico o motivo mais abaixo.

## Até onde abstrair

Foi o que mais me fez pensar neste simulado.

### Nomes das funções de condição

Para decidir se uma sala pode ser reservada, é preciso olhar quatro condições: se os participantes cabem, se ela tem o equipamento necessário, se está no andar preferido e se o horário não se sobrepõe. No original, todas essas condições ficavam num único callback de `filter`.

Ao mover isso para `models/roomFilter.ts`, separei cada condição numa função com nome.

```typescript
const isEnoughCapacity = (room: Room, attendees: number) => room.capacity >= attendees;
const hasRequiredEquipment = (room: Room, equipment: Equipment[]) =>
  equipment.every(eq => room.equipment.includes(eq));
const isOnPreferredFloor = (room: Room, floor: number | null) =>
  floor === null || room.floor === floor;
const hasNoTimeConflict = (room: Room, reservations: Reservation[], date: string, start: string, end: string) =>
  !reservations.some(reservation => reservation.roomId === room.id && reservation.date === date && reservation.start < end && reservation.end > start);

export function filterAvailableRooms(rooms: Room[], reservations: Reservation[], params: Params): Room[] {
  return rooms
    .filter(room =>
      isEnoughCapacity(room, params.attendees) &&
      hasRequiredEquipment(room, params.equipment) &&
      isOnPreferredFloor(room, params.floor) &&
      hasNoTimeConflict(room, reservations, params.date, params.startTime, params.endTime)
    )
    .sort((a, b) => {
      if (a.floor !== b.floor) return a.floor - b.floor;
      return a.name.localeCompare(b.name);
    });
}
```

**Só extraí uma função quando ela podia ganhar um nome claro.** Com `isEnoughCapacity` e `hasRequiredEquipment`, dá para saber o que fazem sem olhar a implementação. Por outro lado, se o nome inevitavelmente fica vago, como `processRoomConditions`, essa função só aumenta o peso para quem lê. Nesse caso, fica mais fácil de ler deixando o código ali dentro.

Não quero dizer que essa seja a resposta certa. Meu critério era "dá para prever o comportamento só pelo nome desta função?".

### searchParams e estado do formulário

Também pensei bastante em onde guardar o estado dos filtros. O original tinha um `useState` para cada valor de filtro e os sincronizava com os searchParams da URL via `useEffect`.

```typescript
// 원본: useState + useEffect 동기화 방식
const [date, setDate] = useState(searchParams.get('date') || formatDate(new Date()));
const [startTime, setStartTime] = useState(searchParams.get('startTime') || '');

// ... 6개의 개별 상태
useEffect(() => {
  const params: Record<string, string> = {};
  if (date) params.date = date;

  // ... 모든 상태를 searchParams에 동기화
  setSearchParams(params, { replace: true });
}, [date, startTime, endTime, ...]);
```

No começo tentei gerenciar isso como formulário com `react-hook-form` e `zod`. No fim tirei e troquei por um hook `useBookingParams` que usa só os searchParams como estado.

```typescript
// useBookingParams: searchParams가 곧 상태
export function useBookingParams() {
  const [searchParams, setSearchParams] = useSearchParams();

  const params = useMemo<BookingParams>(() => ({
    date: searchParams.get('date') || formatYYYYMMDD(new Date()),
    startTime: searchParams.get('startTime') || '',
    // ...
  }), [searchParams]);

  const updateParam = useCallback(<K extends keyof BookingParams>(key: K, value: BookingParams[K]) => {
    setSearchParams(prev => {
      // 기존 파라미터 병합 후 업데이트
      return result;
    }, { replace: true });
  }, [setSearchParams]);

  return { params, updateParam };
}
```

O motivo é que, se você guarda o mesmo valor em dois lugares, cedo ou tarde eles divergem. Se `useState` e os searchParams têm cada um seu estado, os dois podem ficar diferentes dependendo de quando são sincronizados. Usando só os searchParams, a URL é o estado, então não há nada para sincronizar. De quebra, compartilhar a URL abre os mesmos filtros como estão.

Vi preocupações parecidas nos relatos de outros participantes. Teve quem fizesse da URL o único estado, e quem juntasse as props de filtro espalhadas num único objeto `filter`. Os métodos eram diferentes, mas a ideia de que o estado espalhado precisa ser reunido num lugar só era a mesma.

## Tratamento de erro e carregamento

### Suspense e ErrorBoundary

Coloquei o tratamento de erro e carregamento depois que a estrutura de componentes estava definida, porque só dá para saber onde pôr os limites quando a árvore de componentes está decidida.

Com `react-error-boundary`, envolvi em `ErrorBoundary` e `Suspense` cada área que carrega seus próprios dados. Se a linha do tempo falhar, a lista das minhas reservas ainda precisa aparecer, e vice-versa.

```tsx
{/* 각 영역이 독립적으로 에러/로딩을 처리 */}
<ErrorBoundary FallbackComponent={ErrorFallback} resetKeys={[date]}>
  <Suspense fallback={<Loading message="예약 현황을 불러오는 중..." />}>
    <ReservationTimeline date={date} />
  </Suspense>
</ErrorBoundary>

<ErrorBoundary FallbackComponent={ErrorFallback}>
  <Suspense fallback={<Loading message="내 예약을 불러오는 중..." />}>
    <MyReservation onCancel={handleCancel} />
  </Suspense>
</ErrorBoundary>
```

### Gestão de query keys

Conforme fui dividindo os hooks de queries, as query keys ficaram espalhadas por vários arquivos. Ficou difícil achar o cache de qual key precisava ser invalidado depois de criar ou cancelar uma reserva.

Por isso passei a gerenciar as query keys num lugar só com `@lukemorales/query-key-factory`.

```typescript
// queries/queryKeys.ts
export const roomKeys = createQueryKeys('rooms', {
  list: { queryKey: null, queryFn: () => remotes.getRooms() },
});

export const reservationKeys = createQueryKeys('reservations', {
  list: (date: string) => ({ queryKey: [date], queryFn: () => remotes.getReservations(date) }),
  my: { queryKey: null, queryFn: () => remotes.getMyReservations() },
});
```

Agora, escrevendo algo como `useSuspenseQueries({ queries: [roomKeys.list, reservationKeys.list(date)] })`, a query key e a função que carrega os dados andam sempre juntas. Também tirei os caminhos de rota para uma constante `PATHS`, para não escrever as strings diretamente.

## O que o exercício queria ver

Depois de terminar a refatoração, pensei no que esse simulado queria avaliar.

Os relatos de outros participantes tinham uma frase em comum: "Código não é algo que se lê, é algo que se prevê." As pessoas não interpretam o código linha por linha; leem prevendo o que vem a seguir a partir de padrões acumulados com a experiência. Quando essa previsão erra, a leitura fica muito mais difícil de repente.

Visto assim, acho que o que esse simulado queria ver era menos a habilidade de programar e mais o quanto você consegue tornar previsível o código que seus colegas vão ler. (Ler a mente de quem elaborou a prova e dos colegas talvez seja a verdadeira competência de um engenheiro de software)

Também me identifiquei com relatos que diziam "entender código escrito por outra pessoa não é fácil" e "projetar a interface primeiro é importante, mas diante de um código existente enorme essa abordagem pode vacilar". Comigo foi assim também. Diante de um código que já funciona, dá vontade de justificar a estrutura dele com um "precisa mesmo?". Mas desta vez tive que passar por cima desse pensamento e julgar pela rapidez com que outra pessoa conseguiria entender esse código ao lê-lo.

## O que aprendi

Resumindo, três coisas.

- **Ordem**: organizar primeiro aquilo de que o resto do código depende (código de servidor, utilitários, modelos de domínio) deixou claro, ao dividir os componentes, de que cada um dependia.
- **Abstração**: se o nome explica o comportamento, extraia para uma função; se o nome fica vago, deixe como está.
- **Onde fica o estado**: estado que precisa se mover junto fica num lugar só. Usar só os searchParams é melhor do que sincronizar `useState` com os searchParams.

## Encerramento

Depois de terminar o exercício, conversei sobre ele com dois colegas. Coisas que eu não via sozinho apareceram na conversa. Quando uma escolha que eu tinha tomado como óbvia recebeu um "por que você fez assim?", vi lacunas no meu julgamento das quais eu não tinha consciência.

É verdade que a IA reduz muito o tempo de escrever e revisar código. Mesmo assim, experiências como esta são o motivo de eu achar que revisão de código e reuniões diárias continuam importantes. A IA pode conferir se o código está correto, mas quem aponta "este é o ponto de vista que você deixou passar" é um colega que compartilha o mesmo contexto.

Não existe uma resposta certa para escrever código. Os outros participantes que fizeram o mesmo simulado escolheram cada um um caminho diferente, e cada um tinha seus motivos. **O importante é conseguir explicar "por que você escreveu assim".** Recomendo que você também leia seu próprio código pelo menos uma vez com os olhos de quem o vê pela primeira vez.
