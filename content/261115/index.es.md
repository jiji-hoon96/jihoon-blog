---
emoji: '🧭'
title: 'Dos años usando Biome: experiencia y resultados'
seoTitle: 'Dos años usando Biome y ESLint'
date: '2026-11-15'
updatedAt: '2026-12-10'
categories: frontend JavaScript
description: 'Casi dos años con Biome en dos servicios: una sola configuración y revisiones de 0,2 s, pero perdí checks de ESLint. También Biome 2 y su migración.'
keywords: 'Biome, ESLint, Prettier, Biome 2, migración a Biome, alternativa a ESLint, frontend, análisis estático'
locale: es
translationOf: '261115'
sourceHash: 111ad360e0c6a821f10c8f4c16d8adace35d6c06e1c7be337e1802c208431899
---

Introduje Biome 1.9.4 en dos servicios frontend de mi empresa en noviembre de 2024 y enero de 2025, y lo he usado casi dos años. Este artículo recoge lo que gané y lo que perdí en ese tiempo, y lo que salió al probar la actualización a Biome 2.

Empiezo por los resultados: Biome reunió en un solo archivo una configuración que estaba dispersa, y la revisión completa se mantuvo en torno a 0,2 segundos aunque los archivos casi se duplicaron. A cambio, perdí algunas comprobaciones que hacía ESLint. Y para subir a Biome 2 hace falta un commit que cambie de golpe el orden de los import en 322 archivos.

## La configuración en un solo archivo

Antes de migrar, la configuración estaba repartida en varios sitios. La de ESLint estaba en dos lugares, `.eslintrc.js` y `package.json` (en `eslintConfig`), pero ESLint 8 solo lee un archivo de configuración por carpeta.

En `package.json` ponía que se heredaba la configuración de airbnb, pero esa configuración ni siquiera estaba instalada. Había reglas que no se aplicaban escritas como si se aplicaran.

Las opciones de Prettier también estaban divididas entre `.prettierrc` y la regla `prettier/prettier` de ESLint, y la ordenación de import estaba aparte en la configuración de ESLint.

Biome define el lint, el formato y la ordenación de import en un único `biome.json`. Con la configuración en un archivo, hay menos ocasiones de que las reglas escritas y las que realmente se aplican se separen. Las dependencias de desarrollo de lint y formato también pasaron de 12 y 10 en cada servicio a una sola.

Ahora Biome corrige y revisa el código al guardar en el editor y justo antes de cada commit, y en CI decide si se aprueba con `biome ci`, que solo emite el veredicto sin modificar archivos.

## Velocidad de revisión

Medido sobre el código justo antes de la adopción, ESLint tardaba algo más de 10 segundos en una revisión completa, y Biome tardaba 0,2 segundos haciendo lint, formato y ordenación de import. Eso sí, las dos herramientas no revisaban exactamente las mismas reglas.

La mitad de la lentitud de ESLint venía de Prettier. Al ejecutar Prettier como regla de ESLint, cada archivo se parseaba una vez más. Al desactivar esa regla bajó a unos 5 segundos.

ESLint también baja de un segundo cuando la caché ya está llena. Pero Biome tarda 0,2 segundos sin caché, así que se puede revisar todo cada vez sin gestionar una caché aparte. Para mí, esa fue la mayor ventaja en el trabajo diario.

En dos años, el mismo servicio pasó de 751 a 1.457 archivos, casi el doble. Aun así, la revisión completa siguió en torno a 0,2 segundos tanto con Biome 1.9.4 como con 2.6.8.

## Comprobaciones perdidas de ESLint

Al pasar a Biome perdí cuatro comprobaciones.

- **Revisión de rutas y nombres de import**: Biome 1.9 no tenía reglas equivalentes a `import/no-unresolved` e `import/named`. Ahora lo comprueba en su lugar `tsc`, que se ejecuta al compilar
- **Revisión de dónde se llaman los hooks**: en ESLint era un error, pero desactivé `useHookAtTopLevel` de Biome al adoptarlo
- **Reglas de nombres de carpetas**: `check-file` de ESLint había detectado 336 casos. Biome solo tiene una regla para nombres de archivo (`useFilenamingConvention`) y ninguna para carpetas
- **Revisión de Promises no gestionadas**: para saber si una función devuelve una Promise hace falta información de tipos, pero las reglas de Biome 1 solo miraban el código de un archivo

## Reglas con información de tipos en Biome 2

Biome 2 añadió `noFloatingPromises`, que detecta Promises no gestionadas. Sin el compilador de TypeScript, Biome infiere los tipos por su cuenta para saber si la función llamada devuelve una Promise. El equipo de Biome afirma que esta regla detecta alrededor del 85% de los casos que detecta typescript-eslint.

Al activarla en mi código salieron 22 casos. Uno de ellos llamaba sin `await` a un callback de confirmación que devuelve una Promise y cerraba el diálogo enseguida.

Aun así, todavía es pronto para activarla sin más. La regla está en el grupo Nursery, es decir, en fase experimental, y su comportamiento puede cambiar en cualquier momento. Además, al activarla la revisión tarda más, porque Biome recorre los archivos del proyecto e infiere tipos. En mi código, ejecutar solo el lint pasó de unos 0,1 segundos a unos 0,2.

Y Biome no es un comprobador de tipos. Solo ganó reglas de lint que usan información de tipos, así que la comprobación de tipos de los dos servicios sigue a cargo de `tsc`.

## Diagnósticos erróneos de las reglas de proyecto

Biome 2 también añadió reglas de proyecto, que miran el proyecto entero más allá de un archivo. Una de ellas, `noUnresolvedImports`, comprueba si un nombre importado se exporta de verdad. La activé para ver si podía recuperar `import/no-unresolved` de ESLint.

Dio 553 errores, y ninguno era real. Este código pasa la compilación y los tests sin problemas. Por eso concluí que, con el código actual, es difícil recuperar la revisión de import con esta regla.

De los 553, 499 eran nombres importados de Vitest como `describe`, `it` y `expect`. 28 eran `Fragment` y `Suspense` de React, 25 eran import de Vite con `?url` o `?worker`, y el último era un paquete.

El paquete de React exporta mediante `module.exports` de CommonJS, y supongo que Biome no encuentra exports de ese tipo.

## Migración a Biome 2

Los dos servicios siguen usando Biome 1.9.4. Para ver qué pasa con Biome 2, ejecuté `biome migrate --write` sobre una copia del código.

Ese comando traslada la configuración por sí solo. Por ejemplo, `files.include` e `ignore` se unen en un único `includes`, y los patrones que se excluyen empiezan por `!`. También corrige las reglas cuyo nombre o grupo cambió.

El problema es la ordenación de import. Biome 2 cambió la forma de ordenarlos, así que no puede producir exactamente el mismo orden que 1.x. Al revisar tras la migración, 322 archivos recibieron diagnósticos de orden de import distinto, y el formato cambió en 15 archivos. Para subir de versión hace falta un commit grande que corrija esas diferencias de una vez.

Si vienes directamente de ESLint o Prettier, existen `biome migrate eslint --write` y `biome migrate prettier --write`. El de ESLint solo traslada las reglas que tienen equivalente en Biome, así que, como indica la guía oficial, conviene revisar el resultado antes de usarlo.

## Funciones añadidas en dos años

Biome amplió mucho su alcance en dos años. Empezó a dar soporte experimental a Vue, Svelte y Astro, y también maneja Markdown, SCSS y YAML. Ya tiene 816 reglas de lint.

También llegaron los plugins, pero no se pueden traer los plugins de ESLint tal cual. Los plugins de GritQL no tienen acceso a la información de análisis de código que usan las reglas integradas de Biome, y los plugins de JavaScript siguen en developer preview, así que pueden cambiar incluso en versiones de parche.

## Resumen

En los dos servicios, Biome reunió en un archivo una configuración dispersa, y la revisión completa siguió en torno a 0,2 segundos aunque los archivos casi se duplicaron. A cambio, perdí comprobaciones de ESLint como la revisión de import, la de dónde se llaman los hooks y las reglas de nombres de carpetas. Las nuevas reglas de Biome 2 cubren parte de eso, pero en mi código seguían siendo experimentales o daban muchos diagnósticos erróneos.

Si estás pensando en migrar, no mires solo la velocidad. Te recomiendo comprobar primero qué reglas de las que usas ahora desaparecerían y qué diff sale al ejecutar migrate de verdad. El registro de la comparación directa con ESLint y Prettier que hice al adoptarlo está en [¿Puede Biome sustituir a ESLint y Prettier?](/241201).

:::ref
- [docs] [Biome, Biome v2](https://biomejs.dev/blog/biome-v2/)
- [docs] [Biome, Migrate to Biome v2](https://biomejs.dev/guides/upgrade-to-biome-v2/)
- [docs] [Biome, Migrate from ESLint and Prettier](https://biomejs.dev/guides/migrate-eslint-prettier/)
- [docs] [Biome, Architecture](https://biomejs.dev/internals/architecture/)
- [docs] [Biome, Linter](https://biomejs.dev/linter/)
- [docs] [Biome, Linter domains](https://biomejs.dev/linter/domains/)
- [docs] [Biome, noFloatingPromises](https://biomejs.dev/linter/rules/no-floating-promises/)
- [docs] [Biome, noUnresolvedImports](https://biomejs.dev/linter/rules/no-unresolved-imports/)
- [docs] [Biome, CLI](https://biomejs.dev/reference/cli/)
:::
