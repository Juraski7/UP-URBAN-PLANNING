/* UP! Urban Planning — impressão A4 (botão "Exportar Relatório")
   O fluxo é geral; cada aba cuida do que é seu pelos momentos de impressão (nucleo/sistema.js):
   prepararImpressao (ex.: o mapa espera o fundo carregar), preencherImpressao (cabeçalho do relatório),
   ajustarImpressao / aposImpressao e tituloImpressao (nome sugerido do PDF). */
'use strict';

const tituloOriginal = document.title;
function preencherImpressao() { chamar('preencherImpressao'); }
const tituloPdf = () => chamar('tituloImpressao').find(Boolean) || tituloOriginal;

window.addEventListener('beforeprint', () => { calcularTudo(); preencherImpressao(); chamar('ajustarImpressao'); document.title = tituloPdf(); });
window.addEventListener('afterprint', () => { document.title = tituloOriginal; chamar('aposImpressao'); });

/* Exportar: cada aba se prepara (o mapa espera o fundo carregar) e só então imprime */
let preparando = false;
async function imprimir() {
    if (preparando) return;
    preparando = true;
    const btn = $('btn-print');
    const original = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i><span class="hidden sm:inline">Preparando...</span>';
    try {
        await chamarEmSequencia('prepararImpressao');
        preencherImpressao();
        window.print();
    } finally {
        btn.disabled = false;
        btn.innerHTML = original;
        preparando = false;
    }
}
$('btn-print').addEventListener('click', imprimir);
