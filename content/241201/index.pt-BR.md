---
emoji: 🔧
title: 'O Biome pode substituir o ESLint e o Prettier?'
seoTitle: 'Biome vs ESLint vs Prettier: velocidade e migração'
date: '2024-12-01'
updatedAt: '2026-12-10'
categories: frontend JavaScript
description: 'Avaliamos o Biome para substituir ESLint e Prettier. No mesmo projeto, o lint levou 0,79 s contra 16,32 s. Instalação, por que é rápido e seus limites.'
keywords: "Biome vs ESLint, Biome vs Prettier, migração para Biome, comparação de linters JavaScript, linter baseado em Rust, ferramentas de desenvolvimento frontend"
locale: pt-BR
translationOf: '241201'
sourceHash: e2a6489a312b1a3e1f811d571c9fdc7bbcfffe12cb59b71f3fafd7565aa5384d
---

Meu time avaliou o Biome como ferramenta para usar no lugar do ESLint e do Prettier, e decidimos adotá-lo. Este post registra o que é o Biome, quanto ele é mais rápido que o ESLint e o Prettier no mesmo projeto e por quê. Quando medi por conta própria, a maior diferença apareceu no lint: o Biome levou 0,79 segundo e o ESLint, 16,32 segundos.

Tudo começou pelo estilo de código. As pessoas do time usavam IDEs diferentes, como WebStorm e VSCode, então era difícil manter um estilo de código consistente, e precisávamos gerenciar arquivos de configuração separados para cada IDE. Por causa das diferenças de formatação, também apareciam com frequência comentários de code review sem relação nenhuma com a lógica.

Foi aí que as regras de formatação do ESLint viraram Deprecated, e tivemos que procurar outro caminho. Para usar Prettier e ESLint juntos era preciso mais configuração para as duas ferramentas não brigarem, e o @stylistic/eslint-plugin-ts ainda estava num estágio inicial na comunidade, então era difícil confiar na estabilidade dele. Por isso passamos a nos interessar pelo Biome.

## O que é o Biome

O Biome é uma toolchain para projetos web que faz formatação e linting com uma só ferramenta. Ele lida com JavaScript, TypeScript, JSX, CSS, JSON e GraphQL. A ideia é fazer com um único binário o trabalho que o ESLint e o Prettier dividiam entre si.

O Biome nasceu de um fork de uma ferramenta chamada Rome. Em 2023, a empresa que desenvolvia o Rome demitiu todos os funcionários e arquivou o repositório, e os principais contribuidores fizeram um fork do projeto e recomeçaram como Biome em agosto de 2023.

A característica mais marcante é que ele é feito em Rust. Mais adiante vemos que diferença isso faz na velocidade.

## Por que escolhemos o Biome

Primeiro, é uma ferramenta só. Usando ESLint e Prettier juntos, era preciso adicionar configurações como `eslint-config-prettier` para que as regras das duas ferramentas não brigassem. O Biome é uma ferramenta só desde o início, então não precisa disso.

Depois vem a velocidade. Segundo o benchmark oficial, ele é cerca de 35 vezes mais rápido que o Prettier e cerca de 15 vezes mais rápido que o ESLint.

![Comparação de velocidade de formatação do site oficial do Biome. Biome 0,41 s, Prettier 14,35 s](1.png)

Por fim, migrar é relativamente fácil. O Biome diz que sua formatação é 97% igual à do Prettier, e já traz as principais regras do ESLint e as regras de plugins muito usados, como `eslint-plugin-react-hooks` e `eslint-plugin-jsx-a11y`.

## Instalação e configuração

A configuração é simples. A [documentação oficial](https://biomejs.dev/guides/getting-started/) explica tudo com clareza.

Primeiro, instale o Biome.

```bash
npm install --save-dev --save-exact @biomejs/biome
```

Em seguida, crie o arquivo de configuração.

```bash
npx @biomejs/biome init
```

Isso gera o `biome.json`. É nele que você escreve as regras de formatação e linting do time.

Instale também a extensão da IDE. No VSCode, instale o [VSCode Biome](https://marketplace.visualstudio.com/items?itemName=biomejs.biome); no WebStorm, o plugin [WebStorm Biome](https://plugins.jetbrains.com/plugin/22761-biome).

Por fim, colocando a configuração abaixo no `settings.json` do VSCode, a formatação e o linting são aplicados toda vez que você salva.

```json
{
  "editor.defaultFormatter": "biomejs.biome",
  "editor.codeActionsOnSave": {
    "quickfix.biome": "explicit",
    "source.organizeImports.biome": "explicit"
  }
}
```

## Resultado da comparação direta

Só dizer que é rápido não convence muito, então comparei o Biome com o ESLint e o Prettier diretamente no mesmo projeto. No servidor de desenvolvimento e no build a diferença foi pequena; no lint ela disparou. Em todas as imagens abaixo, o Biome está à esquerda e o ESLint e o Prettier à direita.

### Subindo o servidor de desenvolvimento do Vite

![Servidor de desenvolvimento do Vite com Biome pronto em 506ms](biome1.png)  ![Servidor de desenvolvimento do Vite com ESLint e Prettier pronto em 630ms](lint1.png)

O Biome levou 506ms, e o ESLint e o Prettier, 630ms. O Biome foi cerca de 20% mais rápido.

### Build do Vite

![Build do Vite com Biome levando 117,13 s](biome2.png) ![Build do Vite com ESLint e Prettier levando 131,48 s](lint2.png)

O Biome levou 117,13 segundos, e o ESLint e o Prettier, 131,48 segundos. O Biome foi cerca de 10% mais rápido.

### Lint

![Lint do Biome levando 0,79 s](biome3.png) ![Lint do ESLint levando 16,32 s](lint3.png)

A maior diferença apareceu no lint. O Biome levou 0,79 segundo e o ESLint, 16,32 segundos: **o Biome foi cerca de 20 vezes mais rápido.**

A diferença que você sente a cada vez que salva durante o desenvolvimento já é grande, mas quando a CI verifica centenas de arquivos, ela fica ainda maior.

![Patrick apoiando o queixo na mão, pensando concentrado](3.jpeg)

Hmm...

## Por que é rápido

"É rápido porque é feito em Rust" é verdade, mas não explica o suficiente. Eu também só sabia que era rápido por ser baseado em Rust, mas pesquisando encontrei mais alguns motivos.

### Rust como linguagem

| ![Comparação do uso médio de CPU por número de conexões simultâneas. O Node.js fica dentro de um núcleo e o Rust usa vários](5.webp) | ![Comparação do uso médio de memória nas mesmas condições. O Rust usa bem menos](6.webp) |
| --- | --- |

As imagens acima comparam servidores feitos em Node.js e em Rust nas mesmas condições. O lado do Rust usa mais núcleos de CPU e bem menos memória.

O Rust gerencia a memória sem garbage collector. Por isso não há pausas, durante a execução do programa, para limpar a memória que não está em uso.

O ESLint e o Prettier são feitos em JavaScript e rodam sobre o Node.js. O motor V8 otimiza o JavaScript, mas não consegue evitar totalmente o custo do garbage collection.

### Parsing feito uma vez só

O Biome lê o código uma vez só para montar a árvore sintática e usa essa árvore tanto para a formatação quanto para o linting.

Quando você usa ESLint e Prettier juntos, o ESLint lê o código e monta uma árvore, e o Prettier lê o mesmo código de novo e monta outra árvore. Na prática, o mesmo arquivo é analisado duas vezes.

### Processamento em várias threads

O Biome divide os arquivos entre várias threads e os processa ao mesmo tempo. Ele quebra o trabalho em unidades pequenas que as threads ociosas vão pegando, então usa os núcleos de CPU de forma equilibrada.

O Node.js roda numa única thread por padrão. Dá para usar várias threads com Worker Threads, mas criar threads e trocar mensagens entre elas custa mais.

![Diagrama comparando processamento síncrono e assíncrono. No síncrono, requisição e resposta se alternam; no assíncrono, as requisições são enviadas em sequência e depois chegam as respostas](7.png)

### Uma árvore sintática que usa pouca memória

![Exemplo de árvores sintáticas representando o operador unário -1 e o operador binário 1 + 2 com nós de operador e nós de inteiro](4.svg)

O Biome usa uma árvore sintática que guarda até os comentários e os espaços como estão, e agrupa os nós da árvore num só lugar da memória. Por isso usa menos memória e percorre a árvore mais rápido.

Nas ferramentas feitas em JavaScript, cada nó é um objeto separado, então a memória fica espalhada e o garbage collector tem mais coisa para limpar.

## O que verificar antes de adotar

A velocidade e a configuração simples do Biome são claramente atraentes. Mas não acho que colocá-lo em todo projeto seja sempre a resposta certa.

O Biome combina bem nestes casos:

- A base de código é grande e a velocidade de build e lint importa
- Você quer reduzir o tempo de verificação de código na CI
- Você está cansado da configuração complexa de ESLint e Prettier
- Você está começando um projeto novo e quer uma configuração de ferramentas simples

Meu time também tocava um projeto grande em que o lint levava muito tempo na CI, e os desenvolvedores reclamavam da lentidão, então decidimos adotar o Biome.

**A maior limitação são os plugins.** O ESLint tem milhares de plugins da comunidade, mas o Biome funciona só com as regras embutidas. Mesmo trazendo boa parte das regras dos principais plugins, nem todas foram portadas, e em dezembro de 2024, quando escrevi este post, o sistema de plugins ainda era experimental. Se o seu projeto precisa mesmo de regras específicas de framework, como `@next/eslint-plugin-next`, avalie com cuidado.

Também é preciso verificar o suporte a linguagens. Quando escrevi este post, o Biome suportava bem JavaScript, TypeScript, JSX, CSS, JSON e GraphQL, mas nos arquivos Vue e Svelte suportava só em parte a seção `<script>`. HTML, YAML e Markdown não eram suportados.

Também vale lembrar que o Rome foi arquivado. Ouvi dizer que os usuários da época passaram por dificuldades, e ao escolher uma ferramenta é bom ver também se o projeto vai continuar sendo mantido.

![Gráfico de downloads semanais de um ano no npm trends. Comparado com eslint e prettier, o biome fica colado na base do eixo](8.png)

Olhando o npm trends, ele ainda tem um longo caminho pela frente em comparação com o ESLint e o Prettier. Mesmo assim, acho que cada vez mais gente vai usar o Biome.

## Para encerrar

À pergunta se o Biome pode substituir totalmente o ESLint e o Prettier, minha resposta é "ainda não, mas é uma alternativa bem forte".

No mesmo projeto, o lint foi cerca de 20 vezes mais rápido, e a configuração cabe num único arquivo. Mas a falta de plugins e as linguagens não suportadas podem atrapalhar, dependendo do projeto. Recomendo verificar primeiro os plugins e as linguagens que você usa hoje antes de decidir adotá-lo.

O que ficou depois de quase dois anos usando em produto, e o que mudou em 2026, eu registrei em [Dois anos usando Biome](/261115).
