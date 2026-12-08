import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import { fromMarkdown } from 'mdast-util-from-markdown'

// docs/post-structure.md 의 역할표를 기계로 검사한다. 역할표는 한글 원문만 본다.
// 번역본은 validate-translations 가 원문과 구조를 맞추므로 따로 보지 않는다.
// 순서 없는 나열에 쓴 `1.` 처럼 판단이 필요한 것은 여기서 잡지 않는다.
// 볼드가 열리거나 닫히지 않아 `**` 가 글자로 남는 것은 로케일마다 다르게 깨지므로 전 로케일을 본다.

const RULES = [
  ['h1', /^# /u, '본문에 # 을 쓰지 않는다. 제목은 프론트매터 title 이다'],
  ['numbered-heading', /^#{2,4} +\d+[.)] /u, '소제목에 번호를 붙이지 않는다'],
  ['bold-line', /^\*\*[^*]+\*\*\s*$/u, '굵은 글씨만 있는 줄 대신 ### 이나 볼드 첫 문장을 쓴다'],
  ['separator', /^\s*(?:<hr\s*\/?>|---|\*\*\*|___)\s*$/u, '본문에 구분선을 쓰지 않는다'],
  ['star-marker', /^\s*\* /u, '목록 기호는 - 를 쓴다'],
  ['label-space-colon', /^\s*(?:-|\d+\.) \*\*[^*]+\*\* :/u, '라벨은 **라벨**: 로 쓴다. 콜론 앞을 띄우지 않는다'],
  // `- **문장이다.** 이어지는 문장` 처럼 볼드가 '다.' 로 끝나는 문장이면 라벨이 아니라 굵은 첫 문장이다.
  ['label-period', /^\s*(?:-|\d+\.) \*\*[^*]{1,30}(?<!다)\.\*\* /u, '라벨은 **라벨**: 로 쓴다. 마침표로 닫지 않는다'],
]

export function validatePostStructure(markdown) {
  const lines = markdown.split('\n')
  const violations = []
  let frontmatterFences = 0
  let fence = null
  let lastText = ''
  let listIndents = []
  let inRef = false

  lines.forEach((line, index) => {
    if (frontmatterFences < 2 && line.trim() === '---') {
      frontmatterFences += 1
      return
    }
    if (frontmatterFences < 2) return

    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/u)
    if (fenceMatch) {
      if (!fence) fence = fenceMatch[1][0]
      else if (fenceMatch[1][0] === fence) fence = null
      return
    }
    if (fence) return

    for (const [id, pattern, message] of RULES) {
      if (pattern.test(line)) violations.push({ line: index + 1, id, message })
    }
    if (inRef) {
      if (/^:::\s*$/u.test(line)) inRef = false
      else if (line.trim() && !/^- /u.test(line)) {
        // remark-ref 는 목록 항목만 링크 카드로 만든다. 하이픈이 없으면 평문 한 덩어리가 된다.
        violations.push({ line: index + 1, id: 'ref-item', message: ':::ref 항목은 - [docs] [제목](URL) 로 쓴다' })
      }
      return
    }
    if (/^:::ref\s*$/u.test(line)) inRef = true
    if (/^:::ref\s*$/u.test(line) && /^#{2,4} /u.test(lastText)) {
      violations.push({
        line: index + 1,
        id: 'heading-before-ref',
        message: ':::ref 앞에 소제목을 두지 않는다. 블록이 제목을 그린다',
      })
    }
    // 목록 항목의 들여쓰기를 쌓아 깊이를 잰다. 항목 안의 문단처럼 들여쓴 본문은 깊이로 세지 않는다.
    const item = line.match(/^(\s*)(?:[-*]|\d+\.) /u)
    if (item) {
      const indent = item[1].length
      while (listIndents.length && listIndents.at(-1) >= indent) listIndents.pop()
      if (listIndents.length >= 2) {
        violations.push({ line: index + 1, id: 'deep-nesting', message: '중첩 목록은 한 단계까지만 쓴다' })
      }
      listIndents.push(indent)
    } else if (line.trim() && !/^\s/u.test(line)) {
      listIndents = []
    }
    if (line.trim()) lastText = line
  })

  return violations
}

// `**決める。**ひとつ` 처럼 구두점 뒤에서 닫거나 `は**`code`**` 처럼 구두점 앞에서 열면
// CommonMark 가 강조로 읽지 않는다. 파싱한 뒤 코드와 HTML 을 뺀 텍스트에 남은 `**` 를 찾는다.
export function findBrokenEmphasis(markdown) {
  const frontmatter = markdown.match(/^---\n[\s\S]*?\n---\n/u)?.[0] ?? ''
  const body = frontmatter.replace(/[^\n]/gu, '') + markdown.slice(frontmatter.length)
  const lines = new Set()
  const walk = (node) => {
    if (node.type === 'code' || node.type === 'inlineCode' || node.type === 'html') return
    if (node.type === 'text' && node.value.includes('**')) lines.add(node.position.start.line)
    node.children?.forEach(walk)
  }
  walk(fromMarkdown(body))
  return [...lines].map((line) => ({
    line,
    id: 'broken-bold',
    message: '볼드가 렌더되지 않는다. 구두점을 ** 밖으로 내보낸다. 공백으로 때우지 않는다',
  }))
}

// docs/post-structure.md 의 "형식 규칙" 중 기계로 셀 수 있는 것. 판단이 섞여 있어서 실패가 아니라 경고로 낸다.
// --strict 를 주면 실패로 바꾼다. 2026-12-08 에 공개 글 37편을 다 맞춘 뒤 build 가 이 스위치로 돈다.
const LONG_POST_CHARS = 6000
const SENTENCE_END = /(?:다|요|까)[.?!](?=\s|$)|[.?!](?=\s|$)/gu

function plainText(line) {
  return line
    .replace(/`[^`]*`/gu, 'x')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/gu, '$1')
    .replace(/:term\[([^\]]*)\]\{[^}]*\}/gu, '$1')
}

export function findFormWarnings(markdown) {
  const frontmatter = markdown.match(/^---\n[\s\S]*?\n---\n/u)?.[0] ?? ''
  const offset = frontmatter.split('\n').length - 1
  const lines = markdown.slice(frontmatter.length).split('\n')
  const warnings = []
  const warn = (index, id, message) => warnings.push({ line: index + offset + 1, id, message })
  let fence = false
  let directive = 0
  let chars = 0
  let h2 = 0
  let section = { h3: [], boldSentences: 0 }
  const closeSection = () => {
    if (section.h3.length === 1) {
      warn(section.h3[0], 'lone-h3', '### 이 하나뿐이다. 나란한 하위 주제가 둘 이상일 때만 ### 을 연다')
    }
  }

  lines.forEach((line, index) => {
    if (/^\s*(`{3,}|~{3,})/u.test(line)) { fence = !fence; return }
    if (fence) return
    if (/^:{3,}(?:ref|original)\s*$/u.test(line)) { directive += 1; return }
    if (/^:{3,}\s*$/u.test(line)) { directive = Math.max(0, directive - 1); return }
    if (directive || /^:{3,}/u.test(line)) return

    if (/^## /u.test(line)) { closeSection(); h2 += 1; section = { h3: [], boldSentences: 0 }; return }
    if (/^### /u.test(line)) { section.h3.push(index); return }
    if (/^#### /u.test(line)) { warn(index, 'h4', '#### 을 쓰지 않는다. 그 절을 ### 이나 ## 으로 올린다'); return }
    if (/^\s*!\[/u.test(line) || /^\s*\|/u.test(line)) return

    const text = plainText(line)
    chars += text.replace(/\s/gu, '').length

    const item = text.match(/^\s*(?:-|\d+\.) (.*)$/u)
    if (item && (item[1].match(SENTENCE_END) ?? []).length > 2) {
      warn(index, 'long-list-item', '목록 항목이 두 문장을 넘는다. 문단으로 쓴다')
    }
    // 목록 라벨(- **라벨**: 설명)은 세지 않는다. 볼드 안이 문장으로 끝나면 판정 문장으로 센다.
    const body = item ? item[1].replace(/^\*\*[^*]+\*\*:/u, '') : text
    for (const match of body.matchAll(/\*\*([^*]+)\*\*/gu)) {
      if (!/(?:다|요|까)[.?!]?\s*$/u.test(match[1])) continue
      section.boldSentences += 1
      if (section.boldSentences === 2) {
        warn(index, 'bold-sentences', '한 절에 볼드 문장이 둘 이상이다. 절마다 판정 한 문장까지만 볼드로 쓴다')
      }
    }
  })
  closeSection()
  if (chars > LONG_POST_CHARS && h2 < 3) {
    warnings.push({ line: offset + 1, id: 'few-h2', message: `본문이 ${chars}자인데 ## 이 ${h2}개다. 6천 자가 넘으면 ## 을 셋 이상 둔다` })
  }
  return warnings
}

export async function validateAllPosts({ rootDirectory = process.cwd(), post } = {}) {
  const contentDirectory = path.join(rootDirectory, 'content')
  const entries = await readdir(contentDirectory, { withFileTypes: true })
  const results = []

  for (const entry of entries) {
    if (!entry.isDirectory() || !/^\d{6}$/u.test(entry.name)) continue
    if (post && entry.name !== post) continue
    const files = (await readdir(path.join(contentDirectory, entry.name)))
      .filter((name) => /^index(?:\.[\w-]+)?\.md$/u.test(name))
    for (const file of files) {
      const markdown = await readFile(path.join(contentDirectory, entry.name, file), 'utf8')
      const key = file === 'index.md' ? entry.name : `${entry.name}/${file}`
      const violations = file === 'index.md'
        ? [...validatePostStructure(markdown), ...findBrokenEmphasis(markdown)]
        : findBrokenEmphasis(markdown)
      for (const violation of violations) results.push({ post: key, ...violation })
    }
  }

  return results.sort((a, b) => a.post.localeCompare(b.post) || a.line - b.line)
}

// 형식 경고는 한글 원문만 본다. 비공개 글(ignore, draft)은 초고라서 세지 않는다.
export async function collectFormWarnings({ rootDirectory = process.cwd(), post } = {}) {
  const contentDirectory = path.join(rootDirectory, 'content')
  const entries = await readdir(contentDirectory, { withFileTypes: true })
  const results = []
  for (const entry of entries) {
    if (!entry.isDirectory() || !/^\d{6}$/u.test(entry.name)) continue
    if (post && entry.name !== post) continue
    let markdown
    try {
      markdown = await readFile(path.join(contentDirectory, entry.name, 'index.md'), 'utf8')
    } catch {
      continue
    }
    const frontmatter = markdown.match(/^---\n([\s\S]*?)\n---/u)?.[1] ?? ''
    if (/^categories:.*\bignore\b/mu.test(frontmatter) || /^draft:\s*true/mu.test(frontmatter)) continue
    for (const warning of findFormWarnings(markdown)) results.push({ post: entry.name, ...warning })
  }
  return results.sort((a, b) => a.post.localeCompare(b.post) || a.line - b.line)
}

async function main() {
  const postIndex = process.argv.indexOf('--post')
  const post = postIndex >= 0 ? process.argv[postIndex + 1] : undefined
  const strict = process.argv.includes('--strict')
  const results = await validateAllPosts({ post })
  const warnings = await collectFormWarnings({ post })

  for (const { post: key, line, id, message } of warnings) {
    console.log(`WARN ${key}:${line} ${id} ${message}`)
  }
  if (warnings.length) {
    const posts = new Set(warnings.map((w) => w.post)).size
    console.log(`형식 경고 ${warnings.length}개, ${posts}편 (docs/post-structure.md 의 형식 규칙)`)
    if (strict) process.exitCode = 1
  }

  if (results.length === 0) {
    console.log(post ? `Post structure for ${post} passed.` : 'All post structures passed.')
    return
  }

  for (const { post: key, line, id, message } of results) {
    console.error(`${key}:${line} ${id} ${message}`)
  }
  process.exitCode = 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main()
}
