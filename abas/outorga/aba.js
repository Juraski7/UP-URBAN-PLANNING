/* UP! Urban Planning — cadastro da aba OUTORGA ONEROSA: OODC (LC 469/2022) e, em criação, OOAUS.
   id: seção na página • ordemCalculo: ordem em que a aba calcula (depois do Empreendimento: usa a área construída do quadro de áreas)
   arquivos: código da aba, nesta pasta, na ordem de carregamento • estilos: CSS próprio da aba
   A tela (HTML) fica em tela.js; a conta da OODC, em nucleo/outorga.js. Para o cliente ter esta aba, ela precisa estar em cliente/cliente.js. */
'use strict';

ABA({
    chave: 'outorga', id: 'tab-outorga', rotulo: 'Outorga Onerosa', icone: 'fa-hand-holding-dollar', ordemCalculo: 25,
    arquivos: ['oodc.js'],
    estilos: ['estilo.css']
});
