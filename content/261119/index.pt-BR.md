---
emoji: '🛠️'
title: 'Índice da série sobre o Chrome DevTools'
seoTitle: 'Chrome DevTools e desempenho web: série em 9 artigos'
date: '2026-11-19'
updatedAt: '2026-12-02'
categories: frontend DevTools
description: 'Página lenta? A série usa Network, Performance, Lighthouse, Coverage e Application do Chrome DevTools para achar a causa. 9 artigos, com ordem de leitura.'
keywords: 'Chrome DevTools, série Chrome DevTools, painel Network, painel Performance, Lighthouse, painel Coverage, medir desempenho web, desempenho frontend'
locale: pt-BR
translationOf: '261119'
sourceHash: 449eeb9b90b9bce798924cc7b49ee380ca50abedfb5e52e314dfb89f9bcd4f47
---

Se você é desenvolvedor frontend, sabe que uma página está lenta, mas não sabe por onde começar a procurar a causa, esta série ajuda a encontrar os painéis de desempenho do DevTools de acordo com a sua dúvida. Cada artigo parte de uma pergunta e apresenta os recursos usados para respondê-la.

No meu trabalho com desempenho de páginas, abro o painel Network todos os dias. No início, planejei 32 artigos que abordariam em profundidade, um a um, todos os painéis, de Elements, Sources e Console até Recorder. Mas, quando abrimos o DevTools por causa de um problema de desempenho, quase sempre partimos das mesmas perguntas: o que a página recebe e em que quantidade, onde esse tempo foi gasto e com o que a main thread estava ocupada. Por isso, mantive apenas os painéis que respondem a essas perguntas e reduzi o índice para 9 artigos. Explico os temas com base na documentação oficial e em materiais especializados, e incluo capturas de telas reais do navegador.

## 9 artigos organizados por perguntas

O índice desta série é organizado pelas perguntas que levam os leitores a abrir uma aba, não pelos nomes das abas. Um texto que apenas enumera recursos acaba virando um catálogo, porque a seção final não consegue reunir as anteriores em uma única decisão. Cada artigo parte de uma pergunta e reúne apenas os recursos necessários para respondê-la.

Cada artigo pode ser lido sem ter lido os anteriores. Mesmo dentro dos painéis que mantive, deixei de fora os recursos que não respondem a perguntas de desempenho, e, quando um painel exige mais de uma pergunta, divido o conteúdo em uma série própria.

### Network

- **O que a primeira tela recebe e em que quantidade?**: lista de solicitações, filtros, colunas, Size, Initiator. [42 MB pelo painel Network](/261120)
- **Em que se gasta o tempo de uma solicitação?**: Waterfall, etapas de Timing, Priority, Protocol, Connection ID
- **Como restringir as causas alterando as condições?**: throttling, Request conditions, Overrides, Copy as, HAR

### Performance

- **O que verificar antes de gravar?**: Local metrics, Field metrics, Environment settings
- **Como ler as faixas da gravação?**: visão geral, Main flame chart, Network, Frames, Interactions, Layout shifts
- **Como restringir as causas da lentidão?**: Summary, Bottom-up, Call tree, Event log, Insights

### Lighthouse

- **O que analisar além da pontuação?**: 3 modos, métodos de throttling, resultados

### Coverage

- **Quanto do código recebido foi realmente executado?**: Coverage

### Application

- **Recursos que aceleram o retorno e a próxima página**: bfcache, Speculative loads, Frames

## O que fica de fora

- **Painéis de depuração**: Elements, Console e Sources são abertos quando a página se comporta de forma errada, uma pergunta diferente da desta série
- **Memória e métricas em tempo real**: Memory e Performance monitor tratam de problemas que surgem em telas mantidas abertas por muito tempo. Esta série trata da velocidade da primeira tela e das interações, então eles ficaram de fora
- **Conteúdo das solicitações em Network**: as abas de detalhes, cookies, preflight, WebSocket e EventStream servem mais para verificar o comportamento do que a velocidade
- **Gravações avançadas em Performance**: Capture settings, Layers, Selector stats, Annotations e a API de extensões não são abordados nesta série
- **Demais painéis**: Security, Issues, Recorder, Rendering, Layers, Animations, Device mode, Sensors, AI assistance, Media, WebAudio, WebAuthn, Autofill, CSS overview

Quando esta série terminar, escreverei separadamente um artigo sobre dispositivos móveis para desenvolvimento nativo.

## Escopo da observação e método de medição

O objeto de observação são as telas públicas do Toss Bank e da Toss Securities. Vou explorá-las em um perfil novo, sem fazer login, e não capturarei a tela de login nem dados de contas. Não posso saber por que o serviço foi construído dessa forma, então não farei suposições. Vou abordar os números exibidos pelos painéis e os princípios por trás deles.

As telas de serviços reais mudam conforme as implantações, até mesmo no mesmo dia. Por isso, registrarei a data da medição e a versão do Chrome para cada número, e só usarei em cada artigo números e capturas medidos em sequência, na mesma sessão. Como os bundles do serviço são minificados, nos artigos em que seria difícil para os leitores reproduzir o mesmo processo, também criarei uma pequena demonstração que reproduz a mesma estrutura e farei as medições junto com ela.

## Ordem de leitura

Escreverei primeiro os três artigos sobre Network. Saber ler Network facilita a leitura da faixa Network de Performance. Depois, escreverei os três artigos sobre Performance e, em seguida, Lighthouse, Coverage e Application, nessa ordem. Coloco Lighthouse depois de Performance porque o primeiro artigo sobre Performance trata da diferença entre Local metrics e Field metrics. É preciso entender essa diferença para ver por que a pontuação do Lighthouse difere dos valores de usuários reais.

A cada novo artigo publicado, acrescentarei um link neste índice. Quem quiser conferir os painéis e recursos abordados em cada artigo pode seguir os itens acima.

:::ref
- [docs] [Chrome for Developers, Chrome DevTools](https://developer.chrome.com/docs/devtools)
:::
