/* UP! Urban Planning — aba IMÓVEL: ANÁLISE E COMENTÁRIOS (depois do quadro INSERÇÃO DO IMÓVEL)
   Texto livre com formatação simples, como o de um e-mail (fonte, tamanho, negrito, itálico, sublinhado, cor, alinhamento,
   listas, recuo, citação, tachado, limpar formatação): arrazoamento, justificativas, análises técnicas.
   O texto (HTML limpo) vai no projeto em #inp-analise-comentarios; a caixa PDF do cabeçalho decide se sai no relatório
   (imovel.js, #inp-pdf-fora); vazio, não sai. */
'use strict';

const BARRA_ANALISE = [
    { sel: 'fontName', titulo: 'Fonte', opcoes: [['Sans Serif', 'Inter, Arial, sans-serif'], ['Serif', 'Georgia, "Times New Roman", serif'], ['Fixa', '"JetBrains Mono", Consolas, monospace']] },
    { sel: 'fontSize', titulo: 'Tamanho', opcoes: [['Pequeno', '2'], ['Normal', '3'], ['Grande', '4'], ['Enorme', '6']] },
    '|', { cmd: 'bold', icone: 'bold', titulo: 'Negrito (Ctrl+B)' }, { cmd: 'italic', icone: 'italic', titulo: 'Itálico (Ctrl+I)' },
    { cmd: 'underline', icone: 'underline', titulo: 'Sublinhado (Ctrl+U)' }, { cor: true, titulo: 'Cor do texto' },
    '|', { cmd: 'justifyLeft', icone: 'align-left', titulo: 'Alinhar à esquerda' }, { cmd: 'justifyCenter', icone: 'align-center', titulo: 'Centralizar' },
    { cmd: 'justifyRight', icone: 'align-right', titulo: 'Alinhar à direita' }, { cmd: 'justifyFull', icone: 'align-justify', titulo: 'Justificar' },
    '|', { cmd: 'insertOrderedList', icone: 'list-ol', titulo: 'Lista numerada' }, { cmd: 'insertUnorderedList', icone: 'list-ul', titulo: 'Lista com marcadores' },
    { cmd: 'outdent', icone: 'outdent', titulo: 'Diminuir recuo' }, { cmd: 'indent', icone: 'indent', titulo: 'Aumentar recuo' },
    { cmd: 'formatBlock', valor: 'blockquote', icone: 'quote-right', titulo: 'Citação' },
    '|', { cmd: 'strikeThrough', icone: 'strikethrough', titulo: 'Tachado' }, { cmd: 'removeFormat', icone: 'text-slash', titulo: 'Remover formatação' }
];
const ESTADO_ANALISE = ['bold', 'italic', 'underline', 'strikeThrough', 'insertOrderedList', 'insertUnorderedList', 'justifyCenter', 'justifyRight', 'justifyFull'];

/* HTML limpo: só as marcas da barra (projeto aberto ou texto colado de outro lugar não traz script, eventos, estilos de fora) */
const TAGS_ANALISE = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'FONT', 'SPAN', 'DIV', 'P', 'BR', 'UL', 'OL', 'LI', 'BLOCKQUOTE']);
const FORA_ANALISE = new Set(['SCRIPT', 'STYLE', 'META', 'LINK', 'TITLE', 'HEAD', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'TEMPLATE', 'XML']);
function limparHtmlAnalise(html) {
    const doc = new DOMParser().parseFromString(`<div>${html || ''}</div>`, 'text/html'), raiz = doc.body.firstChild;
    const limpar = no => [...no.childNodes].forEach(f => {
        if (f.nodeType === 3) return;
        if (f.nodeType !== 1 || FORA_ANALISE.has(f.tagName)) return f.remove();
        limpar(f);
        if (!TAGS_ANALISE.has(f.tagName)) return f.replaceWith(...f.childNodes);           // outras marcas: fica só o texto
        const alinhar = /text-align:\s*(left|center|right|justify)/i.exec(f.getAttribute('style') || ''), cor = /(?:^|;)\s*color:\s*([#\w(),.\s%]+)/i.exec(f.getAttribute('style') || '');
        const manter = f.tagName === 'FONT' ? ['face', 'size', 'color'].map(a => [a, f.getAttribute(a)]).filter(([, v]) => v && /^[\w\s#,."'-]+$/.test(v))
            : f.tagName === 'OL' && /^\d+$/.test(f.getAttribute('start') || '') ? [['start', f.getAttribute('start')]] : [];      // numeração seguida
        [...f.attributes].forEach(a => f.removeAttribute(a.name));
        manter.forEach(([a, v]) => f.setAttribute(a, v));
        const estilo = [alinhar && 'text-align:' + alinhar[1], cor && /^[#\w(),.\s%]+$/.test(cor[1]) && 'color:' + cor[1].trim()].filter(Boolean).join(';');
        if (estilo) f.setAttribute('style', estilo);
    });
    limpar(raiz);
    return raiz.innerHTML;
}

/* Numeração seguida (1, 2, 3...): uma lista numerada continua a anterior quando entre elas só há marcadores e linhas em
   branco; depois de um parágrafo com texto, recomeça do 1. Vai no HTML (start), então sai igual no PDF e no projeto */
function numerarListasAnalise() {
    let n = 0, ant = null;
    [...textoAnalise().querySelectorAll('ol')].filter(ol => !ol.parentElement.closest('li')).forEach(ol => {
        if (ant) {
            const r = document.createRange(); r.setStartAfter(ant); r.setEndBefore(ol);
            const entre = r.cloneContents(); entre.querySelectorAll('ul').forEach(u => u.remove());
            if (entre.textContent.trim()) n = 0;
        }
        if (n) ol.setAttribute('start', n + 1); else ol.removeAttribute('start');
        n += ol.querySelectorAll(':scope > li').length; ant = ol;
    });
}
let selecaoAnalise = null;                                     // a seleção no texto, para os menus (que tiram o foco)
const textoAnalise = () => $('analise-texto');
function guardarAnalise() {
    const ed = textoAnalise(), vazio = !ed.textContent.trim() && !ed.querySelector('li');
    numerarListasAnalise();
    $('inp-analise-comentarios').value = vazio ? '' : limparHtmlAnalise(ed.innerHTML);
    ed.closest('.analise-bloco').classList.toggle('vazio', vazio);
    verificarAlteracao();
}
function comandoAnalise(cmd, valor = null) {
    const ed = textoAnalise();
    ed.focus();
    if (selecaoAnalise) { const s = getSelection(); s.removeAllRanges(); s.addRange(selecaoAnalise); }
    document.execCommand('styleWithCSS', false, false);
    document.execCommand(cmd, false, cmd === 'formatBlock' && document.queryCommandValue('formatBlock') === valor ? 'div' : valor);  // citação: liga / desliga
    guardarAnalise(); estadoBarraAnalise();
}
function estadoBarraAnalise() {
    document.querySelectorAll('#analise-barra [data-cmd]').forEach(b => {
        let on = false;
        try { on = ESTADO_ANALISE.includes(b.dataset.cmd) && document.queryCommandState(b.dataset.cmd); } catch (e) {}
        b.classList.toggle('on', on);
    });
}
function montarEditorAnalise() {
    const barra = $('analise-barra'), ed = textoAnalise();
    if (!barra) return;
    barra.innerHTML = BARRA_ANALISE.map(b => b === '|' ? '<span class="editor-sep"></span>'
        : b.sel ? `<select data-sel="${b.sel}" title="${b.titulo}" aria-label="${b.titulo}" data-nao-salvar><option value="">${b.titulo}</option>${b.opcoes.map(([t, v]) => `<option value="${escHtml(v)}">${t}</option>`).join('')}</select>`
        : b.cor ? `<label class="editor-cor" title="${b.titulo}"><i class="fa-solid fa-font"></i><input type="color" value="#C1121F" data-nao-salvar aria-label="${b.titulo}"></label>`
        : `<button type="button" data-cmd="${b.cmd}"${b.valor ? ` data-valor="${b.valor}"` : ''} title="${b.titulo}" aria-label="${b.titulo}"><i class="fa-solid fa-${b.icone}"></i></button>`).join('');
    barra.addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });   // o botão não tira a seleção do texto
    barra.addEventListener('click', e => { const b = e.target.closest('button[data-cmd]'); if (b) comandoAnalise(b.dataset.cmd, b.dataset.valor || null); });
    barra.addEventListener('change', e => {
        const t = e.target;
        if (t.dataset.sel) { if (t.value) comandoAnalise(t.dataset.sel, t.value); t.value = ''; }
        else if (t.type === 'color') comandoAnalise('foreColor', t.value);
    });
    document.addEventListener('selectionchange', () => {
        const s = getSelection();
        if (s.rangeCount && ed.contains(s.anchorNode)) { selecaoAnalise = s.getRangeAt(0).cloneRange(); estadoBarraAnalise(); }
    });
    ed.addEventListener('input', guardarAnalise);
    ed.addEventListener('paste', e => {                        // colado de outro lugar (Word, e-mail, site): só a formatação da barra
        const html = e.clipboardData && e.clipboardData.getData('text/html');
        if (!html) return;
        e.preventDefault();
        document.execCommand('insertHTML', false, limparHtmlAnalise(html));
    });
    carregarAnalise();
}
/* Projeto aberto: o texto volta (limpo) para o editor */
function carregarAnalise() {
    const ed = textoAnalise();
    if (!ed) return;
    ed.innerHTML = limparHtmlAnalise($('inp-analise-comentarios').value);
    numerarListasAnalise();                                    // projetos salvos antes da numeração seguida
    ed.closest('.analise-bloco').classList.toggle('vazio', !ed.textContent.trim() && !ed.querySelector('li'));
}
