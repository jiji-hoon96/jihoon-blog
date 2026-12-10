---
emoji: 🛠️
title: 'Reflexiones sobre la refactorización del segundo simulacro de Toss Frontend Fundamentals'
seoTitle: "Refactorización del 2º simulacro de Toss Frontend"
date: '2026-03-28'
updatedAt: '2026-12-10'
categories: frontend React refactorización
description: "Dos días refactorizando una app de reserva de salas en Toss Frontend Fundamentals: en qué orden la dividí, cuándo abstraer y la URL como estado."
keywords: "Toss Frontend Fundamentals, refactorización frontend, separación de componentes React, revisión de código, simulacro de Toss, diseño frontend"
locale: es
translationOf: '260328'
sourceHash: a2c135f05ba0e0ed877d7c888f7e6247511056604ee8c74a41900946d9867a60
---

Pasé dos días refactorizando una app de reserva de salas de reuniones en el segundo simulacro de Frontend Fundamentals que publicó Toss. Dividí dos páginas, cada una con cientos de líneas metidas en un solo archivo, en este orden: código de servidor y utilidades, modelos de dominio y, por último, componentes. Este artículo explica por qué elegí ese orden y con qué criterio decidí hasta dónde abstraer.

Siempre me han interesado la revisión de código y la refactorización. El ejercicio consistía en recibir una app de reserva de salas y refactorizarla. Venía con tests, así que mientras hacía cambios podía comprobar al momento si había roto alguna funcionalidad.

## El código a primera vista

Al abrir el código, lo primero que leí fueron las especificaciones de los tests, porque los tests son el documento más honesto sobre lo que debe hacer la app. Repasé `App.easy.spec.tsx` y `App.hard.spec.tsx` para entender todos los requisitos.

En el código real, dos componentes llamaban la atención.

- `ReservationStatusPage` tenía 385 líneas. La selección de fecha, la línea de tiempo, el tooltip con el detalle de la reserva, la lista de mis reservas y la cancelación estaban todos en un mismo archivo.
- `RoomBookingPage` tenía unas 300 líneas. Los filtros, la lista de salas, la creación de reservas y la sincronización de parámetros de URL estaban todos enredados.

Antes de arreglar nada, primero clasifiqué el código por su naturaleza. Separé el código con información de negocio, el código de tipo utilidad, el código que maneja estado del servidor y el código que solo dibuja la pantalla.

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

Con el código dividido así, vi por dónde empezar. Dejé en comentarios notas sobre cómo mejorar cada área. (Me sentí parecido a cuando entré en mi empresa actual y estaba migrando un proyecto basado en jQuery)

## Orden de la refactorización

Decidí refactorizar en este orden.

1. **Manejo del código de servidor**: separar queries y mutations
2. **Separación de la lógica de dominio**: modelos Equipment, Room y Reservation
3. **Declaración de tipos**: ordenar un sistema de tipos basado en los modelos de dominio
4. **Separación de funciones utilitarias**: formato de fechas, cálculo de la línea de tiempo, etc.
5. **Separación de la capa de UI**: dividir los componentes por responsabilidad
6. **Abstracción y separación de responsabilidades**: manejo de errores/carga, gestión de query keys

El orden es: primero ordenar el código de servidor y las utilidades, luego establecer los modelos de dominio y dejar la UI para el final. Si divides primero la UI, acabas llevando de un componente a otro lógica de dominio y código de queries que todavía no están ordenados. Si ordenas primero aquello de lo que depende el resto del código, eso no pasa.

## Ordenar el código de servidor y las utilidades

### Utilidad para mostrar fechas

Lo primero que toqué fue `formatDate`. Las dos páginas tenían cada una su copia de la misma función.

```typescript
// utils/formatYYYYMMDD.ts
export function formatYYYYMMDD(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
```

Era un cambio pequeño, pero tenía sentido como primer commit. Era un calentamiento: arreglar primero el sitio con menos impacto en el resto del código y comprobar que los tests seguían pasando.

### Hooks de React Query

Después saqué a archivos aparte las llamadas a `useQuery` y `useMutation` que estaban dentro de los componentes. Usé `queryOptions` para que la configuración de las queries se pudiera reutilizar.

En ese momento también definí los tipos de respuesta de la API en `remotes.ts`. Valores que circulaban como `any` pasaron a tener tipos como `GetRoomsResponse` y `GetReservationsResponse`.

## Separar los modelos de dominio

El punto de inflexión más importante de la refactorización fue sacar los modelos de dominio al directorio `models/`.

Al principio, constantes de negocio como `EQUIPMENT_LABELS` y `TIME_SLOTS` estaban en la parte de arriba de los archivos de componentes. Los tipos de `Room` y `Reservation` solo existían en el manejador del servidor (`_tosslib/server/types.ts`), y en el código del cliente se usaban casi como `any`.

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

Cuando la lógica de negocio está dentro de un componente, incluso para cambiar una regla hay que leer también el código de renderizado. Si está aparte en `models/`, puedes cambiar solo la regla sin tocar la pantalla. Separarla del todo es difícil, pero al menos hay que construir una estructura en la que puedas ir a buscar pensando "esta lógica estará aquí".

## Dividir los componentes

### ReservationStatusPage

Fue la tarea que más tiempo llevó y la que más cambió. Dividí el componente de 385 líneas así.

```
ReservationStatusPage/
├── index.tsx                    # 페이지 레벨
└── components/
    ├── DateSelector.tsx         # 날짜 선택 UI
    ├── ReservationTimeline.tsx  # 타임라인
    └── MyReservation.tsx        # 내 예약 목록 + 취소
```

El criterio fue "¿este código tiene sentido por sí solo?". La línea de tiempo recibe las reservas por fecha y dibuja una cuadrícula, y la lista de mis reservas carga y cancela las reservas del usuario. No había razón para que estuvieran en el mismo archivo.

Después de dividirlo, `index.tsx` solo combina los componentes hijos y gestiona el estado y los mensajes. Cargar y dibujar los datos es trabajo de los componentes hijos.

### RoomBookingPage

La página de reservas la dividí con el mismo criterio.

```
RoomBookingPage/
├── index.tsx                    # 페이지 레벨
├── components/
│   ├── BookingFilter.tsx        # 날짜, 시간, 인원, 장비, 층 UI
│   └── AvailableRoomList.tsx    # 예약 가능 방 목록
└── hooks/
    └── useBookingParams.ts      # URL searchParams 기반 상태 관리
```

Al principio añadí validación de formularios con `react-hook-form` y `zod`, pero al final los quité y lo cambié por un hook propio, `useBookingParams`. Explico el motivo más abajo.

## Hasta dónde abstraer

Fue lo que más me hizo pensar en este simulacro.

### Nombres para las funciones de condición

Para decidir si una sala se puede reservar hay que mirar cuatro condiciones: si caben los asistentes, si tiene el equipamiento necesario, si está en la planta preferida y si el horario no se solapa. En el original, todas estas condiciones estaban en un solo callback de `filter`.

Al moverlo a `models/roomFilter.ts`, separé cada condición en una función con nombre.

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

**Solo saqué una función cuando podía tener un nombre claro.** Con `isEnoughCapacity` y `hasRequiredEquipment` se sabe qué hacen sin mirar la implementación. En cambio, si el nombre va a quedar inevitablemente vago, como `processRoomConditions`, esa función solo añade carga a quien lee. En ese caso se lee mejor si se deja el código dentro.

No quiero decir que esta sea la respuesta correcta. Mi criterio era "¿puedes predecir el comportamiento solo con el nombre de esta función?".

### searchParams y el estado del formulario

También pensé mucho dónde guardar el estado de los filtros. El original tenía un `useState` por cada valor de filtro y los sincronizaba con los searchParams de la URL mediante `useEffect`.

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

Al principio probé a gestionarlo como un formulario con `react-hook-form` y `zod`. Al final lo quité y lo cambié por un hook `useBookingParams` que usa solo los searchParams como estado.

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

El motivo es que, si guardas el mismo valor en dos sitios, tarde o temprano se desajustan. Si `useState` y los searchParams tienen cada uno su propio estado, pueden diferir según cuándo se sincronicen. Si usas solo los searchParams, la URL es el estado, así que no hay nada que sincronizar. Además, al compartir la URL se abren los mismos filtros tal cual.

En las crónicas de otros participantes vi preocupaciones parecidas. Hubo quien hizo de la URL el único estado, y quien agrupó las props de filtro dispersas en un solo objeto `filter`. Los métodos eran distintos, pero la idea de que hay que reunir el estado disperso en un solo lugar era la misma.

## Manejo de errores y carga

### Suspense y ErrorBoundary

Añadí el manejo de errores y de carga después de fijar la estructura de componentes, porque dónde poner los límites solo se sabe cuando el árbol de componentes está decidido.

Con `react-error-boundary`, envolví en `ErrorBoundary` y `Suspense` cada zona que carga sus propios datos. Si la línea de tiempo falla, la lista de mis reservas debe seguir viéndose, y al revés también.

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

### Gestión de query keys

Al ir separando los hooks de queries, las query keys se dispersaron por varios archivos. Se volvió difícil encontrar qué caché de qué key había que invalidar después de crear o cancelar una reserva.

Así que pasé a gestionar las query keys en un solo lugar con `@lukemorales/query-key-factory`.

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

Ahora, escribiendo algo como `useSuspenseQueries({ queries: [roomKeys.list, reservationKeys.list(date)] })`, la query key y la función que carga los datos van siempre juntas. También saqué las rutas a una constante `PATHS` para no escribir las cadenas directamente.

## Qué buscaba el ejercicio

Al terminar la refactorización, pensé en qué quería ver este simulacro.

Las crónicas de otros participantes compartían una frase: "El código no se lee, se predice". La gente no interpreta el código línea por línea; lo lee prediciendo lo que viene a partir de patrones acumulados con la experiencia. Cuando esa predicción falla, leer se vuelve mucho más difícil de golpe.

Visto así, creo que lo que quería ver este simulacro era, más que la habilidad de programar, lo predecible que puedes hacer el código que leerán tus compañeros. (Leer la mente de quien pone el examen y de los compañeros quizá sea la verdadera habilidad de un ingeniero de software)

También me identifiqué con crónicas que decían "entender código que escribió otra persona no es fácil" y "diseñar primero la interfaz es importante, pero ante un código existente enorme ese enfoque puede tambalearse". A mí me pasó lo mismo. Ante código que ya funciona, dan ganas de justificar su estructura con un "¿para qué cambiarlo?". Pero esta vez tuve que ir más allá de esa idea y juzgar según lo rápido que otra persona podría entender este código al leerlo.

## Lo que aprendí

En resumen, tres cosas.

- **Orden**: ordenar primero aquello de lo que depende el resto del código (código de servidor, utilidades, modelos de dominio) hizo que, al dividir los componentes, quedara claro de qué dependía cada uno.
- **Abstracción**: si el nombre explica el comportamiento, sácalo a una función; si el nombre queda vago, déjalo.
- **Dónde vive el estado**: el estado que tiene que moverse junto va en un solo lugar. Usar solo los searchParams es mejor que sincronizar `useState` con los searchParams.

## Cierre

Al terminar el ejercicio, lo comenté con dos compañeros. En la conversación salieron cosas que no veía yo solo. Cuando a una elección que yo había dado por obvia le llegó un "¿por qué lo hiciste así?", vi huecos en mi criterio de los que no era consciente.

Es cierto que la IA reduce mucho el tiempo de escribir y revisar código. Aun así, experiencias como esta son la razón por la que creo que la revisión de código y las reuniones diarias siguen siendo importantes. La IA puede comprobar si el código es correcto, pero quien te señala "este es el punto de vista que se te escapó" es un compañero que comparte el mismo contexto.

No hay una única respuesta correcta al escribir código. Los demás participantes que hicieron el mismo simulacro eligieron cada uno un camino distinto, y cada uno tenía sus motivos. **Lo importante es si puedes explicar "por qué lo escribiste así".** Te animo a que tú también leas tu propio código al menos una vez con los ojos de alguien que lo ve por primera vez.
