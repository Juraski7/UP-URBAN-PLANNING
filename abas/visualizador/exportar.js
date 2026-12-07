/* UP! Urban Planning — EXPORTAR uma camada do mapa (Visualizador e Imóvel): SHP (ZIP), KML, KMZ ou DXF
   • Qual camada (botão do trilho; o painel CAMADAS não exporta): a da feição aberta no IDENTIFICAR ou, sem ela, a última
     camada ligada. Na janela dá para trocar por qualquer camada que está no mapa.
   • Lote em análise (primeira opção da lista, com o lote marcado): limite + ZEIA no lote + vias da Hierarquização Viária até
     30 m, num arquivo só (partesDoLote).
   • Exportar (na janela: Seleção | Área visível | Camada Inteira | Filtrados): só a feição aberta no IDENTIFICAR, as feições que tocam a tela,
     a camada inteira ou as do FILTRO (filtro.js). Camada
     grande (em ladrilhos: lotes, imóveis, curvas, redes): a inteira baixa todos os ladrilhos (com aviso do tamanho e
     progresso) e depois os solta da memória, menos os que o mapa está mostrando.
   • Listas grandes (milhares de feições): nada de Math.min(...lista) ou push(...lista), que estouram a pilha do navegador.
   • Atributos: os campos da camada, com os nomes originais do shapefile (+ CLASSE, quando a camada tem classes).
   • Formatos (tudo gerado no navegador, sem servidor):
     SHP: ZIP com .shp/.shx/.dbf/.prj/.cpg em WGS84 (EPSG:4326); um shapefile por tipo de geometria quando a camada mistura.
     KML / KMZ: WGS84, com a cor da camada e os atributos em ExtendedData.
     DXF: R12 em SIRGAS 2000 / UTM 21S (metros, como o CAD espera); um layer por classe e os rótulos num layer próprio. */
'use strict';

const LIMITE_LADRILHOS = 80, LOTE_LADRILHOS = 16;           // área visível: até 80 ladrilhos; a camada inteira, de 16 em 16
const FORMATOS_EXPORTACAO = [['shp', 'SHP (ZIP)'], ['kml', 'KML'], ['kmz', 'KMZ'], ['dxf', 'DXF (CAD)']];

/* =========================================================
   FEIÇÕES DA CAMADA
   ========================================================= */
const retanguloDaTela = () => { const b = map.getBounds(); return [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]; };
const tocaRetangulo = (f, [x0, y0, x1, y1]) => { const [a, b, c, d] = f.bbox ??= turf.bbox(f); return a <= x1 && c >= x0 && b <= y1 && d >= y0; };
/* Feição aberta no IDENTIFICAR, se for desta camada */
const feicaoIdentificada = c => { const a = typeof identSig !== 'undefined' && identSig && identSig.achados[identCamada];
    return a && a.c.chave === c.chave ? a.fs[identFeicao] || null : null; };
/* Todos os ladrilhos de uma camada grande, de LOTE_LADRILHOS em LOTE_LADRILHOS (progresso(feitos, total)); polígono repetido
   entre ladrilhos sai uma vez; passa(f): só as que passam (FILTRO, filtro.js). Cada lote de ladrilhos sai da memória logo
   depois de lido (menos os que o mapa está usando): a cidade inteira nunca fica toda carregada, só o que foi guardado */
async function todasAsFeicoes(c, progresso, passa = null) {
    const ids = c.ladrilhos.ids, vistos = new Set(), saida = [], cm = camadasMapa[c.chave];
    for (let i = 0; i < ids.length; i += LOTE_LADRILHOS) {
        const lote = ids.slice(i, i + LOTE_LADRILHOS), partes = await Promise.all(lote.map(id => carregarLadrilho(c, id)));
        partes.forEach(gj => gj.features.forEach(f => {
            const k = f.properties.k;
            if (k != null) { if (vistos.has(k)) return; vistos.add(k); }
            if (!passa || passa(f)) saida.push(f);
        }));
        lote.forEach(id => { if (cm.pedidos[id]) return;
            delete LADRILHOS_DADOS[c.chave][id];
            delete scriptsPedidos[`${pastaCamadas()}ladrilhos/${c.chave}/${id}.js${versaoDe(c)}`]; });
        if (progresso) progresso(Math.min(i + LOTE_LADRILHOS, ids.length), ids.length);
    }
    return saida;
}
/* Feições do FILTRO (filtro.js), se ele é desta camada */
const feicoesFiltradas = c => typeof filtroSig !== 'undefined' && filtroSig && filtroSig.c.chave === c.chave && filtroSig.fs.length ? filtroSig.fs : null;
/* { feicoes, erro }: area = 'tela' | 'tudo' | 'feicao' | 'filtro' */
async function feicoesParaExportar(c, area, progresso) {
    if (area === 'feicao') { const f = feicaoIdentificada(c); return f ? { feicoes: [f] } : { erro: 'Seleção vazia: clique numa feição desta camada no mapa (Identificar).' }; }
    if (area === 'filtro') { const fs = feicoesFiltradas(c); return fs ? { feicoes: fs } : { erro: 'Nenhum filtro nesta camada: use o FILTRO do trilho do mapa.' }; }
    if (area === 'tudo') {
        const fs = c.ladrilhos ? await todasAsFeicoes(c, progresso) : await feicoesDaCamada(c);
        return { feicoes: fs.filter(f => f && f.geometry) };
    }
    const ret = retanguloDaTela();
    if (c.ladrilhos && ladrilhosEm(c, ret).length > LIMITE_LADRILHOS) return { erro: 'Área visível grande demais para esta camada: aproxime o mapa ou escolha "Camada Inteira".' };
    return { feicoes: (await feicoesDaCamada(c, ret)).filter(f => f && f.geometry && tocaRetangulo(f, ret)) };
}
/* Caixa [x0, y0, x1, y1] de uma lista de pontos, por laço (sem estourar a pilha com listas grandes) */
function caixaDosPontos(pts) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of pts) { if (p[0] < x0) x0 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[0] > x1) x1 = p[0]; if (p[1] > y1) y1 = p[1]; }
    return pts.length ? [x0, y0, x1, y1] : [0, 0, 0, 0];
}

/* Tabela de atributos: [{ nome, valor(f) }] com os campos da camada e a classe */
function atributosDaCamada(c) {
    const cols = c.campos.map((nome, i) => ({ nome, rotulo: (c.rotulosCampos || c.campos)[i], valor: f => String((f.properties.a || [])[i] ?? '') }));
    if (c.regras.length > 1) cols.push({ nome: 'CLASSE', rotulo: 'Classe', valor: f => c.regras[f.properties.s || 0].titulo });
    return cols;
}

/* =========================================================
   SHP (ZIP): .shp, .shx, .dbf, .prj, .cpg
   ========================================================= */
const TIPO_SHP = { Point: 1, MultiPoint: 8, LineString: 3, MultiLineString: 3, Polygon: 5, MultiPolygon: 5 };
const NOME_TIPO_SHP = { 1: 'PONTOS', 8: 'PONTOS', 3: 'LINHAS', 5: 'POLIGONOS' };
const PRJ_WGS84 = 'GEOGCS["GCS_WGS_1984",DATUM["D_WGS_1984",SPHEROID["WGS_1984",6378137.0,298.257223563]],PRIMEM["Greenwich",0.0],UNIT["Degree",0.0174532925199433]]';
const areaAssinada = anel => anel.reduce((s, p, i) => { const q = anel[(i + 1) % anel.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const fechado = anel => { const a = anel[0], b = anel[anel.length - 1]; return a[0] === b[0] && a[1] === b[1] ? anel : [...anel, a]; };
/* Partes (listas de pontos) da geometria no padrão do shapefile: anel externo no sentido horário, furos no anti-horário */
function partesShp(g) {
    if (g.type === 'Point') return [[g.coordinates]];
    if (g.type === 'MultiPoint') return [g.coordinates];
    if (g.type === 'LineString') return [g.coordinates];
    if (g.type === 'MultiLineString') return g.coordinates;
    const polis = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    return polis.flatMap(aneis => aneis.map((anel, k) => {
        const a = fechado(anel), horario = areaAssinada(a) < 0;
        return (k === 0) === horario ? a : [...a].reverse();
    }));
}
function escreverShp(tipo, geoms) {
    const pre = geoms.map(g => { const partes = partesShp(g), pts = partes.flat(); return { partes, pts, caixa: caixaDosPontos(pts) }; });
    const conteudo = pre.map(({ partes, pts }) => tipo === 1 ? 20 : tipo === 8 ? 40 + 16 * pts.length : 44 + 4 * partes.length + 16 * pts.length);
    const total = 100 + conteudo.reduce((s, n) => s + 8 + n, 0);
    const shp = new DataView(new ArrayBuffer(total)), shx = new DataView(new ArrayBuffer(100 + 8 * geoms.length));
    const caixa = pre.length ? pre.map(x => x.caixa).reduce((a, b) =>
        [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]) : [0, 0, 0, 0];
    [[shp, total], [shx, 100 + 8 * geoms.length]].forEach(([v, bytes]) => {
        v.setInt32(0, 9994); v.setInt32(24, bytes / 2); v.setInt32(28, 1000, true); v.setInt32(32, tipo, true);
        caixa.forEach((n, i) => v.setFloat64(36 + 8 * i, n, true));
    });
    let o = 100;
    pre.forEach(({ partes, pts, caixa: cx }, r) => {
        shx.setInt32(100 + 8 * r, o / 2); shx.setInt32(104 + 8 * r, conteudo[r] / 2);
        shp.setInt32(o, r + 1); shp.setInt32(o + 4, conteudo[r] / 2); o += 8;
        shp.setInt32(o, tipo, true); o += 4;
        if (tipo === 1) { shp.setFloat64(o, pts[0][0], true); shp.setFloat64(o + 8, pts[0][1], true); o += 16; return; }
        cx.forEach(n => { shp.setFloat64(o, n, true); o += 8; });
        if (tipo !== 8) { shp.setInt32(o, partes.length, true); o += 4; }
        shp.setInt32(o, pts.length, true); o += 4;
        if (tipo !== 8) { let k = 0; partes.forEach(p => { shp.setInt32(o, k, true); o += 4; k += p.length; }); }
        pts.forEach(p => { shp.setFloat64(o, p[0], true); shp.setFloat64(o + 8, p[1], true); o += 16; });
    });
    return { shp: shp.buffer, shx: shx.buffer };
}
/* Nomes de campo do DBF: até 10 caracteres ASCII, sem repetir */
function nomesDbf(nomes) {
    const usados = new Set();
    return nomes.map(n => {
        let base = semAcento(n).toUpperCase().replace(/[^A-Z0-9_]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 10) || 'CAMPO', nome = base;
        for (let k = 1; usados.has(nome); k++) nome = base.slice(0, 10 - String(k).length) + k;
        usados.add(nome);
        return nome;
    });
}
/* Texto em UTF-8 cortado em no máximo n bytes, sem partir um caractere */
const UTF8_ENC = new TextEncoder();
function bytesAte(texto, n) {
    const b = UTF8_ENC.encode(texto);
    if (b.length <= n) return b;
    let k = n;
    while (k > 0 && (b[k] & 0xC0) === 0x80) k--;
    return b.slice(0, k);
}
function escreverDbf(cols, feicoes) {
    const nomes = nomesDbf(cols.map(c => c.nome));
    const valores = feicoes.map(f => cols.map(c => bytesAte(c.valor(f), 254)));
    const larg = cols.map((_, i) => valores.reduce((m, v) => Math.max(m, v[i].length), 1));
    const cab = 32 + 32 * cols.length + 1, reg = 1 + larg.reduce((s, n) => s + n, 0);
    const buf = new Uint8Array(cab + reg * feicoes.length + 1), v = new DataView(buf.buffer), d = new Date();
    buf[0] = 3; buf[1] = d.getFullYear() - 1900; buf[2] = d.getMonth() + 1; buf[3] = d.getDate();
    v.setUint32(4, feicoes.length, true); v.setUint16(8, cab, true); v.setUint16(10, reg, true);
    nomes.forEach((nome, i) => {
        const o = 32 + 32 * i;
        for (let k = 0; k < nome.length; k++) buf[o + k] = nome.charCodeAt(k);
        buf[o + 11] = 67;                                      // 'C': texto
        buf[o + 16] = larg[i];
    });
    buf[cab - 1] = 0x0D;
    valores.forEach((linha, r) => {
        let o = cab + r * reg;
        buf[o++] = 0x20;
        linha.forEach((b, i) => { buf.fill(0x20, o, o + larg[i]); buf.set(b, o); o += larg[i]; });
    });
    buf[buf.length - 1] = 0x1A;
    return buf.buffer;
}
/* Põe no ZIP o shapefile da camada (um por tipo de geometria, quando ela mistura): base.shp, .shx, .dbf, .prj, .cpg */
function adicionarShp(zip, c, feicoes, base) {
    const cols = atributosDaCamada(c), grupos = new Map();
    feicoes.forEach(f => { const t = TIPO_SHP[f.geometry.type]; if (t) (grupos.get(t) || grupos.set(t, []).get(t)).push(f); });
    // pontos simples e múltiplos no mesmo arquivo: todos como multiponto
    if (grupos.has(1) && grupos.has(8)) { grupos.set(8, grupos.get(8).concat(grupos.get(1))); grupos.delete(1); }
    grupos.forEach((fs, tipo) => {
        const nome = grupos.size > 1 ? `${base}_${NOME_TIPO_SHP[tipo]}` : base, { shp, shx } = escreverShp(tipo, fs.map(f => f.geometry));
        zip.file(nome + '.shp', shp); zip.file(nome + '.shx', shx); zip.file(nome + '.dbf', escreverDbf(cols, fs));
        zip.file(nome + '.prj', PRJ_WGS84); zip.file(nome + '.cpg', 'UTF-8');
    });
}
async function arquivoShp(c, feicoes, base) {
    const zip = new JSZip();
    adicionarShp(zip, c, feicoes, base);
    return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}

/* =========================================================
   KML / KMZ (WGS84)
   ========================================================= */
const coordKml = pts => pts.map(p => `${p[0]},${p[1]},0`).join(' ');
function geometriaKml(g) {
    const pol = aneis => `<Polygon>${aneis.map((a, k) => `<${k ? 'innerBoundaryIs' : 'outerBoundaryIs'}><LinearRing><coordinates>${coordKml(fechado(a))}</coordinates></LinearRing></${k ? 'innerBoundaryIs' : 'outerBoundaryIs'}>`).join('')}</Polygon>`;
    const lin = pts => `<LineString><tessellate>1</tessellate><coordinates>${coordKml(pts)}</coordinates></LineString>`;
    const pt = p => `<Point><coordinates>${coordKml([p])}</coordinates></Point>`;
    const multi = partes => `<MultiGeometry>${partes.join('')}</MultiGeometry>`;
    switch (g.type) {
        case 'Point': return pt(g.coordinates);
        case 'MultiPoint': return multi(g.coordinates.map(pt));
        case 'LineString': return lin(g.coordinates);
        case 'MultiLineString': return multi(g.coordinates.map(lin));
        case 'Polygon': return pol(g.coordinates);
        case 'MultiPolygon': return multi(g.coordinates.map(pol));
        default: return '';
    }
}
// corKml: abas/imovel/desenho.js (carregado depois deste arquivo, mas antes de qualquer exportação)
/* Pasta de uma camada no KML: um estilo por classe (a cor dela; prefixo distingue as camadas do mesmo arquivo) e uma marca por
   feição, com os atributos em ExtendedData. Devolve { estilos, pasta } */
function pastaKml(c, feicoes, prefixo = 'camada') {
    const cols = atributosDaCamada(c), classes = c.regras.length > 1, idDe = f => classes ? `${prefixo}_${f.properties.s || 0}` : prefixo;
    const corDe = r => { const k = r ? corDaRegra(r) : ''; return /^#[0-9a-f]{6}$/i.test(k) ? k : '#2563EB'; };
    const estilos = [...new Set(feicoes.map(idDe))].map(id => {
        const cor = corDe(c.regras[classes ? +id.slice(prefixo.length + 1) : 0]);
        return `<Style id="${id}"><LineStyle><color>${corKml(cor, 'ff')}</color><width>2</width></LineStyle><PolyStyle><color>${corKml(cor, '55')}</color></PolyStyle></Style>`;
    }).join('\n');
    const marcas = feicoes.map(f => `<Placemark><name>${escHtml(tituloFeicao(c, f) || c.rotulo)}</name><styleUrl>#${idDe(f)}</styleUrl>`
        + `<ExtendedData>${cols.map(col => `<Data name="${escHtml(col.nome)}"><displayName>${escHtml(col.rotulo)}</displayName><value>${escHtml(col.valor(f))}</value></Data>`).join('')}</ExtendedData>`
        + geometriaKml(f.geometry) + '</Placemark>');
    return { estilos, pasta: `<Folder><name>${escHtml(c.rotulo)} (${feicoes.length})</name>${marcas.join('\n')}</Folder>` };
}
function documentoKml(nome, pastas) {
    return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${escHtml(nome)}</name>
${pastas.map(p => p.estilos).join('\n')}
${pastas.map(p => p.pasta).join('\n')}</Document></kml>`;
}
function textoKml(c, feicoes) { return documentoKml(c.rotulo, [pastaKml(c, feicoes)]); }

/* =========================================================
   DXF R12 (SIRGAS 2000 / UTM 21S, metros)
   ========================================================= */
// cores do CAD (ACI 1 a 9): a mais próxima da cor da classe
const ACI = [[1, 255, 0, 0], [2, 255, 255, 0], [3, 0, 255, 0], [4, 0, 255, 255], [5, 0, 0, 255], [6, 255, 0, 255], [7, 0, 0, 0], [8, 128, 128, 128], [9, 192, 192, 192]];
function aciDe(hex) {
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex || ''));
    if (!m) return 7;
    const [r, g, b] = m.slice(1).map(x => parseInt(x, 16));
    return ACI.reduce((melhor, a) => { const d = (a[1] - r) ** 2 + (a[2] - g) ** 2 + (a[3] - b) ** 2; return d < melhor.d ? { d, n: a[0] } : melhor; }, { d: Infinity, n: 7 }).n;
}
const nomeLayerDxf = s => semAcento(s).toUpperCase().replace(/[^A-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 31) || 'CAMADA';
function textoDxf(c, feicoes) { return textoDxfPartes([{ c, feicoes }]); }
/* Várias camadas no mesmo DXF (ex.: Lote em análise: limite, ZEIA e vias): [{ c, feicoes }], um layer por camada e classe */
function textoDxfPartes(partes) {
    const utm = ([lng, lat]) => { const u = UTM.para(lat, lng, FUSO_SIG); return [u.e, u.n]; };
    const n3 = v => v.toFixed(3), linhas = [], ent = [], usados = new Map();
    // layer da classe: CAMADA_CLASSE em até 31 caracteres, encurtando a camada (e não a classe: as classes não se misturam)
    const comClasse = (chave, classe) => { const cl = nomeLayerDxf(classe); return (nomeLayerDxf(chave).slice(0, Math.max(6, 30 - cl.length)).replace(/_+$/, '') + '_' + cl).slice(0, 31); };
    const layerDe = (c, f) => {
        const nome = c.regras.length > 1 ? comClasse(c.chave, c.regras[f.properties.s || 0].titulo) : nomeLayerDxf(c.chave);
        if (!usados.has(nome)) usados.set(nome, aciDe(corDaRegra(c.regras[c.regras.length > 1 ? f.properties.s || 0 : 0])));
        return nome;
    };
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const pt = p => { const [x, y] = utm(p); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); return [x, y]; };
    const polilinha = (layer, pts, fechada) => {
        const ps = fechada && pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1] ? pts.slice(0, -1) : pts;
        ent.push('0', 'POLYLINE', '8', layer, '66', '1', '70', fechada ? '1' : '0', '10', '0.0', '20', '0.0', '30', '0.0');
        ps.forEach(p => { const [x, y] = pt(p); ent.push('0', 'VERTEX', '8', layer, '10', n3(x), '20', n3(y), '30', '0.0'); });
        ent.push('0', 'SEQEND', '8', layer);
    };
    const ponto = (layer, p) => { const [x, y] = pt(p); ent.push('0', 'POINT', '8', layer, '10', n3(x), '20', n3(y), '30', '0.0'); };
    partes.forEach(({ c, feicoes }) => {
        const rotulos = nomeLayerDxf(c.chave + '_ROTULOS');
        feicoes.forEach(f => {
            const g = f.geometry, layer = layerDe(c, f);
            if (g.type === 'Point') ponto(layer, g.coordinates);
            else if (g.type === 'MultiPoint') g.coordinates.forEach(p => ponto(layer, p));
            else if (g.type === 'LineString') polilinha(layer, g.coordinates, false);
            else if (g.type === 'MultiLineString') g.coordinates.forEach(l => polilinha(layer, l, false));
            else if (g.type === 'Polygon') g.coordinates.forEach(a => polilinha(layer, a, true));
            else if (g.type === 'MultiPolygon') g.coordinates.forEach(pol => pol.forEach(a => polilinha(layer, a, true)));
            const titulo = tituloFeicao(c, f);                  // rótulo (ex.: QD 12 LT 05) no meio da feição
            if (titulo) {
                const [lng, lat] = turf.centroid(f).geometry.coordinates, [x, y] = utm([lng, lat]);
                ent.push('0', 'TEXT', '8', rotulos, '10', n3(x), '20', n3(y), '30', '0.0', '40', '1.5', '1', String(titulo).replace(/[\r\n]+/g, ' '), '72', '1', '11', n3(x), '21', n3(y), '31', '0.0');
            }
        });
        usados.set(rotulos, 7);
    });
    if (!Number.isFinite(x0)) { x0 = y0 = x1 = y1 = 0; }
    linhas.push('0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$DWGCODEPAGE', '3', 'ANSI_1252',
        '9', '$EXTMIN', '10', n3(x0), '20', n3(y0), '30', '0.0', '9', '$EXTMAX', '10', n3(x1), '20', n3(y1), '30', '0.0', '0', 'ENDSEC',
        '0', 'SECTION', '2', 'TABLES',
        '0', 'TABLE', '2', 'LTYPE', '70', '1', '0', 'LTYPE', '2', 'CONTINUOUS', '70', '0', '3', 'Solid line', '72', '65', '73', '0', '40', '0.0', '0', 'ENDTAB',
        '0', 'TABLE', '2', 'LAYER', '70', String(usados.size));
    usados.forEach((cor, nome) => linhas.push('0', 'LAYER', '2', nome, '70', '0', '62', String(cor), '6', 'CONTINUOUS'));
    linhas.push('0', 'ENDTAB', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES');
    return linhas.concat(ent, ['0', 'ENDSEC', '0', 'EOF']).join('\r\n') + '\r\n';
}
/* DXF R12 é texto ANSI (Windows-1252): caractere fora dele vira '?' */
function bytesAnsi(texto) {
    const extra = { '€': 0x80, '‚': 0x82, 'ƒ': 0x83, '„': 0x84, '…': 0x85, '†': 0x86, '‡': 0x87, 'ˆ': 0x88, '‰': 0x89, 'Š': 0x8A, '‹': 0x8B, 'Œ': 0x8C, 'Ž': 0x8E,
        '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '˜': 0x98, '™': 0x99, 'š': 0x9A, '›': 0x9B, 'œ': 0x9C, 'ž': 0x9E, 'Ÿ': 0x9F };
    const b = new Uint8Array(texto.length);
    for (let i = 0; i < texto.length; i++) { const ch = texto[i], c = texto.charCodeAt(i); b[i] = c < 0x80 || (c >= 0xA0 && c < 0x100) ? c : extra[ch] || 0x3F; }
    return b;
}

/* =========================================================
   LOTE EM ANÁLISE (opção no topo da lista de camadas): num arquivo só, o limite do lote, os recortes de ZEIA dentro dele
   (camadas.js, zeiaRecortes) e os trechos da Hierarquização Viária até DISTANCIA_LINHA do lote (a regra da Análise geral),
   cortados numa caixa de MARGEM_VIAS_GRAUS em volta do lote (a via inteira teria quilômetros). Cada parte é uma camada:
   no SHP, um shapefile; no KML, uma pasta; no DXF, os layers dela
   ========================================================= */
const EXPORTAR_LOTE = '__lote', CAMADA_VIAS = 'LOUOS_HIERARQUIZACAO_VIARIA', MARGEM_VIAS_GRAUS = 0.0006;   // ~65 m
// função, e não constante: DISTANCIA_LINHA é do Imóvel (camadas.js), que carrega depois deste arquivo
const partesLote = () => [['limite', 'Limite do lote'], ['zeia', 'ZEIA no lote'], ['vias', `Hierarquização viária (até ${DISTANCIA_LINHA} m do lote)`]];
// linha cortada pela caixa: sem os pedaços vazios (o corte pode devolver MultiLineString com partes de um ponto só)
function linhaLimpa(g) {
    const partes = (g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : []).filter(l => l.length > 1);
    return !partes.length ? null : partes.length === 1 ? { type: 'LineString', coordinates: partes[0] } : { type: 'MultiLineString', coordinates: partes };
}
async function partesDoLote(inclui) {
    const t = typeof terrenoGeoJSON === 'function' ? terrenoGeoJSON() : null;
    if (!t || t.geometry.type === 'MultiPoint' || typeof loteUniao === 'undefined' || !loteUniao) return { erro: 'Marque o lote em análise (estrela na tabela TERRENOS) para exportar.' };
    const partes = [];
    if (inclui.limite) partes.push({ c: { chave: 'LOTE_EM_ANALISE', rotulo: 'Lote em análise', campos: ['NOME', 'AREA_M2', 'PERIM_M'], rotulosCampos: ['Terreno(s)', 'Área (m²)', 'Perímetro (m)'],
        camposTitulo: [0], regras: [{ titulo: 'Lote em análise', simbolos: [{ preench: '#DC2626' }] }] },
        feicoes: [{ type: 'Feature', properties: { a: [emAnalise().map(x => x.nome).join(' + ') || 'LOTE', fmt(loteUniao.area, 2), fmt(loteUniao.perimetro, 2)], s: 0 }, geometry: t.geometry }] });
    if (inclui.zeia && zeiaRecortes.length && camadasMapa[CAMADA_ZEIA]) {
        const cz = camadasMapa[CAMADA_ZEIA].c;
        partes.push({ c: { ...cz, chave: 'ZEIA_NO_LOTE', rotulo: 'ZEIA no lote em análise', campos: [...cz.campos, 'AREA_M2'], rotulosCampos: [...(cz.rotulosCampos || cz.campos), 'Área no lote (m²)'] },
            feicoes: zeiaRecortes.map(z => ({ type: 'Feature', properties: { a: [...((z.orig.properties || {}).a || []), fmt(z.area, 2)], s: (z.orig.properties || {}).s || 0 }, geometry: z.geo.geometry })) });
    }
    if (inclui.vias && camadasMapa[CAMADA_VIAS]) {
        const cv = camadasMapa[CAMADA_VIAS].c, [x0, y0, x1, y1] = turf.bbox(t), borda = turf.flatten(turf.polygonToLine(t)).features;
        const caixa = [x0 - MARGEM_VIAS_GRAUS, y0 - MARGEM_VIAS_GRAUS, x1 + MARGEM_VIAS_GRAUS, y1 + MARGEM_VIAS_GRAUS];
        const perto = (await feicoesDaCamada(cv, [x0 - FOLGA_GRAUS, y0 - FOLGA_GRAUS, x1 + FOLGA_GRAUS, y1 + FOLGA_GRAUS]))
            .filter(f => f && f.geometry && distanciaLinha(t, f, borda) <= DISTANCIA_LINHA);
        const fs = perto.map(f => ({ type: 'Feature', properties: f.properties, geometry: linhaLimpa(turf.bboxClip(f, caixa).geometry) })).filter(f => f.geometry);
        if (fs.length) partes.push({ c: { ...cv, rotulo: `${cv.rotulo} (até ${DISTANCIA_LINHA} m do lote)` }, feicoes: fs });
    }
    return { partes };
}
async function exportarLote(formato, inclui) {
    const { partes, erro } = await partesDoLote(inclui || {});
    if (erro) return { erro };
    if (!partes.length) return { erro: 'Nada para exportar: marque o limite, a ZEIA ou as vias (o lote não tem ZEIA nem via perto?).' };
    const base = 'LOTE_EM_ANALISE', n = partes.reduce((s, p) => s + p.feicoes.length, 0), kml = () => documentoKml('Lote em análise - UP! Urban Planning', partes.map((p, k) => pastaKml(p.c, p.feicoes, 'parte' + k)));
    let blob;
    if (formato === 'shp') { const zip = new JSZip(); partes.forEach(p => adicionarShp(zip, p.c, p.feicoes, nomeLayerDxf(p.c.chave))); blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' }); }
    else if (formato === 'kml') blob = new Blob([kml()], { type: 'application/vnd.google-earth.kml+xml' });
    else if (formato === 'kmz') { const z = new JSZip(); z.file('doc.kml', kml()); blob = await z.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.google-earth.kmz' }); }
    else if (formato === 'dxf') blob = new Blob([bytesAnsi(textoDxfPartes(partes))], { type: 'application/dxf' });
    else return { erro: 'Formato desconhecido.' };
    return { blob, nome: base + '.' + (formato === 'shp' ? 'zip' : formato), n, partes: partes.map(p => `${p.c.rotulo}: ${p.feicoes.length}`) };
}

/* =========================================================
   GERAR O ARQUIVO (devolve { blob, nome, n } ou { erro }); inclui: as partes do Lote em análise ({ limite, zeia, vias })
   ========================================================= */
async function exportarCamada(chave, formato, area, progresso, inclui) {
    if (!window.turf || ((formato === 'shp' || formato === 'kmz') && !window.JSZip)) return { erro: 'Bibliotecas do mapa não carregadas (pasta lib/).' };
    if (chave === EXPORTAR_LOTE) return exportarLote(formato, inclui);
    const cm = camadasMapa[chave];
    if (!cm) return { erro: 'Camada não encontrada.' };
    const c = cm.c, { feicoes, erro } = await feicoesParaExportar(c, area, progresso);
    if (erro) return { erro };
    if (!feicoes.length) return { erro: area === 'tela' ? 'Nenhuma feição desta camada na área visível do mapa.' : 'A camada não tem feições.' };
    const base = nomeLayerDxf(c.chave) + (area === 'tela' ? '_AREA_VISIVEL' : area === 'filtro' ? '_FILTRO' : area === 'feicao' ? '_' + nomeLayerDxf(tituloFeicao(c, feicoes[0]) || 'FEICAO') : '');
    let blob;
    if (formato === 'shp') blob = await arquivoShp(c, feicoes, base);
    else if (formato === 'kml') blob = new Blob([textoKml(c, feicoes)], { type: 'application/vnd.google-earth.kml+xml' });
    else if (formato === 'kmz') { const z = new JSZip(); z.file('doc.kml', textoKml(c, feicoes)); blob = await z.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.google-earth.kmz' }); }
    else if (formato === 'dxf') blob = new Blob([bytesAnsi(textoDxf(c, feicoes))], { type: 'application/dxf' });
    else return { erro: 'Formato desconhecido.' };
    return { blob, nome: base + '.' + (formato === 'shp' ? 'zip' : formato), n: feicoes.length };
}

/* =========================================================
   JANELA EXPORTAR CAMADA
   ========================================================= */
let dlgExportar = null, ultimaCamadaLigada = null;
/* Camada sugerida: a pedida, a do IDENTIFICAR, a última ligada ou a primeira no mapa */
function camadaSugerida(pedida) {
    const ligadas = camadasLigadas().map(c => c.chave);
    const ident = typeof identSig !== 'undefined' && identSig && identSig.achados[identCamada] ? identSig.achados[identCamada].c.chave : null;
    return [pedida, ident, ultimaCamadaLigada].find(ch => ch && camadasMapa[ch]) || ligadas[ligadas.length - 1] || null;
}
function criarDialogoExportar() {
    dlgExportar = document.createElement('dialog');
    dlgExportar.className = 'dlg-exportar no-print';
    dlgExportar.innerHTML = `
        <div class="exp-cab"><b><i class="fa-solid fa-file-export"></i> EXPORTAR CAMADA</b>
            <button type="button" data-exp="fechar" title="Fechar (Esc)" aria-label="Fechar"><i class="fa-solid fa-xmark"></i></button></div>
        <label class="exp-campo"><span>Camada</span><select id="exp-camada"></select></label>
        <fieldset class="exp-campo exp-linha" id="exp-area-campos"><legend>Exportar</legend>
            <label><input type="radio" name="exp-area" value="feicao"> Seleção</label>
            <label><input type="radio" name="exp-area" value="tela" checked> Área visível</label>
            <label><input type="radio" name="exp-area" value="tudo"> Camada Inteira</label>
            <label><input type="radio" name="exp-area" value="filtro"> Filtrados</label></fieldset>
        <fieldset class="exp-campo" id="exp-lote-campos" hidden><legend>Incluir</legend>
            ${partesLote().map(([v, t]) => `<label><input type="checkbox" name="exp-lote" value="${v}" checked> <span data-exp-parte="${v}">${t}</span></label>`).join('')}</fieldset>
        <fieldset class="exp-campo"><legend>Formato</legend>
            ${FORMATOS_EXPORTACAO.map(([v, t], i) => `<label><input type="radio" name="exp-formato" value="${v}"${i ? '' : ' checked'}> ${t}</label>`).join('')}</fieldset>
        <p class="exp-nota" id="exp-nota"></p>
        <div class="exp-botoes"><button type="button" data-exp="fechar" class="cu-btn">Cancelar</button>
            <button type="button" data-exp="exportar" class="cu-btn cu-btn-verde"><i class="fa-solid fa-file-export"></i> Exportar</button></div>`;
    document.body.appendChild(dlgExportar);
    dlgExportar.addEventListener('change', notaExportar);
    dlgExportar.addEventListener('click', async e => {
        const b = e.target.closest('[data-exp]');
        if (e.target === dlgExportar || (b && b.dataset.exp === 'fechar')) return dlgExportar.close();
        if (!b || b.dataset.exp !== 'exportar') return;
        const chave = $('exp-camada').value, formato = dlgExportar.querySelector('[name=exp-formato]:checked').value, area = dlgExportar.querySelector('[name=exp-area]:checked').value;
        const c = chave === EXPORTAR_LOTE ? null : camadasMapa[chave].c;
        if (c && area === 'tudo' && c.ladrilhos && !confirm(`${c.rotulo} é uma camada grande (${c.ladrilhos.ids.length} ladrilhos): exportar a cidade inteira pode levar alguns minutos e gerar um arquivo grande. Continuar?`)) return;
        const inclui = Object.fromEntries([...dlgExportar.querySelectorAll('[name=exp-lote]')].map(x => [x.value, x.checked && !x.disabled]));
        b.disabled = true; b.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Gerando...';
        const progresso = (feitos, total) => { $('exp-nota').classList.remove('erro'); $('exp-nota').textContent = `Baixando a camada: ${feitos} de ${total} ladrilhos...`; };
        try {
            const r = await exportarCamada(chave, formato, area, progresso, inclui);
            if (r.erro) { $('exp-nota').textContent = r.erro; $('exp-nota').classList.add('erro'); return; }
            baixarArquivo(r.blob, r.nome);
            aviso(r.partes ? `Lote em análise exportado: ${r.nome} (${r.partes.join(' • ')})` : `Camada exportada: ${r.nome} (${r.n} feiç${r.n === 1 ? 'ão' : 'ões'})`, 5000);
            dlgExportar.close();
        } catch (err) {
            console.error(err);
            $('exp-nota').textContent = 'Não foi possível exportar: ' + (err && err.message || err); $('exp-nota').classList.add('erro');
        } finally { b.disabled = false; b.innerHTML = '<i class="fa-solid fa-file-export"></i> Exportar'; }
    });
}
/* Explica o que vai sair: sistema de coordenadas e limites da camada grande */
function notaExportar() {
    const cm = camadasMapa[$('exp-camada').value], c = cm && cm.c, nota = $('exp-nota'), lote = $('exp-camada').value === EXPORTAR_LOTE;
    nota.classList.remove('erro');
    $('exp-area-campos').hidden = lote; $('exp-lote-campos').hidden = !lote;
    if (lote) {                                                         // Lote em análise: as partes no lugar de "Exportar"
        const zeia = dlgExportar.querySelector('[name=exp-lote][value=zeia]'), nZ = new Set(zeiaRecortes.map(z => z.r)).size;
        zeia.disabled = !zeiaRecortes.length;
        dlgExportar.querySelector('[data-exp-parte=zeia]').textContent = zeiaRecortes.length ? `ZEIA no lote (${[...new Set(zeiaRecortes.map(z => z.r))].join(', ')})` : 'ZEIA no lote (o lote não tem ZEIA)';
        const formato = dlgExportar.querySelector('[name=exp-formato]:checked').value;
        nota.textContent = `Um arquivo só com cada parte separada (${formato === 'shp' ? 'um shapefile por parte' : formato === 'dxf' ? `um layer por parte e classe, em SIRGAS 2000 / UTM ${FUSO_SIG}S` : 'uma pasta por parte'})`
            + `${nZ ? '; a ZEIA recortada no limite do lote' : ''}; as vias até ${DISTANCIA_LINHA} m do lote, cortadas em volta dele, com a classificação.`;
        return;
    }
    const feicao = dlgExportar.querySelector('[name=exp-area][value=feicao]'), f = c && feicaoIdentificada(c);
    feicao.disabled = !f;
    feicao.parentElement.title = f ? `${tituloFeicao(c, f)} (aberta no Identificar)` : 'Seleção: clique numa feição desta camada no mapa (Identificar) para exportar só ela';
    const filtro = dlgExportar.querySelector('[name=exp-area][value=filtro]'), fs = c && feicoesFiltradas(c);
    filtro.disabled = !fs;
    filtro.parentElement.title = fs ? `${fs.length} feições do filtro (${filtroSig.texto})` : 'Filtrados: use o FILTRO do trilho do mapa nesta camada';
    if ((feicao.disabled && feicao.checked) || (filtro.disabled && filtro.checked)) dlgExportar.querySelector('[name=exp-area][value=tela]').checked = true;
    const formato = dlgExportar.querySelector('[name=exp-formato]:checked').value, area = dlgExportar.querySelector('[name=exp-area]:checked').value;
    nota.textContent = [c && c.ladrilhos && area === 'tudo' ? `Camada grande: baixa os ${c.ladrilhos.ids.length} ladrilhos da cidade (pode levar alguns minutos).` : '',
        formato === 'dxf' ? `DXF em SIRGAS 2000 / UTM ${FUSO_SIG}S (metros), um layer por classe e os rótulos num layer próprio.`
            : formato === 'shp' ? 'ZIP com o shapefile (.shp, .shx, .dbf, .prj) em WGS84; os campos com os nomes do cadastro.'
            : 'WGS84, com os campos da camada em cada feição.'].filter(Boolean).join(' ');
}
/* area: a opção que já vem marcada (ex.: 'filtro', pelo botão do FILTRO) */
function abrirExportar(pedida, area) {
    const temLote = typeof loteUniao !== 'undefined' && !!loteUniao;
    const chave = pedida === EXPORTAR_LOTE && temLote ? EXPORTAR_LOTE : camadaSugerida(pedida) || (temLote ? EXPORTAR_LOTE : null);
    if (!chave) return aviso('Ligue uma camada no painel CAMADAS (ou marque o lote em análise) para exportar.');
    if (!dlgExportar) criarDialogoExportar();
    const ligadas = camadasLigadas();
    if (chave !== EXPORTAR_LOTE && !ligadas.some(c => c.chave === chave)) ligadas.push(camadasMapa[chave].c);
    $('exp-camada').innerHTML = (temLote ? `<option value="${EXPORTAR_LOTE}"${chave === EXPORTAR_LOTE ? ' selected' : ''}>★ Lote em análise (limite, ZEIA e vias)</option>` : '')
        + ligadas.map(c => `<option value="${escHtml(c.chave)}"${c.chave === chave ? ' selected' : ''}>${escHtml(c.rotulo)}</option>`).join('');
    notaExportar();
    const opcao = area && dlgExportar.querySelector(`[name=exp-area][value=${area}]`);
    if (opcao && !opcao.disabled) { opcao.checked = true; notaExportar(); }
    dlgExportar.showModal();
}
$('sig-b-exportar').onclick = () => abrirExportar();
