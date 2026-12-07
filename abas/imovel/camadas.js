/* UP! Urban Planning — aba IMÓVEL: CAMADAS da cidade no mapa (Imóvel e Visualizador) e quadro INSERÇÃO DO IMÓVEL
   As camadas ficam em camadas/<cidade>/ (ferramentas/gerar_camadas.py, a partir do projeto QGIS e dos shapefiles):
   indice.js define CAMADAS_ARVORE (grupos e camadas na ordem do QGIS, com a simbologia do .sld) e cada <CHAVE>.js chama
   CAMADA(chave, geojson). Camada grande vem em ladrilhos (CAMADA_LADRILHO), baixados só na área visível, a partir de um zoom.
   Tudo é carregado sob demanda (funciona aberto do disco).
   • Mapa (interface de SIG, abas/visualizador): painel CAMADAS na coluna da esquerda: mapa base, filtro (nome da camada, grupo
     ou classe; só as do mapa) e a árvore. Como no QGIS, a caixa do grupo o liga/desliga inteiro sem desmarcar as camadas dele;
     ▸ mostra as classes. Em cada camada: enquadrar, rótulos no mapa e a engrenagem da transparência (exportar: só pelo botão do trilho). O que está
     marcado fica lembrado neste navegador. Clique no mapa: IDENTIFICAR, com a FICHA por seções de cada feição (nomes e
     formatos dos campos vêm do gerador), copiar e enquadrar; num lote (Lotes / Imóveis): analisá-lo, juntá-lo ao lote em
     análise ou tirá-lo dele (vira um terreno "Cadastro" da tabela TERRENOS).
     As camadas no mapa entram, com ícones e classes, na legenda do mapa impresso.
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
// grupo: { grupo, itens }; conjunto (uma linha só na árvore, ex.: polígonos e pontos da mesma lei): { conjunto, itens }
let _listaCamadasRef = null, _listaCamadasLen = -1, _listaCamadasCache = [];
const acharCamadas = itens => itens.flatMap(it => it.itens ? acharCamadas(it.itens) : [it]);
const listaCamadas = (itens = CAMADAS_ARVORE) => {
    if (itens !== CAMADAS_ARVORE) return acharCamadas(itens);
    if (_listaCamadasRef !== CAMADAS_ARVORE || _listaCamadasLen !== CAMADAS_ARVORE.length) {
        _listaCamadasRef = CAMADAS_ARVORE; _listaCamadasLen = CAMADAS_ARVORE.length;
        _listaCamadasCache = acharCamadas(CAMADAS_ARVORE);
    }
    return _listaCamadasCache;
};

/* Ladrilhos (ids "i_j", grade de lado c.ladrilhos.passo em graus) que cobrem o retângulo [oeste, sul, leste, norte] */
function ladrilhosEm(c, [x0, y0, x1, y1]) {
    const { passo, ids } = c.ladrilhos, existe = c.ladrilhos._set ??= new Set(ids), lista = [];
    for (let i = Math.floor((x0 + 180) / passo); i <= Math.floor((x1 + 180) / passo); i++)
        for (let j = Math.floor((y0 + 90) / passo); j <= Math.floor((y1 + 90) / passo); j++)
            if (existe.has(i + '_' + j)) lista.push(i + '_' + j);
    return lista;
}
// ?v=: versão da geração (indice.js) — o navegador não reaproveita um arquivo de uma geração anterior
const versaoDe = c => c.versao ? '?v=' + c.versao : '';
const versaoCamadas = () => Math.max(0, ...listaCamadas().map(c => c.versao || 0)) || Date.now();   // a geração mais nova (busca.js)
const carregarLadrilho = (c, id) => carregarScript(`${pastaCamadas()}ladrilhos/${c.chave}/${id}.js${versaoDe(c)}`).then(() => LADRILHOS_DADOS[c.chave][id]);

/* Feições da camada: inteira, ou (em ladrilhos) as dos ladrilhos que tocam o retângulo; polígono repetido entre ladrilhos: uma vez */
async function feicoesDaCamada(c, retangulo) {
    if (!c.ladrilhos) {
        await carregarScript(pastaCamadas() + c.chave + '.js' + versaoDe(c));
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
    hachuras[chave] = ctx.createPattern(cv, 'repeat');
    hachuraDoPadrao.set(hachuras[chave], h);                   // a cópia em SVG da impressão refaz a hachura (camadasEmSvg)
    return hachuras[chave];
}
const hachuraDoPadrao = new Map();
const tracejado = s => s && s.tracejado ? s.tracejado.replace(/;/g, ' ') : null;
/* Estilo do Leaflet para um símbolo de área ou linha; op = opacidade da camada no QGIS */
function estiloDoSimbolo(s, op) {
    if (s.t === 'linha') return { stroke: true, color: s.cor, weight: s.larg, opacity: op, dashArray: tracejado(s), fill: false };
    if (s.hachura) return { stroke: false, fill: true, fillColor: padraoHachura(s.hachura), fillOpacity: op };
    const ct = s.contorno;
    return { stroke: !!ct, color: ct ? ct.cor : '#000', weight: ct ? ct.larg : 0, opacity: op, dashArray: tracejado(ct),
             fill: !!s.preench, fillColor: s.preench || '#000', fillOpacity: op };
}
/* Símbolo de ponto: círculo no canvas; equipamento (forma "icone"): círculo cheio com o símbolo do Font Awesome; outra forma, SVG */
const htmlIcone = (s, tam, borda) => `<span class="ic-eq" style="--c:${s.preench};width:${tam}px;height:${tam}px;border-width:${borda}px;font-size:${Math.round(tam * 0.46)}px"><i class="fa-solid ${s.icone}"></i></span>`;
function marcadorDoSimbolo(s, op, ll, base) {
    if (s.forma === 'icone') return L.marker(ll, { pane: base.pane, interactive: base.interactive, keyboard: false, pmIgnore: true, snapIgnore: true, opacity: op,
        icon: L.divIcon({ className: 'camada-icone', iconSize: [s.tam, s.tam], html: htmlIcone(s, s.tam, s.larg) }) });
    if (s.forma === 'circle') return L.circleMarker(ll, { ...base, radius: s.tam / 2, fillColor: s.preench || '#000', fill: !!s.preench,
        fillOpacity: op, color: s.cor || s.preench, weight: s.cor ? s.larg : 0, stroke: !!s.cor, opacity: op });
    const t = Math.round(s.tam);
    return L.marker(ll, { pane: base.pane, interactive: base.interactive, keyboard: false, pmIgnore: true, snapIgnore: true, opacity: op,
        icon: L.divIcon({ className: 'camada-icone', iconSize: [t, t], html: `<svg width="${t}" height="${t}" viewBox="0 0 ${t} ${t}">${formaPonto(s, t / 2, t / 2, s.tam / 2)}</svg>` }) });
}
/* Forma de um símbolo de ponto (SVG) com centro (cx, cy) e raio r */
function formaPonto(s, cx, cy, r) {
    const f = s.preench || 'none', c = s.cor || 'none', w = s.larg || 0;
    if (s.forma === 'cross_fill' || s.forma === 'cross') {
        const a = r * 0.3;
        return `<path d="M${cx - a} ${cy - r}h${2 * a}v${r - a}h${r - a}v${2 * a}h${a - r}v${r - a}h${-2 * a}v${a - r}h${a - r}v${-2 * a}h${r - a}z" fill="${f}" stroke="${c}" stroke-width="${w}"/>`;
    }
    return `<circle cx="${cx}" cy="${cy}" r="${Math.max(r - w / 2, 1)}" fill="${f}" stroke="${c}" stroke-width="${w}"/>`;
}

/* Ícones da árvore: todos 18 x 14 px, no mesmo lugar da linha. Linha = traço; área = retângulo (polígono só com
   contorno: retângulo vazado); ponto = símbolo reduzido; várias classes = paleta com as cores das classes */
let seqHachura = 0;
const ICONE = (corpo, defs = '') => `<svg class="camadas-amostra" width="18" height="14" viewBox="0 0 18 14">${defs ? `<defs>${defs}</defs>` : ''}${corpo}</svg>`;
function amostraRegra(regra, tipo) {
    const ic = regra.simbolos.find(s => s.forma === 'icone');
    if (ic) return `<span class="camadas-amostra amostra-icone">${htmlIcone(ic, 15, 1.5)}</span>`;     // equipamento: o próprio ícone, pequeno
    let defs = '', corpo = '';
    const maior = Math.max(1, ...regra.simbolos.filter(s => s.t === 'ponto').map(s => s.tam));
    regra.simbolos.forEach(s => {
        if (s.t === 'ponto') { corpo += formaPonto({ ...s, larg: Math.min(s.larg, 1.5) }, 9, 7, 6 * s.tam / maior); return; }
        const tr = s.t === 'linha' ? s : s.contorno;
        const dash = tr && tr.tracejado ? ` stroke-dasharray="${tracejado(tr).split(' ').map(n => Math.max(2, n / 2)).join(' ')}"` : '';
        if (s.t === 'linha' && tipo !== 'poligono') { corpo += `<line x1="1" y1="7" x2="17" y2="7" stroke="${s.cor}" stroke-width="${Math.min(Math.max(s.larg, 1.5), 3)}"${dash}/>`; return; }
        if (s.hachura) {
            const h = s.hachura, id = 'hq' + (++seqHachura);
            defs += `<pattern id="${id}" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(${-h.ang})"><line x1="0" y1="2" x2="4" y2="2" stroke="${h.cor}" stroke-width="1.2"/></pattern>`;
            corpo += `<rect x="1" y="1" width="16" height="12" fill="url(#${id})"/>`;
            return;
        }
        const fill = s.t === 'linha' ? 'none' : s.preench || 'none';
        corpo += `<rect x="1.5" y="1.5" width="15" height="11" fill="${fill}" stroke="${tr ? tr.cor : 'none'}" stroke-width="${tr ? Math.min(Math.max(tr.larg, 1), 2) : 0}"${dash}/>`;
    });
    return ICONE(corpo, defs);
}
const corDaRegra = r => { const s = r.simbolos[0]; return s.preench || s.cor || (s.contorno && s.contorno.cor) || (s.hachura && s.hachura.cor) || '#94A3B8'; };
function amostraCamada(c) {
    if (c.regras.length === 1) return amostraRegra(c.regras[0], c.tipo);
    const cores = c.regras.slice(0, 4).map(corDaRegra);
    if (c.tipo === 'linha') return ICONE(cores.slice(0, 3).map((cor, i) => `<line x1="1" y1="${3 + 4 * i}" x2="17" y2="${3 + 4 * i}" stroke="${cor}" stroke-width="2"/>`).join(''));
    if (c.tipo === 'ponto') return ICONE(cores.slice(0, 3).map((cor, i) => `<circle cx="${4 + 5 * i}" cy="7" r="2.6" fill="${cor}" stroke="#334155" stroke-width=".5"/>`).join(''));
    const w = 15 / cores.length;
    return ICONE(cores.map((cor, i) => `<rect x="${1.5 + w * i}" y="1.5" width="${w}" height="11" fill="${cor}"/>`).join('')
        + '<rect x="1.5" y="1.5" width="15" height="11" fill="none" stroke="#475569" stroke-width=".8"/>');
}

/* =========================================================
   CAMADAS NO MAPA
   ========================================================= */
const camadasMapa = {};                    // chave -> { c, grupo (no mapa quando visível), passes, vistos, pedidos }
// Como no QGIS: a caixa da camada a marca; a do grupo liga/desliga o grupo inteiro sem mexer nas marcadas dele.
// No mapa: marcada e com todos os grupos acima ligados. Os dois ficam lembrados neste navegador
const marcadas = new Set(), gruposDesligados = new Set(), gruposDe = {};      // gruposDe: chave -> nomes dos grupos acima
const CHAVE_LIGADAS = 'up-camadas-ligadas', CHAVE_GRUPOS = 'up-camadas-grupos-desligados';
const camadasLigadas = () => listaCamadas().filter(c => camadasMapa[c.chave] && map.hasLayer(camadasMapa[c.chave].grupo));
const lerLista = chave => { try { return lerJson(localStorage.getItem(chave)) || []; } catch (e) { return []; } };
const CHAVE_OPACIDADES = 'up-camadas-opacidades', CHAVE_ROTULOS = 'up-camadas-rotulos';
let opacidades = {};                                           // chave -> opacidade escolhida no painel
try { opacidades = lerJson(localStorage.getItem(CHAVE_OPACIDADES)) || {}; } catch (e) {}
const rotulosLigados = new Set(lerLista(CHAVE_ROTULOS));       // camadas com rótulos no mapa (T)
const guardar = (chave, valor) => { try { localStorage.setItem(chave, JSON.stringify(valor)); } catch (e) {} };

async function initCamadas() {
    if (!map) return;
    montarPainelCamadas();
    // legenda do mapa impresso: dentro do mapa (não ocupa altura na página, que já é toda do mapa)
    const Legenda = L.Control.extend({ options: { position: 'bottomleft' }, onAdd: () => L.DomUtil.create('div', 'map-legenda') });
    new Legenda().addTo(map).getContainer().id = 'map-legenda';
    try { await carregarScript(pastaCamadas() + 'indice.js?v=' + Date.now()); }      // sempre o índice atual
    catch (e) { txt('camadas-arvore', 'Camadas da cidade não encontradas (pasta camadas/).'); insercao = { estado: 'erro' }; return renderInsercao(); }
    // abaixo do terreno e das medições (overlayPane = 400); canvas: milhares de feições sem travar
    map.createPane('camadasCidade').style.zIndex = 350;
    map.createPane('camadasPontos').style.zIndex = 360;
    map.createPane('camadasDestaque').style.zIndex = 390;               // feição clicada, abaixo do terreno (400)
    map.getPane('camadasDestaque').style.pointerEvents = 'none';
    map.createPane('camadasRotulos').style.zIndex = 380;                // nomes das feições (T)
    map.getPane('camadasRotulos').style.pointerEvents = 'none';
    camadaRotulos = L.layerGroup().addTo(map);
    // o clique no mapa abre o IDENTIFICAR com todas as camadas ligadas no ponto (abas/visualizador/visualizador.js)
    map.on('click', e => {
        if (!ferramentaAtiva() && !modoApagar && typeof abrirIdentificar === 'function') abrirIdentificar(e.latlng);
    });
    const renderer = L.canvas({ pane: 'camadasCidade', padding: 0.3 });
    listaCamadas().forEach(c => { camadasMapa[c.chave] = montarCamada(c, renderer); });
    const acima = (itens, nomes) => itens.forEach(it => it.grupo ? acima(it.itens, [...nomes, it.grupo]) : it.conjunto ? acima(it.itens, nomes) : (gruposDe[it.chave] = nomes));
    acima(CAMADAS_ARVORE, []);
    lerLista(CHAVE_LIGADAS).forEach(ch => camadasMapa[ch] && marcadas.add(ch));
    lerLista(CHAVE_GRUPOS).forEach(g => gruposDesligados.add(g));
    html('camadas-arvore', htmlArvore(CAMADAS_ARVORE) + '<p class="camadas-vazio" hidden>Nenhuma camada com esse nome.</p>');
    aplicarVisibilidade(false);
    map.on('moveend', () => { carregarLadrilhosVisiveis(); desenharRotulos(); if (document.body.classList.contains('print-prep')) preencherImpressao(); });   // prévia: legenda do que está à vista
    map.on('zoomend', atualizarPainelCamadas);
    renderInsercao();
    observarTerreno();
}

/* IMÃ (snap) do desenho nas camadas ligadas: só enquanto há desenho e só nas feições à vista (com milhares no imã o mapa
   travaria a cada movimento do mouse); um passe por feição (o que recebe o clique). medicao.js liga e desliga. */
let imaCamadas = false;
function imaNasCamadas(ligar) {
    imaCamadas = ligar;
    const vista = map.getBounds().pad(0.2);
    Object.values(camadasMapa).forEach(cm => {
        const visivel = map.hasLayer(cm.grupo);
        cm.passes.forEach(p => p.eachLayer(l => {
            if (l.options.interactive === false) return;                                  // passes de baixo (a mesma feição)
            const ok = ligar && visivel && (l.getBounds ? vista.intersects(l.getBounds()) : vista.contains(l.getLatLng()));
            l.options.snapIgnore = !ok;
        }));
    });
}

/* Uma camada = um passe por símbolo da regra (ex.: contorno preto + tracejado amarelo); o último passe recebe o clique.
   cm.op: opacidade da camada (começa na do QGIS; a barra do painel muda) */
function montarCamada(c, renderer) {
    const n = Math.max(...c.regras.map(r => r.simbolos.length));
    const regraDe = f => c.regras[f.properties.s || 0];
    const cm = { c, grupo: L.layerGroup(), vistos: new Set(), pedidos: {}, op: opacidades[c.chave] ?? c.opacidade };
    cm.passes = Array.from({ length: n }, (_, k) => {
        const base = { pane: c.tipo === 'ponto' ? 'camadasPontos' : 'camadasCidade', renderer, pmIgnore: true, snapIgnore: true };
        const camada = L.geoJSON(null, {
            ...base,
            filter: f => !!regraDe(f).simbolos[k],
            style: f => estiloDoSimbolo(regraDe(f).simbolos[k], cm.op),
            pointToLayer: (f, ll) => marcadorDoSimbolo(regraDe(f).simbolos[k], cm.op, ll, { ...base, interactive: k === regraDe(f).simbolos.length - 1 }),
            onEachFeature: (f, l) => {
                l._passe = k;
                if (k !== regraDe(f).simbolos.length - 1) { l.options.interactive = false; return; }
                if (imaCamadas) l.options.snapIgnore = false;          // carregada durante um desenho (ladrilho novo): já entra no imã
                l.on('click', e => {
                    if (ferramentaAtiva() || modoApagar) return;                                  // o clique é da ferramenta de medição
                    // quem responde é o Identificar; o clique num ícone (ex.: a cruz da Saúde) não chega ao mapa
                    if (l instanceof L.Marker && typeof abrirIdentificar === 'function') abrirIdentificar(l.getLatLng());
                });
            }
        });
        cm.grupo.addLayer(camada);
        return camada;
    });
    cm.reestilizar = () => cm.passes.forEach(p => p.eachLayer(l => {
        const s = regraDe(l.feature).simbolos[l._passe];
        if (l.setOpacity) l.setOpacity(cm.op);                 // ícone (ex.: cruz da Saúde)
        else if (s.t === 'ponto') l.setStyle({ fillOpacity: cm.op, opacity: cm.op });
        else l.setStyle(estiloDoSimbolo(s, cm.op));
    }));
    return cm;
}

/* =========================================================
   FICHA DA FEIÇÃO (clique no mapa): título, seções, valores formatados, copiar, enquadrar
   ========================================================= */
const ORDEM_SECOES = ['Identificação', 'Localização', 'Áreas e medidas', 'Valores', 'Infraestrutura', 'Parâmetros urbanísticos', 'Meio físico', 'Outros', 'Legislação'];
const numeroDe = v => { const n = parseFloat(String(v).replace(',', '.')); return /^-?[\d.,]+$/.test(String(v).trim()) && Number.isFinite(n) ? n : null; };
/* Valor como texto, no formato do campo (m², m, R$, inscrição, data) */
function formatarValor(v, formato) {
    const n = numeroDe(v);
    if (formato === 'm2' && n != null) return fmt(n, 2) + ' m²';
    if (formato === 'm' && n != null) return fmt(n, 2) + ' m';
    if (formato === 'alt' && n != null) return fmt(n, 0) + ' m';
    if (formato === 'rs' && n != null) return 'R$ ' + fmt(n, 2);
    if (formato === 'fracao' && n != null) return n.toLocaleString('pt-BR', { maximumFractionDigits: 6 });
    if ((formato === 'n0' || formato === 'n2') && n != null) return fmt(n, formato === 'n0' ? 0 : 2);
    if (formato === 'inscricao' && /^\d{11}$/.test(v)) return FORMATOS.inscricao(v);
    if (formato === 'data' && /^\d{8}$/.test(v)) return `${v.slice(6, 8)}/${v.slice(4, 6)}/${v.slice(0, 4)}`;
    return v;
}
const corDaCamada = c => corDaRegra(c.regras[0]);
/* Título da feição: lote = QD x LT y; senão o primeiro campo de título preenchido (nome, logradouro...) ou a classe */
function tituloFeicao(c, f) {
    const a = f.properties.a || [], q = valorDoCampo(c, f, 'QUADRA'), l = valorDoCampo(c, f, 'LOTE');
    if (q && l) return `QD ${q} LT ${l}`;
    const i = (c.camposTitulo || []).find(k => a[k]);
    return i != null ? a[i] : c.regras.length > 1 ? c.regras[f.properties.s || 0].titulo : c.rotulo;
}
function fichaFeicao(c, f) {
    const a = f.properties.a || [], titulo = tituloFeicao(c, f);
    const classe = c.regras.length > 1 ? c.regras[f.properties.s || 0].titulo : '';
    const secoes = {};
    // medida em metros sem valor no cadastro (ex.: largura de um logradouro) aparece como "não informada", não some
    const vazioVisivel = i => !a[i] && (c.formatos || [])[i] === 'm';
    // juntar[i] = j: o valor de i aparece na linha de j (ex.: complemento junto do endereço), se j tiver valor
    const junta = c.juntar || [], vaiJunto = i => junta[i] != null && !!a[junta[i]];
    c.campos.forEach((campo, i) => { if ((a[i] || vazioVisivel(i)) && !vaiJunto(i)) (secoes[(c.secoes || [])[i] || 'Outros'] ??= []).push(i); });
    const nome = i => (c.rotulosCampos || c.campos)[i], formato = i => (c.formatos || [])[i];
    const valor = i => [formatarValor(a[i], formato(i)), ...junta.map((j, k) => j === i && a[k] ? a[k] : '').filter(Boolean)].join(' — ');
    // inscrição imobiliária: ícone de copiar ao lado, que copia só os números (sem pontos e traço)
    const botaoCopiar = i => formato(i) === 'inscricao' && /\d/.test(a[i]) ? ` <button type="button" class="ficha-copiar" data-acao="copiar-numeros" data-valor="${String(a[i]).replace(/\D/g, '')}" title="Copiar a inscrição só com os números (${String(a[i]).replace(/\D/g, '')})" aria-label="Copiar a inscrição"><i class="fa-regular fa-copy"></i></button>` : '';
    const ordem = c.ordemSecoes || ORDEM_SECOES;                        // camada com ficha própria (ex.: Imóveis): a ordem dela
    const corpo = [...ordem, ...Object.keys(secoes).filter(s => !ordem.includes(s))].filter(s => secoes[s]).map(s => {
        const idx = secoes[s], sn = idx.filter(i => formato(i) === 'sn' && /^[SN]$/i.test(a[i])), outros = idx.filter(i => !sn.includes(i));
        return `<div class="ficha-secao"><div class="ficha-secao-titulo">${escHtml(s)}</div>`
            + (outros.length ? `<table>${outros.map(i => `<tr><td title="${escHtml(c.campos[i])}">${escHtml(nome(i))}</td><td>${a[i] ? escHtml(valor(i)) + botaoCopiar(i) : '<span class="ficha-nao-informada">não informada</span>'}</td></tr>`).join('')}</table>` : '')
            + (sn.length ? `<div class="ficha-chips">${sn.map(i => `<span class="${/^s$/i.test(a[i]) ? 'sim' : 'nao'}" title="${escHtml(nome(i))}: ${/^s$/i.test(a[i]) ? 'sim' : 'não'}">${/^s$/i.test(a[i]) ? '✓' : '✗'} ${escHtml(nome(i))}</span>`).join('')}</div>` : '')
            + '</div>';
    }).join('');
    const el = document.createElement('div');
    el.className = 'ficha';
    const ehLote = CAMADAS_DE_LOTE.includes(c.chave), tLote = ehLote ? terrenoDoLote(f) : null;
    el.innerHTML = `<div class="ficha-topo" style="--cor:${corDaCamada(c)}">${amostraCamada(c)}<div><span class="ficha-camada">${escHtml(c.rotulo)}</span>`
        + `<b>${escHtml(titulo)}</b>${classe && classe !== titulo ? `<span class="ficha-classe">${escHtml(classe)}</span>` : ''}</div></div>`
        + `<div class="ficha-corpo">${corpo || '<p class="ficha-vazia">Sem atributos.</p>'}</div>`
        + `<div class="ficha-acoes">`
        + (ehLote ? `<button type="button" class="principal" data-acao="so" title="Só este lote em análise, com os dados dele na ficha do imóvel"><i class="fa-solid fa-star"></i> Analisar</button>`
            + (tLote && tLote.analise
                ? `<button type="button" data-acao="tirar" title="Tira este lote do lote em análise (o terreno continua na lista TERRENOS)"><i class="fa-solid fa-minus"></i> Tirar</button>`
                : `<button type="button" data-acao="juntar" title="Soma ao lote em análise (remembramento) e continua no mapa"><i class="fa-solid fa-plus"></i> Juntar</button>`) : '')
        + (c.campos.includes('D_MEDIA') ? `<button type="button" class="principal" data-acao="largura"${valorDoCampo(c, f, 'D_MEDIA') ? '' : ' disabled title="Este trecho não tem largura no cadastro"'}>`
            + `<i class="fa-solid fa-arrows-left-right"></i> Usar como largura do viário</button>` : '')
        + `<button type="button" data-acao="zoom" title="Enquadrar no mapa"><i class="fa-solid fa-crosshairs"></i></button>`
        + `<button type="button" data-acao="copiar" title="Copiar os dados"><i class="fa-regular fa-copy"></i></button></div>`;
    el.querySelectorAll('[data-acao]').forEach(b => b.onclick = () => {
        const acao = b.dataset.acao;
        if (acao === 'so' || acao === 'juntar') { analisarLoteDoCadastro(c, f, acao === 'juntar'); return acao === 'juntar' && el.replaceWith(fichaFeicao(c, f)); }   // a ficha à vista troca Juntar por Tirar
        if (acao === 'tirar') { const t = terrenoDoLote(f); if (t && t.analise) alternarAnalise(t); return el.replaceWith(fichaFeicao(c, f)); }
        if (acao === 'copiar-numeros') return copiarTexto(b.dataset.valor, 'Inscrição copiada: ' + b.dataset.valor);
        if (acao === 'zoom') return enquadrarFeicao(f);
        if (acao === 'largura') return usarLarguraDoViario(c, f);
        const texto = [c.rotulo + ' — ' + titulo, ...c.campos.map((_, i) => a[i] ? `${nome(i)}: ${formatarValor(a[i], formato(i))}` : '').filter(Boolean)].join('\n');
        copiarTexto(texto);
    });
    return el;
}
/* Logradouro clicado: a largura média (muro a muro) vai para LARGURA DO VIÁRIO na ficha do imóvel */
function usarLarguraDoViario(c, f) {
    const v = numeroDe(valorDoCampo(c, f, 'D_MEDIA'));
    if (v == null) return;
    preencherCampo('inp-faixa-dominio', fmt(v, 2), true);
    aviso(`LARGURA DO VIÁRIO: ${fmt(v, 2)} m (${tituloFeicao(c, f)}, cadastro da Prefeitura)`, 4000);
}
function enquadrarFeicao(f) {
    const b = L.geoJSON(f).getBounds();
    if (b.getNorthEast().equals(b.getSouthWest())) map.setView(b.getCenter(), Math.max(map.getZoom(), 18));
    else map.fitBounds(b, { padding: PADDING_MAPA, maxZoom: 19 });
}
function copiarTexto(texto, msg = 'Dados copiados.') {
    const pronto = () => aviso(msg);
    if (navigator.clipboard) return navigator.clipboard.writeText(texto).then(pronto, () => aviso('Não foi possível copiar.'));
    const ta = Object.assign(document.createElement('textarea'), { value: texto });
    document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); pronto();
}

/* =========================================================
   LOTE DO CADASTRO -> TERRENO EM ANÁLISE (aba Imóvel)
   ========================================================= */
const CAMADAS_DE_LOTE = ['LIM_LOTES', 'LIM_IMOVEIS'];
const valorDoCampo = (c, f, nome) => { const i = c.campos.indexOf(nome); return i < 0 ? '' : (f.properties.a || [])[i] || ''; };
/* O lote clicado vira um terreno (origem "Cadastro") da tabela TERRENOS: só ele em análise, ou somado ao lote em análise.
   Juntar e Analisar ficam na aba em que estão (o aviso tem o botão para ir ao Imóvel); a ficha recebe proprietário, inscrição, endereço, quadra, lote, bairro e valor do imóvel (IPTU) do cadastro (os que ele tem) */
const poligonoDoLote = f => L.polygon(L.GeoJSON.coordsToLatLngs(f.geometry.coordinates, f.geometry.type === 'MultiPolygon' ? 2 : 1));
const formaDoTerreno = l => JSON.stringify(l.toGeoJSON().geometry.coordinates);       // 6 casas, como o projeto salva
/* Terreno da lista que já é este lote do cadastro (mesma geometria) */
const terrenoDoLote = f => { const forma = formaDoTerreno(poligonoDoLote(f)); return terrenos.find(x => x.origem === 'cadastro' && formaDoTerreno(x.layer) === forma); };
function analisarLoteDoCadastro(c, f, juntar) {
    const v = n => valorDoCampo(c, f, n), q = v('QUADRA'), l = v('LOTE');
    const nome = [q && 'QD ' + q, l && 'LT ' + l].filter(Boolean).join(' ');
    let t = terrenoDoLote(f);
    if (!t) {
        t = adicionarTerreno(poligonoDoLote(f), 'cadastro', { nome: nome && !terrenos.some(x => x.nome === nome) ? nome : '', silencioso: true });
        mapaVer++; verificarAlteracao();
    }
    t.ficha = fichaDoCadastro(c, f);                                               // a ficha vem do lote clicado (fichaPeloLocal)
    t.areaCadastro = areaDoCadastro(c, f);                                         // ÁREA CADASTRO no rótulo do lote
    if (juntar) { if (!t.analise) alternarAnalise(t); return; }                     // continua no mapa, para juntar mais lotes
    definirAnalise([t]);                                                           // a aba continua a mesma (o aviso leva ao Imóvel)
}
/* Dados do lote do cadastro para a ficha do imóvel (os que ele tem): [id do campo, valor, nome] */
const NOME_NA_FICHA = { 'inp-proprietario': 'proprietário', 'inp-inscricao': 'inscrição', 'inp-endereco': 'endereço', 'inp-quadra': 'quadra',
    'inp-lote': 'lote', 'inp-bairro': 'bairro', 'inp-iptu': 'IPTU' };
function fichaDoCadastro(c, f) {
    const v = n => valorDoCampo(c, f, n), valorIptu = numeroDe(v('RS_TOTAL'));      // valor total do imóvel no IPTU (antes VR_AVAL)
    return [['inp-proprietario', v('PROPRIETAR')], ['inp-inscricao', v('INSCRICAO') && FORMATOS.inscricao(v('INSCRICAO'))],
        ['inp-endereco', v('ENDERECO')], ['inp-quadra', v('QUADRA')], ['inp-lote', v('LOTE')],
        ['inp-bairro', v('BAIRRO') && bairroCanonico(v('BAIRRO'))], ['inp-iptu', valorIptu > 0 && MASKS.iptu(valorIptu)]]
        .filter(([, valor]) => valor).map(([id, valor]) => [id, valor, NOME_NA_FICHA[id]]);
}
/* Preenche a ficha e apaga o que o lote ANTERIOR tinha preenchido e o novo não tem (só se o campo não foi mudado à mão).
   O que veio do cadastro fica em #inp-ficha-cadastro (vai no projeto). Devolve { feitos, apagados } (nomes dos campos). */
function aplicarFicha(campos) {
    let antes = {};
    try { antes = JSON.parse($('inp-ficha-cadastro').value || '{}'); } catch (e) {}
    const novos = Object.fromEntries(campos.map(([id, valor]) => [id, valor]));
    const apagados = Object.entries(antes).filter(([id, v]) => !(id in novos) && $(id) && $(id).value === v).map(([id]) => (preencherCampo(id, '', true), NOME_NA_FICHA[id]));
    campos.forEach(([id, valor]) => preencherCampo(id, valor, true));
    $('inp-ficha-cadastro').value = campos.length ? JSON.stringify(novos) : '';
    return { feitos: campos.map(x => x[2]), apagados };
}

/* TERRENO DESENHADO (desenho, descrição, arquivo ou vários somados) -> os mesmos dados do lote do cadastro, pela posição no mapa:
   o lote do cadastro que coincide com o terreno (≥ 80% de um no outro) preenche a ficha como o Analisar da ficha do lote;
   senão, o bairro de maior área comum; com mais área na Zona de Expansão Urbana, ZEU; fora dos bairros, RURAL.
   Região, zonas e o quadro INSERÇÃO DO IMÓVEL seguem o bairro e o lote em análise. */
const COINCIDE = 0.8;
/* Feição da camada com a maior área comum com o terreno t (GeoJSON): { c, f, area, parte (do terreno) } */
async function maiorFeicao(chave, t) {
    const c = (camadasMapa[chave] && camadasMapa[chave].c) || listaCamadas().find(x => x.chave === chave);
    if (!c) return null;
    const [x0, y0, x1, y1] = turf.bbox(t), aT = turf.area(t);
    let m = null;
    (await feicoesDaCamada(c, [x0 - FOLGA_GRAUS, y0 - FOLGA_GRAUS, x1 + FOLGA_GRAUS, y1 + FOLGA_GRAUS])).forEach(f => {
        const [fx0, fy0, fx1, fy1] = f.bbox ??= turf.bbox(f);
        if (fx0 > x1 || fx1 < x0 || fy0 > y1 || fy1 < y0) return;
        const a = areaComum(t, f);
        if (a > 0 && (!m || a > m.area)) m = { c, f, area: a, parte: a / aT };
    });
    return m;
}
// a feição é o próprio terreno: 80% ou mais de um dentro do outro
const coincideComTerreno = m => !!m && m.parte >= COINCIDE && m.area / turf.area(m.f) >= COINCIDE;
async function dadosDoLocal() {
    const t = terrenoGeoJSON();
    if (!t || !window.turf || t.geometry.type === 'MultiPoint') return null;
    // camada que não carregou (rede): falhou = true, e o bairro não vira RURAL por engano
    let falhou = false;
    const ler = chave => maiorFeicao(chave, t).catch(() => { falhou = true; return null; });
    const [lote, bairro, zeu] = await Promise.all([maiorFeicao('LIM_LOTES', t).catch(() => null), ler('LIM_BAIRROS'), ler('LIM_ZONA_EXPANSAO_URBANA')]);
    const naZeu = !!zeu && zeu.area > (bairro ? bairro.area : 0);                        // mais do terreno na ZEU que no bairro
    return { lote: coincideComTerreno(lote) ? lote : null, bairro: bairro && valorDoCampo(bairro.c, bairro.f, 'BAIRRO'), naZeu, falhou };
}
/* Ficha do imóvel pelo LOTE EM ANÁLISE, a cada mudança da composição (terrenos.js, aposMudarAnalise):
   lotes do cadastro clicados: os dados deles (vários: só o que é igual em todos); senão, pela posição no mapa (dadosDoLocal) */
let vezDaFicha = 0;
async function fichaPeloLocal(limpeza = null) {                // limpeza: outro imóvel, a ficha do anterior saiu (terrenos.js)
    const sel = emAnalise(), vez = ++vezDaFicha;
    if (!sel.length) return;
    let r, de;
    if (sel.every(t => t.ficha)) {
        const [p, ...resto] = sel.map(t => t.ficha);
        const comuns = p.filter(([id, v]) => id !== 'inp-inscricao' && resto.every(o => o.some(([i, w]) => i === id && w === v)));
        const inscricoes = [...new Set(sel.flatMap(t => t.ficha.filter(([i]) => i === 'inp-inscricao').map(([, v]) => v)))];   // cada lote, a sua
        r = aplicarFicha(inscricoes.length ? [...comuns, ['inp-inscricao', inscricoes.join(', '), inscricoes.length > 1 ? 'inscrições' : 'inscrição']] : comuns);
        if (!r.apagados.length && !limpeza) return;                                // lote clicado: a ficha já mostra
        de = sel.length > 1 ? 'Lotes do cadastro somados (só o que é igual em todos)' : 'Lote do cadastro';
    } else {
        const d = await dadosDoLocal();
        if (!d || vez !== vezDaFicha) return;                                      // outra mudança chegou antes
        // bairro: o do lote do cadastro; senão o do mapa; na Zona de Expansão Urbana, ZEU; fora de tudo, RURAL (nucleo/consultas.js)
        let campos = d.lote ? fichaDoCadastro(d.lote.c, d.lote.f) : [];
        const semBairro = !campos.some(([id]) => id === 'inp-bairro');
        if (d.falhou && semBairro && !d.naZeu && !d.bairro)                        // sem as camadas, não dá para dizer que é RURAL
            return avisoAcao('Não foi possível ler as camadas de bairros e da Zona de Expansão Urbana (conexão?): o bairro não foi trocado.',
                'Analisar de novo', () => fichaPeloLocal(), 15000);
        if (d.naZeu || semBairro)
            campos = [...campos.filter(([id]) => id !== 'inp-bairro'), d.naZeu ? ['inp-bairro', BAIRRO_ZEU, 'bairro e região: ZEU']
                : d.bairro ? ['inp-bairro', bairroCanonico(d.bairro), 'bairro'] : ['inp-bairro', BAIRRO_RURAL, 'bairro e região: RURAL']];
        r = aplicarFicha(campos);
        de = 'Pela posição no mapa' + (d.lote ? ' (lote do cadastro ' + tituloFeicao(d.lote.c, d.lote.f) + ')' : '');
    }
    const msg = (limpeza && limpeza.antes.length ? 'Outro imóvel em análise: a ficha do anterior foi limpa. ' : '')
        + (r.feitos.length ? `${de}: ${r.feitos.join(', ')} preenchidos. Região e zonas seguem o bairro.` : 'Preencha a ficha do imóvel.')
        + (r.apagados.length ? ` Apagados (eram do lote anterior): ${r.apagados.join(', ')}.` : '');
    if (limpeza && limpeza.antes.length) return avisoAcao(msg, 'Desfazer', () => limpeza.desfazer(), 15000);
    if (!$('tab-basico').classList.contains('hidden')) return aviso(msg, 7000);
    avisoAcao(msg, 'Ver no Imóvel', () => openTab('tab-basico'), 12000);
}

/* Destaque da feição clicada (opção "Destacar a feição clicada" do painel): contorno ciano por cima de tudo, até fechar o Identificar */
let destaque = null, destacarClicada = true;
try { destacarClicada = localStorage.getItem('up-camadas-destacar') !== '0'; } catch (e) {}
function destacarFeicao(f) {
    if (destaque) { map.removeLayer(destaque); destaque = null; }
    if (!destacarClicada || !f) return;
    destaque = L.geoJSON(f, {
        pane: 'camadasDestaque', interactive: false, pmIgnore: true, snapIgnore: true,
        style: { color: '#00E5FF', weight: 5, opacity: 1, fillColor: '#00E5FF', fillOpacity: 0.15 },
        pointToLayer: (ft, ll) => L.circleMarker(ll, { pane: 'camadasDestaque', interactive: false, radius: 12, color: '#00E5FF', weight: 4, fill: false })
    }).addTo(map);
}
function adicionarFeicoes(cm, features) {
    const novas = features.filter(f => f.properties.k == null || !cm.vistos.has(f.properties.k) && cm.vistos.add(f.properties.k));
    if (!novas.length) return;
    cm.passes.forEach(p => p.addData({ type: 'FeatureCollection', features: novas }));
    ordenarSobreposicao();                                         // as feições novas entram por cima de tudo
    if (rotulosLigados.has(cm.c.chave)) desenharRotulos();
}

/* =========================================================
   RÓTULOS NO MAPA (T no painel): título de cada feição visível, a partir de um zoom
   ========================================================= */
let camadaRotulos = null, timerRotulos = 0;
const MAX_ROTULOS = 500;
/* Zoom mínimo dos rótulos: camada em ladrilhos, o dela; senão pela quantidade de feições */
const zoomDosRotulos = c => c.ladrilhos ? Math.max(c.ladrilhos.zoom, 17) : (n => n > 2000 ? 16 : n > 300 ? 14 : 11)(camadasMapa[c.chave].passes[0].getLayers().length);
const textoDoRotulo = (c, f) => CAMADAS_DE_LOTE.includes(c.chave) ? valorDoCampo(c, f, 'LOTE') : tituloFeicao(c, f);
function desenharRotulos() {
    clearTimeout(timerRotulos);
    timerRotulos = setTimeout(() => {
        if (!camadaRotulos) return;
        camadaRotulos.clearLayers();
        const vista = map.getBounds();
        let n = 0;
        camadasLigadas().filter(c => rotulosLigados.has(c.chave) && map.getZoom() >= zoomDosRotulos(c)).forEach(c => {
            const ja = new Set(), cor = corDaCamada(c), cls = 'camada-rotulo' + (c.tipo === 'ponto' ? ' camada-rotulo-ponto' : '');
            camadasMapa[c.chave].passes[0].eachLayer(l => {
                if (n >= MAX_ROTULOS) return;
                const texto = textoDoRotulo(c, l.feature);
                if (!texto) return;
                const pos = l.getLatLng ? l.getLatLng() : l.getBounds().intersects(vista) ? l.getCenter() : null;
                if (!pos || !vista.contains(pos)) return;
                const key = texto + pos.toString();
                if (ja.has(key)) return;
                ja.add(key);
                L.marker(pos, { pane: 'camadasRotulos', interactive: false, keyboard: false, pmIgnore: true,
                    icon: L.divIcon({ className: cls, html: `<span style="--cor:${cor}">${escHtml(texto)}</span>`, iconSize: [0, 0] }) }).addTo(camadaRotulos);
                n++;
            });
        });
    }, 80);
}

/* =========================================================
   LEGENDA DO MAPA IMPRESSO: camadas no mapa, com os ícones e as classes
   ========================================================= */
/* Só o que aparece no mapa enquadrado: as camadas com alguma feição à vista e, de cada uma, as classes à vista */
function classesAVista(c) {
    if (c.ladrilhos && map.getZoom() < c.ladrilhos.zoom) return null;                  // camada grande longe: não aparece
    const vista = map.getBounds(), classes = new Set(), totalClasses = c.regras.length;
    const ret = window.turf && turf.bboxPolygon([vista.getWest(), vista.getSouth(), vista.getEast(), vista.getNorth()]);
    camadasMapa[c.chave].passes[0].eachLayer(l => {
        if (classes.size >= totalClasses) return;
        const s = l.feature.properties.s || 0;
        if (classes.has(s)) return;
        if (l.getLatLng) { if (vista.contains(l.getLatLng())) classes.add(s); return; }
        const b = l.getBounds && l.getBounds();
        if (!b || !b.isValid() || !vista.intersects(b)) return;
        // o retângulo cruza o mapa: confere a forma (um polígono grande em volta pode não aparecer)
        if (!ret || vista.contains(b)) return classes.add(s);
        try { if (turf.booleanIntersects(l.feature, ret)) classes.add(s); } catch (e) { classes.add(s); }
    });
    return classes.size ? classes : null;
}
function legendaDasCamadas() {
    const ligadas = CAMADAS_ARVORE.length && map ? camadasLigadas() : [];
    return ligadas.map(c => [c, classesAVista(c)]).filter(([, vis]) => vis).map(([c, vis]) => {
        const regras = c.regras.filter((r, i) => vis.has(i));
        return `<span class="legenda-camada"><span class="legenda-titulo">${amostraCamada(c)}<b>${escHtml(c.rotulo)}</b></span>`
            + (c.regras.length > 1 && regras.length <= 8 ? regras.map(r => `<span class="legenda-classe">${amostraRegra(r, c.tipo)}${escHtml(r.titulo)}</span>`).join('') : '')
            + '</span>';
    }).join('');
}
/* =========================================================
   IMPRESSÃO: as camadas do mapa em SVG
   O Chrome não imprimia o canvas das camadas (nem a imagem feita dele): no papel saíam só o fundo, o lote e o destaque,
   que são SVG. Para imprimir, as feições à vista ganham uma cópia em SVG, com o mesmo estilo e na mesma ordem (a de cima
   da lista por cima); o canvas fica fora do papel (print.css) e a cópia sai depois. Na tela, a cópia não aparece.
   ========================================================= */
let copiaImpressao = null, svgImpressao = null;
function hachuraSvg(h) {
    const id = 'hq-imp-' + [h.cor, h.larg, h.passo, h.ang].join('-').replace(/[^\w-]/g, '');
    if (!svgImpressao._container.querySelector('#' + id)) {
        const NS = 'http://www.w3.org/2000/svg', defs = svgImpressao._container.querySelector('defs') || svgImpressao._container.insertBefore(document.createElementNS(NS, 'defs'), svgImpressao._container.firstChild);
        const pat = document.createElementNS(NS, 'pattern'), ln = document.createElementNS(NS, 'line'), n = Math.max(4, h.passo);
        Object.entries({ id, width: n, height: n, patternUnits: 'userSpaceOnUse', patternTransform: `rotate(${-h.ang})` }).forEach(([k, v]) => pat.setAttribute(k, v));
        Object.entries({ x1: 0, y1: n / 2, x2: n, y2: n / 2, stroke: h.cor, 'stroke-width': h.larg }).forEach(([k, v]) => ln.setAttribute(k, v));
        pat.appendChild(ln); defs.appendChild(pat);
    }
    return `url(#${id})`;
}
function camadasEmSvg() {
    removerCopiaSvg();
    if (!map || !CAMADAS_ARVORE.length) return 0;
    svgImpressao = L.svg({ pane: 'camadasCidade', padding: 0.3 }).addTo(map);
    svgImpressao._container.classList.add('svg-impresso');
    copiaImpressao = L.layerGroup().addTo(map);
    const vista = map.getBounds().pad(0.3), ligadas = camadasLigadas().reverse();          // de baixo para cima
    [...ligadas.filter(c => c.tipo !== 'ponto'), ...ligadas.filter(c => c.tipo === 'ponto')].forEach(c => camadasMapa[c.chave].passes.forEach(p => p.eachLayer(l => {
        if (!(l instanceof L.Path)) return;                    // ícones (marcadores) já saem no papel
        const b = l.getBounds ? l.getBounds() : L.latLngBounds([l.getLatLng(), l.getLatLng()]);
        if (!b.isValid() || !vista.intersects(b)) return;
        const op = { ...l.options, renderer: svgImpressao, interactive: false, pmIgnore: true, snapIgnore: true };
        if (hachuraDoPadrao.has(op.fillColor)) op.fillColor = hachuraSvg(hachuraDoPadrao.get(op.fillColor));
        copiaImpressao.addLayer(l instanceof L.CircleMarker ? L.circleMarker(l.getLatLng(), op)
            : l instanceof L.Polygon ? L.polygon(l.getLatLngs(), op) : L.polyline(l.getLatLngs(), op));
    })));
    return copiaImpressao.getLayers().length;
}
function removerCopiaSvg() {
    if (copiaImpressao) { map.removeLayer(copiaImpressao); copiaImpressao = null; }
    if (svgImpressao) { map.removeLayer(svgImpressao); svgImpressao = null; }
}

/* Sobreposição como no QGIS: a camada de cima da lista fica por cima no mapa, e os pontos por cima das áreas e linhas.
   No canvas, o desenhado por último fica por cima e é o que recebe o clique: reordena de baixo para cima */
let timerSobreposicao = 0;
function ordenarSobreposicao() {
    clearTimeout(timerSobreposicao);
    timerSobreposicao = setTimeout(() => {
        const ligadas = camadasLigadas().reverse();
        [...ligadas.filter(c => c.tipo !== 'ponto'), ...ligadas.filter(c => c.tipo === 'ponto')]
            .forEach(c => camadasMapa[c.chave].passes.forEach(p => p.eachLayer(l => l.bringToFront && l.bringToFront())));
    }, 50);
}

/* Marca/desmarca a camada (caixa dela na árvore) */
function ligarCamada(chave, ligar, lembrar = true) {
    chave.split(',').forEach(ch => { if (ligar) marcadas.add(ch); else marcadas.delete(ch); });
    if (ligar && typeof ultimaCamadaLigada !== 'undefined') ultimaCamadaLigada = chave.split(',')[0];   // camada sugerida ao exportar
    aplicarVisibilidade(lembrar);
}
/* Põe a camada no mapa: marca e liga os grupos acima dela (resultado da busca do Visualizador) */
function mostrarCamada(chave) {
    if (!camadasMapa[chave]) return;
    marcadas.add(chave);
    (gruposDe[chave] || []).forEach(g => gruposDesligados.delete(g));
    aplicarVisibilidade(true);
}
/* Liga/desliga o grupo inteiro: as camadas marcadas dele somem do mapa e voltam ao religar */
function ligarGrupo(nome, ligar) {
    if (ligar) gruposDesligados.delete(nome); else gruposDesligados.add(nome);
    aplicarVisibilidade(true);
}
/* Põe no mapa as camadas marcadas com os grupos ligados e tira as outras; carrega o que faltar */
function aplicarVisibilidade(lembrar) {
    listaCamadas().forEach(c => {
        const cm = camadasMapa[c.chave], ver = marcadas.has(c.chave) && !gruposDe[c.chave].some(g => gruposDesligados.has(g));
        if (ver === map.hasLayer(cm.grupo)) return;
        if (!ver) return map.removeLayer(cm.grupo);
        cm.grupo.addTo(map);
        ordenarSobreposicao();
        if (!c.ladrilhos && !cm.pedidos.tudo) {
            cm.pedidos.tudo = feicoesDaCamada(c).then(fs => { adicionarFeicoes(cm, fs); agendarPainelCamadas(); })
                .catch(() => { delete cm.pedidos.tudo; aviso('Não foi possível carregar a camada ' + c.rotulo + '.'); });
        }
    });
    carregarLadrilhosVisiveis();
    if (lembrar) {
        guardar(CHAVE_LIGADAS, [...marcadas]);
        guardar(CHAVE_GRUPOS, [...gruposDesligados]);
        preencherImpressao();                                  // legenda do mapa impresso
    }
    if ($('camadas-so-ligadas') && $('camadas-so-ligadas').checked) filtrarCamadas(); else atualizarPainelCamadas();
    desenharRotulos();
}
let timerPainelCamadas = 0;
const agendarPainelCamadas = () => { clearTimeout(timerPainelCamadas); timerPainelCamadas = setTimeout(atualizarPainelCamadas, 40); };
/* Ladrilhos da área visível das camadas ligadas, a partir do zoom de cada uma */
function carregarLadrilhosVisiveis() {
    const b = map.getBounds().pad(0.2), ret = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
    camadasLigadas().filter(c => c.ladrilhos && map.getZoom() >= c.ladrilhos.zoom).forEach(c => {
        const cm = camadasMapa[c.chave];
        ladrilhosEm(c, ret).filter(id => !cm.pedidos[id]).forEach(id => {
            cm.pedidos[id] = carregarLadrilho(c, id).then(gj => { adicionarFeicoes(cm, gj.features); agendarPainelCamadas(); })
                .catch(() => { delete cm.pedidos[id]; });
        });
    });
}

/* Painel CAMADAS (coluna da esquerda da interface de SIG, abas/visualizador): mapa base, filtro e a árvore do QGIS, tudo junto */
const CHAVE_OPAC_BASE = '__MAPA_BASE__';
function aplicarOpacidadeBase(op) {
    const v = Math.max(0, Math.min(1, Number.isFinite(op) ? op : 1));
    basesMapa.forEach(b => b.camada && b.camada.setOpacity && b.camada.setOpacity(v));
    opacidades[CHAVE_OPAC_BASE] = v;
}
function montarPainelCamadas() {
    const opBase = Math.round((opacidades[CHAVE_OPAC_BASE] ?? 1) * 100);
    aplicarOpacidadeBase(opBase / 100);
    $('sig-lugar-camadas').innerHTML = `<div class="camadas-painel" id="camadas-painel">
                    <div class="camadas-busca"><i class="fa-solid fa-magnifying-glass"></i><input type="search" id="camadas-filtro" placeholder="Filtrar camadas..." autocomplete="off">
                        <label title="Mostrar só as camadas no mapa"><input type="checkbox" id="camadas-so-ligadas"> no mapa</label></div>
                    <label class="camadas-opcao"><input type="checkbox" id="camadas-destacar"${destacarClicada ? ' checked' : ''}> Destacar a feição clicada no mapa</label>
                    <div class="camadas-grupo aberto" id="camadas-mapa-base"><div class="camadas-linha"><span class="camadas-seta" data-abrir>▸</span><span class="camadas-rotulo camadas-titulo"><span></span><span class="camadas-nome">MAPA BASE</span></span>
                        <span class="camadas-acoes"><button type="button" data-acao-base="opac" title="Opacidade do mapa base"><i class="fa-solid fa-gear"></i></button></span></div>
                        <div class="camadas-opac" hidden><i class="fa-solid fa-circle-half-stroke"></i><input type="range" min="0" max="100" step="5" data-opac-base value="${opBase}"><span>${opBase}%</span></div>
                        <div class="camadas-filhos">${basesMapa.map((b, i) => `<div class="camadas-linha"><span class="camadas-seta"></span><label class="camadas-rotulo camadas-titulo camadas-base"><input type="radio" name="camadas-base" value="${i}"${map.hasLayer(b.camada) ? ' checked' : ''}><span class="camadas-nome">${escHtml(b.nome)}</span></label></div>`).join('')}</div></div>
                    <div id="camadas-arvore"><p class="camadas-vazio">Carregando as camadas...</p></div>
                </div>`;
    const painel = $('camadas-painel');
    painel.addEventListener('change', e => {
        const alvo = e.target;
        if (alvo.name === 'camadas-base') return trocarBase(+alvo.value);
        if (alvo.id === 'camadas-so-ligadas') return filtrarCamadas();
        if (alvo.id === 'camadas-destacar') {
            destacarClicada = alvo.checked;
            try { localStorage.setItem('up-camadas-destacar', alvo.checked ? '1' : '0'); } catch (e) {}
            if (!alvo.checked) destacarFeicao(null);
            return;
        }
        if (alvo.dataset.camada) return ligarCamada(alvo.dataset.camada, alvo.checked);
        if (alvo.dataset.opac || alvo.hasAttribute('data-opac-base')) return guardar(CHAVE_OPACIDADES, opacidades);
        if (alvo.dataset.grupo) ligarGrupo(alvo.dataset.grupo, alvo.checked);
    });
    painel.addEventListener('input', e => {                  // transparência: aplica enquanto arrasta
        if (e.target.hasAttribute('data-opac-base')) {
            const op = +e.target.value / 100;
            aplicarOpacidadeBase(op);
            e.target.nextElementSibling.textContent = Math.round(op * 100) + '%';
            return;
        }
        const chaves = e.target.dataset.opac;
        if (!chaves) return;
        const op = +e.target.value / 100;
        chaves.split(',').forEach(ch => { opacidades[ch] = op; camadasMapa[ch].op = op; camadasMapa[ch].reestilizar(); });
        e.target.nextElementSibling.textContent = Math.round(op * 100) + '%';
    });
    painel.addEventListener('click', e => {
        const btnBase = e.target.closest('[data-acao-base=opac]');
        if (btnBase) {
            const grp = $('camadas-mapa-base'), barra = grp && grp.querySelector('.camadas-opac');
            if (barra) { barra.hidden = !barra.hidden; btnBase.classList.toggle('on', !barra.hidden); }
            return;
        }
        const botao = e.target.closest('[data-acao-camada]');
        if (botao) return acaoDaCamada(botao.dataset.acaoCamada, botao.closest('.camadas-item'));
        const seta = e.target.closest('[data-abrir]');
        if (seta) seta.closest('.camadas-grupo, .camadas-item').classList.toggle('aberto');
    });
    $('camadas-filtro').addEventListener('input', filtrarCamadas);
}
/* Botões da linha da camada: enquadrar (liga a camada), rótulos no mapa e a engrenagem, que abre / fecha a barra de opacidade
   (exportar fica só no botão do trilho: abas/visualizador/exportar.js) */
function acaoDaCamada(acao, item) {
    if (acao === 'opac') { item.classList.toggle('opac-aberta'); return atualizarPainelCamadas(); }
    const chaves = item.querySelector('input[data-camada]').dataset.camada.split(','), cs = chaves.map(ch => camadasMapa[ch].c);
    if (acao === 'zoom') {
        const b = L.latLngBounds([]);
        cs.forEach(c => c.limites && b.extend([[c.limites[1], c.limites[0]], [c.limites[3], c.limites[2]]]));
        if (b.isValid()) map.fitBounds(b, { padding: [20, 20] });
        if (!chaves.every(ch => marcadas.has(ch))) ligarCamada(chaves.join(','), true);
        const zmin = Math.max(0, ...cs.map(c => c.ladrilhos ? c.ladrilhos.zoom : 0));
        if (map.getZoom() < zmin) aviso(`Camada grande: aparece a partir do zoom ${zmin}. Aproxime o mapa onde quiser ver.`, 4000);
        return;
    }
    if (acao === 'rotulos') {
        const ligar = !chaves.every(ch => rotulosLigados.has(ch));
        chaves.forEach(ch => ligar ? rotulosLigados.add(ch) : rotulosLigados.delete(ch));
        guardar(CHAVE_ROTULOS, [...rotulosLigados]);
        if (ligar && !chaves.every(ch => marcadas.has(ch))) ligarCamada(chaves.join(','), true);
        const zmin = Math.min(...cs.map(c => zoomDosRotulos(c)));
        if (ligar && map.getZoom() < zmin) aviso(`Rótulos desta camada aparecem a partir do zoom ${zmin}.`, 3500);
        desenharRotulos(); atualizarPainelCamadas();
    }
}
/* Árvore: cada item guarda o texto da busca (nome dele e dos grupos acima) e o das classes */
const textoBusca = s => semAcento(s).toLowerCase();                  // semAcento: nucleo/utilidades.js
function htmlArvore(itens, acima = '') {
    return itens.map(it => {
        if (it.grupo) return `<div class="camadas-grupo" data-nome="${escHtml(it.grupo)}"><div class="camadas-linha"><span class="camadas-seta" data-abrir>▸</span>`
            + `<label class="camadas-rotulo camadas-titulo"><input type="checkbox" data-grupo="${escHtml(it.grupo)}"><span class="camadas-nome">${escHtml(it.grupo)}<span class="camadas-qtd-grupo"></span></span></label></div>`
            + `<div class="camadas-filhos">${htmlArvore(it.itens, acima + ' ' + it.grupo)}</div></div>`;
        if (it.conjunto) return `<div class="camadas-item" data-busca="${escHtml(textoBusca(acima + ' ' + it.conjunto + ' ' + it.itens.map(c => c.rotulo).join(' ')))}" data-classes="">`
            + `<div class="camadas-linha"><span class="camadas-seta" data-abrir>▸</span>`
            + `<label class="camadas-rotulo" title="${escHtml(it.conjunto)}"><input type="checkbox" data-camada="${it.itens.map(c => c.chave).join(',')}">`
            + ICONE(it.itens.map(c => amostraCamada(c).replace(/^<svg[^>]*>|<\/svg>$/g, '')).join('')) + `<span class="camadas-nome">${escHtml(it.conjunto)}</span></label>`
            + `<span class="camadas-estado" id="camada-estado-${it.itens[0].chave}"></span><span class="camadas-acoes"><button type="button" data-acao-camada="zoom" title="Enquadrar a camada"><i class="fa-solid fa-crosshairs"></i></button><button type="button" data-acao-camada="rotulos" title="Rótulos no mapa"><i class="fa-solid fa-font"></i></button><button type="button" data-acao-camada="opac" title="Opacidade da camada"><i class="fa-solid fa-gear"></i></button></span></div>`
            + `<div class="camadas-opac" hidden><i class="fa-solid fa-circle-half-stroke"></i><input type="range" min="0" max="100" step="5" data-opac="${it.itens.map(c => c.chave).join(',')}"><span></span></div>`
            + `<div class="camadas-filhos">${it.itens.map(c => `<div class="camadas-classe">${amostraCamada(c)}<span>${escHtml(c.rotulo)}</span></div>`).join('')}</div></div>`;
        const varias = it.regras.length > 1;
        return `<div class="camadas-item" data-busca="${escHtml(textoBusca(acima + ' ' + it.rotulo))}" data-classes="${escHtml(textoBusca(it.regras.map(r => r.titulo).join(' | ')))}">`
            + `<div class="camadas-linha"><span class="camadas-seta"${varias ? ' data-abrir>▸' : '>'}</span>`
            + `<label class="camadas-rotulo" title="${escHtml(it.rotulo)}"><input type="checkbox" data-camada="${it.chave}">${amostraCamada(it)}<span class="camadas-nome">${escHtml(it.rotulo)}</span></label>`
            + `<span class="camadas-estado" id="camada-estado-${it.chave}"></span><span class="camadas-acoes"><button type="button" data-acao-camada="zoom" title="Enquadrar a camada"><i class="fa-solid fa-crosshairs"></i></button><button type="button" data-acao-camada="rotulos" title="Rótulos no mapa"><i class="fa-solid fa-font"></i></button><button type="button" data-acao-camada="opac" title="Opacidade da camada"><i class="fa-solid fa-gear"></i></button></span></div>`
            + `<div class="camadas-opac" hidden><i class="fa-solid fa-circle-half-stroke"></i><input type="range" min="0" max="100" step="5" data-opac="${it.chave}"><span></span></div>`
            + (varias ? `<div class="camadas-filhos">${it.regras.map(r => `<div class="camadas-classe">${amostraRegra(r, it.tipo)}<span>${escHtml(r.titulo)}</span></div>`).join('')}</div>` : '')
            + '</div>';
    }).join('');
}
/* Filtro: pelo nome da camada, do grupo ou de uma classe (sem acento); "no mapa": só as que estão no mapa. Filtrando, os grupos abrem */
function filtrarCamadas() {
    const arvore = $('camadas-arvore');
    if (!arvore || !CAMADAS_ARVORE.length) return;
    const termo = textoBusca($('camadas-filtro').value.trim()), so = $('camadas-so-ligadas').checked;
    arvore.classList.toggle('filtrando', !!termo || so);
    arvore.querySelectorAll('.camadas-item').forEach(el => {
        const nome = el.dataset.busca.includes(termo), classe = !!termo && !nome && el.dataset.classes.includes(termo);
        const chaves = el.querySelector('input[data-camada]').dataset.camada.split(',');
        el.hidden = !(nome || classe) || (so && !chaves.some(ch => map.hasLayer(camadasMapa[ch].grupo)));
        el.classList.toggle('por-classe', classe);
    });
    arvore.querySelectorAll('.camadas-grupo').forEach(g => { g.hidden = !g.querySelector('.camadas-item:not([hidden])'); });
    arvore.querySelector('.camadas-vazio').hidden = !!arvore.querySelector('.camadas-item:not([hidden])');
    atualizarPainelCamadas();
}
function atualizarPainelCamadas() {
    const painel = $('camadas-painel');
    if (!painel || !CAMADAS_ARVORE.length) return;
    painel.querySelectorAll('input[data-camada]').forEach(caixa => { caixa.checked = caixa.dataset.camada.split(',').every(ch => marcadas.has(ch)); });
    listaCamadas().forEach(c => {
        const cm = camadasMapa[c.chave], visivel = map.hasLayer(cm.grupo);
        const longe = visivel && c.ladrilhos && map.getZoom() < c.ladrilhos.zoom;
        const carregando = visivel && !longe && Object.keys(cm.pedidos).length && !Object.keys(cm.passes[0]._layers || {}).length && !cm.vistos.size;
        const estado = $('camada-estado-' + c.chave);
        if (!estado) return;                                   // parte de um conjunto: o estado fica na primeira
        estado.textContent = longe ? 'aproxime' : carregando ? '...' : '';
        estado.title = longe ? `Aparece a partir do zoom ${c.ladrilhos.zoom}` : '';
    });
    painel.querySelectorAll('#camadas-arvore .camadas-grupo').forEach(g => {
        const desligado = gruposDesligados.has(g.dataset.nome);
        g.querySelector('input[data-grupo]').checked = !desligado;
        g.classList.toggle('desligado', desligado);
    });
    painel.querySelectorAll('#camadas-arvore .camadas-item').forEach(item => {
        const chaves = item.querySelector('input[data-camada]').dataset.camada.split(',');
        item.querySelector('[data-acao-camada=rotulos]').classList.toggle('on', chaves.every(ch => rotulosLigados.has(ch)));
        const marcada = chaves.every(ch => marcadas.has(ch));
        item.classList.toggle('marcada', marcada);
        // a barra de opacidade só aparece pela engrenagem
        const linha = item.querySelector('.camadas-opac'), faixa = linha.querySelector('input'), aberta = item.classList.contains('opac-aberta');
        linha.hidden = !aberta;
        item.querySelector('[data-acao-camada=opac]').classList.toggle('on', aberta);
        if (document.activeElement !== faixa) { faixa.value = Math.round(camadasMapa[chaves[0]].op * 100); faixa.nextElementSibling.textContent = faixa.value + '%'; }
    });
    // quantas camadas estão marcadas em cada grupo (com os subgrupos), para achar e desligar
    painel.querySelectorAll('#camadas-arvore .camadas-grupo').forEach(g => {
        const m = g.querySelectorAll('.camadas-item.marcada').length;
        g.querySelector('.camadas-qtd-grupo').textContent = m ? ` (${m})` : '';
    });
    const n = camadasLigadas().length;
    txt('camadas-qtd', n ? `(${n})` : '');
}

/* =========================================================
   IDENTIFICAR (Visualizador): feições de todas as camadas ligadas num ponto do mapa
   ========================================================= */
function feicoesCarregadas(c, ret = null) {
    if (!c.ladrilhos) return (CAMADAS_DADOS[c.chave] || {}).features || [];
    const dados = LADRILHOS_DADOS[c.chave] || {}, vistos = new Set();
    const grupos = ret ? ladrilhosEm(c, ret).map(id => dados[id]).filter(Boolean) : Object.values(dados);
    return grupos.flatMap(g => g.features)
        .filter(f => f.properties.k == null || !vistos.has(f.properties.k) && vistos.add(f.properties.k));
}
const distSegmentoPx = (p, a, b) => {
    const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
};
const pxDe = c => map.latLngToContainerPoint([c[1], c[0]]);
/* { achados: [{ c, fs }] (pontos e linhas antes das áreas), sem: [rótulos das ligadas sem feição no ponto] } */
function identificarNoPonto(ll) {
    const pt = map.latLngToContainerPoint(ll), b = map.getBounds(), tol = 12 * (b.getEast() - b.getWest()) / map.getSize().x;
    const ret = [ll.lng - tol, ll.lat - tol, ll.lng + tol, ll.lat + tol];
    const ponto = turf.point([ll.lng, ll.lat]), ordem = { ponto: 0, linha: 1, poligono: 2 };
    const achados = [], sem = [];
    camadasLigadas().forEach(c => {
        const fs = feicoesCarregadas(c, ret).filter(f => {
            const [x0, y0, x1, y1] = f.bbox ??= turf.bbox(f);
            if (ll.lng < x0 - tol || ll.lng > x1 + tol || ll.lat < y0 - tol || ll.lat > y1 + tol) return false;
            const g = f.geometry;
            if (g.type === 'Point') return pt.distanceTo(pxDe(g.coordinates)) <= 10;
            if (g.type === 'MultiPoint') return g.coordinates.some(co => pt.distanceTo(pxDe(co)) <= 10);
            if (g.type.includes('LineString')) return (g.type === 'LineString' ? [g.coordinates] : g.coordinates)
                .some(l => l.some((co, i) => i && distSegmentoPx(pt, pxDe(l[i - 1]), pxDe(co)) <= 6));
            return turf.booleanPointInPolygon(ponto, f);
        });
        if (fs.length) achados.push({ c, fs }); else sem.push(c.rotulo);
    });
    achados.sort((p, q) => ordem[p.c.tipo] - ordem[q.c.tipo]);
    return { achados, sem };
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
/* Linhas do quadro: uma por camada; um conjunto (polígonos + pontos da mesma zona) vira uma linha só, com o nome dele;
   o zoneamento das APAs (Lajeado, Guariroba, Ceroula) também, no lugar da primeira delas */
const ehApa = c => /^APA_/.test(c.chave), PERGUNTA_APA = 'Área de proteção ambiental (APA)';
const linhasPorCamada = (itens = CAMADAS_ARVORE) => itens.flatMap(it => it.grupo ? linhasPorCamada(it.itens)
    : it.conjunto ? (cs => cs.length ? [{ rotulo: it.conjunto, camadas: cs }] : [])(it.itens.filter(c => c.quadro))
    : it.quadro ? [{ rotulo: it.rotulo, camadas: [it] }] : []);
function linhasDoQuadro() {
    const linhas = linhasPorCamada(), apas = linhas.filter(l => l.camadas.every(ehApa));
    if (!apas.length) return linhas;
    const juntas = linhas.flatMap(l => l === apas[0] ? [{ rotulo: PERGUNTA_APA, camadas: apas.flatMap(a => a.camadas), apa: true }] : apas.includes(l) ? [] : [l]);
    const zeu = juntas.findIndex(l => l.camadas.some(c => c.chave === 'LIM_ZONA_EXPANSAO_URBANA'));          // logo depois da APA
    if (zeu >= 0) { const [l] = juntas.splice(zeu, 1); juntas.splice(juntas.findIndex(x => x.apa) + 1, 0, l); }
    return juntas;
}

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
    zeiaRecortes = []; areaCadastroLote = null; desenharZeiaNoLote();   // o terreno mudou: o recorte e a área do cadastro antigos saem
    if (!terreno) { insercao = { estado: 'sem-terreno' }; return renderInsercao(); }
    if (!window.turf) { insercao = { estado: 'erro' }; return renderInsercao(); }
    insercao = { estado: 'carregando' };
    renderInsercao();
    const [x0, y0, x1, y1] = turf.bbox(terreno), ret = [x0 - FOLGA_GRAUS, y0 - FOLGA_GRAUS, x1 + FOLGA_GRAUS, y1 + FOLGA_GRAUS];
    const quadro = camadasDoQuadro();
    let dados;
    try { dados = await Promise.all(quadro.map(c => feicoesDaCamada(c, ret))); }
    catch (e) {
        if (versao === versaoInsercao) { insercao = { estado: 'erro' }; renderInsercao(); }
        return;
    }
    if (versao !== versaoInsercao) return;                     // o terreno mudou enquanto as camadas carregavam
    const ponto = terreno.geometry.type === 'MultiPoint';
    const pre = {
        ponto,
        pontos: ponto ? terreno.geometry.coordinates.map(p => turf.point(p)) : [],
        areaTerreno: ponto ? 0 : turf.area(terreno),
        borda: !ponto && quadro.some(c => c.tipo === 'linha') ? turf.flatten(turf.polygonToLine(terreno)).features : null,
        coordsT: quadro.some(c => c.tipo === 'linha') ? turf.coordAll(terreno) : null,
        bbox: [x0, y0, x1, y1]
    };
    const camadas = {};
    quadro.forEach((c, i) => { camadas[c.chave] = insercaoNaCamada(terreno, c, dados[i], pre); });
    const iZeia = quadro.findIndex(c => c.chave === CAMADA_ZEIA);
    if (!ponto && iZeia >= 0) {
        zeiaRecortes = recortarZeias(terreno, dados[iZeia]); desenharZeiaNoLote();
        // área de cada ZEIA medida como a do lote (medicao.js), no lugar da do Turf: a ficha, o quadro, o mapa e o KML batem
        camadas[CAMADA_ZEIA].forEach(a => { const rs = zeiaRecortes.filter(x => x.r === a.r); if (rs.length) a.area = rs.reduce((t, x) => t + x.area, 0); });
    }
    insercao = { estado: 'pronto', ponto, camadas };
    renderInsercao();
    schedule();                                                    // quem usa a análise geral (ex.: requisito da OODC) recalcula
    if (!ponto) atualizarAreaCadastro(versao);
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
function distanciaLinha(terreno, f, borda, coordsT = null) {
    if (turf.booleanIntersects(terreno, f)) return 0;
    const m = { units: 'meters' }, linhas = turf.flatten(f).features;
    let d = Infinity;
    (coordsT || turf.coordAll(terreno)).forEach(v => linhas.forEach(l => { d = Math.min(d, turf.pointToLineDistance(v, l, m)); }));
    if (borda) turf.coordAll(f).forEach(v => borda.forEach(b => { d = Math.min(d, turf.pointToLineDistance(v, b, m)); }));
    return d;
}

/* [{ r: rótulo da feição, area (m²), parte (0 a 1 do terreno; null quando o terreno é ponto) }], maior parte antes;
   camadas de linha: [{ r, dist (m) }], a mais próxima antes */
function insercaoNaCamada(terreno, c, feicoes, pre = null) {
    const ponto = pre ? pre.ponto : terreno.geometry.type === 'MultiPoint';
    const pontos = pre ? pre.pontos : (ponto ? terreno.geometry.coordinates.map(p => turf.point(p)) : []);
    const areaTerreno = pre ? pre.areaTerreno : (ponto ? 0 : turf.area(terreno));
    const linha = c.tipo === 'linha', folga = linha ? FOLGA_GRAUS : 0;
    const borda = pre ? pre.borda : (ponto || !linha ? null : turf.flatten(turf.polygonToLine(terreno)).features);
    const coordsT = pre ? pre.coordsT : (linha ? turf.coordAll(terreno) : null);
    const [x0, y0, x1, y1] = pre ? pre.bbox : turf.bbox(terreno);
    const achados = new Map();                                 // rótulo -> área somada (feições com o mesmo rótulo) ou menor distância
    const somar = (r, a) => achados.set(r, (achados.get(r) || 0) + a);
    feicoes.forEach(f => {
        const [fx0, fy0, fx1, fy1] = f.bbox ??= turf.bbox(f);
        if (fx0 > x1 + folga || fx1 < x0 - folga || fy0 > y1 + folga || fy1 < y0 - folga) return;
        const r = f.properties.r;
        if (linha) { const d = distanciaLinha(terreno, f, borda, coordsT); if (d <= DISTANCIA_LINHA) achados.set(r, Math.min(d, achados.get(r) ?? Infinity)); return; }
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
   ANÁLISE GERAL (quadro da inserção do imóvel): o que se aplica, linha a linha; o que não se aplica, numa linha só
   ========================================================= */
const fmtParte = p => fmt(p * 100, p > 0.9995 ? 0 : 1) + '% do terreno';
const fmtDistancia = d => d < 0.5 ? 'toca o terreno' : `a ${fmt(d, 0)} m do terreno`;
const MSG_INSERCAO = {
    'sem-terreno': 'Marque o lote em análise (estrela na tabela TERRENOS) para verificar.',
    carregando: 'Verificando o terreno nas camadas...',
    erro: 'Não foi possível carregar as camadas (pasta camadas/ ou internet para o Turf.js).',
    pronto: `Pela localização do lote em análise no mapa sobre as camadas do PDDUA / LOUOS (LC 341/2018) e das APAs. Vias e eixos: até ${DISTANCIA_LINHA} m do terreno `
        + '(distância ao eixo da via). Avaliação preliminar: confirmar com a Prefeitura.'
};
/* Respostas, sem "SIM": a resposta já diz. Camadas em que o nome da feição não diz nada a mais (é a própria camada, ou a
   macrozona, que já está no zoneamento): "100% do terreno" (as partes somadas). Nas outras, uma por linha:
   "ZEIA 4 (27,7% do terreno • 277,00 m²)", "VIA ARTERIAL (toca o terreno)" */
const SO_A_PARTE = new Set(['LIM_ZONA_EXPANSAO_URBANA', 'PDDUA_ZONA_ESPECIAL_PROTECAO_AEROPORTO', 'PDDUA_ZONAS_ESPECIAIS_INTERESSE_SOCIAL', 'PDDUA_ZONA_ESPECIAL_INTERESSE_URBANISTICO',
    'PDDUA_TRANSFERENCIA_DIREITO_CONSTRUIR_TRANSFERIR_POLIGONO', 'PDDUA_TRANSFERENCIA_DIREITO_CONSTRUIR_TRANSFERIR_PONTOS', 'PDDUA_TRANSFERENCIA_DIREITO_CONSTRUIR_RECEBER',
    'PDDUA_OUTORGA_ONEROSA_DIREITO_CONSTRUIR', 'PDDUA_OUTORGA_ONEROSA_ALTERACAO_USO', 'PDDUA_OPERACAO_URBANA_CONSORCIADA',
    'PDDUA_PARCELAMENTO_EDIFICACAO_UTILIZACAO_COMPULSORIOS', 'PDDUA_IPTU_PROGRESSIVO', 'PDDUA_AGRICULTURA_URBANA', 'PDDUA_VAZIOS_URBANOS']);
// ZEIA (1 a 5): no quadro, a parte do terreno e a área em m²; ZEIA 1 e 2 também ao lado da ÁREA DO LOTE (zoneamento.js)
const CAMADA_ZEIA = 'PDDUA_ZONAS_ESPECIAIS_INTERESSE_AMBIENTAL';
/* área (m², pelo mapa, medida como a do lote: analisarInsercao) de cada ZEIA no lote em análise: { 'ZEIA 1': 200, … }; NaN = toca,
   mas a geometria da base não deixou medir; vazio sem a análise pronta */
function zeiasDoLote() {
    const z = {};
    if (insercao.estado === 'pronto') (insercao.camadas[CAMADA_ZEIA] || []).forEach(a => { z[a.r] = a.area; });
    return z;
}
const areaDoGeoJSON = geo => (g => g.type === 'Polygon' ? areaDe(L.GeoJSON.coordsToLatLngs(g.coordinates, 1))
    : g.type === 'MultiPolygon' ? areaDe(L.GeoJSON.coordsToLatLngs(g.coordinates, 2)) : 0)(geo.geometry);
/* Trechos de ZEIA dentro do lote em análise, no mapa (cor da ZEIA, contorno tracejado; "ÁREA ZEIA 1: 200,00 m²" embaixo de
   "ÁREA LOTE" no rótulo do lote), no KML dos desenhos (desenho.js) e no EXPORTAR > Lote em análise (exportar.js):
   [{ r, area, geo (recorte em GeoJSON), cor, orig (a feição da camada) }] */
let zeiaRecortes = [], camadaZeiaLote = null;
const corDaZeia = r => (((camadasMapa[CAMADA_ZEIA] || {}).c || {}).regras || []).find(x => x.titulo === r)?.simbolos?.[0]?.preench || '#267300';
function recortarZeias(terreno, feicoes) {
    const [x0, y0, x1, y1] = turf.bbox(terreno), lista = [];
    (feicoes || []).forEach(f => {
        const [fx0, fy0, fx1, fy1] = f.bbox ??= turf.bbox(f);
        if (fx0 > x1 || fx1 < x0 || fy0 > y1 || fy1 < y0) return;
        let geo = null;
        try { geo = turf.intersect(terreno, f); } catch (e) {}            // geometria inválida na base: sem recorte (o quadro diz SIM)
        const area = geo ? areaDoGeoJSON(geo) : 0;
        if (area >= AREA_MINIMA) lista.push({ r: f.properties.r, area, geo, cor: corDaZeia(f.properties.r), orig: f });   // orig: atributos da feição (EXPORTAR)
    });
    return lista;
}
function desenharZeiaNoLote() {
    if (!camadaZeiaLote) {
        map.createPane('zeiaLote').style.zIndex = 395;                  // acima do destaque (390), abaixo do terreno (400)
        map.getPane('zeiaLote').style.pointerEvents = 'none';
        camadaZeiaLote = L.layerGroup().addTo(map);
    }
    camadaZeiaLote.clearLayers();
    zeiaRecortes.forEach(z => L.geoJSON(z.geo, { pane: 'zeiaLote', interactive: false, pmIgnore: true, snapIgnore: true,
        style: { color: '#0F172A', weight: 2, dashArray: '6 4', fillColor: z.cor, fillOpacity: 0.55 } }).addTo(camadaZeiaLote));
    repintarRotuloDoLote();
}
/* O rótulo do lote em análise ganha (ou perde) as linhas do cadastro e da ZEIA (terrenos.js) */
const repintarRotuloDoLote = () => { emAnalise().forEach(t => pintarTerreno(t)); pintarUniao(); };
/* Linhas do rótulo do lote em análise abaixo de "ÁREA LOTE" (medicao.js): "ÁREA CADASTRO: …" e "ÁREA ZEIA 1: …", uma por ZEIA;
   cada tipo some pelo menu RÓTULO (classes rot-cadastro e rot-zeia) */
function linhasDoRotuloDoLote() {
    const soma = new Map();
    zeiaRecortes.forEach(z => soma.set(z.r, (soma.get(z.r) || 0) + z.area));
    return (areaCadastroLote ? `<span class="rot-cadastro">ÁREA CADASTRO: ${MASKS.area(areaCadastroLote)}</span>` : '')
        + [...soma].sort(([p], [q]) => p.localeCompare(q, 'pt-BR', { numeric: true })).map(([r, a]) => `<span class="rot-zeia">ÁREA ${escHtml(r)}: ${MASKS.area(a)}</span>`).join('');
}
/* ÁREA CADASTRO do lote em análise: a área do lote no cadastro (A_LOTE; sem ela, A_TERRENO) de cada terreno, somada, só quando
   todos têm: a do lote clicado (t.areaCadastro, vai no projeto) ou a do lote do cadastro que coincide com o terreno (como a ficha
   pela posição) */
let areaCadastroLote = null;
const areaDoCadastro = (c, f) => numeroDe(valorDoCampo(c, f, 'A_LOTE')) || numeroDe(valorDoCampo(c, f, 'A_TERRENO')) || null;
async function atualizarAreaCadastro(versao) {
    let soma = 0;
    for (const t of emAnalise()) {
        let a = t.areaCadastro;
        if (!(a > 0)) { const m = await maiorFeicao('LIM_LOTES', t.layer.toGeoJSON(false)).catch(() => null); a = coincideComTerreno(m) ? areaDoCadastro(m.c, m.f) : null; }
        if (!(a > 0)) { soma = null; break; }
        soma += a;
    }
    if (versao !== versaoInsercao) return;                      // o terreno mudou enquanto procurava
    areaCadastroLote = soma || null;
    repintarRotuloDoLote();
}
// siglas no nome da linha (o nome da camada vem do QGIS)
const SIGLA_NO_QUADRO = { 'Transferência do Direito de Construir (Transferir)': 'TDC', 'Transferência do Direito de Construir (Receber)': 'TDC',
    'Outorga Onerosa do Direito de Construir': 'OODC', 'Outorga Onerosa de Alteração do Uso': 'OOAUS', 'Operação Urbana Consorciada': 'OUC' };
const rotuloNoQuadro = l => SIGLA_NO_QUADRO[l.rotulo] ? l.rotulo + ' - ' + SIGLA_NO_QUADRO[l.rotulo] : l.rotulo;
function valorDaLinha(l, achados) {
    if (l.apa) return valorApa(achados);
    if (l.camadas.every(c => SO_A_PARTE.has(c.chave))) {
        const soma = achados.reduce((t, a) => t + a.parte, 0);
        return soma > 0 ? fmtParte(Math.min(soma, 1)) : 'SIM';                    // só ponto, ou geometria inválida (NaN): sem a parte
    }
    const m2 = l.camadas.some(c => c.chave === CAMADA_ZEIA);                         // ZEIA: também a área
    return achados.map(a => escHtml(a.r)
        + (a.dist != null ? ` <span class="ins-parte">(${fmtDistancia(a.dist)})</span>`
            : a.parte > 0 ? ` <span class="ins-parte">(${fmtParte(a.parte)}${m2 && Number.isFinite(a.area) ? ' • ' + MASKS.area(a.area) : ''})</span>` : '')).join('<br>');
}
/* APA: "APA DO LAJEADO" e, embaixo, cada zona com a parte do terreno (rótulo da feição: "APA — ZONA", do gerador) */
function valorApa(achados) {
    const porApa = new Map();
    achados.forEach(a => { const [apa, zona] = a.r.split(' — '); (porApa.get(apa) || porApa.set(apa, []).get(apa)).push({ ...a, zona }); });
    return [...porApa].map(([apa, zonas]) => `<b>${escHtml(apa)}</b><br>` + zonas.map(z => escHtml(z.zona || apa)
        + (z.parte > 0 ? `<span class="ins-parte ins-junto">: ${fmt(z.parte * 100, z.parte > 0.9995 ? 0 : 1)}%</span>` : '')).join('<br>')).join('<br>');   // o % não fica sozinho na linha
}
function renderInsercao() {
    if (!$('tb-insercao')) return;
    const pronto = insercao.estado === 'pronto', espera = insercao.estado === 'carregando' ? '...' : '-';
    const linhas = linhasDoQuadro().map(l => {                 // antes do resultado, todas as linhas com "-" ou "..."
        const achados = pronto ? l.camadas.flatMap(c => insercao.camadas[c.chave]) : [];
        return { nome: rotuloNoQuadro(l), valor: !pronto ? espera : achados.length ? valorDaLinha(l, achados) : null };
    });
    const sim = linhas.filter(x => x.valor), nao = linhas.filter(x => !x.valor);
    html('tb-insercao', (sim.length ? `<ul class="ins-lista">${sim.map(x => `<li><span class="ins-nome">${escHtml(x.nome)}</span><span class="ins-resp">${x.valor}</span></li>`).join('')}</ul>` : '')
        + (nao.length ? `<p class="ins-nao"><b>Não se aplica:</b> ${nao.map(x => escHtml(x.nome)).join(', ')}.</p>` : ''));
    txt('txt-insercao-msg', MSG_INSERCAO[insercao.estado]);
}
