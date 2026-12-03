---
emoji: '🛠️'
title: 'Índice de la serie sobre Chrome DevTools'
seoTitle: 'Chrome DevTools y rendimiento web: índice de 9 artículos'
date: '2026-11-19'
updatedAt: '2026-12-02'
categories: frontend DevTools
description: 'Cómo saber por qué una página va lenta con Chrome DevTools: Network, Performance, Lighthouse, Coverage y Application, por preguntas. 9 artículos.'
keywords: 'Chrome DevTools, serie Chrome DevTools, panel Network, panel Performance, Lighthouse, panel Coverage, medir rendimiento web, rendimiento frontend'
locale: es
translationOf: '261119'
sourceHash: 449eeb9b90b9bce798924cc7b49ee380ca50abedfb5e52e314dfb89f9bcd4f47
---

Si desarrollas frontend, sabes que una página va lenta y no sabes por dónde empezar a buscar la causa, en esta serie puedes consultar los paneles de rendimiento de DevTools según tu pregunta. Cada artículo plantea una pregunta y trata las funciones que sirven para responderla.

En mi trabajo en la empresa, abro el panel Network todos los días cuando me ocupo del rendimiento de las páginas. Al principio planeé 32 artículos para profundizar, uno por uno, en todos los paneles, desde Elements, Sources y Console hasta Recorder. Pero cuando abrimos DevTools con un problema de rendimiento, casi siempre partimos de las mismas preguntas: qué se recibe y cuánto, en qué se emplea ese tiempo y qué mantenía ocupado al hilo principal. Por eso dejé solo los paneles que responden a esas preguntas y reduje el índice a 9 artículos. Me baso en la documentación oficial y en materiales especializados, e incluyo capturas de pantallas reales del navegador.

## 9 artículos organizados por preguntas

El índice de esta serie no se divide por nombres de pestañas, sino por las preguntas que llevan a los lectores a abrirlas. Un artículo que enumera funciones termina siendo un catálogo de funciones porque su última sección no reúne las anteriores en una sola decisión. Cada artículo plantea una pregunta y reúne solo las funciones que ayudan a responderla.

Puedes leer cada artículo sin haber leído los anteriores. Incluso dentro de los paneles que se quedan, dejé fuera las funciones que no responden a preguntas de rendimiento, y si un panel no se puede cubrir con una sola pregunta, lo divido en una serie más pequeña.

### Network

- **¿Qué y cuánto recibe la primera pantalla?**: lista de solicitudes, filtros, columnas, Size, Initiator. [42 MB rastreados con el panel Network](/261120)
- **¿En qué se emplea el tiempo de una solicitud?**: Waterfall, fases de Timing, Priority, Protocol, Connection ID
- **Cómo acotar la causa cambiando las condiciones**: throttling, Request conditions, Overrides, Copy as, HAR

### Performance

- **¿Qué mirar antes de grabar?**: Local metrics, Field metrics, Environment settings
- **¿Cómo leer las pistas de una grabación?**: descripción general, Main flame chart, Network, Frames, Interactions, Layout shifts
- **¿Cómo acotar la causa de la lentitud?**: Summary, Bottom-up, Call tree, Event log, Insights

### Lighthouse

- **¿Qué leer además de la puntuación?**: 3 modos, métodos de throttling, resultados

### Coverage

- **¿Cuánto del código recibido se ejecutó realmente?**: Coverage

### Application

- **Funciones para acelerar el regreso y la página siguiente**: bfcache, Speculative loads, Frames

## Temas que no cubre la serie

- **Paneles de depuración**: Elements, Console y Sources se abren cuando una página se comporta de forma incorrecta, así que responden a preguntas distintas de las de esta serie
- **Memoria y métricas en tiempo real**: Memory y Performance monitor tratan problemas que aparecen en páginas que llevan mucho tiempo abiertas. Esta serie trata la velocidad de la primera pantalla y de las interacciones, así que los dejé fuera
- **El contenido de las solicitudes en Network**: las pestañas de detalles, las cookies, preflight, WebSocket y EventStream sirven más para comprobar el comportamiento que la velocidad
- **Grabaciones avanzadas en Performance**: esta serie no trata Capture settings, Layers, Selector stats, Annotations ni la API de extensiones
- **Los demás paneles**: Security, Issues, Recorder, Rendering, Layers, Animations, Device mode, Sensors, AI assistance, Media, WebAudio, WebAuthn, Autofill, CSS overview

Cuando termine esta serie, escribiré aparte un artículo sobre móviles para desarrollo nativo.

## Alcance de la observación y método de medición

El objeto de observación son las páginas públicas de Toss Bank y Toss Securities. Las examino sin iniciar sesión y con un perfil nuevo; no capturo la pantalla de inicio de sesión ni datos de cuentas. No puedo saber por qué los servicios están diseñados así, por lo que no emitiré juicios al respecto. Me centraré en las cifras que muestran los paneles y en cómo se generan.

Las páginas de los servicios reales pueden cambiar con cada despliegue, incluso el mismo día. Por eso indicaré la fecha de medición y la versión de Chrome para cada cifra, y solo usaré cifras y capturas que haya medido seguidas en una misma sesión para cada artículo. Los bundles del servicio están minificados, así que en los artículos donde a los lectores les costaría seguir el mismo proceso crearé una pequeña demo que reproduzca la misma estructura y la mediré también.

## Orden de lectura

Primero escribiré los tres artículos sobre Network. Saber leer Network facilita leer la pista Network de Performance. Después escribiré los tres artículos sobre Performance y luego los de Lighthouse, Coverage y Application, en ese orden. Pongo Lighthouse después de Performance porque el primer artículo sobre Performance trata la diferencia entre Local metrics y Field metrics. Hay que conocer esa diferencia para entender por qué la puntuación de Lighthouse difiere de los valores de los usuarios reales.

Añadiré enlaces a este índice cada vez que publique un artículo. Si quieres saber qué paneles y funciones cubre cada artículo, puedes consultar los apartados de arriba.

:::ref
- [docs] [Chrome for Developers, Chrome DevTools](https://developer.chrome.com/docs/devtools)
:::
