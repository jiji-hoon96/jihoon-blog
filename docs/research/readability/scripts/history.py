import sys, subprocess, statistics as st, os
sys.path.insert(0, os.path.dirname(__file__)); from extract import from_md; from measure_lite import sents
for p in sys.argv[1:]:
    hs = subprocess.run(['git', 'log', '--reverse', '--format=%h %ad %s', '--date=short', '--', f'content/{p}/index.md'], capture_output=True, text=True).stdout.splitlines()
    print('==', p); last = None
    for line in hs:
        h = line.split()[0]
        t = subprocess.run(['git', 'show', f'{h}:content/{p}/index.md'], capture_output=True, text=True).stdout
        P = [x for x in (sents(b['x']) for b in from_md(t) if b['t'] == 'p') if x]
        if not P: continue
        v = (len(P), round(sum(len(x) == 1 for x in P) / len(P), 2), round(sum(len(x) >= 5 for x in P) / len(P), 2))
        if v != last: print(' ', line[:60], '문단', v[0], '한문장', v[1], '5+', v[2]); last = v
