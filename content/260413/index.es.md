---
emoji: 📖
title: "Términos del dominio"
seoTitle: "Dominio, modelo de dominio y objeto de dominio en frontend"
date: "2026-04-13"
updatedAt: "2026-12-10"
categories: frontend arquitectura DDD
description: "Cuatro términos de DDD con un ejemplo de impuestos: por qué una respuesta de API no es un modelo de dominio y cómo distinguir Entity de Value Object."
keywords: "modelo de dominio, objeto de dominio, modelo de objetos de dominio, modelo de dominio vs modelo de datos, Entity Value Object, terminología DDD, DDD frontend, Eric Evans"
locale: es
translationOf: '260413'
sourceHash: 3caeaa4cbd5d2787be61ed22d3854c016fede45bbe4e5030c72beab1d44c3820
---

Si lees sobre DDD, las palabras dominio, modelo de dominio, objeto de dominio y modelo de objetos de dominio aparecen una y otra vez. Este artículo ordena a qué se refiere cada uno de los cuatro términos.

La respuesta corta es que los cuatro términos van de lo más amplio a lo más concreto. El dominio es lo más amplio y el objeto de dominio lo más concreto. Y una vez que conoces este orden, también puedes explicar por qué un tipo de respuesta de API no es un modelo de dominio.

Yo también oía estas palabras a menudo, pero no sabía responder con claridad a "¿qué es exactamente un dominio?". (Cuando empecé a programar, creía que dominio significaba www.) Todos los ejemplos usan el cálculo del impuesto sobre la renta.

## Dominio

Un dominio es el área de problemas que un programa intenta resolver. Si construyes un servicio de declaración de impuestos, "la declaración de impuestos" es el dominio; si construyes una plataforma de reclamaciones de seguros, "las reclamaciones de seguros" son el dominio. Eric Evans también define el dominio en Domain-Driven Design (2003) como un área de conocimiento o actividad.

Por eso el dominio no es código. Es un problema que ya existía en el mundo real antes de que hubiera software.

Las pantallas que construye quien desarrolla frontend son una ventana que muestra este dominio al usuario y le permite manejarlo. Si construyes un servicio de devolución de impuestos como Toss Income o Samjjeomsam, acabas llevando a la pantalla conceptos como tipos de ingresos, coeficientes de gastos, deducciones sobre la renta, créditos fiscales e importe de la devolución. Así que quien desarrolla frontend también necesita saber qué problema resuelve el servicio.

Incluso un solo dominio como "los impuestos", si lo miras por dentro, contiene varios dominios más pequeños. Dibujando el orden de cálculo del impuesto sobre la renta solo hasta donde yo lo entiendo, queda así.

![Orden de cálculo del impuesto sobre la renta, de los ingresos brutos al pago o la devolución, dividido en cuatro áreas: ingreso, deducción, impuesto y resultado](1.png)

Cada paso es un subdominio con sus propias reglas y datos. Dentro del gran dominio de los impuestos se encadenan los subdominios de ingreso, deducción, impuesto y resultado. Cómo dividirlos en el código es la pregunta que se plantea el modelado de dominio.

## Modelo de dominio

Un modelo de dominio es lo que obtienes al elegir solo las partes del dominio necesarias para el problema que quieres resolver ahora y ordenarlas. No contiene todo el sistema fiscal real, solo los conceptos y reglas necesarios para mostrar la devolución estimada. Se parece a un director de cine que elige solo las escenas que la historia necesita.

Un modelo de dominio no tiene por qué ser código. Puede ser un dibujo en una pizarra o un entendimiento que el equipo comparte en la cabeza. Del lado del código, [Martin Fowler](https://martinfowler.com/eaaCatalog/domainModel.html) define el modelo de dominio como un modelo de objetos que reúne los datos y las reglas de esos datos.

Aquí es donde quien desarrolla frontend suele confundirse. Es fácil mirar la estructura de una respuesta de API y pensar "así que este es el modelo de dominio". Pero la estructura de una respuesta de API es un **modelo de datos**. Solo define qué forma tienen los datos cuando van y vienen.

| Categoría          | Modelo de dominio                                                 | Modelo de datos                            |
| ------------------ | ----------------------------------------------------------------- | ------------------------------------------ |
| Propósito          | Expresar conceptos y reglas de negocio                            | Definir la estructura de almacenamiento/transmisión |
| Lenguaje           | Términos de negocio (base imponible, crédito fiscal, devolución)  | Términos técnicos (string, number, array)  |
| Contiene           | Datos + comportamiento (reglas)                                   | Solo estructura de datos                   |
| Ejemplo            | "Al tramo de base imponible de hasta 14 millones de wones se le aplica un 6 %" | `{ taxableBase: number, taxRate: number }` |

El modelo de datos solo te dice que llega un número llamado `taxRate`. El modelo de dominio también contiene la regla de que ese número se decide según el tramo de la base imponible.

**Si no separas los dos, los componentes acaban apoyándose directamente en la estructura de la respuesta de API.** Entonces, cada vez que el backend cambia el nombre de un solo campo, hay que corregir el frontend por todas partes.

## Objeto de dominio

Un objeto de dominio es un concepto del modelo de dominio convertido en un objeto o un tipo en el código. [Jason Swett](https://www.codewithjason.com/difference-domains-domain-models-object-models-domain-objects/) llama objeto de dominio a aquel objeto del código que también existe como concepto en el modelo de dominio.

Por ejemplo, si el modelo de dominio tiene un concepto llamado "renta global" y el código tiene un tipo llamado `Income`, entonces `Income` es un objeto de dominio.

No todos los objetos del código son objetos de dominio. `HttpClient`, `LocalStorageAdapter` y `useDebounce` son herramientas técnicas que no tienen nada que ver con los impuestos, así que no son objetos de dominio.

## Entity y Value Object

Evans divide los objetos de dominio en varios tipos, y la división que más se usa en frontend es Entity y Value Object. Lo que los separa es "con qué decides si dos valores son iguales".

Una **Entity** es un objeto que se distingue por un ID único. Una declaración de impuestos, un contribuyente o un registro de ingresos lo son. Si corriges las deducciones de una declaración pero su ID sigue siendo el mismo, es la misma declaración.

Un **Value Object** es un objeto cuyo valor es su significado. Un importe, un tipo impositivo o un tramo fiscal lo son. "Un tipo del 6 %" es "un tipo del 6 %" se use donde se use, y si todos sus atributos son iguales, se considera lo mismo.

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

`TaxFiling` decide si dos son iguales por `id`, así que es una Entity. Tener un campo `id` no convierte algo en Entity; se convierte en Entity cuando usas ese `id` para decidir si son iguales. `Money` es un Value Object porque dos valores son iguales cuando `amount` y `currency` coinciden.

Esta distinción se usa enseguida en la gestión de estado. Cuando cambias un elemento de una lista, si es una Entity lo buscas por ID y lo reemplazas; si es un Value Object, sustituyes el valor entero por uno nuevo.

## Modelo de objetos de dominio

De los cuatro términos, modelo de objetos de dominio es el que más divide opiniones. Mucha literatura usa modelo de dominio, modelo de objetos de dominio y modelo conceptual (conceptual model) prácticamente como sinónimos.

Otros lo ven como un concepto del lado del código. Si llamas modelo de objetos a todos los objetos de código de un sistema y sus relaciones, ahí también entran herramientas técnicas como `HttpClient` o `useDebounce`. Si separas solo los objetos que representan conceptos del dominio y sus relaciones, eso es el modelo de objetos de dominio.

Creo que la segunda visión es más útil para quien desarrolla frontend. El código que escribimos de verdad siempre mezcla objetos de dominio y objetos técnicos, y hace falta un nombre para distinguirlos.

Con esta visión, los cuatro términos se estrechan en este orden: dominio, modelo de dominio, modelo de objetos de dominio, objeto de dominio. Lo que de verdad te planteas al escribir código frontend es el modelo de objetos de dominio: cómo dividir los tipos que representan conceptos del dominio y cómo conectarlos entre sí.

## Para cerrar

El dominio es el área de problemas que quieres resolver, y el modelo de dominio es el concepto que obtienes al elegir y ordenar solo las partes necesarias. El modelo de objetos de dominio, desde la visión que elegí, son los tipos que llevan esos conceptos al código y sus relaciones, y un objeto de dominio es cada uno de esos tipos.

Qué diferencia marca esta distinción en el código, y dónde poner reglas como el cálculo de impuestos fuera de los componentes, lo trato en [Modelo de dominio](/260418).

La próxima vez que veas un tipo de respuesta de API, te invito a preguntarte una vez: "¿esto es un modelo de datos o un modelo de dominio?".

:::ref
- [article] [Eric Evans, Domain-Driven Design (Book)](https://www.amazon.com/Domain-Driven-Design-Tackling-Complexity-Software/dp/0321125215)
:::
