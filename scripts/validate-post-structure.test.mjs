import assert from 'node:assert/strict'
import test from 'node:test'

import { findBrokenEmphasis, findFormWarnings, validatePostStructure } from './validate-post-structure.mjs'

const ids = (body) =>
  validatePostStructure(`---\ntitle: t\n---\n\n${body}\n`).map((v) => v.id)

test('passes the sample post shapes', () => {
  assert.deepEqual(
    ids([
      '## 챕터',
      '### 절',
      '**요점.** 이어지는 문장',
      '- **라벨**: 설명',
      '  - 한 단계 중첩',
      '1. 단계',
      ':::ref',
      '- [docs] [제목](https://example.com)',
      ':::',
    ].join('\n')),
    [],
  )
})

test('flags bold-only lines, numbered headings and separators', () => {
  assert.deepEqual(
    ids('**규칙 1. 배열로 쓴다.**\n\n### 1. 인라인 배열\n\n---\n\n<hr>'),
    ['bold-line', 'numbered-heading', 'separator', 'separator'],
  )
})

test('flags old label forms', () => {
  assert.deepEqual(
    ids('- **라벨** : 설명\n- **라벨.** 설명'),
    ['label-space-colon', 'label-period'],
  )
})

test('ignores code blocks and frontmatter', () => {
  assert.deepEqual(ids('```md\n# 제목\n---\n**굵게**\n```'), [])
})

test('flags a heading right before :::ref', () => {
  assert.deepEqual(ids('## 참고 자료\n\n:::ref\n:::'), ['heading-before-ref'])
})

test('counts list depth, not indentation of item paragraphs', () => {
  assert.deepEqual(ids('- 항목\n\n    항목 안 문단\n\n  - 중첩'), [])
  assert.deepEqual(ids('- 하나\n  - 둘\n    - 셋'), ['deep-nesting'])
})

test('flags :::ref items without a dash', () => {
  assert.deepEqual(ids(':::ref\n[docs] [제목](https://example.com)\n:::'), ['ref-item'])
})

test('allows a list item that opens with a bold sentence', () => {
  assert.deepEqual(ids('- **로직은 컴포넌트 밖으로 뺀다.** 순수 함수로 만든다'), [])
})

test('finds bold that CommonMark leaves as literal asterisks', () => {
  const lines = (md) => findBrokenEmphasis(md).map((v) => v.line)
  assert.deepEqual(lines('---\nlocale: ja\n---\n\n**決める。**ひとつ'), [5])
  assert.deepEqual(lines('**決める**。ひとつ\n\n`a ** b`\n\n```js\n2 ** 3\n```'), [])
})

const warns = (body) =>
  findFormWarnings(`---\ntitle: t\n---\n\n${body}\n`).map((w) => w.id)

test('form rules pass a post shaped like the sample', () => {
  assert.deepEqual(
    warns([
      '## 챕터',
      '**이 절의 판정이다.** 근거는 다음 문장이다.',
      '### 하위 주제 하나',
      '- **라벨**: 짧은 설명이다.',
      '### 하위 주제 둘',
      '본문이다.',
    ].join('\n')),
    [],
  )
})

test('flags a lone ###, ####, and long list items', () => {
  assert.deepEqual(
    warns('## 챕터\n\n### 혼자\n\n#### 작은 제목\n\n- 첫 문장이다. 둘째 문장이다. 셋째 문장이다.'),
    // lone-h3 는 절이 끝날 때 판정하므로 맨 뒤에 온다
    ['h4', 'long-list-item', 'lone-h3'],
  )
})

test('allows one bold sentence per ## and ignores list labels', () => {
  assert.deepEqual(warns('## 하나\n\n**판정이다.** 근거.\n\n- **라벨이다.**: 설명\n\n## 둘\n\n**또 판정이다.**'), [])
  assert.deepEqual(warns('## 하나\n\n**첫 판정이다.** 그리고 **둘째 판정이다.**'), ['bold-sentences'])
})

test('flags a long post with fewer than three ##', () => {
  const long = '가'.repeat(6100)
  assert.deepEqual(warns(`## 하나\n\n${long}\n\n## 둘\n\n본문이다.`), ['few-h2'])
  assert.deepEqual(warns(`## 하나\n\n${long}\n\n## 둘\n\n## 셋`), [])
})
