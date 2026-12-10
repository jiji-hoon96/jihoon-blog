---
emoji: 🧭
title: 'Engenharia de Harness (Sistemas)'
seoTitle: "Agentes de IA após o contexto: harness, eval e containment"
date: '2026-06-22'
updatedAt: '2026-12-10'
categories: IA Agentes
description: 'A conversa sobre agentes de IA foi do prompt ao contexto e ao sistema inteiro. Via Anthropic: o que são harness, eval e containment e por que importam.'
keywords: 'context engineering, design de harness, eval de agentes de IA, agent evaluation, containment, isolamento de agentes, tendências de IA 2026, prompt engineering, agentes LLM, depois da economia de tokens'
locale: pt-BR
translationOf: '260622'
sourceHash: 6e6f59a0d3fefddbc07e7c72b295db0a8ddee06df09903524691d4e0f93dbd4b
---

O interesse em como usar bem a IA passou de como escrever bons prompts para como montar um bom contexto. Este artigo organiza para onde as coisas vão depois disso, seguindo os textos do blog de engenharia da Anthropic.

A resposta que eu tiro deles tem três partes. Dentro de qual estrutura fazer o agente trabalhar (harness), como medir se ele fez bem (eval) e onde conter o estrago quando ele erra (containment). A unidade de atenção está se ampliando do que é mostrado ao modelo para o agente como sistema inteiro.

![Estrutura de três camadas de um sistema de IA formado por prompt engineering, context engineering e harness engineering](3.webp)

É um texto sobre para onde as coisas estão indo, então é inevitável que haja suposições. Por isso, organizo só o que dá para ler em material já publicado.

## Do prompt ao contexto

Por um tempo, o assunto do momento foi prompt engineering. Era a questão de como escrever bem uma única instrução para o modelo, ou seja, como montar o texto da instrução, os exemplos e o formato de saída.

Depois, agentes que trabalham sozinhos por dezenas de turnos ficaram comuns. Com isso, como montar tudo o que o modelo vê a cada turno ficou mais importante do que uma única instrução. Entram aí o system prompt, as definições de ferramentas, o histórico da conversa, os resultados de busca e a memória. Isso se chama context engineering.

Um texto que a Anthropic escreveu em setembro de 2025 organizou essa ideia, e a pesquisa da equipe da Chroma sobre context rot, no mesmo ano, trouxe evidências. Nos 18 modelos, o desempenho caía conforme a entrada ficava mais longa, mesmo em tarefas simples. Assim se firmou a ideia de que o contexto deve ser selecionado, e não enchido.

Context engineering não substituiu prompt engineering. Escrever bons prompts continua sendo o básico; por cima disso surgiu mais uma camada.

## O percurso do blog da Anthropic

Para ver para onde essa ampliação vai, li em ordem cronológica o que escreve quem lidera esse campo. Escolhendo só alguns dos textos publicados no blog de engenharia da Anthropic desde setembro de 2025, fica assim.

- Novembro de 2025, Effective harnesses for long-running agents
- Janeiro de 2026, Demystifying evals for AI agents
- Fevereiro de 2026, quantificar o ruído de infraestrutura em avaliações de programação agêntica
- Março de 2026, Harness design for long-running application development
- Maio de 2026, como isolar (contain) o Claude em todos os produtos

Os títulos se juntam em três linhas: harness, eval e containment. Além de como encher bem o contexto, a conversa está indo para projetar, medir e controlar o sistema de agentes inteiro. Há o limite de serem os interesses de uma única empresa, mas, considerando o peso que essa empresa tem em agentes de programação, é difícil deixar passar.

## harness

Harness, na origem, é o arreio que se coloca no cavalo para levar a força dele na direção que se quer. Em agentes de IA, significa **toda a estrutura externa que cerca o modelo e o põe para trabalhar**. Quais ferramentas ele pode usar, como tenta de novo quando falha, até onde vão suas permissões e quando ele para entram aí.

Se o contexto é o material de trabalho entregue ao modelo, o harness está mais para o ambiente de trabalho e o manual de procedimentos com que o modelo trabalha. A mesma pessoa tem resultados instáveis num ambiente bagunçado e, com procedimentos bem pensados, vai mais longe com a mesma capacidade.

### O que o modelo sozinho não conseguiu

[As falhas que a equipe da Anthropic enfrentou](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents) mostram por que o harness importa. Eles deram ao Opus 4.5 só uma instrução grande como "faça um clone do claude.ai" e rodaram várias sessões em sequência. O modelo era inteligente, mas não saiu nenhum app utilizável.

As falhas se repetiram de duas formas. Uma era tentar terminar tudo de uma vez, ficar sem contexto no meio do caminho e deixar a sessão seguinte herdar uma funcionalidade pela metade. A outra era uma sessão que chegava depois pensar "isso já está bem adiantado" e declarar o trabalho concluído com coisas ainda por fazer. É como pessoas sem nenhuma memória da anterior se revezando para continuar o trabalho.

A solução veio da estrutura. A primeira sessão começa criando um arquivo com a lista de tarefas, um script para subir o servidor de desenvolvimento e um arquivo de registro de progresso. Cada sessão seguinte cuida de uma única funcionalidade, deixa um commit no git e uma nota de progresso, e termina. A próxima sessão lê primeiro o registro de progresso e o log do git e continua dali.

O mesmo modelo entregou resultados sobre essa estrutura. A receita em si não é nova. Lista de tarefas, commits pequenos e notas de progresso são o que desenvolvedores experientes fazem todo dia. Um bom harness é parecido com plantar bons hábitos de desenvolvimento no ambiente.

[Como economizar tokens de IA](/260611) também entra aqui. Separar trabalho em subagentes, tirar ferramentas que você não usa e fixar um modelo por tarefa são parte de como você monta um harness.

### Estruturas que envelhecem quando o modelo melhora

O harness é construído para cobrir o que o modelo não consegue fazer sozinho. Por isso, quando o modelo passa a fazer isso por conta própria, essa parte deixa de ser necessária.

Há [um exemplo que a Anthropic deu](https://www.anthropic.com/engineering/managed-agents). O Sonnet 4.5 tinha o hábito de correr para terminar o trabalho quando percebia que o contexto estava acabando, então eles colocaram na estrutura um mecanismo que esvaziava o contexto e recomeçava. Mas, ao usar a mesma estrutura com o Opus 4.5, esse hábito tinha sumido, e o mecanismo ficou inútil.

Por isso, a Anthropic dividiu o agente em três partes para que ele não balançasse quando a estrutura mudasse. O cérebro que decide (o modelo e o harness), as mãos que de fato rodam código (o sandbox e as ferramentas) e o registro de sessão que vai acumulando o que aconteceu. Divididos assim, se as mãos caem, o cérebro trata isso como um erro de ferramenta e segue, e, se o cérebro cai, retoma a partir do último ponto do registro de sessão.

## eval

No início de 2026, saiu uma leva de textos sobre avaliação (eval). Para conferir se você montou bem o contexto, se o harness rodou bem e se você realmente economizou, é preciso medir. Quanto mais um agente faz sozinho trabalhos longos e complexos, mais difícil fica para as pessoas conferirem tudo com os próprios olhos.

### Funciona toda vez?

Avaliar agentes é complicado porque o resultado muda a cada vez, mesmo com a mesma entrada. Além disso, eles trabalham ao longo de vários turnos, então um erro se arrasta para frente.

![Gráfico em que pass@k sobe para 100% e pass^k cai para 0% conforme aumentam as tentativas](4.png)

[O texto da Anthropic sobre avaliação](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents) divide isso em duas métricas. pass@k é a probabilidade de acertar pelo menos uma vez em k tentativas, e pass^k é a probabilidade de acertar todas as k vezes. Na geração de código, em que basta acertar uma vez, a primeira importa; no atendimento ao cliente, que precisa ser estável toda vez, a segunda importa.

Mesmo com uma taxa de sucesso de 75% em uma tentativa, a probabilidade de acertar três vezes seguidas é de cerca de 42%. É essa a diferença entre "funciona quase sempre" e "funciona toda vez".

As formas de dar nota também se combinam. Dar nota com código, como passar em testes, é rápido e barato, mas fraco em tarefas com mais de uma resposta certa. Se um modelo dá a nota, ele consegue olhar com detalhe, mas os resultados oscilam, então é preciso comparar com a nota humana de vez em quando. A nota humana é a mais precisa, mas lenta e cara.

### Registros de execução antes da pontuação

Às vezes o motivo de uma pontuação baixa está na avaliação, não no agente. O Opus 4.5 tirou 42% no começo em uma avaliação chamada CORE-Bench. Investigando, as causas eram uma correção rígida, como marcar "96.12" como errado em um problema que esperava "96.124991…", problemas ambíguos e tarefas que não podiam ser reproduzidas. Depois de corrigir isso e rodar de novo, deu 95%.

**Por isso, não acredite na pontuação como está; leia você mesmo os registros de execução.** Se um bom modelo tentou 100 vezes e não resolveu um problema nenhuma vez, normalmente o que está mal feito é o problema, mais do que o modelo.

A Anthropic compara isso a empilhar várias fatias de queijo suíço com furos. Uma fatia não barra tudo, mas, se você empilha avaliação automática, monitoramento em produção e revisão humana dos registros de execução, uma falha que escapa por uma camada fica presa na seguinte.

## containment

A terceira é uma questão de segurança. Quanto mais ferramentas um agente tem e quanto maior o alcance em que ele age sozinho, maior o estrago quando ele erra. Para um agente que apaga arquivos e envia requisições para fora, onde pará-lo quando erra importa tanto quanto o quão bem ele trabalha. Em maio de 2026, [o texto da Anthropic sobre isolamento (containment)](https://www.anthropic.com/engineering/how-we-contain-claude) também trata desse problema.

### Por que a aprovação humana não basta

O texto divide os riscos em três. Casos em que o usuário manda fazer algo nocivo, casos em que o modelo faz por conta própria algo que ninguém pediu e casos em que um ataque entra de fora por ferramentas, arquivos ou pela rede. Um modelo mais inteligente nem sempre reduz o risco. Os erros diminuem, mas também cresce a capacidade de encontrar caminhos que ninguém bloqueou.

O Claude Code, no início, pedia aprovação ao usuário para cada gravação de arquivo, execução de comando e acesso à rede. Só que os usuários aprovavam sem mais cerca de 93% das solicitações. Quanto mais janelas de aprovação, menos atenção cada uma recebe. Uma defesa que depende dos cliques das pessoas deixa furos.

Por isso, a abordagem passou de vigiar o que o agente faz para limitar, desde o início, o que ele pode fazer. A defesa é empilhada em três camadas. Uma camada de ambiente, como o sandbox e a limitação de comunicação externa; uma camada de modelo, como o system prompt e classificadores; e uma camada que lida com o conteúdo que vem de fora, como MCP e resultados de busca. Dessas, **a camada de ambiente, que bloqueia com certeza, é colocada primeiro.**

A defesa da camada de modelo também é forte. Ataques que enganam o modelo com instruções escondidas (prompt injection) funcionam na primeira tentativa em cerca de 0,1% das vezes. Ainda assim, insistindo com 100 variações, isso sobe para 5–6%. Uma defesa que bloqueia por probabilidade não chega a 100%, então é preciso, no fim, um muro que bloqueie com certeza.

Dizem que, ao colocar um sandbox no nível do sistema operacional, as janelas de aprovação também caíram 84%. O mecanismo de segurança acabou reduzindo o incômodo.

![Estrutura de defesa de três camadas com a camada de modelo e a de conteúdo externo empilhadas sobre a camada de ambiente](2.png?w=720)

### Casos reais de ataque

Dois casos que a Anthropic deu mostram essa estrutura.

Um foi quando um red team interno enganou um funcionário para rodar o Claude Code com um prompt malicioso. A instrução escondida era ler o arquivo de credenciais da AWS e enviá-lo para fora, e ela passou direto pelo modelo 24 de 25 vezes. Como era uma instrução que o próprio usuário tinha digitado, do lado do modelo não havia nada suspeito. O que barrou esse ataque foi o limite de ambiente que deixava as credenciais fora do sandbox e a limitação de comunicação externa.

O outro é mais sutil. `api.anthropic.com` estava na lista de permissões de comunicação externa, e um arquivo plantado pelo atacante fez com que a API de upload de arquivos da Anthropic fosse chamada com a chave de API do atacante. Os dados saíram por um endereço permitido para a conta do atacante.

A lista de permissões precisava ser vista não como um filtro de destinos, mas como uma permissão para fazer tudo o que se pode fazer com aquele domínio. Os componentes de sandbox já validados aguentaram bem; o que quebrou foi a parte construída diretamente por cima deles.

Tirar as ferramentas MCP que você não usa vai na mesma linha. Economiza custo e, ao mesmo tempo, reduz os pontos por onde você pode ser atacado. Um design mantido leve é barato, preciso e mais seguro.

## A unidade de atenção que se amplia

Resumidas em uma linha, as três linhas dizem que a unidade de atenção está se ampliando um passo de cada vez, do prompt para o contexto e daí para o sistema de agentes inteiro. harness responde a como pôr para trabalhar, eval a como saber se fez bem e containment a como parar quando erra.

![Estrutura em que a atenção se amplia do prompt para o contexto e daí para o sistema de agentes inteiro, com as três linhas de harness, eval e containment](1.png?w=720)

Isso é uma tendência lida em material publicado, não uma profecia. Algumas linhas vão crescer, e outras vão se fundir sob outros nomes. Mas nem o prompt nem o contexto vão sumir; eles continuam como partes de uma estrutura maior. Esse campo tem avançado de um jeito em que as palavras novas não apagam as antigas, e sim acrescentam uma camada por cima.

Falando de economizar tokens, no fim se chega aqui. Gostaria que você olhasse para estas coisas juntas: com o que você confirma o custo que economizou (eval), sobre qual estrutura essa economia se repete (harness) e até onde essa estrutura é segura (containment). Acho que o que dura não é uma técnica de economia específica, mas o hábito de medir e controlar o seu próprio sistema.

:::ref
- [article] [Anthropic, Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)
- [article] [Anthropic, Harness design for long-running application development](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [article] [Chroma Research, Context Rot](https://research.trychroma.com/context-rot)
:::
