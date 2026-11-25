/* UP! Urban Planning — aba IMPLANTAÇÃO: estudo de massa automático sobre o terreno da aba Imóvel
   • Quantos blocos: com uma tipologia, UHs do projeto ÷ (apartamentos por pavimento x pavimentos), arredondado para cima
     (192 UHs ÷ (8 x 4) = 6 blocos); com mais de uma, BLOCOS / TORRES de cada tipologia (aba Projeto).
     Bloco L x P: o digitado na tabela BLOCOS ou o padrão (área do pavimento ÷ profundidade padrão).
   • Afastamentos: das divisas, o recuo da zona (recuos.js), nunca menos que o mínimo; entre blocos, o parâmetro.
   • Exigências (aba Projeto): vagas de moradores + visitantes, área de lazer mínima (3 ou 1,5 m² por UH) e TO máxima.
   • GERAR PROPOSTA monta tudo (gerador.js); o usuário arrasta / gira os blocos e o lazer, e vias e vagas são refeitas em volta.
   O estudo vai no projeto (.jsk) no campo oculto inp-implantacao (JSON). */
'use strict';

/* Estado salvo: lote = assinatura do terreno (mudou o terreno ou a frente: nova proposta) • blocos: [{ id, x, y, ang }]
   lazer: [x0, y0, x1, y1] se o usuário arrastou o lazer (senão é automático) • dims: { tipologia: { L, P } } digitados
   param: parâmetros digitados (os demais vêm de REGRAS.IMPLANTACAO) • editado: o usuário mexeu na proposta */
const estudoVazio = () => ({ lote: '', blocos: [], lazer: null, dims: {}, param: {}, editado: false });
let IMPL = estudoVazio();
let implCtx = {};                                   // exigências do último cálculo (aba Projeto)
let implCen = null, implEst = null, implP = null, implNec = null, implExig = null, implRec = null;   // terreno, estudo e entradas
let implTela = null, implSvg = '', implChave = '', implSel = null, implTimer = 0;

/* =========================================================
   PARÂMETROS
   ========================================================= */
const IMPL_CAMPOS = [
    ['vagaL', 'VAGA: LARGURA (m)'], ['vagaC', 'VAGA: COMPRIMENTO (m)'], ['via', 'VIA INTERNA (m)'],
    ['afastBlocos', 'ENTRE BLOCOS (m)'], ['afastDivisa', 'DAS DIVISAS, NO MÍNIMO (m)'], ['calcada', 'PASSEIO EM VOLTA DO BLOCO (m)'],
    ['profBloco', 'PROFUNDIDADE DO BLOCO (m)'], ['areaApto', 'ÁREA POR APTO NO PAVIMENTO (m²)']
];
const IMPL_OPCOES = [['vagasRecuoFrente', 'VAGAS NO RECUO DE FRENTE'], ['vagasRecuoLateral', 'VAGAS NOS RECUOS LATERAIS / FUNDOS'],
    ['blocosPlanta', 'USAR OS TIPOS DE BLOCO DA PLANTA (A PROPOSTA ESCOLHE A COMBINAÇÃO)']];
const IMPL_POSITIVOS = ['vagaL', 'vagaC', 'via', 'profBloco', 'areaApto'];         // os demais aceitam zero
function padroesImplantacao() {
    const R = REGRAS.IMPLANTACAO;
    return { vagaL: R.vaga.largura, vagaC: R.vaga.comprimento, via: R.via,
             afastBlocos: R.afastamentoBlocos, afastDivisa: R.afastamentoDivisaMin, calcada: R.calcada, profBloco: R.profundidadeBloco,
             areaApto: R.areaPorApto, vagasRecuoFrente: R.vagasNoRecuoFrente, vagasRecuoLateral: R.vagasNoRecuoLateral, blocosPlanta: true };
}
// número digitado ("2,5" ou "2.5"); vazio ou inválido -> null
const numeroDigitado = v => { const n = numeroBR(v ?? ''); return Number.isFinite(n) ? n : null; };
function parametrosEstudo() {
    const p = padroesImplantacao();
    IMPL_CAMPOS.forEach(([k]) => { const n = numeroDigitado(IMPL.param[k]); if (n != null && (IMPL_POSITIVOS.includes(k) ? n > 0 : n >= 0)) p[k] = n; });
    IMPL_OPCOES.forEach(([k]) => { if (typeof IMPL.param[k] === 'boolean') p[k] = IMPL.param[k]; });
    // faixa de acúmulo da aba Empreendimento (acumulo.js), a mesma geometria: o gerador a põe junto à frente
    const fx = implCtx.acumuloFaixa, g = fx && geometriaAcumulo(fx, true);
    p.faixa = g ? { L: g.L, A: g.A, topo: g.topo, reservado: g.reservado } : null;
    return p;
}
function renderParametros() {
    const pad = padroesImplantacao(), p = parametrosEstudo();
    $('im-param-campos').innerHTML = IMPL_CAMPOS.map(([k, rot]) => `<label><span class="cu-rotulo">${rot}</span>
            <input type="text" inputmode="decimal" class="cu-input" data-param="${k}" value="${escHtml(IMPL.param[k] ?? '')}" placeholder="${fmt(pad[k])}"></label>`).join('')
        + IMPL_OPCOES.map(([k, rot]) => `<label class="im-check"><input type="checkbox" data-param="${k}"${p[k] ? ' checked' : ''}> ${rot}</label>`).join('');
}

/* =========================================================
   ENTRADAS: blocos, recuos e exigências
   ========================================================= */
/* Blocos a posicionar. Devolve { defs: [{ id, w, h, rotulo, legenda }], linhas (por tipologia), conta, falta } */
function blocosNecessarios(uhs, p) {
    const tps = tipologias.map((t, i) => ({ i, torres: parseInt(t.torres, 10) || 0, pav: parseInt(t.pav, 10) || 0,
                                            aptos: parseInt(t.aptos, 10) || 0, ao: parseBR(t.aoTerreo) }));
    let lista, conta;
    if (tps.length === 1) {
        const t = tps[0], porBloco = t.pav * t.aptos;
        if (!(uhs > 0) || !porBloco) return { defs: [], linhas: tps, falta: 'Informe as UHs do projeto e, na TIPOLOGIA 01, os PAVIMENTOS e os APTOS / PAVIMENTO (aba Projeto).' };
        const n = Math.ceil(uhs / porBloco);
        lista = [{ ...t, n }];
        conta = `${n} ${n === 1 ? 'bloco' : 'blocos'} = ${uhs} UHs ÷ ${porBloco} UHs por bloco (${t.aptos} apartamentos x ${t.pav} pavimentos), arredondado para cima.`
            + (t.torres && t.torres !== n ? ` O quadro de áreas tem ${t.torres} em BLOCOS / TORRES.` : '');
    } else {
        if (!tps.every(t => t.torres > 0 && t.pav > 0)) return { defs: [], linhas: tps, falta: 'Com mais de uma tipologia, informe BLOCOS / TORRES e PAVIMENTOS de cada uma (aba Projeto).' };
        lista = tps.map(t => ({ ...t, n: t.torres }));
        conta = lista.map(t => `Tipologia ${nTp(t.i)}: ${t.n} ${t.n === 1 ? 'bloco' : 'blocos'}`).join(' • ') + ' (BLOCOS / TORRES do quadro de áreas).';
    }
    let k = 0;
    const defs = lista.flatMap(t => {
        const d = dimsTipologia(t, p);
        return Array.from({ length: t.n }, (_, j) => ({ id: `${t.i}-${j}`, tp: t.i, w: d.L, h: d.P, ...(d.forma ? { forma: d.forma } : {}), ...(d.formas ? { formas: d.formas } : {}), rotulo: `BLOCO ${String(++k).padStart(2, '0')}`,
            legenda: `${lista.length > 1 ? 'T' + nTp(t.i) + ' • ' : ''}${t.pav} PAV.${t.aptos ? ` • ${t.aptos} AP/PAV` : ''}` }));
    });
    return { defs, linhas: lista, conta };
}
/* L x P do bloco: o digitado ou o padrão (P = profundidade padrão; L = área do pavimento ÷ P; área do pavimento = AO do térreo
   do quadro de áreas ou, sem ela, apartamentos x área por apartamento) */
function dimsTipologia(t, p) {
    const area = t.ao > 0 ? t.ao : t.aptos * p.areaApto;
    let Pp = p.profBloco, Lp = area > 0 ? Math.round(Math.max(Pp, area / Pp) * 10) / 10 : Pp;
    // contorno do BLOCO desenhado na aba Compartimentos (a mesma tipologia: pavimentos e aptos iguais): a forma real
    const fp = formaDoBloco(t);
    if (fp) { Lp = fp.L; Pp = fp.P; }
    const s = IMPL.dims[t.i] || {}, L = numeroDigitado(s.L), P = numeroDigitado(s.P), digitado = L > 0 || P > 0;
    return { L: L > 0 ? L : Lp, P: P > 0 ? P : Pp, Lp, Pp, daAO: t.ao > 0, forma: fp && !digitado ? fp.pts : null, formas: fp && !digitado ? fp.aneis : null };
}
/* TIPOS DE BLOCO DA PLANTA (passo Bloco da aba Compartimentos: edificioPlanta.blocos). Combinações que atendem as UHs:
   cada tipo sozinho e os pares (n do 1º, o 2º completa); as de menor ocupação (com o entorno) vão ao motor, que escolhe.
   Devolve { opcoes: [{ mix, defs, linhas, conta }], escolhida(mix) } ou null (sem tipos, sem UHs ou opção desligada) */
const MAX_COMBINACOES = 6;
function catalogoPlanta(uhs, p) {
    const ed = typeof edificioPlanta !== 'undefined' && edificioPlanta, cat = ed && Array.isArray(ed.blocos) ? ed.blocos : [];
    if (!p.blocosPlanta || !cat.length || !(uhs > 0)) return null;
    const comEntorno = t => { const e = t.grama + t.calcada; return { ...t, e, cap: t.uhs || t.uhsPav * t.pav, W: t.L + 2 * e, H: t.P + 2 * e }; };
    const tipos = cat.filter(t => (t.cat || 'res') === 'res').map(comEntorno);   // apartamentos: combinados pelas UHs
    const fixos = cat.filter(t => (t.cat || 'res') !== 'res' && t.qtd > 0).map(comEntorno);   // lazer e apoio: a quantidade do tipo, em todas
    if (!tipos.length) return null;
    const listas = new Map(), add = ns => { const k = ns.join(','); if (ns.some(n => n > 0) && !listas.has(k)) listas.set(k, ns); };
    tipos.forEach((t, i) => add(tipos.map((_, k) => k === i ? Math.ceil(uhs / t.cap) : 0)));
    tipos.forEach((a, i) => tipos.forEach((b, j) => { if (j === i) return;
        for (let n = 1; n * a.cap < uhs; n++) add(tipos.map((_, k) => k === i ? n : k === j ? Math.ceil((uhs - n * a.cap) / b.cap) : 0)); }));
    const ocupa = ns => ns.reduce((s, n, i) => s + n * tipos[i].W * tipos[i].H, 0);
    const montar = ns => {
        let k = 0;
        const def = (t, j, rotulo, legenda) => ({ id: `${t.id}-${j}`, tp: 'c-' + t.id, w: t.W, h: t.H, uhs: t.cap, forma: t.contorno.map(([x, y]) => [x + t.e, y + t.e]),
            ...(t.aneis ? { formas: t.aneis.map(a => a.map(([x, y]) => [x + t.e, y + t.e])) } : {}),
            entorno: { grama: t.grama, calcada: t.calcada }, rotulo, legenda });
        const defs = [...ns.flatMap((n, i) => Array.from({ length: n }, (_, j) => { const t = tipos[i];
                return def(t, j, `BLOCO ${String(++k).padStart(2, '0')}`, `${t.nome} • ${t.pav} PAV. • ${t.uhs && t.uhs !== t.uhsPav * t.pav ? t.uhs + ' AP' : t.uhsPav + ' AP/PAV'}`); })),
            ...fixos.flatMap(t => Array.from({ length: t.qtd }, (_, j) => def(t, j, t.nome.toUpperCase(), t.cat === 'lazer' ? 'LAZER' : 'APOIO')))];
        const linhas = [...tipos.map((t, i) => ({ cat: true, nome: t.nome, n: ns[i], pav: t.pav, L: t.L, P: t.P, W: t.W, H: t.H })).filter(l => l.n),
                        ...fixos.map(t => ({ cat: true, nome: t.nome, n: t.qtd, pav: 1, L: t.L, P: t.P, W: t.W, H: t.H }))];
        const total = ns.reduce((s, n, i) => s + n * tipos[i].cap, 0);
        return { mix: ns.join(','), defs, linhas, conta: `${linhas.filter((_, i) => i < linhas.length - fixos.length).map(l => `${l.n} × ${l.nome}`).join(' + ')} = ${total} UHs para ${uhs}`
            + (fixos.length ? ` • mais ${fixos.map(t => `${t.qtd} × ${t.nome}`).join(', ')}` : '') + ' (tipos de bloco da planta; a combinação é escolhida ao GERAR PROPOSTA).' };
    };
    const opcoes = [...listas.values()].sort((x, y) => ocupa(x) - ocupa(y)).slice(0, MAX_COMBINACOES).map(montar);
    return { opcoes, escolhida: mix => opcoes.find(o => o.mix === mix) || opcoes[0] };
}
/* Forma do bloco vinda da planta (edificioPlanta.tipologias[i].contorno, m, canto do retângulo envolvente em 0,0) */
function formaDoBloco(t) {
    const ed = typeof edificioPlantaAtual === 'function' && edificioPlantaAtual(), tp = ed && ed.tipologias[t.i];
    if (!tp || !tp.contorno || tp.contorno.length < 3 || tp.pav !== t.pav || tp.aptos !== t.aptos) return null;
    const todos = (tp.aneis || [tp.contorno]).flat(), xs = todos.map(q => q[0]), ys = todos.map(q => q[1]);
    return { pts: tp.contorno, aneis: tp.aneis || null, L: Math.max(...xs), P: Math.max(...ys) };
}
/* Recuos da zona para os blocos: o maior entre o do térreo e o dos demais pavimentos (o bloco ocupa todos).
   IE do quadro de áreas; sem ele, estimado pelos pavimentos (blocos iguais: AC ÷ AO = nº de pavimentos) */
function recuosEstudo() {
    const z = recuosDoImovel();
    if (!z || !z.rec) return { frente: 0, lateral: 0, aviso: 'Informe o BAIRRO (aba Imóvel): sem a zona, os blocos ficam só ao afastamento mínimo das divisas.' };
    const { h } = alturaH(), pav = Math.max(0, ...tipologias.map(t => parseInt(t.pav, 10) || 0)), ie = projetoIE || pav || null;
    const valor = regra => { const r = avaliarRegra(regra, { ie, h }); return { v: Math.max(r.terreo.valor || 0, r.demais.valor || 0), falta: r.terreo.falta || r.demais.falta }; };
    const F = valor(z.rec.frente), Lt = valor($('inp-aplicar-oodc').value === 'SIM' ? z.rec.lateralOodc : z.rec.lateral), falta = F.falta || Lt.falta;
    return { frente: F.v, lateral: Lt.v, zona: z.zona, ieEstimado: !projetoIE && pav > 0,
             aviso: falta ? `Recuo da zona ${z.zona}: falta ${falta}; por enquanto vale só o afastamento mínimo das divisas.` : '' };
}

/* =========================================================
   ESTUDO
   ========================================================= */
const abaImplantacaoAberta = () => !$('tab-implantacao').classList.contains('hidden');
const agendarEstudo = (ms = 120) => { clearTimeout(implTimer); implTimer = setTimeout(() => atualizarEstudo(), ms); };
const ESTRATEGIAS = { fundos: 'fileiras a partir do fundo', esquerda: 'colunas a partir da esquerda', direita: 'colunas a partir da direita' };

/* =========================================================
   CÁLCULO EM SEGUNDO PLANO (Web Worker): a página não trava enquanto o estudo é calculado.
   O motor (gerador.js) vai para o worker como texto, o que funciona também com o site aberto do disco.
   Pedido novo com o worker ocupado: o cálculo antigo é interrompido. Sem worker, calcula na página.
   ========================================================= */
let implWorker = null, implOcupado = false, implVersao = 0;
function trabalhadorEstudo() {
    if (implWorker === false) return null;
    if (!implWorker) {
        try {
            const fonte = `'use strict';\nconst MOTOR = (${motorImplantacao.toString()})();\n`
                + 'onmessage = e => { const { id, tarefa, args } = e.data; let r;'
                + ' try { r = { id, ok: true, valor: MOTOR[tarefa](...args) }; } catch (err) { r = { id, ok: false, erro: String((err && err.stack) || err) }; }'
                + ' postMessage(r); };';
            implWorker = new Worker(URL.createObjectURL(new Blob([fonte], { type: 'text/javascript' })));
        } catch (e) { implWorker = false; return null; }
    }
    return implWorker;
}
function calcularNoMotor(tarefa, args) {
    const naPagina = () => new Promise((ok, falha) => setTimeout(() => { try { ok(MOTOR_IMPL[tarefa](...args)); } catch (e) { falha(e); } }, 20));
    if (implOcupado && implWorker) { implWorker.terminate(); implWorker = null; }
    const w = trabalhadorEstudo();
    if (!w) return naPagina();
    implOcupado = true;
    return new Promise((ok, falha) => {
        w.onmessage = e => { implOcupado = false; e.data.ok ? ok(e.data.valor) : falha(new Error(e.data.erro)); };
        w.onerror = e => {                             // o navegador não deixou criar o worker: daqui em diante, na página
            e.preventDefault();
            implOcupado = false; implWorker = false;
            naPagina().then(ok, falha);
        };
        w.postMessage({ id: implVersao, tarefa, args });
    });
}
const mostrarCalculando = sim => $('im-desenho').classList.toggle('calculando', sim);

/* Monta ou atualiza o estudo. nova: GERAR PROPOSTA (refaz tudo). Sem mudança nas entradas, só redesenha.
   O cálculo é feito em segundo plano; enquanto isso, o desenho mostra o estado anterior com o aviso "calculando" */
async function atualizarEstudo(nova = false) {
    clearTimeout(implTimer);
    if (!abaImplantacaoAberta()) return;
    const aneis = aneisDoTerreno();
    if (!aneis.length) {                           // sem terreno o estudo salvo continua guardado (o mapa pode ainda estar carregando)
        implVersao++;
        implCen = implEst = null; implChave = '';
        mostrarCalculando(false);
        mostrarAvisosEstudo([['fail', 'Nenhum terreno: carregue o KML / KMZ / SHP ou desenhe o terreno na aba Imóvel (grupo TERRENO).']]);
        html('im-desenho', ''); txt('im-info', ''); implSvg = '';
        return;
    }
    const p = parametrosEstudo(), rec = recuosEstudo(), cen = cenarioDeAneis(aneis, rec, p);
    const nec = blocosNecessarios(implCtx.uhs, p), exig = { vagas: implCtx.vagasExig || 0, lazer: implCtx.lazerExig || 0 };
    const cat = catalogoPlanta(implCtx.uhs, p);                   // tipos de bloco da planta: a combinação guardada (IMPL.mix) ou a 1ª
    if (cat) Object.assign(nec, { falta: '' }, cat.escolhida(IMPL.mix));
    const chave = () => JSON.stringify([cen.assinatura, cen.edificavel, cen.estacionavel, nec.defs.map(d => [d.id, d.w, d.h]), p, exig.lazer, IMPL.blocos, IMPL.lazer]);
    implCen = cen; implP = p; implNec = nec; implExig = exig; implRec = rec;
    if (!nova && chave() === implChave) { if (implEst || !nec.defs.length) desenharEstudoNaTela(); return; }    // nada mudou (ou já está calculando isso)
    implChave = chave();
    const versao = ++implVersao;
    if (!nec.defs.length) { implEst = null; mostrarCalculando(false); desenharEstudoNaTela(); return; }
    const gerar = nova || IMPL.lote !== cen.assinatura || !IMPL.blocos.length;
    if (gerar) implEst = null;                     // terreno novo: o desenho antigo não vale
    mostrarCalculando(true);
    desenharEstudoNaTela();
    let est;
    try {
        est = await (gerar && cat && cat.opcoes.length > 1 ? calcularNoMotor('gerarPropostaMista', [cen, cat.opcoes.map(o => o.defs), p, exig])
                   : gerar ? calcularNoMotor('gerarProposta', [cen, nec.defs, p, exig])
                           : calcularNoMotor('completarEstudo', [cen, blocosDoEstado(cen, nec.defs, p), p, exig, IMPL.lazer, true]));
    } catch (e) {
        if (versao === implVersao) { mostrarCalculando(false); implChave = ''; aviso('Não foi possível calcular o estudo: ' + e.message); }
        console.error(e);
        return;
    }
    if (versao !== implVersao) return;            // chegou um pedido mais novo: este resultado já não vale
    mostrarCalculando(false);
    implEst = est;
    if (gerar) Object.assign(IMPL, { lote: cen.assinatura, lazer: null, editado: false });
    if (gerar && cat) { const o = cat.opcoes[est.lista || 0] || cat.opcoes[0]; IMPL.mix = o.mix; Object.assign(nec, o); }   // combinação escolhida
    else if (!cat) delete IMPL.mix;
    implEst.menor = conferirBlocos(cen, implEst.blocos, p);
    const r2 = v => Math.round(v * 100) / 100;
    IMPL.blocos = implEst.blocos.map(({ id, x, y, ang }) => ({ id, x: r2(x), y: r2(y), ang: r2(ang) }));
    implChave = chave();
    salvarEstudo();
    desenharEstudoNaTela();
}

/* Blocos do projeto: os que já estão no estudo ficam onde estão (com o L x P atual); os novos entram no 1º lugar livre */
function blocosDoEstado(cen, defs, p) {
    const salvos = new Map(IMPL.blocos.map(b => [b.id, b]));
    const mantidos = defs.filter(d => salvos.has(d.id)).map(d => { const s = salvos.get(d.id); return { ...d, x: s.x, y: s.y, ang: s.ang }; });
    conferirBlocos(cen, mantidos, p);              // marca os que estão fora do terreno
    const novos = posicionarBlocos(cen, defs.filter(d => !salvos.has(d.id)), p, { ordem: 'fundos', ang: 0 }, mantidos.filter(b => !b.fora));
    const porId = new Map([...mantidos, ...novos].map(b => [b.id, b]));
    return defs.map(d => porId.get(d.id));
}

function salvarEstudo() {
    const v = JSON.stringify(IMPL);
    if ($('inp-implantacao').value === v) return;
    $('inp-implantacao').value = v;
    verificarAlteracao();
}

/* =========================================================
   TELA: avisos, desenho e quadros
   ========================================================= */
const mostrarAvisosEstudo = avisos => html('im-avisos', avisos.map(([t, m]) => `<p class="obs-msg obs-${t}">${escHtml(m)}</p>`).join(''));

function desenharEstudoNaTela() {
    const cen = implCen, estudo = implEst, p = implP, R = implRec, avisos = [];
    if (cen.semFrente) avisos.push(['warn', 'Nenhum lado marcado como FRENTE (mapa da aba Imóvel): o estudo usa o maior lado do terreno como frente.']);
    if (cen.outrosAneis) avisos.push(['warn', 'O terreno tem mais de um polígono: o estudo usa o que tem a maior frente.']);
    if (R.aviso) avisos.push(['warn', R.aviso]);
    if (implNec.falta) avisos.push(['warn', implNec.falta]);
    if (!cen.edificavel) avisos.push(['fail', 'Os recuos não deixam área edificável no terreno.']);
    if (estudo) {
        const fora = estudo.blocos.filter(b => b.fora).length;
        if (fora) avisos.push(['fail', `${fora === 1 ? '1 bloco não coube' : fora + ' blocos não couberam'} no terreno (à direita, fora dele). Diminua o bloco (L x P) ou os afastamentos, ou arraste para um espaço livre.`]);
        if (estudo.erroVias) avisos.push(['fail', estudo.erroVias]);
        if (implExig.lazer > 0 && !estudo.lazer) avisos.push(['fail', `Não coube a área de lazer mínima (${fmt(implExig.lazer)} m²) fora dos blocos e das vias.`]);
    }
    mostrarAvisosEstudo(avisos);
    txt('im-info', `Blocos a ${fmt(Math.max(R.frente, p.afastDivisa))} m da frente e ${fmt(Math.max(R.lateral, p.afastDivisa))} m das laterais e fundos`
        + (R.zona ? ` (zona ${R.zona}${R.ieEstimado ? ', IE estimado pelos pavimentos' : ''})` : '') + ` • ${fmt(p.afastBlocos)} m entre blocos • via interna de ${fmt(p.via)} m`
        + (estudo && estudo.estrategia ? ` • proposta: blocos em ${ESTRATEGIAS[estudo.estrategia.ordem]}, a ${estudo.estrategia.ang}° da frente` : ''));
    implTela = desenharEstudo(cen, estudo, { sel: implSel, p, faixa: implCtx.acumuloFaixa });
    implSvg = implTela.svg;
    $('im-desenho').innerHTML = implSvg;
    $('im-lazer-auto').classList.toggle('hidden', !IMPL.lazer);
    renderQuadroEstudo(estudo);
}

function renderQuadroEstudo(estudo) {
    const p = implP, nec = implNec;
    // BLOCOS: L x P editáveis (em cinza, o padrão); não troca a tabela enquanto o usuário digita nela
    if (!$('im-blocos').contains(document.activeElement)) html('im-blocos', nec.linhas.map(t => {
        if (t.cat) return `<tr><td class="p-2 font-bold">${escHtml(t.nome.toUpperCase())} <span class="text-[10px] font-normal text-slate-500">(tipo de bloco da planta)</span></td>
            <td class="p-2 text-center">${t.n}</td><td class="p-2 text-center">${t.pav}</td><td class="p-2 text-center">${fmt(t.L)}</td><td class="p-2 text-center">${fmt(t.P)}</td>
            <td class="p-2 text-center whitespace-nowrap" title="Com o gramado e a calçada: ${fmt(t.W)} × ${fmt(t.H)} m">${fmt(t.W * t.H)} m²</td></tr>`;
        const d = dimsTipologia(t, p), s = IMPL.dims[t.i] || {};
        const inp = (k, pad, rot) => `<input type="text" inputmode="decimal" class="input-yellow im-dim" data-dim="${k}" data-tp="${t.i}" value="${escHtml(s[k] ?? '')}" placeholder="${fmt(pad)}" aria-label="${rot} do bloco da tipologia ${nTp(t.i)}">`;
        return `<tr><td class="p-2 font-bold">TIPOLOGIA ${nTp(t.i)}${d.daAO ? '' : ' <span class="text-[10px] font-normal text-slate-500">(área estimada)</span>'}</td>
            <td class="p-2 text-center">${t.n ?? '-'}</td><td class="p-2 text-center">${t.pav || '-'}</td>
            <td class="p-1">${inp('L', d.Lp, 'Comprimento')}</td><td class="p-1">${inp('P', d.Pp, 'Profundidade')}</td>
            <td class="p-2 text-center whitespace-nowrap">${fmt(d.L * d.P)} m²</td></tr>`;
    }).join(''));
    txt('im-conta', nec.conta || '');

    const linha = (k, s, ex, es, rot) => { txt('im-ex-' + k, ex); txt('im-es-' + k, es); setStatus('im-st-' + k, s, rot); };
    if (!estudo) {
        ['blocos', 'afast', 'vagas', 'lazer', 'acumulo', 'to'].forEach(k => linha(k, 'na', '-', '-'));
        txt('im-es-livre', '-');
        return;
    }
    const n = estudo.blocos.length, noLote = estudo.blocos.filter(b => !b.fora), dentro = estudo.blocos.filter(b => b.dentro).length;
    linha('blocos', est(dentro === n), String(n), `${dentro} de ${n}`);
    linha('afast', n < 2 ? 'na' : est(estudo.menor >= p.afastBlocos - 0.02), `≥ ${fmt(p.afastBlocos)} m`, n < 2 ? '-' : `menor: ${fmt(estudo.menor)} m`);
    const nv = estudo.vagas.length, ev = implExig.vagas;
    linha('vagas', est(nv >= ev, !(ev > 0)), ev > 0 ? String(ev) : '-', String(nv));
    const L = estudo.lazer, aL = L ? (L[2] - L[0]) * (L[3] - L[1]) : 0, eL = implExig.lazer;
    const lazerSobreBloco = L && noLote.some(b => GEOM.sobrepoem(GEOM.caixa(GEOM.encolher(L)), b.pts));
    if (eL > 0) linha('lazer', est(aL >= eL - 0.01 && !lazerSobreBloco), fmt(eL) + ' m²', L ? fmt(aL) + ' m²' : 'não coube');
    else linha('lazer', 'ok', 'NÃO EXIGIDA', L ? fmt(aL) + ' m²' : '-', 'DISPENSADA');
    if (p.faixa) linha('acumulo', est(!!estudo.faixa), `${fmt(p.faixa.L)} m na frente`, estudo.faixa ? 'junto à frente, livre' : 'não coube');
    else linha('acumulo', 'na', 'sem vagas', '-');
    const aoBlocos = noLote.reduce((s, b) => s + b.w * b.h, 0), toMax = implCtx.toMaxM2, areaLote = implCtx.areaLote || implCen.area;
    linha('to', est(aoBlocos <= toMax, !(toMax > 0)), toMax > 0 ? `máx. ${fmt(toMax)} m²` : '-', `${fmt(aoBlocos)} m² (${fmt(safeDiv(aoBlocos * 100, areaLote))}%)`);
    const areaCx = r => (r[2] - r[0]) * (r[3] - r[1]);
    const vias = (estudo.acesso ? areaCx(estudo.acesso) : 0) + estudo.corredores.reduce((s, r) => s + areaCx(r) - p.via * p.via, 0);   // cruzamento contado uma vez
    txt('im-es-livre', `≈ ${fmt(Math.max(0, implCen.area - aoBlocos - vias - nv * p.vagaL * p.vagaC - aL))} m²`);
}

/* =========================================================
   ARRASTAR E GIRAR
   ========================================================= */
let arrastoIm = null;
function pontoEstudo(e) {
    const svg = $('im-desenho').querySelector('svg');
    const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    return implTela.Pinv([q.x, q.y]);
}
/* giro com ímã: múltiplos de 90° e a direção de cada lado do terreno (até 4°); fora disso, graus inteiros */
function imantarGiro(a) {
    const norm = g => ((g % 360) + 540) % 360 - 180;
    const alvos = [0, 90, 180, -90, ...implCen.lados.flatMap(l => { const g = Math.atan2(l.b[1] - l.a[1], l.b[0] - l.a[0]) * 180 / Math.PI; return [g, g + 90, g + 180, g + 270]; })];
    const t = alvos.find(t => Math.abs(norm(a - t)) < 4);
    return t != null ? Math.round(norm(t) * 100) / 100 : Math.round(norm(a));
}
/* bloco movido pelo teclado ou pelo botão: redesenha na hora; vias e vagas são refeitas logo depois */
function moverSelecionado(fn) {
    const b = implSel && implEst && implEst.blocos.find(x => x.id === implSel);
    if (!b) { aviso('Clique num bloco do desenho para selecioná-lo.'); return; }
    fn(b);
    implEst.menor = conferirBlocos(implCen, implEst.blocos, implP);
    IMPL.blocos = implEst.blocos.map(({ id, x, y, ang }) => ({ id, x, y, ang }));
    IMPL.editado = true;
    desenharEstudoNaTela();
    agendarEstudo(350);
}

function initArrastoEstudo() {
    const box = $('im-desenho');
    box.addEventListener('pointerdown', e => {
        if (!implEst || e.button > 0) return;
        const alvo = e.target.closest('[data-bloco], [data-girar], [data-lazer]');
        if (!alvo) { if (implSel) { implSel = null; desenharEstudoNaTela(); } return; }
        e.preventDefault();
        box.focus({ preventScroll: true });
        const ini = pontoEstudo(e);
        if (alvo.dataset.lazer) arrastoIm = { tipo: 'lazer', ini, orig: implEst.lazer.slice() };
        else {
            const id = alvo.dataset.girar || alvo.dataset.bloco, b = implEst.blocos.find(x => x.id === id);
            if (!b) return;
            implSel = id;
            arrastoIm = { tipo: alvo.dataset.girar ? 'girar' : 'bloco', ini, b, orig: { x: b.x, y: b.y, ang: b.ang } };
        }
        try { box.setPointerCapture(e.pointerId); } catch (err) { /* ponteiro já solto: segue sem captura */ }
    });
    box.addEventListener('pointermove', e => {
        const a = arrastoIm;
        if (!a) return;
        const m = pontoEstudo(e), dx = m[0] - a.ini[0], dy = m[1] - a.ini[1], esc = implTela.esc;
        if (!a.moveu && Math.hypot(dx, dy) * esc < 3) return;          // até 3 px é clique (só seleciona)
        a.moveu = true;
        box.classList.add('arrastando');
        const r1 = v => Math.round(v * 10) / 10;
        if (a.tipo === 'lazer') {
            const o = a.orig, ddx = r1(dx), ddy = r1(dy);
            implEst.lazer = [o[0] + ddx, o[1] + ddy, o[2] + ddx, o[3] + ddy];
            box.querySelector('[data-lazer]').setAttribute('transform', `translate(${(ddx * esc).toFixed(1)} ${(-ddy * esc).toFixed(1)})`);
            return;
        }
        const { b, orig } = a;
        if (a.tipo === 'bloco') { b.x = r1(orig.x + dx); b.y = r1(orig.y + dy); }
        else b.ang = imantarGiro(Math.atan2(m[1] - b.y, m[0] - b.x) * 180 / Math.PI - 90);     // alça no eixo y do bloco
        const [cx, cy] = implTela.P([orig.x, orig.y]);
        const g = box.querySelector(`[data-bloco="${CSS.escape(b.id)}"]`);
        g.setAttribute('transform', `translate(${((b.x - orig.x) * esc).toFixed(1)} ${(-(b.y - orig.y) * esc).toFixed(1)}) rotate(${(orig.ang - b.ang).toFixed(1)} ${cx.toFixed(1)} ${cy.toFixed(1)})`);
        implEst.menor = conferirBlocos(implCen, implEst.blocos, implP);
        g.classList.toggle('im-erro', !b.ok);
    });
    const soltar = () => {
        const a = arrastoIm;
        arrastoIm = null;
        box.classList.remove('arrastando');
        if (!a) return;
        if (!a.moveu) { desenharEstudoNaTela(); return; }               // só selecionou: aparece a alça de giro
        if (a.tipo === 'lazer') IMPL.lazer = implEst.lazer.map(v => Math.round(v * 100) / 100);
        else IMPL.blocos = implEst.blocos.map(({ id, x, y, ang }) => ({ id, x, y, ang }));
        IMPL.editado = true;
        atualizarEstudo();                              // vias, vagas e lazer refeitos em segundo plano
    };
    box.addEventListener('pointerup', soltar);
    box.addEventListener('pointercancel', soltar);
    box.addEventListener('keydown', e => {
        if (!implSel) return;
        const d = e.shiftKey ? 0.1 : 0.5, mov = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, d], ArrowDown: [0, -d] }[e.key];
        if (e.key === 'Escape') { implSel = null; desenharEstudoNaTela(); return; }
        if (!mov && e.key.toLowerCase() !== 'r') return;
        e.preventDefault();
        moverSelecionado(b => {
            if (mov) { b.x = Math.round((b.x + mov[0]) * 100) / 100; b.y = Math.round((b.y + mov[1]) * 100) / 100; }
            else b.ang = imantarGiro(b.ang + 90);
        });
    });
}

function initImplantacao() {
    renderParametros();
    $('im-gerar').addEventListener('click', () => {
        if (IMPL.editado && !confirm('Gerar uma nova proposta? As posições atuais dos blocos e do lazer serão substituídas.')) return;
        implSel = null;
        atualizarEstudo(true);
    });
    $('im-girar').addEventListener('click', () => moverSelecionado(b => { b.ang = imantarGiro(b.ang + 90); }));
    $('im-lazer-auto').addEventListener('click', () => { IMPL.lazer = null; atualizarEstudo(); });
    $('im-btn-param').addEventListener('click', e => {
        const aberto = $('im-param').classList.toggle('hidden') === false;
        e.currentTarget.setAttribute('aria-expanded', String(aberto));
    });
    $('im-baixar').addEventListener('click', () => {
        if (implSvg) baixarArquivo(new Blob([implSvg], { type: 'image/svg+xml' }), `Estudo_de_massas - ${($('inp-projeto').value || 'projeto').trim()}.svg`);
    });
    $('im-param-campos').addEventListener('change', e => {
        const el = e.target, k = el.dataset.param;
        if (!k) return;
        if (el.type === 'checkbox') IMPL.param[k] = el.checked;
        else if (el.value.trim() === '') delete IMPL.param[k];
        else IMPL.param[k] = el.value.trim();
        atualizarEstudo();
    });
    $('im-blocos').addEventListener('change', e => {
        const el = e.target, k = el.dataset.dim;
        if (!k) return;
        const s = IMPL.dims[el.dataset.tp] || (IMPL.dims[el.dataset.tp] = {});
        if (el.value.trim() === '') delete s[k];
        else s[k] = el.value.trim();
        atualizarEstudo();
    });
    initArrastoEstudo();
}

MODULO('implantacao', {
    iniciar: initImplantacao,
    calcular(ctx) {
        implCtx = { uhs: ctx.uhs || 0, vagasExig: ctx.vagasExig || 0, lazerExig: ctx.lazerExig || 0, toMaxM2: ctx.toMaxM2 || 0, areaLote: ctx.areaLote || 0,
                    acumuloFaixa: ctx.acumuloFaixa || null };
        if (ready && abaImplantacaoAberta()) agendarEstudo();
        return [];
    },
    aoAbrir() { atualizarEstudo(); },
    carregarCampos() {
        IMPL = { ...estudoVazio(), ...(lerJson($('inp-implantacao').value) || {}) };
        implEst = null; implChave = ''; implSel = null;
        renderParametros();
    },
    carregarProjeto: () => atualizarEstudo()        // depois do mapa do projeto (aba Imóvel); o projeto só conta como aberto ao terminar
});
