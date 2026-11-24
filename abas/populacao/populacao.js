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
function somarAno(ano, area, proporcional) {
    const D = SETORES_CENSO[ano], i = Object.fromEntries(D.campos.map((c, k) => [c, k])), [x0, y0, x1, y1] = turf.bbox(area);
    const r = { n: 0, sigilo: 0, v: Object.fromEntries(SOMADOS_CENSO.map(c => [c, 0])), renda: null, feicoes: [] };
    let rendaSoma = 0, rendaPeso = 0;
    D.features.forEach(f => {
        const [fx0, fy0, fx1, fy1] = f.bbox ??= turf.bbox(f);
        if (fx0 > x1 || fx1 < x0 || fy0 > y1 || fy1 < y0 || !turf.booleanIntersects(area, f)) return;
        let peso = 1;
        if (proporcional) {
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
let estudoPop = { chave: null, estado: 'vazio', area: null, anos: null };
async function calcularEstudo(raio, proporcional) {
    const t = typeof terrenoGeoJSON === 'function' ? terrenoGeoJSON() : null;
    const chave = t ? JSON.stringify(t.geometry.coordinates) + '|' + raio + '|' + proporcional : null;
    if (chave === estudoPop.chave) return;
    if (!t || !window.turf) { estudoPop = { chave, estado: 'sem-terreno', area: null, anos: null }; return; }
    estudoPop = { chave, estado: 'carregando', area: null, anos: null };
    try {
        await carregarCenso();
        const area = turf.buffer(t, raio, { units: 'meters' });
        const anos = Object.fromEntries(ANOS_CENSO.map(a => [a, somarAno(a, area, proporcional)]));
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
    $('inp-pop-uhs').placeholder = ctx.uhs > 0 ? fmt(ctx.uhs, 0) + ' (aba Empreendimento)' : '0';
    // os setores só são baixados com a aba aberta (ou depois de já abertos uma vez)
    if (!$('tab-populacao').classList.contains('hidden') || ANOS_CENSO.every(a => SETORES_CENSO[a])) calcularEstudo(raio, proporcional);
    desenharEstudoNoMapa($('inp-pop-mapa').value !== 'nao');

    const sit = $('txt-pop-situacao'), E = estudoPop;
    sit.className = 'oodc-requisito' + (E.estado === 'pronto' ? ' oodc-ok' : E.estado === 'erro' ? ' oodc-fail' : '');
    sit.textContent = E.estado === 'sem-terreno' || E.estado === 'vazio' ? 'Marque o lote em análise na aba Imóvel: o raio é medido a partir dele.'
        : E.estado === 'carregando' ? 'Buscando os setores censitários no raio...'
        : E.estado === 'erro' ? 'Não foi possível ler os setores censitários (dados/' + CLIENTE.cidade + '/censo/).'
        : `Raio de ${fmt(raio, 0)} m em volta do lote em análise · ${proporcional ? 'setores na proporção da área dentro do raio' : 'setores que tocam o raio, inteiros'}.`;
    const pronto = E.estado === 'pronto', A = pronto ? E.anos : null;
    txt('txt-pop-n2010', pronto ? fmt(A['2010'].n, 0) : '-'); txt('txt-pop-n2022', pronto ? fmt(A['2022'].n, 0) : '-');
    txt('txt-pop-sigilo', pronto ? `${A['2010'].sigilo} · ${A['2022'].sigilo}` : '-');
    const taxa = (a, b) => a > 0 && b > 0 ? Math.pow(b / a, 1 / 12) - 1 : null;
    const tA = pronto ? [taxa(A['2010'].v.POP_T, A['2022'].v.POP_T), taxa(A['2010'].v.DPPO, A['2022'].v.DPPO)] : [null, null];
    txt('txt-pop-tmgca-area', tA.map(t => t == null ? '-' : fmt(t * 100, 2) + '%').join(' · '));
    txt('txt-pop-tmgca-cidade', [tp, td].map(t => fmt(t * 100, 2) + '%').join(' · '));     // a da cidade (ou a digitada) projeta, como na planilha
    if (!pronto) { html('tb-pop', ''); html('pop-idades', ''); txt('txt-pop-projeto', '-'); txt('txt-pop-nota', ''); return; }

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
        ['Área dos setores (ha)', 'AREA_HA'],
        ['Densidade (habitantes por hectare)', 'dens'],
        ['Renda média do responsável (R$ nominais do censo)', 'renda'],
        [`Renda média do responsável (R$ de ${R.ipca.mes}, IPCA)`, 'rendaIpca'],
        ['grupo', 'AMOSTRA (estimativas do IBGE por setor; percentuais)'],
        ...ITENS_AMOSTRA.map(([c, r]) => [r, 'am:' + c]),
        ['Renda domiciliar per capita (R$ nominais do censo)', 'rendaPc'],
        [`Renda domiciliar per capita (R$ de ${R.ipca.mes}, IPCA)`, 'rendaPcIpca']
    ];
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
        if (c === 'DPPO_APARTAMENTO') return [v10[c], v22[c], proj[c], null, null];
        return [v10[c], v22[c], proj[c], c === 'AREA_HA' ? null : prj[c] ?? null, c === 'AREA_HA' ? proj[c] : total(c)];
    };
    const fmtCel = (c, v) => v == null || !Number.isFinite(v) ? '-' : c === 'hab' ? fmt(v, 2) : c === 'dens' ? fmt(v, 1)
        : /^renda/.test(c) ? fmtMoeda(v) : c.startsWith('am:') ? fmt(v * 100, 1) + '%' : c === 'AREA_HA' ? fmt(v, 2) : fmtInt(v);
    html('tb-pop', `<thead><tr><th></th><th>2010</th><th>2022</th><th>Variação</th><th>${ano}*</th><th>Projeto</th><th>${ano} + projeto</th></tr></thead><tbody>`
        + linhas.map(([rot, c]) => {
            if (rot === 'grupo') return `<tr class="pop-grupo"><th colspan="7">${c}</th></tr>`;
            const [a10, a22, aP, pj, tot] = col(c), pp = c.startsWith('am:');           // percentuais: variação em pontos percentuais
            const vr = pp ? (a10 != null && a22 != null ? (a22 - a10) * 100 : null) : fmtVar(a10, a22);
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

    // pirâmide etária: % da população total do ano em cada sexo e faixa (homens à esquerda, mulheres à direita; 2022 forte, 2010 claro)
    const pct = (v, c) => v.POP_T > 0 ? v[c] / v.POP_T : 0;
    const maxP = Math.max(...SEXO_IDADE.flatMap(c => [pct(v10, c), pct(v22, c)]), 0.01);
    const ver = $('inp-pop-piramide').value, v22p = ver === '2010' ? null : v22, v10p = ver === '2022' ? null : v10;   // censo escolhido
    const barra = (v, c, cls) => !v ? '' : `<i class="${cls}" style="width:${(pct(v, c) / maxP * 100).toFixed(1)}%" title="${fmt(pct(v, c) * 100, 1)}%"></i>`;
    html('pop-idades', [...FAIXAS_IDADE].reverse().map(([c, r]) => {
        const h = 'H' + c.slice(1), m = 'M' + c.slice(1);
        const vn = v22p || v10p;                                               // o número ao lado: o censo mais recente à vista
        return `<span class="pop-pct">${fmt(pct(vn, h) * 100, 1)}%</span><span class="pop-lado pop-h">${barra(v22p, h, 'pop-h22')}${barra(v10p, h, 'pop-h10')}</span>`
            + `<span class="pop-faixa">${r}</span>`
            + `<span class="pop-lado pop-m">${barra(v22p, m, 'pop-m22')}${barra(v10p, m, 'pop-m10')}</span><span class="pop-pct">${fmt(pct(vn, m) * 100, 1)}%</span>`;
    }).join(''));
    const anoN = ver || '2022';
    html('txt-pop-legenda', (ver !== '2010' ? '<span class="pop-leg pop-h22"></span> 2022 · Homens <span class="pop-leg pop-m22"></span> 2022 · Mulheres ' : '')
        + (ver !== '2022' ? '<span class="pop-leg pop-h10"></span> 2010 · Homens <span class="pop-leg pop-m10"></span> 2010 · Mulheres ' : '') + `· o número ao lado é ${anoN}`);
}

MODULO('populacao', {
    iniciar() { $('tab-populacao').addEventListener('change', e => { if (e.target.tagName === 'SELECT') schedule(); }); },   // select: o recálculo geral só escuta os input
    aoAbrir() { schedule(); },
    calcular(ctx) { renderPopulacao(ctx); return []; }
});
