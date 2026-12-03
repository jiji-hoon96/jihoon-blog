import assert from 'node:assert/strict'
import test from 'node:test'

import { fetchCruxHistory, rate, summarizeCrux } from './crux.mjs'
import { renderReport } from './report.mjs'
import { findSeoProblems, inspectPage } from './seo.mjs'
import { toSentryProblems } from './sentry.mjs'

const ORIGIN = 'https://hooninedev.com'
const page = (path, overrides = {}) => ({
  url: `${ORIGIN}${path}`,
  status: 200,
  robots: 'index, follow',
  description: '설'.repeat(120),
  title: '제목',
  canonical: `${ORIGIN}${path}`,
  h1Count: 1,
  ...overrides,
})
const codes = problems => problems.map(item => `${item.code} ${new URL(item.url).pathname}`)

test('reads the fields the checks need from rendered HTML', () => {
  const html = '<title>A &amp; B</title><meta name="description" content="설명 &#x27;x&#x27;"/>'
    + '<meta name="robots" content="noindex, follow"/><link rel="canonical" href="https://hooninedev.com/a"/>'
    + '<h1 class="x">제목</h1><a href="/posts/AI">AI</a>'
  assert.deepEqual(inspectPage(html), {
    robots: 'noindex, follow',
    description: "설명 'x'",
    title: 'A & B',
    canonical: 'https://hooninedev.com/a',
    h1Count: 1,
    links: ['/posts/AI'],
  })
})

test('a healthy indexable page in the sitemap has no problems', () => {
  assert.deepEqual(findSeoProblems({ pages: [page('/')], sitemapUrls: [`${ORIGIN}/`], origin: ORIGIN }), [])
})

test('single-post category noindex is expected, other noindex is not', () => {
  const problems = findSeoProblems({
    pages: [
      page('/posts/%ED%9A%8C%EA%B3%A0', { robots: 'noindex, follow' }),
      page('/ja/posts/AI', { robots: 'noindex, follow' }),
      page('/260723', { robots: 'noindex, nofollow' }),
    ],
    sitemapUrls: [],
    origin: ORIGIN,
  })
  assert.deepEqual(codes(problems), ['unexpected-noindex /260723'])
})

test('flags short descriptions with the Ahrefs threshold, counted in code points', () => {
  const problems = findSeoProblems({
    pages: [page('/a', { description: '설'.repeat(109) }), page('/b', { description: '설'.repeat(110) })],
    sitemapUrls: [`${ORIGIN}/a`, `${ORIGIN}/b`],
    origin: ORIGIN,
  })
  assert.deepEqual(codes(problems), ['description-too-short /a'])
})

test('flags sitemap entries nothing links to, and noindex pages in the sitemap', () => {
  const problems = findSeoProblems({
    pages: [page('/posts/AI', { robots: 'noindex, follow' })],
    sitemapUrls: [`${ORIGIN}/posts/AI`, `${ORIGIN}/guestbook`],
    origin: ORIGIN,
  })
  assert.deepEqual(codes(problems), ['noindex-in-sitemap /posts/AI', 'sitemap-orphan /guestbook'])
})

test('broken links and redirects stop further checks on that URL', () => {
  const problems = findSeoProblems({
    pages: [page('/gone', { status: 404, robots: undefined }), page('/ko', { status: 307, robots: undefined, location: '/' })],
    sitemapUrls: [],
    origin: ORIGIN,
  })
  assert.deepEqual(codes(problems), ['broken-link /gone', 'internal-redirect /ko'])
})

test('the report counts only items missing from the previous run as fresh', () => {
  const problems = [
    ...toSentryProblems([{ shortId: 'JIHOON-BLOG-A', title: 'x', culprit: 'y', count: '3', lastSeen: '2026-10-26T00:00:00Z', permalink: 'https://s/1' }]),
    { severity: 'warning', code: 'description-too-short', url: `${ORIGIN}/a`, detail: '100자', key: 'seo:description-too-short:https://hooninedev.com/a' },
  ]
  const report = renderReport({ problems, previousKeys: ['sentry:JIHOON-BLOG-A'], checkedAt: 'now', pageCount: 1 })
  assert.equal(report.actionable, 2)
  assert.equal(report.fresh, 1)
  assert.match(report.body, /<!-- monitor-keys: sentry:JIHOON-BLOG-A seo:description-too-short:https:\/\/hooninedev.com\/a -->/u)
})

const period = day => ({ firstDate: { year: 2026, month: 11, day: 1 }, lastDate: { year: 2026, month: 11, day } })
const history = {
  collectionPeriods: [21, 22, 23, 24, 25, 28].map(period),
  metrics: {
    largest_contentful_paint: { percentilesTimeseries: { p75s: [1500, 1550, 1560, 1570, 1580, 2600] } },
    interaction_to_next_paint: { percentilesTimeseries: { p75s: [null, 90, 90, 88, 87, 87] } },
    cumulative_layout_shift: { percentilesTimeseries: { p75s: ['0.03', '0.03', '0.02', '0.02', '0.02', '0.3'] } },
  },
}

test('rates p75 against the Core Web Vitals thresholds, boundaries included in the better bucket', () => {
  assert.equal(rate('largest_contentful_paint', 2500), 'good')
  assert.equal(rate('largest_contentful_paint', 2501), 'needs-improvement')
  assert.equal(rate('interaction_to_next_paint', 501), 'poor')
  assert.equal(rate('cumulative_layout_shift', 0.1), 'good')
})

test('summarizes the latest week against four weeks earlier and parses string CLS', () => {
  const summary = summarizeCrux('https://toss.im', history)
  assert.equal(summary.lastDate, '2026-11-28')
  assert.deepEqual(
    summary.metrics.map(({ label, latest, before, rating }) => [label, latest, before, rating]),
    [['LCP', 2600, 1550, 'needs-improvement'], ['INP', 87, 90, 'good'], ['CLS', 0.3, 0.03, 'poor']],
  )
})

test('an origin without CrUX data is kept as an empty row, not an error', async () => {
  const fetchImpl = async () => ({ status: 404, ok: false })
  assert.equal(await fetchCruxHistory({ origin: 'https://hooninedev.com', key: 'k', fetchImpl }), null)
  const report = renderReport({ problems: [], checkedAt: 'now', pageCount: 1, crux: [summarizeCrux('https://hooninedev.com', null)] })
  assert.equal(report.actionable, 0)
  assert.match(report.body, /\| https:\/\/hooninedev.com \| 데이터 없음 \|/u)
})

test('field metrics render as a table and never count as actionable', () => {
  const report = renderReport({ problems: [], checkedAt: 'now', pageCount: 1, crux: [summarizeCrux('https://toss.im', history)] })
  assert.equal(report.actionable, 0)
  assert.match(report.body, /\| https:\/\/toss.im \| 2026-11-28 \| 2,600 ms \(1,550 ms\) 개선 필요 \| 87 ms \(90 ms\) 좋음 \| 0.3 \(0.03\) 나쁨 \|/u)
})

test('an empty run says so instead of rendering nothing', () => {
  const report = renderReport({ problems: [], checkedAt: 'now', pageCount: 10 })
  assert.equal(report.actionable, 0)
  assert.match(report.body, /고칠 항목이 없다/u)
})
