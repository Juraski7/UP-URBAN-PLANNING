/* UP! Urban Planning — aba PERFIL EMPREENDIMENTO: lê ctx.popProjeto (abas/populacao/populacao.js) e mostra o empreendimento na área */
'use strict';

let ultimaChavePerfil = '';
function renderPerfilEmp(ctx) {
    const P = ctx.popProjeto;
    const ch = P ? `${P.uhs}|${P.hab}|${P.ano}|${P.raio}|${P.modo || ''}|${P.min || ''}|${P.proj.POP_T}|${P.proj.DPPO}` : 'vazio';
    if (ch === ultimaChavePerfil) return;
    ultimaChavePerfil = ch;
    if (!P) {
        faixaSituacao('txt-pe-situacao', '', 'Marque o lote em análise na aba Imóvel e informe as UHs: a área é a do Perfil Populacional.');
        ['pe-kpis', 'tb-pe-idades', 'tb-pe-impacto'].forEach(id => html(id, ''));
        return;
    }
    const descArea = P.modo === 'caminhada' && P.min
        ? `caminhada de ${P.min} min (${fmt(P.raio, 0)} m)`
        : `raio de ${fmt(P.raio, 0)} m em volta do lote em análise`;
    faixaSituacao('txt-pe-situacao', 'ok', `Área de estudo: ${descArea} (Perfil Populacional) · projeção para ${P.ano}.`);
    const n0 = v => fmt(Math.round(v || 0), 0), temUhs = P.uhs > 0;
    // monta os 5 KPIs uma única vez para preservar o foco ao digitar em #inp-pe-uhs
    if (!$('inp-pe-uhs')) {
        html('pe-kpis', `<div class="pop-bloco"><h4>Empreendimento</h4><div class="pop-kpis">`
            + `<div class="pop-kpi"><span>Unidades habitacionais</span><input type="number" min="0" id="inp-pe-uhs" data-nao-salvar class="pop-kpi-inp input-yellow" placeholder="0" title="Sincronizado com Imóvel, Perfil Populacional, Projeto e Categoria de Uso"><small>sincronizado entre as abas</small></div>`
            + `<div class="pop-kpi"><span>População</span><b id="pe-kpi-pop">-</b><small id="pe-kpi-pop-s"></small></div>`
            + `<div class="pop-kpi"><span>Crianças de 0 a 4 anos</span><b id="pe-kpi-c04">-</b><small>demanda de EMEI</small></div>`
            + `<div class="pop-kpi"><span>Crianças de 5 a 14 anos</span><b id="pe-kpi-c514">-</b><small>demanda de EM</small></div>`
            + `<div class="pop-kpi"><span>Acréscimo na população da área</span><b id="pe-kpi-acr">-</b><small id="pe-kpi-acr-s"></small></div>`
            + `</div></div>`);
    }
    const inpPe = $('inp-pe-uhs');
    if (inpPe && document.activeElement !== inpPe) inpPe.value = temUhs ? String(P.uhs) : ($('inp-uhs')?.value || '');
    txt('pe-kpi-pop', temUhs ? n0(P.pessoas) + ' pessoas' : '-');
    txt('pe-kpi-pop-s', temUhs ? `${fmt(P.hab, 2)} habitantes por UH` : 'informe as UHs');
    txt('pe-kpi-c04', temUhs ? n0(P.c04) : '-');
    txt('pe-kpi-c514', temUhs ? n0(P.c514) : '-');
    txt('pe-kpi-acr', temUhs ? '+' + fmt(P.proj.POP_T > 0 ? P.pessoas / P.proj.POP_T * 100 : 0, 1) + '%' : '-');
    txt('pe-kpi-acr-s', temUhs ? `sobre ${n0(P.proj.POP_T)} projetados para ${P.ano}` : '');
    html('tb-pe-idades', `<thead><tr><th>Faixa etária</th><th>Pessoas</th><th>% do empreendimento</th></tr></thead><tbody>`
        + P.faixas.map(([c, r]) => `<tr><th>${r} anos</th><td>${n0(P.prj[c])}</td><td>${P.pessoas > 0 ? fmt(P.prj[c] / P.pessoas * 100, 1) + '%' : '-'}</td></tr>`).join('')
        + `<tr class="pop-total"><th>Total</th><td>${n0(P.pessoas)}</td><td>100%</td></tr></tbody>`);
    const lin = (rot, sem, emp, f = n0) => `<tr><th>${rot}</th><td>${f(sem)}</td><td>${f(emp)}</td><td class="pop-proj">${f(sem + emp)}</td><td>${sem > 0 ? '+' + fmt(emp / sem * 100, 1) + '%' : '-'}</td></tr>`;
    html('tb-pe-impacto', `<thead><tr><th></th><th>Área em ${P.ano}</th><th>Empreendimento</th><th>${P.ano} + empreendimento</th><th>Acréscimo</th></tr></thead><tbody>`
        + lin('População total', P.proj.POP_T, P.pessoas) + lin('Domicílios ocupados', P.proj.DPPO, P.uhs)
        + lin('Crianças de 0 a 4 anos', P.proj.T_00_04, P.c04) + lin('Crianças de 5 a 14 anos', P.proj.T_05_09 + P.proj.T_10_14, P.c514)
        + `<tr><th>Densidade (hab/ha)</th><td>${fmt(P.proj.POP_T / P.proj.AREA_HA, 1)}</td><td>-</td><td class="pop-proj">${fmt((P.proj.POP_T + P.pessoas) / P.proj.AREA_HA, 1)}</td><td>-</td></tr></tbody>`);
}

MODULO('perfilemp', {
    aoAbrir() { schedule(); },
    calcular(ctx) { renderPerfilEmp(ctx); return []; }
});
