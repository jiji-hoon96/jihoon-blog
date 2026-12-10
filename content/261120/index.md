---
emoji: 🔎
title: 'Network 패널로 따라간 42 MB'
seoTitle: 'DevTools Network 패널 실전, Initiator로 토스뱅크 42 MB 따라가기'
date: '2026-11-20'
updatedAt: '2026-12-10'
categories: 프론트엔드 성능 DevTools
description: '토스뱅크 홈을 열면 42MB를 받는다. Chrome DevTools Network 패널의 하단 요약 줄, Size, Initiator 를 따라가, 그중 27MB가 카드 배경색 한 점을 읽으려고 받은 원본 이미지라는 것을 찾았다. lazy 가 이 요청을 막지 못한 이유도 다룬다.'
keywords: 'Chrome DevTools Network 패널, 개발자 도구 Network 탭 사용법, Initiator 비동기 스택, Disable cache 첫 방문, loading lazy 이미지, canvas getImageData, 이미지 전송량 최적화'
---
토스뱅크 홈을 처음 열면 브라우저가 42MB를 받는다. 웹 페이지 하나로는 꽤 큰 양이다. 이 글은 Chrome 개발자 도구의 Network 패널만으로 이 42MB가 어디서 왔는지 따라가 본 기록이다.

결과부터 말하면, 42MB 중 27MB는 카드 배경색을 정하려고 받은 이미지였다. 카드 이미지 가장자리의 색 한 점을 읽으려고 원본 이미지를 통째로 받고 있었다. 이 사실은 이미지 크기만 봐서는 보이지 않았고, Network 패널의 Initiator 라는 항목을 열어 보고 나서야 알 수 있었다.

필자는 회사에서 Network 패널을 매일 쓰지만, 실패한 API 를 찾을 때 말고는 잘 들여다보지 않았다. 그래서 로그인 없이 누구나 열 수 있는 토스뱅크 홈(`www.tossbank.com`)으로 처음부터 끝까지 따라가 보기로 했다. 토스뱅크가 왜 이렇게 만들었는지는 알 수 없으므로, 패널에 보이는 것만 이야기한다.

## 하단 요약 줄

Network 패널을 열고 페이지를 새로 고치면, 패널 맨 아래에 이 페이지가 받은 파일의 개수와 크기가 나온다. 토스뱅크 홈은 파일 156개, 42MB였다.

이미지만 따로 보고 싶으면 위쪽 필터에서 Img 를 누른다. 그러면 맨 아래 줄이 이미지만 합한 값으로 바뀐다. 이미지는 57개, 40MB였다.

42MB 중 40MB가 이미지고, 나머지 2MB가 HTML, 자바스크립트, 폰트 같은 다른 파일이다. 그래서 크기가 큰 이미지부터 보려고 한다.

맨 아래 줄에는 크기가 두 개 나온다. transferred 는 실제로 네트워크로 받은 크기고, resources 는 압축을 풀었을 때의 크기다. 이 글에서는 실제로 받은 양이 궁금하므로 transferred 만 본다.

토스뱅크 홈은 자주 바뀌어서 지금 열면 숫자가 조금 다를 수 있다. 이 글의 숫자는 2026년 11월 20일에 잰 것이다.

## Size 열

Img 필터를 켠 채로 Size 열 머리를 누르면 큰 파일부터 정렬된다. 맨 위에는 상단 배너가 있고, 그 아래에 피드 카드의 썸네일 이미지가 모여 있었다.

![토스뱅크 홈의 Network 패널에서 Img 필터를 켜고 Size 로 정렬한 화면. 맨 위 배너의 Initiator 는 Parser 이고, 그 아래 카드 썸네일의 Initiator 는 Script 다](1.png?w=720)

둘 다 화면에 그려지는 크기보다 훨씬 큰 원본이었다. 상단 배너는 원본이 5120x2800 인데 화면에는 1600x1000 으로 그려진다. 카드 썸네일은 원본이 3200x2160 인데 화면에는 302x170 으로 그려진다. 레티나 화면처럼 픽셀을 두 배로 그리는 화면을 기준으로 해도, 카드는 폭 604px 이면 충분한데 3200px 짜리를 받는 셈이다.

로고 SVG 하나가 2MB인 것도 눈에 띄었다. 파일 안에 PNG 두 장이 base64 로 들어 있었기 때문이다.

여기까지는 흔한 이미지 최적화 이야기다. 그런데 Initiator 열을 보면 카드 썸네일은 화면의 `<img>` 가 아니라 자바스크립트가 요청한 것이었다.

## Initiator 열

Initiator 열은 이 요청을 누가 만들었는지 보여준다. 배너는 Parser 다. 브라우저가 HTML 을 읽다가 `<img>` 태그를 만나 요청했다는 뜻이다.

카드 썸네일은 Script 다. 자바스크립트가 실행되다가 요청을 보냈다는 뜻이다.

화면에 보이는 카드는 분명 `<img>` 인데 왜 Script 일까. 요청을 눌러 Initiator 탭을 열면, 이 요청이 어떤 코드를 거쳐 나왔는지 호출 순서가 나온다.

![같은 요청의 Initiator 탭. 요청을 만든 호출 순서가 Image, setTimeout, await in fetch 세 묶음으로 나뉘어 나온다](2.png?w=720)

아래에서 위로 읽으면 일어난 순서다. 데이터를 기다리던 함수가 이어서 실행되고(`await in fetch`), 상태를 바꾼 뒤 타이머를 건다(`setTimeout`). 타이머가 돌면 함수 `T` 가 이미지에 주소를 넣는다(`Image`). 맨 위 줄의 `index-8989962b29fa3f03.js:1` 을 누르면 Sources 패널이 그 코드를 열어 준다.

## 색 한 점을 읽으려고 받은 원본

함수 `T` 가 하는 일은 이렇다.

1. `new Image()` 로 카드 썸네일의 원본을 받는다
2. 받은 이미지를 같은 크기의 canvas 에 그린다
3. 오른쪽 위 모서리 근처의 픽셀 하나를 읽는다
4. 그 색을 카드 배경색으로 쓴다

썸네일 가장자리 색으로 카드 배경을 채우려는 코드다. 그런데 픽셀 하나를 읽으려고 3200x2160 원본을 통째로 받는다. 첫 화면에서 이렇게 받은 썸네일이 24장, 27MB였다. 이미지 40MB의 3분의 2다.

![같은 원본 이미지를 두 경로로 요청하는 그림. 카드의 img 는 화면에 가까워지면 요청하고, 스크립트의 new Image() 는 24장을 한꺼번에 요청해 canvas 에 그린 뒤 픽셀 하나를 읽는다](3.png?w=720)

받는 양만 문제인 것도 아니다. 3200x2160 이미지를 같은 크기의 canvas 에 그리면, 계산상 메모리에 약 27MB짜리 그림이 하나 생긴다. 이 일을 썸네일마다 반복한다.

## lazy 가 막지 못한 요청

카드의 `<img>` 에는 `loading="lazy"` 가 붙어 있다. 화면에 가까워질 때까지 이미지를 받지 말라는 뜻이다. 그런데도 첫 화면에서 24장을 다 받았다.

lazy 는 그 `<img>` 태그의 요청만 미루기 때문이다. 같은 주소를 자바스크립트가 따로 요청하면 lazy 와 상관없이 바로 받는다.

`<img>` 기준으로는 아직 받을 때가 아닌 카드가 12장 있었다. [Chrome 은 lazy 이미지가 화면 아래 1,250px 안에 들어오면 미리 받는데](https://web.dev/articles/browser-level-image-lazy-loading), 그보다 더 아래 있는 카드들이다. 스크립트는 이 12장, 17MB를 먼저 받았다. 모바일 화면에서는 카드가 한 줄에 하나씩 놓여 더 많은 카드가 화면 밖으로 밀려나므로, 이렇게 먼저 받은 양이 24MB로 늘었다.

상단 배너도 화면에 안 보이는 이미지를 받고 있었다. 모바일 화면에서는 데스크톱용 배너 네 장 10MB를, 데스크톱에서는 모바일용 배너 네 장 1.4MB를 받았다. `display: none` 으로 감춰 둔 `<img>` 도 브라우저는 받기 때문이다.

## Disable cache 로 잰 숫자

Network 패널의 Disable cache 를 켜면 캐시를 쓰지 않고 페이지를 받는다. [Chrome 문서](https://developer.chrome.com/docs/devtools/network/reference)가 이 기능을 "첫 방문자 흉내 내기"라고 소개해서, 첫 방문 성능을 잴 때 많이 켠다. 토스뱅크 홈에서 켜고 다시 쟀더니 42MB가 52MB로 늘었다.

![Disable cache 를 켜면 같은 썸네일이 Parser 와 Script 로 두 번 받아지고, 맨 아래 줄의 전송량이 52MB 로 늘어난다](4.png?w=720)

늘어난 10MB는 같은 썸네일을 두 번 받은 것이다. 캐시를 켜 두면 스크립트가 먼저 받은 썸네일을 뒤에 온 `<img>` 가 그대로 다시 쓴다. Disable cache 를 켜면 그 재사용까지 막혀서 같은 파일을 한 번 더 받는다. 화면에서 같은 파일 이름이 Parser 와 Script 로 두 번 나오는 줄이 그 경우다.

그런데 처음 오는 방문자도 같은 페이지 안에서는 캐시를 쓴다. 캐시가 비어 있을 뿐이지 캐시가 없는 것은 아니기 때문이다. 그래서 같은 파일을 두 번 요청하는 페이지라면, Disable cache 를 켜고 잰 값은 실제 첫 방문보다 크게 나온다.

이런 페이지에서 첫 방문을 재려면 요청 목록을 우클릭해 Clear browser cache 로 캐시를 비운 뒤, Disable cache 는 끈 채로 새로 고친다. 이렇게 재면 처음 열 때와 같은 42MB가 나왔다.

## 같은 구조의 데모

토스뱅크 홈은 계속 바뀌므로, 같은 구조를 [데모](https://github.com/jiji-hoon96/blog-labs/tree/main/image-color-sampling)로 만들어 다시 쟀다. 큰 카드 이미지 24장을 두고, 카드 배경색을 정하는 방법만 세 가지로 바꿨다. 색을 읽는 코드는 토스뱅크의 `T` 와 같은 방식이다.

```js
async function sampleColor(src, x, y) {
  const img = await new Promise((ok) => {
    const i = new Image();
    i.crossOrigin = 'anonymous';
    i.onload = () => ok(i);
    i.onerror = () => ok(null);
    i.src = src;
  });
  if (!img) return null;
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const [r, g, b] = ctx.getImageData(img.width - x, y, 1, 1).data;
  return { r, g, b };
}
```

- **원본에서 읽기**: 토스뱅크처럼 원본 이미지로 색을 읽는다
- **썸네일에서 읽기**: 64x43 짜리 작은 썸네일로 색을 읽는다
- **미리 계산한 색**: 색을 미리 계산해 JSON 으로 받는다

받은 양은 원본에서 읽기가 16.8MB, 썸네일에서 읽기가 8.0MB, 미리 계산한 색이 7.9MB였다. 원본에서 읽으면 화면에서 먼 카드까지 받아서 두 배가 된다. 작은 썸네일에서 읽으면 0.1MB만 늘어난다. Disable cache 를 켜면 원본에서 읽기만 24.7MB로 늘었다.

## 정리

토스뱅크 홈이 받는 42MB 중 40MB가 이미지였고, 그중 27MB는 카드 배경색 한 점을 읽으려고 스크립트가 받은 원본 이미지였다. 이 요청은 자바스크립트가 보낸 것이라 `loading="lazy"` 가 막지 못했고, 그래서 화면에서 먼 카드까지 첫 화면에서 받았다.

이것을 찾는 데 쓴 기능은 몇 개 안 된다. 하단 요약 줄로 전체 양을 보고, Img 필터로 이미지만 남기고, Size 로 정렬해 큰 것부터 봤다. 여기까지는 이미지가 크다는 것만 알 수 있었다. 왜 받는지는 Initiator 를 열고 나서야 알았다.

여러분의 서비스에서도 Img 필터를 켜고 Size 로 정렬한 뒤, 위쪽 이미지의 Initiator 가 Parser 인지 Script 인지 한번 봐 주면 좋겠다. Script 라면 그 요청에는 `loading="lazy"` 도 `srcset` 도 통하지 않는다.

:::ref
- [docs] [MDN, Allowing cross-origin use of images and canvas](https://developer.mozilla.org/en-US/docs/Web/HTML/How_to/CORS_enabled_image)
- [docs] [Chrome DevTools, Inspect network activity](https://developer.chrome.com/docs/devtools/network)
:::
