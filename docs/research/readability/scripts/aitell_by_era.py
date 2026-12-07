import json, sys, re, glob, os, statistics as st
sys.path.insert(0, os.path.expanduser('~/.claude/skills/korean-voice')); sys.path.insert(0, os.path.dirname(__file__))
from detect import scan
from extract import from_md
def to_text(blocks): return '\n\n'.join(('## ' + b['x']) if b['t'] == 'h' else (b['x'] if b['t'] != 'q' else '') for b in blocks)
def rate(blocks):
    hits, n, _ = scan(to_text(blocks)); s = sum(1 for h in hits if h[1] == '강'); return s, n
cat = json.load(open(sys.argv[1])); rows = {}
for r in cat:
    if r['ko'] < 0.6 or r['chars'] < 5000: continue
    y = int(r['date'][:4] or 0); era = '~2022' if y <= 2022 else ('2023-24' if y <= 2024 else '2025-26')
    rows.setdefault((r['src'], era), []).append(rate(r['blocks']))
J = os.path.expanduser('~/Desktop/jihoon-blog/content')
for f in glob.glob(J + '/*/index.md'):
    t = open(f).read()
    if re.search(r'categories:.*ignore', t, re.S | re.I) and re.search(r'^\s*-\s*ignore|ignore', t.split('---')[1]): continue
    rows.setdefault(('jihoon', 'public'), []).append(rate(from_md(t)))
for k, v in sorted(rows.items()):
    per = [100 * s / n for s, n in v if n]
    print(f'{k[0]:7} {k[1]:8} 글 {len(v):3}  강한후보/100문장 중앙값 {st.median(per):.2f}  평균 {st.mean(per):.2f}  0개인 글 {sum(1 for s,n in v if s==0)}')
