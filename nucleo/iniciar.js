/* UP! Urban Planning — inicialização (último arquivo carregado por nucleo/carregar.js) */
'use strict';

mostrarAvisosTabelas();          // tabela da lei com problema de leitura: aviso no topo (nucleo/leitura.js)
initInformacoes();               // textos dos botões "i" (leis/<cidade>/informacoes.js)
buildSelects();
initCombos();
chamar('iniciar');
calcularTudo();
chamar('pronto');
// aba em que o site abre (cliente/cliente.js, abaInicial); a primeira carregada (o Imóvel) já está aberta
const abaInicial = ABAS_CADASTRO.find(a => a.chave === CLIENTE.abaInicial);
if (abaInicial && abaInicial !== ABAS_CADASTRO[0]) openTab(abaInicial.id);
ready = true;
preencherImpressao();
snapshotSalvo = snapshotAtual();
atualizarStatusJsk();
window.SISTEMA_PRONTO = true;    // sistema montado (usado pelos testes e por quem precisar esperar a montagem)
window.dispatchEvent(new Event('sistema-pronto'));
