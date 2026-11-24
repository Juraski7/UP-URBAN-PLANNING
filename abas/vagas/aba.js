/* UP! Urban Planning — cadastro da aba VAGAS: referência do número mínimo de vagas por atividade.
   id: seção na página • ordemCalculo: ordem em que a aba calcula (o Imóvel antes; as outras usam o terreno)
   arquivos: código da aba, nesta pasta, na ordem de carregamento • estilos: CSS próprio da aba
   A tela (HTML) fica em tela.js. Para o cliente ter esta aba, ela precisa estar em cliente/cliente.js. */
'use strict';

ABA({
    chave: 'vagas', id: 'tab-vagas', rotulo: 'Vagas', icone: 'fa-square-parking', ordemCalculo: 50,
    arquivos: ['vagas.js'],
    estilos: ['estilo.css']
});
