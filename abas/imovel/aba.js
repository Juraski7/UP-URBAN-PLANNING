/* UP! Urban Planning — cadastro da aba IMÓVEL: ficha do imóvel, zoneamento do bairro, mapa (com as camadas da cidade e a INSERÇÃO DO IMÓVEL), medições e desenho por descrição. OBRIGATÓRIA: as outras abas usam o terreno e o zoneamento.
   id: seção na página • ordemCalculo: ordem em que a aba calcula (o Imóvel antes; as outras usam o terreno)
   arquivos: código da aba, nesta pasta, na ordem de carregamento • estilos: CSS próprio da aba
   A tela (HTML) fica em tela.js. Para o cliente ter esta aba, ela precisa estar em cliente/cliente.js. */
'use strict';

ABA({
    chave: 'imovel', id: 'tab-basico', rotulo: 'Imóvel', icone: 'fa-map-location-dot', ordemCalculo: 10,
    arquivos: ['zoneamento.js', 'mapa.js', 'medicao.js', 'terrenos.js', 'camadas.js', 'desenho.js', 'analise.js', 'imovel.js'],
    estilos: ['estilo.css']
});
