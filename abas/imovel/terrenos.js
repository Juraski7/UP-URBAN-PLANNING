/* UP! Urban Planning — aba IMÓVEL: TERRENOS do mapa e LOTE EM ANÁLISE
   • Terrenos: cada polígono da camada importada (KML/KMZ/SHP), os desenhados (ferramenta TERRENO) e os da descrição
     (desenho.js). Todos aparecem na tabela TERRENOS, abaixo do mapa: nome (editável), origem, área, perímetro e ações.
   • LOTE EM ANÁLISE: um terreno por vez (estrela na tabela, clique no polígono ou no rótulo da área). Fica em verde,
     preenche ÁREA DO LOTE e é dele que saem os lados de FRENTE x LATERAL/FUNDOS (medicao.js), usados nos recuos.
     Os outros terrenos ficam em cinza tracejado. As frentes de cada terreno são lembradas ao trocar de lote.
   • Editar vértices: lápis na tabela ou clique no lote (Leaflet-Geoman); área, lados e tabela acompanham. Se ÁREA DO LOTE
     estava com a área do lote, ela acompanha a edição (valor digitado à mão não é trocado).
   • Projeto .jsk: os do arquivo vão na camada importada (o nome nas propriedades do polígono); os desenhados em
     proj.terrenos; qual é o lote em proj.lote. */
'use strict';

const ESTILO_TERRENO = {
    lote:  { color: '#16A34A', weight: 3, opacity: 1, dashArray: null, fillColor: '#22C55E', fillOpacity: 0.18 },
    outro: { color: '#64748B', weight: 2, opacity: 0.9, dashArray: '6 5', fillColor: '#94A3B8', fillOpacity: 0.12 }
};
const ORIGEM_TERRENO = { kml: 'Arquivo', desenho: 'Desenhado', descricao: 'Descrição' };
let terrenos = [], loteAtual = null, grupoTerrenos = null, rotulosTerrenos = null, seqTerreno = 0;

function initTerrenos() {
    grupoTerrenos = L.featureGroup().addTo(map);                // desenhados e por descrição (os do arquivo ficam na camada importada)
    rotulosTerrenos = L.layerGroup().addTo(map);
    const tb = $('lista-terrenos');
    tb.addEventListener('click', cliqueTabela);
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

/* origem: 'kml' | 'desenho' | 'descricao'; grupo: onde o polígono do arquivo está (para apagá-lo de lá) */
function adicionarTerreno(layer, origem, { nome = '', grupo = null, silencioso = false } = {}) {
    const t = { id: ++seqTerreno, layer, origem, grupo, nome: nome || nomeLivre(), area: null, salvo: null };
    if (origem !== 'kml') grupoTerrenos.addLayer(layer);
    layer.on('pm:markerdrag pm:vertexadded pm:vertexremoved', () => atualizarTerreno(t));
    layer.on('pm:edit', () => { atualizarTerreno(t); mapaVer++; verificarAlteracao(); schedule(); });
    layer.on('click', () => cliqueTerreno(t));
    layer.on('contextmenu', e => { L.DomEvent.preventDefault(e.originalEvent); pedirApagarTerreno(t); });
    terrenos.push(t);
    atualizarTerreno(t);
    if (silencioso) return t;
    mapaVer++; verificarAlteracao();
    if (!loteAtual) definirLote(t);
    else aviso(`${t.nome} criado. Para analisá-lo, clique na estrela da tabela TERRENOS ou no próprio terreno.`, 4500);
    return t;
}

/* Estilo e rótulo de área (verde = lote em análise; cinza = os outros) */
function pintarTerreno(t) {
    const lote = t === loteAtual;
    t.layer.setStyle(ESTILO_TERRENO[lote ? 'lote' : 'outro']);
    if (lote) t.layer.bringToFront();
    if (t.rotulo) rotulosTerrenos.removeLayer(t.rotulo);
    t.rotulo = rotuloTerreno(t.layer.getCenter(), t.area, lote).addTo(rotulosTerrenos);
    t.rotulo.options.bubblingMouseEvents = false;
    t.rotulo.on('click', () => cliqueTerreno(t, true));
    t.rotulo.on('contextmenu', e => { L.DomEvent.preventDefault(e.originalEvent); pedirApagarTerreno(t); });
    const el = t.rotulo.getElement();
    if (el) el.title = lote ? `${t.nome}: clique para preencher ÁREA DO LOTE de novo` : `${t.nome}: clique para analisar este terreno`;
}

/* Geometria mudou (criação ou edição): área, perímetro, lados do lote e ÁREA DO LOTE (se estava com a área dele) */
function atualizarTerreno(t) {
    const ll = t.layer.getLatLngs(), areaAntes = t.area;
    t.area = areaDe(ll);
    t.perimetro = poligonosDe(ll).reduce((s, [ext]) => s + comprimento([...ext, ext[0]]), 0);
    pintarTerreno(t);
    if (t === loteAtual) {
        montarLados(t.layer, {}, ladosTerreno);
        if (areaAntes !== null && areaAntes !== t.area && $('inp-area-lote').value === MASKS.area(areaAntes))
            preencherCampo('inp-area-lote', MASKS.area(t.area), false);
    }
    renderTerrenos();
}

/* =========================================================
   LOTE EM ANÁLISE
   ========================================================= */
/* salvo: lados de frente do projeto (ladosParaSalvar); silencioso: ao abrir um projeto (não mexe nos campos) */
function definirLote(t, { salvo = null, silencioso = false } = {}) {
    const anterior = loteAtual;
    if (anterior && anterior !== t) { anterior.salvo = ladosParaSalvar(); anterior.layer.pm.disable(); }   // lembra as frentes
    loteAtual = t;
    if (t) montarLados(t.layer, salvo || t.salvo || {});
    else limparLados();
    if (anterior && anterior !== t && terrenos.includes(anterior)) pintarTerreno(anterior);
    if (t) pintarTerreno(t);
    renderTerrenos();
    if (silencioso) return;
    mapaVer++; verificarAlteracao(); schedule(); preencherImpressao();
    if (!t) return;
    const ok = usarArea(t.area, true);
    const frentes = ladosTerreno.some(l => l.frente) ? '' : ' • clique no(s) lado(s) da FRENTE no mapa';
    aviso(`LOTE EM ANÁLISE: ${t.nome}${ok ? ' • ÁREA DO LOTE: ' + MASKS.area(t.area) : ''}${frentes}`, 4500);
}

/* Clique no polígono ou no rótulo: outro terreno passa a ser o lote; no lote, o rótulo preenche a área de novo
   e o polígono liga/desliga a edição dos vértices */
function cliqueTerreno(t, noRotulo = false) {
    if (modoApagar) return pedirApagarTerreno(t);
    if (ferramentaAtiva()) return;                               // desenhando: o clique vira ponto do desenho
    if (t !== loteAtual) return definirLote(t);
    if (noRotulo) return usarArea(t.area);
    alternarEdicao(t);
}

function alternarEdicao(t) {
    if (t.layer.pm.enabled()) t.layer.pm.disable();
    else {
        terrenos.forEach(o => o.layer.pm.disable());
        t.layer.pm.enable({ allowSelfIntersection: false });
        aviso(`Editando ${t.nome}: arraste os vértices; o ponto no meio de um lado cria um vértice novo. Clique no lápis (ou no terreno) para terminar.`, 5000);
    }
    renderTerrenos();
}

/* =========================================================
   APAGAR
   ========================================================= */
function pedirApagarTerreno(t) {
    if (confirm(`Apagar o terreno "${t.nome}" (${fmtM2(t.area)})?`)) removerTerreno(t);
}
function removerTerreno(t, silencioso = false) {
    t.layer.pm.disable();
    if (t.origem === 'kml') (t.grupo || currentLayer).removeLayer(t.layer);
    else grupoTerrenos.removeLayer(t.layer);
    rotulosTerrenos.removeLayer(t.rotulo);
    terrenos = terrenos.filter(o => o !== t);
    if (t.origem === 'kml' && currentLayer && !terrenos.some(o => o.origem === 'kml')) {     // último do arquivo: sai a camada
        map.removeLayer(currentLayer);
        currentLayer = null; mapaNome = '';
    }
    if (t === loteAtual) { loteAtual = null; limparLados(); }
    renderTerrenos();
    if (silencioso) return;
    mapaVer++; verificarAlteracao(); schedule(); preencherImpressao();
}
const removerTerrenosDoArquivo = () => terrenos.filter(t => t.origem === 'kml').forEach(t => removerTerreno(t, true));
const limparTerrenos = () => [...terrenos].forEach(t => removerTerreno(t, true));

/* =========================================================
   ARQUIVO (KML/KMZ/SHP) E PROJETO
   ========================================================= */
/* Cada polígono da camada importada vira um terreno; com um só (e sem lote), ele já é o lote em análise */
function carregarTerrenosDoArquivo(silencioso = false) {
    const novos = [];
    percorrerPoligonos(currentLayer, (pol, grupo) => novos.push(adicionarTerreno(pol, 'kml',
        { grupo, nome: pol.feature && pol.feature.properties && pol.feature.properties.name, silencioso: true })));
    if (silencioso) return novos;
    if (!novos.length) aviso('O arquivo não tem polígono para usar como terreno.');
    else if (novos.length === 1 && !loteAtual) definirLote(novos[0]);
    else aviso(`${novos.length} terreno(s) no arquivo: escolha o LOTE EM ANÁLISE na tabela TERRENOS (estrela) ou clicando nele.`, 5000);
    return novos;
}

/* Lote salvo como { origem: 'kml' | 'desenho', indice } na lista dos terrenos daquela origem */
const terrenosDaOrigem = origem => terrenos.filter(t => (t.origem === 'kml') === (origem === 'kml'));
function loteParaSalvar() {
    if (!loteAtual) return null;
    const origem = loteAtual.origem === 'kml' ? 'kml' : 'desenho';
    return { origem, indice: terrenosDaOrigem(origem).indexOf(loteAtual) };
}
const terrenosParaSalvar = () => terrenos.filter(t => t.origem !== 'kml').map(t => ({
    nome: t.nome, origem: t.origem, poligono: poligonosDe(t.layer.getLatLngs()).map(pol => pol.map(anel => anel.map(p => [p.lat, p.lng])))
}));
/* Projeto aberto (a camada do arquivo já foi carregada). Projetos antigos: um terreno desenhado em lados.poligono
   e o lote implícito (o desenhado, ou o arquivo) */
function restaurarTerrenos(p) {
    const desenhados = p.terrenos || (p.lados && p.lados.poligono ? [{ origem: 'desenho', poligono: p.lados.poligono }] : []);
    desenhados.forEach(d => adicionarTerreno(L.polygon(d.poligono), d.origem || 'desenho', { nome: d.nome, silencioso: true }));
    let ref = p.lote || (p.lados ? { origem: p.lados.origem === 'desenho' ? 'desenho' : 'kml', indice: 0 } : null);
    if (!ref && terrenos.length === 1) ref = { origem: terrenos[0].origem, indice: 0 };
    const t = ref && terrenosDaOrigem(ref.origem)[ref.indice];
    if (t) definirLote(t, { salvo: p.lados || {}, silencioso: true });
}

/* =========================================================
   TABELA TERRENOS (abaixo do mapa)
   ========================================================= */
const terrenoDaLinha = el => { const tr = el.closest('[data-terreno]'); return tr && terrenos.find(t => t.id === +tr.dataset.terreno); };
function cliqueTabela(e) {
    const b = e.target.closest('button[data-acao]'), t = b && terrenoDaLinha(b);
    if (!t) return;
    if (modoApagar) alternarModoApagar(false);
    const acao = b.dataset.acao;
    if (acao === 'lote') return t === loteAtual ? usarArea(t.area) : definirLote(t);
    if (acao === 'editar') return alternarEdicao(t);
    if (acao === 'zoom') return map.fitBounds(t.layer.getBounds(), { padding: PADDING_MAPA });
    if (acao === 'apagar') return pedirApagarTerreno(t);
}
function renderTerrenos() {
    const tb = $('lista-terrenos');
    if (!tb) return;
    $('terrenos-qtd').textContent = terrenos.length ? `(${terrenos.length})` : '';
    if (!terrenos.length) {
        tb.innerHTML = `<tr><td colspan="6" class="p-3 text-center text-slate-500 italic">Nenhum terreno. Carregue um KML / KMZ / SHP,
            desenhe com <i class="fa-solid fa-vector-square"></i> (TERRENO) ou use <i class="fa-solid fa-compass-drafting"></i> (desenhar por descrição).</td></tr>`;
        return;
    }
    const botao = (acao, icone, titulo, cls = '') => `<button type="button" data-acao="${acao}" class="terreno-btn ${cls}" title="${titulo}"><i class="fa-solid ${icone}"></i></button>`;
    tb.innerHTML = terrenos.map(t => {
        const lote = t === loteAtual, editando = t.layer.pm && t.layer.pm.enabled();
        return `<tr data-terreno="${t.id}" class="${lote ? 'terreno-lote' : ''}">
            <td class="p-1 text-center"><button type="button" data-acao="lote" class="terreno-estrela${lote ? ' ativa' : ''}"
                title="${lote ? 'LOTE EM ANÁLISE (clique para preencher ÁREA DO LOTE de novo)' : 'Usar como LOTE EM ANÁLISE'}"><i class="fa-${lote ? 'solid' : 'regular'} fa-star"></i>${lote ? '<span>EM ANÁLISE</span>' : ''}</button></td>
            <td class="p-1"><input type="text" class="cu-input terreno-nome" data-acao="nome" value="${escHtml(t.nome)}" aria-label="Nome do terreno"></td>
            <td class="p-1 text-center">${ORIGEM_TERRENO[t.origem]}</td>
            <td class="p-1 text-center font-bold">${fmtM2(t.area)}</td>
            <td class="p-1 text-center">${fmtM(t.perimetro)}</td>
            <td class="p-1 text-center whitespace-nowrap">${botao('editar', 'fa-pen', editando ? 'Terminar a edição' : 'Editar os vértices', editando ? 'ativo' : '')}${botao('zoom', 'fa-magnifying-glass', 'Mostrar no mapa')}${botao('apagar', 'fa-trash-can', 'Apagar o terreno', 'perigo')}</td>
        </tr>`;
    }).join('');
}
