/* UP! Urban Planning — janela NORMAS (botão da balança na barra do topo): as normas usadas (leis/<cidade>/normas.js),
   a situação de cada uma (a revisar / conferida), onde são usadas e o que alimentam (regras e tabelas).
   O número no botão é o de normas ainda a revisar. */
'use strict';

const dataBR = d => d ? d.split('-').reverse().join('/') : '';
// valor aplicado hoje (lido do código); aba da planilha ou bloco com problema: "não lido"
const valorDoItem = i => { if (!i.valor) return i.tabela ? 'tabela da planilha' : '-'; try { return i.valor(); } catch (e) { return 'não lido'; } };
function abrirNormas() {
    let dlg = $('dlg-normas');
    if (!dlg) {
        dlg = document.createElement('dialog');
        dlg.id = 'dlg-normas';
        dlg.className = 'dlg-normas no-print';
        dlg.addEventListener('click', e => {
            if (e.target === dlg || e.target.closest('[data-fechar]')) dlg.close();
            if (e.target.closest('[data-modo-normas]') && typeof ativarModoNormas === 'function') { ativarModoNormas(!modoNormas); dlg.close(); }   // nucleo/revisao_normas.js
        });
        document.body.appendChild(dlg);
    }
    const pend = normasARevisar().length;
    dlg.innerHTML = `
        <div class="normas-cab"><b><i class="fa-solid fa-scale-balanced"></i> NORMAS USADAS (${NORMAS.length})</b>
            <span>${pend ? `${pend} a revisar` : 'todas conferidas'}</span>
            <button type="button" class="normas-modo" data-modo-normas title="Selo ⚖ em cada campo da tela: de qual norma vem o valor, conferir e ligar normas (também pelo endereço com ?dev=1)">${typeof modoNormas !== 'undefined' && modoNormas ? 'Desligar a revisão campo a campo' : 'Revisar campo a campo'}</button>
            <button type="button" data-fechar title="Fechar"><i class="fa-solid fa-xmark"></i></button></div>
        <p class="normas-ajuda">Cada norma lista as regras que o sistema aplica, com o valor de hoje. Quando uma norma mudar: atualize os itens dela
            (<code>regras.js</code> e a planilha) e marque-a como conferida em <code>leis/${escHtml(CLIENTE.cidade)}/normas.js</code>.
            Referência <b>a identificar</b>: a regra é aplicada, mas o artigo ou item ainda não foi conferido.</p>
        <div class="normas-lista">${NORMAS.map(n => `
            <article class="norma ${n.situacao === 'conferida' ? 'ok' : 'pend'}">
                <header><b>${escHtml(n.nome)}</b>
                    <span class="norma-sit">${n.situacao === 'conferida' ? `CONFERIDA${n.revisadaEm ? ' EM ' + dataBR(n.revisadaEm) : ''}${n.revisor ? ' • ' + escHtml(n.revisor) : ''}` : 'A REVISAR'}</span></header>
                <div class="norma-lei">${escHtml(n.lei)}</div>
                <div><span>Onde:</span> ${escHtml(n.onde)}</div>
                ${(n.itens || []).length ? `<div class="norma-itens"><table>
                    <thead><tr><th>REFERÊNCIA</th><th>REGRA</th><th>VALOR APLICADO</th><th>NO SISTEMA</th></tr></thead>
                    <tbody>${n.itens.map(i => `<tr><td class="${/identificar/.test(i.ref) ? 'norma-ref-falta' : ''}">${escHtml(i.ref)}</td><td>${escHtml(i.texto)}</td>
                        <td>${escHtml(valorDoItem(i))}</td><td>${[i.regra && 'regras.js: ' + i.regra, i.tabela && 'planilha: ' + i.tabela, i.codigo].filter(Boolean).map(s => `<code>${escHtml(s)}</code>`).join(' ')}
                            ${typeof camposDoItem === 'function' ? `<span class="norma-campos">${(c => c ? c + (c === 1 ? ' campo na tela' : ' campos na tela') : 'nenhum campo na tela')(camposDoItem(n.id + '.' + i.id))}</span>` : ''}</td></tr>`).join('')}</tbody>
                </table></div>` : ''}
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
