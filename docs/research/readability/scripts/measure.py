"""두 집단의 글을 같은 블록 구조로 읽어 글마다 특징을 잰다.
입력: scratchpad/corpus/catalog.json, sample.json, jihoon-blog content/
출력: features.json (글마다 특징 값)"""
import json, re, sys, os, glob, subprocess, statistics as st
sys.path.insert(0, os.path.dirname(__file__)); from extract import from_md
import spacy
NLP = spacy.load('ko_core_news_md')
C, REPO = sys.argv[1], sys.argv[2]

SPLIT = re.compile(r'(?<=[.?!])\s+(?=[^\s])')
CONNECT = ['그런데', '하지만', '그러나', '그래서', '따라서', '그러므로', '즉', '또한', '또', '그리고', '다만', '물론', '이때', '예를 들어', '예를 들면', '반면', '결국', '게다가', '그러면', '그럼', '이렇게', '이처럼', '그렇다면', '한편', '특히', '먼저', '우선', '마지막으로', '사실', '그러니까', '왜냐하면', '그래도', '오히려', '대신']
DEMO = re.compile(r'(?:^|\s)(이|그|저|이런|그런|이러한|그러한|이렇게|그렇게|이것|그것|이건|그건|이게|그게|여기|거기|이는|그는)(?=\s|[이가은는을를의에도로])')
FP = re.compile(r'(?:^|\s)(필자|나는|내가|나의|저는|제가|저희|우리|우리는|우리가)(?=\s|[가는의를도])')
JUDGE = re.compile(r'(라고|다고|하다고) (본다|봅니다|생각한다|생각합니다|판단했다|판단한다)|것 같다|것 같습니다|라고 믿|좋다고|낫다|낫습니다|좋겠다')
READER = re.compile(r'여러분|독자|해 ?보자|살펴보자|알아보자|보시면|해보시|생각해 ?보자|하자\.|봅시다|보세요|하세요')
EXAMPLE = re.compile(r'예를 들어|예를 들면|가령|예컨대|이를테면|예시')
ENG = re.compile(r'[A-Za-z][A-Za-z0-9_.+#-]*')
NUM = re.compile(r'\d+(?:[.,]\d+)?')

def sents(text): return [s.strip() for s in SPLIT.split(text) if s.strip()]
def ending(s):
    s = re.sub(r'[\s"\'”’)\]]+$', '', s)
    if s.endswith('?'): return 'Q'
    s = s.rstrip('.!')
    return s[-2:] if s else ''
def eclass(s):
    e = ending(s)
    if e == 'Q': return 'Q'
    if e.endswith('다'): return 'DA'
    if e.endswith('죠') or e.endswith('요'): return 'YO'
    return 'ETC'  # 명사 종결, 문장 조각 등
def content_words(s):
    return set(w for w in re.findall(r'[가-힣]{2,}|[A-Za-z]{3,}', s))
def strip_josa(ws): return set(re.sub(r'(은|는|이|가|을|를|의|에|에서|로|으로|와|과|도|만|까지|부터|이다|입니다)$', '', w) for w in ws)

def features(blocks):
    paras = [b for b in blocks if b['t'] == 'p']
    if not paras: return None
    allp = [sents(b['x']) for b in paras]
    S = [s for ps in allp for s in ps]
    if len(S) < 30: return None
    L = [len(s.replace(' ', '')) for s in S]
    ends = [ending(s) for s in S]; cls = [eclass(s) for s in S]
    run = mx = 1
    for a, b in zip(ends, ends[1:]):
        run = run + 1 if (a == b and a not in ('', 'Q')) else 1; mx = max(mx, run)
    # 같은 종결이 세 번 이상 연달아 나오는 구간 수 / 100문장
    runs3 = 0; r = 1
    for a, b in zip(ends, ends[1:]):
        if a == b and a not in ('', 'Q'): r += 1
        else:
            runs3 += r >= 3; r = 1
    runs3 += r >= 3
    n = len(S)
    conn = sum(1 for s in S if any(s.startswith(c + ' ') or s.startswith(c + ',') for c in CONNECT))
    demo = sum(len(DEMO.findall(s)) for s in S)
    # 앞 문단 낱말을 받아 시작: 문단 첫 문장의 내용어가 앞 문단과 겹치거나 지시어/접속어로 시작
    link = 0; demo_start = 0
    for i in range(1, len(allp)):
        f = allp[i][0]; prev = strip_josa(content_words(' '.join(allp[i - 1])))
        if strip_josa(content_words(f)) & prev: link += 1
        if DEMO.match(f) or any(f.startswith(c) for c in CONNECT): demo_start += 1
    # 관형형 어미(etm)와 겹침: 한 명사구 앞에 관형절 둘 이상
    etm = 0; words = 0; stacked = 0
    for doc in NLP.pipe(S, batch_size=64):
        for t in doc:
            if t.is_punct: continue
            words += 1
            if 'etm' in t.tag_: etm += 1
        for t in doc:
            if sum(1 for c in t.children if c.dep_ == 'acl' or ('etm' in c.tag_)) >= 2: stacked += 1
    # 예시 없이 이어지는 추상 문단: 숫자, 코드, 영어, 예시 표지 없는 문단이 연달아 나오는 최대 길이
    abstract_run = mx_ab = 0
    for b, ps in zip(paras, allp):
        concrete = b['code'] or NUM.search(b['x']) or EXAMPLE.search(b['x']) or len(ENG.findall(b['x'])) >= 2
        abstract_run = 0 if concrete else abstract_run + 1; mx_ab = max(mx_ab, abstract_run)
    li = sum(1 for b in blocks if b['t'] == 'li'); h = sum(1 for b in blocks if b['t'] == 'h')
    first3 = ' '.join(S[:3])
    return {
        '문장수': n,
        '문장길이_중앙값': st.median(L), '문장길이_표준편차': round(st.pstdev(L), 1),
        '긴문장비율(60자+)': round(sum(l >= 60 for l in L) / n, 3),
        '짧은문장비율(15자-)': round(sum(l <= 15 for l in L) / n, 3),
        '같은종결_최대연속': mx, '같은종결3연속/100문장': round(100 * runs3 / n, 2),
        '다외종결비율': round(sum(c != 'DA' for c in cls) / n, 3),
        '질문문비율': round(cls.count('Q') / n, 3),
        '문단당문장수_중앙값': st.median(len(ps) for ps in allp),
        '한문장문단비율': round(sum(len(ps) == 1 for ps in allp) / len(allp), 3),
        '5문장이상문단비율': round(sum(len(ps) >= 5 for ps in allp) / len(allp), 3),
        '문두접속어비율': round(conn / n, 3),
        '지시어/문장': round(demo / n, 3),
        '앞문단낱말받기비율': round(link / max(1, len(allp) - 1), 3),
        '지시어접속어로시작한문단비율': round(demo_start / max(1, len(allp) - 1), 3),
        '관형형어미/1천어절': round(1000 * etm / words, 1),
        '관형절겹침/100문장': round(100 * stacked / n, 2),
        '인라인코드/문장': round(sum(b['code'] for b in paras) / n, 3),
        '괄호/문장': round(sum(s.count('(') for s in S) / n, 3),
        '영어낱말/문장': round(sum(len(ENG.findall(s)) for s in S) / n, 3),
        '숫자/문장': round(sum(len(NUM.findall(s)) for s in S) / n, 3),
        '숫자3개이상문장비율': round(sum(len(NUM.findall(s)) >= 3 for s in S) / n, 3),
        '예시표지/100문장': round(100 * sum(bool(EXAMPLE.search(s)) for s in S) / n, 2),
        '구체물없는문단_최대연속': mx_ab,
        '1인칭/100문장': round(100 * sum(len(FP.findall(s)) for s in S) / n, 2),
        '판단문/100문장': round(100 * sum(bool(JUDGE.search(s)) for s in S) / n, 2),
        '독자호명/100문장': round(100 * sum(bool(READER.search(s)) for s in S) / n, 2),
        '목록항목/문단': round(li / len(paras), 3),
        '문단/소제목': round(len(paras) / max(1, h), 1),
        '첫3문장_독자호명또는이글': int(bool(re.search(r'이 글|이번 (포스팅|글)|여러분|독자|소개합니다|살펴보|다룬다|다룹니다', first3))),
    }

out = []
cat = {(r['src'], r['id']): r for r in json.load(open(f'{C}/catalog.json'))}
for src, ids in json.load(open(f'{C}/sample.json')).items():
    for i in ids:
        r = cat[(src, i)]; f = features(r['blocks'])
        if f: out.append(dict(group='좋은글', src=src, id=i, title=r['title'], url=r['url'], date=r['date'], **f))
def public(t):
    fm = t.split('---')[1] if t.startswith('---') else ''
    m = re.search(r'categories:(.*?)(?:\n\w|\Z)', fm, re.S)
    return not (m and 'ignore' in m.group(1)) and not re.search(r'^draft:\s*true', fm, re.M)
for f in sorted(glob.glob(f'{REPO}/content/*/index.md')):
    t = open(f).read(); pid = f.split('/')[-2]
    if not public(t): continue
    title = re.search(r'^title:\s*"?(.*?)"?$', t, re.M)
    v = features(from_md(t))
    if v: out.append(dict(group='jihoon현재', src='jihoon', id=pid, title=title.group(1) if title else '', **v))
for pid, sha in [('240706', 'c8c5e36'), ('240818', 'c8c5e36'), ('241201', 'c8c5e36'), ('250520', '2dfab21')]:
    t = subprocess.run(['git', '-C', REPO, 'show', f'{sha}:content/{pid}/index.md'], capture_output=True, text=True).stdout
    v = features(from_md(t))
    if v: out.append(dict(group='첫원고', src='jihoon', id=pid, **v))
json.dump(out, open(f'{C}/features.json', 'w'), ensure_ascii=False, indent=1)
from collections import Counter; print(Counter(o['group'] for o in out))
