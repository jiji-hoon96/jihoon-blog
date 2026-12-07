"""앞 문단 낱말 받기에서 주제어를 뺀다: 제목의 낱말과 글 전체 빈도 상위 5개 내용어를 양쪽에서 지운다."""
import json, sys, os, re, statistics as st, collections
sys.path.insert(0, os.path.dirname(__file__)); from extract import from_md
from measure_lite import sents, content_words, strip_josa
C, REPO = sys.argv[1], sys.argv[2]
F = json.load(open(f'{C}/features.json')); cat = {(r['src'], r['id']): r for r in json.load(open(f'{C}/catalog.json'))}
out = collections.defaultdict(list)
for o in F:
    if o['group'] == '첫원고': continue
    B = cat[(o['src'], o['id'])]['blocks'] if o['group'] == '좋은글' else from_md(open(f"{REPO}/content/{o['id']}/index.md").read())
    P = [x for x in (sents(b['x']) for b in B if b['t'] == 'p' and re.search(r'[.?!다요죠]\W*$', b['x'])) if x]
    cnt = collections.Counter(w for p in P for s in p for w in strip_josa(content_words(s)))
    stop = set(w for w, _ in cnt.most_common(5)) | strip_josa(content_words(o.get('title', '')))
    for topk, label in [(stop, 'top5+제목'), (stop | set(w for w, _ in cnt.most_common(15)), 'top15+제목')]:
        hit = sum(bool((strip_josa(content_words(P[i][0])) - topk) & (strip_josa(content_words(' '.join(P[i - 1]))) - topk)) for i in range(1, len(P)))
        last = sum(bool((strip_josa(content_words(P[i][0])) - topk) & (strip_josa(content_words(P[i - 1][-1])) - topk)) for i in range(1, len(P)))
        out[(o['src'], label)].append((hit / (len(P) - 1), last / (len(P) - 1)))
for k, v in sorted(out.items()):
    print(k, len(v), '앞문단전체', round(st.median(x[0] for x in v), 3), '앞문단마지막문장', round(st.median(x[1] for x in v), 3))
