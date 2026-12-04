import json, sys, statistics as st
F = json.load(open(sys.argv[1]))
keys = [k for k in F[0] if k not in ('group', 'src', 'id', 'title', 'url', 'date')]
G = lambda g, k, src=None: [o[k] for o in F if o['group'] == g and (src is None or o['src'] == src)]
def q(v): v = sorted(v); n = len(v); return v[n // 4], st.median(v), v[(3 * n) // 4]
def cliff(a, b):
    gt = sum(1 for x in a for y in b if x > y); lt = sum(1 for x in a for y in b if x < y); return (gt - lt) / (len(a) * len(b))
rows = []
for k in keys:
    a, b = G('좋은글', k), G('jihoon현재', k)
    d = cliff(a, b)
    subs = [st.median(G('좋은글', k, s)) for s in ('evan', 'd2', 'kakao')]
    jm = st.median(b)
    same_side = all((x > jm) == (d > 0) for x in subs)  # 세 블로그가 모두 같은 쪽인가
    dr, cu = G('첫원고', k), [o[k] for o in F if o['group'] == 'jihoon현재' and o['id'] in ('240706', '240818', '241201', '250520')]
    rows.append((abs(d), k, d, q(a), q(b), subs, same_side, st.median(dr) if dr else None, st.median(cu) if cu else None))
rows.sort(reverse=True)
print(f"{'특징':24} {'δ':>6}  좋은글 Q1/중앙/Q3        jihoon Q1/중앙/Q3       evan/d2/kakao 중앙   3곳일치  첫원고→현재")
for _, k, d, qa, qb, subs, ss, dr, cu in rows:
    f = lambda t: '/'.join(f'{x:g}' for x in t)
    print(f"{k:24} {d:+.2f}  {f(qa):22} {f(qb):22} {f(subs):20} {'예' if ss else '아니오':4}  {dr:g}→{cu:g}")
