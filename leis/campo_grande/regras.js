/* UP! Urban Planning — REGRAS: todos os parâmetros de lei que o sistema verifica, um bloco por tabela / artigo
   Mudou a lei? Altere o número aqui: as contas (abas/ e nucleo/compatibilidade.js) e a coluna
   "REGRA APLICADA" das janelas de informação acompanham.
   Onde fica cada coisa:
     leis/campo_grande/regras.js ....... números e condições verificados (este arquivo)
     informacoes.js (nesta pasta) .. texto exibido nas janelas "i" (artigos de lei)
     dados/campo_grande/*.js ...... tabelas grandes geradas da planilha TABELAS.xlsx (zonas, índices, recuos, categorias, vagas...)
   Bloco com fonte "a confirmar": parâmetro herdado da planilha de viabilidade, sem artigo de lei registrado.
   Bloco igual a null: tabela ausente ou ilegível na planilha (a verificação fica "TABELA PENDENTE"). */
'use strict';

/* =========================================================
   TRADUÇÃO DO TEXTO DAS TABELAS EM REGRA
   ========================================================= */
/* Faixa de área escrita na tabela -> { min, max } em m² (null = sem limite)
   "Até 2,00 m²" • "De 2,01 m² até 4,00 m²" • "Acima de 32,00 m²" */
function lerFaixaArea(texto) {
    const t = semAcento(texto).toLowerCase();
    const nums = (t.match(/\d[\d.]*(?:,\d+)?/g) || []).map(numeroBR);
    if (t.startsWith('ate')) return { min: null, max: nums[0] };
    if (t.startsWith('acima de') || t.startsWith('de ')) return { min: nums[0], max: nums[1] ?? null };
    throw new Error('faixa de área não reconhecida: ' + texto);
}
/* CO_GEOMETRIA (planilha): [["De 4,01 m² até 8,00 m²", "2 m"], ...] -> faixas em ordem de área.
   A faixa vale até o seu máximo: a área cai na 1ª faixa cujo máximo a contém (2,005 m² não fica sem regra) */
const traduzirGeometria = tabela => tabela.map(([area, diam]) => {
    const f = lerFaixaArea(area), diametro = numeroBR(diam);
    return { ...f, diametro, texto: area,
             descricao: (f.max == null ? `área > ${fmt(f.min)} m²` : `área ≤ ${fmt(f.max)} m²`) + ` → círculo de Ø ${fmt(diametro)} m` };
}).sort((a, b) => (a.max ?? Infinity) - (b.max ?? Infinity));

/* =========================================================
   REGRAS
   ========================================================= */
const REGRAS = {
    /* ---------------- aba IMÓVEL / EMPREENDIMENTO */
    UHS_VIA: {
        fonte: 'LOUOS, Anexo V - Compatibilidade locacional (notas 4 e 5)',
        // largura do viário (muro a muro) a partir da qual vale cada limite de UHs; nota = observação da tabela
        faixas: [
            { viaMin: 0,  maxUH: 6,   nota: 5 },     // até 6 UHs: dispensada a exigência de largura (nota 5)
            { viaMin: 12, maxUH: 25 },
            { viaMin: 15, maxUH: 200, nota: 4 },     // até 200 UHs: via mínima reduzida para 15 m (nota 4)
            { viaMin: 18, maxUH: 250 },
            { viaMin: 22, maxUH: Infinity }
        ]
    },
    UHS_ZONA: {
        fonte: 'a identificar (informado pelo escritório; normas.js: planilha.uhs-zona; na tela: A VALIDAR)',
        // nestas zonas o limite de UHs é este, qualquer que seja a largura do viário (UHS_VIA não vale)
        zonas: ['Z5', 'Zona de Expansão Urbana'], maxUH: 25
    },
    VIA_MINIMA: {
        fonte: 'LOUOS, Anexo V - Compatibilidade locacional (notas 1 a 5)',
        // reduções da via mínima por nota da tabela. aplica(ctx) -> true / false / null (falta o dado)
        // ctx = { ac: área construída total, uhs: nº de UHs } (NaN quando não informado)
        reducoes: {
            1: { via: 18, quando: 'área construída até 2.500 m²', aplica: c => conhecido(c.ac) ? c.ac <= 2500 : null },
            2: { via: 15, quando: 'área construída até 500 m²',   aplica: c => conhecido(c.ac) ? c.ac <= 500 : null },
            3: { via: 15, quando: 'área construída até 2.500 m²', aplica: c => conhecido(c.ac) ? c.ac <= 2500 : null },
            4: { via: 15, quando: 'até 200 UHs',                  aplica: c => conhecido(c.uhs) ? c.uhs <= 200 : null },
            5: { via: 0,  quando: 'até 6 UHs',                    aplica: c => conhecido(c.uhs) ? c.uhs <= 6 : null }
        }
    },
    LAZER: {
        fonte: 'LOUOS e suas alterações, Art. 50, II, alíneas i e j',
        aPartirDeUHs: 10,              // i) exigida a partir de 10 unidades
        m2PorUH: 3,                    // i) 3 m² por unidade
        reducaoPrivativa: 0.5          // j) redução de 50% com lazer nas unidades privativas
    },
    PERMEABILIDADE: {
        fonte: 'PDDUA, Anexo 7 (taxa mínima por zona ambiental) • LOUOS e suas alterações, Art. 37, VI, alínea d (compensação)',
        minimoPorZA: { 'ZA 1': 20, 'ZA 2': 25, 'ZA 3': 25, 'ZA 4': 30, 'ZA 5': 30 },     // % mínimo do lote (a ZA de cada bairro: aba PDDUA_A7)
        compensacaoM3PorM2: 0.030      // 30 l por m² de terreno que não atende a taxa
    },
    ALTURA: {
        fonte: 'PDDUA e suas alterações, Art. 38, § 1º',
        acrescimo: 3,                  // h = piso do térreo até a laje do piso do último pavimento + 3 m
        peDireitoEstimado: 3           // sem a altura informada: h ≈ pavimentos x 3 m
    },
    OODC: {
        fonte: 'LC 469/2022, Art. 6º (fórmula e Fid) • PDDUA, Anexo 8.2, notas 6 e 8 (desconto) • simulador da PLANURB (ITBI)',
        // VO = ((Ac − Ap) / At) × (Fid × Vt) (nucleo/outorga.js); Fid = fator infraestrutura densidade, por zona
        fid: { Z1: 0.1, Z2: 0.25, ZC: 0.25, EA1: 0.25, EA2: 0.25, EA3: 0.25, ZEIE: 0.25, Z3: 0.4, Z4: 0.5, Z5: 2, ZEU: 4 },
        // multirresidencial com fachada ativa de no mínimo 20% da TO: 20% de desconto; na Z2 e na ZC, só depois do 1º CA adquirido
        desconto: { percentual: 0.2, fachadaMinTO: 0.2, zonas: { Z1: 'tudo', Z2: 'aposPrimeiroCA', ZC: 'aposPrimeiroCA' } },
        itbi: 0.02                     // ITBI estimado sobre o valor da OODC (simulador da PLANURB; sem lei registrada)
    },
    CENSO: {
        fonte: 'planilha MS-CGR_BASE_2010_2022 (IBGE, Censos 2010 e 2022: TMGCA do município) • padrões do escritório (raio e horizonte)',
        tmgcaPop: 0.011087,            // TMGCA 2010-2022 da população do município (a.a.)
        tmgcaDom: 0.02239,             // TMGCA 2010-2022 dos domicílios particulares permanentes ocupados (a.a.)
        raio: 1000,                    // m em volta do lote em análise, quando não informado
        horizonte: 5,                  // anos a partir de hoje para a projeção, quando o ano não é informado
        // renda em R$ de hoje: valor do censo × índice do mês / índice de julho do censo (IBGE/SIDRA, tabela 1737, IPCA, dez/1993 = 100)
        ipca: { mes: 'outubro/2026', indice: 7706.59, jul2010: 3111.05, jul2022: 6411.95 }
    },
    EIV_EDUCACAO: {
        fonte: 'parecer PLANURB de set/2025 (método e parâmetros) • SISEP, e-mail de 27/03/2025 (custo por m²) • planilha MS-CGR_BASE_2010_2022, aba TABELAS_EIV',
        // demanda do empreendimento: 0 a 4 anos na EMEI, 5 a 14 anos na EM; déficit = crianças (+ espera, se marcado) − vagas
        alunosSala: { EMEI: 25, EM: 35 }, turnos: { EMEI: 1, EM: 2 },
        m2Sala: { EMEI: 62, EM: 72 },                    // área por sala + corredor (m²)
        custoM2: { EMEI: 3228.84, EM: 3068.65 }          // R$/m² de construção
    },
    OOAUS: {
        fonte: 'Lei 6.795/2022, Art. 6º e 7º (fórmula, Fn, Fl e parcelas) • Decreto 15.253/2022, Art. 2º (Fl) • simulador da PLANURB 2025 (VTu)',
        // Voaus = ((A × VTu) × (P/100)) × Fn × Fl (nucleo/outorga.js); A sem as APPs e as faixas de domínio de rodovias e linhas de transmissão
        fn: { L1: 0.7, L2: 0.5, L3: 1 },                    // natureza do loteamento: aberto, social, fechado
        fl: { comPavimentacao: 0.7, semPavimentacao: 1 },   // lindeiro a loteamento com pavimentação (ou parte) / totalmente sem
        parcelas: [0.4, 0.3, 0.3],                          // Art. 7º, I a III
        vtu: 17.37, vtuAno: 2025       // R$/m²: valor médio territorial da MZ3 publicado pela PLANURB (IPCA-E a cada ano; sem lei registrada)
    },
    VAGAS: {
        fonte: 'LOUOS (Lei 74/05, Anexo VI; Art. 38, VII, VIII e § 2º) • quadro de vagas do escritório (PcD, idoso, 70/30, carga e descarga)',
        moradorPorUH: 1,               // 1 vaga por UH (Anexo VI)
        // PcD e idoso: percentual das vagas OFERECIDAS do grupo; PcD morador para cima, os demais para baixo (no mínimo 1)
        pcdMorador: 0.03,              // 3% das vagas oferecidas para moradores
        // Art. 38, VIII: multirresidencial com mais de 50 moradias: 5% das vagas exigidas para automóveis (§ 2º: sem a fração)
        visitantesAcimaDeUHs: 50, visitantesPorVaga: 0.05,
        pcdVisitante: 0.02,            // 2% das vagas oferecidas para visitantes
        idosoVisitante: 0.05,          // 5% das vagas oferecidas para visitantes
        // Art. 38, VII: mais de 20 vagas exigidas para veículos: mais 10% para motos e bicicletas (§ 2º: sem a fração);
        // 70% delas para motos e 30% para bicicletas
        motosBikesAcimaDeVagas: 20, motosBikesPorVaga: 0.10, motosProporcao: 0.70,
        motoBike: { largura: 1.20, comprimento: 2.40 },
        cargaDescargaMin: 1            // no mínimo 1 vaga
    },
    BACIA: {
        fonte: 'a confirmar (planilha de viabilidade)',
        coeficiente: 0.025, multiplicador: 20     // volume = área do lote x 0,025 x TO x 20 (+ compensação da permeabilidade)
    },
    FAIXA_ACUMULO: {
        fonte: 'AGETRAN, esquema "Faixa de acúmulo" (_apoio/FAIXA_ACUMULO) • LOUOS, Art. 39, IV e VI (esquina e rebaixo do meio-fio)',
        veiculosPorVaga: 0.03,         // veículos = vagas oferecidas x 3% (arredonda para cima, por segurança)
        comprimentoVeiculo: 4.80,      // comprimento da pista = veículos x 4,80 m, depois da faixa de desaceleração
        larguraPista: 3.00,            // cada pista com acesso próprio, no mínimo 3,00 m
        paraleloMin: 0.5,              // ao menos 50% dos veículos paralelos à via; o restante pode ser perpendicular
        perpendicularesPorPista: 1,    // no mínimo 1 perpendicular por pista (acesso à guarita); padrão do projeto
        pistasPadrao: 1,
        distanciaEsquina: 5.00,        // Art. 39, IV: só quando a divisa do lado da desaceleração é via pública
        rebaixoMaxTestada: 0.60, rebaixoMaxComprimento: 12.00, rebaixoEntre: 4.80,     // Art. 39, VI (fracionado: 4,80 m entre rebaixos)
        // padrão de desenho do escritório (ACUMULO.dxf, cenários A1/A2/B1/B2), no comprimento ocupado na testada:
        // portões 3,00 m por pista + 3,00 m da saída; manobra (sem vaga) 9,63 m = faixa de pedestre de 1,50 m antes dos veículos
        // (decisão do escritório; o DXF tem 2,20 m) + curva de entrada 8,13 m; desaceleração a 30° com 6,00 m de rebaixo por pista;
        // rebaixo da saída 3,00 m por pista
        desenho: { portaoPorFaixa: 3.00, faixaPedestre: 1.50, manobra: 9.63, desaceleracaoPorPista: 6.00, saidaPorPista: 3.00 }
    },
    IMPLANTACAO: {
        fonte: 'a confirmar (valores iniciais do gerador de vagas e blocos da aba Estudo de Massas; vaga conforme a prancha TIPOS DE VAGA)',
        // vias, calçada do estacionamento e regras dos blocos: abas/implantacao/gerador/js/regras.js (norma planilha.gerador-vagas);
        // o entorno do bloco (gramado + calçada) vem do passo Bloco da planta
        vaga: { largura: 2.40, comprimento: 4.80 },     // vaga comum (prancha TIPOS DE VAGA, aba Vagas)
        afastamentoBlocos: 6.00,       // entre blocos no mesmo lote, corpo a corpo (a confirmar)
        afastamentoDivisaMin: 1.50,    // das divisas, quando o recuo da zona é menor (Código Civil, Art. 1.301: janela a menos de 1,5 m)
        vagasNoRecuoFrente: false,     // vagas descobertas na faixa de recuo de frente (a confirmar)
        vagasNoRecuoLateral: true      // vagas descobertas nas faixas de recuo laterais e de fundos (a confirmar)
    },
    /* Abrigo de resíduos sólidos — TR S1002 (residencial) da SEMADUR, Campo Grande/MS (o TR S1001 é o não residencial).
       Parâmetros tirados da calculadora de pré-dimensionamento do Eng. Osmair Simões (TRs S1001 e S1002): a validar
       com os TRs vigentes (norma 'tr-s1002' em normas.js; enquanto não for conferida, a tela mostra "A VALIDAR"). População = Σ UHs de cada tipologia x (quartos + 1); massa diária = população x
       geração per capita; volume = massa / massa específica x intervalo entre coletas; área = volume / altura máxima de empilhamento (1,20 m por padrão; editável no painel). */
    RESIDUOS: {
        fonte: 'TR S1002 (residencial) - SEMADUR Campo Grande/MS',
        // valores iniciais dos parâmetros (engrenagem); campo vazio recebe o padrão
        padroes: { 'inp-res-taxa-hab': 1, 'inp-res-pct-org': 64, 'inp-res-ro': 165, 'inp-res-rr': 55,
                   'inp-res-dias-org': 3, 'inp-res-dias-rec': 7, 'inp-res-pd': 2.5, 'inp-res-altura-util': 1.2 },
        quartosPadrao: 2,              // quartos da linha automática (todas as UHs do empreendimento)
        alturaUtil: 1.20,              // altura máxima de empilhamento (m): padrão do campo do painel, que o usuário pode mudar
        // sugestão para o desenho do abrigo já vir pronto (não é regra e não entra na análise; aparece em cinza nos campos vazios):
        // rejeitos/orgânicos com C = 1,50 m e L pela área exigida; recicláveis com o mesmo L e C pela área exigida
        sugestaoC: 1.50,
        // frequência de coleta -> intervalo entre coletas (dias), como no simulador da SEMADUR
        coletas: [[2, 'DIÁRIA (2 DIAS)'], [3, '3 VEZES POR SEMANA (3 DIAS)'], [4, '2 VEZES POR SEMANA (4 DIAS)'], [7, '1 VEZ POR SEMANA (7 DIAS)']],
        ventilacao: { fracao: 1 / 20, minimo: 0.20 },     // item 5.2.6: abertura telada de cada compartimento ≥ 1/20 do seu piso, mínimo 0,20 m²
        requisitos: [
            'Construído em alvenaria, no alinhamento predial e fora do passeio público',
            'Divisões identificadas por tipo de resíduo (rejeitos/orgânicos e recicláveis)',
            'Abertura telada para ventilação de pelo menos 1/20 da área do piso (mínimo 0,20 m²), com malha que impeça vetores',
            'Piso e paredes internas lisos, laváveis, impermeáveis e de cor clara',
            'Piso com caimento para ralo sifonado ligado à rede de esgoto, no lado oposto à porta',
            'Ponto de água próximo para higienização',
            'Porta abrindo para fora, com proteção inferior contra vetores',
            'Sem degraus: rampa acessível quando necessário',
            'Dispositivo para manter tampas e portas abertas durante a coleta',
            'Modelo diferente dos do Anexo II do TR exige anuência da SOLURB'
        ]
    },

    PARECER: {
        conforme: 'PROJETO CONFORME (TODOS OS PARÂMETROS ATENDEM À LC 341/2018)'     // painel RESUMO DA ANÁLISE quando tudo atende
    },

    /* ---------------- aba COMPARTIMENTOS (Código de Obras) */
    CO_GEOMETRIA: {
        fonte: 'Código de Obras, Art. 113',
        faixas: typeof CO_GEOMETRIA === 'undefined' ? [] : traduzirGeometria(CO_GEOMETRIA.faixas)    // tabela da planilha
    },
    // as três abaixo vêm das abas da planilha (texto do artigo traduzido em tabelas.js (nesta pasta)); null = aba com problema ("TABELA PENDENTE")
    CO_PE_DIREITO: typeof CO_PE_DIREITO !== 'undefined' && CO_PE_DIREITO && {     // typeof: o arquivo carrega também sem as tabelas (gerador)
        fonte: CO_PE_DIREITO.fonte,
        // permanência que não está na aba (especiais): pé-direito fixado no Código para a destinação (Art. 114, § 2º)
        minimo: { prolongada: null, transitoria: null, especiais: null, ...CO_PE_DIREITO.minimo }
    },
    CO_ABERTURAS: typeof CO_ABERTURAS !== 'undefined' && CO_ABERTURAS && {             // tabela por permanência (aba CO_ABERTURAS)
        fonte: 'Código de Obras, Art. 124',
        fracao: CO_ABERTURAS.fracao,             // área das aberturas ≥ fração da área do compartimento (1/7 prolongada, 1/10 transitória)
        fracaoTexto: CO_ABERTURAS.fracaoTexto,
        minimo: CO_ABERTURAS.minimo,             // e nunca menor que (0,70 m² prolongada, 0,20 m² transitória)
        ventilacao: CO_ABERTURAS.ventilacao,     // parte da área exigida que deve permitir ventilação (0,5 = metade)
        semRegra: CO_ABERTURAS.semRegra          // permanência sem fração na tabela (especiais: "VALIDAR E CONSULTA")
    },
    CO_BANHEIROS: typeof CO_BANHEIROS !== 'undefined' && CO_BANHEIROS && {
        fonte: CO_BANHEIROS.fonte,
        areaUnico: CO_BANHEIROS.areaUnico,       // instalação sanitária única na edificação
        areaCada: CO_BANHEIROS.areaCada          // mais de uma: área mínima de cada
    },
    /* GERADOR DE VAGAS E BLOCOS (aba Estudo de Massas, abas/implantacao/gerador): as regras dos blocos e do estacionamento, com
       pergunta, resposta, status (CONFIRMADA / A CONFIRMAR) e "aplicada" (o motor já usa?). Só dados: vão também para os Workers.
       Mudar um valor: troque o número; desligar: ativa: false. Norma: planilha.gerador-vagas (normas.js) */
    GERADOR: {
        versao: '2026-11-25',

        /* ---------------- BLOCOS (aba 2) ---------------- */
        blocos: [
            {
                id: 'recuo-corpo', ativa: true, aplicada: true, status: 'CONFIRMADA',
                regra: 'O CORPO do bloco fica dentro do polígono do recuo das divisas.',
                valores: { frente: 3.75, divisas: 3.75 },
                fonte: 'usuário (2026-11-25): "geralmente 3,75 m"; os campos da aba 2 começam com estes valores'
            },
            {
                id: 'entorno-no-recuo', ativa: true, aplicada: true, status: 'CONFIRMADA',
                regra: 'O entorno do bloco (gramado + passeio) pode ficar no recuo, dentro do lote; nele não há vaga nem via.',
                fonte: 'usuário (2026-11-25)'
            },
            {
                id: 'afastamento', ativa: true, aplicada: true, status: 'A CONFIRMAR',
                regra: 'Distância mínima entre blocos, corpo a corpo, em qualquer posição.',
                valores: { minimo: 6.00 },
                fonte: 'UP! leis/campo_grande/regras.js, IMPLANTACAO.afastamentoBlocos (a confirmar)'
            },
            {
                id: 'faces', ativa: true, aplicada: true, status: 'CONFIRMADA',
                regra: 'FRENTE do bloco = os lados maiores (L). LATERAL = os lados menores (P).',
                fonte: 'usuário (2026-11-25): "frente lateral maior"'
            },
            {
                id: 'lateral-lateral', ativa: true, aplicada: true, status: 'CONFIRMADA',
                regra: 'Blocos LADO A LADO (lateral diante de lateral): basta o afastamento mínimo.',
                resposta: 'afastamento',                    // 'afastamento' | 'via'
                fonte: 'usuário (2026-11-25): "lado a lado ok"'
            },
            {
                id: 'frente-frente', ativa: true, aplicada: true, status: 'CONFIRMADA',
                regra: 'Blocos FRENTE A FRENTE (frente diante de frente): só com VIA entre eles.',
                fonte: 'usuário (2026-11-25): "blocos frente a frente, só com via"'
            },
            {
                id: 'frente-frente-vagas', ativa: true, aplicada: true, status: 'CONFIRMADA',
                pergunta: 'A via entre as frentes pode ter vagas, ou tem que ser só circulação?',
                resposta: 'pode ter vagas',                 // 'pode ter vagas' | 'só circulação'
                regra: 'A via entre as frentes pode ter vagas (calçada | via com vagas | calçada).',
                fonte: 'usuário (2026-11-25), resposta à pergunta 1'
            },
            {
                id: 'frente-frente-distancia', ativa: true, aplicada: true, status: 'CONFIRMADA',
                pergunta: 'Com a via no meio, qual a distância mínima entre as frentes? Diante da via, o entorno pode ser só a calçada?',
                resposta: 'entorno + via + entorno',        // 'entorno + via + entorno' | 'afastamento'
                regra: 'No mínimo o afastamento (6,00 m corpo a corpo), qualquer que seja o que fica entre eles. Diante da via o entorno é '
                    + 'inteiro: via | calçada | gramado | bloco. No 1X: 3,00 + 5,00 + 3,00 = 11,00 m. Vale o maior.',
                fonte: 'usuário (2026-11-25), pergunta 4: "no mínimo 6 m de corpo a corpo, independente se tem calçada, via, grama"; '
                    + 'e "via, calçada, gramado, bloco: sim"'
            },
            {
                id: 'entorno-ordem', ativa: true, aplicada: true, status: 'CONFIRMADA',
                regra: 'O entorno do bloco é, de fora para dentro: calçada (passeio) e gramado, encostado no bloco.',
                fonte: 'usuário (2026-11-25): "via, calçada, gramado, bloco: sim". Por enquanto só muda o desenho (o entorno conta inteiro).'
            },
            {
                id: 'frente-frente-via', ativa: true, aplicada: true, status: 'CONFIRMADA',
                pergunta: 'Essa via precisa estar ligada ao portão (fazer parte da circulação), sem ser beco?',
                resposta: 'ligada ao portão (idealmente)',
                regra: 'A via entre as frentes é uma via da circulação (todas ligadas ao portão). O motor de vagas recebe a linha entre as '
                    + 'frentes como VIA OBRIGATÓRIA (prioridade na distribuição dos corredores; sem ela, a alternativa perde para qualquer '
                    + 'uma que a tenha) e, no fim, confere que a via cobre pelo menos "cobertura" do trecho em que as frentes se olham.',
                valores: { cobertura: 0.8 },
                fonte: 'usuário (2026-11-25), pergunta 1: "idealmente essa via precisa se ligar ao portão como as outras, sem ser um beco"'
            },
            {
                id: 'frente-lateral', ativa: true, aplicada: true, status: 'CONFIRMADA',
                pergunta: 'Frente de um bloco diante da lateral de outro: basta o afastamento ou precisa de via?',
                resposta: 'afastamento',                    // 'afastamento' | 'via'
                regra: 'Frente diante de lateral: bastam os 6,00 m, podendo ou não ter via.',
                fonte: 'usuário (2026-11-25), pergunta 2. Hoje não acontece: num arranjo todos os blocos têm o mesmo giro.'
            },
            {
                id: 'acesso', ativa: true, aplicada: false, status: 'CONFIRMADA',
                pergunta: 'Onde o bloco se conecta (acesso)? Esse acesso precisa chegar numa calçada ou via sem passar pelo entorno de outro bloco?',
                resposta: 'pelo recorte das laterais menores',
                regra: 'O acesso de cada bloco é pelo recorte das laterais menores e tem que chegar numa calçada ou via, sem depender de '
                    + 'passar pelo gramado de outro bloco.',
                fonte: 'usuário (2026-11-25), pergunta 3. No UP!, o acesso vira um dado do bloco desenhado pelo usuário.'
            }
            // vagas exigidas: REGRAS.VAGAS (moradores, visitantes, PcD, idoso, motos e bicicletas; nucleo/vagas.js), as mesmas da aba Projeto
        ],

        /* ---------------- ESTACIONAMENTO (aba 1 e aba 2) ---------------- */
        estacionamento: [
            {
                id: 'corredor-vagas', ativa: true, aplicada: true, status: 'CONFIRMADA',
                regra: 'Corredor entre vagas (via interna de estacionamento e manobra): vagas até 45° (inclusive 30° e paralela), mínimo '
                    + '3,00 m; vagas a mais de 45° (60° e 90°), mínimo 5,00 m. Os campos de VIAS começam com estes valores.',
                valores: { ate45: 3.00, acima45: 5.00 },
                fonte: 'LOUOS de Campo Grande, Arts. 38 e 39 (trecho enviado pelo usuário em 2026-11-25; conferir no texto da lei)'
            },
            {
                id: 'acesso-lote', ativa: true, aplicada: true, status: 'CONFIRMADA',
                regra: 'Acesso de veículos ao lote (pista contígua de entrada e saída, de 21 a 200 vagas): mínimo 5,00 m. Usado também nos '
                    + 'troncos e no anel (campo "Troncos, anel e acesso").',
                valores: { largura: 5.00 },
                fonte: 'LOUOS de Campo Grande, Arts. 38 e 39 (trecho enviado pelo usuário em 2026-11-25; conferir no texto da lei)'
            },
            {
                id: 'via-circulacao', ativa: true, aplicada: true, status: 'CONFIRMADA',
                regra: 'DECISÃO DO PROJETO: as vias de circulação têm 6,00 m — corredores de vagas a 60° e 90° (mão dupla), troncos, anel '
                    + 'e acesso. Fica acima dos mínimos da LOUOS (5,00 m) e vale mais que eles nos campos de VIAS. Os corredores de mão única '
                    + 'com vagas até 45° continuam pela regra corredor-vagas.',
                valores: { largura: 6.00 },
                fonte: 'Usuário, 2026-11-25 ("as vias são de 6 m")'
            },
            {
                // DESLIGADA em 2026-11-25 (usuário: "vamos mudar a regra e voltar para todas as vias com 6 m"); ativa: true a religa
                id: 'via-um-acesso', ativa: false, aplicada: true, status: 'CONFIRMADA',
                regra: 'VIA DE UM SÓ ACESSO: a que não dá continuidade no viário — serve só ao estacionamento das vagas dela (só entra quem '
                    + 'vai estacionar ali) e não interliga com outras vias — pode ter 5,00 m em vez de 6,00 m. No motor: os corredores do '
                    + 'TRONCO + PENTE (cada dente sai do tronco e acaba nas vagas). Nos anéis o corredor liga as duas pontas: 6,00 m.',
                pergunta: 'Ela continua de mão dupla? Há comprimento máximo (o campo "Beco máximo" do motor)?',
                resposta: 'definição dada pelo usuário em 2026-11-25; mão dupla e comprimento: a confirmar',
                valores: { largura: 5.00 },
                fonte: 'Usuário, 2026-11-25'
            },
            {
                id: 'via-interna-sem-saida', ativa: true, aplicada: false, status: 'CONFIRMADA',
                regra: 'NOTA (configuração ainda não implementada): via interna sem saída, cul-de-sac ou de prédio garagem: pista de no '
                    + 'mínimo 6,00 m + calçadas de 1,50 m de cada lado = caixa de 9,00 m.',
                valores: { pista: 6.00, calcada: 1.50, caixa: 9.00 },
                fonte: 'LC nº 74/2005, Art. 50, II, "b" e Art. 50-A, II, "f" (redação da LC nº 186/2011) — trecho enviado pelo usuário em 2026-11-25'
            },
            {
                id: 'calcada-borda', ativa: true, aplicada: true, status: 'CONFIRMADA',
                regra: 'Calçada na borda de fora do estacionamento, nas laterais e nos fundos: calçada | vaga | via | vaga | calçada ou '
                    + 'calçada | via | vaga | vaga | via | calçada. Vaga com vaga e via com vaga não levam calçada no meio; cabe no recuo sem vagas.',
                valores: { largura: 1.50 },
                fonte: 'usuário (2026-11-25), "conforme a legislação da cidade" (falta citar o artigo); o campo "Calçada" começa com este valor'
            },
            {
                id: 'calcada-muro', ativa: true, aplicada: true, status: 'CONFIRMADA',
                regra: 'Na divisa: via (ou vaga) | calçada | muro de divisa. Não precisa de gramado; ele só aparece se sobrar espaço '
                    + '(recuo sem vagas maior que a calçada).',
                fonte: 'usuário (2026-11-25): "via, calçada, muro de divisa sim, não precisa de gramado, apenas se houver espaço sobrando"'
            }
        ]
    }
};

/* =========================================================
   CONSULTAS
   ========================================================= */
function conhecido(v) { return Number.isFinite(v) && v > 0; }
/* Art. 113: faixa da área do compartimento (a tabela trabalha com 2 casas) */
const regraGeometria = area => {
    const a = Math.round(area * 100) / 100;
    return REGRAS.CO_GEOMETRIA.faixas.find(r => r.max == null || a <= r.max) || null;
};
/* Coluna "REGRA APLICADA" das janelas de informação: uma linha por linha da tabela da lei */
const REGRA_APLICADA = {
    CO_GEOMETRIA: () => REGRAS.CO_GEOMETRIA.faixas.map(r => r.descricao),
    CO_PE_DIREITO: () => Object.keys(CO_COMPARTIMENTOS).map(k => REGRAS.CO_PE_DIREITO ? REGRAS.CO_PE_DIREITO.minimo[k] : undefined)
        .map(m => m === undefined ? 'tabela pendente' : m == null ? 'fixado no Código para a destinação' : `pé-direito ≥ ${fmt(m)} m`),
    CO_ABERTURAS: () => ['prolongada', 'transitoria'].map(k => { const R = REGRAS.CO_ABERTURAS;
        if (!R) return 'tabela pendente';
        if (!(k in R.fracao)) return (R.semRegra[k] || 'sem regra na tabela').toLowerCase();
        return `aberturas ≥ ${R.fracaoTexto[k]} da área do compartimento, nunca menos que ${fmt(R.minimo[k])} m²`
            + (R.ventilacao[k] ? `; ventilação ≥ ${fmt(R.ventilacao[k] * 100, 0)}% da área exigida` : ''); }),
    CO_BANHEIROS: () => { const R = REGRAS.CO_BANHEIROS;
        return R ? [`área ≥ ${fmt(R.areaUnico)} m²`, `cada um com área ≥ ${fmt(R.areaCada)} m²`] : ['tabela pendente', 'tabela pendente']; }
};
