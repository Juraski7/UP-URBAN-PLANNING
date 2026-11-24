/* UP! Urban Planning — tela (HTML) da aba PERFIL POPULACIONAL: montada na página por nucleo/carregar.js (TELA).
   Cartões como os da aba Imóvel (estilo em abas/imovel/estilo.css). O código está em populacao.js. */
'use strict';

const linhaPop = (rotulo, campo) => `<div class="ficha-linha"><span class="ficha-rot">${rotulo}</span><div class="ficha-campo">${campo}</div></div>`;

TELA('populacao', `
<section id="tab-populacao" class="tab-content hidden bg-white rounded-xl shadow-sm border border-slate-200">
        <div class="bg-[#1B2E24] text-white px-4 sm:px-5 py-3 flex items-center justify-between border-b border-emerald-800">
            <h2 class="font-bold text-sm sm:text-base tracking-wide flex items-center gap-2">
                <i class="fa-solid fa-people-group text-[#2E7D32]"></i>PERFIL POPULACIONAL
            </h2>
            <span class="text-[10px] sm:text-xs bg-white/10 text-slate-200 px-2 py-0.5 rounded font-mono">IBGE · CENSOS 2010 E 2022</span>
        </div>

        <div class="p-4 sm:p-6 mt-4 space-y-3 cartoes">
            <!-- área de estudo: raio em volta do lote em análise; os setores que entram e os parâmetros da projeção -->
            <article class="cartao" id="row-pop-area">
                <div class="cartao-cab"><h3>Área de estudo</h3><span class="cartao-fonte">IBGE · setores censitários (Universo)</span></div>
                <p class="oodc-requisito" id="txt-pop-situacao"></p>
                <div class="oodc-topo">
                <div class="ficha-colunas oodc-dados">
                    <div class="ficha-col">
                        ${linhaPop('Raio em volta do lote', '<input type="text" inputmode="decimal" id="inp-pop-raio" data-mask="metro" class="input-yellow">')}
                        ${linhaPop('Setores que entram', `<select id="inp-pop-criterio" class="input-yellow">
                            <option value="">Os que tocam o raio (inteiros)</option>
                            <option value="proporcional">Proporcional à área dentro do raio</option></select>`)}
                        ${linhaPop('Mostrar no mapa', `<select id="inp-pop-mapa" class="input-yellow"><option value="">Sim: raio e setores 2022</option><option value="nao">Não</option></select>`)}
                    </div>
                    <div class="ficha-col">
                        ${linhaPop('Ano da projeção', '<input type="text" inputmode="numeric" id="inp-pop-ano" class="input-yellow">')}
                        ${linhaPop('TMGCA população (% a.a.)', '<input type="text" inputmode="decimal" id="inp-pop-tmgca-pop" class="input-yellow">')}
                        ${linhaPop('TMGCA domicílios (% a.a.)', '<input type="text" inputmode="decimal" id="inp-pop-tmgca-dom" class="input-yellow">')}
                        ${linhaPop('UHs empreendimento', '<input type="text" inputmode="numeric" id="inp-pop-uhs" class="input-yellow" title="Vazio: as UHs do projeto (aba Empreendimento)">')}
                        ${linhaPop('Habitantes por UH', '<input type="text" inputmode="decimal" id="inp-pop-hab" class="input-yellow" title="Vazio: habitantes por domicílio projetados da área; troque pelo do produto (studio, 2 ou 3 dormitórios...)">')}
                    </div>
                </div>
                <div class="indices oodc-indices oodc-base">
                    <div><span>Setores 2010</span><b id="txt-pop-n2010">-</b></div>
                    <div><span>Setores 2022</span><b id="txt-pop-n2022">-</b></div>
                    <div><span>TMGCA da área (pop. · dom.)</span><b id="txt-pop-tmgca-area">-</b><small>só informativa</small></div>
                    <div><span>TMGCA da cidade (pop. · dom.)</span><b id="txt-pop-tmgca-cidade">-</b><small>usada na projeção</small></div>
                    <div><span>Setores com sigilo IBGE</span><b id="txt-pop-sigilo">-</b></div>
                    <div><span>População do empreendimento</span><b id="txt-pop-projeto">-</b></div>
                </div>
                </div>
            </article>

            <!-- indicadores principais: 2022 grande, 2010 embaixo, variação no selo (populacao.js) -->
            <div class="pop-kpis" id="pop-kpis"></div>

            <article class="cartao" id="row-pop-idades">
                <div class="pop-cab"><div><h3>Pirâmide etária da área</h3><p>% da população residente, por sexo e grupo de idade</p></div>
                    <div class="pop-chips" id="pop-chips-censo">
                        <button type="button" class="pop-chip" data-censo="2010" aria-pressed="true"><i class="pop-h10"></i><i class="pop-m10"></i>Censo 2010</button>
                        <button type="button" class="pop-chip" data-censo="2022" aria-pressed="true"><i class="pop-h22"></i><i class="pop-m22"></i>Censo 2022</button></div></div>
                <div class="pop-piramide" id="pop-idades"></div>
            </article>

            <article class="cartao" id="row-pop-composicao">
                <div class="pop-cab"><div><h3>Composição dos domicílios e das pessoas</h3><p id="txt-pop-comp-cap">% dos domicílios ocupados</p></div>
                    <div class="pop-chips" id="pop-chips-comp">
                        <button type="button" class="pop-chip pop-chip-t" data-comp="ocupacao" aria-pressed="true">Ocupação</button>
                        <button type="button" class="pop-chip pop-chip-t" data-comp="instrucao" aria-pressed="false">Instrução</button></div></div>
                <div id="pop-comp"></div><div class="pop-legenda" id="pop-comp-leg"></div>
                <p class="cartao-nota">Estimativa por amostragem do IBGE (por setor), sujeita a margem de erro.</p>
            </article>

            <article class="cartao" id="row-pop-perfil">
                <div class="cartao-cab"><h3>População e domicílios da área</h3><span class="cartao-fonte">Censo IBGE 2010 e 2022 (Universo) · projeção pela TMGCA</span></div>
                <div class="pop-rolagem"><table class="pop-tabela" id="tb-pop"></table></div>
                <p class="cartao-nota" id="txt-pop-nota"></p>
            </article>
        </div>
    </section>
`);
