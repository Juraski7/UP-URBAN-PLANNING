/* UP! Urban Planning — cadastro da aba PERFIL POPULACIONAL: setores censitários do IBGE (2010 e 2022) num raio em volta do
   lote em análise, somados e projetados (método da planilha MS-CGR_BASE_2010_2022, aba AREA_DE_ESTUDO).
   id: seção na página • ordemCalculo: depois do Empreendimento (usa as UHs do projeto)
   arquivos: código da aba, nesta pasta • estilos: CSS próprio da aba
   A tela (HTML) fica em tela.js; os dados, em dados/<cidade>/censo/ (ferramentas/gerar_censo.py). Para o cliente ter esta aba,
   ela precisa estar em cliente/cliente.js. */
'use strict';

ABA({
    chave: 'populacao', id: 'tab-populacao', rotulo: 'Perfil Populacional', icone: 'fa-people-group', ordemCalculo: 60,
    arquivos: ['caminhada.js', 'populacao.js'],
    estilos: ['estilo.css']
});
