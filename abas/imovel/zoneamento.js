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

/* Notas de uma tabela, no rodapé dela (a linha do rodapé some quando não há nota) */
function renderNotas(id, linhas) {
    html(id, linhas.map(l => `<p>${l}</p>`).join(''));
}

/* =========================================================
   ZONEAMENTO DO BAIRRO
   Preenche os quadros a partir das bases; devolve o que foi encontrado (null = sem dado)
   ========================================================= */
function renderZoneamento(areaLote) {
    const bairro = $('inp-bairro').value;
    const amb = ambientalDoBairro(bairro);                  // zoneamento ambiental
    const zu = zonaDoBairro(bairro);                        // zona urbana e macrozona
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
    se(zu, 'txt-zona-urbana', () => zu.sigla || zu.zona);                         // fora dos bairros: ZEU / ZONA RURAL
    se(zu, 'txt-macrozona', () => String(zu.macrozona).split(' - ').pop());      // "MACROZONA 2 - MZ 2" -> "MZ 2" (o rótulo já diz macrozona)
    const reg = regiaoDoBairro(bairro);                     // região urbana (ficha do imóvel): campo só de leitura
    $('txt-regiao-urbana').value = reg ? reg.regiao : '';

    /* índices e instrumentos urbanísticos; coeficiente e, na linha de baixo, a área equivalente no lote: 2,00 / (20.000,00 m²) */
    const coef = (v, notas = '') => fmt(v) + notas + (areaLote > 0 ? `\n(${fmt(areaLote * v)}\u00A0m²)` : '');   // a área numa linha só (espaço fixo antes do m²)
    se(b, 'txt-to-limite-pct', () => (b.toTexto ? toEmPorcentagem(b.toTexto) : `${fmt(b.to * 100)}%`) + refs(b.toNotas));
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

    return { amb, b, usos, zona };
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

/* Categorias de uso de cada grupo, em ordem: as que a zona não permite e as que a via não comporta ficam riscadas em
   vermelho, as que dependem de nota pontilhadas e a categoria do projeto destacada. Notas dependentes vão para `notas`. */
function renderUsos(usos, via, ctx, catSel, notas, zona) {
    let riscou = false;
    CAMPOS_USO.forEach(c => {
        if (!usos) return html('txt-uso-' + c, '-');
        const permitidas = [...usos[c].matchAll(/([A-Z]+\d+)\s*(\(\*+\))?/g)].map(m => ({ cod: m[1], tok: m[1] + (m[2] || '') }));
        const doGrupo = categoriasDoGrupo(LETRA_USO[c]), vistas = new Set(permitidas.map(p => p.cod));
        const foraDaZona = [...doGrupo.keys()].filter(k => !vistas.has(k)).map(cod => ({ cod, fora: true }));
        html('txt-uso-' + c, [...permitidas, ...foraDaZona].sort((p, q) => numeroCategoria(p.cod) - numeroCategoria(q.cod)).map(({ cod, tok, fora }) => {
            if (fora) {
                riscou = true;
                return `<span class="uso-fail" title="Não permitida na zona ${escHtml(zona || '')} - ${escHtml(doGrupo.get(cod))}">${cod}</span>`;
            }
            const sv = Number.isFinite(via) ? situacaoVia(cod, via, ctx) : null;
            const cls = [cod === catSel ? 'uso-sel' : '', sv && sv.s !== 'ok' ? 'uso-' + sv.s : ''].filter(Boolean).join(' ');
            if (sv && sv.s === 'cond') notas.add(sv.nota);
            if (sv && sv.s === 'fail') riscou = true;
            const dica = sv && sv.s !== 'ok' ? ` title="Exige via ≥ ${fmt(sv.base)} m${sv.s === 'cond' ? ` (VERIFICAR NOTA (${sv.nota}))` : ''}"` : '';
            return cls ? `<span class="${cls}"${dica}>${tok}</span>` : tok;
        }).join(', ') || '-');
    });
    $('row-uso-legenda').classList.toggle('hidden', !riscou);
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
function vincularNotas() {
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

/* =========================================================
   CÁLCULO DA ABA (nucleo/sistema.js)
   ========================================================= */
MODULO('imovel', {
    /* terreno e zoneamento: vão para o contexto, usados pelas outras abas */
    calcular(ctx) {
        const areaLote = parseBR($('inp-area-lote').value), largVia = parseBR($('inp-faixa-dominio').value);
        const { amb, b, usos, zona } = renderZoneamento(areaLote);
        const faixaVia = largVia > 0 ? faixaPelaVia(largVia) : null, limiteUhZona = limiteUhDaZona(zona);   // Z5 / ZEU: sem olhar a via
        html('txt-limite-unidades-max', limiteUhZona ? textoLimiteUhZona(limiteUhZona) : faixaVia ? textoLimiteUH(faixaVia) : '-');
        Object.assign(ctx, { areaLote, iptuVal: parseBR($('inp-iptu').value), largVia, temVia: largVia > 0, amb, b, usos, zona,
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
