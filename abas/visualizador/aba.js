/* UP! Urban Planning — cadastro da aba VISUALIZADOR: o mapa da aba Imóvel em tela de SIG (busca, camadas com opacidade,
   identificar todas as camadas do ponto, escala e coordenada UTM). Não tem mapa próprio: ao abrir a aba, o bloco do mapa do
   Imóvel (mapa, ferramentas e tabela TERRENOS) e o painel de camadas vêm para cá e voltam quando o Imóvel é aberto. Por
   isso o que se faz aqui já está no Imóvel (e no relatório). Depende da aba Imóvel.
   id: seção na página • ordemCalculo: antes do Imóvel (na impressão, volta para o Imóvel antes de ele preparar o mapa)
   arquivos: código da aba, nesta pasta • estilos: CSS próprio da aba
   A tela (HTML) fica em tela.js. Para o cliente ter esta aba, ela precisa estar em cliente/cliente.js. */
'use strict';

ABA({
    chave: 'visualizador', id: 'tab-visualizador', rotulo: 'Visualizador', icone: 'fa-map', ordemCalculo: 5,
    arquivos: ['visualizador.js', 'exportar.js', 'filtro.js'],
    estilos: ['estilo.css']
});
