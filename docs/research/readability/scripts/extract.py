"""세 블로그 HTML 과 jihoon-blog 마크다운을 같은 블록 구조로 만든다.
블록: {'t': 'h'|'p'|'li'|'q', 'x': 텍스트, 'code': 인라인 코드 수}
코드 블록(pre), 표, 그림, 수식은 버린다."""
import re, json, html, sys, glob, os, xml.etree.ElementTree as ET
from html.parser import HTMLParser

class Blocks(HTMLParser):
    KEEP = {'p': 'p', 'li': 'li', 'h1': 'h', 'h2': 'h', 'h3': 'h', 'h4': 'h', 'blockquote': 'q'}
    SKIP = {'pre', 'table', 'figure', 'script', 'style', 'svg', 'math', 'figcaption'}
    def __init__(s):
        super().__init__(); s.out = []; s.stack = []; s.skip = 0; s.buf = None; s.kind = None; s.code = 0; s.inq = 0
    def handle_starttag(s, tag, a):
        if tag in s.SKIP: s.skip += 1; return
        if s.skip: return
        if tag == 'blockquote': s.inq += 1
        if tag in ('p', 'li', 'h1', 'h2', 'h3', 'h4'):
            s.flush(); s.buf = []; s.code = 0
            s.kind = 'q' if (s.inq and tag == 'p') else s.KEEP[tag]
        if tag == 'code' and s.buf is not None: s.code += 1
        if tag == 'br' and s.buf is not None: s.buf.append(' ')
    def handle_endtag(s, tag):
        if tag in s.SKIP: s.skip = max(0, s.skip - 1); return
        if s.skip: return
        if tag in ('p', 'li', 'h1', 'h2', 'h3', 'h4'): s.flush()
        if tag == 'blockquote': s.inq = max(0, s.inq - 1)
    def handle_data(s, d):
        if s.skip or s.buf is None: return
        s.buf.append(d)
    def flush(s):
        if s.buf is not None:
            x = re.sub(r'\s+', ' ', re.sub('[\u200b-\u200d\ufeff]', '', ''.join(s.buf))).strip()
            if x: s.out.append({'t': s.kind, 'x': x, 'code': s.code})
        s.buf = None

def from_html(h):
    p = Blocks(); p.feed(h); p.flush()
    # li 안의 p 가 li 를 끊는 경우는 그대로 둔다(양쪽 동일 처리 아님 주의: 마크다운 목록도 li 로 센다)
    return p.out

def md_inline_code(s): return len(re.findall(r'`[^`]+`', s))
def md_clean(s):
    s = re.sub(r':term\[([^\]]*)\]\{[^}]*\}', r'\1', s)
    s = re.sub(r'!\[[^\]]*\]\([^)]*\)', '', s)
    s = re.sub(r'\[([^\]]*)\]\([^)]*\)', r'\1', s)
    s = re.sub(r'`([^`]+)`', r'\1', s)
    s = re.sub(r'\*\*|__', '', s)
    s = re.sub(r'<[^>]+>', '', s)
    return re.sub(r'\s+', ' ', s).strip()

def from_md(text):
    text = re.sub(r'^---\n.*?\n---\n', '', text, flags=re.S)
    lines = text.split('\n'); out = []; buf = []; kind = None; code = 0
    infence = False; indirective = 0
    def flush():
        nonlocal buf, kind, code
        if buf:
            raw = ' '.join(buf); x = md_clean(raw)
            if x: out.append({'t': kind, 'x': x, 'code': md_inline_code(raw)})
        buf = []; kind = None
    for ln in lines:
        st = ln.strip()
        if st.startswith('```') or st.startswith('~~~'):
            flush(); infence = not infence; continue
        if infence: continue
        if re.match(r'^:::+\s*(ref|original)', st): flush(); indirective += 1; continue
        if re.match(r'^:::+\s*\w', st): flush(); continue  # 그 밖의 디렉티브 여는 줄
        if re.match(r'^:::+\s*$', st):
            flush(); indirective = max(0, indirective - 1); continue
        if indirective: continue
        if not st: flush(); continue
        if st.startswith('|') or re.match(r'^!\[', st) or st.startswith('<'):
            flush(); continue
        m = re.match(r'^(#{1,4})\s+(.*)', st)
        if m: flush(); kind = 'h'; buf = [m.group(2)]; flush(); continue
        m = re.match(r'^(?:[-*+]|\d+\.)\s+(.*)', st)
        if m: flush(); kind = 'li'; buf = [m.group(1)]; continue
        if st.startswith('>'):
            t = st.lstrip('>').strip()
            if kind != 'q': flush(); kind = 'q'
            if t: buf.append(t)
            else: flush()
            continue
        if kind is None: kind = 'p'
        buf.append(st)
    flush(); return out

if __name__ == '__main__':
    print(json.dumps(from_md(open(sys.argv[1]).read()), ensure_ascii=False, indent=0)[:3000])
