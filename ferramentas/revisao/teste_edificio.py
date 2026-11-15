"""Passo a passo da aba COMPARTIMENTOS (PlantaLab no UP). Uso: teste_passos.py <saida.png>"""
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
    E("novaTipologia('2 quartos')"); await dorme(300); E("novaTipologia('Studio')"); await dorme(300);
    const [A, B] = E('tipologias().map(t=>t.u.id)');
    // círculo do Código de Obras no cômodo selecionado
    for (let k = 0; k < 80 && !E('VERIF&&Object.keys(VERIF.porComodo).length'); k++) { if (typeof pending !== 'undefined' && pending) { pending = false; calcularTudo(); verificarAlteracao(); } await dorme(150); }   // rAF pode ficar parado no Edge sem janela
    E(`TIPO_SEL='${A}'; sel={kind:'room',id:S.units[0].rooms[0]}; render()`); await dorme(100);
    ok(D.querySelectorAll('#lOverlay circle').length === 1, 'círculo mínimo no cômodo selecionado: ' + JSON.stringify(E('VERIF.porComodo[S.units[0].rooms[0]].circulo')));
    E('irPasso(2)'); await dorme(300);
    ok(/Pavimento/.test(D.getElementById('passoTipos').textContent) && !!D.getElementById('ctNovo'), 'passo 2: corte com ＋ Pavimento');
    D.getElementById('ctNovo').click(); await dorme(300);
    let p = E('S.floors[0]');
    ok(p && p.gen && p.units.length === 2 && p.common.length === 2 && E('S.blocks.length') === 1, 'térreo: 2 UHs, corredor e núcleo, num bloco');
    // + 1 UH B
    D.querySelector(`[data-n="${B}|1"]`).click(); await dorme(300);
    p = E('S.floors[0]');
    ok(p.units.length === 3 && E(`S.floors[0].units.filter(id=>unit(id).de==='${B}').length`) === 1, '+ UH B: 3 UHs');
    const sobre = E(`(() => { const rs = pavRooms(S.floors[0]).map(room).map(r => bbox(r.pts)); let n = 0;
      rs.forEach((a, i) => rs.slice(i + 1).forEach(b => { const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0); if (w > 1e-6 && h > 1e-6) n++; })); return n; })()`);
    ok(sobre === 0, 'pavimento sem sobreposição');
    ok(/Eficiência/.test(D.getElementById('side').textContent), 'painel com eficiência');
    D.getElementById('ctNovo').click(); await dorme(300);
    ok(E('S.floors.length') === 2 && E('S.floors[1].type') === 'Tipo' && E('S.floors[1].units.length') === 3, 'tipo nasce igual ao de baixo');
    const r2 = D.getElementById('edRep'); r2.value = '4'; r2.dispatchEvent(new Event('change')); await dorme(200);
    ok(E('blockStats(S.blocks[0]).uh') === 15 && E('blockStats(S.blocks[0]).floors') === 5, 'tipo ×4: 15 UHs, 5 andares');
    ok(E(`resumoEdificio().uhs`) === 15, 'resumo para o Empreendimento: 15 UHs');
    const nco = E('resumoComodos().length');
    ok(nco === 9, 'Código de Obras só das tipologias: ' + nco);
    ok(E(`tipologias().length`) === 2 && /15 no edifício|11 no edifício/.test(D.getElementById('passoTipos').textContent) === false, 'cartões');
    // tipologia muda: cópias seguem
    const sala = E(`unit('${A}').rooms[0]`);
    E('irPasso(1)'); E(`TIPO_SEL='${A}'`); E(`(()=>{snapshot(); alterarComodo(room('${sala}'),'comp','5,00'); render();})()`); await dorme(200);
    const copia = E(`S.floors[1].units.map(unit).find(u=>u.de==='${A}')`);
    ok(Math.abs(E(`unitArea(unit('${copia.id}'))`) - E(`unitArea(unit('${A}'))`)) < 1e-6, 'cópia acompanha a tipologia');
    ok(/no edifício/.test(D.getElementById('passoTipos').textContent), 'cartão diz quantas no edifício');
    E('irPasso(2)'); await dorme(200);
    // mexeu no desenho: desenhado
    E(`(() => { snapshot(); const r = room(S.floors[1].common[0]); r.pts.forEach(q=>q.y+=0.2); render(); })()`);
    ok(!E('S.floors[1].gen') && /Desenhado/.test(D.getElementById('side').textContent), 'desenho mexido: pavimento desenhado');
    E('undo()'); ok(!!E('S.floors[1].gen'), 'desfazer volta');
    if (shot) { E('irPasso(2)'); E('PAV_SEL=S.floors[0].id'); E('render(); fit()'); } else E('irPasso(1)');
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
        args = [EDGE, '--headless=new', '--disable-gpu', f'--user-data-dir={prof}', '--window-size=1500,1000', '--virtual-time-budget=25000']
        if k == 0:
            r = subprocess.run(args + ['--dump-dom', url], timeout=180, capture_output=True)
            dom = r.stdout.decode('utf-8', 'replace'); i = dom.find('<pre id="resultado" hidden="">')
            print(dom[i + 29: dom.find('</pre>', i)] if i >= 0 else 'sem resultado')
        else:
            subprocess.run(args + [f'--screenshot={SAIDA}', url + extra], timeout=180, capture_output=True)
finally:
    s.shutdown()


