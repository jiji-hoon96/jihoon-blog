/**
 * GA4 의 BigQuery 내보내기에서 이 블로그의 web_vitals 이벤트를 읽어 p75 를 계산한다.
 *
 * CrUX 에는 이 블로그 데이터가 없다(방문자가 공개 기준에 못 미친다). 그래서 WebVitalsReporter 가
 * GA4 로 보내는 값을 원본으로 읽는다. GA4 화면과 Data API 는 평균만 주고 백분위를 주지 않는다.
 *
 * - 내보내기는 2026-12-03 에 켰다. 프로젝트 jihoonblog, 데이터 세트 analytics_427941084, 서울 리전
 * - 결제 계정이 없는 sandbox 라 테이블은 60일 뒤 사라진다. 그래서 4주 전 비교는 56일치가 쌓인 뒤에만 나온다
 * - CLS 는 WebVitalsReporter 가 1000 을 곱해 보낸다. 여기서 되돌린다
 * - 같은 페이지 경험(metric_id)이 두 번 보고되면 큰 값 하나만 센다
 * - 전체와 한국만 두 벌을 낸다. 독자의 97% 가 한국인데 해외 데스크톱 봇(2026-12 싱가포르 Windows Chrome
 *   50명이 한 번씩)이 전체 LCP p75 를 "개선 필요"로 끌어올렸다. 전체를 버리면 실제 해외 독자도 사라지므로 둘 다 둔다
 *
 * monitor.yml 은 패키지를 설치하지 않으므로 인증은 node:crypto 로 직접 서명한다.
 */
import { createSign } from 'node:crypto'

import { CRUX_METRICS, rate } from './crux.mjs'

export const GA4_PROJECT = 'jihoonblog'
export const GA4_DATASET = 'analytics_427941084'
const LOCATION = 'asia-northeast3'

const LABEL_TO_METRIC = {
  LCP: 'largest_contentful_paint',
  INP: 'interaction_to_next_paint',
  CLS: 'cumulative_layout_shift',
}

const base64url = value => Buffer.from(value).toString('base64url')

export async function getAccessToken({ email, privateKey, fetchImpl = fetch, now = Date.now() }) {
  const iat = Math.floor(now / 1000)
  const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const claims = base64url(JSON.stringify({
    iss: email,
    scope: 'https://www.googleapis.com/auth/bigquery',
    aud: 'https://oauth2.googleapis.com/token',
    iat,
    exp: iat + 3600,
  }))
  const signature = createSign('RSA-SHA256').update(`${header}.${claims}`).sign(privateKey, 'base64url')
  const response = await fetchImpl('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${header}.${claims}.${signature}`,
    }),
  })
  if (!response.ok) throw new Error(`Google 토큰 ${response.status}: ${(await response.text()).slice(0, 200)}`)
  return (await response.json()).access_token
}

/**
 * 어제(KST)까지 28일을 latest, 그 앞 28일을 before 로 나눠 지표별 표본 수와 p75 를 낸다.
 * events_* 는 intraday 테이블과도 맞지만 스트리밍을 켜지 않았고, 접미사 범위가 숫자라 걸러진다.
 */
export const VITALS_SQL = `
WITH raw AS (
  SELECT
    user_pseudo_id,
    geo.country = 'South Korea' AS korea,
    PARSE_DATE('%Y%m%d', event_date) AS day,
    (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'event_label') AS metric,
    (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'metric_id') AS metric_id,
    (SELECT COALESCE(CAST(value.int_value AS FLOAT64), value.double_value, value.float_value)
       FROM UNNEST(event_params) WHERE key = 'value') AS v
  FROM \`${GA4_PROJECT}.${GA4_DATASET}.events_*\`
  WHERE event_name = 'web_vitals'
    AND _TABLE_SUFFIX BETWEEN FORMAT_DATE('%Y%m%d', DATE_SUB(@end_day, INTERVAL 55 DAY))
                          AND FORMAT_DATE('%Y%m%d', @end_day)
),
experiences AS (
  SELECT metric, MAX(day) AS day, MAX(v) AS v, LOGICAL_OR(korea) AS korea
  FROM raw
  WHERE metric IN ('LCP', 'INP', 'CLS') AND v IS NOT NULL
  GROUP BY user_pseudo_id, metric_id, metric
),
scoped AS (
  SELECT 'all' AS scope, * FROM experiences
  UNION ALL
  SELECT 'korea' AS scope, * FROM experiences WHERE korea
)
SELECT
  metric,
  IF(day > DATE_SUB(@end_day, INTERVAL 28 DAY), 'latest', 'before') AS win,
  COUNT(*) AS n,
  APPROX_QUANTILES(v, 100)[OFFSET(75)] AS p75,
  FORMAT_DATE('%Y-%m-%d', MAX(day)) AS last_day,
  scope
FROM scoped
GROUP BY scope, metric, win
`

/** 데이터 세트가 아직 없으면(첫 내보내기 전) null 을 돌려준다 */
export async function queryVitals({ token, endDay, fetchImpl = fetch }) {
  const response = await fetchImpl(`https://bigquery.googleapis.com/bigquery/v2/projects/${GA4_PROJECT}/queries`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: VITALS_SQL,
      useLegacySql: false,
      location: LOCATION,
      timeoutMs: 60000,
      parameterMode: 'NAMED',
      queryParameters: [{ name: 'end_day', parameterType: { type: 'DATE' }, parameterValue: { value: endDay } }],
    }),
  })
  if (response.status === 404) return null
  if (!response.ok) throw new Error(`BigQuery ${response.status}: ${(await response.text()).slice(0, 300)}`)
  const body = await response.json()
  if (!body.jobComplete) throw new Error('BigQuery 쿼리가 60초 안에 끝나지 않았다')
  return (body.rows ?? []).map(({ f }) => ({
    metric: f[0].v,
    win: f[1].v,
    n: Number(f[2].v),
    p75: Number(f[3].v),
    lastDay: f[4].v,
    scope: f[5]?.v ?? 'all',
  }))
}

const SCOPE_SOURCE = { all: 'GA4', korea: 'GA4 한국' }

/** crux.mjs 의 summarizeCrux 와 같은 모양으로 만든다. 표본 수를 함께 싣는다 */
export function summarizeVitals(origin, allRows, scope = 'all') {
  const source = SCOPE_SOURCE[scope]
  const rows = allRows?.filter(row => (row.scope ?? 'all') === scope)
  if (!rows?.length) return { origin, source, lastDate: null, metrics: [] }
  const metrics = []
  let lastDate = null
  for (const [label, metric] of Object.entries(LABEL_TO_METRIC)) {
    const latest = rows.find(row => row.metric === label && row.win === 'latest')
    if (!latest) continue
    const before = rows.find(row => row.metric === label && row.win === 'before')
    const scale = label === 'CLS' ? value => value / 1000 : value => value
    const value = scale(latest.p75)
    if (!lastDate || latest.lastDay > lastDate) lastDate = latest.lastDay
    metrics.push({
      metric,
      label,
      unit: CRUX_METRICS[metric].unit,
      latest: value,
      before: before ? scale(before.p75) : null,
      rating: rate(metric, value),
      samples: latest.n,
    })
  }
  return { origin, source, lastDate, metrics }
}

/** 한국 시각 기준 어제. 매일 내보내기는 하루가 끝난 뒤에 들어온다 */
export function yesterdayInSeoul(now = new Date()) {
  const seoul = new Date(now.getTime() + 9 * 3600 * 1000)
  seoul.setUTCDate(seoul.getUTCDate() - 1)
  return seoul.toISOString().slice(0, 10)
}
