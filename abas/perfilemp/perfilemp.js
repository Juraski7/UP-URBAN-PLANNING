/* UP! Urban Planning — aba PERFIL EMPREENDIMENTO: lê ctx.popProjeto (abas/populacao/populacao.js) e mostra o empreendimento na área */
'use strict';

function renderPerfilEmp(ctx) {
    const P = ctx.popProjeto, sit = $('txt-pe-situacao');
    sit.className = 'oodc-requisito' + (P ? ' oodc-ok' : '');
    if (!P) {
        sit.textContent = 'Marque o lote em análise na aba Imóvel e informe as UHs (aba Projeto): a área é a do Perfil Populacional.';
        ['pe-kpis', 'tb-pe-idades', 'tb-pe-impacto'].forEach(id => html(id, ''));
        return;
    }
    sit.textContent = `Área de estudo: raio de ${fmt(P.raio, 0)} m em volta do lote em análise (Perfil Populacional) · projeção para ${P.ano}.`;
    const k = (rot, val, nota) => `<div class="pop-kpi"><span>${rot}</span><b>${val}</b><small>${nota}</small></div>`, n0 = v => fmt(Math.round(v || 0), 0);
    html('pe-kpis', `<div class="pop-bloco"><h4>Empreendimento</h4><div class="pop-kpis">`
        + (P.uhs > 0 ? k('Unidades habitacionais', fmt(P.uhs, 0), 'aba Projeto') + k('População', n0(P.pessoas) + ' pessoas', `${fmt(P.hab, 2)} habitantes por UH`)
            + k('Crianças de 0 a 4 anos', n0(P.c04), 'demanda de EMEI') + k('Crianças de 5 a 14 anos', n0(P.c514), 'demanda de EM')
            + k('Acréscimo na população da área', '+' + fmt(P.proj.POP_T > 0 ? P.pessoas / P.proj.POP_T * 100 : 0, 1) + '%', `sobre ${n0(P.proj.POP_T)} projetados para ${P.ano}`)
            : k('Unidades habitacionais', '-', 'informe as UHs na aba Projeto')) + '</div></div>');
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
