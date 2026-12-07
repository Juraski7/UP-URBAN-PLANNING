/* UP! Urban Planning — FILTRO do mapa (painel à direita do #sig, no Visualizador e no Imóvel): uma camada, um campo da tabela
   dela, a condição e onde procurar. Ex.: Imóveis com Área lote ≥ 1.000 m²; Bairros com nome que contém "JARDIM";
   Logradouros com largura média entre 12 e 20 m.
   • Onde: Área visível (o que toca a tela) ou Camada inteira, em qualquer zoom. Camada em ladrilhos: lê todos, de 16 em 16,
     guardando só o que passa e soltando o resto (exportar.js, todasAsFeicoes); a muito grande (Lotes, Imóveis: centenas de
     ladrilhos e de MB; uns 10 s no computador, minutos pela internet) pergunta antes.
   • Resultado: destacado no mapa em amarelo (por cima das camadas, mesmo com a camada desligada ou fora do zoom dela; até
     MAX_DESENHO_FILTRO, os primeiros da lista), contado e listado (até MAX_LISTA_FILTRO; clique enquadra e destaca a feição)
     e na janela EXPORTAR (opção Filtrados, todos, exportar.js).
   • Texto: sem diferença de maiúsculas e acentos. Número: como na tela (1.000 ou 12,5; 12.5 também vale).
   Os controles não têm id: não vão para o projeto (nucleo/projeto.js salva main input[id] e select[id]). */
'use strict';

const OPERADORES_FILTRO = [
    ['contem', 'contém', 'texto'], ['igual', 'é igual a', 'texto'], ['comeca', 'começa com', 'texto'],
    ['maior', '≥ (maior ou igual a)', 'numero'], ['menor', '≤ (menor ou igual a)', 'numero'], ['entre', 'entre', 'numero']];
const FORMATOS_NUMERICOS = new Set(['m2', 'm', 'alt', 'rs', 'fracao', 'n0', 'n2']);      // formatos dos campos (camadas.js, formatarValor)
const LADRILHOS_PERGUNTA = 200, MAX_LISTA_FILTRO = 300, MAX_DESENHO_FILTRO = 30000;   // camada com mais ladrilhos que isso pergunta antes
let filtroSig = null, camadaFiltroMapa = null;           // filtroSig: { c, i (campo), fs (achadas), ordem (da lista), texto }

const controleFiltro = q => document.querySelector(`#sig-filtro-corpo [data-flt="${q}"]`);
const camadaDoFiltro = () => (camadasMapa[controleFiltro('camada').value] || {}).c;
const campoNumerico = (c, i) => FORMATOS_NUMERICOS.has((c.formatos || [])[i]);
const opcaoFiltro = op => OPERADORES_FILTRO.find(o => o[0] === op);
/* número digitado: vírgula = decimal; ponto = milhar só em grupos de 3 (1.000), senão decimal (12.5); NaN se não é número */
function numeroDigitado(s) {
    const t = String(s).replace(/[^\d,.-]/g, '');
    if (!t) return NaN;
    if (t.includes(',')) return parseFloat(t.replace(/\./g, '').replace(',', '.'));
    return /^-?\d{1,3}(\.\d{3})+$/.test(t) ? parseFloat(t.replace(/\./g, '')) : parseFloat(t);
}
const textoDoFiltro = s => semAcento(s).toLowerCase().trim();

/* Painel aberto (visualizador.js, painelSig): monta o formulário na primeira vez e atualiza a lista de camadas */
function renderFiltro() {
    if (!controleFiltro('camada')) montarFiltro();
    preencherCamadasFiltro();
}
function montarFiltro() {
    html('sig-filtro-corpo', `<div class="flt-form">
        <label class="flt-campo"><span>Camada</span><select data-flt="camada"></select></label>
        <label class="flt-campo"><span>Campo da tabela</span><select data-flt="campo"></select></label>
        <div class="flt-campo"><span>Condição</span>
            <div class="flt-cond"><select data-flt="op">${OPERADORES_FILTRO.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>
                <input type="text" data-flt="v1" list="flt-valores" autocomplete="off" placeholder="valor">
                <input type="text" data-flt="v2" autocomplete="off" placeholder="até" hidden></div>
            <datalist id="flt-valores"></datalist></div>
        <fieldset class="flt-onde"><legend>Onde</legend>
            <label><input type="radio" name="flt-onde" value="tela" checked> Área visível</label>
            <label><input type="radio" name="flt-onde" value="tudo"> Camada inteira</label></fieldset>
        <div class="flt-botoes">
            <button type="button" data-flt="filtrar" class="principal"><i class="fa-solid fa-filter"></i> Filtrar</button>
            <button type="button" data-flt="limpar" title="Tirar o filtro do mapa">Limpar</button>
            <button type="button" data-flt="enquadrar" title="Enquadrar todos os filtrados no mapa" aria-label="Enquadrar"><i class="fa-solid fa-crosshairs"></i></button>
            <button type="button" data-flt="exportar" title="Exportar os filtrados (SHP, KML, KMZ ou DXF)" aria-label="Exportar"><i class="fa-solid fa-file-export"></i></button></div></div>
        <p class="flt-nota" data-flt="nota"></p>
        <div class="flt-lista" data-flt="lista"></div>`);
    const corpo = $('sig-filtro-corpo');
    corpo.addEventListener('change', e => {
        const q = e.target.dataset.flt;
        if (q === 'camada') preencherCamposFiltro();
        else if (q === 'campo') aoTrocarCampoFiltro();
        else if (q === 'op') mostrarAteFiltro();
        else if (e.target.name === 'flt-onde') avisarOndeFiltro();
    });
    corpo.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-flt=v1], [data-flt=v2]')) { e.preventDefault(); filtrarMapa(); } });
    corpo.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.flt === 'filtrar') return filtrarMapa();
        if (b.dataset.flt === 'limpar') return limparFiltro();
        if (b.dataset.flt === 'enquadrar') return enquadrarFiltro();
        if (b.dataset.flt === 'exportar') return filtroSig && filtroSig.fs.length ? abrirExportar(filtroSig.c.chave, 'filtro') : notaFiltro('Filtre primeiro: a exportação leva os filtrados.', true);
        if (b.dataset.fltItem != null && filtroSig) { const f = filtroSig.ordem[+b.dataset.fltItem]; enquadrarFeicao(f); destacarFeicao(f); }
    });
}
/* Camadas com tabela: as ligadas no mapa primeiro; fica a escolhida, ou a do Identificar, ou a última ligada */
function preencherCamadasFiltro() {
    const sel = controleFiltro('camada'), antes = sel.value;
    const comTabela = c => (c.campos || []).length > 0, ligadas = camadasLigadas().filter(comTabela), chLig = new Set(ligadas.map(c => c.chave));
    const opcao = c => `<option value="${escHtml(c.chave)}">${escHtml(c.rotulo)}</option>`;
    sel.innerHTML = (ligadas.length ? `<optgroup label="Ligadas no mapa">${ligadas.map(opcao).join('')}</optgroup>` : '')
        + `<optgroup label="Outras camadas">${listaCamadas().filter(c => comTabela(c) && !chLig.has(c.chave)).map(opcao).join('')}</optgroup>`;
    const ident = typeof identSig !== 'undefined' && identSig && identSig.achados[identCamada] ? identSig.achados[identCamada].c.chave : null;
    sel.value = [antes, ident, ligadas.length ? ligadas[ligadas.length - 1].chave : null, 'LIM_BAIRROS'].find(ch => ch && sel.querySelector(`option[value="${ch}"]`)) || sel.options[0].value;
    if (sel.value !== antes) preencherCamposFiltro();
}
function preencherCamposFiltro() {
    const c = camadaDoFiltro(), sel = controleFiltro('campo'), nomes = c.rotulosCampos || c.campos;
    sel.innerHTML = c.campos.map((k, i) => `<option value="${i}" title="${escHtml(k)}">${escHtml(nomes[i])}</option>`).join('');
    sel.value = String((c.camposTitulo || [])[0] ?? 0);
    aoTrocarCampoFiltro();
    avisarOndeFiltro();
}
/* Campo de número (área, largura…): condição ≥; de texto: contém, com sugestões dos valores da camada */
function aoTrocarCampoFiltro() {
    const c = camadaDoFiltro(), i = +controleFiltro('campo').value, num = campoNumerico(c, i);
    controleFiltro('op').value = num ? 'maior' : 'contem';
    mostrarAteFiltro();
    $('flt-valores').innerHTML = '';
    if (!num) sugerirValoresFiltro(c, i);
}
async function sugerirValoresFiltro(c, i) {
    const fs = c.ladrilhos ? feicoesCarregadas(c) : await feicoesDaCamada(c).catch(() => []);
    if (camadaDoFiltro() !== c || +controleFiltro('campo').value !== i) return;          // trocou enquanto carregava
    const vs = [...new Set(fs.map(f => (f.properties.a || [])[i]).filter(v => v !== '' && v != null))]
        .sort((p, q) => String(p).localeCompare(String(q), 'pt-BR', { numeric: true })).slice(0, 400);
    $('flt-valores').innerHTML = vs.map(v => `<option value="${escHtml(v)}">`).join('');
}
function mostrarAteFiltro() {
    const entre = controleFiltro('op').value === 'entre';
    controleFiltro('v2').hidden = !entre;
    controleFiltro('v1').placeholder = entre ? 'de' : 'valor';
}
/* Camada grande em ladrilhos: a dica da Camada inteira diz quanto ela lê */
function avisarOndeFiltro() {
    const c = camadaDoFiltro(), inteira = document.querySelector('#sig-filtro-corpo [name=flt-onde][value=tudo]');
    inteira.parentElement.title = c && c.ladrilhos ? `Lê os ${c.ladrilhos.ids.length} ladrilhos da camada (a cidade inteira), em qualquer zoom` : 'A camada inteira, em qualquer zoom';
}
function notaFiltro(texto, erro = false) {
    const n = controleFiltro('nota');
    n.innerHTML = texto;
    n.classList.toggle('erro', erro);
}

async function filtrarMapa() {
    const c = camadaDoFiltro(), i = +controleFiltro('campo').value, op = controleFiltro('op').value, [, opTexto, tipo] = opcaoFiltro(op);
    const v1 = controleFiltro('v1').value.trim(), v2 = controleFiltro('v2').value.trim();
    const onde = document.querySelector('#sig-filtro-corpo [name=flt-onde]:checked').value;
    if (!v1 || (op === 'entre' && !v2)) return notaFiltro('Digite o valor da condição.', true);
    const n1 = numeroDigitado(v1), n2 = numeroDigitado(v2);
    if (tipo === 'numero' && (!Number.isFinite(n1) || (op === 'entre' && !Number.isFinite(n2)))) return notaFiltro('Digite um número (ex.: 1.000 ou 12,5).', true);
    const alvo = textoDoFiltro(v1), lo = Math.min(n1, op === 'entre' ? n2 : n1), hi = Math.max(n1, op === 'entre' ? n2 : n1);
    const passa = v => {
        if (tipo === 'numero') { const n = numeroDe(v); return n != null && (op === 'maior' ? n >= n1 : op === 'menor' ? n <= n1 : n >= lo && n <= hi); }
        const t = textoDoFiltro(v);
        return op === 'igual' ? t === alvo : op === 'comeca' ? t.startsWith(alvo) : t.includes(alvo);
    };
    const passaFeicao = f => !!(f && f.geometry) && passa((f.properties.a || [])[i] ?? '');
    if (onde === 'tudo' && c.ladrilhos && c.ladrilhos.ids.length > LADRILHOS_PERGUNTA
        && !confirm(`${c.rotulo}: filtrar a cidade inteira lê os ${c.ladrilhos.ids.length} ladrilhos da camada (centenas de MB).\nNo computador leva uns 10 segundos; pela internet, alguns minutos. Continuar?`)) return;
    let achadas;
    notaFiltro('<i class="fa-solid fa-spinner fa-spin"></i> Procurando...');
    try {
        if (onde === 'tela') {
            const ret = retanguloDaTela();
            if (c.ladrilhos && ladrilhosEm(c, ret).length > LIMITE_LADRILHOS) return notaFiltro('Área visível grande demais para esta camada: aproxime o mapa ou escolha Camada inteira.', true);
            achadas = (await feicoesDaCamada(c, ret)).filter(f => passaFeicao(f) && tocaRetangulo(f, ret));
        } else achadas = c.ladrilhos                                       // em ladrilhos: filtra enquanto lê (só as achadas ficam na memória)
            ? await todasAsFeicoes(c, (a, t) => notaFiltro(`<i class="fa-solid fa-spinner fa-spin"></i> Lendo a camada: ${a} de ${t} ladrilhos...`), passaFeicao)
            : (await feicoesDaCamada(c)).filter(passaFeicao);
    } catch (e) { return notaFiltro('Não foi possível carregar a camada (conexão?).', true); }
    const nomeCampo = (c.rotulosCampos || c.campos)[i], formato = (c.formatos || [])[i];
    const fmtN = n => FORMATOS_NUMERICOS.has(formato) ? formatarValor(String(n), formato) : fmt(n, Number.isInteger(n) ? 0 : 2);   // com a unidade (m², m, R$)
    const valorTexto = tipo === 'texto' ? `"${v1}"` : op === 'entre' ? `${fmtN(lo)} e ${fmtN(hi)}` : fmtN(n1);
    filtroSig = { c, i, fs: achadas, texto: `${c.rotulo}: ${nomeCampo} ${opTexto.replace(/ \(.*\)/, '')} ${valorTexto}` };
    renderListaFiltro();                                           // a ordem da lista é a do desenho (os primeiros, se forem muitos)
    const cortou = desenharFiltro(), n = achadas.length;
    notaFiltro(`<b>${n.toLocaleString('pt-BR')}</b> ${n === 1 ? 'feição' : 'feições'} • ${escHtml(filtroSig.texto)} (${onde === 'tela' ? 'na área visível' : 'na camada inteira'}).`
        + (cortou ? ` No mapa, em amarelo, as ${MAX_DESENHO_FILTRO.toLocaleString('pt-BR')} primeiras formas da lista (refine o filtro para ver todas); a exportação leva todas.`
            : n ? ' Em amarelo no mapa.' : ''), false);
}
/* Os filtrados no mapa: amarelo, por cima das camadas e abaixo do destaque e do terreno (canvas: milhares sem travar).
   O preenchimento é opaco num painel com a transparência no painel inteiro: o que se sobrepõe não soma a cor (antes, as unidades
   de um condomínio, cada uma com o polígono do lote, empilhavam o amarelo até ficar sólido); a mesma forma é desenhada uma vez.
   Devolve se cortou em MAX_DESENHO_FILTRO formas */
function desenharFiltro() {
    if (!camadaFiltroMapa) {
        const fundo = map.createPane('filtroSigFundo');
        Object.assign(fundo.style, { zIndex: 384, opacity: 0.4, pointerEvents: 'none' });          // preenchimento, transparente por igual
        Object.assign(map.createPane('filtroSig').style, { zIndex: 385, pointerEvents: 'none' });   // contornos, linhas e pontos; acima das camadas (350/360) e dos rótulos (380)
        camadaFiltroMapa = L.layerGroup().addTo(map);
        camadaFiltroMapa.desenho = [L.canvas({ pane: 'filtroSigFundo', padding: 0.3 }), L.canvas({ pane: 'filtroSig', padding: 0.3 })];   // os mesmos a cada filtro
    }
    camadaFiltroMapa.clearLayers();
    if (!filtroSig || !filtroSig.fs.length) return false;
    const vistas = new Set(), formas = (filtroSig.ordem || filtroSig.fs).filter(f => {
        const k = f.geometry.type + (f.bbox ??= turf.bbox(f)).join();
        return !vistas.has(k) && vistas.add(k);
    });
    const fs = formas.slice(0, MAX_DESENHO_FILTRO), base = { interactive: false, pmIgnore: true, snapIgnore: true };
    const [rFundo, r] = camadaFiltroMapa.desenho;
    L.geoJSON({ type: 'FeatureCollection', features: fs.filter(f => /Polygon/.test(f.geometry.type)) }, { ...base, pane: 'filtroSigFundo', renderer: rFundo,
        style: { stroke: false, fillColor: '#FDE047', fillOpacity: 1 } }).addTo(camadaFiltroMapa);
    L.geoJSON({ type: 'FeatureCollection', features: fs }, { ...base, pane: 'filtroSig', renderer: r,
        style: f => /Line/.test(f.geometry.type) ? { color: '#FACC15', weight: 6, opacity: 0.95 } : { color: '#EAB308', weight: 3, opacity: 1, fill: false },
        pointToLayer: (ft, ll) => L.circleMarker(ll, { pane: 'filtroSig', renderer: r, interactive: false, radius: 8, color: '#A16207', weight: 2, fillColor: '#FDE047', fillOpacity: 0.9 })
    }).addTo(camadaFiltroMapa);
    return formas.length > MAX_DESENHO_FILTRO;
}
/* Lista: números do maior para o menor; textos em ordem alfabética do título; clique enquadra e destaca */
function renderListaFiltro() {
    const lista = controleFiltro('lista');
    if (!filtroSig) { lista.innerHTML = ''; return; }
    const { c, i, fs } = filtroSig, valor = f => (f.properties.a || [])[i] ?? '', formato = (c.formatos || [])[i];
    const titulo = f => tituloFeicao(c, f) || c.rotulo;
    if (campoNumerico(c, i)) {                                    // dezenas de milhares: a chave de cada uma calculada uma vez
        const n = new Map(fs.map(f => [f, numeroDe(valor(f)) ?? -Infinity]));
        filtroSig.ordem = [...fs].sort((p, q) => n.get(q) - n.get(p));
    } else {
        const t = new Map(fs.map(f => [f, String(titulo(f))])), col = new Intl.Collator('pt-BR', { numeric: true });
        filtroSig.ordem = [...fs].sort((p, q) => col.compare(t.get(p), t.get(q)));
    }
    lista.innerHTML = filtroSig.ordem.slice(0, MAX_LISTA_FILTRO).map((f, k) => `<button type="button" data-flt-item="${k}" title="Enquadrar no mapa">`
        + `<span>${escHtml(titulo(f))}</span><small>${escHtml(formatarValor(valor(f), formato) || valor(f))}</small></button>`).join('')
        + (fs.length > MAX_LISTA_FILTRO ? `<p class="flt-mais">… e mais ${(fs.length - MAX_LISTA_FILTRO).toLocaleString('pt-BR')} (todas em amarelo no mapa e na exportação).</p>` : '');
}
function enquadrarFiltro() {                                       // pela caixa de cada feição (sem criar milhares de camadas)
    if (!filtroSig || !filtroSig.fs.length) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    filtroSig.fs.forEach(f => { const [a, b, cx, d] = f.bbox ??= turf.bbox(f); x0 = Math.min(x0, a); y0 = Math.min(y0, b); x1 = Math.max(x1, cx); y1 = Math.max(y1, d); });
    if (Number.isFinite(x0)) map.fitBounds([[y0, x0], [y1, x1]], { padding: PADDING_MAPA, maxZoom: 18 });
}
function limparFiltro() {
    filtroSig = null;
    desenharFiltro(); renderListaFiltro(); notaFiltro('');
    destacarFeicao(null);
}
