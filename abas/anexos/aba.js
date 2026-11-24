/* UP! Urban Planning — cadastro da aba ANEXOS 8.1 E 8.2 (PDDUA): as tabelas da lei para consulta, como estão na planilha da
   cidade (dados/<cidade>/PDDUA_A81_* e PDDUA_A82_*), com as notas e a linha da zona do imóvel em destaque.
   id: seção na página • ordemCalculo: ordem em que a aba calcula (depois do Imóvel: usa a zona do imóvel)
   arquivos: código da aba, nesta pasta, na ordem de carregamento • estilos: CSS próprio da aba
   A tela (HTML) fica em tela.js. Para o cliente ter esta aba, ela precisa estar em cliente/cliente.js. */
'use strict';

ABA({
    chave: 'anexos', id: 'tab-anexos', rotulo: 'Anexos 8.1 e 8.2', icone: 'fa-table-list', ordemCalculo: 50,
    arquivos: ['anexos.js'],
    estilos: ['estilo.css']
});
