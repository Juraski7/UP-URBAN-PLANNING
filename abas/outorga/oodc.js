/* UP! Urban Planning — aba OUTORGA ONEROSA: a OODC (LC 469/2022) com os dados do Imóvel e do Empreendimento.
   A conta é a de nucleo/outorga.js (a mesma da linha da OODC no Empreendimento); aqui ficam a tela e o requisito do Art. 4º
   (lote na área do Anexo 18.1: a camada da OODC na Análise geral do Imóvel). */
'use strict';

// zonas com Fid (LC 469/2022, Art. 6º), como nas tabelas do PDDUA
const ZONAS_OODC = ['Z1', 'Z2', 'Z3', 'Z4', 'Z5', 'ZC', 'ZEIE', 'EA1', 'EA2', 'EA3', 'Zona de Expansão Urbana'];
const CAMADA_OODC = 'PDDUA_OUTORGA_ONEROSA_DIREITO_CONSTRUIR';

function montarOodc() {
    $('inp-oodc-zona').innerHTML = '<option value="">Zona do imóvel</option>'
        + ZONAS_OODC.map(z => `<option value="${z}">${zonaOodc(z) === 'ZEU' ? 'ZEU – Zona de Expansão Urbana' : z} · Fid ${fmt(fidDaZona(z), 2)}</option>`).join('');
}

/* menu da aba: OODC ou OOAUS (uma por vez) */
function mostrarModalidadeOutorga() {
    const ooaus = $('inp-outorga-tipo').value === 'ooaus';
    $('outorga-oodc').hidden = ooaus; $('outorga-ooaus').hidden = !ooaus;
}

function renderOodc(ctx) {
    mostrarModalidadeOutorga();
    const { p, r } = ctx.oodc || (p => ({ p, r: calcularOodc(p) }))(parametrosOodc(ctx)), z = zonaOodc(p.zona);
    const zuObj = 'zu' in ctx ? ctx.zu : zonaDoImovel(), zu = ctx.zona ? (zuObj || {}).sigla || ctx.zona : '';
    $('inp-oodc-zona').options[0].textContent = 'Zona do imóvel' + (zu ? ` (${zu})` : '');
    $('inp-oodc-ac').placeholder = ctx.acTotal > 0 ? fmtM2(ctx.acTotal) + ' (quadro de áreas)' : 'quadro de áreas (aba Projeto)';
    $('inp-oodc-vt').placeholder = ctx.iptuVal > 0 ? fmtMoeda(ctx.iptuVal) + ' (aba Imóvel)' : 'IPTU (aba Imóvel)';
    $('row-oodc-vt').hidden = z === 'ZEU';
    $('row-oodc-mz3').hidden = z !== 'ZEU';
    $('row-oodc-fachada').hidden = !REGRAS.OODC.desconto.zonas[z];
    txt('txt-oodc-at', ctx.areaLote > 0 ? fmtM2(ctx.areaLote) : 'informe na aba Imóvel');
    renderRequisitoOodc(zuObj);

    const se = (id, f) => txt(id, r ? f() : '-');
    se('txt-oodc-cabas', () => fmt(r.caBas)); se('txt-oodc-camax', () => fmt(r.caMax)); se('txt-oodc-fid', () => r.fid == null ? '-' : fmt(r.fid, 2));
    se('txt-oodc-ap', () => fmtM2(r.ap)); se('txt-oodc-apmax', () => fmtM2(r.apMax)); se('txt-oodc-adquirida', () => fmtM2(r.adquirida));
    se('txt-oodc-caadq', () => fmt(r.caAdq, 4));
    // CA total do projeto x CA básico e máximo: a leitura rápida de "dentro ou fora"
    const caTotal = r && p.at > 0 ? r.ac / p.at : NaN, sit = $('txt-oodc-catotal-sit');
    txt('txt-oodc-catotal', Number.isFinite(caTotal) ? fmt(caTotal, 2) : '-');
    sit.textContent = !r ? '' : caTotal > r.caMax ? `acima do CA máximo (${fmt(r.caMax)})` : caTotal > r.caBas ? `dentro do CA máximo (${fmt(r.caMax)}), com outorga` : `dentro do CA básico (${fmt(r.caBas)})`;
    sit.className = !r ? '' : caTotal > r.caMax ? 'oodc-fora' : 'oodc-dentro';
    se('txt-oodc-valor', () => fmtMoeda(r.valor)); se('txt-oodc-desconto', () => r.desconto ? '− ' + fmtMoeda(r.desconto) : '-');
    se('txt-oodc-m2', () => r.adquirida > 0 ? fmtMoeda(r.porM2) : '-'); se('txt-oodc-m2-terreno', () => p.vt > 0 ? fmtMoeda(p.vt / p.at) : '-');
    se('txt-oodc-itbi', () => fmtMoeda(r.itbi)); se('txt-oodc-total', () => fmtMoeda(r.valor + r.itbi));
    $('row-oodc-desconto').hidden = !(r && r.desconto);
    txt('txt-oodc-formula', !r || !r.adquirida ? 'VO = ((Ac − Ap) / At) × (Fid × Vt)'
        : `VO = ((${fmt(r.ac)} − ${fmt(r.ap)}) / ${fmt(p.at)}) × (${fmt(r.fid, 2)} × ${fmtMoeda(p.vt)}) = ${fmtMoeda(r.vo)}`);
    const msg = !r ? ['', 'Informe o bairro e a área do lote na aba Imóvel.']
        : r.adquirida <= 0 ? ['ok', 'Não há outorga: a área a construir cabe no CA básico.']
        : r.acimaMax > 0 ? ['fail', `A área a construir passa ${fmtM2(r.acimaMax)} do CA máximo: a OODC só vai até o máximo (Art. 6º, parágrafo único).`]
        : r.isento ? ['ok', `Isento do pagamento (Art. 8º). Área adquirida: ${fmtM2(r.adquirida)}.`]
        : !(p.vt > 0) ? ['warn', z === 'ZEU' ? 'Informe o valor médio do m² da Macrozona 3 (Vt na ZEU).' : 'Informe o valor do imóvel (IPTU) na aba Imóvel.']
        : ['ok', `Área passível de outorga: ${fmtM2(r.adquirida)} · valor estimado da OODC: ${fmtMoeda(r.valor)}.`];
    mensagemOutorga('txt-oodc-msg', msg);
}

// comuns à OODC e à OOAUS: a Análise geral do Imóvel terminou; mensagem [estado, texto] embaixo do cálculo
const analiseGeralPronta = () => insercao.estado === 'pronto';
function mensagemOutorga(id, [estado, texto]) { const el = $(id); el.textContent = texto; el.className = 'oodc-msg' + (estado ? ' oodc-' + estado : ''); }

/* Art. 4º, I: lote na área do Anexo 18.1 (camada da OODC, cruzada pela Análise geral); e de onde vem a zona */
function renderRequisitoOodc(zu = zonaDoImovel()) {
    const pronto = analiseGeralPronta();
    const achados = ch => pronto ? insercao.camadas[ch] || [] : [];
    const noAnexo = achados(CAMADA_OODC);
    const parte = noAnexo.reduce((t, a) => t + (a.parte || 0), 0);
    faixaSituacao('txt-oodc-requisito', !pronto ? '' : noAnexo.length ? 'ok' : 'fail',
        !pronto ? 'Área de OODC (PDDUA, Anexo 18.1): marque o lote em análise na aba Imóvel para verificar.'
        : noAnexo.length ? `Lote na área de OODC (PDDUA, Anexo 18.1)${parte > 0 ? ': ' + fmtParte(Math.min(parte, 1)) : ''}.`
        : 'Lote fora da área de OODC (PDDUA, Anexo 18.1): a outorga não se aplica (Art. 4º, I).');
    // a zona do imóvel já vem enquadrada (Decreto 15.123/2022, abas/imovel/zoneamento.js): diz de onde ela vem
    const escolhida = $('inp-oodc-zona').value;
    txt('txt-oodc-zona-nota', escolhida ? `Zona escolhida aqui para a OODC: ${escolhida}${zu ? ` (a do imóvel é ${zu.sigla || zu.zona})` : ''}.`
        : zu && zu.por && zu.por !== 'escolha' ? `Zona do imóvel: ${zu.zona}, pelo enquadramento (${zu.por.nome}, Decreto 15.123/2022, ${zu.por.artigo}); a zona do bairro é ${zu.bairro}.` : '');
}

MODULO('outorga', {
    iniciar() {
        montarOodc();
        $('tab-outorga').addEventListener('change', e => { if (e.target.tagName === 'SELECT') schedule(); });   // select: o recálculo geral só escuta os input
        abaTelaCheia('tab-outorga', 'ou-tela-cheia');                                     // do tamanho da janela, colunas com rolagem própria
        document.querySelectorAll('#tab-outorga .ou-alca').forEach(a => alcaLargura(a, $('tab-outorga'), '--ou-esq-l', 'up-outorga-dados-largura', { min: 320, max: 1400 }));
    },
    calcular(ctx) { renderOodc(ctx); renderOoaus(ctx); return []; }          // OOAUS: ooaus.js
});
