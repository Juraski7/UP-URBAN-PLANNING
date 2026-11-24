/* UP! Urban Planning — tela (HTML) da aba OUTORGA ONEROSA: montada na página por nucleo/carregar.js (TELA).
   Cartões como os da aba Imóvel (estilo em abas/imovel/estilo.css). O código está em oodc.js; a conta, em nucleo/outorga.js. */
'use strict';

const linhaOodc = (rotulo, campo, id = '') => `<div class="ficha-linha"${id ? ` id="${id}"` : ''}><span class="ficha-rot">${rotulo}</span><div class="ficha-campo">${campo}</div></div>`;
const quadroOodc = (rotulo, id, extra = '') => `<div><span>${rotulo}</span><b id="${id}">-</b>${extra}</div>`;

TELA('outorga', `
<section id="tab-outorga" class="tab-content hidden bg-white rounded-xl shadow-sm border border-slate-200">
        <div class="bg-[#1B2E24] text-white px-4 sm:px-5 py-3 flex items-center justify-between border-b border-emerald-800">
            <h2 class="font-bold text-sm sm:text-base tracking-wide flex items-center gap-2">
                <i class="fa-solid fa-hand-holding-dollar text-[#2E7D32]"></i>OUTORGA ONEROSA
            </h2>
            <span class="text-[10px] sm:text-xs bg-white/10 text-slate-200 px-2 py-0.5 rounded font-mono">OODC • OOAUS</span>
        </div>

        <div class="p-4 sm:p-6 mt-4 space-y-3 cartoes">
            <!-- uma modalidade por vez (quase sempre é uma ou outra): o menu escolhe; a impressão leva só a escolhida -->
            <div class="outorga-menu">
                <label for="inp-outorga-tipo">Modalidade</label>
                <select id="inp-outorga-tipo" class="input-yellow">
                    <option value="oodc">OODC · Outorga Onerosa do Direito de Construir</option>
                    <option value="ooaus">OOAUS · Outorga Onerosa de Alteração do Uso</option>
                </select>
            </div>
            <div id="outorga-oodc" class="space-y-3">
            <!-- OODC: os dados vêm das abas Imóvel e Empreendimento; aqui dá para trocar a zona e informar o que só a OODC usa -->
            <article class="cartao" id="row-oodc">
                <div class="cartao-cab"><h3>Outorga Onerosa do Direito de Construir (OODC)</h3><span class="cartao-fonte">LC 469/2022</span></div>
                <p class="oodc-requisito" id="txt-oodc-requisito"></p>
                <!-- dados à esquerda; à direita, os índices da zona (CA básico e máximo, as áreas que eles dão e o Fid) -->
                <div class="oodc-topo">
                <div class="ficha-colunas oodc-dados">
                    <div class="ficha-col">
                        ${linhaOodc('Zona', '<select id="inp-oodc-zona" class="input-yellow"></select>')}
                        ${linhaOodc('Área do lote (At)', '<b id="txt-oodc-at">-</b>')}
                        ${linhaOodc('Área total a construir', '<input type="text" inputmode="decimal" id="inp-oodc-ac" data-mask="area" class="input-yellow" title="Vazio: a área construída do quadro de áreas (aba Empreendimento)">')}
                        ${linhaOodc('Área não computável (Anp)', '<input type="text" inputmode="decimal" id="inp-oodc-anp" data-mask="area" class="input-yellow">')}
                    </div>
                    <div class="ficha-col">
                        ${linhaOodc('Valor do imóvel (IPTU) (Vt)', '<input type="text" inputmode="decimal" id="inp-oodc-vt" data-mask="moeda" class="input-yellow" title="Vazio: o valor do IPTU da aba Imóvel">', 'row-oodc-vt')}
                        ${linhaOodc('Valor médio do m² da MZ3', '<input type="text" inputmode="decimal" id="inp-oodc-m2-mz3" data-mask="moeda" class="input-yellow" title="Na Zona de Expansão Urbana, Vt = área do lote × valor médio do m² da Macrozona 3 (Art. 6º)">', 'row-oodc-mz3')}
                        ${linhaOodc('Fachada ativa ≥ 20% da TO', '<select id="inp-oodc-fachada" class="input-yellow"><option value="">Não</option><option value="SIM">Sim, edifício multirresidencial</option></select>', 'row-oodc-fachada')}
                        ${linhaOodc('Isenção (Art. 8º)', `<select id="inp-oodc-isencao" class="input-yellow"><option value="">Não</option>
                            <option value="municipio">Órgão do Município (administração direta ou indireta)</option>
                            <option value="his">Habitação de Interesse Social (HIS)</option>
                            <option value="cultura">Ensino superior, cinema, centro de convenção ou teatro (Z1 e ZC)</option></select>`)}
                    </div>
                </div>
                <div class="indices oodc-indices oodc-base">
                    ${quadroOodc('CA básico', 'txt-oodc-cabas')}
                    ${quadroOodc('CA máximo', 'txt-oodc-camax')}
                    ${quadroOodc('Área pelo CA básico (Ap)', 'txt-oodc-ap')}
                    ${quadroOodc('Área pelo CA máximo', 'txt-oodc-apmax')}
                    ${quadroOodc('Fid (fator infraestrutura densidade)', 'txt-oodc-fid')}
                </div>
                </div>
                <p class="cartao-nota" id="txt-oodc-zona-nota"></p>
            </article>

            <article class="cartao" id="row-oodc-calculo">
                <div class="cartao-cab"><h3>Cálculo da OODC</h3><span class="cartao-fonte">LC 469/2022 · Art. 6º · PDDUA, Anexo 8.2</span></div>
                <div class="indices oodc-indices">
                    ${quadroOodc('Área a adquirir (Ac − Ap)', 'txt-oodc-adquirida')}
                    ${quadroOodc('CA adquirido ((Ac − Ap) ÷ At)', 'txt-oodc-caadq')}
                    ${quadroOodc('CA total do projeto (Ac ÷ At)', 'txt-oodc-catotal', '<small id="txt-oodc-catotal-sit"></small>')}
                </div>
                <p class="oodc-formula" id="txt-oodc-formula"></p>
                <dl class="oodc-valores">
                    <div class="oodc-total"><dt>Valor estimado da OODC</dt><dd id="txt-oodc-valor">-</dd></div>
                    <div id="row-oodc-desconto"><dt>Desconto (fachada ativa, Anexo 8.2)</dt><dd id="txt-oodc-desconto">-</dd></div>
                    <div><dt>Valor por m² de outorga</dt><dd id="txt-oodc-m2">-</dd></div>
                    <div><dt>Valor por m² do terreno (Vt ÷ At)</dt><dd id="txt-oodc-m2-terreno">-</dd></div>
                    <div><dt>ITBI estimado <span class="a-validar" title="2% sobre o valor da OODC, como no simulador da PLANURB (sem lei registrada)">A VALIDAR</span></dt><dd id="txt-oodc-itbi">-</dd></div>
                    <div><dt>OODC + ITBI</dt><dd id="txt-oodc-total">-</dd></div>
                </dl>
                <p class="oodc-msg" id="txt-oodc-msg"></p>
            </article>

            </div>
            <div id="outorga-ooaus" class="space-y-3" hidden>
            <article class="cartao oodc-breve">
                <div class="cartao-cab"><h3>Outorga Onerosa de Alteração do Uso (OOAUS)</h3><span class="cartao-fonte">PDDUA</span></div>
                <p class="cartao-nota"><span class="a-validar">EM CRIAÇÃO</span> A camada da OOAUS já aparece na Análise geral (aba Imóvel).</p>
            </article>
            </div>
        </div>
    </section>
`);
