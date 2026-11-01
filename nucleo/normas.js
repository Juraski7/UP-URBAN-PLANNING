/* UP! Urban Planning — janela NORMAS (botão da balança na barra do topo): as normas usadas (leis/<cidade>/normas.js),
   a situação de cada uma (a revisar / conferida), onde são usadas e o que alimentam (regras e tabelas).
   O número no botão é o de normas ainda a revisar. */
'use strict';

const dataBR = d => d ? d.split('-').reverse().join('/') : '';
function abrirNormas() {
    let dlg = $('dlg-normas');
    if (!dlg) {
        dlg = document.createElement('dialog');
        dlg.id = 'dlg-normas';
        dlg.className = 'dlg-normas no-print';
        dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-fechar]')) dlg.close(); });
        document.body.appendChild(dlg);
    }
    const pend = normasARevisar().length;
    dlg.innerHTML = `
        <div class="normas-cab"><b><i class="fa-solid fa-scale-balanced"></i> NORMAS USADAS (${NORMAS.length})</b>
            <span>${pend ? `${pend} a revisar` : 'todas conferidas'}</span><button type="button" data-fechar title="Fechar"><i class="fa-solid fa-xmark"></i></button></div>
        <p class="normas-ajuda">Quando uma norma mudar: atualize as regras e tabelas listadas nela e marque-a como conferida em <code>leis/${escHtml(CLIENTE.cidade)}/normas.js</code>.</p>
        <div class="normas-lista">${NORMAS.map(n => `
            <article class="norma ${n.situacao === 'conferida' ? 'ok' : 'pend'}">
                <header><b>${escHtml(n.nome)}</b>
                    <span class="norma-sit">${n.situacao === 'conferida' ? `CONFERIDA${n.revisadaEm ? ' EM ' + dataBR(n.revisadaEm) : ''}${n.revisor ? ' • ' + escHtml(n.revisor) : ''}` : 'A REVISAR'}</span></header>
                <div class="norma-lei">${escHtml(n.lei)}</div>
                <div><span>Onde:</span> ${escHtml(n.onde)}</div>
                ${n.regras.length ? `<div><span>Regras:</span> ${n.regras.map(r => `<code>${escHtml(r)}</code>`).join(' ')}</div>` : ''}
                ${n.tabelas.length ? `<div><span>Tabelas da planilha:</span> ${n.tabelas.map(t => `<code>${escHtml(t)}</code>`).join(' ')}</div>` : ''}
                ${n.obs ? `<div class="norma-obs">${escHtml(n.obs)}</div>` : ''}
            </article>`).join('')}</div>`;
    dlg.showModal();
}
(() => {
    const pend = normasARevisar().length, b = $('btn-normas');
    $('normas-qtd').textContent = pend || '';
    b.title = `Normas usadas: ${NORMAS.length}${pend ? ` • ${pend} a revisar` : ' • todas conferidas'}`;
    b.addEventListener('click', abrirNormas);
})();
