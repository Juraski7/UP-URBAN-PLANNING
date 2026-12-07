/* UP! Urban Planning — CONFIGURAÇÃO DO CLIENTE
   Para montar a versão de outro cliente, altere só este arquivo.

   cidade: leis e tabelas usadas pelo sistema
           leis/<cidade>/   leitura das tabelas, regras (números da lei) e textos dos botões "i"
           dados/<cidade>/  tabelas geradas da planilha da cidade (ferramentas/gerar_dados.py)
   abas:   abas que o cliente recebe, na ordem em que aparecem no menu (cada uma é uma pasta em abas/).
           A aba IMÓVEL é obrigatória: traz os dados do terreno usados pelas outras; é carregada primeiro.
           Abas disponíveis: imovel, visualizador, populacao, perfilemp, equipamentos, compartimentos, empreendimento, implantacao, outorga, anexos, categoria, vagas, consulta
           (implantacao usa o quadro de áreas e os recuos da aba empreendimento: as duas vão juntas;
            visualizador é o mapa do Imóvel em tela grande: o mesmo mapa, o que se faz numa aparece na outra)
   abaInicial: aba em que o site abre (sem ela, ou se o cliente não tem essa aba, abre no Imóvel). Um projeto .jsk
           aberto depois continua indo para a aba em que foi salvo. */
'use strict';

const CLIENTE = {
    cidade: 'campo_grande',
    abas: ['visualizador', 'imovel', 'populacao', 'perfilemp', 'equipamentos', 'compartimentos', 'empreendimento', 'implantacao', 'outorga', 'anexos', 'categoria', 'vagas', 'consulta'],
    abaInicial: 'visualizador'
};
