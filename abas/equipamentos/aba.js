/* UP! Urban Planning — cadastro da aba EQUIPAMENTOS: as unidades de saúde, educação, lazer e assistência social no raio do Perfil
   Populacional e as tabelas 3, 4 e 5 de educação do EIV (planilha MS-CGR_BASE_2010_2022, aba TABELAS_EIV).
   ordemCalculo: depois do Perfil Populacional (raio e crianças do empreendimento). Para o cliente ter esta aba, ela precisa estar em cliente/cliente.js. */
'use strict';

ABA({
    chave: 'equipamentos', id: 'tab-equipamentos', rotulo: 'Equipamentos', icone: 'fa-school', ordemCalculo: 70,
    arquivos: ['equipamentos.js'],
    estilos: ['estilo.css']
});
