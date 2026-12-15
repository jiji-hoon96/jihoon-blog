/**
 * CrUX History API 로 origin 별 실제 사용자 성능(p75)을 읽는다.
 *
 * CrUX 는 Chrome 사용자가 일정 수 이상 방문한 origin 만 공개한다. 이 블로그와 nuridanews.com 은
 * 2026-12-02 조회에서 둘 다 404(데이터 없음)였다. 그래서 비교 기준으로 toss.im 을 같이 본다.
 *
 * 값은 28일 이동 창이고 주 단위로 한 점씩 쌓인다. History API 는 25점을 돌려주므로
 * 몇 주를 기다리지 않아도 4주 전과 비교할 수 있다.
 *
 * 이 결과는 고칠 거리(problems)로 넘기지 않는다. 남의 사이트 값이 들어 있고,
 * 넘기면 monitor.yml 의 수정 단계가 그것을 고치려 든다.
 */

const ENDPOINT = 'https://chromeuxreport.googleapis.com/v1/records:queryHistoryRecord'

export const DEFAULT_CRUX_ORIGINS = ['https://hooninedev.com', 'https://nuridanews.com', 'https://toss.im']

/** web.dev 의 Core Web Vitals 기준. good 이하면 좋음, poor 초과면 나쁨 */
export const CRUX_METRICS = {
  largest_contentful_paint: { label: 'LCP', good: 2500, poor: 4000, unit: 'ms' },
  interaction_to_next_paint: { label: 'INP', good: 200, poor: 500, unit: 'ms' },
  cumulative_layout_shift: { label: 'CLS', good: 0.1, poor: 0.25, unit: '' },
}

/** 4점 전이 4주 전이다(주 단위로 한 점) */
const WEEKS_BACK = 4

export async function fetchCruxHistory({ origin, key, fetchImpl = fetch }) {
  const response = await fetchImpl(`${ENDPOINT}?key=${key}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ origin, metrics: Object.keys(CRUX_METRICS) }),
  })
  if (response.status === 404) return null
  if (!response.ok) {
    throw new Error(`CrUX API ${response.status}: ${(await response.text()).slice(0, 200)}`)
  }
  return (await response.json()).record
}

const toDate = ({ year, month, day }) =>
  `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`

export function rate(metric, value) {
  const { good, poor } = CRUX_METRICS[metric]
  if (value <= good) return 'good'
  if (value <= poor) return 'needs-improvement'
  return 'poor'
}

/** 기록이 없으면(404) 값 없이 origin 만 남긴다 */
export function summarizeCrux(origin, record) {
  if (!record) return { origin, source: 'CrUX', lastDate: null, metrics: [] }
  const periods = record.collectionPeriods
  const metrics = []
  for (const [metric, spec] of Object.entries(CRUX_METRICS)) {
    const p75s = record.metrics[metric]?.percentilesTimeseries?.p75s
    if (!p75s) continue
    const values = p75s.map(value => (value == null ? null : Number(value)))
    const latest = values.at(-1)
    if (latest == null) continue
    const before = values.at(-1 - WEEKS_BACK) ?? null
    metrics.push({ metric, label: spec.label, unit: spec.unit, latest, before, rating: rate(metric, latest) })
  }
  return { origin, source: 'CrUX', lastDate: toDate(periods.at(-1).lastDate), metrics }
}

const RATING_LABEL = { good: '좋음', 'needs-improvement': '개선 필요', poor: '나쁨' }

const format = (value, unit) => (unit ? `${Math.round(value).toLocaleString('en-US')} ${unit}` : String(value))

export function renderCrux(summaries) {
  const lines = [
    `## 실제 사용자 성능 (p75)`,
    '',
    '28일 창의 75번째 백분위다. 괄호 안은 4주 전 값이다. CrUX 는 Google 이 공개하는 Chrome 사용자 값이고,',
    'GA4 는 이 블로그가 직접 모은 값이고 n 은 표본 수다. GA4 한국은 그중 한국 방문만 센 값이다.',
    '고칠 항목 수에는 세지 않는다.',
    '',
    '| origin | 출처 | 기준일 | LCP | INP | CLS |',
    '|---|---|---|---|---|---|',
  ]
  for (const { origin, source = 'CrUX', lastDate, metrics } of summaries) {
    if (!lastDate) {
      lines.push(`| ${origin} | ${source} | 데이터 없음 | | | |`)
      continue
    }
    const cells = Object.values(CRUX_METRICS).map(spec => {
      const item = metrics.find(m => m.label === spec.label)
      if (!item) return '없음'
      const before = item.before == null ? '' : ` (${format(item.before, item.unit)})`
      const samples = item.samples == null ? '' : ` n=${item.samples}`
      return `${format(item.latest, item.unit)}${before} ${RATING_LABEL[item.rating]}${samples}`
    })
    lines.push(`| ${origin} | ${source} | ${lastDate} | ${cells.join(' | ')} |`)
  }
  lines.push('')
  return lines.join('\n')
}
