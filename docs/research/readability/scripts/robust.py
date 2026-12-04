"""교란 점검: (1) 앞 문단 낱말 받기를 앞 문단의 마지막 문장 하나로만 잰다(문단 길이 영향 제거)
(2) 같은 종결 반복을 마지막 세 글자로 잰다(「니다」만 반복되는 합니다체 효과를 줄인다)
(3) 첫 문장 길이를 맞춘다: 첫 문장 앞 30자만 써서 낱말 받기"""
import json, sys, os, re, glob, statistics as st
sys.path.insert(0, os.path.dirname(__file__)); from extract import from_md
from measure_lite import sents, content_words, strip_josa, ending
C, REPO = sys.argv[1], sys.argv[2]
F = json.load(open(f'{C}/features.json'))
cat = {(r['src'], r['id']): r for r in json.load(open(f'{C}/catalog.json'))}
def blocks_of(o):
    if o['group'] == '좋은글': return cat[(o['src'], o['id'])]['blocks']
    if o['group'] == 'jihoon현재': return from_md(open(f"{REPO}/content/{o['id']}/index.md").read())
    return None
res = {}
for o in F:
    b = blocks_of(o)
    if not b: continue
    P = [sents(x['x']) for x in b if x['t'] == 'p']; P = [p for p in P if p]
    a = c = 0
    for i in range(1, len(P)):
        last = strip_josa(content_words(P[i - 1][-1]))
        a += bool(strip_josa(content_words(P[i][0])) & last)
        c += bool(strip_josa(content_words(P[i][0][:30])) & strip_josa(content_words(' '.join(P[i - 1]))))
    S = [s for p in P for s in p]
    e3 = [re.sub(r'[\s"\'”’)\]]+$', '', s).rstrip('.!?')[-3:] for s in S]
    r = 1; runs = 0
    for x, y in zip(e3, e3[1:]):
        if x == y: r += 1
        else: runs += r >= 3; r = 1
    runs += r >= 3
    hap = sum(s.rstrip('.!? ').endswith('니다') for s in S) / len(S)
    res.setdefault(o['group'], []).append((o['src'], a / (len(P) - 1), c / (len(P) - 1), 100 * runs / len(S), hap))
for g, v in res.items():
    for src in sorted(set(x[0] for x in v)):
        w = [x for x in v if x[0] == src]
        print(g, src, len(w), '앞문단마지막문장받기', round(st.median(x[1] for x in w), 3), '첫30자받기', round(st.median(x[2] for x in w), 3), '세글자종결3연속/100', round(st.median(x[3] for x in w), 2), '합니다체비율', round(st.median(x[4] for x in w), 2))
