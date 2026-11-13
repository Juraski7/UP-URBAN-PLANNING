/* UP! Urban Planning — cadastro da aba EMPREENDIMENTO: quadro de áreas, índices (TO, CA, IE), recuos, OODC, vagas exigidas, bacia, faixa de acúmulo, resíduos e o resumo da análise.
   id: seção na página • ordemCalculo: ordem em que a aba calcula (o Imóvel antes; as outras usam o terreno)
   arquivos: código da aba, nesta pasta, na ordem de carregamento • estilos: CSS próprio da aba
   A tela (HTML) fica em tela.js. Para o cliente ter esta aba, ela precisa estar em cliente/cliente.js. */
'use strict';

ABA({
    chave: 'empreendimento', id: 'tab-empreendimento', rotulo: 'Empreendimento', icone: 'fa-building', ordemCalculo: 20,
    arquivos: ['quadro_areas.js', 'recuos.js', 'resumo.js', 'abrigo.js', 'acumulo.js', 'empreendimento.js'],
    estilos: ['estilo.css']
});
