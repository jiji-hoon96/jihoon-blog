---
emoji: 🗣️
title: 'Linguagem compartilhada'
seoTitle: 'Comunicação entre áreas: ubiquitous language'
date: '2026-07-23'
updatedAt: '2026-12-10'
categories: colaboração domínio DDD comunicação
description: 'Quando product manager e developer usam a mesma palavra com sentidos diferentes: por que isso é normal, ubiquitous language, grounding e Example Mapping.'
keywords: 'ubiquitous language, linguagem compartilhada domínio, comunicação entre áreas, como levantar requisitos, comunicação product manager developer, grounding common ground, Example Mapping, breadboarding, bounded context, segurança psicológica time de desenvolvimento'
locale: pt-BR
translationOf: '260723'
sourceHash: 3d8d03d041e6a9a3c43bdbebf4d73df568bf17542ac980221441e02624b3c8a8
---

É comum um product manager e um developer usarem a mesma palavra para falar de coisas diferentes. Este post mostra por que esse desencontro acontece e o que um developer pode fazer na hora.

A conclusão a que cheguei é que isso não é só um problema de atitude. Dentro de uma organização, é natural que a mesma palavra seja entendida de formas diferentes, e mantê-la alinhada exige esforço deliberado. Para isso existe o que o DDD chama de ubiquitous language (linguagem compartilhada), e há também algumas ferramentas que dá para usar numa reunião logo de cara.

Cheguei a esse tema pelo texto de James Samuel [As atividades do dia a dia dos líderes de engenharia](https://softwareleads.substack.com/p/engineering-leaders-day-to-day-activities). O autor divide o trabalho de um líder em seis atividades e trata primeiro da coleta de informação, porque toda decisão começa por saber com precisão o que está acontecendo agora.

![Seis círculos ligados: coletar informação, planejar, liderar, influenciar decisões, decidir e compartilhar informação](1.png)

Um dia quero assumir um papel de liderança, e ao ler essa parte pensei que, no trabalho de quem executa, o equivalente à coleta de informação de um líder é entender os requisitos. O jeito como lido com requisitos hoje provavelmente vai ser o jeito como vou lidar com a informação de uma organização depois. Por isso, em vez de liderança, escrevo sobre como me comunicar hoje com outras áreas no trabalho do dia a dia.

## Mesma palavra, sentidos diferentes

No texto [Bounded Context](https://martinfowler.com/bliki/BoundedContext.html), Martin Fowler dá o exemplo de uma empresa de energia elétrica. Lá, a palavra "meter" significava coisas um pouco diferentes em cada parte da organização. Podia ser a conexão entre a rede e um local, a conexão entre a rede e um cliente, ou o medidor físico em si. Boa parte dos desencontros que vivi tinha esse formato.

Isso não acontece porque as pessoas na reunião não sabem fazer reunião. Quando há contextos diferentes dentro de uma organização, é natural que a mesma palavra se divida.

E essa diferença não termina na conversa. No artigo de 1968 [How Do Committees Invent?](https://melconway.com/Home/Committees_Paper.html), Mel Conway escreveu que, na medida em que uma organização não consegue mudar facilmente sua estrutura de comunicação, essa estrutura fica gravada no que ela projeta. Se cada um constrói entendendo de forma diferente o escopo de "meter", a diferença fica nos nomes das tabelas, nos campos das respostas da API e nos textos da tela. A partir daí, corrigir custa muito mais do que teria custado mais uma conversa.

A ciência cognitiva diz a mesma coisa. O artigo de 1991 de Herbert Clark e Susan Brennan [Grounding in Communication](https://web.stanford.edu/~clark/1990s/Clark,%20H.H.%20_%20Brennan,%20S.E.%20_Grounding%20in%20communication_%201991.pdf) usa como exemplo um dueto de piano. Os dois pianistas precisam supor que já compartilham muita coisa para conseguir começar a tocar juntos. Os autores chamam esse conhecimento, crenças e suposições mútuas de common ground, e dizem que toda colaboração acontece em cima dele.

**Colocando as duas ideias lado a lado, termos desencontrados não são um acidente, e sim o estado padrão.** Estar alinhado é que é a exceção, algo que exige esforço para manter. Então a pergunta que sobra é quem faz esse esforço, e como.

## A linguagem compartilhada e a parte do developer

Em Domain-Driven Design, publicado em 2003, Eric Evans propõe uma **linguagem compartilhada** (ubiquitous language). Ela costuma ser resumida como "developers e especialistas de domínio devem usar os mesmos termos", mas o livro é mais específico. Pede que o time se comprometa a usar a mesma linguagem de forma incansável em todas as conversas e no código. E logo depois vem a frase que foi a mais importante para mim.

::::quote
:::translation
Os especialistas de domínio contestam termos ou estruturas que sejam desajeitados ou inadequados para transmitir o entendimento do domínio, enquanto os developers ficam atentos a ambiguidades ou inconsistências que vão atrapalhar o design.
:::

:::original
Domain experts object to terms or structures that are awkward or inadequate to convey domain understanding, while developers watch for ambiguity or inconsistency that will trip up design.
:::
::::

Ao ler essa frase, repensei meu papel. Até então, eu me via como quem recebe nas reuniões de requisitos. Achava que meu trabalho era receber com exatidão o que fosse decidido e implementar.

Mas a parte do developer que Evans descreve é encontrar primeiro os pontos ambíguos e devolvê-los.

Evans também ensina como encontrar a ambiguidade. Se você usa o termo repetidamente na conversa, as partes que cada um entendeu de forma diferente aparecem.

Por mais atentamente que você leia uma especificação, não dá para ver que "meter" significa várias coisas. Ela só se divide quando você aplica a palavra a casos reais várias vezes. É aí que surge uma pergunta como "Com que sentido vocês estão entendendo meter?".

## Por que paramos de perguntar

Mesmo sabendo disso, tem horas em que não perguntamos de novo. O artigo de Clark e Brennan explica por quê.

Os autores chamam de grounding o processo de alinhar o entendimento mútuo, e dizem que as pessoas tentam colocar nesse processo só o esforço necessário. Eles chamam isso de princípio do mínimo esforço colaborativo. Mas o que exige esforço varia muito conforme o meio. Uma confirmação que é fácil cara a cara pode ser difícil ou muito mais cara em outro meio.

O artigo foi escrito em 1991 e compara meios como a conversa cara a cara, o telefone e as cartas. Não trata de Slack nem de Notion. O que vem a seguir é a minha leitura desse modelo aplicado aos canais de trabalho de hoje.

Num ambiente em que a especificação chega por escrito e é confirmada por escrito, mandar uma mensagem a cada ponto duvidoso custa caro. Você não sabe quando a resposta vai chegar, e fica com medo de que perguntar várias vezes pareça que você não entendeu. Então, naturalmente, segue em frente com a sua própria interpretação.

Pelo princípio, as pessoas só escolhem um jeito mais barato de confirmar; elas não param de confirmar. Desistir de confirmar e seguir com um palpite é o grounding falhando. E que o palpite estava errado só aparece depois que a implementação já terminou.

## Quando o entendimento basta

Dito isso, não dá para perguntar sobre cada coisa duvidosa. Nunca vi ninguém fazer isso.

O artigo também dá um critério para isso. Chama-se grounding criterion: o estado em que os dois lados acreditam que se entendem o suficiente para o propósito atual. Os autores acrescentam que o entendimento perfeito é impossível desde o início.

**Não é preciso entender os requisitos perfeitamente; basta os dois lados poderem acreditar que se entendem o suficiente para o que estão fazendo agora.** E, quando o propósito muda, o critério também muda.

Na prática, isso vira o critério para decidir com quanto cuidado confirmar. Se você se prende a "O que meter significa aqui?" enquanto ainda está buscando a direção, a conversa não avança. Nessa etapa, basta concordar sobre o que se quer fazer e por quê.

Já logo antes de começar a implementação, essa pergunta tem que aparecer. Se nesse momento não dá para confiar que todos imaginam o mesmo escopo para "meter", o código vai se acumulando sobre uma premissa errada.

Por isso, trato a mesma ambiguidade de forma diferente dependendo da etapa em que estamos. Enquanto buscamos a direção, anoto numa lista e sigo em frente; logo antes de implementar, abro essa lista e vou fechando os itens um por um. Adiar uma confirmação é diferente de desistir dela.

Se em cada reunião as pessoas acham que estão em etapas diferentes, a conversa se desencontra. Team Topologies, de Matthew Skelton e Manuel Pais, divide a colaboração entre times em modos como descobrir algo novo juntos e um lado usar o que o outro construiu. Originalmente é um assunto de design organizacional, mas achei útil aplicá-lo a uma única reunião.

Se o product manager acha que a reunião é para repassar o que foi decidido, mas o developer acha que é para descobrir junto, as perguntas do developer soam como implicância. Ao contrário, se o developer veio receber uma especificação fechada mas o product manager ainda estava explorando, o developer fica frustrado por não haver especificação.

Por isso, ultimamente pergunto isto logo no início da reunião: "Isso ainda está em aberto, ou estamos aqui para confirmar o que já foi decidido?". Essa única pergunta muda a conversa que vem depois.

## Desencontro de resolução

Mesmo alinhando a etapa, sobra um problema. Outro desencontro que vivi com frequência foi falar em resoluções diferentes.

Os requisitos que um product manager passa em frases costumam ser abstratos demais. Uma frase como "Que o usuário consiga consultar o histórico de reservas com facilidade" não diz quantas telas existem nem de onde se vai para onde. Já o layout de um designer é concreto demais. Com as cores dos botões e os espaçamentos já definidos, fica difícil conversar sobre "Esse fluxo está certo?".

Em Shape Up, Ryan Singer, da Basecamp, propõe o [breadboarding](https://basecamp.com/shapeup/1.3-chapter-04) como forma de preencher esse espaço. O motivo é que desenhar wireframes ou layouts desde o começo prende você nos detalhes e impede de pensar de forma ampla. O nome vem da breadboard da eletrônica: um protótipo com todos os componentes e conexões, mas sem acabamento externo.

Numa breadboard se desenham só três coisas: as telas para onde o usuário pode ir (places), o que o usuário pode clicar ou preencher (affordances) e as linhas que mostram para onde cada ação leva o usuário (connection lines).

Gostei desse método porque o developer pode desenhar sozinho. Não é preciso pedir ao product manager que escreva mais detalhes nem esperar o layout do designer. Você pode desenhar na hora o fluxo do jeito que entendeu e devolver: "Entendi assim, está certo?".

É um jeito prático de fazer a parte do developer que Evans descreve. Um desenho pode substituir várias rodadas de confirmação por escrito.

Mas manter essa resolução é mais difícil do que parece. Enquanto desenha o fluxo, você acaba descendo para conversas como "Esse botão não ficaria melhor no canto inferior direito?". Eu mesmo fiz isso algumas vezes. Quando se desce assim, ninguém mais fala de "Esse fluxo está certo?", e se o fluxo mudar depois, toda a discussão sobre a posição do botão vai para o lixo.

Por isso, nesta etapa, procuro manter de propósito um desenho feio. Se for só caixas, setas e nomes, a outra pessoa não aponta detalhes e reage só ao fluxo. (Segurar a vontade de deixar bonito é mais difícil do que parece)

Assim como o código tem níveis de abstração, a conversa também tem. O lado do código eu tratei em [Abstração](/260201).

## Regras, exemplos e perguntas

Outra forma de alinhar a resolução é dar uma estrutura à própria discussão. Em 2015, Matt Wynne, que liderou o projeto Cucumber, apresentou o [Example Mapping](https://cucumber.io/blog/bdd/example-mapping-introduction/). Ele acha que muitos times têm dificuldade com discussões de requisitos porque, sem estrutura, elas se arrastam e ficam cansativas.

Comigo era assim. Quando uma reunião de requisitos se alonga, você tenta encurtar a próxima, e quando encurta, as coisas duvidosas ficam como estavam.

O Example Mapping divide a discussão com cartões de quatro cores.

- **Amarelo**: a funcionalidade que está sendo tratada agora
- **Azul**: uma regra ou critério de aceite dessa funcionalidade
- **Verde**: um exemplo concreto que ilustra uma regra
- **Vermelho**: uma pergunta cuja resposta ninguém sabe

**Acho que o cartão vermelho é o mais importante deles.** O cartão vermelho transforma "não sei" num resultado oficial da reunião. Assim, dizer que não sabe também fica registrado como algo que a reunião conseguiu.

Numa reunião sem cartões vermelhos, quando aparece um ponto duvidoso, há duas opções. Prender-se a ele agora e alongar a reunião, ou seguir em frente e interpretar sozinho depois. Como vimos antes, as pessoas geralmente escolhem a segunda.

Com os cartões, surge uma terceira opção: anotar e seguir em frente, mas sem deixar que suma.

Os cartões verdes fazem algo parecido. Se você escreve só a regra, todo mundo concorda, mas no momento em que tenta escrever um exemplo, as interpretações se dividem. É o "usando repetidamente, aparece" de Evans transformado em formato de reunião.

Se você pede três exemplos para cada regra, geralmente um deles faz surgir um "Ué? E nesse caso, como fica?". (Na minha experiência, uma reunião em que essa pergunta não aparece parecia que todos tinham entendido, mas na verdade cada um tinha entendido de um jeito)

## Um espaço para o que não se sabe

Mas tirar um cartão vermelho não é fácil. Aqui é preciso falar de segurança psicológica.

Num [artigo](https://web.mit.edu/curhan/www/docs/Articles/15341_Readings/Group_Performance/Edmondson%20Psychological%20safety.pdf) de 1999, Amy Edmondson definiu a segurança psicológica de time. É a crença compartilhada pelos membros de que, neste time, tudo bem dizer que não sabe, discordar ou admitir um erro. O artigo estudou times de uma empresa de manufatura e mostrou que, quanto mais forte essa crença, mais o time perguntava e aprendia junto, e que esse comportamento estava ligado ao desempenho do time.

O que achei mais útil no artigo é a frase logo depois da definição. Ela diz que essa crença costuma ser tácita, então nem as pessoas nem o time prestam atenção direta nela.

Daqui em diante é um palpite meu. O artigo só diz que a crença é tácita; não prescreve criar um formulário por causa disso. Mas já vi várias vezes que algo tácito não muda por declaração. Só dizer "No nosso time pode perguntar o que não sabe" raramente muda muita coisa.

Por isso acho que o cartão vermelho importa. Se você transforma o "não sei" num campo dentro de um formulário, preencher esse campo vira um procedimento, e não um ato de coragem.

Claro que, num time que não é seguro, o campo do cartão vermelho também vai ficar vazio. Não pretendo afirmar que essa ferramenta cria segurança. Mas, se existe o campo, o fato de ele estar vazio fica visível. Surge a chance de perguntar se está vazio porque não havia nada que alguém não soubesse ou porque era difícil falar.

![Formulário do Bounded Context Canvas dividido em propósito, classificação estratégica, linguagem ubíqua, premissas, métricas de verificação e questões em aberto](3.jpg)

A mesma ideia está em formulários de documentos reais. O [Bounded Context Canvas](https://github.com/ddd-crew/bounded-context-canvas), criado pela comunidade DDD, é um formulário para projetar e documentar uma área de um sistema, e tem campos separados para a linguagem compartilhada, para as premissas e para as perguntas que ainda não têm resposta.

Acho que esse é o jeito mais realista de lidar com problemas de comunicação. Ele não tenta mudar a atitude das pessoas; cria um espaço para o que é difícil de dizer. Uma boa estrutura não exige que as pessoas façam bem; torna fácil fazer bem.

## Para fechar

Quando a comunicação com outras áreas se desencontra, geralmente não é só um problema de atitude. Se uma organização tem contextos diferentes, a mesma palavra se dividir é o estado padrão, e mantê-la alinhada exige esforço. A linguagem compartilhada é o jeito de fazer esse esforço, e dentro dela a parte do developer é encontrar os pontos ambíguos e devolvê-los.

Mas devolver exige esforço, e as pessoas tentam reduzir esse esforço. Por isso, em vez de depender da força de vontade, decidi usar três coisas. Primeiro pergunto se a reunião ainda está em aberto, desenho o fluxo por alto e devolvo, e deixo dentro do formato da reunião um campo para anotar o que não se sabe.

Ainda não sou líder, e o que escrevi aqui também não foi testado nessa posição. Com outro tamanho de time ou outra cultura organizacional, algumas coisas não vão funcionar. Mesmo assim, acho que o jeito como vou lidar com a informação depois vai ser uma versão crescida do hábito com que lido com os requisitos agora. Por isso, ultimamente tento não ter tanta vergonha quanto antes de perguntar "O que isso quer dizer?" nas reuniões.

Se vier à cabeça uma palavra com a qual você concordou balançando a cabeça numa reunião recente, mas da qual na verdade não tinha certeza, recomendo usar essa palavra mais uma vez da próxima vez. Usando repetidamente, aparece.

:::ref
- [article] [Martin Fowler, Ubiquitous Language](https://martinfowler.com/bliki/UbiquitousLanguage.html)
- [docs] [Eric Evans, Domain-Driven Design Reference](https://www.domainlanguage.com/ddd/reference/)
- [docs] [Team Topologies, Key Concepts](https://teamtopologies.com/key-concepts)
- [docs] [Basecamp, Shape Up: Set Boundaries](https://basecamp.com/shapeup/1.2-chapter-03)
- [article] [Alberto Brandolini, EventStorming](https://www.eventstorming.com/book/)
- [article] [Stefan Hofer, Henning Schwentner, Domain Storytelling](https://domainstorytelling.org/)
- [article] [Gojko Adzic, Specification by Example](https://gojko.net/books/specification-by-example/)
:::
