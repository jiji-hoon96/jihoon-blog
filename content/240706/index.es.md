---
emoji: 🗜️
title: "Cómo funcionan los algoritmos de compresión"
seoTitle: "Compresión comparada: GZIP, Zstandard, Brotli y tar.gz"
date: "2024-07-06"
updatedAt: "2026-12-10"
categories: curiosidades software
description: "ZIP, GZIP, ZSTD, BZIP2, XZ y Brotli con un build de más de 2GB en S3: diferencias, por qué tar.gz ocupa menos que zip y por qué hoy elegiría tar.zst."
keywords: "comparación de algoritmos de compresión, compresión zstd, gzip vs zstd, tar.gz vs zip, tar.zst, Brotli, archivo sólido, optimización de build frontend"
locale: es
translationOf: '240706'
sourceHash: dfc174ab4c15a4e66fabff5012699853cbb1d09193f20b8c2ebe2e3b8946a6e2
---

En un proyecto de la empresa me encargaron subir a S3 una carpeta build de más de 2GB. Al subirla vi que tanto el tiempo de subida como el coste de almacenamiento cambiaban según el tamaño de la carpeta. Así que empecé a investigar cómo comprimirla antes de subirla para que fuera eficiente.

Resultó que había más tipos de los que pensaba: zip, gzip, zstd, bzip2, xz, etc. Este artículo es el registro de en qué se diferencia cada uno de estos formatos. Para adelantar la conclusión: en su momento elegí tar.gz, que se puede descomprimir en cualquier sitio. Si eligiera de nuevo hoy, miraría primero tar.zst, que produce el mismo tamaño mucho más rápido.

## Dos criterios para elegir compresión

Al comparar formatos de compresión se miran dos cosas: cuánto se reduce el tamaño (tasa de compresión) y lo rápido que termina (velocidad). Normalmente, para reducir más hay que calcular más, así que tarda más. Por eso acabas eligiendo un punto razonable entre las dos.

Antes de comparar, conviene saber una sola cosa. Casi todos los compresores que se usan hoy partieron de LZ77, que apareció en 1977. LZ77 usa los datos por los que ya ha pasado como una especie de diccionario y sustituye las partes repetidas por una referencia corta del tipo "retrocede tantos caracteres y copia tantos". Cuanto más atrás mira, más repeticiones capta, pero más cálculo y memoria necesita.

DEFLATE, que usan zip y gzip, es LZ77 con la codificación de Huffman añadida. La codificación de Huffman reduce una vez más los datos dando códigos de bits más cortos a los símbolos frecuentes. En qué se diferencia LZ77 de su hermano LZ78 está explicado aparte en [La diferencia entre LZ77 y LZ78](/240701).

## ZIP

ZIP es un formato de archivo que Phil Katz creó en 1989. Es la compresión con la que más fácilmente se topa incluso la gente que no trabaja con ordenadores. Su estructura es una caja llamada ZIP con un método de compresión llamado DEFLATE dentro.

ZIP comprime cada archivo por separado. Por eso es fácil sacar un solo archivo del comprimido. A cambio, aunque varios archivos tengan el mismo contenido, no puede aprovechar esa repetición, así que puede quedar menos compacto que tar.gz, que veremos más adelante.

Se abre en Windows, macOS y Linux sin ningún programa adicional. Si hay que descomprimirlo en varios sistemas operativos, es la opción más segura.

## GZIP

GZIP también usa el mismo DEFLATE que ZIP. La diferencia es que GZIP comprime un solo archivo. ZIP también se encarga de meter varios archivos en una caja, pero GZIP no hace ese trabajo.

Por eso, para comprimir una carpeta con GZIP, primero se juntan los archivos en uno con TAR y luego se comprime el resultado con GZIP. Eso es un archivo `.tar.gz`.

GZIP busca repeticiones solo dentro de los últimos 32KB. No capta repeticiones más alejadas que eso. Se puede elegir un nivel de compresión del 1 al 9; cuanto más alto, más lento pero más pequeño.

En sistemas tipo Unix se usa casi como estándar para distribuir código fuente, comprimir logs y paquetes de software. Los servidores web todavía lo usan mucho para comprimir respuestas, pero ese papel está pasando poco a poco a Brotli.

## ZSTD

ZSTD (Zstandard) lo creó Yann Collet en Meta y se publicó en 2016. Su mayor ventaja es que comprime casi tanto como GZIP y, a la vez, comprime y descomprime mucho más rápido.

La etapa que busca repeticiones es la misma que en la familia LZ77. En la etapa posterior, que reduce los bits, usa un método que compacta más que la codificación de Huffman. Los niveles de compresión van del 1 al 22, así que puedes usar un nivel bajo cuando necesitas enviar rápido y uno alto cuando vas a guardar a largo plazo.

En el benchmark oficial de zstd, comparando nivel 1 con nivel 1, ZSTD comprime unos 510MB por segundo y zlib (la biblioteca que usa GZIP) unos 105MB. La compresión es unas 5 veces más rápida, y el resultado de ZSTD es algo más pequeño. Es decir, no hace falta renunciar al tamaño para ganar velocidad.

Desde la v1.5.7, publicada en febrero de 2025, la compresión con varios núcleos viene activada por defecto (hasta 4). GZIP solo usa un núcleo, así que la diferencia de velocidad real es aún mayor. Las principales distribuciones de Linux también usan ZSTD para comprimir paquetes.

## BZIP2

BZIP2 reordena los datos en un orden más fácil de comprimir y después los comprime pasando por varias etapas. Consigue un tamaño menor que GZIP, pero tanto la compresión como la descompresión son lentas.

Su última versión es de 2019 y el desarrollo está casi parado. ZSTD lo supera en tasa de compresión y en velocidad, así que cada vez más proyectos nuevos eligen ZSTD.

## XZ

XZ es un formato que usa LZMA, de la familia LZ77. De los formatos de este artículo, es el que consigue el tamaño más pequeño. A cambio, la compresión es muy lenta y usa mucha memoria. Es adecuado para archivado, donde lo más importante es ahorrar espacio de almacenamiento.

En marzo de 2024 se descubrió una puerta trasera en xz-utils, la biblioteca central de XZ (CVE-2024-3094). Alguien había pasado dos años ganándose la confianza, obtuvo permisos de mantenedor y luego la insertó. Las principales distribuciones volvieron enseguida a una versión segura. El valor técnico de XZ sigue intacto, pero es algo que conviene saber al elegir herramientas.

## TAR

TAR (Tape Archive) no es una herramienta de compresión. Es una herramienta que junta muchos archivos y carpetas en un solo archivo. Como dice su nombre, se creó originalmente para hacer copias de seguridad en cinta magnética, así que va encadenando los archivos uno tras otro en orden.

TAR conserva tal cual la información de archivos de Unix, como permisos, propietario, fecha de modificación y enlaces simbólicos. ZIP a veces no puede conservar toda esa información, así que para desplegar en servidores encaja mejor TAR.

TAR por sí mismo no reduce el tamaño. Al contrario, crece un poco por la información que se añade a cada archivo.

Por eso se usa junto con GZIP, BZIP2, XZ y ZSTD. `.tar.gz`, `.tar.bz2`, `.tar.xz` y `.tar.zst` son esas combinaciones. TAR junta y la herramienta de compresión reduce.

En Windows hace falta un programa aparte, como 7-Zip.

## Brotli

Si eres desarrollador frontend, también conviene conocer Brotli. Es un algoritmo de compresión creado por Google que se usa cuando el navegador recibe respuestas del servidor (`Content-Encoding: br`).

Lo soportan todos los navegadores principales, y deja los archivos de texto como JavaScript, CSS y HTML más pequeños que GZIP. Por eso en la web lo habitual es "usar Brotli primero y, si no se puede, GZIP".

Si subes los artefactos de build a S3 y los sirves a través de una CDN, comprimir de antemano los archivos estáticos con Brotli puede reducir la cantidad de datos transferidos. En su momento no había mucha información y no pude adoptarlo, pero vale la pena volver a mirarlo más adelante.

## Por qué tar.gz ocupa menos que zip

tar.gz queda más pequeño que zip por la diferencia entre comprimir los archivos todos juntos o cada uno por separado.

En tar.gz, TAR encadena todos los archivos en uno y GZIP comprime ese conjunto de una sola vez. Así, si un contenido del archivo A vuelve a aparecer en el archivo B, esa repetición se puede sustituir por una sola referencia. Esta forma de juntar todo y comprimirlo de una vez se llama archivo sólido.

zip comprime cada archivo por separado, así que aunque los archivos A y B tengan el mismo código, no saben nada el uno del otro. Cuando hay decenas de archivos JavaScript con estructura parecida, como en una carpeta build, esta diferencia crece.

Eso sí, el archivo sólido tiene dos desventajas.

- **Sacar un solo archivo**: Como todos los archivos están encadenados en uno, para sacarlo hay que descomprimir todos los datos que tiene delante
- **Daños**: Si se corrompe el medio, se pueden perder todos los datos que vienen después. Con zip solo se perdería el archivo dañado

Si a menudo necesitas sacar archivos concretos del comprimido, zip encaja mejor.

## Elegir entre tar.gz y tar.zst

En 2024 elegí tar.gz por compatibilidad. Después de subirlo a S3 había que descomprimirlo en varios entornos, así que tar.gz, que se descomprime en cualquier sitio, era lo seguro. Usé este comando.

```sh
# c: 묶기, z: GZIP으로 압축, v: 진행 상황 출력, f: 파일 이름 지정
tar -czvf archive.tar.gz directory/
```

Si hiciera el mismo trabajo hoy, miraría primero tar.zst.

En nivel 1, la velocidad de compresión es de 105MB por segundo con GZIP y 510MB con ZSTD. Para una carpeta build de 2GB, un cálculo simple da unos 19 segundos con GZIP y unos 4 segundos con ZSTD. Usando varios núcleos es aún menos. Esa diferencia se acumula en cada despliegue.

```sh
# tar.zst 생성
tar --zstd -cf archive.tar.zst directory/

# 압축 레벨 지정 (-T0은 쓸 수 있는 모든 코어를 쓴다)
tar -cf archive.tar.zst -I 'zstd -3 -T0' directory/
```

El tamaño también es parecido al de GZIP o menor, así que a cambio de la velocidad no se pierde casi nada.

Eso sí, primero hay que comprobar si el lado que recibe puede descomprimir zstd. Las principales distribuciones de Linux ya lo traen instalado, y en macOS basta con instalarlo con `brew install zstd`. Puede faltar en sistemas antiguos o en instalaciones mínimas. Si lo más importante es la compatibilidad, tar.gz sigue siendo la opción segura.

## Comparación de un vistazo

| Formato    | Algoritmo       | Compresión | Velocidad | Características             |
| ---------- | --------------- | --------- | --------- | --------------------------- |
| **ZIP**    | DEFLATE         | Media     | Rápida    | Se abre en cualquier sitio, comprime cada archivo por separado |
| **GZIP**   | DEFLATE         | Media     | Rápida    | Comprime un solo archivo, se usa con TAR |
| **ZSTD**   | Zstandard       | Alta      | Muy rápida | Amplio rango de niveles     |
| **BZIP2**  | BWT+MTF+Huffman | Alta      | Lenta     | Desarrollo parado           |
| **XZ**     | LZMA2           | Muy alta  | Muy lenta | El más pequeño, incidente de la puerta trasera |
| **Brotli** | Brotli          | Alta      | Media     | Se usa para comprimir respuestas web |

## Para terminar

Al principio pensaba: "¿No basta con meterlo todo en un zip?". Pero al trabajar con una carpeta build de más de 2GB, vi que el tiempo de subida y el coste cambiaban notablemente según con qué la comprimiera.

En resumen: si tiene que descomprimirse en cualquier sitio, zip o tar.gz; si hay que generarlo rápido, tar.zst; si hay que guardarlo lo más pequeño posible, xz. Esta vez también aprendí que las combinaciones con tar, que comprimen todos los archivos juntos, salen más pequeñas que zip. Era una pregunta que nunca me había planteado, y me alegra haber podido investigarla. Ojalá este artículo sirva de pequeña referencia a quien tenga que elegir un formato de compresión.
