/* UP! Urban Planning — NORMAS usadas pelo sistema em Campo Grande/MS: o mapa para revisar e atualizar.
   Cada norma diz o que ela alimenta no sistema:
     regras:  blocos de leis/campo_grande/regras.js (os números verificados)
     tabelas: abas da planilha _apoio/TABELAS.xlsx (geradas em dados/campo_grande/ por ferramentas/gerar_dados.py)
     onde:    telas e verificações que usam a norma
   Mudou uma norma? Abra a entrada dela aqui, atualize as regras e tabelas listadas, e então marque
   situacao: 'conferida', revisadaEm: 'AAAA-MM-DD' e quem revisou. Enquanto a situação for 'a revisar', o sistema avisa
   (botão de normas na barra do topo e, onde houver, a etiqueta "A VALIDAR" na tela). */
'use strict';

const NORMAS = [
    {
        id: 'pddua', nome: 'PDDUA - Plano Diretor de Desenvolvimento Urbano Ambiental', lei: 'LC 341/2018 e suas alterações',
        situacao: 'a revisar', revisadaEm: '', revisor: '',
        onde: 'Imóvel: região urbana do bairro (aba BAIRROS: confirmar a lei da divisão em regiões), macrozona, zona urbana, zona ambiental, TRA, categorias de uso na zona, índices (TO, CA, IE), lote mínimo e recuos • Empreendimento: TO, CA, IE, recuos, permeabilidade e altura',
        regras: ['PERMEABILIDADE', 'ALTURA'],
        tabelas: ['BAIRROS', 'PDDUA_A52_MACROZONA_URBANA', 'PDDUA_A6_ZONAS_URBANAS', 'PDDUA_A7_ZONAS_AMBIENTAIS', 'PDDUA_A71_TRA', 'PDDUA_A81_CATEGORIA_USO',
                  'PDDUA_A82_INDICES_URBANISTICOS', 'PDDUA_A82_LOTES_MINIMOS', 'PDDUA_A82_RECUOS_MINIMOS', 'REFERENCIAS']
    },
    {
        id: 'louos', nome: 'LOUOS - Lei de Ordenamento do Uso e da Ocupação do Solo', lei: 'LC 205/2012 e suas alterações',
        situacao: 'a revisar', revisadaEm: '', revisor: '',
        onde: 'Categoria de Uso e compatibilidade locacional (via mínima e UHs por largura do viário) • Empreendimento: área de lazer, compensação da permeabilidade e vagas',
        regras: ['UHS_VIA', 'VIA_MINIMA', 'LAZER', 'PERMEABILIDADE'],
        tabelas: ['LOUOS_AIV_CAT_USO', 'LOUOS_AV_COMP_LOCACIONAL', 'LOUOS_AVI_VAGAS']
    },
    {
        id: 'codigo-obras', nome: 'Código de Obras de Campo Grande', lei: 'versão a confirmar',
        situacao: 'a revisar', revisadaEm: '', revisor: '',
        onde: 'Compartimentos: classificação (Art. 107 a 109), círculo mínimo (Art. 113), pé-direito (Art. 114), instalações sanitárias (Art. 115) e aberturas (Art. 124)',
        regras: ['CO_GEOMETRIA', 'CO_PE_DIREITO', 'CO_ABERTURAS', 'CO_BANHEIROS'],
        tabelas: ['CO_COMPARTIMENTOS', 'CO_GEOMETRIA', 'CO_PE_DIREITO', 'CO_BANHEIROS', 'CO_ABERTURAS']
    },
    {
        id: 'tr-s1002', nome: 'TR S1002 - Abrigo de resíduos sólidos (residencial), SEMADUR', lei: 'Termo de Referência S1002 (o S1001 é o não residencial)',
        situacao: 'a revisar', revisadaEm: '', revisor: '',
        onde: 'Empreendimento: abrigo de resíduos (população, geração, massas específicas, coletas, altura útil, ventilação e requisitos construtivos)',
        obs: 'Parâmetros tirados da calculadora de pré-dimensionamento do Eng. Osmair Simões (CREA/MS 20.348-D); conferir com o TR vigente.',
        regras: ['RESIDUOS'], tabelas: []
    },
    {
        id: 'agetran', nome: 'AGETRAN - Faixa de acúmulo de veículos', lei: 'norma da AGETRAN a identificar',
        situacao: 'a revisar', revisadaEm: '', revisor: '',
        onde: 'Empreendimento: faixa de acúmulo (comprimento e vagas) • Implantação: faixa de acúmulo no acesso',
        regras: ['FAIXA_ACUMULO'], tabelas: []
    },
    {
        id: 'planilha', nome: 'Parâmetros da planilha de viabilidade (sem artigo de lei registrado)', lei: 'a confirmar',
        situacao: 'a revisar', revisadaEm: '', revisor: '',
        onde: 'Empreendimento: OODC, vagas de visitantes, motos e bicicletas, carga e descarga, bacia de detenção • Implantação: parâmetros do estudo de massa',
        obs: 'Cada um destes blocos precisa da lei de origem: ao achar, mude a "fonte" do bloco em regras.js e mova-o para a norma certa.',
        regras: ['OODC', 'VAGAS', 'BACIA', 'IMPLANTACAO'], tabelas: []
    },
    {
        id: 'nbr-9050', nome: 'ABNT NBR 9050 - Acessibilidade', lei: 'NBR 9050 (edição a confirmar)',
        situacao: 'a revisar', revisadaEm: '', revisor: '',
        onde: 'Compartimentos (planta): conferência da escada (espelho, piso e fórmula de Blondel)',
        regras: [], tabelas: []
    }
];
const normaConferida = id => { const n = NORMAS.find(x => x.id === id); return !!n && n.situacao === 'conferida'; };
const normasARevisar = () => NORMAS.filter(n => n.situacao !== 'conferida');
