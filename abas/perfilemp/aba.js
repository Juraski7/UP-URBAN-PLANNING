/* UP! Urban Planning — cadastro da aba PERFIL EMPREENDIMENTO: o empreendimento na área de estudo do Perfil Populacional
   (unidades, pessoas, faixas etárias, crianças para EMEI e EM, impacto na população e nos domicílios projetados).
   ordemCalculo: depois do Perfil Populacional (usa ctx.popProjeto). Para o cliente ter esta aba, ela precisa estar em cliente/cliente.js. */
'use strict';

ABA({
    chave: 'perfilemp', id: 'tab-perfilemp', rotulo: 'Perfil Empreendimento', icone: 'fa-house-user', ordemCalculo: 62,
    arquivos: ['perfilemp.js'],
    estilos: []
});
