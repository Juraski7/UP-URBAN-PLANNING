/* UP! Urban Planning — aba EQUIPAMENTOS: as unidades de saúde, educação, lazer e assistência social no raio do Perfil Populacional
   (camadas EQP_* do mapa) e as tabelas de educação do EIV (planilha MS-CGR_BASE_2010_2022, aba TABELAS_EIV):
   • Tabela 3: as EMEIs e Escolas Municipais do raio, com a distância até o lote; vagas e lista de espera digitadas (#inp-eqp-escolas);
   • Tabela 4: crianças do empreendimento (0 a 4 anos na EMEI, 5 a 14 na EM, ctx.popProjeto), déficit, salas, área e custo;
   • Tabela 5: mitigação concentrada num tipo de unidade (equivalência financeira). Parâmetros: REGRAS.EIV_EDUCACAO. */
'use strict';

const GRUPOS_EQP = [['Saúde', ['EQP_SAUDE']], ['Educação', ['EQP_EMEIs', 'EQP_ESCOLA_MUNICIPAL']],
                    ['Lazer', ['EQP_PRACAS', 'EQP_PARQUES', 'EQP_ACADEMIAS']], ['Assistência social', ['EQP_ASSISTENCIA_SOCIAL']]];
const TIPO_ESCOLA = { EQP_EMEIs: 'EMEI', EQP_ESCOLA_MUNICIPAL: 'EM' };

/* unidades na abrangência (mancha de caminhada ou raio do Perfil Populacional): [{ grupo, camada, chave, nome, endereco, bairro, dist }] */
let eqpRaio = { chave: null, estado: 'vazio', itens: [] };
async function buscarEquipamentos(raio) {
    const usaAid = typeof estudoPop !== 'undefined' && estudoPop.estado === 'pronto' && estudoPop.modo === 'caminhada' && estudoPop.area;
    const buf = usaAid ? null : (typeof bufferDoTerreno === 'function' ? bufferDoTerreno(raio) : null);
    const t = buf ? buf.t : terrenoGeoJSON();
    const chave = usaAid ? 'aid|' + estudoPop.chave : (buf ? buf.chave : (t ? JSON.stringify(t.geometry.coordinates) + '|' + raio : null));
    if (chave === eqpRaio.chave) return;
    if (!t || !window.turf) { eqpRaio = { chave, estado: 'sem-terreno', itens: [] }; return; }
    eqpRaio = { chave, estado: 'carregando', itens: [] };
    try {
        const area = usaAid ? estudoPop.area : (buf ? buf.area : turf.buffer(t, raio, { units: 'meters' })), [x0, y0, x1, y1] = turf.bbox(area);
        const borda = turf.flatten(turf.polygonToLine(t)).features;
        const dist = p => turf.booleanPointInPolygon(p, t) ? 0 : Math.min(...borda.map(l => turf.pointToLineDistance(p, l, { units: 'meters' })));
        const pares = GRUPOS_EQP.flatMap(([grupo, chaves]) => chaves.map(ch => ({ grupo, ch, c: (typeof camadasMapa !== 'undefined' && camadasMapa[ch] && camadasMapa[ch].c) || listaCamadas().find(x => x.chave === ch) })).filter(x => x.c));
        const listas = await Promise.all(pares.map(x => feicoesDaCamada(x.c, [x0, y0, x1, y1])));
        const itens = [];
        pares.forEach(({ grupo, ch, c }, k) => listas[k].forEach(f => {
            const ponto = f.geometry.type === 'Point';
            if (ponto ? !turf.booleanPointInPolygon(f, area) : !turf.booleanIntersects(f, area)) return;
            itens.push({ grupo, camada: c.rotulo, chave: ch, nome: tituloFeicao(c, f), endereco: valorDoCampo(c, f, 'ENDERECO'),
                         bairro: valorDoCampo(c, f, 'BAIRRO'), dist: dist(ponto ? f : turf.pointOnFeature(f)) });
        }));
        itens.sort((a, b) => a.dist - b.dist);
        if (eqpRaio.chave === chave) eqpRaio = { chave, estado: 'pronto', itens };
    } catch (e) {
        if (eqpRaio.chave === chave) eqpRaio = { chave, estado: 'erro', itens: [] };
    }
    schedule();
}

/* vagas e lista de espera digitadas por escola: { "EQP_EMEIs|NOME": { vagas, espera } } em #inp-eqp-escolas */
const lerEscolas = () => lerJson($('inp-eqp-escolas').value) || {};
let chaveTabela3 = '', ultimoCtxEqp = {};
const fmtDistEqp = v => fmt(v, 0) + ' m', numEqp = id => { const v = parseBR(($(id) || {}).value || ''); return v > 0 ? v : null; };

function renderEquipamentos(ctx, forcar = false) {
    ultimoCtxEqp = ctx;
    const raio = parseBR(($('inp-pop-raio') || {}).value || '') || REGRAS.CENSO.raio, aberta = !$('tab-equipamentos').classList.contains('hidden');
    if (aberta || eqpRaio.estado === 'pronto') buscarEquipamentos(raio);
    if (!forcar && !aberta) return;
    const E = eqpRaio, usaAid = typeof estudoPop !== 'undefined' && estudoPop.estado === 'pronto' && estudoPop.modo === 'caminhada' && estudoPop.porFaixa;
    const fxAid = usaAid ? estudoPop.porFaixa[estudoPop.faixaIdx] : null;
    const descEqp = fxAid ? `Caminhada de ${fxAid.min} min (${fmt(fxAid.distM, 0)} m) a partir do lote em análise` : `Raio de ${fmt(raio, 0)} m em volta do lote em análise`;
    faixaSituacao('txt-eqp-situacao', E.estado === 'pronto' ? 'ok' : E.estado === 'erro' ? 'fail' : '', E.estado === 'pronto' ? `${descEqp} (a do Perfil Populacional) · ${E.itens.length} unidades.`
        : E.estado === 'carregando' ? 'Buscando os equipamentos na área de estudo...' : E.estado === 'erro' ? 'Não foi possível ler as camadas de equipamentos.'
        : 'Marque o lote em análise na aba Imóvel: a área de estudo é a do Perfil Populacional.');
    const itens = E.estado === 'pronto' ? E.itens : [];

    // resumo e listas por grupo
    html('eqp-resumo', GRUPOS_EQP.map(([g]) => { const n = itens.filter(i => i.grupo === g);
        return `<div class="pop-kpi"><span>${g}</span><b>${n.length}</b><small>${n.length ? 'mais perto: ' + fmtDistEqp(n[0].dist) : 'nenhuma no raio'}</small></div>`; }).join(''));
    html('eqp-listas', GRUPOS_EQP.map(([g]) => { const n = itens.filter(i => i.grupo === g);
        return !n.length ? '' : `<article class="cartao"><div class="cartao-cab"><h3>${g}</h3><span class="cartao-fonte">${n.length} no raio · camadas do mapa</span></div>`
            + `<div class="pop-rolagem"><table class="pop-tabela eqp-lista"><colgroup><col style="width:16%"><col style="width:34%"><col style="width:38%"><col style="width:12%"></colgroup><thead><tr><th>Tipo</th><th>Unidade</th><th>Endereço · bairro</th><th>Distância</th></tr></thead><tbody>`
            + n.map(i => `<tr><td><span class="eqp-cat">${escHtml(i.camada)}</span></td><td>${escHtml(i.nome)}</td><td>${escHtml([i.endereco, i.bairro].filter(Boolean).join(' · '))}</td><td>${fmtDistEqp(i.dist)}</td></tr>`).join('')
            + '</tbody></table></div></article>'; }).join(''));

    // Tabela 3: refeita só quando a lista de escolas muda (para não perder o campo em digitação)
    const escolas = itens.filter(i => TIPO_ESCOLA[i.chave]), dig = lerEscolas(), chaveE = i => i.chave + '|' + i.nome;
    const ct3 = escolas.map(chaveE).join(';') + '#' + $('inp-eqp-escolas').value;
    if (ct3 !== chaveTabela3) {
        chaveTabela3 = ct3;
        html('tb-eqp-t3', `<thead><tr><th>Unidade</th><th>Tipo</th><th>Endereço</th><th>Distância</th><th>Vagas disponíveis</th><th>Lista de espera</th></tr></thead><tbody>`
            + (escolas.length ? escolas.map(i => { const d = dig[chaveE(i)] || {};
                return `<tr><td>${escHtml(i.nome)}</td><td>${TIPO_ESCOLA[i.chave]}</td><td>${escHtml(i.endereco || '')}</td><td>${fmtDistEqp(i.dist)}</td>`
                    + ['vagas', 'espera'].map(k => `<td><input type="text" inputmode="numeric" class="input-yellow" data-nao-salvar data-escola="${escHtml(chaveE(i))}" data-campo="${k}" value="${d[k] ?? ''}"></td>`).join('') + '</tr>'; }).join('')
                : '<tr><td colspan="6">Nenhuma EMEI ou Escola Municipal no raio.</td></tr>') + '</tbody>');
    }
    const soma = (tipo, k) => escolas.filter(i => TIPO_ESCOLA[i.chave] === tipo).reduce((s, i) => s + (parseBR(String((dig[chaveE(i)] || {})[k] ?? '')) || 0), 0);

    // Tabela 4
    const R = REGRAS.EIV_EDUCACAO, P = ctx.popProjeto, cri = { EMEI: P ? P.c04 : null, EM: P ? P.c514 : null }, area = {}, custo = {};
    const r2 = v => Math.round(v * 100) / 100;
    ['EMEI', 'EM'].forEach(T => {
        [['alunos', R.alunosSala[T]], ['turnos', R.turnos[T]], ['m2', R.m2Sala[T]]].forEach(([k, v]) => { $(`inp-eqp-${k}-${T}`).placeholder = fmt(v, 0); });
        $(`inp-eqp-custo-${T}`).placeholder = fmtMoeda(R.custoM2[T]);
        const vagas = soma(T, 'vagas'), espera = soma(T, 'espera'), somar = $(`inp-eqp-somar-${T}`).value === 'SIM';
        const alunos = numEqp(`inp-eqp-alunos-${T}`) || R.alunosSala[T], turnos = numEqp(`inp-eqp-turnos-${T}`) || R.turnos[T];
        const m2 = numEqp(`inp-eqp-m2-${T}`) || R.m2Sala[T]; custo[T] = numEqp(`inp-eqp-custo-${T}`) || R.custoM2[T];
        const deficit = cri[T] == null ? null : Math.max(0, cri[T] + (somar ? espera : 0) - vagas);
        const salas = deficit == null ? null : $(`inp-eqp-arred-${T}`).value === 'SIM' ? Math.ceil(deficit / alunos / turnos) : r2(deficit / alunos / turnos);
        area[T] = salas == null ? 0 : r2(salas * m2);
        txt(`eqp-t4-criancas-${T}`, cri[T] == null ? 'informe as UHs' : fmt(cri[T], 0));
        txt(`eqp-t4-vagas-${T}`, fmt(vagas, 0)); txt(`eqp-t4-espera-${T}`, fmt(espera, 0));
        txt(`eqp-t4-deficit-${T}`, deficit == null ? '-' : fmt(deficit, 0)); txt(`eqp-t4-salas-${T}`, salas == null ? '-' : fmt(salas, 2));
        txt(`eqp-t4-area-${T}`, salas == null ? '-' : fmt(area[T], 2)); txt(`eqp-t4-custo-${T}`, salas == null ? '-' : fmtMoeda(area[T] * custo[T]));
    });

    // Tabela 5: a área do outro tipo convertida pelo custo por m²
    const tipo = $('inp-eqp-tipo').value || 'EMEI', outro = tipo === 'EMEI' ? 'EM' : 'EMEI';
    const fator = Math.trunc(custo[outro] / custo[tipo] * 10000) / 10000, conv = r2(area[outro] * fator), total = area[tipo] + conv;
    txt('eqp-t5-fator', fmt(fator, 4)); txt('eqp-t5-convertida', fmt(conv, 2)); txt('eqp-t5-area', fmt(total, 2)); txt('eqp-t5-custo', fmtMoeda(total * custo[tipo]));
}

MODULO('equipamentos', {
    iniciar() {
        $('tab-equipamentos').addEventListener('change', e => { if (e.target.tagName === 'SELECT') schedule(); });
        $('tab-equipamentos').addEventListener('input', e => {                     // vagas e espera da Tabela 3 vão para o campo salvo
            const el = e.target.closest('[data-escola]');
            if (!el) return;
            const d = lerEscolas(), k = el.dataset.escola;
            (d[k] ??= {})[el.dataset.campo] = el.value;
            $('inp-eqp-escolas').value = JSON.stringify(d);
            chaveTabela3 = chaveTabela3.split('#')[0] + '#' + $('inp-eqp-escolas').value;   // sem refazer a tabela (o campo continua em foco)
        });
    },
    aoAbrir() { schedule(); },
    ajustarImpressao() { renderEquipamentos(ultimoCtxEqp, true); },
    calcular(ctx) { renderEquipamentos(ctx); return []; }
});
