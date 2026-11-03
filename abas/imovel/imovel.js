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
/* Aguarda todos os tiles do mapa terminarem de carregar (máx. 6 s) */
function aguardarTiles(timeout = 6000) {
    return new Promise(resolve => {
        const t0 = Date.now();
        const checa = () => {
            const tiles = document.querySelectorAll('#map-container .leaflet-tile');
            const pendentes = [...tiles].filter(t => !t.classList.contains('leaflet-tile-loaded')).length;
            if ((tiles.length && !pendentes) || Date.now() - t0 > timeout) setTimeout(resolve, 300);
            else setTimeout(checa, 150);
        };
        checa();
    });
}
/* Botão "Layout de impressão" do visualizador: mapa no tamanho do papel (185,5 x 146 mm), centralizado,
   com a legenda do PDF; serve para enquadrar o mapa exatamente como vai sair impresso */
let previaImpressao = false;
function alternarPreviaImpressao() {
    previaImpressao = !previaImpressao;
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

/* O bloco do mapa (mapa, ferramentas e tabela TERRENOS) é um só: fica na aba que estiver aberta (Imóvel ou
   Visualizador). Como é o mesmo mapa, o que se faz numa aba já está na outra. */
function levarMapaPara(idLugar) {
    const bloco = $('bloco-mapa'), lugar = $(idLugar);
    if (bloco && lugar && bloco.parentNode !== lugar) lugar.appendChild(bloco);
    if (map) setTimeout(() => map.invalidateSize(), 50);           // mantém o centro; o tamanho do mapa muda
}

MODULO('imovel', {
    pronto() { initMap(); initMedicao(); initCamadas(); },
    aoAbrir() { if (typeof sairDoSig === 'function') sairDoSig(); levarMapaPara('lugar-mapa-imovel'); },     // sai do modo SIG do Visualizador
    carregarCampos: migrarCamposImovel,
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
            document.body.classList.add('print-prep');
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
            ajustarMapaImpressao();
            await aguardarTiles();
        }
    },
    ajustarImpressao: ajustarMapaImpressao,
    aposImpressao() {
        if (!previaImpressao) document.body.classList.remove('print-prep');      // em prévia, continua no layout do papel
        setTimeout(ajustarMapaImpressao, 50);
    }
});
