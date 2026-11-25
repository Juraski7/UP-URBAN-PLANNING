/* UP! Urban Planning — aba COMPARTIMENTOS: planta (PlantaLab) x Código de Obras
   • A planta é desenhada no editor PlantaLab (pasta plantalab/, numa moldura no topo da aba; ponte em plantalab/js/ponte.js).
     Cada cômodo coberto é um compartimento: nome, largura x comprimento (face interna), área útil, pé-direito e janelas
     (com a área ventilada, no painel da janela) vêm do desenho. Permanência (Art. 107 a 109) e classificação são escolhidas
     no painel do cômodo, no bloco CÓDIGO DE OBRAS (a classificação é sugerida pelo nome). A planta pinta cada cômodo pela situação.
   • Verificações (tabelas da planilha lidas em leis/<cidade>/tabelas.js; parâmetros em leis/<cidade>/regras.js):
     CO_GEOMETRIA (Art. 113): a menor dimensão (largura ou comprimento) não pode ser inferior ao diâmetro mínimo
       do círculo no plano do piso, pela faixa de área do compartimento;
     CO_BANHEIROS (Art. 115): banheiros, lavabos e instalações sanitárias no lugar do Art. 113: área mínima da instalação
       única ou de cada uma, quando há mais de uma entre os compartimentos;
     CO_PE_DIREITO (Art. 114): pé-direito mínimo pela permanência;
     CO_ABERTURAS (Art. 124): soma das aberturas ≥ fração da área do compartimento, nunca menor que o mínimo.
   • QUADRO DOS COMPARTIMENTOS (abaixo da planta): uma linha por compartimento, com a situação de cada verificação.
     É o que sai no relatório; clicar numa linha seleciona o cômodo na planta.
   • Projetos de versões anteriores: os compartimentos digitados à mão continuam no quadro (marcados "digitado") e
     são verificados; para alterá-los, desenhe o cômodo na planta.
   • No projeto (.jsk) a lista fica no campo oculto inp-comodos (JSON) e a planta em inp-planta. */
'use strict';

/* =========================================================
   VERIFICAÇÕES
   Cada uma devolve { s, label, exig: [linhas da coluna EXIGIDO], obs: { s, texto } }
   ========================================================= */
const ehBanheiro = c => /BANHEIRO|LAVABO|SANITARI/.test(chave(c.classe));
const pendente = 'TABELA PENDENTE';
const areaDe2 = (a, b) => { const x = parseBR(a), y = parseBR(b); return x > 0 && y > 0 ? x * y : 0; };
const areaComodo = c => c.areaPlanta > 0 ? c.areaPlanta : areaDe2(c.larg, c.comp);      // da planta: área útil do polígono
const nomePerm = perm => CO_COMPARTIMENTOS[perm].titulo.toLowerCase();
const especial = (artigo, texto) => ({ s: 'na', label: 'VER CÓDIGO', exig: ['FIXADO NO CÓDIGO'], obs: { s: 'warn', texto: `OBS.: ${texto} (${artigo}).` } });

/* Art. 114: pé-direito do projeto x mínimo da permanência */
function avaliarPeDireito(c) {
    const R = REGRAS.CO_PE_DIREITO;
    if (!R) return { s: 'na', label: pendente, exig: ['-'] };
    if (!c.perm) return { s: 'na', exig: ['-'] };
    const min = R.minimo[c.perm];
    if (min == null) return especial('Art. 114, § 2º', 'Compartimentos especiais têm o pé-direito fixado no Código de Obras para a destinação');
    const pe = parseBR(c.pe), exig = [`Mín. ${fmt(min)} m`];
    if (!(pe > 0)) return { s: 'na', exig };
    const s = pe + 1e-9 >= min ? 'ok' : 'fail';
    return { s, exig, obs: s === 'fail' ? { s, texto: `OBS.: O pé-direito (${fmt(pe)} m) é inferior ao mínimo de ${fmt(min)} m para ${nomePerm(c.perm)} (${R.fonte}).` } : null };
}

/* Art. 115: área da instalação sanitária (única na edificação ou cada uma, quando há mais de uma entre os compartimentos) */
function avaliarBanheiro(c, area) {
    const R = REGRAS.CO_BANHEIROS;
    if (!R) return { s: 'na', area, label: pendente, exig: ['CO_BANHEIROS'] };
    const qtd = comodos.filter(ehBanheiro).length, varios = qtd > 1;
    const min = varios ? R.areaCada : R.areaUnico;
    const exig = [varios ? `${qtd} instalações sanitárias: cada uma` : 'Instalação sanitária única', `Mín. ${fmt(min)} m²`];
    if (!area) return { s: 'na', area, exig };
    const s = area + 1e-9 >= min ? 'ok' : 'fail';
    const conter = varios ? 'bacia sanitária e lavatório (e dispositivo para banho em pelo menos uma)' : 'bacia sanitária, lavatório e dispositivo para banho';
    return { s, area, exig, obs: { s, texto: s === 'fail'
        ? `OBS.: A área (${fmt(area)} m²) é inferior ao mínimo de ${fmt(min)} m² ${varios ? 'de cada instalação sanitária, quando há mais de uma' : 'da instalação sanitária única'} (${R.fonte}, item ${varios ? 2 : 1}).`
        : `OBS.: A área (${fmt(area)} m²) atende o mínimo de ${fmt(min)} m² (${R.fonte}, item ${varios ? 2 : 1}). Deve conter ${conter}.` } };
}

/* Art. 113: menor dimensão x diâmetro mínimo (banheiros: Art. 115). Devolve também { area, regra } */
function avaliarGeometria(c) {
    const area = areaComodo(c);
    if (ehBanheiro(c)) return avaliarBanheiro(c, area);
    if (!area) return { s: 'na', area, exig: ['-'] };
    const regra = regraGeometria(area), menor = Math.min(parseBR(c.larg), parseBR(c.comp));
    if (!regra) return { s: 'na', area, label: pendente, exig: ['-'] };
    const s = menor + 1e-9 >= regra.diametro ? 'ok' : 'fail', fonte = REGRAS.CO_GEOMETRIA.fonte;
    return { s, area, regra, exig: [regra.texto, `Ø mín. ${fmt(regra.diametro)} m`], obs: { s, texto: s === 'fail'
        ? `OBS.: A menor dimensão (${fmt(menor)} m) é inferior ao diâmetro mínimo do círculo no plano do piso (Ø ${fmt(regra.diametro)} m) para ${fmt(area)} m² (${regra.texto}; ${fonte}).`
        : `OBS.: O compartimento comporta o círculo de Ø ${fmt(regra.diametro)} m exigido para ${fmt(area)} m² (${fonte}).` } };
}

/* Área ventilada de uma abertura, digitada em m² ("0,60", "0,6 m²", "0,60m2") ou em % da área da abertura ("50%").
   Devolve m² (null = vazio, NaN = não entendido) */
function areaVentilada(txt, areaAbertura) {
    const t = String(txt ?? '').trim();
    if (!t) return null;
    const pct = t.includes('%'), n = t.replace(/m\s*[²2]/gi, '').replace(/[^\d.,]/g, '');
    const v = n ? numeroBR(n) : NaN;
    if (!Number.isFinite(v) || v < 0) return NaN;
    return pct ? areaAbertura * v / 100 : v;
}

/* Art. 124: soma das aberturas x fração da área do compartimento (nunca menor que o mínimo da permanência)
   e área ventilada (informada por abertura) x parte da área exigida que deve ventilar */
/* Área de iluminação de uma abertura (m² ou % dela); vazia: janela inteira, porta (tipo da planta) cega */
function areaIluminacao(ab, totalAbertura) {
    const v = areaVentilada(ab.ilum, totalAbertura);
    if (v == null) return ab.tipo && ab.tipo !== 'window' ? 0 : totalAbertura;
    return Number.isFinite(v) ? Math.min(v, totalAbertura) : 0;
}
function avaliarAberturas(c) {
    const R = REGRAS.CO_ABERTURAS;
    const totais = c.aberturas.map(ab => areaDe2(ab.larg, ab.alt));
    const areas = c.aberturas.map((ab, a) => areaIluminacao(ab, totais[a]));            // iluminação: janela inteira se vazia; porta cega = 0
    const vents = c.aberturas.map((ab, a) => areaVentilada(ab.vent, totais[a]));
    const total = areas.reduce((t, x) => t + x, 0);
    const ventTotal = vents.reduce((t, v, a) => t + (Number.isFinite(v) ? Math.min(v, totais[a] || v) : 0), 0);  // não passa da área da abertura
    const base = { total, ventTotal, vents };
    if (!R) return { ...base, s: 'na', label: pendente, exig: ['-'] };
    if (!c.perm) return { ...base, s: 'na', exig: ['-'] };
    if (!(c.perm in R.fracao)) {                                    // permanência sem fração na tabela (especiais: "VALIDAR E CONSULTA")
        const txt = R.semRegra[c.perm] || 'VER CÓDIGO';
        return { ...base, s: 'na', label: txt, exig: [txt], obs: { s: 'warn', texto: `OBS.: Aberturas de ${nomePerm(c.perm)}: ${txt.toLowerCase()} (sem regra numérica na tabela; ${R.fonte}).` } };
    }
    const fr = R.fracao[c.perm], frTxt = R.fracaoTexto[c.perm], minAbs = R.minimo[c.perm], vt = R.ventilacao[c.perm], areaC = areaComodo(c);
    if (!areaC) return { ...base, s: 'na', exig: [`${frTxt} da área do compartimento`, `Mín. ${fmt(minAbs)} m²`] };
    const exigida = Math.max(areaC * fr, minAbs), ventExig = vt ? exigida * vt : 0;
    // exigido = fração da área do COMPARTIMENTO (Art. 124, item 1); o projeto é a soma das aberturas
    const exig = [`${frTxt} da área do compartimento`, `(${fmt(areaC)} m²) = ${fmt(areaC * fr)} m²`, `Mín. ${fmt(exigida)} m²`]
        .concat(vt ? [`ventilada ≥ ${fmt(ventExig)} m²`] : []);
    if (!total) return { ...base, s: 'na', exig };

    const fonte = R.fonte, msgs = [];
    const ilegiveis = vents.map((v, a) => Number.isNaN(v) ? a + 1 : 0).filter(Boolean);
    const maiores = vents.map((v, a) => Number.isFinite(v) && v > areas[a] + 1e-9 ? a + 1 : 0).filter(Boolean);
    if (ilegiveis.length) msgs.push(`Área ventilada não entendida na abertura ${ilegiveis.join(', ')}: use m² (ex.: 0,60 m²) ou % (ex.: 50%).`);
    if (maiores.length) msgs.push(`Área ventilada maior que a área da abertura ${maiores.join(', ')}: considerada a área da abertura.`);
    const areaOk = total + 1e-9 >= exigida;
    const informada = vents.some(v => Number.isFinite(v));
    const ventOk = !vt || (informada && ventTotal + 1e-9 >= ventExig);
    let s, label;
    if (!areaOk) s = 'fail';
    else if (vt && !informada) { s = 'na'; label = 'INFORMAR VENTILADA'; }
    else s = ventOk ? 'ok' : 'fail';
    const txtArea = areaOk ? `As aberturas (${fmt(total)} m²) atendem o mínimo de ${fmt(exigida)} m²`
        : `A área das aberturas (${fmt(total)} m²) é inferior ao mínimo de ${fmt(exigida)} m² (${frTxt} da área do compartimento, nunca menos que ${fmt(minAbs)} m²)`;
    const txtVent = !vt ? '' : !informada ? `; informe a área ventilada de cada abertura (em m² ou %): exigido ${fmt(ventExig)} m²`
        : ventOk ? `; a área ventilada (${fmt(ventTotal)} m²) atende o mínimo de ${fmt(ventExig)} m²`
        : `; a área ventilada (${fmt(ventTotal)} m²) é inferior ao mínimo de ${fmt(ventExig)} m² (${fmt(vt * 100, 0)}% da área exigida)`;
    return { ...base, s, label, exig, obs: { s: s === 'na' ? 'warn' : s, texto: `OBS.: ${txtArea}${txtVent} (${fonte}).${msgs.length ? ' ' + msgs.join(' ') : ''}` } };
}

/* =========================================================
   ESTADO
   ========================================================= */
const ABERTURA_VAZIA = () => ({ larg: '', alt: '', vent: '' });
const comodoVazio = () => ({ nome: 'COMPARTIMENTO', perm: '', classe: '', larg: '', comp: '', pe: '', aberturas: [], portas: [] });
let comodos = [];
const nCo = i => String(i + 1).padStart(2, '0');
const idLinha = i => `co-linha-${i + 1}`;                    // destino das pendências
function guardarComodos() { $('inp-comodos').value = JSON.stringify(comodos); }

/* As três verificações de um compartimento e a situação geral (a pior delas) */
function verificar(c) {
    const g = avaliarGeometria(c), pd = avaliarPeDireito(c), ab = avaliarAberturas(c), banheiro = ehBanheiro(c);
    const itens = [
        { nome: banheiro ? 'Área mínima (Art. 115)' : 'Círculo mínimo (Art. 113)', curto: banheiro ? 'área mínima' : 'círculo mínimo', r: g },
        { nome: 'Pé-direito (Art. 114)', curto: 'pé-direito', r: pd },
        { nome: 'Iluminação e ventilação (Art. 124)', curto: 'aberturas', r: ab }];
    const ss = itens.map(x => x.r.s);
    return { ab, itens, s: ss.includes('fail') ? 'fail' : ss.includes('na') ? 'na' : ss.includes('warn') ? 'warn' : 'ok' };
}
const textoVerif = r => r.obs ? r.obs.texto.replace(/^OBS\.:\s*/, '') : r.exig.filter(l => l && l !== '-').join(' • ') || 'Escolha a permanência e a classificação.';
const rotuloVerif = r => r.label || BADGE[r.s][0];
const seloHtml = (s, rotulo) => `<span class="status-badge-fixed ${BADGE[s][1]}">${escHtml(`${ICON[s]} ${rotulo}`.trim())}</span>`;
/* "Transitória · 8": a permanência sem a palavra PERMANÊNCIA e o número do item da classificação */
const classificacaoCurta = c => !c.perm ? '<span class="co-falta">escolher</span>'
    : escHtml(CO_COMPARTIMENTOS[c.perm].titulo.replace(/^PERMAN[ÊE]NCIA\s+/i, '').toLowerCase().replace(/^./, l => l.toUpperCase()))
      + (c.classe ? ' · ' + escHtml((c.classe.match(/^\d+/) || [c.classe])[0]) : ' · <span class="co-falta">classificar</span>');

/* =========================================================
   QUADRO DOS COMPARTIMENTOS (gaveta embaixo da planta, aberta pelo cabeçalho; é o que sai no relatório)
   ========================================================= */
const INFO = (id, rotulo) => `<button type="button" class="info-btn no-print" data-info="${id}" aria-label="Informação: ${rotulo}" title="Informação">i</button>`;
const cabQuadro = resumo => `<div class="co-quadro-cab" title="Abrir / fechar o quadro"><b><span class="co-seta no-print">▲</span> QUADRO DOS COMPARTIMENTOS</b><span>${resumo}</span></div>`;
function renderQuadro() {
    if (!comodos.length) {
        html('co-quadro', `${cabQuadro('nenhum compartimento')}<p class="co-vazio">Desenhe os cômodos na planta acima: cada cômodo coberto aparece aqui, verificado no Código de Obras.</p>`);
        return;
    }
    const vs = comodos.map(verificado);
    const linhas = comodos.map((c, i) => `<tr id="${idLinha(i)}" data-co-linha="${i}" class="${vs[i].s === 'fail' ? 'co-reprovado' : ''}${c.planta ? ' co-clicavel' : ''}">
            <td class="p-1.5 text-center">${nCo(i)}</td>
            <td class="p-1.5 font-bold">${escHtml(c.nome)}${c.planta ? '' : ' <span class="co-digitado" title="Compartimento digitado numa versão anterior: para alterá-lo, desenhe o cômodo na planta">digitado</span>'}</td>
            <td class="p-1.5 text-center">${classificacaoCurta(c)}</td>
            <td class="p-1.5 text-center">${fmt(areaComodo(c))}</td>
            <td class="p-1.5 text-center">${escHtml(c.larg || '-')} × ${escHtml(c.comp || '-')}</td>
            <td class="p-1.5 text-center">${escHtml(c.pe || '-')}</td>
            ${vs[i].itens.map(x => `<td class="p-1 text-center" title="${escHtml(textoVerif(x.r))}">${seloHtml(x.r.s, rotuloVerif(x.r))}</td>`).join('')}
        </tr>`).join('');
    // observações das verificações que não passaram: vão no relatório junto do quadro
    const obs = comodos.flatMap((c, i) => vs[i].itens.filter(x => x.r.s !== 'ok' && x.r.obs)
        .map(x => `<div class="obs-msg obs-${x.r.s === 'fail' ? 'fail' : 'warn'}"><b>${nCo(i)} ${escHtml(c.nome)} · ${x.curto}:</b> ${escHtml(textoVerif(x.r))}</div>`)
        .concat(c.planta && !c.retangulo ? [`<div class="obs-msg obs-warn"><b>${nCo(i)} ${escHtml(c.nome)}:</b> não retangular na planta: a área é a do polígono; largura e comprimento são os do retângulo que o envolve (confira o círculo mínimo no desenho).</div>`] : []));
    const reprovados = vs.filter(v => v.s === 'fail').length;
    html('co-quadro', `
        ${cabQuadro(`${comodos.length} compartimento(s)${reprovados ? ` • <b class="text-red-700">${reprovados} reprovado(s)</b>` : ''}<span class="no-print"> • clique numa linha para ver o cômodo na planta</span>`)}
        <div class="overflow-x-auto"><table class="table-fixed-std co-tabela">
            <colgroup><col style="width:44px"><col><col style="width:14%"><col style="width:7%"><col style="width:11%"><col style="width:8%"><col style="width:13%"><col style="width:11%"><col style="width:15%"></colgroup>
            <thead><tr class="bg-[#1B2E24] text-white font-bold uppercase">
                <th class="p-1.5">Nº</th><th class="p-1.5 text-left">COMPARTIMENTO</th>
                <th class="p-1.5"><span class="inline-flex items-center gap-1">CLASSIFICAÇÃO ${INFO('info-permanencia', 'classificação dos compartimentos (Art. 107 a 109)')}</span></th>
                <th class="p-1.5">ÁREA (m²)</th><th class="p-1.5">MEDIDAS (m)</th><th class="p-1.5">PÉ-DIR. (m)</th>
                <th class="p-1.5"><span class="inline-flex items-center gap-1">DIMENSÕES ${INFO('info-geometria', 'dimensões do compartimento (Art. 113 a 115)')}</span></th>
                <th class="p-1.5">PÉ-DIREITO</th>
                <th class="p-1.5"><span class="inline-flex items-center gap-1">ABERTURAS ${INFO('info-aberturas', 'aberturas para iluminação e ventilação (Art. 124)')}</span></th>
            </tr></thead>
            <tbody>${linhas}</tbody>
        </table></div>
        ${obs.length ? `<div class="space-y-1 mt-2">${obs.join('')}</div>` : ''}`);
}

/* Recalcula: quadro na página e verificação no painel da planta. As três leituras do mesmo recálculo (quadro, painel da
   planta e pendências) usam uma verificação só de cada compartimento (verificado); o cache zera a cada recálculo */
let _verificados = null;
const verificado = c => { if (_verificados && _verificados.has(c)) return _verificados.get(c); const v = verificar(c); if (_verificados) _verificados.set(c, v); return v; };
function calcularComodos() {
    _verificados = new Map();
    renderQuadro();
    enviarVerificacao();
}

/* Pendências (menu do cabeçalho): só os compartimentos reprovados; levam à linha do quadro */
const pendenciasComodos = () => comodos.flatMap((c, i) => verificado(c).itens.filter(x => x.r.s === 'fail')
    .map(x => ({ id: 'tab-comodos', inp: idLinha(i), s: 'fail', nome: `Compartimento ${nCo(i)} - ${c.nome || 'sem nome'} (${x.curto})` })));

/* =========================================================
   PLANTA (PlantaLab, na moldura #co-plantalab: abas/compartimentos/plantalab, ponte em js/ponte.js)
   Cada cômodo coberto da planta é um compartimento (c.planta = id do cômodo): nome, largura, comprimento, área,
   pé-direito, janelas (com a área ventilada) e portas vêm do desenho. A verificação vai para o painel do cômodo (bloco
   CÓDIGO DE OBRAS), onde se escolhem permanência e classificação (sugerida pelo nome).
   O projeto da planta fica no campo oculto inp-planta (JSON) e vai no .jsk.
   ========================================================= */
// nome do cômodo -> [permanência, trecho da classificação] (Código de Obras, Art. 107 e 108)
const SUGESTOES_CLASSE = [
    [/QUARTO|SUITE|DORMIT|SALA|ESTAR|JANTAR|ESTUDO/, 'prolongada', /DORMITORIOS/],
    [/ESCRITORIO|LOJA|OFICINA/, 'prolongada', /ESCRITORIOS/],
    [/COZINHA|COPA/, 'prolongada', /COZINHAS/],
    [/BANHEIRO|LAVABO|\bWC\b|SANITARI/, 'transitoria', /BANHEIROS/],
    [/SERVICO|LAVANDERIA/, 'transitoria', /AREAS DE SERVICO/],
    [/CORREDOR|CIRCULACAO|PASSAGEM|HALL/, 'transitoria', /CORREDORES/],
    [/DESPENSA|DEPOSITO|CLOSET|ROUPARIA|ADEGA/, 'transitoria', /DEPOSITOS/],
    [/GARAGEM/, 'especiais', /GARAGENS/]
];
function sugerirClasse(nome) {
    const s = SUGESTOES_CLASSE.find(([re]) => re.test(chave(nome)));
    const perm = s && CO_COMPARTIMENTOS[s[1]] ? s[1] : '';
    const classe = perm ? CO_COMPARTIMENTOS[perm].itens.find(t => s[2].test(chave(t))) || '' : '';
    return { perm, classe };
}
/* Abrigo de resíduos desenhado na planta: cômodo com nome "ABRIGO ..." (RECICLÁVEIS -> recicláveis; os demais -> rejeitos/
   orgânicos). Não entra no Código de Obras (tem regra própria, TR S1002): as medidas vão para o Empreendimento pelo campo
   oculto inp-abrigo-planta { org: { id, nome, larg, comp }, rec: ... } (salvo no projeto) */
const ehAbrigo = nome => /^ABRIGO\b/.test(chave(nome));
const tipoAbrigo = nome => /RECICL/.test(chave(nome)) ? 'rec' : 'org';
function guardarAbrigos(lista) {
    const ab = {};
    lista.filter(r => ehAbrigo(r.nome)).forEach(r => { const k = tipoAbrigo(r.nome); if (!ab[k]) ab[k] = { id: r.id, nome: r.nome, larg: r.larg, comp: r.comp }; });
    $('inp-abrigo-planta').value = Object.keys(ab).length ? JSON.stringify(ab) : '';
}
const comodoIntocado = c => !c.planta && c.nome === 'COMPARTIMENTO' && !c.perm && !c.larg && !c.comp && !c.pe;

/* Cômodos da planta (ponte.js: resumoComodos) -> lista; os já existentes guardam o que foi escolhido para eles */
function sincronizarPlanta(lista) {
    guardarAbrigos(lista);
    lista = lista.filter(r => !ehAbrigo(r.nome));
    const antes = new Map(comodos.filter(c => c.planta).map(c => [c.planta, c]));
    const m = v => fmt(v);
    const daPlanta = lista.map(r => {
        // sem permanência escolhida (ex.: renomeado na tabela da planta), a sugestão pelo nome vale de novo
        const c0 = antes.get(r.id), c = !c0 ? { ...comodoVazio(), ...sugerirClasse(r.nome) } : !c0.perm && !c0.classe ? { ...c0, ...sugerirClasse(r.nome) } : c0;
        return { ...c, planta: r.id, nome: String(r.nome || 'CÔMODO').toUpperCase(), larg: m(r.larg), comp: m(r.comp), pe: m(r.pe),
            areaPlanta: r.area, retangulo: r.retangulo,
            aberturas: r.aberturas.map(a => ({ tipo: a.tipo || 'window', larg: m(a.larg), alt: m(a.alt), ilum: a.ilum || '', vent: a.vent || '' })),   // iluminação e ventilação: na planta
            portas: r.portas.map(p => ({ larg: m(p.larg) })) };
    });
    comodos = [...daPlanta, ...comodos.filter(c => !c.planta)];       // os digitados (versões anteriores) ficam depois
    guardarComodos();
    schedule();
}

/* Verificação de cada cômodo para o painel da planta (só manda quando muda) */
let verificacaoEnviada = '';
function enviarVerificacao() {
    const porComodo = {};
    comodos.filter(c => c.planta).forEach(c => {
        const v = verificado(c);
        const g = v.itens[0].r;                                          // Art. 113: a planta desenha o círculo no cômodo
        porComodo[c.planta] = { s: v.s, perm: c.perm, classe: c.classe, classes: c.perm ? CO_COMPARTIMENTOS[c.perm].itens : [],
            circulo: g.regra && g.regra.diametro ? { d: g.regra.diametro, s: g.s } : null,
            itens: v.itens.map(x => ({ nome: x.nome, s: x.r.s, rotulo: `${ICON[x.r.s]} ${rotuloVerif(x.r)}`.trim(), texto: textoVerif(x.r) })) };
    });
    const abrigos = Object.values(lerJson($('inp-abrigo-planta').value) || {}).map(a => a.id);
    const msg = { tipo: 'verificacao', porComodo, abrigos, perms: Object.entries(CO_COMPARTIMENTOS).map(([k, d]) => [k, d.titulo]) };
    const texto = JSON.stringify(msg);
    if (texto === verificacaoEnviada) return;
    verificacaoEnviada = texto;
    avisarPlanta(msg);
}
/* Escolha feita no painel da planta (permanência ou classificação; a área ventilada fica na janela da planta) */
function campoDaPlanta({ id, campo, valor }) {
    const c = comodos.find(x => x.planta === id);
    if (!c || (campo !== 'perm' && campo !== 'classe')) return;
    c[campo] = valor;
    if (campo === 'perm') c.classe = '';                              // outra permanência: a classificação volta a ser escolhida
    guardarComodos();
    schedule();
}

let edificioPlanta = null;                                          // { tipologias, uhs, avisos } (plantalab/js/ponte.js)
const molduraPlanta = () => $('co-plantalab') && $('co-plantalab').contentWindow;
const avisarPlanta = msg => { const w = molduraPlanta(); if (w) w.postMessage({ app: 'up', ...msg }, '*'); };
const enviarPlanta = () => avisarPlanta({ tipo: 'carregar', projeto: lerJson($('inp-planta').value) });
window.addEventListener('message', e => {
    const d = e.data;
    if (!d || d.app !== 'plantalab' || e.source !== molduraPlanta()) return;
    if (d.tipo === 'pronto') { enviarPlanta(); verificacaoEnviada = ''; return enviarVerificacao(); }   // a moldura (re)carregou
    if (d.tipo === 'mudou') {
        $('inp-planta').value = JSON.stringify(d.projeto);
        sincronizarPlanta(d.comodos || []);
    }
    // blocos, pavimentos e UHs da planta: o quadro de áreas do Empreendimento oferece preencher com eles (quadro_areas.js)
    if (d.edificio) { edificioPlanta = d.edificio; if (typeof renderPlantaNoQuadro === 'function') renderPlantaNoQuadro(); }
    if (d.tipo === 'co-campo') campoDaPlanta(d);
    if (d.tipo === 'ir-empreendimento') {                          // passo Conferir da planta: o quadro de áreas, com PREENCHER COM A PLANTA
        openTab('tab-empreendimento');
        setTimeout(() => { const alvo = $('qa-planta') && $('qa-planta').closest('table'); if (alvo) scrollCentro(alvo); }, 150);
    }
});

/* =========================================================
   PROJETO (.jsk) E EVENTOS
   ========================================================= */
function carregarComodos(campos = {}) {
    const lidos = lerJson(campos['inp-comodos']);
    comodos = (Array.isArray(lidos) ? lidos : []).map(({ tipologia, desenho, selDes, ...c }) => ({ ...comodoVazio(), ...c,
        aberturas: (Array.isArray(c.aberturas) ? c.aberturas : []).map(a => ({ ...ABERTURA_VAZIA(), ...a })).filter(a => a.larg || a.alt || a.vent),
        portas: Array.isArray(c.portas) ? c.portas : [] })).filter(c => !comodoIntocado(c));
    guardarComodos();
    calcularComodos();
}

function initComodos() {
    $('co-quadro').addEventListener('click', e => {                   // linha do quadro: o cômodo fica selecionado na planta
        if (e.target.closest('[data-info]')) return;
        const tr = e.target.closest('[data-co-linha]'), c = tr && comodos[+tr.dataset.coLinha];
        if (!c || !c.planta) return;
        avisarPlanta({ tipo: 'selecionar', id: c.planta });
    });
    // gaveta do quadro (o cabeçalho abre e fecha); a aba aberta fica do tamanho da janela, sem rolar a página (como o Visualizador)
    $('co-quadro').addEventListener('click', e => { if (e.target.closest('.co-quadro-cab')) $('co-quadro').classList.toggle('aberto'); });
    new MutationObserver(() => document.body.classList.toggle('co-tela-cheia', !$('tab-comodos').classList.contains('hidden')))
        .observe($('tab-comodos'), { attributes: true, attributeFilter: ['class'] });
    carregarComodos();
}

/* =========================================================
   CÁLCULO DA ABA (nucleo/sistema.js)
   ========================================================= */
MODULO('compartimentos', {
    iniciar: initComodos,
    aoAbrir: () => avisarPlanta({ tipo: 'enquadrar' }),            // a moldura estava oculta: a planta se reenquadra
    calcular() { calcularComodos(); return pendenciasComodos(); },
    carregarCampos(campos) { carregarComodos(campos); enviarPlanta(); }
});
