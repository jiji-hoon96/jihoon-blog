---
emoji: '🧭'
title: 'Biome 2년 사용 후기'
seoTitle: 'Biome과 ESLint 2년 사용 후기'
date: '2026-11-15'
updatedAt: '2026-12-10'
categories: '프론트엔드 자바스크립트'
description: '회사 서비스 두 곳에서 Biome 을 2년 가까이 썼다. 설정이 한 파일로 모이고 전체 검사는 0.2초대였지만, ESLint 의 검사 몇 가지를 잃었다. Biome 2 의 새 규칙을 켜 본 결과와 마이그레이션에서 나온 큰 diff 도 정리한다.'
keywords: 'Biome, ESLint, Prettier, Biome 2, 마이그레이션, 프론트엔드, 정적 분석'
---

필자는 회사의 프론트엔드 서비스 두 곳에 2024년 11월과 2025년 1월 Biome 1.9.4 를 도입해 2년 가까이 썼다. 이 글은 그동안 얻은 것과 잃은 것, 그리고 Biome 2 로 올려 보며 나온 결과를 정리한 기록이다.

결과부터 말하면, Biome 은 흩어져 있던 설정을 한 파일로 모았고 전체 검사는 파일이 두 배 가까이 늘어도 0.2초대였다. 대신 ESLint 에서 하던 검사 몇 가지를 잃었다. 그리고 Biome 2 로 올리려면 322개 파일의 import 순서를 한 번에 바꾸는 커밋이 필요하다.

## 한 파일로 모인 설정

옮기기 전에는 설정이 여러 곳에 흩어져 있었다. ESLint 설정은 `.eslintrc.js` 와 `package.json` 의 `eslintConfig` 두 곳에 있었는데, ESLint 8 은 같은 폴더에서 설정 파일 하나만 읽는다.

`package.json` 쪽에는 airbnb 설정을 상속한다고 적혀 있었지만, airbnb 설정은 설치돼 있지도 않았다. 적용되지 않는 규칙이 적용되는 것처럼 적혀 있던 셈이다.

Prettier 옵션도 `.prettierrc` 와 ESLint 의 `prettier/prettier` 규칙에 나뉘어 있었고, import 정렬은 ESLint 설정에 따로 있었다.

Biome 은 린트, 포맷, import 정렬을 `biome.json` 하나에서 정한다. 설정이 한 파일에 있으니 적힌 규칙과 실제로 적용되는 규칙이 어긋날 일이 줄었다. 린트와 포맷 관련 개발 의존성도 두 서비스에서 각각 12개와 10개였던 것이 하나로 줄었다.

지금은 에디터에서 저장할 때와 커밋 직전에 Biome 이 코드를 고치면서 검사하고, CI 에서는 파일을 고치지 않고 판정만 하는 `biome ci` 로 통과 여부를 정한다.

## 검사 속도

도입 직전 코드로 재 보니 ESLint 는 전체 검사에 10초 남짓 걸렸고, Biome 은 린트, 포맷, import 정렬을 다 해도 0.2초였다. 다만 두 쪽이 검사한 규칙이 똑같지는 않다.

ESLint 가 느렸던 이유의 절반은 Prettier 였다. Prettier 를 ESLint 규칙으로 돌리면서 파일마다 한 번 더 파싱했기 때문이다. 이 규칙을 끄자 5초대로 줄었다.

ESLint 도 캐시가 채워진 뒤에는 1초 안쪽으로 빨라진다. 그런데 Biome 은 캐시 없이도 0.2초라서, 캐시를 따로 관리하지 않고 매번 전체를 검사해도 된다. 필자에게는 이것이 실무에서 가장 큰 이점이었다.

2년 사이 같은 서비스의 파일은 751개에서 1,457개로 두 배 가까이 늘었다. 그래도 전체 검사는 Biome 1.9.4 와 2.6.8 모두 0.2초대 그대로였다.

## ESLint 에서 빠진 검사

Biome 으로 옮기면서 잃은 검사가 넷 있다.

- **import 경로와 이름 검사**: `import/no-unresolved` 와 `import/named` 에 해당하는 규칙이 Biome 1.9 에 없었다. 지금은 빌드할 때 도는 `tsc` 가 대신 확인한다
- **훅 호출 위치 검사**: ESLint 에서는 오류였지만, Biome 의 `useHookAtTopLevel` 은 도입할 때 꺼 두었다
- **폴더 이름 규칙**: ESLint 의 `check-file` 에는 336건이 걸렸었다. Biome 에는 파일 이름 규칙(`useFilenamingConvention`)만 있고 폴더 이름 규칙은 없다
- **처리되지 않은 Promise 검사**: 함수가 Promise 를 돌려주는지 알려면 타입 정보가 필요한데, Biome 1 의 규칙은 파일 하나의 코드만 봤다

## Biome 2 의 타입 정보 규칙

Biome 2 는 처리되지 않은 Promise 를 잡는 `noFloatingPromises` 를 추가했다. TypeScript 컴파일러 없이 Biome 이 직접 타입을 추론해서, 호출한 함수가 Promise 를 돌려주는지 알아낸다. Biome 팀은 이 규칙이 typescript-eslint 가 잡는 경우의 약 85%를 잡는다고 밝혔다.

필자의 코드에 켜 보니 22건이 나왔다. 그중 하나는 Promise 를 돌려주는 확인 콜백을 `await` 하지 않고 부른 뒤 바로 창을 닫는 코드였다.

다만 아직 바로 켜기는 이르다. 이 규칙은 Nursery 그룹, 곧 실험 단계라 동작이 언제든 바뀔 수 있다. 켜면 Biome 이 프로젝트 파일을 훑고 타입을 추론하느라 검사 시간도 늘어난다. 필자의 코드에서는 린트만 돌릴 때 0.1초대이던 것이 0.2초대가 됐다.

그리고 Biome 은 타입 검사기가 아니다. 타입 정보를 쓰는 린트 규칙이 생겼을 뿐이라, 두 서비스의 타입 검사는 여전히 `tsc` 가 맡는다.

## project 규칙의 잘못된 진단

Biome 2 에는 파일 하나를 넘어 프로젝트 전체를 보는 project 규칙들도 생겼다. 그중 `noUnresolvedImports` 는 import 한 이름이 실제로 export 되는지 확인한다. ESLint 의 `import/no-unresolved` 를 되살릴 수 있을까 해서 켜 봤다.

오류가 553건 나왔는데, 모두 실제 오류가 아니었다. 이 코드는 빌드와 테스트를 문제없이 통과한다. 그래서 지금 코드에서는 이 규칙으로 import 검사를 되살리기 어렵다고 판단했다.

553건 중 499건이 Vitest 에서 가져온 `describe`, `it`, `expect` 같은 이름이었다. 28건은 React 의 `Fragment`, `Suspense` 였고, 25건은 Vite 의 `?url`, `?worker` 를 붙인 import 였고, 나머지 한 건은 패키지 하나였다.

React 패키지는 CommonJS 의 `module.exports` 로 내보내는데, 필자는 Biome 이 이런 export 를 찾지 못하는 것으로 추측한다.

## Biome 2 마이그레이션

두 서비스는 아직 Biome 1.9.4 를 쓴다. Biome 2 로 올리면 어떻게 되는지 보려고 코드 복사본에 `biome migrate --write` 를 돌려 봤다.

설정은 이 명령이 알아서 옮겨 준다. 예를 들어 `files.include` 와 `ignore` 는 `includes` 하나로 합쳐지고, 제외할 패턴은 `!` 로 시작한다. 이름이나 그룹이 바뀐 규칙도 같이 고쳐 준다.

문제는 import 정렬이다. Biome 2 는 import 를 정렬하는 방식이 바뀌어서 1.x 와 똑같은 순서를 만들 수 없다. 옮긴 뒤 검사하니 322개 파일에서 import 순서가 다르다는 진단이 나왔고, 15개 파일에서 포맷이 달라졌다. 올리려면 이 차이를 한 번에 고치는 큰 커밋이 필요하다.

ESLint 나 Prettier 에서 바로 옮겨 오는 경우에는 `biome migrate eslint --write` 와 `biome migrate prettier --write` 가 있다. ESLint 쪽은 Biome 에 같은 규칙이 있는 것만 옮기므로, 공식 안내대로 결과를 한 번 검토하고 쓰는 것이 좋다.

## 2년 동안 늘어난 기능

Biome 은 2년 사이 지원 범위를 크게 넓혔다. Vue, Svelte, Astro 를 실험 단계로 지원하기 시작했고, Markdown, SCSS, YAML 도 다룬다. 린트 규칙은 816개가 됐다.

플러그인도 생겼지만 ESLint 플러그인을 그대로 가져올 수는 없다. GritQL 플러그인은 Biome 의 기본 규칙이 쓰는 코드 분석 정보에 접근하지 못하고, JavaScript 플러그인은 아직 developer preview 라 패치 릴리스에서도 바뀔 수 있다.

## 정리

두 서비스에서 Biome 은 흩어져 있던 설정을 한 파일로 모았고, 파일이 두 배 가까이 늘어도 전체 검사가 0.2초대였다. 대신 import 검사, 훅 호출 위치, 폴더 이름 규칙 같은 ESLint 의 검사를 잃었다. Biome 2 의 새 규칙이 그중 일부를 메우지만, 필자의 코드에서는 아직 실험 단계이거나 잘못된 진단이 많았다.

옮길지 고민한다면 속도만 보지 말고, 지금 쓰는 규칙 중 무엇이 빠지는지와 실제로 migrate 를 돌렸을 때의 diff 를 먼저 확인해 보길 권한다. 도입할 때 ESLint, Prettier 와 직접 비교한 기록은 [Biome 이 ESLint 와 Prettier 를 대체할 수 있을까?](/241201) 에 있다.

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
