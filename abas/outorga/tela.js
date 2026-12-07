/* UP! Urban Planning — tela (HTML) da aba OUTORGA ONEROSA: montada na página por nucleo/carregar.js (TELA).
   Cartões como os da aba Imóvel (estilo em abas/imovel/estilo.css). Na tela, a aba fica do tamanho da janela (como o Visualizador):
   dados à esquerda e cálculo à direita, cada coluna rola por dentro, e a alça entre elas alarga os dados (oodc.js). O código está em oodc.js e ooaus.js; as contas, em nucleo/outorga.js. */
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

        <div class="p-4 sm:p-6 mt-4 cartoes ou-corpo">
            <!-- uma modalidade por vez (quase sempre é uma ou outra): o menu escolhe; a impressão leva só a escolhida -->
            <div class="outorga-menu">
                <label for="inp-outorga-tipo">Modalidade</label>
                <select id="inp-outorga-tipo" class="input-yellow">
                    <option value="oodc">OODC · Outorga Onerosa do Direito de Construir</option>
                    <option value="ooaus">OOAUS · Outorga Onerosa de Alteração do Uso</option>
                </select>
            </div>
            <div id="outorga-oodc" class="ou-colunas"><div class="ou-col ou-esq">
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
                        ${linhaOodc('Área total a construir', '<input type="text" inputmode="decimal" id="inp-oodc-ac" data-mask="area" class="input-yellow" title="Vazio: a área construída do quadro de áreas (aba Projeto)">')}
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
            </div><div class="alca-largura ou-alca" title="Arraste para alargar os dados (duplo clique volta ao padrão)"></div><div class="ou-col ou-dir">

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
            </div>
            <div id="outorga-ooaus" class="ou-colunas" hidden><div class="ou-col ou-esq">
            <!-- OOAUS/ZEU: alteração do uso rural para urbano, loteamento na Zona de Expansão Urbana (Lei 6.795/2022); código em ooaus.js -->
            <article class="cartao" id="row-ooaus">
                <div class="cartao-cab"><h3>Outorga Onerosa de Alteração do Uso do Solo na ZEU (OOAUS)</h3><span class="cartao-fonte">Lei 6.795/2022 · Decreto 15.253/2022</span></div>
                <p class="oodc-requisito" id="txt-ooaus-requisito"></p>
                <div class="oodc-topo">
                <div class="ficha-colunas oodc-dados">
                    <div class="ficha-col">
                        ${linhaOodc('Área do terreno (A)', '<input type="text" inputmode="decimal" id="inp-ooaus-a" data-mask="area" class="input-yellow" title="Vazio: a área do lote da aba Imóvel">')}
                        ${linhaOodc('APP e faixas de domínio (A′)', '<input type="text" inputmode="decimal" id="inp-ooaus-excl" data-mask="area" class="input-yellow" title="Áreas de preservação permanente e faixas de domínio de rodovias e linhas de transmissão, atestadas no EIV (Art. 6º, parágrafo único)">')}
                        ${linhaOodc('Fora do perímetro urbano (P, %)', '<input type="text" inputmode="decimal" id="inp-ooaus-p" class="input-yellow" title="Vazio: calculado pelo mapa (terreno em análise × Perímetro Urbano)">')}
                        ${linhaOodc('VTu (R$/m² na MZ3) <span class="a-validar" title="Valor médio do m² territorial da Macrozona 3 publicado pela PLANURB (corrigido pelo IPCA-E). Sem valor: o do simulador da PLANURB">A VALIDAR</span>', '<input type="text" inputmode="decimal" id="inp-ooaus-vtu" data-mask="moeda" class="input-yellow">')}
                    </div>
                    <div class="ficha-col">
                        ${linhaOodc('Natureza do loteamento (Fn)', `<select id="inp-ooaus-natureza" class="input-yellow"><option value="">Selecione</option>
                            <option value="L1">Loteamento aberto (L1)</option><option value="L2">Loteamento social (L2)</option><option value="L3">Loteamento fechado (L3)</option></select>`)}
                        ${linhaOodc('Localização (Fl)', `<select id="inp-ooaus-local" class="input-yellow"><option value="">Selecione</option>
                            <option value="comPavimentacao">Lindeiro a loteamento com pavimentação (ainda que em parte)</option>
                            <option value="semPavimentacao">Totalmente lindeiro a loteamento sem pavimentação</option></select>`)}
                        ${linhaOodc('Isenção (Art. 4º)', `<select id="inp-ooaus-isencao" class="input-yellow"><option value="">Não</option>
                            <option value="partilha">Desdobro ou desmembramento por partilha ou sucessão (II)</option>
                            <option value="irregular">Loteamento implantado antes da lei, irregular (III)</option></select>`)}
                    </div>
                </div>
                <div class="indices oodc-indices oodc-base">
                    ${quadroOodc('Área considerada (A − A′)', 'txt-ooaus-aliq')}
                    ${quadroOodc('VTu (R$/m²)', 'txt-ooaus-vtu')}
                    ${quadroOodc('Fora do perímetro (P)', 'txt-ooaus-p')}
                    ${quadroOodc('Natureza (Fn)', 'txt-ooaus-fn')}
                    ${quadroOodc('Localização (Fl)', 'txt-ooaus-fl')}
                </div>
                </div>
            </article>
            </div><div class="alca-largura ou-alca" title="Arraste para alargar os dados (duplo clique volta ao padrão)"></div><div class="ou-col ou-dir">

            <article class="cartao" id="row-ooaus-calculo">
                <div class="cartao-cab"><h3>Cálculo da OOAUS</h3><span class="cartao-fonte">Lei 6.795/2022 · Art. 6º e 7º</span></div>
                <p class="oodc-formula" id="txt-ooaus-formula"></p>
                <dl class="oodc-valores">
                    <div class="oodc-total"><dt>Valor estimado da OOAUS</dt><dd id="txt-ooaus-valor">-</dd></div>
                    <div><dt>40% até 30 dias após a aprovação do novo perímetro</dt><dd id="txt-ooaus-parc1">-</dd></div>
                    <div><dt>30% na abertura do processo de loteamento</dt><dd id="txt-ooaus-parc2">-</dd></div>
                    <div><dt>30% até 30 dias após o ato de aprovação do loteamento</dt><dd id="txt-ooaus-parc3">-</dd></div>
                    <div><dt>Valor por m² da área considerada</dt><dd id="txt-ooaus-m2">-</dd></div>
                </dl>
                <p class="oodc-msg" id="txt-ooaus-msg"></p>
                <ul class="cartao-nota ooaus-obrigacoes">
                    <li>Não se admite alteração de categoria e subcategoria de uso na ZEU (Art. 4º, parágrafo único). Exige EIV (Art. 5º, III).</li>
                    <li>O loteamento deve ter água, esgoto, energia elétrica, pavimentação e drenagem (Art. 16). Lindeiro sem pavimentação: o outorgado pavimenta, com recursos próprios, a via até o bairro mais próximo que tenha (Art. 17).</li>
                    <li>A área vira um novo bairro na Macrozona 3, Zona Urbana 5 e Zona Ambiental 5 (α 0,70 e β 0,30) (Art. 14). Valores corrigidos pelo IPCA-E no pagamento (Art. 7º, § 1º).</li>
                </ul>
            </article>
            </div>
            </div>
        </div>
    </section>
`);
