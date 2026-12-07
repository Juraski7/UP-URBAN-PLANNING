/* UP! Urban Planning — interface de SIG do mapa (#sig), a mesma no Imóvel e no Visualizador.
   • Um mapa só: o bloco do mapa do Imóvel (mapa, ferramentas e TERRENOS) fica dentro de #sig, e #sig vai para a aba aberta
     (levarSigPara): no Imóvel, dentro da página; no Visualizador, do tamanho da janela (body.sig-tela-cheia, sem rolagem).
   • Camadas fixas à esquerda, com a opacidade à vista; botão Camadas e busca no canto do mapa (camadas/<cidade>/busca.js,
     baixado na primeira busca; o resultado liga a camada dele); clique no mapa = IDENTIFICAR (todas as camadas ligadas no
     ponto, cada uma com a sua ficha); no trilho da direita: identificar, MEDIR / TERRENO / EDITAR (a barra do mapa,
     medicao.js), arquivo, layout de impressão e zoom; escala e coordenada UTM do mouse no rodapé.
   • Na impressão, volta para a aba Imóvel e sai só o bloco do mapa (o resto é no-print). */
'use strict';

const FUSO_SIG = 21;
const mapaCriado = () => typeof map !== 'undefined' && !!map;       // o mapa é criado pelo Imóvel (carregado depois deste arquivo)                                            // Campo Grande: SIRGAS 2000 / UTM 21S

/* Depois que o Imóvel criou o mapa e as camadas (pronto): o bloco do mapa e o painel de camadas entram em #sig */
function montarSig() {
    $('sig-lugar-mapa').appendChild($('bloco-mapa'));
    map.on('zoomend moveend', atualizarEscalaSig);
    const elE = $('sig-e'), elN = $('sig-n'), elLL = $('sig-ll');
    let llPendente = null, rafCoord = 0;
    map.on('mousemove', e => {
        llPendente = e.latlng;
        if (rafCoord) return;
        rafCoord = requestAnimationFrame(() => {
            rafCoord = 0;
            if (!llPendente) return;
            const u = UTM.para(llPendente.lat, llPendente.lng, FUSO_SIG);
            elE.textContent = fmt(u.e, 2);
            elN.textContent = fmt(u.n, 2);
            elLL.textContent = `${llPendente.lat.toFixed(5)}, ${llPendente.lng.toFixed(5)}`;
        });
    });
    renderIdentificar();
    montarGruposSig();
    levarSigPara($('tab-visualizador').classList.contains('hidden') ? 'lugar-mapa-imovel' : 'tab-visualizador');
}
window.addEventListener('sistema-pronto', () => { if (map) montarSig(); });

/* #sig vai para a aba aberta; no Visualizador, do tamanho da janela */
function levarSigPara(idLugar) {
    const sig = $('sig'), lugar = $(idLugar), saiuPop = sig.parentNode && sig.parentNode.id === 'lugar-mapa-populacao' && idLugar !== 'lugar-mapa-populacao';
    ampliarSig(false);
    if (sig.parentNode !== lugar) lugar.appendChild(sig);
    document.body.classList.toggle('sig-tela-cheia', idLugar === 'tab-visualizador');
    painelSig('camadas', idLugar === 'tab-visualizador');                // camadas: abertas no Visualizador, fechadas no Imóvel (mapa menor)
    $('sig-b-previa').setAttribute('aria-pressed', $('btn-previa-mapa').getAttribute('aria-pressed') || 'false');
    if (saiuPop && typeof restaurarVistaPop === 'function') restaurarVistaPop();
    atualizarEscalaSig();
    if (map) setTimeout(() => map.invalidateSize(), 50);           // mantém o centro; o tamanho do mapa muda
}

// sair do Visualizador para qualquer aba tira a tela cheia (senão a página das outras abas ficaria sem rolagem)
new MutationObserver(() => { if ($('tab-visualizador').classList.contains('hidden')) document.body.classList.remove('sig-tela-cheia'); })
    .observe($('tab-visualizador'), { attributes: true, attributeFilter: ['class'] });

/* ---------- ferramentas do mapa no trilho: MEDIR, TERRENO e EDITAR (os grupos da barra do mapa, medicao.js) ----------
   O botão do grupo abre, à esquerda, uma linha com as ferramentas dele; elas chamam usarFerramenta, como a barra do mapa */
const ICONE_GRUPO = { TERRENO: 'fa-vector-square', EDITAR: 'fa-pen-to-square' };
const NOME_FERRAMENTA = { dist: 'Distância', area: 'Área', via: 'Largura do viário', terreno: 'Desenhar terreno', descricao: 'Por descrição / UTM',
    centralizar: 'Centralizar lote', rotulos: 'Rótulo', unir: 'Unir cotas', apagar: 'Apagar feição', limpar: 'Limpar medições', exportar: 'Exportar KML' };
// RÓTULO: o botão com um triângulo abre, embaixo, o menu de caixas do que aparece no mapa (medicao.js)
const botaoFerramenta = ([f, ic, t]) => {
    const b = `<button type="button" data-ferramenta="${f}" title="${escHtml(t)}"><i class="fa-solid ${ic}"></i><span>${NOME_FERRAMENTA[f] || f}${f === 'rotulos' ? ' <i class="fa-solid fa-caret-down"></i>' : ''}</span></button>`;
    return f === 'rotulos' ? `<div class="sig-rotulo">${b}<div class="sig-rotulo-menu" hidden>${htmlMenuRotulos()}</div></div>` : b;
};
// MEDIR: as ferramentas dele direto no trilho (Distância e Área, um ícone cada) e uma barra antes dos grupos TERRENO e EDITAR
const GRUPOS_DIRETOS = new Set(['MEDIR']);
const botaoDireto = ([f, ic, t]) => `<button type="button" class="sig-direto" data-ferramenta="${f}" title="${escHtml(t)}"><i class="fa-solid ${ic}"></i><span>${(NOME_FERRAMENTA[f] || f).toUpperCase()}</span></button>`;
function montarGruposSig() {
    html('sig-grupos', GRUPOS_FERRAMENTAS.map((g, i) => GRUPOS_DIRETOS.has(g.titulo) ? g.itens.map(botaoDireto).join('') + '<hr>'
        : `<div class="sig-grupo" data-grupo="${i}">`
        + `<button type="button" class="sig-grupo-botao" aria-expanded="false" title="${g.titulo}"><i class="fa-solid ${ICONE_GRUPO[g.titulo] || 'fa-toolbox'}"></i><span>${g.titulo}</span></button>`
        + `<div class="sig-ferramentas" hidden>${g.itens.map(botaoFerramenta).join('')}</div></div>`).join(''));
    marcarBotoes(); aplicarRotulos();
}
function abrirGrupoSig(grupo, abrir) {
    document.querySelectorAll('.sig-grupo').forEach(g => {
        const este = g === grupo && abrir;
        g.querySelector('.sig-ferramentas').hidden = !este;
        g.querySelector('.sig-grupo-botao').setAttribute('aria-expanded', este);
    });
    if (!abrir) abrirMenuRotulos(false);
}
$('sig-grupos').addEventListener('click', e => {
    const botao = e.target.closest('.sig-grupo-botao'), ferr = e.target.closest('[data-ferramenta]');
    if (botao) { const g = botao.closest('.sig-grupo'); abrirGrupoSig(g, g.querySelector('.sig-ferramentas').hidden); abrirMenuRotulos(false); }
    if (ferr && ferr.dataset.ferramenta !== 'rotulos') abrirMenuRotulos(false);
    if (ferr && ferr.classList.contains('sig-direto')) abrirGrupoSig(null, false);       // Distância / Área: fecha a linha de um grupo aberto
    if (ferr) usarFerramenta(ferr.dataset.ferramenta);
});
document.addEventListener('click', e => { if (!e.target.closest('.sig-grupos')) abrirGrupoSig(null, false); });

/* ---------- painéis e trilho ---------- */
// painel e botão de cada um; à direita, um de cada vez (Identificar ou Filtro: os dois juntos espremeriam o mapa)
const PAINEIS_SIG = { camadas: ['sig-camadas', 'sig-b-camadas'], ident: ['sig-ident', 'sig-b-ident'], filtro: ['sig-filtro', 'sig-b-filtro'] };
function painelSig(qual, abrir) {
    const [p, b] = PAINEIS_SIG[qual].map($);
    p.hidden = !abrir;
    b.setAttribute('aria-pressed', abrir);
    if (abrir && qual !== 'camadas') { const [po, bo] = PAINEIS_SIG[qual === 'ident' ? 'filtro' : 'ident'].map($); po.hidden = true; bo.setAttribute('aria-pressed', false); }
    if (map) setTimeout(() => map.invalidateSize(), 0);
    if (qual === 'ident' && abrir) renderIdentificar();
    if (qual === 'filtro' && abrir) renderFiltro();
}
$('sig-b-camadas').onclick = () => painelSig('camadas', $('sig-camadas').hidden);
$('sig-fechar-camadas').onclick = () => painelSig('camadas', false);
// largura das camadas: arrasta a alça da borda direita (de 240 a 900 px; no Visualizador, deixando 300 px de mapa; no Imóvel o
// painel abre por cima do mapa, até 80% dele); duplo clique volta aos 320 px
const LARGURA_CAMADAS = 'up-camadas-largura';
function larguraCamadas(l) {
    const sig = $('sig');
    const max = document.body.classList.contains('sig-tela-cheia') ? sig.clientWidth - 300 : 900;
    if (l) sig.style.setProperty('--sig-camadas-l', Math.round(Math.max(240, Math.min(l, max, 900))) + 'px');
    else sig.style.removeProperty('--sig-camadas-l');
    if (mapaCriado()) map.invalidateSize();
}
let larguraGuardada = 0;
try { larguraGuardada = +localStorage.getItem(LARGURA_CAMADAS) || 0; } catch (e) {}
larguraCamadas(larguraGuardada);
$('sig-alca-camadas').addEventListener('pointerdown', e => {
    const alca = e.currentTarget, esq = $('sig-camadas').getBoundingClientRect().left;
    alca.setPointerCapture(e.pointerId); alca.classList.add('arrastando'); document.body.classList.add('sig-arrastando');
    const mover = ev => larguraCamadas(ev.clientX - esq);
    alca.addEventListener('pointermove', mover);
    alca.addEventListener('pointerup', () => {
        alca.removeEventListener('pointermove', mover); alca.classList.remove('arrastando'); document.body.classList.remove('sig-arrastando');
        try { localStorage.setItem(LARGURA_CAMADAS, parseInt($('sig').style.getPropertyValue('--sig-camadas-l')) || ''); } catch (er) {}
    }, { once: true });
    e.preventDefault();
});
$('sig-alca-camadas').addEventListener('dblclick', () => { larguraCamadas(0); try { localStorage.removeItem(LARGURA_CAMADAS); } catch (e) {} });
$('sig-b-ident').onclick = () => painelSig('ident', $('sig-ident').hidden);
$('sig-fechar-ident').onclick = () => { painelSig('ident', false); destacarFeicao(null); };
$('sig-b-filtro').onclick = () => painelSig('filtro', $('sig-filtro').hidden);
$('sig-fechar-filtro').onclick = () => painelSig('filtro', false);                 // os filtrados continuam no mapa (Limpar tira)
// os botões da faixa de título do mapa (escondida aqui): carregar arquivo e layout de impressão
$('sig-b-arquivo').onclick = () => $('map-file-upload').click();
$('sig-zoom-mais').onclick = () => map.zoomIn();
$('sig-zoom-menos').onclick = () => map.zoomOut();
// Imóvel: o mapa sai do lado das tabelas, ocupa a janela e volta para o mesmo lugar (botão ou Esc)
function ampliarSig(ampliar) {
    if (document.body.classList.contains('sig-ampliado') === ampliar) return;
    document.body.classList.toggle('sig-ampliado', ampliar);
    const b = $('sig-b-ampliar');
    b.setAttribute('aria-pressed', ampliar);
    b.title = ampliar ? 'Voltar o mapa para o lado das tabelas (Esc)' : 'Ampliar o mapa (Esc volta)';
    b.querySelector('i').className = 'fa-solid ' + (ampliar ? 'fa-compress' : 'fa-expand');
    if (map) setTimeout(() => map.invalidateSize(), 50);
}
$('sig-b-ampliar').onclick = () => ampliarSig(!document.body.classList.contains('sig-ampliado'));
// Imóvel: o mapa ao lado da ficha (padrão) ou embaixo dela, na largura toda; a escolha fica guardada neste navegador
const MAPA_EMBAIXO = 'up-mapa-embaixo';
function mapaEmbaixo(embaixo) {
    document.body.classList.toggle('mapa-embaixo', embaixo);
    const b = $('sig-b-posicao');
    b.setAttribute('aria-pressed', embaixo);
    b.title = embaixo ? 'Levar o mapa para o lado da ficha' : 'Levar o mapa para baixo da ficha (largura toda)';
    b.querySelector('i').className = 'fa-solid ' + (embaixo ? 'fa-table-columns' : 'fa-table-cells-large');
    try { localStorage.setItem(MAPA_EMBAIXO, embaixo ? '1' : ''); } catch (e) {}
    if (mapaCriado()) setTimeout(() => map.invalidateSize(), 50);
}
let embaixoGuardado = false;
try { embaixoGuardado = localStorage.getItem(MAPA_EMBAIXO) === '1'; } catch (e) {}
mapaEmbaixo(embaixoGuardado);
$('sig-b-posicao').onclick = () => { ampliarSig(false); mapaEmbaixo(!document.body.classList.contains('mapa-embaixo')); };
document.addEventListener('keydown', e => { if (e.key === 'Escape') ampliarSig(false); });
$('sig-b-previa').onclick = () => { $('btn-previa-mapa').click(); $('sig-b-previa').setAttribute('aria-pressed', $('btn-previa-mapa').getAttribute('aria-pressed') || 'false'); };
// altura da tabela TERRENOS aberta: arrasta a alça de cima (de 90 px até deixar 120 px de mapa); duplo clique volta aos 38%
const ALTURA_TERRENOS = 'up-terrenos-altura';
function alturaTerrenos(h) {
    const sig = $('sig'), bloco = $('bloco-mapa');
    if (h) sig.style.setProperty('--terrenos-h', Math.round(Math.max(90, Math.min(h, bloco.clientHeight - 120))) + 'px');
    else sig.style.removeProperty('--terrenos-h');
    if (mapaCriado()) map.invalidateSize();
}
let alturaGuardada = 0;
try { alturaGuardada = +localStorage.getItem(ALTURA_TERRENOS) || 0; } catch (e) {}
if (alturaGuardada) $('sig').style.setProperty('--terrenos-h', alturaGuardada + 'px');
$('terrenos-alca').addEventListener('pointerdown', e => {
    const alca = e.currentTarget, baixo = $('terrenos-bloco').getBoundingClientRect().bottom;
    alca.setPointerCapture(e.pointerId); alca.classList.add('arrastando'); document.body.classList.add('sig-arrastando-v');
    const mover = ev => alturaTerrenos(baixo - ev.clientY);
    alca.addEventListener('pointermove', mover);
    alca.addEventListener('pointerup', () => {
        alca.removeEventListener('pointermove', mover); alca.classList.remove('arrastando'); document.body.classList.remove('sig-arrastando-v');
        try { localStorage.setItem(ALTURA_TERRENOS, parseInt($('sig').style.getPropertyValue('--terrenos-h')) || ''); } catch (er) {}
    }, { once: true });
    e.preventDefault();
});
$('terrenos-alca').addEventListener('dblclick', () => { alturaTerrenos(0); try { localStorage.removeItem(ALTURA_TERRENOS); } catch (e) {} });
// tabela TERRENOS: gaveta embaixo do mapa (o título abre e fecha; os botões dele continuam funcionando)
$('terrenos-bloco').addEventListener('click', e => {
    if (!e.target.closest('.terrenos-titulo') || e.target.closest('button, input, a')) return;
    $('terrenos-bloco').classList.toggle('aberto');
    setTimeout(() => map.invalidateSize(), 0);
});

/* ---------- IDENTIFICAR ---------- */
let identSig = null, identCamada = 0, identFeicao = 0;
/* chamado pelo clique no mapa e nos ícones (camadas.js) */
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
    corpo.appendChild(fichaFeicao(c, f));                        // ficha da feição (Analisar, Juntar/Tirar, largura…)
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
    // ?v= da geração mais nova das camadas (camadas.js): o navegador reaproveita o arquivo entre aberturas
    try { await carregarScript(pastaCamadas() + 'busca.js?v=' + versaoCamadas()); CAMADAS_BUSCA.forEach(x => { x.t = textoBuscaSig(x[0] + ' ' + x[1]); }); }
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
    if (!map) return;
    const e = escalaDoZoom(map.getZoom());
    txt('sig-zoom', fmt(map.getZoom(), 1));
    html('sig-escala', [...new Set([e, ...ESCALAS_SIG])].sort((a, b) => a - b)
        .map(v => `<option value="${v}"${v === e ? ' selected' : ''}>1:${v.toLocaleString('pt-BR')}</option>`).join(''));
}
$('sig-escala').onchange = e => map.setZoom(Math.log2(156543.03392 * Math.cos(map.getCenter().lat * Math.PI / 180) * 96 / 0.0254 / +e.target.value));

MODULO('visualizador', {
    aoAbrir: () => levarSigPara('tab-visualizador'),
    prepararImpressao() {
        if (!$('tab-visualizador').classList.contains('hidden')) openTab('tab-basico');
    }
});
