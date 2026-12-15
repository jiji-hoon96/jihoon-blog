import assert from 'node:assert/strict'
import test from 'node:test'

import { createVerify, generateKeyPairSync } from 'node:crypto'

import { fetchCruxHistory, rate, summarizeCrux } from './crux.mjs'
import { getAccessToken, queryVitals, summarizeVitals, yesterdayInSeoul } from './ga4-vitals.mjs'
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
  assert.match(report.body, /\| https:\/\/hooninedev.com \| CrUX \| 데이터 없음 \|/u)
})

test('field metrics render as a table and never count as actionable', () => {
  const report = renderReport({ problems: [], checkedAt: 'now', pageCount: 1, crux: [summarizeCrux('https://toss.im', history)] })
  assert.equal(report.actionable, 0)
  assert.match(report.body, /\| https:\/\/toss.im \| CrUX \| 2026-11-28 \| 2,600 ms \(1,550 ms\) 개선 필요 \| 87 ms \(90 ms\) 좋음 \| 0.3 \(0.03\) 나쁨 \|/u)
})

test('GA4 rows become the same row shape, with CLS scaled back and sample counts kept', () => {
  const rows = [
    { metric: 'LCP', win: 'latest', n: 40, p75: 1800, lastDay: '2026-12-03' },
    { metric: 'LCP', win: 'before', n: 35, p75: 2600, lastDay: '2026-11-05' },
    { metric: 'CLS', win: 'latest', n: 38, p75: 120, lastDay: '2026-12-02' },
  ]
  const summary = summarizeVitals('https://hooninedev.com', rows)
  assert.equal(summary.source, 'GA4')
  assert.equal(summary.lastDate, '2026-12-03')
  assert.deepEqual(
    summary.metrics.map(({ label, latest, before, rating, samples }) => [label, latest, before, rating, samples]),
    [['LCP', 1800, 2600, 'good', 40], ['CLS', 0.12, null, 'needs-improvement', 38]],
  )
  const report = renderReport({ problems: [], checkedAt: 'now', pageCount: 1, crux: [summary] })
  assert.match(report.body, /\| https:\/\/hooninedev.com \| GA4 \| 2026-12-03 \| 1,800 ms \(2,600 ms\) 좋음 n=40 \| 없음 \| 0.12 개선 필요 n=38 \|/u)
  assert.equal(report.actionable, 0)
})

test('the Korea row counts only Korea rows and old rows without a scope stay in the full row', () => {
  const rows = [
    { metric: 'LCP', win: 'latest', n: 228, p75: 3124, lastDay: '2026-12-13' },
    { metric: 'LCP', win: 'latest', n: 116, p75: 2400, lastDay: '2026-12-13', scope: 'korea' },
  ]
  const all = summarizeVitals('https://hooninedev.com', rows)
  const korea = summarizeVitals('https://hooninedev.com', rows, 'korea')
  assert.deepEqual([all.source, all.metrics[0].samples, all.metrics[0].rating], ['GA4', 228, 'needs-improvement'])
  assert.deepEqual([korea.source, korea.metrics[0].samples, korea.metrics[0].rating], ['GA4 한국', 116, 'good'])
  const report = renderReport({ problems: [], checkedAt: 'now', pageCount: 1, crux: [all, korea] })
  assert.match(report.body, /\| https:\/\/hooninedev.com \| GA4 한국 \| 2026-12-13 \| 2,400 ms 좋음 n=116 \| 없음 \| 없음 \|/u)
})

test('before the first export the dataset is missing and the row says no data', async () => {
  const fetchImpl = async () => ({ status: 404, ok: false })
  assert.equal(await queryVitals({ token: 't', endDay: '2026-12-03', fetchImpl }), null)
  assert.equal(summarizeVitals('https://hooninedev.com', null).lastDate, null)
})

test('the BigQuery query runs in Seoul with the end day as a DATE parameter', async () => {
  let sent
  const fetchImpl = async (url, init) => {
    sent = JSON.parse(init.body)
    return { status: 200, ok: true, json: async () => ({ jobComplete: true, rows: [{ f: [{ v: 'INP' }, { v: 'latest' }, { v: '12' }, { v: '96' }, { v: '2026-12-03' }, { v: 'korea' }] }] }) }
  }
  const rows = await queryVitals({ token: 't', endDay: '2026-12-03', fetchImpl })
  assert.equal(sent.location, 'asia-northeast3')
  assert.deepEqual(sent.queryParameters[0].parameterValue, { value: '2026-12-03' })
  assert.deepEqual(rows, [{ metric: 'INP', win: 'latest', n: 12, p75: 96, lastDay: '2026-12-03', scope: 'korea' }])
})

test('yesterday is computed in Seoul time, not UTC', () => {
  assert.equal(yesterdayInSeoul(new Date('2026-12-03T15:30:00Z')), '2026-12-03')
  assert.equal(yesterdayInSeoul(new Date('2026-12-03T14:30:00Z')), '2026-12-02')
})

test('the token request carries a JWT the service account key actually signed', async () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
  let assertion
  const fetchImpl = async (url, init) => {
    assertion = new URLSearchParams(init.body.toString()).get('assertion')
    return { ok: true, json: async () => ({ access_token: 'tok' }) }
  }
  const pem = privateKey.export({ type: 'pkcs8', format: 'pem' })
  assert.equal(await getAccessToken({ email: 'sa@x.iam', privateKey: pem, fetchImpl, now: 0 }), 'tok')
  const [header, claims, signature] = assertion.split('.')
  assert.equal(JSON.parse(Buffer.from(claims, 'base64url')).iss, 'sa@x.iam')
  assert.ok(createVerify('RSA-SHA256').update(`${header}.${claims}`).verify(publicKey, signature, 'base64url'))
})

test('an empty run says so instead of rendering nothing', () => {
  const report = renderReport({ problems: [], checkedAt: 'now', pageCount: 10 })
  assert.equal(report.actionable, 0)
  assert.match(report.body, /고칠 항목이 없다/u)
})
