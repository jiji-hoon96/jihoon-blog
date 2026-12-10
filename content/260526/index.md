---
emoji: 🔎
title: "Code intelligence의 네 계층"
seoTitle: "AI 코딩 에이전트의 코드 탐색 비용: Repomix, Aider, CodeGraph, Serena 비교"
date: "2026-05-26"
updatedAt: '2026-12-10'
categories: AI 개발도구 Claude MCP CodeGraph
description: "AI 코딩 에이전트가 코드를 찾는 비용을 줄이는 도구를 코드를 얼마나 깊이 이해하는지에 따라 네 계층으로 나눴다. Repomix, Aider, Serena 는 이 블로그 리포에 돌려 보고 CodeGraph 는 제작사 측정을 보니, 계층마다 줄이는 비용이 달랐다."
keywords: "code intelligence, CodeGraph, Serena MCP, tree-sitter, LSP, Repomix, Aider repo map, AI 코딩 에이전트 토큰 절약"
---

AI 코딩 에이전트는 코드를 고치기 전에 관련 코드부터 찾는다. grep 으로 찾고, 파일을 읽고, 다시 grep 하는 일을 되풀이하면서 토큰을 쓴다. 이 비용을 줄여 준다는 도구가 많은데, 필자는 이 도구들을 코드를 얼마나 깊이 이해하는지에 따라 네 계층으로 나눠 보고, 그중 셋을 이 블로그 리포에 직접 돌려 봤다.

결과부터 말하면 계층마다 줄이는 비용이 다르다. 어떤 도구는 모델에 넣는 텍스트를 줄이고, 어떤 도구는 도구 호출 횟수를 줄이지만 대신 context 에 남는 양을 늘린다. 그래서 도구를 고를 때는 계층의 깊이보다 지금 어떤 비용이 문제인지를 먼저 봐야 한다.

필자는 `codegraph` 가 GitHub Trending 에 오른 것을 보고 설치해 본 뒤로, 이런 도구가 어떤 원리로 토큰을 아끼는지 궁금했다.

## 탐색 비용의 세 가지

비용이라는 말은 한 가지를 가리키지 않는다. 모델이 처리한 토큰, 에이전트가 도구를 부른 횟수(tool call), 그리고 작업이 끝난 뒤에도 context window 에 남아 있는 토큰은 따로 움직인다. 한 도구가 하나를 줄이면서 다른 하나를 늘리기도 한다.

이 글의 네 계층은 context packing, tree-sitter repo map, 지식 그래프, LSP 다. 업계에서 정한 분류는 아니고 필자가 나눈 것이다. 아래로 갈수록 도구가 코드를 더 깊이 이해한다.

이 글의 토큰 수는 OpenAI 의 tokenizer 로 셌다. Claude 가 세는 값과는 다르므로 도구끼리 비교하는 데만 쓴다.

## Context packing

가장 단순한 방법은 리포 전체를 텍스트 하나로 묶어 모델에게 통째로 주는 것이다. 대표 도구가 [Repomix](https://github.com/yamadashy/repomix)다. 리포의 파일들을 XML 한 덩어리로 만들어 준다. GitIngest 와 code2prompt 도 같은 일을 한다.

rtk 는 방향이 조금 다르다. 리포를 묶는 대신, 에이전트가 실행한 `git status` 같은 명령의 출력을 줄여서 돌려준다. [README](https://github.com/rtk-ai/rtk)는 명령 출력을 크게 줄여도 그만큼 요금이 줄지는 않는다고 덧붙인다. 명령 출력은 모델에 들어가는 입력의 일부일 뿐이기 때문이다.

이 계층의 한계는 리포가 크면 모델의 입력 한도에 걸린다는 것이다. 이 블로그의 `src/` 폴더만 묶어도 약 9만 5천 토큰이 나왔다. 이 정도는 들어가지만, 파일이 수천 개인 리포라면 한도에 바로 닿는다.

Repomix 는 `--compress` 옵션으로 이 문제를 줄인다. 함수와 클래스의 선언부만 남기고 본문을 버리는 방식이다. 같은 `src/` 에 켜 보니 약 3만 토큰으로 줄었다.

다만 압축본에는 함수 본문 안의 호출이 사라진다. 어느 파일이 무엇을 가져오는지는 보이지만, 어떤 함수가 어떤 함수를 부르는지는 알 수 없다. 이 계층과 다음 계층이 갈리는 지점이 여기다. 다음 계층부터는 코드 사이의 관계를 물을 수 있다.

## tree-sitter repo map

tree-sitter 는 코드를 읽어 문법 구조를 트리로 만들어 주는 라이브러리다. GitHub 의 코드 탐색 기능도 이것을 쓴다. 이 계층의 도구는 tree-sitter 로 코드 구조를 읽지만, 따로 서버를 띄우지는 않는다.

터미널에서 쓰는 AI 코딩 도구 Aider 가 대표적이다. Aider 는 파일마다 함수와 클래스가 어디서 정의되고 어디서 쓰이는지 뽑는다. 그리고 A 파일이 B 파일의 함수를 쓰면 A 에서 B 로 선을 긋는 식으로 파일들의 관계도를 만든다.

이 관계도에서 중요한 파일을 고를 때 PageRank 를 쓴다. 다른 파일에서 많이 가져다 쓰는 파일일수록 점수가 높다. 여기에 지금 대화에 나온 파일과 이름에 가중치를 더 준다. 그렇게 점수가 높은 파일부터 함수 선언을 정해진 토큰 예산만큼 담은 것이 repo map 이다.

예산은 쓰는 모델에 따라 정해지고, 채팅에 올린 파일이 없으면 두 배까지 늘어난다. [Aider 문서](https://aider.chat/docs/repomap.html)에는 기본값이 1k 라고 적혀 있지만, 실제 코드는 모델 입력 한도의 8분의 1을 1,024에서 4,096 사이로 잡는다. 이 리포의 `src/` 에 돌려 보니 이렇게 나왔다.

| 조건 | 예산 | 나온 map | 들어간 파일 |
|---|---|---|---|
| 기본값, 채팅에 파일 없음 | 4,096 | 7,370 tokens | 61개 |
| 예산 1,024, 채팅에 파일 없음 | 1,024 | 2,019 tokens | 27개 |
| 예산 1,024, `filter-posts.ts` 를 채팅에 올림 | 1,024 | 983 tokens | 12개 |

파일 하나를 채팅에 올리자 map 이 예산 안으로 줄었다. 앞의 27개 중 10개만 남았고, 그 자리에 `PostList.tsx` 와 `SearchModal.tsx` 가 새로 들어왔다. **repo map 은 리포를 한 번 요약해 둔 것이 아니고, 지금 대화에 맞춰 그때그때 뽑는 발췌다.**

같은 계층에 [ast-grep](https://github.com/ast-grep/ast-grep)도 있다. 글자 대신 문법 구조를 기준으로 코드를 검색한다. `console.log($A)` 로 검색하면 줄바꿈이나 공백이 어떻든 인자 하나로 `console.log` 를 부르는 곳을 다 찾는다. 다만 `$A` 의 타입이나 `console` 이 어디서 온 이름인지는 모른다.

## 지식 그래프

세 번째 계층은 코드 전체를 미리 읽어 관계를 저장해 두고, 에이전트가 그 저장소에 묻게 하는 방식이다. 요즘 가장 화제가 된 도구가 CodeGraph 다.

[CodeGraph README](https://github.com/colbymchenry/codegraph/blob/b635dd467f0578926a9c01a37b9d28d2b26689f1/README.md)가 설명하는 구조는 단순하다. tree-sitter 로 코드를 읽어 함수, 클래스, 그 사이의 호출 관계를 뽑고, 내 컴퓨터의 SQLite 파일에 저장한다. 에이전트는 MCP 로 이 저장소에 "이 함수를 누가 부르는지" 같은 질문을 던진다.

이 과정에 LLM 은 끼지 않는다. 그래서 같은 코드에서는 늘 같은 결과가 나온다. LLM 이 코드를 요약해서 관계를 만들면 실행할 때마다 결과가 달라지고 없는 관계가 섞일 수 있는데, 그런 일이 없다.

다만 같은 결과가 나온다고 빠짐없이 찾는 것은 아니다. Django 처럼 이름 규칙이나 실행 중 동작에 기대는 프레임워크에서는, README 스스로 라우트를 74~84% 정도만 찾는다고 적는다. 코드를 실행하지 않고 읽기만 해서는 알 수 없는 관계가 있기 때문이다.

성능 수치는 CodeGraph 가 직접 잰 것이다. 7개 오픈소스 리포에 구조를 묻는 질문을 하나씩 던졌더니, CodeGraph 를 켠 쪽이 평균 비용을 44%, 처리 토큰을 62%, tool call 을 88% 줄였다. 줄어든 폭은 리포 크기보다 그 질문이 탐색을 얼마나 많이 요구했느냐를 따랐다.

같은 README 는 반대 방향의 숫자도 적는다. 여러 턴짜리 세션이 끝났을 때 context window 에 남아 있는 검색 결과는 CodeGraph 쪽이 약 80% 많았다. 한 번에 코드 원문을 촘촘히 돌려주고, 그것이 창에 그대로 남기 때문이다. CodeGraph 는 tool call 과 처리 토큰을 줄이는 대신 창에 남는 양을 늘렸다.

Cursor 는 다른 길로 갔다가 방향을 바꿨다. [2026년 1월 Cursor 블로그](https://cursor.com/blog/secure-codebase-indexing)가 설명한 인덱싱은 코드 조각을 벡터로 바꿔 뜻이 비슷한 코드를 찾는 방식이었다.

그런데 2026년 7월 Cursor 직원은 [포럼](https://forum.cursor.com/t/what-do-you-think-about-cursor-removing-the-codebase-indexing-settings/165899)에서 이 방식을 grep 기반 검색으로 바꾸고 있다고 답했다. 모델이 grep 을 잘 쓰게 되면서 예전 방식이 더는 크게 돕지 못했다는 것이다.

지금 [Cursor 문서](https://cursor.com/docs/context/codebase-indexing)는 로컬에서 텍스트 인덱스를 만드는 Instant Grep 을 설명한다.

## LSP

마지막 계층은 언어 서버를 쓴다. 에디터에서 "정의로 이동"이나 "참조 찾기"를 누르면 답해 주는 프로그램이 언어 서버이고, 에디터와 언어 서버가 주고받는 규격이 [LSP(Language Server Protocol)](https://microsoft.github.io/language-server-protocol/)다. tree-sitter 가 어떤 이름이 코드에 있다는 것까지 안다면, 언어 서버는 그 이름이 무엇을 가리키는지까지 안다.

[Serena](https://github.com/oraios/serena)가 이 계층의 MCP 서버다. 에이전트에게 코드를 함수나 클래스 단위로 보여 주고, 언어 서버를 써서 "이 함수를 누가 쓰는지" 같은 질문에 답한다.

이 리포에서 비공개 글을 거르는 함수 `isHiddenPost` 를 어디서 쓰는지 두 방법으로 찾아 봤다. grep 은 파일 9개에서 16곳을 찾았다. 그중 11곳은 코드였고 5곳은 `CLAUDE.md` 같은 문서 속 문장이었다.

Serena 는 10곳을 돌려줬는데, grep 이 찾은 코드 11곳에서 정의한 줄 하나를 뺀 것과 같았다. Serena 는 문서는 돌려주지 않았다.

Serena 는 찾은 곳마다 앞뒤 한 줄씩을 붙여 돌려준다. 그래서 grep 도 줄 번호만 받는 경우와 앞뒤 한 줄을 함께 받는 경우로 나눠 출력의 토큰을 셌다.

| 출력 | 찾은 곳 | tokens |
|---|---|---|
| grep, 줄 번호만 | 16곳 (코드 11, 문서 5) | 703 |
| grep, 앞뒤 한 줄 포함 | 16곳 (코드 11, 문서 5) | 1,575 (코드 733, 문서 841) |
| Serena | 10곳 | 892 |

앞뒤 한 줄을 붙인 grep 보다 Serena 가 683 토큰 적다. 이 차이는 문서 5곳을 돌려주지 않는 데서 나온다.

코드 부분만 놓고 보면 Serena 가 오히려 조금 많다. 찾은 곳마다 함수 이름과 위치를 JSON 으로 붙이기 때문이다. 줄 번호만 받는 grep 과 비교해도 Serena 가 크다.

**이 리포에서 Serena 가 아끼는 것은 검색 결과가 아니라, 검색 다음에 파일을 더 읽는 단계다.** 에이전트가 grep 에 걸린 파일 9개를 통째로 읽으면 약 4만 7천 토큰인데, 그중 4만 3천 토큰이 문서 5개다. Serena 를 쓰면 이 문서들은 애초에 결과에 나오지 않는다. 물론 이것은 최대치다. `CLAUDE.md` 는 보통 이미 context 에 올라와 있어서 다시 읽지 않을 가능성이 높다.

## 정리

네 계층은 코드를 얼마나 깊이 이해하느냐에 따라 갈리고, 줄이는 비용도 다르다.

Context packing 은 모델에 넣는 텍스트를 줄인다. repo map 은 넣는 양에 예산을 두고 그 안을 지금 대화에 맞춰 채운다. 지식 그래프는 tool call 과 처리 토큰을 줄이지만, 제작사 측정으로도 창에 남는 양은 오히려 늘었다. LSP 는 이 리포에서 문서 속 같은 이름을 걸러 내서, 검색 뒤에 파일을 더 읽는 양을 줄였다.

그래서 필자는 도구를 고를 때 계층의 깊이보다 지금 어떤 비용이 문제인지를 먼저 본다. 세션이 길어 창이 차는 게 문제라면 남는 양을, 왕복이 느린 게 문제라면 tool call 수를 본다. 문서와 코드가 같은 이름을 많이 쓰는 리포라면 grep 뒤에 더 읽게 되는 파일의 양을 본다. Cursor 가 의미 검색을 걷어내고 grep 으로 옮긴 것도, 비싼 인덱스가 모델이 직접 찾는 것보다 늘 낫지는 않다는 신호로 읽힌다.

이 도구들이 코드를 찾는 비용을 줄인다면, 에이전트가 처음부터 알아야 할 프로젝트 규칙을 어디에 얼마나 적을지는 또 다른 문제다. 그 이야기는 [Context file](/260529)에 있다.

:::ref
- [repo] [ast-grep/ast-grep-mcp](https://github.com/ast-grep/ast-grep-mcp)
- [docs] [tree-sitter](https://tree-sitter.github.io/tree-sitter/)
- [repo] [Aider, repomap.py](https://github.com/Aider-AI/aider/blob/5dc9490bb35f9729ef2c95d00a19ccd30c26339c/aider/repomap.py)
:::
