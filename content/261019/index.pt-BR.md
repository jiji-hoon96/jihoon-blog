---
emoji: 🔤
title: 'Subsets de fontes web coreanas e next/font'
seoTitle: 'Fontes web coreanas: subsets, next/font e font-display'
date: '2026-10-19'
updatedAt: '2026-12-10'
categories: frontend desempenho
description: 'Medi uma página coreana com quatro fontes em TTF, woff2, subsets, Google e next/font. Os subsets levaram de 17MB a 0,6MB; o resto quase não mudou o tempo.'
keywords: 'otimização de fontes web, fontes web coreanas, unicode-range, woff2, subset de fontes, fontes variáveis, next/font, font-display, auto-hospedar Google Fonts, particionamento de cache, Noto Sans KR'
locale: pt-BR
translationOf: '261019'
sourceHash: 0c9ecb2ca55e9932452457bacc244196133643ca762ed4a33958b8423034dc1a
---

Há várias formas de entregar fontes web coreanas mais leves. As mais citadas são converter para woff2, dividir em subsets, carregar direto dos servidores do Google, usar `next/font` e escolher um valor de `font-display`. Peguei uma página em coreano que usa quatro fontes, publiquei uma versão separada para cada um desses métodos e medi quantos dados de fonte ela baixa e quanto tempo leva para receber tudo.

Começando pelo resultado: a única coisa que fez diferença foram os subsets. A transferência de fontes caiu de 17MB para 0,6MB, e numa conexão móvel lenta o que levava 18 segundos passou a levar 2. Os outros métodos deram diferenças menores do que a variação que aparece ao abrir a mesma página várias vezes. Então, se você quer reduzir suas fontes web, olhe primeiro para os subsets.

A demo e os scripts de medição estão em [jiji-hoon96/blog-labs](https://github.com/jiji-hoon96/blog-labs/tree/main/web-fonts), e você pode abrir as páginas publicadas em [hooninedev-web-fonts.netlify.app](https://hooninedev-web-fonts.netlify.app/full-d-google/).

## Uma página com quatro fontes

A página de teste é uma cópia fiel do corpo do [post sobre overlay-kit](/260921) deste blog. Escolhi um post real em vez de um exemplo curto porque a quantidade de fonte coreana baixada depende dos caracteres que aparecem na página.

![Fontes por parte da página de teste. Os títulos usam Noto Serif KR, o corpo Inter e Noto Sans KR, e o código JetBrains Mono](1.png?w=720)

Como se vê muito em blogs técnicos, a página divide o texto entre quatro fontes. O corpo usa Inter para o alfabeto latino e Noto Sans KR para o coreano, em quatro pesos. Os títulos usam Noto Serif KR, da família serifada (Myeongjo), e o código usa a monoespaçada JetBrains Mono. Contando pesos e estilos, a página precisa de onze arquivos de fonte.

## Subsets

Um subset é uma fonte dividida em arquivos pequenos por faixa de caracteres. Neste post chamo cada um desses arquivos de fatia.

O navegador não baixa uma fonte assim que lê o CSS. Ele baixa quando, ao desenhar o texto, passa a precisar daquela fonte. E, se o CSS indicar com `unicode-range` quais caracteres cada arquivo de fonte contém, ele só baixa as fatias que contêm caracteres usados na página. A [especificação CSS Fonts](https://www.w3.org/TR/css-fonts-4/#unicode-range-desc) define assim.

Abaixo está a regra de uma fatia usada neste experimento. Ela contém caracteres coreanos frequentes como `U+ac00` (가), `U+c774` (이) e `U+d558` (하), junto com parte do alfabeto latino.

```css
@font-face {
  font-family: 'Noto Sans KR';
  font-style: normal;
  font-weight: 300 700;
  font-display: swap;
  src: url(nskr-119.woff2) format('woff2');
  unicode-range: U+20-22, U+27-2a, U+2c-38, U+3a-3b, U+3f, U+41-47, U+4a-4c, U+4f-5d, U+61-7b, U+7d, U+a1, U+ab, U+ae, U+b7, U+bb, U+bf, U+2013-2014, U+201c-201d, U+2122, U+ac00, U+ace0, U+ae30, U+b2e4, U+b85c, U+b9ac, U+c0ac, U+c2a4, U+c2dc, U+c774, U+c778, U+c9c0, U+d558;
}
```

![Uma fonte dividida em várias fatias, das quais só se baixam as que contêm caracteres usados na página](2.png?w=720)

Em fontes coreanas essa diferença inevitavelmente é grande. A Noto Sans KR tem 23 mil caracteres, incluindo hanja. Sem subsets, para desenhar um único post você baixa todos eles.

## As cinco páginas comparadas

Fiz cinco cópias da mesma página mudando só a forma de entregar as fontes. O ponto de partida é o Google Fonts. O Google entrega fontes diferentes conforme o navegador que pede. Para clientes que ele não reconhece como navegador, como o curl, entrega um arquivo TTF por peso; para o Chrome mais recente, entrega woff2 dividido em fatias.

- **A (TTF)**: subi os arquivos TTF que o Google entrega, como estão
- **B (woff2)**: só converti os TTF de A para woff2. Sem subsets
- **C (fatias cortadas à mão)**: cortei os TTF de A nas mesmas faixas de caracteres do Google. Cada peso é cortado separadamente
- **D (resposta do Google)**: subi como estão o CSS e as fatias que o Google entrega ao Chrome mais recente
- **D-range**: igual a D, mas pedindo os pesos como uma faixa em vez de listá-los um a um

De A para B muda só o formato do arquivo, e de B para C mudam só os subsets. Assim dá para ver separadamente quanto cada um economizou. As cinco cópias estão no mesmo site da Netlify, para que diferenças por baixar de lugares diferentes não se misturem.

## Quanto de fonte é baixado

Isto é o que cada uma das cinco cópias baixa.

| Página | Arquivos de fonte | Transferência de fontes |
|---|---|---|
| A. TTF | 11 | 17.2MB |
| B. woff2 | 11 | 12.0MB |
| C. Fatias cortadas à mão | 58 | 679kB |
| D. Resposta do Google | 28 | 579kB |
| D-range | 28 | 579kB |

Convertendo para woff2, 17MB viram 12MB, e dividindo em subsets, 0,7MB. A maior parte da economia veio dos subsets.

### TTF e woff2

Em A, um único arquivo de fonte coreana passa de 2,8MB. Não importa quantos caracteres a página tenha: o arquivo contém os 23 mil.

![Painel Network da página A. Baixa onze arquivos TTF, 17.206kB no total](3.png?w=720)

O maior arquivo era a fonte dos títulos. Só a Noto Serif KR tem 4,9MB, e o único coreano que ela desenha são os 50 caracteres de nove títulos.

Convertendo para woff2, como em B, cai 30%, para 12MB. Mesmo assim, você baixa 12MB para desenhar um post. Cada arquivo contém todos os caracteres, então mudar o formato não muda quantos caracteres são baixados.

![O mesmo painel para a página B. Baixa onze arquivos woff2, 12.045kB no total](4.png?w=720)

Esses 30% dependem de como o servidor envia o TTF. A Netlify enviava o TTF comprimido, então A já tinha menos da metade do tamanho original. Se o seu servidor envia TTF sem compressão, o usuário baixa o tamanho descomprimido inteiro, 40MB. Para saber qual é o caso, veja o cabeçalho de resposta Content-Encoding no painel Network.

### C, dividido em subsets

C corta os mesmos TTF nas faixas de caracteres que o Google usa. A fonte coreana vira 124 fatias: os 2.000 caracteres mais usados se dividem em 20 fatias e o resto em 100. A equipe do Google Fonts explicou esse critério [no post que anunciou o suporte a japonês](https://developers.googleblog.com/en/google-fonts-launches-japanese-support/).

![O mesmo painel para a página C ordenado por nome. Baixa algumas fatias por peso, 58 no total, com 679kB](5.png?w=720)

O CSS tem 661 regras de fatias, mas o navegador só baixou 58. A maioria é de fatias com caracteres frequentes. A fonte dos títulos, que tinha 4,9MB, virou 6 fatias com os 50 caracteres dos títulos, 113kB.

Às vezes um único caractere faz baixar uma fatia inteira. Nesta página, o único caractere que cai na fatia 56 é o "눴" de "나눴다" ("dividiu"), e por causa desse único caractere a fatia foi baixada.

### D, usando a resposta do Google

D baixa a mesma faixa que C, mas com metade dos arquivos. Isso porque as fatias do Google são fontes variáveis (variable fonts). Uma fonte variável é uma fonte em que um único arquivo consegue desenhar vários pesos.

![O mesmo painel para a página D. Baixa 28 fatias, 579kB no total](6.png?w=720)

C baixava fatias separadas para cada um dos quatro pesos da Noto Sans KR, 46 no total. D desenha os quatro pesos com uma fatia só, então bastam 19.

Mas a quantidade baixada caiu menos do que se esperaria. Uma fatia variável é quase duas vezes maior que uma fatia de um peso só. Por isso, olhando só a Noto Sans KR, os arquivos caíram de 46 para 19, mas o download foi de 441kB para 370kB, só 16% a menos.

D-range baixa os mesmos arquivos de fonte que D. Quando os pesos são pedidos como faixa, o Google escreve uma regra CSS por fatia em vez de uma por peso, então só o CSS fica menor. Com compressão essa diferença quase some, então, em quantidade baixada, dá para considerar igual a D.

## Tempo gasto

Como as quantidades baixadas eram diferentes, os tempos também foram, na mesma proporção. Usei a configuração Fast 4G das ferramentas de desenvolvedor do Chrome para simular uma conexão móvel lenta e medi o tempo até a última fonte chegar.

![Momento em que a última fonte chegou no Fast 4G. A leva 18,5 segundos, B 13,2 segundos e C, D e D-range cerca de 2 segundos](9.png?w=720)

A levou 18,5 segundos e B, 13,2 segundos. É quase o mesmo que a quantidade baixada dividida pela velocidade da conexão. C, D e D-range, que têm subsets, ficaram em torno de 2 segundos. Converter para woff2 economizou 5 segundos; os subsets, 11.

Não consegui ordenar C, D e D-range. Abrindo a mesma página várias vezes, o tempo oscilava entre 1,5 e 3 segundos a cada vez, e essa oscilação era maior do que as diferenças entre as páginas.

A maior parte da oscilação veio das vezes em que o arquivo não estava no CDN da Netlify e a requisição precisou ir até o servidor de origem. Por isso comparo C e D só pela quantidade baixada e pelo número de arquivos.

Todas essas páginas usam `font-display: swap`. É a configuração que manda desenhar primeiro com outra tipografia até a fonte chegar. Então até os usuários de A começam a ler em 1 segundo, e nos 17 segundos seguintes o formato das letras vai mudando conforme as fontes chegam.

## O custo dos subsets

Os subsets também têm custos.

Primeiro, o CSS cresce. O CSS de fontes de A tem 0,4kB, enquanto o de C e D tem 107kB. Isso porque cada uma das 661 regras escreve sua própria faixa de caracteres.

O navegador não desenha a tela antes de baixar todo esse CSS. Por isso, se você hospeda por conta própria, vale comprimir o CSS bem de antemão. Neste CSS, o tamanho que a Netlify enviou e o tamanho pré-comprimido no nível máximo tinham uma diferença de sete vezes.

O número de requisições também aumenta. Os 11 arquivos viraram 58. A partir do HTTP/2, várias requisições saem ao mesmo tempo por uma única conexão, então o custo de uma requisição a mais é pequeno, mas não é zero.

Caracteres fora das faixas não são desenhados com a fonte web. As faixas do Google não cobrem todos os caracteres da Noto Sans KR, e o que fica de fora é principalmente hanja de uso raro. Nesta página não houve efeito, mas, se o seu serviço mistura hanja em nomes de pessoas ou lugares, vale conferir.

Em telas onde os caracteres chegam depois, como campos de texto ou chat, a fatia de um caractere novo é baixada quando esse caractere aparece. Ao passar para o próximo post também podem ser baixadas fatias novas. O que foi medido na primeira tela não é tudo.

## Como aplicar subsets

Se você usa Google Fonts, basta linkar a URL do CSS do Google como está. O `next/font/google` do Next.js também baixa essa resposta no build e a serve a partir do seu próprio site.

Se você hospeda as fontes por conta própria, pacotes npm como o Fontsource já vêm com subsets. `@fontsource/noto-sans-kr` é dividido nas mesmas faixas do Google, como C, e `@fontsource-variable/noto-sans-kr` são fatias variáveis, como D. A estrutura já mudou entre versões, então é mais seguro abrir o CSS da versão que você usa e conferir se há `unicode-range`.

Se a fonte não está no Google, corte você mesmo. É o caso de C. Com a ferramenta de fontes fontTools, corte por faixa, salve cada pedaço como woff2 e escreva uma regra por fatia com seu `unicode-range`. Esse script está em `scripts/` no repositório da demo.

Para ver em que estado está o seu serviço, ative o filtro Font no painel Network. Se houver um arquivo de vários MB por peso, não há subsets. Se houver muitas fatias de algumas dezenas de kB, você está usando subsets. Em serviços reais os nomes dos arquivos são hashes, então não dá para saber pelo nome; olhe o tamanho e a quantidade.

## Carregar direto do Google

As escolhas depois dos subsets quase não mudam quanto é baixado. O que elas mudam é de onde e quando as fontes são baixadas. A primeira é carregar direto dos servidores do Google ou servir a partir do seu próprio site.

Se você linka a URL do CSS do Google como está, o navegador precisa abrir conexões novas com dois servidores do Google. Para ver esse custo, fiz mais duas páginas que carregam as mesmas fontes de D direto do Google. Uma só linka o CSS, e a outra acrescenta `preconnect`, que abre a conexão antecipadamente.

| Página | Transferência de fontes | Chegada da última fonte |
|---|---|---|
| D, servida do próprio site | 579kB | 1,74 s |
| Carregada direto do Google | 576kB | 1,73 s |
| Carregada direto do Google, com preconnect | 576kB | 1,76 s |

As três foram quase iguais. Elas foram medidas em outro dia que a figura anterior, então o valor de D também é diferente; compare só dentro desta tabela.

![Ordem de conexões ao servir do próprio site e ao carregar direto do Google](11.png?w=720)

Não é que não houvesse custo de conexão. A primeira conexão com o servidor de CSS do Google levou de 0,1 a 0,2 segundo. Já a conexão com o servidor de fontes não levou tempo nenhum. O Google coloca na resposta do CSS um cabeçalho mandando conectar antecipadamente ao servidor de fontes, então o navegador abre essa conexão enquanto baixa o CSS.

Dito isso, esta medição faz o custo de conexões extras parecer pequeno. A configuração Fast 4G só acrescenta latência a cada requisição; ela não deixa mais lento o processo de estabelecer uma conexão. Numa conexão realmente lenta, um lugar a mais para se conectar custa mais.

Antes, carregar direto do Google tinha uma vantagem. Como muitos sites usavam as mesmas URLs de fontes do Google, uma fonte já baixada em outro site podia ser reaproveitada do cache.

Hoje não mais. [Desde a versão 86, o Chrome divide o cache por site](https://developer.chrome.com/blog/http-cache-partitioning), então, mesmo com a mesma URL, outro site baixa de novo. Quando abri a mesma página a partir de outro site, ela baixou as 28 fontes de novo do zero.

## next/font

O `next/font` faz essas escolhas por você no build. Ele baixa o CSS e as fontes do Google e os serve a partir do seu próprio site, faz as fontes serem baixadas antecipadamente (preload) e ajusta o tamanho da tipografia de fallback, usada antes de a fonte chegar, para combinar com a fonte web. O CSS e as fatias que ele traz do Google são quase os mesmos de D. Mas o itálico do Inter veio como arquivo variável em vez do arquivo estático de D e ficou 26kB maior, e a fatia latina do Noto Sans KR baixada antecipadamente somou mais 26kB, então foram baixados 631kB, 52kB a mais que em D.

Fiz uma página Next.js com o mesmo texto e, ao medir, a última fonte chegou em 1,81 segundo. São 0,07 segundo de diferença em relação a D na tabela anterior, menos do que a oscilação entre carregamentos repetidos. Isso porque, numa página coreana, o preload e o ajuste da tipografia de fallback não se aplicam ao coreano.

O preload só se aplica às fatias latinas. Isso porque o `next/font` não deixa escolher coreano na opção `subsets`. Mesmo assim, o coreano não some. `subsets` só decide quais fatias baixar antecipadamente; as fatias coreanas continuam no CSS como estão.

Na verdade, entre as fatias pré-carregadas, a fatia latina da Noto Sans KR era um arquivo de que esta página não precisava. Os caracteres latinos são desenhados pela Inter, que vem antes na lista.

O ajuste da tipografia de fallback também só se aplica ao latino. O `next/font` ajusta os tamanhos tomando a Arial como base, e a Arial não tem coreano. Por isso o coreano é desenhado primeiro sem ajuste na Apple SD Gothic Neo, a fonte coreana padrão do macOS.

Ainda assim, há motivos para usar o `next/font`. O [anúncio do Next.js 13](https://nextjs.org/blog/next-13), ao apresentar essa ferramenta, destacou que o navegador não envia nenhuma requisição ao Google. No começo daquele mesmo ano, um [tribunal regional de Munique](https://www.gesetze-bayern.de/Content/Document/Y-300-Z-GRURRS-B-2022-N-612), na Alemanha, considerou ilegal um site passar ao Google, sem consentimento, o endereço IP dos visitantes ao carregar o Google Fonts. Servindo a partir do seu próprio site, esse problema não acontece.

A vantagem de compartilhar cache também acabou, então é melhor servir a partir do seu próprio site. Mas fazer à mão o trabalho de baixar a resposta do Google, trocar as URLs, colocar preload e ajustar a tipografia de fallback exige vários scripts, como na demo deste post. O `next/font` reduz esse trabalho a uma única chamada de função.

## A tela quando a fonte chega atrasada

`font-display` decide o que desenhar antes de a fonte chegar. Se você não definir, [Chrome e Firefox esperam a fonte e não desenham texto por até 3 segundos](https://web.dev/articles/font-best-practices). O CSS do Google também entrega regras sem essa configuração se você não acrescentar `display=swap` à URL.

`swap` desenha primeiro com a tipografia de fallback e troca quando a fonte chega. Se, na troca, a largura das letras e a altura das linhas forem diferentes, os parágrafos se deslocam. O valor que mede esse deslocamento é o CLS.

D, usando `swap`, teve CLS em torno de 0,02, bem abaixo do 0,1 que o [web.dev](https://web.dev/articles/cls) considera bom. O CLS foi o mesmo com o ajuste de tipografia de fallback do `next/font` ligado ou desligado. Os caracteres latinos aos quais o ajuste se aplica não tinham relação com o deslocamento.

Mudando para `optional`, o deslocamento cai para quase 0. Em troca, quem visita pela primeira vez vê a tipografia de fallback o tempo todo, mesmo depois de a fonte ter sido baixada. Pela [especificação](https://www.w3.org/TR/css-fonts-4/#font-display-desc), `optional` não usa naquela página uma fonte que não esteja pronta quando a primeira tela é desenhada. A fonte baixada fica no cache e é usada na próxima visita.

Então você escolhe entre aceitar um pequeno deslocamento com `swap` ou mostrar a tipografia de fallback na primeira visita com `optional`. Esse CLS foi medido com a tipografia de fallback do macOS, então pode ser diferente com a Malgun Gothic no Windows.

## As fontes de serviços coreanos

Abri a página inicial de alguns serviços coreanos como se fosse a primeira visita e medi quanto de fonte eles baixam.

| Serviço | Fontes | Subsets | Transferência de fontes |
|---|---|---|---|
| Musinsa | Pretendard, quatro pesos | Não | 3.3MB |
| Toss | Toss Product Sans, quatro pesos | Não | 2.0MB |
| Site institucional da Kakao | Duas tipografias da Kakao, dois pesos cada | Não | 1.4MB |
| Kurly | Pretendard fonte variável | Sim | 501kB |
| Daangn | Pretendard fonte variável | Sim | 262kB |

![Transferência de fontes na primeira visita à página inicial de serviços coreanos. Os três sem subsets em cinza, os dois que usam subsets em azul](12.png?w=720)

Os três sem subsets estão no mesmo estado que B neste post. Usam woff2, mas um arquivo contém todos os caracteres de um peso. Kurly e Daangn usam um CSS que divide a Pretendard em fatias, então só baixam as fatias com caracteres usados na página.

Calculando na velocidade do Fast 4G, 3,3MB dão pouco mais de 3 segundos e 262kB dão 0,3 segundo. É mais de dez vezes a diferença causada por carregar direto do Google ou não, ou por colocar preload ou não. Dito isso, o modelo de um arquivo por peso também é servido do cache na próxima visita depois de baixado, então em serviços com muitos usuários recorrentes a diferença diminui.

## Resumo

Uma fonte sem subsets baixa todos os caracteres, não importa quantos a página use. Nesta página com quatro fontes, isso deu 12MB e 13 segundos mesmo com woff2. Dividindo em subsets, o download caiu para só os caracteres usados na página: 0,6MB e 2 segundos.

As escolhas depois dos subsets quase não fizeram diferença de tempo. Carregar direto do Google, colocar preload ou ajustar a tipografia de fallback deu menos diferença do que abrir a mesma página várias vezes. Então essas escolhas podem ser feitas por outros critérios. Pensando em privacidade e cache, é melhor servir a partir do seu próprio site, e o `next/font` é a ferramenta que tira esse trabalho das suas mãos.

Alguns grandes serviços coreanos ainda enviam um arquivo grande por peso, sem subsets. Seria bom se você ativasse o filtro Font no painel Network do seu serviço e conferisse se há arquivos de fonte de vários MB. Se houver, olhe para os subsets antes do `next/font` ou do preload.

:::ref
- [docs] [MDN, unicode-range](https://developer.mozilla.org/en-US/docs/Web/CSS/@font-face/unicode-range)
- [repo] [Fontsource](https://github.com/fontsource/fontsource)
- [docs] [fontTools, pyftsubset](https://fonttools.readthedocs.io/en/latest/subset/index.html)
- [article] [HTTP Archive, capítulo de fontes do Web Almanac 2024](https://almanac.httparchive.org/en/2024/fonts)
:::
