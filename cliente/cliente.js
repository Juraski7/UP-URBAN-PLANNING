/* UP! Urban Planning — CONFIGURAÇÃO DO CLIENTE
   Para montar a versão de outro cliente, altere só este arquivo.

   cidade: leis e tabelas usadas pelo sistema
           leis/<cidade>/   leitura das tabelas, regras (números da lei) e textos dos botões "i"
           dados/<cidade>/  tabelas geradas da planilha da cidade (ferramentas/gerar_dados.py)
   abas:   abas que o cliente recebe, na ordem em que aparecem na tela (cada uma é uma pasta em abas/).
           A aba IMÓVEL é obrigatória: traz os dados do terreno usados pelas outras e fica sempre em primeiro lugar.
           Abas disponíveis: imovel, compartimentos, empreendimento, implantacao, categoria, vagas
           (implantacao usa o quadro de áreas e os recuos da aba empreendimento: as duas vão juntas) */
'use strict';

const CLIENTE = {
    cidade: 'campo_grande',
    abas: ['imovel', 'compartimentos', 'empreendimento', 'implantacao', 'categoria', 'vagas']
};
