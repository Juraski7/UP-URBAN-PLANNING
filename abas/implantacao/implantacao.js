/* UP! Urban Planning — aba ESTUDO DE MASSAS: o GERADOR DE VAGAS E BLOCOS (pasta gerador/, vindo do protótipo _PARKING),
   numa moldura, como o PlantaLab na aba Compartimentos. Abre em BLOCOS × VAGAS (quantos apartamentos cabem com as vagas
   exigidas); a aba 1 do gerador faz só as vagas. A PROPOSTA antiga (até a v3.66) saiu: o gerador a substitui.
   Ponte (gerador/js/ponte.js): o UP! manda o terreno (o anel com a maior frente, em metros), os campos do projeto, os tipos
   de bloco do passo Bloco da planta (aba Compartimentos) e as regras da faixa de acúmulo; o gerador devolve o estado (campo
   oculto inp-implantacao-gerador, vai no .jsk), o resumo (quadros desta aba; guardado em inp-implantacao) e o desenho
   (relatório). Vagas exigidas: a regra da cidade (nucleo/vagas.js), a mesma no Projeto e no gerador, pelo número de AP do arranjo.
   Campos do projeto: TRAVADOS no gerador (recuos, PcD, idoso, faixa) ou SUGERIDOS (vaga,
   afastamento entre blocos, vagas nos recuos, pistas: valem quando mudam aqui; o usuário pode testar outro lá). */
'use strict';

let IMPL = { resumo: null, param: {} };                  // inp-implantacao: o resumo do gerador (e os parâmetros dos projetos antigos)
let implCtx = {};                                        // exigências do último cálculo (aba Projeto)
let gerPronto = false, gerSvg = '', gerEnviado = '', gerTimer = 0, gerEsperaSvg = null;
const molduraGerador = () => $('im-ger-moldura') && $('im-ger-moldura').contentWindow;
const avisarGerador = msg => { const w = molduraGerador(); if (w && gerPronto) w.postMessage({ app: 'up', ...msg }, ORIGEM_MSG); };
const abaImplantacaoAberta = () => !$('tab-implantacao').classList.contains('hidden');
const URL_GERADOR = () => { const u = comVersao('abas/implantacao/gerador/index.html'); return u + (u.includes('?') ? '&' : '?') + 'cidade=' + CLIENTE.cidade; };   // as regras da cidade

/* =========================================================
   O QUE VAI PARA O GERADOR
   ========================================================= */
/* Recuos dos blocos (RECUOS DOS BLOCOS, acima do gerador): MANUAIS (os digitados) ou DA ZONA: o maior entre o do térreo e o dos
   demais pavimentos (o bloco ocupa todos), com o IE e a altura h do Projeto; sem eles, os dos blocos da planta (ieParaRecuos e
   alturaH, recuos.js: a mesma conta da tabela RECUOS MÍNIMOS da aba Projeto). Devolve { frente, lateral, zona, origem, aviso } */
function recuosEstudo() {
    const pad = { frente: $('inp-im-recuo-frente'), lateral: $('inp-im-recuo-lateral') };
    if ($('inp-im-recuo-modo').value === 'MANUAL') {
        const v = el => { const n = parseBR(el.value); return Number.isFinite(n) && n >= 0 ? n : null; }, f = v(pad.frente), l = v(pad.lateral);
        return { frente: f || 0, lateral: l || 0, manual: true, origem: 'recuos digitados',
                 aviso: f == null || l == null ? 'RECUOS DOS BLOCOS manuais: digite a frente e as laterais / fundos (vazio vale 0, só o afastamento mínimo das divisas).' : '' };
    }
    const z = recuosDoImovel();
    if (!z || !z.rec) return { frente: 0, lateral: 0, aviso: 'Informe o BAIRRO (aba Imóvel): sem a zona, os blocos ficam só ao afastamento mínimo das divisas (ou use RECUOS DOS BLOCOS manuais).' };
    const alt = alturaH(), { ie, origem } = ieParaRecuos();
    const valor = regra => { const r = avaliarRegra(regra, { ie, h: alt.h }); return { v: Math.max(r.terreo.valor || 0, r.demais.valor || 0), falta: r.terreo.falta || r.demais.falta }; };
    const F = valor(z.rec.frente), Lt = valor($('inp-aplicar-oodc').value === 'SIM' ? z.rec.lateralOodc : z.rec.lateral), falta = F.falta || Lt.falta;
    const txtH = alt.h == null ? '' : `h ${fmt(alt.h)} m (${alt.deBloco ? `piso do último pavimento do ${alt.deBloco} a ${fmt(alt.altura)} m + ${fmt(REGRAS.ALTURA.acrescimo)}` : alt.estimada ? 'estimada pelos pavimentos' : 'altura do Projeto + ' + fmt(REGRAS.ALTURA.acrescimo)})`;
    return { frente: F.v, lateral: Lt.v, zona: z.zona, origem: [`zona ${z.zona}`, ie ? `IE ${fmt(ie, ie % 1 ? 2 : 0)} (${origem})` : '', txtH].filter(Boolean).join(' • '),
             aviso: falta ? `Recuo da zona ${z.zona}: falta ${falta}. Desenhe os blocos no passo Bloco da planta, preencha o quadro de áreas ou a altura na aba Projeto, ou use RECUOS DOS BLOCOS manuais; por enquanto vale só o afastamento mínimo das divisas.` : '' };
}
/* campos RECUOS DOS BLOCOS: manuais editáveis; da zona, mostram o valor calculado em cinza */
function mostrarCamposRecuo(rec) {
    const manual = $('inp-im-recuo-modo').value === 'MANUAL';
    [['inp-im-recuo-frente', 'frente'], ['inp-im-recuo-lateral', 'lateral']].forEach(([id, k]) => {
        const el = $(id); el.disabled = !manual; el.placeholder = manual ? '0,00' : fmt(rec[k] || 0);
    });
}
/* terreno: o anel com a maior frente, em metros (x leste, y norte), com a projeção para o GeoJSON */
function terrenoParaGerador() {
    const aneis = aneisDoTerreno();
    if (!aneis.length) return null;
    const todos = aneis.flatMap(anel => anel.map((l, i) => ({ anel, l, i }))), frentes = todos.filter(x => x.l.frente);
    const { anel, i } = (frentes.length ? frentes : todos).reduce((m, x) => (x.l.comp > m.l.comp ? x : m));
    const lados = ladosDoTerreno(), pr = projecaoLocal(lados.flatMap(l => [L.latLng(l.de.lat, l.de.lng), L.latLng(l.para.lat, l.para.lng)]));
    const o = pr.de([0, 0]), u = pr.de([1, 1]);
    const pts = anel.map(l => l.a.map(v => Math.round(v * 1000) / 1000));
    return { pts, frente: i, semFrente: !frentes.length, outrosAneis: aneis.length - 1,
             geo: { lng0: o.lng, lat0: o.lat, kx: 1 / (u.lng - o.lng), ky: 1 / (u.lat - o.lat) },
             nome: ($('inp-projeto').value || 'terreno').trim(), assinatura: pts.map(q => q.map(v => v.toFixed(2)).join(',')).join(' ') };
}
/* tipos de bloco do passo Bloco da planta (aba Compartimentos): os de apartamentos vão ao gerador; lazer e apoio ficam só
   no quadro (o gerador ainda não os põe no terreno) */
function blocosDaPlanta() {
    const ed = typeof edificioPlanta !== 'undefined' && edificioPlanta, cat = ed && Array.isArray(ed.blocos) ? ed.blocos.filter(t => t.L > 0 && t.P > 0) : [];
    const res = cat.filter(t => (t.cat || 'res') === 'res');
    return {
        tipos: res.map(t => ({ id: String(t.id), nome: t.nome || 'BLOCO', L: t.L, P: t.P, uh: t.uhs || t.uhsPav * t.pav, pav: t.pav,
            e: (t.grama || 0) + (t.calcada || 0), calcada: t.calcada || 0, formas: t.aneis || (t.contorno ? [t.contorno] : null),
            obs: `${t.pav} PAV. • gramado ${fmt(t.grama || 0)} + calçada ${fmt(t.calcada || 0)}`, ac: t.ac || 0, ao: t.ao || 0 })),
        outros: cat.filter(t => (t.cat || 'res') !== 'res').map(t => ({ nome: t.nome, cat: t.cat, qtd: t.qtd || 0, L: t.L, P: t.P, e: (t.grama || 0) + (t.calcada || 0) }))
    };
}
/* percentual para o gerador (PcD e idoso), para baixo em 6 casas */
const razao = v => String(Math.floor(v * 1e6) / 1e6).replace('.', ',');
const parametroAntigo = (k, pad) => { const n = numeroBR(IMPL.param && IMPL.param[k] != null ? String(IMPL.param[k]) : ''); return Number.isFinite(n) && n > 0 ? n : pad; };
function dadosParaGerador() {
    const R = REGRAS.IMPLANTACAO, RV = REGRAS.VAGAS, rec = recuosEstudo(), c = implCtx, fx = c.acumuloFaixa, ex = c.vagasExig || 0;
    const z = rec.manual ? 'RECUOS DOS BLOCOS manuais, Estudo de Massas' : rec.zona ? 'recuo da ' + rec.origem : 'sem a zona (aba Imóvel)', bool = (k, pad) => (typeof (IMPL.param || {})[k] === 'boolean' ? IMPL.param[k] : pad);
    const campos = {
        'p:recuoFrente': rec.frente || 0, 'p:recuoLateral': rec.lateral || 0,
        'b:recuoFrente': Math.max(rec.frente || 0, R.afastamentoDivisaMin), 'b:recuoLateral': Math.max(rec.lateral || 0, R.afastamentoDivisaMin),
        'p:pcdPct': ex > 0 ? razao(100 * (c.vagasPcdExig || 0) / ex) : RV.pcdMorador * 100,
        'p:idosoPct': ex > 0 ? razao(100 * (c.vagasIdosoExig || 0) / ex) : 0
    };
    const divisa = `${z}, no mínimo ${fmt(R.afastamentoDivisaMin)} m das divisas`;
    const origem = { 'p:recuoFrente': z, 'p:recuoLateral': z, 'b:recuoFrente': divisa, 'b:recuoLateral': divisa,
        'p:pcdPct': 'vagas PcD exigidas ÷ vagas exigidas, aba Projeto',
        'p:idosoPct': 'vagas de idoso exigidas ÷ vagas exigidas, aba Projeto',
        'p:perp': 'FAIXA DE ACÚMULO, perpendiculares por pista', 'p:divisa': 'FAIXA DE ACÚMULO, divisa do lado da desaceleração', 'p:pistasOpcao': 'FAIXA DE ACÚMULO, pistas' };
    const sugeridos = { 'p:vagaL': parametroAntigo('vagaL', R.vaga.largura), 'p:vagaC': parametroAntigo('vagaC', R.vaga.comprimento),
        'b:afastBlocos': parametroAntigo('afastBlocos', R.afastamentoBlocos),
        'p:vagasRecuoFrente': bool('vagasRecuoFrente', R.vagasNoRecuoFrente), 'p:vagasRecuoLateral': bool('vagasRecuoLateral', R.vagasNoRecuoLateral) };
    // ESPELHADOS: o mesmo campo da aba Projeto (faixa de acúmulo); mudar lá muda aqui, mudar aqui muda lá (mensagem 'campo': espelharNoProjeto)
    const espelhados = fx ? { 'p:perp': String(fx.perp), 'p:divisa': fx.viaPublica ? 'VIA' : 'LOTE', ...(fx.pistas >= 1 && fx.pistas <= 3 ? { 'p:pistasOpcao': String(fx.pistas) } : {}) } : {};
    // LAZER: o aberto = o exigido (aba Projeto) menos o construído da planta (blocos de lazer); APOIO e lazer construído: os blocos da planta
    const pl = blocosDaPlanta(), lz = lazerDoEstudo(pl);
    campos['b:lazerArea'] = Math.round(lz.aberto * 100) / 100;
    origem['b:lazerArea'] = `área de lazer exigida ${fmt(lz.exigido)} m² (aba Projeto)${lz.construido ? ` menos ${fmt(lz.construido)} m² de lazer construído da planta` : ''}`;
    sugeridos['b:lazerPartes'] = '3';
    const fixos = pl.outros.filter(o => o.qtd > 0).map(o => ({ nome: o.nome, cat: o.cat, qtd: o.qtd, L: o.L, P: o.P, w: o.L + 2 * o.e, h: o.P + 2 * o.e }));
    return { terreno: terrenoParaGerador(), campos, origem, sugeridos, espelhados, tipos: pl.tipos, fixos };
}
/* lazer do estudo: exigido (aba Projeto), construído (blocos de lazer da planta: L × P × quantidade) e o aberto que falta */
function lazerDoEstudo(pl) {
    const exigido = implCtx.lazerExig || 0, construido = pl.outros.filter(o => o.cat === 'lazer').reduce((s, o) => s + o.L * o.P * (o.qtd || 0), 0);
    return { exigido, construido, aberto: Math.max(0, exigido - construido) };
}
/* campo espelhado mudado no gerador: vai para o campo da aba Projeto (o Projeto recalcula e devolve o mesmo valor ao gerador) */
function espelharNoProjeto(k, v) {
    const s = String(v ?? '');
    if (k === 'p:pistasOpcao') {
        if (!/^[123]$/.test(s)) return;                                  // "comparar 1 e 2 pistas" fica só no gerador
        $('inp-acumulo-pistas').value = s === '3' ? 'N' : s;
        if (s === '3') $('inp-acumulo-pistas-n').value = '3';
    } else if (k === 'p:perp') { const n = Math.round(numeroBR(s)); if (!(n >= 0)) return; $('inp-acumulo-perp').value = String(n); }
    else if (k === 'p:divisa') $('inp-acumulo-divisa').value = s === 'VIA' ? 'VIA' : 'LOTE';
    else return;
    calcularTudo(); verificarAlteracao();
}
function carregarGerador() {
    const d = dadosParaGerador();
    gerEnviado = JSON.stringify(d);
    avisarGerador({ tipo: 'carregar', ...d, estado: $('inp-implantacao-gerador').value });
}
/* o projeto mudou: manda de novo só se o que vai ao gerador mudou, e só com a aba à vista (escondida, fica para quando
   ela abrir: aoAbrir) */
function atualizarGerador() {
    clearTimeout(gerTimer);
    gerTimer = setTimeout(() => {
        if (!gerPronto || !abaImplantacaoAberta()) return;
        const d = dadosParaGerador(), t = JSON.stringify(d);
        if (t === gerEnviado) return;
        gerEnviado = t;
        avisarGerador({ tipo: 'atualizar', ...d });
    }, 300);
}
/* a moldura só é carregada na primeira vez que a aba abre (o gerador é pesado); depois, só reenquadra */
function abrirMolduraGerador() {
    const f = $('im-ger-moldura');
    if (!f.getAttribute('src')) f.src = URL_GERADOR();
    else { atualizarGerador(); avisarGerador({ tipo: 'mostrar' }); }
}
function salvarEstudo() {
    const v = JSON.stringify(IMPL);
    if ($('inp-implantacao').value === v) return;
    $('inp-implantacao').value = v;
    verificarAlteracao();
}

window.addEventListener('message', e => {
    const d = e.data;
    if (!origemValida(e) || !d || d.app !== 'gerador' || e.source !== molduraGerador()) return;
    if (d.tipo === 'pronto') { gerPronto = true; gerPainel = ''; carregarGerador(); return; }
    if (d.tipo === 'campo') { if (String(d.chave).startsWith('up:')) campoDoPainel(d.chave.slice(3), d.valor); else espelharNoProjeto(d.chave, d.valor); return; }
    if (d.tipo === 'acao') { if (d.acao === 'levar') levarAoProjeto(); return; }
    if (d.tipo === 'estado') {
        if (d.svg) gerSvg = d.svg;
        if (!d.inicial) {
            IMPL.resumo = d.resumo || null;
            $('inp-implantacao-gerador').value = d.estado;
            salvarEstudo();
            verificarAlteracao();
        } else if (d.resumo && d.resumo.vagas != null) IMPL.resumo = d.resumo;    // reaberto: o mesmo resultado, sem contar como alteração
        renderEstudo();
        if (gerEsperaSvg && gerSvg) { gerEsperaSvg(); gerEsperaSvg = null; }
    }
});

/* =========================================================
   TELA: avisos, quadro dos blocos e verificação
   ========================================================= */
function renderEstudo() {
    const r = IMPL.resumo, c = implCtx, rec = recuosEstudo(), t = terrenoParaGerador(), pl = blocosDaPlanta(), avisos = [];
    if (!t) avisos.push(['fail', 'Nenhum terreno: carregue o KML / KMZ / SHP ou desenhe o terreno na aba Imóvel (grupo TERRENO).']);
    else {
        if (t.semFrente) avisos.push(['warn', 'Nenhum lado marcado como FRENTE (mapa da aba Imóvel): o estudo usa o maior lado do terreno como frente.']);
        if (t.outrosAneis) avisos.push(['warn', 'O terreno tem mais de um polígono: o estudo usa o que tem a maior frente.']);
    }
    if (rec.aviso) avisos.push(['warn', rec.aviso]);
    if (!pl.tipos.length) avisos.push(['warn', 'Nenhum tipo de bloco de apartamentos: desenhe os blocos no passo Bloco da planta (aba Compartimentos).']);
    if (r && r.invalido && r.motivo) avisos.push(['fail', 'Arranjo do gerador inválido: ' + r.motivo]);
    if (r && r.desatualizada) avisos.push(['warn', `Simulação do gerador desatualizada (${r.desatualizada}): clique em SIMULAR DE NOVO no gerador.`]);
    html('im-avisos', avisos.map(([k, m]) => `<p class="obs-msg obs-${k}">${escHtml(m)}</p>`).join(''));
    mostrarCamposRecuo(rec);
    const R = REGRAS.IMPLANTACAO;
    txt('im-info', `Blocos a ${fmt(Math.max(rec.frente || 0, R.afastamentoDivisaMin))} m da frente e ${fmt(Math.max(rec.lateral || 0, R.afastamentoDivisaMin))} m das laterais e fundos`
        + (rec.origem ? ` • ${rec.origem}` : '')
        + (r && r.afastMin != null ? ` • ${fmt(r.afastMin)} m entre blocos` : '') + (r && r.titulo ? ` • ${r.titulo}` : '') + (r && r.lado ? ` • frente no lado L${r.lado}` : ''));

    // BLOCOS: os do arranjo escolhido no gerador (blocos × vagas); sem ele, os tipos da planta
    const usados = r && r.tipos ? r.tipos : null, cel = v => `<td class="p-2 text-center">${v}</td>`;
    html('im-blocos', [
        ...(usados || pl.tipos.map(x => ({ ...x, n: null }))).map(x => `<tr><td class="p-2 font-bold">${escHtml(String(x.nome).toUpperCase())}</td>${cel(x.n ?? '-')}${cel(x.pav || '-')}${cel(x.uh || '-')}`
            + `${cel(`${fmt(x.L)} × ${fmt(x.P)}`)}${cel(`${fmt((x.L + 2 * x.e) * (x.P + 2 * x.e))} m²`)}</tr>`),
        ...pl.outros.map(x => { const postos = r && r.fixosPostos ? r.fixosPostos.filter(f => f.nome.startsWith(x.nome)).length : null;
            return `<tr><td class="p-2 font-bold">${escHtml(String(x.nome).toUpperCase())} <span class="text-[10px] font-normal text-slate-500">(${x.cat === 'lazer' ? 'lazer construído' : 'apoio'}${postos != null && postos < x.qtd ? `, ${postos} de ${x.qtd} no terreno` : ''})</span></td>`
                + `${cel(x.qtd)}${cel('1')}${cel('-')}${cel(`${fmt(x.L)} × ${fmt(x.P)}`)}${cel(`${fmt((x.L + 2 * x.e) * (x.P + 2 * x.e))} m²`)}</tr>`; })
    ].join('') || '<tr><td colspan="6" class="p-2 text-center text-slate-400">Desenhe os blocos no passo Bloco da planta (aba Compartimentos).</td></tr>');
    txt('im-conta', usados ? `${r.programa ? r.programa + ' • ' : ''}${r.ap} apartamentos em ${r.blocos} ${r.blocos === 1 ? 'bloco' : 'blocos'} (gerador, BLOCOS × VAGAS)`
        : pl.tipos.length ? 'Tipos de bloco da planta: SIMULAR BLOCOS × VAGAS no gerador escolhe quantos de cada.' : '');

    // VERIFICAÇÃO (ids im-ex-*, im-es-*, im-st-*: os vínculos de norma usam os EXIGIDO)
    const linha = (k, s, ex, es) => { txt('im-ex-' + k, ex); txt('im-es-' + k, es); setStatus('im-st-' + k, s); };
    const tem = r && r.vagas != null, bl = r && r.ap != null, sem = !(c.vagasExig > 0);
    linha('ap', bl ? est(r.ap >= c.uhs, !(c.uhs > 0)) : 'na', c.uhs > 0 ? `${c.uhs} UHs` : '-', bl ? `${r.ap} AP` : '-');
    linha('blocos', bl ? est(!r.foraRecuo) : 'na', bl ? String(r.blocos) : '-', bl ? `${r.blocos - r.foraRecuo} de ${r.blocos}` : '-');
    linha('afast', bl && r.blocos > 1 ? est(!r.pertos) : 'na', bl ? `≥ ${fmt(r.afastMin)} m` : '-', bl && r.menorAfast != null ? `menor: ${fmt(r.menorAfast)} m` : '-');
    // vagas exigidas (nucleo/vagas.js, a mesma conta do Projeto): pelas UHs do projeto e, com o arranjo, pelos AP dele
    // (vale a maior das duas; a outra vai junto quando é diferente)
    const vxProj = c.uhs > 0 ? vagasExigidas(c.uhs) : null, vxEst = bl ? vagasExigidas(r.ap) : null;
    const vx = vxProj && vxEst ? (vxEst.auto > vxProj.auto ? vxEst : vxProj) : vxProj || vxEst, porExtenso = v => `${v.moradores} mor.${v.visitantes ? ` + ${v.visitantes} vis.` : ''}`;
    const outra = vxProj && vxEst && vxProj.auto !== vxEst.auto ? (vx === vxProj ? ` • ${r.ap} AP do estudo: ${vxEst.auto}` : ` • ${c.uhs} UHs do projeto: ${vxProj.auto}`) : '';
    linha('vagas', tem ? est(r.vagas >= Math.max(c.vagasExig || 0, vx ? vx.auto : 0), sem && !bl) : 'na', vx ? `${vx.auto} (${porExtenso(vx)})${outra}` : '-', tem ? String(r.vagas) : '-');
    // PcD e idoso: com o arranjo, a regra sobre as vagas oferecidas por ele (visitantes = os exigidos para os AP; o resto, moradores),
    // como o gerador faz; só as vagas (aba 1 do gerador): as exigidas pelo Projeto
    const vxOf = bl && tem ? vagasExigidas(r.ap, REGRAS.VAGAS, { moradores: Math.max(0, r.vagas - vxEst.visitantes), visitantes: vxEst.visitantes }) : null;
    const exPcd = vxOf ? vxOf.pcd : c.vagasPcdExig || 0, exIdoso = vxOf ? vxOf.idoso : c.vagasIdosoExig || 0, sobre = vxOf ? ` (das ${r.vagas} do estudo)` : '';
    linha('pcd', tem ? est(r.pcd >= exPcd, sem && !vxOf) : 'na', sem && !vxOf ? '-' : exPcd + sobre, tem ? String(r.pcd) : '-');
    linha('idoso', tem ? est(r.idoso >= exIdoso, sem && !vxOf) : 'na', sem && !vxOf ? '-' : exIdoso + sobre, tem ? String(r.idoso) : '-');
    // motos e bicicletas: as do arranjo postas no desenho pelo gerador (campo "Motos e bicicletas"); senão, a área a reservar
    // (as vagas de REGRAS.VAGAS.motoBike, sem circulação)
    const vm = vxEst || vx, mb = REGRAS.VAGAS.motoBike, mp = (r && r.motosPostos) || [], postas = mp.reduce((t, m) => t + m.n, 0);
    const exMB = vm ? vm.motos + vm.bikes : 0, areaMB = exMB * mb.largura * mb.comprimento;
    linha('motos', !vm || !vm.motosBikes ? 'na' : bl && mp.length ? est(postas >= exMB) : 'warn', vm ? (vm.motosBikes ? `${vm.motos} motos + ${vm.bikes} bicicletas` : 'NÃO EXIGIDAS') : '-',
        !vm || !vm.motosBikes ? '-' : bl && mp.length ? `${postas} no desenho (${fmt(mp.reduce((t, m) => t + m.area, 0))} m²)` : `≈ ${fmt(areaMB)} m² a reservar`);
    if (vm && vm.motosBikes && !(bl && mp.length)) setStatus('im-st-motos', 'warn', 'FORA DO DESENHO');
    const fx = c.acumuloFaixa;
    linha('acumulo', tem && fx ? est(!!r.faixa) : 'na', fx ? `${fx.pistas} ${fx.pistas === 1 ? 'pista' : 'pistas'} • ${fmt(fx.L)} m` : 'sem vagas',
        tem ? (r.faixa ? `${r.faixa.pistas} ${r.faixa.pistas === 1 ? 'pista' : 'pistas'} • ${fmt(r.faixa.L)} m • ${r.faixa.veiculos} veíc.` : 'não coube') : '-');
    // LAZER: o aberto posto pelo gerador (o cenário de 1 a 3 partes) + o construído da planta posto no terreno; na aba 1, só a área livre
    const lz = lazerDoEstudo(pl), fixosPostos = (r && r.fixosPostos) || [];
    const construidoPosto = fixosPostos.filter(f => f.cat === 'lazer').reduce((s, f) => s + f.area, 0);
    if (lz.exigido > 0 && bl && r.lazerK != null) linha('lazer', est(r.lazerArea + construidoPosto >= lz.exigido - 0.01), fmt(lz.exigido) + ' m²',
        `${fmt(r.lazerArea)} m² em ${r.lazerK} parte${r.lazerK > 1 ? 's' : ''}${construidoPosto ? ` + ${fmt(construidoPosto)} m² construído` : ''}`);
    else if (lz.exigido > 0) linha('lazer', tem ? est(r.livre >= lz.aberto) : 'na', fmt(lz.exigido) + ' m²', tem ? `${fmt(r.livre)} m² livres (lazer não desenhado)` : '-');
    else linha('lazer', 'ok', 'NÃO EXIGIDA', '-');
    const toMax = c.toMaxM2, areaLote = c.areaLote || (r && r.lote) || 0, ao = bl ? r.areaBlocos + fixosPostos.reduce((s, f) => s + f.area, 0) : 0;
    linha('to', bl ? est(ao <= toMax, !(toMax > 0)) : 'na', toMax > 0 ? `máx. ${fmt(toMax)} m²` : '-', bl ? `${fmt(ao)} m²${areaLote ? ` (${fmt(safeDiv(ao * 100, areaLote))}%)` : ''}` : '-');
    // VIABILIDADE do arranjo: área construída dos blocos da planta (AC de cada tipo × quantidade), CA, IE por bloco (PDDUA, Anexo 1:
    // AC ÷ AO de cada edificação) e a OODC estimada (nucleo/outorga.js, a mesma conta da aba Outorga, com a AC do arranjo)
    const v = viabilidadeDoArranjo(r, pl), zb = c.b, ieTxt = x => (x == null ? 'livre' : fmt(x));
    linha('ca', v && zb ? (v.ca <= zb.caBas + 1e-9 ? 'ok' : v.ca <= zb.caMax + 1e-9 ? 'warn' : 'fail') : 'na',
        zb ? `básico ${fmt(zb.caBas)} • máx. ${fmt(zb.caMax)}` : '-', v ? `${fmt(v.ca, 3)} (${fmt(v.ac)} m²)` : '-');
    if (v && zb && v.ca > zb.caBas + 1e-9 && v.ca <= zb.caMax + 1e-9) setStatus('im-st-ca', 'warn', 'REQUER OODC');
    const cabe = (x, lim) => lim == null || x <= lim + 1e-9;
    linha('ie', v && zb ? (cabe(v.ie, zb.ie) ? 'ok' : cabe(v.ie, zb.ieOodc) ? 'warn' : 'fail') : 'na',
        zb ? `máx. ${ieTxt(zb.ie)}${zb.ieOodc !== zb.ie ? ` • c/ OODC ${ieTxt(zb.ieOodc)}` : ''}` : '-', v ? `${fmt(v.ie)} (${v.ieNome})` : '-');
    if (v && zb && !cabe(v.ie, zb.ie) && cabe(v.ie, zb.ieOodc)) setStatus('im-st-ie', 'warn', 'REQUER OODC');
    linha('oodc', v && v.oodc ? (v.oodc.adquirida > 0 ? 'warn' : 'ok') : 'na', v && v.oodc && v.oodc.adquirida > 0 ? `${fmt(v.oodc.adquirida)} m² a adquirir` : '-',
        v && v.oodc ? (v.oodc.adquirida > 0 ? `R$ ${fmt(v.oodc.valor)}` : 'não precisa') : '-');
    if (v && v.oodc && v.oodc.adquirida > 0) setStatus('im-st-oodc', 'warn', 'ESTIMADA');
    $('im-levar').disabled = !(r && r.vagas != null);
    txt('im-ex-livre', '-'); txt('im-es-livre', tem ? `≈ ${fmt(r.livre)} m²${areaLote ? ` (${fmt(safeDiv(r.livre * 100, areaLote))}%)` : ''}` : '-'); setStatus('im-st-livre', 'na', '-');
    txt('im-nota', !r ? 'Ainda sem cálculo: SIMULAR BLOCOS × VAGAS no gerador (ou GERAR VAGAS, na aba 1, para só as vagas).'
        : r.aba === 'blocos' ? 'Blocos × vagas: o arranjo escolhido no gerador (o vencedor ou o que foi clicado / ajustado à mão).' : 'Só as vagas (aba 1 do gerador): sem blocos.');
    // relatório: o desenho como imagem (o <style> do desenho do gerador não alcança o resto da página); só troca quando muda
    if ($('im-ger-impressao').dataset.svg !== String(gerSvg.length) + gerSvg.slice(-200)) {
        $('im-ger-impressao').dataset.svg = String(gerSvg.length) + gerSvg.slice(-200);
        html('im-ger-impressao', gerSvg ? `<img alt="Desenho do estudo de massas" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(gerSvg)}">` : '');
    }
    painelNoGerador();
}

/* =========================================================
   O QUADRO DENTRO DO GERADOR: a aba fica do tamanho da janela, só com o gerador (sem rolar a página); os avisos, os RECUOS
   DOS BLOCOS, o LEVAR AO PROJETO e os quadros vão para o painel da direita dele (mensagem 'painel'; gerador/js/ponte.js),
   refeitos a cada renderEstudo, só quando mudam. O que o usuário muda lá volta como 'campo' (chave 'up:<id>') ou 'acao'.
   O quadro daqui (#im-dados) fica para o relatório impresso e para a revisão campo a campo.
   ========================================================= */
let gerPainel = '';
function painelNoGerador() {
    const at = v => escHtml(String(v ?? '')), texto = el => at(el ? el.textContent.trim() : '');
    const rotulo = td => `${at([...td.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim())}${td.querySelector('span') ? `<small>${texto(td.querySelector('span'))}</small>` : ''}`;
    const modo = $('inp-im-recuo-modo'), campo = (id, rot) => { const el = $(id);
        return `<label>${rot}<input data-up="${id}" inputmode="decimal" value="${at(el.value)}" placeholder="${at(el.placeholder)}"${el.disabled ? ' disabled' : ''}></label>`; };
    const blocos = [...$('im-blocos').rows].map(tr => tr.cells.length < 6 ? `<tr><td colspan="5" class="vazio">${texto(tr)}</td></tr>`
        : `<tr><td>${rotulo(tr.cells[0])}</td>${[1, 2, 3, 4].map(i => `<td>${texto(tr.cells[i])}</td>`).join('')}</tr>`).join('');
    const verif = [...$('im-verificacao').rows].map(tr => { const st = tr.cells[3].firstElementChild;
        return `<tr><td>${rotulo(tr.cells[0])}</td><td>${texto(tr.cells[1])}</td><td><b>${texto(tr.cells[2])}</b></td><td><span class="${at(st.className)}">${texto(st)}</span></td></tr>`; }).join('');
    const h = `${$('im-avisos').innerHTML}
        <div class="up-recuos"><b>RECUOS DOS BLOCOS</b><select data-up="inp-im-recuo-modo" title="${at(modo.title)}">${[...modo.options].map(o => `<option value="${at(o.value)}"${o.selected ? ' selected' : ''}>${at(o.text)}</option>`).join('')}</select>
            <div class="up-par">${campo('inp-im-recuo-frente', 'Frente (m)')}${campo('inp-im-recuo-lateral', 'Laterais e fundos (m)')}</div></div>
        ${$('im-info').textContent ? `<p class="up-info">${texto($('im-info'))}</p>` : ''}
        <button type="button" class="up-levar" data-up-acao="levar"${$('im-levar').disabled ? ' disabled' : ''} title="${at($('im-levar').title)}">➜ LEVAR AO PROJETO: UHs E VAGAS</button>
        <table class="up-tab up-blocos"><thead><tr><th>BLOCOS</th><th>QTD</th><th>PAV</th><th>AP</th><th>L × P (m)</th></tr></thead><tbody>${blocos}</tbody></table>
        ${$('im-conta').textContent ? `<p class="up-nota">${texto($('im-conta'))}</p>` : ''}
        <table class="up-tab up-verif"><thead><tr><th>VERIFICAÇÃO</th><th>EXIGIDO</th><th>ESTUDO</th><th></th></tr></thead><tbody>${verif}</tbody></table>
        ${$('im-nota').textContent ? `<p class="up-nota">${texto($('im-nota'))}</p>` : ''}`;
    if (h === gerPainel) return;
    gerPainel = h;
    avisarGerador({ tipo: 'painel', html: h });
}
/* campo do painel no gerador (RECUOS DOS BLOCOS): vai para o campo daqui, como se fosse digitado */
function campoDoPainel(id, valor) {
    if (!['inp-im-recuo-modo', 'inp-im-recuo-frente', 'inp-im-recuo-lateral'].includes(id)) return;
    $(id).value = String(valor ?? '');
    $(id).dispatchEvent(new Event('input', { bubbles: true }));
    $(id).dispatchEvent(new Event('change', { bubbles: true }));
}

/* VIABILIDADE: { ac, ca, ie, ieNome, oodc } do arranjo de blocos × vagas (AC e AO de cada tipo vêm da planta) ou null */
function viabilidadeDoArranjo(r, pl) {
    if (!r || !r.tipos || !(implCtx.areaLote > 0)) return null;
    const porId = new Map(pl.tipos.map(t => [t.id, t])), usados = r.tipos.map(u => ({ ...u, t: porId.get(String(u.id)) })).filter(u => u.t && u.t.ac > 0 && u.t.ao > 0);
    if (!usados.length) return null;
    const ac = usados.reduce((s, u) => s + u.n * u.t.ac, 0) + (r.fixosPostos || []).reduce((s, f) => s + f.area, 0), alto = usados.reduce((m, u) => (!m || u.t.ac / u.t.ao > m.t.ac / m.t.ao ? u : m), null);
    const oodc = implCtx.zona ? calcularOodc({ ...parametrosOodc({ zona: implCtx.zona, areaLote: implCtx.areaLote, iptuVal: implCtx.iptuVal }), acTotal: ac }) : null;
    return { ac, ca: ac / implCtx.areaLote, ie: alto.t.ac / alto.t.ao, ieNome: alto.nome, oodc };
}
/* LEVAR AO PROJETO: as UHs (blocos × vagas) e as vagas oferecidas do arranjo vão para a aba Projeto. Idoso: só visitantes; PcD: as dos
   visitantes até o exigido delas, o resto dos moradores; visitantes comuns completam o exigido deles; o resto é de moradores */
function levarAoProjeto() {
    const r = IMPL.resumo, c = implCtx;
    if (!r || r.vagas == null) return;
    // visitantes: os exigidos para os AP do arranjo (as UHs que vão ao Projeto); sem blocos, os do Projeto
    const vis = r.ap != null ? vagasExigidas(r.ap).visitantes : c.vagasVisExig;
    const visPcdExig = r.ap != null ? vagasExigidas(r.ap, REGRAS.VAGAS, { moradores: Math.max(0, r.vagas - vis), visitantes: vis }).visitantesPcd : c.vagasVisPcdExig;
    const visIdoso = r.idoso, visPcd = Math.min(r.pcd, visPcdExig), morPcd = r.pcd - visPcd, visComum = Math.max(0, vis - visPcd - visIdoso);
    const morComum = Math.max(0, r.vagas - morPcd - visPcd - visIdoso - visComum);
    const vagas = { 'morador-comum': morComum, 'morador-pcd': morPcd, 'vis-comum': visComum, 'vis-pcd': visPcd, 'vis-idoso': visIdoso };
    const uhs = r.ap != null ? r.ap : null;
    if (!confirm(`Levar ao Projeto${uhs != null ? ` ${uhs} UHs e` : ''} as ${r.vagas} vagas do estudo?\n`
        + `Moradores: ${morComum} comuns + ${morPcd} PcD • Visitantes: ${visComum} comuns + ${visPcd} PcD + ${visIdoso} idoso.\nOs valores digitados lá são trocados.`)) return;
    if (uhs != null) { $('inp-uhs').value = String(uhs); $('inp-uhs').dispatchEvent(new Event('input', { bubbles: true })); }   // o Imóvel acompanha
    Object.entries(vagas).forEach(([k, n]) => { $(`inp-vagas-${k}-ofer`).value = String(n); });
    calcularTudo(); verificarAlteracao();
    aviso('UHs e vagas oferecidas levadas à aba Projeto.');
}

/* =========================================================
   MOMENTOS DA ABA
   ========================================================= */
MODULO('implantacao', {
    calcular(ctx) {
        implCtx = { uhs: ctx.uhs || 0, vagasExig: ctx.vagasExig || 0, vagasPcdExig: ctx.vagasPcdExig || 0, vagasIdosoExig: ctx.vagasIdosoExig || 0,
                    vagasVisExig: ctx.vagasVisExig || 0, vagasVisPcdExig: ctx.vagasVisPcdExig || 0,
                    lazerExig: ctx.lazerExig || 0, toMaxM2: ctx.toMaxM2 || 0, areaLote: ctx.areaLote || 0, acumuloFaixa: ctx.acumuloFaixa || null,
                    b: ctx.b || null, zona: ctx.zona || '', iptuVal: ctx.iptuVal || 0 };           // b: índices da zona (CA, IE)
        if (ready) { atualizarGerador(); if (abaImplantacaoAberta()) renderEstudo(); }    // escondida: refeita ao abrir e na impressão
        return [];
    },
    ajustarImpressao: () => renderEstudo(),
    iniciar() {                                     // RECUOS DOS BLOCOS: o gerador recebe os recuos novos (as caixas também recalculam pelo input)
        ['inp-im-recuo-modo', 'inp-im-recuo-frente', 'inp-im-recuo-lateral'].forEach(id => $(id).addEventListener('change', () => { atualizarGerador(); renderEstudo(); }));
        $('im-levar').addEventListener('click', levarAoProjeto);
        abaTelaCheia('tab-implantacao', 'im-tela-cheia');
    },
    aoAbrir() { abrirMolduraGerador(); renderEstudo(); },
    carregarCampos() {
        const lido = lerJson($('inp-implantacao').value) || {};
        IMPL = { resumo: lido.resumo || lido.gerResumo || null, param: lido.param || {} };      // gerResumo / param: projetos da v3.66 e antes
        gerSvg = '';
    },
    carregarProjeto() {                              // depois do mapa do projeto (aba Imóvel)
        if (gerPronto) carregarGerador();            // a moldura já aberta recebe o estado do projeto novo
        renderEstudo();
    },
    /* relatório sem o desenho ainda (a aba não foi aberta): abre a moldura e espera o primeiro desenho */
    async prepararImpressao() {
        if (gerSvg || !$('inp-implantacao-gerador').value) return;
        const f = $('im-ger-moldura');
        await new Promise(ok => {
            const fim = setTimeout(ok, 15000);
            gerEsperaSvg = () => { clearTimeout(fim); ok(); };
            if (!f.getAttribute('src')) f.src = URL_GERADOR();
        });
        renderEstudo();
    }
});
