---
emoji: 🔎
title: 'Seguindo 42 MB no painel Network'
seoTitle: 'Chrome DevTools Network: rastreando 42 MB com Initiator'
date: '2026-11-20'
updatedAt: '2026-12-10'
categories: frontend desempenho DevTools
description: 'A home do Toss Bank baixa 42MB. Com a linha de resumo, Size e Initiator do painel Network, vi que 27MB eram originais baixados para ler um único pixel.'
keywords: 'Chrome DevTools painel Network, como usar a aba Network, Initiator stack assíncrona, Disable cache primeira visita, imagem loading lazy, canvas getImageData, otimização de transferência de imagens'
locale: pt-BR
translationOf: '261120'
sourceHash: e8cbafab8273946892d797f358448be2d3145df3ad8eb3fca8d3cd80eb5106f0
---
Na primeira vez que você abre a home do Toss Bank, o navegador baixa 42MB. É bastante para uma única página web. Este texto é o registro de como segui de onde vinham esses 42MB usando só o painel Network das ferramentas de desenvolvedor do Chrome.

Começando pelo resultado: dos 42MB, 27MB eram imagens baixadas para definir a cor de fundo dos cards. A página baixava as imagens originais inteiras só para ler a cor de um pixel na borda de cada imagem de card. Isso não aparecia olhando só o tamanho das imagens; só descobri depois de abrir um campo do painel Network chamado Initiator.

Uso o painel Network todo dia no trabalho, mas, fora procurar chamadas de API que falharam, quase nunca olhava com atenção. Então decidi segui-lo do começo ao fim na home do Toss Bank (`www.tossbank.com`), que qualquer pessoa pode abrir sem login. Não tenho como saber por que o Toss Bank fez assim, então só falo do que o painel mostra.

## A linha de resumo inferior

Abra o painel Network e recarregue a página, e o rodapé do painel mostra quantos arquivos a página baixou e qual o tamanho deles. A home do Toss Bank deu 156 arquivos e 42MB.

Para ver só as imagens, clique em Img no filtro de cima. A linha de baixo passa a mostrar o total só das imagens. Eram 57 imagens, 40MB.

Dos 42MB, 40MB são imagens, e os 2MB restantes são outros arquivos, como HTML, JavaScript e fontes. Por isso começo pelas imagens maiores.

A linha de baixo mostra dois tamanhos. transferred é o que de fato veio pela rede, e resources é o tamanho depois de descompactado. Neste texto quero saber quanto foi realmente baixado, então olho só transferred.

A home do Toss Bank muda com frequência, então os números podem estar um pouco diferentes se você abrir agora. Os números deste texto foram medidos em 20 de novembro de 2026.

## A coluna Size

Com o filtro Img ligado, clique no cabeçalho da coluna Size para ordenar do maior para o menor. No topo estava o banner principal, e logo abaixo se agrupavam as miniaturas dos cards do feed.

![O painel Network da home do Toss Bank com o filtro Img ligado e ordenado por Size. O Initiator do banner no topo é Parser, e o das miniaturas de card logo abaixo é Script](1.png?w=720)

Os dois eram originais muito maiores do que o tamanho em que são desenhados na tela. O original do banner principal tem 5120x2800, mas na tela é desenhado em 1600x1000. O original da miniatura de card tem 3200x2160, mas na tela é desenhado em 302x170. Mesmo considerando uma tela que desenha o dobro de pixels, como uma Retina, o card só precisa de 604px de largura, e mesmo assim baixa uma imagem de 3200px.

Também chamou atenção um SVG de logo com 2MB. Era porque dentro do arquivo havia dois PNGs embutidos em base64.

Até aqui é uma história comum de otimização de imagens. Mas a coluna Initiator mostra que as miniaturas dos cards não foram pedidas pelo `<img>` da tela, e sim por JavaScript.

## A coluna Initiator

A coluna Initiator mostra quem criou a requisição. O banner diz Parser. Isso significa que o navegador, enquanto lia o HTML, encontrou uma tag `<img>` e fez a requisição.

As miniaturas dos cards dizem Script. Isso significa que o JavaScript enviou a requisição enquanto rodava.

Os cards que aparecem na tela são claramente `<img>`, então por que Script? Clique na requisição e abra a aba Initiator, e aparece a ordem de chamadas do código por onde essa requisição passou.

![A aba Initiator da mesma requisição. A ordem de chamadas que criou a requisição aparece dividida em três grupos: Image, setTimeout e await in fetch](2.png?w=720)

Lendo de baixo para cima, temos a ordem em que tudo aconteceu. Uma função que esperava dados continua a execução (`await in fetch`), muda o estado e agenda um timer (`setTimeout`). Quando o timer dispara, a função `T` coloca o endereço numa imagem (`Image`). Clique em `index-8989962b29fa3f03.js:1` na primeira linha e o painel Sources abre esse código.

## O original baixado para ler um pixel

É isto que a função `T` faz.

1. Baixa o original da miniatura do card com `new Image()`
2. Desenha a imagem baixada num canvas do mesmo tamanho
3. Lê um pixel perto do canto superior direito
4. Usa essa cor como cor de fundo do card

É um código que preenche o fundo do card com a cor da borda da miniatura. Mas, para ler um pixel, baixa o original inteiro de 3200x2160. Na primeira tela, 24 miniaturas foram baixadas assim, 27MB. São dois terços dos 40MB de imagens.

![Diagrama da mesma imagem original pedida por dois caminhos. O img do card faz a requisição quando chega perto da tela, enquanto o new Image() do script pede as 24 de uma vez, desenha cada uma num canvas e lê um pixel](3.png?w=720)

O problema não é só a quantidade baixada. Desenhar uma imagem de 3200x2160 num canvas do mesmo tamanho cria, pelas contas, uma imagem de cerca de 27MB na memória. E isso se repete para cada miniatura.

## Requisições que o lazy não segurou

O `<img>` dos cards tem `loading="lazy"`. Isso quer dizer: não baixe a imagem até ela chegar perto da tela. Mesmo assim, as 24 foram baixadas na primeira tela.

Isso acontece porque o lazy só adia a requisição daquela tag `<img>`. Se o JavaScript pede o mesmo endereço por conta própria, ele é baixado na hora, independentemente do lazy.

Pelo critério do `<img>`, havia 12 cards que ainda não estavam na hora de baixar. [O Chrome baixa antecipadamente as imagens lazy quando elas entram nos 1,250px abaixo da tela](https://web.dev/articles/browser-level-image-lazy-loading), e esses cards ficam ainda mais abaixo. O script baixou esses 12, 17MB, antes da hora. Na tela de celular, os cards ficam um por linha e mais deles vão para fora da tela, então o que foi baixado antes subiu para 24MB.

O banner principal também baixava imagens que não aparecem. Na tela de celular ele baixava quatro banners de desktop, 10MB, e no desktop, quatro banners de celular, 1.4MB. Isso porque, mesmo escondido com `display: none`, o navegador baixa um `<img>` do mesmo jeito.

## Números medidos com Disable cache

Ligando o Disable cache no painel Network, a página é baixada sem usar o cache. [A documentação do Chrome](https://developer.chrome.com/docs/devtools/network/reference) apresenta esse recurso como forma de emular quem visita pela primeira vez, por isso ele costuma ser ligado para medir o desempenho da primeira visita. Ao ligá-lo na home do Toss Bank e medir de novo, os 42MB subiram para 52MB.

![Com o Disable cache ligado, as mesmas miniaturas são baixadas duas vezes, como Parser e como Script, e a transferência na linha de baixo sobe para 52MB](4.png?w=720)

Os 10MB a mais são as mesmas miniaturas baixadas duas vezes. Com o cache ligado, o `<img>` que vem depois reaproveita a miniatura que o script já baixou. Ligando o Disable cache, esse reaproveitamento também é bloqueado, e o mesmo arquivo é baixado mais uma vez. As linhas em que o mesmo nome de arquivo aparece duas vezes, como Parser e como Script, são esse caso.

Mas até quem visita pela primeira vez usa o cache dentro da mesma página. O cache está vazio, mas isso não quer dizer que não exista cache. Por isso, numa página que pede o mesmo arquivo duas vezes, o valor medido com o Disable cache ligado sai maior do que o de uma primeira visita real.

Para medir a primeira visita numa página assim, clique com o botão direito na lista de requisições, esvazie o cache com Clear browser cache e recarregue com o Disable cache desligado. Medindo assim, deu os mesmos 42MB de quando a página é aberta pela primeira vez.

## Uma demo com a mesma estrutura

A home do Toss Bank muda o tempo todo, então montei a mesma estrutura como [demo](https://github.com/jiji-hoon96/blog-labs/tree/main/image-color-sampling) e medi de novo. Ela tem 24 imagens grandes de card e só muda, de três jeitos, como a cor de fundo do card é definida. O código que lê a cor funciona do mesmo jeito que a `T` do Toss Bank.

```js
async function sampleColor(src, x, y) {
  const img = await new Promise((ok) => {
    const i = new Image();
    i.crossOrigin = 'anonymous';
    i.onload = () => ok(i);
    i.onerror = () => ok(null);
    i.src = src;
  });
  if (!img) return null;
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const [r, g, b] = ctx.getImageData(img.width - x, y, 1, 1).data;
  return { r, g, b };
}
```

- **Ler do original**: lê a cor da imagem original, como o Toss Bank
- **Ler de uma miniatura**: lê a cor de uma miniatura pequena de 64x43
- **Cor pré-calculada**: calcula a cor antes e recebe como JSON

O volume baixado foi 16.8MB ao ler do original, 8.0MB ao ler de uma miniatura e 7.9MB com a cor pré-calculada. Ler do original baixa até os cards longe da tela, então dobra. Ler de uma miniatura pequena acrescenta só 0.1MB. Com o Disable cache ligado, só ler do original aumentou, para 24.7MB.

## Resumo

Dos 42MB que a home do Toss Bank baixa, 40MB eram imagens, e 27MB disso eram imagens originais que o script baixou para ler um pixel da cor de fundo dos cards. Como essas requisições foram enviadas por JavaScript, o `loading="lazy"` não conseguiu segurá-las, e por isso até os cards longe da tela foram baixados na primeira tela.

Foram poucos os recursos usados para descobrir isso. Vi o total na linha de resumo inferior, deixei só as imagens com o filtro Img e ordenei por Size para ver as maiores primeiro. Até ali, só dava para saber que as imagens eram grandes. Por que eram baixadas, só descobri depois de abrir o Initiator.

No seu serviço também, eu gostaria que você ligasse o filtro Img, ordenasse por Size e visse se o Initiator das imagens do topo é Parser ou Script. Se for Script, nem `loading="lazy"` nem `srcset` funcionam nessa requisição.

:::ref
- [docs] [MDN, Allowing cross-origin use of images and canvas](https://developer.mozilla.org/en-US/docs/Web/HTML/How_to/CORS_enabled_image)
- [docs] [Chrome DevTools, Inspect network activity](https://developer.chrome.com/docs/devtools/network)
:::
