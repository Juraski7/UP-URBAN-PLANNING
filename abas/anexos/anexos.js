/* UP! Urban Planning — aba ANEXOS 8.1 E 8.2 (PDDUA): as tabelas como estão na planilha da cidade (window.TABELAS, as mesmas
   que leis/<cidade>/tabelas.js interpreta), para consulta. A última linha de cada tabela, que começa com "(", traz as notas:
   vão para baixo do cartão (as do Anexo 8.2 uma vez só, embaixo dos recuos). A linha da zona do imóvel (zonaDoImovel, com o
   enquadramento do Decreto 15.123/2022) fica em destaque. */
'use strict';

const ANEXOS_TABELAS = [
    ['anx-tab-81', 'PDDUA_A81_CATEGORIA_USO', 'anx-notas-81'],
    ['anx-tab-82-indices', 'PDDUA_A82_INDICES_URBANISTICOS', 'anx-notas-82'],
    ['anx-tab-82-lotes', 'PDDUA_A82_LOTES_MINIMOS', 'anx-notas-82'],
    ['anx-tab-82-recuos', 'PDDUA_A82_RECUOS_MINIMOS', 'anx-notas-82']
];
const anxEhNota = r => String(r[0] ?? '').trimStart().startsWith('(');
const anxChave = z => String(z || '').trim().toUpperCase();
// "COEFICIENTE DE APROVEITAMENTO MÍNIMO - Camin" -> "Coeficiente de aproveitamento mínimo (Camin)"; "ZONA_URBANA" -> "Zona"
function anxTitulo(c) {
    const t = String(c).replace(/\s+/g, ' ').trim();
    if (/^ZONA/i.test(t)) return 'Zona';
    const [texto, sigla] = t.split(/\s+-\s+/);
    const frase = texto.charAt(0).toUpperCase() + texto.slice(1).toLowerCase();
    return sigla ? `${frase} (${sigla})` : frase;
}
// referência às notas ("(1)", "(**)") em destaque; o texto mantém as quebras de linha (CSS); lista de categorias (8.1): "A1,A2" -> "A1, A2"
// (no 8.2 a vírgula é decimal)
const anxCelula = (v, lista) => escHtml(String(v ?? '').trim().replace(lista ? /\s*,\s*/g : /$^/, ', ')).replace(/\s*(\((?:\d+|\*+)\))/g, ' <span class="anx-ref">$1</span>');

function montarAnexos() {
    const notas = {};
    ANEXOS_TABELAS.forEach(([idTab, aba, idNotas]) => {
        const T = (window.TABELAS || {})[aba];
        if (!T) return html(idTab, `<p class="anx-falta">Tabela ${aba} não carregada.</p>`);
        const linhas = T.linhas.filter(r => !anxEhNota(r));
        T.linhas.filter(anxEhNota).forEach(r => String(r[0]).split('\n').map(l => l.trim()).filter(Boolean)
            .forEach(l => { (notas[idNotas] ??= []).includes(l) || notas[idNotas].push(l); }));
        html(idTab, `<table class="anx-tabela"><thead><tr>${T.colunas.map(c => `<th>${escHtml(anxTitulo(c))}</th>`).join('')}</tr></thead>
            <tbody>${linhas.map(r => `<tr data-zona="${escHtml(anxChave(r[0]))}">${r.map((v, i) => i ? `<td>${anxCelula(v, aba === 'PDDUA_A81_CATEGORIA_USO')}</td>` : `<th scope="row">${escHtml(String(v).trim())}</th>`).join('')}</tr>`).join('')}</tbody></table>`);
    });
    Object.entries(notas).forEach(([id, l]) => html(id, l.map(n => `<p>${escHtml(n).replace(/^(\((?:\d+|\*+)\))/, '<b>$1</b>')}</p>`).join('')));
}

/* destaca a linha da zona do imóvel em todas as tabelas (só percorre o DOM quando a zona muda) */
let ultimaZonaAnx = null;
function destacarZonaAnexos(ctx) {
    const zona = ctx && 'zona' in ctx ? ctx.zona : (typeof zonaDoImovel === 'function' ? (zonaDoImovel() || {}).zona : null);
    const k = zona ? anxChave(zona) : '';
    if (k === ultimaZonaAnx) return;
    ultimaZonaAnx = k;
    let achou = 0;
    document.querySelectorAll('#tab-anexos tr[data-zona]').forEach(tr => { const s = !!k && tr.dataset.zona === k; tr.classList.toggle('anx-zona-imovel', s); achou += s; });
    txt('txt-anx-zona', !zona ? 'Informe o bairro na aba Imóvel para destacar a zona.'
        : achou ? `Zona do imóvel: ${zona} (linha em destaque)` : `Zona do imóvel: ${zona} (sem linha própria nestas tabelas)`);
}

MODULO('anexos', {
    iniciar() {
        montarAnexos();
        document.querySelector('#tab-anexos .anx-menu').addEventListener('click', e => {      // atalhos: rola até o cartão
            const b = e.target.closest('[data-anx-ir]');
            if (b) $(b.dataset.anxIr).scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
    },
    calcular(ctx) { destacarZonaAnexos(ctx); return []; }
});
