"""Medida de trabalho de um redesenho da planta (varreduras de array), num cenário grande: 6 pavimentos, 120 UHs.
Uso: bench_planta.py <saida.png, fora do projeto>"""
import functools, http.server, os, subprocess, sys, threading
sys.stdout.reconfigure(encoding='utf-8')
RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
EDGE = next((e for e in [r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe', r'C:\Program Files\Microsoft\Edge\Application\msedge.exe'] if os.path.exists(e)), None)
SAIDA = os.path.abspath(sys.argv[1]); TMP = os.path.dirname(SAIDA)
if TMP.lower().startswith(RAIZ.lower()): sys.exit('A saída precisa ficar numa pasta FORA do projeto (o Live Server recarregaria a página).')
JS = r"""<script>
const esp = setInterval(async () => {
  if (typeof ready === 'undefined' || !ready) return; clearInterval(esp);
  const out = [], ok = (c, t) => out.push((c ? 'ok ' : 'FALHA ') + t), dorme = ms => new Promise(r => setTimeout(r, ms));
  const shot = location.search.includes('shot');
  try {
    try { localStorage.clear(); } catch (e) {}
    openTab('tab-comodos'); await dorme(1500);
    const W = $('co-plantalab').contentWindow, D = W.document, E = s => W.eval(s);
    W.addEventListener('error', e => out.push('FALHA erro na planta: ' + e.message + ' @' + e.lineno));
    ok(E('PASSO') === 4 && !D.getElementById('passos').hidden, 'abre no passo Bloco (o primeiro): ' + E('PASSO')); E('irPasso(1)'); await dorme(200);
    ok(E('PASSO') === 1 && !D.getElementById('passos').hidden && !D.getElementById('passoTipos').hidden, 'passo Apartamentos: ' + JSON.stringify([E('PASSO'), D.getElementById('passos').hidden, D.getElementById('passoTipos').hidden]));
    ok(D.querySelectorAll('#tools .btn svg').length === 7 && !D.getElementById('ptMais'), 'passo 1: barra inteira, 7 ferramentas + Mais ferramentas (' + D.querySelectorAll('#tools > .btn').length + ')');
    E("novaTipologia('3 quartos')"); E("novaTipologia('2 quartos')"); E("novaTipologia('Studio')"); await dorme(300);
    const [A, B, C] = E('tipologias().map(t=>t.u.id)');
    E('irPasso(2)'); await dorme(200);
    for (let k = 0; k < 6; k++) { D.getElementById('ctNovo').click(); await dorme(60); }
    E(`S.floors.forEach(p => { p.gen.comp = [{t:'${A}',n:3},{t:'${B}',n:3},{t:'${C}',n:2}]; gerarPavimento(p); }); S.floors[1].rep = 10; render()`); await dorme(200);
    out.push('cenario: floors=' + E('S.floors.length') + ' units=' + E('S.units.length') + ' rooms=' + E('S.rooms.length') + ' openings=' + E('S.openings.length') + ' uhs=' + E('blockStats(S.blocks[0]).uh'));
    E(`window._scan = {n:0, el:0}; const _AP = Array.prototype; ['find','filter','includes','some','indexOf','findIndex'].forEach(m => { const f = _AP[m]; _AP[m] = function(){ _scan.n++; _scan.el += this.length; return f.apply(this, arguments); }; })`);
    const mede = (nome, fn) => { E('_scan = {n:0, el:0}'); fn(); const sc = E('_scan'); out.push(nome + ': ' + sc.n + ' varreduras, ' + sc.el + ' elementos percorridos'); };
    const medeOld = (nome, fn) => { const t0 = performance.now(); for (let k = 0; k < 20; k++) fn(); out.push(nome + ': ' + ((performance.now() - t0) / 20).toFixed(1) + ' ms/render'); };
    // contadores de chamadas por render
    E(`window._cnt = {}; ['tipologias','sigTipo','conferirPavimentos','assinaturaUH','desenhoSig'].forEach(n => { const f = window[n]; if (typeof f !== 'function') return; window[n] = function(){ _cnt[n] = (_cnt[n]||0) + 1; return f.apply(this, arguments); }; })`);
    E('_cnt = {}; render()'); out.push('chamadas por render (passo 2): ' + JSON.stringify(E('_cnt')));
    mede('render passo 2', () => E('render()'));
    mede('conferirPavimentos', () => E('conferirPavimentos()'));
    mede('tipologias()', () => E('tipologias()'));
    E('irPasso(1)'); await dorme(100); E('_cnt = {}; render()'); out.push('chamadas por render (passo 1): ' + JSON.stringify(E('_cnt')));
    mede('render passo 1', () => E('render()'));
    E('irPasso(0)'); await dorme(100); mede('render desenho completo', () => E('render()'));
    E('irPasso(2)');
  } catch (e) { out.push('FALHA erro: ' + e.message + ' ' + e.stack); }
  const pre = document.createElement('pre'); pre.id = 'resultado'; pre.hidden = true; pre.textContent = out.join('\n'); document.body.appendChild(pre);
}, 200);
</script></body>"""
class H(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.split('?')[0] != '/__p.html': return super().do_GET()
        b = open(os.path.join(RAIZ, 'index.html'), encoding='utf-8').read().replace('</body>', JS).encode()
        self.send_response(200); self.send_header('Content-Type', 'text/html; charset=utf-8'); self.end_headers(); self.wfile.write(b)
    def log_message(self, *a): pass
s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=RAIZ))
threading.Thread(target=s.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{s.server_address[1]}/__p.html'
try:
    for k, extra in ((0, ''), (1, '?shot=1')):
        prof = os.path.join(TMP, f'edge-passos{k}')
        args = [EDGE, '--headless=new', '--disable-gpu', f'--user-data-dir={prof}', '--window-size=1500,1000', '--virtual-time-budget=40000']
        if k == 0:
            r = subprocess.run(args + ['--dump-dom', url], timeout=180, capture_output=True)
            dom = r.stdout.decode('utf-8', 'replace'); i = dom.find('<pre id="resultado" hidden="">')
            print(dom[i + 29: dom.find('</pre>', i)] if i >= 0 else 'sem resultado')
        else:
            subprocess.run(args + [f'--screenshot={SAIDA}', url + extra], timeout=180, capture_output=True)
finally:
    s.shutdown()
