/* GERADOR DE VAGAS — VAGAS E VIAS À MÃO (abas 1 e 2) e FAIXA DE ACÚMULO ARRASTÁVEL NA ABA 1 (tela). PROTÓTIPO.
   Aba 1: ferramenta "✥ Ajustar" • aba 2: dentro de "✥ Ajustar" (clique numa vaga ou via em vez de num bloco).
   - Selecionar: clique numa vaga ou via (Shift soma / tira); Ctrl + arrastar no vazio = janela (o que tem o centro dentro).
   - Mover: arrastar (agarra em vagas, vias, lote, área de vagas, calçada, blocos e faixa; Alt solta); setas 0,10 m
     (Shift 1 m). Girar: pino ⟳ acima da seleção (Shift: 15 em 15°; agarra nos lados do lote e nas vias) ou Q / E (1°,
     Shift 5°). Via sozinha selecionada: alças ■ nas pontas esticam / encurtam a via. D duplica (vaga ao lado, via um
     módulo ao lado), Delete exclui, "＋ vaga" acrescenta, Ctrl+Z desfaz, "↺ voltar ao motor" descarta a edição.
   - Conferência ao vivo: vaga fora da área de vagas, sobre outra vaga, via, bloco, obstáculo ou faixa, ou sem frente para
     uma via = vermelho e fora da contagem. A contagem do resultado (e do ajuste da aba 2) passa a ser a das vagas válidas.
   - A edição fica no próprio arranjo (lay.ed, coordenadas do mundo; MOTOR.paraMundo a devolve: desenho e exportações).
     Mexer em blocos ou na faixa refaz as vagas pelo motor: a edição à mão daquele arranjo se perde (Ctrl+Z volta a
     posição dos blocos, não a edição).
   - Aba 1, faixa de acúmulo: arraste-a ao longo da frente (M espelha); ao soltar o motor refaz as vagas com a faixa
     FIXA ali (p.faixaFixa): esforço rápido e depois o escolhido; "↺ automática" devolve a escolha ao motor.
   - Durante qualquer arraste (aqui e nos blocos), as linhas de limite (lote, recuos, área de vagas, calçada) ficam
     desenhadas POR CIMA do que está sendo arrastado. */
'use strict';
DICAS.ajuste = 'Clique numa vaga ou via (Shift soma; Ctrl + arrastar = janela) e arraste • pino ⟳ gira (Shift 15°) • alças ■ esticam a via • arraste a faixa de acúmulo; M espelha • agarra (Alt solta) • setas 0,10 m (Shift 1 m) • Q/E 1° • D duplica • Del exclui • Ctrl+Z desfaz.';
const VA = { selecao: new Set(), undo: [], drag: null, guias: [], prob: null, probLay: null, lay: null, giro: null,
             faixa1: null, recalc: null, calc: '', velho1: false, nota: '' };
let SEQ_UNDO = 0;
const GRAU_VA = Math.PI / 180, ehBlocos = () => typeof BL !== 'undefined';
const emAjuste = () => (modo === 'ajuste' && aba === 'vagas') || (modo === 'blocos' && aba === 'blocos');
const layAtual = () => (resultado && resultado.melhores && resultado.melhores[sel]) || null;
const clonarEd = w => ({ vagas: w.vagas.map(v => ({ ...v, P: v.P.map(q => q.slice()) })), vias: w.vias.map(v => ({ ...v, P: v.P.map(q => q.slice()), eixo: v.eixo.map(q => q.slice()) })),
                         apagadas: (w.apagadas || []).map(P => P.map(q => q.slice())) });
// a edição manda no desenho e nas exportações
const paraMundoMotor = MOTOR.paraMundo;
MOTOR.paraMundo = (cen, lay) => lay.ed || paraMundoMotor(cen, lay);
const mundoDe = lay => lay.ed || lay._w || (lay._w = paraMundoMotor(resultado.cen, lay));
const centroP = GEOM.centro;
const itemDe = (w, k) => (k[0] === 'v' ? w.vagas : w.vias)[+k.slice(2)];
const chavesSel = () => [...VA.selecao];

/* =========================================================
   EDIÇÃO E HISTÓRICO (o Ctrl+Z da aba 2 desfaz o que veio por último: bloco ou vaga)
   ========================================================= */
function editar(lay) { if (!lay.ed) { lay.nMotor = lay.n; lay.ed = clonarEd(paraMundoMotor(resultado.cen, lay)); } return lay.ed; }
function guardarUndoV() {
    const lay = layAtual();
    VA.undo.push({ lay, ed: lay.ed ? clonarEd(lay.ed) : null, seq: ++SEQ_UNDO });
    if (VA.undo.length > 80) VA.undo.shift();
}
function desfazerV() {
    const u = VA.undo.pop();
    if (!u) return;
    u.lay.ed = u.ed;
    if (!u.ed && u.lay.nMotor != null) u.lay.n = u.lay.nMotor;
    VA.selecao.clear(); mudouV(true);
}
if (ehBlocos()) {
    const guardarUndoBlocos = guardarUndo, desfazerBlocos = desfazer;
    guardarUndo = function () { guardarUndoBlocos(); BL.undo[BL.undo.length - 1].seq = ++SEQ_UNDO; };
    desfazer = function () {
        const b = BL.undo[BL.undo.length - 1], v = VA.undo[VA.undo.length - 1];
        if (v && (!b || v.seq > (b.seq || 0))) desfazerV(); else desfazerBlocos();
    };
}
/* depois de mexer: confere, recontar e desenhar (no arraste, um quadro por vez) */
let quadroVA = 0;
function mudouV(final) {
    conferirV();
    if (final) { mostrarResultado(); render(); return; }
    if (!quadroVA) quadroVA = requestAnimationFrame(() => { quadroVA = 0; render(); });
}

/* =========================================================
   CONFERÊNCIA: vaga dentro da área de vagas, sem sobrepor nada, com a frente numa via; via no lote e fora dos obstáculos
   ========================================================= */
function conferirV() {
    const lay = layAtual();
    VA.prob = null; VA.probLay = lay;
    if (!lay || !lay.ed) return;
    const G = GEOM, cen = resultado.cen, ed = lay.ed, W = P => P.map(cen.paraMundo);
    const estac = cen.estacionavel ? W(cen.estacionavel) : null, lote = W(cen.lote), obst = cen.obst.map(W);
    const fx = lay.c.fx ? lay.c.fx.res.map(W) : [];
    const bbV = ed.vagas.map(v => G.limites(v.P)), bbR = ed.vias.map(v => G.limites(v.P));
    const cruza = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
    // grade de 6 m para os pares de vagas
    const K = 6, cel = new Map();
    bbV.forEach((b, i) => { for (let x = Math.floor(b[0] / K); x <= Math.floor(b[2] / K); x++) for (let y = Math.floor(b[1] / K); y <= Math.floor(b[3] / K); y++) { const k = x + ',' + y; if (!cel.has(k)) cel.set(k, []); cel.get(k).push(i); } });
    const pv = ed.vagas.map(() => []), pr = ed.vias.map(() => []);
    const enc = ed.vagas.map(v => G.encolherPoli(v.P, 0.03));
    ed.vagas.forEach((v, i) => {
        const P = enc[i], b = bbV[i];
        if (estac ? !G.contido(P, estac) : !G.contido(P, lote)) pv[i].push('fora da área de vagas');
        if (obst.some(o => G.sobrepoem(P, o))) pv[i].push('sobre um bloco / obstáculo');
        if (fx.some(o => G.sobrepoem(P, o))) pv[i].push('sobre a faixa de acúmulo');
        if (ed.vias.some((r, j) => cruza(b, bbR[j]) && G.sobrepoem(P, r.P))) pv[i].push('sobre uma via');
        const viz = new Set();
        for (let x = Math.floor(b[0] / K); x <= Math.floor(b[2] / K); x++) for (let y = Math.floor(b[1] / K); y <= Math.floor(b[3] / K); y++) (cel.get(x + ',' + y) || []).forEach(j => viz.add(j));
        if ([...viz].some(j => j !== i && cruza(b, bbV[j]) && G.sobrepoem(P, enc[j]))) pv[i].push('sobre outra vaga');
        // acesso (a regra do motor): algum lado da vaga dá INTEIRO para uma via — 10%, 50% e 90% dele, 0,30 m para fora
        if (v.tipo !== 'faixa') {
            const naVia = q => ed.vias.some((r, j) => q[0] >= bbR[j][0] && q[0] <= bbR[j][2] && q[1] >= bbR[j][1] && q[1] <= bbR[j][3] && G.dentro(q, r.P));
            const ok = SNAP.arestas(v.P).some(l => [0.1, 0.5, 0.9].every(s => naVia([l.a[0] + (l.b[0] - l.a[0]) * s + l.n[0] * 0.3, l.a[1] + (l.b[1] - l.a[1]) * s + l.n[1] * 0.3])));
            if (!ok) pv[i].push('a frente não dá inteira para uma via');
        }
    });
    ed.vias.forEach((r, j) => {
        const P = G.encolherPoli(r.P, 0.03);
        if (!G.contido(P, lote)) pr[j].push('fora do lote');
        if (obst.some(o => G.sobrepoem(P, o))) pr[j].push('sobre um bloco / obstáculo');
    });
    VA.prob = { v: pv, r: pr };
    lay.n = ed.vagas.filter((v, i) => v.tipo !== 'faixa' && !pv[i].length).length;
    if (ehBlocos() && aba === 'blocos') { const m = manualAtual(); if (m && m.res === resultado && lay === resultado.melhores[0]) m.real = lay.n; }
}

/* =========================================================
   NUNCA VAGA SOBRE VAGA (2026-11-25): o que deixaria uma vaga sobre outra é desfeito na hora, com aviso no cartão
   ========================================================= */
function sobreposta(w, chaves, P0 = null, i0 = -1) {
    const lista = P0 ? [[i0, P0]] : chaves.filter(k => k[0] === 'v').map(k => [+k.slice(2), itemDe(w, k) && itemDe(w, k).P]).filter(x => x[1]);
    return lista.some(([i, P]) => {
        const e = GEOM.encolherPoli(P, 0.02), b = GEOM.limites(e);
        return w.vagas.some((v, j) => { if (j === i) return false; const c = GEOM.limites(v.P); return b[0] < c[2] && c[0] < b[2] && b[1] < c[3] && c[1] < b[3] && GEOM.sobrepoem(e, v.P); });
    });
}
const NAO_SOBREPOR = '✗ Uma vaga nunca pode ficar sobre outra: desfeito.';

/* =========================================================
   OPERAÇÕES
   ========================================================= */
function moverItens(w, chaves, orig, d) {
    chaves.forEach((k, n) => { const it = itemDe(w, k), o = orig[n]; it.P = o.P.map(q => [q[0] + d[0], q[1] + d[1]]); if (o.eixo) it.eixo = o.eixo.map(q => [q[0] + d[0], q[1] + d[1]]); });
}
function girarItens(w, chaves, orig, c, graus) {
    const r = graus * GRAU_VA, cs = Math.cos(r), sn = Math.sin(r), g = q => [c[0] + (q[0] - c[0]) * cs - (q[1] - c[1]) * sn, c[1] + (q[0] - c[0]) * sn + (q[1] - c[1]) * cs];
    chaves.forEach((k, n) => { const it = itemDe(w, k), o = orig[n]; it.P = o.P.map(g); if (o.eixo) it.eixo = o.eixo.map(g); });
}
const copiaItens = (w, chaves) => chaves.map(k => { const it = itemDe(w, k); return { P: it.P.map(q => q.slice()), eixo: it.eixo ? it.eixo.map(q => q.slice()) : null }; });
function caixaSel(w, chaves) { return GEOM.limites(chaves.flatMap(k => itemDe(w, k).P)); }
function moverV(dx, dy) {
    const lay = layAtual(); if (!lay || !VA.selecao.size) return;
    const w = editar(lay), ch = chavesSel(), orig = copiaItens(w, ch);
    moverItens(w, ch, orig, [dx, dy]);
    if (sobreposta(w, ch)) { moverItens(w, ch, orig, [0, 0]); VA.nota = NAO_SOBREPOR; mostrarAj(); }
    mudouV(false);
}
function girarV(graus) {
    const lay = layAtual(); if (!lay || !VA.selecao.size) return;
    guardarUndoV();
    const w = editar(lay), ch = chavesSel(), b = caixaSel(w, ch);
    girarItens(w, ch, copiaItens(w, ch), [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], graus);
    if (sobreposta(w, ch)) { VA.nota = NAO_SOBREPOR; desfazerV(); return; }
    clearTimeout(VA.tConv); VA.tConv = setTimeout(() => { const l = layAtual(); if (l && l.ed === w) { converterVagas(w, ch); mudouV(true); } }, 700);   // depois da última tecla
    mudouV(true);
}
function excluirV() {
    const lay = layAtual(); if (!lay || !VA.selecao.size) return;
    guardarUndoV();
    const w = editar(lay);
    // o que o usuário apaga fica apagado: o lugar vira zona proibida para o "⟳ completar"
    w.apagadas = [...(w.apagadas || []), ...w.vagas.filter((_, i) => VA.selecao.has('v:' + i)).map(v => v.P.map(q => q.slice()))];
    w.vagas = w.vagas.filter((_, i) => !VA.selecao.has('v:' + i));
    w.vias = w.vias.filter((_, i) => !VA.selecao.has('r:' + i));
    VA.selecao.clear(); mudouV(true);
}
/* duplicar: a vaga ao lado (o lado da fileira: o mais curto; na paralela, o mais comprido); a via, um módulo ao lado */
function duplicarV() {
    const lay = layAtual(); if (!lay || !VA.selecao.size) return;
    guardarUndoV();
    const w = editar(lay), novos = [], p = resultado.p;
    chavesSel().forEach(k => {
        const it = itemDe(w, k), P = it.P;
        let d;
        if (k[0] === 'v') {
            const e1 = [P[1][0] - P[0][0], P[1][1] - P[0][1]], e2 = [P[2][0] - P[1][0], P[2][1] - P[1][1]];
            const curto = Math.hypot(...e1) <= Math.hypot(...e2) ? e1 : e2, longo = curto === e1 ? e2 : e1;
            d = it.a === 0 ? longo : curto;
            w.vagas.push({ ...it, P: P.map(q => [q[0] + d[0], q[1] + d[1]]) }); novos.push('v:' + (w.vagas.length - 1));
        } else {
            const u = [it.eixo[1][0] - it.eixo[0][0], it.eixo[1][1] - it.eixo[0][1]], L = Math.hypot(...u) || 1, n = [-u[1] / L, u[0] / L];
            const larg = Math.max(...P.map(q => Math.abs((q[0] - it.eixo[0][0]) * n[0] + (q[1] - it.eixo[0][1]) * n[1]))) * 2, s = larg + 2 * p.vagaC;
            d = [n[0] * s, n[1] * s];
            w.vias.push({ ...it, P: P.map(q => [q[0] + d[0], q[1] + d[1]]), eixo: it.eixo.map(q => [q[0] + d[0], q[1] + d[1]]) }); novos.push('r:' + (w.vias.length - 1));
        }
    });
    const ruins = novos.filter(k => k[0] === 'v' && sobreposta(w, [k]));
    ruins.forEach(k => {                                   // do outro lado
        const it = itemDe(w, k), o = itemDe(w, chavesSel()[novos.indexOf(k)]);
        const d = [o.P[0][0] - it.P[0][0], o.P[0][1] - it.P[0][1]];
        it.P = o.P.map(q => [q[0] + d[0], q[1] + d[1]]);
    });
    if (novos.some(k => k[0] === 'v' && sobreposta(w, [k]))) { VA.nota = '✗ Não há lugar ao lado para duplicar sem ficar sobre outra vaga.'; desfazerV(); return; }
    VA.selecao = new Set(novos); mudouV(true);
}
/* ＋ vaga: uma vaga a 90° (largura × comprimento dos parâmetros) no meio da vista, alinhada com a frente */
function acrescentarV() {
    const lay = layAtual(); if (!lay) return;
    guardarUndoV();
    const w = editar(lay), cen = resultado.cen, p = resultado.p, r = svg.getBoundingClientRect(), c = cen.paraLocal(mundo(r.width / 2, r.height / 2));
    const P = GEOM.caixa([c[0] - p.vagaL / 2, c[1] - p.vagaC / 2, c[0] + p.vagaL / 2, c[1] + p.vagaC / 2]).map(cen.paraMundo);
    w.vagas.push({ P, a: 90, via: 'manual', tipo: 'comum' });
    if (sobreposta(w, ['v:' + (w.vagas.length - 1)])) { VA.nota = '✗ A vaga nova ficaria sobre outra: leve a vista para um lugar livre e tente de novo.'; desfazerV(); return; }
    VA.selecao = new Set(['v:' + (w.vagas.length - 1)]); mudouV(true);
}
/* LARGURA DA VIA (2026-11-25, "o usuário vai definir quais vias serão de 6"): as vias selecionadas ficam com a largura
   dada, no mesmo eixo; as vagas encostadas em cada lado acompanham (metade da diferença para cada lado). Vaga sobre vaga:
   desfeito */
function larguraVias(nova) {
    const lay = layAtual(), ch = chavesSel().filter(k => k[0] === 'r');
    if (!lay || !ch.length || !(nova >= 2.5 && nova <= 20)) { VA.nota = '✗ Largura inválida (2,50 a 20,00 m).'; mostrarAj(); return; }
    guardarUndoV();
    const w = editar(lay), movidas = new Set();
    ch.forEach(k => {
        const r = itemDe(w, k), [a, b] = r.eixo, U = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(...U) || 1, u = [U[0] / L, U[1] / L], n = [-u[1], u[0]];
        const pu = q => (q[0] - a[0]) * u[0] + (q[1] - a[1]) * u[1], pn = q => (q[0] - a[0]) * n[0] + (q[1] - a[1]) * n[1];
        const ns = r.P.map(pn), ts = r.P.map(pu), n0 = Math.min(...ns), n1 = Math.max(...ns), t0 = Math.min(...ts), t1 = Math.max(...ts);
        const mid = (n0 + n1) / 2, hw0 = (n1 - n0) / 2, hw = nova / 2, d = hw - hw0;
        if (Math.abs(d) < 1e-6) return;
        w.vagas.forEach((v, i) => {
            if (movidas.has(i)) return;
            for (const lado of [1, -1]) {
                const lim = mid + lado * hw0;
                const encosta = SNAP.arestas(v.P).some(l => Math.abs(pn(l.a) - lim) < 0.06 && Math.abs(pn(l.b) - lim) < 0.06
                    && Math.max(pu(l.a), pu(l.b)) > t0 + 0.05 && Math.min(pu(l.a), pu(l.b)) < t1 - 0.05);
                if (encosta) { v.P = v.P.map(q => [q[0] + n[0] * lado * d, q[1] + n[1] * lado * d]); movidas.add(i); break; }
            }
        });
        const pt = (tt, nn) => [a[0] + u[0] * tt + n[0] * nn, a[1] + u[1] * tt + n[1] * nn];
        r.P = [pt(t0, mid - hw), pt(t1, mid - hw), pt(t1, mid + hw), pt(t0, mid + hw)];
        r.eixo = [pt(t0, mid), pt(t1, mid)];
    });
    if (sobreposta(w, [...movidas].map(i => 'v:' + i))) { VA.nota = '✗ Com essa largura as vagas encostadas ficariam sobre outras: desfeito.'; desfazerV(); return; }
    VA.nota = `Via(s) com ${fmt(nova)} m; ${movidas.size} vaga(s) acompanharam.`;
    mudouV(true);
}
/* ⟳ COMPLETAR (2026-11-25: "se eu apagar uma vaga, apagou; se eu alterar a largura, alterou"): o que foi editado à mão
   VALE — as vias (posição, comprimento, largura), todas as vagas que existem (com o tipo que tiverem) e as apagadas (zona
   proibida). O motor só ACRESCENTA vagas comuns nos espaços livres ao longo das vias (frente inteira, sem sobrepor nada) */
function refazerNasVias() {
    const lay = layAtual();
    if (!lay || !resultado || !resultado.cen) return false;
    const cen = resultado.cen, p = resultado.p, w = editar(lay), ang = lay.ang;
    const pl = q => GEOM.girarPt(cen.paraLocal(q), ang);              // mundo -> plano θ do arranjo
    const redeDada = w.vias.map(r => {
        const a = pl(r.eixo[0]), b = pl(r.eixo[1]), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-u[1], u[0]];
        const Q = r.P.map(pl), ns = Q.map(q => (q[0] - a[0]) * n[0] + (q[1] - a[1]) * n[1]), ts = Q.map(q => (q[0] - a[0]) * u[0] + (q[1] - a[1]) * u[1]);
        const n0 = Math.min(...ns), n1 = Math.max(...ns), t0 = Math.min(...ts), t1 = Math.max(...ts), mid = (n0 + n1) / 2;
        const o = [a[0] + u[0] * t0 + n[0] * mid, a[1] + u[1] * t0 + n[1] * mid];
        return { tipo: r.tipo === 'x' ? 'corredor' : r.tipo, o, u, len: t1 - t0, w: n1 - n0, sen: r.sen || 0, tau: r.tau ?? 90, cab0: r.cab0, cab1: r.cab1 };
    });
    // as vagas que existem e as apagadas entram como obstáculos (mesmo plano local: a frente não muda)
    const args = cen.args, obst = [...(args.obstaculos || []), ...w.vagas.map(v => v.P), ...(w.apagadas || [])];
    const cen2 = MOTOR.cenario(args.mundo, args.iFrente, p, obst), PT = MOTOR.planoTheta(cen2, lay.c.th, p);
    const r = MOTOR.avaliar(cen2, PT, { ...lay.c, redeDada }, p, true, true);
    if (!r || r.erro) { VA.nota = '✗ O motor não conseguiu completar com estas vias' + (r && r.erro ? ': ' + r.erro : '') + '.'; mostrarAj(); return true; }
    const novas = paraMundoMotor(cen2, r).vagas.map(v => ({ ...v, tipo: 'comum' }))
        .filter(v => !w.vagas.some(x => GEOM.sobrepoem(GEOM.encolherPoli(v.P, 0.005), x.P)));
    w.vagas.push(...novas);
    VA.selecao.clear();
    conferirV();
    VA.nota = novas.length ? `Completado: ${novas.length} vaga(s) nova(s) nos espaços livres; o que você editou ficou como estava.` : 'Nada a completar: não há espaço livre ao longo das vias (o que você editou ficou como estava).';
    mostrarResultado(); render();
    return true;
}
function voltarAoMotor() {
    const lay = layAtual(); if (!lay || !lay.ed) return;
    guardarUndoV();
    lay.ed = null; lay.n = lay.nMotor; VA.selecao.clear(); VA.prob = null;
    if (ehBlocos() && aba === 'blocos') { const m = manualAtual(); if (m && m.res === resultado && lay === resultado.melhores[0]) m.real = lay.n; }
    mostrarResultado(); render();
}

/* =========================================================
   CONVERSÃO DO TIPO DA VAGA (ao soltar um arraste / giro): a vaga vira a do ângulo que ela faz com a via mais perto —
   lado comprido quase ao longo da via = PARALELA (p.vagaParalela × p.vagaL, ex.: 5,50 × 2,40); senão 30° / 45° / 60° /
   90° (p.vagaL × p.vagaC, ex.: 2,40 × 4,80, como o motor desenha). Mantém o centro ao longo da via e, se estava
   encostada (até 0,60 m), volta a encostar a frente na borda da via. Já no padrão: não muda nada.
   ========================================================= */
const ANG_PADRAO = [0, 30, 45, 60, 90];
function converterVagas(w, chaves) {
    const p = resultado.p, msgs = [];
    chaves.filter(k => k[0] === 'v').forEach(k => {
        const v = itemDe(w, k);
        if (!v || v.tipo === 'faixa' || v.tipo === 'pcd' || v.P.length !== 4) return;
        const c = centroP(v.P);
        // a via mais perto (pelo eixo, com a meia largura)
        let via = null, dMin = Infinity;
        w.vias.forEach(r => {
            const [a, b] = r.eixo, U = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(...U) || 1, u = [U[0] / L, U[1] / L], n = [-u[1], u[0]];
            const t = Math.max(0, Math.min(L, (c[0] - a[0]) * u[0] + (c[1] - a[1]) * u[1])), q = (c[0] - a[0]) * n[0] + (c[1] - a[1]) * n[1];
            const larg = Math.max(...r.P.map(z => Math.abs((z[0] - a[0]) * n[0] + (z[1] - a[1]) * n[1])));
            const d = Math.hypot((c[0] - a[0]) - u[0] * t - n[0] * q, (c[1] - a[1]) - u[1] * t - n[1] * q) + Math.max(0, Math.abs(q) - larg);
            if (d < dMin) { dMin = d; via = { a, u, n, larg, q }; }
        });
        if (!via || dMin > p.vagaC + 1.5) return;                         // longe de qualquer via: fica como está
        // eixo comprido da vaga e o ângulo com a via (-90..90)
        const e1 = [v.P[1][0] - v.P[0][0], v.P[1][1] - v.P[0][1]], e2 = [v.P[2][0] - v.P[1][0], v.P[2][1] - v.P[1][1]];
        const l1 = Math.hypot(...e1), l2 = Math.hypot(...e2), lg = l1 >= l2 ? e1 : e2, lgL = Math.max(l1, l2), ctL = Math.min(l1, l2);
        let phi = Math.atan2(via.u[0] * lg[1] - via.u[1] * lg[0], via.u[0] * lg[0] + via.u[1] * lg[1]) / GRAU_VA;
        if (phi > 90) phi -= 180; if (phi <= -90) phi += 180;
        const a = ANG_PADRAO.reduce((m, x) => (Math.abs(Math.abs(phi) - x) < Math.abs(Math.abs(phi) - m) ? x : m), 90);
        const phiN = a === 90 ? 90 : Math.sign(phi || 1) * a;
        const comp = a === 0 ? p.vagaParalela : p.vagaC, larg = p.vagaL;
        if (Math.abs(lgL - comp) < 0.02 && Math.abs(ctL - larg) < 0.02 && Math.abs(phi - phiN) < 0.5 && v.a === a) return;
        // retângulo novo: eixo comprido a phiN da via, centrado no mesmo lugar
        const r = phiN * GRAU_VA, cs = Math.cos(r), sn = Math.sin(r);
        const ul = [via.u[0] * cs - via.u[1] * sn, via.u[0] * sn + via.u[1] * cs], um = [-ul[1], ul[0]];
        const canto = (x, y) => [c[0] + ul[0] * x + um[0] * y, c[1] + ul[1] * x + um[1] * y];
        let P = [canto(-comp / 2, -larg / 2), canto(comp / 2, -larg / 2), canto(comp / 2, larg / 2), canto(-comp / 2, larg / 2)];
        // estava encostada na via: a frente volta para a borda
        const qs = P0 => P0.map(z => (z[0] - via.a[0]) * via.n[0] + (z[1] - via.a[1]) * via.n[1]), lado = Math.sign(via.q) || 1;
        const folgaAntes = Math.min(...qs(v.P).map(q => q * lado)) - via.larg;
        if (folgaAntes < 0.6) {
            const desl = via.larg - Math.min(...qs(P).map(q => q * lado));
            P = P.map(z => [z[0] + via.n[0] * desl * lado, z[1] + via.n[1] * desl * lado]);
        }
        if (sobreposta(w, null, P, +k.slice(2))) { msgs.push(`vaga ${+k.slice(2) + 1} não convertida (ficaria sobre outra)`); return; }
        v.P = P; v.a = a;
        msgs.push(`vaga ${+k.slice(2) + 1} → ${a === 0 ? 'paralela' : a + '°'} (${fmt(a === 0 ? comp : larg)} × ${fmt(a === 0 ? larg : comp)} m)`);
    });
    VA.nota = msgs.length ? 'Convertida(s): ' + msgs.slice(0, 4).join('; ') + (msgs.length > 4 ? ` e mais ${msgs.length - 4}` : '') + '.' : '';
    return msgs;
}

/* =========================================================
   AGARRAR (no mundo)
   ========================================================= */
function linhasAlvoV(lay, chaves) {
    const w = mundoDe(lay), cen = resultado.cen, sel = new Set(chaves), L = [], P = [], Wd = Q => Q.map(cen.paraMundo);
    const add = (Q, modo, rotulo, o = {}) => SNAP.arestas(Q, { modo, rotulo, aceita: null, prolonga: !!o.prolonga, prio: o.prio || 0 })
        .forEach(l => { l.bb = GEOM.limites([l.a, l.b]); L.push(l); if (o.pontos) P.push({ p: l.a, aceita: null, rotulo }); });
    add(Wd(cen.lote), 'mesmo', 'limite do lote', { pontos: true });
    if (cen.estacionavel) add(Wd(cen.estacionavel), 'mesmo', 'área de vagas (recuo)', { pontos: true });
    const ce = anelCalcada(cen, resultado.p);
    if (ce) add(Wd(ce), 'mesmo', 'calçada', { prio: 1 });
    cen.obst.forEach(o => add(Wd(o), 'oposto', 'bloco / obstáculo', { pontos: true }));
    if (lay.c.fx) lay.c.fx.res.forEach(q => add(Wd(q), 'oposto', 'faixa de acúmulo'));
    w.vagas.forEach((v, i) => { if (sel.has('v:' + i)) return; add(v.P, 'oposto', 'vaga', { pontos: true }); add(v.P, 'mesmo', 'alinhada com as vagas', { prolonga: true, prio: 1 }); });
    w.vias.forEach((r, i) => { if (sel.has('r:' + i)) return; add(r.P, 'oposto', 'via', { pontos: true }); add(r.P, 'mesmo', 'alinhada com a via', { prolonga: true, prio: 1 }); });
    return { L, P };
}
function agarrarV(w, chaves, A) {
    const tol = 10 / V.k, b = caixaSel(w, chaves), movs = [], pts = [];
    chaves.forEach(k => { const it = itemDe(w, k); SNAP.arestas(it.P, { tipo: k[0], dono: 0 }).forEach(l => movs.push(l)); it.P.forEach(p => pts.push({ p, tipo: k[0], dono: 0 })); });
    const perto = (bb, m) => bb[0] <= b[2] + m && bb[2] >= b[0] - m && bb[1] <= b[3] + m && bb[3] >= b[1] - m;
    const L = A.L.filter(l => perto(l.bb, l.prolonga ? 40 : tol * 2)), P = A.P.filter(q => perto([q.p[0], q.p[1], q.p[0], q.p[1]], tol * 2));
    return SNAP.mover(movs, pts, L, P, tol);
}
// anelCalcada(cen, p) unificado em app.js (cacheado no cenário)
/* direção de referência de um item (graus, mundo): a via pelo eixo; a vaga pelo 1º lado */
const refAng = it => { const [a, b] = it.eixo || [it.P[0], it.P[1]]; return Math.atan2(b[1] - a[1], b[0] - a[0]) / GRAU_VA; };
function angulosAlvoV(w, chaves) {
    const sel = new Set(chaves), T = S.terreno, out = [];
    T.forEach((a, i) => { const b = T[(i + 1) % T.length]; out.push({ ang: Math.atan2(b[1] - a[1], b[0] - a[0]) / GRAU_VA, rotulo: `lado L${i + 1}` }); });
    w.vias.forEach((r, i) => { if (!sel.has('r:' + i)) out.push({ ang: refAng(r), rotulo: 'via' }); });
    return out;
}

/* =========================================================
   PINO, ALÇAS E ACERTOS DO MOUSE
   ========================================================= */
function pinoV(w) {
    const ch = chavesSel().filter(k => itemDe(w, k));
    if (!ch.length) return null;
    const b = caixaSel(w, ch), topo = [(b[0] + b[2]) / 2, b[3]];
    return { ch, c: [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], topo, ponta: [topo[0], topo[1] + 34 / V.k] };
}
/* via sozinha (retângulo): o eixo e as duas pontas */
function alcasVia(w) {
    const ch = chavesSel();
    if (ch.length !== 1 || ch[0][0] !== 'r') return null;
    const r = itemDe(w, ch[0]);
    if (!r || r.P.length !== 4) return null;
    const o = r.eixo[0], U = [r.eixo[1][0] - o[0], r.eixo[1][1] - o[1]], L = Math.hypot(...U) || 1, u = [U[0] / L, U[1] / L], n = [-u[1], u[0]];
    const ts = r.P.map(q => (q[0] - o[0]) * u[0] + (q[1] - o[1]) * u[1]), ns = r.P.map(q => (q[0] - o[0]) * n[0] + (q[1] - o[1]) * n[1]);
    const t0 = Math.min(...ts), t1 = Math.max(...ts), n0 = Math.min(...ns), n1 = Math.max(...ns), nm = (n0 + n1) / 2;
    const em = t => [o[0] + u[0] * t + n[0] * nm, o[1] + u[1] * t + n[1] * nm];
    return { k: ch[0], o, u, n, t0, t1, n0, n1, pts: [em(t0), em(t1)] };
}
function itemEm(w, q) {
    const bb = P => { const b = GEOM.limites(P); return q[0] >= b[0] && q[0] <= b[2] && q[1] >= b[1] && q[1] <= b[3]; };
    for (let i = w.vagas.length - 1; i >= 0; i--) if (bb(w.vagas[i].P) && GEOM.dentro(q, w.vagas[i].P)) return 'v:' + i;
    for (let i = w.vias.length - 1; i >= 0; i--) if (bb(w.vias[i].P) && GEOM.dentro(q, w.vias[i].P)) return 'r:' + i;
    return null;
}
/* aba 1: a faixa (fixada ou a do resultado), no plano local */
function faixaAba1() {
    const lay = layAtual();
    if (aba !== 'vagas' || !lay || !lay.F || !lay.c.fx) return null;
    return { F: lay.F, fx: VA.faixa1 ? MOTOR.faixaFixada(resultado.cen, lay.F, VA.faixa1) : lay.c.fx };
}

svg.addEventListener('mousedown', e => {
    if (!emAjuste() || e.button !== 0) return;
    if (modo === 'blocos' && BL.drag) { if (VA.selecao.size) { VA.selecao.clear(); mostrarAj(); render(); } return; }   // bloco, pino ou faixa: é dos blocos
    const lay = layAtual(), wq = eventoMundo(e);
    if (modo === 'ajuste' && !lay) { arrasto = { tipo: 'pan', sx: e.clientX, sy: e.clientY, tx: V.tx, ty: V.ty }; return; }
    const tomar = () => { arrasto = null; if (ehBlocos()) { BL.panIni = null; if (BL.selecao.size || BL.faixaSel) { BL.selecao.clear(); BL.faixaSel = false; mostrarSims(); } } };
    if (lay && e.ctrlKey) { tomar(); VA.drag = { tipo: 'janela', ini: wq, fim: wq }; return; }   // Ctrl: sempre janela
    if (lay) {
        const w = mundoDe(lay), pn = pinoV(w), al = alcasVia(w);
        if (pn && pertoPx(wq, pn.ponta, 13)) { tomar(); VA.drag = { tipo: 'girar', ini: wq, ch: pn.ch, c: pn.c, a0: Math.atan2(wq[1] - pn.c[1], wq[0] - pn.c[0]) / GRAU_VA }; svg.style.cursor = 'grabbing'; return; }
        const ia = al ? al.pts.findIndex(q => pertoPx(wq, q, 11)) : -1;
        if (ia >= 0) { tomar(); VA.drag = { tipo: 'esticar', ini: wq, al, ponta: ia }; return; }
        const k = itemEm(w, wq);
        if (k) {
            tomar();
            if (e.shiftKey) { if (VA.selecao.has(k)) VA.selecao.delete(k); else VA.selecao.add(k); }
            else if (!VA.selecao.has(k)) VA.selecao = new Set([k]);
            if (VA.selecao.has(k)) VA.drag = { tipo: 'mover', ini: wq, ch: chavesSel() };
            mostrarAj(); render();
            return;
        }
    }
    const f = faixaAba1();
    if (f && f.fx.res.some(P => GEOM.dentro(resultado.cen.paraLocal(wq), P))) {
        tomar(); VA.selecao.clear();
        VA.drag = { tipo: 'faixa', ini: resultado.cen.paraLocal(wq), t0: f.fx.t, m: f.fx.m, F: f.F };
        return;
    }
    // vazio: clique e arraste = JANELA de seleção (blocos, vagas e vias); clique sem arrastar limpa. A vista anda com o botão
    // do meio do mouse (ou na ferramenta Navegar)
    tomar(); VA.drag = { tipo: 'janela', ini: wq, fim: wq, shift: e.shiftKey };
});
window.addEventListener('mousemove', e => {
    if (!emAjuste()) return;
    const D = VA.drag, lay = layAtual();
    if (!D) {
        if (arrasto || !lay || (e.target !== svg && !svg.contains(e.target))) return;
        if (modo === 'blocos' && svg.style.cursor) return;                        // o cursor dos blocos manda
        const wq = eventoMundo(e), w = mundoDe(lay), pn = pinoV(w), al = alcasVia(w), f = faixaAba1();
        const c = pn && pertoPx(wq, pn.ponta, 13) ? 'grab' : al && al.pts.some(q => pertoPx(wq, q, 11)) ? 'ew-resize'
            : itemEm(w, wq) || (f && f.fx.res.some(P => GEOM.dentro(resultado.cen.paraLocal(wq), P))) ? 'move' : '';
        if (svg.style.cursor !== c) svg.style.cursor = c;
        return;
    }
    const wq = eventoMundo(e);
    if (D.tipo === 'janela') { D.fim = wq; D.moveu = D.moveu || Math.hypot(wq[0] - D.ini[0], wq[1] - D.ini[1]) * V.k >= 3; if (!quadroVA) quadroVA = requestAnimationFrame(() => { quadroVA = 0; render(); }); return; }
    if (!D.moveu) {
        if (Math.hypot(wq[0] - D.ini[0], wq[1] - D.ini[1]) * V.k < 3) return;
        D.moveu = true;
        if (D.tipo !== 'faixa') { guardarUndoV(); const w = editar(lay); if (D.ch) D.orig = copiaItens(w, D.ch); if (D.tipo === 'esticar') D.r = itemDe(w, D.al.k); }
    }
    const livre = e.altKey || (ehBlocos() && !BL.agarrar);
    VA.guias = []; VA.giro = null;
    if (D.tipo === 'mover') {
        const w = lay.ed, d = [wq[0] - D.ini[0], wq[1] - D.ini[1]];
        moverItens(w, D.ch, D.orig, d);
        if (!livre) {
            D.A = D.A || linhasAlvoV(lay, D.ch);
            const r = agarrarV(w, D.ch, D.A);
            if (r.d[0] || r.d[1]) moverItens(w, D.ch, D.orig, [d[0] + r.d[0], d[1] + r.d[1]]);
            VA.guias = r.guias;
        }
    } else if (D.tipo === 'girar') {
        const w = lay.ed, ref0 = refAng(D.orig[0]), a = Math.atan2(wq[1] - D.c[1], wq[0] - D.c[0]) / GRAU_VA;
        let alvo = ref0 + a - D.a0, txt = '';
        if (e.shiftKey) { alvo = Math.round(alvo / 15) * 15; txt = '(15 em 15°)'; }
        else if (!livre) {
            const R = Math.hypot(wq[0] - D.c[0], wq[1] - D.c[1]) * V.k, tolG = Math.max(0.5, Math.min(5, 10 / Math.max(R, 1) / GRAU_VA));
            const r = SNAP.angulo(alvo, D.angs || (D.angs = angulosAlvoV(w, D.ch)), tolG);
            if (r.alvo) { alvo = r.a; txt = (MOTOR_BLOCOS.difAng(alvo, r.alvo.ang) < 1 ? '∥ ' : '⟂ ') + r.alvo.rotulo; }
        }
        girarItens(w, D.ch, D.orig, D.c, alvo - ref0);
        VA.giro = { ang: ((alvo % 180) + 180) % 180, txt };
    } else if (D.tipo === 'esticar') {
        const al = D.al, t = (wq[0] - al.o[0]) * al.u[0] + (wq[1] - al.o[1]) * al.u[1];
        let t0 = al.t0, t1 = al.t1;
        if (D.ponta === 0) t0 = Math.min(t, t1 - 1); else t1 = Math.max(t, t0 + 1);
        if (!livre) {                                  // a ponta agarra nos cantos das outras vias, do lote e da área de vagas
            D.A = D.A || linhasAlvoV(lay, [al.k]);
            const alvos = D.A.P.map(q => ({ x: (q.p[0] - al.o[0]) * al.u[0] + (q.p[1] - al.o[1]) * al.u[1], rotulo: q.rotulo }));
            const r = SNAP.reta([D.ponta === 0 ? t0 : t1], alvos, 10 / V.k);
            if (r) { if (D.ponta === 0) t0 = Math.min(t0 + r.d, t1 - 1); else t1 = Math.max(t1 + r.d, t0 + 1); }
        }
        const pt = (tt, nn) => [al.o[0] + al.u[0] * tt + al.n[0] * nn, al.o[1] + al.u[1] * tt + al.n[1] * nn];
        D.r.P = [pt(t0, al.n0), pt(t1, al.n0), pt(t1, al.n1), pt(t0, al.n1)];
        D.r.eixo = [pt(t0, (al.n0 + al.n1) / 2), pt(t1, (al.n0 + al.n1) / 2)];
        VA.giro = { ang: null, txt: `via ${fmt(t1 - t0)} m` };
    } else if (D.tipo === 'faixa') {
        const q = resultado.cen.paraLocal(wq), F = D.F, Lf = resultado.cen.frente.x1, lim = t => Math.max(0, Math.min(Lf - F.L, t));
        let t = lim(D.t0 + q[0] - D.ini[0]);
        if (!livre) {
            const r = agarrarFaixa(resultado.cen, F, D.m, t, D.alvosX || (D.alvosX = alvosFaixaTudo(resultado.cen, F)));
            if (r) { t = lim(t + r.d); VA.guias = [{ a: resultado.cen.paraMundo([r.x, -1.5]), b: resultado.cen.paraMundo([r.x, F.topo + 8]), p: resultado.cen.paraMundo([r.x, F.topo + 8]), rotulo: r.rotulo }]; }
        }
        VA.faixa1 = { x: D.m ? t + F.L : t, m: D.m };
        if (!quadroVA) quadroVA = requestAnimationFrame(() => { quadroVA = 0; render(); });
        return;
    }
    mudouV(false);
});
/* FAIXA DE ACÚMULO AGARRA EM TUDO (2026-11-25): as pontas da faixa nas projeções (ao longo da frente) de tudo o que está
   perto da frente — lote, recuos, área de vagas, obstáculos, blocos (corpo, gramado, calçada), vias, vagas — e o PORTÃO no
   eixo das vias que chegam à frente (a entrada reta na via). cen: o plano local (frente em y = 0) */
function alvosFaixaTudo(cen, F) {
    const yMax = F.topo + 15, out = [{ x: 0, rotulo: 'início da frente' }, { x: cen.frente.x1, rotulo: 'fim da frente' }];
    const addP = (P, rotulo) => P.forEach(q => { if (q[1] <= yMax) out.push({ x: q[0], rotulo }); });
    addP(cen.lote, 'limite do lote');
    if (cen.estacionavel) addP(cen.estacionavel, 'recuo das vagas');
    if (aba === 'blocos' && ehBlocos()) {
        const s = simAtual(), m = manualAtual();
        if (s) { const A = areasDe(s); if (A.E) addP(A.E, 'recuo das divisas'); }
        if (m) m.blocos.forEach((b, j) => {
            addP(MB.corpo(b), `bloco ${j + 1} • corpo`); addP(MB.comEntorno(b), `bloco ${j + 1} • calçada`);
            const g = gramadoDe(s.tipos, b); if (g) addP(g, `bloco ${j + 1} • gramado`);
        });
    } else cen.obst.forEach(o => addP(o, 'obstáculo'));
    const lay = layAtual();
    if (lay && resultado && resultado.cen) {
        const w = mundoDe(lay), loc = P => P.map(cen.paraLocal);
        w.vagas.forEach(v => addP(loc(v.P), 'vaga'));
        w.vias.forEach(r => {
            addP(loc(r.P), 'via');
            const [a, b] = loc(r.eixo);
            if (Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]) && Math.min(a[1], b[1]) <= yMax) out.push({ x: a[0] + (0 - a[1]) * (b[0] - a[0]) / (b[1] - a[1]), rotulo: 'portão no eixo da via', eixo: true });
        });
    }
    return out;
}
/* devolve { d, x, rotulo } (o menor deslocamento): pontas da faixa em tudo, portão no eixo das vias (com preferência) */
function agarrarFaixa(cen, F, m, t, alvos) {
    const tol = 10 / V.k, portao = m ? t + F.L - F.A / 2 : t + F.A / 2;
    const r1 = SNAP.reta([t, t + F.L], alvos.filter(a => !a.eixo), tol), r2 = SNAP.reta([portao], alvos.filter(a => a.eixo), tol * 1.5);
    if (r2 && (!r1 || Math.abs(r2.d) <= Math.abs(r1.d) * 1.5)) return r2;
    return r1;
}
// aba 2: o arraste da faixa do blocos-ajuste.js passa a usar o mesmo agarrar (guias no plano local da simulação)
if (ehBlocos()) arrastarFaixa = function (s, m, D, q, livre) {
    const F = D.F, lim = t => Math.max(0, Math.min(s.cen0.frente.x1 - F.L, t));
    let t = lim(D.t0 + q[0] - D.ini[0]);
    BL.guias = [];
    if (!livre) {
        const r = agarrarFaixa(s.cen0, F, D.m, t, D.alvosX || (D.alvosX = alvosFaixaTudo(s.cen0, F)));
        if (r) { t = lim(t + r.d); BL.guias = [{ a: [r.x, -1.5], b: [r.x, F.topo + 8], p: [r.x, F.topo + 8], rotulo: r.rotulo }]; }
    }
    m.faixaFixa = { x: D.m ? t + F.L : t, m: D.m };
};
window.addEventListener('mouseup', e => {
    const D = VA.drag;
    if (!D) return;
    VA.drag = null; VA.guias = []; VA.giro = null;
    if (D.tipo === 'girar') svg.style.cursor = 'grab';
    if (D.tipo === 'janela') {
        const lay = layAtual(), w = lay && mundoDe(lay), soma = e.shiftKey || D.shift;
        if (!D.moveu) {                                    // clique no vazio: limpa as seleções
            if (!soma) { VA.selecao.clear(); if (ehBlocos() && (BL.selecao.size || BL.faixaSel)) { BL.selecao.clear(); BL.faixaSel = false; mostrarSims(); } }
            mostrarAj(); render(); return;
        }
        const x0 = Math.min(D.ini[0], D.fim[0]), x1 = Math.max(D.ini[0], D.fim[0]), y0 = Math.min(D.ini[1], D.fim[1]), y1 = Math.max(D.ini[1], D.fim[1]);
        const dentro = c => c[0] >= x0 && c[0] <= x1 && c[1] >= y0 && c[1] <= y1;
        // aba 2: blocos com o centro na janela têm a vez (seleção de blocos e de vagas não se misturam)
        const m = ehBlocos() && aba === 'blocos' ? manualAtual() : null, s2 = m && simAtual();
        const blocos = m ? m.blocos.map((b, i) => (dentro(s2.cen0.paraMundo([b.x, b.y])) ? i : -1)).filter(i => i >= 0) : [];
        if (blocos.length) {
            VA.selecao.clear(); if (!soma) BL.selecao.clear(); blocos.forEach(i => BL.selecao.add(i)); BL.faixaSel = false; mostrarSims();
        } else if (w) {
            if (!soma) VA.selecao.clear();
            if (ehBlocos() && BL.selecao.size) { BL.selecao.clear(); mostrarSims(); }
            w.vagas.forEach((v, i) => { if (dentro(centroP(v.P))) VA.selecao.add('v:' + i); });
            w.vias.forEach((r, i) => { if (dentro(centroP(r.P))) VA.selecao.add('r:' + i); });
        }
        mostrarAj(); render(); return;
    }
    if (D.tipo === 'faixa') { if (D.moveu) recalcularAba1(VA.faixa1); else render(); return; }
    if (D.moveu && (D.tipo === 'mover' || D.tipo === 'girar')) {
        converterVagas(layAtual().ed, D.ch);
        if (sobreposta(layAtual().ed, D.ch)) { desfazerV(); VA.nota = NAO_SOBREPOR; mostrarAj(); return; }
    }
    if (D.moveu) mudouV(true); else { mostrarAj(); render(); }
});
window.addEventListener('keydown', e => {
    if (!emAjuste() || ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
    const k = e.key.toLowerCase();
    if (modo === 'ajuste' && (e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); desfazerV(); return; }
    if (modo === 'ajuste' && k === 'm' && !e.ctrlKey) { espelharAba1(); return; }
    if (!VA.selecao.size || e.ctrlKey || e.metaKey || e.altKey) return;
    const passo = e.shiftKey ? 1 : 0.1, setas = { arrowleft: [-passo, 0], arrowright: [passo, 0], arrowup: [0, passo], arrowdown: [0, -passo] };
    if (setas[k]) { e.preventDefault(); if (!e.repeat) guardarUndoV(); moverV(...setas[k]); clearTimeout(VA.tSetas); VA.tSetas = setTimeout(() => mostrarResultado(), 300); }
    else if (k === 'q') girarV(e.shiftKey ? 5 : 1);
    else if (k === 'e') girarV(e.shiftKey ? -5 : -1);
    else if (k === 'd') duplicarV();
    else if (k === 'delete' || k === 'backspace') { e.preventDefault(); excluirV(); }
});

/* =========================================================
   ABA 1: FAIXA FIXA E RECÁLCULO (rápido, depois o esforço escolhido; um arraste novo interrompe)
   ========================================================= */
function pararAba1() { if (VA.recalc) { VA.recalc.cancelado = true; if (VA.recalc.aoCancelar) VA.recalc.aoCancelar(); VA.recalc = null; } VA.calc = ''; }
function espelharAba1() {
    const f = faixaAba1();
    if (!f) return aviso('Ainda não há faixa de acúmulo neste resultado.');
    const mm = !f.fx.m;
    VA.faixa1 = { x: mm ? f.fx.t + f.F.L : f.fx.t, m: mm };
    recalcularAba1(VA.faixa1);
}
async function recalcularAba1(ff, pistas = null) {
    pararAba1();
    const r0 = resultado;
    if (!r0 || !r0.cen) return;
    const sinal = { cancelado: false }, chave = selChave;
    VA.recalc = sinal; VA.velho1 = true;
    const p0 = { ...r0.p };
    if (ff) p0.faixaFixa = ff; else delete p0.faixaFixa;
    if (pistas) p0.pistasLista = [pistas];
    const esforcos = p0.esforco === 'rapido' ? ['rapido'] : ['rapido', p0.esforco];
    try {
        for (const esf of esforcos) {
            const nome = esf === 'rapido' ? 'rápido' : esf;
            VA.calc = `refazendo as vagas com a faixa ${pistas ? `de ${pistas} pista(s) ` : ''}${ff ? 'nesse lugar' : 'automática'} (esforço ${nome})…`; mostrarAj(); render();
            const r = await MOTOR.gerar(r0.cen, { ...p0, esforco: esf }, f => { VA.calc = VA.calc.replace(/….*$/, `… ${Math.round(f * 100)}%`); const el = document.querySelector('#aj-vagas .aj-calc'); if (el) el.lastChild.textContent = ' ' + VA.calc; }, { sinal });
            if (sinal.cancelado) return;
            if (!r.melhores.length) { aviso('O motor não achou arranjo com a faixa nesse lugar: ' + (r.erro || ''), true); break; }
            r.cen = r0.cen; r.p = { ...p0 }; r.frente = r0.frente; r.tempo = r.stats ? r.stats.tempo : 0;
            if (p0.faixa && !r.melhores[0].pistas) aviso('A faixa de acúmulo não cabe nesse lugar (obstáculo ou fora do lote): o resultado ficou sem ela.', true);
            resultado = r; selChave = chave; VA.velho1 = false; VA.faixa1 = null; VA.selecao.clear();
            guardarCenario(r); mostrarResultado(); mostrarCenarios(); render();
        }
    } catch (err) { console.error(err); aviso('Erro no motor: ' + err.message, true); }
    finally { if (VA.recalc === sinal) { VA.recalc = null; VA.calc = ''; VA.velho1 = false; } mostrarAj(); render(); }
}

/* =========================================================
   CARTÃO (painel da direita)
   ========================================================= */
function mostrarAj() {
    const el = $('aj-vagas');
    if (!el) return;
    const lay = layAtual();
    if (!emAjuste() || !lay) { el.innerHTML = ''; return; }
    const w = mundoDe(lay), nSel = VA.selecao.size, desab = nSel ? '' : ' disabled';
    if (lay.ed && VA.probLay !== lay) conferirV();
    const P = VA.prob, nRuim = P ? P.v.filter(x => x.length).length + P.r.filter(x => x.length).length : 0;
    const lista = P ? [...P.v.map((x, i) => x.length ? `<li>Vaga ${i + 1}: ${escHtml(x.join('; '))}</li>` : ''), ...P.r.map((x, i) => x.length ? `<li>Via ${i + 1}: ${escHtml(x.join('; '))}</li>` : '')].filter(Boolean) : [];
    const estado = lay.ed ? `<b>${lay.n} vagas válidas</b> (motor: ${lay.nMotor})${nRuim ? ` • <span class="aj-ruim">${nRuim} com problema</span>` : ''}`
        : `<b>${lay.n} vagas</b> do motor • nenhuma mexida ainda`;
    const ff = resultado.p && resultado.p.faixaFixa, f = faixaAba1();
    const viasSel = chavesSel().filter(k => k[0] === 'r').map(k => itemDe(w, k)).filter(Boolean);
    const largSel = viasSel.length ? (() => { const r = viasSel[0], [a, b] = r.eixo, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L], ns = r.P.map(q => (q[0] - a[0]) * n[0] + (q[1] - a[1]) * n[1]); return Math.max(...ns) - Math.min(...ns); })() : 0;
    const faixa = aba !== 'vagas' || !f ? '' : `<div class="aj-faixa">Faixa de acúmulo: <b>${ff ? 'fixa onde você pôs' : 'automática'}</b>${ff ? '' : ' • arraste-a no desenho'}
        <button type="button" class="btn-mini" data-va="esp" title="espelhar (M)">⇋ espelhar</button>
        ${[1, 2].map(n => `<button type="button" class="btn-mini${lay.pistas === n ? ' on' : ''}" data-va="p${n}" title="faixa de acúmulo com ${n} pista(s): o motor refaz as vagas">${n} pista${n > 1 ? 's' : ''}</button>`).join('')}${ff ? ' <button type="button" class="btn-mini" data-va="auto">↺ automática</button>' : ''}</div>`;
    el.innerHTML = `<div class="aj-cartao ativo"><div class="aj-topo"><b>✥ VAGAS E VIAS À MÃO</b></div>
        <div class="aj-estado">${VA.calc ? `<span class="aj-calc"><span class="girando"></span> ${escHtml(VA.calc)}</span>` : estado}</div>
        ${lista.length ? `<ul class="aj-probs">${lista.slice(0, 6).join('')}${lista.length > 6 ? `<li>… e mais ${lista.length - 6}</li>` : ''}</ul>` : ''}
        ${VA.nota ? `<p class="nota ${VA.nota[0] === '✗' ? 'aj-ruim' : 'aj-conv'}">${escHtml(VA.nota)}</p>` : ''}
        ${faixa}
        ${viasSel.length ? `<div class="aj-botoes"><span>Largura da via:</span>
            <button type="button" data-va="w5">5,00</button><button type="button" data-va="w6">6,00</button>
            <input id="va-larg" class="va-larg" value="${fmt(largSel)}" title="qualquer largura (m); Enter aplica"> m <button type="button" data-va="wx">aplicar</button></div>` : ''}
        <div class="aj-botoes"><span>${nSel ? nSel + ' selecionada(s)' : 'clique numa vaga ou via'}:</span>
            <button type="button" data-va="g1"${desab} title="girar 1° anti-horário (Q)">↺1°</button><button type="button" data-va="g-1"${desab} title="girar 1° horário (E)">↻1°</button>
            <button type="button" data-va="dup"${desab} title="duplicar ao lado (D)">⧉ duplicar</button><button type="button" data-va="del"${desab} title="excluir (Delete)">🗑 excluir</button>
            <button type="button" data-va="add" title="uma vaga a 90° no meio da vista">＋ vaga</button>
            <button type="button" data-va="undo"${VA.undo.length ? '' : ' disabled'}>↶ desfazer</button>
            ${lay.ed ? '<button type="button" data-va="refazer" title="mantém tudo o que você editou (vias, larguras, vagas, apagadas) e só acrescenta vagas nos espaços livres">⟳ completar vagas</button>' : ''}
            ${lay.ed ? '<button type="button" data-va="motor" title="descarta a edição à mão deste arranjo">↺ voltar ao motor</button>' : ''}</div>
        <p class="nota">${escHtml(DICAS.ajuste)}${aba === 'blocos' ? ' Mexer em blocos ou na faixa refaz as vagas pelo motor (a edição à mão se perde).' : ' Mexer na faixa refaz as vagas pelo motor (a edição à mão se perde).'} ${w.vagas.length} vagas e ${w.vias.length} vias no desenho.</p></div>`;
    el.querySelectorAll('[data-va]').forEach(b => b.onclick = () => {
        const c = b.dataset.va;
        if (c === 'esp') espelharAba1(); else if (c === 'auto') recalcularAba1(null);
        else if (c === 'p1' || c === 'p2') recalcularAba1(resultado.p.faixaFixa || null, +c[1]);
        else if (c === 'dup') duplicarV(); else if (c === 'del') excluirV(); else if (c === 'add') acrescentarV();
        else if (c === 'undo') desfazerV(); else if (c === 'motor') voltarAoMotor(); else if (c === 'refazer') { guardarUndoV(); refazerNasVias(); }
        else if (c === 'w5') larguraVias(5); else if (c === 'w6') larguraVias(6);
        else if (c === 'wx') larguraVias(numCampo($('va-larg')));
        else if (c[0] === 'g') girarV(+c.slice(1));
    });
    const inp = $('va-larg');
    if (inp) inp.onkeydown = ev => { if (ev.key === 'Enter') larguraVias(numCampo(inp)); };
}

/* =========================================================
   DESENHO: seleção, problemas, pino, alças, guias, janela; LIMITES POR CIMA durante o arraste
   ========================================================= */
function limitesSvg() {
    const cen = cenAtual;
    if (!cen || S.terreno.length < 3) return '';
    const W = Q => pts2(Q.map(cen.paraMundo));
    let s = `<polygon points="${pts2(S.terreno)}" class="lim-lote"/>`;
    if (cen.estacionavel) s += `<polygon points="${W(cen.estacionavel)}" class="lim-estac"/>`;
    const ce = anelCalcada(cen, parametros());
    if (ce) s += `<polygon points="${W(ce)}" class="lim-calc"/>`;
    if (aba === 'blocos' && typeof simAtual === 'function' && simAtual()) { const A = areasDe(simAtual()); if (A.E) s += `<polygon points="${pts2(A.E.map(simAtual().cen0.paraMundo))}" class="lim-recuo"/>`; }
    return `<g class="lim-topo">${s}</g>`;
}
/* COTAS DAS VIAS: a largura atravessando cada via, a 1/4 do comprimento (as setas ficam no meio) */
function cotasVias(lay) {
    const el = document.querySelector('[data-cam="cotas"]');
    if (!lay || !resultado || (el && !el.checked)) return '';
    let s = '';
    mundoDe(lay).vias.forEach(r => {
        const [a, b] = r.eixo, U = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(...U) || 1, u = [U[0] / L, U[1] / L], n = [-u[1], u[0]];
        const ns = r.P.map(q => (q[0] - a[0]) * n[0] + (q[1] - a[1]) * n[1]), n0 = Math.min(...ns), n1 = Math.max(...ns), larg = n1 - n0;
        if (larg * V.k < 26 || L * V.k < 60) return;
        const m = [a[0] + u[0] * L * 0.25, a[1] + u[1] * L * 0.25];
        const p0 = tela([m[0] + n[0] * n0, m[1] + n[1] * n0]), p1 = tela([m[0] + n[0] * n1, m[1] + n[1] * n1]);
        const dx = p1[0] - p0[0], dy = p1[1] - p0[1], len = Math.hypot(dx, dy), tx = -dy / len * 4, ty = dx / len * 4;
        let ang = Math.atan2(dy, dx) * 180 / Math.PI; if (ang > 90) ang -= 180; if (ang < -90) ang += 180;
        const c = [(p0[0] + p1[0]) / 2 - tx * 1.6, (p0[1] + p1[1]) / 2 - ty * 1.6];
        s += `<line x1="${r1(p0[0])}" y1="${r1(p0[1])}" x2="${r1(p1[0])}" y2="${r1(p1[1])}" class="cota-via"/>`
            + [p0, p1].map(q => `<line x1="${r1(q[0] - tx)}" y1="${r1(q[1] - ty)}" x2="${r1(q[0] + tx)}" y2="${r1(q[1] + ty)}" class="cota-via"/>`).join('')
            + `<text x="${r1(c[0])}" y="${r1(c[1])}" class="cota-via-t" transform="rotate(${ang.toFixed(1)} ${r1(c[0])} ${r1(c[1])})">${fmt(larg)}</text>`;
    });
    return s;
}
function overlayV() {
    let s = '';
    const lay = layAtual();
    if (lay && emAjuste()) {
        const w = mundoDe(lay);
        if (VA.prob && VA.probLay === lay) {
            VA.prob.v.forEach((x, i) => { if (x.length && w.vagas[i]) s += `<polygon points="${pts2(w.vagas[i].P)}" class="bloco-ruim" stroke-width="2"/>`; });
            VA.prob.r.forEach((x, i) => { if (x.length && w.vias[i]) s += `<polygon points="${pts2(w.vias[i].P)}" class="bloco-ruim" stroke-width="2"/>`; });
        }
        VA.selecao.forEach(k => { const it = itemDe(w, k); if (it) s += `<polygon points="${pts2(it.P)}" class="va-sel" stroke-width="2.2"/>`; });
        const D = VA.drag, pn = pinoV(w);
        if (pn && !(D && D.tipo === 'mover' && D.moveu)) {
            const [bx, by] = tela(pn.topo), [px, py] = tela(pn.ponta), r = 5.5;
            s += `<line x1="${r1(bx)}" y1="${r1(by)}" x2="${r1(px)}" y2="${r1(py)}" class="aj-haste" stroke-width="1.5"/><circle cx="${r1(px)}" cy="${r1(py)}" r="10" class="aj-pino"/>`
                + `<path d="M${r1(px + r)},${r1(py)}A${r},${r} 0 1 1 ${r1(px)},${r1(py - r)}M${r1(px - 2)},${r1(py - r - 3)}L${r1(px + 1)},${r1(py - r)}L${r1(px - 2)},${r1(py - r + 3)}" class="aj-pino-ic"/>`;
            if (VA.giro && VA.giro.ang != null) s += `<text x="${r1(px + 15)}" y="${r1(py - 12)}" class="aj-giro-t">${fmt(VA.giro.ang, 1)}°${VA.giro.txt ? ' ' + escHtml(VA.giro.txt) : ''}</text>`;
        }
        const al = alcasVia(w);
        if (al) al.pts.forEach(q => { const [x, y] = tela(q); s += `<rect x="${r1(x - 5)}" y="${r1(y - 5)}" width="10" height="10" class="va-alca"/>`; });
        if (VA.giro && VA.giro.ang == null && D) { const [x, y] = tela(D.ini); s += `<text x="${r1(x + 12)}" y="${r1(y - 12)}" class="aj-giro-t">${escHtml(VA.giro.txt)}</text>`; }
        if (D && D.tipo === 'janela' && D.moveu) s += `<polygon points="${pts2(GEOM.caixa([Math.min(D.ini[0], D.fim[0]), Math.min(D.ini[1], D.fim[1]), Math.max(D.ini[0], D.fim[0]), Math.max(D.ini[1], D.fim[1])]))}" class="va-janela"/>`;
        // aba 1: contorno da faixa enquanto é arrastada
        const f = faixaAba1();
        if (f && (D && D.tipo === 'faixa' || VA.faixa1)) f.fx.res.forEach(Q => { s += `<polygon points="${pts2(Q.map(resultado.cen.paraMundo))}" class="aj-faixa-sel bloco-sel" stroke-width="2.5"/>`; });
    }
    VA.guias.forEach(g => {
        if (g.ponto) { const [x, y] = tela(g.ponto); s += `<circle cx="${r1(x)}" cy="${r1(y)}" r="6" class="aj-guia-p"/>`; }
        else { const a = tela(g.a), b = tela(g.b); s += `<line x1="${r1(a[0])}" y1="${r1(a[1])}" x2="${r1(b[0])}" y2="${r1(b[1])}" class="aj-guia"/>`; }
        if (g.rotulo) { const [x, y] = tela(g.p); s += `<text x="${r1(x + 8)}" y="${r1(y - 8)}" class="aj-guia-t">${escHtml(g.rotulo)}</text>`; }
    });
    s += cotasVias(lay);
    s += limitesSvg();                                     // SEMPRE por cima (pedido do usuário)
    return s;
}

/* =========================================================
   ENVOLTÓRIOS
   ========================================================= */
const renderAntesVA = render;
render = function () {
    const lay = layAtual();
    if (VA.lay !== lay) { VA.lay = lay; VA.selecao.clear(); VA.nota = ''; }
    if (lay && lay.ed && VA.probLay !== lay) conferirV();
    renderAntesVA();
    if (aba === 'vagas') svg.classList.toggle('velho', !!VA.velho1);
    svg.insertAdjacentHTML('beforeend', overlayV());
};
// aba 1: a faixa arrastada é desenhada no lugar novo
const faixaSvgAntesVA = faixaSvg;
faixaSvg = function (cen, fx, F) { return aba === 'vagas' && VA.faixa1 && F ? faixaSvgAntesVA(cen, MOTOR.faixaFixada(cen, F, VA.faixa1), F) : faixaSvgAntesVA(cen, fx, F); };
const mostrarResultadoAntesVA = mostrarResultado;
mostrarResultado = function () { mostrarResultadoAntesVA(); mostrarAj(); ajustarComparativo(); };
/* quadro das alternativas: 5 linhas à vista, o resto com a barra de rolagem */
function ajustarComparativo() {
    const el = $('comparativo'), th = el.querySelector('thead'), tr = [...el.querySelectorAll('tbody tr')].slice(0, 5);
    if (!th || !tr.length) return;
    el.style.maxHeight = (th.offsetHeight + tr.reduce((s, r) => s + r.offsetHeight, 0) + 2) + 'px';
}
const mudarModoAntesVA = mudarModo;
mudarModo = function (m) {
    if (m === 'ajuste' && aba !== 'vagas') m = 'blocos';
    if (m === 'ajuste' && !resultado) aviso('Gere as vagas primeiro: o ajuste parte de um resultado.');
    if (m !== modo) { VA.selecao.clear(); VA.drag = null; VA.guias = []; svg.style.cursor = ''; }
    mudarModoAntesVA(m);
    mostrarAj();
};
const mudarAbaAntesVA = mudarAba;
mudarAba = function (a) { if (modo === 'ajuste' && a === 'blocos') mudarModo('nav'); pararAba1(); VA.faixa1 = null; VA.velho1 = false; mudarAbaAntesVA(a); mostrarAj(); };
const executarAntesVA = executar;
executar = function (frentes) { pararAba1(); VA.faixa1 = null; VA.velho1 = false; return executarAntesVA(frentes); };
const terrenoMudouAntesVA = terrenoMudou;
terrenoMudou = function () { pararAba1(); VA.faixa1 = null; VA.velho1 = false; VA.undo = []; terrenoMudouAntesVA(); mostrarAj(); };
const frenteMudouAntesVA = frenteMudou;
frenteMudou = function () { pararAba1(); VA.faixa1 = null; VA.velho1 = false; frenteMudouAntesVA(); mostrarAj(); };
window.addEventListener('resize', ajustarComparativo);
mostrarAj();
