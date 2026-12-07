/* UP! Urban Planning — quadro de áreas (aba Empreendimento)
   • TIPOLOGIAS de bloco / torre (o usuário acrescenta ou remove): nº de blocos, pavimentos (com o térreo),
     apartamentos por pavimento, AC/AO do térreo e AC do tipo. Subtotal por tipologia:
     BLOCOS x [(PAVIMENTOS - 1) x AC TIPO + AC TÉRREO]; AO = BLOCOS x AO TÉRREO.
   • DA PLANTA: o que a aba COMPARTIMENTOS desenhou (blocos, pavimentos, UHs e áreas, edificioPlanta) aparece acima das
     tipologias com o botão PREENCHER COM A PLANTA; os campos continuam digitáveis (desenhar é opcional).
   • LAZER: linha fixa LAZER (AC/AO) + linhas livres que computam AC/AO ou que não computam
     (padrão: uma que não computa; o usuário edita e remove como as demais). As que computam vêm primeiro.
   • OUTRAS: linhas livres com AC e AO.
   Descrições padrão (GUARITA / PORTARIA, LAZER (NÃO COMPUTA AC / AO)...) ficam em cinza (dica); o texto digitado substitui a dica.
   Tudo entra na ÁREA TOTAL (menos o lazer que não computa). No projeto (.jsk) cada lista fica num campo oculto (JSON).
   Na impressão, linhas livres sem área não aparecem. */
'use strict';

const CAMPO_M2 = 'type="text" inputmode="decimal" data-mask="area"';            // áreas do quadro: "10.000,00 m²"

/* ---------------------------------------------------------------- TIPOLOGIAS */
const TP_CAMPOS = ['torres', 'pav', 'aptos', 'acTerreo', 'aoTerreo', 'acTipo'];
let tipologias = [];
const tipologiaVazia = () => Object.fromEntries(TP_CAMPOS.map(c => [c, '']));
const nTp = i => String(i + 1).padStart(2, '0');
const tpNum = (t, c) => parseBR(t[c]);
const TP_AREAS = ['acTerreo', 'aoTerreo', 'acTipo'];                       // em m² (máscara); os demais são inteiros
// ids da 1ª tipologia: destino das pendências (TO, CA, IE, UHs)
const idTp = (i, c) => `inp-tp${i + 1}-${c}`;

// ao redesenhar, o campo em foco é removido e o navegador dispara o blur (máscara): esse evento é de uma linha que não existe mais
let redesenhando = false;
function redesenhar(id, html) {
    redesenhando = true;
    try { $(id).innerHTML = html; } finally { redesenhando = false; }
}

function renderTipologias() {
    const inp = (i, c, extra = '') => `<input ${TP_AREAS.includes(c) ? CAMPO_M2 : 'type="number" min="0"'} id="${idTp(i, c)}" data-nao-salvar data-tp="${i}" data-campo="${c}" class="input-yellow ${extra}" value="${escHtml(tipologias[i][c])}">`;
    const param = (i, c, rot) => `<label class="tp-param"><span>${rot}</span>${inp(i, c, 'tp-num')}</label>`;
    redesenhar('qa-tipologias', tipologias.map((t, i) => `
        <tr class="bg-slate-100 font-bold tp-titulo"><td class="p-1.5 text-[#1B2E24]"><div class="flex items-center justify-between gap-1">TIPOLOGIA ${nTp(i)}
                ${tipologias.length > 1 ? `<button type="button" class="qa-remover no-print" data-remover-tp="${i}" title="Remover a tipologia ${nTp(i)}"><i class="fa-solid fa-trash-can"></i></button>` : ''}</div></td>
            <td colspan="2" class="p-1"><div class="tp-params">${param(i, 'torres', 'BLOCOS / TORRES')}${param(i, 'pav', 'PAVIMENTOS')}${param(i, 'aptos', 'APTOS / PAVIMENTO')}</div></td></tr>
        <tr><td class="p-2 pl-6">TÉRREO</td><td class="p-1">${inp(i, 'acTerreo')}</td><td class="p-1">${inp(i, 'aoTerreo')}</td></tr>
        <tr><td class="p-2 pl-6">TIPO</td><td class="p-1">${inp(i, 'acTipo')}</td><td class="p-2 text-center text-slate-400">-</td></tr>
        <tr class="font-bold"><td class="p-2">BLOCOS / TORRES (SUBTOTAL)</td>
            <td class="p-2 text-center text-slate-900" data-sub-ac="${i}">0,00 m²</td><td class="p-2 text-center text-slate-900" data-sub-ao="${i}">0,00 m²</td></tr>`).join(''));
    $('inp-tipologias').value = JSON.stringify(tipologias);
    renderPlantaNoQuadro();
}

/* ---------------------------------------------------------------- DA PLANTA (aba COMPARTIMENTOS) */
const tipologiaDaPlanta = t => ({ torres: String(t.torres), pav: String(t.pav), aptos: String(t.aptos),
    acTerreo: MASKS.area(t.acTerreo), aoTerreo: MASKS.area(t.aoTerreo), acTipo: t.acTipo ? MASKS.area(t.acTipo) : '' });
const igualAPlanta = () => {
    const ed = edificioPlantaAtual();
    return !!ed && ed.tipologias.length === tipologias.length && parseInt($('inp-uhs').value, 10) === ed.uhs
        && ed.tipologias.every((t, i) => TP_CAMPOS.every(c => (TP_AREAS.includes(c) ? tpNum(tipologias[i], c).toFixed(2) === (+t[c] || 0).toFixed(2)
            : (parseInt(tipologias[i][c], 10) || 0) === t[c])));
};
const edificioPlantaAtual = () => typeof edificioPlanta !== 'undefined' && edificioPlanta && edificioPlanta.tipologias.length ? edificioPlanta : null;
function renderPlantaNoQuadro() {
    if (!$('qa-planta')) return;
    const ed = edificioPlantaAtual();
    const irPlanta = `<button type="button" class="qa-planta-ir" data-ir-planta><i class="fa-solid fa-pen-ruler mr-1"></i>${ed ? 'EDITAR A PLANTA' : 'DESENHAR NA ABA COMPARTIMENTOS'}</button>`;
    if (!ed) return redesenhar('qa-planta', `<tr><td colspan="3" class="p-2"><div class="qa-planta">
        <span><b>Digite os dados abaixo</b> ou desenhe a planta (UHs, pavimentos e blocos) na aba COMPARTIMENTOS para preencher este quadro.</span>${irPlanta}</div></td></tr>`);
    const blocos = ed.tipologias.reduce((a, t) => a + t.torres, 0), ac = ed.tipologias.reduce((a, t) => a + t.torres * (t.acTerreo + t.acTipo * (t.pav - 1)), 0);
    const igual = igualAPlanta();
    redesenhar('qa-planta', `<tr><td colspan="3" class="p-2"><div class="qa-planta${igual ? ' igual' : ''}">
        <span><i class="fa-solid fa-building mr-1"></i><b>DA PLANTA:</b> ${blocos} bloco(s) · ${ed.tipologias.map(t => `${t.pav} pav. × ${t.aptos} UH/pav.`).join(' · ')} · <b>${ed.uhs} UHs</b> · AC ${fmt(ac)} m²
            ${ed.avisos.length ? `<br><small>${ed.avisos.map(escHtml).join(' · ')}</small>` : ''}</span>
        <span class="flex gap-2 flex-none">${irPlanta}${igual ? '<span class="qa-planta-ok"><i class="fa-solid fa-check mr-1"></i>IGUAL À PLANTA</span>'
            : '<button type="button" class="qa-planta-usar" data-usar-planta title="Troca as tipologias e o número de UHs pelos da planta"><i class="fa-solid fa-arrow-down mr-1"></i>PREENCHER COM A PLANTA</button>'}</span>
        </div></td></tr>`);
}
function usarPlanta() {
    if (quadroSimples()) { $('inp-quadro-modo').value = 'detalhado'; aplicarModoQuadro(); }      // a planta preenche as tipologias: modo detalhado
    const ed = edificioPlantaAtual();
    if (!ed) return;
    const digitado = tipologias.some(t => TP_CAMPOS.some(c => String(t[c]).trim()));
    if (digitado && !confirm('Trocar as tipologias e o número de UHs pelos da planta? (os valores digitados no quadro serão substituídos)')) return;
    tipologias = ed.tipologias.map(tipologiaDaPlanta);
    $('inp-uhs').value = ed.uhs;
    renderTipologias();
    $('inp-uhs').dispatchEvent(new Event('input', { bubbles: true }));      // UHs também no Imóvel (empreendimento.js)
    schedule();
}

/* Subtotais (escreve na tabela) e somas de todas as tipologias. completas: todas com blocos, pavimentos e apartamentos */
function calcularTipologias() {
    let ac = 0, ao = 0, uhs = 0;
    const contas = [], edificacoes = [];                 // edificacoes: um bloco de cada tipologia (IE por edificação, PDDUA Anexo 1)
    tipologias.forEach((t, i) => {
        const blocos = parseInt(t.torres, 10) || 1, pav = parseInt(t.pav, 10) || 1;
        const acBloco = tpNum(t, 'acTerreo') + tpNum(t, 'acTipo') * (pav - 1), aoBloco = tpNum(t, 'aoTerreo');
        const sAc = blocos * acBloco, sAo = blocos * aoBloco;
        edificacoes.push({ nome: `Tipologia ${nTp(i)}`, ac: acBloco, ao: aoBloco });
        const el = document.querySelector(`[data-sub-ac="${i}"]`);
        if (el) { el.textContent = fmt(sAc) + ' m²'; document.querySelector(`[data-sub-ao="${i}"]`).textContent = fmt(sAo) + ' m²'; }
        ac += sAc; ao += sAo;
        const [b, p, a] = ['torres', 'pav', 'aptos'].map(c => parseInt(t[c], 10) || 0);
        uhs += b * p * a;
        contas.push(`${tipologias.length > 1 ? `Tipologia ${nTp(i)}: ` : ''}${b} bloco(s) × ${p} pavimento(s) × ${a} apartamento(s)`);
    });
    const completas = tipologias.every(t => ['torres', 'pav', 'aptos'].every(c => String(t[c]).trim() !== ''));
    return { ac, ao, uhs, completas, conta: contas.join('; '), edificacoes };
}
/* IE de cada edificação (PDDUA, Anexo 1: "IE = AC/AO de uma edificação"): um bloco de cada tipologia, a linha LAZER e cada linha
   livre que computa AC / AO; no quadro simplificado, o empreendimento todo como uma edificação. Devolve [{ nome, ie }] */
function iesDasEdificacoes(simples, tp) {
    const m2 = id => parseBR($(id).value) || 0, ie = (nome, ac, ao) => (ao > 0 ? [{ nome, ie: ac / ao }] : []);
    if (simples) return ie('empreendimento (quadro simplificado)', m2('inp-ac-simples'), m2('inp-ao-simples'));
    return [...tp.edificacoes.flatMap(e => ie(e.nome, e.ac, e.ao)), ...ie('lazer', m2('inp-lazer-construida'), m2('inp-lazer-ocupada')),
            ...['lazer', 'outras'].flatMap(g => LIVRES[g].linhas.filter(l => !('valor' in l)).flatMap(l => ie((l.nome || 'outra área').toLowerCase(), numLinha(l, 'ac'), numLinha(l, 'ao'))))];
}

/* ---------------------------------------------------------------- LINHAS LIVRES (LAZER e OUTRAS) */
// cada linha: { nome, dica, ac, ao } (computa AC/AO) ou { nome, dica, valor } (não computa); dica: descrição padrão, em cinza
const NOME_DESCOBERTA = 'DESCOBERTA (NÃO COMPUTADA)';         // versões anteriores: hoje é a linha padrão do lazer que não computa
const LIVRES = {
    outras: { corpo: 'qa-linhas', oculto: 'inp-quadro-linhas', titulo: 'qa-titulo', linhas: [], dica: () => 'DESCRIÇÃO DA ÁREA',
              padrao: () => ['GUARITA / PORTARIA', 'VAGAS COBERTAS', 'OUTRAS ÁREAS'].map(dica => linhaVazia(true, dica)) },
    lazer:  { corpo: 'qa-lazer', oculto: 'inp-lazer-linhas', linhas: [], dica: l => 'valor' in l ? 'LAZER (NÃO COMPUTA AC / AO)' : 'LAZER (COMPUTA AC / AO)',
              padrao: () => [linhaVazia(false)] }
};
// linha de lazer lançada em OUTRAS (projetos antigos): vai para o grupo LAZER, onde entra na área de lazer
const ehLazer = l => ['LAZER', 'AREA DE LAZER', 'AREAS DE LAZER'].includes(chave(l.nome));
// projetos antigos (linhas fixas inp-ac-<k> / inp-ao-<k>); EDIFÍCIO GARAGEM só volta se tinha valor
const QUADRO_ANTIGO = [['guarita', 'GUARITA / PORTARIA'], ['vagas-cob', 'VAGAS COBERTAS'], ['ed-garagem', 'EDIFÍCIO GARAGEM'],
                       ['lazer', 'ÁREAS DE LAZER'], ['outros', 'OUTRAS ÁREAS']];

const numLinha = (l, c) => parseBR(l[c]);
const camposLinha = l => 'valor' in l ? ['valor'] : ['ac', 'ao'];
const linhaVazia = (computa = true, dica = '') => computa ? { nome: '', dica, ac: '', ao: '' } : { nome: '', dica, valor: '' };
const semArea = l => camposLinha(l).every(c => !numLinha(l, c));                    // vazia ou zero
const dicaLinha = (g, l) => l.dica || g.dica(l);
const naoComputa = l => 'valor' in l;

/* Soma de um campo das linhas livres de um grupo (m²) */
const somaLivres = (grupo, campo) => LIVRES[grupo].linhas.reduce((s, l) => s + numLinha(l, campo), 0);

function renderLivres(g) {
    const rot = { ac: 'Área construída', ao: 'Área ocupada', valor: 'Área' };
    const celulas = (l, i) => 'valor' in l
        ? `<td colspan="2" class="p-1"><input ${CAMPO_M2} class="input-yellow qa-largo" data-campo="valor" value="${escHtml(l.valor)}" aria-label="Área da linha ${i + 1}"></td>`
        : ['ac', 'ao'].map(c => `<td class="p-1"><input ${CAMPO_M2} class="input-yellow" data-campo="${c}" value="${escHtml(l[c])}" aria-label="${rot[c]} da linha ${i + 1}"></td>`).join('');
    redesenhar(g.corpo, g.linhas.map((l, i) => `
        <tr data-i="${i}"><td class="p-1 pl-6"><div class="flex items-center gap-1">
                <input type="text" class="input-yellow qa-nome" data-campo="nome" value="${escHtml(l.nome)}" placeholder="${escHtml(dicaLinha(g, l))}" aria-label="Descrição da linha ${i + 1}">
                <button type="button" class="qa-remover no-print" title="Remover esta linha"><i class="fa-solid fa-trash-can"></i></button></div></td>
            ${celulas(l, i)}</tr>`).join(''));
    guardarLivres(g);
}
function guardarLivres(g) {
    $(g.oculto).value = JSON.stringify(g.linhas);
    $(g.corpo).querySelectorAll('tr[data-i]').forEach(tr => tr.classList.toggle('qa-vazia', semArea(g.linhas[+tr.dataset.i])));
    if (g.titulo) $(g.titulo).classList.toggle('qa-vazia', g.linhas.every(semArea));
}
// computadas primeiro, não computadas por último: a nova linha que computa entra antes da 1ª que não computa
function acrescentarLivre(g, computa) {
    const fim = g.linhas.findIndex(naoComputa);
    const i = computa && fim >= 0 ? fim : g.linhas.length;
    g.linhas.splice(i, 0, linhaVazia(computa));
    renderLivres(g);
    $(g.corpo).querySelector(`tr[data-i="${i}"] .qa-nome`).focus();
    schedule();
}

/* ---------------------------------------------------------------- PROJETO (.jsk) */
// valores salvos -> texto; áreas de versões antigas (número puro) ganham a máscara m²
const comoTexto = (o, campos, areas) => Object.fromEntries(campos.map(c =>
    [c, areas.includes(c) ? aplicarMascara(numeroAntigo(o[c]), MASKS.area) : String(o[c] ?? '')]));

/* Projeto aberto: lê as listas salvas; projetos antigos (campos fixos) viram tipologia 01 / linhas livres com os mesmos valores */
function carregarQuadro(campos = {}) {
    const tps = lerJson(campos['inp-tipologias']);
    const antiga = { torres: campos['inp-torres'], pav: campos['inp-pavimentos'], aptos: campos['inp-aptos-pav'],
                     acTerreo: campos['inp-ac-terreo'], aoTerreo: campos['inp-ao-terreo'], acTipo: campos['inp-ac-tipo'] };
    tipologias = (Array.isArray(tps) && tps.length ? tps : [antiga]).map(t => comoTexto(t, TP_CAMPOS, TP_AREAS));
    renderTipologias();
    for (const g of Object.values(LIVRES)) {
        const linhas = lerJson(campos[g.oculto]);
        const padrao = g.padrao().map(l => l.dica).filter(Boolean);
        g.linhas = (Array.isArray(linhas) ? linhas
            : g === LIVRES.outras && 'inp-ac-guarita' in campos
                ? QUADRO_ANTIGO.map(([k, nome]) => ({ nome, ac: campos['inp-ac-' + k] ?? '', ao: campos['inp-ao-' + k] ?? '' }))
                               .filter(l => padrao.includes(l.nome) || !semArea(l))
                : g.padrao()).map(l => comoTexto(l, ['nome', 'dica', ...camposLinha(l)], ['ac', 'ao', 'valor']))
                             .map(l => !l.dica && padrao.includes(l.nome) ? { ...l, nome: '', dica: l.nome } : l);   // descrição padrão salva como texto -> dica
    }
    // projetos antigos: a DESCOBERTA era um campo fixo (inp-lazer-nao-coberta) -> 1ª linha livre do lazer
    if ('inp-lazer-nao-coberta' in campos) {
        const desc = comoTexto({ valor: campos['inp-lazer-nao-coberta'] }, ['nome', 'dica', 'valor'], ['valor']);
        if (Array.isArray(lerJson(campos['inp-lazer-linhas']))) LIVRES.lazer.linhas.unshift(desc);
        else LIVRES.lazer.linhas[0] = desc;                    // sem linhas salvas: substitui a linha vazia do padrão
    }
    // DESCOBERTA (NÃO COMPUTADA) salva por versões anteriores: volta a ser a linha padrão (dica LAZER (NÃO COMPUTA AC / AO))
    LIVRES.lazer.linhas = LIVRES.lazer.linhas.map(l => [l.nome, l.dica].includes(NOME_DESCOBERTA) ? { ...l, nome: '', dica: '' } : l);
    const lazerEmOutras = LIVRES.outras.linhas.filter(ehLazer);
    LIVRES.outras.linhas = LIVRES.outras.linhas.filter(l => !ehLazer(l));
    LIVRES.lazer.linhas.push(...lazerEmOutras.filter(l => !semArea(l)));
    LIVRES.lazer.linhas.sort((a, b) => naoComputa(a) - naoComputa(b));          // computadas primeiro (mantém a ordem entre elas)
    Object.values(LIVRES).forEach(renderLivres);
    aplicarModoQuadro();
}

/* ---------------------------------------------------------------- MODO: simplificado ou detalhado (sem valor: detalhado, como nos
   projetos antigos). No simplificado, AC e AO são as digitadas (empreendimento.js) e as partes do detalhado somem */
const quadroSimples = () => $('inp-quadro-modo').value === 'simples';
function aplicarModoQuadro() {
    const simples = quadroSimples();
    $('row-quadro-areas').classList.toggle('qa-simples', simples);
    document.querySelectorAll('input[name="qa-modo"]').forEach(r => { r.checked = r.value === (simples ? 'simples' : 'detalhado'); });
}

/* ---------------------------------------------------------------- EVENTOS */
function initQuadro() {
    document.querySelectorAll('input[name="qa-modo"]').forEach(r => r.addEventListener('change', () => {
        $('inp-quadro-modo').value = r.value;
        aplicarModoQuadro(); schedule(); verificarAlteracao();
    }));
    aplicarModoQuadro();
    const tp = $('qa-tipologias');
    const guardarTp = e => {
        const el = e.target;
        if (redesenhando || !el.dataset.tp) return;
        tipologias[+el.dataset.tp][el.dataset.campo] = el.value;
        $('inp-tipologias').value = JSON.stringify(tipologias);
        schedule();                                    // campos com máscara não passam pelo recálculo automático
        renderPlantaNoQuadro();
    };
    ['input', 'change'].forEach(ev => tp.addEventListener(ev, guardarTp));        // change: texto final da máscara
    tp.addEventListener('click', e => {
        const b = e.target.closest('[data-remover-tp]');
        if (!b || !confirm(`Remover a TIPOLOGIA ${nTp(+b.dataset.removerTp)} do quadro de áreas?`)) return;
        tipologias.splice(+b.dataset.removerTp, 1);
        renderTipologias();
        schedule();
    });
    $('qa-planta').addEventListener('click', e => {
        if (e.target.closest('[data-usar-planta]')) usarPlanta();
        if (e.target.closest('[data-ir-planta]')) openTab('tab-comodos');
    });
    $('inp-uhs').addEventListener('input', renderPlantaNoQuadro);
    $('qa-tp-acrescentar').addEventListener('click', () => {
        tipologias.push(tipologiaVazia());
        renderTipologias();
        $(idTp(tipologias.length - 1, 'torres')).focus();
        schedule();
    });

    for (const g of Object.values(LIVRES)) {
        const corpo = $(g.corpo);
        const guardar = e => {
            const tr = e.target.closest('tr[data-i]');
            if (redesenhando || !tr || !e.target.dataset.campo) return;
            g.linhas[+tr.dataset.i][e.target.dataset.campo] = e.target.value;
            guardarLivres(g);
            schedule();                                // os campos de texto não passam pelo recálculo automático
        };
        ['input', 'change'].forEach(ev => corpo.addEventListener(ev, guardar));      // change: texto final da máscara
        corpo.addEventListener('click', e => {
            const tr = e.target.closest('.qa-remover') && e.target.closest('tr[data-i]');
            if (!tr) return;
            const l = g.linhas[+tr.dataset.i];
            if (!confirm(`Remover a linha "${l.nome || dicaLinha(g, l)}" do quadro de áreas?`)) return;
            g.linhas.splice(+tr.dataset.i, 1);
            renderLivres(g);
            schedule();
        });
    }
    $('qa-acrescentar').addEventListener('click', () => acrescentarLivre(LIVRES.outras, true));
    $('qa-lazer-acrescentar').addEventListener('click', () => acrescentarLivre(LIVRES.lazer, true));
    $('qa-lazer-acrescentar-nc').addEventListener('click', () => acrescentarLivre(LIVRES.lazer, false));
    carregarQuadro();
}
