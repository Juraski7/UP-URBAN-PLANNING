/* UP! Urban Planning — aba IMÓVEL: zoneamento do bairro (tabelas PDDUA_* da cidade; referências também na aba Empreendimento),
   compatibilidade locacional e quadro de OBSERVAÇÕES */
'use strict';

const refs = ns => ns.length ? ' ' + ns.map(n => `(${n})`).join(' ') : '';     // marcas de nota: " (1) (4)"
const ieTxt = v => v == null ? 'LIVRE' : fmt(v, 1);                            // IE null = livre
// TO por pavimento vem como coeficiente ("Térreo e 1º Pavimento - 0,7"): exibe em porcentagem ("70%")
// e cada pavimento numa linha ("…- 70%↵Demais pavimentos - 50%"): a planilha traz tudo numa linha só
const toEmPorcentagem = texto => texto.replace(/- (0,\d+)/g, (m, v) => '- ' + fmt(parseFloat(v.replace(',', '.')) * 100, 0) + '%')
    .replace(/(\d%)\s+(?=[A-Za-zÀ-ÿ])/g, '$1\n');
const numerosDeNota = texto => [...new Set((String(texto).match(/\((\d+)\)/g) || []).map(m => +m.slice(1, -1)))];
const crescente = (a, b) => a - b;

/* Notas de uma tabela, no rodapé dela (a linha do rodapé some quando não há nota; guarda raw para vincularNotas não invalidar html()) */
function renderNotas(id, linhas) {
    const el = $(id), h = linhas.map(l => `<p>${l}</p>`).join('');
    if (el.dataset.raw === h) return;
    el.dataset.raw = h;
    el.innerHTML = h;
    notasSujas = true;
}
let notasSujas = true;

/* =========================================================
   ENQUADRAMENTO (Decreto 15.123/2022): o lote que toca uma ZEIE (Art. 6º), uma centralidade (Art. 4º) ou um eixo de
   adensamento (Art. 7º) usa os usos e os índices dessa zona (nessa ordem), no lugar da zona do bairro; basta tocar a camada
   (acima do mínimo da Análise geral). O zoneamento ambiental continua pelo bairro. O seletor ENQUADRAMENTO troca:
   zona do bairro (ex.: parcelamento do solo, Art. 8º) ou outra zona (opção do Art. 11).
   ========================================================= */
const SOBREPOSTAS = [
    { camada: 'PDDUA_ZONA_ESPECIAL_INTERESSE_ECONOMICO', zona: () => 'ZEIE', artigo: 'Art. 6º' },
    { camada: 'PDDUA_ZONAS_CENTRALIDADES', zona: () => 'ZC', artigo: 'Art. 4º' },
    { camada: 'PDDUA_EIXOS_ADENSAMENTO', zona: r => (m => m ? 'EA' + m[1] : null)(/EA\s*(\d)/.exec(r)), artigo: 'Art. 7º' }];
// zonas sobrepostas que o lote em análise toca: [{ zona, nome, parte, artigo }], na ordem de prioridade (a de maior parte antes)
function sobrepostasDoLote() {
    if (typeof insercao === 'undefined' || insercao.estado !== 'pronto') return [];
    return SOBREPOSTAS.flatMap(s => (insercao.camadas[s.camada] || []).map(a => ({ zona: s.zona(a.r), nome: a.r, parte: a.parte, artigo: s.artigo }))
        .filter(x => x.zona).sort((p, q) => (q.parte || 0) - (p.parte || 0)));
}
/* zona que vale para o imóvel: { zona, sigla, macrozona, bairro (zona do bairro), por (a sobreposta, 'escolha' ou null) } */
function zonaDoImovel() {
    const base = zonaDoBairro($('inp-bairro').value), escolha = ($('inp-enquadramento') || {}).value || '', sobre = sobrepostasDoLote();
    const alvo = escolha === 'bairro' ? null : escolha || (sobre[0] && sobre[0].zona);
    const daBase = base ? { ...base, bairro: base.sigla || base.zona, por: null, sobre } : null;
    if (!alvo || !indicesDaZona(alvo)) return daBase;
    return { zona: alvo, sigla: alvo, macrozona: base ? base.macrozona : '-', bairro: base ? base.sigla || base.zona : null,
             por: escolha ? 'escolha' : sobre[0], sobre };
}

document.addEventListener('change', e => { if (e.target.id === 'inp-enquadramento') schedule(); });     // select: o recálculo geral só escuta os input

/* =========================================================
   ZONEAMENTO DO BAIRRO
   Preenche os quadros a partir das bases; devolve o que foi encontrado (null = sem dado)
   ========================================================= */
function renderZoneamento(areaLote) {
    const bairro = $('inp-bairro').value;
    const amb = ambientalDoBairro(bairro);                  // zoneamento ambiental
    const zu = zonaDoImovel();                              // zona que vale (enquadramento) e macrozona
    const zona = zu && zu.zona;
    const b = zona && indicesDaZona(zona);                  // índices urbanísticos
    const usos = zona && usosDaZona(zona);                  // categorias de uso
    const lote = zona && lotesDaZona(zona);                 // lotes mínimos
    const rec = zona && recuosDaZona(zona);                 // recuos mínimos
    const se = (base, id, f) => txt(id, base ? f() : '-');

    /* zoneamento ambiental */
    se(amb, 'txt-za', () => amb.za);
    se(amb, 'txt-taxa-perm-min', () => fmt(amb.permMin) + '%' + (areaLote > 0 ? `\n${fmt(areaLote * amb.permMin / 100)}\u00A0m²` : ''));   // e, embaixo, a área permeável mínima do lote
    se(amb, 'txt-tra-min', () => fmt(amb.traMin));
    se(amb, 'txt-fator-alfa', () => fmt(amb.alfa));
    se(amb, 'txt-fator-beta', () => fmt(amb.beta));

    /* enquadramento */
    se(zu, 'txt-zona-urbana', () => zu.bairro);                                   // a do bairro (fora dos bairros: ZEU / ZONA RURAL)
    se(zu, 'txt-enquadramento', () => zu.sigla || zu.zona);
    const sobre = zu ? zu.sobre : sobrepostasDoLote(), por = zu && zu.por;
    txt('txt-enquadramento-nota', !zu ? '' : por === 'escolha' ? `Enquadramento escolhido: ${zu.zona} (no lugar da zona do bairro, ${zu.bairro}).`
        : por ? `O lote está em ${por.nome}${por.parte > 0 ? ' (' + fmtParte(Math.min(por.parte, 1)) + ')' : ''}: valem os usos e os índices da ${zu.zona} (Decreto 15.123/2022, ${por.artigo}). O zoneamento ambiental segue o bairro.`
            + (sobre.length > 1 ? ` Também toca: ${sobre.slice(1).map(s => s.nome).join(', ')}.` : '')
        : ($('inp-enquadramento').value === 'bairro' && sobre.length ? `Zona do bairro escolhida, embora o lote toque ${sobre.map(s => s.nome).join(', ')}.` : ''));
    se(zu, 'txt-macrozona', () => String(zu.macrozona).split(' - ').pop());      // "MACROZONA 2 - MZ 2" -> "MZ 2" (o rótulo já diz macrozona)
    const reg = regiaoDoBairro(bairro);                     // região urbana (ficha do imóvel): campo só de leitura
    $('txt-regiao-urbana').value = reg ? reg.regiao : '';

    /* índices e instrumentos urbanísticos; coeficiente e, na linha de baixo, a área equivalente no lote: 2,00 / (20.000,00 m²) */
    const coef = (v, notas = '') => fmt(v) + notas + (areaLote > 0 ? `\n(${fmt(areaLote * v)}\u00A0m²)` : '');   // a área numa linha só (espaço fixo antes do m²)
    const fachada = b && $('inp-fachada-ativa').value === 'SIM' && b.toFachada;     // multirresidencial com fachada ativa (nota da TO)
    se(b, 'txt-to-limite-pct', () => (fachada ? `${fmt(fachada.terreo * 100)}% térreo e 1º pav.
${fmt(fachada.demais * 100)}% demais pav.`
        : b.toTexto ? toEmPorcentagem(b.toTexto) : `${fmt(b.to * 100)}%`) + refs(b.toNotas));
    se(b, 'txt-camin', () => coef(b.camin));
    se(b, 'txt-cabas', () => coef(b.caBas));
    se(b, 'txt-camax', () => coef(b.caMax));
    se(b, 'txt-oodc-coef', () => b.oodc == null ? '-' : coef(b.oodc, refs(b.oodcNotas)));
    se(b, 'txt-ie-limites', () => `${ieTxt(b.ie)} / ${ieTxt(b.ieOodc)}` + refs(b.ieNotas));
    // referências da zona repetidas nos quadros da aba Empreendimento
    se(b, 'txt-ie-sem', () => ieTxt(b.ie));
    se(b, 'txt-ie-com', () => ieTxt(b.ieOodc));
    se(b, 'txt-ca-camin', () => `${fmt(b.camin)} (${fmt(areaLote * b.camin)} m²)`);
    se(b, 'txt-ca-cabas', () => `${fmt(b.caBas)} (${fmt(areaLote * b.caBas)} m²)`);
    se(b, 'txt-ca-camax', () => `${fmt(b.caMax)} (${fmt(areaLote * b.caMax)} m²)`);

    /* lotes mínimos */
    const medida = (v, un) => v == null ? '-' : `${fmt(v)} ${un}`;
    se(lote, 'txt-lote-area', () => medida(lote.area, 'm²'));
    se(lote, 'txt-lote-testada-esquina', () => medida(lote.testadaEsquina, 'm'));
    se(lote, 'txt-lote-testada-meio', () => medida(lote.testadaMeio, 'm'));

    /* recuos mínimos: aba Imóvel e coluna REGRA da aba Empreendimento */
    [['frente', 'frente'], ['lateral', 'lateral'], ['oodc', 'lateralOodc']].forEach(([id, k]) => {
        se(rec, 'txt-recuo-' + id, () => rec[k]);
        se(rec, 'txt-rec-' + id + '-regra', () => rec[k]);
    });

    /* observações: só as notas citadas pela zona */
    const citadasUso = new Set(usos ? Object.values(usos).join(' ').match(/\(\*+\)/g) : []);
    renderNotas('obs-categorias',
        CATEGORIA_USO_NOTAS.filter(n => citadasUso.has((n.match(/^\(\*+\)/) || [''])[0])).map(n => n + '.'));
    renderNotas('obs-indices',
        (b ? [...new Set([...b.toNotas, ...b.oodcNotas, ...b.ieNotas])] : [])
            .filter(n => INDICES_NOTAS[n]).sort(crescente).map(n => `(${n}) ${INDICES_NOTAS[n]}.`));
    renderNotas('obs-recuos',
        (rec ? numerosDeNota(Object.values(rec).join(' ')) : [])
            .filter(n => RECUOS_NOTAS[n]).sort(crescente).map(n => `(${n}) ${RECUOS_NOTAS[n]}.`));
    // categorias que a zona não admite: riscadas em vermelho na própria tabela CATEGORIAS DE USO (renderUsos)

    return { amb, b, usos, zona, zu, rec };
}

/* =========================================================
   COMPATIBILIDADE LOCACIONAL (categoria do empreendimento x zona x via)
   ========================================================= */
const CAMPOS_USO = ['residencial', 'varejista', 'atacadista', 'servicos', 'industrial', 'loteamento', 'especial'];
const LETRA_USO = { residencial: 'R', varejista: 'V', atacadista: 'A', servicos: 'S', industrial: 'I', especial: 'E' };    // loteamento: fora do Anexo IV

/* Categorias de cada grupo (LOUOS, Anexo IV): letra -> Map(categoria -> "porte: atividades"), para listar as não permitidas */
let categoriasPorGrupo = null;
function categoriasDoGrupo(letra) {
    categoriasPorGrupo ??= CAT_USO_DESC.reduce((g, it) => {
        const m = g[it.cat[0]] ??= new Map(), atual = m.get(it.cat);
        m.set(it.cat, (atual ? atual + ' | ' : '') + `${it.porte}: ${it.desc}`);
        return g;
    }, {});
    return categoriasPorGrupo[letra] || new Map();
}
const numeroCategoria = c => +c.replace(/\D/g, '');

/* Categorias de uso de cada grupo, em ordem. Filtro duplo: riscada em vermelho, a zona não permite; riscada em roxo, a zona
   permite mas a largura do viário não comporta (compatibilidade locacional); pontilhada, depende de nota; a categoria do
   projeto destacada. Notas dependentes vão para `notas`. */
function renderUsos(usos, via, ctx, catSel, notas, zona) {
    let foraZona = false, foraVia = false;
    CAMPOS_USO.forEach(c => {
        const el = $('txt-uso-' + c);
        if (!usos) {
            if (el.dataset.raw !== '-') { el.dataset.raw = '-'; el.innerHTML = '-'; notasSujas = true; }
            return;
        }
        const permitidas = [...usos[c].matchAll(/([A-Z]+\d+)\s*(\(\*+\))?/g)].map(m => ({ cod: m[1], tok: m[1] + (m[2] || '') }));
        const doGrupo = categoriasDoGrupo(LETRA_USO[c]), vistas = new Set(permitidas.map(p => p.cod));
        const foraDaZona = [...doGrupo.keys()].filter(k => !vistas.has(k)).map(cod => ({ cod, fora: true }));
        const h = [...permitidas, ...foraDaZona].sort((p, q) => numeroCategoria(p.cod) - numeroCategoria(q.cod)).map(({ cod, tok, fora }) => {
            if (fora) {
                foraZona = true;
                return `<span class="uso-zona" title="Não permitida na zona ${escHtml(zona || '')} - ${escHtml(doGrupo.get(cod))}">${cod}</span>`;
            }
            const sv = Number.isFinite(via) ? situacaoVia(cod, via, ctx) : null;
            const cls = [cod === catSel ? 'uso-sel' : '', sv && sv.s !== 'ok' ? (sv.s === 'fail' ? 'uso-via' : 'uso-' + sv.s) : ''].filter(Boolean).join(' ');
            if (sv && sv.s === 'cond') notas.add(sv.nota);
            if (sv && sv.s === 'fail') foraVia = true;
            const dica = sv && sv.s !== 'ok' ? ` title="${sv.s === 'fail' ? 'Permitida na zona, mas não comportada pela largura do viário: e' : 'E'}xige via ≥ ${fmt(sv.base)} m${sv.s === 'cond' ? ` (VERIFICAR NOTA (${sv.nota}))` : ''}"` : '';
            return cls ? `<span class="${cls}"${dica}>${tok}</span>` : tok;
        }).join(', ') || '-';
        if (el.dataset.raw !== h) { el.dataset.raw = h; el.innerHTML = h; notasSujas = true; }
    });
    $('row-uso-legenda').classList.toggle('hidden', !foraZona && !foraVia);
    $('leg-uso-zona').hidden = !foraZona; $('leg-uso-via').hidden = !foraVia;
}

/* Avalia a categoria escolhida; devolve os estados { zona, via } para o resumo/pendências */
function renderCompatibilidade({ usos, zona, largVia, faixaVia, faixaUH, acTotal, uhs, semUhs }) {
    const temVia = largVia > 0;
    const ctx = { ac: acTotal > 0 ? acTotal : NaN, uhs: semUhs ? NaN : uhs };
    const cat = codigoCategoria($('inp-categoria-uso').value);
    const notas = new Set();
    if (faixaVia && faixaVia.nota) notas.add(faixaVia.nota);
    if (faixaUH && faixaUH.nota) notas.add(faixaUH.nota);
    renderUsos(usos, temVia ? largVia : NaN, ctx, cat, notas, zona);

    // compatibilidade locacional: sem dado, a célula mostra só o selo SEM DADOS (no lugar do "-")
    const valorOuSelo = (id, valor) => { $(id).textContent = valor || ''; $(id).hidden = !valor; };
    valorOuSelo('txt-cl-categoria', cat && rotuloCategoria(cat));
    const perm = cat ? permissaoNaZona(usos, cat) : null;
    const sZona = !perm ? setStatus('st-cl-zona', 'na')
        : !perm.permitida ? setStatus('st-cl-zona', 'fail', 'NÃO PERMITIDA')
        : perm.nota ? setStatus('st-cl-zona', 'warn', 'VER NOTA ' + perm.nota)
        : setStatus('st-cl-zona', 'ok', 'PERMITIDA');

    const sv = cat ? situacaoVia(cat, largVia, ctx) : null;
    if (sv && sv.nota) notas.add(sv.nota);
    valorOuSelo('txt-cl-via', !sv ? ''
        : sv.exig === 0 ? (sv.reduziu ? `DISPENSADA (NOTA (${sv.nota}))` : 'SEM EXIGÊNCIA')
        : sv.s === 'cond' ? `${fmt(sv.base)} m (VERIFICAR NOTA (${sv.nota}))`
        : `${fmt(sv.exig)} m` + (sv.reduziu ? ` (REDUZIDA PELA NOTA (${sv.nota}))` : ''));
    const sVia = !sv || !temVia ? setStatus('st-cl-via', 'na')
        : sv.s === 'ok' ? setStatus('st-cl-via', 'ok', 'ATENDE')
        : sv.s === 'cond' ? setStatus('st-cl-via', 'warn', `VER NOTA (${sv.nota})`)
        : setStatus('st-cl-via', 'fail', 'NÃO ATENDE');
    html('txt-cl-infra', sv ? escHtml(sv.infra.join(', ') || 'NENHUMA') : `<span class="status-badge-fixed ${BADGE.na[1]}">${BADGE.na[0]}</span>`);

    renderNotas('obs-comp-locacional', [...notas].sort().map(n => `(${n}) ${COMP_LOCACIONAL_NOTAS[n]}`));

    return { zona: sZona, via: sVia };
}

/* =========================================================
   NOTAS ligadas à tabela: a marca "(5)" / "(***)" na célula leva à nota no rodapé da tabela e a marca da nota
   volta às células que a citam (as duas piscam). Passar o mouse na marca da célula mostra a nota.
   Cada grupo de notas vale só para as células da tabela dele (o "(5)" dos índices não é o "(5)" dos recuos).
   ========================================================= */
const MARCA_NOTA = /\((\d+|\*+)\)/g;
const CELULAS_DAS_NOTAS = {
    'obs-indices': ['txt-to-limite-pct', 'txt-oodc-coef', 'txt-ie-limites'],
    'obs-recuos': ['txt-recuo-frente', 'txt-recuo-lateral', 'txt-recuo-oodc'],
    'obs-categorias': CAMPOS_USO.map(c => 'txt-uso-' + c),
    'obs-comp-locacional': ['st-cl-zona', 'st-cl-via']
};
/* Troca as marcas de nota de um texto por elementos (só nos nós de texto que ainda não foram trocados) */
function marcarNotas(el, criar) {
    const nos = [], andar = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (andar.nextNode()) if (!andar.currentNode.parentElement.closest('.nota-ref, .nota-marca')) nos.push(andar.currentNode);
    nos.forEach(no => {
        const t = no.textContent;
        if (!MARCA_NOTA.test(t)) return;
        MARCA_NOTA.lastIndex = 0;
        const frag = document.createDocumentFragment();
        let ult = 0;
        t.replace(MARCA_NOTA, (m, _, i) => { frag.append(t.slice(ult, i), criar(m)); ult = i + m.length; });
        frag.append(t.slice(ult));
        no.replaceWith(frag);
    });
}
let ultimaChaveNotas = '';
function vincularNotas() {
    const chaveCel = Object.values(CELULAS_DAS_NOTAS).flat().map(id => ($(id) || {}).textContent || '').join('|');
    if (!notasSujas && chaveCel === ultimaChaveNotas) return;
    notasSujas = false;
    ultimaChaveNotas = chaveCel;
    Object.entries(CELULAS_DAS_NOTAS).forEach(([grupo, celulas]) => {
        const notas = {};                                                  // marca -> texto da nota
        [...$(grupo).querySelectorAll('p')].forEach(p => {
            const m = p.textContent.match(/^\s*(\((?:\d+|\*+)\))/);
            if (!m) return;
            notas[m[1]] = p.textContent.trim();
            if (!p.querySelector('.nota-marca')) {
                const marca = document.createElement('button');
                marca.type = 'button'; marca.className = 'nota-marca'; marca.dataset.grupo = grupo; marca.dataset.marca = m[1];
                marca.textContent = m[1]; marca.title = 'Mostrar na tabela';
                p.innerHTML = p.innerHTML.replace(m[1], marca.outerHTML);
            }
        });
        celulas.forEach(id => marcarNotas($(id), m => {
            if (!notas[m]) return m;                                        // marca sem nota no quadro: fica como texto
            const a = document.createElement('a');
            a.href = '#'; a.className = 'nota-ref'; a.dataset.grupo = grupo; a.dataset.marca = m; a.title = notas[m]; a.textContent = m;
            return a;
        }));
    });
}
function piscar(els) {
    els.forEach(el => { el.classList.remove('nota-pisca'); void el.offsetWidth; el.classList.add('nota-pisca'); });
    if (els[0]) els[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
}
document.addEventListener('click', e => {
    const ref = e.target.closest('.nota-ref'), marca = e.target.closest('.nota-marca');
    if (!ref && !marca) return;
    e.preventDefault();
    const { grupo, marca: m } = (ref || marca).dataset;
    if (ref) return piscar([...$(grupo).querySelectorAll('.nota-marca')].filter(b => b.dataset.marca === m).map(b => b.closest('p')));
    piscar([...document.querySelectorAll('.nota-ref')].filter(a => a.dataset.grupo === grupo && a.dataset.marca === m).map(a => a.closest('td') || a));
});

/* ZEIA no lote em análise (área medida no mapa, camadas.js), ao lado da ÁREA DO LOTE: com ZEIA 1, "(ÁREA ÚTIL …)" = área do
   lote − ZEIA 1; com ZEIA 2, "(ÁREA TOTAL … E ZEIA 2 …)"; com as duas, "(ÁREA ÚTIL … E ZEIA 2 …)". Só informa: TO, CA e as
   outras contas continuam pela ÁREA DO LOTE (normas.js, pddua.zeia-area) */
function renderAreaZeia(areaLote) {
    const el = $('txt-area-zeia');
    if (!el) return;
    const z = typeof zeiasDoLote === 'function' ? zeiasDoLote() : {}, z1 = z['ZEIA 1'], z2 = z['ZEIA 2'];
    const m2 = v => Number.isFinite(v) ? MASKS.area(v) : 'SEM MEDIDA', temLote = areaLote > 0;
    const partes = [], dicas = [];
    if (z1 != null) {
        partes.push('ÁREA ÚTIL ' + (temLote && Number.isFinite(z1) ? MASKS.area(Math.max(0, areaLote - z1)) : '-'));
        dicas.push(`Área útil: área do lote${temLote ? ` (${MASKS.area(areaLote)})` : ''} menos a parte em ZEIA 1 (${m2(z1)}, medida no mapa)`);
    } else if (z2 != null) partes.push('ÁREA TOTAL ' + (temLote ? MASKS.area(areaLote) : '-'));
    if (z2 != null) { partes.push('ZEIA 2 ' + m2(z2)); dicas.push(`Parte do lote em ZEIA 2: ${m2(z2)} (medida no mapa)`); }
    el.hidden = !partes.length;
    el.textContent = partes.length ? `(${partes.join(' E ')})` : '';
    el.title = dicas.join('\n');
}

/* =========================================================
   CÁLCULO DA ABA (nucleo/sistema.js)
   ========================================================= */
MODULO('imovel', {
    /* terreno e zoneamento: vão para o contexto, usados pelas outras abas */
    calcular(ctx) {
        const areaLote = parseBR($('inp-area-lote').value), largVia = parseBR($('inp-faixa-dominio').value);
        const { amb, b, usos, zona, zu, rec } = renderZoneamento(areaLote);
        renderAreaZeia(areaLote);
        const faixaVia = largVia > 0 ? faixaPelaVia(largVia) : null, limiteUhZona = limiteUhDaZona(zona);   // Z5 / ZEU: sem olhar a via
        html('txt-limite-unidades-max', limiteUhZona ? textoLimiteUhZona(limiteUhZona) : faixaVia ? textoLimiteUH(faixaVia) : '-');
        Object.assign(ctx, { areaLote, iptuVal: parseBR($('inp-iptu').value), largVia, temVia: largVia > 0, amb, b, usos, zona, zu, rec,
            semZon: !b || areaLote <= 0,                       // índices urbanísticos não podem ser avaliados
            faixaVia, limiteUhZona, limiteUH: limiteUhZona ?? (faixaVia ? faixaVia.maxUH : NaN) });
    },
    /* compatibilidade locacional: usa a área construída e as UHs da aba Empreendimento (quando o cliente tem a aba) */
    concluir(ctx) {
        const sCL = renderCompatibilidade({ usos: ctx.usos, zona: ctx.zona, largVia: ctx.largVia, faixaVia: ctx.faixaVia, faixaUH: ctx.faixaUH ?? null,
            acTotal: ctx.acTotal ?? 0, uhs: ctx.uhs ?? 0, semUhs: ctx.semUhs ?? true });
        vincularNotas();
        return [
            { id: 'row-comp-locacional', inp: 'inp-categoria-uso', s: sCL.zona, nome: 'Categoria de Uso na Zona', rot: 'VER NOTA' },
            { id: 'row-comp-locacional', inp: 'inp-faixa-dominio', s: sCL.via, nome: 'Compatibilidade Locacional (Via)', rot: 'VER NOTA' }
        ];
    }
});
