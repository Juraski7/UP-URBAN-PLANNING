/* UP! Urban Planning — cadastro da aba COMPARTIMENTOS: planta (PlantaLab) e compartimentos x Código de Obras: geometria, pé-direito, banheiros, aberturas, portas e desenho.
   id: seção na página • ordemCalculo: ordem em que a aba calcula (o Imóvel antes; as outras usam o terreno)
   arquivos: código da aba, nesta pasta, na ordem de carregamento • estilos: CSS próprio da aba
   A tela (HTML) fica em tela.js. Para o cliente ter esta aba, ela precisa estar em cliente/cliente.js. */
'use strict';

ABA({
    chave: 'compartimentos', id: 'tab-comodos', rotulo: 'Compartimentos', icone: 'fa-door-open', ordemCalculo: 30,
    arquivos: ['compartimentos.js'],
    estilos: ['estilo.css']
});
