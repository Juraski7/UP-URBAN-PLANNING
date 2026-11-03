/* UP! Urban Planning — aba IMÓVEL: CAMADAS da cidade no mapa (Imóvel e Visualizador) e quadro INSERÇÃO DO IMÓVEL
   As camadas ficam em camadas/<cidade>/ (ferramentas/gerar_camadas.py, a partir do projeto QGIS e dos shapefiles):
   indice.js define CAMADAS_ARVORE (grupos e camadas na ordem do QGIS, com a simbologia do .sld) e cada <CHAVE>.js chama
   CAMADA(chave, geojson). Camada grande vem em ladrilhos (CAMADA_LADRILHO), baixados só na área visível, a partir de um zoom.
   Tudo é carregado sob demanda (funciona aberto do disco).
   • Mapa: botão CAMADAS (canto superior direito) abre a árvore: grupo liga/desliga as camadas dele; ▸ mostra as classes.
     As camadas ligadas ficam lembradas neste navegador. Clique numa feição: os dados dela.
   • Quadro: o lote em análise (terrenos.js; sem polígono, o ponto do arquivo importado) é cruzado com as camadas do
     PDDUA + LOUOS (Turf.js): em quais está inserido e que parte do terreno fica em cada uma. Avaliação preliminar. */
'use strict';

let CAMADAS_ARVORE = [];                                       // camadas/<cidade>/indice.js
const CAMADAS_DADOS = {}, LADRILHOS_DADOS = {};                // chave -> GeoJSON (WGS84); chave -> { id: GeoJSON }
function CAMADA(chave, geojson) { CAMADAS_DADOS[chave] = geojson; }
function CAMADA_LADRILHO(chave, id, geojson) { (LADRILHOS_DADOS[chave] ??= {})[id] = geojson; }

const pastaCamadas = () => `camadas/${CLIENTE.cidade}/`;
const scriptsPedidos = {};
/* Carrega um .js uma vez só (quem pedir de novo recebe a mesma promessa) */
const carregarScript = src => scriptsPedidos[src] ??= new Promise((ok, erro) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = ok;
    s.onerror = () => { delete scriptsPedidos[src]; erro(new Error('arquivo não encontrado: ' + src)); };
    document.head.appendChild(s);
});
const listaCamadas = (itens = CAMADAS_ARVORE) => itens.flatMap(it => it.grupo ? listaCamadas(it.itens) : [it]);

/* Ladrilhos (ids "i_j", grade de lado c.ladrilhos.passo em graus) que cobrem o retângulo [oeste, sul, leste, norte] */
function ladrilhosEm(c, [x0, y0, x1, y1]) {
    const { passo, ids } = c.ladrilhos, existe = new Set(ids), lista = [];
    for (let i = Math.floor((x0 + 180) / passo); i <= Math.floor((x1 + 180) / passo); i++)
        for (let j = Math.floor((y0 + 90) / passo); j <= Math.floor((y1 + 90) / passo); j++)
            if (existe.has(i + '_' + j)) lista.push(i + '_' + j);
    return lista;
}
const carregarLadrilho = (c, id) => carregarScript(`${pastaCamadas()}ladrilhos/${c.chave}/${id}.js`).then(() => LADRILHOS_DADOS[c.chave][id]);

/* Feições da camada: inteira, ou (em ladrilhos) as dos ladrilhos que tocam o retângulo; polígono repetido entre ladrilhos: uma vez */
async function feicoesDaCamada(c, retangulo) {
    if (!c.ladrilhos) {
        await carregarScript(pastaCamadas() + c.chave + '.js');
        return CAMADAS_DADOS[c.chave].features;
    }
    const partes = await Promise.all(ladrilhosEm(c, retangulo).map(id => carregarLadrilho(c, id)));
    const vistos = new Set();
    return partes.flatMap(p => p.features).filter(f => f.properties.k == null || !vistos.has(f.properties.k) && vistos.add(f.properties.k));
}

/* =========================================================
   SIMBOLOGIA (regras do .sld: área, linha, ponto, hachura)
   ========================================================= */
const hachuras = {};
/* Hachura como padrão do canvas (o Leaflet aceita um CanvasPattern no fillColor) */
function padraoHachura(h) {
    const chave = JSON.stringify(h);
    if (hachuras[chave]) return hachuras[chave];
    const a = ((h.ang % 180) + 180) % 180, diagonal = a === 45 || a === 135;
    // passo = distância entre as linhas; na diagonal, o ladrilho do padrão é √2 maior
    const n = Math.max(4, Math.round(h.passo * (diagonal ? Math.SQRT2 : 1))), cv = document.createElement('canvas');
    cv.width = cv.height = n;
    const ctx = cv.getContext('2d');
    ctx.strokeStyle = h.cor; ctx.lineWidth = h.larg;
    ctx.beginPath();
    if (a === 45) { ctx.moveTo(-1, n + 1); ctx.lineTo(n + 1, -1); ctx.moveTo(-1, 1); ctx.lineTo(1, -1); ctx.moveTo(n - 1, n + 1); ctx.lineTo(n + 1, n - 1); }
    else if (a === 135) { ctx.moveTo(-1, -1); ctx.lineTo(n + 1, n + 1); ctx.moveTo(n - 1, -1); ctx.lineTo(n + 1, 1); ctx.moveTo(-1, n - 1); ctx.lineTo(1, n + 1); }
    else if (a === 90) { ctx.moveTo(n / 2, 0); ctx.lineTo(n / 2, n); }
    else { ctx.moveTo(0, n / 2); ctx.lineTo(n, n / 2); }
    ctx.stroke();
    return hachuras[chave] = ctx.createPattern(cv, 'repeat');
}
const tracejado = s => s && s.tracejado ? s.tracejado.replace(/;/g, ' ') : null;
/* Estilo do Leaflet para um símbolo de área ou linha; op = opacidade da camada no QGIS */
function estiloDoSimbolo(s, op) {
    if (s.t === 'linha') return { stroke: true, color: s.cor, weight: s.larg, opacity: op, dashArray: tracejado(s), fill: false };
    if (s.hachura) return { stroke: false, fill: true, fillColor: padraoHachura(s.hachura), fillOpacity: op };
    const ct = s.contorno;
    return { stroke: !!ct, color: ct ? ct.cor : '#000', weight: ct ? ct.larg : 0, opacity: op, dashArray: tracejado(ct),
             fill: !!s.preench, fillColor: s.preench || '#000', fillOpacity: op };
}
/* Símbolo de ponto: círculo no canvas; outra forma (ex.: cruz da Saúde), ícone SVG */
function marcadorDoSimbolo(s, op, ll, base) {
    if (s.forma === 'circle') return L.circleMarker(ll, { ...base, radius: s.tam / 2, fillColor: s.preench || '#000', fill: !!s.preench,
        fillOpacity: op, color: s.cor || s.preench, weight: s.cor ? s.larg : 0, stroke: !!s.cor, opacity: op });
    const t = Math.round(s.tam);
    return L.marker(ll, { pane: base.pane, interactive: base.interactive, keyboard: false, pmIgnore: true, snapIgnore: true, opacity: op,
        icon: L.divIcon({ className: 'camada-icone', iconSize: [t, t], html: svgPonto(s, t) }) });
}
function svgPonto(s, t, cx = t / 2, cy = t / 2) {
    const f = s.preench || 'none', c = s.cor || 'none', w = s.larg || 0, r = s.tam / 2;
    if (s.forma === 'cross_fill' || s.forma === 'cross') {
        const a = r * 0.3;
        return `<svg width="${t}" height="${t}" viewBox="0 0 ${t} ${t}"><path d="M${cx - a} ${cy - r}h${2 * a}v${r - a}h${r - a}v${2 * a}h${a - r}v${r - a}h${-2 * a}v${a - r}h${a - r}v${-2 * a}h${r - a}z" fill="${f}" stroke="${c}" stroke-width="${w}"/></svg>`;
    }
    return `<svg width="${t}" height="${t}" viewBox="0 0 ${t} ${t}"><circle cx="${cx}" cy="${cy}" r="${Math.max(r - w / 2, 1)}" fill="${f}" stroke="${c}" stroke-width="${w}"/></svg>`;
}
/* Amostra (SVG 18 x 14) de uma regra, para a árvore de camadas */
function amostraRegra(regra, tipo) {
    let defs = '', corpo = '';
    regra.simbolos.forEach((s, i) => {
        if (s.t === 'linha') { corpo += `<line x1="1" y1="7" x2="17" y2="7" stroke="${s.cor}" stroke-width="${Math.min(s.larg, 4)}"${s.tracejado ? ` stroke-dasharray="${tracejado(s)}"` : ''}/>`; return; }
        if (s.t === 'ponto') { corpo += svgPonto({ ...s, tam: Math.min(s.tam, 13) }, 18).replace(/^<svg[^>]*>|<\/svg>$/g, '').replace(/cx="9" cy="9"/, 'cx="9" cy="7"').replace(/M([\d.]+) ([\d.]+)/, (m, x, y) => `M${x} ${y - 2}`); return; }
        if (s.hachura) {
            const h = s.hachura;
            defs += `<pattern id="hq${i}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(${-h.ang})"><line x1="0" y1="2.5" x2="5" y2="2.5" stroke="${h.cor}" stroke-width="${Math.min(h.larg, 1.5)}"/></pattern>`;
            corpo += `<rect x="1.5" y="1.5" width="15" height="11" fill="url(#hq${i})"/>`;
            return;
        }
        const ct = s.contorno;
        corpo += `<rect x="1.5" y="1.5" width="15" height="11" fill="${s.preench || 'none'}" stroke="${ct ? ct.cor : 'none'}" stroke-width="${ct ? Math.min(ct.larg, 2) : 0}"${ct && ct.tracejado ? ` stroke-dasharray="${tracejado(ct)}"` : ''}/>`;
    });
    return `<svg class="camada-amostra" width="18" height="14" viewBox="0 0 18 14">${defs ? `<defs>${defs}</defs>` : ''}${corpo}</svg>`;
}

/* =========================================================
   CAMADAS NO MAPA
   ========================================================= */
const camadasMapa = {};                    // chave -> { c, grupo (no mapa quando ligada), passes, vistos, pedidos }
const CHAVE_LIGADAS = 'up-camadas-ligadas';
const camadasLigadas = () => listaCamadas().filter(c => camadasMapa[c.chave] && map.hasLayer(camadasMapa[c.chave].grupo));

async function initCamadas() {
    if (!map) return;
    try { await carregarScript(pastaCamadas() + 'indice.js'); }
    catch (e) { insercao = { estado: 'erro' }; return renderInsercao(); }
    // abaixo do terreno e das medições (overlayPane = 400); canvas: milhares de feições sem travar
    map.createPane('camadasCidade').style.zIndex = 350;
    map.createPane('camadasPontos').style.zIndex = 360;
    const renderer = L.canvas({ pane: 'camadasCidade', padding: 0.3 });
    listaCamadas().forEach(c => { camadasMapa[c.chave] = montarCamada(c, renderer); });
    montarPainelCamadas();
    let salvas = [];
    try { salvas = JSON.parse(localStorage.getItem(CHAVE_LIGADAS) || '[]'); } catch (e) {}
    salvas.forEach(ch => camadasMapa[ch] && ligarCamada(ch, true, false));
    map.on('moveend', carregarLadrilhosVisiveis);
    map.on('zoomend', atualizarPainelCamadas);
    renderInsercao();
    observarTerreno();
}

/* Uma camada = um passe por símbolo da regra (ex.: contorno preto + tracejado amarelo); o último passe recebe o clique */
function montarCamada(c, renderer) {
    const n = Math.max(...c.regras.map(r => r.simbolos.length));
    const regraDe = f => c.regras[f.properties.s || 0];
    const grupo = L.layerGroup();
    const passes = Array.from({ length: n }, (_, k) => {
        const base = { pane: c.tipo === 'ponto' ? 'camadasPontos' : 'camadasCidade', renderer, pmIgnore: true, snapIgnore: true };
        const camada = L.geoJSON(null, {
            ...base,
            filter: f => !!regraDe(f).simbolos[k],
            style: f => estiloDoSimbolo(regraDe(f).simbolos[k], c.opacidade),
            pointToLayer: (f, ll) => marcadorDoSimbolo(regraDe(f).simbolos[k], c.opacidade, ll, { ...base, interactive: k === regraDe(f).simbolos.length - 1 }),
            onEachFeature: (f, l) => {
                if (k !== regraDe(f).simbolos.length - 1) { l.options.interactive = false; return; }
                l.on('click', e => {
                    if (ferramentaAtiva() || modoApagar) return;       // o clique é da ferramenta de medição
                    L.popup({ maxWidth: 360 }).setLatLng(e.latlng).setContent(popupFeicao(c, f)).openOn(map);
                });
            }
        });
        grupo.addLayer(camada);
        return camada;
    });
    return { c, grupo, passes, vistos: new Set(), pedidos: {} };
}
function popupFeicao(c, f) {
    const regra = c.regras.length > 1 ? c.regras[f.properties.s || 0].titulo : '';
    const linhas = (f.properties.a || []).map((v, i) => v ? `<tr><td>${escHtml(c.campos[i])}</td><td>${escHtml(v)}</td></tr>` : '').join('');
    return `<div class="camada-popup"><b>${escHtml(c.rotulo)}</b>${regra ? `<div>${escHtml(regra)}</div>` : ''}${linhas ? `<table>${linhas}</table>` : ''}</div>`;
}
function adicionarFeicoes(cm, features) {
    const novas = features.filter(f => f.properties.k == null || !cm.vistos.has(f.properties.k) && cm.vistos.add(f.properties.k));
    if (novas.length) cm.passes.forEach(p => p.addData({ type: 'FeatureCollection', features: novas }));
}

function ligarCamada(chave, ligar, lembrar = true) {
    const cm = camadasMapa[chave];
    if (ligar) {
        cm.grupo.addTo(map);
        if (!cm.c.ladrilhos && !cm.pedidos.tudo) {
            cm.pedidos.tudo = feicoesDaCamada(cm.c).then(fs => { adicionarFeicoes(cm, fs); atualizarPainelCamadas(); })
                .catch(() => { delete cm.pedidos.tudo; aviso('Não foi possível carregar a camada ' + cm.c.rotulo + '.'); });
        }
        carregarLadrilhosVisiveis();
    } else map.removeLayer(cm.grupo);
    if (lembrar) {
        try { localStorage.setItem(CHAVE_LIGADAS, JSON.stringify(camadasLigadas().map(c => c.chave))); } catch (e) {}
        preencherImpressao();                                  // legenda do mapa impresso
    }
    atualizarPainelCamadas();
}
/* Ladrilhos da área visível das camadas ligadas, a partir do zoom de cada uma */
function carregarLadrilhosVisiveis() {
    const b = map.getBounds().pad(0.2), ret = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
    camadasLigadas().filter(c => c.ladrilhos && map.getZoom() >= c.ladrilhos.zoom).forEach(c => {
        const cm = camadasMapa[c.chave];
        ladrilhosEm(c, ret).filter(id => !cm.pedidos[id]).forEach(id => {
            cm.pedidos[id] = carregarLadrilho(c, id).then(gj => { adicionarFeicoes(cm, gj.features); atualizarPainelCamadas(); })
                .catch(() => { delete cm.pedidos[id]; });
        });
    });
}

/* Árvore de camadas: botão no canto do mapa que abre o painel */
function montarPainelCamadas() {
    const Controle = L.Control.extend({
        options: { position: 'topright' },
        onAdd() {
            const el = L.DomUtil.create('div', 'leaflet-bar camadas-controle');
            el.innerHTML = `<button type="button" class="camadas-botao" title="Camadas da cidade"><i class="fa-solid fa-layer-group"></i> CAMADAS</button>
                <div class="camadas-painel hidden" id="camadas-painel"></div>`;
            L.DomEvent.disableClickPropagation(el);
            L.DomEvent.disableScrollPropagation(el);
            el.querySelector('.camadas-botao').onclick = () => el.querySelector('.camadas-painel').classList.toggle('hidden');
            return el;
        }
    });
    new Controle().addTo(map);
    const painel = $('camadas-painel');
    painel.innerHTML = htmlArvore(CAMADAS_ARVORE);
    painel.addEventListener('change', e => {
        const ch = e.target.dataset.camada, gr = e.target.closest('.camadas-grupo');
        if (ch) return ligarCamada(ch, e.target.checked);
        if (e.target.dataset.grupo != null && gr)               // grupo: liga/desliga todas as camadas dele
            gr.querySelectorAll('input[data-camada]').forEach(i => { if (i.checked !== e.target.checked) ligarCamada(i.dataset.camada, e.target.checked); });
    });
    painel.addEventListener('click', e => {
        const seta = e.target.closest('[data-abrir]');
        if (seta) seta.parentElement.parentElement.classList.toggle('aberto');
    });
}
function htmlArvore(itens) {
    return itens.map(it => {
        if (it.grupo) return `<div class="camadas-grupo"><div class="camadas-linha"><span class="camadas-seta" data-abrir>▸</span>`
            + `<label><input type="checkbox" data-grupo> <b>${escHtml(it.grupo)}</b></label></div><div class="camadas-filhos">${htmlArvore(it.itens)}</div></div>`;
        const varias = it.regras.length > 1;
        return `<div class="camadas-item"><div class="camadas-linha">${varias ? '<span class="camadas-seta" data-abrir>▸</span>' : '<span class="camadas-seta"></span>'}`
            + `<label><input type="checkbox" data-camada="${it.chave}"> ${varias ? '' : amostraRegra(it.regras[0], it.tipo)}${escHtml(it.rotulo)}</label>`
            + `<span class="camadas-estado" id="camada-estado-${it.chave}"></span></div>`
            + (varias ? `<div class="camadas-filhos camadas-classes">${it.regras.map(r => `<div>${amostraRegra(r, it.tipo)}${escHtml(r.titulo)}</div>`).join('')}</div>` : '')
            + '</div>';
    }).join('');
}
function atualizarPainelCamadas() {
    const painel = $('camadas-painel');
    if (!painel) return;
    listaCamadas().forEach(c => {
        const cm = camadasMapa[c.chave], ligada = map.hasLayer(cm.grupo);
        const caixa = painel.querySelector(`input[data-camada="${c.chave}"]`);
        if (caixa) caixa.checked = ligada;
        const longe = ligada && c.ladrilhos && map.getZoom() < c.ladrilhos.zoom;
        const carregando = ligada && !longe && Object.values(cm.pedidos).length && !cm.passes[0].getLayers().length && !cm.vistos.size;
        txt('camada-estado-' + c.chave, longe ? 'aproxime o mapa' : carregando ? '...' : '');
    });
    painel.querySelectorAll('.camadas-grupo').forEach(g => {
        const cs = [...g.querySelectorAll('input[data-camada]')], n = cs.filter(i => i.checked).length;
        const caixa = g.querySelector('input[data-grupo]');
        caixa.checked = n > 0 && n === cs.length;
        caixa.indeterminate = n > 0 && n < cs.length;
    });
}

/* =========================================================
   INSERÇÃO DO IMÓVEL: lote em análise x camadas do PDDUA + LOUOS
   ========================================================= */
// abaixo disso é só a divisa encostando (diferença de traçado entre o lote e a base do PDDUA)
const AREA_MINIMA = 1, PARTE_MINIMA = 0.001;                   // m² e fração do terreno (0,1%)
// camadas de linha (eixos de via): conta a via até essa distância do terreno (o eixo fica meia pista além da divisa)
const DISTANCIA_LINHA = 30, FOLGA_GRAUS = 0.0004;              // m; folga do retângulo de busca (~40 m)
let insercao = { estado: 'sem-terreno' }, assinaturaTerreno = null, timerTerreno = 0, versaoInsercao = 0;
const camadasDoQuadro = () => listaCamadas().filter(c => c.quadro);

/* O lote em análise em GeoJSON; sem ele, os pontos do arquivo importado (ex.: marcador do Google Earth). null = sem terreno */
function terrenoGeoJSON() {
    if (loteUniao && loteUniao.layer) {
        const g = loteUniao.layer.toGeoJSON(false).geometry;
        return { type: 'Feature', properties: {}, geometry: g.type === 'Polygon' ? { type: 'MultiPolygon', coordinates: [g.coordinates] } : g };
    }
    const pts = [];
    const marcadores = l => {
        if (l.getLatLng && !l.getLatLngs) pts.push([l.getLatLng().lng, l.getLatLng().lat]);
        else if (l.eachLayer) l.eachLayer(marcadores);
    };
    if (currentLayer) marcadores(currentLayer);
    return pts.length ? { type: 'Feature', properties: {}, geometry: { type: 'MultiPoint', coordinates: pts } } : null;
}

/* Espera as alterações pararem (arrastar um vértice gera muitas) e só recalcula se o terreno mudou (terrenos.js chama) */
function observarTerreno() {
    if (!CAMADAS_ARVORE.length) return;
    clearTimeout(timerTerreno);
    timerTerreno = setTimeout(() => {
        const t = terrenoGeoJSON(), assinatura = t ? JSON.stringify(t.geometry) : '';
        if (assinatura === assinaturaTerreno) return;
        assinaturaTerreno = assinatura;
        analisarInsercao(t);
    }, 400);
}

async function analisarInsercao(terreno) {
    const versao = ++versaoInsercao;
    if (!terreno) { insercao = { estado: 'sem-terreno' }; return renderInsercao(); }
    if (!window.turf) { insercao = { estado: 'erro' }; return renderInsercao(); }
    insercao = { estado: 'carregando' };
    renderInsercao();
    const [x0, y0, x1, y1] = turf.bbox(terreno), ret = [x0 - FOLGA_GRAUS, y0 - FOLGA_GRAUS, x1 + FOLGA_GRAUS, y1 + FOLGA_GRAUS];
    let dados;
    try { dados = await Promise.all(camadasDoQuadro().map(c => feicoesDaCamada(c, ret))); }
    catch (e) {
        if (versao === versaoInsercao) { insercao = { estado: 'erro' }; renderInsercao(); }
        return;
    }
    if (versao !== versaoInsercao) return;                     // o terreno mudou enquanto as camadas carregavam
    const camadas = {};
    camadasDoQuadro().forEach((c, i) => { camadas[c.chave] = insercaoNaCamada(terreno, c, dados[i]); });
    insercao = { estado: 'pronto', ponto: terreno.geometry.type === 'MultiPoint', camadas };
    renderInsercao();
}

/* Área comum (m²) entre o terreno e a feição; geometria inválida na base: NaN se toca (sabe que está, não quanto) */
function areaComum(terreno, f) {
    try {
        const i = turf.intersect(terreno, f);
        return i ? turf.area(i) : 0;
    } catch (e) {
        return turf.booleanIntersects(terreno, f) ? NaN : 0;
    }
}

/* Distância (m) entre o terreno e a linha: 0 se tocam; senão a menor entre vértice de um e traçado do outro */
function distanciaLinha(terreno, f, borda) {
    if (turf.booleanIntersects(terreno, f)) return 0;
    const m = { units: 'meters' }, linhas = turf.flatten(f).features;
    let d = Infinity;
    turf.coordAll(terreno).forEach(v => linhas.forEach(l => { d = Math.min(d, turf.pointToLineDistance(v, l, m)); }));
    if (borda) turf.coordAll(f).forEach(v => borda.forEach(b => { d = Math.min(d, turf.pointToLineDistance(v, b, m)); }));
    return d;
}

/* [{ r: rótulo da feição, area (m²), parte (0 a 1 do terreno; null quando o terreno é ponto) }], maior parte antes;
   camadas de linha: [{ r, dist (m) }], a mais próxima antes */
function insercaoNaCamada(terreno, c, feicoes) {
    const ponto = terreno.geometry.type === 'MultiPoint';
    const pontos = ponto ? terreno.geometry.coordinates.map(p => turf.point(p)) : [];
    const areaTerreno = ponto ? 0 : turf.area(terreno);
    const borda = ponto ? null : turf.flatten(turf.polygonToLine(terreno)).features;       // contorno do terreno (linhas)
    const [x0, y0, x1, y1] = turf.bbox(terreno);
    const linha = c.tipo === 'linha', folga = linha ? FOLGA_GRAUS : 0;
    const achados = new Map();                                 // rótulo -> área somada (feições com o mesmo rótulo) ou menor distância
    const somar = (r, a) => achados.set(r, (achados.get(r) || 0) + a);
    feicoes.forEach(f => {
        const [fx0, fy0, fx1, fy1] = f.bbox ??= turf.bbox(f);
        if (fx0 > x1 + folga || fx1 < x0 - folga || fy0 > y1 + folga || fy1 < y0 - folga) return;
        const r = f.properties.r;
        if (linha) { const d = distanciaLinha(terreno, f, borda); if (d <= DISTANCIA_LINHA) achados.set(r, Math.min(d, achados.get(r) ?? Infinity)); return; }
        if (c.tipo === 'ponto') { if (!ponto && turf.booleanPointInPolygon(f, terreno)) somar(r, 0); return; }
        if (ponto) { if (pontos.some(p => turf.booleanPointInPolygon(p, f))) somar(r, 0); return; }
        somar(r, areaComum(terreno, f));
    });
    return linha ? [...achados].map(([r, dist]) => ({ r, dist })).sort((p, q) => p.dist - q.dist)
        : [...achados].map(([r, area]) => ({ r, area, parte: areaTerreno ? Math.min(area / areaTerreno, 1) : null }))
            .filter(a => ponto || c.tipo === 'ponto' || Number.isNaN(a.area) || (a.area >= AREA_MINIMA && a.parte >= PARTE_MINIMA))
            .sort((p, q) => (q.area || 0) - (p.area || 0));
}

/* =========================================================
   QUADRO INSERÇÃO DO IMÓVEL
   ========================================================= */
const fmtParte = p => fmt(p * 100, p > 0.9995 ? 0 : 1) + '% DO TERRENO';
const fmtDistancia = d => d < 0.5 ? 'TOCA O TERRENO' : `A ${fmt(d, 0)} M DO TERRENO`;
const MSG_INSERCAO = {
    'sem-terreno': 'Marque o lote em análise (estrela na tabela TERRENOS) para verificar.',
    carregando: 'Verificando o terreno nas camadas...',
    erro: 'Não foi possível carregar as camadas (pasta camadas/ ou internet para o Turf.js).',
    pronto: `Pela localização do lote em análise no mapa sobre as camadas do PDDUA / LOUOS (LC 341/2018) e das APAs. Vias e eixos: até ${DISTANCIA_LINHA} m do terreno `
        + '(distância ao eixo da via). Avaliação preliminar: confirmar com a Prefeitura.'
};
function renderInsercao() {
    if (!$('tb-insercao')) return;
    const pronto = insercao.estado === 'pronto';
    html('tb-insercao', camadasDoQuadro().map(c => {
        const achados = pronto ? insercao.camadas[c.chave] : [];
        const valor = insercao.estado === 'carregando' ? '...'
            : !pronto || (insercao.ponto && c.tipo === 'ponto') ? '-'           // ponto x ponto: não se aplica
            : !achados.length ? 'NÃO'
            : achados.map(a => `<b>${escHtml(a.r)}</b>`
                + (a.dist != null ? ` <span class="ins-parte">(${fmtDistancia(a.dist)})</span>`
                   : a.parte > 0 ? ` <span class="ins-parte">(${fmtParte(a.parte)})</span>` : '')).join('<br>');
        return `<tr${achados.length ? ' class="ins-sim"' : ''}><td class="p-2 zu-item font-semibold">${escHtml(c.rotulo.toUpperCase())}</td>`
            + `<td class="p-2 text-center">${valor}</td></tr>`;
    }).join(''));
    txt('txt-insercao-msg', MSG_INSERCAO[insercao.estado]);
}
