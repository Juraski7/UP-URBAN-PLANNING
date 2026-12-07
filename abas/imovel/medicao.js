/* UP! Urban Planning — aba IMÓVEL: ferramentas de medição no mapa, em 2 grupos:
   MEDIR (só mede, não mexe no formulário)
   • Distância ............. linha com 1 ou mais trechos
   • Área .................. polígono com área e medida dos lados
   TERRENO (atributos do imóvel: preenchem campos)
   • Largura do viário ..... 2 pontos; preenche LARGURA DO VIÁRIO (MURO A MURO)
   • Desenhar terreno ...... um terreno a mais na tabela TERRENOS (terrenos.js); o LOTE EM ANÁLISE preenche ÁREA DO LOTE
   • Desenhar por descrição (rumos/azimutes ou coordenadas UTM) e exportar KML: desenho.js (nesta pasta)
   Durante o desenho, o comprimento de cada lado e do trecho até o cursor aparece ao vivo (medidaAoVivo).
   Lados do LOTE EM ANÁLISE: começam como LATERAL/FUNDOS; clique num lado para marcá-lo como FRENTE.
   ladosDoTerreno() entrega os lados classificados (base dos recuos).
   Uma ferramenta por vez: com uma ferramenta de desenho ativa, clicar num lado não o marca como FRENTE (o clique vira ponto).
   Edição: clique na linha para mover os pontos (Leaflet-Geoman); clique na medida para digitar o comprimento.
   Apagar: botão "Apagar feição" (depois clique na feição) ou botão direito — sempre com confirmação.
   Cálculos num plano local tangente ao elipsoide WGS84 (precisão milimétrica na escala de lotes e vias). */
'use strict';

/* =========================================================
   GEODÉSIA
   ========================================================= */
const WGS84 = { a: 6378137, e2: 0.00669437999014 };
const RAD = Math.PI / 180;

/* Projeção local (metros) centrada na média dos pontos, com os raios de curvatura do elipsoide.
   para: lat/lng -> [x, y] em metros • de: [x, y] -> lat/lng */
function projecaoLocal(pontos) {
    const lat0 = pontos.reduce((s, p) => s + p.lat, 0) / pontos.length;
    const lng0 = pontos.reduce((s, p) => s + p.lng, 0) / pontos.length;
    const sen = Math.sin(lat0 * RAD), w = 1 - WGS84.e2 * sen * sen;
    const M = WGS84.a * (1 - WGS84.e2) / Math.pow(w, 1.5);     // raio no meridiano
    const N = WGS84.a / Math.sqrt(w);                          // raio no primeiro vertical
    const kx = RAD * N * Math.cos(lat0 * RAD), ky = RAD * M;
    return { para: p => [(p.lng - lng0) * kx, (p.lat - lat0) * ky], de: ([x, y]) => L.latLng(lat0 + y / ky, lng0 + x / kx) };
}
const projetor = pontos => projecaoLocal(pontos).para;
function distancia(a, b) {
    const pr = projetor([a, b]), [x1, y1] = pr(a), [x2, y2] = pr(b);
    return Math.hypot(x2 - x1, y2 - y1);
}
const comprimento = pts => pts.slice(1).reduce((s, p, i) => s + distancia(pts[i], p), 0);
function areaAnel(anel) {                                       // fórmula de Gauss (shoelace)
    const xy = anel.map(projetor(anel));
    let s = 0;
    for (let i = 0; i < xy.length; i++) {
        const [x1, y1] = xy[i], [x2, y2] = xy[(i + 1) % xy.length];
        s += x1 * y2 - x2 * y1;
    }
    return Math.abs(s) / 2;
}
// getLatLngs() de um polígono: [anel, furos...] ou [[anel, furos...], ...] -> sempre [[anel, furos...], ...]
const poligonosDe = ll => L.LineUtil.isFlat(ll) ? [[ll]] : L.LineUtil.isFlat(ll[0]) ? [ll] : ll;
const areaDe = ll => poligonosDe(ll).reduce((s, [ext, ...furos]) => s + areaAnel(ext) - furos.reduce((t, f) => t + areaAnel(f), 0), 0);

/* =========================================================
   RÓTULOS
   ========================================================= */
const fmtM = MASKS.metro;
const fmtM2 = MASKS.area;
const meio = (p, q) => L.latLng((p.lat + q.lat) / 2, (p.lng + q.lng) / 2);
// ângulo do lado p→q na tela, em graus, entre -90 e 90 (o texto nunca de cabeça para baixo); o Mercator conserva os ângulos: vale em qualquer zoom
function anguloLado(p, q) {
    const a = L.CRS.EPSG3857.latLngToPoint(p, 0), b = L.CRS.EPSG3857.latLngToPoint(q, 0);
    const g = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
    return g > 90 ? g - 180 : g < -90 ? g + 180 : g;
}
// cota de lado alinhada com ele (estilo: --ang em abas/imovel/estilo.css)
const htmlCota = (texto, ang) => `<span style="--ang:${(ang || 0).toFixed(1)}deg">${texto}</span>`;
const rotulo = (latlng, conteudo, cls, interativo = false, ang = null) => L.marker(latlng, {
    icon: L.divIcon({ className: 'medida ' + cls, html: ang == null ? `<span>${conteudo}</span>` : htmlCota(conteudo, ang), iconSize: null }),
    interactive: interativo, keyboard: false, pmIgnore: true
});
const MAX_LADOS = 40;                                           // acima disso, não rotula lado a lado (poluiria o mapa)

/* Rótulo de medida que pode ser clicado para digitar o comprimento (ou, no modo apagar, apagar a feição) */
function rotuloEditavel(latlng, conteudo, cls, aoEditar, aoApagar, ang = null) {
    const m = rotulo(latlng, conteudo, cls + ' medida-editavel', true, ang);
    m.options.bubblingMouseEvents = false;
    m.on('click', () => modoApagar ? aoApagar() : modoUnir && m.aoUnir ? m.aoUnir() : aoEditar());       // aoUnir: lados do lote em análise
    m.on('contextmenu', e => { L.DomEvent.preventDefault(e.originalEvent); aoApagar(); });       // botão direito na medida apaga a feição
    m.on('add', () => { const el = m.getElement(); if (el) el.title = 'Clique para digitar o comprimento'; });
    return m;
}

/* aoEditar(i): torna o rótulo do lado i editável (polígonos desenhados) */
function rotularLados(grupo, anel, aoEditar = null, aoApagar = null) {
    if (anel.length > MAX_LADOS) return;
    anel.forEach((p, i) => {
        const q = anel[(i + 1) % anel.length], d = distancia(p, q);
        if (d < 0.01) return;
        grupo.addLayer(aoEditar ? rotuloEditavel(meio(p, q), fmtM(d), 'medida-lado', () => aoEditar(i), aoApagar, anguloLado(p, q))
                                : rotulo(meio(p, q), fmtM(d), 'medida-lado', false, anguloLado(p, q)));
    });
}

/* Ajusta o comprimento de um lado (vértice i -> i+1) mantendo a direção: move só o vértice final */
function editarComprimento(layer, iAnel, i) {
    const poli = layer instanceof L.Polygon, ll = layer.getLatLngs();
    const anel = poli ? poligonosDe(ll)[iAnel][0] : ll;
    const j = poli ? (i + 1) % anel.length : i + 1;
    const a = anel[i], b = anel[j], pr = projecaoLocal([a, b]), [x1, y1] = pr.para(a), [x2, y2] = pr.para(b), atual = Math.hypot(x2 - x1, y2 - y1);
    const txt = prompt(`Comprimento do lado (m):\n(o ponto final se move na mesma direção)`, fmt(atual));
    if (txt === null) return;
    const novo = numeroBR(txt);
    if (!(novo > 0)) return aviso('Comprimento inválido.');
    const k = novo / (atual || 1);
    anel[j] = pr.de([x1 + (x2 - x1) * k, y1 + (y2 - y1) * k]);
    layer.setLatLngs(ll);
    layer.fire('pm:edit');                                     // terrenos.js atualiza área, lados e tabela
}
// rótulo de área de um terreno (título em cima, valor embaixo); cls: medida-lote | medida-outro | medida-uniao. Clique: terrenos.js
// lote em análise (medida-lote): "ÁREA LOTE: 1.000,00 m²" (área do polígono) e, embaixo, a do cadastro e as das ZEIAs (camadas.js);
// cada linha some pelo menu RÓTULO
const rotuloTerreno = (latlng, area, titulo = 'ÁREA', cls = '') => /medida-lote/.test(cls)
    ? rotulo(latlng, `<span class="rot-poligono">${titulo}: ${fmtM2(area)}</span>${typeof linhasDoRotuloDoLote === 'function' ? linhasDoRotuloDoLote() : ''}`,
        'medida-terreno ' + cls, true).setZIndexOffset(1000)                                   // por cima das cotas dos lados
    : rotulo(latlng, `<small>${titulo}</small><br>${fmtM2(area)}`, 'medida-terreno ' + cls, true);

/* =========================================================
   CAMPOS DO FORMULÁRIO
   ========================================================= */
function preencherCampo(id, valor, destacar) {
    const el = $(id);
    el.value = valor;
    if (destacar) { el.classList.add('campo-preenchido'); setTimeout(() => el.classList.remove('campo-preenchido'), 1500); }
    schedule();
}
/* Preenche ÁREA DO LOTE (pergunta antes de trocar outro valor); devolve se o campo ficou com esta área */
function usarArea(area, silencioso = false) {
    const novo = MASKS.area(area), atual = $('inp-area-lote').value;
    if (atual === novo) return true;
    if (atual && !confirm(`Substituir a ÁREA DO LOTE (${atual}) por ${novo}?\nO campo continua editável depois.`)) return false;
    preencherCampo('inp-area-lote', novo, true);
    if (!silencioso) aviso('ÁREA DO LOTE preenchida: ' + novo);
    return true;
}

/* =========================================================
   MEDIÇÕES DESENHADAS (distância, via, área)
   ========================================================= */
const ESTILO_MEDIDA = {
    dist:    { color: '#2563EB', weight: 3, dashArray: '6 5' },                              // MEDIR (azul)
    area:    { color: '#2563EB', weight: 3, dashArray: '6 5', fillColor: '#3B82F6', fillOpacity: 0.12 },
    via:     { color: '#DC2626', weight: 4 },                                                // TERRENO
    terreno: { color: '#16A34A', weight: 3, fillColor: '#22C55E', fillOpacity: 0.15 }
};
const POLIGONO = { area: true, terreno: true };
let medicoes = null, modoMedida = null;

function atualizarMedida(layer, criado = false) {
    const { tipo, rotulos } = layer.medida;
    rotulos.clearLayers();
    if (POLIGONO[tipo]) {
        const ll = layer.getLatLngs();
        poligonosDe(ll).forEach(([ext], k) => rotularLados(rotulos, ext, i => editarComprimento(layer, k, i), () => pedirApagar(layer)));
        rotulos.addLayer(rotulo(layer.getCenter(), 'ÁREA: ' + fmtM2(areaDe(ll)), 'medida-area'));
        return;
    }
    const pts = layer.getLatLngs(), total = comprimento(pts), apagar = () => pedirApagar(layer);
    if (pts.length > 2) pts.slice(1).forEach((q, i) => rotulos.addLayer(
        rotuloEditavel(meio(pts[i], q), fmtM(distancia(pts[i], q)), 'medida-lado', () => editarComprimento(layer, 0, i), apagar, anguloLado(pts[i], q))));
    const textoTotal = (tipo === 'via' ? 'VIA: ' : pts.length > 2 ? 'TOTAL: ' : '') + fmtM(total);
    rotulos.addLayer(pts.length === 2 ? rotuloEditavel(pts[1], textoTotal, 'medida-' + tipo, () => editarComprimento(layer, 0, 0), apagar)
                                      : rotulo(pts[pts.length - 1], textoTotal, 'medida-' + tipo));
    if (tipo === 'via') preencherCampo('inp-faixa-dominio', MASKS.metro(total), criado);
}

function registrarMedida(layer, tipo) {
    if (tipo === 'terreno') return adicionarTerreno(layer, 'desenho');      // terrenos.js
    layer.setStyle(ESTILO_MEDIDA[tipo]);
    layer.medida = { tipo, rotulos: L.layerGroup().addTo(map) };
    medicoes.addLayer(layer);
    atualizarMedida(layer, true);
    layer.on('pm:markerdrag pm:edit pm:vertexadded pm:vertexremoved', () => atualizarMedida(layer));
    layer.on('click', () => ferramentaAtiva() ? null : modoApagar ? pedirApagar(layer)
        : layer.pm.enabled() ? layer.pm.disable() : layer.pm.enable({ allowSelfIntersection: false }));
    layer.on('contextmenu', e => { L.DomEvent.preventDefault(e.originalEvent); pedirApagar(layer); });
    if (tipo === 'via') aviso('LARGURA DO VIÁRIO preenchida: ' + MASKS.metro(comprimento(layer.getLatLngs())));
    else aviso('Medição criada. Clique na medida para digitar o comprimento; clique na linha para editar os pontos.');
}
function removerMedida(layer) {
    if (!medicoes.hasLayer(layer)) return;
    layer.pm.disable();
    map.removeLayer(layer.medida.rotulos);
    medicoes.removeLayer(layer);
}

/* Apagar pelo usuário (botão direito ou modo apagar): sempre pede confirmação */
function descreverMedida(layer) {
    const { tipo } = layer.medida;
    if (POLIGONO[tipo]) return `a medição de área (${fmtM2(areaDe(layer.getLatLngs()))})`;
    return `${tipo === 'via' ? 'a medição da largura do viário' : 'a medição de distância'} (${fmtM(comprimento(layer.getLatLngs()))})`;
}
function pedirApagar(layer) {
    if (confirm(`Apagar ${descreverMedida(layer)}?`)) removerMedida(layer);
}

/* MODO APAGAR: clique no botão e depois na feição (medição, terreno desenhado ou camada importada); Esc sai */
let modoApagar = false;
function alternarModoApagar(ligar = !modoApagar) {
    modoApagar = ligar;
    map.getContainer().classList.toggle('modo-apagar', ligar);
    if (ligar) aviso('Modo APAGAR: clique na feição que deseja apagar. Esc (ou o botão de novo) para sair.');
    marcarBotoes();
}
/* UNIR COTAS (lote em análise): clique no primeiro e no último lado de um trecho do contorno e as cotas dele viram uma só
   (a soma, no meio do trecho, alinhada do primeiro ao último ponto); clique numa cota unida para separar. Esc sai */
let modoUnir = false, inicioUniao = null;
function alternarModoUnir(ligar = !modoUnir) {
    modoUnir = ligar;
    if (!ligar) marcarInicioUniao(null);
    map.getContainer().classList.toggle('modo-unir', ligar);
    if (ligar) aviso('UNIR COTAS: clique no primeiro e no último lado do trecho do lote em análise; numa cota unida, para separar. Esc sai.', 5000);
    marcarBotoes();
}
function limparMedicoes() {                                    // não mexe nos terrenos (terrenos.js)
    if (!medicoes) return;
    medicoes.eachLayer(removerMedida);
}

/* Polígonos de uma camada (grupos dentro de grupos, como no KML): fn(polígono, grupo onde ele está) */
function percorrerPoligonos(layer, fn, grupo = null) {
    if (layer instanceof L.Polygon) fn(layer, grupo);
    else if (layer.eachLayer) layer.eachLayer(l => percorrerPoligonos(l, fn, layer));
}

/* =========================================================
   LADOS DO TERRENO: FRENTE x LATERAL/FUNDOS
   Só do LOTE EM ANÁLISE (terrenos.js; com vários terrenos, os lados da união deles). Todos começam como LATERAL/FUNDOS; um clique no lado o marca como FRENTE
   (outro clique desmarca). Vários lados podem ser frente (lote de esquina). Fica salvo no projeto (.jsk).
   ========================================================= */
// limite do lote em análise: vermelho contínuo; testada (frente): laranja, mesma espessura
const ESTILO_LADO = {
    lateral: { color: '#DC2626', weight: 4, opacity: 1, dashArray: null },
    frente:  { color: '#EA580C', weight: 4, opacity: 1, dashArray: null }
};
let ladosGrupo = null, ladosTerreno = [], ladosTotal = 0;
// cotas unidas: cada grupo, os lados em ordem pela geometria ([[lat, lng], [lat, lng]]), como as frentes: vale enquanto os lados existirem
let cotasUnidas = [], rotulosUnidos = [];

const mesmoPonto = (p, q) => Math.abs(p.lat - q.lat) < 1e-6 && Math.abs(p.lng - q.lng) < 1e-6;
const mesmoLado = (a, b, [fa, fb]) => (mesmoPonto(a, fa) && mesmoPonto(b, fb)) || (mesmoPonto(a, fb) && mesmoPonto(b, fa));

function limparLados() {
    if (ladosGrupo) ladosGrupo.clearLayers();
    ladosTerreno = []; ladosTotal = 0; rotulosUnidos = []; inicioUniao = null;
}

/* layer: polígono do lote em análise (os lados vêm dos anéis externos dele; com vários terrenos, a união deles);
   editavel: polígono cujo lado pode ser digitado (null na união); salvo: { frentes, posicoes, total } (ladosParaSalvar);
   anteriores: lados antes de uma edição. A frente é recuperada pela posição do lado quando a quantidade
   de lados não mudou; senão (ou em projetos antigos, sem posições) pela geometria do lado. */
function montarLados(layer, salvo = {}, anteriores = [], editavel = layer) {
    const aneis = poligonosDe(layer.getLatLngs()).map(([ext]) => ext);
    const total = aneis.reduce((s, a) => s + a.length, 0);
    const posicoes = anteriores.length && ladosTotal === total ? new Set(anteriores.filter(l => l.frente).map(l => l.pos))
                   : salvo.posicoes && salvo.total === total ? new Set(salvo.posicoes) : null;
    const livres = (salvo.frentes || []).map(f => f.map(c => L.latLng(c)));    // cada frente salva marca um lado só (polígonos repetidos)
    ladosGrupo.clearLayers(); ladosTerreno = []; ladosTotal = total; rotulosUnidos = []; inicioUniao = null;
    if (salvo.unidas) cotasUnidas = salvo.unidas.map(g => g.map(s => s.map(c => [...c])));       // projeto aberto
    let k = 0;
    aneis.forEach((anel, iAnel) => anel.forEach((a, i) => {
        const b = anel[(i + 1) % anel.length], comp = distancia(a, b), pos = k++;
        if (comp < 0.01) return;
        let frente;
        if (posicoes) frente = posicoes.has(pos);
        else {
            const iF = livres.findIndex(f => f && mesmoLado(a, b, f));
            frente = iF >= 0;
            if (frente) livres[iF] = null;
        }
        const lado = { a, b, comp, frente, pos, anel: iAnel };
        lado.linha = L.polyline([a, b], { ...(frente ? ESTILO_LADO.frente : ESTILO_LADO.lateral), pane: 'ladosTerreno', interactive: false, pmIgnore: true }).addTo(ladosGrupo);
        // área de clique invisível e mais larga (a linha tracejada só recebe clique nos traços)
        lado.alvo = L.polyline([a, b], { pane: 'ladosTerreno', color: '#000', opacity: 0.001, weight: 16, pmIgnore: true, bubblingMouseEvents: false, className: 'lado-alvo' }).addTo(ladosGrupo);
        lado.alvo.on('click', () => { if (modoApagar) apagarTerreno(); else if (modoUnir) clicarParaUnir(lado); else if (!ferramentaAtiva()) alternarFrente(lado); });
        lado.alvo.bindTooltip(frente ? 'FRENTE (clique para voltar a LATERAL/FUNDOS)' : 'LATERAL/FUNDOS (clique para marcar como FRENTE)', { sticky: true });
        const cls = frente ? 'medida-frente' : 'medida-lado', txtCota = `${frente ? 'FRENTE: ' : ''}${fmtM(comp)}`, ang = anguloLado(a, b);
        lado.rotulo = (editavel ? rotuloEditavel(meio(a, b), txtCota, cls, () => editarComprimento(editavel, iAnel, i), apagarTerreno, ang)
                                : rotulo(meio(a, b), txtCota, cls, false, ang)).addTo(ladosGrupo);
        lado.editavel = !!editavel;
        lado.rotulo.aoUnir = () => clicarParaUnir(lado);
        ladosTerreno.push(lado);
    }));
    pintarUnidas();
}

/* ---------- cotas unidas ---------- */
const segmentoDe = l => [[l.a.lat, l.a.lng], [l.b.lat, l.b.lng]];
const ladoDoSegmento = s => { const pts = [L.latLng(s[0]), L.latLng(s[1])]; return ladosTerreno.find(l => mesmoLado(l.a, l.b, pts)); };
// grupos cujos lados existem todos no lote em análise: [[lado, ...], ...]
const gruposUnidos = () => cotasUnidas.map(g => g.map(ladoDoSegmento)).filter(g => g.length > 1 && g.every(Boolean));
function pintarUnidas() {
    rotulosUnidos.forEach(m => ladosGrupo.removeLayer(m)); rotulosUnidos = [];
    const unidos = new Set();
    gruposUnidos().forEach(g => {
        g.forEach(l => unidos.add(l));
        const comp = g.reduce((s, l) => s + l.comp, 0), frente = g.every(l => l.frente);
        // ponto no meio do comprimento do trecho
        let resta = comp / 2, pos = g[0].a;
        for (const l of g) { if (resta <= l.comp) { const k = resta / l.comp; pos = L.latLng(l.a.lat + (l.b.lat - l.a.lat) * k, l.a.lng + (l.b.lng - l.a.lng) * k); break; } resta -= l.comp; }
        const m = rotulo(pos, `${frente ? 'FRENTE: ' : ''}${fmtM(comp)}`, (frente ? 'medida-frente' : 'medida-lado') + ' medida-unida', true, anguloLado(g[0].a, g[g.length - 1].b));
        m.options.bubblingMouseEvents = false;
        m.on('click', () => { if (modoUnir) separarCotas(g); });
        m.on('add', () => { const el = m.getElement(); if (el) el.title = `${g.length} lados unidos: ${g.map(l => fmtM(l.comp)).join(' + ')}` + (modoUnir ? ' (clique para separar)' : ''); });
        rotulosUnidos.push(m.addTo(ladosGrupo));
    });
    ladosTerreno.forEach(l => { const el = l.rotulo.getElement(); if (el) el.classList.toggle('cota-escondida', unidos.has(l)); });
}
function marcarInicioUniao(l) {
    if (inicioUniao) inicioUniao.linha.setStyle({ weight: 4 });
    inicioUniao = l;
    if (l) l.linha.setStyle({ weight: 8 });
}
function clicarParaUnir(l) {
    const grupo = gruposUnidos().find(g => g.includes(l));
    if (grupo) return separarCotas(grupo);
    if (!inicioUniao || inicioUniao === l) return marcarInicioUniao(inicioUniao === l ? null : l);
    if (inicioUniao.anel !== l.anel) { aviso('Os dois lados precisam ser do mesmo contorno.'); return marcarInicioUniao(l); }
    // o trecho do contorno entre os dois lados, pelo lado mais curto (em número de lados)
    const anel = ladosTerreno.filter(x => x.anel === l.anel), n = anel.length, i = anel.indexOf(inicioUniao), j = anel.indexOf(l);
    const ida = (j - i + n) % n, volta = (i - j + n) % n;
    const trecho = (ida <= volta ? Array.from({ length: ida + 1 }, (_, k) => anel[(i + k) % n]) : Array.from({ length: volta + 1 }, (_, k) => anel[(j + k) % n]));
    if (trecho.length >= n) { aviso('Una só um trecho do contorno, não ele inteiro.'); return marcarInicioUniao(null); }
    marcarInicioUniao(null);
    const novos = new Set(trecho.map(segmentoDe).map(s => JSON.stringify(s)));
    cotasUnidas = cotasUnidas.filter(g => !g.some(s => novos.has(JSON.stringify(s))));                // um lado fica num grupo só
    cotasUnidas.push(trecho.map(segmentoDe));
    pintarUnidas(); mapaVer++; verificarAlteracao();
}
function separarCotas(g) {
    const fora = new Set(g.map(segmentoDe).map(s => JSON.stringify(s)));
    cotasUnidas = cotasUnidas.filter(x => !x.some(s => fora.has(JSON.stringify(s))));
    pintarUnidas(); mapaVer++; verificarAlteracao();
}
function pintarLado(l) {
    l.linha.setStyle(l.frente ? ESTILO_LADO.frente : ESTILO_LADO.lateral);
    l.alvo.unbindTooltip().bindTooltip(l.frente ? 'FRENTE (clique para voltar a LATERAL/FUNDOS)' : 'LATERAL/FUNDOS (clique para marcar como FRENTE)', { sticky: true });
    l.rotulo.setIcon(L.divIcon({ className: 'medida ' + (l.frente ? 'medida-frente' : 'medida-lado') + (l.editavel ? ' medida-editavel' : ''),
        html: htmlCota(`${l.frente ? 'FRENTE: ' : ''}${fmtM(l.comp)}`, anguloLado(l.a, l.b)), iconSize: null }));
    if (rotulosUnidos.length || cotasUnidas.length) pintarUnidas();         // a frente muda o texto da cota unida
}
const apagarTerreno = () => {                                  // modo apagar num lado do lote em análise
    const sel = emAnalise();
    if (sel.length === 1) pedirApagarTerreno(sel[0]);
    else if (sel.length) aviso('O lote em análise é a união de vários terrenos: apague o terreno clicando nele ou pela tabela TERRENOS.');
};
function alternarFrente(l) {
    l.frente = !l.frente;
    pintarLado(l);
    mapaVer++;                     // conta como alteração do projeto
    schedule();                    // recalcula (a testada entra na faixa de acúmulo) e confere a alteração
}

/* Lados classificados, para outras abas (ex.: recuos): tipo 'frente' | 'lateral_fundos'; anel = polígono a que o lado pertence */
function ladosDoTerreno() {
    return ladosTerreno.map((l, i) => ({ indice: i, anel: l.anel, tipo: l.frente ? 'frente' : 'lateral_fundos', comprimento: l.comp,
        de: { lat: l.a.lat, lng: l.a.lng }, para: { lat: l.b.lat, lng: l.b.lng } }));
}

/* Lados de frente do lote em análise, para o projeto .jsk (terrenos.js acrescenta qual terreno é o lote) */
function ladosParaSalvar() {
    if (!ladosTerreno.length) return null;
    const f = ladosTerreno.filter(l => l.frente), unidas = gruposUnidos().map(g => g.map(segmentoDe));
    return { total: ladosTotal, posicoes: f.map(l => l.pos), frentes: f.map(l => [[l.a.lat, l.a.lng], [l.b.lat, l.b.lng]]), ...(unidas.length ? { unidas } : {}) };
}

/* =========================================================
   BARRA DE FERRAMENTAS
   ========================================================= */
const GRUPOS_FERRAMENTAS = [
    { titulo: 'MEDIR', cls: 'medir-simples', itens: [
        ['dist', 'fa-ruler', 'Medir distância (clique nos pontos; clique no último ponto para terminar)'],
        ['area', 'fa-draw-polygon', 'Medir área (clique nos vértices; clique no 1º ponto para fechar)']] },
    { titulo: 'TERRENO', cls: 'medir-terreno', itens: [
        ['via', 'fa-road', 'Largura do viário (muro a muro)'],
        ['terreno', 'fa-vector-square', 'Desenhar um terreno (clique nos vértices; clique no 1º ponto para fechar). Ele entra na tabela TERRENOS'],
        ['descricao', 'fa-compass-drafting', 'Desenhar por descrição: rumos/azimutes e distâncias ou coordenadas UTM'],
        ['centralizar', 'fa-crosshairs', 'Centralizar o lote em análise no mapa']] },
    { titulo: 'EDITAR', cls: 'medir-acoes', itens: [
        ['rotulos', 'fa-tag', 'Rótulos do mapa: escolha o que aparece (cotas, área do polígono, do cadastro e das ZEIAs)'],
        ['unir', 'fa-link', 'Unir cotas do lote em análise: clique no primeiro e no último lado do trecho; numa cota unida, para separar (Esc sai)'],
        ['apagar', 'fa-eraser', 'Apagar feição: clique aqui e depois na feição (Esc sai)'],
        ['limpar', 'fa-trash-can', 'Apagar todas as medições'],
        ['exportar', 'fa-file-export', 'Exportar os desenhos em KML']] }
];
// só a ferramenta em uso fica destacada
function marcarBotoes() {
    document.querySelectorAll('.medir-bar [data-ferramenta], .sig-ferramentas [data-ferramenta], .sig-direto').forEach(a => {   // também no trilho do Visualizador
        const f = a.dataset.ferramenta;
        a.classList.toggle('ativo', f === modoMedida || (f === 'apagar' && modoApagar) || (f === 'unir' && modoUnir));
    });
    document.querySelectorAll('.sig-grupo').forEach(g => g.classList.toggle('em-uso', !!g.querySelector('[data-ferramenta].ativo')));
}
/* Ferramenta de desenho em uso (ou escolha de ponto no mapa): os lados e as medidas não recebem clique (classe .desenhando) */
const ferramentaAtiva = () => !!map && (map.pm.globalDrawModeEnabled() || map.getContainer().classList.contains('desenhando'));
const marcarDesenhando = ligar => map.getContainer().classList.toggle('desenhando', ligar);
function usarFerramenta(f) {
    if (f === 'centralizar') return centralizarTerreno();         // ações diretas: não interrompem um desenho em andamento
    if (f === 'rotulos') return abrirMenuRotulos();
    if (f === 'exportar') return exportarKml();
    const desenhando = map.pm.globalDrawModeEnabled();
    if (desenhando && modoMedida === f) return terminarDesenho();       // clicar de novo na ferramenta conclui o desenho
    if (desenhando) map.pm.disableDraw();
    if (f === 'unir') { if (modoApagar) alternarModoApagar(false); return alternarModoUnir(); }
    if (modoUnir) alternarModoUnir(false);
    if (f === 'apagar') return alternarModoApagar();
    if (modoApagar) alternarModoApagar(false);
    if (f === 'descricao') return abrirDesenhoDescricao();
    if (f === 'limpar') {                                         // medições (distância, área, via); os terrenos ficam
        if (medicoes.getLayers().length && confirm('Apagar todas as medições do mapa?\n(Os terrenos continuam: apague-os na tabela TERRENOS.)')) limparMedicoes();
        return;
    }
    modoMedida = f;
    medicoes.eachLayer(l => l.pm.disable());                    // alças de edição pegariam o clique do desenho
    terminarEdicoes();
    if (typeof imaNasCamadas === 'function') imaNasCamadas(true);   // imã também nas camadas ligadas, à vista (camadas.js)
    map.pm.enableDraw(POLIGONO[f] ? 'Polygon' : 'Line', {
        snappable: true, snapDistance: 15, allowSelfIntersection: false, finishOn: f === 'via' ? null : 'dblclick',
        templineStyle: ESTILO_MEDIDA[f], hintlineStyle: { ...ESTILO_MEDIDA[f], dashArray: '4 4' }, pathOptions: ESTILO_MEDIDA[f]
    });
    marcarBotoes();
}

/* RÓTULO (botão do grupo EDITAR, com menu de caixas; o menu fica no trilho, visualizador.js): o que aparece no mapa.
   Cada caixa desmarcada põe a classe "sem-<id>" no mapa (estilo.css); a escolha fica guardada neste navegador.
   As linhas continuam; a medida ao vivo de um desenho em andamento também */
const ROTULOS_MAPA = [
    { id: 'cotas', nome: 'Cotas', dica: 'medidas das divisas, da frente, da via e das distâncias' },
    { id: 'poligono', nome: 'Área polígono', dica: 'calculada pelo polígono do imóvel (e dos outros terrenos e áreas medidas)' },
    { id: 'cadastro', nome: 'Área cadastro', dica: 'área do lote no cadastro da Prefeitura (shapefile)' },
    { id: 'zeia', nome: 'Área ZEIAs', dica: 'parte do lote em cada ZEIA (1, 2…)' }];
const CHAVE_ROTULOS_MAPA = 'up-rotulos-ocultos';
const rotulosOcultos = new Set((() => { try { return JSON.parse(localStorage.getItem(CHAVE_ROTULOS_MAPA) || '[]'); } catch (e) { return []; } })());
const htmlMenuRotulos = () => '<b>Rótulos no mapa</b>' + ROTULOS_MAPA.map(r =>
    `<label><input type="checkbox" data-rotulo="${r.id}" data-nao-salvar${rotulosOcultos.has(r.id) ? '' : ' checked'}><span>${r.nome}<small>${r.dica}</small></span></label>`).join('');
function aplicarRotulos() {
    if (!map) return;
    ROTULOS_MAPA.forEach(r => map.getContainer().classList.toggle('sem-' + r.id, rotulosOcultos.has(r.id)));
    document.querySelectorAll('[data-rotulo]').forEach(c => { c.checked = !rotulosOcultos.has(c.dataset.rotulo); });
    document.querySelectorAll('[data-ferramenta=rotulos]').forEach(b => b.classList.toggle('desligado', ROTULOS_MAPA.every(r => rotulosOcultos.has(r.id))));
}
function abrirMenuRotulos(abrir) {
    document.querySelectorAll('.sig-rotulo-menu').forEach(m => { m.hidden = abrir === undefined ? !m.hidden : !abrir; });
}
document.addEventListener('change', e => {
    const c = e.target.closest('[data-rotulo]');
    if (!c) return;
    if (c.checked) rotulosOcultos.delete(c.dataset.rotulo); else rotulosOcultos.add(c.dataset.rotulo);
    try { localStorage.setItem(CHAVE_ROTULOS_MAPA, JSON.stringify([...rotulosOcultos])); } catch (er) {}
    aplicarRotulos();
});

/* Conclui o desenho em andamento (botão da ferramenta clicado de novo); sem pontos suficientes, cancela */
function terminarDesenho() {
    const shape = POLIGONO[modoMedida] ? 'Polygon' : 'Line', draw = map.pm.Draw[shape];
    const n = draw && draw._layer ? draw._layer.getLatLngs().length : 0;                 // internos do Geoman 2.17 (lib/leaflet-geoman.js)
    if (n >= (shape === 'Polygon' ? 3 : 2) && typeof draw._finishShape === 'function') draw._finishShape();
    else { map.pm.disableDraw(); aviso('Desenho cancelado: faltaram pontos.'); }
}
/* O duplo clique que conclui o desenho também marca o mesmo ponto 2 vezes: tira os vértices repetidos (< 1 cm) */
function tirarRepetidos(layer) {
    const poli = layer instanceof L.Polygon;
    let ll = poli ? layer.getLatLngs()[0] : layer.getLatLngs();
    ll = ll.filter((q, i) => i === 0 || distancia(q, ll[i - 1]) > 0.01);
    if (poli && ll.length > 3 && distancia(ll[0], ll[ll.length - 1]) <= 0.01) ll.pop();
    layer.setLatLngs(poli ? [ll] : ll);
}

/* Faixa no topo do mapa: o que está ativo e como terminar (null esconde) */
const TEXTO_FERRAMENTA = {
    dist: 'MEDINDO DISTÂNCIA', area: 'MEDINDO ÁREA', terreno: 'DESENHANDO TERRENO', via: 'LARGURA DO VIÁRIO'
};
function mostrarFaixa(html) {
    const f = $('faixa-desenho');
    if (!f) return;
    f.hidden = !html;
    if (html) f.innerHTML = html;
}
function faixaDoDesenho() {
    const f = modoMedida, fim = f === 'via' ? 'clique nos 2 pontos, de muro a muro'
        : `termine com <b>duplo clique</b>, clicando no <b>${POLIGONO[f] ? '1º' : 'último'} ponto</b> ou no <b>botão da ferramenta</b>`;
    mostrarFaixa(`<i class="fa-solid fa-pen-ruler"></i> <b>${TEXTO_FERRAMENTA[f] || 'DESENHANDO'}</b> • ${fim} • <b>Esc</b> cancela`);
}

/* Medida ao vivo durante o desenho: comprimento dos lados já marcados e do trecho até o cursor */
function medidaAoVivo({ shape, workingLayer }) {
    const draw = map.pm.Draw[shape], lados = L.layerGroup().addTo(map), vivo = rotulo(map.getCenter(), '', 'medida-viva');
    const rotularTrechos = () => {
        lados.clearLayers();
        const pts = workingLayer.getLatLngs();
        pts.slice(1).forEach((q, i) => lados.addLayer(rotulo(meio(pts[i], q), fmtM(distancia(pts[i], q)), 'medida-lado medida-desenho', false, anguloLado(pts[i], q))));
    };
    const mover = e => {
        const pts = workingLayer.getLatLngs();
        if (!pts.length) return vivo.remove();
        const a = pts[pts.length - 1], cursor = draw && draw._hintMarker ? draw._hintMarker.getLatLng() : e.latlng;   // com o "imã" (snap), o ponto real
        vivo.setLatLng(meio(a, cursor)).addTo(map);
        vivo.getElement().firstChild.textContent = fmtM(distancia(a, cursor));
    };
    workingLayer.on('pm:vertexadded', rotularTrechos);
    map.on('mousemove', mover);
    map.once('pm:drawend', () => { map.off('mousemove', mover); map.removeLayer(lados); vivo.remove(); });
}

function initMedicao() {
    if (!map || !map.pm) return;                                // Leaflet ou Geoman indisponível (sem internet)
    map.pm.setLang('pt_br');
    medicoes = L.featureGroup().addTo(map);
    initTerrenos();                                             // terrenos.js
    // camada própria acima dos polígonos (overlayPane = 400) e abaixo dos rótulos: o clique no lado sempre chega nele
    map.createPane('ladosTerreno').style.zIndex = 450;
    ladosGrupo = L.layerGroup().addTo(map);
    aplicarRotulos();                                           // o que ficou escolhido no menu RÓTULO

    const Barra = L.Control.extend({
        options: { position: 'topleft' },
        onAdd() {
            const div = L.DomUtil.create('div', 'leaflet-control medir-bar no-print');
            div.innerHTML = GRUPOS_FERRAMENTAS.map(g => `<div class="leaflet-bar medir-grupo ${g.cls}">` +
                (g.titulo ? `<span class="medir-titulo">${g.titulo}</span>` : '') +
                g.itens.map(([f, ic, t]) => `<a href="#" role="button" data-ferramenta="${f}" title="${t}" aria-label="${t}"><i class="fa-solid ${ic}"></i></a>`).join('') +
                '</div>').join('');
            L.DomEvent.disableClickPropagation(div);
            L.DomEvent.on(div, 'click', e => {
                const a = e.target.closest('[data-ferramenta]');
                if (a) { L.DomEvent.preventDefault(e); usarFerramenta(a.dataset.ferramenta); }
            });
            return div;
        }
    });
    new Barra().addTo(map);

    // largura do viário: termina sozinho no 2º ponto
    map.on('pm:drawstart', medidaAoVivo);
    map.on('pm:drawstart', ({ workingLayer }) => {
        workingLayer.on('pm:vertexadded', () => {
            if (modoMedida === 'via' && workingLayer.getLatLngs().length >= 2 && map.pm.Draw.Line._finishShape) map.pm.Draw.Line._finishShape();
        });
    });
    map.on('pm:create', ({ layer }) => { tirarRepetidos(layer); registrarMedida(layer, modoMedida || 'dist'); });
    map.on('pm:drawstart', () => { map.doubleClickZoom.disable(); faixaDoDesenho(); });
    map.on('pm:drawend', () => {
        modoMedida = null; marcarBotoes(); mostrarFaixa(null);
        if (typeof imaNasCamadas === 'function') imaNasCamadas(false);
        setTimeout(() => { if (!terrenoEmEdicao()) map.doubleClickZoom.enable(); }, 300);   // depois do duplo clique que concluiu
    });
    map.on('dblclick', () => { if (!ferramentaAtiva() && terrenoEmEdicao()) terminarEdicoes(); });   // duplo clique conclui a edição
    const faixa = L.DomUtil.create('div', 'faixa-desenho no-print', map.getContainer());
    faixa.id = 'faixa-desenho';
    faixa.hidden = true;
    L.DomEvent.disableClickPropagation(faixa);
    map.on('pm:globaldrawmodetoggled', e => marcarDesenhando(e.enabled));
    document.addEventListener('keydown', e => {
        if (e.key !== 'Escape') return;
        if (map.pm.globalDrawModeEnabled()) map.pm.disableDraw();
        else if (terrenoEmEdicao()) terminarEdicoes();
        if (modoApagar) alternarModoApagar(false);
        if (modoUnir) alternarModoUnir(false);
    });
    // na impressão, sem alças de edição (medições e terreno em edição)
    window.addEventListener('beforeprint', () => { medicoes.eachLayer(l => l.pm.disable()); if (terrenoEmEdicao()) terminarEdicoes(); });
}
