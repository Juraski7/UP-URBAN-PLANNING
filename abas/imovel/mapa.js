/* UP! Urban Planning — aba IMÓVEL: mapa (Leaflet + Omnivore + shpjs) */
'use strict';

/* =========================================================
   MAPA (Leaflet + Omnivore + shpjs)
   ========================================================= */
let map = null, currentLayer = null;
let baseMapa = 'Google Híbrido';          // camada de fundo ativa (vai na legenda do mapa impresso)
let basesMapa = [];                       // [{ nome, legenda, camada }]: o seletor fica no painel CAMADAS (camadas.js)

function initMap() {
    if (typeof L === 'undefined') return;
    // zoom em meios níveis (botões, roda do mouse e enquadramento automático): centraliza melhor o polígono
    // zoom de 11 (cidade inteira) a 22; acima do nível que o fundo tem (Google 20, OSM 19), a imagem é ampliada (maxNativeZoom)
    map = L.map('map-container', { zoomSnap: 0.5, zoomDelta: 0.5, wheelPxPerZoomLevel: 120, minZoom: 11, maxZoom: 22 }).setView([-20.4697, -54.6201], 12);
    // Google: lyrs=y = híbrido (satélite + nomes de ruas), lyrs=s = só satélite
    const hybrid = L.tileLayer('https://{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', {
        maxZoom: 22, maxNativeZoom: 20, subdomains: ['mt0', 'mt1', 'mt2', 'mt3'], attribution: '© Google'
    }).addTo(map);                                                     // padrão ao abrir
    const satellite = L.tileLayer('https://{s}.google.com/vt/lyrs=s&x={x}&y={y}&z={z}', {
        maxZoom: 22, maxNativeZoom: 20, subdomains: ['mt0', 'mt1', 'mt2', 'mt3'], attribution: '© Google Satélite'
    });
    const streets = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 22, maxNativeZoom: 19, attribution: '© OpenStreetMap'
    });
    basesMapa = [{ nome: 'Híbrido (Google)', legenda: 'Google Híbrido', camada: hybrid },
                 { nome: 'Satélite (Google)', legenda: 'Google Satélite', camada: satellite },
                 { nome: 'Ruas (OSM)', legenda: 'OpenStreetMap', camada: streets }];
    L.control.scale({ imperial: false }).addTo(map);
    arrastarComBotaoDoMeio();
    setTimeout(() => map.invalidateSize(), 300);
}

/* Troca a camada de fundo (painel CAMADAS) */
function trocarBase(i) {
    basesMapa.forEach((b, j) => { if (j === i) b.camada.addTo(map); else map.removeLayer(b.camada); });
    baseMapa = basesMapa[i].legenda;
    preencherImpressao();
}

/* Botão do meio (roda) pressionado arrasta só o mapa: sem isso o navegador liga a rolagem automática da página.
   Como no arraste do Leaflet: o deslocamento é aplicado uma vez por quadro de tela (requestAnimationFrame) e o
   "fim do movimento" (que recarrega as imagens e os rótulos) só ao soltar o botão — por isso fica fluido. */
function arrastarComBotaoDoMeio() {
    if (typeof map._rawPanBy !== 'function') return;          // interno do Leaflet 1.9 (lib/leaflet.js): sem ele, o botão do meio não arrasta
    const el = map.getContainer();
    el.addEventListener('mousedown', e => {
        if (e.button !== 1) return;
        e.preventDefault();
        let x = e.clientX, y = e.clientY, dx = 0, dy = 0, quadro = 0;
        const aplicar = () => {
            quadro = 0;
            if (!dx && !dy) return;
            map._rawPanBy([dx, dy]);
            dx = dy = 0;
            map.fire('move');
        };
        const mover = ev => {
            dx += x - ev.clientX; dy += y - ev.clientY; x = ev.clientX; y = ev.clientY;
            if (!quadro) quadro = requestAnimationFrame(aplicar);
        };
        const soltar = () => {
            document.removeEventListener('mousemove', mover);
            document.removeEventListener('mouseup', soltar);
            if (quadro) cancelAnimationFrame(quadro);
            aplicar();
            map.fire('moveend');
            el.classList.remove('arrastando');
        };
        map.stop();
        map.fire('movestart');
        el.classList.add('arrastando');
        document.addEventListener('mousemove', mover);
        document.addEventListener('mouseup', soltar);
    });
}

/* Camada importada: substitui a anterior; cada polígono vira um terreno (terrenos.js). silencioso: ao abrir um projeto */
function showLayer(layer, silencioso = false) {
    if (grupoTerrenos) removerTerrenosDoArquivo();          // os desenhados continuam
    if (currentLayer) map.removeLayer(currentLayer);
    currentLayer = layer.addTo(map);
    const bounds = currentLayer.getBounds();
    if (bounds.isValid()) map.fitBounds(bounds, { padding: PADDING_MAPA });
    if (grupoTerrenos) carregarTerrenosDoArquivo(silencioso);
}

const ESTILO_MAPA = { color: '#EAB308', weight: 3, fillOpacity: 0.2 };
const PADDING_MAPA = [30, 30];                             // folga em px entre o terreno e a borda do mapa

/* Enquadra o lote em análise; senão os terrenos visíveis; senão a camada importada; senão as medições */
function centralizarTerreno() {
    const visiveis = terrenos.filter(t => t.visivel);
    const alvo = (loteUniao && loteUniao.layer) || (visiveis.length && L.featureGroup(visiveis.map(t => t.layer)))
        || currentLayer || (medicoes && medicoes.getLayers().length && medicoes);
    const b = alvo && alvo.getBounds();
    if (!b || !b.isValid()) return aviso('Nada para centralizar: carregue um KML / KMZ / SHP ou desenhe o terreno.');
    map.fitBounds(b, { padding: PADDING_MAPA });
}
let mapaNome = '', mapaVer = 0;

/* Alguns programas em português gravam o KML com vírgula decimal ("-54,6288,-20,5274,0"):
   cada ponto vira 4 a 6 pedaços separados por vírgula -> remonta "lng,lat[,alt]" */
function corrigirVirgulaDecimal(kml) {
    return kml.replace(/(<coordinates>)([\s\S]*?)(<\/coordinates>)/gi, (m, ini, txt, fim) => ini + txt.trim().split(/\s+/).map(pt => {
        const p = pt.split(',');
        if (p.length < 4 || p.length > 6) return pt;
        const alt = p.length === 5 ? ',' + p[4] : p.length === 6 ? ',' + p[4] + '.' + p[5] : '';
        return `${p[0]}.${p[1]},${p[2]}.${p[3]}${alt}`;
    }).join(' ') + fim);
}
function camadaKml(texto) {
    const l = omnivore.kml.parse(corrigirVirgulaDecimal(texto));
    l.setStyle(ESTILO_MAPA);
    return l;
}

async function lerArquivoMapa(file) {
    const nome = file.name.toLowerCase();
    if (nome.endsWith('.kml')) return camadaKml(await file.text());
    if (nome.endsWith('.kmz')) {
        const zip = await JSZip.loadAsync(await file.arrayBuffer());
        const entrada = zip.file(/\.kml$/i)[0];
        if (!entrada) throw new Error('kmz sem kml');
        return camadaKml(await entrada.async('string'));
    }
    if (nome.endsWith('.zip')) return L.geoJSON(await shp(await file.arrayBuffer()), { style: ESTILO_MAPA });
    throw new Error('formato');
}

$('map-file-upload').addEventListener('change', async event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file || !map) return;
    try {
        showLayer(await lerArquivoMapa(file));
        mapaNome = file.name;
        mapaVer++;
        verificarAlteracao();
    } catch (err) {
        alert(err.message === 'formato'
            ? 'Formato não suportado. Envie .kml, .kmz ou Shapefile (.zip).'
            : 'Erro ao ler o arquivo. Verifique se é um KML/KMZ válido ou um Shapefile (.zip com .shp, .dbf e .shx).');
    }
});
