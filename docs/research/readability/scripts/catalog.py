import re, json, glob, html, sys, os, xml.etree.ElementTree as ET
sys.path.insert(0, os.path.dirname(__file__)); from extract import from_html
C = sys.argv[1]; out = []
def hangul(t): 
    h = len(re.findall('[가-힣]', t)); a = len(re.findall('[A-Za-z]', t)); return h / max(1, h + a)
def rec(src, id_, title, date, url, blocks):
    body = ' '.join(b['x'] for b in blocks if b['t'] != 'h')
    out.append(dict(src=src, id=id_, title=title, date=date, url=url, chars=len(body), ko=round(hangul(body), 2), blocks=blocks))
# evan-moon
t = ET.parse(f'{C}/raw/evan.xml').getroot()
for it in t.findall('.//item'):
    url = it.find('link').text; body = it.find('{http://purl.org/rss/1.0/modules/content/}encoded')
    body = body.text if body is not None else it.find('description').text
    from email.utils import parsedate_to_datetime
    d = parsedate_to_datetime(it.find('pubDate').text).strftime('%Y-%m-%d')
    rec('evan', url.rstrip('/').split('/')[-1], it.find('title').text, d, url, from_html(body or ''))
# kakao
for f in glob.glob(f'{C}/kakao/*.html'):
    s = open(f).read(); m = re.search(r'id="__NUXT_DATA__"[^>]*>(.*?)</script>', s, re.S)
    if not m: continue
    strs = [x for x in json.loads(m.group(1)) if isinstance(x, str)]
    if not strs: continue
    body = max(strs, key=len); ti = re.search(r'<title>(.*?)</title>', s); dt = re.search(r'20\d\d[.-]\d\d[.-]\d\d', s)
    n = os.path.basename(f)[:-5]
    rec('kakao', n, html.unescape(ti.group(1)).replace(' - tech.kakao.com', '') if ti else '', dt.group(0).replace('.', '-') if dt else '', f'https://tech.kakao.com/posts/{n}', from_html(body))
# d2
for f in glob.glob(f'{C}/d2/*.html'):
    s = open(f).read()
    pushes = re.findall(r'self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)', s)
    full = ''.join(json.loads('"' + p + '"') for p in pushes)
    fb = full.encode('utf-8'); best = b''
    for mm in re.finditer(rb'(?:^|\n)[0-9a-f]+:T([0-9a-f]+),', fb):
        n = int(mm.group(1), 16); chunk = fb[mm.end():mm.end() + n]
        if len(chunk) > len(best): best = chunk
    if not best: continue
    class M: pass
    m = M(); m.group = lambda i, b=best.decode('utf-8', 'ignore'): b
    ti = re.search(r'<title>(.*?)</title>', s); dt = re.search(r'"(20\d\d-\d\d-\d\d)T', full) or re.search(r'(20\d\d\.\d\d\.\d\d)', full)
    n = os.path.basename(f)[:-5]
    rec('d2', n, html.unescape(ti.group(1)) if ti else '', dt.group(1).replace('.', '-') if dt else '', f'https://d2.naver.com/helloworld/{n}', from_html(m.group(1)))
json.dump(out, open(f'{C}/catalog.json', 'w'), ensure_ascii=False)
from collections import Counter
print(Counter(r['src'] for r in out))
for src in ['evan', 'kakao', 'd2']:
    ok = [r for r in out if r['src'] == src and r['ko'] > 0.6 and r['chars'] >= 5000]
    print(src, 'ko>=5000자', len(ok), Counter(r['date'][:4] for r in ok))
