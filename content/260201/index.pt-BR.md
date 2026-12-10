---
emoji: 🧩
title: "Abstração"
seoTitle: "Abstração no frontend: princípios de bom design"
date: "2026-02-01"
updatedAt: "2026-12-10"
categories: frontend design abstração
description: "Abstrair é reduzir o contexto que quem lê o código precisa conhecer. Níveis de abstração, nomes claros, componentes montados por peças e quando separar."
keywords: "abstração no frontend, abstração de componentes React, abstração no Clean Code, nível de abstração, Level of Abstraction, como escrever um bom código, nomes que revelam intenção, Composed Method, lei das abstrações com vazamento, design de componentes, design de hooks customizados, arquitetura frontend, Kent Beck, Robert C. Martin"
locale: pt-BR
translationOf: '260201'
sourceHash: 3e94e6d197909e73c10664e002f6ca04e38805fcf423454921870a0db57c5558
---

Este post explica o que é abstração em programação e como reconhecer uma boa. Minha conclusão é esta. Abstrair é reduzir o contexto que quem lê o código precisa conhecer. Se você separou algo e o contexto não diminuiu, ainda não é hora de separar.

Trabalhando com frontend, eu me perguntei incontáveis vezes "até onde devo separar esta lógica?" e "em que unidades devo dividir este componente?". No começo eu achava que abstrair era tirar as partes em comum. Transformava código repetido em funções e juntava componentes parecidos num só. Mas depois de ver algumas vezes esse código virar, com o tempo, um monstro em que ninguém conseguia mexer, comecei a repensar a abstração.

## Abstrato e abstração

As duas palavras parecem iguais, mas uma é um estado e a outra é uma ação.

O abstrato (Abstract) é o estado em que os detalhes concretos saíram e só sobrou o essencial. Em TypeScript, uma classe ou um método marcado com `abstract` é assim. A implementação ainda não foi preenchida; só a forma está definida.

A abstração (Abstraction) é o processo de deixar só o essencial de algo complexo e tirar o resto. É o que você faz ao projetar código. Esconde a implementação complexa e deixa só a interface de que quem usa precisa.

No dia a dia, "abstrato" muitas vezes quer dizer "vago". A abstração em programação é o contrário. É manter a informação de que aquele contexto precisa e esquecer a que não precisa, para definir com precisão o que acontece em cada nível.

## Por que precisamos de abstração

Precisamos de abstração para construir coisas mais complexas. Quando há elementos demais para lidar, uma pessoa não consegue lembrar de todos nem lidar com todos. Então juntamos os elementos num único conceito simples.

O React é um exemplo. Para desenhar um componente, dentro do React se cria um Virtual DOM, compara-se com o resultado anterior e altera-se o DOM real. Mas quem escreve como abaixo consegue montar uma tela sem conhecer esse processo.

```tsx
<UserProfile name="jihoon" />
```

Com bundlers é igual. Antes mexer na configuração do Webpack na mão era rotina, mas hoje o Next.js ou o Vite escondem essa configuração. O tempo que sobra pode ir para a lógica de negócio e a experiência do usuário. Por isso acho que abstração é um conceito especialmente importante para quem trabalha com frontend.

Esconder o que é complexo para que cada um se concentre só na sua área; é isso que permite construir software grande sem que uma pessoa sozinha entenda tudo. Então, quanto mais abstração, melhor? Vamos ver primeiro o que a abstração deve buscar.

## Reduzir o contexto

Muitos desenvolvedores entendem abstração como "tirar as partes em comum". Não está errado, mas isso é só uma forma de abstrair.

**Para mim, o propósito da abstração é reduzir na medida certa o contexto que quem lê o código precisa conhecer.** Vamos ver um exemplo.

```typescript
interface Order {
  id: string;
  status: "pending" | "completed";
  amount: number;
}

let total = 0;

const orders: Order[] = [
  { id: "a", status: "pending", amount: 10000 },
  { id: "b", status: "completed", amount: 5000 },
  { id: "c", status: "completed", amount: 8000 },
];

for (let i = 0; i < orders.length; i++) {
  if (orders[i].status === "completed") {
    total += orders[i].amount;
  }
}
```

O que este código quer fazer cabe numa frase: "somar os pedidos concluídos". Mesmo assim, quem lê precisa guardar na cabeça ao mesmo tempo o início e o fim do laço, o elemento pego pelo índice, o desvio condicional e o jeito como uma variável externa vai acumulando.

```typescript
const total = orders
  .filter((order) => order.status === "completed")
  .reduce((sum, order) => sum + order.amount, 0);
```

Com `filter` e `reduce`, basta acompanhar duas coisas: "escolher só os pedidos concluídos" e "somar os valores". O índice e a variável acumuladora somem do código.

Dá para ir um passo além.

```typescript
const total = sumCompletedOrders(orders);
```

Agora quem lê nem precisa saber que um array está sendo percorrido. Como se calcula fica escondido, e só sobra o que se calcula.

O código React que você escreve no dia a dia também é uma pilha de camadas desse tipo de abstração.

```tsx
import { css } from "@emotion/css";
import { format } from "date-fns";

const TodayHeader = () => {
  const now = new Date(); // Date 객체 생성이라는 복잡한 과정을 추상화
  const formatted = format(now, "yyyy-MM-dd"); // 날짜 포맷팅 로직을 추상화

  return (
    <h1
      className={css`
        font-size: 1.8rem;
      `}
    >
      {/* CSS-in-JS 처리 과정을 추상화 */}
      Today is {formatted}
    </h1> // React.createElement를 추상화
  );
};

// 그리고 위 모든 것을 다시 추상화
<TodayHeader />;
```

Se o código interno de `emotion`, `date-fns` e `react` estivesse todo aberto neste arquivo, seria difícil distinguir o que é lógica de negócio e o que é biblioteca. Como cada biblioteca esconde o próprio contexto, quem lê este componente só precisa ver "mostrar a data de hoje".

## Níveis de abstração

Código com nível de abstração (Level of Abstraction) baixo fica perto dos passos que o computador executa. Faz parsing de strings direto, percorre arrays pelo índice e altera o DOM direto. Como ele funciona fica à vista.

```tsx
// 추상화 수준이 낮은 코드
const response = await fetch('/api/users');
const users = await response.json();
const filteredUsers = users.filter(user => user.status === 'active');

filteredUsers.forEach(user => {
  const element = document.getElementById(`user-${user.id}`);
  if (element) element.style.display = 'block';
});
```

Código com nível de abstração alto é escrito na língua do negócio. Coisas como `processPayment(order)` e `sendNotification(user, message)`. O que ele faz fica visível, e como faz fica escondido.

Em Clean Code, Robert C. Martin resumiu isso no princípio de "um nível de abstração por função". Quando níveis alto e baixo se misturam numa função, quem lê precisa decidir a cada linha se aquilo é o fluxo principal ou um detalhe de implementação. A função abaixo é assim.

```typescript
// 추상화 수준이 뒤섞인 함수
async function registerUser(name: string, email: string, password: string) {
  // ✅ 높은 수준: 비즈니스 규칙 검증
  validateUserInput({ name, email, password });
  await ensureEmailNotDuplicated(email);

  // ❌ 낮은 수준: 비밀번호 해싱 직접 구현
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashedPassword = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  // ✅ 높은 수준: 사용자 저장
  const user = await userRepository.save({ name, email, password: hashedPassword });

  // ❌ 낮은 수준: 이메일 전송 직접 구현
  const verifyToken = crypto.randomBytes(32).toString("hex");
  await db.execute(
    "INSERT INTO email_tokens (user_id, token, expires_at) VALUES (?, ?, ?)",
    [user.id, verifyToken, new Date(Date.now() + 86_400_000)]
  );
  await transporter.sendMail({
    from: "noreply@example.com",
    to: user.email,
    subject: "Welcome! Please verify your email",
    html: `<a href="/verify?token=${verifyToken}">Verify your account</a>`,
  });

  // ✅ 높은 수준: 환영 이메일 발송
  await sendWelcomeEmail(user);
}
```

Você vai seguindo o fluxo de cadastro de usuário e de repente desce para buffers de hash, SQL e templates de e-mail, depois sobe de volta para `sendWelcomeEmail`. O quanto o nível sobe e desce, a cabeça de quem lê sobe e desce junto.

Reescrita com níveis consistentes, ela fica assim.

```typescript
// 추상화 수준이 일관된 함수
async function registerUser(name: string, email: string, password: string) {
  validateUserInput({ name, email, password });
  await ensureEmailNotDuplicated(email);

  const hashedPassword = await hashPassword(password);
  const user = await userRepository.save({ name, email, password: hashedPassword });

  await sendVerificationEmail(user);
  await sendWelcomeEmail(user);
}
```

Agora todas as linhas falam da mesma altura. Cada função cuida do algoritmo de hash ou do jeito de enviar o e-mail, e quem lê esta função só precisa acompanhar o fluxo de cadastro. O que Kent Beck chamou de Composed Method em Smalltalk Best Practice Patterns é a mesma ideia.

**Uma função deve falar em um único nível de abstração.** Só de seguir isso, o código fica visivelmente mais fácil de ler.

## Extrair o comum e montar peças

Costuma-se dizer "extraia o que as coisas concretas têm em comum para criar uma abstração". Não é um método errado, mas se você depender só dele, fica fácil acabar com um design preso aos requisitos de hoje.

Pegue notificações toast como exemplo. O primeiro pedido é "quando terminar de salvar, mostre embaixo uma mensagem curta". Extraindo o comum do pedido atual, fica assim.

```tsx
// 현재 요구사항의 공통 특성에서 출발한 설계
type ToastProps = {
  message: string;
  hasAction?: boolean;
  actionLabel?: string;
  onAction?: () => void;
};

const Toast = ({ message, hasAction, actionLabel, onAction }: ToastProps) => (
  <div className="toast">
    <span>{message}</span>
    {hasAction && <button onClick={onAction}>{actionLabel}</button>}
  </div>
);
```

Resolve tudo o que foi pedido agora.

Mas alguns dias depois alguém de produto diz "coloque um ícone à esquerda conforme seja sucesso ou aviso". Surgem `hasIcon` e `iconName`. Logo vem "também precisamos de um toast com barra de progresso de upload". Surge mais um, `progress`.

Repita isso algumas vezes e `Toast` vira um componente com mais de dez props, em que é preciso até decorar que esta combinação funciona e aquela não. Essas regras quase nunca ficam nem num comentário. Como partiu da aparência atual, "um toast é assim", desmoronou a cada mudança.

Por isso prefiro a direção contrária. Em vez de extrair o comum, penso primeiro em peças pequenas e monto essas peças para fazer algo concreto.

```tsx
// 부품을 조립하는 설계
const Toast = ({ children }: PropsWithChildren) => (
  <div className="toast">{children}</div>
);

Toast.Icon = ({ name }: { name: "check" | "warn" | "info" }) => {
  /* ... */
};

Toast.Message = ({ children }: PropsWithChildren) => <span>{children}</span>;

Toast.Action = ({
  children,
  onClick,
}: PropsWithChildren<{ onClick: () => void }>) => (
  <button onClick={onClick}>{children}</button>
);

Toast.Progress = ({ value }: { value: number }) => {
  /* ... */
};

// 필요한 부품만 골라 조립한다
<Toast>
  <Toast.Message>저장되었습니다</Toast.Message>
</Toast>;

<Toast>
  <Toast.Icon name="check" />
  <Toast.Message>업로드 완료</Toast.Message>
  <Toast.Action onClick={undo}>실행 취소</Toast.Action>
</Toast>;

<Toast>
  <Toast.Progress value={0.4} />
  <Toast.Message>파일 전송 중...</Toast.Message>
</Toast>;
```

Ficaram separadas a parte que quase não muda, "um toast é uma caixa rasa que guarda alguma coisa", e a parte que muda com frequência, "o que vai dentro". Agora dá para acrescentar peças novas ou combinar as existentes de outro jeito sem mexer no interior de `Toast`. Também não precisa decorar quais combinações de props funcionam. Você coloca o que quiser colocar.

Alguém experiente pode dizer: por que não projetar com inversão de controle (IoC) desde o começo? Está certo. Só que esse tipo de decisão só vem quando você tem noção de quais partes mudam com frequência. Se ainda falta essa noção, partir de "de que peças esta funcionalidade é feita e como monto essas peças?" torna muito mais fácil chegar a um design fácil de mudar.

Então, com que critério dividir as peças, e como elas devem aparecer para fora?

## Três condições de uma boa abstração

### Nomes e tipos

Um módulo bem abstraído deve deixar claro o que faz sem que você abra o código-fonte. Em Implementation Patterns, Kent Beck chamou isso de "nome que revela a intenção (Intention-Revealing Name)". As ferramentas que dá para usar aqui são nomes e tipos.

```typescript
// 도대체 뭘 하는 건지 알 수 없는 함수
function calculate(price: number, rate: number): number;

// 이름과 타입만으로 동작을 유추할 수 있는 함수
function calculateDiscountedPrice(originalPrice: number, discountRate: number): number;
```

Só pelo nome, `calculateDiscountedPrice` mostra que recebe o preço original e a taxa de desconto e devolve o preço com desconto. Não é preciso saber como calcula por dentro. Com `calculate`, não dá para saber o que é calculado, então no fim você precisa abrir o código para usar. Perde-se o sentido de ter abstraído.

O verbo escolhido para um nome também mostra o nível de abstração da função. Mas o verbo sozinho não define o nível; é preciso olhar também o substantivo que vem junto.

- **Nível baixo**: verbos como `parse`, `encode`, `decode`, `serialize` e `convert`, que transformam dados diretamente ou lidam com estruturas de dados
- **Nível médio**: verbos como `get`, `save`, `load` e `validate`, que são operações técnicas mas deixam ver alguma intenção
- **Nível alto**: verbos como `register`, `refund`, `confirm` e `cancel`, que são palavras do negócio e não deixam ver os passos internos

```typescript
// 낮은 수준: 기술적 동작이 드러남
function parseJSON(text: string): object;
function encodeBase64(data: Uint8Array): string;

// 중간 수준: 의도가 드러나되 기술적 맥락이 남아있음
function getUserById(id: string): Promise<User>;
function validateEmail(email: string): boolean;

// 높은 수준: 비즈니스 의도만 드러남
function registerUser(form: RegistrationForm): Promise<User>;
function refundPayment(orderId: OrderId, amount: Money): Promise<Refund>;
```

Martin também disse para usar uma palavra por conceito. Se você mistura `fetch`, `retrieve` e `get` para a mesma operação, quem lê fica em dúvida se são três operações diferentes.

Com nomes de componentes é igual. `Button` é uma peça de UI de nível baixo usada em todo lugar, e `SubmitOrderButton` é um nome de nível alto que deixa ver a intenção de negócio de enviar um pedido.

Jeff Atwood, do [Coding Horror](https://blog.codinghorror.com/), uma vez apontou o sufixo `Manager` como um problema. Com `UrlManager` não dá para saber se ele guarda URLs, verifica ou cria. É melhor mostrar o papel, como `UrlBuilder`, `UrlValidator` ou `UrlPool`. Um nome vago pode ser sinal de que a responsabilidade do módulo também é vaga.

### Liberdade de entrada

Ao projetar um módulo, você precisa decidir até onde abrir a funcionalidade para fora. Essa decisão muda bastante a experiência de quem usa.

```tsx
// 기능이 닫힌 컴포넌트
const Button = ({ children }: {children?: React.ReactNode}) => {
  return <button>{children}</button>;
};

// 기능이 완전히 열린 컴포넌트
const Button = (props: ComponentProps<"button">) => {
  return <button {...props} />;
};
```

O primeiro botão recebe só `children`. Não dá para passar `onClick` nem `disabled`, mas quem usa não tem nada a decidir.

O segundo botão recebe todos os atributos do elemento `button`. É livre, mas quem usa precisa pensar em qual das dezenas de props usar. Eu descrevo essa situação como "o componente empurra decisões para o desenvolvedor".

Não há resposta certa; decide-se conforme quem usa e para quê. Para o botão base de um design system, é melhor limitar as props e manter a consistência; para um componente utilitário de uso geral, é melhor abrir bastante. Abrir demais para quem não precisa conhecer os detalhes só aumenta a confusão, e fechar demais para quem precisa usar em muitas situações bloqueia usos.

### Unidade de abstração

Decidir quanto juntar num módulo também dá o que pensar. Um erro comum no frontend é extrair hooks personalizados demais.

```tsx
// 이 훅은 단 하나의 컴포넌트에서만 사용된다
const useUserProfileData = () => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUser()
      .then(setUser)
      .finally(() => setLoading(false));
  }, []);

  return { user, loading };
};
```

Se você tira para um hook uma lógica usada em um único componente, quem lê precisa pular entre dois arquivos para juntar o contexto. Uma abstração feita para reduzir o contexto acabou aumentando o contexto.

Por outro lado, colocar coisa demais num hook só também é um problema.

```tsx
// 관련 없는 관심사가 하나의 훅에 뒤섞여 있다
const useEverything = () => {
  const auth = useAuth();
  const theme = useTheme();
  const analytics = useAnalytics();
  const toast = useToast();

  return { auth, theme, analytics, toast };
};
```

Hooks assim são difíceis de testar, e mexer numa coisa pode afetar partes sem relação.

Há um único critério para achar a unidade certa. Essa separação reduz de fato o contexto de quem lê? Se, ao separar, o contexto ficou espalhado e mais difícil de entender, ainda não é hora dessa abstração.

## Abstração prematura

Então, quando abstrair? **Minha premissa básica é não ter pressa para abstrair.**

Sem um sinal claro, deixar o código como está é melhor do que abstrair errado e desfazer depois. Uma abstração errada costuma nascer assim.

1. Você vê um padrão parecido no código A e no código B.
2. Pensa "é o princípio DRY, preciso extrair uma função comum!" e abstrai.
3. O código C também usa a mesma função, e você acrescenta mais um parâmetro para um comportamento um pouco diferente.
4. Com D e E usando também, as condições e os parâmetros não param de crescer.
5. Agora essa função é usada em todo lugar, mas virou um código em que ninguém tem coragem de mexer.

```typescript
// 처음에는 단순했던 함수가...
const formatUserName = (user: User) => `${user.firstName} ${user.lastName}`;

// 요구사항이 추가될 때마다 매개변수가 늘어나고...
const formatUserName = (
  user: User,
  includeMiddleName?: boolean,
  format?: "full" | "short" | "initials",
  locale?: string,
  honorific?: boolean,
) => {
  if (format === "initials") {
    /* ... */
  }
  if (includeMiddleName && user.middleName) {
    /* ... */
  }
  if (honorific && locale === "ko") {
    /* ... */
  }
  // ...끝없는 분기
};
```

Se chegou a esse ponto, o mais rápido é voltar atrás. Espalhe de novo o código abstraído em cada lugar de uso e apague em cada um o código que ele não precisa. Se, com tudo limpo, aparecer algo realmente em comum, abstraia de novo nessa hora.

Estes são os sinais que me dizem que é hora de abstrair.

- **Quando a consistência se quebra**: a mesma lógica está espalhada, inline em alguns lugares e como função em outros
- **Quando a estrutura interna vaza**: quem chama lida, um por um, com detalhes de implementação que de fora não é preciso conhecer
- **Quando um módulo não consegue esconder os próprios passos**: o módulo não esconde seus passos internos, então quem usa precisa seguir esses passos do jeito que estão

Esses sinais são fáceis de perceber. O difícil é não ignorá-los. Quando o prazo aperta, tudo vira "por enquanto funciona, depois a gente arruma", e esse depois quase nunca chega.

O critério também precisa ser o mesmo dentro do time. Se o mesmo tipo de lógica está inline num lugar, como função em outro e como hook personalizado em outro, quem lê pela primeira vez fica em dúvida se a diferença é intencional. Abstraindo ou não, o critério deve ser consistente.

Também vale lembrar a "lei das abstrações com vazamento (The Law of Leaky Abstractions)", que Joel Spolsky formulou em 2002. É a lei de que uma abstração tenta esconder uma implementação complexa, mas esses detalhes acabam vazando. Você fez para ninguém precisar saber, mas chega um momento em que, na prática, é preciso saber para usar direito.

O TCP faz uma rede instável parecer uma conexão estável, mas se o cabo é cortado, essa promessa se quebra. O React deixa você escrever atualizações de tela de forma declarativa, mas para otimizar re-renderizações, no fim, é preciso saber como ele funciona por dentro. Não existe abstração perfeita, então ao abstrair é preciso pensar também se quem usa vai conseguir reagir quando a abstração quebrar. A abstração reduz o tempo de trabalho, mas não reduz o tempo de aprendizado.

## Internalizar

Uma vez conversei sobre abstração com um colega, e uma coisa que ele disse me marcou. Perceber os sinais de abstração e dividir na hora certa e no nível certo é, no fim, questão de sensibilidade.

Os princípios acima sem dúvida importam. Mas se, no momento de escrever código, você lembra de cada princípio um por um e pesa "separo isto ou não?", o que acontece é o fluxo se quebrar. É como perder o tempo numa luta por pensar no ângulo do cotovelo enquanto solta um jab.

Escrevendo código direto, há momentos em que surge um incômodo. Sensações como "esta lógica não parece ser daqui" ou "este componente parece saber demais". Essa sensação é o sinal de abstração, e perceber isso e reagir com naturalidade é internalizar.

Essa sensibilidade não aparece da noite para o dia. Ela vem de aprender muitos padrões, ler muito código dos outros e quebrar a cara você mesmo. Se mais tarde um colega perguntar "por que você separou isto?" e você conseguir responder com naturalidade "separei porque é tal coisa", você internalizou.

## Para fechar

Em programação, abstração é esconder o que é complexo para parecer simples e deixar quem lê o código se concentrar só no contexto de que precisa. Aqui está, mais uma vez, o que lembrar para uma boa abstração.

- Não abstraia com pressa; separe quando vir um sinal claro.
- Uma função fala em um único nível de abstração.
- Mostre o comportamento com nomes e tipos, para que dê para usar sem abrir o código.
- Ajuste a liberdade de entrada ao propósito do módulo e a quem usa.
- Em vez de acrescentar em cima de uma abstração errada, desfaça e comece de novo.
- Internalize muitos padrões para que tudo isso saia sem esforço consciente.

O nível certo de abstração muda conforme a situação do negócio, a composição do time e a natureza do projeto. Mas o fato de que o propósito da abstração é fazer código fácil de as pessoas entenderem não muda.

Espero que você pergunte no seu próprio código: "esta abstração está mesmo reduzindo o contexto?". Só essa pergunta já pode mudar um pouco o seu olhar sobre o código.

:::ref
- [article] [Evan Moon, 추상, 그리고 추상화](https://evan-moon.github.io/2023/01/15/what-is-abstract/)
- [docs] [React, Reusing Logic with Custom Hooks](https://react.dev/learn/reusing-logic-with-custom-hooks)
:::
