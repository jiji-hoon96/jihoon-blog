---
emoji: 🗜️
title: "Entendendo algoritmos de compressão"
seoTitle: "Compressão comparada: GZIP, Zstandard, Brotli e tar.gz"
date: "2024-07-06"
updatedAt: "2026-12-10"
categories: curiosidades software
description: "ZIP, GZIP, ZSTD, BZIP2, XZ e Brotli com um build de mais de 2GB no S3: diferenças, por que tar.gz fica menor que zip e por que hoje eu escolheria tar.zst."
keywords: "comparação de algoritmos de compressão, compressão zstd, gzip vs zstd, tar.gz vs zip, tar.zst, Brotli, arquivo sólido, otimização de build frontend"
locale: pt-BR
translationOf: '240706'
sourceHash: dfc174ab4c15a4e66fabff5012699853cbb1d09193f20b8c2ebe2e3b8946a6e2
---

Em um projeto da empresa, fiquei responsável por subir para o S3 uma pasta build de mais de 2GB. Ao subir, vi que tanto o tempo de upload quanto o custo de armazenamento mudavam conforme o tamanho da pasta. Então comecei a pesquisar como comprimir antes de subir para ser eficiente.

Descobri que havia mais tipos do que eu imaginava: zip, gzip, zstd, bzip2, xz e por aí vai. Este post é o registro de como cada um desses formatos difere. Para adiantar a conclusão: na época escolhi o tar.gz, que pode ser extraído em qualquer lugar. Se fosse escolher de novo hoje, olharia primeiro o tar.zst, que gera o mesmo tamanho muito mais rápido.

## Dois critérios para escolher a compressão

Ao comparar formatos de compressão, olhamos duas coisas: quanto o tamanho diminui (taxa de compressão) e quão rápido termina (velocidade). Normalmente, para deixar menor é preciso calcular mais, então demora mais. Por isso acabamos escolhendo um ponto razoável entre as duas.

Antes da comparação, vale saber uma coisa só. Quase todo compressor usado hoje partiu do LZ77, que surgiu em 1977. O LZ77 usa os dados pelos quais já passou como uma espécie de dicionário e troca as partes repetidas por uma referência curta do tipo "volte tantos caracteres e copie tantos". Quanto mais longe ele olha, mais repetições pega, mas mais cálculo e memória precisa.

O DEFLATE, que zip e gzip usam, é o LZ77 com a codificação de Huffman acrescentada. A codificação de Huffman reduz os dados mais uma vez dando códigos de bits mais curtos aos símbolos frequentes. Como o LZ77 difere do seu irmão LZ78 está explicado à parte em [A diferença entre LZ77 e LZ78](/240701).

## ZIP

ZIP é um formato de arquivo que Phil Katz criou em 1989. É a compressão que até quem não trabalha com computadores encontra com mais facilidade. A estrutura é uma caixa chamada ZIP com um método de compressão chamado DEFLATE dentro.

O ZIP comprime cada arquivo separadamente. Por isso é fácil tirar só um arquivo de dentro do compactado. Em troca, mesmo que vários arquivos tenham o mesmo conteúdo, ele não consegue aproveitar essa repetição, então pode ficar menos compacto que o tar.gz, que veremos mais adiante.

Ele abre no Windows, no macOS e no Linux sem nenhum programa extra. Se for preciso extrair em vários sistemas operacionais, é a escolha mais segura.

## GZIP

O GZIP também usa o mesmo DEFLATE do ZIP. A diferença é que o GZIP comprime um único arquivo. O ZIP também cuida de colocar vários arquivos em uma caixa, mas o GZIP não faz isso.

Por isso, para comprimir uma pasta com GZIP, primeiro se juntam os arquivos em um só com o TAR e depois o resultado é comprimido com GZIP. É isso que é um arquivo `.tar.gz`.

O GZIP procura repetições só dentro dos últimos 32KB. Ele não pega repetições mais distantes que isso. Dá para escolher um nível de compressão de 1 a 9; quanto mais alto, mais lento, mas menor.

Em sistemas do tipo Unix, ele é usado quase como padrão para distribuir código-fonte, comprimir logs e pacotes de software. Servidores web ainda o usam bastante para comprimir respostas, mas esse papel está passando aos poucos para o Brotli.

## ZSTD

O ZSTD (Zstandard) foi criado por Yann Collet na Meta e lançado em 2016. Sua maior vantagem é comprimir quase tanto quanto o GZIP e, ao mesmo tempo, comprimir e descomprimir muito mais rápido.

A etapa que procura repetições é a mesma da família LZ77. Na etapa seguinte, que reduz os bits, ele usa um método que compacta mais do que a codificação de Huffman. Os níveis de compressão vão de 1 a 22, então dá para usar um nível baixo quando é preciso enviar rápido e um nível alto quando é para guardar por muito tempo.

No benchmark oficial do zstd, comparando nível 1 com nível 1, o ZSTD comprime cerca de 510MB por segundo e o zlib (a biblioteca que o GZIP usa) cerca de 105MB. A compressão é umas 5 vezes mais rápida, e o resultado do ZSTD é um pouco menor. Ou seja, não é preciso abrir mão do tamanho para ganhar velocidade.

A partir da v1.5.7, lançada em fevereiro de 2025, a compressão com vários núcleos vem ativada por padrão (até 4). O GZIP usa só um núcleo, então a diferença de velocidade real fica ainda maior. As principais distribuições Linux também usam ZSTD para comprimir pacotes.

## BZIP2

O BZIP2 reorganiza os dados em uma ordem mais fácil de comprimir e depois comprime passando por várias etapas. Ele gera um resultado menor que o GZIP, mas tanto a compressão quanto a descompressão são lentas.

A última versão é de 2019, e o desenvolvimento está quase parado. O ZSTD está à frente em taxa de compressão e em velocidade, então cada vez mais projetos novos escolhem o ZSTD.

## XZ

O XZ é um formato que usa o LZMA, da família LZ77. Dos formatos deste post, é o que gera o menor resultado. Em troca, a compressão é muito lenta e usa muita memória. Ele combina com arquivamento, em que economizar espaço de armazenamento é o mais importante.

Em março de 2024, foi descoberto um backdoor no xz-utils, a biblioteca central do XZ (CVE-2024-3094). Alguém passou dois anos ganhando confiança, conseguiu acesso de mantenedor e depois o plantou. As principais distribuições voltaram imediatamente para uma versão segura. O valor técnico do XZ continua o mesmo, mas é algo que vale saber na hora de escolher ferramentas.

## TAR

O TAR (Tape Archive) não é uma ferramenta de compressão. É uma ferramenta que junta vários arquivos e pastas em um único arquivo. Como diz o nome, ele foi criado originalmente para fazer backup em fita magnética, então vai emendando os arquivos um atrás do outro, em ordem.

O TAR preserva do jeito que estão as informações de arquivo do Unix, como permissões, dono, data de modificação e links simbólicos. O ZIP às vezes não consegue manter todas essas informações, então para fazer deploy em servidores o TAR combina mais.

O TAR em si não diminui o tamanho. Pelo contrário, fica um pouco maior por causa das informações anexadas a cada arquivo.

Por isso ele é usado junto com GZIP, BZIP2, XZ e ZSTD. `.tar.gz`, `.tar.bz2`, `.tar.xz` e `.tar.zst` são essas combinações. O TAR junta, e a ferramenta de compressão reduz.

No Windows é preciso um programa separado, como o 7-Zip.

## Brotli

Se você é desenvolvedor frontend, também vale conhecer o Brotli. É um algoritmo de compressão criado pelo Google, usado quando o navegador recebe respostas do servidor (`Content-Encoding: br`).

Todos os principais navegadores o suportam, e ele deixa arquivos de texto como JavaScript, CSS e HTML menores que o GZIP. Por isso, na web, o comum é "usar Brotli primeiro e, se não der, GZIP".

Se você sobe os artefatos de build para o S3 e os serve por uma CDN, comprimir os arquivos estáticos com Brotli de antemão pode reduzir a quantidade de dados transferidos. Na época não havia muito material, então não consegui adotar, mas vale olhar de novo mais tarde.

## Por que tar.gz fica menor que zip

O tar.gz fica menor que o zip por causa da diferença entre comprimir os arquivos todos juntos ou um por um.

No tar.gz, o TAR emenda todos os arquivos em um só, e o GZIP comprime esse conjunto de uma vez. Assim, se um conteúdo do arquivo A aparece de novo no arquivo B, essa repetição pode ser trocada por uma única referência. Esse jeito de juntar tudo e comprimir de uma vez se chama arquivo sólido.

O zip comprime cada arquivo separadamente, então mesmo que os arquivos A e B tenham o mesmo código, um não sabe do outro. Quando há dezenas de arquivos JavaScript com estrutura parecida, como em uma pasta build, essa diferença cresce.

Em compensação, o arquivo sólido tem duas desvantagens.

- **Tirar um único arquivo**: Como todos os arquivos estão emendados em um só, para tirá-lo é preciso descomprimir todos os dados que vêm antes dele
- **Corrupção**: Se o meio se corromper, é possível perder todos os dados que vêm depois. Com zip, só se perderia o arquivo danificado

Se você precisa tirar arquivos específicos do compactado com frequência, o zip combina mais.

## Escolhendo entre tar.gz e tar.zst

Em 2024 escolhi o tar.gz por compatibilidade. Depois de subir para o S3, era preciso extrair em vários ambientes, então o tar.gz, que extrai em qualquer lugar, era o seguro. Usei este comando.

```sh
# c: 묶기, z: GZIP으로 압축, v: 진행 상황 출력, f: 파일 이름 지정
tar -czvf archive.tar.gz directory/
```

Se fosse fazer o mesmo trabalho hoje, olharia primeiro o tar.zst.

No nível 1, a velocidade de compressão é de 105MB por segundo no GZIP e 510MB no ZSTD. Para uma pasta build de 2GB, uma conta simples dá cerca de 19 segundos no GZIP e cerca de 4 segundos no ZSTD. Usando vários núcleos, fica ainda menos. Essa diferença se acumula a cada deploy.

```sh
# tar.zst 생성
tar --zstd -cf archive.tar.zst directory/

# 압축 레벨 지정 (-T0은 쓸 수 있는 모든 코어를 쓴다)
tar -cf archive.tar.zst -I 'zstd -3 -T0' directory/
```

O tamanho também é parecido com o do GZIP ou menor, então em troca da velocidade quase nada se perde.

Mas é preciso verificar antes se o lado que recebe consegue descomprimir zstd. As principais distribuições Linux já vêm com ele instalado, e no macOS basta instalar com `brew install zstd`. Ele pode faltar em sistemas antigos ou em instalações mínimas. Se a compatibilidade é o mais importante, o tar.gz continua sendo a escolha segura.

## Comparação rápida

| Formato    | Algoritmo       | Compressão | Velocidade | Características            |
| ---------- | --------------- | --------- | --------- | --------------------------- |
| **ZIP**    | DEFLATE         | Média     | Rápida    | Abre em qualquer lugar, comprime cada arquivo separadamente |
| **GZIP**   | DEFLATE         | Média     | Rápida    | Comprime um único arquivo, usado com TAR |
| **ZSTD**   | Zstandard       | Alta      | Muito rápida | Ampla faixa de níveis    |
| **BZIP2**  | BWT+MTF+Huffman | Alta      | Lenta     | Desenvolvimento parado      |
| **XZ**     | LZMA2           | Muito alta | Muito lenta | O menor, incidente do backdoor |
| **Brotli** | Brotli          | Alta      | Média     | Usado para comprimir respostas web |

## Para encerrar

No começo eu pensava: "Não é só jogar tudo num zip?". Mas, ao lidar com uma pasta build de mais de 2GB, vi que o tempo de upload e o custo mudavam visivelmente conforme o que eu usava para comprimir.

Resumindo: se precisa extrair em qualquer lugar, zip ou tar.gz; se precisa gerar rápido, tar.zst; se precisa guardar o menor possível, xz. Também aprendi desta vez que as combinações com tar, que comprimem todos os arquivos juntos, ficam menores que o zip. Era uma pergunta em que eu nunca tinha pensado, e foi bom poder pesquisar. Espero que este post sirva de pequena referência para quem precisa escolher um formato de compressão.
