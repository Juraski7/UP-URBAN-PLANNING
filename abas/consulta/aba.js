/* UP! Urban Planning — cadastro da aba CONSULTA: consultas a bases públicas. Por enquanto, CNPJ (CNPJá: Receita Federal,
   Simples Nacional, sócios, atividades e, com a API comercial, inscrições estaduais).
   Não entra no cálculo do projeto (nada vai para o .jsk); imprime a ficha consultada, se a impressão for feita nesta aba.
   id: seção na página • ordemCalculo: depois das outras • arquivos: código da aba • estilos: CSS próprio da aba
   A tela (HTML) fica em tela.js. Para o cliente ter esta aba, ela precisa estar em cliente/cliente.js. */
'use strict';

ABA({
    chave: 'consulta', id: 'tab-consulta', rotulo: 'Consulta', icone: 'fa-magnifying-glass', ordemCalculo: 90,
    arquivos: ['consulta.js'],
    estilos: ['estilo.css']
});
