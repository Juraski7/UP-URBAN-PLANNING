/* UP! Urban Planning — cadastro da aba ESTUDO DE MASSAS (antes Implantação; ids internos continuam 'implantacao'): o GERADOR DE VAGAS E BLOCOS (pasta gerador/) sobre o terreno.
   id: seção na página • ordemCalculo: ordem em que a aba calcula (depois do Empreendimento: usa as UHs, as tipologias,
   os recuos e as exigências de vagas e lazer) • arquivos: código da aba, nesta pasta, na ordem de carregamento • estilos: CSS próprio
   O gerador abre numa moldura (implantacao.js faz a ponte). A tela (HTML) fica em tela.js. Para o cliente ter esta aba, ela precisa estar em cliente/cliente.js, junto com a aba empreendimento. */
'use strict';

ABA({
    chave: 'implantacao', id: 'tab-implantacao', rotulo: 'Estudo de Massas', icone: 'fa-object-group', ordemCalculo: 30,
    arquivos: ['implantacao.js'],
    estilos: ['estilo.css']
});
