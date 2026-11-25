/* UP! Urban Planning — aba PERFIL POPULACIONAL: os setores censitários do IBGE (2010 e 2022) num raio em volta do lote em análise.
   Método da planilha MS-CGR_BASE_2010_2022 (aba AREA_DE_ESTUDO): Universo (contagem) e amostra (percentuais estimados, sem a
   margem de erro, que fica na planilha); renda corrigida pelo IPCA (REGRAS.CENSO.ipca); pirâmide etária por sexo:
   • área: soma dos setores que tocam o raio (inteiros) ou proporcional à parte de cada setor dentro do raio;
     setor com valor vazio (sigilo do IBGE, X) fica fora daquela soma;
   • projeção: valor 2022 × (1 + TMGCA)^(ano − 2022), população e domicílios com taxas próprias (REGRAS.CENSO); área constante;
   • PROJETO: pessoas = unidades × habitantes por unidade; domicílios = unidades; faixas etárias pela distribuição projetada.
   Os setores (dados/<cidade>/censo/SETORES_<ano>.js, ferramentas/gerar_censo.py) só são baixados ao abrir a aba. */
'use strict';

const ANOS_CENSO = ['2010', '2022'];
const SETORES_CENSO = {};                                   // ano -> { campos, features } (CENSO_SETORES, chamado pelo arquivo)
function CENSO_SETORES(ano, dados) { SETORES_CENSO[ano] = dados; }
const carregarCenso = () => Promise.all(ANOS_CENSO.map(a => carregarScript(`dados/${CLIENTE.cidade}/censo/SETORES_${a}.js`)));

const FAIXAS_IDADE = [['T_00_04', '0 a 4'], ['T_05_09', '5 a 9'], ['T_10_14', '10 a 14'], ['T_15_19', '15 a 19'], ['T_20_24', '20 a 24'], ['T_25_29', '25 a 29'],
                      ['T_30_39', '30 a 39'], ['T_40_49', '40 a 49'], ['T_50_59', '50 a 59'], ['T_60_69', '60 a 69'], ['T_70+', '70 ou mais']];
// amostra (estimativas; 2010 em parte pelo Universo): percentual = soma de X / soma de N (ferramentas/gerar_censo.py)
const ITENS_AMOSTRA = [
    ['POSSE_PROPRIO_QUITADO', 'Domicílios próprios já pagos (% dos DPPO)'], ['POSSE_PROPRIO_PAGANDO', 'Domicílios próprios ainda pagando (% dos DPPO)'],
    ['POSSE_ALUGADO', 'Domicílios alugados (% dos DPPO)'], ['POSSE_CEDIDO', 'Domicílios cedidos (% dos DPPO)'], ['POSSE_OUTRA', 'Outra condição de ocupação (% dos DPPO)'],
    ['INSTRUCAO_SEM_INSTR_FUND_INC', '25+ anos sem instrução / fundamental incompleto (%)'], ['INSTRUCAO_FUND_COMP_MEDIO_INC', '25+ anos fundamental completo / médio incompleto (%)'],
    ['INSTRUCAO_MEDIO_COMP_SUP_INC', '25+ anos médio completo / superior incompleto (%)'], ['INSTRUCAO_SUPERIOR_COMP', '25+ anos superior completo (%)'],
    ['CONJUGAL_VIVE_EM_UNIAO', '10+ anos vivem com cônjuge ou companheiro(a) (%)'], ['CONJUGAL_NAO_VIVE_EM_UNIAO', '10+ anos não vivem com cônjuge ou companheiro(a) (%)']];
const SEXO_IDADE = ['H', 'M'].flatMap(x => FAIXAS_IDADE.map(([c]) => x + c.slice(1)));        // H_00_04 ... M_70+
const SOMADOS_CENSO = ['AREA_HA', 'POP_T', 'POP_H', 'POP_M', ...FAIXAS_IDADE.map(f => f[0]), ...SEXO_IDADE, 'MOR_DPPO', 'DPPO', 'DPP_VAGO', 'DPP_USO_OCASIONAL', 'DOM_PART',
                       'DPPO_CASA', 'DPPO_CASA_VILA_COND', 'DPPO_APARTAMENTO', ...[...ITENS_AMOSTRA.map(i => i[0]), 'RENDA_PC'].flatMap(i => [`AM_${i}_X`, `AM_${i}_N`])];

/* Soma de um ano na área: { n (setores), sigilo (setores sem população), v: { campo: soma }, renda (média ponderada pelos responsáveis), ids } */
// área null: a cidade inteira; soUrbano: só os setores urbanos (SITUACAO 1 a 3, nos dois censos)
function somarAno(ano, area, proporcional, soUrbano = false) {
    const D = SETORES_CENSO[ano], i = Object.fromEntries(D.campos.map((c, k) => [c, k])), [x0, y0, x1, y1] = area ? turf.bbox(area) : [-180, -90, 180, 90];
    const r = { n: 0, sigilo: 0, v: Object.fromEntries(SOMADOS_CENSO.map(c => [c, 0])), renda: null, feicoes: [] };
    let rendaSoma = 0, rendaPeso = 0;
    D.features.forEach(f => {
        const [fx0, fy0, fx1, fy1] = f.bbox ??= turf.bbox(f);
        if (soUrbano && !['1', '2', '3'].includes(String(f.properties.a[i.SITUACAO]))) return;
        if (area && (fx0 > x1 || fx1 < x0 || fy0 > y1 || fy1 < y0 || !turf.booleanIntersects(area, f))) return;
        let peso = 1;
        if (proporcional && area) {
            const parte = areaComum(area, f) / turf.area(f);
            if (!(parte > 0)) return;
            peso = Math.min(1, parte);
        }
        const a = f.properties.a;
        r.n++; r.feicoes.push(f);
        if (a[i.POP_T] == null) r.sigilo++;
        SOMADOS_CENSO.forEach(c => { if (i[c] != null && a[i[c]] != null) r.v[c] += a[i[c]] * peso; });
        if (a[i.MEDIA_REND_RESP] != null && a[i.RESP_DPPO] != null) { rendaSoma += a[i.MEDIA_REND_RESP] * a[i.RESP_DPPO] * peso; rendaPeso += a[i.RESP_DPPO] * peso; }
    });
    r.renda = rendaPeso > 0 ? rendaSoma / rendaPeso : null;
    return r;
}

/* Área de estudo do lote em análise e as somas dos dois anos (refeitas só quando o terreno, o raio ou o critério mudam) */
let estudoPop = { chave: null, estado: 'vazio', area: null, anos: null }, cidadeUrbana = null;
async function calcularEstudo(raio, proporcional) {
    const t = terrenoGeoJSON();
    const chave = t ? JSON.stringify(t.geometry.coordinates) + '|' + raio + '|' + proporcional : null;
    if (chave === estudoPop.chave) return;
    if (!t || !window.turf) { estudoPop = { chave, estado: 'sem-terreno', area: null, anos: null }; return; }
    estudoPop = { chave, estado: 'carregando', area: null, anos: null };
    try {
        await carregarCenso();
        const area = turf.buffer(t, raio, { units: 'meters' });
        const anos = Object.fromEntries(ANOS_CENSO.map(a => [a, somarAno(a, area, proporcional)]));
        cidadeUrbana ??= Object.fromEntries(ANOS_CENSO.map(a => [a, somarAno(a, null, false, true)]));      // Campo Grande urbano, uma vez
        if (estudoPop.chave === chave) estudoPop = { chave, estado: 'pronto', area, anos };
    } catch (e) {
        if (estudoPop.chave === chave) estudoPop = { chave, estado: 'erro', area: null, anos: null };
    }
    schedule();
}

/* Camada no mapa: o raio e os setores 2022 que entraram */
let camadaPop = null;
function desenharEstudoNoMapa(mostrar) {
    if (typeof map === 'undefined' || !map) return;
    if (camadaPop) { map.removeLayer(camadaPop); camadaPop = null; }
    if (!mostrar || estudoPop.estado !== 'pronto') return;
    camadaPop = L.layerGroup([
        L.geoJSON({ type: 'FeatureCollection', features: estudoPop.anos['2022'].feicoes }, { style: { color: '#2563EB', weight: 1.5, fillColor: '#2563EB', fillOpacity: 0.08 }, interactive: false, pmIgnore: true }),
        L.geoJSON(estudoPop.area, { style: { color: '#1D4ED8', weight: 2.5, dashArray: '8 6', fill: false }, interactive: false, pmIgnore: true })
    ]).addTo(map);
}

const numPop = (id, padrao) => { const v = parseBR(($(id) || {}).value || ''); return Number.isFinite(v) && v > 0 ? v : padrao; };
const fmtInt = v => v == null || !Number.isFinite(v) ? '-' : fmt(Math.round(v), 0);
const fmtVar = (a, b) => a > 0 && Number.isFinite(b) ? (b / a - 1) : null;

function renderPopulacao(ctx) {
    const R = REGRAS.CENSO, anoAtual = new Date().getFullYear();
    const raio = numPop('inp-pop-raio', R.raio), proporcional = $('inp-pop-criterio').value === 'proporcional';
    const ano = Math.round(numPop('inp-pop-ano', anoAtual + R.horizonte));
    const tp = ($('inp-pop-tmgca-pop').value.trim() ? parseBR($('inp-pop-tmgca-pop').value) / 100 : R.tmgcaPop);
    const td = ($('inp-pop-tmgca-dom').value.trim() ? parseBR($('inp-pop-tmgca-dom').value) / 100 : R.tmgcaDom);
    $('inp-pop-raio').placeholder = fmt(R.raio, 0) + ' m';
    $('inp-pop-ano').placeholder = String(anoAtual + R.horizonte);
    $('inp-pop-tmgca-pop').placeholder = fmt(R.tmgcaPop * 100, 4) + '% (município)';
    $('inp-pop-tmgca-dom').placeholder = fmt(R.tmgcaDom * 100, 3) + '% (município)';
    $('inp-pop-uhs').placeholder = ctx.uhs > 0 ? fmt(ctx.uhs, 0) + ' (aba Projeto)' : '0';
    // os setores só são baixados com a aba aberta (ou depois de já abertos uma vez)
    const abertas = ['tab-populacao', 'tab-perfilemp', 'tab-equipamentos'].some(id => $(id) && !$(id).classList.contains('hidden'));
    if (abertas || ANOS_CENSO.every(a => SETORES_CENSO[a])) calcularEstudo(raio, proporcional);
    desenharEstudoNoMapa($('inp-pop-mapa').value !== 'nao');

    const E = estudoPop;
    faixaSituacao('txt-pop-situacao', E.estado === 'pronto' ? 'ok' : E.estado === 'erro' ? 'fail' : '', E.estado === 'sem-terreno' || E.estado === 'vazio' ? 'Marque o lote em análise na aba Imóvel: o raio é medido a partir dele.'
        : E.estado === 'carregando' ? 'Buscando os setores censitários no raio...'
        : E.estado === 'erro' ? 'Não foi possível ler os setores censitários (dados/' + CLIENTE.cidade + '/censo/).'
        : `Raio de ${fmt(raio, 0)} m em volta do lote em análise · ${proporcional ? 'setores na proporção da área dentro do raio' : 'setores que tocam o raio, inteiros'}.`);
    const pronto = E.estado === 'pronto', A = pronto ? E.anos : null;
    txt('txt-pop-n2010', pronto ? fmt(A['2010'].n, 0) : '-'); txt('txt-pop-n2022', pronto ? fmt(A['2022'].n, 0) : '-');
    txt('txt-pop-sigilo', pronto ? `${A['2010'].sigilo} · ${A['2022'].sigilo}` : '-');
    const taxa = (a, b) => a > 0 && b > 0 ? Math.pow(b / a, 1 / 12) - 1 : null;
    const tA = pronto ? [taxa(A['2010'].v.POP_T, A['2022'].v.POP_T), taxa(A['2010'].v.DPPO, A['2022'].v.DPPO)] : [null, null];
    txt('txt-pop-tmgca-area', tA.map(t => t == null ? '-' : fmt(t * 100, 2) + '%').join(' · '));
    txt('txt-pop-tmgca-cidade', [tp, td].map(t => fmt(t * 100, 2) + '%').join(' · '));     // a da cidade (ou a digitada) projeta, como na planilha
    if (!pronto) { ['tb-pop', 'pop-idades', 'pop-kpis', 'pop-comp-ocupacao', 'pop-leg-ocupacao', 'pop-comp-instrucao', 'pop-leg-instrucao'].forEach(id => html(id, '')); txt('txt-pop-projeto', '-'); txt('txt-pop-nota', ''); return; }

    // projeção (ano) e empreendimento (PROJETO), como na aba AREA_DE_ESTUDO da planilha
    const v10 = A['2010'].v, v22 = A['2022'].v, fp = Math.pow(1 + tp, ano - 2022), fd = Math.pow(1 + td, ano - 2022);
    const proj = {}; SOMADOS_CENSO.forEach(c => { proj[c] = v22[c] * (/^(DPP|DOM|DPPO)/.test(c) ? fd : c === 'AREA_HA' ? 1 : fp); });
    const habDomProj = proj.DPPO > 0 ? proj.MOR_DPPO / proj.DPPO : null;
    const uhs = Math.round(numPop('inp-pop-uhs', ctx.uhs > 0 ? ctx.uhs : 0)), hab = numPop('inp-pop-hab', habDomProj || 0), pessoas = uhs * hab;
    $('inp-pop-hab').placeholder = habDomProj ? fmt(habDomProj, 2) + ' (da área, projetado)' : '';
    txt('txt-pop-projeto', uhs > 0 ? `${fmtInt(pessoas)} pessoas (${fmt(uhs, 0)} UHs × ${fmt(hab, 2)})` : 'informe as UHs');
    const prj = { POP_T: pessoas, MOR_DPPO: pessoas, DPPO: uhs, DOM_PART: uhs, DPP_VAGO: 0, DPP_USO_OCASIONAL: 0, AREA_HA: 0 };
    FAIXAS_IDADE.forEach(([c]) => { prj[c] = proj.POP_T > 0 ? pessoas * proj[c] / proj.POP_T : 0; });
    const total = c => proj[c] + (prj[c] || 0);

    const linhas = [
        ['grupo', 'POPULAÇÃO'],
        ['População total', 'POP_T'],
        ['População em domicílios particulares permanentes', 'MOR_DPPO'],
        ...FAIXAS_IDADE.map(([c, r]) => [`De ${r} anos`, c]),
        ['grupo', 'DOMICÍLIOS'],
        ['Domicílios particulares permanentes ocupados', 'DPPO'],
        ['Domicílios vagos', 'DPP_VAGO'],
        ['Domicílios de uso ocasional', 'DPP_USO_OCASIONAL'],
        ['Domicílios particulares (total)', 'DOM_PART'],
        ['Apartamentos (domicílios ocupados)', 'DPPO_APARTAMENTO'],
        ['Média de habitantes por domicílio', 'hab'],
        ['grupo', 'ÁREA E RENDA'],
        ['Setores censitários', 'n'],
        ['Área dos setores (ha)', 'AREA_HA'],
        ['Densidade (habitantes por hectare)', 'dens'],
        ['Renda média do responsável (R$ nominais do censo)', 'renda'],
        [`Renda média do responsável (R$ de ${R.ipca.mes}, IPCA)`, 'rendaIpca'],
        ['grupo', 'AMOSTRA (estimativas do IBGE por setor; percentuais)'],
        ...ITENS_AMOSTRA.map(([c, r]) => [r, 'am:' + c]),
        ['Renda domiciliar per capita (R$ nominais do censo)', 'rendaPc'],
        [`Renda domiciliar per capita (R$ de ${R.ipca.mes}, IPCA)`, 'rendaPcIpca'],
        ['grupo', 'PIRÂMIDE ETÁRIA (% da população, por sexo)'],
        ...['H', 'M'].flatMap(x => [...FAIXAS_IDADE].reverse().map(([c, r]) => [`${x === 'H' ? 'Homens' : 'Mulheres'} · ${r}`, 'px:' + x + c.slice(1)]))
    ];
    const pct = (v, c) => v.POP_T > 0 ? v[c] / v.POP_T : 0;
    const am = (v, c) => v[`AM_${c}_N`] > 0 ? v[`AM_${c}_X`] / v[`AM_${c}_N`] : null;
    const ipca = (x, ano) => x == null ? null : x * R.ipca.indice / (ano === '2010' ? R.ipca.jul2010 : R.ipca.jul2022);
    const col = c => {
        if (c === 'hab') return [v10.MOR_DPPO / v10.DPPO, v22.MOR_DPPO / v22.DPPO, habDomProj, uhs > 0 ? hab : null, (total('MOR_DPPO')) / total('DPPO')];
        if (c === 'dens') return [v10.POP_T / v10.AREA_HA, v22.POP_T / v22.AREA_HA, proj.POP_T / proj.AREA_HA, null, total('POP_T') / proj.AREA_HA];
        if (c === 'renda') return [A['2010'].renda, A['2022'].renda, null, null, null];
        if (c === 'rendaIpca') return [ipca(A['2010'].renda, '2010'), ipca(A['2022'].renda, '2022'), null, null, null];
        if (c === 'rendaPc') return [am(v10, 'RENDA_PC'), am(v22, 'RENDA_PC'), null, null, null];
        if (c === 'rendaPcIpca') return [ipca(am(v10, 'RENDA_PC'), '2010'), ipca(am(v22, 'RENDA_PC'), '2022'), null, null, null];
        if (c.startsWith('am:')) return [am(v10, c.slice(3)), am(v22, c.slice(3)), null, null, null];
        if (c.startsWith('px:')) return [pct(v10, c.slice(3)), pct(v22, c.slice(3)), null, null, null];
        if (c === 'n') return [A['2010'].n, A['2022'].n, null, null, null];
        if (c === 'DPPO_APARTAMENTO') return [v10[c], v22[c], proj[c], null, null];
        return [v10[c], v22[c], proj[c], c === 'AREA_HA' ? null : prj[c] ?? null, c === 'AREA_HA' ? proj[c] : total(c)];
    };
    const fmtCel = (c, v) => v == null || !Number.isFinite(v) ? '-' : c === 'hab' ? fmt(v, 2) : c === 'dens' ? fmt(v, 1)
        : /^renda/.test(c) ? fmtMoeda(v) : /^(am|px):/.test(c) ? fmt(v * 100, 1) + '%' : c === 'AREA_HA' ? fmt(v, 2) : fmtInt(v);
    html('tb-pop', `<thead><tr><th></th><th>2010</th><th>2022</th><th>Variação</th><th>${ano}*</th><th>Projeto</th><th>${ano} + projeto</th></tr></thead><tbody>`
        + linhas.map(([rot, c]) => {
            if (rot === 'grupo') return `<tr class="pop-grupo"><th colspan="7">${c}</th></tr>`;
            const [a10, a22, aP, pj, tot] = col(c), pp = /^(am|px):/.test(c);         // percentuais: variação em pontos percentuais
            const vr = c === 'n' ? null : pp ? (a10 != null && a22 != null ? (a22 - a10) * 100 : null) : fmtVar(a10, a22);
            return `<tr><th>${rot}</th><td>${fmtCel(c, a10)}</td><td>${fmtCel(c, a22)}</td>`
                + `<td class="${vr > 0 ? 'pop-sobe' : vr < 0 ? 'pop-desce' : ''}">${vr == null ? '-' : (vr > 0 ? '+' : '') + fmt(pp ? vr : vr * 100, 1) + (pp ? ' p.p.' : '%')}</td>`
                + `<td class="pop-proj">${fmtCel(c, aP)}</td><td>${fmtCel(c, pj)}</td><td class="pop-proj">${fmtCel(c, tot)}</td></tr>`;
        }).join('') + '</tbody>');
    txt('txt-pop-nota', `Fonte: IBGE, Censos 2010 e 2022, Universo por setor censitário; setores com sigilo (X) ficam fora das somas. `
        + `* Projeção pela TMGCA 2010-2022: população ${fmt(tp * 100, 2)}% a.a. e domicílios ${fmt(td * 100, 2)}% a.a., área constante. `
        + `Projeto: ${fmt(uhs, 0)} unidades × ${fmt(hab, 2)} habitantes; faixas etárias pela distribuição projetada da área. `
        + `A malha dos setores muda entre os censos: compare 2010 e 2022 como o mesmo território (mesmo raio). `
        + `Renda: julho de cada censo; corrigida pelo IPCA (IBGE/SIDRA 1737): × ${fmt(R.ipca.indice / R.ipca.jul2010, 4)} (2010) e × ${fmt(R.ipca.indice / R.ipca.jul2022, 4)} (2022). `
        + `Amostra: em 2022, estimativas por setor (Fay-Herriot calibrado à área de ponderação do IBGE); em 2010, posse e renda pelo Universo e instrução e estado conjugal pela amostra. `
        + `A margem de erro (CV, IC 95%) está na planilha MS-CGR_BASE_2010_2022; uma variação pequena entre os anos pode estar dentro dela.`);

    // indicadores: Campo Grande urbano, a área de estudo e o empreendimento (2022 grande, 2010 embaixo, variação no selo)
    const kpi = (rot, a10, a22, f, ipcaNota) => { const vr = fmtVar(a10, a22);
        return `<div class="pop-kpi"><span>${rot}</span><b>${f(a22)}${vr == null ? '' : `<em class="${vr >= 0 ? 'pop-sobe' : 'pop-desce'}">${vr >= 0 ? '+' : '−'}${fmt(Math.abs(vr) * 100, 1)}%</em>`}</b>`
            + `<small>2010: ${f(a10)}${ipcaNota ? ` · ${R.ipca.mes.replace(/^(\w{3})\w*/, '$1')} (IPCA)` : ''}</small></div>`; };
    const real = v => v == null ? '-' : 'R$ ' + fmt(v, 0);
    const blocoKpi = (titulo, w10, w22, s10, s22) => {                          // w: somas (.v); s: a soma inteira (renda do responsável)
        const hab = w => w.DPPO > 0 ? w.MOR_DPPO / w.DPPO : null, den = w => w.AREA_HA > 0 ? w.POP_T / w.AREA_HA : null;
        return `<div class="pop-bloco"><h4>${titulo}</h4><div class="pop-kpis">`
            + kpi('População total', w10.POP_T, w22.POP_T, fmtInt) + kpi('Habitantes por domicílio', hab(w10), hab(w22), v => v == null ? '-' : fmt(v, 2))
            + kpi('Densidade (hab/ha)', den(w10), den(w22), v => v == null ? '-' : fmt(v, 1))
            + kpi('Renda per capita do domicílio', ipca(am(w10, 'RENDA_PC'), '2010'), ipca(am(w22, 'RENDA_PC'), '2022'), real, true)
            + kpi('Renda média do responsável', ipca(s10.renda, '2010'), ipca(s22.renda, '2022'), real, true) + '</div></div>';
    };
    const C = cidadeUrbana;
    // o empreendimento na área (aba Perfil Empreendimento e Equipamentos): unidades, pessoas, faixas etárias e a área projetada
    ctx.popProjeto = { uhs, hab, pessoas, ano, raio, prj, proj, v10, v22, faixas: FAIXAS_IDADE,
                       c04: Math.round(prj.T_00_04 || 0), c514: Math.round((prj.T_05_09 || 0) + (prj.T_10_14 || 0)) };
    html('pop-kpis', (C ? blocoKpi('Campo Grande (urbano)', C['2010'].v, C['2022'].v, C['2010'], C['2022']) : '')
        + blocoKpi(`Área de estudo (raio de ${fmt(raio, 0)} m)`, v10, v22, A['2010'], A['2022']));

    // pirâmide: % da população do ano por sexo e faixa (homens à esquerda); os censos ligados nos botões; 2010 pequeno ao lado de 2022
    const vis = Object.fromEntries([...document.querySelectorAll('#pop-chips-censo [data-censo]')].map(b => [b.dataset.censo, b.getAttribute('aria-pressed') !== 'false']));
    const maxP = Math.max(...SEXO_IDADE.flatMap(c => [pct(v10, c), pct(v22, c)]), 0.01), ambos = vis['2010'] && vis['2022'];
    const barras = (c, cls) => (vis['2022'] ? `<b class="pop-${cls}22" style="width:${(pct(v22, c) / maxP * 100).toFixed(1)}%"></b>` : '')
        + (vis['2010'] ? `<b class="pop-${cls}10" style="width:${(pct(v10, c) / maxP * 100).toFixed(1)}%"></b>` : '');
    const valor = c => (vis['2022'] ? `<span>${fmt(pct(v22, c) * 100, 1)}%</span>` : '') + (vis['2010'] ? (ambos ? ` <small>${fmt(pct(v10, c) * 100, 1)}%</small>` : `<span>${fmt(pct(v10, c) * 100, 1)}%</span>`) : '');
    html('pop-idades', '<div></div><div class="pop-th pop-dir">Homens</div><div></div><div class="pop-th">Mulheres</div><div></div>'
        + [...FAIXAS_IDADE].reverse().map(([c, r]) => { const h = 'H' + c.slice(1), m = 'M' + c.slice(1);
            return `<div class="pop-val pop-dir">${valor(h)}</div><div class="pop-barra pop-esq">${barras(h, 'h')}</div><div class="pop-faixa">${r}</div>`
                + `<div class="pop-barra">${barras(m, 'm')}</div><div class="pop-val">${valor(m)}</div>`; }).join(''));

    // composição, lado a lado: ocupação (pizzas, um censo em cada) e instrução (barras empilhadas)
    const cores = ['pop-c1', 'pop-c2', 'pop-c3', 'pop-c4', 'pop-c5'];
    const COMP = { ocupacao: { itens: ITENS_AMOSTRA.slice(0, 5), nomes: ['Próprio pago', 'Próprio, pagando', 'Alugado', 'Cedido', 'Outra'] },
                   instrucao: { itens: ITENS_AMOSTRA.slice(5, 9), nomes: ['Sem instrução / fund. incompleto', 'Fund. completo / médio incompleto', 'Médio completo / superior incompleto', 'Superior completo'] } };
    const dadosDe = k => [v10, v22].map(v => COMP[k].itens.map(([c]) => (am(v, c) || 0) * 100));
    /* pizza com rótulos de chamada: a fatia maior virada para a direita (as pequenas se espalham pela esquerda); cada rótulo
       (% em destaque e o nome) numa coluna alinhada de cada lado, ligado à fatia por uma linha reta com seta */
    const pizza = (d, nomes) => { const t = d.reduce((x, y) => x + y, 0) || 1, R = 86, CX = 265, CY = 118, GAP = 48, COL = R + 34;
        const P = (r, q) => `${(CX + r * Math.cos(q)).toFixed(1)} ${(CY + r * Math.sin(q)).toFixed(1)}`, rot = [];
        const iMaior = d.indexOf(Math.max(...d));
        // ordem: a maior centrada à direita e, logo depois dela, a menor (rótulo à direita, embaixo da maior); as demais da maior para a
        // menor, com as pequenas no meio do lado esquerdo
        // (onde os rótulos têm mais espaço na vertical e as setas saem quase na horizontal)
        const resto = d.map((v, i) => i).filter(i => i !== iMaior).sort((p, q) => d[q] - d[p]);
        const ordem = [iMaior, resto.at(-1), resto[0], ...resto.slice(2, -1).reverse(), resto[1]].filter((i, k, l) => i != null && l.indexOf(i) === k);
        let a = -d[iMaior] / t * Math.PI, svg = '';
        ordem.forEach(i => { const v = d[i], b = a + v / t * 2 * Math.PI, m = (a + b) / 2;
            if (v > 0) { svg += `<path class="${cores[i]}" d="M${CX} ${CY}L${P(R, a)}A${R} ${R} 0 ${v / t > .5 ? 1 : 0} 1 ${P(R, b)}Z"><title>${nomes[i]}: ${fmt(v, 1)}%</title></path>`;
                rot.push({ i, v, m, dir: Math.cos(m) >= 0 || i === ordem[1], y: CY + (R + 16) * Math.sin(m) }); }
            a = b; });
        [true, false].forEach(dir => { const l = rot.filter(o => o.dir === dir).sort((p, q) => p.y - q.y);
            l.forEach((o, k) => { o.y = Math.max(o.y, k ? l[k - 1].y + GAP : 22); });
            for (let k = l.length - 1; k >= 0; k--) l[k].y = Math.min(l[k].y, k < l.length - 1 ? l[k + 1].y - GAP : 2 * CY - 14); });
        rot.forEach(o => { const s = o.dir ? 1 : -1, xc = CX + s * COL, anc = o.dir ? 'start' : 'end';
            const xr = xc - s * 10;                                       // trecho reto junto ao rótulo e depois direto à fatia
            svg += `<polyline class="pop-seta" points="${xc} ${o.y.toFixed(1)} ${xr} ${o.y.toFixed(1)} ${P(R + 2, o.m)}" marker-end="url(#pop-ponta)"/>`
                + `<text x="${xc + s * 6}" y="${(o.y + 6).toFixed(1)}" text-anchor="${anc}"><tspan class="pop-rot-v">${fmt(o.v, 1)}%</tspan></text>`
                + `<text class="pop-rot" x="${xc + s * 6}" y="${(o.y + 24).toFixed(1)}" text-anchor="${anc}">${nomes[o.i]}</text>`; });
        return `<svg viewBox="0 0 530 254" role="img" aria-label="Ocupação dos domicílios"><defs><marker id="pop-ponta" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8Z" fill="#475569" style="stroke:none"/></marker></defs>${svg}</svg>`; };
    const dOc = dadosDe('ocupacao'), dIn = dadosDe('instrucao');
    html('pop-comp-ocupacao', `<div class="pop-pizzas">${['2010', '2022'].map((y, k) => `<div>${pizza(dOc[k], COMP.ocupacao.nomes)}<span>Censo ${y}</span></div>`).join('')}</div>`);
    html('pop-leg-ocupacao', '');                                  // os rótulos já estão na pizza
    html('pop-comp-instrucao', `<div class="pop-pilhas">${['2010', '2022'].map((y, k) => `<span>${y}</span><div class="pop-pilha">${dIn[k].map((v, i) => `<div class="${cores[i]}" style="flex:${v} 1 0" title="${COMP.instrucao.nomes[i]}: ${fmt(v, 1)}%">${v >= 6 ? fmt(v, 1) + '%' : ''}</div>`).join('')}</div>`).join('')}</div>`);
    html('pop-leg-instrucao', COMP.instrucao.nomes.map((n, i) => `<span><i class="${cores[i]}"></i>${n}</span>`).join(''));
}

MODULO('populacao', {
    iniciar() {
        $('tab-populacao').addEventListener('change', e => { if (e.target.tagName === 'SELECT') schedule(); });   // select: o recálculo geral só escuta os input
        $('tab-populacao').addEventListener('click', e => {                     // botões da pirâmide: os censos ligados
            const b = e.target.closest('.pop-chip');
            if (!b) return;
            { const outro = document.querySelector(`#pop-chips-censo [data-censo="${b.dataset.censo === '2010' ? '2022' : '2010'}"]`);
                if (b.getAttribute('aria-pressed') !== 'false' && outro.getAttribute('aria-pressed') === 'false') return;   // um censo fica sempre ligado
                b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'false'); }
            schedule();
        });
    },
    aoAbrir() { schedule(); },
    calcular(ctx) { renderPopulacao(ctx); return []; }
});
