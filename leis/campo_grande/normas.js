/* UP! Urban Planning — NORMAS usadas pelo sistema em Campo Grande/MS: o mapa para revisar e atualizar, regra por regra.
   Cada norma diz o que ela alimenta no sistema:
     regras:  blocos de leis/campo_grande/regras.js (os números verificados)
     tabelas: abas da planilha _apoio/TABELAS.xlsx (geradas em dados/campo_grande/ por ferramentas/gerar_dados.py)
     onde:    telas e verificações que usam a norma
     itens:   as regras, uma a uma: { id (fixo: os campos da tela se ligam a "norma.id" em vinculos.js, nesta pasta),
              ref: artigo/anexo/item, texto: o que diz, regra: caminho em REGRAS (ou tabela: aba
              da planilha, ou codigo: arquivo), valor: () => o valor aplicado hoje (lido do código, nunca digitado aqui) }
   Mudou uma norma? Abra a entrada dela aqui, atualize os itens (regras.js e planilha), e então marque
   situacao: 'conferida', revisadaEm: 'AAAA-MM-DD' e quem revisou. Enquanto a situação for 'a revisar', o sistema avisa
   (botão de normas na barra do topo e, onde houver, a etiqueta "A VALIDAR" na tela).
   Referência "a identificar": o sistema aplica a regra, mas o número do artigo/item ainda não foi conferido. */
'use strict';

const regraEm = caminho => caminho.split('.').reduce((o, k) => (o == null ? o : o[k]), typeof REGRAS === 'undefined' ? undefined : REGRAS);
const pct = v => `${fmt(v * 100, v * 100 % 1 ? 1 : 0)}%`;
const lista = (o, f) => Object.entries(o || {}).map(f).join(' • ');

const NORMAS = [
    {
        id: 'pddua', nome: 'PDDUA - Plano Diretor de Desenvolvimento Urbano Ambiental', lei: 'LC 341/2018 e suas alterações',
        situacao: 'a revisar', revisadaEm: '', revisor: '',
        onde: 'Imóvel: região urbana do bairro (aba BAIRROS: confirmar a lei da divisão em regiões), macrozona, zona urbana, zona ambiental, TRA, categorias de uso na zona, índices (TO, CA, IE), lote mínimo e recuos • Empreendimento: TO, CA, IE, recuos, permeabilidade e altura',
        regras: ['PERMEABILIDADE', 'ALTURA'],
        tabelas: ['BAIRROS', 'PDDUA_A52_MACROZONA_URBANA', 'PDDUA_A6_ZONAS_URBANAS', 'PDDUA_A7_ZONAS_AMBIENTAIS', 'PDDUA_A71_TRA', 'PDDUA_A81_CATEGORIA_USO',
                  'PDDUA_A82_INDICES_URBANISTICOS', 'PDDUA_A82_LOTES_MINIMOS', 'PDDUA_A82_RECUOS_MINIMOS', 'REFERENCIAS'],
        itens: [
            { id: 'regiao', ref: 'a identificar', texto: 'Região urbana de cada bairro', tabela: 'BAIRROS', valor: () => `${Object.keys(REGIAO_DB).length} bairros` },
            { id: 'macrozona', ref: 'Anexo 5.2', texto: 'Macrozona urbana de cada bairro', tabela: 'PDDUA_A52_MACROZONA_URBANA' },
            { id: 'zona-urbana', ref: 'Anexo 6', texto: 'Zona urbana de cada bairro', tabela: 'PDDUA_A6_ZONAS_URBANAS' },
            { id: 'zona-ambiental', ref: 'Anexo 7', texto: 'Zona ambiental de cada bairro e taxa mínima de permeabilidade por zona ambiental', tabela: 'PDDUA_A7_ZONAS_AMBIENTAIS',
              regra: 'PERMEABILIDADE.minimoPorZA', valor: () => lista(regraEm('PERMEABILIDADE.minimoPorZA'), ([z, v]) => `${z}: ${v}%`) },
            { id: 'tra', ref: 'Anexo 7.1', texto: 'Taxa de relevância ambiental (TRA) e fatores alfa e beta por bairro', tabela: 'PDDUA_A71_TRA' },
            { id: 'categorias-zona', ref: 'Anexo 8.1', texto: 'Categorias de uso permitidas em cada zona', tabela: 'PDDUA_A81_CATEGORIA_USO' },
            { id: 'indices', ref: 'Anexo 8.2', texto: 'Índices urbanísticos (TO, CA mínimo/básico/máximo, IE), lotes mínimos e recuos mínimos por zona',
              tabela: 'PDDUA_A82_INDICES_URBANISTICOS • PDDUA_A82_LOTES_MINIMOS • PDDUA_A82_RECUOS_MINIMOS' },
            { id: 'zeia-area', ref: 'Anexo 15 (ZEIA) • artigo a identificar', codigo: 'abas/imovel/zoneamento.js (renderAreaZeia) • abas/imovel/camadas.js (zeiasDoLote, recortarZeias)',
              texto: 'Lote em ZEIA (pedido do usuário em 27/11/2026): ao lado da ÁREA DO LOTE, com ZEIA 1, a ÁREA ÚTIL = área do lote − parte em ZEIA 1; com ZEIA 2, a área total e a parte em ZEIA 2 (m², medidas no mapa). Só informa: TO, CA e as outras contas continuam pela área do lote. A conferir: se a área útil deve entrar nos índices',
              valor: () => 'ÁREA ÚTIL = lote − ZEIA 1 • ZEIA 2 informada' },
            { id: 'ie-edificacao', ref: 'Anexo 1 - Definições (IE) • Art. 38, § 1º (altura h)', codigo: 'abas/empreendimento/quadro_areas.js (iesDasEdificacoes) • abas/empreendimento/recuos.js (alturaH, ieParaRecuos)',
              texto: 'IE = AC ÷ AO "de uma edificação": o sistema calcula o IE de cada edificação (um bloco de cada tipologia, o lazer e cada outra área que computa AC / AO) e confere o maior (antes: AC ÷ AO do empreendimento todo). Altura h = do piso do térreo até a laje do piso do último pavimento + 3 m; sem a altura digitada, a dos blocos da planta (andares do Térreo para cima). Interpretação a conferir: condomínio com vários edifícios',
              valor: () => 'IE por edificação (o maior) • h = piso do último pavimento + ' + fmt(regraEm('ALTURA.acrescimo')) + ' m' },
            { id: 'to-fachada', ref: 'Anexo 8.2, nota (1) da TO', tabela: 'PDDUA_A82_INDICES_URBANISTICOS', codigo: 'leis/campo_grande/tabelas.js',
              texto: 'Multirresidencial com fachada ativa (campo "Fachada ativa" do Imóvel): TO de 0,7 no térreo e 1º pavimento e 0,5 nos demais, nas zonas cuja TO cita a nota. O Empreendimento confere a TO do térreo; a dos demais pavimentos fica como aviso',
              valor: () => Object.entries(INDICES_DB).filter(([, b]) => b.toFachada).map(([z]) => z).join(', ') },
            { id: 'fora-bairros', ref: 'Anexos 8.1 e 8.2 (linhas "Zona de Expansão Urbana" e "ZRural")', codigo: 'nucleo/consultas.js',
              texto: 'Imóvel fora dos bairros: na Zona de Expansão Urbana (camada LIM_ZONA_EXPANSAO_URBANA), bairro e região "ZEU" e a linha própria da ZEU nos Anexos 8.1 e 8.2, sem as categorias (*) ("Na Zona de Expansão Urbana não serão permitidos"); fora dela, "RURAL" e as categorias da linha ZRural (sem índices, lotes e recuos)',
              valor: () => 'ZEU: zona "Zona de Expansão Urbana" • RURAL: zona "ZRural"' },
            { id: 'altura', ref: 'Art. 38, § 1º', texto: 'Altura da edificação: do piso do térreo até a laje do piso do último pavimento, mais um acréscimo',
              regra: 'ALTURA', valor: () => `+ ${fmt(regraEm('ALTURA.acrescimo'))} m (sem altura informada: ${fmt(regraEm('ALTURA.peDireitoEstimado'))} m por pavimento)` }
        ]
    },
    {
        id: 'louos', nome: 'LOUOS - Lei de Ordenamento do Uso e da Ocupação do Solo', lei: 'LC 205/2012 e suas alterações',
        situacao: 'a revisar', revisadaEm: '', revisor: '',
        onde: 'Categoria de Uso e compatibilidade locacional (via mínima e UHs por largura do viário) • Empreendimento: área de lazer, compensação da permeabilidade, vagas (visitantes, motos e bicicletas) e acesso da faixa de acúmulo',
        obs: 'Art. 38 e 39 (vagas e acessos) recebidos do usuário sem o nome da lei: confirmar se são da LOUOS.',
        regras: ['UHS_VIA', 'VIA_MINIMA', 'LAZER', 'PERMEABILIDADE', 'VAGAS'],
        tabelas: ['LOUOS_AIV_CAT_USO', 'LOUOS_AV_COMP_LOCACIONAL', 'LOUOS_AVI_VAGAS'],
        itens: [
            { id: 'categorias', ref: 'Anexo IV', texto: 'Categorias de uso (código, descrição e porte)', tabela: 'LOUOS_AIV_CAT_USO' },
            { id: 'comp-locacional', ref: 'Anexo V', texto: 'Compatibilidade locacional: largura mínima do viário por categoria de uso', tabela: 'LOUOS_AV_COMP_LOCACIONAL' },
            { id: 'uhs-via', ref: 'Anexo V, notas 4 e 5', texto: 'Limite de UHs pela largura do viário (muro a muro)', regra: 'UHS_VIA.faixas',
              valor: () => regraEm('UHS_VIA.faixas').map(f => `${Number.isFinite(f.maxUH) ? 'até ' + f.maxUH : 'acima de 250'} UHs: ${f.viaMin ? 'via ≥ ' + f.viaMin + ' m' : 'sem exigência'}`).join(' • ') },
            { id: 'via-reducoes', ref: 'Anexo V, notas 1 a 5', texto: 'Reduções da via mínima', regra: 'VIA_MINIMA.reducoes',
              valor: () => lista(regraEm('VIA_MINIMA.reducoes'), ([n, r]) => `nota ${n}: ${r.via ? r.via + ' m' : 'dispensada'} (${r.quando})`) },
            { id: 'lazer', ref: 'Art. 50, II, i', texto: 'Área de lazer exigida', regra: 'LAZER',
              valor: () => `a partir de ${regraEm('LAZER.aPartirDeUHs')} UHs: ${fmt(regraEm('LAZER.m2PorUH'))} m² por UH` },
            { id: 'lazer-reducao', ref: 'Art. 50, II, j', texto: 'Redução da área de lazer com lazer nas unidades privativas', regra: 'LAZER.reducaoPrivativa',
              valor: () => pct(regraEm('LAZER.reducaoPrivativa')) },
            { id: 'perm-compensacao', ref: 'Art. 37, VI, d', texto: 'Compensação da permeabilidade não atendida (reservatório)', regra: 'PERMEABILIDADE.compensacaoM3PorM2',
              valor: () => `${fmt(regraEm('PERMEABILIDADE.compensacaoM3PorM2') * 1000, 0)} L por m² de terreno que falta` },
            { id: 'vagas-atividade', ref: 'Anexo VI', texto: 'Vagas exigidas por atividade', tabela: 'LOUOS_AVI_VAGAS' },
            { id: 'vagas-visitante', ref: 'Art. 38, VIII e § 2º (lei a confirmar)', texto: 'Multirresidencial com mais de 50 moradias: visitantes = 5% das vagas exigidas para automóveis, sem a parte fracionária',
              regra: 'VAGAS', valor: () => `acima de ${regraEm('VAGAS.visitantesAcimaDeUHs')} UHs: ${pct(regraEm('VAGAS.visitantesPorVaga'))} das vagas de morador, para baixo` },
            { id: 'vagas-motos-bikes', ref: 'Art. 38, VII e § 2º (lei a confirmar)', texto: 'Residencial com mais de 20 vagas exigidas: mais 10% para motos e bicicletas (1,20 × 2,40 m), sem a parte fracionária; proporção 70/30, cada uma para baixo',
              regra: 'VAGAS', valor: () => `acima de ${regraEm('VAGAS.motosBikesAcimaDeVagas')} vagas: ${pct(regraEm('VAGAS.motosBikesPorVaga'))} das exigidas • ${pct(regraEm('VAGAS.motosProporcao'))} motos, ${pct(1 - regraEm('VAGAS.motosProporcao'))} bicicletas` },
            { id: 'acesso-esquina', ref: 'Art. 39, IV (lei a confirmar)', texto: 'Acesso a 5 m da esquina (só quando a divisa é via pública)', regra: 'FAIXA_ACUMULO.distanciaEsquina',
              valor: () => `${fmt(regraEm('FAIXA_ACUMULO.distanciaEsquina'))} m` },
            { id: 'rebaixo-guia', ref: 'Art. 39, VI (lei a confirmar)', texto: 'Rebaixamento do meio-fio: no máximo 60% da testada e 12 m, podendo ser fracionado com 4,8 m entre rebaixos',
              regra: 'FAIXA_ACUMULO', valor: () => `≤ ${pct(regraEm('FAIXA_ACUMULO.rebaixoMaxTestada'))} da testada • ≤ ${fmt(regraEm('FAIXA_ACUMULO.rebaixoMaxComprimento'))} m cada • ${fmt(regraEm('FAIXA_ACUMULO.rebaixoEntre'))} m entre rebaixos` }
        ]
    },
    {
        id: 'codigo-obras', nome: 'Código de Obras de Campo Grande', lei: 'versão a confirmar',
        situacao: 'a revisar', revisadaEm: '', revisor: '',
        onde: 'Compartimentos: classificação (Art. 107 a 109), círculo mínimo (Art. 113), pé-direito (Art. 114), instalações sanitárias (Art. 115) e aberturas (Art. 124)',
        regras: ['CO_GEOMETRIA', 'CO_PE_DIREITO', 'CO_ABERTURAS', 'CO_BANHEIROS'],
        tabelas: ['CO_COMPARTIMENTOS', 'CO_GEOMETRIA', 'CO_PE_DIREITO', 'CO_BANHEIROS', 'CO_ABERTURAS'],
        itens: [
            { id: 'classificacao', ref: 'Art. 107 a 109', texto: 'Classificação dos compartimentos: permanência prolongada, transitória e especiais', tabela: 'CO_COMPARTIMENTOS' },
            { id: 'circulo', ref: 'Art. 113', texto: 'Diâmetro mínimo do círculo no plano do piso, pela faixa de área', regra: 'CO_GEOMETRIA.faixas', tabela: 'CO_GEOMETRIA',
              valor: () => regraEm('CO_GEOMETRIA.faixas').map(f => f.descricao).join(' • ') },
            { id: 'pe-direito', ref: 'Art. 114', texto: 'Pé-direito mínimo pela permanência', regra: 'CO_PE_DIREITO.minimo', tabela: 'CO_PE_DIREITO',
              valor: () => lista(regraEm('CO_PE_DIREITO.minimo'), ([k, v]) => `${k}: ${v == null ? 'fixado no Código' : fmt(v) + ' m'}`) },
            { id: 'banheiros', ref: 'Art. 115', texto: 'Área mínima das instalações sanitárias (única ou cada uma)', regra: 'CO_BANHEIROS', tabela: 'CO_BANHEIROS',
              valor: () => `única: ${fmt(regraEm('CO_BANHEIROS.areaUnico'))} m² • cada uma: ${fmt(regraEm('CO_BANHEIROS.areaCada'))} m²` },
            { id: 'aberturas', ref: 'Art. 124', texto: 'Aberturas para iluminação e ventilação: fração da área do compartimento, mínimo e parte ventilada', regra: 'CO_ABERTURAS', tabela: 'CO_ABERTURAS',
              valor: () => lista(regraEm('CO_ABERTURAS.fracao'), ([k]) => `${k}: ${regraEm('CO_ABERTURAS.fracaoTexto')[k]}, mín. ${fmt(regraEm('CO_ABERTURAS.minimo')[k])} m²` +
                  (regraEm('CO_ABERTURAS.ventilacao')[k] ? `, ventilada ${pct(regraEm('CO_ABERTURAS.ventilacao')[k])}` : '')) }
        ]
    },
    {
        id: 'tr-s1002', nome: 'TR S1002 - Abrigo de resíduos sólidos (residencial), SEMADUR', lei: 'Termo de Referência S1002 (o S1001 é o não residencial)',
        situacao: 'a revisar', revisadaEm: '', revisor: '',
        onde: 'Empreendimento: abrigo de resíduos (população, geração, massas específicas, coletas, altura útil, ventilação e requisitos construtivos)',
        obs: 'Parâmetros tirados da calculadora de pré-dimensionamento do Eng. Osmair Simões (CREA/MS 20.348-D); conferir com o TR vigente.',
        regras: ['RESIDUOS'], tabelas: [],
        itens: [
            { id: 'populacao', ref: 'a identificar', texto: 'População: Σ UHs de cada tipologia × (quartos + 1)', regra: 'RESIDUOS.padroes',
              valor: () => `linhas "UHs × quartos"; começa com todas as UHs do empreendimento × ${regraEm('RESIDUOS.quartosPadrao')} quartos` },
            { id: 'per-capita', ref: 'a identificar', texto: 'Geração per capita', regra: 'RESIDUOS.padroes', valor: () => `${fmt(regraEm('RESIDUOS.padroes')['inp-res-taxa-hab'])} kg/hab·dia (padrão)` },
            { id: 'composicao', ref: 'a identificar', texto: 'Composição: rejeitos/orgânicos e recicláveis', regra: 'RESIDUOS.padroes',
              valor: () => `${regraEm('RESIDUOS.padroes')['inp-res-pct-org']}% / ${100 - regraEm('RESIDUOS.padroes')['inp-res-pct-org']}% (padrão)` },
            { id: 'massa-especifica', ref: 'a identificar', texto: 'Massas específicas', regra: 'RESIDUOS.padroes',
              valor: () => `rejeitos/orgânicos ${regraEm('RESIDUOS.padroes')['inp-res-ro']} kg/m³ • recicláveis ${regraEm('RESIDUOS.padroes')['inp-res-rr']} kg/m³ (padrão)` },
            { id: 'coletas', ref: 'a identificar', texto: 'Intervalo entre coletas pela frequência (simulador da SEMADUR)', regra: 'RESIDUOS.coletas',
              valor: () => regraEm('RESIDUOS.coletas').map(([d, t]) => t.toLowerCase()).join(' • ') },
            { id: 'altura-util', ref: 'a identificar', texto: 'Altura máxima de empilhamento (padrão; o usuário pode mudar no painel): área exigida = volume ÷ altura', regra: 'RESIDUOS.alturaUtil', valor: () => `${fmt(regraEm('RESIDUOS.alturaUtil'))} m` },
            { id: 'ventilacao', ref: 'item 5.2.6', texto: 'Abertura telada de ventilação: 1/20 da área do piso, não inferior a 0,20 m²; tela com malha que evite o acesso de vetores (mosca, barata, ratos)',
              regra: 'RESIDUOS.ventilacao', valor: () => `1/${fmt(1 / regraEm('RESIDUOS.ventilacao.fracao'), 0)} do piso de cada compartimento, mín. ${fmt(regraEm('RESIDUOS.ventilacao.minimo'))} m²; abertura projetada aprova/reprova` },
            { id: 'requisitos', ref: 'a identificar', texto: 'Requisitos construtivos (alvenaria, piso, ralo, porta, ponto de água...)', regra: 'RESIDUOS.requisitos', valor: () => `${regraEm('RESIDUOS.requisitos').length} requisitos listados na tela` }
        ]
    },
    {
        id: 'agetran', nome: 'AGETRAN - Faixa de acúmulo de veículos', lei: 'esquema "Faixa de acúmulo" da AGETRAN (_apoio/FAIXA_ACUMULO/AGETRAN - FAIXA DE ACUMULO.pdf)',
        situacao: 'a revisar', revisadaEm: '', revisor: '',
        onde: 'Empreendimento: faixa de acúmulo (veículos, pistas, paralelos/perpendiculares, comprimento na testada) • Estudo de Massas: faixa de acúmulo no acesso',
        obs: 'Quando houver GDU, valem as orientações dela. O arredondamento para cima é decisão do escritório (o esquema não diz). O Estudo de Massas usa a mesma faixa (paralela à testada) e escolhe o lado dos portões; o sentido da via ainda não é considerado.',
        regras: ['FAIXA_ACUMULO'], tabelas: [],
        itens: [
            { id: 'acumulo', ref: 'esquema', texto: 'Veículos a acumular = vagas oferecidas × 3% (arredondado para cima); comprimento da pista = veículos × 4,80 m, depois da faixa de desaceleração',
              regra: 'FAIXA_ACUMULO', valor: () => `${pct(regraEm('FAIXA_ACUMULO.veiculosPorVaga'))} das vagas • ${fmt(regraEm('FAIXA_ACUMULO.comprimentoVeiculo'))} m por veículo` },
            { id: 'acumulo-paralelo', ref: 'esquema', texto: 'Ao menos 50% dos veículos paralelos à via; o restante pode ser perpendicular (no mínimo 1 por pista, acesso à guarita)',
              regra: 'FAIXA_ACUMULO', valor: () => `paralelos ≥ ${pct(regraEm('FAIXA_ACUMULO.paraleloMin'))} • ${regraEm('FAIXA_ACUMULO.perpendicularesPorPista')} perpendicular por pista` },
            { id: 'acumulo-pista', ref: 'esquema', texto: 'Pista com no mínimo 3,00 m de largura, cada uma com acesso próprio; acesso (portões) com no mínimo 6,00 m; desaceleração a 30°',
              regra: 'FAIXA_ACUMULO.larguraPista', valor: () => `${fmt(regraEm('FAIXA_ACUMULO.larguraPista'))} m por pista` },
            { id: 'acumulo-desenho', ref: 'não é da norma', texto: 'Comprimento ocupado na testada pelo padrão de desenho do escritório (ACUMULO.dxf): portões, manobra, desaceleração e rebaixos',
              regra: 'FAIXA_ACUMULO.desenho', valor: () => { const d = regraEm('FAIXA_ACUMULO.desenho'); return `portões ${fmt(d.portaoPorFaixa)} m × (pistas + 1) • manobra ${fmt(d.manobra)} m (faixa de pedestre ${fmt(d.faixaPedestre)} m + curva) • desaceleração ${fmt(d.desaceleracaoPorPista)} m por pista • saída ${fmt(d.saidaPorPista)} m por pista (A VALIDAR)`; } }
        ]
    },
    {
        id: 'dec15123', nome: 'Decreto 15.123/2022 - Aplicação das categorias de uso e dos índices nas zonas e eixos de adensamento', lei: 'Decreto n. 15.123, de 24 de fevereiro de 2022',
        situacao: 'a revisar', revisadaEm: '', revisor: '',
        onde: 'Imóvel (enquadramento no cartão Zoneamento urbano) e todas as abas que usam a zona: usos, índices, lotes, recuos e Fid da OODC',
        regras: [], tabelas: [],
        obs: 'Escolhido com o usuário (2026-11-23): na ZC valem também os índices da ZC (o Art. 4º fala só dos usos); basta o lote tocar a ZC, o eixo ou a ZEIE.',
        itens: [
            { id: 'art4', ref: 'Art. 4º', texto: 'Imóvel em zona de centralidade: exclusivamente as categorias de uso da ZC (exceto na ZEIE); o sistema usa também os índices da ZC', codigo: 'abas/imovel/zoneamento.js' },
            { id: 'art6', ref: 'Art. 6º', texto: 'Imóvel na ZEIE: exclusivamente os usos e os índices da ZEIE', codigo: 'abas/imovel/zoneamento.js' },
            { id: 'art7', ref: 'Art. 7º', texto: 'Imóvel em eixo de adensamento: exclusivamente os usos do eixo, qualquer que seja a zona (exceto na ZEIE)', codigo: 'abas/imovel/zoneamento.js' },
            { id: 'art8', ref: 'Art. 8º', texto: 'Parcelamento do solo: vale a zona urbana onde a gleba está (seletor ENQUADRAMENTO: zona do bairro)', codigo: 'abas/imovel/tela.js' },
            { id: 'art11', ref: 'Art. 11', texto: 'Vias limítrofes entre zonas e eixos: os índices são opção do empreendedor, sem opção parcial (seletor ENQUADRAMENTO)', codigo: 'abas/imovel/tela.js' }
        ]
    },
    {
        id: 'lc469', nome: 'LC 469/2022 - Outorga Onerosa do Direito de Construir (OODC)', lei: 'Lei Complementar n. 469, de 5 de setembro de 2022',
        situacao: 'a revisar', revisadaEm: '', revisor: '',
        onde: 'Outorga Onerosa (aba) e Empreendimento: valor da OODC, requisito, isenções e desconto',
        regras: ['OODC'], tabelas: [],
        itens: [
            { id: 'formula', ref: 'Art. 6º', texto: 'VO = ((Ac − Ap) / At) × (Fid × Vt), até o CA máximo (parágrafo único)', codigo: 'nucleo/outorga.js', valor: () => 'VO = ((Ac − Ap) / At) × (Fid × Vt)' },
            { id: 'fid', ref: 'Art. 6º (tabela do Fid)', texto: 'Fator infraestrutura densidade por zona', regra: 'OODC.fid', valor: () => lista(regraEm('OODC.fid'), ([z, v]) => `${z}: ${fmt(v, 3)}`) },
            { id: 'vt-zeu', ref: 'Art. 6º (Vt)', texto: 'Vt: valor do lote no IPTU mais atual; na ZEU, área do lote × valor médio do m² da MZ3', codigo: 'nucleo/outorga.js' },
            { id: 'requisito', ref: 'Art. 4º, I', texto: 'Lote ou gleba na área do Anexo 18.1 do PDDUA (camada Outorga Onerosa do Direito de Construir)', codigo: 'abas/outorga/oodc.js' },
            { id: 'isencoes', ref: 'Art. 8º', texto: 'Isentos: órgãos do Município; HIS; ensino superior, cinemas, centros de convenção e teatros na Z1 e nas centralidades', codigo: 'abas/outorga/oodc.js' },
            { id: 'desconto', ref: 'PDDUA, Anexo 8.2, notas 6 e 8', texto: 'Multirresidencial com fachada ativa de no mínimo 20% da TO: 20% de desconto (Z2 e ZC: após o 1º CA adquirido)', regra: 'OODC.desconto',
              valor: () => `${pct(regraEm('OODC.desconto.percentual'))} • ${lista(regraEm('OODC.desconto.zonas'), ([z, m]) => `${z}: ${m === 'tudo' ? 'sobre tudo' : 'após o 1º CA'}`)}` }
        ]
    },
    {
        id: 'lei6795', nome: 'Lei 6.795/2022 - Outorga Onerosa de Alteração do Uso do Solo na ZEU (OOAUS/ZEU)',
        lei: 'Lei n. 6.795, de 24 de março de 2022 • Decreto n. 15.253, de 26 de maio de 2022',
        situacao: 'a revisar', revisadaEm: '', revisor: '',
        onde: 'Outorga Onerosa (aba), OOAUS: requisito, valor, parcelas, isenções e obrigações',
        regras: ['OOAUS'], tabelas: [],
        itens: [
            { id: 'formula', ref: 'Art. 6º e parágrafo único', texto: 'Voaus = ((A × VTu) × (P/100)) × Fn × Fl; A sem as APPs e as faixas de domínio de rodovias e de linhas de transmissão',
              codigo: 'nucleo/outorga.js', valor: () => 'Voaus = ((A × VTu) × (P/100)) × Fn × Fl' },
            { id: 'fn', ref: 'Art. 6º (Fn)', texto: 'Fator da natureza do loteamento: aberto (L1), social (L2), fechado (L3)', regra: 'OOAUS.fn',
              valor: () => lista(regraEm('OOAUS.fn'), ([k, v]) => `${k}: ${fmt(v, 2)}`) },
            { id: 'fl', ref: 'Art. 6º (Fl) • Decreto 15.253/2022, Art. 2º', texto: 'Fator de localização: lindeiro (ainda que em parte) a loteamento com pavimentação; totalmente lindeiro a loteamento sem pavimentação',
              regra: 'OOAUS.fl', valor: () => `com pavimentação ${fmt(regraEm('OOAUS.fl.comPavimentacao'), 2)} • sem pavimentação ${fmt(regraEm('OOAUS.fl.semPavimentacao'), 2)}` },
            { id: 'parcelas', ref: 'Art. 7º, I a III', texto: 'Pagamento parcelado: até 30 dias após a aprovação do novo perímetro; na abertura do processo de loteamento; até 30 dias após o ato de aprovação do loteamento',
              regra: 'OOAUS.parcelas', valor: () => regraEm('OOAUS.parcelas').map(pct).join(' / ') },
            { id: 'requisito', ref: 'Art. 1º e Art. 7º, § 2º', texto: 'Loteamento na Zona de Expansão Urbana; gleba parte na ZEU e parte na zona rural: desmembrar e usar só a parte na ZEU', codigo: 'abas/outorga/ooaus.js' },
            { id: 'isencoes', ref: 'Art. 4º, II e III', texto: 'Isentos: desdobro ou desmembramento por partilha ou sucessão, sem urbanização (também sem EIV); loteamentos implantados antes da lei e irregulares (5 anos para regularizar)', codigo: 'abas/outorga/ooaus.js' },
            { id: 'obrigacoes', ref: 'Art. 4º (parágrafo único), 5º, III, 14, 16 e 17', texto: 'Sem alteração de categoria de uso; EIV; novo bairro na MZ3, Z5 e ZA5 (α 0,70 e β 0,30); água, esgoto, energia, pavimentação e drenagem; pavimentar a ligação quando o loteamento lindeiro não tem pavimentação',
              codigo: 'abas/outorga/ooaus.js' }
        ]
    },
    {
        id: 'planilha', nome: 'Parâmetros da planilha de viabilidade (sem artigo de lei registrado)', lei: 'a confirmar',
        situacao: 'a revisar', revisadaEm: '', revisor: '',
        onde: 'Imóvel e Empreendimento: limite de UHs na Z5 e na ZEU • Outorga Onerosa: ITBI sobre a OODC e VTu da OOAUS • Perfil Populacional: TMGCA, raio e horizonte da projeção • Equipamentos: parâmetros de EMEI e EM (parecer PLANURB) • Empreendimento: vagas de moradores, PcD e idoso, carga e descarga, bacia de detenção • Estudo de Massas: parâmetros do estudo e do gerador de vagas e blocos',
        obs: 'Cada um destes itens precisa da lei de origem: ao achar, mude a "fonte" do bloco em regras.js e mova o item para a norma certa.',
        regras: ['OODC', 'OOAUS', 'CENSO', 'EIV_EDUCACAO', 'VAGAS', 'BACIA', 'IMPLANTACAO', 'GERADOR', 'UHS_ZONA'], tabelas: [],
        itens: [
            { id: 'uhs-zona', ref: 'a identificar', texto: 'Limite de UHs na Z5 e na Zona de Expansão Urbana, qualquer que seja a largura do viário (no lugar do limite pela via)',
              regra: 'UHS_ZONA', valor: () => `${regraEm('UHS_ZONA.zonas').join(' e ')}: até ${regraEm('UHS_ZONA.maxUH')} UHs` },
            { id: 'oodc', ref: 'simulador da PLANURB (sem lei registrada)', texto: 'ITBI estimado sobre o valor da OODC', regra: 'OODC.itbi', valor: () => pct(regraEm('OODC.itbi')) },
            { id: 'censo-tmgca', ref: 'planilha MS-CGR_BASE_2010_2022 (IBGE; não é lei)', texto: 'Perfil populacional: TMGCA 2010-2022 do município usada na projeção (população e domicílios ocupados)',
              regra: 'CENSO', valor: () => `população ${fmt(regraEm('CENSO.tmgcaPop') * 100, 4)}% a.a. • domicílios ${fmt(regraEm('CENSO.tmgcaDom') * 100, 3)}% a.a. • raio ${fmt(regraEm('CENSO.raio'), 0)} m • projeção +${regraEm('CENSO.horizonte')} anos • IPCA de ${regraEm('CENSO.ipca.mes')}: ${fmt(regraEm('CENSO.ipca.indice'), 2)}` },
            { id: 'eiv-educacao', ref: 'parecer PLANURB de set/2025 • custo SISEP (mar/2025) • não é lei', texto: 'Equipamentos (EIV): alunos por sala, turnos, área por sala e custo por m² de EMEI e EM',
              regra: 'EIV_EDUCACAO', valor: () => ['EMEI', 'EM'].map(t => `${t}: ${regraEm('EIV_EDUCACAO.alunosSala.' + t)} alunos, ${regraEm('EIV_EDUCACAO.turnos.' + t)} turno(s), ${regraEm('EIV_EDUCACAO.m2Sala.' + t)} m², R$ ${fmt(regraEm('EIV_EDUCACAO.custoM2.' + t), 2)}/m²`).join(' • ') },
            { id: 'vtu-mz3', ref: 'simulador da PLANURB 2025 (valor publicado pela PLANURB, corrigido pelo IPCA-E; sem lei registrada)', texto: 'VTu da OOAUS quando não informado: valor médio do m² territorial da Macrozona 3',
              regra: 'OOAUS.vtu', valor: () => `R$ ${fmt(regraEm('OOAUS.vtu'), 2)}/m² (${regraEm('OOAUS.vtuAno')})` },
            { id: 'vagas-morador', ref: 'Lei 74/05, Anexo VI (1 por UH) • PcD a identificar (provável Lei 13.146/2015, Art. 47)', texto: 'Vagas de moradores: 1 por UH; PcD 3% das vagas oferecidas para moradores, para cima (no mínimo 1)',
              regra: 'VAGAS', valor: () => `${regraEm('VAGAS.moradorPorUH')} por UH • PcD ${pct(regraEm('VAGAS.pcdMorador'))} das oferecidas` },
            { id: 'vagas-visitante', ref: 'a identificar (provável Lei 13.146/2015, Art. 47, e Lei 10.741/2003, Art. 41)', texto: 'Visitantes PcD (2%) e idoso (5%) das vagas oferecidas para visitantes, para baixo (no mínimo 1), dentro do total; o comum é o restante',
              regra: 'VAGAS', valor: () => `PcD ${pct(regraEm('VAGAS.pcdVisitante'))} • idoso ${pct(regraEm('VAGAS.idosoVisitante'))} das oferecidas` },
            { id: 'vagas-carga', ref: 'a identificar', texto: 'Carga e descarga', regra: 'VAGAS', valor: () => `≥ ${regraEm('VAGAS.cargaDescargaMin')}` },
            { id: 'bacia', ref: 'a identificar', texto: 'Volume da bacia de detenção: área do lote × coeficiente × TO × multiplicador', regra: 'BACIA',
              valor: () => `${fmt(regraEm('BACIA.coeficiente'), 3)} × TO × ${regraEm('BACIA.multiplicador')} (+ compensação da permeabilidade)` },
            { id: 'implantacao', ref: 'a identificar', texto: 'Estudo de Massas: vaga, afastamentos e vagas nos recuos (valores iniciais do gerador)', regra: 'IMPLANTACAO',
              valor: () => `vaga ${fmt(regraEm('IMPLANTACAO.vaga.largura'))} × ${fmt(regraEm('IMPLANTACAO.vaga.comprimento'))} m • entre blocos ${fmt(regraEm('IMPLANTACAO.afastamentoBlocos'))} m • divisa ≥ ${fmt(regraEm('IMPLANTACAO.afastamentoDivisaMin'))} m` },
            { id: 'gerador-vagas', ref: 'LOUOS (LC 74/2005), Arts. 38, 39 e 50 (trechos enviados pelo usuário em 25/11/2026; conferir no texto) • decisões do projeto • Curitiba, Decreto 1021/2013 (referência)',
              texto: 'Estudo de Massas, GERADOR DE VAGAS E BLOCOS: corredor até 45° 3,00 m e acima 5,00 m; vias de circulação (corredores a 60°/90°, troncos, anel e acesso) 6,00 m (decisão do projeto); vaga paralela 5,50 m; calçada de 1,50 m na borda do estacionamento; regras dos blocos (frente a frente só com via, 6,00 m entre blocos, entorno no recuo). Vaga, recuos, PcD, idoso e faixa de acúmulo vêm das outras regras do projeto; as vagas exigidas, de REGRAS.VAGAS pelo número de AP (nucleo/vagas.js, a mesma conta da aba Projeto)',
              regra: 'GERADOR', valor: () => { const e = regraEm('GERADOR.estacionamento') || [], v = id => ((e.find(r => r.id === id) || {}).valores || {});
                  return `corredor ${fmt(v('corredor-vagas').ate45)} / ${fmt(v('corredor-vagas').acima45)} m • circulação ${fmt(v('via-circulacao').largura)} m • calçada ${fmt(v('calcada-borda').largura)} m`; } },
            { id: 'edificio-padroes', ref: 'a identificar', texto: 'Compartimentos, passo Edifício: largura do corredor e medidas do núcleo (escada + elevador) que entram em cada pavimento novo; são estimativas, editáveis',
              codigo: 'abas/compartimentos/plantalab/js/passos.js (CORREDOR_PADRAO, NUCLEO_PADRAO)', valor: () => 'corredor 1,50 m • núcleo 3,00 × 6,00 m (face interna)' }
        ]
    },
    {
        id: 'nbr-9050', nome: 'ABNT NBR 9050 - Acessibilidade', lei: 'NBR 9050 (edição a confirmar)',
        situacao: 'a revisar', revisadaEm: '', revisor: '',
        onde: 'Compartimentos (planta): conferência da escada (espelho, piso, fórmula de Blondel e patamar)',
        regras: [], tabelas: [],
        itens: [
            { id: 'escada', ref: 'a identificar', texto: 'Escada: espelho de 16 a 18 cm, piso de 28 a 32 cm e fórmula de Blondel (2e + p = 64 cm)',
              codigo: 'abas/compartimentos/plantalab/js/geometry.js (blondel)', valor: () => 'e 16–18 cm • p 28–32 cm • 2e + p = 64 cm' },
            { id: 'patamar', ref: 'a identificar', texto: 'Escada com patamar (reta, L ou U): profundidade do patamar ≥ largura da escada',
              codigo: 'abas/compartimentos/plantalab/js/panel.js (verificação da escada)', valor: () => 'patamar ≥ largura (A VALIDAR)' }
        ]
    },
    {
        id: 'nbr-12721', nome: 'ABNT NBR 12721 - Avaliação de custos e áreas de incorporação imobiliária', lei: 'NBR 12721 (edição a confirmar)',
        situacao: 'a revisar', revisadaEm: '', revisor: '',
        onde: 'Compartimentos (planta), passo Edifício: área privativa, área comum e eficiência de cada pavimento e do bloco',
        obs: 'A norma mede a área real (com as paredes); a planta, por enquanto, mostra a área útil (face interna). Fração ideal, área equivalente e custo pelo CUB ainda não entraram.',
        regras: [], tabelas: [],
        itens: [
            { id: 'areas', ref: 'a identificar', texto: 'Área privativa = área das UHs; área comum = corredor, escada e elevador do pavimento',
              codigo: 'abas/compartimentos/plantalab/js/passos.js (areasPav)', valor: () => 'na área útil (A VALIDAR: a norma usa a área real)' },
            { id: 'eficiencia', ref: 'não é da norma', texto: 'Eficiência = privativa ÷ (privativa + comum)',
              codigo: 'abas/compartimentos/plantalab/js/passos.js (areasPav)', valor: () => 'privativa ÷ (privativa + comum)' }
        ]
    }
];
const normaConferida = id => { const n = NORMAS.find(x => x.id === id); return !!n && n.situacao === 'conferida'; };
const normasARevisar = () => NORMAS.filter(n => n.situacao !== 'conferida');
