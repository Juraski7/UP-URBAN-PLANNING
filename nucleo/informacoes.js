/* UP! Urban Planning — montagem das janelas de informação (botão "i") a partir dos textos da cidade
   (leis/<cidade>/informacoes.js, INFORMACOES). Não precisa alterar. */
'use strict';

/* =========================================================
   MONTAGEM DAS JANELAS (não precisa alterar)
   ========================================================= */
// texto de artigo com quebras de linha -> parágrafos; a 1ª linha (caput) em negrito
const artigoEmParagrafos = texto => String(texto).split('\n').map(l => l.trim()).filter(Boolean)
    .map((l, k) => `<p>${k ? escHtml(l) : `<b>${escHtml(l)}</b>`}</p>`).join('');

function tabelaInformacao({ larguras = [], colunas, linhas, regra }) {
    const aplicada = regra ? REGRA_APLICADA[regra]() : [];              // coluna REGRA APLICADA (leis/<cidade>/regras.js)
    return `<table class="co-info-tab">` +
        (larguras.length ? `<colgroup>${larguras.map(l => `<col style="width:${l}%">`).join('')}</colgroup>` : '') +
        `<tr>${colunas.map(c => `<th>${escHtml(c)}</th>`).join('')}</tr>` +
        linhas.map((l, i) => `<tr>${(regra ? [...l, aplicada[i] ?? '-'] : l).map(c => `<td>${escHtml(c)}</td>`).join('')}</tr>`).join('') + '</table>';
}

function montarInformacao(blocos) {
    return blocos.map(b => b.p ? `<p>${b.p}</p>`
        : b.fonte ? `<p class="info-fonte">${escHtml(b.fonte)}</p>`
        : b.img ? `<img src="${b.img}" alt="${escHtml(b.alt || '')}" loading="lazy" class="info-img">`
        : b.artigo ? artigoEmParagrafos(b.artigo)
        : b.tabela ? tabelaInformacao(b.tabela)
        : b.linha ? '<hr class="my-2">'
        : '').join('');
}
function initInformacoes() {
    for (const [id, blocos] of Object.entries(INFORMACOES)) {
        const el = document.getElementById(id);
        if (el) el.innerHTML = montarInformacao(blocos);
    }
}
