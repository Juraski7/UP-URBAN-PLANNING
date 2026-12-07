/* UP! Urban Planning — aba IMÓVEL: TERRENOS do mapa e LOTE EM ANÁLISE
   • Terrenos: cada polígono da camada importada (KML/KMZ/SHP), os desenhados (ferramenta TERRENO) e os da descrição
     (desenho.js). Todos aparecem na tabela TERRENOS, abaixo do mapa: olho, estrela, nome (editável), origem, área,
     perímetro e ações (editar vértices, mostrar no mapa, apagar). No mapa: lote em análise com limite vermelho e testada
     laranja; os só visualizados com limite preto tracejado (mesma espessura).
   • Olho: mostra/oculta o terreno no mapa (e no relatório). Oculto não entra na análise.
   • Estrela: entra/sai do LOTE EM ANÁLISE. Pode ser um terreno ou uma composição de vários: o lote é a UNIÃO deles
     (Turf.js) — terrenos vizinhos viram um polígono só (remembramento: a divisa entre eles some); separados viram partes.
     A área do lote é a da união (sobreposição não conta duas vezes) e vai para ÁREA DO LOTE. Os lados de
     FRENTE x LATERAL/FUNDOS (medicao.js) são os da união; as frentes marcadas são lembradas ao mudar a composição.
     No mapa: clique num terreno = só ele em análise; Ctrl+clique (ou Shift) = junta/tira da composição.
   • Editar vértices: lápis na tabela ou clique num terreno em análise (Leaflet-Geoman); área, lados e tabela acompanham.
     Se ÁREA DO LOTE estava com a área do lote, ela acompanha (valor digitado à mão não é trocado sem perguntar).
   • Projeto .jsk: os do arquivo vão na camada importada (o nome nas propriedades do polígono); os desenhados em
     proj.terrenos; em análise e ocultos em proj.analise / proj.ocultos. */
'use strict';

// em análise: o limite (vermelho) e a testada (laranja) são os lados do lote (medicao.js), desenhados por cima; o contorno
// preto de cada terreno só aparece onde não há lado do lote: a divisa entre terrenos compostos. Só visualizando: preto tracejado
const ESTILO_TERRENO = {
    analise: { color: '#000000', weight: 3, opacity: 1, dashArray: null, fillColor: '#22C55E', fillOpacity: 0.18 },
    outro:   { color: '#000000', weight: 4, opacity: 1, dashArray: '10 7', fillColor: '#94A3B8', fillOpacity: 0.12 }
};
const ORIGEM_TERRENO = { kml: 'Arquivo', desenho: 'Desenhado', descricao: 'Descrição', cadastro: 'Cadastro' };
let terrenos = [], grupoTerrenos = null, rotulosTerrenos = null, seqTerreno = 0;
let loteUniao = null;               // { layer (fora do mapa), area, perimetro, partes, soma } do lote em análise
let rotuloUniao = null;
let memoriaFrentes = [];            // lados marcados como FRENTE ([[lat, lng], [lat, lng]]), lembrados ao mudar a composição
const emAnalise = () => terrenos.filter(t => t.analise);

function initTerrenos() {
    grupoTerrenos = L.featureGroup().addTo(map);                // desenhados e por descrição (os do arquivo ficam na camada importada)
    rotulosTerrenos = L.layerGroup().addTo(map);
    $('terrenos-bloco').addEventListener('click', cliqueTabela);
    const tb = $('lista-terrenos');
    tb.addEventListener('change', e => {                         // nome editado
        const t = terrenoDaLinha(e.target);
        if (!t || e.target.dataset.acao !== 'nome') return;
        t.nome = e.target.value.trim() || t.nome;
        e.target.value = t.nome;
        if (t.origem === 'kml') {                                // vai junto com a camada no projeto
            t.layer.feature = t.layer.feature || { type: 'Feature', properties: {} };
            t.layer.feature.properties = { ...t.layer.feature.properties, name: t.nome };
        }
        mapaVer++; verificarAlteracao();
    });
    tb.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.acao === 'nome') e.target.blur(); });
    renderTerrenos();
}

/* =========================================================
   CADASTRO
   ========================================================= */
function nomeLivre() {
    let n = terrenos.length + 1;
    while (terrenos.some(t => t.nome === 'Terreno ' + n)) n++;
    return 'Terreno ' + n;
}

/* origem: 'kml' | 'desenho' | 'descricao' | 'cadastro' (lote das camadas Lotes / Imóveis, camadas.js); grupo: onde o polígono do arquivo está (para apagá-lo de lá) */
function adicionarTerreno(layer, origem, { nome = '', grupo = null, silencioso = false, lote = false } = {}) {
    const t = { id: ++seqTerreno, layer, origem, grupo, nome: nome || nomeLivre(), area: 0, perimetro: 0, analise: false, visivel: true };
    if (origem !== 'kml') grupoTerrenos.addLayer(layer);
    let rafDrag = 0;
    layer.on('pm:markerdrag', () => { if (rafDrag) return; rafDrag = requestAnimationFrame(() => { rafDrag = 0; atualizarTerreno(t); }); });
    layer.on('pm:vertexadded pm:vertexremoved', () => atualizarTerreno(t));
    layer.on('pm:edit', () => { if (rafDrag) { cancelAnimationFrame(rafDrag); rafDrag = 0; } atualizarTerreno(t); mapaVer++; verificarAlteracao(); schedule(); });
    layer.on('click', e => cliqueTerreno(t, e));
    layer.on('contextmenu', e => { L.DomEvent.preventDefault(e.originalEvent); pedirApagarTerreno(t); });
    terrenos.push(t);
    medirTerreno(t);
    pintarTerreno(t);
    if (!lote) renderTerrenos();
    if (silencioso) return t;
    mapaVer++; verificarAlteracao();
    if (!emAnalise().length) definirAnalise([t]);
    else aviso(`${t.nome} criado. Para analisá-lo, clique na estrela da tabela TERRENOS (ou Ctrl+clique nele para somar ao lote).`, 5000);
    return t;
}
function medirTerreno(t) {
    const ll = t.layer.getLatLngs();
    t.area = areaDe(ll);
    t.perimetro = poligonosDe(ll).reduce((s, [ext]) => s + comprimento([...ext, ext[0]]), 0);
}

/* Estilo e rótulo (verde = em análise; cinza = os outros). Com um terreno só em análise, o rótulo dele é o do lote */
function pintarTerreno(t, qtdAnalise = emAnalise().length) {
    if (t.rotulo) { rotulosTerrenos.removeLayer(t.rotulo); t.rotulo = null; }
    if (!t.visivel) return;
    const sozinho = t.analise && qtdAnalise === 1;
    t.layer.setStyle(ESTILO_TERRENO[t.analise ? 'analise' : 'outro']);
    if (t.analise) t.layer.bringToFront();
    t.rotulo = rotuloTerreno(t.layer.getCenter(), t.area, sozinho ? 'ÁREA LOTE' : 'ÁREA', sozinho ? 'medida-lote' : t.analise ? '' : 'medida-outro')
        .addTo(rotulosTerrenos);
    t.rotulo.options.bubblingMouseEvents = false;
    t.rotulo.on('click', e => cliqueTerreno(t, e, true));
    t.rotulo.on('contextmenu', e => { L.DomEvent.preventDefault(e.originalEvent); pedirApagarTerreno(t); });
    const el = t.rotulo.getElement();
    if (el) el.title = `${t.nome}: ` + (t.analise ? 'clique para preencher ÁREA DO LOTE de novo' : 'clique para analisar este terreno • Ctrl+clique soma ao lote em análise');
}

/* Geometria mudou (edição): área, perímetro, e o lote em análise se ele faz parte */
function atualizarTerreno(t) {
    medirTerreno(t);
    if (t.analise) {
        const antes = loteUniao && loteUniao.area;
        recompor({ anteriores: ladosTerreno });
        if (antes && $('inp-area-lote').value === MASKS.area(antes)) preencherCampo('inp-area-lote', MASKS.area(loteUniao.area), false);
    } else {
        pintarTerreno(t);
        renderTerrenos();
    }
}

/* =========================================================
   LOTE EM ANÁLISE (um terreno ou a união de vários)
   ========================================================= */
/* Guarda na memória as frentes atuais (e esquece os lados atuais que não são frente) */
function lembrarFrentes() {
    ladosTerreno.forEach(l => {
        memoriaFrentes = memoriaFrentes.filter(f => !mesmoLado(l.a, l.b, f.map(c => L.latLng(c))));
        if (l.frente) memoriaFrentes.push([[l.a.lat, l.a.lng], [l.b.lat, l.b.lng]]);
    });
}

/* Refaz o lote em análise: união, lados e rótulos. salvo: lados do projeto; anteriores: lados antes de uma edição */
function recompor({ salvo = null, anteriores = [] } = {}) {
    lembrarFrentes();
    const sel = emAnalise();
    loteUniao = sel.length ? unirTerrenos(sel) : null;
    if (loteUniao) montarLados(loteUniao.layer, salvo || { frentes: memoriaFrentes }, anteriores, sel.length === 1 ? sel[0].layer : null);
    else limparLados();
    const qtd = sel.length;
    terrenos.forEach(t => pintarTerreno(t, qtd));
    pintarUniao();
    renderTerrenos();
    observarTerreno();                                           // quadro INSERÇÃO DO IMÓVEL (camadas.js)
}

/* OUTRO IMÓVEL: a análise passa a ter só terrenos que não estavam na anterior (ex.: arquivo novo, terreno desenhado depois de
   apagar o outro). A ficha do imóvel anterior sai, também o que foi digitado (o aviso tem Desfazer); somar terrenos não limpa */
let analiseAnterior = [];                                      // ids dos terrenos da última análise (com algum terreno)
const FICHA_DO_IMOVEL = ['inp-proprietario', 'inp-inscricao', 'inp-matricula', 'inp-matricula-cri', 'inp-endereco', 'inp-quadra', 'inp-lote',
    'inp-area-lote', 'inp-faixa-dominio', 'inp-iptu', 'inp-venda', 'inp-condicoes-negocio'];
function definirCampo(id, valor) {
    const el = $(id);
    el.value = valor;
    const box = el.closest('.custom-select-container'), opt = el.options && el.options[el.selectedIndex];
    if (box) box.querySelector('.custom-select-label').textContent = opt ? rotuloOpcao(opt.value, opt.textContent) : '';
}
function limparFichaDoImovel() {
    const antes = FICHA_DO_IMOVEL.map(id => [id, $(id).value]).filter(([, v]) => v);
    antes.forEach(([id]) => definirCampo(id, ''));
    const cad = $('inp-ficha-cadastro').value;                 // o que veio do cadastro também era do anterior
    $('inp-ficha-cadastro').value = '';
    return { antes, cad, desfazer() { antes.forEach(([id, v]) => definirCampo(id, v)); $('inp-ficha-cadastro').value = cad; schedule(); verificarAlteracao(); } };
}
/* Depois de mudar a composição: ÁREA DO LOTE acompanha (pergunta se tinha outro valor digitado), aviso e recálculo */
function aposMudarAnalise(areaAntes) {
    const sel = emAnalise(), outro = analiseAnterior.length && sel.length && !sel.some(t => analiseAnterior.includes(t.id));
    if (sel.length) analiseAnterior = sel.map(t => t.id);
    const limpeza = outro ? limparFichaDoImovel() : null;
    mapaVer++; verificarAlteracao(); schedule(); preencherImpressao();
    if (!loteUniao) return aviso('Nenhum terreno em análise: marque a estrela na tabela TERRENOS.');
    const atual = $('inp-area-lote').value, novo = MASKS.area(loteUniao.area);
    const ok = !atual || atual === MASKS.area(areaAntes) ? (preencherCampo('inp-area-lote', novo, true), true) : usarArea(loteUniao.area, true);
    const n = emAnalise().length;
    const comp = n === 1 ? emAnalise()[0].nome : `${n} terrenos (${loteUniao.partes === 1 ? 'contíguos: um lote só' : loteUniao.partes + ' partes separadas'})`;
    const frentes = ladosTerreno.some(l => l.frente) ? '' : ' • clique no(s) lado(s) da FRENTE no mapa';
    const msg = `LOTE EM ANÁLISE: ${comp}${ok ? ' • ÁREA DO LOTE: ' + novo : ''}${frentes}`;
    if ($('tab-basico').classList.contains('hidden')) avisoAcao(msg, 'Ver no Imóvel', () => openTab('tab-basico'), 8000);   // fora do Imóvel: fica onde está
    else aviso(msg, 5000);
    if (typeof fichaPeloLocal === 'function') fichaPeloLocal(limpeza);    // proprietário, inscrição, bairro… do novo lote (camadas.js)
}
/* Só estes terrenos em análise */
function definirAnalise(lista, silencioso = false) {
    const antes = loteUniao && loteUniao.area;
    terrenos.forEach(t => { t.analise = lista.includes(t); if (t.analise) mostrarTerreno(t, true); });
    recompor();
    if (silencioso) return;
    aposMudarAnalise(antes);
}
/* Junta ou tira um terreno da composição */
function alternarAnalise(t) {
    const antes = loteUniao && loteUniao.area;
    t.analise = !t.analise;
    if (t.analise) mostrarTerreno(t, true);
    recompor();
    aposMudarAnalise(antes);
}

/* União dos terrenos em análise. Vértices a menos de ~5 cm entre terrenos diferentes são colados (KML de origens
   diferentes raramente bate no milímetro) e vértices alinhados que sobram da divisa são retirados. Sem o Turf
   (sem internet), as partes ficam separadas. */
function unirTerrenos(sel) {
    if (sel.length === 1) {
        const t = sel[0];
        return { layer: t.layer, area: t.area, perimetro: t.perimetro, partes: poligonosDe(t.layer.getLatLngs()).length, soma: t.area };
    }
    const soma = sel.reduce((s, t) => s + t.area, 0);
    let ll = null;
    if (window.turf) try {
        const feats = colarVertices(sel.map(t => t.layer.toGeoJSON(false)));
        let u = feats[0];
        feats.slice(1).forEach(f => { u = turf.union(u, f); });
        const g = u.geometry, polis = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
        ll = polis.map(pol => pol.map(anel => tirarAlinhados(anel.slice(0, -1).map(([lng, lat]) => L.latLng(lat, lng)))));
    } catch (e) { console.warn('união dos terrenos:', e); ll = null; }
    if (!ll) ll = sel.flatMap(t => poligonosDe(t.layer.getLatLngs()));
    const layer = L.polygon(ll);
    const perimetro = poligonosDe(ll).reduce((s, [ext]) => s + comprimento([...ext, ext[0]]), 0);
    return { layer, area: areaDe(ll), perimetro, partes: poligonosDe(ll).length, soma };
}
function colarVertices(feats) {
    const tol = 5e-7, vistos = [];                               // 5e-7 grau ≈ 5 cm
    const anelDe = f => f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    feats.forEach(f => {
        const proprios = [];
        anelDe(f).forEach(pol => pol.forEach(anel => anel.forEach(c => {
            const v = vistos.find(p => Math.abs(p[0] - c[0]) < tol && Math.abs(p[1] - c[1]) < tol);
            if (v) { c[0] = v[0]; c[1] = v[1]; } else proprios.push(c);
        })));
        vistos.push(...proprios);
    });
    return feats;
}
function tirarAlinhados(anel) {                                  // vértice a menos de 2 cm da reta entre os vizinhos
    const pr = projetor(anel);
    let pts = anel;
    for (let mudou = true; mudou && pts.length > 3;) {
        mudou = false;
        for (let i = 0; i < pts.length && pts.length > 3; i++) {
            const [ax, ay] = pr(pts[(i - 1 + pts.length) % pts.length]), [bx, by] = pr(pts[i]), [cx, cy] = pr(pts[(i + 1) % pts.length]);
            const base = Math.hypot(cx - ax, cy - ay);
            if (base > 0 && Math.abs((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / base < 0.02) { pts = pts.filter((_, k) => k !== i); mudou = true; break; }
        }
    }
    return pts;
}

/* Rótulo do lote composto (2 ou mais terrenos): acima do conjunto, com a área total */
function pintarUniao() {
    if (rotuloUniao) { rotulosTerrenos.removeLayer(rotuloUniao); rotuloUniao = null; }
    const n = emAnalise().length;
    if (n < 2 || !loteUniao) return;
    const b = loteUniao.layer.getBounds();
    rotuloUniao = rotuloTerreno(L.latLng(b.getNorth(), b.getCenter().lng), loteUniao.area, `ÁREA LOTE (${n} TERRENOS)`, 'medida-lote medida-uniao')
        .addTo(rotulosTerrenos);
    rotuloUniao.options.bubblingMouseEvents = false;
    rotuloUniao.on('click', () => { if (!modoApagar && !ferramentaAtiva()) usarArea(loteUniao.area); });
    const el = rotuloUniao.getElement();
    if (el) el.title = 'Área da união dos terrenos em análise: clique para preencher ÁREA DO LOTE de novo';
}

/* Clique no polígono ou no rótulo: só ele em análise; Ctrl/Shift+clique junta ou tira da composição;
   num terreno em análise, o rótulo preenche a área de novo e o polígono liga/desliga a edição dos vértices */
function cliqueTerreno(t, e, noRotulo = false) {
    if (modoApagar) return pedirApagarTerreno(t);
    if (ferramentaAtiva()) return;                               // desenhando: o clique vira ponto do desenho
    const oe = e && e.originalEvent;
    if (oe && (oe.ctrlKey || oe.shiftKey || oe.metaKey)) return alternarAnalise(t);
    if (!t.analise) return definirAnalise([t]);
    if (noRotulo) return usarArea(loteUniao.area);
    alternarEdicao(t);
}

/* Edição dos vértices: um terreno por vez; termina pelo lápis, clique no terreno, duplo clique no mapa ou Esc (medicao.js) */
const terrenoEmEdicao = () => terrenos.find(t => t.layer.pm.enabled());
function alternarEdicao(t) {
    if (t.layer.pm.enabled()) return terminarEdicoes();
    terrenos.forEach(o => o.layer.pm.disable());
    mostrarTerreno(t);
    t.layer.pm.enable({ allowSelfIntersection: false });
    map.doubleClickZoom.disable();
    mostrarFaixa(`<i class="fa-solid fa-pen"></i> <b>EDITANDO ${escHtml(t.nome.toUpperCase())}</b> • arraste os vértices; o ponto no meio de um lado cria um vértice • termine com <b>duplo clique</b>, no <b>lápis</b> ou <b>Esc</b>`);
    renderTerrenos();
}
function terminarEdicoes() {
    terrenos.forEach(o => o.layer.pm.disable());
    mostrarFaixa(null);
    if (map) map.doubleClickZoom.enable();
    renderTerrenos();
}

/* =========================================================
   VISÍVEL / OCULTO
   ========================================================= */
function mostrarTerreno(t, semRedesenho = false) {
    if (t.visivel) return;
    t.visivel = true;
    map.addLayer(t.layer);
    if (!semRedesenho) { pintarTerreno(t); renderTerrenos(); }
}
/* Ocultar tira o terreno da análise */
function alternarVisivel(t) {
    if (!t.visivel) { mostrarTerreno(t); mapaVer++; verificarAlteracao(); return; }
    t.visivel = false;
    if (t.layer.pm.enabled()) terminarEdicoes();
    map.removeLayer(t.layer);
    if (t.analise) { const antes = loteUniao.area; t.analise = false; recompor(); aposMudarAnalise(antes); }
    else { pintarTerreno(t); renderTerrenos(); mapaVer++; verificarAlteracao(); }
}
function mostrarTodos() {
    terrenos.forEach(t => mostrarTerreno(t, true));
    const qtd = emAnalise().length;
    terrenos.forEach(t => pintarTerreno(t, qtd));
    renderTerrenos(); mapaVer++; verificarAlteracao();
}
function soAnalise() {                                           // oculta os que não estão em análise
    const qtd = emAnalise().length;
    if (!qtd) return aviso('Nenhum terreno em análise.');
    terrenos.filter(t => !t.analise && t.visivel).forEach(t => { t.visivel = false; t.layer.pm.disable(); map.removeLayer(t.layer); pintarTerreno(t, qtd); });
    renderTerrenos(); mapaVer++; verificarAlteracao();
}

/* =========================================================
   APAGAR
   ========================================================= */
function pedirApagarTerreno(t) {
    if (confirm(`Apagar o terreno "${t.nome}" (${fmtM2(t.area)})?`)) removerTerreno(t);
}
function removerTerreno(t, silencioso = false, lote = false) {
    const antes = loteUniao && loteUniao.area;
    if (t.layer.pm.enabled()) terminarEdicoes();
    if (t.origem === 'kml') (t.grupo || currentLayer).removeLayer(t.layer);
    else grupoTerrenos.removeLayer(t.layer);
    map.removeLayer(t.layer);
    if (t.rotulo) rotulosTerrenos.removeLayer(t.rotulo);
    terrenos = terrenos.filter(o => o !== t);
    if (t.origem === 'kml' && currentLayer && !terrenos.some(o => o.origem === 'kml')) {     // último do arquivo: sai a camada
        map.removeLayer(currentLayer);
        currentLayer = null; mapaNome = '';
    }
    if (!lote) { if (t.analise) recompor(); else renderTerrenos(); }
    if (silencioso) return;
    if (t.analise) aposMudarAnalise(antes);
    else { mapaVer++; verificarAlteracao(); }
}
function removerTerrenosDoArquivo() {
    const kmls = terrenos.filter(t => t.origem === 'kml'), tinhaAnalise = kmls.some(t => t.analise);
    kmls.forEach(t => removerTerreno(t, true, true));
    if (tinhaAnalise) recompor(); else renderTerrenos();
}
function limparTerrenos() {
    const tinhaAnalise = terrenos.some(t => t.analise);
    [...terrenos].forEach(t => removerTerreno(t, true, true));
    memoriaFrentes = []; cotasUnidas = [];
    if (tinhaAnalise) recompor(); else renderTerrenos();
}

/* =========================================================
   ARQUIVO (KML/KMZ/SHP) E PROJETO
   ========================================================= */
/* Cada polígono da camada importada vira um terreno; com um só (e nada em análise), ele já entra na análise */
function carregarTerrenosDoArquivo(silencioso = false) {
    const novos = [];
    percorrerPoligonos(currentLayer, (pol, grupo) => novos.push(adicionarTerreno(pol, 'kml',
        { grupo, nome: pol.feature && pol.feature.properties && pol.feature.properties.name, silencioso: true, lote: true })));
    renderTerrenos();
    if (silencioso) return novos;
    if (!novos.length) aviso('O arquivo não tem polígono para usar como terreno.');
    else if (novos.length === 1 && !emAnalise().length) definirAnalise(novos);
    else aviso(`${novos.length} terreno(s) no arquivo: marque na tabela TERRENOS (estrela) o(s) que formam o LOTE EM ANÁLISE.`, 5000);
    return novos;
}

/* Referência a um terreno no projeto: { origem: 'kml' | 'desenho', indice } na lista dos terrenos daquela origem */
const terrenosDaOrigem = origem => terrenos.filter(t => (t.origem === 'kml') === (origem === 'kml'));
const refsDe = lista => lista.map(t => {
    const origem = t.origem === 'kml' ? 'kml' : 'desenho';
    return { origem, indice: terrenosDaOrigem(origem).indexOf(t) };
});
const terrenosDasRefs = refs => (refs || []).map(r => terrenosDaOrigem(r.origem)[r.indice]).filter(Boolean);
const analiseParaSalvar = () => refsDe(emAnalise());
const ocultosParaSalvar = () => refsDe(terrenos.filter(t => !t.visivel));
const terrenosParaSalvar = () => terrenos.filter(t => t.origem !== 'kml').map(t => ({
    nome: t.nome, origem: t.origem, poligono: poligonosDe(t.layer.getLatLngs()).map(pol => pol.map(anel => anel.map(p => [p.lat, p.lng]))),
    ...(t.ficha ? { ficha: t.ficha } : {}),                        // lote do cadastro: os dados dele para a ficha do imóvel (camadas.js)
    ...(t.areaCadastro > 0 ? { areaCadastro: t.areaCadastro } : {})  // e a área dele no cadastro (rótulo do lote)
}));
/* Projeto aberto (a camada do arquivo já foi carregada). Projetos antigos: proj.lote (um terreno), ou um terreno
   desenhado em lados.poligono e o lote implícito (o desenhado, ou o arquivo) */
function restaurarTerrenos(p) {
    const desenhados = p.terrenos || (p.lados && p.lados.poligono ? [{ origem: 'desenho', poligono: p.lados.poligono }] : []);
    desenhados.forEach(d => {
        const t = adicionarTerreno(L.polygon(d.poligono), d.origem || 'desenho', { nome: d.nome, silencioso: true, lote: true });
        if (d.ficha) t.ficha = d.ficha;
        if (d.areaCadastro > 0) t.areaCadastro = d.areaCadastro;
    });
    terrenosDasRefs(p.ocultos).forEach(t => { t.visivel = false; map.removeLayer(t.layer); });
    let refs = p.analise || (p.lote ? [p.lote] : p.lados ? [{ origem: p.lados.origem === 'desenho' ? 'desenho' : 'kml', indice: 0 }] : null);
    if (!refs && terrenos.length === 1) refs = [{ origem: terrenos[0].origem, indice: 0 }];
    terrenosDasRefs(refs).forEach(t => { t.analise = true; mostrarTerreno(t, true); });
    analiseAnterior = emAnalise().map(t => t.id);              // a ficha aberta é a deste lote
    recompor({ salvo: p.lados || {} });
}

/* =========================================================
   TABELA TERRENOS (abaixo do mapa)
   ========================================================= */
const terrenoDaLinha = el => { const tr = el.closest('[data-terreno]'); return tr && terrenos.find(t => t.id === +tr.dataset.terreno); };
function cliqueTabela(e) {
    const b = e.target.closest('button[data-acao]');
    if (!b) return;
    if (modoApagar) alternarModoApagar(false);
    const acao = b.dataset.acao;
    if (acao === 'todos') return mostrarTodos();
    if (acao === 'so-analise') return soAnalise();
    if (acao === 'usar-area') return loteUniao && usarArea(loteUniao.area);
    const t = terrenoDaLinha(b);
    if (!t) return;
    if (acao === 'ver') return alternarVisivel(t);
    if (acao === 'analise') return alternarAnalise(t);
    if (acao === 'analisar') return analisarTerreno(t);
    if (acao === 'editar') return alternarEdicao(t);
    if (acao === 'zoom') { mostrarTerreno(t); return map.fitBounds(t.layer.getBounds(), { padding: PADDING_MAPA }); }
    if (acao === 'apagar') return pedirApagarTerreno(t);
}
/* Botão Analisar: só este terreno em análise e a análise completa (ÁREA DO LOTE, ficha pela posição, zoneamento, quadro
   INSERÇÃO DO IMÓVEL), com o mapa no terreno; a aba continua a mesma (o aviso tem o botão para ir ao Imóvel) */
function analisarTerreno(t) {
    if (t.layer.pm && t.layer.pm.enabled()) terminarEdicoes();
    definirAnalise([t]);
    map.invalidateSize(false);
    map.fitBounds(t.layer.getBounds(), { padding: PADDING_MAPA, animate: false });
}
function renderTerrenos() {
    const tb = $('lista-terrenos');
    if (!tb) return;
    $('terrenos-qtd').textContent = terrenos.length ? `(${terrenos.length})` : '';
    const rodape = $('lista-terrenos-total');
    if (!terrenos.length) {
        tb.innerHTML = `<tr><td colspan="7" class="p-3 text-center text-slate-500 italic">Nenhum terreno. Carregue um KML / KMZ / SHP,
            desenhe com <i class="fa-solid fa-vector-square"></i> (TERRENO) ou use <i class="fa-solid fa-compass-drafting"></i> (desenhar por descrição).</td></tr>`;
        rodape.innerHTML = '';
        return;
    }
    const botao = (acao, icone, titulo, cls = '') => `<button type="button" data-acao="${acao}" class="terreno-btn ${cls}" title="${titulo}"><i class="${icone}"></i></button>`;
    tb.innerHTML = terrenos.map(t => {
        const editando = t.layer.pm && t.layer.pm.enabled();
        return `<tr data-terreno="${t.id}" class="${t.analise ? 'terreno-lote' : ''}${t.visivel ? '' : ' terreno-oculto'}">
            <td class="p-1 text-center">${botao('ver', 'fa-solid ' + (t.visivel ? 'fa-eye' : 'fa-eye-slash'),
                t.visivel ? 'Visível no mapa (clique para ocultar; oculto sai da análise)' : 'Oculto (clique para mostrar)', t.visivel ? 'olho' : 'olho fechado')}</td>
            <td class="p-1 text-center"><button type="button" data-acao="analise" class="terreno-estrela${t.analise ? ' ativa' : ''}"
                title="${t.analise ? 'Em análise (clique para tirar do lote)' : 'Fora da análise (clique para somar ao LOTE EM ANÁLISE)'}"><i class="fa-${t.analise ? 'solid' : 'regular'} fa-star"></i></button></td>
            <td class="p-1"><input type="text" class="cu-input terreno-nome" data-acao="nome" value="${escHtml(t.nome)}" aria-label="Nome do terreno"></td>
            <td class="p-1 text-center">${ORIGEM_TERRENO[t.origem]}</td>
            <td class="p-1 text-center font-bold">${fmtM2(t.area)}</td>
            <td class="p-1 text-center">${fmtM(t.perimetro)}</td>
            <td class="p-1 text-center whitespace-nowrap"><button type="button" data-acao="analisar" class="terreno-analisar" title="Só este terreno em análise, com a análise completa (continua nesta aba)"><i class="fa-solid fa-magnifying-glass-chart"></i> Analisar</button>${botao('editar', 'fa-solid fa-pen', editando ? 'Terminar a edição' : 'Editar os vértices', editando ? 'ativo' : '')}${botao('zoom', 'fa-solid fa-magnifying-glass', 'Mostrar no mapa')}${botao('apagar', 'fa-solid fa-trash-can', 'Apagar o terreno', 'perigo')}</td>
        </tr>`;
    }).join('');
    // linha do LOTE EM ANÁLISE: composição, área da união e perímetro
    const sel = emAnalise();
    if (!sel.length || !loteUniao) {
        rodape.innerHTML = `<tr class="terrenos-total vazio"><td colspan="7" class="p-2 text-center">Nenhum terreno em análise: marque a estrela do(s) terreno(s) que formam o lote.</td></tr>`;
        return;
    }
    // cada terreno do lote é uma etiqueta com × (tira da análise sem apagar o terreno)
    const comp = sel.map(t => `<span class="lote-etiqueta" data-terreno="${t.id}">${escHtml(t.nome)}<button type="button" data-acao="analise" title="Tirar ${escHtml(t.nome)} do lote em análise (o terreno continua na lista)"><i class="fa-solid fa-xmark"></i></button></span>`).join('')
        + (sel.length > 1 ? ` ${loteUniao.partes === 1 ? 'contíguos: unidos num lote só (remembramento)' : loteUniao.partes + ' partes separadas'}` : '');
    const sobra = loteUniao.soma - loteUniao.area;
    const nota = sel.length > 1 && sobra > 0.5 ? ` • sobreposição de ${fmtM2(sobra)} descontada (soma dos terrenos: ${fmtM2(loteUniao.soma)})` : '';
    rodape.innerHTML = `<tr class="terrenos-total">
        <td colspan="4" class="p-2"><i class="fa-solid fa-star"></i> LOTE EM ANÁLISE: ${comp}<span class="terrenos-nota">${nota}</span></td>
        <td class="p-2 text-center">${fmtM2(loteUniao.area)}</td>
        <td class="p-2 text-center">${fmtM(loteUniao.perimetro)}</td>
        <td class="p-2 text-center">${botao('usar-area', 'fa-solid fa-arrow-up-from-bracket', 'Preencher ÁREA DO LOTE com esta área', 'claro')}</td>
    </tr>`;
}
