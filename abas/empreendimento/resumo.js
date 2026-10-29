/* UP! Urban Planning — aba EMPREENDIMENTO: painel RESUMO DA ANÁLISE (cartões, parecer, pendências e chips de navegação)
   O parecer considera as pendências de todas as abas (recebidas do núcleo depois de cada cálculo). */
'use strict';

/* Cartões: { l: rótulo, v: valor, m: limite, p: % da barra, s: estado } */
function renderKpis(cards) {
    html('resumo-kpis', cards.map(c => {
        const na = c.s === 'na';
        return `
        <div class="kpi kpi-${c.s}">
            <div class="kpi-top"><span>${c.l}</span><span class="kpi-ic">${ICON[c.s]}</span></div>
            <div class="kpi-val">${na ? '-' : c.v}</div>
            <div class="kpi-lim">${c.m}</div>
            <div class="kpi-bar"><i style="width:${na ? 0 : c.p}%"></i></div>
        </div>`;
    }).join(''));
}

/* Parecer, lista de pendências e chips: itens { id, inp, s, nome } de todas as abas */
function atualizarResumo(itens) {
    const pend = itens.filter(i => i.s === 'fail' || i.s === 'warn');
    const semDados = itens.filter(i => i.s === 'na');
    const fails = pend.filter(p => p.s === 'fail'), warns = pend.filter(p => p.s === 'warn');
    const pl = (n, s, p) => `${n} ${n === 1 ? s : p}`;

    const st = fails.length ? 'fail' : semDados.length ? 'na' : warns.length ? 'warn' : 'ok';
    $('resumo-banner').className = 'banner banner-' + st;
    $('resumo-banner-ic').textContent = ICON[st] || 'i';
    let titulo;
    if (st === 'fail') {
        titulo = `PROJETO COM ${fails.length === 1 ? 'PENDÊNCIA' : 'PENDÊNCIAS'} (${fails.length} ${fails.length === 1 ? 'ITEM NÃO CONFORME' : 'ITENS NÃO CONFORMES'}`
            + (warns.length ? ` E ${pl(warns.length, 'CONDICIONANTE', 'CONDICIONANTES')}` : '') + ')';
    } else if (st === 'na') {
        titulo = `ANÁLISE INCOMPLETA (${pl(semDados.length, 'ITEM SEM DADOS', 'ITENS SEM DADOS')}`
            + (warns.length ? ` E ${pl(warns.length, 'CONDICIONANTE', 'CONDICIONANTES')}` : '') + ')';
    } else if (st === 'warn') {
        titulo = `APROVADO COM ${warns.length === 1 ? 'CONDICIONANTE' : 'CONDICIONANTES'} (${pl(warns.length, 'CONDICIONANTE', 'CONDICIONANTES')})`;
    } else {
        titulo = (REGRAS.PARECER && REGRAS.PARECER.conforme) || 'PROJETO CONFORME (TODOS OS PARÂMETROS VERIFICADOS ATENDEM À LEGISLAÇÃO)';
    }
    $('resumo-banner-title').textContent = titulo;
    $('resumo-banner-sub').textContent = fails.length && semDados.length
        ? `Ainda ${semDados.length === 1 ? 'falta 1 item' : `faltam ${semDados.length} itens`} sem dados para avaliar.` : '';
    $('resumo-pend').innerHTML = pend.concat(semDados).map(p =>
        `<button type="button" data-goto="${p.id}" data-input="${p.inp}" title="Ir até o item" class="pend-chip st-${p.s}">${(ICON[p.s] + ' ' + p.nome).trim()}</button>`).join('');

    // chips de navegação
    document.querySelectorAll('[data-chip]').forEach(c => {
        c.dataset.s = pior(itens.filter(p => p.id === c.dataset.chip).map(p => p.s));
    });
}
