/* UP! Urban Planning — aba IMÓVEL: listas e campos com busca da ficha do imóvel, projeto .jsk (mapa) e impressão
   (cabeçalho do relatório e mapa no tamanho do papel). Zoneamento: zoneamento.js • mapa: mapa.js, medicao.js, desenho.js */
'use strict';

/* =========================================================
   FICHA DO IMÓVEL: listas de opção e campos com busca
   ========================================================= */
SELECTS['inp-fachada-ativa'] = [['SIM', 'SIM'], ['NAO', 'NÃO']];
SELECTS['inp-matricula-cri'] = [['1', '1º CRI'], ['2', '2º CRI'], ['3', '3º CRI']];
COMBOS['inp-bairro'] = {
    itens: () => BAIRROS, canon: bairroCanonico,
    vazio: 'Nenhum bairro encontrado', invalido: 'Bairro não encontrado na lista de bairros da cidade'
};
COMBOS['inp-categoria-uso'] = {
    itens: () => CATEGORIAS, canon: categoriaCanonica,
    vazio: 'Nenhuma categoria encontrada', invalido: 'Categoria não encontrada na tabela de compatibilidade locacional'
};

// "QUADRA 08A LOTE 14X" (só as partes preenchidas)
const quadraLote = () => [['QUADRA', 'inp-quadra'], ['LOTE', 'inp-lote']]
    .map(([rot, id]) => { const v = ($(id).value || '').trim().toUpperCase(); return v ? `${rot} ${v}` : ''; }).filter(Boolean).join(' ');

/* =========================================================
   IMPRESSÃO: cabeçalho do relatório e mapa no tamanho do papel
   ========================================================= */
const val = id => ($(id).value || '').trim().toUpperCase() || '-';
function preencherCabecalhoImpressao() {
    const agora = new Date();
    $('ph-emissao').textContent = agora.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
    $('ph-projeto').textContent = val('inp-projeto');
    $('ph-inscricao').textContent = ($('inp-inscricao').value || '').trim() || '-';
    $('ph-endereco').textContent = val('inp-endereco');
    $('map-caption').textContent = `Situação do imóvel - ${val('inp-endereco')} • ${quadraLote() || '-'} • Base: ${baseMapa}` + (loteUniao ? ' • Lote em análise em verde' : '')
;
    if ($('map-legenda')) html('map-legenda', legendaDasCamadas());      // camadas no mapa, com ícones e classes (camadas.js)
}
/* Enquadra a camada importada e os terrenos visíveis (inclusive os só desenhados ou por descrição) */
function ajustarMapaImpressao() {
    if (!map) return;
    map.invalidateSize({ animate: false });
    const bd = L.latLngBounds([]);
    if (currentLayer) bd.extend(currentLayer.getBounds());
    terrenos.filter(t => t.visivel).forEach(t => bd.extend(t.layer.getBounds()));
    if (bd.isValid()) map.fitBounds(bd, { animate: false, padding: PADDING_MAPA });
}
/* Na impressão, o navegador descarta o mapa base quando o canvas das camadas está por cima (o PDF saía com o fundo
   branco). Ao imprimir, cada canvas vira uma imagem igual, no mesmo lugar (só aparece no papel: print.css), e sai depois.
   A imagem é feita no "Preparando..." e o PDF só abre depois de ela estar pronta: feita no beforeprint, o Chrome ainda não
   a tinha decodificado e as camadas saíam em branco. No beforeprint, só é refeita se o mapa mudou */
let vistaDasImagens = '';
const vistaDoMapa = () => map ? map.getCenter().toString() + '|' + map.getZoom() + '|' + map.getSize().toString() : '';
async function canvasParaImagem(esperar = false) {
    if (!map) return;
    if (document.querySelector('#map-container .canvas-impresso') && vistaDasImagens === vistaDoMapa()) return;
    voltarCanvas();
    map.eachLayer(l => { if (l instanceof L.Canvas && l._redrawRequest && typeof l._redraw === 'function') {   // redesenho pendente do enquadramento: agora (internos do Leaflet 1.x)
        L.Util.cancelAnimFrame(l._redrawRequest); l._redrawRequest = null; l._redraw(); } });
    document.querySelectorAll('#map-container .leaflet-pane > canvas').forEach(cv => {
        const im = new Image();
        im.src = cv.toDataURL();
        im.className = 'canvas-impresso';
        im.style.cssText = cv.style.cssText + ';position:absolute;left:0;top:0;max-width:none;pointer-events:none';
        cv.after(im);
        cv.classList.add('canvas-trocado');
    });
    vistaDasImagens = vistaDoMapa();
    if (esperar) await Promise.all([...document.querySelectorAll('#map-container .canvas-impresso')].map(im => im.decode().catch(() => {})));
}
function voltarCanvas() {
    document.querySelectorAll('#map-container .canvas-impresso').forEach(im => im.remove());
    document.querySelectorAll('#map-container .canvas-trocado').forEach(cv => cv.classList.remove('canvas-trocado'));
}
/* Aguarda o mapa base terminar de carregar (máx. 20 s): cada camada de tiles diz se ainda está carregando; depois, o
   tempo do fade-in dos tiles (senão o PDF sai com o fundo branco) */
function aguardarTiles(timeout = 20000) {
    return new Promise(resolve => {
        const t0 = Date.now();
        const checa = () => {
            const camadas = [];
            map.eachLayer(l => { if (l instanceof L.GridLayer && l.isLoading) camadas.push(l); });
            const tiles = document.querySelectorAll('#map-container .leaflet-tile');
            const pendentes = camadas.some(l => l.isLoading()) || [...tiles].some(t => !t.classList.contains('leaflet-tile-loaded'));
            if ((tiles.length && !pendentes) || Date.now() - t0 > timeout) setTimeout(resolve, 600);
            else setTimeout(checa, 200);
        };
        setTimeout(checa, 200);                                     // dá tempo de o Leaflet pedir os tiles do novo enquadramento
    });
}
/* Botão "Layout de impressão" do visualizador: mapa no tamanho do papel (185,5 x 130 mm), centralizado,
   com a legenda do PDF; serve para enquadrar o mapa exatamente como vai sair impresso */
let previaImpressao = false;
function alternarPreviaImpressao() {
    previaImpressao = !previaImpressao;
    if (typeof ampliarSig === 'function') ampliarSig(false);         // a prévia é no lugar do mapa na página
    document.body.classList.toggle('print-prep', previaImpressao);
    preencherImpressao();
    if (map) map.invalidateSize({ animate: false });
    const b = $('btn-previa-mapa');
    b.setAttribute('aria-pressed', String(previaImpressao));
    b.classList.toggle('previa-ativa', previaImpressao);
    b.querySelector('i').className = 'fa-solid ' + (previaImpressao ? 'fa-display' : 'fa-print');
    b.querySelector('span').textContent = previaImpressao ? 'Voltar ao layout da tela' : 'Layout de impressão';
}
$('btn-previa-mapa').addEventListener('click', alternarPreviaImpressao);
window.matchMedia('print').addEventListener('change', e => { if (e.matches) ajustarMapaImpressao(); });

/* =========================================================
   PROJETO .JSK: projetos antigos e camada do mapa
   ========================================================= */
/* Projetos antigos: campos que viraram dois (MATRÍCULA / CRI e QUADRA E LOTE) */
function migrarCamposImovel(c) {
    if ('inp-matricula' in c && !('inp-matricula-cri' in c)) {          // "123456 - 2º CRI" -> 123.456 + 2º CRI
        const t = String(c['inp-matricula'] || ''), cri = t.match(/\b([123])\s*[º°oª]?\s*(?:CRI|C\.R\.I|OF)/i);
        $('inp-matricula-cri').value = cri ? cri[1] : '';
        $('inp-matricula').value = fmtMilhar(cri ? t.replace(cri[0], '') : t);
    }
    if ('inp-quadra-lote' in c && !('inp-quadra' in c)) {               // "QUADRA 08A LOTE 14X" -> 08A + 14X
        const t = String(c['inp-quadra-lote'] || '').toUpperCase().trim();
        const m = t.match(/^(?:QUADRA|QD\.?)?\s*(.*?)[\s,;/-]*\b(?:LOTE|LT\.?)\s*(.*)$/);
        $('inp-quadra').value = m ? m[1].trim() : t.replace(/^(QUADRA|QD\.?)\s*/, '');
        $('inp-lote').value = m ? m[2].trim() : '';
    }
}
/* Mapa do projeto aberto: camada importada (KML/KMZ/SHP), terrenos desenhados, lote em análise e lados de frente */
async function carregarMapaDoProjeto(p) {
    if (map) {
        await new Promise(r => setTimeout(r, 150));
        map.invalidateSize();
        if (grupoTerrenos) {                               // terrenos e medições eram do projeto anterior (terrenos.js, medicao.js)
            limparMedicoes();
            limparTerrenos();
        }
        if (currentLayer) { map.removeLayer(currentLayer); currentLayer = null; }
        if (p.mapa && p.mapa.geojson) {
            try { showLayer(L.geoJSON(p.mapa.geojson, { style: ESTILO_MAPA }), true); } catch (e) { aviso('Não foi possível reconstruir o mapa do projeto.'); }
        }
        if (grupoTerrenos) restaurarTerrenos(p);
    }
    mapaNome = (p.mapa && p.mapa.nome) || '';
    mapaVer++;
}

/* =========================================================
   LINHAS NO PDF: caixa à direita de cada linha das CARACTERÍSTICAS BÁSICAS (tabelas .pdf-linhas); desmarcada, a linha
   não sai no PDF. Um bloco inteiro (.pdf-bloco, ex.: ANÁLISE E COMENTÁRIOS) tem a dele no cabeçalho, já na tela.
   As desmarcadas vão para o projeto em #inp-pdf-fora (chave = id do primeiro campo da linha, ou o data-pdf do bloco).
   ========================================================= */
function montarCaixasPdf() {
    document.querySelectorAll('table.pdf-linhas').forEach(t => {
        t.querySelector('thead tr').insertAdjacentHTML('beforeend', '<th class="td-pdf no-print" title="Marque as linhas que saem no PDF; esta marca ou desmarca todas"><label>PDF<input type="checkbox" data-nao-salvar data-pdf-todas checked></label></th>');
        t.querySelectorAll('tbody tr').forEach(tr => tr.insertAdjacentHTML('beforeend',
            `<td class="td-pdf no-print"><input type="checkbox" data-nao-salvar data-pdf="${tr.querySelector('[id]').id}" checked title="Sai no PDF"></td>`));
    });
    $('tab-basico').addEventListener('change', e => {
        const c = e.target;
        if ('pdfTodas' in c.dataset) c.closest('table').querySelectorAll('[data-pdf]').forEach(x => { x.checked = c.checked; });
        else if (!('pdf' in c.dataset)) return;
        $('inp-pdf-fora').value = [...document.querySelectorAll('[data-pdf]')].filter(x => !x.checked).map(x => x.dataset.pdf).join(',');
        aplicarPdfFora(); verificarAlteracao();
    });
}
function aplicarPdfFora() {
    const fora = new Set($('inp-pdf-fora').value.split(',').filter(Boolean));
    document.querySelectorAll('.pdf-bloco [data-pdf]').forEach(c => { c.checked = !fora.has(c.dataset.pdf); c.closest('.pdf-bloco').classList.toggle('pdf-fora', !c.checked); });
    document.querySelectorAll('table.pdf-linhas').forEach(t => {
        const cs = [...t.querySelectorAll('[data-pdf]')], todas = t.querySelector('[data-pdf-todas]');
        cs.forEach(c => { c.checked = !fora.has(c.dataset.pdf); c.closest('tr').classList.toggle('pdf-fora', !c.checked); });
        todas.checked = cs.every(c => c.checked); todas.indeterminate = !todas.checked && cs.some(c => c.checked);
        t.parentElement.classList.toggle('pdf-fora', !cs.some(c => c.checked));          // nenhuma linha: a tabela não sai
    });
}

MODULO('imovel', {
    iniciar() { montarCaixasPdf(); montarEditorAnalise(); },
    pronto() { initMap(); initMedicao(); initCamadas(); aplicarPdfFora(); },
    aoAbrir() { if (typeof levarSigPara === 'function') levarSigPara('lugar-mapa-imovel'); },     // o mapa (interface de SIG) vem do Visualizador
    carregarCampos(c) { migrarCamposImovel(c); aplicarPdfFora(); carregarAnalise(); },
    carregarProjeto: carregarMapaDoProjeto,
    salvarProjeto(proj) {
        proj.mapa = currentLayer ? { nome: mapaNome, geojson: currentLayer.toGeoJSON(false) } : null;     // false = sem arredondar (padrão: 6 casas ≈ 10 cm)
        proj.lados = ladosParaSalvar();                    // frente x lateral/fundos do lote em análise (medicao.js)
        if (grupoTerrenos) {
            proj.terrenos = terrenosParaSalvar();          // desenhados e por descrição (os do arquivo vão em proj.mapa)
            proj.analise = analiseParaSalvar();            // terrenos que formam o lote em análise (terrenos.js)
            proj.ocultos = ocultosParaSalvar();            // terrenos ocultos no mapa
        }
    },
    assinatura: () => mapaNome + '#' + mapaVer,
    preencherImpressao: preencherCabecalhoImpressao,
    tituloImpressao: () => `Viabilidade - ${val('inp-projeto')} - ${($('inp-inscricao').value || '').trim()}`,
    async prepararImpressao() {
        if (map && $('map-container').offsetParent !== null) {      // só se a aba Imóvel estiver aberta
            if (typeof ampliarSig === 'function') ampliarSig(false);
            document.body.classList.add('print-prep');
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
            ajustarMapaImpressao();
            await aguardarTiles();
            await canvasParaImagem(true);                      // camadas já como imagem pronta antes de abrir o PDF
        }
    },
    ajustarImpressao() { ajustarMapaImpressao(); canvasParaImagem(); },
    aposImpressao() {
        voltarCanvas();
        if (!previaImpressao) document.body.classList.remove('print-prep');      // em prévia, continua no layout do papel
        setTimeout(ajustarMapaImpressao, 50);
    }
});
