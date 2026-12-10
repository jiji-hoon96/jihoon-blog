---
emoji: 🧭
title: 'Context file'
seoTitle: "CLAUDE.md, AGENTS.md, SKILL.md 차이: AI 에이전트 context file 정리"
date: '2026-05-29'
updatedAt: '2026-12-10'
categories: AI 개발도구 Claude MCP CodeGraph
description: "CLAUDE.md, AGENTS.md, SKILL.md, Cursor rules 가 각각 언제 어떻게 에이전트에게 읽히는지 정리했다. 이 파일들은 지켜진다는 보장이 없고 길수록 비용만 늘어서, 모델이 스스로 알 수 없는 것만 적는 편이 낫다."
keywords: "CLAUDE.md, AGENTS.md, SKILL.md, MEMORY.md, Cursor rules, copilot-instructions.md, context file, AI 코딩 에이전트, Claude Code, ETH Zurich AGENTS.md 연구"
---

AI 코딩 에이전트는 세션이 끝나면 아무것도 기억하지 못한다. 그래서 세션을 시작할 때마다 자동으로 읽는 파일을 프로젝트에 둔다. `CLAUDE.md`, `AGENTS.md`, `SKILL.md`, `.cursor/rules` 같은 파일이고, 이 글에서는 이것들을 context file 이라고 부른다.

이 글은 파일마다 언제 읽히는지, 에이전트가 그 내용을 어떻게 받아들이는지 정리한다. 결론부터 말하면 이 파일들은 지켜진다는 보장이 없는 참고 문서다. 길게 쓸수록 비용은 늘고 효과는 별로 없어서, 모델이 스스로 알 수 없는 것만 적는 편이 낫다.

필자는 일하면서 Claude 를 매일 쓰는데, 어느 순간 프로젝트 루트에 `CLAUDE.md` 와 누가 만든 `AGENTS.md`, 예전의 `.cursorrules` 가 같이 놓여 있었다. 정신을 차려 보니 비슷한 내용을 적은 파일이 다섯 개쯤 됐다.

## 도구마다 다른 파일

세션마다 읽는 파일을 둔다는 생각은 같은데, 도구마다 파일을 따로 만들었다. Claude Code 는 `CLAUDE.md`, Cursor 는 `.cursor/rules`, GitHub Copilot 은 `.github/copilot-instructions.md`, OpenAI Codex 는 `AGENTS.md` 를 읽는다. 한 팀이 여러 도구를 쓰면 같은 내용을 네 군데에 복사해 둬야 한다.

### CLAUDE.md

`CLAUDE.md` 는 Claude Code 가 세션을 시작할 때 읽는 파일이다. [공식 문서](https://code.claude.com/docs/en/memory)에 따르면 세 곳에서 이 파일을 찾는다.

- **사용자**: `~/.claude/CLAUDE.md`. 내 컴퓨터의 모든 프로젝트에 적용된다
- **프로젝트**: 프로젝트 루트의 `CLAUDE.md`. git 에 올려 팀이 같이 쓴다
- **하위 폴더**: 그 폴더에서 작업할 때만 더 읽는다

세 곳에 다 있으면 하나를 고르지 않고 전부 이어 붙여 읽는다. 그래서 같은 주제의 규칙을 여러 곳에 흩어 두면 서로 부딪칠 수 있고, 그때 어느 쪽을 따를지는 보장되지 않는다.

Claude Code 는 지금 작업하는 폴더에서 리포 루트까지 올라가며 만나는 `CLAUDE.md` 를 모두 읽는다. 모노레포의 `packages/ui/` 에서 작업하면 루트의 파일과 `packages/ui/CLAUDE.md` 를 둘 다 읽는다는 뜻이다. 편리하지만, 모르는 사이에 context 가 불어날 수 있다.

### AGENTS.md

`AGENTS.md` 는 도구마다 파일이 다른 문제를 풀려고 만든 공통 규격이다. OpenAI 가 2025년 12월에 이 규격을 Linux Foundation 산하 [Agentic AI Foundation](https://www.linuxfoundation.org/press/linux-foundation-announces-the-formation-of-the-agentic-ai-foundation)에 기증했다. 공식 사이트는 6만 개 넘는 오픈소스 저장소가 이 파일을 쓴다고 적는다.

Codex, GitHub Copilot, Cursor, Aider, Gemini CLI 를 비롯해 많은 도구가 `AGENTS.md` 를 읽는다. Claude Code 도 v2.1.277 부터 `AGENTS.md` 를 직접 읽는다. 다만 기본 설정에서는 같은 폴더나 그 위에 `CLAUDE.md` 가 있으면 `CLAUDE.md` 만 읽는다. Next.js 저장소도 루트에 `AGENTS.md` 를 두고 실제로 쓴다.

그래서 흔히 쓰는 방법은 `AGENTS.md` 에 내용을 모아 두고, `CLAUDE.md` 에는 `@AGENTS.md` 한 줄과 Claude Code 에만 필요한 지시만 적는 것이다. `CLAUDE.md` 에 `@파일경로` 를 적으면 그 자리에 그 파일 내용이 펼쳐져 같이 읽힌다. 이렇게 하면 내용은 한 곳에만 있고, Claude Code 도 `AGENTS.md` 를 읽게 된다.

### SKILL.md

`SKILL.md` 는 앞의 두 파일과 쓰임이 다르다. `CLAUDE.md` 와 `AGENTS.md` 가 세션 내내 context 에 들어 있는 지시라면, 스킬은 필요할 때만 꺼내 쓰는 작업 설명서다.

스킬은 폴더 하나다. 안에 `SKILL.md` 와, 그 스킬이 쓰는 스크립트나 문서가 들어 있다. Claude 는 지금 하는 일이 스킬의 `description` 과 맞을 때만 그 폴더 내용을 읽는다.

필요할 때 필요한 만큼만 보여 준다는 뜻에서 이것을 progressive disclosure 라고 부른다. 덕분에 스킬이 많아도 context 를 덜 쓴다.

`SKILL.md` 맨 위에는 이런 설정을 적는다.

- **`description`**: 어떤 상황에 이 스킬이 필요한지 적는다. 모델은 이 문장을 보고 스킬을 쓸지 정한다
- **`allowed-tools`**: 스킬 안에서 쓸 수 있는 도구를 제한한다
- **`disable-model-invocation: true`**: 모델은 못 부르고 사용자만 슬래시 명령으로 부른다. 배포나 커밋처럼 되돌리기 어려운 작업에 쓴다
- **`user-invocable: false`**: 슬래시 메뉴에 안 보이고 Claude 만 알아서 부른다. 배경 지식용이다

### 다른 도구의 파일

Cursor 는 예전 `.cursorrules` 를 더는 권하지 않고, `.cursor/rules/` 폴더에 규칙 파일을 여러 개 두게 한다. 파일마다 맨 위에 설명(`description`), 어떤 파일을 다룰 때 붙일지(`globs`), 항상 붙일지(`alwaysApply`)를 적는다. GitHub Copilot 도 비슷하다. 저장소 전체 지시는 `.github/copilot-instructions.md` 에, 경로별 지시는 `.github/instructions/` 아래 파일에 둔다.

다른 도구들도 비슷한 모양으로 모이고 있다.

| 도구 | 파일 | 특징 |
|------|------|------|
| Claude Code | `CLAUDE.md` | 폴더를 따라 올라가며 전부 읽는다 |
| Cursor | `.cursor/rules/*.mdc` | 파일 패턴으로 범위를 정한다 |
| GitHub Copilot | `.github/copilot-instructions.md` | 경로별 지시 파일을 따로 둔다 |
| Cline | `.clinerules/` | 폴더 안의 파일을 모두 합친다 |
| Aider | `CONVENTIONS.md` | 매 요청에 넣으므로 200줄 이내를 권한다 |
| 공통 규격 | `AGENTS.md` | 여러 도구가 읽는다 |

Aider 문서가 200줄 이내를 권하는 이유는 이 파일을 요청마다 통째로 넣기 때문이다. 길면 그만큼 매번 비용이 든다.

### MEMORY.md

`MEMORY.md` 도 자주 보인다. 공식 규격은 아니고 사람들이 쓰다 보니 생긴 관례다. 날짜별로 무엇을 결정했고 어떤 실수를 했는지 적는다. `CLAUDE.md` 나 `AGENTS.md` 가 지금의 규칙을 적는 곳이라면, `MEMORY.md` 는 그 규칙이 왜 생겼는지 적는 곳이다.

## 파일이 읽히는 방식

어떤 파일이 있는지 봤으니, 이제 에이전트가 이 내용을 어떻게 받아들이는지 볼 차례다. 이것을 알면 뒤에 볼 연구에서 context file 이 왜 잘 안 지켜졌는지 이해된다.

**`CLAUDE.md` 는 시스템 프롬프트가 아니라 사용자 메시지로 들어간다.** 공식 문서는 이렇게 적는다.

::::quote
:::translation
CLAUDE.md 콘텐츠는 시스템 프롬프트의 일부가 아니라 시스템 프롬프트 뒤에 사용자 메시지로 전달된다. Claude는 이를 읽고 따르려 하지만, 엄격히 준수한다는 보장은 없다.
:::

:::original
CLAUDE.md content is delivered as a user message after the system prompt, not as part of the system prompt itself. Claude reads it and tries to follow it, but there's no guarantee of strict compliance.
:::
::::

모델에게는 참고 자료로 읽힌다는 뜻이다. 어떤 동작을 꼭 막거나 시키고 싶으면, 공식 가이드도 도구 실행 직전에 검사하는 `PreToolUse` 훅 같은 별도 장치를 쓰라고 권한다.

읽는 순서는 넓은 범위에서 좁은 범위로 간다. 조직 설정, 사용자 파일, 프로젝트 파일, 로컬 파일(`CLAUDE.local.md`) 순이라서 가장 가까운 폴더의 지시가 가장 나중에 들어간다.

파일 길이에 정해진 한도는 없어서 있으면 전부 읽는다. 다만 공식 문서는 파일당 200줄 이내를 권한다. 길수록 context 를 더 쓰고, 지시를 덜 따를 수 있다고 적는다.

다른 도구는 읽는 방식이 또 다르다. Cursor 규칙은 항상 붙거나, 에이전트가 설명을 보고 골라 붙이거나, 특정 파일을 다룰 때만 붙거나, 사용자가 `@규칙이름` 으로 불러야 붙는다.

Codex 는 리포 루트부터 지금 폴더까지의 `AGENTS.md` 를 모아 사용자 프롬프트 바로 앞에 넣는다. Copilot 은 지시 파일을 context 중간쯤에 넣는다. 같은 `AGENTS.md` 라도 도구마다 읽는 시점과 위치가 달라서, 같은 효과를 낸다는 보장이 없다.

## 중간에 묻힌 지시

context 에 분명히 들어 있는 지시를 모델이 일부만 따르는 데는 이유가 있다. [Stanford 연구팀(Liu et al.)](https://arxiv.org/abs/2307.03172)은 필요한 정보가 입력의 맨 앞이나 맨 끝에 있을 때 모델이 가장 잘 쓰고, 중간에 묻혀 있을 때 성능이 크게 떨어진다는 것을 실험으로 보였다.

context file 이 바로 이 자리에 놓인다. `CLAUDE.md` 는 시스템 프롬프트 뒤에 들어가는데, 대화가 길어질수록 그 뒤로 메시지가 쌓이면서 파일의 지시는 점점 중간으로 밀려난다.

**context file 은 모델에게 들어가는 다른 텍스트와 똑같이 다뤄진다.** 지시를 따르게 만드는 별도의 장치가 없다. 그래서 파일이 길수록, 대화가 길수록 지시가 덜 지켜진다.

## ETH Zurich 연구

그렇다면 파일에 최대한 많이 적어 두면 나을까. ETH Zurich 연구팀이 2026년 2월에 낸 [논문](https://arxiv.org/abs/2602.11988)은 그 반대를 보여 줬다. 연구팀은 Claude Code, Codex, Qwen Code 등 에이전트 네 개에 실제 Python 작업으로 만든 과제를 풀게 하고, context file 이 있을 때와 없을 때를 비교했다.

결과는 이렇다.

- LLM 이 자동으로 만든 context file 은 과제 성공률을 오히려 조금 낮췄다
- 사람이 직접 쓴 파일도 평균 4% 정도 나아지는 데 그쳤다
- context file 을 넣으면 비용이 20% 넘게 늘었다
- 더 강한 모델일수록 효과가 작았다. 모델이 이미 아는 것이 많아서 덧붙인 내용이 도움이 되지 않았다

예외는 표준이 아닌 도구를 적었을 때였다. Python 패키지 매니저 `uv` 를 쓰라고 적자, 거의 쓰지 않던 `uv` 를 과제마다 한 번 넘게 쓰게 됐다. 모델이 스스로 알 수 없는 정보였기 때문이다.

필자는 이 결과에서 세 가지를 가져간다.

- **자동 생성한 긴 파일은 피한다**: 300줄짜리 `CLAUDE.md` 에 코딩 표준과 구조와 절차를 다 넣으면, 에이전트는 일부만 따르고 나머지는 무시한다
- **추론할 수 없는 것만 적는다**: 표준이 아닌 도구, 이 프로젝트만의 규칙, 과거의 실수다. 일반적인 코딩 원칙은 모델이 이미 안다
- **파일을 나눈다**: `AGENTS.md` 에 내용을 모으고, `CLAUDE.md` 에는 도구 전용 지시만 두고, 긴 작업 절차는 스킬로 뺀다

## 정리

context file 은 도구마다 이름도, 위치도, 읽히는 시점도 다르다. 어떤 도구가 어떤 파일을 읽는지도 계속 바뀌어서, 파일 목록을 외워 두면 금방 낡는다. 그보다 파일이 어떻게 읽히는지를 아는 편이 오래 간다. `CLAUDE.md` 는 사용자 메시지로 들어가 지켜진다는 보장이 없고, 대화가 길어지면 중간으로 밀려나 덜 지켜진다.

그래서 파일을 길게 쓰는 것과 잘 쓰는 것은 다르다. 모델은 이미 많은 것을 안다. 프로젝트만의 규칙, 표준이 아닌 도구, 과거의 실수처럼 모델이 알 수 없는 것만 남기고 나머지는 걷어내는 편이 낫다. `CLAUDE.md` 를 늘리기 전에, 지금 쓰는 도구가 그 파일을 언제 어디에 읽어 들이는지 먼저 확인해 보길 권한다.

context file 이 에이전트에게 무엇을 알려 줄지의 문제라면, 무엇을 할 수 있게 해 줄지는 [MCP와 function calling](/260524)에서, 코드를 찾는 비용은 [Code intelligence의 네 계층](/260526)에서 다룬다.

:::ref
- [docs] [Cursor Rules Documentation](https://cursor.com/docs/context/rules)
- [article] [Simon Willison, "Claude Skills are awesome"](https://simonwillison.net/2025/Oct/16/claude-skills/)
:::
