/* GERADOR DE VAGAS — aba 2: BLOCOS × VAGAS (tela). PROTÓTIPO DE TESTES (depois vai para o UP! Urban Planning).
   Não muda nada da aba 1 (app.js): usa o mesmo terreno, os mesmos parâmetros de vaga/vias/faixa e o mesmo painel de
   andamento; só ENVOLVE render, terrenoMudou, frenteMudou e camadasMundo para acrescentar os blocos.
   Simulação (por frente): fase A (Workers) implanta e estima todos os programas de todos os níveis; fase B leva os
   melhores arranjos dos níveis perto do limite (ou de todos) ao motor de vagas, esforço rápido; fase C refaz o vencedor
   (e o nível de cima, se ficou perto) com o esforço escolhido em VIAS. Vencedor: o MAIOR número de apartamentos com as
   vagas exigidas atendidas (no empate, mais vagas). */
'use strict';
const MB = MOTOR_BLOCOS;
let aba = 'vagas', guardaVagas = null;
const BL = { sims: new Map(), sel: null, rodando: false, fixos: [] };   // sims: frente -> simulação; fixos: apoio / lazer da planta (UP!)

/* =========================================================
   PARÂMETROS DOS BLOCOS (data-b e a tabela dos tipos; guardados à parte da aba 1)
   ========================================================= */
const CHAVE_BL = 'gerador-blocos-1';
function montarTipos() {
    $('tipos-bloco').innerHTML = MB.TIPOS_REFERENCIA.map(t => `<tr title="${escHtml(t.obs || '')}">
        <td><input type="checkbox" data-t="${t.id}:usar" checked></td><td title="${escHtml(t.nome)}"><b>${escHtml(t.nome.replace(/^BLOCO_/, ''))}</b></td>
        <td><input data-t="${t.id}:L" value="${fmt(t.L, 3)}"></td><td><input data-t="${t.id}:P" value="${fmt(t.P, 2)}"></td>
        <td><input data-t="${t.id}:uh" value="${t.uh}"></td><td><input data-t="${t.id}:e" value="${fmt(t.e, 2)}"></td></tr>`).join('');
}
function parametrosBlocos() {
    const pb = {};
    document.querySelectorAll('[data-b]').forEach(el => { pb[el.dataset.b] = el.tagName === 'SELECT' ? el.value : numCampo(el); });
    const p = parametros();
    pb.afastDivisa = (typeof REGRAS !== 'undefined' && REGRAS.IMPLANTACAO && REGRAS.IMPLANTACAO.afastamentoDivisaMin) || 1.5;
    pb.vagaC = p.vagaC; pb.via90 = p.via90; pb.viaCirc = p.viaCirc;
    pb.regras = typeof REGRAS_PROJETO !== 'undefined' ? REGRAS_PROJETO : null;
    pb.maxOutros = Math.max(0, Math.round(pb.maxOutros ?? 2));
    // vagas exigidas: as regras da cidade (REGRAS.VAGAS, a mesma conta da aba Projeto: nucleo/vagas.js)
    if (REGRA_VAGAS) pb.regraVagas = REGRA_VAGAS;
    // lazer aberto (m²) em até 3 partes e o apoio / lazer construído (BL.fixos: os blocos de lazer e apoio da planta, do UP!)
    pb.extras = { lazer: Math.max(0, pb.lazerArea || 0), partesMax: Math.max(1, Math.min(3, Math.round(pb.lazerPartes || 3))), fixos: BL.fixos || [] };
    const tipos = MB.TIPOS_REFERENCIA.map(t => {
        const v = k => { const el = document.querySelector(`[data-t="${t.id}:${k}"]`); return el.type === 'checkbox' ? el.checked : numCampo(el); };
        return { ...t, usar: v('usar'), L: v('L') > 0 ? v('L') : t.L, P: v('P') > 0 ? v('P') : t.P, uh: v('uh') > 0 ? Math.round(v('uh')) : t.uh, e: v('e') >= 0 ? v('e') : t.e };
    }).filter(t => t.usar);
    return { pb, tipos };
}
/* assinatura dos tipos de referência: quando os dados do bloco mudam (ex.: o entorno do MEIO, 2,50 -> 3,00), os valores
   dos tipos guardados no navegador deixam de valer e a tabela volta aos dados novos */
const ASSIN_TIPOS = JSON.stringify(MB.TIPOS_REFERENCIA.map(t => [t.id, t.L, t.P, t.uh, t.e]));
function salvarBlocos() {
    const campos = {};
    document.querySelectorAll('[data-b],[data-t]').forEach(el => { campos[el.dataset.b || el.dataset.t] = el.type === 'checkbox' ? el.checked : el.value; });
    ARMAZEM.setItem(CHAVE_BL, JSON.stringify({ campos, aba, tipos: ASSIN_TIPOS }));
}
function abrirBlocos() {
    try {
        const d = JSON.parse(ARMAZEM.getItem(CHAVE_BL));
        if (!d) return null;
        document.querySelectorAll('[data-b],[data-t]').forEach(el => {
            const k = el.dataset.b || el.dataset.t;
            if (!(k in d.campos) || (el.dataset.t && d.tipos !== ASSIN_TIPOS)) return;
            if (el.type === 'checkbox') el.checked = d.campos[k]; else el.value = d.campos[k];
        });
        return d.aba;
    } catch (e) { return null; }
}

/* =========================================================
   SUBMENU (abas). A aba 1 guarda o resultado dela; a aba 2 mostra o da simulação selecionada
   ========================================================= */
function mudarAba(a) {
    if (a === aba || sinalAtual || BL.rodando) return;
    if (aba === 'vagas') guardaVagas = { resultado, sel, selChave };
    aba = a;
    document.querySelectorAll('[data-so]').forEach(el => { el.hidden = el.dataset.so !== aba; });
    document.querySelectorAll('#submenu [data-aba]').forEach(b => b.classList.toggle('ativo', b.dataset.aba === aba));
    $('marca-sub').textContent = aba === 'vagas' ? 'opção 1: vagas sem blocos, com a faixa de acúmulo' : 'opção 2: blocos × vagas — quantos apartamentos cabem com as vagas exigidas';
    $('avisos').innerHTML = '';
    if (aba === 'vagas') { const g = guardaVagas || { resultado: null, sel: 0, selChave: null }; resultado = g.resultado; sel = g.sel; selChave = g.selChave; }
    else { selChave = null; resultado = resultadoSelecionado(); }
    salvarBlocos(); mostrarResultado(); mostrarCenarios(); mostrarSims(); render();
}
document.querySelectorAll('#submenu [data-aba]').forEach(b => b.onclick = () => mudarAba(b.dataset.aba));

/* =========================================================
   ENVOLTÓRIOS das funções da aba 1
   ========================================================= */
const simAtual = () => BL.sims.get(frenteEfetiva()) || null;
const renderVagas = render;
render = function () {
    renderVagas();
    if (aba === 'blocos') svg.insertAdjacentHTML('beforeend', blocosSvg());
};
const terrenoMudouVagas = terrenoMudou;
terrenoMudou = function () { BL.sims.clear(); BL.sel = null; terrenoMudouVagas(); mostrarSims(); };
const frenteMudouVagas = frenteMudou;
frenteMudou = function () {
    if (aba !== 'blocos') return frenteMudouVagas();
    BL.sel = null; selChave = null;
    resultado = resultadoSelecionado();
    $('avisos').innerHTML = '';
    if (!simAtual() && BL.sims.size) aviso(`Frente trocada para o lado ${frenteEfetiva() + 1}: clique em SIMULAR para esta frente (as simulações das outras frentes estão guardadas).`);
    mostrarResultado(); mostrarSims(); salvarLocal(); render();
};
const camadasVagas = camadasMundo;
camadasMundo = function () {
    const out = camadasVagas();
    if (aba !== 'blocos') return out;
    const s = simAtual(), a = arranjoSelecionado();
    if (!s || !a) return out;
    a.blocos.forEach(b => {
        out.push({ camada: 'BLOCOS_ENTORNO', P: MB.comEntorno(b).map(s.cen0.paraMundo) });
        MB.formasDoBloco(b, s.tipos).forEach(f => out.push({ camada: 'BLOCOS', P: f.map(s.cen0.paraMundo) }));
    });
    const camadaExtra = { lazer: 'LAZER', motos: 'MOTOS_BICICLETAS' };
    ((a.extras && a.extras.itens) || []).forEach(it => out.push({ camada: camadaExtra[it.tipo] || 'APOIO', P: GEOM.caixa(it.r).map(s.cen0.paraMundo) }));
    return out;
};

/* =========================================================
   SELEÇÃO: nível k, programa i, arranjo j (sem seleção: o vencedor)
   ========================================================= */
const melhorArranjo = pr => pr.arranjos.reduce((m, a, j) => (valorArr(a) > valorArr(pr.arranjos[m]) ? j : m), 0);
const valorArr = a => (a.real != null && !a.invalido ? 10000 + a.real : a.real != null ? -1 : a.est);   // o real vale mais que a estimativa
function selecaoAtual() {
    const s = simAtual();
    if (!s) return null;
    if (BL.sel && s.niveis.some(n => n.k === BL.sel.k)) return BL.sel;
    return s.vencedor || null;
}
function arranjoSelecionado() {
    const s = simAtual(), q = selecaoAtual();
    if (!s || !q) return null;
    const n = s.niveis.find(x => x.k === q.k), pr = n && n.progs[q.i];
    return pr ? pr.arranjos[q.j ?? melhorArranjo(pr)] || null : null;
}
const resultadoSelecionado = () => { const a = arranjoSelecionado(); return a && a.res ? a.res : null; };
function selecionarSim(k, i, j = null) {
    if (BL.rodando) return;
    BL.sel = { k, i, j }; selChave = null; sel = 0;
    const aEst = arranjoSelecionado();
    if (aEst && aEst.lazerEstimado) { calcularArranjo(aEst.esforco || 'rapido'); return; }   // lazer só estimado: calcula com ele no lugar
    resultado = resultadoSelecionado();
    // sem vagas no desenho: diz por quê
    $('avisos').innerHTML = '';
    const a = arranjoSelecionado();
    if (a && !a.res) aviso(a.real != null ? `Só os blocos: este arranjo foi levado ao motor e ficou inválido — ${a.motivo || 'sem resultado'}.`
        : 'Só os blocos: este arranjo ainda não foi levado ao motor de vagas (o número ≈ é a estimativa). Clique em "⚙ Calcular vagas" abaixo do quadro.');
    else if (a && a.invalido) aviso(`Arranjo inválido: ${a.motivo || ''}`, true);
    mostrarResultado(); mostrarSims(); render();
}

/* =========================================================
   DESENHO DOS BLOCOS
   ========================================================= */
/* área edificável dos blocos (recuo das divisas) da simulação: feita uma vez */
const areasDe = s => s.A || (s.A = MB.areas(s.cen0, s.pb));
/* largura da calçada no entorno do bloco (o resto do entorno é gramado, encostado no corpo: regra entorno-ordem) */
const calcadaDoBloco = (tipos, b) => { const t = tipos.find(x => x.id === b.tipo); return Math.min(b.e, t && t.calcada != null ? t.calcada : 1.5); };
const gramadoDe = (tipos, b) => { const c = calcadaDoBloco(tipos, b); return b.e - c > 0.05 ? MB.comEntorno({ ...b, e: b.e - c }) : null; };
function blocosSvg() {
    const s = simAtual();
    let out = '';
    let cen = s && s.cen0, A = s && areasDe(s);
    if (!s) {                                               // sem simulação: só o recuo dos blocos, pelos campos da tela
        if (S.terreno.length < 3) return '';
        cen = MOTOR.cenario(S.terreno, frenteEfetiva(), parametros(), S.obst);
        A = MB.areas(cen, parametrosBlocos().pb);
    }
    const W = P => pts2(P.map(cen.paraMundo));
    if (A.E) out += `<polygon points="${W(A.E)}" class="edif-blocos" stroke-width="1.2"/>`;
    const a = arranjoSelecionado();
    if (!a) return out;
    a.blocos.forEach((b, i) => {
        const gr = gramadoDe(s.tipos, b);
        out += `<polygon points="${W(MB.comEntorno(b))}" class="bloco-calc" stroke-width="1"/>`;
        if (gr) out += `<polygon points="${W(gr)}" class="bloco-ent" stroke-width=".8"/>`;
        MB.formasDoBloco(b, s.tipos).forEach(f => { out += `<polygon points="${W(f)}" class="bloco" stroke-width="1.3"/>`; });
        const c = tela(cen.paraMundo([b.x, b.y]));
        if (V.k > 2.2) out += `<text x="${r1(c[0])}" y="${r1(c[1] - 5)}" class="bloco-t">BLOCO ${String(i + 1).padStart(2, '0')}</text>`
            + `<text x="${r1(c[0])}" y="${r1(c[1] + 9)}" class="bloco-t2">${escHtml(b.tipo)} • ${b.uh} AP</text>`;
    });
    return out + extrasSvg(cen, a.extras);
}

/* lazer, apoio, motos e bicicletas do arranjo (a.extras.itens, retângulos no plano local): lazer em verde, apoio em cinza, motos e
   bicicletas em azul, com o nome */
function extrasSvg(cen, ex) {
    if (!ex || !ex.itens || !ex.itens.length) return '';
    return ex.itens.map(it => {
        const P = GEOM.caixa(it.r).map(cen.paraMundo), c = tela(cen.paraMundo([(it.r[0] + it.r[2]) / 2, (it.r[1] + it.r[3]) / 2]));
        const area = (it.r[2] - it.r[0]) * (it.r[3] - it.r[1]);
        return `<polygon points="${pts2(P)}" class="${it.tipo === 'lazer' ? 'extra-lazer' : it.tipo === 'motos' ? 'extra-motos' : 'extra-apoio'}" stroke-width="1.2"/>`
            + (V.k > 2 ? `<text x="${r1(c[0])}" y="${r1(c[1])}" class="extra-t">${escHtml(it.nome)}${it.tipo === 'lazer' ? ` • ${fmt(area, 0)} m²` : ''}</text>` : '');
    }).join('');
}
const nomeCenarioLazer = k => (k ? `${k} parte${k > 1 ? 's' : ''}` : 'só o apoio');

/* =========================================================
   SIMULAÇÃO
   ========================================================= */
/* VAGAS EXIGIDAS para uh apartamentos: moradores + visitantes (automóvel; é o que o arranjo tem que oferecer), PcD, idoso, motos
   e bicicletas, pelas regras da cidade (nucleo/vagas.js, REGRAS.VAGAS: as mesmas da aba Projeto). Simulação antiga (sem
   pb.regraVagas): as vagas por apartamento dela */
const REGRA_VAGAS = typeof vagasExigidas === 'function' && typeof REGRAS !== 'undefined' && REGRAS.VAGAS
    ? Object.fromEntries(Object.entries(REGRAS.VAGAS).filter(([k, v]) => typeof v === 'number' || k === 'motoBike')) : null;
function exigidasDe(uh, pb) {
    if (pb.regraVagas && typeof vagasExigidas === 'function') return vagasExigidas(uh, pb.regraVagas);
    const auto = Math.ceil(uh * (pb.vagasPorUH ?? 1) - 1e-9);
    return { uhs: uh, moradores: auto, visitantes: 0, auto, pcd: null, idoso: null, motosBikes: null, motos: null, bikes: null };
}
const requeridas = (uh, pb) => exigidasDe(uh, pb).auto;
/* as exigidas por extenso: "320 moradores + 16 visitantes • PcD 11 • idoso 1 • 23 motos e 9 bicicletas" (PcD e idoso: sobre as
   exigidas; no arranjo, sobre as oferecidas) */
function textoExigidas(vx, pb) {
    if (vx.pcd == null) return `${vx.auto} vagas`;
    return `${vx.moradores} moradores${vx.visitantes ? ` + ${vx.visitantes} visitantes` : ''} • PcD ${vx.pcd} • idoso ${vx.idoso}`
        + (vx.motosBikes ? ` • ${vx.motos} motos e ${vx.bikes} bicicletas${pb && pb.motos === 'nao' ? ' (fora do desenho)' : ''}` : '');
}
/* MOTOS E BICICLETAS NO DESENHO (campo "Motos e bicicletas": no desenho): as exigidas para uh AP em grupos de até 2 fileiras de 12
   vagas de 1,20 × 2,40 (REGRAS.VAGAS.motoBike; as fileiras de costas, acesso pelos lados compridos), postos depois das vagas como
   o apoio, onde tirarem menos */
function itensMotosBikes(uh, pb) {
    const d = pb.regraVagas && pb.regraVagas.motoBike;
    if (pb.motos === 'nao' || !d) return [];
    const vx = exigidasDe(uh, pb), out = [];
    [['MOTOS', vx.motos], ['BICICLETAS', vx.bikes]].forEach(([nome, n]) => {
        const grupos = n > 0 ? Math.ceil(n / 24) : 0;
        for (let g = 0, resto = n; g < grupos; g++) {
            const k = Math.ceil(resto / (grupos - g)), filas = k > 10 ? 2 : 1;
            out.push({ nome: `${nome}${grupos > 1 ? ' ' + (g + 1) : ''} (${k})`, n: k, w: Math.ceil(k / filas) * d.largura, h: filas * d.comprimento });
            resto -= k;
        }
    });
    return out;
}
/* a regra na tela (aba 2): de onde vêm as vagas exigidas */
function mostrarRegraVagas() {
    const el = $('vagas-regra'), R = REGRA_VAGAS, pc = v => fmt(v * 100, 0) + '%';
    if (!el) return;
    el.innerHTML = R ? `<b>VAGAS EXIGIDAS</b> (regras da cidade, as mesmas da aba Projeto do UP!): ${fmt(R.moradorPorUH)} por AP (moradores)`
        + `${R.visitantesPorVaga ? ` + visitantes, ${pc(R.visitantesPorVaga)} delas acima de ${R.visitantesAcimaDeUHs} AP` : ''}`
        + ` • PcD ${pc(R.pcdMorador)} (moradores) e ${pc(R.pcdVisitante)} (visitantes) • idoso ${pc(R.idosoVisitante)} (visitantes)`
        + `${R.motosBikesPorVaga ? ` • motos e bicicletas: ${pc(R.motosBikesPorVaga)} acima de ${R.motosBikesAcimaDeVagas} vagas (${pc(R.motosProporcao)} motos)` : ''}.`
        + ' PcD e idoso: sobre as vagas oferecidas de cada arranjo.'
        : 'Sem as regras de vagas da cidade: 1 vaga por apartamento.';
}
function proc(f, etapa, detalhe = '', melhor = '') {
    $('proc-barra').style.width = (Math.max(0.02, Math.min(1, f)) * 100).toFixed(1) + '%';
    $('proc-etapa').textContent = etapa;
    $('proc-detalhe').textContent = detalhe;
    $('proc-melhor').textContent = melhor;
}
function ligar(ligado) {
    BL.rodando = ligado;
    $('processando').hidden = !ligado;
    $('simular').disabled = ligado;
    $('simular').textContent = ligado ? '⏳ SIMULANDO…' : '🏢 SIMULAR BLOCOS × VAGAS';
    document.querySelectorAll('#submenu button').forEach(b => { b.disabled = ligado; });
}
const textoMelhor = s => {
    const v = s.vencedor && s.niveis.find(n => n.k === s.vencedor.k);
    return v ? `Melhor até agora: ${v.uh} AP — ${v.progs[s.vencedor.i].nome} — ${v.progs[s.vencedor.i].arranjos[s.vencedor.j].real} vagas` : '';
};
/* vencedor: maior nível com vagas reais (válidas) >= exigidas; no empate de nível, mais vagas */
function escolherVencedor(s) {
    let best = null;
    s.niveis.forEach(n => n.progs.forEach((pr, i) => pr.arranjos.forEach((a, j) => {
        if (a.real == null || a.invalido || a.real < n.exig) return;
        if (!best || n.k > best.k || (n.k === best.k && a.real > best.n)) best = { k: n.k, i, j, n: a.real };
    })));
    s.vencedor = best;
}
/* motor de vagas num arranjo (esforço dado); guarda o melhor resultado do arranjo. a.faixaFixa (ajuste manual): a faixa
   de acúmulo fica onde o usuário a pôs. LAZER E APOIO (s.pb.extras, do UP!): depois das vagas, cada cenário do lazer (1, 2 ou 3
   partes; a.lazerK: o escolhido pelo usuário) é posto onde tira menos vagas (MB.posicionarExtras); fica o de menos partes, salvo
   se outro poupar ao menos 1 vaga. Se ele tira vagas, o motor refaz as vagas com os itens como obstáculos (a.extras) */
const NIVEL_ESF = { rapido: 0, completo: 1, maximo: 2 };
const temExtras = ex => !!(ex && (ex.lazer > 0 || (ex.fixos || []).length || (ex.motos || []).length));
/* estimarLazer (fase rápida da simulação): o lazer que tira vagas não refaz o motor; vagas = as do motor menos o custo (a.lazerEstimado).
   A simulação confirma o vencedor depois (confirmarVencedor) e o clique num arranjo estimado o calcula */
async function avaliarArranjo(s, a, esforco, sinal, aoProgresso, { estimarLazer = false, executor = null } = {}) {
    const p = { ...s.p, esforco };
    // PcD e idoso pela regra da cidade sobre as vagas oferecidas (os visitantes = os exigidos para os AP do arranjo; o resto,
    // moradores): o motor (motor.js) acha o alvo pelo total de vagas dele. Motos e bicicletas: itens a pôr, como o apoio
    const uh = a.blocos.reduce((t, b) => t + (b.uh || 0), 0), R = s.pb.regraVagas;
    if (R) p.regraEsp = { vis: exigidasDe(uh, s.pb).visitantes, pcdMor: R.pcdMorador, pcdVis: R.pcdVisitante, idosoVis: R.idosoVisitante };
    const extrasA = { ...(s.pb.extras || {}), motos: itensMotosBikes(uh, s.pb) };
    if (a.faixaFixa) p.faixaFixa = a.faixaFixa;
    if (a.pistas) p.pistasLista = [a.pistas];                        // ajuste manual: 1 ou 2 pistas escolhidas
    // regra frente-frente: o motor de vagas recebe as linhas onde a via tem que passar (vias obrigatórias) e o giro dos
    // blocos entre as orientações testadas; depois (frente-frente-via) só fica a alternativa com a via entre as frentes
    const RG = MB.regrasEf(s.pb), pares = RG.ff || RG.ffConferir ? MB.frentesAFrente(a.blocos) : [];
    if (RG.ff && pares.length) {
        p.viasObrigatorias = pares.map(pr => ({ pts: pr.pts, cobertura: RG.cobertura }));
        p.thetasExtra = [...new Set(a.blocos.map(b => Math.round(MB.normAng(b.ang) * 100) / 100))];
    }
    const obst = [...s.obstFixos, ...MB.obstaculosMundo(s.cen0, a.blocos)];
    const rodar = async extras => {
        const cen = MOTOR.cenario(s.mundo, s.iFrente, p, [...obst, ...extras]);
        const r = await MOTOR.gerar(cen, p, aoProgresso, { sinal, executor });
        Object.assign(r, { cen, p, frente: s.frente, tempo: r.stats ? r.stats.tempo : 0 });
        if (r.melhores.length && RG.ffConferir && pares.length) {
            const ptsW = pares.map(pr => pr.pts.map(s.cen0.paraMundo));
            const passa = m => {
                const vias = MOTOR.paraMundo(cen, m).vias.map(v => v.P);
                return ptsW.every(pts => pts.filter(q => vias.some(P => GEOM.dentro(q, P))).length >= RG.cobertura * pts.length - 1e-9);
            };
            r.antesFF = r.melhores.length;
            r.melhores = r.melhores.filter(passa);
        }
        return r;
    };
    const feito = () => { a.feitos = [...new Set([...(a.feitos || []), esforco])]; };
    const falhou = motivo => { if (a.real == null) { a.real = 0; a.invalido = true; } a.motivo = motivo; feito(); };
    let r = await rodar([]);
    if (sinal.cancelado && !r.melhores.length) return;
    if (!r.melhores.length) return falhou(r.antesFF ? `Nenhuma das ${r.antesFF} alternativas do motor passa uma via entre as frentes dos blocos (regra frente-frente-via).`
        : 'o motor de vagas não achou arranjo: ' + (r.erro || 'sem resultado') + (r.aviso ? ' ' + r.aviso : ''));
    let ex = null;
    if (temExtras(extrasA)) {
        const lay = r.melhores[0], bloq = [...r.cen.obst, ...(lay.c.fx ? lay.c.fx.res : [])];
        const baseExtras = MB.prepararGradesExtras(r.cen, lay, bloq);
        const cens = MB.cenariosExtras(extrasA).map(c => ({ k: c.k, ...MB.posicionarExtras(r.cen, lay, bloq, c.itens, p, baseExtras) }));
        const ok = cens.filter(c => c.coube);
        const esc = (a.lazerK && ok.find(c => c.k === a.lazerK)) || ok.reduce((m, c) => (!m || c.custo < m.custo - 0.5 ? c : m), null);
        ex = { itens: esc ? esc.itens : [], k: esc ? esc.k : null, custo: esc ? esc.custo : 0, cenarios: cens.map(c => ({ k: c.k, custo: c.custo, coube: c.coube })) };
        if (!esc) return falhou('o lazer, o apoio ou as motos e bicicletas não couberam no terreno com estes blocos e a faixa de acúmulo, em nenhum dos cenários (1 a 3 partes)');
        if (esc.custo > 0 && estimarLazer) ex.estimado = Math.ceil(esc.custo);
        else if (esc.custo > 0) {                                    // tira vagas: o motor refaz as vagas em volta deles
            const r2 = await rodar(esc.itens.map(i => GEOM.caixa(i.r).map(s.cen0.paraMundo)));
            if (sinal.cancelado && !r2.melhores.length) return;
            if (!r2.melhores.length) return falhou('com o lazer / apoio no lugar, o motor de vagas não achou arranjo');
            r = r2;
        }
    }
    const n = Math.max(0, r.melhores[0].n - ((ex && ex.estimado) || 0)), semFaixa = !!(p.faixa && !r.melhores[0].pistas);
    if (a.real == null || a.invalido || a.lazerEstimado || n > a.real || (n === a.real && (NIVEL_ESF[esforco] || 0) > (NIVEL_ESF[a.esforco] || 0))) {
        a.real = n; a.res = r; a.esforco = esforco; a.invalido = semFaixa; a.extras = ex; a.lazerEstimado = !!(ex && ex.estimado);
        a.motivo = !semFaixa ? '' : a.faixaFixa ? 'a faixa de acúmulo não cabe onde foi posta (bloco em cima, obstáculo ou fora do lote): arraste-a ou volte à automática'
            : 'a faixa de acúmulo não coube junto à frente com estes blocos (o motor só achou vagas sem ela)';
    }
    feito();
}
/* arranjos de um programa que vão ao motor: os 3 de maior estimativa e o 4º se estiver a 1% do 1º (a estimativa não
   confere a ligação com o acesso: no terreno em L, o 2º da estimativa deu 78 vagas e o 1º, 68) */
/* SIMULAÇÃO DESATUALIZADA: a guardada foi feita com outros dados (campos dos blocos, tipos, lazer, apoio da planta, regra das
   vagas; ex.: simulada antes do lazer entrar no estudo). Fica no quadro com o aviso para SIMULAR de novo. Os números vão
   arredondados (o estado guardado tem 5 casas) */
function chaveSim(pb, tipos) {
    const n = v => (typeof v === 'number' ? (Number.isFinite(v) ? Math.round(v * 1e4) / 1e4 : null) : v);
    const ex = pb.extras || {};
    return JSON.stringify([Object.keys(pb).filter(k => !['regras', 'alcance', 'extras', 'regraVagas', 'vagasPorUH'].includes(k) && pb[k] !== undefined).sort().map(k => [k, n(pb[k])]),
        n(ex.lazer || 0), ex.lazer > 0 ? n(ex.partesMax) : 0, (ex.fixos || []).map(f => [f.nome, f.qtd, n(f.w), n(f.h)]),
        pb.regraVagas ? Object.keys(pb.regraVagas).sort().map(k => [k, n(pb.regraVagas[k])]) : ['porUH', n(pb.vagasPorUH ?? 1)],
        (tipos || []).map(t => [String(t.id), n(t.L), n(t.P), t.uh, n(t.e)]).sort()]);
}
function simDesatualizada(s) {
    if (!s || !s.pb || BL.rodando) return '';
    const { pb, tipos } = parametrosBlocos();
    if (chaveSim(s.pb, s.tipos) === chaveSim(pb, tipos)) return '';
    const lz = x => (x.extras && x.extras.lazer) || 0;
    if (lz(pb) !== lz(s.pb)) return `simulada ${lz(s.pb) ? `com ${fmt(lz(s.pb))} m² de lazer` : 'sem o lazer'}; o projeto pede ${lz(pb) ? fmt(lz(pb)) + ' m² de lazer aberto' : 'nenhum lazer aberto'}`;
    if (!s.pb.regraVagas !== !pb.regraVagas) return 'simulada com a regra antiga das vagas exigidas (1 vaga por AP)';
    return 'os dados dos blocos, do lazer, do apoio ou das vagas mudaram depois dela';
}
const paraOMotor = pr => pr.arranjos.filter((a, j) => j < 3 || (j < 4 && a.est >= pr.arranjos[0].est * 0.99));

async function simular() {
    $('avisos').innerHTML = '';
    const p = parametros(), erro = validar(p);
    if (erro) return aviso(erro, true);
    const { pb, tipos } = parametrosBlocos();
    if (!tipos.length) return aviso('Marque ao menos um tipo de bloco.', true);
    if (S.frente < 0) aviso('Frente não marcada: usei o maior lado (ferramenta "Marcar frente").');
    const iFrente = frenteEfetiva(), mundo = S.terreno.map(q => q.slice()), obstFixos = S.obst.map(o => o.map(q => q.slice()));
    const cen0 = MOTOR.cenario(mundo, iFrente, p, obstFixos);
    if (!MB.areas(cen0, pb).E) return aviso('Os recuos dos blocos não deixam área edificável.', true);
    const passo = MB.passoUH(tipos);
    const s = { frente: iFrente, mundo, iFrente, obstFixos, cen0, p, pb, tipos, passo, niveis: [], vencedor: null, t0: performance.now(), avaliacoes: 0 };
    BL.sims.set(iFrente, s); BL.sel = null; resultado = null;
    const sinal = { cancelado: false };
    sinalAtual = sinal;
    ligar(true);
    const relogio = setInterval(() => { $('proc-tempo').textContent = mmss((performance.now() - s.t0) / 1000); }, 250);
    mostrarResultado(); mostrarSims(); render();
    let exVagas = null;
    try {
        // ---- FASE A: implantação + estimativa, níveis em lotes de 8, até nenhum programa caber ----
        const ex = criarExecutorBlocos(sinal);
        sinal.aoCancelar = () => ex.cancelar();
        let k0 = 1, acabou = false, feitas = 0;
        while (!acabou && !sinal.cancelado && k0 <= 80) {
            const tarefas = [];
            for (let k = k0; k < k0 + 8; k++) MB.programasDoNivel(k, tipos, pb).forEach(prog => tarefas.push({ tipo: 'programa', k, mundo, iFrente, p, pb, prog, tipos, obstFixos, top: 6 }));
            const res = await ex.todas(tarefas, () => {
                feitas++;
                proc(Math.min(0.3, 0.3 * feitas / (feitas + 12)), `Implantando blocos e estimando vagas • ${feitas} programas`, `níveis de ${passo} AP • ${ex.nucleos()} núcleos`, '');
            });
            for (let k = k0; k < k0 + 8; k++) {
                const progs = res.map((r, i) => r && tarefas[i].k === k ? r : null).filter(r => r && r.melhores.length)
                    .map(r => ({ prog: r.prog, nome: MB.nomePrograma(r.prog, tipos), nArranjos: r.nArranjos, semFaixa: r.semFaixa, arranjos: r.melhores }));
                if (!progs.length) { acabou = true; break; }
                const uh = k * passo;
                s.niveis.push({ k, uh, exig: requeridas(uh, pb), progs, estMax: Math.max(...progs.map(pr => pr.arranjos[0].est)) });
            }
            k0 += 8;
            mostrarSims();
        }
        ex.fim();
        if (!s.niveis.length) { aviso('Nenhum bloco coube no terreno com estes recuos e afastamentos (ou a faixa de acúmulo não coube junto).', true); return; }
        if (sinal.cancelado) return;

        // ---- FASE B: motor de vagas (rápido) nos níveis perto do limite, do maior para o menor ----
        // Um único pool de Workers para toda a Fase B, confirmação e Fase C (evita recriar até 12 Workers por arranjo)
        exVagas = MOTOR.criarExecutor(sinal);
        sinal.aoCancelar = () => exVagas.cancelar();
        const chaveVenc = () => (s.vencedor ? `${s.vencedor.k}|${s.vencedor.i}|${s.vencedor.j}|${s.vencedor.n}` : '');
        const kMaxEst = Math.max(...s.niveis.filter(n => n.estMax >= n.exig).map(n => n.k), s.niveis[0].k);
        const nivel = k => s.niveis.find(n => n.k === k);
        let alvo = pb.alcance === 'todos' ? s.niveis.map(n => n.k).reverse() : [kMaxEst + 1, kMaxEst, kMaxEst - 1, kMaxEst - 2].filter(k => nivel(k));
        const fila = [...alvo];
        let feitos = 0;
        const totalPrev = () => fila.reduce((t, k) => t + nivel(k).progs.reduce((u, pr) => u + paraOMotor(pr).length, 0), 0);
        for (let q = 0; q < fila.length && !sinal.cancelado; q++) {
            const n = nivel(fila[q]);
            for (const pr of n.progs) for (const a of paraOMotor(pr)) {
                if (sinal.cancelado) break;
                if (a.real != null) continue;
                const tot = totalPrev(), f0 = 0.3 + 0.55 * feitos / Math.max(1, tot);
                await avaliarArranjo(s, a, 'rapido', sinal, (f, etapa) => proc(f0 + 0.55 * f / Math.max(1, tot),
                    `Vagas em volta dos blocos • ${n.uh} AP • ${pr.nome} (${feitos + 1}/${tot})`, `${etapa} • esforço rápido`, textoMelhor(s)), { estimarLazer: true, executor: exVagas });
                feitos++; s.avaliacoes++;
                const vAntes = chaveVenc();
                escolherVencedor(s);
                if (chaveVenc() !== vAntes) {
                    mostrarSims();
                    if (!BL.sel) { resultado = resultadoSelecionado(); mostrarResultado(); render(); }
                }
            }
            // fronteira: se nenhum nível da fila atendeu, desce mais um
            if (pb.alcance !== 'todos' && q === fila.length - 1 && !s.vencedor) {
                const menor = Math.min(...fila) - 1;
                if (nivel(menor)) fila.push(menor);
            }
        }
        if (sinal.cancelado) return;

        await confirmarVencedor(s, sinal, exVagas);
        if (sinal.cancelado) return;

        // ---- FASE C: o vencedor (os 2 melhores arranjos do nível) e o nível de cima, se ficou perto, no esforço escolhido ----
        if (p.esforco !== 'rapido' && s.vencedor) {
            const nV = nivel(s.vencedor.k), cand = [];
            nV.progs.forEach(pr => pr.arranjos.forEach(a => { if (a.real != null && !a.invalido) cand.push(a); }));
            cand.sort((x, y) => y.real - x.real);
            const finais = cand.slice(0, 2);
            const nC = nivel(s.vencedor.k + 1);
            if (nC) {
                const quase = [];
                nC.progs.forEach(pr => pr.arranjos.forEach(a => { if (a.real != null && !a.invalido && a.real >= nC.exig * 0.97) quase.push(a); }));
                quase.sort((x, y) => y.real - x.real);
                finais.push(...quase.slice(0, 1));
            }
            for (let i = 0; i < finais.length && !sinal.cancelado; i++) {
                if (finais[i].esforco === p.esforco && !finais[i].lazerEstimado) continue;
                await avaliarArranjo(s, finais[i], p.esforco, sinal, (f, etapa, info) => proc(0.85 + 0.15 * (i + f) / finais.length,
                    `Refinando o vencedor (${i + 1}/${finais.length}) • esforço ${info && info.esforco || p.esforco}`, etapa, textoMelhor(s)), { executor: exVagas });
                s.avaliacoes++;
                escolherVencedor(s); mostrarSims();
            }
        }
        proc(1, 'Pronto');
    } catch (err) { console.error(err); aviso('Erro na simulação: ' + err.message, true); }
    finally {
        if (exVagas) exVagas.fim();
        clearInterval(relogio); ligar(false); sinalAtual = null;
        s.tempo = (performance.now() - s.t0) / 1000; s.interrompido = sinal.cancelado;
        escolherVencedor(s);
        if (sinal.cancelado) aviso('Simulação interrompida: ficam os números já calculados.');
        if (s.niveis.length && !s.vencedor) aviso('Nenhum nível atendeu as vagas exigidas (moradores + visitantes) com os arranjos testados.', true);
        BL.sel = null; resultado = resultadoSelecionado();
        mostrarResultado(); mostrarSims(); render(); requestAnimationFrame(enquadrar);
        if (typeof aplicarAtualizacaoPendente === 'function') aplicarAtualizacaoPendente();
    }
}
$('simular').onclick = () => simular();

/* vencedor com o lazer só estimado: o motor refaz as vagas com o lazer no lugar e o vencedor é escolhido de novo, até ser exato */
async function confirmarVencedor(s, sinal, executor = null) {
    for (let volta = 0; volta < 8 && !sinal.cancelado; volta++) {
        escolherVencedor(s);
        const v = s.vencedor, n = v && s.niveis.find(x => x.k === v.k), a = n && n.progs[v.i].arranjos[v.j];
        if (!a || !a.lazerEstimado) return;
        proc(0.85, `Confirmando o vencedor com o lazer no lugar • ${n.uh} AP`, 'o motor refaz as vagas em volta do lazer', textoMelhor(s));
        await avaliarArranjo(s, a, a.esforco || 'rapido', sinal, () => {}, { executor });
        mostrarSims();
    }
}

/* motor de vagas num arranjo escolhido pelo usuário (botões do detalhe) */
async function calcularArranjo(esforco) {
    const s = simAtual(), a = arranjoSelecionado();
    if (!s || !a || BL.rodando) return;
    const sinal = { cancelado: false }, t0 = performance.now();
    sinalAtual = sinal; ligar(true);
    const relogio = setInterval(() => { $('proc-tempo').textContent = mmss((performance.now() - t0) / 1000); }, 250);
    try {
        await avaliarArranjo(s, a, esforco, sinal, (f, etapa) => proc(f, `Vagas deste arranjo • esforço ${esforco === 'rapido' ? 'rápido' : esforco}`, etapa));
        s.avaliacoes++;
    } catch (err) { console.error(err); aviso('Erro no motor: ' + err.message, true); }
    finally {
        clearInterval(relogio); ligar(false); sinalAtual = null;
        escolherVencedor(s); resultado = resultadoSelecionado();
        mostrarResultado(); mostrarSims(); render();
        if (typeof aplicarAtualizacaoPendente === 'function') aplicarAtualizacaoPendente();
    }
}

/* =========================================================
   QUADRO DAS SIMULAÇÕES
   ========================================================= */
const NOME_ORDEM = { 'fundos-esq': 'pelos fundos, da esquerda', 'fundos-dir': 'pelos fundos, da direita', esq: 'em colunas, da esquerda', dir: 'em colunas, da direita' };
const descArranjo = a => `${a.e.livre ? `giro livre por bloco (${[...new Set(a.blocos.map(b => fmt(((b.ang % 180) + 180) % 180, 0) + '°'))].join(' / ')})` : `blocos a ${fmt(((a.e.ang % 180) + 180) % 180, a.e.ang % 1 ? 1 : 0)}°`} • ${NOME_ORDEM[a.e.ordem]}${a.e.fileiras ? ' • vagas entre as frentes' : ''}${a.e.menoresPrimeiro ? ' • menores primeiro' : ''}`;
function mostrarSims() {
    const el = $('sims'), s = simAtual();
    if (!s) { el.innerHTML = aba === 'blocos' ? '<p class="nota">Desenhe ou escolha o terreno, marque a frente e clique em SIMULAR. Os parâmetros de vaga, vias, recuos das vagas e faixa de acúmulo são os da aba 1.</p>' : ''; return; }
    const q = selecaoAtual(), v = s.vencedor;
    const vN = v && s.niveis.find(n => n.k === v.k);
    let h = '';
    const velha = simDesatualizada(s);
    if (velha) h += `<div class="sim-velha"><b>⚠ SIMULAÇÃO DESATUALIZADA</b> ${escHtml(velha)}. <button type="button" class="btn-sec" id="sim-refazer">SIMULAR DE NOVO</button></div>`;
    if (vN) {
        const a = vN.progs[v.i].arranjos[v.j];
        h += `<div class="sim-venc"><small>MÁXIMO COM AS VAGAS EXIGIDAS${BL.rodando ? ' (ATÉ AGORA)' : ''}</small><b>${vN.uh} AP</b><span>${escHtml(vN.progs[v.i].nome)}</span>
            <span>${a.real} vagas para ${vN.exig} exigidas (sobram ${a.real - vN.exig}) • esforço ${a.esforco === 'rapido' ? 'rápido' : a.esforco}</span>
            <span class="sim-exig">Exigidas: ${escHtml(textoExigidas(exigidasDe(vN.uh, s.pb), s.pb))}</span></div>`;
    }
    // SÓ MODELOS COMPLETOS: programas com ao menos um arranjo calculado pelo motor de vagas e válido (pedido do usuário);
    // o que ficou só na estimativa ou inválido não aparece (só a contagem)
    const completo = x => x.real != null && !x.invalido;
    let ocultos = 0;
    h += `<h3>BLOCOS × VAGAS <small>lado ${s.frente + 1} • modelos completos • clique para ver</small></h3><table class="sims"><thead><tr><th>AP</th><th>Programa</th><th>Vagas</th><th>Exig.</th><th>Saldo</th></tr></thead><tbody>`;
    s.niveis.slice().reverse().forEach(n => {
        let primeiro = true;
        n.progs.forEach((pr, i) => {
            if (!pr.arranjos.some(completo)) { ocultos++; return; }
            const a = pr.arranjos[melhorArranjo(pr)], saldo = a.real - n.exig, ok = saldo >= 0;
            const ehSel = q && q.k === n.k && q.i === i, ehV = v && v.k === n.k && v.i === i;
            h += `<tr data-k="${n.k}" data-i="${i}" class="${ehSel ? 'sel' : ''} ${ok ? 'ok' : 'falha'}">
                <td class="uh">${primeiro ? n.uh : ''}</td><td>${escHtml(pr.nome)}${ehV ? ' <span class="estrela">★</span>' : ''}</td>
                <td class="n">${a.real}</td><td class="x" title="${escHtml(textoExigidas(exigidasDe(n.uh, s.pb), s.pb))}">${n.exig}</td><td class="d">${saldo > 0 ? '+' : ''}${saldo}</td></tr>`;
            primeiro = false;
        });
    });
    h += '</tbody></table>'
        + `<p class="nota">Verde atende as vagas exigidas, vermelho não. ★ o vencedor: mais apartamentos com as vagas exigidas. ${ocultos ? `${ocultos} programa(s) ficaram só na estimativa ou inválidos e não aparecem. ` : ''}`
        + `${s.niveis.reduce((t, n) => t + n.progs.reduce((u, pr) => u + pr.nArranjos, 0), 0)} arranjos implantados • ${s.avaliacoes} no motor de vagas${s.tempo ? ` • ${fmt(s.tempo, 0)} s` : ''}. Para a curva inteira, "Simulação: todos os níveis".</p>`;
    // detalhe do programa selecionado: os arranjos completos dele
    const n = q && s.niveis.find(x => x.k === q.k), pr = n && n.progs[q.i];
    if (pr && pr.arranjos.some(completo)) {
        const jSel = q.j ?? melhorArranjo(pr), a = pr.arranjos[jSel];
        h += `<div class="sim-det"><h3>${n.uh} AP • ${escHtml(pr.nome)}</h3><p class="nota sim-exig">Exigidas: ${escHtml(textoExigidas(exigidasDe(n.uh, s.pb), s.pb))}</p><table class="sims arr">`
            + pr.arranjos.map((x, j) => completo(x) ? `<tr data-j="${j}" class="${j === jSel ? 'sel' : ''}"><td>${j + 1}</td><td><small>${escHtml(descArranjo(x))}</small></td>
                <td class="n">${x.real}</td><td><small>${x.feitos ? x.feitos.map(e => e === 'rapido' ? 'R' : e === 'completo' ? 'C' : 'M').join('') : ''}</small></td></tr>` : '').join('')
            + `</table><p class="nota">${pr.nArranjos} arranjos distintos implantados; aqui, os calculados pelo motor de vagas e válidos. R / C / M: esforço rápido / completo / máximo.</p>`
            + (a && a.extras && a.extras.cenarios && a.extras.cenarios.some(c => c.k) ? `<div class="sim-lazer"><b>LAZER</b> ${a.extras.cenarios.map(c => `<button type="button" class="btn-sec${c.k === a.extras.k ? ' sel' : ''}" data-lazer-k="${c.k}"${!c.coube || BL.rodando ? ' disabled' : ''}
                    title="${c.coube ? (c.custo ? `tira cerca de ${fmt(c.custo, 0)} vaga(s): o motor refaz as vagas em volta` : 'cabe nas sobras: não tira vagas') : 'não coube'}">${nomeCenarioLazer(c.k)}${c.k === a.extras.k ? ' ★' : ''}<small>${!c.coube ? 'não coube' : c.custo ? `−${fmt(c.custo, 0)} vaga(s)` : 'sem tirar vagas'}</small></button>`).join('')}</div>` : '')
            + (a && completo(a) && a.esforco !== parametros().esforco ? `<div class="sim-botoes"><button type="button" class="btn-sec" data-calc="${parametros().esforco}"${BL.rodando ? ' disabled' : ''}>✨ Refinar este arranjo (esforço ${parametros().esforco})</button></div>` : '')
            + '</div>';
    }
    el.innerHTML = h;
    el.querySelectorAll('table.sims:not(.arr) tr[data-k]').forEach(tr => tr.onclick = () => selecionarSim(+tr.dataset.k, +tr.dataset.i));
    el.querySelectorAll('table.arr tr[data-j]').forEach(tr => tr.onclick = () => selecionarSim(q.k, q.i, +tr.dataset.j));
    el.querySelectorAll('[data-calc]').forEach(b => b.onclick = () => calcularArranjo(b.dataset.calc));
    // outro cenário do lazer: o arranjo é refeito com ele (esforço rápido)
    el.querySelectorAll('[data-lazer-k]').forEach(b => b.onclick = () => { const a = arranjoSelecionado(); if (!a || BL.rodando) return;
        a.lazerK = +b.dataset.lazerK; a.real = null; a.feitos = []; calcularArranjo('rapido'); });
    const refazer = $('sim-refazer');
    if (refazer) refazer.onclick = () => { if (!BL.rodando) simular(); };
}

/* =========================================================
   REGRAS (REGRAS.GERADOR em leis/<cidade>/regras.js, via js/up.js): valores iniciais dos campos e o quadro na tela
   ========================================================= */
const regraDe = id => (typeof REGRAS_PROJETO !== 'undefined' ? [...REGRAS_PROJETO.blocos, ...REGRAS_PROJETO.estacionamento] : []).find(r => r.id === id && r.ativa !== false);
/* valores que vêm das regras; quando o arquivo de regras muda, eles passam por cima do que estava guardado */
/* chave = o campo da tela (data-b: aba 2; data-p: parâmetros das vagas, abas 1 e 2) */
function valoresDasRegras() {
    const out = {}, r = regraDe;
    if (r('recuo-corpo')) { out['b:recuoFrente'] = r('recuo-corpo').valores.frente; out['b:recuoLateral'] = r('recuo-corpo').valores.divisas; }
    if (r('afastamento')) out['b:afastBlocos'] = r('afastamento').valores.minimo;
    if (r('calcada-borda')) out['p:calcada'] = r('calcada-borda').valores.largura;
    if (r('corredor-vagas')) {
        const { ate45, acima45 } = r('corredor-vagas').valores;
        Object.assign(out, { 'p:via90': acima45, 'p:via60': acima45, 'p:via45': ate45, 'p:via30': ate45, 'p:via0': ate45 });
    }
    if (r('acesso-lote')) out['p:viaCirc'] = r('acesso-lote').valores.largura;
    out['p:viaUmAcesso'] = r('via-um-acesso') ? r('via-um-acesso').valores.largura : 0;     // regra desligada: 0 = igual às outras vias
    if (r('via-circulacao')) { const v = r('via-circulacao').valores.largura; Object.assign(out, { 'p:via90': v, 'p:via60': v, 'p:viaCirc': v }); }
    return out;
}
function aplicarRegras() {
    const v = valoresDasRegras();
    Object.entries(v).forEach(([k, x]) => {
        const [tipo, nome] = k.split(':'), el = document.querySelector(`[data-${tipo}="${nome}"]`);
        if (el && x != null) el.value = fmt(x, 2);
    });
    return JSON.stringify(v);
}
function mostrarRegras() {
    const el = $('regras-lista');
    if (!el) return;
    if (typeof REGRAS_PROJETO === 'undefined') { el.innerHTML = '<p class="nota erro">As regras da cidade (leis/&lt;cidade&gt;/regras.js, REGRAS.GERADOR) não carregaram.</p>'; return; }
    const item = r => `<li class="${r.ativa === false ? 'off' : ''}"><span class="chip ${r.status === 'CONFIRMADA' ? 'ok' : 'conf'}">${r.ativa === false ? 'DESLIGADA' : r.status}</span>`
        + `${r.aplicada === false && r.ativa !== false ? '<span class="chip na">AINDA NÃO APLICADA</span>' : ''}<b>${escHtml(r.id)}</b> ${escHtml(r.regra)}`
        + `${r.pergunta ? `<br><small>Pergunta: ${escHtml(r.pergunta)} • resposta valendo: <b>${escHtml(r.resposta)}</b></small>` : ''}</li>`;
    el.innerHTML = `<details><summary>REGRAS <small>(${REGRAS_PROJETO.blocos.length + REGRAS_PROJETO.estacionamento.length}; edite em leis/&lt;cidade&gt;/regras.js, REGRAS.GERADOR)</small></summary>`
        + `<p class="nota">Blocos</p><ul>${REGRAS_PROJETO.blocos.map(item).join('')}</ul><p class="nota">Estacionamento</p><ul>${REGRAS_PROJETO.estacionamento.map(item).join('')}</ul></details>`;
}

/* =========================================================
   INÍCIO
   ========================================================= */
montarTipos();
// os campos começam com os valores das regras; o que o usuário mudou na tela (guardado) vale até o arquivo de regras mudar
// (os data-p já foram abertos pelo app.js; os data-b, aqui)
const valoresGuardadosP = {};
document.querySelectorAll('[data-p]').forEach(el => { valoresGuardadosP[el.dataset.p] = el.value; });
const assinaturaRegras = aplicarRegras();
const abaSalva = abrirBlocos();
if (ARMAZEM.getItem(CHAVE_BL + '-regras') === assinaturaRegras) {
    document.querySelectorAll('[data-p]').forEach(el => { if (el.type !== 'checkbox') el.value = valoresGuardadosP[el.dataset.p]; });
} else {
    aplicarRegras(); ARMAZEM.setItem(CHAVE_BL + '-regras', assinaturaRegras); salvarBlocos(); salvarLocal();
}
mostrarRegras();
mostrarRegraVagas();
document.querySelectorAll('[data-b],[data-t]').forEach(el => el.addEventListener('change', () => { salvarBlocos(); if (aba === 'blocos') render(); }));
if (abaSalva === 'blocos') mudarAba('blocos'); else mostrarSims();
