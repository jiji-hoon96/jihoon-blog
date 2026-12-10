---
emoji: 🤖
title: 'Engenheiro frontend na era da IA'
seoTitle: 'Frontend na era da IA: especificar, verificar e decidir'
date: '2026-03-02'
updatedAt: '2026-12-10'
categories: frontend carreira IA
description: 'Se a IA escreve o código, o que um engenheiro frontend deve aprender? O código sai mais rápido, mas decidir segue humano: três trilhas e habilidades.'
keywords: 'frontend na era da IA, desenvolvedores na era da IA, vibe coding, agentic engineering, ferramentas de programação com IA, Product Engineer, plano de carreira frontend'
locale: pt-BR
translationOf: '260302'
sourceHash: 83b0e4e0ad5d8b87c4fbef0d44a84278d93145d786bbf65e413a9e95f1187863
---

Agora que a IA escreve código por nós, o que um engenheiro frontend deveria acumular a mais? Minha resposta é esta. O que a IA acelerou foi a velocidade de produzir código; decidir o que construir e julgar se o que foi construído está certo continua sendo trabalho de gente. Por isso tento passar mais tempo escrevendo especificações, verificando o código que a IA escreve e entendendo o sistema como um todo.

Um dos textos que mais me marcaram no início da carreira foi [“Plano de carreira para engenheiros frontend: três trilhas de especialização para profissionais juniores”, de Hwidong Bae](https://kr.linkedin.com/posts/hwidongbae_%ED%94%84%EB%A1%A0%ED%8A%B8%EC%97%94%EB%93%9C-%EC%97%94%EC%A7%80%EB%8B%88%EC%96%B4-%EC%BB%A4%EB%A6%AC%EC%96%B4-%EB%A1%9C%EB%93%9C%EB%A7%B5-%EC%A3%BC%EB%8B%88%EC%96%B4%EB%A5%BC-%EC%9C%84%ED%95%9C-3%EA%B0%80%EC%A7%80-%EC%A0%84%EB%AC%B8%EC%84%B1-%ED%8A%B8%EB%9E%99-activity-7013888624140189696-XiIz). Ele divide a carreira de um engenheiro frontend em três trilhas: especialização em web, especialização em produto e especialização em operações. Na época, minha maior preocupação era quais habilidades desenvolver em cada trilha. Mas em menos de dois anos, a própria preocupação mudou.

Ultimamente, conversando com outros engenheiros, ouço coisas assim:

- "A empresa adotou IA e, se você joga um layout pra ela, ela faz quase tudo. É prático, mas..."
- "O mercado de contratação está gelado."
- "Dá medo fazer merge direto do código que a IA escreve, mas revisar tudo linha por linha acaba com a eficiência, então fico na dúvida."

Eu também estou passando por isso. Há só um ou dois anos, a IA era no máximo uma boa ferramenta de apoio; hoje não consigo imaginar desenvolver sem ela (até escrevendo este post estou pedindo para o Claude pesquisar). Este post é uma espécie de continuação do texto do Hwidong Bae: minha visão sobre o que mudou desde então e que habilidades acrescentar por cima.

É uma área que muda tão rápido que parte disto pode já estar desatualizada quando o post sair. Se tiver contrapontos ou algo para discutir, me conte nos comentários quando quiser.

## Depois do vibe coding

Em fevereiro de 2025, o cofundador da OpenAI [Andrej Karpathy](https://x.com/karpathy/status/1886192184808149383) publicou esta frase no Twitter.

::::quote
:::translation
Existe um novo tipo de programação que chamo de “vibe coding”: você se entrega completamente à vibe, abraça o crescimento exponencial e esquece até que o código existe.
:::

:::original
There's a new kind of coding I call 'vibe coding', where you fully give in to the vibes, embrace exponentials, and forget that the code even exists.
:::
::::

Vibe coding é programar entregando o teclado para a IA e só descrevendo em palavras o que você quer. Em menos de um ano, o termo virou vocabulário comum entre desenvolvedores de língua inglesa.

Um ano depois, em fevereiro de 2026, Karpathy sugeriu [trocar o termo por agentic engineering](https://thenewstack.io/vibe-coding-is-passe/). Se vibe coding é dizer o que você quer e aceitar o resultado, agentic engineering é a pessoa primeiro projetar o sistema e definir as restrições, e depois usar a IA para executar rápido uma implementação que ela já organizou na cabeça.

Se há um ano o básico era "ela faz tudo o que você pedir", hoje a capacidade de projetar o que pedir à IA e como virou uma habilidade do engenheiro. [Addy Osmani](https://addyosmani.com/), do Google, diz o mesmo no livro [Beyond Vibe Coding](https://www.amazon.com/Beyond-Vibe-Coding-AI-Era-Developer/dp/B0F6S5425Y): você é o desenvolvedor sênior, e a IA está aí para acelerar o seu julgamento.

As ferramentas também estão indo nessa direção. O v0, da Vercel, começou como uma ferramenta para criar protótipos a partir de um projeto vazio, mas agora permite trazer um repositório existente do GitHub e faz respeitar o design system. A Vercel chama isso de ["90% problem"](https://venturebeat.com/infrastructure/vercel-rebuilt-v0-to-tackle-the-90-problem-connecting-ai-generated-code-to): 90% do desenvolvimento real acontece dentro de código e infraestrutura que já existem.

## A ilusão de estar mais rápido

Olhando só até aqui, parece que agora basta dar ordens. Mas os dados contam uma história um pouco diferente.

Na [pesquisa do Stack Overflow de 2025](https://survey.stackoverflow.co/2025/ai), a maioria dos desenvolvedores disse que usa ou pretende usar ferramentas de IA. Só que a fatia que vê essas ferramentas com bons olhos caiu, e quanto mais sênior (10 anos ou mais de experiência), menos se confiava no que a IA produz. Todo mundo usa, mas confia cada vez menos.

O experimento do [METR](https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/), um instituto de pesquisa sem fins lucrativos, é ainda mais claro. Ele deu tarefas reais a desenvolvedores open source experientes e dividiu aleatoriamente as tarefas com IA e sem IA. Os desenvolvedores esperavam ficar mais rápidos com IA e, depois de terminar, também sentiram que tinham ficado mais rápidos. Mas na verdade ficaram **19% mais lentos.** Eles descartaram mais da metade do código que a IA gerou, revisar até o código descartado tomou tempo, e corrigir o código aceito também.

A qualidade do código também não é perfeita. Quando a [Veracode](https://www.veracode.com/blog/genai-code-security-report/) fez mais de 100 modelos de IA escreverem código, quase metade do código gerado tinha vulnerabilidades de segurança bem conhecidas. Em especial, a taxa de falha em impedir XSS (um ataque que injeta scripts na entrada do usuário) foi de 86%.

No frontend, esse número pesa. Ele mostra o que acontece se você fizer merge de um form input que a IA escreveu do jeito que está. (Quem já fez auditoria de segurança de frontend acha estranho e preocupante até escrever `dangerouslySetInnerHTML` por conta própria, então um que a IA enfiou de fininho parece ainda mais assustador.)

## O que a IA substituiu e o que não

O que a IA substituiu foi a digitação que os desenvolvedores faziam por conta própria. Há menos boilerplate e código repetitivo para escrever, e com só um layout sai em minutos uma tela que segue as convenções. O tempo procurando sintaxe e APIs também caiu muito.

Já o julgamento ela ainda não substituiu. Para ser exato, ainda não faz isso tão bem quanto esperávamos. Cada pessoa tem uma habilidade diferente para usar IA, mas aqui falo da experiência média.

- **Transformar requisitos em especificação**: organizar requisitos de negócio vagos em casos de borda e estados
- **Entender o impacto no sistema**: avaliar como este componente afeta o tamanho do bundle ou a responsividade da página
- **Avaliação de segurança e risco**: encontrar brechas como o XSS que vimos antes
- **Consistência com o design system**: verificar se um componente novo combina com os tokens existentes, as regras de acessibilidade e os padrões de interação
- **Contexto de cliente e mercado**: saber por que esta funcionalidade é necessária e em que fluxo de usuário ela deve entrar

[O texto de yceffort](https://yceffort.kr/2026/02/frontend-engineering-in-ai-era) acrescenta mais um: os sistemas ficam cada vez mais complexos, mas o quanto o time entende esses sistemas não acompanha. O texto chama isso de dívida cognitiva (Cognitive Debt). Quanto mais rápido o código cresce com IA, mais rápido essa distância aumenta, e diminuí-la é trabalho de gente.

Os desenvolvedores não vão sumir. O que muda é o formato do trabalho que eles faziam. O gargalo passou da velocidade de construir para a velocidade de decidir.

## A escada do aprendiz

O texto da Toss [“Os desenvolvedores serão substituídos pela IA?”](https://toss.tech/article/will-ai-replace-developers) traz uma questão mais pesada. Em vez de substituir pessoas por inteiro, a IA está eliminando a escada do aprendiz (apprenticeship ladder), em que os juniores crescem começando pelas tarefas fáceis. Aí, daqui a 10 ou 20 anos, quando os seniores de hoje se aposentarem, vai faltar gente para projetar sistemas complexos. (Acho um texto muito bem escrito para uma época cheia de dúvidas.)

Se a "primeira versão que funciona" que a IA entrega é 70%, os 30% que faltam até "uma versão que dá para colocar na frente de usuários reais" ficam por conta das pessoas. A capacidade de preencher esses 30% vem do tempo em que você suja as mãos escrevendo boilerplate e componentes simples por conta própria. Se esse tempo some, somem também as pessoas capazes de preencher os 30%.

[Evan Moon](https://evan-moon.github.io/2026/04/18/developers-who-stopped-growing-in-ai-era/) aponta um problema parecido no nível individual. Quando a IA escreve o código por você, sobra muito menos para o cérebro fazer, e esse esforço era justamente a matéria-prima do aprendizado. Quanto mais confortável, menos você cresce.

Das cinco capacidades do engenheiro excepcional que Hwidong Bae listou (escrever bom código, maximizar o valor atual, decidir com base em dados, apoiar as decisões dos colegas e aprender continuamente), a mais abalada hoje é a última, o aprendizado contínuo. Não é que não haja mais o que aprender; o que mudou foi o que aprender. Antes aprendíamos a usar ferramentas; agora precisamos aprender como o sistema inteiro funciona.

## Mudanças nas três trilhas

Então as três trilhas do texto do Hwidong Bae perderam o sentido? Eu acho que as trilhas continuam válidas e que cada uma mudou um degrau.

### Trilha de especialização em web

No texto original, a trilha de especialização em web era agrupada como Software Engineer. São pessoas que se aprofundam em como o navegador e HTML, CSS e JS funcionam, e a arma delas era escrever código com mais precisão do que qualquer um.

A IA alcançou a velocidade de escrever código. Mas a capacidade de avaliar com precisão o código que a IA escreve passou a ser dessas pessoas. Olhando o mesmo resultado, a leitura é bem diferente:

- **Uma pessoa leiga usando IA**: Ficou implementado do jeito que eu queria e funciona bem.
- **Um desenvolvedor usando IA**: Funciona, mas essa dependência pode dar problema, e corrigir esse padrão deste jeito fica mais de acordo com as convenções. Vamos rever as partes relacionadas também.

Quem encontra brechas como aqueles 86% de XSS são justamente essas pessoas. Por isso esta trilha está indo para um papel sênior responsável pela qualidade do que a IA produz.

Também surgiu trabalho novo: construir interfaces para serviços de IA, como uma UI de chat que mostra respostas de LLM em streaming, um botão para parar no meio e telas que renderizam markdown e blocos de código aos poucos. Integrar assistentes com ferramentas como [Vercel AI SDK](https://sdk.vercel.ai/) ou [MCP](https://modelcontextprotocol.io/) também entra aqui. Agora é preciso gente que conheça a web a fundo e também entenda como os LLMs se comportam.

### Trilha de especialização em produto

A trilha de especialização em produto foi a que mais se beneficiou da IA. Para quem conhece bem o mercado e os clientes e conversa muito com gente de fora, a IA virou uma arma poderosa.

O nome da trilha também se firmou. O texto original já a chamava de Product Engineer, mas na época o termo era estranho para mim. Hoje chegou ao ponto de a [Vercel trocar todos os Fullstack Engineer das vagas por Product Engineer](https://leerob.com/product-engineers). Lee Robinson, da Vercel, aponta como qualidades de um Product Engineer a iteração rápida, conversar diretamente com os clientes e o pragmatismo de descartar tecnologia que não ajuda os objetivos do produto.

Mas é fácil ver esta trilha só como "gente que constrói rápido", e esse risco cresceu depois da IA, porque hoje qualquer um consegue adicionar funcionalidades rápido com IA. O diferencial de um Product Engineer está em definir com precisão o problema do cliente e verificá-lo rápido com a menor solução possível.

Na mesma linha, Design Engineer está virando um cargo oficial. A Vercel está [contratando design engineers como trilha oficial](https://cjroth.com/blog/2026-02-18-building-an-elite-engineering-culture). Como a IA desenha telas rápido, ficaram mais valiosas as pessoas que decidem o que desenhar e verificam se o resultado combina com o design system.

### Trilha de especialização em operações

A trilha de especialização em operações é a que mais está mudando. O texto original a agrupava como Full-Stack Engineer e a descrevia como pessoas interessadas em estrutura de projeto, testes e deploy, que lidam por conta própria com APIs e infraestrutura simples e preenchem as lacunas da organização. Em cima disso entrou um trabalho novo: operar os próprios agentes de IA.

Addy Osmani apontou como uma das [tendências de 2026](https://beyond.addy.ie/2026-trends/) projetar e operar sistemas que fazem vários agentes de IA trabalharem juntos. Do meu ponto de vista, isto é o que os engenheiros desta trilha precisam passar a dominar:

- **MCP**: um padrão para conectar a IA a ferramentas externas
- **Governança de IA**: gerenciar quem pode usar IA com quais informações e garantir que segredos não vazem
- **Avaliação de agentes**: pipelines que dão nota automaticamente ao que os agentes produzem
- **Portões de IA**: mecanismos que verificam automaticamente segurança e qualidade antes do merge de um PR

Os caminhos sênior que o texto original listava para esta trilha (time de plataforma, tech lead, TPM, CTO) continuam válidos. Dá para pensar que a eles se somaram cargos como líder de infraestrutura de desenvolvimento com IA ou engenheiro de produtividade de desenvolvedores.

## Habilidades que ficaram mais importantes

Há também habilidades que ficaram mais importantes para todo mundo, seja qual for a trilha. Eu queria pensar em cinco anos à frente, mas no ritmo de hoje até um ano parece longo, então estreitei o horizonte para mais ou menos o ano que vem.

### Especificação

Quando se trabalha com IA, programar começa pela especificação. A capacidade de escrever com precisão o que você vai pedir à IA ficou mais importante que o código.

A especificação não precisa ser um documento grandioso. Bastam testes que descrevam o comportamento esperado, stories do Storybook que organizem os cenários de um componente e tipos que definam o formato dos dados. É deixar prontos de antemão os critérios para verificar automaticamente o que a IA produz. Programar com IA sem isso faz os problemas se acumularem.

### Verificação

A IA produz com toda a confiança código que parece plausível, mas está errado. Por isso a capacidade de revisar rápido e com precisão o código que a IA escreve é central. Isso significa ver se o tratamento de entrada e os tokens CSRF não foram esquecidos, se dá para usar pelo teclado e se não há problemas de custo de renderização ou de tamanho do bundle.

Subir num PR o código que a IA despejou sem revisar é negligência do engenheiro. Quem aperta o botão de merge ainda é uma pessoa, e essa responsabilidade não pode ser passada para a IA. Os seniores confiarem menos na IA provavelmente é porque têm olho para pegar esses detalhes.

### Entendimento do sistema

A IA lida bem com um arquivo por vez, e também é muito boa em entender o fluxo e as relações do código. Mas a IA tende a parar em corrigir rápido os sintomas, enquanto desenvolvedores competentes buscam a causa raiz. Na mesma medida em que o código passou a mudar mais rápido, o entendimento do time sobre o sistema precisa ser elevado de propósito. Reservar momentos para revisar a arquitetura juntos é um caminho.

### Saber lidar com IA

Lidar com IA também virou uma habilidade a ser aprendida à parte. Além de escrever bons prompts, é preciso saber quebrar o trabalho em unidades pequenas, escolher que modelo usar em cada tarefa e como reverter quando um agente falha.

### Context engineering

Context engineering é projetar que informação mostrar à IA, em que formato e em que quantidade. A partir de meados de 2025, [Karpathy e o CEO da Shopify, Tobi Lütke, começaram a usar o termo](https://www.faros.ai/blog/context-engineering-for-developers).

Na prática, é isto: escrever as convenções do projeto, os princípios de arquitetura e o que não fazer num arquivo como o CLAUDE.md, mostrar só os arquivos relevantes em vez de todos, e separar planejamento, implementação e verificação em sessões diferentes para que não se misturem.

[O texto da Anthropic](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents) chama isso de a nova engenharia de prompts. Quer dizer que montar um ambiente em que a IA sempre receba boas informações ficou mais importante do que escrever um bom prompt de uma vez.

## Como eu estudo

O aprendizado contínuo ainda importa, mas onde colocamos o tempo precisa mudar.

Há estudo em que eu gastava muito tempo e que agora posso reduzir. Ao contrário, há estudo que eu vinha adiando por ser difícil ou demorado.

Escrever especificações de testes, ferramentas de medição de desempenho como o [Lighthouse](https://developer.chrome.com/docs/lighthouse), acessibilidade ([WCAG](https://www.w3.org/WAI/standards-guidelines/wcag/)) e segurança ([OWASP Top 10](https://owasp.org/www-project-top-ten/)) são assim. Também há coisas a aprender do zero, como Vercel AI SDK, MCP e UI em streaming. **O importante é saber de que habilidades você precisa e dividir o tempo de acordo.**

Também cuido conscientemente do tamanho dos PRs. A IA cospe centenas de linhas por minuto, então, se você não controla o tamanho dos PRs e o ritmo de merge, o code review desmorona. Segundo a [análise da Qodo](https://www.qodo.ai/blog/5-ai-code-review-pattern-predictions-in-2026/), depois da adoção de IA, o tamanho dos PRs aumentou 18%, os incidentes por PR 24% e a taxa de falha de mudanças 30%. Se você escreve muito e faz merge de uma vez, fica difícil acompanhar o fluxo e refletir a intenção. Por isso divido o trabalho em unidades pequenas.

Uma ou duas horas por dia, escrevo código sem IA. Desenho a arquitetura à mão ou leio linha por linha, por conta própria, um código que não conheço. (Eu também escrevo código sem IA todo dia naquela hora sonolenta depois do almoço. É um tempo para não me afastar da familiaridade de antes.)

Não é só para não esquecer o jeito antigo. Durante o tempo em que a IA faz o trabalho por mim, minha profundidade não cresce. O olho para verificar e a capacidade de entender sistemas só vêm do tempo que você passou se batendo com as coisas por conta própria.

## A conclusão do texto original

Escrevi bastante, mas a imagem do engenheiro frontend que sobrevive na era da IA não é muito diferente da conclusão do texto original. As três coisas que ele apontava num bom sênior eram:

- Esforça-se para ser fiel aos fundamentos.
- Mesmo sem ser um líder formal, exerce influência com um comportamento exemplar.
- Não se contenta em terminar o trabalho recebido; olha o contexto ao redor e gera grande impacto.

Trazendo para hoje, fica assim:

- É fiel aos fundamentos que vão além do código que a IA faz (web, sistemas, domínio).
- Define a direção por conta própria em vez de deixá-la para a IA.
- Não usa a IA só como ferramenta de produtividade pessoal, mas para destravar os pontos em que o time e o sistema estão travados.

O agentic engineering de que Karpathy fala é a mesma história. Quem projeta o sistema e define as restrições é a pessoa, e a IA acelera a implementação. Mesmo que as ferramentas mudem, o volante está nas mãos humanas.

Tem quem faça merge de uma tela que a IA fez em uma hora dizendo "funciona, então tá pronto", e tem quem passe mais 30 minutos verificando se essa tela atende acessibilidade, segurança, desempenho e o sistema. Daqui a um ano, quem vai ser reconhecido como sênior é o segundo. Entre os 70% que funcionam e os 30% que realmente dá para usar, sobrevive quem está do lado dos 30%.

Espero que você também encontre sua própria resposta para a pergunta "o que mais eu preciso estudar agora?". Ninguém sabe a resposta certa, mas de uma coisa eu tenho bastante certeza: quanto mais a IA escreve o código, mais sobrevive quem enxerga além do código. Quero voltar a escrever daqui a um ano sobre como esse cenário mudou. (Se daqui a um ano este post parecer óbvio ou ultrapassado demais, talvez seja sinal de que reagimos bem.)
