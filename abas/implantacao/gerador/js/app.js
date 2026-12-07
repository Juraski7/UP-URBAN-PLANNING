/* GERADOR DE VAGAS — tela: desenho do terreno, importação (.jsk do UP!, KML, GeoJSON), parâmetros, resultados e exportação.
   Coordenadas do MUNDO em metros (x leste, y norte). Terreno importado em graus vira metros em volta do 1º ponto (geo). */
'use strict';
const GEOM = MOTOR.GEOM;

const $ = id => document.getElementById(id);
const svg = $('svg');
const NS = 'http://www.w3.org/2000/svg';

let S = { terreno: [], frente: -1, obst: [], geo: null, nome: '' };
let resultado = null, sel = 0, cenAtual = null;
let modo = 'nav', rascunho = [], mouse = null, digitado = '', arrasto = null, obstIni = null;
let V = { k: 6, tx: 300, ty: 500 };                // tela = (x k + tx, -y k + ty)

/* =========================================================
   PARÂMETROS
   ========================================================= */
const num = v => { const n = parseFloat(String(v).replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
const numCampo = el => { const s = String(el.value).trim(); return num(s.includes(',') ? s : s.replace('.', ',')); };
function parametros() {
    const p = {};
    document.querySelectorAll('[data-p]').forEach(el => {
        const k = el.dataset.p;
        if (el.type === 'checkbox') p[k] = el.checked;
        else if (el.tagName === 'SELECT') p[k] = el.value;
        else p[k] = numCampo(el);
    });
    p.angulos = [...document.querySelectorAll('[data-ang]')].filter(e => e.checked).map(e => +e.dataset.ang);
    p.modos = [...document.querySelectorAll('[data-modo-circ]')].filter(e => e.checked).map(e => e.dataset.modoCirc);
    p.thetaFixo = p.thetaFixo === '' ? null : +p.thetaFixo;
    p.pistasLista = String(p.pistasOpcao || '1').split(',').map(Number).filter(n => n > 0);
    p.faixaCfg = { pistas: p.pistasLista[0] || 1, perp: Math.max(0, Math.round(p.perp ?? 1)), viaPublica: p.divisa === 'VIA' };
    ['recuoFrente', 'recuoLateral', 'calcada', 'beco', 'pcdPct', 'idosoPct', 'viaUmAcesso'].forEach(k => { p[k] = p[k] || 0; });
    delete p.pistasOpcao; delete p.perp; delete p.divisa;          // já estão em pistasLista e faixaCfg
    return p;
}
/* campos guardados pelo NOME (um campo novo não desloca os outros); o formato antigo (pela posição) ainda abre */
const CAMPOS = '[data-p],[data-ang],[data-modo-circ],[data-cam]';
const chaveCampo = el => el.dataset.p ? 'p:' + el.dataset.p : el.dataset.ang != null ? 'a:' + el.dataset.ang : el.dataset.modoCirc ? 'm:' + el.dataset.modoCirc : 'c:' + el.dataset.cam;
const CAMPOS_NOVOS = ['p:calcada', 'p:viaUmAcesso'];                  // não existiam no formato antigo
function salvarLocal() {
    const porNome = {};
    document.querySelectorAll(CAMPOS).forEach(el => { porNome[chaveCampo(el)] = el.type === 'checkbox' ? el.checked : el.value; });
    ARMAZEM.setItem('gerador-vagas-3', JSON.stringify({ S, porNome }));
}
function abrirLocal() {
    try {
        const d = JSON.parse(ARMAZEM.getItem('gerador-vagas-3'));
        if (!d) return false;
        S = { ...S, ...d.S };
        const pos = (d.campos && !d.porNome) ? [...document.querySelectorAll(CAMPOS)].filter(el => !CAMPOS_NOVOS.includes(chaveCampo(el))) : [];
        document.querySelectorAll(CAMPOS).forEach(el => {
            const k = chaveCampo(el), i = pos.indexOf(el);
            const v = d.porNome ? d.porNome[k] : i >= 0 ? d.campos[i] : undefined;
            if (v === undefined) return;
            if (el.type === 'checkbox') el.checked = v; else el.value = v;
        });
        return S.terreno.length >= 3;
    } catch (e) { return false; }
}

/* =========================================================
   VISTA
   ========================================================= */
const tela = ([x, y]) => [x * V.k + V.tx, -y * V.k + V.ty];
const mundo = (sx, sy) => [(sx - V.tx) / V.k, -(sy - V.ty) / V.k];
function enquadrar() {
    const pts = [...S.terreno, ...S.obst.flat()];
    if (!pts.length) { V = { k: 6, tx: 80, ty: svg.clientHeight - 80 }; render(); return; }
    const [x0, y0, x1, y1] = GEOM.limites(pts), W = svg.clientWidth, H = svg.clientHeight, m = 60;
    V.k = Math.min((W - 2 * m) / Math.max(1, x1 - x0), (H - 2 * m) / Math.max(1, y1 - y0));
    V.tx = (W - (x1 - x0) * V.k) / 2 - x0 * V.k;
    V.ty = (H + (y1 - y0) * V.k) / 2 + y0 * V.k;
    render();
}
const pts2 = P => P.map(p => tela(p).map(v => v.toFixed(1)).join(',')).join(' ');
const r1 = v => v.toFixed(1);

/* =========================================================
   DESENHO
   ========================================================= */
let _cenCacheChave = '', _cenCache = null;
function cenarioAtual(p) {
    if (S.terreno.length < 3) { _cenCacheChave = ''; return (_cenCache = null); }
    const fr = S.frente >= 0 && S.frente < S.terreno.length ? S.frente : maiorLado();
    const chave = JSON.stringify([S.terreno, fr, S.obst, p.recuoFrente, p.recuoLateral, p.calcada, p.vagaRecuoFrente, p.vagaRecuoLateral, p.largVia, p.beco, p.faixa, p.sentidoRua, p.faixaCfg, p.vagasFaixa, p.viaUmAcesso, p.lote]);
    if (chave === _cenCacheChave) return _cenCache;
    try { _cenCache = MOTOR.cenario(S.terreno, fr, p, S.obst); _cenCacheChave = chave; return _cenCache; }
    catch (e) { _cenCacheChave = ''; return (_cenCache = null); }
}
const maiorLado = () => S.terreno.reduce((m, q, i) => { const r = S.terreno[(i + 1) % S.terreno.length]; const c = Math.hypot(r[0] - q[0], r[1] - q[1]); return c > m.c ? { i, c } : m; }, { i: 0, c: -1 }).i;

function render() {
    const cam = k => document.querySelector(`[data-cam="${k}"]`).checked;
    const p = parametros();
    cenAtual = cenarioAtual(p);
    let s = '';
    const T = S.terreno;
    if (T.length >= 3) {
        s += `<polygon points="${pts2(T)}" class="lote" stroke-width="1.5"/>`;
        if (cenAtual && cenAtual.estacionavel) s += calcadaSvg(cenAtual, p) + `<polygon points="${pts2(cenAtual.estacionavel.map(cenAtual.paraMundo))}" class="estac" stroke-width="1"/>`;
        const fr = S.frente >= 0 ? S.frente : maiorLado(), a = T[fr], b = T[(fr + 1) % T.length];
        s += `<line x1="${r1(tela(a)[0])}" y1="${r1(tela(a)[1])}" x2="${r1(tela(b)[0])}" y2="${r1(tela(b)[1])}" class="frente" stroke-width="5" stroke-linecap="round"${S.frente < 0 ? ' stroke-dasharray="8 6"' : ''}/>`;
    }
    S.obst.forEach(o => { s += `<polygon points="${pts2(o)}" class="obst" stroke-width="1"/>`; });
    // resultado
    const lay = resultado && resultado.melhores[sel];
    if (lay && resultado.cen) {
        const cen = resultado.cen, w = MOTOR.paraMundo(cen, lay);
        if (cam('semuso') && lay.met && lay.met.mascara) s += semUsoSvg(cen, lay.met.mascara);    // reaberto do projeto: sem a máscara
        w.vias.forEach(v => { s += `<polygon points="${pts2(v.P)}" class="via-${v.tipo}"/>`; });
        if (lay.c.fx && lay.F) s += faixaSvg(cen, lay.c.fx, lay.F);
        const espessura = Math.max(0.5, Math.min(1.2, V.k * 0.08));
        let num = 0;
        w.vagas.forEach(v => {
            const cls = v.tipo === 'pcd' ? 'vaga-pcd' : v.tipo === 'idoso' ? 'vaga-idoso' : v.tipo === 'faixa' ? 'vaga-faixa' : v.a === 90 || v.a === 0 ? 'vaga' : 'vaga-inc';
            s += `<polygon points="${pts2(v.P)}" class="${cls}" stroke-width="${espessura}"/>`;
            if (v.tipo === 'faixa') return;
            num++;
            const c = tela(centro(v.P));
            if (v.tipo === 'pcd' && V.k > 2.5) s += `<text x="${r1(c[0])}" y="${r1(c[1])}" class="num pcd-ic" style="font-size:${r1(Math.min(30, Math.max(9, V.k * 1.3)))}px">♿</text>`;
            else if (v.tipo === 'idoso' && V.k > 4) s += `<text x="${r1(c[0])}" y="${r1(c[1])}" class="num num-esp">60+</text>`;
            else if (cam('numeros') && V.k > 7) s += `<text x="${r1(c[0])}" y="${r1(c[1])}" class="num">${num}</text>`;
        });
        if (cam('setas')) w.vias.forEach(v => { s += setas(v); });
    }
    if (cenAtual && p.faixa) s += ruaSvg(cenAtual, p.sentidoRua);
    // cotas do terreno
    if (cam('cotas') && T.length >= 3) T.forEach((a, i) => {
        const b = T[(i + 1) % T.length], c = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const [ax, ay] = tela(a), [bx, by] = tela(b);
        if (Math.hypot(bx - ax, by - ay) < 50) return;
        let ang = Math.atan2(by - ay, bx - ax) * 180 / Math.PI; if (ang > 90) ang -= 180; if (ang < -90) ang += 180;
        const sentido = GEOM.areaDe(T) > 0 ? 1 : -1, nx = (by - ay) / Math.hypot(bx - ax, by - ay) * sentido, ny = -(bx - ax) / Math.hypot(bx - ax, by - ay) * sentido;
        const mx = (ax + bx) / 2 - nx * 14, my = (ay + by) / 2 - ny * 14;      // por fora do terreno
        const fr = i === (S.frente >= 0 ? S.frente : maiorLado());
        s += `<text x="${r1(mx)}" y="${r1(my)}" class="cota${fr ? ' f' : ''}" text-anchor="middle" dominant-baseline="middle" transform="rotate(${ang.toFixed(1)} ${r1(mx)} ${r1(my)})">${fr ? 'FRENTE • ' : ''}L${i + 1} • ${fmt(c)} m</text>`;
    });
    // rascunho
    if (modo === 'desenhar' && rascunho.length) {
        const fim = mouse ? [...rascunho, pontoDesenho(mouse)] : rascunho;
        s += `<polyline points="${pts2(fim)}" class="rascunho" stroke-width="1.5"/>`;
        rascunho.forEach(q => { const [x, y] = tela(q); s += `<circle cx="${r1(x)}" cy="${r1(y)}" r="4" class="vertice"/>`; });
        if (mouse && rascunho.length) { const q = pontoDesenho(mouse), u = rascunho[rascunho.length - 1], [x, y] = tela(q); s += `<text x="${r1(x + 10)}" y="${r1(y - 10)}" class="cota">${fmt(Math.hypot(q[0] - u[0], q[1] - u[1]))} m</text>`; }
    }
    if (modo === 'obst' && obstIni && mouse) s += `<polygon points="${pts2(GEOM.caixa([Math.min(obstIni[0], mouse[0]), Math.min(obstIni[1], mouse[1]), Math.max(obstIni[0], mouse[0]), Math.max(obstIni[1], mouse[1])]))}" class="rascunho"/>`;
    if (modo === 'editar') T.forEach(q => { const [x, y] = tela(q); s += `<circle cx="${r1(x)}" cy="${r1(y)}" r="5" class="vertice" stroke-width="2"/>`; });
    svg.innerHTML = '<defs><pattern id="zebra-pcd" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#fff"/><rect width="3.5" height="8" fill="#2563EB"/></pattern></defs>' + s;
    $('info-terreno').textContent = T.length >= 3 ? `terreno ${fmt(Math.abs(GEOM.areaDe(T)))} m² • ${T.length} vértices • frente ${S.frente >= 0 ? 'marcada' : '(maior lado; marque a frente)'}${S.geo ? ' • georreferenciado' : ''}` : 'sem terreno: desenhe, importe ou escolha um exemplo';
}
const centro = GEOM.centro;
/* calçada do estacionamento (faixa p.calcada por fora da área de vagas nas laterais e fundos): única fonte para app, blocos-ajuste e vagas-ajuste, cacheada no cenário */
function anelCalcada(cen, p) {
    const E = cen && cen.estacionavel, n = E ? E.length : 0;
    if (!E || !(p.calcada > 0) || n !== cen.lados.length) return null;
    if (cen._calcadaMed === p.calcada) return cen._calcada;
    const fora = MOTOR.recuarAnel(E.map((a, k) => ({ a, b: E[(k + 1) % n], frente: cen.lados[k].frente })), l => (l.frente ? 0 : -p.calcada));
    cen._calcadaMed = p.calcada;
    return (cen._calcada = fora.valido ? fora.vertices : null);
}
function calcadaSvg(cen, p) {
    const fora = anelCalcada(cen, p);
    if (!fora) return '';
    const d = P => 'M' + P.map(q => tela(cen.paraMundo(q)).map(r1).join(',')).join('L') + 'Z';
    return `<path d="${d(fora)} ${d(cen.estacionavel.slice().reverse())}" class="calcada" fill-rule="evenodd"/>`;
}

/* setas de sentido: mão única (corredor com sen) uma seta; mão dupla, duas */
function setas(v) {
    const [a, b] = v.eixo, len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len * V.k < 40) return '';
    const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, h = Math.min(1.6, len / 6);
    const seta = (c, d) => {
        const p0 = [c[0] - ux * h * d, c[1] - uy * h * d], p1 = [c[0] + ux * h * d, c[1] + uy * h * d];
        const w1 = [p1[0] - ux * 0.7 * d - uy * 0.5, p1[1] - uy * 0.7 * d + ux * 0.5], w2 = [p1[0] - ux * 0.7 * d + uy * 0.5, p1[1] - uy * 0.7 * d - ux * 0.5];
        return `<polyline points="${pts2([p0, p1])}" class="seta" stroke-width="1.6"/><polyline points="${pts2([w1, p1, w2])}" class="seta" stroke-width="1.6"/>`;
    };
    const n = Math.max(1, Math.floor(len / 30)), out = [];
    for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, c = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        if (v.sen) out.push(seta(c, 1));
        else { const o = [-uy * v.largura, ux * v.largura]; out.push(seta([c[0] + o[0], c[1] + o[1]], 1), seta([c[0] - o[0], c[1] - o[1]], -1)); }
    }
    return out.join('');
}

/* faixa de acúmulo: o desenho do UP (desenhoAcumulo, só o que fica no lote) levado ao lugar dela no terreno */
function faixaSvg(cen, fx, F) {
    const a0 = cen.paraMundo([0, 0]), ang = -cen.rot * 180 / Math.PI;
    const sw = 0.06;
    const t = `translate(${V.tx} ${V.ty}) scale(${V.k} ${-V.k}) translate(${a0[0]} ${a0[1]}) rotate(${ang}) translate(${fx.m ? fx.t + F.L : fx.t} 0) scale(${fx.m ? -1 : 1} 1) scale(1 -1)`;
    return `<g transform="${t}" style="--sw:${sw}px">${desenhoAcumulo(F.o, true)}</g>`;
}

/* sentido da rua: setas na pista, fora do lote, junto à frente (plano local: y < 0) */
function ruaSvg(cen, sentido) {
    const L = cen.frente.x1, lin = (ya, x0, x1) => {
        const a = tela(cen.paraMundo([x0, ya])), b = tela(cen.paraMundo([x1, ya])), dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1;
        const ux = dx / n, uy = dy / n, h = 9;
        return `<line x1="${r1(a[0])}" y1="${r1(a[1])}" x2="${r1(b[0])}" y2="${r1(b[1])}" class="rua" stroke-width="2.2"/>`
            + `<polyline points="${r1(b[0] - ux * h - uy * h * .6)},${r1(b[1] - uy * h + ux * h * .6)} ${r1(b[0])},${r1(b[1])} ${r1(b[0] - ux * h + uy * h * .6)},${r1(b[1] - uy * h - ux * h * .6)}" class="rua" stroke-width="2.2"/>`;
    };
    const y1 = -5.5, y2 = -8.5, m0 = L * 0.3, m1 = L * 0.7;
    let s = '';
    if (sentido !== 'dir') s += lin(sentido === 'dupla' ? y2 : y1, m1, m0);     // ⇐ (sentido -x)
    if (sentido !== 'esq') s += lin(y1, m0, m1);                                  // ⇒ (sentido +x)
    const t = tela(cen.paraMundo([L / 2, sentido === 'dupla' ? -11.5 : -8.5]));
    return s + `<text x="${r1(t[0])}" y="${r1(t[1])}" class="rua-t" text-anchor="middle" dominant-baseline="middle">RUA${sentido === 'dupla' ? ' (MÃO DUPLA)' : ''}</text>`;
}
/* áreas sem uso: a máscara das métricas (plano local) como imagem, sobras fortes e recuos claros */
const cacheMascara = new WeakMap();
function semUsoSvg(cen, M) {
    if (!cacheMascara.has(M)) {
        const cv = document.createElement('canvas'); cv.width = M.nx; cv.height = M.ny;
        const cx = cv.getContext('2d'), img = cx.createImageData(M.nx, M.ny);
        for (let i = 0; i < M.cel.length; i++) {
            const v = M.cel[i]; if (!v) continue;
            const k = i * 4;
            if (v === 1) { img.data[k] = 245; img.data[k + 1] = 158; img.data[k + 2] = 11; img.data[k + 3] = 120; }
            else { img.data[k] = 148; img.data[k + 1] = 163; img.data[k + 2] = 184; img.data[k + 3] = 45; }
        }
        cx.putImageData(img, 0, 0);
        cacheMascara.set(M, cv.toDataURL());
    }
    const a0 = cen.paraMundo([0, 0]), ang = -cen.rot * 180 / Math.PI;
    return `<g transform="translate(${V.tx} ${V.ty}) scale(${V.k} ${-V.k}) translate(${a0[0]} ${a0[1]}) rotate(${ang})"><image href="${cacheMascara.get(M)}" x="${M.x0}" y="${M.y0}" width="${M.nx * M.r}" height="${M.ny * M.r}" preserveAspectRatio="none" style="image-rendering:pixelated"/></g>`;
}

/* =========================================================
   MOUSE E TECLADO
   ========================================================= */
const DICAS = {
    nav: 'Arraste para deslocar; roda do mouse = zoom.',
    desenhar: 'Clique nos vértices (grade de 0,50 m). Digite a distância + Enter para o próximo ponto na direção do mouse. Shift = ortogonal. Enter ou clique no 1º ponto fecha; Esc cancela.',
    editar: 'Arraste um vértice. Duplo clique num lado acrescenta vértice; duplo clique num vértice o apaga.',
    frente: 'Clique no lado que é a FRENTE (onde fica a faixa de acúmulo).',
    obst: 'Clique em dois cantos opostos do obstáculo. Ctrl + clique num obstáculo o apaga.'
};
function mudarModo(m) {
    modo = m; rascunho = []; obstIni = null; digitado = ''; $('digitado').textContent = '';
    document.querySelectorAll('#ferramentas [data-modo]').forEach(b => b.classList.toggle('ativo', b.dataset.modo === m));
    svg.classList.toggle('desenhando', m !== 'nav');
    $('dica').textContent = DICAS[m];
    render();
}
document.querySelectorAll('#ferramentas [data-modo]').forEach(b => b.onclick = () => mudarModo(b.dataset.modo));

const snap = v => Math.round(v * 2) / 2;
let shift = false;
function pontoDesenho(m) {
    let q = [snap(m[0]), snap(m[1])];
    const u = rascunho[rascunho.length - 1];
    if (u && shift) q = Math.abs(m[0] - u[0]) > Math.abs(m[1] - u[1]) ? [q[0], u[1]] : [u[0], q[1]];
    return q;
}
const eventoMundo = e => { const r = svg.getBoundingClientRect(); return mundo(e.clientX - r.left, e.clientY - r.top); };
const pertoPx = (a, b, px = 9) => Math.hypot(a[0] - b[0], a[1] - b[1]) * V.k < px;
function ladoMaisPerto(m) {
    let melhor = -1, d = Infinity;
    S.terreno.forEach((a, i) => {
        const b = S.terreno[(i + 1) % S.terreno.length], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
        const t = Math.max(0, Math.min(1, ((m[0] - a[0]) * dx + (m[1] - a[1]) * dy) / L2));
        const dd = Math.hypot(m[0] - a[0] - t * dx, m[1] - a[1] - t * dy);
        if (dd < d) { d = dd; melhor = i; }
    });
    return d * V.k < 14 ? melhor : -1;
}
function terrenoMudou() { resultado = null; cenarios = []; mostrarResultado(); mostrarCenarios(); salvarLocal(); render(); }
/* só a frente mudou: os cenários das outras frentes ficam; se esta frente já foi calculada, mostra o resultado dela */
function frenteMudou() {
    const c = cenarios.find(x => x.frente === frenteEfetiva());
    resultado = c ? c.resultado : null; selChave = null;
    $('avisos').innerHTML = '';
    if (!c && cenarios.length) aviso(`Frente trocada para o lado ${frenteEfetiva() + 1}: clique em GERAR VAGAS para calcular este cenário (os das outras frentes estão guardados).`);
    mostrarResultado(); mostrarCenarios(); salvarLocal(); render();
}

svg.addEventListener('mousedown', e => {
    const m = eventoMundo(e);
    if (modo === 'nav' || e.button === 1) { arrasto = { tipo: 'pan', sx: e.clientX, sy: e.clientY, tx: V.tx, ty: V.ty }; return; }
    if (modo === 'editar') {
        const i = S.terreno.findIndex(q => pertoPx(q, m));
        if (i >= 0) arrasto = { tipo: 'vertice', i };
        else arrasto = { tipo: 'pan', sx: e.clientX, sy: e.clientY, tx: V.tx, ty: V.ty };
    }
});
window.addEventListener('mousemove', e => {
    if (arrasto && arrasto.tipo === 'pan') { V.tx = arrasto.tx + e.clientX - arrasto.sx; V.ty = arrasto.ty + e.clientY - arrasto.sy; render(); return; }
    if (e.target !== svg && !svg.contains(e.target)) return;
    mouse = eventoMundo(e);
    shift = e.shiftKey;
    $('coord').textContent = `x ${fmt(mouse[0])}  y ${fmt(mouse[1])}`;
    if (arrasto && arrasto.tipo === 'vertice') { S.terreno[arrasto.i] = [snap(mouse[0]), snap(mouse[1])]; resultado = null; }
    if ((modo !== 'nav' && modo !== 'blocos' && modo !== 'ajuste') || arrasto) render();        // nos ajustes, quem desenha são os blocos-ajuste.js / vagas-ajuste.js
});
window.addEventListener('mouseup', () => { if (arrasto && arrasto.tipo === 'vertice') terrenoMudou(); arrasto = null; });
svg.addEventListener('click', e => {
    const m = eventoMundo(e);
    if (modo === 'desenhar') {
        if (rascunho.length >= 3 && pertoPx(rascunho[0], m, 10)) return fecharRascunho();
        rascunho.push(pontoDesenho(m)); render();
    } else if (modo === 'frente') {
        const i = ladoMaisPerto(m);
        if (i >= 0) { S.frente = i; frenteMudou(); }
    } else if (modo === 'obst') {
        if (e.ctrlKey) { const i = S.obst.findIndex(o => GEOM.dentro(m, o)); if (i >= 0) { S.obst.splice(i, 1); terrenoMudou(); } return; }
        const q = [snap(m[0]), snap(m[1])];
        if (!obstIni) { obstIni = q; return; }
        const bx = [Math.min(obstIni[0], q[0]), Math.min(obstIni[1], q[1]), Math.max(obstIni[0], q[0]), Math.max(obstIni[1], q[1])];
        obstIni = null;
        if (bx[2] - bx[0] > 0.4 && bx[3] - bx[1] > 0.4) { S.obst.push(GEOM.caixa(bx)); terrenoMudou(); }
    }
});
svg.addEventListener('dblclick', e => {
    if (modo !== 'editar') return;
    const m = eventoMundo(e), i = S.terreno.findIndex(q => pertoPx(q, m));
    if (i >= 0 && S.terreno.length > 3) { S.terreno.splice(i, 1); if (S.frente >= S.terreno.length) S.frente = -1; terrenoMudou(); return; }
    const l = ladoMaisPerto(m);
    if (l >= 0) { S.terreno.splice(l + 1, 0, [snap(m[0]), snap(m[1])]); if (S.frente > l) S.frente++; terrenoMudou(); }
});
svg.addEventListener('wheel', e => {
    e.preventDefault();
    const r = svg.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top, m = mundo(sx, sy);
    V.k = Math.max(0.3, Math.min(200, V.k * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
    V.tx = sx - m[0] * V.k; V.ty = sy + m[1] * V.k;
    render();
}, { passive: false });
function fecharRascunho() {
    if (rascunho.length < 3) return;
    S.terreno = rascunho; S.frente = -1; S.geo = null; S.nome = 'desenhado';
    rascunho = []; mudarModo('frente'); terrenoMudou();
}
window.addEventListener('keydown', e => {
    shift = e.shiftKey;
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    if (modo === 'desenhar') {
        if (/^[0-9.,]$/.test(e.key)) { digitado += e.key; }
        else if (e.key === 'Backspace') { digitado = digitado.slice(0, -1); }
        else if (e.key === 'Enter') {
            const d = num(digitado.replace('.', ','));
            if (d > 0 && rascunho.length && mouse) {
                const u = rascunho[rascunho.length - 1], q = pontoDesenho(mouse), n = Math.hypot(q[0] - u[0], q[1] - u[1]) || 1;
                rascunho.push([u[0] + (q[0] - u[0]) / n * d, u[1] + (q[1] - u[1]) / n * d]);
            } else if (!digitado) fecharRascunho();
            digitado = '';
        } else if (e.key === 'Escape') { rascunho = []; digitado = ''; }
        $('digitado').textContent = digitado ? digitado + ' m' : '';
        render();
    } else if (e.key === 'Escape') { obstIni = null; mudarModo('nav'); }
});

/* =========================================================
   IMPORTAÇÃO
   ========================================================= */
function deGraus(aneis, frentesLatLng) {
    // aneis: [[lng, lat]...] do maior polígono -> metros em volta do 1º ponto
    const [lng0, lat0] = aneis[0], kx = 111320 * Math.cos(lat0 * Math.PI / 180), ky = 110540;
    let T = aneis.map(([lng, lat]) => [(lng - lng0) * kx, (lat - lat0) * ky]);
    if (T.length > 3 && Math.hypot(T[0][0] - T[T.length - 1][0], T[0][1] - T[T.length - 1][1]) < 0.01) T = T.slice(0, -1);
    S.terreno = T; S.geo = { lng0, lat0, kx, ky }; S.frente = -1; S.obst = [];
    if (frentesLatLng && frentesLatLng.length) {
        const [[la, lo], [lb, lob]] = frentesLatLng[0], A = [(lo - lng0) * kx, (la - lat0) * ky], B = [(lob - lng0) * kx, (lb - lat0) * ky];
        S.frente = T.findIndex((q, i) => { const r = T[(i + 1) % T.length]; return (Math.hypot(q[0] - A[0], q[1] - A[1]) < 0.5 && Math.hypot(r[0] - B[0], r[1] - B[1]) < 0.5) || (Math.hypot(q[0] - B[0], q[1] - B[1]) < 0.5 && Math.hypot(r[0] - A[0], r[1] - A[1]) < 0.5); });
    }
}
function poligonosGeoJSON(gj) {
    const out = [];
    const geo = g => { if (!g) return; if (g.type === 'Polygon') out.push(g.coordinates[0]); else if (g.type === 'MultiPolygon') g.coordinates.forEach(p => out.push(p[0])); else if (g.type === 'GeometryCollection') g.geometries.forEach(geo); };
    if (gj.type === 'FeatureCollection') gj.features.forEach(f => geo(f.geometry)); else if (gj.type === 'Feature') geo(gj.geometry); else geo(gj);
    return out.map(a => a.map(c => [c[0], c[1]]));
}
const maiorAnel = lista => lista.reduce((m, a) => { const ar = Math.abs(GEOM.areaDe(a.map(([x, y]) => [x * Math.cos(y * Math.PI / 180), y]))); return ar > m.ar ? { a, ar } : m; }, { a: null, ar: -1 }).a;
$('arquivo').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    const txt = await f.text(), ext = f.name.split('.').pop().toLowerCase();
    try {
        let aneis = [], frentes = null;
        if (ext === 'kml') {
            const doc = new DOMParser().parseFromString(txt, 'text/xml');
            aneis = [...doc.getElementsByTagName('coordinates')].map(c => c.textContent.trim().split(/\s+/).map(t => t.split(',').map(Number)).map(([lng, lat]) => [lng, lat]));
        } else {
            const d = JSON.parse(txt);
            if (d.app && d.campos) {                                                 // projeto do UP!
                if (d.mapa && d.mapa.geojson) aneis.push(...poligonosGeoJSON(d.mapa.geojson));
                (d.terrenos || []).forEach(t => (t.poligono || []).forEach(pol => aneis.push(pol[0].map(([lat, lng]) => [lng, lat]))));
                frentes = d.lados && d.lados.frentes;
                ['inp-acumulo-pistas', 'inp-acumulo-perp'].forEach((k, i) => { const v = d.campos[k]; if (v && /^[123]$/.test(v)) document.querySelector(`[data-p="${i ? 'perp' : 'pistasOpcao'}"]`).value = v; });
            } else aneis = poligonosGeoJSON(d);
        }
        const a = maiorAnel(aneis.filter(x => x.length >= 3));
        if (!a) throw new Error('nenhum polígono no arquivo');
        deGraus(a, frentes);
        S.nome = f.name;
        terrenoMudou(); enquadrar();
        if (S.frente < 0) mudarModo('frente');
    } catch (err) { aviso('Não consegui ler o arquivo: ' + err.message, true); }
    e.target.value = '';
};
const EXEMPLOS = {
    ret: [[0, 0], [60, 0], [60, 40], [0, 40]],
    L: [[0, 0], [80, 0], [80, 30], [40, 30], [40, 60], [0, 60]],
    trap: [[0, 0], [120, 0], [110, 90], [-10, 80]],
    estreito: [[0, 0], [25, 0], [25, 90], [0, 90]]
};
$('exemplos').onchange = e => {
    const k = e.target.value; if (!k) return;
    S = { terreno: EXEMPLOS[k].map(q => q.slice()), frente: 0, obst: [], geo: null, nome: 'exemplo ' + k };
    e.target.value = ''; terrenoMudou(); enquadrar();
};
$('enquadrar').onclick = enquadrar;
/* janela de confirmação (Sim / Não); Enter = Sim, Esc = Não. Devolve uma Promise<boolean> */
function confirmar(titulo, texto) {
    return new Promise(ok => {
        const fundo = document.createElement('div');
        fundo.className = 'modal-fundo';
        fundo.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-t"><h4 id="modal-t">${escHtml(titulo)}</h4><p>${escHtml(texto)}</p>
            <div class="modal-botoes"><button type="button" class="modal-nao">Não</button><button type="button" class="modal-sim">Sim</button></div></div>`;
        const fechar = v => { document.removeEventListener('keydown', tecla, true); fundo.remove(); ok(v); };
        const tecla = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(false); } else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); fechar(true); } };
        fundo.querySelector('.modal-sim').onclick = () => fechar(true);
        fundo.querySelector('.modal-nao').onclick = () => fechar(false);
        fundo.onclick = e => { if (e.target === fundo) fechar(false); };
        document.addEventListener('keydown', tecla, true);
        document.body.appendChild(fundo);
        fundo.querySelector('.modal-nao').focus();
    });
}
$('limpar').onclick = async () => {
    if (!S.terreno.length && !S.obst.length) return mudarModo('desenhar');
    const extra = cenarios.length ? ` Os ${cenarios.length} cenário(s) calculados também serão descartados.` : resultado ? ' O resultado calculado também será descartado.' : '';
    if (!await confirmar('Limpar o terreno?', 'O terreno, a frente e os obstáculos serão apagados.' + extra)) return;
    S = { terreno: [], frente: -1, obst: [], geo: null, nome: '' }; terrenoMudou(); mudarModo('desenhar');
};

/* =========================================================
   GERAR E RESULTADOS
   ========================================================= */
function aviso(t, erro = false) { $('avisos').innerHTML += `<div class="${erro ? 'erro' : ''}">${escHtml(t)}</div>`; }
/* ANDAMENTO: painel por cima do desenho (etapa, barra, relógio, contadores, melhor até agora); o desenho e a lista
   mostram o melhor arranjo já refinado enquanto o resto continua */
let sinalAtual = null, selChave = null;
const mmss = seg => `${Math.floor(seg / 60)}:${String(Math.floor(seg % 60)).padStart(2, '0')}`;
function mostrarProcessando(ligado) {
    $('processando').hidden = !ligado;
    $('gerar').disabled = ligado;
    $('gerar').textContent = ligado ? '⏳ CALCULANDO…' : '✨ GERAR VAGAS';
    $('gerar-todas').disabled = ligado;
}
function atualizarProcessando(f, etapa, info = {}) {
    $('proc-barra').style.width = (Math.max(0.02, f) * 100).toFixed(1) + '%';
    $('proc-etapa').textContent = `${etapa}${info.total ? ` (${info.feitas || 0}/${info.total})` : ''}`;
    const partes = [];
    if (info.orientacoes) partes.push(`${info.orientacoes} orientações`);
    if (info.arranjos) partes.push(`${info.arranjos} arranjos comparados`);
    if (info.refinos) partes.push(`${info.refinos} refinados`);
    if (info.nucleos) partes.push(info.nucleos > 1 ? `${info.nucleos} núcleos` : 'sem paralelismo');
    if (info.esforco) partes.push(`esforço ${info.esforco}`);
    $('proc-detalhe').textContent = partes.join(' • ');
    $('proc-melhor').textContent = info.melhor ? `Melhor até agora: ${info.melhor.n} vagas — ${tituloDe(info.melhor)}`
        : info.melhorGrossa ? `Estimativa da 1ª etapa: cerca de ${info.melhorGrossa} vagas (o refino ainda vai melhorar)` : '';
}
$('proc-parar').onclick = () => {
    if (!sinalAtual) return;
    sinalAtual.cancelado = true;
    if (sinalAtual.aoCancelar) sinalAtual.aoCancelar();
    $('proc-etapa').textContent = 'Interrompendo…';
};
/* CENÁRIOS: um resultado por frente do lote. Trocar a frente guarda o resultado da anterior; os cenários valem até o
   terreno, os obstáculos ou a importação mudarem. "Gerar para todas as frentes" calcula um cenário por lado (>= 10 m). */
let cenarios = [];                                     // [{ frente, comp, resultado }]
const frenteEfetiva = () => (S.frente >= 0 && S.frente < S.terreno.length ? S.frente : maiorLado());
const compLado = i => { const a = S.terreno[i], b = S.terreno[(i + 1) % S.terreno.length]; return Math.hypot(b[0] - a[0], b[1] - a[1]); };
/* cenário sem a faixa de acúmulo exigida (a frente é curta demais): não concorre na comparação */
const cenarioValido = c => !(c.resultado.p.faixa && !c.resultado.melhores[0].pistas);
function guardarCenario(r) {
    if (!r || !r.melhores || !r.melhores.length) return;
    cenarios = cenarios.filter(c => c.frente !== r.frente);
    cenarios.push({ frente: r.frente, comp: compLado(r.frente), resultado: r });
    cenarios.sort((x, y) => x.frente - y.frente);
}
function validar(p) {
    if (S.terreno.length < 3) return 'Desenhe, importe ou escolha um terreno.';
    if (!p.angulos.length) return 'Marque ao menos um ângulo de vaga.';
    if (!p.modos.length) return 'Marque ao menos uma circulação.';
    if (p.angulos.every(a => a !== 90) && !p.modos.some(m => m !== 'pente')) return 'Vaga a 60°, 45°, 30° ou paralela usa via de mão única: só nos anéis.';
    return '';
}
/* calcula a frente atual (S.frente); rotulo vai na frente da etapa no painel de andamento */
async function calcularFrente(p, sinal, rotulo, t0, executor = null) {
    const cen = cenarioAtual(p), f = frenteEfetiva();
    if (!cen) { aviso(`Lado ${f + 1}: terreno inválido.`, true); return null; }
    const r = await MOTOR.gerar(cen, p, (fr, etapa, info) => atualizarProcessando(fr, rotulo + etapa, info), {
        sinal, executor,
        aoParcial: lista => {                           // prévia: o melhor arranjo já refinado
            resultado = { melhores: lista, cen, p, frente: f, parcial: true, tempo: (performance.now() - t0) / 1000 };
            mostrarResultado(); render();
        }
    });
    r.cen = cen; r.p = p; r.frente = f; r.tempo = (performance.now() - t0) / 1000;
    if (r.stats) console.info('busca', 'lado ' + (f + 1), r.stats);
    return r;
}
async function executar(frentes) {
    $('avisos').innerHTML = '';
    const p = parametros(), erro = validar(p);
    if (erro) return aviso(erro, true);
    if (frentes.length === 1 && S.frente < 0) aviso('Frente não marcada: usei o maior lado (ferramenta "Marcar frente").');
    const varias = frentes.length > 1, sinal = { cancelado: false };
    sinalAtual = sinal; selChave = null;
    mostrarProcessando(true);
    atualizarProcessando(0, 'Preparando…');
    const t0 = performance.now(), relogio = setInterval(() => { $('proc-tempo').textContent = mmss((performance.now() - t0) / 1000); }, 250);
    const ex = varias ? MOTOR.criarExecutor(sinal) : null;
    try {
        for (let k = 0; k < frentes.length && !sinal.cancelado; k++) {
            S.frente = frentes[k];
            resultado = null; mostrarResultado(); mostrarCenarios(); render();
            const r = await calcularFrente(p, sinal, varias ? `Frente ${k + 1}/${frentes.length} (lado ${frentes[k] + 1}) • ` : '', performance.now(), ex);
            if (!r) continue;
            resultado = r;
            const pre = varias ? `Lado ${r.frente + 1}: ` : '';
            if (r.aviso) aviso(pre + r.aviso);
            if (r.erro) aviso(pre + r.erro, true);
            guardarCenario(r);
            mostrarCenarios();
        }
    } catch (err) { console.error(err); aviso('Erro no motor: ' + err.message, true); }
    finally { if (ex) ex.fim(); clearInterval(relogio); mostrarProcessando(false); sinalAtual = null; }
    if (varias && cenarios.length) {                   // abre o cenário válido com mais vagas
        const validos = cenarios.filter(cenarioValido), base = validos.length ? validos : cenarios;
        const m = base.reduce((x, y) => (y.resultado.melhores[0].n > x.resultado.melhores[0].n ? y : x));
        S.frente = m.frente; resultado = m.resultado;
    }
    salvarLocal(); mostrarResultado(); mostrarCenarios(); render(); requestAnimationFrame(enquadrar);       // o comparativo encolhe o desenho
    if (typeof aplicarAtualizacaoPendente === 'function') aplicarAtualizacaoPendente();
}
/* lados que podem ser frente: 10 m ou mais */
const ladosCandidatos = () => S.terreno.map((_, i) => i).filter(i => compLado(i) >= 10);
$('gerar').onclick = () => executar([frenteEfetiva()]);
$('gerar-todas').onclick = () => {
    const l = ladosCandidatos();
    if (!l.length) return aviso('Nenhum lado com 10 m ou mais.', true);
    executar(l);
};
/* quadro dos cenários (um por frente) */
function mostrarCenarios() {
    const el = $('cenarios');
    if (!cenarios.length) { el.innerHTML = ''; return; }
    const pAtual = JSON.stringify(parametros()), fAt = frenteEfetiva();
    const validos = cenarios.filter(cenarioValido), top = Math.max(...(validos.length ? validos : cenarios).map(c => c.resultado.melhores[0].n));
    el.innerHTML = `<h3>CENÁRIOS POR FRENTE <small>clique para abrir</small></h3><table>`
        + cenarios.map(c => {
            const m = c.resultado.melhores[0], d = m.n - top, difere = JSON.stringify({ ...c.resultado.p, faixaFixa: undefined }) !== pAtual;
            const ok = cenarioValido(c);
            return `<tr data-f="${c.frente}" class="${c.frente === fAt ? 'sel' : ''}${ok ? '' : ' inval'}"><td><b>L${c.frente + 1}</b> • ${fmt(c.comp, 1)} m${difere ? ' <span title="calculado com parâmetros diferentes dos atuais">⚠</span>' : ''}</td>
                <td><small>${ok ? NOME_MODO[m.c.modo] : 'faixa de acúmulo não cabe'}</small></td><td class="n">${m.n}</td><td class="d">${!ok ? '—' : d ? d : '★'}</td></tr>`;
        }).join('') + '</table>'
        + (cenarios.some(c => !cenarioValido(c)) ? '<p class="nota">Riscados: a frente é curta demais para a faixa de acúmulo exigida; o número é sem a faixa e não entra na comparação.</p>' : '')
        + (cenarios.some(c => JSON.stringify({ ...c.resultado.p, faixaFixa: undefined }) !== pAtual) ? '<p class="nota">⚠ cenário calculado com parâmetros diferentes dos atuais: gere de novo para comparar em pé de igualdade.</p>' : '');
    el.querySelectorAll('tr[data-f]').forEach(tr => tr.onclick = () => {
        if (sinalAtual) return;
        S.frente = +tr.dataset.f; frenteMudou(); requestAnimationFrame(enquadrar);
    });
}
const NOME_MODO = { pente: 'TRONCO + PENTE', anel: 'ANEL (2 TRONCOS)', perimetral: 'ANEL PERIMETRAL' };
const nomeAng = a => a === 0 ? 'PARALELA' : a + '°';
const nomeFamilia = f => f === 'misto' ? 'ÂNGULOS MISTOS' : 'VAGA ' + nomeAng(+f);
const tituloDe = ({ modo, familia, pistas }) => `${NOME_MODO[modo]} • ${nomeFamilia(familia)}${pistas ? ` • FAIXA ${pistas} PISTA${pistas > 1 ? 'S' : ''}` : ''}`;
const chaveDe = m => m.c.modo + '|' + m.c.familia + '|' + m.pistas;
function mostrarResultado() {
    const r = resultado;
    $('comparativo').hidden = !(r && r.melhores.length);
    if (!r || !r.melhores.length) { $('lista').innerHTML = ''; $('resumo').innerHTML = ''; $('comparativo').innerHTML = ''; return; }
    const titulo = m => tituloDe({ modo: m.c.modo, familia: m.c.familia, pistas: m.pistas });
    // a seleção segue a alternativa (a ordem muda enquanto os resultados chegam)
    sel = Math.max(0, selChave ? r.melhores.findIndex(m => chaveDe(m) === selChave) : 0);
    $('lista').innerHTML = r.melhores.map((m, i) => `<div class="alt${i === sel ? ' sel' : ''}" data-i="${i}">
        <b>${titulo(m)}${i === 0 ? (r.parcial ? '<span class="parcial">ATÉ AGORA</span>' : '<span class="top">MAIS VAGAS</span>') : ''}</b><span class="n">${m.n}</span>
        <small>${fmt(m.met.aproveitamento * 100, 0)}% do módulo ideal • ${fmt(m.met.loteVaga, 1)} m² de lote/vaga • sem uso ${fmt(m.met.semUso / m.met.lote * 100, 0)}%</small></div>`).join('');
    $('lista').querySelectorAll('.alt').forEach(el => el.onclick = () => selecionar(+el.dataset.i));

    // resumo da selecionada
    const m = r.melhores[sel], x = m.met, F = m.F && m.c.fx ? m.F : null, pc = v => fmt(v / x.lote * 100, 1) + '%';
    const usos = [['Vagas', x.vagas, '#2563EB'], ['Vias', x.vias, '#5B6470'], ['Faixa de acúmulo', x.faixa, '#94A3B8'], ['Obstáculos', x.obst, '#CBD5E1'],
                  ['Sobra (sem uso)', x.sobra, '#F59E0B'], ['Recuos sem uso', x.recuo, '#E2E8F0']].filter(u => u[1] > 0.05);
    const barra = `<div class="barra-uso">${usos.map(([t, v, c]) => `<i style="width:${(v / x.lote * 100).toFixed(2)}%;background:${c}" title="${t}: ${fmt(v)} m² (${pc(v)})"></i>`).join('')}</div>
        <div class="legenda-uso">${usos.map(([t, v, c]) => `<span style="--c:${c}">${t} ${pc(v)}</span>`).join('')}</div>`;
    const angs = Object.entries(x.porAng).map(([a, n]) => `${n} a ${nomeAng(+a)}`).join(' • ');
    const linhas = [
        ['VAGAS', ''], ['Número de vagas', m.n], ['… PCD • idosos', `${x.esp.pcd} • ${x.esp.idoso}${x.esp.faixas ? ` (${x.esp.faixas} vaga(s) viraram faixa PCD de 1,20 m)` : ''}`], ['Por ângulo', angs],
        ['Onde', Object.entries({ corredor: 'corredores', perimetro: 'perímetro', anel: 'anel (dentro)', tronco: 'troncos', acesso: 'acesso', cabeca: 'cabeças', inclinada: 'sobras inclinadas', paralela: 'sobras paralelas' })
            .filter(([k]) => x.porVia[k]).map(([k, t]) => `${x.porVia[k]} ${t}`).join(' • ')],
        ['USO DO LOTE', ''], ['Área do lote', fmt(x.lote) + ' m²'], ['Área de vagas', `${fmt(x.vagas)} m² (${pc(x.vagas)})`], ['Área de vias', `${fmt(x.vias)} m² (${pc(x.vias)})`],
        ['Faixa de acúmulo (no lote)', `${fmt(x.faixa)} m² (${pc(x.faixa)})`], ...(x.obst > 0.05 ? [['Obstáculos', `${fmt(x.obst)} m² (${pc(x.obst)})`]] : []),
        ['Área sem uso', `${fmt(x.semUso)} m² (${pc(x.semUso)})`], ['… sobra na área de vagas', fmt(x.sobra) + ' m²'], ['… recuos sem uso', fmt(x.recuo) + ' m²'],
        ['ÍNDICES', ''], ['Lote por vaga', fmt(x.loteVaga) + ' m²'], ['Circulação por vaga (vias + faixa)', fmt(x.pavVaga) + ' m²'],
        ['Eficiência (vagas ÷ vagas + vias)', fmt(x.eficiencia * 100, 1) + '%'],
        ['Aproveitamento do módulo ideal', `${fmt(x.aproveitamento * 100, 1)}% (ref. ${fmt(x.referencia, 0)} vagas)`],
        ['Vias', `${x.corredores} corredores • ${x.troncos} tronco(s)${x.anel ? ` • anel ${fmt(x.anel, 0)} m` : ''} • ${fmt(x.compVias, 0)} m`],
        ['Corredores a', `${fmt(m.th, m.th % 1 ? 2 : 0)}° da frente`],
        ...(F ? [['FAIXA DE ACÚMULO', ''], ['Veículos (3% de ' + m.n + ')', F.o.veiculos], ['Pistas • perp./pista • paralelos/pista', `${F.o.pistas} • ${F.o.perp} • ${F.o.par}`],
                 ['Testada ocupada', fmt(F.L) + ' m de ' + fmt(r.cen.frente.x1) + ' m'], ['Portões', m.c.fx.m ? 'à direita (espelhada; rua ⇒)' : 'à esquerda (rua ⇐)'],
                 ['Posição', `a ${fmt(m.c.fx.t)} m do início da frente`]] : [['FAIXA DE ACÚMULO', ''], ['—', 'sem faixa']]),
        ['BUSCA', ''], ['Tempo de cálculo', (r.parcial ? 'em andamento: ' : '') + fmt(r.tempo || 0, 1) + ' s' + (r.stats ? ` (${r.stats.paralelo ? r.stats.nucleos + ' núcleos em paralelo' : 'na página'}; esforço ${r.stats.esforco})` : '')],
        ...(r.stats ? [['Orientações varridas • testadas', `${r.stats.varridas} • ${r.stats.orientacoes}`], ['Arranjos comparados • refinados', `${r.stats.arranjos} • ${r.stats.refinos}`]] : [])
    ];
    $('resumo').innerHTML = barra + '<table>' + linhas.map(([a, b]) => b === '' ? `<tr><th colspan="2">${a}</th></tr>` : `<tr><td>${a}</td><td>${b}</td></tr>`).join('') + '</table>';

    // comparativo: uma linha por alternativa; em verde o melhor de cada coluna
    const cols = [['Vagas', m => m.n, 'max', v => v], ['% módulo ideal', m => m.met.aproveitamento * 100, 'max', v => fmt(v, 1)], ['Área vagas (m²)', m => m.met.vagas, '', v => fmt(v, 0)], ['Vias (m²)', m => m.met.vias, 'min', v => fmt(v, 0)],
        ['Faixa (m²)', m => m.met.faixa, '', v => fmt(v, 0)], ['Sem uso (m²)', m => m.met.semUso, 'min', v => fmt(v, 0)], ['Sem uso %', m => m.met.semUso / m.met.lote * 100, 'min', v => fmt(v, 1)],
        ['Lote/vaga (m²)', m => m.met.loteVaga, 'min', v => fmt(v, 1)], ['Circ./vaga (m²)', m => m.met.pavVaga, 'min', v => fmt(v, 1)], ['Eficiência %', m => m.met.eficiencia * 100, 'max', v => fmt(v, 1)],
        ['Faixa: veíc. • testada', m => m.F ? m.F.L : 0, '', (v, m) => m.F ? `${m.F.o.veiculos} • ${fmt(m.F.L, 1)} m` : '—']];
    const extremos = cols.map(([, f, t]) => { if (!t) return null; const vs = r.melhores.map(f); return t === 'max' ? Math.max(...vs) : Math.min(...vs); });
    $('comparativo').innerHTML = `<table><thead><tr><th>ALTERNATIVA</th>${cols.map(c => `<th>${c[0]}</th>`).join('')}</tr></thead><tbody>`
        + r.melhores.map((m, i) => `<tr data-i="${i}" class="${i === sel ? 'sel' : ''}"><td>${titulo(m)} <small>• corredores a ${fmt(m.th, m.th % 1 ? 1 : 0)}°</small></td>`
            + cols.map(([, f, t, fm], k) => { const v = f(m); return `<td class="${t && Math.abs(v - extremos[k]) < 1e-6 ? 'max' : ''}">${fm(v, m)}</td>`; }).join('') + '</tr>').join('')
        + '</tbody></table>';
    $('comparativo').querySelectorAll('tr[data-i]').forEach(tr => tr.onclick = () => selecionar(+tr.dataset.i));
}
function selecionar(i) { sel = i; selChave = resultado && resultado.melhores[i] ? chaveDe(resultado.melhores[i]) : null; mostrarResultado(); render(); }
document.querySelectorAll('[data-cam]').forEach(el => el.onchange = () => { salvarLocal(); render(); });
document.querySelectorAll('#painel input, #painel select').forEach(el => el.addEventListener('change', () => { salvarLocal(); render(); mostrarCenarios(); }));

/* =========================================================
   EXPORTAR
   ========================================================= */
function baixar(nome, conteudo, tipo) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
    a.download = nome; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const nomeBase = () => (S.nome || 'terreno').replace(/\.[^.]+$/, '').replace(/[^\w-]+/g, '_') + (resultado && resultado.melhores[sel] ? `_L${(resultado.frente ?? frenteEfetiva()) + 1}_${resultado.melhores[sel].c.modo}_${resultado.melhores[sel].c.familia}_${resultado.melhores[sel].n}vagas` : '');
$('exp-svg').onclick = () => {
    const bb = svg.getBoundingClientRect();
    const css = [...document.styleSheets].flatMap(sh => { try { return [...sh.cssRules].map(r => r.cssText); } catch (e) { return []; } }).filter(t => /^\.(lote|estac|frente|obst|via|vaga|seta|cota|num)/.test(t)).join('\n');
    baixar(nomeBase() + '.svg', `<svg xmlns="${NS}" width="${bb.width}" height="${bb.height}" viewBox="0 0 ${bb.width} ${bb.height}"><style>${css}</style><rect width="100%" height="100%" fill="#fff"/>${svg.innerHTML}</svg>`, 'image/svg+xml');
};
function camadasMundo() {
    const lay = resultado && resultado.melhores[sel];
    const out = [{ camada: 'TERRENO', P: S.terreno }];
    if (resultado && resultado.cen.estacionavel) out.push({ camada: 'AREA_VAGAS', P: resultado.cen.estacionavel.map(resultado.cen.paraMundo) });
    S.obst.forEach(o => out.push({ camada: 'OBSTACULOS', P: o }));
    if (lay) {
        const w = MOTOR.paraMundo(resultado.cen, lay);
        w.vias.forEach(v => out.push({ camada: 'VIAS_' + v.tipo.toUpperCase(), P: v.P }));
        let k = 0;
        w.vagas.forEach(v => out.push(v.tipo === 'faixa' ? { camada: 'FAIXA_PCD', P: v.P } : { camada: v.tipo === 'pcd' ? 'VAGAS_PCD' : v.tipo === 'idoso' ? 'VAGAS_IDOSO' : 'VAGAS', P: v.P, id: ++k, a: v.a }));
        if (lay.c.fx) lay.c.fx.res.forEach(q => out.push({ camada: 'FAIXA_ACUMULO', P: q.map(resultado.cen.paraMundo) }));
    }
    return out;
}
$('exp-dxf').onclick = () => {
    const L = ['0', 'SECTION', '2', 'ENTITIES'];
    camadasMundo().forEach(e => {
        L.push('0', 'LWPOLYLINE', '8', e.camada, '90', String(e.P.length), '70', '1');
        e.P.forEach(([x, y]) => L.push('10', x.toFixed(3), '20', y.toFixed(3)));
        if (e.id) { const c = centro(e.P); L.push('0', 'TEXT', '8', 'VAGAS_NUM', '10', c[0].toFixed(3), '20', c[1].toFixed(3), '40', '0.6', '1', String(e.id)); }
    });
    L.push('0', 'ENDSEC', '0', 'EOF');
    baixar(nomeBase() + '.dxf', L.join('\r\n'), 'application/dxf');
};
$('exp-geo').onclick = () => {
    const g = S.geo, conv = g ? ([x, y]) => [g.lng0 + x / g.kx, g.lat0 + y / g.ky] : q => q;
    const fc = { type: 'FeatureCollection', features: camadasMundo().map(e => ({ type: 'Feature', properties: { camada: e.camada, ...(e.id ? { vaga: e.id, angulo: e.a } : {}) },
        geometry: { type: 'Polygon', coordinates: [[...e.P, e.P[0]].map(conv)] } })) };
    if (!g) fc.crs_nota = 'coordenadas locais em metros (terreno desenhado)';
    baixar(nomeBase() + '.geojson', JSON.stringify(fc), 'application/geo+json');
};

/* =========================================================
   INÍCIO
   ========================================================= */
window.addEventListener('resize', render);
/* ALÇAS dos painéis (o da esquerda e o da direita): arrastar alarga, duplo clique volta ao padrão; a largura fica no navegador */
document.querySelectorAll('.alca[data-alca]').forEach(alca => {
    const painel = $(alca.dataset.alca), chave = 'gerador-largura-' + alca.dataset.alca, esq = alca.dataset.alca === 'painel';
    const largura = l => { painel.style.width = l ? Math.round(Math.max(240, Math.min(l, innerWidth * 0.45))) + 'px' : ''; };
    const por = l => { largura(l); render(); };
    try { largura(+localStorage.getItem(chave) || 0); } catch (e) { /* sem armazenamento: o padrão */ }
    alca.addEventListener('pointerdown', e => {
        const r = painel.getBoundingClientRect(), mover = ev => por(esq ? ev.clientX - r.left : r.right - ev.clientX);
        alca.setPointerCapture(e.pointerId); document.body.classList.add('arrastando-alca');
        alca.addEventListener('pointermove', mover);
        alca.addEventListener('pointerup', () => {
            alca.removeEventListener('pointermove', mover); document.body.classList.remove('arrastando-alca');
            try { localStorage.setItem(chave, parseInt(painel.style.width) || ''); } catch (er) { /* sem armazenamento */ }
        }, { once: true });
        e.preventDefault();
    });
    alca.addEventListener('dblclick', () => { por(0); try { localStorage.removeItem(chave); } catch (e) { /* sem armazenamento */ } });
});
if (EMBUTIDO) mudarModo('nav');                       // no UP!: o terreno e o estado chegam pela ponte (js/ponte.js)
else if (abrirLocal()) { enquadrar(); mudarModo('nav'); }
else { S = { terreno: EXEMPLOS.L.map(q => q.slice()), frente: 0, obst: [], geo: null, nome: 'exemplo L' }; enquadrar(); mudarModo('nav'); }
