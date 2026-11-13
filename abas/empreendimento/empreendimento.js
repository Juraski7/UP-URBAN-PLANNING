/* UP! Urban Planning — aba EMPREENDIMENTO: verificações do projeto (UHs, quadro de áreas, lazer, permeabilidade, TO, CA,
   IE e recuos, OODC, vagas, bacia de detenção, faixa de acúmulo e abrigo de resíduos)
   Cada verificação resulta em 'ok' | 'fail' | 'warn' | 'na' (faltam dados para avaliar).
   Usa o terreno e o zoneamento calculados pela aba Imóvel (contexto ctx) e os parâmetros de lei de leis/<cidade>/regras.js.
   Quadro de áreas: quadro_areas.js • implantação com recuos: recuos.js • painel de resumo: resumo.js */
'use strict';

SELECTS['inp-aplicar-oodc'] = [['NAO', 'NÃO'], ['SIM', 'SIM']];
SELECTS['inp-lazer-privativa'] = [['NAO', 'NÃO'], ['SIM', 'SIM']];
SELECTS['inp-acumulo-pistas'] = [['1', '1 PISTA'], ['2', '2 PISTAS'], ['N', 'OUTRO NÚMERO']];    // faixa de acúmulo (OUTRO: campo ao lado)
SELECTS['inp-acumulo-divisa'] = [['LOTE', 'LOTE VIZINHO'], ['VIA', 'VIA PÚBLICA']];         // divisa do lado da desaceleração
SELECTS['inp-res-dias-org'] = SELECTS['inp-res-dias-rec'] = REGRAS.RESIDUOS.coletas.map(([d, t]) => [String(d), t]);   // frequência de coleta

/* CAMPOS MANUAL x AUTOMÁTICO (campos com data-auto="grupo"): o valor digitado fica MANUAL; os demais mostram o cálculo
   (AUTOMÁTICO). Apagar o valor volta ao cálculo. A lista dos digitados vai no .jsk (campo oculto do grupo).
   • bacia: largura, comprimento e profundidade; as 2 últimas digitadas ficam MANUAL e a 3ª é calculada pelo volume
   • res:   população do abrigo de resíduos */
const BACIA = ['inp-bacia-largura', 'inp-bacia-comprimento', 'inp-bacia-profundidade'];
const GRUPOS_AUTO = {
    bacia: { oculto: 'inp-bacia-manuais', max: 2, padrao: BACIA.slice(0, 2) },     // padrão (e projetos antigos): profundidade calculada
    res:   { oculto: 'inp-res-manuais', max: Infinity, padrao: [] }
};
function manuais(grupo) {
    const g = GRUPOS_AUTO[grupo];
    try { const m = JSON.parse($(g.oculto).value); if (Array.isArray(m)) return m; } catch (e) { /* vazio: padrão */ }
    return g.padrao.slice();
}
document.addEventListener('input', e => {
    const el = e.target, grupo = el.dataset && el.dataset.auto;
    if (!grupo) return;
    const m = manuais(grupo).filter(id => id !== el.id);
    if (el.value.trim() !== '') m.push(el.id);
    $(GRUPOS_AUTO[grupo].oculto).value = JSON.stringify(m.slice(-GRUPOS_AUTO[grupo].max));
});
/* Mostra o modo do campo ('manual' | 'auto' | '' = sem cálculo, campo vazio); no automático escreve o valor calculado */
function mostrarModo(id, modo, valor = '') {
    const el = $(id);
    if (modo !== 'manual' && el !== document.activeElement) el.value = modo === 'auto' ? valor : '';
    el.classList.toggle('input-auto', modo === 'auto');
    el.title = { manual: 'Valor digitado (apague para voltar ao cálculo)', auto: 'Calculado (digite um valor para alterar)' }[modo] || '';
    const tag = document.querySelector(`[data-modo-de="${id}"]`);
    tag.textContent = { manual: 'MANUAL', auto: 'AUTOMÁTICO' }[modo] || '';
    tag.className = 'modo-tag ' + modo;
}
/* abrigo de resíduos: o valor digitado (MANUAL) ou o calculado (AUTOMÁTICO) */
function valorResiduo(id, calculado) {
    const manual = manuais('res').includes(id);
    mostrarModo(id, manual ? 'manual' : 'auto', String(calculado));
    return manual ? int(id) : calculado;
}
/* ABRIGO DE RESÍDUOS: campo vazio recebe o padrão (REGRAS.RESIDUOS.padroes) */
html('res-requisitos', REGRAS.RESIDUOS.requisitos.map(r => `<li>${escHtml(r)}</li>`).join(''));
/* ABRIGO: UHs por tipologia em linhas "UHs × quartos" (campo oculto inp-res-tipos = { auto, linhas: [{ u, q }] }).
   Automático: uma linha só, com todas as UHs do empreendimento (campo UHs; os quartos podem mudar). Digitar as UHs ou acrescentar
   outra linha passa para manual. Projetos com a grade antiga (1 a 4 quartos e outra) viram linhas. */
let tiposRes = { auto: true, linhas: [] };
const guardarTiposRes = () => { $('inp-res-tipos').value = JSON.stringify(tiposRes); };
function lerTiposRes(campos = {}) {
    const t = lerJson($('inp-res-tipos').value);
    if (t && Array.isArray(t.linhas)) tiposRes = t;
    else {                                                     // grade antiga -> linhas
        const antigas = [[1, 'inp-res-q1'], [2, 'inp-res-q2'], [3, 'inp-res-q3'], [4, 'inp-res-q4'], [Math.max(5, parseInt(campos['inp-res-qx-n']) || 5), 'inp-res-qx-u']]
            .map(([q, id]) => ({ q, u: parseInt(campos[id]) || 0 })).filter(l => l.u > 0);
        tiposRes = antigas.length ? { auto: false, linhas: antigas } : { auto: true, linhas: [] };
    }
    renderTiposRes();
}
function renderTiposRes() {
    const L = tiposRes.linhas.length ? tiposRes.linhas : (tiposRes.linhas = [{ u: 0, q: REGRAS.RESIDUOS.quartosPadrao }]);
    html('res-tipos', L.map((l, i) => `<div class="res-linha">
        <input type="number" min="0" step="1" data-tu="${i}" value="${l.u}" class="input-yellow${tiposRes.auto ? ' input-auto' : ''}"
            title="${tiposRes.auto ? 'Todas as UHs do empreendimento (digite para mudar)' : 'UHs desta tipologia'}" aria-label="UHs da tipologia ${i + 1}">
        <span>UHs ×</span>
        <span class="res-passo"><button type="button" data-tq="${i}:-1" aria-label="menos um quarto">−</button><b>${l.q}</b><button type="button" data-tq="${i}:1" aria-label="mais um quarto">+</button></span>
        <span>quarto${l.q > 1 ? 's' : ''}</span>
        ${tiposRes.auto ? '<span class="modo-tag auto">TODAS AS UHs</span>' : L.length > 1 ? `<button type="button" class="res-remover no-print" data-trm="${i}" title="Remover esta linha">remover</button>` : ''}
    </div>`).join('') + `<button type="button" class="res-mais no-print" data-tmais>+ outra tipologia de apartamento</button>`
        + (tiposRes.auto ? '' : `<button type="button" class="res-mais no-print" data-tauto title="Uma linha com todas as UHs do empreendimento">↺ todas as UHs</button>`));
}
document.addEventListener('input', e => {
    const i = e.target.dataset && e.target.dataset.tu;
    if (i == null) return;
    tiposRes.linhas[+i].u = Math.max(0, parseInt(e.target.value) || 0);
    if (tiposRes.auto) { tiposRes.auto = false; e.target.classList.remove('input-auto'); }
    guardarTiposRes(); schedule();
});
document.addEventListener('click', e => {
    const b = e.target.closest('[data-tq], [data-trm], [data-tmais], [data-tauto]');
    if (!b || !b.closest('#res-tipos')) return;
    if (b.dataset.tq) { const [i, d] = b.dataset.tq.split(':').map(Number); tiposRes.linhas[i].q = Math.max(1, tiposRes.linhas[i].q + d); }
    if (b.dataset.trm) tiposRes.linhas.splice(+b.dataset.trm, 1);
    if (b.dataset.tmais != null) { tiposRes.auto = false; tiposRes.linhas.push({ u: 0, q: 1 }); }
    if (b.dataset.tauto != null) tiposRes = { auto: true, linhas: [{ u: 0, q: (tiposRes.linhas[0] || {}).q || REGRAS.RESIDUOS.quartosPadrao }] };
    guardarTiposRes(); renderTiposRes(); schedule();
    if (b.dataset.tmais != null) document.querySelector(`[data-tu="${tiposRes.linhas.length - 1}"]`).focus();
});
function padroesResiduos() {
    Object.entries(REGRAS.RESIDUOS.padroes).forEach(([id, v]) => { if (vazio(id)) $(id).value = String(v); });
}
document.addEventListener('click', e => {
    const b = e.target.closest('#btn-res-params');
    if (!b) return;
    const aberto = $('res-params').classList.toggle('hidden') === false;
    b.setAttribute('aria-expanded', String(aberto));
});

/* ABRIGO DE RESÍDUOS: esboço como os do Anexo II do TR (planta e corte AA de cada compartimento): C = frente, ao longo
   da calçada; L = profundidade. Modelo 1: elevado, com tampa (base 0,60 + útil 0,50); modelo 2: porta de 0,70 para a
   calçada; modelo 3: portas para o lote e para a calçada (soleira h no lado do lote). Altura útil hachurada. */
function desenhoAbrigo(o, r, info) {
    const M = info.modelo, E = 0.15, U = info.util, pd = Math.max(info.pd, (M.base || 0) + 0.3);   // pd: altura H; U: altura máxima de empilhamento
    const comp = [['REJEITOS / ORGÂNICOS', o], ['RECICLÁVEIS', r]];
    const Cmax = Math.max(o.L, r.L), Lmax = Math.max(o.C, r.C);
    const pt = M.porta || 0, esc = Math.min(190 / (Lmax + 2 * E + (M.soleira ? pt : 0)), 150 / Cmax, 220 / (pd + 0.2), 80);
    const B = 48 + Math.max(pd * esc + 12, (Lmax + 2 * E + (M.soleira ? pt : 0)) * esc + (M.soleira ? 22 : 0));   // linha da calçada (planta e corte)
    const alturaSvg = B + pt * esc + 58;
    const t = (x, y, s, cls = 'res-t2', a = 'middle', rot = 0) => `<text x="${x}" y="${y}" text-anchor="${a}" class="${cls}"${rot ? ` transform="rotate(${rot} ${x} ${y})"` : ''}>${escHtml(s)}</text>`;
    const cota = (x1, y1, x2, y2, txtC, lado = -1) => {             // linha de cota vermelha com traços a 45° e o texto
        const h = Math.abs(y1 - y2) < 0.1, k = 5, mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="res-cota"/>`
            + [[x1, y1], [x2, y2]].map(([x, y]) => `<line x1="${x - k}" y1="${y + k}" x2="${x + k}" y2="${y - k}" class="res-cota"/>`).join('')
            + (h ? t(mx, my + (lado < 0 ? -5 : 13), txtC, 'res-tc') : t(mx + (lado < 0 ? -6 : 14), my, txtC, 'res-tc', 'middle', -90));
    };
    let x = 20, svg = '';
    comp.forEach(([nome, d]) => {
        // ---------- planta ----------
        const W = info.soCortes ? -60 : (d.C + 2 * E) * esc, Hh = (d.L + 2 * E) * esc, x0 = x + 30, y0 = B - Hh, yc = B;    // yc: alinhamento (calçada), na mesma linha do piso do corte
        const porta = M.porta ? Math.min(M.porta, d.C) * esc : 0, px = x0 + (W - porta) / 2;
        let pl = `<rect x="${x0}" y="${y0}" width="${W}" height="${Hh}" class="res-parede"/>
            <rect x="${x0 + E * esc}" y="${y0 + E * esc}" width="${d.C * esc}" height="${d.L * esc}" class="res-miolo"/>
            <line x1="${x0 - 25}" y1="${yc}" x2="${x0 + W + 25}" y2="${yc}" class="res-alin"/>`;
        if (M.porta) {
            pl += `<rect x="${px}" y="${yc - E * esc - 1}" width="${porta}" height="${E * esc + 2}" class="res-miolo"/>
                <path d="M${px},${yc} A${porta},${porta} 0 0 0 ${px + porta},${yc + porta}" class="res-arco"/><line x1="${px + porta}" y1="${yc}" x2="${px + porta}" y2="${yc + porta}" class="res-folha"/>`;
            if (M.soleira) pl += `<rect x="${px}" y="${y0 - 1}" width="${porta}" height="${E * esc + 2}" class="res-miolo"/>
                <path d="M${px},${y0} A${porta},${porta} 0 0 1 ${px + porta},${y0 - porta}" class="res-arco"/><line x1="${px + porta}" y1="${y0}" x2="${px + porta}" y2="${y0 - porta}" class="res-folha"/>`;
        }
        const ax = x0 + W * 0.3;                                                       // corte AA
        pl += `<line x1="${ax}" y1="${y0 - 12}" x2="${ax}" y2="${yc + 12}" class="res-aa"/>${t(ax - 6, y0 - 4, 'A', 'res-tc')}${t(ax - 6, yc + 22, 'A', 'res-tc')}`;
        pl += cota(x0 + E * esc, yc + (M.porta ? porta + 16 : 22), x0 + E * esc + d.C * esc, yc + (M.porta ? porta + 16 : 22), `C = ${fmt(d.C)}`, 1);
        pl += cota(x0 + W + 14, y0 + E * esc, x0 + W + 14, y0 + E * esc + d.L * esc, `L = ${fmt(d.L)}`, 1);
        if (M.porta) pl += cota(px, yc - E * esc - 10, px + porta, yc - E * esc - 10, fmt(M.porta));
        const curto = nome === 'RECICLÁVEIS' ? 'RECICLÁVEIS' : 'ORGÂNICOS';
        if (d.C * esc > curto.length * 6.5) pl += t(x0 + W / 2, y0 + Hh / 2 + 4, curto, 'res-t');
        pl += t(x0 + W / 2, yc + (M.porta ? porta + 40 : 46), 'CALÇADA', 'res-t3');
        if (M.soleira) pl += t(x0 + W / 2, y0 - (porta + 6), 'LOTE', 'res-t3');
        // ---------- corte AA (pela profundidade L) ----------
        const cx0 = x0 + W + 90, base = B, Lc = d.L * esc, cy = v => base - v * esc;
        let co = `<rect x="${cx0 - 30}" y="${base}" width="${Lc + 2 * E * esc + 60}" height="10" class="res-piso"/>`;
        const chao = M.base || 0, hb = M.soleira || 0, caixa = pd - chao, util = Math.min(U, caixa);
        co += `<rect x="${cx0 + E * esc}" y="${cy(chao + util)}" width="${Lc}" height="${util * esc}" class="res-util-h"/>`;
        if (M.base) {                                                                                 // modelo 1: base, caixa e tampa
            co += `<rect x="${cx0 + E * esc}" y="${cy(chao)}" width="${Lc}" height="${chao * esc}" class="res-parede"/>
                <rect x="${cx0}" y="${cy(pd)}" width="${E * esc}" height="${caixa * esc}" class="res-parede"/><rect x="${cx0 + E * esc + Lc}" y="${cy(pd)}" width="${E * esc}" height="${caixa * esc}" class="res-parede"/>
                <rect x="${cx0}" y="${cy(pd) - 5}" width="${Lc + 2 * E * esc}" height="5" class="res-tampa"/>`;
            co += t(cx0 + Lc + 2 * E * esc + 6, cy(pd) - 2, 'Tampa', 'res-t2', 'start');
            co += cota(cx0 - 14, cy(0), cx0 - 14, cy(chao), fmt(chao)) + cota(cx0 - 14, cy(chao), cx0 - 14, cy(chao + util), fmt(util))
                + cota(cx0 + Lc + 2 * E * esc + 18, cy(0), cx0 + Lc + 2 * E * esc + 18, cy(pd), `H = ${fmt(pd)}`, 1);
        } else {                                                                                      // modelos 2 e 3: paredes, laje e portas
            co += `<rect x="${cx0}" y="${cy(pd)}" width="${E * esc}" height="${pd * esc}" class="res-parede"/>
                <rect x="${cx0}" y="${cy(pd) - E * esc}" width="${Lc + 2 * E * esc}" height="${E * esc}" class="res-parede"/>
                <rect x="${cx0 + E * esc + Lc}" y="${cy(pd)}" width="${E * esc}" height="${(pd - 2.1) * esc}" class="res-parede"/>
                <line x1="${cx0 + E * esc + Lc + 2}" y1="${cy(2.1)}" x2="${cx0 + E * esc + Lc + 2}" y2="${cy(0)}" class="res-porta-c"/>`;
            if (M.soleira) co += `<rect x="${cx0}" y="${cy(pd)}" width="${E * esc}" height="${(pd - 2.1) * esc}" class="res-parede"/>
                <rect x="${cx0 - 1}" y="${cy(2.1)}" width="${E * esc + 2}" height="${(2.1 - hb) * esc}" class="res-miolo"/>
                <line x1="${cx0 + E * esc - 2}" y1="${cy(2.1)}" x2="${cx0 + E * esc - 2}" y2="${cy(hb)}" class="res-porta-c"/>
                <rect x="${cx0}" y="${cy(hb)}" width="${E * esc}" height="${hb * esc}" class="res-parede"/>`
                + cota(cx0 - 14, cy(0), cx0 - 14, cy(hb), 'h');
            co += cota(cx0 + Lc + 2 * E * esc + 18, cy(0), cx0 + Lc + 2 * E * esc + 18, cy(pd), `H = ${fmt(pd)}`, 1)
                + cota(cx0 + E * esc + 12, cy(0), cx0 + E * esc + 12, cy(util), fmt(util), 1);
        }
        co += t(cx0 + E * esc + Lc * 0.6, cy(chao + util) + 13, 'Área útil', 'res-t2');
        co += t(cx0 + Lc / 2, base + 24, M.soleira ? 'LOTE  ←  →  CALÇADA' : 'CALÇADA  →', 'res-t3');
        co += t(cx0 + Lc / 2 + E * esc, 36, 'CORTE AA', 'res-t3');
        const xTit = info.soCortes ? cx0 + E * esc + Lc / 2 : x0 + W / 2;          // título centrado na planta (sem planta: no corte)
        svg += t(xTit, 18, nome, 'res-tit') + (info.soCortes ? '' : t(x0 + W / 2, 36, 'PLANTA', 'res-t3') + pl) + co;
        x = cx0 + Lc + 2 * E * esc + 70;
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${x} ${alturaSvg}" style="max-width:${Math.round(x * 1.3)}px" class="res-svg" role="img" aria-label="Esboço do abrigo de resíduos em planta e corte"><defs><pattern id="res-hachura" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#F1F5F9"/><line x1="0" y1="0" x2="0" y2="7" stroke="#94A3B8" stroke-width="1.2"/></pattern></defs>${svg}</svg>
        <div class="res-desenho-nota">${escHtml(M.nome)} (Anexo II do TR) • esboço esquemático, paredes de 15 cm ilustrativas • volume = C × L × ${fmt(U)} m de altura útil • ventilação telada ≥ ${fmt(info.vent[0])} m² (orgânicos) e ${fmt(info.vent[1])} m² (recicláveis) • ralo sifonado no lado oposto à porta</div>`;
}

function calcularEmpreendimento(ctx) {
    /* 1. TERRENO E ZONEAMENTO (calculados pela aba Imóvel) */
    const { areaLote, iptuVal, largVia, amb, b, semZon, temVia, faixaVia, limiteUH } = ctx;

    /* 2. QUADRO DE ÁREAS */
    // tipologias: por tipologia BLOCOS x [(PAVIMENTOS - 1) x AC TIPO + AC TÉRREO] (quadro_areas.js)
    const tp = calcularTipologias();
    // LAZER: a linha LAZER e as linhas que computam entram na AC/AO; a não coberta e as que não computam, não. OUTRAS: linhas livres
    const m2 = id => parseBR($(id).value);                 // campos com máscara "1.234,56 m²"
    const acTotal = tp.ac + m2('inp-lazer-construida') + somaLivres('lazer', 'ac') + somaLivres('outras', 'ac');
    const aoTotal = tp.ao + m2('inp-lazer-ocupada') + somaLivres('lazer', 'ao') + somaLivres('outras', 'ao');
    txt('calc-ac-total', fmt(acTotal) + ' m²');
    txt('calc-ao-total', fmt(aoTotal) + ' m²');

    /* 3. UHs x LARGURA DO VIÁRIO (nucleo/compatibilidade.js) */
    txt('tab-uh-max', faixaVia ? textoLimiteUH(faixaVia) : '-');
    const uhs = int('inp-uhs');
    const semUhs = vazio('inp-uhs');
    txt('calc-uh-fracao', semUhs || uhs <= 0 || areaLote <= 0 ? '-' : fmt(areaLote / uhs) + ' m²/UH');     // fração: área do terreno ÷ UHs
    const sUhs = setStatus('st-uhs', est(uhs <= limiteUH, semUhs || !temVia));
    const faixaUH = semUhs ? null : faixaParaUHs(uhs);          // via exigida pela quantidade de UHs (200 -> 15 m; 201 -> 18 m)
    const viaUH = faixaUH ? fmt(faixaUH.viaMin) + ' m' : '';
    Object.assign(ctx, { acTotal, aoTotal, uhs, semUhs, faixaUH });           // para a compatibilidade locacional (aba Imóvel)
    setObs('txt-obs-uhs', sUhs === 'na' ? null : sUhs,
        sUhs === 'fail' ? `OBS.: ${uhs} UHs exigem via de no mínimo ${viaUH}; a via informada tem ${fmt(largVia)} m.`
        : faixaUH && faixaUH.viaMin === 0 ? `OBS.: Com ${uhs} UHs fica dispensada a exigência de largura do viário (nota 5).`
        : `OBS.: ${uhs} UHs exigem via de no mínimo ${viaUH}; a via informada (${fmt(largVia)} m) atende.`);

    /* soma das tipologias (BLOCOS x PAVIMENTOS x APARTAMENTOS POR PAVIMENTO) deve dar as UHs do projeto */
    const sAptos = !tp.completas || semUhs ? 'na' : tp.uhs === uhs ? 'ok' : 'warn';      // só confere com tudo preenchido
    setObs('txt-obs-aptos', sAptos === 'warn' ? 'fail' : null,              // só alerta quando diverge
        `ATENÇÃO: ${tp.conta} = ${tp.uhs} UHs, diferente das UHs do projeto (${uhs}). Confira as tipologias ou as UHs.`);

    /* 4. LAZER (REGRAS.LAZER): exigida a partir de N UHs; m² por UH, com redução se houver lazer nas unidades privativas */
    const RL = REGRAS.LAZER;
    const lazerPrivativa = $('inp-lazer-privativa').value === 'SIM';
    const lazerPorUH = RL.m2PorUH * (lazerPrivativa ? 1 - RL.reducaoPrivativa : 1);
    const lazerDispensada = !semUhs && uhs < RL.aPartirDeUHs;
    const lazerExig = lazerDispensada ? 0 : uhs * lazerPorUH;
    txt('calc-lazer-exigida', lazerDispensada ? 'NÃO EXIGIDA' : fmt(lazerExig) + ' m²');
    txt('txt-lazer-fator', lazerDispensada ? `menos de ${RL.aPartirDeUHs} UHs: área de lazer não exigida (alínea i)`
        : `${fmt(lazerPorUH)} m² por UH` + (lazerPrivativa ? ` (redução de ${fmt(RL.reducaoPrivativa * 100, 0)}%, lazer nas unidades privativas)` : ''));
    // grupo LAZER do quadro de áreas: áreas construídas (LAZER e linhas que computam) + não cobertas (quadro_areas.js)
    const lazerTotal = m2('inp-lazer-construida') + somaLivres('lazer', 'ac') + somaLivres('lazer', 'valor');
    txt('calc-lazer-projeto', fmt(lazerTotal) + ' m²');
    const semLazer = vazio('inp-lazer-construida') && !lazerTotal;
    const sLazer = lazerDispensada ? setStatus('st-lazer', 'ok', 'DISPENSADA')
                                   : setStatus('st-lazer', est(lazerTotal >= lazerExig, semUhs || semLazer));

    /* 5. PERMEABILIDADE */
    const permExigM2 = amb ? areaLote * amb.permMin / 100 : 0;
    const permProjM2 = m2('inp-perm-proj-m2');
    const permProjPct = safeDiv(permProjM2 * 100, areaLote);
    const semPerm = !amb || areaLote <= 0 || vazio('inp-perm-proj-m2');
    const permComp = !semPerm && permProjM2 < permExigM2;
    const permDeficit = permComp ? (permExigM2 - permProjM2) * REGRAS.PERMEABILIDADE.compensacaoM3PorM2 : 0;
    txt('calc-perm-exigida-m2', fmt(permExigM2) + ' m²');
    txt('calc-perm-exigida-pct', amb ? fmt(amb.permMin) + '%' : '-');
    txt('calc-perm-proj-pct', fmt(permProjPct) + '%');
    txt('calc-perm-deficit-m3', fmt(permDeficit, 4) + ' m³');
    const sPerm = semPerm ? setStatus('st-perm', 'na') : permComp ? setStatus('st-perm', 'warn', 'COMPENSAR') : setStatus('st-perm', 'ok');

    /* 6. TAXA DE OCUPAÇÃO */
    const toMaxM2 = b ? areaLote * b.to : 0;
    const toProjPct = safeDiv(aoTotal * 100, areaLote);
    txt('calc-to-max-m2', fmt(toMaxM2) + ' m²');
    txt('calc-to-proj-m2', fmt(aoTotal) + ' m²');
    txt('calc-to-max-pct', b ? fmt(b.to * 100) + '%' : '-');
    txt('calc-to-proj-pct', fmt(toProjPct) + '%');
    const sTO = setStatus('st-to', est(aoTotal <= toMaxM2, semZon || aoTotal <= 0));
    const diffTO = toMaxM2 - aoTotal;
    setObs('txt-obs-to', sTO === 'na' ? null : diffTO >= 0 ? 'ok' : 'fail', diffTO >= 0
        ? `OBS.: A Taxa de Ocupação está ${fmt(diffTO)} m² abaixo do limite máximo permitido.`
        : `OBS.: A Taxa de Ocupação está ${fmt(-diffTO)} m² ACIMA do limite máximo!`);

    /* 7. COEFICIENTE DE APROVEITAMENTO */
    const caProj = safeDiv(acTotal, areaLote);
    txt('calc-ca-proj', fmt(caProj, 4));
    const sCA = semZon || acTotal <= 0 ? 'na' : caProj > b.caMax ? 'fail' : caProj > b.caBas ? 'warn' : 'ok';
    setStatus('st-ca', sCA, sCA === 'warn' ? 'REQUER OODC' : undefined);
    const caRequerOodc = sCA === 'warn' || sCA === 'fail';

    /* 8. ÍNDICE DE ELEVAÇÃO E RECUOS */
    const ieProj = safeDiv(acTotal, aoTotal);
    const temIE = aoTotal > 0;
    txt('calc-ie-proj', fmt(ieProj, 4));
    // recuo exigido pela regra da zona para o IE do projeto e a altura estimada (recuos.js)
    projetoIE = temIE ? ieProj : null;
    // altura h = altura informada + 3 m (ou estimada pelos pavimentos)
    const alt = alturaH(), hEst = alt.h;
    txt('calc-altura-h', alt.h == null ? '-' : alt.estimada ? `h ≈ ${fmt(alt.h)} m\n(estimada: ${alt.pav} pav. x ${fmt(REGRAS.ALTURA.peDireitoEstimado)} m)`
        : `h = ${fmt(alt.altura)} + ${fmt(REGRAS.ALTURA.acrescimo)} = ${fmt(alt.h)} m`);
    const recZ = recuosDoImovel();
    [['frente', 'rec-frente-val', 'st-rec-frente'], ['lateral', 'rec-lat-val', 'st-rec-lat'], ['lateralOodc', 'rec-oodc-val', 'st-rec-oodc']].forEach(([k, id, st]) => {
        if (!recZ || !recZ.rec) { txt(id, '-'); setStatus(st, 'na'); return; }
        const r = avaliarRegra(recZ.rec[k], { ie: projetoIE, h: hEst });
        txt(id, r.porPiso ? `Térreo / 1º: ${textoRecuo(r.terreo)}\nDemais: ${textoRecuo(r.demais)}` : textoRecuo(r.demais));
        setStatus(st, r.demais.falta || r.demais.semRegra ? 'na' : 'ok');
    });
    // acima do IE da zona: se couber no IE com outorga -> requer OODC; senão reprova (null = livre)
    const cabe = (v, lim) => lim == null || v <= lim;
    const sIEv = !b || !temIE ? 'na' : cabe(ieProj, b.ie) ? 'ok' : cabe(ieProj, b.ieOodc) ? 'warn' : 'fail';
    const sIE = setStatus('st-ie', sIEv, sIEv === 'warn' ? 'REQUER OODC' : undefined);

    /* 9. OUTORGA ONEROSA */
    let oodcArea = 0, oodcValor = 0;
    ['row-oodc-aplicar', 'row-oodc-area', 'row-oodc-valor'].forEach(id => $(id).classList.toggle('hidden', !caRequerOodc));
    txt('txt-oodc-aplicavel', sCA === 'na' ? '-' : caRequerOodc ? 'SIM (CA SUPERIOR AO BÁSICO)' : 'NÃO (CA DENTRO DO BÁSICO)');
    if (caRequerOodc) {
        oodcArea = acTotal - areaLote * b.caBas;
        if ($('inp-aplicar-oodc').value === 'SIM' && oodcArea > 0) oodcValor = oodcArea * iptuVal * REGRAS.OODC.percentualIptu;
    }
    txt('calc-oodc-area', fmt(oodcArea) + ' m²');
    txt('calc-oodc-valor', fmtMoeda(oodcValor));

    /* 10. VAGAS (REGRAS.VAGAS). Cada linha k usa os ids calc-vagas-k-exig, inp-vagas-k-ofer e st-vagas-k */
    const RV = REGRAS.VAGAS;
    const inpVaga = k => `inp-vagas-${k}-ofer`, ofer = (...ks) => ks.reduce((s, k) => s + int(inpVaga(k)), 0);
    const linhaVaga = (k, exig, porUHs = true) => {          // porUHs: o exigido depende das UHs (sem UHs = sem dados)
        txt(`calc-vagas-${k}-exig`, String(exig));
        return setStatus(`st-vagas-${k}`, est(ofer(k) >= exig, (porUHs && semUhs) || vazio(inpVaga(k))));
    };
    const totalVagas = (st, exig, ks, idExig, idOfer) => {
        txt(idExig, String(exig));
        txt(idOfer, String(ofer(...ks)));
        return setStatus(st, est(ofer(...ks) >= exig, semUhs || todosVazios(...ks.map(inpVaga))));
    };
    // PcD e idoso: percentual das vagas OFERECIDAS do grupo (sem elas, das exigidas); PcD morador para cima,
    // visitante PcD e idoso para baixo, no mínimo 1
    const abaixo = v => Math.floor(v + 1e-9);
    const exMorTot = arredCima(uhs * RV.moradorPorUH);
    const exMorPcd = arredCima((ofer('morador-comum', 'morador-pcd') || exMorTot) * RV.pcdMorador);
    linhaVaga('morador-comum', Math.max(0, exMorTot - exMorPcd));
    linhaVaga('morador-pcd', exMorPcd);
    const sVagasMor = totalVagas('st-vagas-morador', exMorTot, ['morador-comum', 'morador-pcd'], 'calc-vagas-morador-exig', 'calc-vagas-morador-total-ofer');

    // visitantes (Art. 38, VIII e § 2º): só acima de 50 moradias; 5% das vagas exigidas de morador, sem a fração
    const exVisTot = uhs > RV.visitantesAcimaDeUHs ? abaixo(exMorTot * RV.visitantesPorVaga) : 0;
    const baseVis = ofer('vis-comum', 'vis-pcd', 'vis-idoso') || exVisTot;
    const exVisPcd = exVisTot ? Math.max(1, abaixo(baseVis * RV.pcdVisitante)) : 0, exVisIdoso = exVisTot ? Math.max(1, abaixo(baseVis * RV.idosoVisitante)) : 0;
    linhaVaga('vis-comum', Math.max(0, exVisTot - exVisPcd - exVisIdoso));
    linhaVaga('vis-pcd', exVisPcd);
    linhaVaga('vis-idoso', exVisIdoso);
    const sVagasVis = totalVagas('st-vagas-visitante', exVisTot, ['vis-comum', 'vis-pcd', 'vis-idoso'], 'calc-vagas-vis-total-exig', 'calc-vagas-vis-total-ofer');

    // motos e bicicletas (Art. 38, VII e § 2º): acima de 20 vagas de automóvel exigidas, 10% delas sem a fração;
    // 70% motos e 30% bicicletas, cada uma para baixo
    const exAuto = exMorTot + exVisTot;
    const exMB = exAuto > RV.motosBikesAcimaDeVagas ? abaixo(exAuto * RV.motosBikesPorVaga) : 0;
    const sMoto = linhaVaga('moto', abaixo(exMB * RV.motosProporcao));
    const sBike = linhaVaga('bike', abaixo(exMB * (1 - RV.motosProporcao)));
    totalVagas('st-vagas-mb', exMB, ['moto', 'bike'], 'calc-vagas-mb-total-exig', 'calc-vagas-mb-total-ofer');
    txt('calc-vagas-carga-exig', `NO MÍNIMO ${RV.cargaDescargaMin} ${RV.cargaDescargaMin === 1 ? 'VAGA' : 'VAGAS'}`);
    const sCarga = setStatus('st-vagas-carga', est(int('inp-vagas-carga-ofer') >= RV.cargaDescargaMin, vazio('inp-vagas-carga-ofer')));
    // exigências usadas pelo estudo de massa (aba Implantação)
    Object.assign(ctx, { vagasExig: exMorTot + exVisTot, lazerExig, toMaxM2 });

    /* 11. BACIA DE DETENÇÃO */
    const volPluvial = areaLote * REGRAS.BACIA.coeficiente * (toProjPct / 100) * REGRAS.BACIA.multiplicador;
    const volTotal = volPluvial + permDeficit;
    txt('calc-bacia-vol-pluvial', fmt(volPluvial, 4) + ' m³');
    txt('calc-bacia-vol-total', fmt(volTotal, 4) + ' m³');
    // com duas medidas digitadas, a terceira = volume ÷ (produto das duas); com menos, nada a calcular
    const mb = manuais('bacia').filter(id => BACIA.includes(id)), [da, db] = mb.map(num);
    const auto = mb.length === 2 ? BACIA.find(id => !mb.includes(id)) : null;
    const terceira = da > 0 && db > 0 ? String(Math.round(volTotal / (da * db) * 100) / 100) : '';
    BACIA.forEach(id => mostrarModo(id, mb.includes(id) ? 'manual' : id === auto ? 'auto' : '', terceira));

    /* 12. FAIXA DE ACÚMULO (AGETRAN; REGRAS.FAIXA_ACUMULO) */
    const ac = faixaAcumulo(exAuto);
    Object.assign(ctx, { acumuloPista: ac.pistaM });
    const sAcumulo = ac.status;

    /* 13. RESÍDUOS (TR S1002): volume de cada compartimento = massa diária / massa específica x intervalo entre coletas;
       área exigida = volume / altura máxima de empilhamento (campo do painel; padrão 1,20 m) */
    const RR = REGRAS.RESIDUOS;
    document.querySelectorAll('.res-validar').forEach(e => { e.hidden = normaConferida('tr-s1002'); });   // aviso até o TR ser conferido (normas.js)
    txt('calc-res-uhs', String(uhs));
    // população (TR S1002): soma das UHs de cada tipologia x (quartos + 1); linha automática = todas as UHs do empreendimento
    if (tiposRes.auto && tiposRes.linhas[0] && tiposRes.linhas[0].u !== uhs) {
        tiposRes.linhas[0].u = uhs;
        const el = document.querySelector('[data-tu="0"]');
        if (el && el !== document.activeElement) el.value = uhs;
        guardarTiposRes();
    }
    const tipos = tiposRes.linhas.map(l => [l.q, l.u]).filter(([, u]) => u > 0);
    const uhsTipos = tipos.reduce((s, [, u]) => s + u, 0);
    const quartosTipos = tipos.reduce((s, [q, u]) => s + q * u, 0);
    txt('calc-res-soma-tipos', uhsTipos ? `${uhsTipos} UHs • ${quartosTipos} quartos • ${tipos.reduce((s, [q, u]) => s + u * (q + 1), 0)} hab.` : 'tipologias não informadas');
    const pop = valorResiduo('inp-res-moradores', tipos.reduce((s, [q, u]) => s + u * (q + 1), 0));
    const massa = pop * num('inp-res-taxa-hab'), fOrg = Math.min(100, Math.max(0, num('inp-res-pct-org'))) / 100;
    const modelo = RR.modelos[$('inp-res-modelo').value] || RR.modelos[2], util = num('inp-res-altura-util') > 0 ? num('inp-res-altura-util') : RR.alturaUtil;
    txt('calc-res-org-util', fmt(util)); txt('calc-res-rec-util', fmt(util));
    const compRes = (fr, rho, dias) => { const diario = rho > 0 ? massa * fr / rho : 0; return { massa: massa * fr, diario, vol: diario * dias, area: diario * dias / util }; };
    const org = compRes(fOrg, num('inp-res-ro'), int('inp-res-dias-org')), rec = compRes(1 - fOrg, num('inp-res-rr'), int('inp-res-dias-rec'));
    const resOrg = org.area, resRec = rec.area;
    txt('calc-res-massa', `${fmt(massa, 1)} kg/dia`);
    txt('calc-res-org-exig', fmt(resOrg) + ' m²');
    txt('calc-res-rec-exig', fmt(resRec) + ' m²');
    txt('calc-res-org-vol', `${fmt(org.vol * 1000, 0)} L`);
    txt('calc-res-rec-vol', `${fmt(rec.vol * 1000, 0)} L`);
    const semRes = (semUhs && !uhsTipos) || algumVazio('inp-res-taxa-hab', 'inp-res-pct-org', 'inp-res-ro', 'inp-res-rr', 'inp-res-dias-org', 'inp-res-dias-rec');
    // projeto: largura (frente) x comprimento de cada compartimento; desenhado na planta (Compartimentos) = medidas de lá
    // sugestão em cinza (só para o desenho vir pronto; não entra na análise): orgânicos C = 1,50 e L pela área exigida;
    // recicláveis com o mesmo L e C pela área exigida (arredondados para cima, de 5 em 5 cm)
    const acima = v => Math.ceil(v * 20 - 1e-9) / 20, sL = org.area > 0 ? acima(org.area / RR.sugestaoC) : 1.0;
    sugestaoAbrigo = { org: { C: RR.sugestaoC, L: sL }, rec: { C: rec.area > 0 ? acima(rec.area / sL) : RR.sugestaoC, L: sL } };
    ['org', 'rec'].forEach(k => { $(`inp-res-${k}-larg`).placeholder = fmt(sugestaoAbrigo[k].C); $(`inp-res-${k}-comp`).placeholder = fmt(sugestaoAbrigo[k].L); });
    // medidas: do desenho do abrigo (abrigo.js) > de um cômodo "Abrigo..." da planta dos Compartimentos > digitadas
    const abPlanta = lerJson($('inp-abrigo-planta').value) || {}, abDesenho = abrigoDesenhado() ? medidasDoDesenho() : {};
    const projRes = (k, c) => {
        const de = abDesenho[k], cp = abPlanta[k];
        const pl = de ? { larg: de.C, comp: de.L, nome: de.nome, origem: 'do desenho do abrigo (abaixo)' }
                 : cp ? { ...cp, origem: `do cômodo "${cp.nome}" da planta (Compartimentos)` } : null;
        ['larg', 'comp'].forEach(d => {
            const el = $(`inp-res-${k}-${d}`);
            if (pl) el.value = String(Math.round(pl[d] * 100) / 100);
            el.readOnly = !!pl;
            el.title = pl ? `Medida ${pl.origem}` : '';
        });
        const ve = $(`inp-res-${k}-vent`), ventDesenho = de && de.vent;        // ventilação: soma das janelas do desenho
        if (ventDesenho) ve.value = String(ventDesenho);
        ve.readOnly = !!ventDesenho;
        ve.title = ventDesenho ? 'Soma das janelas (largura × altura) do desenho do abrigo' : 'Área da abertura telada projetada (m²)';
        const C = num(`inp-res-${k}-larg`), L = num(`inp-res-${k}-comp`), area = de && de.area > 0 ? de.area : C * L;   // C: frente • L: profundidade (polígono: área dele)
        $(`inp-res-${k}-proj`).value = area ? String(Math.round(area * 10000) / 10000) : '';
        txt(`calc-res-${k}-area`, `${fmt(area)} m²` + (area ? ` • ${fmt(area * util * 1000, 0)} L` : '') + (de && de.area > 0 ? (de.n > 1 ? ` (${de.n} compartimentos)` : ' (polígono)') : ''));
        txt(`calc-res-${k}-cmin`, C > 0 && !semRes ? `com C = ${fmt(C)} m: L mín. ${fmt(Math.ceil(c.area / C * 100) / 100)} m` : '');
        document.querySelector(`[data-res-planta="${k}"]`).hidden = !pl;
        return { L, C, area, planta: pl && pl.nome };
    };
    const pOrg = projRes('org', org), pRec = projRes('rec', rec);
    const sResOrg = setStatus('st-res-org', est(pOrg.area >= resOrg - 1e-9, semRes || !pOrg.area));
    const sResRec = setStatus('st-res-rec', est(pRec.area >= resRec - 1e-9, semRes || !pRec.area));
    // ventilação (TR, item 5.2.6): abertura telada de cada compartimento ≥ 1/20 da área do seu piso, nunca menos de 0,20 m²
    const pisoRes = pOrg.area + pRec.area;
    const ventRes = k => {
        const area = (k === 'org' ? pOrg : pRec).area, exig = Math.max(area * RR.ventilacao.fracao, RR.ventilacao.minimo);
        txt(`calc-res-${k}-vent`, `${fmt(exig)} m²`);
        return { exig, s: setStatus(`st-res-${k}-vent`, est(num(`inp-res-${k}-vent`) >= exig - 1e-9, !area || vazio(`inp-res-${k}-vent`))) };
    };
    const vOrg = ventRes('org'), vRec = ventRes('rec');
    const linhaRes = (nome, c, dias) => `${nome}: ${fmt(c.massa, 1)} kg/dia ÷ massa específica = ${fmt(c.diario * 1000, 0)} L/dia × ${dias} dias = ${fmt(c.vol * 1000, 0)} L ÷ ${fmt(util)} m de altura máxima de empilhamento = ${fmt(c.area)} m²`;
    html('res-memoria', semRes ? '' : [
        `População: ${pop} hab. (${manuais('res').includes('inp-res-moradores') ? 'informada'
            : uhsTipos ? tipos.map(([q, u]) => `${u} UHs de ${q} quarto${q > 1 ? 's' : ''} × ${q + 1}`).join(' + ') : 'sem UHs'}) × ${fmt(num('inp-res-taxa-hab'), 2)} kg/hab·dia = ${fmt(massa, 1)} kg/dia`,
        ...(uhsTipos && uhs && uhsTipos !== uhs ? [`Atenção: a soma das tipologias (${uhsTipos} UHs) difere das UHs do empreendimento (${uhs}).`] : []),
        linhaRes('Rejeitos/orgânicos', org, int('inp-res-dias-org')), linhaRes('Recicláveis', rec, int('inp-res-dias-rec')),
        `Ventilação (item 5.2.6): abertura telada de cada compartimento ≥ 1/20 da área do seu piso, mínimo ${fmt(RR.ventilacao.minimo)} m²: rejeitos/orgânicos ${fmt(vOrg.exig)} m² • recicláveis ${fmt(vRec.exig)} m². Fonte: ${RR.fonte}.`
    ].map(l => `<div>${escHtml(l)}</div>`).join(''));
    html('res-desenho', pOrg.area && pRec.area ? desenhoAbrigo(pOrg, pRec, { modelo, util, vent: [vOrg.exig, vRec.exig], pd: num('inp-res-pd') || 2.5, soCortes: abrigoDesenhado() }) : '');
    semearAbrigo();                                    // sem desenho: o editor acompanha as medidas digitadas (abrigo.js)

    /* RESUMO (resumo.js) */
    const clamp = (a, ref) => ref > 0 ? Math.round(Math.min(100, Math.max(0, a / ref * 100)) * 10) / 10 : 100;
    const resProj = pisoRes;
    const semZonTxt = 'informe bairro e área do lote';
    renderKpis([
        { l: 'UNIDADES (UH)', v: String(uhs), m: !temVia ? 'informe a largura do viário' : sUhs === 'fail' ? `exige via ≥ ${viaUH}` : Number.isFinite(limiteUH) ? `máx. ${limiteUH} na via` : 'sem limite na via', p: clamp(uhs, limiteUH), s: sUhs },
        { l: 'OCUPAÇÃO (TO)', v: fmt(toProjPct) + '%', m: b ? `máx. ${fmt(b.to * 100)}%` : semZonTxt, p: clamp(aoTotal, toMaxM2), s: sTO },
        { l: 'APROVEITAMENTO (CA)', v: fmt(caProj, 2), m: b ? `básico ${fmt(b.caBas, 1)} • máx. ${fmt(b.caMax, 1)}` : semZonTxt, p: b ? clamp(caProj, b.caMax) : 0, s: sCA },
        { l: 'ELEVAÇÃO (IE)', v: fmt(ieProj, 2), m: b ? `máx. ${ieTxt(b.ie)}` + (b.ieOodc !== b.ie ? ` • c/ OODC ${ieTxt(b.ieOodc)}` : '') : semZonTxt, p: b && b.ie != null ? clamp(ieProj, b.ie) : 0, s: sIE },
        { l: 'PERMEABILIDADE', v: fmt(permProjPct) + '%', m: amb ? `mín. ${fmt(amb.permMin)}%` : semZonTxt, p: clamp(permProjM2, permExigM2), s: sPerm },
        { l: 'ÁREA DE LAZER', v: fmt(lazerTotal) + ' m²', m: lazerDispensada ? `não exigida (< ${RL.aPartirDeUHs} UHs)` : `mín. ${fmt(lazerExig)} m²`, p: clamp(lazerTotal, lazerExig), s: sLazer },
        { l: 'VAGAS MORADORES', v: String(ofer('morador-comum', 'morador-pcd')), m: `mín. ${exMorTot}`, p: clamp(ofer('morador-comum', 'morador-pcd'), exMorTot), s: sVagasMor },
        { l: 'ABRIGO DE RESÍDUOS', v: fmt(resProj) + ' m²', m: `mín. ${fmt(resOrg + resRec)} m²`, p: clamp(resProj, resOrg + resRec), s: pior([sResOrg, sResRec, vOrg.s, vRec.s]) }
    ]);
    return [
        { id: 'row-unidades-habitacionais', inp: 'inp-uhs', s: sUhs, nome: sUhs === 'fail' ? `Limite de UHs na Via (exige via ≥ ${viaUH})` : 'Limite de UHs na Via' },
        { id: 'row-quadro-areas', inp: idTp(0, 'aptos'), s: sAptos, nome: 'UHs: Tipologias (Blocos × Pavimentos × Apartamentos)', rot: 'CONFERIR' },
        { id: 'row-lazer', inp: 'inp-lazer-construida', s: sLazer, nome: 'Área de Lazer' },
        { id: 'row-permeabilidade', inp: 'inp-perm-proj-m2', s: sPerm, nome: sPerm === 'warn' ? 'Taxa de Permeabilidade (Compensar)' : 'Taxa de Permeabilidade' },
        { id: 'row-taxa-ocupacao', inp: idTp(0, 'acTerreo'), s: sTO, nome: 'Taxa de Ocupação (TO)' },
        { id: 'row-coeficiente-aproveitamento', inp: idTp(0, 'acTipo'), s: sCA, nome: sCA === 'warn' ? 'Coeficiente de Aproveitamento (Requer OODC)' : 'Coeficiente de Aproveitamento (CA)' },
        { id: 'row-indice-elevacao', inp: idTp(0, 'torres'), s: sIE, nome: sIE === 'warn' ? 'Índice de Elevação (Requer OODC)' : 'Índice de Elevação (IE)' },
        { id: 'row-vagas', inp: 'inp-vagas-morador-comum-ofer', s: sVagasMor, nome: 'Vagas para Moradores' },
        { id: 'row-vagas', inp: 'inp-vagas-vis-comum-ofer', s: sVagasVis, nome: 'Vagas para Visitantes' },
        { id: 'row-vagas', inp: 'inp-vagas-moto-ofer', s: sMoto, nome: 'Vagas para Motos' },
        { id: 'row-vagas', inp: 'inp-vagas-bike-ofer', s: sBike, nome: 'Vagas para Bicicletas' },
        { id: 'row-vagas', inp: 'inp-vagas-carga-ofer', s: sCarga, nome: 'Vaga de Carga e Descarga' },
        { id: 'row-faixa-acumulo', inp: 'inp-acumulo-par', s: sAcumulo, nome: 'Faixa de Acúmulo' },
        { id: 'row-abrigo-residuos', inp: 'inp-res-org-larg', s: sResOrg, nome: 'Abrigo de Resíduos (Orgânicos)' },
        { id: 'row-abrigo-residuos', inp: 'inp-res-rec-larg', s: sResRec, nome: 'Abrigo de Resíduos (Recicláveis)' },
        { id: 'row-abrigo-residuos', inp: 'inp-res-org-vent', s: vOrg.s, nome: 'Abrigo de Resíduos: ventilação (Orgânicos)' },
        { id: 'row-abrigo-residuos', inp: 'inp-res-rec-vent', s: vRec.s, nome: 'Abrigo de Resíduos: ventilação (Recicláveis)' }
    ];
}

/* NÚMERO DE UHs no Imóvel (CARACTERÍSTICAS BÁSICAS DO EMPREENDIMENTO) = UHs daqui: um preenche o outro; o projeto guarda só o daqui */
document.addEventListener('input', e => {
    const par = { 'inp-uhs': 'inp-uhs-imovel', 'inp-uhs-imovel': 'inp-uhs' }[e.target.id];
    if (par) $(par).value = e.target.value;
});

/* FAIXA DE ACÚMULO (AGETRAN): veículos = vagas de automóvel oferecidas (sem elas, as exigidas) x 3%, para cima.
   O usuário escolhe as pistas (cada uma com acesso próprio de 3,00 m) e os veículos perpendiculares por pista (no portão);
   os paralelos por pista completam o total (ou são digitados). Comprimento na testada pelo padrão do escritório (REGRAS...desenho). */
function faixaAcumulo(exAuto) {
    const R = REGRAS.FAIXA_ACUMULO, D = R.desenho;
    const oferAuto = ['morador-comum', 'morador-pcd', 'vis-comum', 'vis-pcd', 'vis-idoso'].reduce((s, k) => s + int(`inp-vagas-${k}-ofer`), 0);
    const base = oferAuto || exAuto, n = arredCima(base * R.veiculosPorVaga), semDado = n === 0;
    const outro = $('inp-acumulo-pistas').value === 'N';
    $('inp-acumulo-pistas-n').classList.toggle('hidden', !outro);
    const pistas = Math.max(1, (outro ? int('inp-acumulo-pistas-n') : int('inp-acumulo-pistas')) || R.pistasPadrao);
    const perp = vazio('inp-acumulo-perp') ? R.perpendicularesPorPista : Math.max(0, int('inp-acumulo-perp'));
    const parExig = Math.max(0, Math.ceil(n / pistas) - perp);                 // paralelos por pista que completam o total
    const par = vazio('inp-acumulo-par') ? parExig : Math.max(0, int('inp-acumulo-par'));
    const total = pistas * (par + perp), pistaM = par * R.comprimentoVeiculo;
    const parMin = Math.ceil(Math.ceil(n / pistas) * R.paraleloMin);           // menor comprimento: até 50% perpendiculares
    const viaPublica = $('inp-acumulo-divisa').value === 'VIA';
    // rebaixos (Art. 39, VI): no máximo 12 m cada; acima disso, fracionados com 4,80 m entre eles
    const entrada = D.desaceleracaoPorPista * pistas, saida = D.saidaPorPista * pistas;
    const nRebaixos = v => Math.max(1, Math.ceil(v / R.rebaixoMaxComprimento - 1e-9)), nE = nRebaixos(entrada), nS = nRebaixos(saida);
    const entreRebaixos = (nE - 1 + nS - 1) * R.rebaixoEntre;
    const testadaPara = parPista => D.portaoPorFaixa * (pistas + 1) + D.manobra + parPista * R.comprimentoVeiculo
        + entrada + entreRebaixos + (viaPublica ? R.distanciaEsquina : 0);
    const frentes = typeof ladosDoTerreno === 'function' ? ladosDoTerreno().filter(l => l.tipo === 'frente').map(l => l.comprimento) : [];
    const testada = frentes.length ? Math.max(...frentes) : 0;                    // a faixa corre ao longo de um lado de frente
    const rebaixo = entrada + saida;

    document.querySelectorAll('.acu-validar').forEach(e => { e.hidden = normaConferida('agetran'); });
    $('inp-acumulo-perp').placeholder = String(R.perpendicularesPorPista);
    $('inp-acumulo-par').placeholder = String(parExig);
    txt('calc-acumulo-base', base ? `${fmt(R.veiculosPorVaga * 100, 0)}% DE ${base} VAGAS ${oferAuto ? 'OFERECIDAS' : 'EXIGIDAS'}` : 'SEM VAGAS DE AUTOMÓVEL');
    txt('calc-acumulo-veiculos-exig', String(n));
    txt('calc-acumulo-veiculos-proj', semDado ? '-' : String(total));
    txt('calc-acumulo-pistas-exig', `${fmt(R.larguraPista)} m CADA`);
    txt('calc-acumulo-perp-exig', `MÍN. ${R.perpendicularesPorPista} POR PISTA`);
    txt('calc-acumulo-par-exig', semDado ? '-' : `${parExig} POR PISTA`);
    txt('calc-acumulo-pista-exig', semDado ? '-' : fmt(parExig * R.comprimentoVeiculo) + ' m');
    txt('calc-acumulo-pista-proj', semDado ? '-' : fmt(pistaM) + ' m');
    txt('calc-acumulo-divisa-exig', `+ ${fmt(R.distanciaEsquina)} m SE VIA PÚBLICA`);
    txt('calc-acumulo-comprimento-exig', semDado ? '-' : `MÍN. ${fmt(testadaPara(parMin))} m`);
    txt('calc-acumulo-comprimento-proj', semDado ? '-' : fmt(testadaPara(par)) + ' m');
    txt('calc-acumulo-testada', testada ? `testada do lote: ${fmt(testada)} m` : 'testada do lote: marque a FRENTE no mapa (aba Imóvel)');
    const pedacos = (v, k) => `${fmt(v)} m` + (k > 1 ? ` (${k} REBAIXOS)` : '');
    txt('calc-acumulo-rebaixo-entrada-exig', `ATÉ ${fmt(R.rebaixoMaxComprimento)} m CADA`);
    txt('calc-acumulo-rebaixo-saida-exig', `ATÉ ${fmt(R.rebaixoMaxComprimento)} m CADA`);
    txt('calc-acumulo-rebaixo-entrada-proj', semDado ? '-' : pedacos(entrada, nE));
    txt('calc-acumulo-rebaixo-saida-proj', semDado ? '-' : pedacos(saida, nS));
    txt('calc-acumulo-rebaixo-exig', testada ? `ATÉ ${fmt(R.rebaixoMaxTestada * testada)} m` : `ATÉ ${fmt(R.rebaixoMaxTestada * 100, 0)}% DA TESTADA`);
    txt('calc-acumulo-rebaixo-proj', semDado ? '-' : `${fmt(rebaixo)} m`);

    const status = pior([
        setStatus('st-acumulo-veiculos', est(total >= n, semDado)),
        setStatus('st-acumulo-perp', est(perp >= R.perpendicularesPorPista, semDado)),
        setStatus('st-acumulo-par', est(pistas * par >= R.paraleloMin * total - 1e-9, semDado)),
        setStatus('st-acumulo-comprimento', est(testadaPara(par) <= testada + 1e-9, semDado || !testada)),
        setStatus('st-acumulo-rebaixo', est(rebaixo <= R.rebaixoMaxTestada * testada + 1e-9, semDado || !testada))
    ]);
    return { status, pistaM: semDado ? 0 : pistaM };
}

MODULO('empreendimento', {
    aoAbrir: () => avisarAbrigo({ tipo: 'enquadrar' }),  // o desenho do abrigo estava oculto: reenquadra (abrigo.js)
    iniciar() { initQuadro(); padroesResiduos(); lerTiposRes(); },
    calcular: calcularEmpreendimento,
    pronto() { initRecuos(); },
    carregarCampos(campos) {
        $('inp-uhs-imovel').value = $('inp-uhs').value;
        lerTiposRes(campos);                           // UHs por tipologia do abrigo (linhas)
        html('res-planta-abrigo', ''); recarregarAbrigo();       // desenho do abrigo do projeto aberto (abrigo.js)
        ['org', 'rec'].forEach(k => {                  // projetos antigos: só a área -> largura 1,00 m e comprimento = área
            const a = parseFloat(campos[`inp-res-${k}-proj`]);
            if (a > 0 && !(`inp-res-${k}-larg` in campos)) { $(`inp-res-${k}-larg`).value = '1'; $(`inp-res-${k}-comp`).value = String(a); }
        });
        carregarQuadro(campos);                        // tipologias e linhas livres do quadro de áreas (quadro_areas.js)
        padroesResiduos();
    },
    aoAtualizarPendencias: atualizarResumo             // painel RESUMO DA ANÁLISE (resumo.js)
});
