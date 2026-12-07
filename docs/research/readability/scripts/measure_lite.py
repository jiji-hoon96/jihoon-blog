import re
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

