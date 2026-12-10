---
emoji: '🧭'
title: 'Dois anos usando Biome: uma avaliação'
seoTitle: 'Biome e ESLint após dois anos de uso'
date: '2026-11-15'
updatedAt: '2026-12-10'
categories: frontend JavaScript
description: 'Quase dois anos de Biome em dois serviços: configuração num só arquivo e checagem em 0,2 s, mas perdi checagens do ESLint. E o Biome 2 e sua migração.'
keywords: 'Biome, ESLint, Prettier, Biome 2, migração para o Biome, alternativa ao ESLint, frontend, análise estática'
locale: pt-BR
translationOf: '261115'
sourceHash: 111ad360e0c6a821f10c8f4c16d8adace35d6c06e1c7be337e1802c208431899
---

Introduzi o Biome 1.9.4 em dois serviços frontend da empresa em novembro de 2024 e janeiro de 2025, e uso há quase dois anos. Este texto registra o que ganhei e o que perdi nesse tempo, e o que aconteceu quando tentei atualizar para o Biome 2.

Começando pelos resultados: o Biome juntou num só arquivo uma configuração que estava espalhada, e a verificação completa ficou na casa dos 0,2 segundo mesmo com o número de arquivos quase dobrando. Em troca, perdi algumas checagens que o ESLint fazia. E, para subir para o Biome 2, é preciso um commit que muda de uma vez a ordem dos imports de 322 arquivos.

## Configuração num só arquivo

Antes da migração, a configuração estava espalhada por vários lugares. A do ESLint ficava em dois lugares, `.eslintrc.js` e `package.json` (em `eslintConfig`), mas o ESLint 8 lê só um arquivo de configuração por pasta.

No `package.json` estava escrito que a configuração do airbnb era herdada, mas ela nem estava instalada. Regras que não eram aplicadas estavam escritas como se fossem.

As opções do Prettier também estavam divididas entre `.prettierrc` e a regra `prettier/prettier` do ESLint, e a ordenação de imports ficava separada na configuração do ESLint.

O Biome define lint, formatação e ordenação de imports num único `biome.json`. Com a configuração num só arquivo, diminuíram as chances de as regras escritas e as regras realmente aplicadas divergirem. As dependências de desenvolvimento de lint e formatação também caíram de 12 e 10 em cada serviço para uma só.

Hoje o Biome corrige e verifica o código ao salvar no editor e logo antes de cada commit, e no CI quem decide se passa ou não é o `biome ci`, que só dá o veredito sem alterar arquivos.

## Velocidade da verificação

Medindo no código logo antes da adoção, o ESLint levava pouco mais de 10 segundos numa verificação completa, e o Biome levava 0,2 segundo mesmo fazendo lint, formatação e ordenação de imports. Mas as duas ferramentas não verificavam exatamente as mesmas regras.

Metade da lentidão do ESLint vinha do Prettier. Rodar o Prettier como regra do ESLint fazia cada arquivo ser parseado mais uma vez. Desligando essa regra, caiu para uns 5 segundos.

O ESLint também fica abaixo de um segundo depois que o cache está preenchido. Mas o Biome leva 0,2 segundo sem cache, então dá para verificar tudo toda vez sem cuidar de um cache à parte. Para mim, essa foi a maior vantagem no dia a dia.

Em dois anos, o mesmo serviço passou de 751 para 1.457 arquivos, quase o dobro. Mesmo assim, a verificação completa continuou na casa dos 0,2 segundo tanto no Biome 1.9.4 quanto no 2.6.8.

## Checagens do ESLint que se perderam

Perdi quatro checagens ao migrar para o Biome.

- **Checagem de caminhos e nomes de import**: o Biome 1.9 não tinha regras equivalentes a `import/no-unresolved` e `import/named`. Hoje quem confere isso é o `tsc`, que roda no build
- **Checagem do local de chamada dos hooks**: no ESLint era erro, mas desliguei o `useHookAtTopLevel` do Biome na adoção
- **Regras de nome de pasta**: o `check-file` do ESLint tinha apontado 336 casos. O Biome só tem regra de nome de arquivo (`useFilenamingConvention`), não de pasta
- **Checagem de Promises não tratadas**: para saber se uma função retorna uma Promise é preciso informação de tipos, mas as regras do Biome 1 só olhavam o código de um arquivo

## Regras com informação de tipos no Biome 2

O Biome 2 adicionou o `noFloatingPromises`, que pega Promises não tratadas. Sem o compilador do TypeScript, o Biome infere os tipos sozinho para descobrir se a função chamada retorna uma Promise. A equipe do Biome diz que essa regra pega cerca de 85% dos casos que o typescript-eslint pega.

Ao ligar no meu código, apareceram 22 casos. Um deles chamava sem `await` um callback de confirmação que retorna uma Promise e fechava o diálogo logo em seguida.

Mesmo assim, ainda é cedo para simplesmente ligar. A regra está no grupo Nursery, ou seja, é experimental, e o comportamento pode mudar a qualquer momento. Ligá-la também deixa a verificação mais lenta, porque o Biome percorre os arquivos do projeto e infere tipos. No meu código, rodar só o lint passou da casa dos 0,1 segundo para a dos 0,2.

E o Biome não é um verificador de tipos. Ele só ganhou regras de lint que usam informação de tipos, então a verificação de tipos dos dois serviços continua com o `tsc`.

## Diagnósticos errados das regras de projeto

O Biome 2 também ganhou regras de projeto, que olham o projeto inteiro além de um arquivo. Uma delas, o `noUnresolvedImports`, confere se um nome importado é de fato exportado. Liguei para ver se dava para recuperar o `import/no-unresolved` do ESLint.

Vieram 553 erros, e nenhum era real. Esse código passa no build e nos testes sem problema. Por isso concluí que, no código atual, é difícil recuperar a checagem de imports com essa regra.

Dos 553, 499 eram nomes importados do Vitest, como `describe`, `it` e `expect`. 28 eram `Fragment` e `Suspense` do React, 25 eram imports do Vite com `?url` ou `?worker`, e o último era um pacote.

O pacote do React exporta via `module.exports` do CommonJS, e meu palpite é que o Biome não encontra exports desse tipo.

## Migração para o Biome 2

Os dois serviços ainda usam o Biome 1.9.4. Para ver o que acontece no Biome 2, rodei `biome migrate --write` numa cópia do código.

O comando leva a configuração para você. Por exemplo, `files.include` e `ignore` se juntam num único `includes`, e os padrões a excluir começam com `!`. Ele também corrige regras que mudaram de nome ou de grupo.

O problema é a ordenação de imports. O Biome 2 mudou o jeito de ordená-los, então não consegue gerar exatamente a mesma ordem do 1.x. Verificando depois da migração, 322 arquivos receberam diagnósticos de ordem de import diferente, e a formatação mudou em 15 arquivos. Para atualizar, é preciso um commit grande que corrija essas diferenças de uma vez.

Se você vem direto do ESLint ou do Prettier, existem `biome migrate eslint --write` e `biome migrate prettier --write`. O do ESLint só leva as regras que têm equivalente no Biome, então, como diz o guia oficial, vale revisar o resultado antes de usar.

## Recursos que chegaram em dois anos

O Biome ampliou bastante a cobertura em dois anos. Começou a suportar Vue, Svelte e Astro em fase experimental, e também lida com Markdown, SCSS e YAML. Já são 816 regras de lint.

Os plugins também chegaram, mas não dá para trazer plugins do ESLint como estão. Os plugins GritQL não acessam as informações de análise de código que as regras nativas do Biome usam, e os plugins JavaScript ainda estão em developer preview, então podem mudar até em releases de patch.

## Resumo

Nos dois serviços, o Biome juntou num só arquivo uma configuração espalhada, e a verificação completa ficou na casa dos 0,2 segundo mesmo com os arquivos quase dobrando. Em troca, perdi checagens do ESLint como a de imports, a do local de chamada dos hooks e as regras de nome de pasta. As novas regras do Biome 2 cobrem parte disso, mas no meu código ainda eram experimentais ou davam muitos diagnósticos errados.

Se você está pensando em migrar, não olhe só a velocidade. Recomendo conferir primeiro quais das regras que você usa hoje vão sumir e que diff aparece quando você roda o migrate de verdade. O registro da comparação direta com ESLint e Prettier que fiz na adoção está em [O Biome pode substituir o ESLint e o Prettier?](/241201).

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
