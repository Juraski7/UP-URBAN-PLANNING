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
    E("novaTipologia('2 quartos')"); await dorme(2000);
    const u = E('S.units[0]');
    ok(E('tipologias().length') === 1 && u.esq && u.rooms.length === 6 && E('S.openings.filter(o=>o.auto).length') === 6, 'nova tipologia 2 quartos: 6 cômodos, 6 janelas, esquemática');
    const sobrepoe = () => E(`(() => { const rs = S.units[0].rooms.map(room).map(r => bbox(r.pts)); let n = 0;
      rs.forEach((a, i) => rs.slice(i + 1).forEach(b => { const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0); if (w > 1e-6 && h > 1e-6) n++; })); return n; })()`);
    // o UP recalcula num requestAnimationFrame, que no Edge sem janela pode demorar: se está pendente, o teste o executa
    for (let k = 0; k < 80 && !D.querySelector('#side .ptSit'); k++) { if (typeof pending !== 'undefined' && pending) { pending = false; calcularTudo(); verificarAlteracao(); } await dorme(150); }
    ok(sobrepoe() === 0, 'arranjo sem sobreposição');
    ok(D.querySelectorAll('#side [data-linha]').length === 6 && !!D.querySelector('#side .ptSit'), 'tabela com 6 cômodos e a situação do Código de Obras: ' + D.querySelectorAll('#side [data-linha]').length + ' ' + D.querySelectorAll('#side .ptSit').length + ' VERIF=' + !!E('VERIF'));
    ok(comodos.filter(c => c.planta).length === 6 && comodos.find(c => c.nome === 'QUARTO 1').perm === 'prolongada', 'UP: 6 compartimentos, quarto sugerido como permanência prolongada');
    ok(D.querySelectorAll('#lRooms > g').length === 6 && [...D.querySelectorAll('#lRooms > g')].every(g => g.style.display !== 'none'), 'desenho com a tipologia');
    if (!shot) {
      const q2 = E("S.rooms.find(r=>r.name==='Quarto 2')"), inp = D.querySelector(`[data-k="${q2.id}|larg"]`);
      inp.value = '2,00'; inp.dispatchEvent(new Event('change')); await dorme(300);
      const m = E(`medidasInt(room('${q2.id}'))`);
      ok(Math.abs(Math.min(m.w, m.h) - 2) < 1e-6 && E('S.units[0].esq') && sobrepoe() === 0, 'largura digitada (2,00) e arranjo refeito: ' + JSON.stringify([m.w, m.h]));
      const ni = D.querySelector(`[data-k="${q2.id}|nome"]`); ni.value = 'Dormitório'; ni.dispatchEvent(new Event('change')); await dorme(1500);
      ok(E(`room('${q2.id}').name`) === 'Dormitório', 'nome pela tabela');
      const sala = E("S.rooms.find(r=>r.name==='Sala')"), jan = D.querySelector(`[data-k="${sala.id}|vent"]`); jan.value = '50%'; jan.dispatchEvent(new Event('change')); await dorme(1500);
      ok(E(`S.openings.find(o=>o.room==='${sala.id}').vent`) === '50%', 'ventilação da janela pela tabela');
      E('novoComodo()'); await dorme(200);
      ok(E('S.units[0].rooms.length') === 7 && sobrepoe() === 0, '+ cômodo entra no arranjo');
      // outra tipologia: a primeira some do desenho
      E("novaTipologia('Studio')"); await dorme(300);
      ok(E('tipologias().length') === 2 && D.querySelectorAll('#lRooms > g:not([style*="none"])').length === 3, 'segunda tipologia: só ela no desenho');
      D.querySelector('.ptCard[data-tp="' + u.id + '"]').click(); await dorme(200);
      ok(E('TIPO_SEL') === u.id && D.querySelectorAll('#lRooms > g:not([style*="none"])').length === 7, 'cartão volta para a UH A');
      // mexeu no desenho: vira desenhada
      E(`(() => { const r = room(S.units[0].rooms[0]); snapshot(); r.pts[1].x += 0.5; r.pts[2].x += 0.5; render(); })()`); await dorme(100);
      ok(!E('S.units[0].esq') && /Desenhada/.test(D.getElementById('side').textContent), 'mexeu no desenho: passa a ser desenhada');
      E('undo()'); await dorme(100);
      ok(E('S.units[0].esq') === true, 'desfazer volta a esquemática');
      // desenho no passo 1 entra na tipologia
      E(`(() => { const r = {id:nid(),name:'Varanda',pts:[{x:-30,y:0},{x:-28,y:0},{x:-28,y:2},{x:-30,y:2}],floor:'liso',h:2.8}; aoCriarComodo(r); S.rooms.push(r); render(); })()`);
      ok(E('S.units[0].rooms.length') === 8, 'cômodo desenhado no passo 1 entra na tipologia');
      // passo 3
      E('irPasso(3)'); await dorme(300);
      ok(/Conferir/.test(D.getElementById('side').textContent) && !!D.getElementById('cfLevar') && D.getElementById('passoTipos').hidden, 'passo 3: conferir');
      D.getElementById('cfLevar').click(); await dorme(500);
      ok(!$('tab-empreendimento').classList.contains('hidden'), 'Levar ao Empreendimento abre a aba');
      openTab('tab-comodos'); await dorme(300);
      E('irPasso(2)'); await dorme(200); ok(!D.getElementById('passoTipos').hidden && !!D.getElementById('ctNovo') && D.querySelectorAll('#tools .btn svg').length === 1, 'passo 2: corte do edifício com ＋ Pavimento e só a ferramenta Selecionar');
      E('irPasso(0)'); ok(D.getElementById('passos').hidden && D.querySelectorAll('#lRooms > g:not([style*="none"])').length === E('S.rooms.length'), 'desenho completo: sem a barra, tudo à vista');
      E('irPasso(1)');
    }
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
