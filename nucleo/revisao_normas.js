/* UP! Urban Planning — MODO REVISÃO DE NORMAS (para conferir de qual lei sai cada número da tela)
   • Liga e desliga pelo botão da janela NORMAS (balança na barra do topo) ou pelo endereço com ?dev=1; fica lembrado neste
     navegador. Não aparece no relatório impresso.
   • Selo ⚖ em cada campo ligado a uma norma (leis/<cidade>/vinculos.js): verde = conferido, laranja = a revisar,
     vermelho = errado ou sem lei confirmada (norma 'planilha'). Campo de cálculo ainda sem norma: selo "+" apagado.
     Os selos ficam numa camada por cima da página (não mexem nos campos, que o recálculo reescreve).
   • Clique no selo: a FICHA do campo, com cada item de norma (lei, artigo, texto, valor aplicado hoje e de onde vem:
     regras.js, aba da planilha ou código). Dá para marcar conferido / errado com anotação, tirar um item e ligar o campo
     a outra norma (um item de normas.js ou uma referência nova).
   • As mudanças ficam num rascunho neste navegador até GRAVAR vinculos.js (permissão de gravar o arquivo, no Chrome/Edge;
     sem ela, o arquivo é baixado). Gravar dentro do projeto faz o Live Server recarregar a página.
   • Os números em si não mudam aqui: tabelas na planilha (ferramentas/gerar_dados.py) e o resto em leis/<cidade>/regras.js. */
'use strict';

const CHAVE_MODO_NORMAS = 'up-modo-normas', CHAVE_RASCUNHO_VINCULOS = 'up-vinculos-rascunho';
const SITUACOES_CAMPO = [['a revisar', 'A revisar'], ['conferido', 'Conferido'], ['errado', 'Errado']];
const vinculosDoArquivo = JSON.stringify(VINCULOS);
let vinculos = JSON.parse(vinculosDoArquivo), vinculosAlterados = false, rascunhoAntigo = null, modoNormas = false;
(() => {                                                       // rascunho de uma sessão anterior
    let r = null;
    try { r = JSON.parse(localStorage.getItem(CHAVE_RASCUNHO_VINCULOS) || 'null'); } catch (e) {}
    if (!r || !r.vinculos) return;
    if (r.base === vinculosDoArquivo) { vinculos = r.vinculos; vinculosAlterados = true; }
    else rascunhoAntigo = r;                                   // vinculos.js mudou desde o rascunho: pergunta antes de usar
})();

/* ---------- itens de norma ---------- */
const chaveItem = it => typeof it === 'string' ? it : `nova:${it.norma}:${it.ref}`;
function itemDaNorma(it) {
    if (typeof it !== 'string') {
        const n = NORMAS.find(x => x.id === it.norma);
        return { chave: chaveItem(it), norma: n, item: { ref: it.ref || 'a identificar', texto: it.texto || '' }, nova: true };
    }
    const [idNorma, idItem] = it.split('.'), n = NORMAS.find(x => x.id === idNorma);
    return { chave: it, norma: n, item: n && (n.itens || []).find(x => x.id === idItem) };
}
const situacaoDoItem = (v, chave) => ((v.revisao || {})[chave] || {}).situacao || 'a revisar';
/* Estado do campo, para a cor do selo: errado > conferido (todos) > sem lei > a revisar */
function estadoDoCampo(v) {
    const its = (v.itens || []).map(itemDaNorma), ss = its.map(i => situacaoDoItem(v, i.chave));
    if (!its.length) return 'vazio';
    if (ss.includes('errado')) return 'errado';
    if (ss.every(s => s === 'conferido')) return 'conferido';
    return its.some(i => i.norma && i.norma.id === 'planilha') ? 'semlei' : 'revisar';
}
/* Quantos campos usam o item (janela NORMAS) */
const camposDoItem = chave => Object.values(vinculos).filter(v => (v.itens || []).some(i => chaveItem(i) === chave)).length;

/* ---------- rascunho e gravação ---------- */
function guardarRascunho() {
    vinculosAlterados = JSON.stringify(vinculos) !== vinculosDoArquivo;
    try {
        if (vinculosAlterados) localStorage.setItem(CHAVE_RASCUNHO_VINCULOS, JSON.stringify({ base: vinculosDoArquivo, vinculos }));
        else localStorage.removeItem(CHAVE_RASCUNHO_VINCULOS);
    } catch (e) {}
    desenharSelos();
}
const CABECALHO_VINCULOS = `/* UP! Urban Planning — VÍNCULOS: de qual norma vem o valor de cada campo da tela (${CLIENTE.cidade})
   Gravado pelo modo REVISÃO DE NORMAS (botão da balança ou ?dev=1; nucleo/revisao_normas.js) e também editável à mão.
   Só dados (JSON): a página consegue regravar este arquivo inteiro.
     chave: id do elemento na tela (ex.: "calc-lazer-exigida")
     itens: itens de normas.js no formato "norma.item" (ex.: "louos.lazer"), ou uma referência nova ainda sem item:
            { "norma": "louos", "ref": "Art. 52", "texto": "o que diz" }
     revisao: por item, { "situacao": "conferido" | "errado" | "a revisar", "anotacao": "...", "em": "AAAA-MM-DD" } */
'use strict';
`;
/* Texto do arquivo: uma linha por campo, na ordem em que estão */
const textoVinculos = () => CABECALHO_VINCULOS + 'const VINCULOS = {\n'
    + Object.entries(vinculos).map(([k, v]) => ` ${JSON.stringify(k)}: ${JSON.stringify(v).replace(/^\{/, '{ ').replace(/\}$/, ' }').replace(/":/g, '": ').replace(/,"/g, ', "')}`).join(',\n')
    + '\n};\n';
let arquivoVinculos = null;                                    // arquivo escolhido na 1ª gravação desta sessão
async function gravarVinculos() {
    if (typeof alterado !== 'undefined' && alterado
        && !confirm('Gravar vinculos.js faz o Live Server recarregar a página, e o projeto aberto tem alterações não salvas. Gravar mesmo assim?')) return;
    const blob = new Blob([textoVinculos()], { type: 'text/javascript' });
    let gravado = false;
    if (window.showSaveFilePicker) {
        try {
            arquivoVinculos ||= await window.showSaveFilePicker({ suggestedName: 'vinculos.js', types: [{ description: 'Vínculos das normas', accept: { 'text/javascript': ['.js'] } }] });
            await gravarNoArquivo(arquivoVinculos, blob);          // nucleo/projeto.js
            gravado = true;
        } catch (err) {
            if (err && err.name === 'AbortError') return;
            console.warn('Gravar vinculos.js falhou:', err); arquivoVinculos = null;
        }
    }
    if (!gravado) baixarArquivo(blob, 'vinculos.js');
    try { localStorage.removeItem(CHAVE_RASCUNHO_VINCULOS); } catch (e) {}
    vinculosAlterados = false;
    aviso(gravado ? 'vinculos.js gravado.' : `vinculos.js baixado: copie-o para leis/${CLIENTE.cidade}/.`, 5000);
    desenharSelos();
}

/* ---------- selos sobre os campos ---------- */
const CAMPO_DE_CALCULO = /^(calc|txt|tab|rec|im-ex)-/;      // campos que podem receber norma (selo "+")
const ROTULO_ESTADO = { conferido: 'conferido', revisar: 'a revisar', errado: 'com item errado', semlei: 'sem lei confirmada', vazio: 'sem norma' };
const elementoVisivel = el => el && el.isConnected && el.getClientRects().length && el.closest('.tab-content:not(.hidden), dialog[open], body > :not(main)');
const ehBloco = el => ['TBODY', 'TABLE', 'IFRAME', 'UL', 'DIV'].includes(el.tagName);
let camadaSelos = null, quadroSelos = 0;
function desenharSelos() {
    if (!modoNormas) return;
    cancelAnimationFrame(quadroSelos);
    quadroSelos = requestAnimationFrame(() => {
        const vh = innerHeight, vw = innerWidth, html = [];
        const aba = document.querySelector('.tab-content:not(.hidden)');
        const ligados = Object.keys(vinculos), livres = aba ? [...aba.querySelectorAll('[id]')].filter(el => CAMPO_DE_CALCULO.test(el.id) && !vinculos[el.id]).map(el => el.id) : [];
        const selo = (id, extra) => {
            const el = document.getElementById(id);
            if (!elementoVisivel(el)) return;
            const r = el.getBoundingClientRect();
            if (r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) return;
            const bloco = ehBloco(el), x = bloco ? r.left + 4 : r.right - 9, y = bloco ? r.top - 2 : r.top + 1;
            html.push(`<button type="button" class="nrm-selo ${extra.cls}" data-nrm="${escHtml(id)}" style="left:${Math.round(x)}px;top:${Math.round(y)}px" title="${escHtml(extra.titulo)}">${extra.txt}</button>`);
        };
        ligados.forEach(id => { const e = estadoDoCampo(vinculos[id]);
            selo(id, { cls: 'nrm-' + e, txt: '⚖', titulo: `Normas deste campo: ${ROTULO_ESTADO[e]} (clique para ver e conferir)` }); });
        livres.forEach(id => selo(id, { cls: 'nrm-livre', txt: '+', titulo: 'Campo sem norma: clique para ligar a uma norma' }));
        camadaSelos.innerHTML = html.join('');
        renderBarraNormas(aba);
    });
}
/* Barra no rodapé: a revisão da aba aberta e os botões */
function renderBarraNormas(aba) {
    const ids = Object.keys(vinculos).filter(id => { const el = document.getElementById(id); return el && aba && aba.contains(el); });
    const conta = s => ids.filter(id => estadoDoCampo(vinculos[id]) === s).length;
    const nome = aba ? (abaDoId(aba.id) || {}).rotulo || '' : '';
    $('nrm-barra').innerHTML = `<b><i class="fa-solid fa-scale-balanced"></i> REVISÃO DE NORMAS</b>
        <span>${escHtml(nome)}: ${ids.length} campo(s) • <em class="nrm-conferido">✓ ${conta('conferido')}</em> • <em class="nrm-revisar">${conta('revisar')} a revisar</em>
            • <em class="nrm-semlei">${conta('semlei')} sem lei</em> • <em class="nrm-errado">✕ ${conta('errado')}</em></span>
        ${rascunhoAntigo ? '<button type="button" data-nrm-acao="rascunho">Rascunho antigo: aplicar</button><button type="button" data-nrm-acao="descartar">descartar</button>' : ''}
        <button type="button" data-nrm-acao="gravar" class="${vinculosAlterados ? 'pendente' : ''}" title="Grava as mudanças em leis/${escHtml(CLIENTE.cidade)}/vinculos.js">
            <i class="fa-solid fa-floppy-disk"></i> Gravar${vinculosAlterados ? ' (alterações não gravadas)' : ''}</button>
        <button type="button" data-nrm-acao="sair" title="Desligar o modo revisão de normas"><i class="fa-solid fa-xmark"></i> Sair</button>`;
}

/* ---------- ficha do campo ---------- */
let dlgNorma = null, campoAberto = null;
const hoje = () => new Date().toISOString().slice(0, 10);
function rotuloDoCampo(el) {
    const tr = el && el.closest('tr'), cel = tr && tr.querySelector('td, th');
    const t = cel && cel !== el && !cel.contains(el) ? cel.textContent : (el ? el.getAttribute('aria-label') || el.closest('[aria-label]')?.getAttribute('aria-label') : '');
    return String(t || '').replace(/\s+/g, ' ').trim();
}
function abrirFichaNorma(id) {
    campoAberto = id;
    if (!dlgNorma) {
        dlgNorma = document.createElement('dialog');
        dlgNorma.className = 'dlg-normas dlg-nrm no-print';
        document.body.appendChild(dlgNorma);
        dlgNorma.addEventListener('click', e => { if (e.target === dlgNorma || e.target.closest('[data-fechar]')) dlgNorma.close(); });
        dlgNorma.addEventListener('change', mudouFicha);
        dlgNorma.addEventListener('click', cliqueFicha);
        dlgNorma.addEventListener('close', desenharSelos);
    }
    renderFichaNorma();
    if (!dlgNorma.open) dlgNorma.showModal();
}
function renderFichaNorma() {
    const id = campoAberto, el = document.getElementById(id), v = vinculos[id] || { itens: [] };
    const valorTela = el ? el.textContent.replace(/\s+/g, ' ').trim().slice(0, 160) : '';
    const its = (v.itens || []).map(itemDaNorma);
    dlgNorma.innerHTML = `
        <div class="normas-cab"><b><i class="fa-solid fa-scale-balanced"></i> NORMAS DO CAMPO</b>
            <span>${escHtml(rotuloDoCampo(el) || id)}</span><button type="button" data-fechar title="Fechar"><i class="fa-solid fa-xmark"></i></button></div>
        <div class="nrm-campo"><div><span>Campo</span><code>${escHtml(id)}</code></div><div><span>Valor na tela</span><b>${escHtml(valorTela || '-')}</b></div></div>
        ${its.length ? its.map((i, k) => {
            const r = (v.revisao || {})[i.chave] || {}, n = i.norma, it = i.item;
            const origem = it ? [it.regra && 'regras.js: ' + it.regra, it.tabela && 'planilha: ' + it.tabela, it.codigo].filter(Boolean) : [];
            return `<article class="norma nrm-item ${situacaoDoItem(v, i.chave) === 'conferido' ? 'ok' : 'pend'}" data-k="${k}">
                <header><b>${escHtml(n ? n.nome : 'norma não encontrada: ' + i.chave)}</b>
                    <span class="norma-sit">${n ? (n.situacao === 'conferida' ? 'NORMA CONFERIDA' : 'NORMA A REVISAR') : ''}${i.nova ? ' • REFERÊNCIA NOVA' : ''}</span></header>
                ${n ? `<div class="norma-lei">${escHtml(n.lei)}</div>` : ''}
                ${it ? `<div><span>${escHtml(it.ref)}:</span> ${escHtml(it.texto)}</div>
                    ${i.nova ? '' : `<div><span>Valor aplicado hoje:</span> ${escHtml(valorDoItem(it))}</div>`}
                    ${origem.length ? `<div><span>De onde vem:</span> ${origem.map(o => `<code>${escHtml(o)}</code>`).join(' ')}</div>` : ''}` : '<div class="norma-obs">Item não existe em normas.js: confira o nome.</div>'}
                <div class="nrm-revisao">
                    <label>Este campo <select data-campo="situacao">${SITUACOES_CAMPO.map(([s, t]) => `<option value="${s}"${situacaoDoItem(v, i.chave) === s ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
                    ${r.em ? `<small>em ${escHtml(dataBR(r.em))}</small>` : ''}
                    <button type="button" data-nrm-tirar="${k}" title="Tirar este item do campo"><i class="fa-solid fa-link-slash"></i> tirar</button></div>
                <textarea data-campo="anotacao" rows="2" placeholder="Anotação (ex.: o certo é Art. 48, 2%)">${escHtml(r.anotacao || '')}</textarea>
            </article>`; }).join('')
        : '<p class="normas-ajuda">Este campo ainda não está ligado a nenhuma norma.</p>'}
        <div class="nrm-ligar">
            <b>Ligar a uma norma</b>
            <select id="nrm-norma"><option value="">norma...</option>${NORMAS.map(n => `<option value="${escHtml(n.id)}">${escHtml(n.nome)}</option>`).join('')}</select>
            <select id="nrm-item" disabled><option value="">item...</option></select>
            <div id="nrm-nova" hidden><input id="nrm-nova-ref" placeholder="Artigo / anexo (ex.: Art. 52, § 1º)"><input id="nrm-nova-texto" placeholder="O que diz"></div>
            <button type="button" data-nrm-acao="ligar" class="cu-btn cu-btn-verde"><i class="fa-solid fa-link"></i> Ligar</button>
        </div>`;
}
function mudouFicha(e) {
    const t = e.target, v = vinculos[campoAberto];
    if (t.id === 'nrm-norma') {
        const n = NORMAS.find(x => x.id === t.value), sel = $('nrm-item');
        sel.disabled = !n;
        sel.innerHTML = '<option value="">item...</option>' + (n ? (n.itens || []).map(it => `<option value="${escHtml(n.id + '.' + it.id)}">${escHtml(it.ref + ' — ' + it.texto).slice(0, 110)}</option>`).join('')
            + '<option value="nova">+ referência nova (artigo que ainda não está em normas.js)</option>' : '');
        $('nrm-nova').hidden = true;
        return;
    }
    if (t.id === 'nrm-item') { $('nrm-nova').hidden = t.value !== 'nova'; return; }
    const art = t.closest('[data-k]');
    if (!art || !v || !t.dataset.campo) return;
    const chave = chaveItem(v.itens[+art.dataset.k]);
    v.revisao = v.revisao || {};
    const r = v.revisao[chave] = { ...(v.revisao[chave] || {}), [t.dataset.campo]: t.value.trim(), em: hoje() };
    if (r.situacao === 'a revisar' && !r.anotacao) delete v.revisao[chave];
    if (!Object.keys(v.revisao).length) delete v.revisao;
    guardarRascunho();
    if (t.dataset.campo === 'situacao') renderFichaNorma();
}
function cliqueFicha(e) {
    const tirar = e.target.closest('[data-nrm-tirar]'), ligar = e.target.closest('[data-nrm-acao="ligar"]'), id = campoAberto;
    if (tirar) {
        const v = vinculos[id], chave = chaveItem(v.itens[+tirar.dataset.nrmTirar]);
        v.itens.splice(+tirar.dataset.nrmTirar, 1);
        if (v.revisao) delete v.revisao[chave];
        if (!v.itens.length) delete vinculos[id];
        guardarRascunho(); renderFichaNorma();
    }
    if (ligar) {
        const norma = $('nrm-norma').value, item = $('nrm-item').value;
        if (!norma || !item) return aviso('Escolha a norma e o item.');
        const novo = item === 'nova' ? { norma, ref: $('nrm-nova-ref').value.trim(), texto: $('nrm-nova-texto').value.trim() } : item;
        if (item === 'nova' && !novo.ref) return aviso('Informe o artigo da referência nova.');
        const v = vinculos[id] ||= { itens: [] };
        if (v.itens.some(i => chaveItem(i) === chaveItem(novo))) return aviso('Este item já está ligado ao campo.');
        v.itens.push(novo);
        guardarRascunho(); renderFichaNorma();
    }
}

/* ---------- ligar / desligar ---------- */
function ativarModoNormas(ligar) {
    modoNormas = ligar;
    try { localStorage.setItem(CHAVE_MODO_NORMAS, ligar ? '1' : '0'); } catch (e) {}
    document.body.classList.toggle('modo-normas', ligar);
    if (!camadaSelos) {
        camadaSelos = document.createElement('div');
        camadaSelos.id = 'nrm-camada'; camadaSelos.className = 'no-print';
        const barra = document.createElement('div');
        barra.id = 'nrm-barra'; barra.className = 'no-print';
        document.body.append(camadaSelos, barra);
        camadaSelos.addEventListener('click', e => { const b = e.target.closest('[data-nrm]'); if (b) abrirFichaNorma(b.dataset.nrm); });
        barra.addEventListener('click', e => {
            const a = e.target.closest('[data-nrm-acao]'), acao = a && a.dataset.nrmAcao;
            if (acao === 'gravar') gravarVinculos();
            if (acao === 'sair') ativarModoNormas(false);
            if (acao === 'rascunho') { vinculos = rascunhoAntigo.vinculos; rascunhoAntigo = null; guardarRascunho(); }
            if (acao === 'descartar') { rascunhoAntigo = null; guardarRascunho(); }
        });
    }
    camadaSelos.hidden = $('nrm-barra').hidden = !ligar;
    if (ligar) desenharSelos();
    const b = document.querySelector('[data-modo-normas]');
    if (b) b.textContent = ligar ? 'Desligar a revisão campo a campo' : 'Revisar campo a campo';
}
// os selos acompanham a página: rolagem, tamanho, troca de aba e recálculo (que pode mostrar ou esconder linhas)
['scroll', 'resize'].forEach(ev => window.addEventListener(ev, desenharSelos, { passive: true, capture: true }));
document.addEventListener('click', () => setTimeout(desenharSelos, 60));
setInterval(() => { if (modoNormas && !document.hidden) desenharSelos(); }, 1500);
// depois de cada recálculo (nucleo/sistema.js: calcularTudo chama atualizarPendencias no fim)
const atualizarPendenciasSemSelos = atualizarPendencias;
atualizarPendencias = itens => { atualizarPendenciasSemSelos(itens); desenharSelos(); };
window.addEventListener('sistema-pronto', () => {
    const peloEndereco = /[?&]dev=1\b/.test(location.search);
    let ligar = peloEndereco;
    try { ligar ||= localStorage.getItem(CHAVE_MODO_NORMAS) === '1'; } catch (e) {}
    if (ligar) ativarModoNormas(true);
    // ?dev=1 liga uma vez (e fica lembrado); sai do endereço para que, depois do Sair, recarregar não ligue de novo
    if (peloEndereco) history.replaceState(null, '', location.pathname + location.search.replace(/([?&])dev=1\b&?/, '$1').replace(/[?&]$/, '') + location.hash);
});
