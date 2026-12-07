/* UP! Urban Planning — aba PERFIL POPULACIONAL: setores censitários do IBGE (2010 e 2022) por caminhada 5/10/15 min na malha
   viária (plugin AID_SOCIOECONOMICO, caminhada.js) ou por raio circular em volta do lote em análise.
   Reutiliza o mesmo mapa SIG (#sig, visualizador.js) ao lado do cartão Área de estudo; chips 5/10/15 min junto aos KPIs. */
'use strict';

const ANOS_CENSO = ['2010', '2022'];
const SETORES_CENSO = {};                                   // ano -> { campos, features } (CENSO_SETORES, chamado pelo arquivo)
function CENSO_SETORES(ano, dados) { SETORES_CENSO[ano] = dados; }
const carregarCenso = () => Promise.all(ANOS_CENSO.map(a => carregarScript(`dados/${CLIENTE.cidade}/censo/SETORES_${a}.js`)));

const CORES_FAIXA_AID = [
    { fill: '#16A34A', stroke: '#15803D' },
    { fill: '#EAB308', stroke: '#A16207' },
    { fill: '#DC2626', stroke: '#B91C1C' }
];
const CORES_LINHA_AID = ['#15803D', '#CA8A04', '#DC2626'];

const FAIXAS_IDADE = [['T_00_04', '0 a 4'], ['T_05_09', '5 a 9'], ['T_10_14', '10 a 14'], ['T_15_19', '15 a 19'], ['T_20_24', '20 a 24'], ['T_25_29', '25 a 29'],
                      ['T_30_39', '30 a 39'], ['T_40_49', '40 a 49'], ['T_50_59', '50 a 59'], ['T_60_69', '60 a 69'], ['T_70+', '70 ou mais']];
const ITENS_AMOSTRA = [
    ['POSSE_PROPRIO_QUITADO', 'Domicílios próprios já pagos (% dos DPPO)'], ['POSSE_PROPRIO_PAGANDO', 'Domicílios próprios ainda pagando (% dos DPPO)'],
    ['POSSE_ALUGADO', 'Domicílios alugados (% dos DPPO)'], ['POSSE_CEDIDO', 'Domicílios cedidos (% dos DPPO)'], ['POSSE_OUTRA', 'Outra condição de ocupação (% dos DPPO)'],
    ['INSTRUCAO_SEM_INSTR_FUND_INC', '25+ anos sem instrução / fundamental incompleto (%)'], ['INSTRUCAO_FUND_COMP_MEDIO_INC', '25+ anos fundamental completo / médio incompleto (%)'],
    ['INSTRUCAO_MEDIO_COMP_SUP_INC', '25+ anos médio completo / superior incompleto (%)'], ['INSTRUCAO_SUPERIOR_COMP', '25+ anos superior completo (%)'],
    ['CONJUGAL_VIVE_EM_UNIAO', '10+ anos vivem com cônjuge ou companheiro(a) (%)'], ['CONJUGAL_NAO_VIVE_EM_UNIAO', '10+ anos não vivem com cônjuge ou companheiro(a) (%)']];
const SEXO_IDADE = ['H', 'M'].flatMap(x => FAIXAS_IDADE.map(([c]) => x + c.slice(1)));
const SOMADOS_CENSO = ['AREA_HA', 'POP_T', 'POP_H', 'POP_M', ...FAIXAS_IDADE.map(f => f[0]), ...SEXO_IDADE, 'MOR_DPPO', 'DPPO', 'DPP_VAGO', 'DPP_USO_OCASIONAL', 'DOM_PART',
                       'DPPO_CASA', 'DPPO_CASA_VILA_COND', 'DPPO_APARTAMENTO', ...[...ITENS_AMOSTRA.map(i => i[0]), 'RENDA_PC'].flatMap(i => [`AM_${i}_X`, `AM_${i}_N`])];

/* Soma de um ano na área: { n, sigilo, v, renda, feicoes, itens } */
function somarAno(ano, area, proporcional, soUrbano = false) {
    const D = SETORES_CENSO[ano], i = Object.fromEntries(D.campos.map((c, k) => [c, k])), [x0, y0, x1, y1] = area ? turf.bbox(area) : [-180, -90, 180, 90];
    const r = { n: 0, sigilo: 0, v: Object.fromEntries(SOMADOS_CENSO.map(c => [c, 0])), renda: null, feicoes: [], itens: [] };
    let rendaSoma = 0, rendaPeso = 0;
    D.features.forEach(f => {
        const [fx0, fy0, fx1, fy1] = f.bbox ??= turf.bbox(f);
        if (soUrbano && !['1', '2', '3'].includes(String(f.properties.a[i.SITUACAO]))) return;
        if (area && (fx0 > x1 || fx1 < x0 || fy0 > y1 || fy1 < y0 || !turf.booleanIntersects(area, f))) return;
        let peso = 1;
        if (proporcional && area) {
            const parte = areaComum(area, f) / (f._area ??= turf.area(f));
            if (!(parte > 0)) return;
            peso = Math.min(1, parte);
        }
        const a = f.properties.a;
        r.n++; r.feicoes.push(f);
        if (area) r.itens.push({ cd: String(a[i.CD_SETOR] || ''), areaHa: a[i.AREA_HA], pop: a[i.POP_T], dppo: a[i.DPPO], renda: a[i.MEDIA_REND_RESP], peso });
        if (a[i.POP_T] == null) r.sigilo++;
        SOMADOS_CENSO.forEach(c => { if (i[c] != null && a[i[c]] != null) r.v[c] += a[i[c]] * peso; });
        if (a[i.MEDIA_REND_RESP] != null && a[i.RESP_DPPO] != null) { rendaSoma += a[i.MEDIA_REND_RESP] * a[i.RESP_DPPO] * peso; rendaPeso += a[i.RESP_DPPO] * peso; }
    });
    r.itens.sort((p, q) => p.cd.localeCompare(q.cd));
    r.renda = rendaPeso > 0 ? rendaSoma / rendaPeso : null;
    return r;
}

/* Buffer do lote em análise num raio (m), compartilhado com Equipamentos */
let bufferRaioCache = { chave: null, area: null };
function bufferDoTerreno(raio) {
    const t = terrenoGeoJSON();
    if (!t || !window.turf) return { t: null, chave: null, area: null };
    const chave = JSON.stringify(t.geometry.coordinates) + '|' + raio;
    if (bufferRaioCache.chave !== chave) bufferRaioCache = { chave, area: turf.buffer(t, raio, { units: 'meters' }) };
    return { t, chave, area: bufferRaioCache.area };
}

/* Área de estudo: no modo caminhada calcula 5/10/15 min de uma vez + referência circular; trocar faixa ativa é instantâneo */
let estudoPop = {
    chave: null, chaveBase: null, estado: 'vazio', modo: 'caminhada', faixaIdx: 2,
    area: null, anos: null, caminhada: null, porFaixa: null, circRef: null, avisoCam: ''
};
let cidadeUrbana = null;

function aplicarFaixaAtiva(faixaIdx) {
    if (estudoPop.estado !== 'pronto' || !estudoPop.porFaixa) return;
    const idx = Math.max(0, Math.min(estudoPop.porFaixa.length - 1, faixaIdx));
    const fx = estudoPop.porFaixa[idx];
    estudoPop.faixaIdx = idx;
    estudoPop.area = fx.area;
    estudoPop.anos = fx.anos;
    estudoPop.circRef = fx.circRef;
    estudoPop.chave = estudoPop.chaveBase + '|f' + idx;
}

async function calcularEstudo({ modo, raio, velocidade, polMetodo, proporcional, faixaIdx }) {
    const t = terrenoGeoJSON();
    const frentesKey = (typeof ladosTerreno !== 'undefined' && Array.isArray(ladosTerreno))
        ? ladosTerreno.filter(l => l.frente).map(l => l.a.lat.toFixed(5) + ',' + l.a.lng.toFixed(5)).join(';') : '';
    const chaveBase = t ? JSON.stringify(t.geometry.coordinates) + '|' + modo + '|' + (modo === 'raio' ? raio : velocidade + '|' + polMetodo + '|' + frentesKey) + '|' + proporcional : null;
    if (chaveBase === estudoPop.chaveBase) {
        if (estudoPop.estado === 'pronto' && modo === 'caminhada' && estudoPop.faixaIdx !== faixaIdx) aplicarFaixaAtiva(faixaIdx);
        return;
    }
    if (!t || !window.turf) {
        estudoPop = { chave: null, chaveBase, estado: 'sem-terreno', modo, faixaIdx, area: null, anos: null, caminhada: null, porFaixa: null, circRef: null, avisoCam: '' };
        return;
    }
    estudoPop = { chave: chaveBase, chaveBase, estado: 'carregando', modo, faixaIdx, area: null, anos: null, caminhada: null, porFaixa: null, circRef: null, avisoCam: '' };
    try {
        const pCenso = carregarCenso();
        const pCam = (modo === 'caminhada' && typeof CAMINHADA !== 'undefined')
            ? CAMINHADA.calcular(t, { velocidade, metodo: polMetodo })
            : Promise.resolve(null);
        const [, cam] = await Promise.all([pCenso, pCam]);
        cidadeUrbana ??= Object.fromEntries(ANOS_CENSO.map(a => [a, somarAno(a, null, false, true)]));

        if (estudoPop.chaveBase !== chaveBase) return;
        if (modo === 'caminhada' && cam && cam.ok) {
            const porFaixa = cam.faixas.map(f => {
                const area = f.poly || turf.buffer(t, f.distM, { units: 'meters' });
                const anos = Object.fromEntries(ANOS_CENSO.map(a => [a, somarAno(a, area, proporcional)]));
                const areaCirc = turf.buffer(t, f.distM, { units: 'meters' });
                const ref22 = somarAno('2022', areaCirc, proporcional);
                return { min: f.min, distM: f.distM, areaHaPol: f.areaHa, area, anos, circRef: { area: areaCirc, n22: ref22.n, pop22: ref22.v.POP_T, areaHa: ref22.v.AREA_HA } };
            });
            estudoPop = { chave: '', chaveBase, estado: 'pronto', modo: 'caminhada', faixaIdx, area: null, anos: null, caminhada: cam, porFaixa, circRef: null, avisoCam: '' };
            aplicarFaixaAtiva(faixaIdx);
        } else {
            const { area } = bufferDoTerreno(raio);
            const anos = Object.fromEntries(ANOS_CENSO.map(a => [a, somarAno(a, area, proporcional)]));
            const avisoCam = modo === 'caminhada' && cam && cam.erro ? cam.erro.replace(/\.$/, '') + ' — usando raio circular' : '';
            estudoPop = {
                chave: chaveBase, chaveBase, estado: 'pronto', modo: 'raio', faixaIdx: 0,
                area, anos, caminhada: null, porFaixa: null,
                circRef: { area, n22: anos['2022'].n, pop22: anos['2022'].v.POP_T, areaHa: anos['2022'].v.AREA_HA },
                avisoCam
            };
        }
    } catch (e) {
        if (estudoPop.chaveBase === chaveBase) {
            estudoPop = { chave: chaveBase, chaveBase, estado: 'erro', modo, faixaIdx, area: null, anos: null, caminhada: null, porFaixa: null, circRef: null, avisoCam: '' };
        }
    }
    schedule();
}

/* Camada no mapa SIG único (#sig / map): manchas 5/10/15 min, rotas, setores 2022, raio circular e legenda dentro do mapa */
let camadaPop = null, camadaPopChave = '', camadaPopBounds = null, ultimoEnquadroPop = '', vistaAntesPop = null, controleLegPop = null;
function atualizarLegendaMapa(mostrar) {
    if (typeof map === 'undefined' || !map) return;
    if (!mostrar) { if (controleLegPop) { map.removeControl(controleLegPop); controleLegPop = null; } return; }
    if (!controleLegPop) {
        const Ctrl = L.Control.extend({
            options: { position: 'bottomleft' },
            onAdd() {
                const d = L.DomUtil.create('div', 'pop-mapa-leg no-print');
                L.DomEvent.disableClickPropagation(d);
                d.innerHTML = '<span><i style="background:rgba(22,163,74,.45);border-color:#16A34A"></i>0–5 min</span>'
                    + '<span><i style="background:rgba(234,179,8,.42);border-color:#CA8A04"></i>5–10 min</span>'
                    + '<span><i style="background:rgba(220,38,38,.32);border-color:#DC2626"></i>10–15 min</span>'
                    + '<span><i style="background:rgba(0,0,0,.10);border-color:#000000;border-style:dashed"></i>Setor 2022</span>'
                    + '<span><i style="background:transparent;border-color:#1D4ED8;border-style:dashed"></i>Raio circular</span>';
                return d;
            }
        });
        controleLegPop = new Ctrl().addTo(map);
    }
}
function enquadrarEstudoNoMapa() {
    if (typeof map === 'undefined' || !map || !camadaPopBounds || !camadaPopBounds.isValid()) return;
    if (!vistaAntesPop) vistaAntesPop = { centro: map.getCenter(), zoom: map.getZoom() };
    map.invalidateSize(false);
    map.fitBounds(camadaPopBounds, { padding: [20, 20], animate: false });
}
function restaurarVistaPop() {
    desenharEstudoNoMapa(false);
    if (!vistaAntesPop || typeof map === 'undefined' || !map) return;
    const v = vistaAntesPop; vistaAntesPop = null;
    map.setView(v.centro, v.zoom, { animate: false });
}
function desenharEstudoNoMapa(mostrar) {
    if (typeof map === 'undefined' || !map) return;
    const verPol = $('pop-cam-pol') ? $('pop-cam-pol').checked : true;
    const verLin = $('pop-cam-lin') ? $('pop-cam-lin').checked : true;
    const verSet = $('pop-cam-set') ? $('pop-cam-set').checked : true;
    const verCirc = $('pop-cam-circ') ? $('pop-cam-circ').checked : true;
    const novaChave = mostrar && estudoPop.estado === 'pronto' ? `${estudoPop.chave}|${verPol}${verLin}${verSet}${verCirc}` : '';
    atualizarLegendaMapa(!!novaChave);
    if (novaChave === camadaPopChave) return;
    camadaPopChave = novaChave;
    if (camadaPop) { map.removeLayer(camadaPop); camadaPop = null; }
    camadaPopBounds = null;
    if (!novaChave) return;

    const camadas = [], paraBounds = [];
    if (verSet && estudoPop.anos['2022'].feicoes.length) {
        const lSet = L.geoJSON({ type: 'FeatureCollection', features: estudoPop.anos['2022'].feicoes },
            { style: { color: '#000000', weight: 1.5, dashArray: '5 4', fillColor: '#000000', fillOpacity: 0.08 }, interactive: false, pmIgnore: true });
        camadas.push(lSet); paraBounds.push(lSet);
    }
    if (estudoPop.modo === 'caminhada' && estudoPop.caminhada) {
        const cam = estudoPop.caminhada;
        // ordem de empilhamento (de baixo para cima): 15 min (embaixo) → 10 min (meio) → 5 min (por cima)
        if (verPol) {
            for (let k = cam.faixas.length - 1; k >= 0; k--) {
                const fx = cam.faixas[k], cor = CORES_FAIXA_AID[k] || CORES_FAIXA_AID[2], ativa = k === estudoPop.faixaIdx;
                if (!fx.poly) continue;
                let geom = fx.poly;
                if (k > 0 && cam.faixas[k - 1] && cam.faixas[k - 1].poly && typeof turf !== 'undefined' && turf.difference) {
                    try { const anel = turf.difference(fx.poly, cam.faixas[k - 1].poly); if (anel) geom = anel; } catch (e) {}
                }
                const lPol = L.geoJSON(geom, {
                    style: { color: cor.stroke, weight: ativa ? 2.6 : 1.5, fillColor: cor.fill, fillOpacity: ativa ? 0.30 : 0.24 },
                    interactive: false, pmIgnore: true
                });
                camadas.push(lPol);
                if (k === cam.faixas.length - 1) paraBounds.push(lPol);
            }
        }
        if (verLin) {
            for (let k = cam.linhasPorFaixa.length - 1; k >= 0; k--) {
                const lf = cam.linhasPorFaixa[k];
                if (lf && lf.geometry.coordinates.length) camadas.push(L.geoJSON(lf, {
                    style: { color: CORES_LINHA_AID[k] || '#DC2626', weight: k <= estudoPop.faixaIdx ? 2.2 : 1.3, opacity: k <= estudoPop.faixaIdx ? 0.92 : 0.55 },
                    interactive: false, pmIgnore: true
                }));
            }
        }
        if (verCirc && estudoPop.circRef && estudoPop.circRef.area) {
            const lCirc = L.geoJSON(estudoPop.circRef.area, { style: { color: '#1D4ED8', weight: 2.2, dashArray: '7 5', fill: false }, interactive: false, pmIgnore: true });
            camadas.push(lCirc); paraBounds.push(lCirc);
        }
        const { origemLL, ancoraLL } = cam;
        camadas.push(
            L.polyline([[origemLL[1], origemLL[0]], [ancoraLL[1], ancoraLL[0]]], { color: '#F97316', weight: 2, dashArray: '3 3', interactive: false, pmIgnore: true }),
            L.circleMarker([ancoraLL[1], ancoraLL[0]], { radius: 4.5, color: '#fff', weight: 1.5, fillColor: '#0F172A', fillOpacity: 1, interactive: false, pmIgnore: true })
        );
    } else if (estudoPop.area) {
        const lRaio = L.geoJSON(estudoPop.area, { style: { color: '#1D4ED8', weight: 2.5, dashArray: '8 6', fill: false }, interactive: false, pmIgnore: true });
        camadas.push(lRaio); paraBounds.push(lRaio);
    }
    camadaPop = L.layerGroup(camadas).addTo(map);
    if (paraBounds.length) camadaPopBounds = L.featureGroup(paraBounds).getBounds();
    // ao abrir Perfil Populacional ou mudar o estudo com a aba aberta, enquadra automaticamente na área de influência
    if ($('tab-populacao') && !$('tab-populacao').classList.contains('hidden') && estudoPop.chaveBase !== ultimoEnquadroPop) {
        ultimoEnquadroPop = estudoPop.chaveBase;
        enquadrarEstudoNoMapa();
    }
}

const numPop = (id, padrao) => { const v = parseBR(($(id) || {}).value || ''); return v > 0 ? v : padrao; };
const fmtInt = v => v == null || !Number.isFinite(v) ? '-' : fmt(Math.round(v), 0);
const fmtVar = (a, b) => a > 0 && Number.isFinite(b) ? (b / a - 1) : null;

function renderCabMapaAid(raio, vel) {
    const E = estudoPop;
    if (E.estado !== 'pronto') {
        txt('txt-pop-aid-sub', E.estado === 'carregando' ? 'Calculando rotas de caminhada (5 · 10 · 15 min) e cruzando setores censitários…' : 'Marque o lote em análise na aba Imóvel para visualizar a caminhada 5 · 10 · 15 min.');
        return;
    }
    const ehCam = E.modo === 'caminhada' && E.caminhada && E.porFaixa;
    txt('txt-pop-aid-sub', ehCam
        ? `Velocidade ${fmt(vel, 1)} km/h · snap na via ${E.caminhada.distSnap} m · ${E.caminhada.nNos} nós alcançados na malha viária`
        : (E.avisoCam || `Modo raio circular de ${fmt(raio, 0)} m em volta do lote em análise`));
}

function renderPopulacao(ctx, forcar = false) {
    const R = REGRAS.CENSO, anoAtual = new Date().getFullYear();
    const modo = ($('inp-pop-modo') || {}).value === 'raio' ? 'raio' : 'caminhada';
    const faixaMin = Number(($('inp-pop-faixa') || {}).value) || 15;
    const faixaIdx = faixaMin === 5 ? 0 : faixaMin === 10 ? 1 : 2;
    const velocidade = numPop('inp-pop-vel', 4.5);
    const polMetodo = ($('inp-pop-pol') || {}).value || 'contorno';
    const raio = numPop('inp-pop-raio', R.raio), proporcional = $('inp-pop-criterio').value === 'proporcional';
    const ano = Math.round(numPop('inp-pop-ano', anoAtual + R.horizonte));
    const tp = ($('inp-pop-tmgca-pop').value.trim() ? parseBR($('inp-pop-tmgca-pop').value) / 100 : R.tmgcaPop);
    const td = ($('inp-pop-tmgca-dom').value.trim() ? parseBR($('inp-pop-tmgca-dom').value) / 100 : R.tmgcaDom);

    const linModo = (id, vis) => { const el = $(id), row = el && el.closest('.ficha-linha'); if (row) row.style.display = vis ? '' : 'none'; };
    linModo('inp-pop-faixa', modo === 'caminhada');
    linModo('inp-pop-vel', modo === 'caminhada');
    linModo('inp-pop-pol', modo === 'caminhada');
    linModo('inp-pop-raio', modo === 'raio');

    $('inp-pop-vel').placeholder = '4,5 km/h';
    $('inp-pop-raio').placeholder = fmt(R.raio, 0) + ' m';
    $('inp-pop-ano').placeholder = String(anoAtual + R.horizonte);
    $('inp-pop-tmgca-pop').placeholder = fmt(R.tmgcaPop * 100, 4) + '% (município)';
    $('inp-pop-tmgca-dom').placeholder = fmt(R.tmgcaDom * 100, 3) + '% (município)';
    $('inp-pop-uhs').placeholder = '0';

    const popAberta = $('tab-populacao') && !$('tab-populacao').classList.contains('hidden');
    const abertas = popAberta || ['tab-perfilemp', 'tab-equipamentos'].some(id => $(id) && !$(id).classList.contains('hidden'));
    if (abertas || ANOS_CENSO.every(a => SETORES_CENSO[a])) calcularEstudo({ modo, raio, velocidade, polMetodo, proporcional, faixaIdx });
    desenharEstudoNoMapa(popAberta || document.body.classList.contains('print-prep'));

    const E = estudoPop, pronto = E.estado === 'pronto', A = pronto ? E.anos : null;
    const ehCam = pronto && E.modo === 'caminhada' && E.porFaixa;
    const fxAtiva = ehCam ? E.porFaixa[E.faixaIdx] : null;
    const descArea = ehCam
        ? `Caminhada de ${fxAtiva.min} min (${fmt(fxAtiva.distM, 0)} m a ${fmt(velocidade, 1)} km/h)`
        : `Raio de ${fmt(raio, 0)} m em volta do lote em análise`;

    faixaSituacao('txt-pop-situacao', pronto ? 'ok' : E.estado === 'erro' ? 'fail' : '', E.estado === 'sem-terreno' || E.estado === 'vazio'
        ? 'Marque o lote em análise na aba Imóvel: a caminhada (5 · 10 · 15 min) parte dele.'
        : E.estado === 'carregando' ? 'Calculando a caminhada na malha viária e buscando os setores censitários...'
        : E.estado === 'erro' ? 'Não foi possível ler os setores censitários (dados/' + CLIENTE.cidade + '/censo/).'
        : `${descArea} · ${proporcional ? 'setores na proporção da área dentro da mancha' : 'setores que tocam a mancha, inteiros'}${E.avisoCam ? ' · ' + E.avisoCam : ''}.`);

    txt('txt-pop-n2010', pronto ? fmt(A['2010'].n, 0) : '-'); txt('txt-pop-n2022', pronto ? fmt(A['2022'].n, 0) : '-');
    txt('txt-pop-sigilo', pronto ? `${A['2010'].sigilo} · ${A['2022'].sigilo}` : '-');
    const taxa = (a, b) => a > 0 && b > 0 ? Math.pow(b / a, 1 / 12) - 1 : null;
    const tA = pronto ? [taxa(A['2010'].v.POP_T, A['2022'].v.POP_T), taxa(A['2010'].v.DPPO, A['2022'].v.DPPO)] : [null, null];
    txt('txt-pop-tmgca-area', tA.map(t => t == null ? '-' : fmt(t * 100, 2) + '%').join(' · '));
    txt('txt-pop-tmgca-cidade', [tp, td].map(t => fmt(t * 100, 2) + '%').join(' · '));
    if (!pronto) {
        ['tb-pop', 'tb-pop-setores-2022', 'tb-pop-setores-2010', 'pop-idades', 'pop-idades-cidade', 'pop-kpis-area', 'pop-kpis-cidade',
         'pop-comp-ocupacao', 'pop-leg-ocupacao', 'pop-comp-instrucao', 'pop-leg-instrucao',
         'pop-comp-ocupacao-cidade', 'pop-leg-ocupacao-cidade', 'pop-comp-instrucao-cidade', 'pop-leg-instrucao-cidade'].forEach(id => html(id, ''));
        txt('txt-pop-projeto', '-'); txt('txt-pop-nota', '');
        txt('txt-pop-set22-tit', 'Censo 2022'); txt('txt-pop-set10-tit', 'Censo 2010');
        renderCabMapaAid(raio, velocidade);
        return;
    }

    const v10 = A['2010'].v, v22 = A['2022'].v, fp = Math.pow(1 + tp, ano - 2022), fd = Math.pow(1 + td, ano - 2022);
    const proj = {}; SOMADOS_CENSO.forEach(c => { proj[c] = v22[c] * (/^(DPP|DOM|DPPO)/.test(c) ? fd : c === 'AREA_HA' ? 1 : fp); });
    const habDomProj = proj.DPPO > 0 ? proj.MOR_DPPO / proj.DPPO : null;
    const uhs = Math.round(numPop('inp-pop-uhs', ctx.uhs > 0 ? ctx.uhs : 0)), hab = numPop('inp-pop-hab', habDomProj || 0), pessoas = uhs * hab;
    $('inp-pop-hab').placeholder = habDomProj ? fmt(habDomProj, 2) + ' (da área, projetado)' : '';
    txt('txt-pop-projeto', uhs > 0 ? `${fmtInt(pessoas)} pessoas (${fmt(uhs, 0)} UHs × ${fmt(hab, 2)})` : 'informe as UHs');
    const prj = { POP_T: pessoas, MOR_DPPO: pessoas, DPPO: uhs, DOM_PART: uhs, DPP_VAGO: 0, DPP_USO_OCASIONAL: 0, AREA_HA: 0 };
    FAIXAS_IDADE.forEach(([c]) => { prj[c] = proj.POP_T > 0 ? pessoas * proj[c] / proj.POP_T : 0; });
    const raioEfetivo = fxAtiva ? fxAtiva.distM : raio;
    ctx.popProjeto = { uhs, hab, pessoas, ano, raio: raioEfetivo, modo: E.modo, min: fxAtiva ? fxAtiva.min : null,
                       prj, proj, v10, v22, faixas: FAIXAS_IDADE,
                       c04: Math.round(prj.T_00_04 || 0), c514: Math.round((prj.T_05_09 || 0) + (prj.T_10_14 || 0)) };

    if (!forcar && $('tab-populacao').classList.contains('hidden') && !document.body.classList.contains('print-prep')) return;
    renderCabMapaAid(raio, velocidade);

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
    const ipca = (x, anoC) => x == null ? null : x * R.ipca.indice / (anoC === '2010' ? R.ipca.jul2010 : R.ipca.jul2022);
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
            const [a10, a22, aP, pj, tot] = col(c), pp = /^(am|px):/.test(c);
            const vr = c === 'n' ? null : pp ? (a10 != null && a22 != null ? (a22 - a10) * 100 : null) : fmtVar(a10, a22);
            return `<tr><th>${rot}</th><td>${fmtCel(c, a10)}</td><td>${fmtCel(c, a22)}</td>`
                + `<td class="${vr > 0 ? 'pop-sobe' : vr < 0 ? 'pop-desce' : ''}">${vr == null ? '-' : (vr > 0 ? '+' : '') + fmt(pp ? vr : vr * 100, 1) + (pp ? ' p.p.' : '%')}</td>`
                + `<td class="pop-proj">${fmtCel(c, aP)}</td><td>${fmtCel(c, pj)}</td><td class="pop-proj">${fmtCel(c, tot)}</td></tr>`;
        }).join('') + '</tbody>');
    txt('txt-pop-nota', `Fonte: IBGE, Censos 2010 e 2022, Universo por setor censitário; setores com sigilo (X) ficam fora das somas. `
        + `Abrangência: ${descArea}. `
        + `* Projeção pela TMGCA 2010-2022: população ${fmt(tp * 100, 2)}% a.a. e domicílios ${fmt(td * 100, 2)}% a.a., área constante. `
        + `Projeto: ${fmt(uhs, 0)} unidades × ${fmt(hab, 2)} habitantes; faixas etárias pela distribuição projetada da área. `
        + `A malha dos setores muda entre os censos: compare 2010 e 2022 como o mesmo território. `
        + `Renda: julho de cada censo; corrigida pelo IPCA (IBGE/SIDRA 1737): × ${fmt(R.ipca.indice / R.ipca.jul2010, 4)} (2010) e × ${fmt(R.ipca.indice / R.ipca.jul2022, 4)} (2022). `
        + `Amostra: em 2022, estimativas por setor (Fay-Herriot calibrado à área de ponderação do IBGE); em 2010, posse e renda pelo Universo e instrução e estado conjugal pela amostra.`);

    // indicadores: Área de estudo (com chips 5/10/15 min na mesma linha do título) primeiro, depois Campo Grande (urbano)
    const kpi = (rot, a10, a22, f, ipcaNota) => { const vr = fmtVar(a10, a22);
        return `<div class="pop-kpi"><span>${rot}</span><b>${f(a22)}${vr == null ? '' : `<em class="${vr >= 0 ? 'pop-sobe' : 'pop-desce'}">${vr >= 0 ? '+' : '−'}${fmt(Math.abs(vr) * 100, 1)}%</em>`}</b>`
            + `<small>2010: ${f(a10)}${ipcaNota ? ` · ${R.ipca.mes.replace(/^(\w{3})\w*/, '$1')} (IPCA)` : ''}</small></div>`; };
    const real = v => v == null ? '-' : 'R$ ' + fmt(v, 0);
    const blocoKpi = (titulo, w10, w22, s10, s22, chipsHtml = '') => {
        const h = w => w.DPPO > 0 ? w.MOR_DPPO / w.DPPO : null, den = w => w.AREA_HA > 0 ? w.POP_T / w.AREA_HA : null;
        return `<div class="pop-bloco"><div class="pop-bloco-cab"><h4>${titulo}</h4>${chipsHtml}</div><div class="pop-kpis">`
            + kpi('População total', w10.POP_T, w22.POP_T, fmtInt) + kpi('Habitantes por domicílio', h(w10), h(w22), v => v == null ? '-' : fmt(v, 2))
            + kpi('Densidade (hab/ha)', den(w10), den(w22), v => v == null ? '-' : fmt(v, 1))
            + kpi('Renda per capita do domicílio', ipca(am(w10, 'RENDA_PC'), '2010'), ipca(am(w22, 'RENDA_PC'), '2022'), real, true)
            + kpi('Renda média do responsável', ipca(s10.renda, '2010'), ipca(s22.renda, '2022'), real, true) + '</div></div>';
    };
    const chipsFaixa = ehCam
        ? `<div class="pop-faixas-bar" role="group" aria-label="Tempo de caminhada">${E.porFaixa.map((fx, k) => `<button type="button" class="pop-chip-faixa" data-aid-faixa="${k}" aria-pressed="${k === E.faixaIdx}" title="Caminhada de ${fx.min} min (${fmt(fx.distM, 0)} m)">`
            + `<i style="background:${CORES_FAIXA_AID[k].fill}"></i>${fx.min} min</button>`).join('')}</div>`
        : '';
    const C = cidadeUrbana;
    const titArea = ehCam ? `Área de estudo (caminhada de ${fxAtiva.min} min · ${fmt(fxAtiva.distM, 0)} m)` : `Área de estudo (raio de ${fmt(raio, 0)} m)`;
    html('pop-kpis-area', blocoKpi(titArea, v10, v22, A['2010'], A['2022'], chipsFaixa));
    html('pop-kpis-cidade', C ? blocoKpi('Campo Grande (urbano)', C['2010'].v, C['2022'].v, C['2010'], C['2022']) : '');

    // pirâmides (Área de estudo à esquerda × Campo Grande urbano à direita, com chips sincronizados)
    const vis = Object.fromEntries([...document.querySelectorAll('#pop-chips-censo [data-censo]')].map(b => [b.dataset.censo, b.getAttribute('aria-pressed') !== 'false']));
    const ambos = vis['2010'] && vis['2022'];
    const renderPiramide = (idEl, w10, w22) => {
        const maxP = Math.max(...SEXO_IDADE.flatMap(c => [pct(w10, c), pct(w22, c)]), 0.01);
        const barras = (c, cls) => (vis['2022'] ? `<b class="pop-${cls}22" style="width:${(pct(w22, c) / maxP * 100).toFixed(1)}%"></b>` : '')
            + (vis['2010'] ? `<b class="pop-${cls}10" style="width:${(pct(w10, c) / maxP * 100).toFixed(1)}%"></b>` : '');
        const valor = c => (vis['2022'] ? `<span>${fmt(pct(w22, c) * 100, 1)}%</span>` : '') + (vis['2010'] ? (ambos ? ` <small>${fmt(pct(w10, c) * 100, 1)}%</small>` : `<span>${fmt(pct(w10, c) * 100, 1)}%</span>`) : '');
        html(idEl, '<div></div><div class="pop-th pop-dir">Homens</div><div></div><div class="pop-th">Mulheres</div><div></div>'
            + [...FAIXAS_IDADE].reverse().map(([c, r]) => { const h = 'H' + c.slice(1), m = 'M' + c.slice(1);
                return `<div class="pop-val pop-dir">${valor(h)}</div><div class="pop-barra pop-esq">${barras(h, 'h')}</div><div class="pop-faixa">${r}</div>`
                    + `<div class="pop-barra">${barras(m, 'm')}</div><div class="pop-val">${valor(m)}</div>`; }).join(''));
    };
    renderPiramide('pop-idades', v10, v22);
    if (C) renderPiramide('pop-idades-cidade', C['2010'].v, C['2022'].v);

    // composição: ocupação (2 pizzas) + instrução (2 barras empilhadas) em cada coluna
    const cores = ['pop-c1', 'pop-c2', 'pop-c3', 'pop-c4', 'pop-c5'];
    const COMP = { ocupacao: { itens: ITENS_AMOSTRA.slice(0, 5), nomes: ['Próprio pago', 'Próprio, pagando', 'Alugado', 'Cedido', 'Outra'] },
                   instrucao: { itens: ITENS_AMOSTRA.slice(5, 9), nomes: ['Sem instrução / fund. incompleto', 'Fund. completo / médio incompleto', 'Médio completo / superior incompleto', 'Superior completo'] } };
    const ordemDaPizza = soma => { const iMaior = soma.indexOf(Math.max(...soma));
        const resto = soma.map((v, i) => i).filter(i => i !== iMaior).sort((p, q) => soma[q] - soma[p]);
        return [iMaior, resto.at(-1), resto[0], ...resto.slice(2, -1).reverse(), resto[1]].filter((i, k, l) => i != null && l.indexOf(i) === k); };
    const pizza = (d, nomes, ordem, mid) => { const t = d.reduce((x, y) => x + y, 0) || 1, R = 86, CX = 265, CY = 118, GAP = 48, COL = R + 34;
        const P = (r, q) => `${(CX + r * Math.cos(q)).toFixed(1)} ${(CY + r * Math.sin(q)).toFixed(1)}`, rot = [];
        let a = -d[ordem[0]] / t * Math.PI, svg = '';
        ordem.forEach(i => { const v = d[i], b = a + v / t * 2 * Math.PI, m = (a + b) / 2;
            if (v > 0) { svg += `<path class="${cores[i]}" d="M${CX} ${CY}L${P(R, a)}A${R} ${R} 0 ${v / t > .5 ? 1 : 0} 1 ${P(R, b)}Z"><title>${nomes[i]}: ${fmt(v, 1)}%</title></path>`;
                rot.push({ i, v, m, dir: Math.cos(m) >= 0 || i === ordem[1], y: CY + (R + 16) * Math.sin(m) }); }
            a = b; });
        [true, false].forEach(dir => { const l = rot.filter(o => o.dir === dir).sort((p, q) => p.y - q.y);
            l.forEach((o, k) => { o.y = Math.max(o.y, k ? l[k - 1].y + GAP : 22); });
            for (let k = l.length - 1; k >= 0; k--) l[k].y = Math.min(l[k].y, k < l.length - 1 ? l[k + 1].y - GAP : 2 * CY - 14); });
        rot.forEach(o => { const s = o.dir ? 1 : -1, xc = CX + s * COL, anc = o.dir ? 'start' : 'end', xr = xc - s * 10;
            svg += `<polyline class="pop-seta" points="${xc} ${o.y.toFixed(1)} ${xr} ${o.y.toFixed(1)} ${P(R + 2, o.m)}" marker-end="url(#${mid})"/>`
                + `<text x="${xc + s * 6}" y="${(o.y + 6).toFixed(1)}" text-anchor="${anc}"><tspan class="pop-rot-v">${fmt(o.v, 1)}%</tspan></text>`
                + `<text class="pop-rot" x="${xc + s * 6}" y="${(o.y + 24).toFixed(1)}" text-anchor="${anc}">${nomes[o.i]}</text>`; });
        return `<svg viewBox="0 0 530 254" role="img" aria-label="Ocupação dos domicílios"><defs><marker id="${mid}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8Z" fill="#475569" style="stroke:none"/></marker></defs>${svg}</svg>`; };
    const renderComposicao = (idOc, idLegOc, idIn, idLegIn, w10, w22, suf) => {
        const dadosDe = k => [w10, w22].map(v => COMP[k].itens.map(([c]) => (am(v, c) || 0) * 100));
        const dOc = dadosDe('ocupacao'), dIn = dadosDe('instrucao'), ordemOc = ordemDaPizza(dOc[0].map((v, i) => v + dOc[1][i]));
        html(idOc, `<div class="pop-pizzas">${['2010', '2022'].map((y, k) => `<div>${pizza(dOc[k], COMP.ocupacao.nomes, ordemOc, `pop-ponta-${suf}-${k}`)}<span>Censo ${y}</span></div>`).join('')}</div>`);
        html(idLegOc, '');
        html(idIn, `<div class="pop-pilhas">${['2010', '2022'].map((y, k) => `<span>${y}</span><div class="pop-pilha">${dIn[k].map((v, i) => `<div class="${cores[i]}" style="flex:${v} 1 0" title="${COMP.instrucao.nomes[i]}: ${fmt(v, 1)}%">${v >= 6 ? fmt(v, 1) + '%' : ''}</div>`).join('')}</div>`).join('')}</div>`);
        html(idLegIn, COMP.instrucao.nomes.map((n, i) => `<span><i class="${cores[i]}"></i>${n}</span>`).join(''));
    };
    renderComposicao('pop-comp-ocupacao', 'pop-leg-ocupacao', 'pop-comp-instrucao', 'pop-leg-instrucao', v10, v22, 'area');
    if (C) renderComposicao('pop-comp-ocupacao-cidade', 'pop-leg-ocupacao-cidade', 'pop-comp-instrucao-cidade', 'pop-leg-instrucao-cidade', C['2010'].v, C['2022'].v, 'cid');

    // listagem dos setores censitários usados na análise (2022 e 2010)
    const renderListaSetores = (anoC, idTb, idTit) => {
        const S = A[anoC], itens = S.itens || [];
        txt(idTit, `Censo ${anoC} (${fmt(itens.length, 0)} ${itens.length === 1 ? 'setor' : 'setores'}${S.sigilo ? ` · ${S.sigilo} sigilo` : ''})`);
        const colProp = proporcional ? '<th>% área</th>' : '';
        html(idTb, `<thead><tr><th>#</th><th>Código do setor (CD_SETOR)</th><th>Área (ha)</th><th>Pop.</th><th>DPPO</th><th>Renda resp.</th>${colProp}</tr></thead><tbody>`
            + itens.map((it, idx) => `<tr><td>${idx + 1}</td><td class="pop-cd">${it.cd}</td><td>${it.areaHa == null ? '-' : fmt(it.areaHa * it.peso, 2)}</td>`
                + `<td>${it.pop == null ? '<span class="pop-sig">(X)</span>' : fmtInt(it.pop * it.peso)}</td>`
                + `<td>${it.dppo == null ? '-' : fmtInt(it.dppo * it.peso)}</td>`
                + `<td>${it.renda == null ? '-' : fmtMoeda(it.renda)}</td>`
                + (proporcional ? `<td>${fmt(it.peso * 100, 0)}%</td>` : '') + '</tr>').join('')
            + `</tbody><tfoot><tr class="pop-total"><th colspan="2">Total (${fmt(itens.length, 0)} setores)</th><td>${fmt(S.v.AREA_HA, 2)}</td>`
            + `<td>${fmtInt(S.v.POP_T)}</td><td>${fmtInt(S.v.DPPO)}</td><td>${S.renda == null ? '-' : fmtMoeda(S.renda)}</td>`
            + (proporcional ? '<td>—</td>' : '') + '</tr></tfoot>');
    };
    renderListaSetores('2022', 'tb-pop-setores-2022', 'txt-pop-set22-tit');
    renderListaSetores('2010', 'tb-pop-setores-2010', 'txt-pop-set10-tit');
}

MODULO('populacao', {
    iniciar() {
        const sec = $('tab-populacao');
        sec.addEventListener('change', e => {
            if (e.target.id && e.target.id.startsWith('pop-cam-')) { desenharEstudoNoMapa(true); return; }
            if (e.target.tagName === 'SELECT') schedule();
        });
        sec.addEventListener('click', e => {
            if (e.target.closest('#pop-btn-enquadrar')) { enquadrarEstudoNoMapa(); return; }
            const cp = e.target.closest('[data-copiar-setores]');
            if (cp && estudoPop.estado === 'pronto') {
                const anoC = cp.dataset.copiarSetores, lista = (estudoPop.anos[anoC]?.itens || []).map(it => it.cd).join('\n');
                if (lista && navigator.clipboard) {
                    navigator.clipboard.writeText(lista).then(() => {
                        const orig = cp.innerHTML;
                        cp.textContent = 'Copiado!';
                        setTimeout(() => { cp.innerHTML = orig; }, 1400);
                    }).catch(() => {});
                }
                return;
            }
            const fx = e.target.closest('[data-aid-faixa]');
            if (fx) {
                const mins = [5, 10, 15], idx = Number(fx.dataset.aidFaixa);
                if ($('inp-pop-faixa')) $('inp-pop-faixa').value = String(mins[idx] || 15);
                schedule();
                return;
            }
            const b = e.target.closest('.pop-chip');
            if (!b) return;
            const censo = b.dataset.censo, outroCenso = censo === '2010' ? '2022' : '2010';
            const outro = document.querySelector(`#pop-chips-censo [data-censo="${outroCenso}"]`);
            if (b.getAttribute('aria-pressed') !== 'false' && outro.getAttribute('aria-pressed') === 'false') return;
            const novo = String(b.getAttribute('aria-pressed') === 'false');
            sec.querySelectorAll(`.pop-chip[data-censo="${censo}"]`).forEach(x => x.setAttribute('aria-pressed', novo));
            schedule();
        });
    },
    aoAbrir() {
        if (typeof levarSigPara === 'function') levarSigPara('lugar-mapa-populacao');
        schedule();
        setTimeout(() => { if (camadaPopBounds) enquadrarEstudoNoMapa(); }, 80);
    },
    ajustarImpressao() { if (estudoPop.estado === 'pronto') renderPopulacao({ uhs: int('inp-uhs') }, true); },
    calcular(ctx) { renderPopulacao(ctx); return []; }
});
