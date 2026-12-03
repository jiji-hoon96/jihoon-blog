---
emoji: '🛠️'
title: 'Chrome DevTools 시리즈 목차'
seoTitle: 'Chrome DevTools 성능 시리즈 목차, 느린 화면의 원인을 찾는 9편'
date: '2026-11-19'
updatedAt: '2026-12-02'
categories: 프론트엔드 DevTools
description: 'Chrome DevTools 시리즈에서 화면이 느릴 때 원인을 찾는 Network, Performance, Lighthouse, Coverage, Application 패널을 질문별로 살펴본다. 9편의 목차와 읽는 순서, 공개 화면의 관찰 범위와 측정 방식을 소개한다.'
keywords: 'Chrome DevTools, DevTools 시리즈, Network 패널, Performance 패널, Lighthouse, Coverage 패널, 웹 성능 측정, 프론트엔드 성능'
---

화면이 느리다는 것은 알았는데 원인을 어디서부터 찾아야 할지 모르는 프론트엔드 개발자는 이 시리즈에서 DevTools 의 성능 패널을 질문별로 찾아볼 수 있다. 글마다 질문 하나를 정하고, 답을 찾는 데 쓰는 기능을 다룬다.

필자는 회사에서 화면 성능을 다룰 때 Network 패널을 매일 연다. 처음에는 Elements, Sources, Console 부터 Recorder 까지 패널 전부를 하나씩 깊게 다루는 32편을 계획했다. 그런데 성능 문제를 들고 DevTools 를 여는 순간은 대개 같은 질문에서 시작한다. 무엇을 얼마나 받는지, 그 시간이 어디에 쓰였는지, 메인 스레드가 무엇을 하느라 바빴는지다. 그래서 이 질문들에 답하는 패널만 남기고 목차를 9편으로 줄였다. 공식 문서와 전문 자료를 바탕으로 설명하고, 실제 브라우저 화면 캡처도 넣는다.

## 질문으로 나눈 9편

이 시리즈의 목차는 탭 이름이 아니라 독자가 탭을 여는 질문으로 나뉜다. 기능을 나열한 글은 마지막 절이 앞 절들을 결정 하나로 묶지 못해 기능 카탈로그가 된다. 글마다 질문 하나를 정하고, 그 질문에 답하는 데 쓰는 기능만 모았다.

각 글은 앞 글을 읽지 않아도 읽을 수 있다. 남긴 패널 안에서도 성능 질문에 답하지 않는 기능은 뺐고, 패널 하나가 질문 하나로 끝나지 않으면 하위 시리즈로 나눈다.

### Network

- **첫 화면은 무엇을 얼마나 받는가**: 요청 목록, 필터, 열, Size, Initiator. [Network 패널로 따라간 42 MB](/261120)
- **요청 하나의 시간은 어디에 쓰이는가**: Waterfall, Timing 단계, Priority, Protocol, Connection ID
- **조건을 바꿔 원인을 좁히는 법**: throttling, Request conditions, Overrides, Copy as, HAR

### Performance

- **기록 전에 무엇을 보는가**: Local metrics, Field metrics, Environment settings
- **녹화 결과의 트랙을 어떻게 읽는가**: 개요, Main flame chart, Network, Frames, Interactions, Layout shifts
- **느린 원인을 어떻게 좁히는가**: Summary, Bottom-up, Call tree, Event log, Insights

### Lighthouse

- **점수 말고 무엇을 읽는가**: 모드 3개, throttling 방식, 결과

### Coverage

- **받은 코드 중 실제로 실행된 것은 얼마인가**: Coverage

### Application

- **뒤로 가기와 다음 페이지를 빠르게 하는 장치**: bfcache, Speculative loads, Frames

## 다루지 않는 것

- **디버깅 패널**: Elements, Console, Sources 는 화면이 틀리게 동작할 때 여는 패널이라 이 시리즈의 질문과 다르다
- **메모리와 실시간 지표**: Memory 와 Performance monitor 는 오래 켜 둔 화면에서 생기는 문제를 다룬다. 이 시리즈는 첫 화면과 상호작용의 속도를 다루므로 뺐다
- **Network 의 요청 내용**: 상세 탭, 쿠키, preflight, WebSocket, EventStream 은 속도보다 동작을 확인할 때 쓴다
- **Performance 의 심화 기록**: Capture settings, Layers, Selector stats, Annotations, 확장 API 는 이 시리즈에서 다루지 않는다
- **나머지 패널**: Security, Issues, Recorder, Rendering, Layers, Animations, Device mode, Sensors, AI assistance, Media, WebAudio, WebAuthn, Autofill, CSS overview

이 시리즈가 끝나면 네이티브 개발을 위한 모바일 편을 따로 쓴다.

## 관찰 범위와 실측 방식

관찰 대상은 토스뱅크와 토스증권의 공개 화면이다. 로그인하지 않고 새 프로필로 열어 살펴보며, 로그인 화면과 계정 데이터는 캡처하지 않는다. 서비스가 왜 그렇게 만들었는지는 필자가 알 수 없으므로 판단하지 않는다. 패널이 보여 주는 숫자와 그 숫자가 생기는 원리를 다룬다.

실제 서비스 화면은 배포에 따라, 같은 날에도 바뀐다. 그래서 모든 수치에 측정 날짜와 Chrome 버전을 붙이고, 한 글에 쓰는 수치와 캡처는 한 번에 연달아 잰 것만 쓴다. 서비스 번들은 압축돼 있어 독자가 같은 과정을 따라 하기 어려운 글에서는 같은 구조를 재현한 작은 데모를 만들어 함께 잰다.

## 읽는 순서

Network 세 편을 먼저 쓴다. Network 를 읽을 줄 알면 Performance 의 Network 트랙을 읽기 쉽다. 그다음 Performance 세 편, Lighthouse, Coverage, Application 순서로 쓴다. Lighthouse 를 Performance 뒤에 두는 이유는 Performance 첫 글에서 Local metrics 와 Field metrics 의 차이를 다루기 때문이다. 그 차이를 알아야 Lighthouse 점수가 실제 사용자의 값과 왜 다른지 읽힌다.

글이 나올 때마다 이 목차에 링크를 더한다. 각 글에서 다루는 패널과 기능을 확인하고 싶은 독자는 위 항목을 따라가면 된다.

:::ref
- [docs] [Chrome for Developers, Chrome DevTools](https://developer.chrome.com/docs/devtools)
:::
