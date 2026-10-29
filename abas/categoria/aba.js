/* UP! Urban Planning — cadastro da aba CATEGORIA DE USO: busca da categoria de uso do empreendimento e permissão na zona do imóvel.
   id: seção na página • ordemCalculo: ordem em que a aba calcula (o Imóvel antes; as outras usam o terreno)
   arquivos: código da aba, nesta pasta, na ordem de carregamento • estilos: CSS próprio da aba
   A tela (HTML) fica em tela.js. Para o cliente ter esta aba, ela precisa estar em cliente/cliente.js. */
'use strict';

ABA({
    chave: 'categoria', id: 'tab-categoria', rotulo: 'Categoria de Uso', icone: 'fa-list-check', ordemCalculo: 40,
    arquivos: ['categoria.js'],
    estilos: ['estilo.css']
});
