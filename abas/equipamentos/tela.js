/* UP! Urban Planning — tela (HTML) da aba EQUIPAMENTOS: montada por nucleo/carregar.js (TELA). Código em equipamentos.js. */
'use strict';

const campoEqp = (id, mask = '') => `<input type="text" inputmode="decimal" id="${id}" ${mask ? `data-mask="${mask}"` : ''} class="input-yellow">`;
const simNaoEqp = id => `<select id="${id}" class="input-yellow"><option value="">Não</option><option value="SIM">Sim</option></select>`;

TELA('equipamentos', `
<section id="tab-equipamentos" class="tab-content hidden bg-white rounded-xl shadow-sm border border-slate-200">
        <div class="bg-[#1B2E24] text-white px-4 sm:px-5 py-3 flex items-center justify-between border-b border-emerald-800">
            <h2 class="font-bold text-sm sm:text-base tracking-wide flex items-center gap-2">
                <i class="fa-solid fa-school text-[#2E7D32]"></i>EQUIPAMENTOS PÚBLICOS
            </h2>
            <span class="text-[10px] sm:text-xs bg-white/10 text-slate-200 px-2 py-0.5 rounded font-mono">RAIO DO PERFIL POPULACIONAL</span>
        </div>
        <div class="p-4 sm:p-6 mt-4 space-y-3 cartoes">
            <!-- hidden: vagas e lista de espera digitadas por escola (Tabela 3), salvas no projeto -->
            <input type="hidden" id="inp-eqp-escolas">
            <p class="oodc-requisito" id="txt-eqp-situacao"></p>
            <div class="pop-kpis" id="eqp-resumo"></div>
            <div id="eqp-listas" class="space-y-3"></div>

            <article class="cartao">
                <div class="cartao-cab"><h3>Tabela 3 · Unidades de educação próximas</h3><span class="cartao-fonte">EMEIs e Escolas Municipais no raio</span></div>
                <div class="pop-rolagem"><table class="pop-tabela eqp-t3" id="tb-eqp-t3"></table></div>
                <p class="cartao-nota">Informe as vagas disponíveis e a lista de espera de cada unidade (SEMED). A distância é até o lote em análise.</p>
            </article>

            <article class="cartao">
                <div class="cartao-cab"><h3>Tabela 4 · Demanda e ampliação geradas pelo empreendimento</h3><span class="cartao-fonte">método do parecer PLANURB</span></div>
                <div class="pop-rolagem"><table class="pop-tabela eqp-t4">
                    <thead><tr><th></th><th>EMEI (0 a 4 anos)</th><th>EM (5 a 14 anos)</th><th>Observação / fonte</th></tr></thead>
                    <tbody>
                        <tr><th>Crianças geradas pelo empreendimento</th><td id="eqp-t4-criancas-EMEI">-</td><td id="eqp-t4-criancas-EM">-</td><td>Perfil Empreendimento (população × distribuição etária da área)</td></tr>
                        <tr><th>Vagas disponíveis</th><td id="eqp-t4-vagas-EMEI">-</td><td id="eqp-t4-vagas-EM">-</td><td>soma da Tabela 3</td></tr>
                        <tr><th>Lista de espera</th><td id="eqp-t4-espera-EMEI">-</td><td id="eqp-t4-espera-EM">-</td><td>soma da Tabela 3</td></tr>
                        <tr><th>Somar a lista de espera à demanda?</th><td>${simNaoEqp('inp-eqp-somar-EMEI')}</td><td>${simNaoEqp('inp-eqp-somar-EM')}</td><td>Não = critério do parecer (a lista só indica que não há vaga)</td></tr>
                        <tr><th>Crianças sem vaga (déficit)</th><td id="eqp-t4-deficit-EMEI">-</td><td id="eqp-t4-deficit-EM">-</td><td>máximo(0; crianças + espera se Sim − vagas)</td></tr>
                        <tr><th>Alunos por sala</th><td>${campoEqp('inp-eqp-alunos-EMEI')}</td><td>${campoEqp('inp-eqp-alunos-EM')}</td><td>parecer PLANURB: EMEI 25; EM 35</td></tr>
                        <tr><th>Turnos</th><td>${campoEqp('inp-eqp-turnos-EMEI')}</td><td>${campoEqp('inp-eqp-turnos-EM')}</td><td>EM: matutino e vespertino</td></tr>
                        <tr><th>Arredondar para sala inteira?</th><td>${simNaoEqp('inp-eqp-arred-EMEI')}</td><td>${simNaoEqp('inp-eqp-arred-EM')}</td><td>Não = salas com 2 casas (como no parecer)</td></tr>
                        <tr><th>Salas necessárias</th><td id="eqp-t4-salas-EMEI">-</td><td id="eqp-t4-salas-EM">-</td><td>déficit ÷ alunos por sala ÷ turnos</td></tr>
                        <tr><th>Área por sala + corredor (m²)</th><td>${campoEqp('inp-eqp-m2-EMEI')}</td><td>${campoEqp('inp-eqp-m2-EM')}</td><td>parecer PLANURB: EMEI 62 m²; EM 72 m²</td></tr>
                        <tr><th>Área necessária (m²)</th><td id="eqp-t4-area-EMEI">-</td><td id="eqp-t4-area-EM">-</td><td>salas × área por sala</td></tr>
                        <tr><th>Custo de construção (R$/m²)</th><td>${campoEqp('inp-eqp-custo-EMEI', 'moeda')}</td><td>${campoEqp('inp-eqp-custo-EM', 'moeda')}</td><td>SISEP, e-mail de 27/03/2025 (citado no parecer)</td></tr>
                        <tr class="pop-grupo"><th>Custo estimado</th><th id="eqp-t4-custo-EMEI">-</th><th id="eqp-t4-custo-EM">-</th><th>área × custo por m²</th></tr>
                    </tbody></table></div>
            </article>

            <article class="cartao">
                <div class="cartao-cab"><h3>Tabela 5 · Mitigação concentrada em uma unidade</h3><span class="cartao-fonte">equivalência financeira</span></div>
                <div class="pop-rolagem"><table class="pop-tabela eqp-t4"><tbody>
                    <tr><th>Tipo de unidade que recebe a mitigação</th><td><select id="inp-eqp-tipo" class="input-yellow"><option value="">EMEI</option><option value="EM">EM</option></select></td><td>parecer PLANURB: EMEI</td></tr>
                    <tr><th>Fator de equivalência financeira</th><td id="eqp-t5-fator">-</td><td>custo/m² do outro tipo ÷ custo/m² do escolhido (4 casas, truncado)</td></tr>
                    <tr><th>Área do outro tipo convertida (m²)</th><td id="eqp-t5-convertida">-</td><td>área necessária do outro tipo × fator</td></tr>
                    <tr><th>Área total a construir / ampliar (m²)</th><td id="eqp-t5-area">-</td><td>área do tipo escolhido + área convertida</td></tr>
                    <tr class="pop-grupo"><th>Custo total estimado</th><th id="eqp-t5-custo">-</th><th>área total × custo/m² do tipo escolhido</th></tr>
                    <tr><th>Unidade indicada</th><td><input type="text" id="inp-eqp-unidade" class="input-yellow" placeholder="ex.: unidade indicada pela SEMED"></td><td></td></tr>
                </tbody></table></div>
            </article>
        </div>
    </section>
`);
