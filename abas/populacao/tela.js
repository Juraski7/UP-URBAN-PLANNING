/* UP! Urban Planning — tela (HTML) da aba PERFIL POPULACIONAL: montada na página por nucleo/carregar.js (TELA).
   Topo lado a lado: Área de estudo (esquerda) + Mapa da área de influência (#sig reutilizado, legenda dentro do mapa).
   Abaixo: comparativo completo lado a lado — Área de estudo (esquerda, com chips 5/10/15 min) × Campo Grande urbano (direita):
   KPIs, Pirâmide etária e Composição (Ocupação + Instrução), seguidos da tabela detalhada. */
'use strict';

const linhaPop = (rotulo, campo) => `<div class="ficha-linha"><span class="ficha-rot">${rotulo}</span><div class="ficha-campo">${campo}</div></div>`;

TELA('populacao', `
<section id="tab-populacao" class="tab-content hidden bg-white rounded-xl shadow-sm border border-slate-200">
        <div class="bg-[#1B2E24] text-white px-4 sm:px-5 py-3 flex items-center justify-between border-b border-emerald-800">
            <h2 class="font-bold text-sm sm:text-base tracking-wide flex items-center gap-2">
                <i class="fa-solid fa-people-group text-[#2E7D32]"></i>PERFIL POPULACIONAL
            </h2>
            <span class="text-[10px] sm:text-xs bg-white/10 text-slate-200 px-2 py-0.5 rounded font-mono">IBGE · CENSOS 2010 E 2022 · AID CAMINHADA</span>
        </div>

        <div class="p-4 sm:p-6 mt-4 space-y-3 cartoes">
            <!-- topo em 2 colunas: Área de estudo à esquerda + Mapa da área de influência (#sig) à direita -->
            <div class="pop-topo-grid">
                <article class="cartao" id="row-pop-area">
                    <div class="cartao-cab"><h3>Área de estudo</h3><span class="cartao-fonte">IBGE · setores censitários</span></div>
                    <p class="oodc-requisito" id="txt-pop-situacao"></p>
                    <div class="pop-form">
                        ${linhaPop('Abrangência', `<select id="inp-pop-modo" class="input-yellow">
                            <option value="">Caminhada na malha (5 · 10 · 15 min)</option>
                            <option value="raio">Raio circular (em metros)</option></select>`)}
                        ${linhaPop('Faixa ativa (caminhada)', `<select id="inp-pop-faixa" class="input-yellow">
                            <option value="15">0–15 min (padrão)</option>
                            <option value="10">0–10 min</option>
                            <option value="5">0–5 min</option></select>`)}
                        ${linhaPop('Velocidade a pé (km/h)', '<input type="text" inputmode="decimal" id="inp-pop-vel" class="input-yellow" title="Velocidade média de caminhada (padrão 4,5 km/h — AID_SOCIOECONOMICO)">')}
                        ${linhaPop('Polígono da caminhada', `<select id="inp-pop-pol" class="input-yellow">
                            <option value="">Contorno suavizado (padrão)</option>
                            <option value="convexa">Envoltória convexa das rotas</option>
                            <option value="faixa">Faixa ao redor das vias (50 m)</option></select>`)}
                        ${linhaPop('Raio circular (m)', '<input type="text" inputmode="decimal" id="inp-pop-raio" data-mask="metro" class="input-yellow" title="Usado no modo Raio circular (projetos antigos ou comparação)">')}
                        ${linhaPop('Setores que entram', `<select id="inp-pop-criterio" class="input-yellow">
                            <option value="">Os que tocam a mancha (inteiros)</option>
                            <option value="proporcional">Proporcional à área dentro</option></select>`)}
                        ${linhaPop('Ano da projeção', '<input type="text" inputmode="numeric" id="inp-pop-ano" class="input-yellow">')}
                        ${linhaPop('TMGCA população (% a.a.)', '<input type="text" inputmode="decimal" id="inp-pop-tmgca-pop" class="input-yellow">')}
                        ${linhaPop('TMGCA domicílios (% a.a.)', '<input type="text" inputmode="decimal" id="inp-pop-tmgca-dom" class="input-yellow">')}
                        ${linhaPop('UHs empreendimento', '<input type="number" min="0" id="inp-pop-uhs" data-nao-salvar class="input-yellow" title="Sincronizado com Imóvel, Perfil Empreendimento, Projeto e Categoria de Uso">')}
                        ${linhaPop('Habitantes por UH', '<input type="text" inputmode="decimal" id="inp-pop-hab" class="input-yellow" title="Vazio: habitantes por domicílio projetados da área; troque pelo do produto (studio, 2 ou 3 dormitórios...)">')}
                    </div>
                    <div class="pop-resumo-mini">
                        <div><span>Setores 2010 · 2022</span><b><span id="txt-pop-n2010">-</span> · <span id="txt-pop-n2022">-</span></b></div>
                        <div><span>TMGCA área</span><b id="txt-pop-tmgca-area">-</b></div>
                        <div><span>TMGCA cidade</span><b id="txt-pop-tmgca-cidade">-</b></div>
                        <div><span>Sigilo IBGE</span><b id="txt-pop-sigilo">-</b></div>
                        <div class="pop-resumo-larg"><span>População do empreendimento</span><b id="txt-pop-projeto">-</b></div>
                    </div>
                </article>

                <article class="cartao pop-aid-cartao" id="row-pop-aid">
                    <div class="pop-cab pop-aid-cab">
                        <div>
                            <h3>Mapa da área de influência (caminhada 5 · 10 · 15 min)</h3>
                            <p id="txt-pop-aid-sub">Roteamento a pé pela malha viária (AID_SOCIOECONOMICO) com seleção dos setores censitários</p>
                        </div>
                    </div>
                    <div class="pop-aid-camadas no-print">
                        <label><input type="checkbox" id="pop-cam-pol" data-nao-salvar checked> Manchas 5/10/15 (_POL)</label>
                        <label><input type="checkbox" id="pop-cam-lin" data-nao-salvar checked> Rotas (_LIN)</label>
                        <label><input type="checkbox" id="pop-cam-set" data-nao-salvar checked> Setores 2022</label>
                        <label><input type="checkbox" id="pop-cam-circ" data-nao-salvar checked> Sobrepor raio circular</label>
                        <button type="button" id="pop-btn-enquadrar" class="pop-aid-btn" title="Enquadrar a área de influência no mapa"><i class="fa-solid fa-crosshairs"></i> Enquadrar</button>
                    </div>
                    <!-- O mesmo mapa SIG (#sig, abas/visualizador) entra aqui ao abrir Perfil Populacional (levarSigPara); a legenda vai dentro do mapa -->
                    <div id="lugar-mapa-populacao" class="pop-lugar-mapa"></div>
                </article>
            </div>

            <!-- comparativo lado a lado: Área de estudo (esquerda) × Campo Grande urbano (direita) -->
            <div class="pop-comp-colunas" id="pop-kpis">
                <div class="pop-col-lado pop-col-esq">
                    <div id="pop-kpis-area"></div>

                    <article class="cartao" id="row-pop-idades">
                        <div class="pop-cab"><div><h3>Pirâmide etária da área</h3><p>% da população residente, por sexo e grupo de idade</p></div>
                            <div class="pop-chips" id="pop-chips-censo">
                                <button type="button" class="pop-chip" data-censo="2010" aria-pressed="true"><i class="pop-h10"></i><i class="pop-m10"></i>Censo 2010</button>
                                <button type="button" class="pop-chip" data-censo="2022" aria-pressed="true"><i class="pop-h22"></i><i class="pop-m22"></i>Censo 2022</button></div></div>
                        <div class="pop-piramide" id="pop-idades"></div>
                    </article>

                    <article class="cartao" id="row-pop-composicao">
                        <div class="pop-cab"><div><h3>Composição dos domicílios e das pessoas</h3><p>Estimativa por amostragem do IBGE (por setor), sujeita a margem de erro</p></div></div>
                        <div class="pop-comp-emp">
                            <div><h4 class="pop-comp-tit">Ocupação <small>% dos domicílios ocupados</small></h4><div id="pop-comp-ocupacao"></div><div class="pop-legenda" id="pop-leg-ocupacao"></div></div>
                            <div><h4 class="pop-comp-tit">Instrução <small>% da população de 25 anos ou mais</small></h4><div id="pop-comp-instrucao"></div><div class="pop-legenda" id="pop-leg-instrucao"></div></div>
                        </div>
                    </article>
                </div>

                <div class="pop-col-lado pop-col-dir">
                    <div id="pop-kpis-cidade"></div>

                    <article class="cartao" id="row-pop-idades-cidade">
                        <div class="pop-cab"><div><h3>Pirâmide etária — Campo Grande (urbano)</h3><p>% da população residente, por sexo e grupo de idade</p></div>
                            <div class="pop-chips" id="pop-chips-censo-cid">
                                <button type="button" class="pop-chip" data-censo="2010" aria-pressed="true"><i class="pop-h10"></i><i class="pop-m10"></i>Censo 2010</button>
                                <button type="button" class="pop-chip" data-censo="2022" aria-pressed="true"><i class="pop-h22"></i><i class="pop-m22"></i>Censo 2022</button></div></div>
                        <div class="pop-piramide" id="pop-idades-cidade"></div>
                    </article>

                    <article class="cartao" id="row-pop-composicao-cidade">
                        <div class="pop-cab"><div><h3>Composição dos domicílios e das pessoas</h3><p>Campo Grande (urbano) — referência municipal do IBGE</p></div></div>
                        <div class="pop-comp-emp">
                            <div><h4 class="pop-comp-tit">Ocupação <small>% dos domicílios ocupados</small></h4><div id="pop-comp-ocupacao-cidade"></div><div class="pop-legenda" id="pop-leg-ocupacao-cidade"></div></div>
                            <div><h4 class="pop-comp-tit">Instrução <small>% da população de 25 anos ou mais</small></h4><div id="pop-comp-instrucao-cidade"></div><div class="pop-legenda" id="pop-leg-instrucao-cidade"></div></div>
                        </div>
                    </article>
                </div>
            </div>

            <details class="cartao pop-det" id="row-pop-perfil">
                <summary class="cartao-cab pop-det-cab">
                    <span class="pop-det-tit"><i class="fa-solid fa-chevron-right pop-det-seta"></i><h3>Tabelas população e domicílios da área</h3></span>
                    <span class="cartao-fonte">Censo IBGE 2010 e 2022 (Universo) · projeção pela TMGCA</span>
                </summary>
                <div class="pop-det-corpo">
                    <div class="pop-rolagem"><table class="pop-tabela" id="tb-pop"></table></div>
                    <p class="cartao-nota" id="txt-pop-nota"></p>
                </div>
            </details>

            <details class="cartao pop-det" id="row-pop-setores">
                <summary class="cartao-cab pop-det-cab">
                    <span class="pop-det-tit"><i class="fa-solid fa-chevron-right pop-det-seta"></i><h3>Tabelas Setores censitários usados na análise (2010 e 2022)</h3></span>
                    <span class="cartao-fonte">IBGE · códigos CD_SETOR e valores nominais do censo</span>
                </summary>
                <div class="pop-det-corpo">
                    <div class="pop-setores-par">
                        <div class="pop-setores-col">
                            <div class="pop-setores-cab">
                                <h4 id="txt-pop-set22-tit">Censo 2022</h4>
                                <button type="button" class="pop-aid-btn no-print" data-copiar-setores="2022" title="Copiar lista de códigos CD_SETOR (2022)"><i class="fa-regular fa-copy"></i> Copiar códigos</button>
                            </div>
                            <div class="pop-setores-rol"><table class="pop-tabela pop-tb-setores" id="tb-pop-setores-2022"></table></div>
                        </div>
                        <div class="pop-setores-col">
                            <div class="pop-setores-cab">
                                <h4 id="txt-pop-set10-tit">Censo 2010</h4>
                                <button type="button" class="pop-aid-btn no-print" data-copiar-setores="2010" title="Copiar lista de códigos CD_SETOR (2010)"><i class="fa-regular fa-copy"></i> Copiar códigos</button>
                            </div>
                            <div class="pop-setores-rol"><table class="pop-tabela pop-tb-setores" id="tb-pop-setores-2010"></table></div>
                        </div>
                    </div>
                </div>
            </details>
        </div>
    </section>
`);
