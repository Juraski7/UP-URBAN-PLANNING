/* UP! Urban Planning — inicialização (último arquivo carregado por nucleo/carregar.js) */
'use strict';

mostrarAvisosTabelas();          // tabela da lei com problema de leitura: aviso no topo (nucleo/leitura.js)
initInformacoes();               // textos dos botões "i" (leis/<cidade>/informacoes.js)
buildSelects();
initCombos();
chamar('iniciar');
calcularTudo();
chamar('pronto');
ready = true;
preencherImpressao();
snapshotSalvo = snapshotAtual();
atualizarStatusJsk();
window.SISTEMA_PRONTO = true;    // sistema montado (usado pelos testes e por quem precisar esperar a montagem)
window.dispatchEvent(new Event('sistema-pronto'));
