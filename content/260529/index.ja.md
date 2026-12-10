---
emoji: 🧭
title: 'コンテキストファイル'
seoTitle: "CLAUDE.md・AGENTS.md・SKILL.mdの違い: AIエージェントのcontext file"
date: '2026-05-29'
updatedAt: '2026-12-10'
locale: ja
translationOf: '260529'
sourceHash: 5c06489820d85e4131fc7f8080e598a07ebd53f91dead15d506eb9e83bbe794c
categories: AI 開発ツール Claude MCP CodeGraph
description: "CLAUDE.md、AGENTS.md、SKILL.md、Cursor rulesが、それぞれいつどのようにエージェントに読まれるのかを整理した。これらのファイルは守られる保証がなく、長いほどコストが増えるだけなので、モデルが自分では知り得ないことだけを書くほうがいい。"
keywords: "CLAUDE.md, AGENTS.md, SKILL.md, MEMORY.md, Cursor rules, copilot-instructions.md, コンテキストファイル, AIコーディングエージェント, Claude Code, ETH Zurich AGENTS.md 研究"
---

AIコーディングエージェントは、セッションが終わると何も覚えていない。だから、セッションを始めるたびに自動で読むファイルをプロジェクトに置く。`CLAUDE.md`、`AGENTS.md`、`SKILL.md`、`.cursor/rules`のようなファイルで、この記事ではこれらをcontext fileと呼ぶ。

この記事では、ファイルごとにいつ読まれるのか、エージェントがその内容をどう受け取るのかを整理する。結論から言うと、これらのファイルは守られる保証のない参考資料だ。長く書くほどコストは増え、効果はあまりないので、モデルが自分では知り得ないことだけを書くほうがいい。

筆者は仕事で毎日Claudeを使っているが、いつの間にかプロジェクトのルートに`CLAUDE.md`と、誰かが作った`AGENTS.md`、昔の`.cursorrules`が並んでいた。気づいたら、似たような内容を書いたファイルが5つほどになっていた。

## ツールごとに違うファイル

セッションごとに読むファイルを置くという考えは同じなのに、ツールごとに別々のファイルを作った。Claude Codeは`CLAUDE.md`、Cursorは`.cursor/rules`、GitHub Copilotは`.github/copilot-instructions.md`、OpenAI Codexは`AGENTS.md`を読む。一つのチームが複数のツールを使うと、同じ内容を4か所にコピーしておく必要がある。

### CLAUDE.md

`CLAUDE.md`は、Claude Codeがセッションを始めるときに読むファイルだ。[公式ドキュメント](https://code.claude.com/docs/en/memory)によると、3つの場所でこのファイルを探す。

- **ユーザー**: `~/.claude/CLAUDE.md`。自分のマシンのすべてのプロジェクトに適用される
- **プロジェクト**: プロジェクトルートの`CLAUDE.md`。gitに上げてチームで共有する
- **サブフォルダ**: そのフォルダで作業するときだけ追加で読む

3か所すべてにあると、一つを選ぶのではなく、全部をつなげて読む。だから同じテーマのルールを複数の場所に散らばらせると互いにぶつかることがあり、そのときどちらに従うかは保証されない。

Claude Codeは、今作業しているフォルダからリポジトリのルートまでさかのぼりながら、出会った`CLAUDE.md`をすべて読む。モノレポの`packages/ui/`で作業すると、ルートのファイルと`packages/ui/CLAUDE.md`の両方を読むということだ。便利だが、知らないうちにcontextが膨らむことがある。

### AGENTS.md

`AGENTS.md`は、ツールごとにファイルが違うという問題を解くために作られた共通フォーマットだ。OpenAIが2025年12月に、このフォーマットをLinux Foundation傘下の[Agentic AI Foundation](https://www.linuxfoundation.org/press/linux-foundation-announces-the-formation-of-the-agentic-ai-foundation)に寄贈した。公式サイトは、6万を超えるオープンソースリポジトリがこのファイルを使っていると書いている。

Codex、GitHub Copilot、Cursor、Aider、Gemini CLIをはじめ、多くのツールが`AGENTS.md`を読む。Claude Codeもv2.1.277から`AGENTS.md`を直接読む。ただし初期設定では、同じフォルダかその上に`CLAUDE.md`があれば`CLAUDE.md`だけを読む。Next.jsのリポジトリもルートに`AGENTS.md`を置いて実際に使っている。

そこでよく使われる方法は、`AGENTS.md`に内容をまとめておき、`CLAUDE.md`には`@AGENTS.md`の1行と、Claude Codeにだけ必要な指示だけを書くことだ。`CLAUDE.md`に`@파일경로`（@の後にファイルパス）を書くと、その場所にそのファイルの内容が展開されて一緒に読まれる。こうすれば内容は一か所にだけあり、Claude Codeも`AGENTS.md`を読むことになる。

### SKILL.md

`SKILL.md`は、前の2つのファイルとは使いどころが違う。`CLAUDE.md`と`AGENTS.md`がセッションの間ずっとcontextに入っている指示だとすれば、スキルは必要なときだけ取り出して使う作業マニュアルだ。

スキルはフォルダ一つだ。中に`SKILL.md`と、そのスキルが使うスクリプトやドキュメントが入っている。Claudeは、今やっていることがスキルの`description`と合うときだけ、そのフォルダの内容を読む。

必要なときに必要な分だけ見せるという意味で、これをprogressive disclosureと呼ぶ。おかげでスキルが多くてもcontextをあまり使わない。

`SKILL.md`のいちばん上には、こうした設定を書く。

- **`description`**: どんな状況でこのスキルが必要かを書く。モデルはこの文を見てスキルを使うかどうかを決める
- **`allowed-tools`**: スキルの中で使えるツールを制限する
- **`disable-model-invocation: true`**: モデルは呼べず、ユーザーだけがスラッシュコマンドで呼ぶ。デプロイやコミットのように元に戻しにくい作業に使う
- **`user-invocable: false`**: スラッシュメニューに表示されず、Claudeだけが自分の判断で呼ぶ。背景知識用だ

### ほかのツールのファイル

Cursorは昔の`.cursorrules`をもう勧めておらず、`.cursor/rules/`フォルダにルールファイルを複数置くようにしている。ファイルごとにいちばん上に、説明（`description`）、どのファイルを扱うときに付けるか（`globs`）、常に付けるか（`alwaysApply`）を書く。GitHub Copilotも似ている。リポジトリ全体の指示は`.github/copilot-instructions.md`に、パスごとの指示は`.github/instructions/`の下のファイルに置く。

ほかのツールも、似たような形に集まりつつある。

| ツール | ファイル | 特徴 |
|------|------|------|
| Claude Code | `CLAUDE.md` | フォルダをさかのぼりながら全部読む |
| Cursor | `.cursor/rules/*.mdc` | ファイルパターンで範囲を決める |
| GitHub Copilot | `.github/copilot-instructions.md` | パスごとの指示ファイルを別に置く |
| Cline | `.clinerules/` | フォルダ内のファイルをすべてまとめる |
| Aider | `CONVENTIONS.md` | 毎回のリクエストに入れるので200行以内を勧める |
| 共通フォーマット | `AGENTS.md` | 複数のツールが読む |

Aiderのドキュメントが200行以内を勧める理由は、このファイルをリクエストのたびに丸ごと入れるからだ。長ければ、その分毎回コストがかかる。

### MEMORY.md

`MEMORY.md`もよく見かける。公式のフォーマットではなく、みんなが使ううちに生まれた慣習だ。日付ごとに、何を決めて、どんなミスをしたかを書く。`CLAUDE.md`や`AGENTS.md`が今のルールを書く場所だとすれば、`MEMORY.md`はそのルールがなぜ生まれたのかを書く場所だ。

## ファイルが読まれる仕組み

どんなファイルがあるかを見たので、次はエージェントがその内容をどう受け取るかを見る番だ。これがわかると、後で見る研究でcontext fileがなぜあまり守られなかったのかが理解できる。

**`CLAUDE.md`はシステムプロンプトではなく、ユーザーメッセージとして入る**。公式ドキュメントはこう書いている。

::::quote
:::translation
CLAUDE.mdの内容はシステムプロンプトの一部ではなく、システムプロンプトの後にユーザーメッセージとして渡される。Claudeはそれを読み、従おうとするが、厳密な遵守が保証されるわけではない。
:::

:::original
CLAUDE.md content is delivered as a user message after the system prompt, not as part of the system prompt itself. Claude reads it and tries to follow it, but there's no guarantee of strict compliance.
:::
::::

モデルには参考資料として読まれるということだ。ある動作を必ず止めたり、させたりしたいなら、ツールの実行直前にチェックする`PreToolUse`フックのような別の仕組みを使うよう、公式ガイドも勧めている。

読む順番は、広い範囲から狭い範囲へ進む。組織の設定、ユーザーのファイル、プロジェクトのファイル、ローカルのファイル（`CLAUDE.local.md`）の順なので、いちばん近いフォルダの指示がいちばん最後に入る。

ファイルの長さに決まった上限はないので、あれば全部読む。ただし公式ドキュメントは、ファイルごとに200行以内を勧めている。長いほどcontextを多く使い、指示に従いにくくなることがあると書いている。

ほかのツールは、読み方がまた違う。Cursorのルールは、常に付くか、エージェントが説明を見て選んで付けるか、特定のファイルを扱うときだけ付くか、ユーザーが`@규칙이름`（@の後にルール名）で呼んだときに付く。

Codexは、リポジトリのルートから今のフォルダまでの`AGENTS.md`を集めて、ユーザープロンプトの直前に入れる。Copilotは指示ファイルをcontextの真ん中あたりに入れる。同じ`AGENTS.md`でもツールごとに読むタイミングと位置が違うので、同じ効果が出る保証はない。

## 真ん中に埋もれた指示

contextにはっきり入っている指示を、モデルが一部しか守らないのには理由がある。[Stanfordの研究チーム（Liu et al.）](https://arxiv.org/abs/2307.03172)は、必要な情報が入力のいちばん前かいちばん後ろにあるときにモデルがいちばんうまく使い、真ん中に埋もれていると性能が大きく落ちることを実験で示した。

context fileは、まさにこの位置に置かれる。`CLAUDE.md`はシステムプロンプトの後に入るが、会話が長くなるほどその後ろにメッセージが積み重なり、ファイルの指示はだんだん真ん中へ押しやられる。

**context fileは、モデルに入るほかのテキストとまったく同じように扱われる**。指示に従わせるための別の仕組みはない。だからファイルが長いほど、会話が長いほど、指示は守られなくなる。

## ETH Zurichの研究

では、ファイルにできるだけたくさん書いておけばいいのだろうか。ETH Zurichの研究チームが2026年2月に出した[論文](https://arxiv.org/abs/2602.11988)は、その逆を示した。研究チームはClaude Code、Codex、Qwen Codeなど4つのエージェントに、実際のPythonの作業から作った課題を解かせ、context fileがある場合とない場合を比べた。

結果はこうだ。

- LLMが自動生成したcontext fileは、課題の成功率をむしろ少し下げた
- 人が自分で書いたファイルでも、平均4%ほどの改善にとどまった
- context fileを入れると、コストが20%以上増えた
- 強いモデルほど効果が小さかった。モデルがすでに多くを知っているので、付け加えた内容が役に立たなかった

例外は、標準ではないツールを書いたときだった。Pythonのパッケージマネージャー`uv`を使うよう書くと、ほとんど使っていなかった`uv`を課題ごとに1回以上使うようになった。モデルが自分では知り得ない情報だったからだ。

筆者はこの結果から3つのことを持ち帰る。

- **自動生成した長いファイルは避ける**: 300行の`CLAUDE.md`にコーディング規約も構造も手順も全部入れると、エージェントは一部だけ守って残りは無視する
- **推論できないことだけを書く**: 標準ではないツール、このプロジェクトだけのルール、過去のミスだ。一般的なコーディングの原則は、モデルがすでに知っている
- **ファイルを分ける**: `AGENTS.md`に内容をまとめ、`CLAUDE.md`にはツール専用の指示だけを置き、長い作業手順はスキルに切り出す

## まとめ

context fileは、ツールごとに名前も、場所も、読まれるタイミングも違う。どのツールがどのファイルを読むかも変わり続けるので、ファイルの一覧を覚えておいてもすぐ古くなる。それより、ファイルがどう読まれるかを知っておくほうが長持ちする。`CLAUDE.md`はユーザーメッセージとして入るので守られる保証がなく、会話が長くなると真ん中へ押しやられて、さらに守られにくくなる。

だから、ファイルを長く書くことと、うまく書くことは違う。モデルはすでに多くを知っている。プロジェクトだけのルール、標準ではないツール、過去のミスのように、モデルが知り得ないことだけを残して、残りは取り除くほうがいい。`CLAUDE.md`を増やす前に、今使っているツールがそのファイルをいつ、どこに読み込むのかをまず確認してみてほしい。

context fileがエージェントに何を伝えるかの問題だとすれば、何をさせられるかは[MCPとfunction calling](/260524)で、コードを探すコストは[コードインテリジェンスの4つの階層](/260526)で扱う。

:::ref
- [docs] [Cursor Rules Documentation](https://cursor.com/docs/context/rules)
- [article] [Simon Willison, "Claude Skills are awesome"](https://simonwillison.net/2025/Oct/16/claude-skills/)
:::
