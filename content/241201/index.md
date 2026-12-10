---
emoji: 🔧
title: 'Biome이 ESLint와 Prettier를 대체할 수 있을까?'
seoTitle: 'Biome vs ESLint vs Prettier: Rust 기반 올인원 툴체인 성능 비교와 마이그레이션'
date: '2024-12-01'
updatedAt: '2026-12-10'
categories: 프론트엔드 자바스크립트
description: '팀에서 ESLint 와 Prettier 대신 쓸 도구로 Biome 을 검토했다. 같은 프로젝트에서 린트가 0.79초 대 16.32초로 크게 빨랐다. 설치 방법, 빠른 이유, 도입 전에 볼 플러그인과 언어 지원의 한계를 정리한다.'
keywords: "Biome vs ESLint, Biome vs Prettier, Biome 마이그레이션, JavaScript 린터 비교, Rust 기반 린터, 프론트엔드 개발도구"
---

필자의 팀은 ESLint 와 Prettier 대신 쓸 도구로 Biome 을 검토했고, 도입하기로 했다. 이 글은 Biome 이 어떤 도구인지, 같은 프로젝트에서 ESLint 와 Prettier 와 비교하면 얼마나 빠른지, 왜 빠른지를 정리한 기록이다. 직접 재 보니 린트에서 가장 큰 차이가 났고, Biome 은 0.79초, ESLint 는 16.32초가 걸렸다.

계기는 코드 스타일이었다. 팀원들이 WebStorm, VSCode 처럼 서로 다른 IDE 를 써서 코드 스타일을 맞추기 어려웠고, IDE 마다 설정 파일을 따로 관리해야 했다. 포매팅 차이 때문에 로직과 상관없는 코드 리뷰 지적도 자주 나왔다.

그러던 중 ESLint 의 포매팅 규칙들이 Deprecated 되면서 다른 방법을 찾아야 했다. Prettier 와 ESLint 를 같이 쓰려면 두 도구가 부딪히지 않도록 설정을 더 해야 했고, @stylistic/eslint-plugin-ts 는 아직 커뮤니티 초기 단계라 안정성을 믿기 어려웠다. 그래서 Biome 에 관심을 갖게 됐다.

## Biome 이란

Biome 은 포매팅과 린팅을 한 도구로 하는 웹 프로젝트용 툴체인이다. JavaScript, TypeScript, JSX, CSS, JSON, GraphQL 을 다룬다. ESLint 와 Prettier 가 나눠 하던 일을 바이너리 하나로 하겠다는 도구다.

Biome 은 Rome 이라는 도구에서 갈라져 나왔다. Rome 을 만들던 회사가 2023년에 직원을 모두 내보내고 저장소를 아카이브하자, 핵심 기여자들이 프로젝트를 포크해 2023년 8월 Biome 으로 새로 시작했다.

가장 큰 특징은 Rust 로 만들었다는 점이다. 이것이 속도에 어떤 차이를 만드는지는 뒤에서 다룬다.

## Biome 을 고른 이유

먼저 도구가 하나다. ESLint 와 Prettier 를 같이 쓰면 두 도구의 규칙이 부딪히지 않도록 `eslint-config-prettier` 같은 설정을 더해야 했다. Biome 은 처음부터 한 도구라 그런 설정이 필요 없다.

다음은 속도다. 공식 벤치마크에 따르면 Prettier 보다 약 35배, ESLint 보다 약 15배 빠르다.

![Biome 공식 홈페이지의 포매팅 속도 비교. Biome 0.41초, Prettier 14.35초](1.png)

마지막으로 옮기기가 비교적 쉽다. Biome 은 Prettier 와 포매팅 결과가 97% 같다고 밝히고, ESLint 의 주요 규칙과 `eslint-plugin-react-hooks`, `eslint-plugin-jsx-a11y` 같은 자주 쓰는 플러그인의 규칙도 안에 갖고 있다.

## 설치와 설정

설정은 간단하다. [공식 문서](https://biomejs.dev/guides/getting-started/)에 친절하게 나와 있다.

먼저 Biome 을 설치한다.

```bash
npm install --save-dev --save-exact @biomejs/biome
```

이어서 설정 파일을 만든다.

```bash
npx @biomejs/biome init
```

그러면 `biome.json` 이 생긴다. 여기에 팀의 포매팅과 린팅 규칙을 적는다.

IDE 확장도 설치한다. VSCode 라면 [VSCode Biome](https://marketplace.visualstudio.com/items?itemName=biomejs.biome) 을, WebStorm 이라면 [WebStorm Biome](https://plugins.jetbrains.com/plugin/22761-biome) 플러그인을 설치하면 된다.

마지막으로 VSCode 의 `settings.json` 에 아래 설정을 넣으면 저장할 때마다 포매팅과 린팅이 적용된다.

```json
{
  "editor.defaultFormatter": "biomejs.biome",
  "editor.codeActionsOnSave": {
    "quickfix.biome": "explicit",
    "source.organizeImports.biome": "explicit"
  }
}
```

## 직접 비교한 결과

빠르다는 말만으로는 와닿지 않아서, 같은 프로젝트에서 Biome 과 ESLint, Prettier 를 직접 비교했다. 개발 서버와 빌드에서는 차이가 작았고, 린트에서 크게 벌어졌다. 아래 그림은 모두 왼쪽이 Biome, 오른쪽이 ESLint 와 Prettier 다.

### Vite 개발 서버 실행

![Biome 를 쓴 Vite 개발 서버가 506ms 만에 준비된 화면](biome1.png)  ![ESLint 와 Prettier 를 쓴 Vite 개발 서버가 630ms 만에 준비된 화면](lint1.png)

Biome 은 506ms, ESLint 와 Prettier 는 630ms 였다. Biome 쪽이 약 20% 빨랐다.

### Vite 빌드

![Biome 를 쓴 Vite 빌드가 117.13초 걸린 화면](biome2.png) ![ESLint 와 Prettier 를 쓴 Vite 빌드가 131.48초 걸린 화면](lint2.png)

Biome 은 117.13초, ESLint 와 Prettier 는 131.48초였다. Biome 쪽이 약 10% 빨랐다.

### 린트

![Biome 의 린트가 0.79초 걸린 화면](biome3.png) ![ESLint 의 린트가 16.32초 걸린 화면](lint3.png)

가장 큰 차이는 린트에서 났다. Biome 은 0.79초, ESLint 는 16.32초로 **Biome 이 약 20배 빨랐다.**

개발할 때 저장할 때마다 느끼는 차이도 크지만, CI 에서 파일 수백 개를 검사할 때는 이 차이가 더 벌어진다.

![턱을 괴고 골똘히 생각하는 뚱이 캐릭터](3.jpeg)

흐..음..

## 빠른 이유

"Rust 로 만들어서 빠르다" 는 맞는 말이지만 그것만으로는 설명이 부족하다. 필자도 Rust 기반이라 빠르다고만 알고 있었는데, 찾아보니 이유가 몇 가지 더 있었다.

### Rust 라는 언어

| ![동시 접속 수에 따른 평균 CPU 사용률 비교. Node.js 는 한 코어 안에 머물고 Rust 는 여러 코어를 쓴다](5.webp) | ![같은 조건의 평균 메모리 사용량 비교. Rust 쪽이 훨씬 적다](6.webp) |
| --- | --- |

위 그림은 Node.js 와 Rust 로 만든 서버를 같은 조건에서 비교한 것이다. Rust 쪽이 CPU 코어를 더 많이 쓰고 메모리는 훨씬 적게 쓴다.

Rust 는 가비지 컬렉터 없이 메모리를 관리한다. 그래서 프로그램이 도는 중에 쓰지 않는 메모리를 치우느라 멈추는 시간이 없다.

ESLint 와 Prettier 는 JavaScript 로 만들어져 Node.js 위에서 돈다. V8 엔진이 JavaScript 를 최적화해 주지만, 가비지 컬렉션 비용을 완전히 피할 수는 없다.

### 한 번만 하는 파싱

Biome 은 코드를 한 번만 읽어 구문 트리를 만들고, 그 트리를 포매팅과 린팅에 같이 쓴다.

ESLint 와 Prettier 를 같이 쓰면 ESLint 가 코드를 읽어 트리를 만들고, Prettier 가 같은 코드를 다시 읽어 트리를 또 만든다. 같은 파일을 두 번 파싱하는 셈이다.

### 여러 스레드에서 하는 처리

Biome 은 파일을 여러 스레드에 나눠 동시에 처리한다. 작업을 작은 단위로 쪼개 놀고 있는 스레드가 가져가게 하므로, CPU 코어를 고르게 쓴다.

Node.js 는 기본적으로 스레드 하나에서 돈다. Worker Threads 로 여러 스레드를 쓸 수는 있지만, 스레드를 만들고 서로 메시지를 주고받는 비용이 더 든다.

![동기 처리와 비동기 처리를 비교한 그림. 동기는 요청과 응답이 번갈아 오고, 비동기는 요청을 연달아 보낸 뒤 응답을 받는다](7.png)

### 메모리를 적게 쓰는 구문 트리

![단항 연산자 -1 과 이항 연산자 1 + 2 를 연산자 노드와 정수 노드로 나타낸 구문 트리 예시](4.svg)

Biome 은 주석과 공백까지 그대로 담는 구문 트리를 쓰고, 트리의 노드를 메모리의 한곳에 몰아서 둔다. 그래서 메모리를 덜 쓰고 트리를 더 빨리 훑을 수 있다.

JavaScript 로 만든 도구는 노드 하나하나가 따로 떨어진 객체라 메모리가 흩어지고, 가비지 컬렉터가 치울 것도 많아진다.

## 도입 전에 볼 것

Biome 의 속도와 간단한 설정은 분명 매력적이다. 하지만 모든 프로젝트에 무조건 넣는 것이 정답은 아니라고 생각한다.

Biome 이 잘 맞는 경우는 이렇다.

- 코드베이스가 커서 빌드와 린트 속도가 중요한 경우
- CI 에서 코드 검사 시간을 줄이고 싶은 경우
- ESLint 와 Prettier 설정이 복잡해서 지친 경우
- 새 프로젝트를 시작하면서 도구 설정을 간단히 하고 싶은 경우

필자의 팀도 큰 프로젝트를 운영하면서 CI 에서 린트에 시간이 많이 들었고, 개발자들이 느린 린트를 불편해해서 Biome 을 도입하기로 했다.

**가장 큰 한계는 플러그인이다.** ESLint 에는 커뮤니티 플러그인이 수천 개 있지만, Biome 은 안에 들어 있는 규칙으로만 동작한다. 주요 플러그인의 규칙 상당수가 들어 있어도 모든 규칙이 옮겨진 것은 아니고, 이 글을 쓴 2024년 12월에는 플러그인 시스템도 실험 단계였다. `@next/eslint-plugin-next` 처럼 프레임워크 전용 규칙이 꼭 필요한 프로젝트라면 신중하게 봐야 한다.

언어 지원도 확인해야 한다. 이 글을 쓸 때 Biome 은 JavaScript, TypeScript, JSX, CSS, JSON, GraphQL 은 잘 지원했지만, Vue 와 Svelte 파일은 `<script>` 부분만 일부 지원했다. HTML, YAML, Markdown 은 지원하지 않았다.

Rome 이 아카이브된 일도 기억해 둘 만하다. 그때 기존 사용자들이 불편을 겪었다는 이야기를 들었는데, 도구를 고를 때는 그 프로젝트가 계속 유지될지도 봐야 한다.

![npm trends 의 1년 주간 다운로드 그래프. eslint 와 prettier 에 비해 biome 은 축 바닥에 붙어 있다](8.png)

npm trends 를 보면 ESLint, Prettier 와 비교해 아직 갈 길이 멀다. 그래도 앞으로 더 많은 사람이 Biome 을 쓰게 될 것으로 본다.

## 마치며

Biome 이 ESLint 와 Prettier 를 완전히 대체할 수 있느냐는 질문에 대한 필자의 답은 "아직은 아니지만, 충분히 유력한 대안" 이다.

같은 프로젝트에서 린트가 약 20배 빨랐고, 설정은 파일 하나로 끝난다. 다만 플러그인이 부족하고 지원하지 않는 언어가 있어서 프로젝트에 따라 걸림돌이 될 수 있다. 지금 쓰는 플러그인과 언어를 먼저 확인해 보고 도입을 정하길 권한다.

2년 가까이 프로덕트에서 써 본 뒤의 기록과 2026년 기준으로 달라진 점은 [Biome 2년 사용 후기](/261115)에 정리했다.
