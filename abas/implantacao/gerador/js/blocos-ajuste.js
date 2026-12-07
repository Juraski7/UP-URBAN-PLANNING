/* GERADOR DE VAGAS — aba 2: AJUSTE MANUAL dos blocos e da faixa de acúmulo (tela). PROTÓTIPO DE TESTES.
   Ferramenta "✥ Ajustar": parte do arranjo selecionado e deixa mover, girar, duplicar, excluir e acrescentar
   blocos (um a um ou em grupo) e arrastar / espelhar a faixa de acúmulo. As regras (REGRAS.GERADOR, leis/<cidade>/regras.js) são conferidas a cada
   movimento (vermelho + motivo); ao soltar, as vagas em volta são refeitas SOZINHAS (esforço rápido, depois o escolhido
   em VIAS); um movimento novo interrompe o cálculo anterior e as vagas antigas ficam claras enquanto isso.
   MOUSE: clique seleciona (Shift soma / tira); arrastar move a seleção; o PINO ⟳ acima da seleção gira (pegue com a mão
   e arraste; Shift = de 15 em 15°); arrastar a faixa de acúmulo a leva ao longo da frente e a deixa FIXA (o motor de vagas
   não a muda mais; "↺ automática" devolve a escolha ao motor); arrastar no vazio desloca a vista.
   AGARRAR (js/snap.js): limite do lote, recuo das divisas, recuo e calçada do estacionamento, corpo / gramado / calçada
   dos outros blocos, os afastamentos das regras (frente a frente, lado a lado, 6 m) e a faixa; o giro agarra nos lados do
   lote e nos outros blocos. Alt solta na hora; S liga / desliga.
   TECLADO: setas 0,10 m (Shift 1 m; com a faixa selecionada, ela anda na frente) • Q / E 1° (Shift 5°) • R 90° •
   D duplica • Delete exclui • M espelha a faixa • S agarrar • Ctrl+Z desfaz • A seleciona todos • Esc sai.
   Só ENVOLVE funções de blocos-app.js (arranjoSelecionado, selecionarSim, blocosSvg, mostrarSims, simular, mudarAba) e do
   app.js (render, mudarModo, faixaSvg). */
'use strict';
DICAS.blocos = 'Clique num bloco (Shift soma) e arraste • pino ⟳: gira (Shift 15°) • arraste a faixa de acúmulo; M espelha • agarra no lote, recuos, blocos e afastamentos (Alt solta, S liga/desliga) • setas 0,10 m (Shift 1 m) • Q/E 1° • R 90° • D duplica • Del exclui • Ctrl+Z desfaz • A todos.';
Object.assign(BL, { verManual: false, selecao: new Set(), faixaSel: false, undo: [], recalc: null, timer: null, drag: null, panIni: null,
                    guias: [], giro: null, agarrar: true, chaveProb: '' });
const GRAU_AJ = Math.PI / 180, PINO_PX = 34;
const clonarBlocos = bl => bl.map(b => ({ ...b }));
const ang360 = a => ((a % 360) + 360) % 360;
const tolAgarrar = () => 10 / V.k;                           // 10 px, em metros

/* =========================================================
   O ARRANJO MANUAL (na simulação da frente: s.manual)
   { blocos, faixaFixa ({ x, m } ou null: o motor escolhe), F (geometria da faixa do último resultado com faixa),
     res / real / invalido / motivo / esforco / feitos (o último cálculo), prob (por bloco), probFaixa, versao, velho }
   ========================================================= */
function manualAtual() { const s = simAtual(); return s && s.manual ? s.manual : null; }
function iniciarAjuste() {
    const s = simAtual();
    if (!s) { aviso('Simule primeiro (ou escolha um terreno e clique em SIMULAR): o ajuste parte de um arranjo.', true); mudarModo('nav'); return; }
    const a = arranjoSelecionadoAuto();
    if (!s.manual || (!BL.verManual && a && s.manual.origem !== a)) {
        const lay = a && a.res && a.res.melhores[0];
        s.manual = { blocos: a ? clonarBlocos(a.blocos) : [], e: { manual: true }, base: a ? baseDe(s, a) : 'vazio',
                     real: a ? a.real : null, res: a ? a.res : null, invalido: a ? a.invalido : false, motivo: a ? a.motivo : '',
                     esforco: a ? a.esforco : null, feitos: a ? (a.feitos || []).slice() : [], versao: 0, prob: [], probFaixa: [],
                     origem: a, faixaFixa: null, F: lay ? lay.F : null, extras: a ? a.extras : null, lazerK: a ? a.lazerK : null };
    }
    Object.assign(BL, { verManual: true, selecao: new Set(), faixaSel: false, undo: [], guias: [], giro: null });
    conferirManual();
    resultado = s.manual.res || null; selChave = null; sel = 0;
    mostrarResultado(); atualizarAjuste();
}
function baseDe(s, a) {
    const q = selecaoAtual(), n = q && s.niveis.find(x => x.k === q.k), pr = n && n.progs[q.i];
    return pr ? `${n.uh} AP • ${pr.nome} (${descArranjo(a)})` : 'arranjo automático';
}
const atualizarAjuste = () => { mostrarSims(); render(); };
/* durante o arraste: um desenho por quadro (o painel só quando os problemas mudam) */
let quadroAjuste = 0, painelAjuste = false;
function agendarTela(painel) {
    painelAjuste = painelAjuste || painel;
    if (quadroAjuste) return;
    quadroAjuste = requestAnimationFrame(() => { quadroAjuste = 0; const p = painelAjuste; painelAjuste = false; if (p) mostrarSims(); render(); });
}

/* FAIXA DE ACÚMULO do ajuste: { F, fx, fixa } — a fixada pelo usuário ou a do resultado mostrado; null sem faixa */
const layManual = m => (m.res && m.res.melhores && m.res.melhores[resultado === m.res ? sel : 0]) || null;
function faixaManual(s, m) {
    const lay = layManual(m), F = m.F || (lay && lay.F) || null;
    if (m.faixaFixa && F) return { F, fx: MOTOR.faixaFixada(s.cen0, F, m.faixaFixa), fixa: true };
    return lay && lay.F && lay.c.fx ? { F: lay.F, fx: lay.c.fx, fixa: false } : null;
}
const naFaixa = (f, q) => !!f && f.fx.res.some(P => GEOM.dentro(q, P));

/* =========================================================
   ENVOLTÓRIOS
   ========================================================= */
const arranjoSelecionadoAuto = arranjoSelecionado;
arranjoSelecionado = function () { const m = manualAtual(); return BL.verManual && m ? m : arranjoSelecionadoAuto(); };
const selecionarSimAuto = selecionarSim;
selecionarSim = function (k, i, j = null) { BL.verManual = false; if (modo === 'blocos') mudarModo('nav'); selecionarSimAuto(k, i, j); };
const mudarModoBase = mudarModo;
mudarModo = function (m) {
    if (m === 'blocos' && aba !== 'blocos') m = 'nav';
    if (m !== 'blocos') { BL.drag = null; BL.guias = []; BL.giro = null; svg.style.cursor = ''; }
    mudarModoBase(m);
    if (m === 'blocos') iniciarAjuste();
};
const mudarAbaBase = mudarAba;
mudarAba = function (a) { if (a === 'vagas' && modo === 'blocos') mudarModo('nav'); mudarAbaBase(a); };
const simularBase = simular;
simular = function () { pararRecalculo(); BL.verManual = false; if (modo === 'blocos') mudarModo('nav'); return simularBase(); };
// vagas desatualizadas (blocos mexidos, cálculo por fazer) ficam claras
const renderSemAjuste = render;
render = function () { const m = aba === 'blocos' && BL.verManual ? manualAtual() : null; svg.classList.toggle('velho', !!(m && m.velho)); renderSemAjuste(); };
// a faixa fixada é desenhada pelo ajuste (no lugar novo), não pelo resultado
const faixaSvgBase = faixaSvg;
faixaSvg = function (cen, fx, F) { const m = aba === 'blocos' && BL.verManual ? manualAtual() : null; return m && m.faixaFixa ? '' : faixaSvgBase(cen, fx, F); };

const blocosSvgBase = blocosSvg;
blocosSvg = function () {
    let out = blocosSvgBase();
    const m = manualAtual(), s = simAtual();
    if (!(BL.verManual && m && s)) return out;
    const W = q => tela(s.cen0.paraMundo(q)), P = Q => pts2(Q.map(s.cen0.paraMundo));
    // faixa de acúmulo: a fixada, no lugar novo; contorno quando selecionada ou com problema
    const f = faixaManual(s, m), ruimF = m.probFaixa.length > 0;
    if (f && m.faixaFixa) out += faixaSvgBase(s.cen0, f.fx, f.F);
    if (f && (BL.faixaSel || ruimF)) f.fx.res.forEach(Q => { out += `<polygon points="${P(Q)}" class="aj-faixa-sel${ruimF ? ' bloco-ruim' : ''}${BL.faixaSel ? ' bloco-sel' : ''}" stroke-width="2.5"/>`; });
    // blocos selecionados / com problema
    m.blocos.forEach((b, i) => {
        const ruim = m.prob[i] && m.prob[i].length, selec = BL.selecao.has(i);
        if (ruim || selec) out += `<polygon points="${P(MB.comEntorno(b))}" class="${ruim ? 'bloco-ruim' : ''} ${selec ? 'bloco-sel' : ''}" stroke-width="${selec ? 3 : 2}"/>`;
    });
    // pino de giro
    const pn = pinoDe(s, m), D = BL.drag;
    if (pn && !(D && D.tipo === 'mover' && D.moveu)) {
        const [bx, by] = W(pn.topo), [px, py] = W(pn.ponta), r = 5.5;
        out += `<line x1="${r1(bx)}" y1="${r1(by)}" x2="${r1(px)}" y2="${r1(py)}" class="aj-haste" stroke-width="1.5"/>`
            + `<circle cx="${r1(px)}" cy="${r1(py)}" r="10" class="aj-pino"/>`
            + `<path d="M${r1(px + r)},${r1(py)}A${r},${r} 0 1 1 ${r1(px)},${r1(py - r)}M${r1(px - 2)},${r1(py - r - 3)}L${r1(px + 1)},${r1(py - r)}L${r1(px - 2)},${r1(py - r + 3)}" class="aj-pino-ic"/>`;
        if (D && D.tipo === 'girar' && BL.giro) {
            const [cx, cy] = W(D.c);
            out += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="3.5" class="aj-pivo"/>`
                + `<text x="${r1(px + 15)}" y="${r1(py - 12)}" class="aj-giro-t">${fmt(BL.giro.ang, 1)}°${BL.giro.txt ? ' ' + escHtml(BL.giro.txt) : ''}</text>`;
        }
    }
    // guias do agarrar
    BL.guias.forEach(g => {
        if (g.ponto) { const [x, y] = W(g.ponto); out += `<circle cx="${r1(x)}" cy="${r1(y)}" r="6" class="aj-guia-p"/>`; }
        else { const a = W(g.a), b = W(g.b); out += `<line x1="${r1(a[0])}" y1="${r1(a[1])}" x2="${r1(b[0])}" y2="${r1(b[1])}" class="aj-guia"/>`; }
        if (g.rotulo) { const [x, y] = W(g.p); out += `<text x="${r1(x + 8)}" y="${r1(y - 8)}" class="aj-guia-t">${escHtml(g.rotulo)}</text>`; }
    });
    return out;
};
const mostrarSimsBase = mostrarSims;
mostrarSims = function () {
    mostrarSimsBase();
    const s = simAtual(), m = manualAtual();
    if (!s || aba !== 'blocos') return;
    const el = $('sims');
    if (!m) {
        if (s.niveis.length) el.insertAdjacentHTML('afterbegin', '<p class="nota">✥ <b>Ajuste manual</b>: escolha um arranjo e use a ferramenta "✥ Ajustar" (barra de cima) para mover, girar, duplicar ou excluir blocos e arrastar a faixa de acúmulo; as vagas se refazem sozinhas.</p>');
        return;
    }
    el.insertAdjacentHTML('afterbegin', cartaoManual(s, m));
    el.querySelectorAll('[data-aj]').forEach(b => b.onclick = () => acaoAjuste(b.dataset.aj));
};

/* =========================================================
   CARTÃO DO AJUSTE MANUAL
   ========================================================= */
function cartaoManual(s, m) {
    const tipos = s.tipos, prog = {};
    m.blocos.forEach(b => { prog[b.tipo] = (prog[b.tipo] || 0) + 1; });
    const uh = m.blocos.reduce((t, b) => t + b.uh, 0), exig = requeridas(uh, s.pb);
    const nProb = m.prob.filter(x => x && x.length).length, ruimF = m.probFaixa.length > 0;
    let estado;
    if (nProb || ruimF) estado = `<span class="aj-ruim">✗ ${[nProb ? `${nProb} bloco(s)` : '', ruimF ? 'a faixa de acúmulo' : ''].filter(Boolean).join(' e ')} ferem as regras: corrija para calcular as vagas</span>`;
    else if (m.calculando) estado = `<span class="aj-calc"><span class="girando"></span> ${escHtml(m.calculando)}</span>`;
    else if (m.real != null && !m.invalido) estado = `<b class="${m.real >= exig ? 'aj-ok' : 'aj-ruim'}">${m.real} vagas</b> para ${exig} exigidas (${m.real - exig >= 0 ? 'sobram ' + (m.real - exig) : 'faltam ' + (exig - m.real)}) • esforço ${m.esforco === 'rapido' ? 'rápido' : m.esforco}`;
    else if (m.invalido) estado = `<span class="aj-ruim">✗ ${escHtml(m.motivo || 'inválido')}</span>`;
    else estado = '<span class="aj-calc">vagas ainda não calculadas</span>';
    const probs = m.prob.map((p, i) => (p && p.length ? `<li>Bloco ${i + 1}: ${escHtml(p.join('; '))}</li>` : '')).join('')
        + (ruimF ? `<li>Faixa de acúmulo: ${escHtml(m.probFaixa.join('; '))}</li>` : '');
    const nSel = BL.selecao.size, desab = !nSel ? ' disabled' : '', f = faixaManual(s, m), ff = m.faixaFixa;
    const contraRua = ff && ((s.p.sentidoRua === 'esq' && ff.m) || (s.p.sentidoRua === 'dir' && !ff.m));
    const faixa = !(f || ff) ? '' : `<div class="aj-faixa">Faixa de acúmulo: <b>${ff ? 'fixa onde você pôs' : 'automática (o motor escolhe)'}</b>`
        + `${ff ? (ff.m ? ' • espelhada' : '') : BL.verManual ? ' • arraste-a no desenho para fixar' : ''}`
        + `${contraRua ? ' <span class="aj-ruim">• espelhada contra o sentido da rua</span>' : ''}`
        + (BL.verManual ? ` <button type="button" class="btn-mini" data-aj="esp" title="espelhar a faixa (M)">⇋ espelhar</button>`
            + [1, 2].map(n => ` <button type="button" class="btn-mini${(m.pistas || (layManual(m) && layManual(m).pistas)) === n ? ' on' : ''}" data-aj="p${n}" title="faixa de acúmulo com ${n} pista(s): as vagas se refazem">${n} pista${n > 1 ? 's' : ''}</button>`).join('')
            + `${ff ? ' <button type="button" class="btn-mini" data-aj="auto" title="o motor de vagas volta a escolher o lugar e o lado">↺ automática</button>' : ''}` : '')
        + '</div>';
    return `<div class="aj-cartao${BL.verManual ? ' ativo' : ''}">
        <div class="aj-topo"><b>✥ AJUSTE MANUAL</b>${BL.verManual ? '' : ' <button type="button" class="btn-mini" data-aj="ver">ver / continuar</button>'}</div>
        <div class="aj-num"><b>${uh} AP</b> <span>${escHtml(MB.nomePrograma(prog, tipos))}</span></div>
        <div class="aj-estado">${estado}</div>
        ${probs ? `<ul class="aj-probs">${probs}</ul>` : ''}
        ${faixa}
        ${BL.verManual ? `<div class="aj-botoes">
            <span>${nSel ? nSel + ' selecionado(s)' : BL.faixaSel ? 'faixa selecionada' : 'nenhum selecionado'}:</span>
            <button type="button" data-aj="g5"${desab} title="girar 5° anti-horário (Shift+Q)">↺5°</button><button type="button" data-aj="g1"${desab} title="girar 1° anti-horário (Q)">↺1°</button>
            <button type="button" data-aj="g-1"${desab} title="girar 1° horário (E)">↻1°</button><button type="button" data-aj="g-5"${desab} title="girar 5° horário (Shift+E)">↻5°</button>
            <button type="button" data-aj="g90"${desab} title="girar 90° (R)">⟳90°</button>
            <button type="button" data-aj="dup"${desab} title="duplicar (D)">⧉ duplicar</button><button type="button" data-aj="del"${desab} title="excluir (Delete)">🗑 excluir</button>
        </div><div class="aj-botoes">
            ${tipos.map(t => `<button type="button" data-aj="add:${t.id}" title="acrescentar um ${escHtml(t.nome)} no meio da vista">＋${escHtml(t.id)}</button>`).join('')}
            <button type="button" data-aj="todos">selecionar todos (A)</button>
            <button type="button" data-aj="snap" class="${BL.agarrar ? 'on' : ''}" title="agarrar no lote, nos recuos, nos outros blocos e nos afastamentos das regras (S; Alt solta na hora)">🧲 agarrar ${BL.agarrar ? 'ligado' : 'desligado'}</button>
            <button type="button" data-aj="undo"${BL.undo.length ? '' : ' disabled'}>↶ desfazer</button>
            <button type="button" data-aj="calc">⟳ recalcular</button>
            <button type="button" data-aj="sair">✓ concluir</button>
        </div>` : ''}
        <p class="nota">Base: ${escHtml(m.base)}. ${BL.verManual ? escHtml(DICAS.blocos) : ''}</p></div>`;
}
function acaoAjuste(cmd) {
    const m = manualAtual();
    if (!m) return;
    if (cmd === 'ver') { BL.verManual = true; mudarModo('blocos'); return; }
    if (cmd === 'sair') { mudarModo('nav'); BL.selecao.clear(); BL.faixaSel = false; atualizarAjuste(); return; }
    if (cmd === 'calc') {                          // vias editadas à mão: as vagas são refeitas nelas (a largura fica)
        const lay = typeof layAtual === 'function' && layAtual();
        if (lay && lay.ed && !m.velho && typeof refazerNasVias === 'function') { guardarUndoV(); refazerNasVias(); return; }
        agendarRecalculo(0); return;
    }
    if (cmd === 'undo') { desfazer(); return; }
    if (cmd === 'todos') { selecionarTodos(); return; }
    if (cmd === 'snap') { BL.agarrar = !BL.agarrar; mostrarSims(); return; }
    if (cmd === 'esp') { espelharFaixa(); return; }
    if (cmd === 'auto') { faixaAutomatica(); return; }
    if (cmd === 'p1' || cmd === 'p2') { guardarUndo(); m.pistas = +cmd[1]; mudou(true); return; }
    if (cmd.startsWith('add:')) { acrescentar(cmd.slice(4)); return; }
    if (cmd === 'dup') { duplicar(); return; }
    if (cmd === 'del') { excluir(); return; }
    if (cmd.startsWith('g')) { girar(+cmd.slice(1)); return; }
}

/* =========================================================
   EDIÇÃO
   ========================================================= */
function guardarUndo() {
    const m = manualAtual();
    BL.undo.push({ blocos: clonarBlocos(m.blocos), faixaFixa: m.faixaFixa ? { ...m.faixaFixa } : null });
    if (BL.undo.length > 60) BL.undo.shift();
}
function desfazer() {
    const m = manualAtual();
    if (!m || !BL.undo.length) return;
    const u = BL.undo.pop();
    m.blocos = u.blocos; m.faixaFixa = u.faixaFixa;
    BL.selecao = new Set([...BL.selecao].filter(i => i < m.blocos.length));
    mudou(true);
}
/* depois de cada mudança: confere as regras e desenha; ao soltar (final), agenda o recálculo das vagas */
function mudou(final) {
    const m = manualAtual();
    m.versao++;
    m.velho = true;
    conferirManual();
    const chave = JSON.stringify([m.prob, m.probFaixa]), painel = chave !== BL.chaveProb;
    BL.chaveProb = chave;
    if (final) { agendarRecalculo(); atualizarAjuste(); } else agendarTela(painel);
}
/* regras dos blocos (com a faixa fixada como reserva) e da faixa: dentro do lote, fora dos obstáculos e dos blocos */
function conferirManual() {
    const s = simAtual(), m = manualAtual();
    if (!s || !m) return;
    const f = m.faixaFixa ? faixaManual(s, m) : null;
    m.prob = MB.conferirBlocos(s.cen0, m.blocos, s.pb, f ? f.fx.res.map(P => ({ P, nome: 'faixa de acúmulo' })) : [], areasDe(s));
    m.probFaixa = [];
    if (!f) return;
    if (!f.fx.res.every(q => GEOM.contido(GEOM.encolherPoli(q, 0.02), s.cen0.lote))) m.probFaixa.push('sai do lote');
    if (s.cen0.obst.some(o => f.fx.res.some(q => GEOM.sobrepoem(q, o)))) m.probFaixa.push('em cima de um obstáculo');
    const nb = m.prob.filter(p => p.some(x => x.endsWith('faixa de acúmulo'))).length;
    if (nb) m.probFaixa.push(`${nb} bloco(s) em cima dela`);
}
const vetorLocal = (s, dx, dy) => { const o = s.cen0.paraLocal([0, 0]), q = s.cen0.paraLocal([dx, dy]); return [q[0] - o[0], q[1] - o[1]]; };
/* teclado: desloca a seleção (ou a faixa, ao longo da frente) dx, dy no MUNDO */
function mover(dx, dy, final) {
    const s = simAtual(), m = manualAtual(), [lx, ly] = vetorLocal(s, dx, dy);
    if (BL.faixaSel) {
        const f = faixaManual(s, m);
        if (!f) return;
        const t = Math.max(0, Math.min(s.cen0.frente.x1 - f.F.L, f.fx.t + lx));
        m.faixaFixa = { x: f.fx.m ? t + f.F.L : t, m: f.fx.m };
    } else {
        if (!BL.selecao.size) return;
        BL.selecao.forEach(i => { m.blocos[i].x += lx; m.blocos[i].y += ly; });
    }
    mudou(final);
}
/* grupo selecionado no plano do 1º bloco: caixa (com o entorno), centro (o pivô do giro) e o meio do lado de cima */
function grupoDe(m, idx) {
    const a = m.blocos[idx[0]].ang * GRAU_AJ;
    const [x0, y0, x1, y1] = GEOM.limites(idx.flatMap(i => MB.comEntorno(m.blocos[i])).map(q => GEOM.girarPt(q, -a)));
    return { a, c: GEOM.girarPt([(x0 + x1) / 2, (y0 + y1) / 2], a), topo: GEOM.girarPt([(x0 + x1) / 2, y1], a), cima: [-Math.sin(a), Math.cos(a)] };
}
function girarBlocos(m, idx, orig, c, graus) {
    const r = graus * GRAU_AJ, cs = Math.cos(r), sn = Math.sin(r);
    idx.forEach((i, k) => {
        const o = orig[k], dx = o.x - c[0], dy = o.y - c[1];
        Object.assign(m.blocos[i], { x: c[0] + dx * cs - dy * sn, y: c[1] + dx * sn + dy * cs, ang: ang360(o.ang + graus) });
    });
}
function girar(graus) {
    const m = manualAtual();
    if (!BL.selecao.size) return;
    guardarUndo();
    const idx = [...BL.selecao];
    girarBlocos(m, idx, idx.map(i => ({ ...m.blocos[i] })), grupoDe(m, idx).c, graus);
    mudou(true);
}
function duplicar() {
    const m = manualAtual();
    if (!BL.selecao.size) return;
    guardarUndo();
    const novos = [];
    [...BL.selecao].forEach(i => { m.blocos.push({ ...m.blocos[i], x: m.blocos[i].x + 8, y: m.blocos[i].y + 8 }); novos.push(m.blocos.length - 1); });
    BL.selecao = new Set(novos);
    mudou(true);
}
function excluir() {
    const m = manualAtual();
    if (!BL.selecao.size) return;
    guardarUndo();
    m.blocos = m.blocos.filter((_, i) => !BL.selecao.has(i));
    BL.selecao.clear();
    mudou(true);
}
function acrescentar(id) {
    const s = simAtual(), m = manualAtual(), t = s.tipos.find(x => x.id === id);
    if (!t) return;
    guardarUndo();
    const r = svg.getBoundingClientRect(), c = s.cen0.paraLocal(mundo(r.width / 2, r.height / 2));
    const ang = m.blocos.length ? m.blocos[m.blocos.length - 1].ang : 0;
    m.blocos.push({ tipo: t.id, x: c[0], y: c[1], w: t.L, h: t.P, e: t.e, ang, uh: t.uh });
    BL.selecao = new Set([m.blocos.length - 1]); BL.faixaSel = false;
    mudou(true);
}
function selecionarTodos() { const m = manualAtual(); BL.selecao = new Set(m.blocos.map((_, i) => i)); BL.faixaSel = false; atualizarAjuste(); }
/* espelhar a faixa no mesmo lugar (o portão passa para a outra ponta); fica fixa */
function espelharFaixa() {
    const s = simAtual(), m = manualAtual(), f = s && m && faixaManual(s, m);
    if (!f) { aviso('Ainda não há faixa de acúmulo neste arranjo (calcule as vagas com a faixa ligada).'); return; }
    guardarUndo();
    const mm = !f.fx.m;
    m.faixaFixa = { x: mm ? f.fx.t + f.F.L : f.fx.t, m: mm };
    BL.faixaSel = true; BL.selecao.clear();
    mudou(true);
}
function faixaAutomatica() { const m = manualAtual(); if (!m.faixaFixa) return; guardarUndo(); m.faixaFixa = null; mudou(true); }

/* =========================================================
   AGARRAR: alvos (o que fica parado) e o que se move, no plano local
   ========================================================= */
const calcadaEstac = s => anelCalcada(s.cen0, s.p);
function alvosBlocos(s, m, moveis) {
    const mov = new Set(moveis), cen = s.cen0, RG = MB.regrasEf(s.pb), L = [], P = [];
    // TUDO agarra em TUDO (2026-11-25, pedido do usuário): corpo, gramado e calçada do bloco no lote, nos recuos, nas vias, nas
    // vagas, na faixa e nos outros blocos (por dentro: 'mesmo'; por fora, encostando: 'oposto')
    const poli = (Q, modo, rotulo, aceita, o = {}) => SNAP.arestas(Q, { modo, rotulo, aceita, prolonga: !!o.prolonga, prio: o.prio || 0 })
        .forEach(l => { l.bb = GEOM.limites([l.a, l.b]); L.push(l); if (o.pontos) P.push({ p: l.a, aceita, rotulo }); });
    poli(cen.lote, 'mesmo', 'limite do lote', null, { pontos: true });
    const A = areasDe(s);
    if (A.E) { poli(A.E, 'mesmo', 'recuo das divisas', null, { pontos: true }); poli(A.E, 'oposto', 'recuo das divisas', null, { prio: 1 }); }
    if (cen.estacionavel) { poli(cen.estacionavel, 'mesmo', 'recuo das vagas', null, { prio: 1 }); poli(cen.estacionavel, 'oposto', 'recuo das vagas', null, { prio: 2 }); }
    const ce = calcadaEstac(s);
    if (ce) poli(ce, 'mesmo', 'calçada do estacionamento', null, { prio: 1 });
    const f = faixaManual(s, m);
    if (f) f.fx.res.forEach(Q => poli(Q, 'oposto', 'faixa de acúmulo', null));
    // vias e vagas do resultado mostrado (no mundo -> plano local)
    const lay = typeof layAtual === 'function' ? layAtual() : null;
    if (lay && resultado && resultado.cen) {
        const w = MOTOR.paraMundo(resultado.cen, lay), loc = Q => Q.map(cen.paraLocal);
        w.vias.forEach(r => { const Q = loc(r.P); poli(Q, 'oposto', 'via', null, { pontos: true }); poli(Q, 'mesmo', 'alinhado com a via', null, { prolonga: true, prio: 1 }); });
        w.vagas.forEach(v => { const Q = loc(v.P); poli(Q, 'oposto', 'vaga', null, { pontos: true, prio: 1 }); poli(Q, 'mesmo', 'alinhado com as vagas', null, { prolonga: true, prio: 2 }); });
    }
    m.blocos.forEach((b, j) => {
        if (mov.has(j)) return;
        const nome = `bloco ${j + 1}`, cp = MB.corpo(b), gr = gramadoDe(s.tipos, b);
        poli(cp, 'mesmo', nome + ' • corpo', null, { prolonga: true, prio: 1, pontos: true });
        if (gr) poli(gr, 'mesmo', nome + ' • gramado', null, { prolonga: true, prio: 1 });
        poli(MB.comEntorno(b), 'mesmo', nome + ' • calçada', null, { prolonga: true, prio: 1, pontos: true });
        poli(MB.comEntorno(b), 'oposto', nome + ' • calçada', null, { prio: 1 });
        // afastamentos das regras, para cada bloco que se move: linhas paralelas ao corpo, à distância mínima
        const ar = SNAP.arestas(cp);                                    // 0 e 2: lados L (frentes); 1 e 3: laterais
        moveis.forEach(i => {
            const Q = m.blocos[i], d = MB.difAng(b.ang, Q.ang), V = MB.vaos(b.e, Q.e, s.pb, RG, MB.FOLGA_VIA);
            const linha = (k, g, txt) => L.push(SNAP.deslocar(ar[k], g, { bb: null, modo: 'oposto', aceita: ['corpo'], dono: i, prolonga: true, prio: 0, rotulo: `${nome} • ${txt} ${fmt(g)} m` }));
            if (d < 0.3) { [0, 2].forEach(k => linha(k, V.frentes, 'frente a frente')); [1, 3].forEach(k => linha(k, V.laterais, 'lado a lado')); }
            else if (Math.abs(d - 90) < 0.3) [0, 1, 2, 3].forEach(k => linha(k, V.af, 'afastamento'));
        });
    });
    return { L, P };
}
function moveisDe(s, m, idx) {
    const movs = [], pts = [];
    idx.forEach(i => {
        const b = m.blocos[i];
        [[MB.corpo(b), 'corpo'], [gramadoDe(s.tipos, b), 'gramado'], [MB.comEntorno(b), 'calcada']].forEach(([Q, tipo]) => {
            if (!Q) return;
            SNAP.arestas(Q, { tipo, dono: i }).forEach(l => movs.push(l));
            if (tipo !== 'gramado') Q.forEach(p => pts.push({ p, tipo, dono: i }));
        });
    });
    return { movs, pts };
}
/* giro: os lados do lote (com o número da cota, L1…) e os outros blocos */
function angulosAlvo(s, m, idx) {
    const mov = new Set(idx), n = s.mundo.length, inv = GEOM.areaDe(s.mundo) < 0;
    const out = s.cen0.lados.map((l, k) => ({ ang: Math.atan2(l.b[1] - l.a[1], l.b[0] - l.a[0]) / GRAU_AJ,
        rotulo: `lado L${(inv ? (((n - 2 - k) % n) + n) % n : k) + 1}${l.frente ? ' (frente)' : ''}` }));
    m.blocos.forEach((b, j) => { if (!mov.has(j)) out.push({ ang: b.ang, rotulo: `bloco ${j + 1}` }); });
    return out;
}
/* faixa: as pontas agarram nas pontas da frente e nas calçadas dos blocos (ao longo da frente) */
function alvosFaixa(s, m) {
    const out = [{ x: 0, rotulo: 'início da frente' }, { x: s.cen0.frente.x1, rotulo: 'fim da frente' }];
    m.blocos.forEach((b, j) => { const [x0, , x1] = GEOM.limites(MB.comEntorno(b)); out.push({ x: x0, rotulo: `bloco ${j + 1} • calçada` }, { x: x1, rotulo: `bloco ${j + 1} • calçada` }); });
    return out;
}

/* =========================================================
   ARRASTES (posição crua a partir do início do arraste + correção do agarrar: sem deriva)
   ========================================================= */
function arrastarBlocos(s, m, D, q, livre) {
    const d = [q[0] - D.ini[0], q[1] - D.ini[1]];
    D.idx.forEach((i, k) => { m.blocos[i].x = D.orig[k].x + d[0]; m.blocos[i].y = D.orig[k].y + d[1]; });
    BL.guias = [];
    if (livre) return;
    D.alvos = D.alvos || alvosBlocos(s, m, D.idx);
    const mv = moveisDe(s, m, D.idx), tol = tolAgarrar(), b = GEOM.limites(mv.pts.map(x => x.p));
    const perto = (bb, mg) => !bb || (bb[0] <= b[2] + mg && bb[2] >= b[0] - mg && bb[1] <= b[3] + mg && bb[3] >= b[1] - mg);
    const Ls = D.alvos.L.filter(l => perto(l.bb, l.prolonga ? 40 : tol * 2)), Ps = D.alvos.P.filter(q => perto([q.p[0], q.p[1], q.p[0], q.p[1]], tol * 2));
    const r = SNAP.mover(mv.movs, mv.pts, Ls, Ps, tol);
    D.idx.forEach(i => { m.blocos[i].x += r.d[0]; m.blocos[i].y += r.d[1]; });
    BL.guias = r.guias;
}
function arrastarGiro(s, m, D, q, livre, de15) {
    const a = Math.atan2(q[1] - D.c[1], q[0] - D.c[0]) / GRAU_AJ, ang0 = D.orig[0].ang;
    let alvo = ang0 + (a - D.a0), txt = '';
    if (de15) { alvo = Math.round(alvo / 15) * 15; txt = '(de 15 em 15°)'; }
    else if (!livre) {
        const R = Math.hypot(q[0] - D.c[0], q[1] - D.c[1]) * V.k, tolG = Math.max(0.5, Math.min(5, 10 / Math.max(R, 1) / GRAU_AJ));
        const r = SNAP.angulo(alvo, D.angs || (D.angs = angulosAlvo(s, m, D.idx)), tolG);
        if (r.alvo) { alvo = r.a; txt = (MB.difAng(alvo, r.alvo.ang) < 1 ? '∥ ' : '⟂ ') + r.alvo.rotulo; }
    }
    girarBlocos(m, D.idx, D.orig, D.c, alvo - ang0);
    BL.giro = { ang: MB.normAng(alvo), txt };
}
function arrastarFaixa(s, m, D, q, livre) {
    const F = D.F, lim = t => Math.max(0, Math.min(s.cen0.frente.x1 - F.L, t));
    let t = lim(D.t0 + q[0] - D.ini[0]);
    BL.guias = [];
    if (!livre) {
        const r = SNAP.reta([t, t + F.L], D.alvosX || (D.alvosX = alvosFaixa(s, m)), tolAgarrar());
        if (r) { t = lim(t + r.d); BL.guias = [{ a: [r.x, -1.5], b: [r.x, F.topo + 8], p: [r.x, F.topo + 8], rotulo: r.rotulo }]; }
    }
    m.faixaFixa = { x: D.m ? t + F.L : t, m: D.m };
}

/* =========================================================
   RECÁLCULO AUTOMÁTICO DAS VAGAS
   ========================================================= */
function pararRecalculo() {
    clearTimeout(BL.timer);
    if (BL.recalc) { BL.recalc.cancelado = true; if (BL.recalc.aoCancelar) BL.recalc.aoCancelar(); BL.recalc = null; }
}
function agendarRecalculo(espera = 400) {
    pararRecalculo();
    BL.timer = setTimeout(recalcular, espera);
}
async function recalcular() {
    const s = simAtual(), m = manualAtual();
    if (!s || !m) return;
    conferirManual();
    if (m.prob.some(p => p && p.length) || m.probFaixa.length || !m.blocos.length) { m.calculando = ''; atualizarAjuste(); return; }
    const versao = m.versao, sinal = { cancelado: false };
    BL.recalc = sinal;
    const esforcos = s.p.esforco === 'rapido' ? ['rapido'] : ['rapido', s.p.esforco];
    // cálculo numa cópia: só entra no ajuste se ninguém mexeu enquanto ele rodava
    const tmp = { blocos: clonarBlocos(m.blocos), e: m.e, faixaFixa: m.faixaFixa ? { ...m.faixaFixa } : null, pistas: m.pistas || null, lazerK: m.lazerK || null };
    const nomeEsf = e => (e === 'rapido' ? 'rápido' : e);
    for (const esf of esforcos) {
        m.calculando = `refazendo as vagas (esforço ${nomeEsf(esf)})…`;
        mostrarSims();
        try {
            await avaliarArranjo(s, tmp, esf, sinal, f => {
                m.calculando = `refazendo as vagas (esforço ${nomeEsf(esf)})… ${Math.round(f * 100)}%`;
                const e = document.querySelector('.aj-calc'); if (e) e.lastChild.textContent = ' ' + m.calculando;
            });
        } catch (err) { console.error(err); m.calculando = ''; aviso('Erro no motor: ' + err.message, true); return; }
        if (sinal.cancelado || m.versao !== versao) return;
        const lay = tmp.res && tmp.res.melhores[0];
        Object.assign(m, { real: tmp.real, res: tmp.res, invalido: tmp.invalido, motivo: tmp.motivo, esforco: tmp.esforco, feitos: tmp.feitos, extras: tmp.extras || null, velho: false });
        if (lay && lay.F) m.F = lay.F;
        if (BL.verManual) { resultado = m.res || null; selChave = null; sel = 0; mostrarResultado(); render(); }
    }
    m.calculando = '';
    if (BL.recalc === sinal) BL.recalc = null;
    mostrarSims();
}

/* =========================================================
   MOUSE
   ========================================================= */
function blocoEm(q) {
    const m = manualAtual();
    if (!m) return -1;
    for (let i = m.blocos.length - 1; i >= 0; i--) if (GEOM.dentro(q, MB.comEntorno(m.blocos[i]))) return i;
    return -1;
}
function pinoDe(s, m) {
    const idx = [...BL.selecao].filter(i => m.blocos[i]);
    if (!idx.length) return null;
    const g = grupoDe(m, idx), d = PINO_PX / V.k;
    return { idx, ...g, ponta: [g.topo[0] + g.cima[0] * d, g.topo[1] + g.cima[1] * d] };
}
const noPino = (s, m, w) => { const pn = pinoDe(s, m); return pn && pertoPx(w, s.cen0.paraMundo(pn.ponta), 13) ? pn : null; };
svg.addEventListener('mousedown', e => {
    if (modo !== 'blocos' || e.button !== 0) return;
    const s = simAtual(), m = manualAtual();
    if (!s || !m) return;
    const w = eventoMundo(e), q = s.cen0.paraLocal(w), pn = noPino(s, m, w);
    if (pn) {                                           // pino: gira a seleção em volta do centro do grupo
        BL.drag = { tipo: 'girar', ini: q, idx: pn.idx, c: pn.c, a0: Math.atan2(q[1] - pn.c[1], q[0] - pn.c[0]) / GRAU_AJ, orig: pn.idx.map(i => ({ ...m.blocos[i] })) };
        svg.style.cursor = 'grabbing';
        return;
    }
    const i = blocoEm(q);
    if (i >= 0) {
        if (e.shiftKey) { if (BL.selecao.has(i)) BL.selecao.delete(i); else BL.selecao.add(i); }
        else if (!BL.selecao.has(i)) BL.selecao = new Set([i]);
        BL.faixaSel = false;
        if (BL.selecao.has(i)) { const idx = [...BL.selecao]; BL.drag = { tipo: 'mover', ini: q, idx, orig: idx.map(k => ({ ...m.blocos[k] })) }; }
        atualizarAjuste();
        return;
    }
    const f = faixaManual(s, m);
    if (naFaixa(f, q)) {                                // faixa de acúmulo: anda ao longo da frente
        BL.selecao.clear(); BL.faixaSel = true;
        BL.drag = { tipo: 'faixa', ini: q, t0: f.fx.t, m: f.fx.m, F: f.F };
        atualizarAjuste();
        return;
    }
    // vazio: desloca a vista (o app.js cuida); clique sem arrastar limpa a seleção
    arrasto = { tipo: 'pan', sx: e.clientX, sy: e.clientY, tx: V.tx, ty: V.ty };
    BL.panIni = e.shiftKey ? null : [e.clientX, e.clientY];
});
window.addEventListener('mousemove', e => {
    if (modo !== 'blocos') return;
    const s = simAtual(), m = manualAtual();
    if (!s || !m) return;
    const D = BL.drag;
    if (!D) {                                           // só passando: o cursor diz o que dá para fazer
        if (arrasto || (e.target !== svg && !svg.contains(e.target))) return;
        const w = eventoMundo(e), q = s.cen0.paraLocal(w);
        const c = noPino(s, m, w) ? 'grab' : blocoEm(q) >= 0 || naFaixa(faixaManual(s, m), q) ? 'move' : '';
        if (svg.style.cursor !== c) svg.style.cursor = c;
        return;
    }
    const q = s.cen0.paraLocal(eventoMundo(e));
    if (!D.moveu) {
        if (Math.hypot(q[0] - D.ini[0], q[1] - D.ini[1]) * V.k < 3) return;
        D.moveu = true; guardarUndo();
    }
    const livre = e.altKey || !BL.agarrar;
    if (D.tipo === 'mover') arrastarBlocos(s, m, D, q, livre);
    else if (D.tipo === 'girar') arrastarGiro(s, m, D, q, livre, e.shiftKey);
    else arrastarFaixa(s, m, D, q, livre);
    mudou(false);
});
window.addEventListener('mouseup', e => {
    if (modo === 'blocos' && BL.panIni && Math.hypot(e.clientX - BL.panIni[0], e.clientY - BL.panIni[1]) < 3) { BL.selecao.clear(); BL.faixaSel = false; atualizarAjuste(); }
    BL.panIni = null;
    const D = BL.drag;
    if (!D) return;
    BL.drag = null; BL.guias = []; BL.giro = null;
    if (D.tipo === 'girar') svg.style.cursor = 'grab';
    if (D.moveu) mudou(true); else atualizarAjuste();
});

/* =========================================================
   TECLADO
   ========================================================= */
window.addEventListener('keydown', e => {
    if (modo !== 'blocos' || aba !== 'blocos' || ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
    const m = manualAtual();
    if (!m) return;
    const passo = e.shiftKey ? 1 : 0.1, k = e.key.toLowerCase();
    const setas = { arrowleft: [-passo, 0], arrowright: [passo, 0], arrowup: [0, passo], arrowdown: [0, -passo] };
    if (setas[k]) {
        e.preventDefault();
        if (!BL.selecao.size && !BL.faixaSel) return;
        if (!e.repeat) guardarUndo();
        mover(...setas[k], false); agendarRecalculo(700);
        return;
    }
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); desfazer(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === 'q') girar(e.shiftKey ? 5 : 1);
    else if (k === 'e') girar(e.shiftKey ? -5 : -1);
    else if (k === 'r') girar(90);
    else if (k === 'd') duplicar();
    else if (k === 'm') espelharFaixa();
    else if (k === 's') { BL.agarrar = !BL.agarrar; mostrarSims(); }
    else if (k === 'delete' || k === 'backspace') { e.preventDefault(); excluir(); }
    else if (k === 'a') selecionarTodos();
});
mostrarSims();
