"""UP! Urban Planning — revisão estática do código (sem navegador).

Uso:  python ferramentas/revisao/revisar_codigo.py

Lista: nomes declarados e nunca usados, ids procurados no código que não existem, ids repetidos,
linhas longas repetidas em arquivos diferentes (possível duplicação), classes CSS sem uso e console.log/TODO.
É um ponto de partida: cada item precisa ser conferido (ex.: classes montadas no código, como 'uso-' + estado).
"""
import re, subprocess, sys, collections, os
sys.stdout.reconfigure(encoding='utf-8')
os.chdir(os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')))
arqs = [f for f in subprocess.check_output(['git', 'ls-files'], text=True).split('\n')
        if f and not f.startswith(('_apoio/', 'camadas/', 'dados/', 'lib/')) and f != 'css/tailwind.min.css' and '/lib/' not in f and f.endswith(('.js', '.html', '.css'))]   # lib/: de terceiros; camadas/, dados/ e tailwind.min.css: gerados
txt = {f: open(f, encoding='utf-8').read() for f in arqs}
js = {f: t for f, t in txt.items() if f.endswith(('.js', '.html'))}
tudo = '\n'.join(js.values())

decl = re.compile(r'^\s*(?:async\s+)?function\s+([A-Za-z_$][\w$]*)|^\s*(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=', re.M)
tok_sem_ponto = collections.Counter(re.findall(r'(?<![\w$.])[A-Za-z_$][\w$]*(?![\w$])', tudo))
tok_com_ponto = collections.Counter(re.findall(r'\.([A-Za-z_$][\w$]*)\b', tudo))
print('== declarados e usados uma única vez (possível código morto) ==')
for f, t in js.items():
    if f.startswith('dados/'): continue
    for m in decl.finditer(t):
        n = m.group(1) or m.group(2)
        if len(n) < 3: continue
        if tok_sem_ponto[n] + tok_com_ponto[n] <= 1: print(f'  {f}: {n}')

print('== getElementById/querySelector("#x") sem elemento com esse id ==')
ids_def = set(re.findall(r'id\s*=\s*["\']([\w-]+)["\']', tudo)) | set(re.findall(r'\.id\s*=\s*["\']([\w-]+)', tudo))
ids_def |= set(re.findall(r'id="([\w-]+)\$\{', tudo))  # ids montados
for f, t in js.items():
    for n in set(re.findall(r'getElementById\(\s*["\']([\w-]+)["\']\)', t)) | set(re.findall(r'querySelector(?:All)?\(\s*["\']#([\w-]+)', t)):
        if n not in ids_def: print(f'  {f}: #{n}')

print('== ids definidos mais de uma vez no HTML montado ==')
cont = collections.Counter(re.findall(r'\bid="([\w-]+)"', tudo))
for n, c in cont.items():
    if c > 1: print(f'  #{n} x{c}: ' + ', '.join(f for f, t in js.items() if f'id="{n}"' in t))

print('== linhas longas repetidas (>=60 car.) em arquivos diferentes ==')
vistos = collections.defaultdict(set)
for f, t in txt.items():
    if f.startswith('dados/'): continue
    for l in t.split('\n'):
        s = l.strip()
        if len(s) >= 60 and not s.startswith(('//', '/*', '*', '<')) and not s.endswith('*/') and '====' not in s: vistos[s].add(f)
for s, fs in vistos.items():
    if len(fs) > 1: print(f'  {sorted(fs)}: {s[:110]}')

print('== console.log / debugger / TODO ==')
for f, t in txt.items():
    for i, l in enumerate(t.split('\n'), 1):
        if re.search(r'console\.log|\bdebugger\b|\bTODO\b|\bFIXME\b', l): print(f'  {f}:{i}: {l.strip()[:100]}')

print('== classes CSS que não aparecem em nenhum JS/HTML (confira as montadas no código) ==')
toks_css = set(re.findall(r'(?<![\w-])[a-zA-Z][\w-]*(?![\w-])', tudo))
for f, t in txt.items():
    if not f.endswith('.css'): continue
    corpo = re.sub(r'\{[^{}]*\}', '{}', re.sub(r'/\*.*?\*/', '', t, flags=re.S))
    for c in sorted(set(re.findall(r'\.([a-zA-Z][\w-]*)', corpo))):
        if c.startswith(('leaflet', 'fa-', 'pm')): continue
        if c not in toks_css: print(f'  {f}: .{c}')


print('== vínculos campo -> norma (leis/<cidade>/vinculos.js) ==')
# campo que não existe mais na tela, item que não existe em normas.js, item de norma que nenhum campo usa
for pasta in sorted(os.listdir('leis')):
    v_arq, n_arq = os.path.join('leis', pasta, 'vinculos.js'), os.path.join('leis', pasta, 'normas.js')
    if not (os.path.exists(v_arq) and os.path.exists(n_arq)): continue
    v = open(v_arq, encoding='utf-8').read()
    corpo = v[v.index('const VINCULOS'):]
    itens, norma = set(), None
    for linha in open(n_arq, encoding='utf-8').read().split('\n'):
        m = re.match(r"\s{8}id: '([\w-]+)'", linha)
        if m: norma = m.group(1)
        itens |= {norma + '.' + i for i in re.findall(r"\{ id: '([\w-]+)', ref:", linha)}
    ids_tela = set(re.findall(r'id="([\w-]+)"', tudo))
    for campo in re.findall(r'^ "([\w-]+)":', corpo, re.M):
        if campo not in ids_tela: print(f'  {v_arq}: campo #{campo} não existe na tela')
    usados = set(re.findall(r'"([\w-]+\.[\w-]+)"', corpo))
    for i in sorted(usados - itens): print(f'  {v_arq}: item {i} não existe em normas.js')
    for i in sorted(itens - usados): print(f'  {n_arq}: item {i} sem nenhum campo na tela (ligue no modo revisão de normas)')
