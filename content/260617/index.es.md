---
emoji: 📅
title: 'Kalyx'
seoTitle: 'Kalyx: evitar que la timezone desplace un día en React'
date: '2026-06-17'
updatedAt: '2026-12-10'
categories: bibliotecas React DatePicker código-abierto
description: 'Al revisar Kalyx, mi DatePicker headless para React, la diferencia real es el modelo de valores: fechas como cadenas UTC, probadas en todas las timezones.'
keywords: 'Kalyx, React DatePicker, DatePicker headless, React DatePicker zona horaria, ISO 8601 UTC, fecha desplazada un día, bug DST JavaScript, fast-check pruebas de propiedades, alternativa a react-day-picker'
locale: es
translationOf: '260617'
sourceHash: c22e3c3015566cb6505c91cd75504bfbe174f94b2c603fc5dc49cc14bd06ec53
---

Construí [Kalyx](https://github.com/jiji-hoon96/kalyx), una biblioteca de selección de fechas para React. Al principio la presenté como "siete pickers con una sola API, más pequeña que un solo calendar de una biblioteca rival". Al comprobarlo de nuevo, la mitad era falsa y la otra mitad no era un diferenciador. Este artículo reescribe una retrospectiva que publiqué en junio de 2026.

Lo que queda es cómo maneja los valores. Kalyx siempre pasa una fecha como una sola cadena de hora UTC, y deja el trabajo de convertir entre las celdas del calendario y los momentos reales a solo dos funciones. Luego comprueba con tests que esa conversión es correcta en todas las timezones. Este artículo explica por qué lo decidí así y cuánto costó mantenerlo.

Kalyx es una biblioteca headless. Ofrece el comportamiento sin estilos, y quien la usa decide cómo se ve.

## Por qué la construí

Tenía dos motivos. Quería usar de forma más sencilla bibliotecas de fechas difíciles de usar, y quería aprender cómo se construyen por dentro.

Lo primero que costaba era activar funciones con props. react-datepicker activa la selección de hora con `showTimeSelect`, la de mes con `showMonthYearPicker` y la de rango con `selectsRange`. Un mismo componente se convierte en otra cosa según la combinación de props, así que quien lo usa tiene que mirar los nombres de las props y deducir en qué combinación está. Los tipos se complican igual: según el valor de `selectsRange`, cambia la forma de lo que recibe `onChange`.

Yo quería que "input, popover, calendar" se pudiera leer solo con mirar la estructura del JSX.

Lo segundo era que las fechas se desplazaban un día. react-datepicker y react-day-picker pasan el `Date` de JavaScript, y `Date` se interpreta en la timezone del ordenador que ejecuta el código. Si eliges el 15 de abril en Seúl obtienes `new Date(2026, 3, 15)`; si lo conviertes con `toISOString()` para enviarlo al servidor, se vuelve `2026-04-14T15:00:00.000Z`. Elegiste el 15 de abril, pero el servidor ve el 14.

El issue ["Date Selected is One Day Off"](https://github.com/Hacker0x01/react-datepicker/issues/1018) de react-datepicker se abrió en septiembre de 2017 y no se cerró hasta diciembre de 2025.

Ark UI y React Aria evitan este problema usando objetos de fecha de una biblioteca llamada `@internationalized/date`. El significado es preciso, pero en una app donde el estado de los formularios y las respuestas del servidor son todo cadenas, hay que escribir código de conversión cada vez que se pasan valores de un lado a otro.

Elegir una fecha parece algo pequeño, pero incluye cálculo de calendario, formato por idioma, timezones y horario de verano, y manejo con teclado. Mi objetivo fue aprender todo eso mientras la construía y hacer una biblioteca en la que pudiera explicar dónde cambia un valor.

## Opciones que ya existían

Cuando empecé, creía que no había ninguna biblioteca que fuera headless y además tuviera varios tipos de picker. Al investigar de nuevo, esa premisa resultó falsa. Ark UI y React Aria ya son bibliotecas así.

[Ark UI](https://ark-ui.com/docs/components/date-picker) ofrece selección simple, múltiple y por rango, además de selección por mes y por año, con una API en la que se ensamblan piezas como `DatePicker.Root`. [React Aria](https://react-aria.adobe.com/DatePicker) es la implementación de Adobe construida en torno a la accesibilidad. Así que el espacio para Kalyx es más estrecho de lo que pensaba al principio.

| Biblioteca | headless | Tipo de valor | Entrada de hora |
| --- | --- | --- | --- |
| react-day-picker | No | `Date` | Ninguna |
| react-datepicker | No | `Date` | `showTimeSelect` |
| MUI X | No | objeto adapter | TimePicker |
| Ark UI | Sí | `@internationalized/date` | `DateInput` aparte |
| React Aria | Sí | `@internationalized/date` | `TimeField` |
| Kalyx | Sí | cadena ISO 8601 UTC | TimePicker que se elige de una lista |

Frente a Ark UI y React Aria hay dos diferencias. Kalyx pasa los valores como cadenas de hora UTC que van tal cual en JSON, y deja elegir la hora de una lista. Las otras dos usan objetos de fecha y piden escribir la hora en campos de hora y minuto.

Aun así, "el valor es una cadena, así que es mejor" es un argumento débil. Un objeto de `@internationalized/date` también se vuelve cadena con un solo `toString()`. Lo que de verdad distingue a Kalyx es la promesa de que esa cadena siempre apunta a un momento real y nunca se mezcla con una celda del calendario, y los tests que mantienen esa promesa. La siguiente sección lo explica.

También volví a medir el tamaño del bundle. Los unos 19.5KB del badge del README eran el tamaño del archivo de Kalyx solo, sin las otras bibliotecas que Kalyx usa. Había puesto ese número junto a tamaños de otras bibliotecas que sí incluían sus dependencias. Así que lo medí todo de nuevo por cuánto crece el bundle al añadir una línea de import a una app.

![Tamaños de bundle medidos igual: Kalyx DatePicker 18.9KB, react-day-picker 20.0KB, todo Kalyx 25.6KB, Ark UI 42.7KB, react-datepicker 45.4KB, React Aria 75.3KB, MUI X 113.1KB](1.png?w=720)

Medido igual, el DatePicker de Kalyx solo (18.9KB) es similar a react-day-picker (20.0KB), y los siete tipos (25.6KB) son más grandes. Mi afirmación inicial de que siete pickers eran más pequeños que un calendar de otra biblioteca era falsa. El tamaño no es un motivo para elegir Kalyx.

## El modelo de valores de Kalyx

Kalyx pasa toda entrada y salida como cadena de hora UTC. Así se ve desde el lado de quien la usa. `value` y `onChange` son cadenas, y `displayTimezone` decide el calendario de qué región se muestra.

```tsx
<DatePicker value={iso} onChange={setIso} displayTimezone="America/New_York">
  <DatePicker.Input />
  <DatePicker.Popover>
    <DatePicker.Calendar />
  </DatePicker.Popover>
</DatePicker>
```

### Celdas del calendario y momentos reales

Dentro de Kalyx circulan dos tipos de cadenas que se ven igual pero significan cosas distintas.

Una es la celda del calendario. La celda del 15 de enero se escribe `2026-01-15T00:00:00.000Z`, pero no tiene timezone. Es solo el nombre de la celda "15 de enero". En este artículo la llamo **coordenada**.

La otra es el valor que sale por `onChange`: el momento real en que ese día llega a la medianoche en esa región. La llamo **instante**. El mismo 15 de enero es `2026-01-15T05:00:00.000Z` en Nueva York y `2026-01-14T15:00:00.000Z` en Seúl.

![La coordenada 2026-01-15T00:00:00.000Z se convierte en los instantes de Nueva York y Seúl y vuelve a ser coordenada](2.png?w=720)

Solo dos funciones de `@kalyx/core` convierten entre ellas: `civilMidnightFromUtcDay`, que pasa de coordenada a instante, y `calendarDayFromInstant`, que pasa de instante a coordenada. Cuando el usuario elige una celda y sale el valor, la coordenada se convierte en instante; cuando un valor guardado decide qué mes mostrar, el instante se convierte en coordenada. Todo el código que elige una fecha o decide qué mes mostrar pasa por una de estas dos.

Los tests mantienen esta promesa. Para cualquier fecha y cualquier región, convertir una coordenada en instante y luego de vuelta en coordenada debe dar el valor original.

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

[fast-check](https://fast-check.dev/) es una herramienta de testing que genera entradas aleatorias y ejecuta la misma comprobación muchas veces. Este test genera fechas aleatorias entre 2020 y 2045, las combina con 14 regiones complicadas como Katmandú (+5:45) o Kiritimati (+14) y comprueba 300 veces. El test siguiente hace la misma comprobación para todas las timezones que conoce el entorno de ejecución. En mi ordenador eran 418.

Hay una parte que la biblioteca no puede arreglar sola. Si el usuario pasa `"2026-01-15T00:00:00.000Z"`, no se puede saber solo por la cadena si es una coordenada o un instante. Si tomas por coordenada el valor de Seúl `2026-01-14T15:00:00.000Z`, que ya es un instante, y lo conviertes otra vez, obtienes `2026-01-13T15:00:00.000Z`, y cada vez que se vuelve a renderizar se desplaza un día más.

Así que renuncié a arreglarlo automáticamente y lo escribí en la documentación como contrato. Quien la usa debe devolver tal cual el valor que emitió el picker. Es un coste que se traslada a quien la usa, y como coordenadas e instantes son el mismo tipo `string`, el compilador tampoco puede impedirlo.

### Manejo del horario de verano

Para convertir una coordenada en instante, hay que saber cuándo es en UTC la medianoche de ese día en esa región. En regiones con horario de verano esto es complicado. El día que empieza, el reloj salta una hora y aparece una hora que no existe; el día que termina, la misma hora llega dos veces.

Kalyx lo resuelve solo con `Intl.DateTimeFormat`, que viene en los navegadores, sin otra biblioteca. Lee el desfase entre esa región y UTC un día antes y un día después de la hora buscada. Si los dos coinciden, no hay cambio de horario entre medias y la respuesta sale directa. Si difieren, hay un cambio en medio, así que vuelve a comprobar los dos candidatos.

Hay dos reglas. Una hora que no existe se adelanta lo que se saltó. Una hora que llega dos veces se resuelve a la más temprana. En Nueva York, pedir las 2:30 del 8 de marzo de 2026 da las 3:30, y pedir la 1:30 del 1 de noviembre da la primera de las dos 1:30. Estas reglas coinciden con [las reglas por defecto de Temporal](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal/ZonedDateTime), la nueva API de fechas de JavaScript.

### Un adapter que pasa cadenas

Kalyx hace él mismo el cálculo de timezones y deja el resto, como sumar días o interpretar cadenas, a bibliotecas de fechas como date-fns, dayjs o luxon. La parte que conecta ambas se llama adapter, y los adapters de Kalyx pasan todas las fechas como cadenas ISO. Los adapters devuelven a Kalyx los cálculos que dependen de la timezone, así que uses la biblioteca de fechas que uses, el cálculo de timezones sale del mismo código.

Este enfoque tuvo un precio. En junio de 2026 abandoné el adapter de Temporal. La ventaja de Temporal es separar "solo una fecha" (`PlainDate`) y "un momento concreto" (`Instant`) en tipos distintos. Pero cuando el adapter pasa cadenas, esa distinción no llega al otro lado.

Mirando atrás, el problema de antes de que "coordenadas e instantes son el mismo `string`" es justo el problema que Temporal resuelve con tipos. Elegir cadenas hizo fácil cambiar de biblioteca de fechas, pero cerró el camino para resolver ese problema con tipos.

### Siete pickers y tres contextos

Kalyx tiene siete pickers: DatePicker, RangePicker, TimePicker, DateTimePicker, MonthPicker, YearPicker y WeekPicker. Pero no se construyeron uno por uno. Solo hay tres contextos de React que reparten el estado: fecha, rango y hora.

MonthPicker es DatePicker con la configuración "elegir por mes", y WeekPicker es el calendario de RangePicker hecho para elegir por semana. DateTimePicker superpone los contextos de fecha y hora.

Por eso arreglar un sitio arregla todos los pickers que usan esa pieza, y un defecto en un sitio se extiende a todos. Que un DatePicker (18.9KB) no esté lejos de los siete (25.6KB) también se debe a que casi todo es compartido.

## El coste de mantener la promesa

Los tres meses después de la 1.0 los dediqué más a comprobar esta promesa que a añadir funciones. En ese tiempo aparecieron tres defectos que unos tests de ejemplo normales habrían dejado pasar.

### El inicio del horario de verano en Sídney

El primero lo encontró el testing aleatorio. La comprobación "el inicio del día en esa región debe ser exactamente medianoche" falló en Sídney.

Sídney empieza el horario de verano a las 2:00 del 1 de octubre de 2034. La medianoche de ese día todavía es anterior al cambio, pero el código de entonces leía el desfase una sola vez, y justo leía el desfase posterior al inicio del horario de verano. Así que en lugar de la medianoche del 1 de octubre, devolvía las 23:00 del día anterior. Dejé este caso como test de regresión.

### Un test que solo pasaba en Seúl

El segundo salió de una revisión cruzada de código el 3 de agosto de 2026. El código que marca la celda seleccionada en el calendario convertía dos veces. La celda ya era una coordenada y la convertía otra vez. Al elegir el 15 de enero pasaba esto:

| Región | Valor guardado | Celda marcada como seleccionada |
| --- | --- | --- |
| `Asia/Seoul` (+9) | `2026-01-14T15:00:00.000Z` | día 15 (correcto) |
| `America/New_York` (-5) | `2026-01-15T05:00:00.000Z` | día 16 (incorrecto) |

En regiones cuyo reloj va por delante de UTC, como Seúl, los dos desplazamientos se anulaban y acertaba por casualidad, y los tests existentes solo comprobaban Seúl. En la misma revisión salió también un error en la dirección contraria. En Seúl, dar el 1 de enero como valor abría el calendario de diciembre.

Los dos errores rompían la misma regla. La conversión debe hacerse una sola vez, con la función asignada a cada dirección. Después de esto, amplié el test de ida y vuelta de core de unas pocas regiones representativas a todas las regiones que conoce el entorno de ejecución. Los tests de componentes del lado de React todavía usan regiones representativas como `America/New_York`.

### La 1:30 en Londres

El tercero apareció mientras reescribía este artículo, al ampliar la comprobación del horario de verano a otras regiones. La 1.4.7, en Londres, elegía la más tardía de las dos 1:30 cuando se pedía la 1:30 del 25 de octubre de 2026, el día en que termina allí el horario de verano. Según la regla, debía ser la más temprana.

Al comparar uno por uno los cambios de horario de 418 regiones entre 2020 y 2045 con la implementación de Temporal, elegía la más tardía en 1,908 de los 3,395 cambios en los que la misma hora llega dos veces. En Nueva York, cuyo reloj va por detrás de UTC, acertaba por casualidad. Otra vez, los tests estaban concentrados en un lado del mundo.

En [#226](https://github.com/jiji-hoon96/kalyx/pull/226) lo corregí para leer el desfase un día antes y un día después, lo publiqué como `@kalyx/core` 1.4.8 y dejé esa misma comparación como test. La explicación del horario de verano de más arriba describe la versión corregida.

### 3KB gastados en corrección

Estas correcciones costaron código. Kalyx tiene un límite superior de tamaño de bundle, y un PR que lo supera falla en CI. Al rehacer por completo el manejo de timezones en agosto de 2026, subí ese límite de 17KB a 20KB de una vez. En septiembre de 2026 quedaban 221B de margen, así que la siguiente función solo puede entrar si se recortan bytes en otro sitio.

El tamaño era el motivo de orgullo del badge del README. Aun así, un picker que desplaza las fechas un día en Nueva York no sirve por pequeño que sea. **Si tengo que elegir entre pequeño y correcto, elijo correcto.**

## Una conclusión distinta de la inicial

Lo que yo quería era usar de forma sencilla una biblioteca de fechas complicada. Al construirla, vi que las APIs de piezas ensamblables y las bibliotecas headless ya existían. La diferencia que quedaba estaba más adentro. Kalyx fija un valor a un único momento real, reduce la conversión entre celdas del calendario y momentos a dos funciones, y comprueba esa conversión con tests en todas las timezones.

Lo más grande que aprendí, como estudio, fue cómo decir "es correcto". La comparación de bundles del artículo original medía cosas distintas, y el test que pasaba en Seúl fallaba en Nueva York. Si no escribes qué comprobaste y en qué rango, un número se convierte fácilmente en presunción.

También hay límites. Soy el único mantenedor, solo funciona en React 19, y `@kalyx/react` tuvo 200 descargas en npm del 5 al 11 de septiembre de 2026. El problema de no poder separar coordenadas e instantes por tipo solo se frena con documentación. En accesibilidad tiene navegación por teclado y comprobaciones automáticas de accesibilidad, pero todavía no tengo base para decir que está tan verificada como React Aria.

Por eso, si tu app ya usa MUI, conviene mirar primero MUI X; si lo prioritario es una accesibilidad verificada, React Aria; y si solo necesitas un calendario, react-day-picker. Si has sufrido fechas que se desplazan un día en formularios donde los valores viajan como JSON, ese es el momento en que me gustaría que echaras un vistazo a Kalyx. Si conoces una forma mejor, te agradecería que me lo dijeras en un GitHub Issue.

```bash
pnpm add @kalyx/react
```

En el [Playground](https://kalyx-docs-site.vercel.app/playground) del sitio de documentación puedes probar los siete pickers y cambiar tú mismo el idioma y la timezone.

:::ref

- [docs] [Sitio oficial de documentación de Kalyx](https://kalyx-docs-site.vercel.app/)

- [docs] [MUI, Date and Time Pickers Timezone](https://mui.com/x/react-date-pickers/timezone/)

- [docs] [Documentación oficial de Floating UI](https://floating-ui.com/)

:::
