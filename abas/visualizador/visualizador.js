/* UP! Urban Planning — aba VISUALIZADOR: o mapa do Imóvel em tela de SIG.
   • Ao abrir: o bloco do mapa (levarMapaPara, abas/imovel/imovel.js) e o painel de camadas (camadas.js) vêm para cá e a
     página entra no modo SIG (body.modo-sig: do tamanho da janela, sem rolagem). Camadas fixas à esquerda, com a opacidade
     à vista; botão Camadas e busca no canto do mapa (camadas/<cidade>/busca.js, baixado na primeira busca; o resultado liga
     a camada dele); clique no mapa = IDENTIFICAR (todas as camadas ligadas no ponto, cada uma com a sua ficha); no trilho da
     direita: identificar, MEDIR / TERRENO / EDITAR (a barra do mapa, medicao.js), arquivo, layout de impressão e zoom;
     escala e coordenada UTM do mouse no rodapé.
   • Ao sair da aba, a página deixa o modo SIG (sairDoSig); ao abrir o Imóvel, o mapa e as camadas voltam para lá.
   • Na impressão, volta para a aba Imóvel: o relatório sai como sempre. */
'use strict';

const emSig = () => document.body.classList.contains('modo-sig');
const FUSO_SIG = 21;                                            // Campo Grande: SIRGAS 2000 / UTM 21S

let sigLigado = false;
function entrarNoSig() {
    if (!sigLigado && map) {                                     // o mapa nasce no Imóvel (pronto), depois desta aba
        sigLigado = true;
        map.on('zoomend moveend', atualizarEscalaSig);
        map.on('mousemove', e => {
            if (!emSig()) return;
            const u = UTM.para(e.latlng.lat, e.latlng.lng, FUSO_SIG);
            txt('sig-e', fmt(u.e, 2)); txt('sig-n', fmt(u.n, 2)); txt('sig-ll', `${e.latlng.lat.toFixed(5)}, ${e.latlng.lng.toFixed(5)}`);
        });
        renderIdentificar();
        montarGruposSig();
    }
    document.body.classList.add('modo-sig');
    levarMapaPara('lugar-mapa-visualizador');
    $('sig-b-previa').setAttribute('aria-pressed', $('btn-previa-mapa').getAttribute('aria-pressed') || 'false');
    if (typeof levarPainelCamadas === 'function') levarPainelCamadas('sig-lugar-camadas');
    atualizarEscalaSig();
}
function sairDoSig() {
    if (!emSig()) return;
    document.body.classList.remove('modo-sig');
    if (typeof levarPainelCamadas === 'function') levarPainelCamadas(null);
    if (typeof destacarFeicao === 'function') destacarFeicao(null);
}

// sair do Visualizador para qualquer aba desliga o modo SIG (senão a página das outras abas ficaria sem rolagem)
new MutationObserver(() => { if ($('tab-visualizador').classList.contains('hidden')) sairDoSig(); })
    .observe($('tab-visualizador'), { attributes: true, attributeFilter: ['class'] });

/* ---------- ferramentas do mapa no trilho: MEDIR, TERRENO e EDITAR (os grupos da barra do mapa, medicao.js) ----------
   O botão do grupo abre, à esquerda, uma linha com as ferramentas dele; elas chamam usarFerramenta, como a barra do mapa */
const ICONE_GRUPO = { MEDIR: 'fa-ruler-combined', TERRENO: 'fa-vector-square', EDITAR: 'fa-pen-to-square' };
const NOME_FERRAMENTA = { dist: 'Distância', area: 'Área', via: 'Largura do viário', terreno: 'Desenhar terreno', descricao: 'Por descrição / UTM',
    centralizar: 'Centralizar lote', rotulos: 'Cotas', apagar: 'Apagar feição', limpar: 'Limpar medições', exportar: 'Exportar KML' };
function montarGruposSig() {
    html('sig-grupos', GRUPOS_FERRAMENTAS.map((g, i) => `<div class="sig-grupo" data-grupo="${i}">`
        + `<button type="button" class="sig-grupo-botao" aria-expanded="false" title="${g.titulo}"><i class="fa-solid ${ICONE_GRUPO[g.titulo] || 'fa-toolbox'}"></i><span>${g.titulo}</span></button>`
        + `<div class="sig-ferramentas" hidden>${g.itens.map(([f, ic, t]) => `<button type="button" data-ferramenta="${f}" title="${escHtml(t)}"><i class="fa-solid ${ic}"></i><span>${NOME_FERRAMENTA[f] || f}</span></button>`).join('')}</div></div>`).join(''));
    marcarBotoes();
}
function abrirGrupoSig(grupo, abrir) {
    document.querySelectorAll('.sig-grupo').forEach(g => {
        const este = g === grupo && abrir;
        g.querySelector('.sig-ferramentas').hidden = !este;
        g.querySelector('.sig-grupo-botao').setAttribute('aria-expanded', este);
    });
}
$('sig-grupos').addEventListener('click', e => {
    const botao = e.target.closest('.sig-grupo-botao'), ferr = e.target.closest('[data-ferramenta]');
    if (botao) { const g = botao.closest('.sig-grupo'); abrirGrupoSig(g, g.querySelector('.sig-ferramentas').hidden); }
    if (ferr) usarFerramenta(ferr.dataset.ferramenta);
});
document.addEventListener('click', e => { if (emSig() && !e.target.closest('.sig-grupos')) abrirGrupoSig(null, false); });

/* ---------- painéis e trilho ---------- */
function painelSig(qual, abrir) {
    const p = $(qual === 'ident' ? 'sig-ident' : 'sig-camadas'), b = $(qual === 'ident' ? 'sig-b-ident' : 'sig-b-camadas');
    p.hidden = !abrir;
    b.setAttribute('aria-pressed', abrir);
    if (map) setTimeout(() => map.invalidateSize(), 0);
    if (qual === 'ident' && abrir) renderIdentificar();
}
$('sig-b-camadas').onclick = () => painelSig('camadas', $('sig-camadas').hidden);
$('sig-fechar-camadas').onclick = () => painelSig('camadas', false);
$('sig-b-ident').onclick = () => painelSig('ident', $('sig-ident').hidden);
$('sig-fechar-ident').onclick = () => { painelSig('ident', false); destacarFeicao(null); };
// os botões da faixa de título do mapa (escondida aqui): carregar arquivo e layout de impressão
$('sig-b-arquivo').onclick = () => $('map-file-upload').click();
$('sig-zoom-mais').onclick = () => map.zoomIn();
$('sig-zoom-menos').onclick = () => map.zoomOut();
$('sig-b-previa').onclick = () => { $('btn-previa-mapa').click(); $('sig-b-previa').setAttribute('aria-pressed', $('btn-previa-mapa').getAttribute('aria-pressed') || 'false'); };
// tabela TERRENOS: gaveta embaixo do mapa (o título abre e fecha; os botões dele continuam funcionando)
$('terrenos-bloco').addEventListener('click', e => {
    if (!emSig() || !e.target.closest('.terrenos-titulo') || e.target.closest('button, input, a')) return;
    $('terrenos-bloco').classList.toggle('aberto');
    setTimeout(() => map.invalidateSize(), 0);
});

/* ---------- IDENTIFICAR ---------- */
let identSig = null, identCamada = 0, identFeicao = 0;
/* chamado pelo clique no mapa (camadas.js), só no modo SIG */
function abrirIdentificar(ll) {
    identSig = { ll, ...identificarNoPonto(ll) };
    identCamada = 0; identFeicao = 0;
    painelSig('ident', true);
}
function renderIdentificar() {
    const corpo = $('sig-ident-corpo');
    if (!identSig) {
        corpo.innerHTML = '<p class="sig-vazio">Clique no mapa para ver <b>todas as camadas ligadas</b> naquele ponto (zona, ZEIS, lote, logradouro, bairro…), cada uma com a sua ficha.</p>';
        return;
    }
    const r = identSig;
    if (!r.achados.length) {
        corpo.innerHTML = '<p class="sig-vazio">Nenhuma camada ligada tem feição neste ponto. Ligue camadas no painel à esquerda.</p>';
        destacarFeicao(null);
        return;
    }
    const { c, fs } = r.achados[identCamada], f = fs[identFeicao];
    corpo.innerHTML = `<div class="sig-achados" role="group" aria-label="Camadas neste ponto">${r.achados.map((x, i) =>
            `<button type="button" data-ident="${i}" aria-pressed="${i === identCamada}">${amostraCamada(x.c)}${escHtml(x.c.rotulo)}${x.fs.length > 1 ? ` <em>${x.fs.length}</em>` : ''}</button>`).join('')}</div>`
        + (fs.length > 1 ? `<div class="sig-nav"><button type="button" data-nav="-1" aria-label="Anterior">‹</button><span>${identFeicao + 1} de ${fs.length}</span><button type="button" data-nav="1" aria-label="Próxima">›</button></div>` : '');
    corpo.appendChild(fichaFeicao(c, f));                        // a mesma ficha do clique no mapa do Imóvel (Analisar, Juntar, largura…)
    if (r.sem.length) corpo.insertAdjacentHTML('beforeend', `<p class="sig-sem">Sem feição neste ponto: ${r.sem.map(escHtml).join(', ')}.</p>`);
    destacarFeicao(f);
}
$('sig-ident-corpo').addEventListener('click', e => {
    const b = e.target.closest('[data-ident]'), nav = e.target.closest('[data-nav]');
    if (b) { identCamada = +b.dataset.ident; identFeicao = 0; renderIdentificar(); }
    if (nav) { const n = identSig.achados[identCamada].fs.length; identFeicao = (identFeicao + +nav.dataset.nav + n) % n; renderIdentificar(); }
});

/* ---------- BUSCA (camadas/<cidade>/busca.js: [nome, tipo, oeste, sul, leste, norte, camada]); o resultado liga a camada dele ---------- */
let CAMADAS_BUSCA = null, buscaAchados = [], buscaAtivo = 0;
const textoBuscaSig = s => semAcento(s).toLowerCase();
async function prepararBusca() {
    if (CAMADAS_BUSCA) return;
    try { await carregarScript(pastaCamadas() + 'busca.js?v=' + Date.now()); CAMADAS_BUSCA.forEach(x => { x.t = textoBuscaSig(x[0] + ' ' + x[1]); }); }
    catch (e) { CAMADAS_BUSCA = []; }
}
async function renderBusca() {
    const q = textoBuscaSig($('sig-busca').value.trim()), box = $('sig-busca-res');
    if (q.length < 2) { box.hidden = true; return; }
    await prepararBusca();
    const termos = q.split(/\s+/);
    buscaAchados = CAMADAS_BUSCA.filter(x => termos.every(t => x.t.includes(t))).slice(0, 10);
    buscaAtivo = 0;
    box.innerHTML = buscaAchados.length
        ? buscaAchados.map((x, i) => `<button type="button" data-busca="${i}" class="${i ? '' : 'ativo'}"><span>${escHtml(x[0])}</span><small>${escHtml(x[1])}</small></button>`).join('')
        : '<p class="sig-vazio">Nada encontrado. Procure por rua, bairro, loteamento ou equipamento.</p>';
    box.hidden = false;
}
function irParaBusca(x) {
    $('sig-busca-res').hidden = true;
    $('sig-busca').value = x[0];
    if (x[6]) mostrarCamada(x[6]);                              // ex.: uma USF liga a camada Saúde
    const b = L.latLngBounds([x[3], x[2]], [x[5], x[4]]);
    if (b.getNorthEast().equals(b.getSouthWest())) map.setView(b.getCenter(), 18);
    else map.fitBounds(b, { padding: [40, 40], maxZoom: 18 });
}
$('sig-busca').addEventListener('focus', prepararBusca);
$('sig-busca').addEventListener('input', renderBusca);
$('sig-busca').addEventListener('keydown', e => {
    const box = $('sig-busca-res');
    if (box.hidden || !buscaAchados.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        buscaAtivo = (buscaAtivo + (e.key === 'ArrowDown' ? 1 : -1) + buscaAchados.length) % buscaAchados.length;
        box.querySelectorAll('[data-busca]').forEach((b, i) => b.classList.toggle('ativo', i === buscaAtivo));
    }
    if (e.key === 'Enter') { e.preventDefault(); irParaBusca(buscaAchados[buscaAtivo]); }
    if (e.key === 'Escape') box.hidden = true;
});
$('sig-busca-res').addEventListener('click', e => { const b = e.target.closest('[data-busca]'); if (b) irParaBusca(buscaAchados[+b.dataset.busca]); });
document.addEventListener('click', e => { if (!e.target.closest('.sig-busca')) $('sig-busca-res').hidden = true; });

/* ---------- RODAPÉ: escala e coordenada UTM do mouse ---------- */
const ESCALAS_SIG = [500, 1000, 2000, 5000, 10000, 25000, 50000, 100000];
const mPorPx = z => 156543.03392 * Math.cos(map.getCenter().lat * Math.PI / 180) / Math.pow(2, z);
const escalaDoZoom = z => Math.round(mPorPx(z) * 96 / 0.0254);
function atualizarEscalaSig() {
    if (!map || !emSig()) return;
    const e = escalaDoZoom(map.getZoom());
    txt('sig-zoom', fmt(map.getZoom(), 1));
    html('sig-escala', [...new Set([e, ...ESCALAS_SIG])].sort((a, b) => a - b)
        .map(v => `<option value="${v}"${v === e ? ' selected' : ''}>1:${v.toLocaleString('pt-BR')}</option>`).join(''));
}
$('sig-escala').onchange = e => map.setZoom(Math.log2(156543.03392 * Math.cos(map.getCenter().lat * Math.PI / 180) * 96 / 0.0254 / +e.target.value));

MODULO('visualizador', {
    aoAbrir: entrarNoSig,
    prepararImpressao() {
        if (!$('tab-visualizador').classList.contains('hidden')) openTab('tab-basico');
    }
});
