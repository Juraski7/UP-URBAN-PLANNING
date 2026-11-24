/* UP! Urban Planning — OUTORGA ONEROSA DO DIREITO DE CONSTRUIR (OODC), LC 469/2022
   Fórmula (Art. 6º): VO = ((Ac − Ap) / At) × (Fid × Vt)
     Ac: área a construir computável (total do projeto − área não computável) • At: área do lote ou gleba
     Ap: área permitida pelo CA básico (At × CA básico, PDDUA Anexo 8.2) • Fid: fator infraestrutura densidade da zona
     Vt: valor do lote no IPTU mais atual; na Zona de Expansão Urbana, At × valor médio do m² da Macrozona 3
   Desconto (Anexo 8.2, notas 6 e 8) e ITBI estimado: REGRAS.OODC. A mesma conta serve a aba OUTORGA ONEROSA e a linha
   da OODC da aba Empreendimento. No fim, a OOAUS/ZEU (Lei 6.795/2022). */
'use strict';

// zona como na tabela do Fid: Z1 ... Z5, ZC, ZEIE, EA1 a EA3 e ZEU ("Zona de Expansão Urbana" das tabelas do PDDUA)
const zonaOodc = z => chave(z) === chave(FORA_DOS_BAIRROS[BAIRRO_ZEU].zona) ? 'ZEU' : chave(z).replace(/\s+/g, '');
const fidDaZona = z => REGRAS.OODC.fid[zonaOodc(z)] ?? null;

/* { zona, fid, caBas, caMax, ac, ap, apMax, adquirida, caAdq, acimaMax, vo, desconto, valor, porM2, itbi } ou null (sem zona ou lote).
   A área acima do CA máximo não pode ser adquirida (parágrafo único do Art. 6º): o valor é calculado como no simulador
   (sobre toda a área acima do básico) e acimaMax diz quanto passa do máximo */
function calcularOodc({ zona, at, acTotal = 0, anp = 0, vt = 0, fachadaAtiva = false, isento = false }) {
    const ind = zona ? indicesDaZona(zona) : null;
    if (!ind || !(at > 0)) return null;
    const R = REGRAS.OODC, z = zonaOodc(zona), fid = fidDaZona(zona);
    const ac = Math.max(0, acTotal - anp), ap = at * ind.caBas, apMax = at * ind.caMax;
    const adquirida = Math.max(0, ac - ap), caAdq = adquirida / at, acimaMax = Math.max(0, ac - apMax);
    const vo = fid != null && vt > 0 ? caAdq * fid * vt : 0;
    const modo = fachadaAtiva ? R.desconto.zonas[z] : null;          // 'tudo' (Z1) ou 'aposPrimeiroCA' (Z2, ZC)
    const desconto = !modo || !vo ? 0 : (modo === 'tudo' ? vo : Math.max(0, caAdq - 1) * fid * vt) * R.desconto.percentual;
    const valor = isento ? 0 : vo - desconto;
    return { zona: z, fid, caBas: ind.caBas, caMax: ind.caMax, ac, ap, apMax, adquirida, caAdq, acimaMax, vo, desconto, isento, valor,
             porM2: adquirida > 0 ? valor / adquirida : 0, itbi: valor * R.itbi };
}

/* Dados da conta: os da análise (zona do imóvel, área do lote, IPTU, área construída do quadro de áreas) e, quando o cliente
   tem a aba OUTORGA ONEROSA, o que foi informado lá (outra zona, área não computável, valores, fachada ativa, isenção) */
function parametrosOodc(ctx) {
    const v = id => ($(id) || {}).value || '';
    const zona = v('inp-oodc-zona') || ctx.zona, at = ctx.areaLote;
    const vt = zonaOodc(zona) === 'ZEU' ? at * parseBR(v('inp-oodc-m2-mz3')) || 0 : parseBR(v('inp-oodc-vt')) || ctx.iptuVal || 0;
    return { zona, at, acTotal: parseBR(v('inp-oodc-ac')) || ctx.acTotal || 0, anp: parseBR(v('inp-oodc-anp')) || 0, vt,
             fachadaAtiva: v('inp-oodc-fachada') === 'SIM', isento: isencaoOodc(v('inp-oodc-isencao'), zona) };
}
/* Art. 8º: órgãos do Município e HIS em qualquer zona; ensino superior, cinemas, centros de convenção e teatros só na Z1 e na ZC */
const isencaoOodc = (tipo, zona) => tipo === 'municipio' || tipo === 'his' || (tipo === 'cultura' && ['Z1', 'ZC'].includes(zonaOodc(zona)));

/* OOAUS/ZEU (Lei 6.795/2022, Art. 6º): Voaus = ((A × VTu) × (P/100)) × Fn × Fl
     A: área do terreno menos as APPs e as faixas de domínio de rodovias e linhas de transmissão (excl) • VTu: R$/m² territorial da MZ3
     P: % da área fora do perímetro urbano • Fn: natureza do loteamento (L1, L2, L3) • Fl: localização (com ou sem pavimentação)
   { a, aLiq, vtu, p, fn, fl, vo, isento, valor, porM2, parcelas } ou null (sem área, natureza ou localização) */
function calcularOoaus({ a = 0, excl = 0, p = 100, natureza = '', local = '', vtu = 0, isento = false }) {
    const R = REGRAS.OOAUS, fn = R.fn[natureza], fl = R.fl[local], aLiq = Math.max(0, a - excl);
    if (!(a > 0) || fn == null || fl == null) return null;
    const vo = aLiq * vtu * (p / 100) * fn * fl, valor = isento ? 0 : vo;
    return { a, aLiq, vtu, p, fn, fl, vo, isento, valor, porM2: aLiq > 0 ? valor / aLiq : 0, parcelas: R.parcelas.map(k => valor * k) };
}
