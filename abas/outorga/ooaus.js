/* UP! Urban Planning — aba OUTORGA ONEROSA: a OOAUS/ZEU (Lei 6.795/2022 e Decreto 15.253/2022), alteração do uso rural para
   urbano de loteamento na Zona de Expansão Urbana. A conta é calcularOoaus (nucleo/outorga.js); os fatores, REGRAS.OOAUS.
   Requisito (Art. 1º): o lote na ZEU, pela Análise geral do Imóvel. P (% fora do perímetro urbano): pelo mapa, o terreno em
   análise cruzado com a camada Perímetro Urbano (uma vez por forma do terreno), ou o valor digitado. */
'use strict';

const CAMADA_ZEU = 'LIM_ZONA_EXPANSAO_URBANA', CAMADA_PERIMETRO = 'LIM_PERIMETRO_URBANO';

// parte do terreno fora do perímetro urbano, em % (null: sem terreno no mapa ou sem a camada)
let foraDoPerimetro = { forma: null, p: null, calculando: false };
async function calcularForaDoPerimetro() {
    const t = typeof terrenoGeoJSON === 'function' ? terrenoGeoJSON() : null;
    const forma = t ? JSON.stringify(t.geometry.coordinates) : null;
    if (forma === foraDoPerimetro.forma) return;
    if (!t || t.geometry.type === 'MultiPoint' || !window.turf) { foraDoPerimetro = { forma, p: null, calculando: false }; return; }
    foraDoPerimetro = { forma, p: null, calculando: true };
    let p = null;
    try {
        const c = listaCamadas().find(x => x.chave === CAMADA_PERIMETRO), [x0, y0, x1, y1] = turf.bbox(t);
        const dentro = (await feicoesDaCamada(c, [x0 - FOLGA_GRAUS, y0 - FOLGA_GRAUS, x1 + FOLGA_GRAUS, y1 + FOLGA_GRAUS])).reduce((s, f) => s + areaComum(t, f), 0);
        p = Math.max(0, Math.min(100, 100 * (1 - dentro / turf.area(t))));
    } catch (e) { p = null; }
    if (foraDoPerimetro.forma !== forma) return;                    // o terreno mudou enquanto calculava
    foraDoPerimetro = { forma, p, calculando: false };
    schedule();
}

function parametrosOoaus(ctx) {
    const v = id => ($(id) || {}).value || '', pDig = v('inp-ooaus-p').trim();
    return { a: parseBR(v('inp-ooaus-a')) || ctx.areaLote || 0, excl: parseBR(v('inp-ooaus-excl')) || 0,
             p: pDig !== '' && Number.isFinite(parseBR(pDig)) ? Math.max(0, Math.min(100, parseBR(pDig))) : foraDoPerimetro.p ?? 100,
             vtu: parseBR(v('inp-ooaus-vtu')) || REGRAS.OOAUS.vtu, natureza: v('inp-ooaus-natureza'), local: v('inp-ooaus-local'),
             isento: !!v('inp-ooaus-isencao') };
}

function renderOoaus(ctx) {
    calcularForaDoPerimetro();
    const p = parametrosOoaus(ctx), r = calcularOoaus(p), R = REGRAS.OOAUS;
    $('inp-ooaus-a').placeholder = ctx.areaLote > 0 ? fmtM2(ctx.areaLote) + ' (aba Imóvel)' : 'área do lote (aba Imóvel)';
    $('inp-ooaus-p').placeholder = foraDoPerimetro.calculando ? 'calculando pelo mapa...'
        : foraDoPerimetro.p != null ? fmt(foraDoPerimetro.p, 2) + '% (pelo mapa)' : '100% (sem terreno no mapa)';
    $('inp-ooaus-vtu').placeholder = `${fmtMoeda(R.vtu)} (${R.vtuAno}, PLANURB)`;
    renderRequisitoOoaus();

    const fn = R.fn[p.natureza], fl = R.fl[p.local];
    txt('txt-ooaus-aliq', p.a > 0 ? fmtM2(Math.max(0, p.a - p.excl)) : '-');
    txt('txt-ooaus-vtu', fmtMoeda(p.vtu));
    txt('txt-ooaus-p', fmt(p.p, 2) + '%');
    txt('txt-ooaus-fn', fn != null ? fmt(fn, 2) : '-');
    txt('txt-ooaus-fl', fl != null ? fmt(fl, 2) : '-');
    txt('txt-ooaus-formula', !r ? 'Voaus = ((A × VTu) × (P/100)) × Fn × Fl'
        : `Voaus = ((${fmt(r.aLiq)} × ${fmtMoeda(r.vtu)}) × (${fmt(r.p, 2)}/100)) × ${fmt(r.fn, 2)} × ${fmt(r.fl, 2)} = ${fmtMoeda(r.vo)}`);
    const se = (id, f) => txt(id, r ? f() : '-');
    se('txt-ooaus-valor', () => fmtMoeda(r.valor));
    r ? r.parcelas.forEach((v, i) => txt('txt-ooaus-parc' + (i + 1), fmtMoeda(v))) : [1, 2, 3].forEach(i => txt('txt-ooaus-parc' + i, '-'));
    se('txt-ooaus-m2', () => r.aLiq > 0 ? fmtMoeda(r.porM2) : '-');
    const msg = !(p.a > 0) ? ['', 'Informe a área do terreno (aba Imóvel ou aqui).']
        : !p.natureza ? ['warn', 'Escolha a natureza do loteamento (Fn).']
        : !p.local ? ['warn', 'Escolha a localização (Fl): lindeiro a loteamento com ou sem pavimentação.']
        : r.isento ? ['ok', 'Isento do pagamento (Art. 4º' + ($('inp-ooaus-isencao').value === 'partilha' ? ', II: também dispensado do EIV).' : ', III: 5 anos para regularizar).')]
        : r.p <= 0 ? ['ok', 'Não há OOAUS: o terreno está todo dentro do perímetro urbano.']
        : ['ok', `Valor estimado da OOAUS: ${fmtMoeda(r.valor)} (${fmt(r.p, 2)}% da área fora do perímetro urbano).`];
    const el = $('txt-ooaus-msg');
    el.textContent = msg[1]; el.className = 'oodc-msg' + (msg[0] ? ' oodc-' + msg[0] : '');
}

/* Art. 1º: loteamento na ZEU (a camada da Zona de Expansão Urbana, cruzada pela Análise geral); Art. 7º, § 2º: parte fora */
function renderRequisitoOoaus() {
    const pronto = typeof insercao !== 'undefined' && insercao.estado === 'pronto';
    const zeu = pronto ? (insercao.camadas[CAMADA_ZEU] || []).reduce((t, a) => t + (a.parte || 0), 0) : 0;
    const req = $('txt-ooaus-requisito');
    req.className = 'oodc-requisito' + (!pronto ? '' : zeu > 0 ? ' oodc-ok' : ' oodc-fail');
    req.textContent = !pronto ? 'Zona de Expansão Urbana (Lei 6.795/2022, Art. 1º): marque o lote em análise na aba Imóvel para verificar.'
        : !zeu ? 'Lote fora da Zona de Expansão Urbana: a OOAUS não se aplica (Art. 1º).'
        : `Lote na Zona de Expansão Urbana: ${fmtParte(Math.min(zeu, 1))}.`
          + (zeu < 0.9995 ? ' Gleba parte na ZEU e parte na zona rural: desmembrar e usar só a parte na ZEU (Art. 7º, § 2º).' : '');
}
