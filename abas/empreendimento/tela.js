/* UP! Urban Planning — tela (HTML) da aba EMPREENDIMENTO: montada na página por nucleo/carregar.js (TELA).
   Para mudar o que aparece na aba, altere o HTML abaixo; o código está nos outros arquivos desta pasta. */
'use strict';

TELA('empreendimento', `
<section id="tab-empreendimento" class="tab-content hidden bg-white rounded-xl shadow-sm border border-slate-200">
        <div class="bg-[#1B2E24] text-white px-4 sm:px-5 py-3 flex items-center justify-between border-b border-emerald-800">
            <h2 class="font-bold text-sm sm:text-base tracking-wide flex items-center gap-2">
                <i class="fa-solid fa-building text-[#2E7D32]"></i>CARACTERÍSTICAS DO EMPREENDIMENTO
            </h2>
            <span class="text-[10px] sm:text-xs bg-white/10 text-slate-200 px-2 py-0.5 rounded font-mono">PROJETO DE ARQUITETURA</span>
        </div>

        <!-- PAINEL DE RESUMO -->
        <section id="painel-resumo" class="bg-white rounded-xl shadow-sm border border-slate-200 p-4 sm:p-5 mx-4 sm:mx-6 mt-4 sm:mt-6">
            <h2 class="resumo-title">RESUMO DA ANÁLISE</h2>
            <div id="resumo-banner" class="banner banner-ok">
                <span id="resumo-banner-ic" class="banner-ic">✓</span>
                <div><div id="resumo-banner-title" class="banner-title"></div><div id="resumo-banner-sub" class="banner-sub"></div></div>
            </div>
            <div id="resumo-kpis" class="kpi-grid"></div>
            <div id="resumo-pend" class="pend-list"></div>
        </section>

        <nav id="nav-chips" class="no-print" aria-label="Seções do empreendimento">
            <button type="button" class="chip" data-chip="row-unidades-habitacionais" data-s="ok">UHs</button>
            <button type="button" class="chip" data-chip="row-quadro-areas" data-s="ok">Áreas</button>
            <button type="button" class="chip" data-chip="row-lazer" data-s="ok">Lazer</button>
            <button type="button" class="chip" data-chip="row-permeabilidade" data-s="ok">Permeabilidade</button>
            <button type="button" class="chip" data-chip="row-taxa-ocupacao" data-s="ok">Ocupação</button>
            <button type="button" class="chip" data-chip="row-coeficiente-aproveitamento" data-s="ok">CA</button>
            <button type="button" class="chip" data-chip="row-indice-elevacao" data-s="ok">IE</button>
            <button type="button" class="chip" data-chip="row-recuos-projeto" data-s="ok">Recuos</button>
            <button type="button" class="chip" data-chip="row-outorga-onerosa" data-s="ok">OODC</button>
            <button type="button" class="chip" data-chip="row-vagas" data-s="ok">Vagas</button>
            <button type="button" class="chip" data-chip="row-bacia-detencao" data-s="ok">Bacia</button>
            <button type="button" class="chip" data-chip="row-faixa-acumulo" data-s="ok">Acúmulo</button>
            <button type="button" class="chip" data-chip="row-abrigo-residuos" data-s="ok">Resíduos</button>
        </nav>

        <div class="p-4 sm:p-6 mt-4 space-y-3">

            <!-- 1. UHs -->
            <div id="row-unidades-habitacionais" class="scroll-mt-24 overflow-x-auto">
                <table class="table-fixed-std">
                    <colgroup><col class="w-[42%]"><col class="w-[20%]"><col class="w-[20%]"><col class="w-[18%]"></colgroup>
                    <thead><tr class="bg-[#1B2E24] text-white font-bold uppercase">
                        <th class="p-2 text-left">UNIDADES HABITACIONAIS</th>
                        <th class="p-2 text-center">MÁXIMA</th>
                        <th class="p-2 text-center">PROJETO</th>
                        <th class="p-2 text-center">SITUAÇÃO</th>
                    </tr></thead>
                    <tbody class="divide-y divide-slate-200"><tr>
                        <td class="p-2 font-bold">UHs</td>
                        <td class="p-2 text-center font-bold text-slate-700" id="tab-uh-max">-</td>
                        <td class="p-1.5"><input type="number" id="inp-uhs" min="0" class="input-yellow"></td>
                        <td class="p-2 text-center"><span id="st-uhs" class="status-badge-fixed"></span></td>
                    </tr>
                    <tr>
                        <td class="p-2 font-semibold">FRAÇÃO <span class="text-[10px] font-normal text-slate-500">(área total do terreno ÷ UHs do projeto)</span></td>
                        <td class="p-2 text-center text-slate-400">-</td>
                        <td class="p-2 text-center font-bold text-emerald-800" id="calc-uh-fracao">-</td>
                        <td class="p-2 text-center text-slate-400">-</td>
                    </tr></tbody>
                </table>
                <div class="hidden" id="txt-obs-uhs"></div>
            </div>

            <!-- 2. QUADRO DE ÁREAS -->
            <div id="row-quadro-areas" class="scroll-mt-24 space-y-3">
                <div class="overflow-x-auto">
                    <table class="table-fixed-std">
                        <colgroup><col class="w-[42%]"><col class="w-[29%]"><col class="w-[29%]"></colgroup>
                        <thead><tr class="bg-[#1B2E24] text-white font-bold uppercase">
                            <th class="p-2 text-left">QUADRO DE ÁREAS</th>
                            <th class="p-2 text-center">ÁREA CONSTRUÍDA (m²)</th>
                            <th class="p-2 text-center">ÁREA OCUPADA (AO) (m²)</th>
                        </tr></thead>
                        <!-- tipologias de bloco / torre: o usuário acrescenta e remove (quadro_areas.js) -->
                        <tbody id="qa-tipologias" class="divide-y divide-slate-200"></tbody>
                        <tbody>
                            <tr class="no-print"><td colspan="3" class="p-1.5">
                                <button type="button" id="qa-tp-acrescentar" class="qa-acrescentar"><i class="fa-solid fa-plus mr-1"></i>ACRESCENTAR TIPOLOGIA</button>
                                <input type="hidden" id="inp-tipologias"></td></tr>
                        </tbody>
                        <tbody class="divide-y divide-slate-200 border-t border-slate-200">
                            <tr class="bg-slate-100 font-bold"><td colspan="3" class="p-1.5 text-[#1B2E24]">LAZER</td></tr>
                            <tr><td class="p-1 pl-6"><div class="flex items-center gap-1">
                                    <input type="text" id="inp-lazer-nome" class="input-yellow qa-nome" placeholder="LAZER (COMPUTA AC / AO)" aria-label="Descrição da linha LAZER">
                                    <span class="w-[26px] flex-none no-print"></span></div></td>
                                <td class="p-1"><input type="text" inputmode="decimal" id="inp-lazer-construida" data-mask="area" class="input-yellow"></td>
                                <td class="p-1"><input type="text" inputmode="decimal" id="inp-lazer-ocupada" data-mask="area" class="input-yellow"></td></tr>
                        </tbody>
                        <!-- mais áreas de lazer (padrão: uma que não computa): computam AC/AO ou não computam; o usuário edita e remove (quadro_areas.js) -->
                        <tbody id="qa-lazer" class="divide-y divide-slate-200"></tbody>
                        <tbody>
                            <tr class="no-print"><td colspan="3" class="p-1.5 pl-6">
                                <button type="button" id="qa-lazer-acrescentar" class="qa-acrescentar" title="Linha com área construída e ocupada (entra na AC e na AO)"><i class="fa-solid fa-plus mr-1"></i>LAZER (COMPUTA AC / AO)</button>
                                <button type="button" id="qa-lazer-acrescentar-nc" class="qa-acrescentar ml-2" title="Linha com uma área só, que não entra na AC nem na AO (ex.: área descoberta)"><i class="fa-solid fa-plus mr-1"></i>LAZER (NÃO COMPUTA AC / AO)</button>
                                <input type="hidden" id="inp-lazer-linhas"></td></tr>
                        </tbody>
                        <tbody id="qa-titulo" class="border-t border-slate-200">
                            <tr class="bg-slate-100 font-bold"><td colspan="3" class="p-1.5 text-[#1B2E24]">OUTRAS ÁREAS</td></tr>
                        </tbody>
                        <!-- linhas livres: o usuário edita, acrescenta e remove (quadro_areas.js) -->
                        <tbody id="qa-linhas" class="divide-y divide-slate-200"></tbody>
                        <tbody>
                            <tr class="no-print"><td colspan="3" class="p-1.5 pl-6">
                                <button type="button" id="qa-acrescentar" class="qa-acrescentar"><i class="fa-solid fa-plus mr-1"></i>ACRESCENTAR OUTRAS ÁREAS</button>
                                <input type="hidden" id="inp-quadro-linhas"></td></tr>
                            <tr class="bg-emerald-50 font-extrabold text-slate-900 border-t-2 border-slate-400"><td class="p-2.5">ÁREA TOTAL</td>
                                <td class="p-2.5 text-center text-emerald-800" id="calc-ac-total">0,00 m²</td>
                                <td class="p-2.5 text-center text-emerald-800" id="calc-ao-total">0,00 m²</td></tr>
                        </tbody>
                    </table>
                </div>
                <div class="hidden" id="txt-obs-aptos"></div>
            </div>

            <!-- 3. LAZER -->
            <div id="row-lazer" class="scroll-mt-24 overflow-x-auto">
                <table class="table-fixed-std">
                    <colgroup><col class="w-[42%]"><col class="w-[20%]"><col class="w-[20%]"><col class="w-[18%]"></colgroup>
                    <thead><tr class="bg-[#1B2E24] text-white font-bold uppercase">
                        <th class="p-2 text-left"><span class="inline-flex items-center gap-1.5">ÁREA DE LAZER
                            <button type="button" class="info-btn no-print" data-info="info-lazer" aria-label="Informação: área de lazer (LOUOS, Art. 50, II, i e j)" title="Informação">i</button></span></th>
                        <th class="p-2 text-center">EXIGIDA</th>
                        <th class="p-2 text-center">PROJETO</th>
                        <th class="p-2 text-center">SITUAÇÃO</th>
                    </tr></thead>
                    <tbody class="divide-y divide-slate-200">
                        <tr><td class="p-2 font-semibold">POSSUI ÁREA DE LAZER NAS UNIDADES PRIVATIVAS?</td>
                            <td class="p-1.5"><div data-select="inp-lazer-privativa"></div></td>
                            <td colspan="2" class="p-2 text-center text-[11px] text-slate-600" id="txt-lazer-fator">3,00 m² por UH</td></tr>
                        <tr><td class="p-2 font-bold">ÁREA DE LAZER <span class="text-[10px] font-normal text-slate-500">(áreas construídas + não cobertas)</span></td>
                            <td class="p-2 text-center font-bold" id="calc-lazer-exigida">0,00 m²</td>
                            <td class="p-2 text-center font-bold text-emerald-800" id="calc-lazer-projeto">0,00 m²</td>
                            <td class="p-2 text-center"><span id="st-lazer" class="status-badge-fixed"></span></td></tr>
                    </tbody>
                </table>
                <div id="info-lazer" class="info-pop hidden" role="dialog" aria-label="Área de lazer: LOUOS, Art. 50, II"></div>
            </div>

            <!-- 4. PERMEABILIDADE -->
            <div id="row-permeabilidade" class="scroll-mt-24 overflow-x-auto">
                <table class="table-fixed-std">
                    <colgroup><col class="w-[42%]"><col class="w-[20%]"><col class="w-[20%]"><col class="w-[18%]"></colgroup>
                    <thead><tr class="bg-[#1B2E24] text-white font-bold uppercase">
                        <th class="p-2 text-left"><span class="inline-flex items-center gap-1.5">TAXA DE PERMEABILIDADE
                            <button type="button" class="info-btn no-print" data-info="info-perm" aria-label="Informação: TAXA DE PERMEABILIDADE" title="Informação">i</button></span></th>
                        <th class="p-2 text-center">EXIGIDA</th>
                        <th class="p-2 text-center">PROJETO</th>
                        <th class="p-2 text-center">SITUAÇÃO</th>
                    </tr></thead>
                    <tbody>
                        <tr><td class="p-2 font-bold">ÁREA MÍNIMA PERMEÁVEL (m²)</td>
                            <td class="p-2 text-center font-bold" id="calc-perm-exigida-m2">0,00 m²</td>
                            <td class="p-1.5"><input type="text" inputmode="decimal" id="inp-perm-proj-m2" data-mask="area" class="input-yellow"></td>
                            <td class="p-2 text-center align-middle" rowspan="3"><span id="st-perm" class="status-badge-fixed"></span></td></tr>
                        <tr><td class="p-2 font-semibold">TAXA DE PERMEABILIDADE (%)</td>
                            <td class="p-2 text-center font-bold" id="calc-perm-exigida-pct">0,00%</td>
                            <td class="p-2 text-center font-bold text-amber-700" id="calc-perm-proj-pct">0,00%</td></tr>
                        <tr class="bg-amber-50"><td class="p-2 font-bold text-amber-900">COMPENSAÇÃO ÁREA PERMEÁVEL</td>
                            <td class="p-2 text-center text-slate-400">-</td>
                            <td class="p-2 text-center font-bold text-amber-900" id="calc-perm-deficit-m3">0,0000 m³</td></tr>
                    </tbody>
                </table>
                <div id="info-perm" class="info-pop hidden" role="dialog" aria-label="TAXA DE PERMEABILIDADE"></div>
            </div>

            <!-- 5. TO -->
            <div id="row-taxa-ocupacao" class="scroll-mt-24 overflow-x-auto">
                <table class="table-fixed-std">
                    <colgroup><col class="w-[42%]"><col class="w-[20%]"><col class="w-[20%]"><col class="w-[18%]"></colgroup>
                    <thead><tr class="bg-[#1B2E24] text-white font-bold uppercase">
                        <th class="p-2 text-left"><span class="inline-flex items-center gap-1.5">TAXA DE OCUPAÇÃO (TO)
                            <button type="button" class="info-btn no-print" data-info="info-to" aria-label="Informação: TAXA DE OCUPAÇÃO (TO)" title="Informação">i</button></span></th>
                        <th class="p-2 text-center">MÁXIMA</th>
                        <th class="p-2 text-center">PROJETO</th>
                        <th class="p-2 text-center">SITUAÇÃO</th>
                    </tr></thead>
                    <tbody>
                        <tr><td class="p-2 font-bold">TAXA DE OCUPAÇÃO (TO) (m²)</td>
                            <td class="p-2 text-center font-bold" id="calc-to-max-m2">0,00 m²</td>
                            <td class="p-2 text-center font-bold text-emerald-700" id="calc-to-proj-m2">0,00 m²</td>
                            <td class="p-2 text-center" rowspan="2"><span id="st-to" class="status-badge-fixed"></span></td></tr>
                        <tr><td class="p-2 font-semibold">TAXA DE OCUPAÇÃO (TO) (%)</td>
                            <td class="p-2 text-center font-bold" id="calc-to-max-pct">0,00%</td>
                            <td class="p-2 text-center font-bold text-emerald-700" id="calc-to-proj-pct">0,00%</td></tr>
                    </tbody>
                </table>
                <div id="info-to" class="info-pop hidden" role="dialog" aria-label="TAXA DE OCUPAÇÃO (TO)"></div>
                <div class="hidden" id="txt-obs-to"></div>
            </div>

            <!-- 6. CA -->
            <div id="row-coeficiente-aproveitamento" class="scroll-mt-24 overflow-x-auto">
                <table class="table-fixed-std">
                    <colgroup><col class="w-[42%]"><col class="w-[20%]"><col class="w-[20%]"><col class="w-[18%]"></colgroup>
                    <thead><tr class="bg-[#1B2E24] text-white font-bold uppercase">
                        <th class="p-2 text-left"><span class="inline-flex items-center gap-1.5">COEFICIENTE DE APROVEITAMENTO (CA)
                            <button type="button" class="info-btn no-print" data-info="info-ca" aria-label="Informação: COEFICIENTE DE APROVEITAMENTO (CA)" title="Informação">i</button></span></th>
                        <th class="p-2 text-center">MÁXIMA</th>
                        <th class="p-2 text-center">PROJETO</th>
                        <th class="p-2 text-center">SITUAÇÃO</th>
                    </tr></thead>
                    <tbody>
                        <tr><td class="p-2 font-semibold">COEFICIENTE DE APROVEITAMENTO MÍNIMO (CAMin)</td>
                            <td class="p-2 text-center" id="txt-ca-camin">-</td>
                            <td class="p-2 text-center font-bold text-emerald-800" rowspan="3" id="calc-ca-proj">0,0000</td>
                            <td class="p-2 text-center" rowspan="3"><span id="st-ca" class="status-badge-fixed"></span></td></tr>
                        <tr><td class="p-2 font-bold text-emerald-800">COEFICIENTE DE APROVEITAMENTO BÁSICO (CABas)</td>
                            <td class="p-2 text-center font-bold text-emerald-800" id="txt-ca-cabas">-</td></tr>
                        <tr><td class="p-2 font-bold text-amber-800">COEFICIENTE DE APROVEITAMENTO MÁXIMO (CAMax)</td>
                            <td class="p-2 text-center font-bold text-amber-800" id="txt-ca-camax">-</td></tr>
                    </tbody>
                </table>
                <div id="info-ca" class="info-pop hidden" role="dialog" aria-label="COEFICIENTE DE APROVEITAMENTO (CA)"></div>
            </div>

            <!-- 7. IE -->
            <div id="row-indice-elevacao" class="scroll-mt-24 overflow-x-auto">
                <table class="table-fixed-std">
                    <colgroup><col class="w-[42%]"><col class="w-[20%]"><col class="w-[20%]"><col class="w-[18%]"></colgroup>
                    <thead><tr class="bg-[#1B2E24] text-white font-bold uppercase">
                        <th class="p-2 text-left"><span class="inline-flex items-center gap-1.5">ÍNDICE DE ELEVAÇÃO (IE)
                            <button type="button" class="info-btn no-print" data-info="info-ie" aria-label="Informação: ÍNDICE DE ELEVAÇÃO (IE)" title="Informação">i</button></span></th>
                        <th class="p-2 text-center">MÁXIMA</th>
                        <th class="p-2 text-center">PROJETO</th>
                        <th class="p-2 text-center">SITUAÇÃO</th>
                    </tr></thead>
                    <tbody>
                        <tr><td class="p-2 font-bold">ÍNDICE DE ELEVAÇÃO (IE) - SEM OODC</td>
                            <td class="p-2 text-center font-bold" id="txt-ie-sem">-</td>
                            <td class="p-2 text-center font-bold text-slate-900" rowspan="2" id="calc-ie-proj">0,0000</td>
                            <td class="p-2 text-center" rowspan="2"><span id="st-ie" class="status-badge-fixed"></span></td></tr>
                        <tr><td class="p-2 font-bold text-amber-800">ÍNDICE DE ELEVAÇÃO (IE) - COM OODC</td>
                            <td class="p-2 text-center font-bold text-amber-800" id="txt-ie-com">-</td></tr>
                    </tbody>
                </table>
                <div id="info-ie" class="info-pop hidden" role="dialog" aria-label="ÍNDICE DE ELEVAÇÃO (IE)"></div>
            </div>

            <!-- 8. RECUOS -->
            <div id="row-recuos-projeto" class="scroll-mt-24 overflow-x-auto">
                <table class="table-fixed-std">
                    <colgroup><col class="w-[42%]"><col class="w-[20%]"><col class="w-[20%]"><col class="w-[18%]"></colgroup>
                    <thead><tr class="bg-[#1B2E24] text-white font-bold uppercase">
                        <th class="p-2 text-left"><span class="inline-flex items-center gap-2">RECUOS MÍNIMOS
                            <button type="button" class="info-btn no-print" data-info="info-recuos" aria-label="Informação: altura (h) e recuo" title="Informação">i</button>
                            <button type="button" class="btn-recuos no-print" title="Implantação: terreno com os recuos mínimos e as cotas"><i class="fa-solid fa-pen-ruler"></i></button></span></th>
                        <th class="p-2 text-center">MÁXIMA / REGRA</th>
                        <th class="p-2 text-center">PROJETO</th>
                        <th class="p-2 text-center">SITUAÇÃO</th>
                    </tr></thead>
                    <tbody class="divide-y divide-slate-200">
                        <tr><td class="p-2 font-bold">ALTURA DA EDIFICAÇÃO <span class="text-[10px] font-normal text-slate-500">(h = altura + 3,00 m)</span></td>
                            <td class="p-1.5"><input type="text" inputmode="decimal" id="inp-altura-edif" data-mask="metro" class="input-yellow"></td>
                            <td class="p-2 text-center font-bold whitespace-pre-line" id="calc-altura-h">-</td>
                            <td class="p-2 text-center text-slate-400">-</td></tr>
                        <tr><td class="p-2 font-bold">FRENTE</td><td class="p-2 text-center whitespace-pre-line" id="txt-rec-frente-regra">-</td><td class="p-2 text-center font-bold whitespace-pre-line" id="rec-frente-val">-</td><td class="p-2 text-center"><span id="st-rec-frente" class="status-badge-fixed"></span></td></tr>
                        <tr><td class="p-2 font-bold">LATERAL E FUNDOS</td><td class="p-2 text-center whitespace-pre-line" id="txt-rec-lateral-regra">-</td><td class="p-2 text-center font-bold whitespace-pre-line" id="rec-lat-val">-</td><td class="p-2 text-center"><span id="st-rec-lat" class="status-badge-fixed"></span></td></tr>
                        <tr><td class="p-2 font-bold">LATERAL E FUNDOS (COM OODC)</td><td class="p-2 text-center whitespace-pre-line" id="txt-rec-oodc-regra">-</td><td class="p-2 text-center font-bold whitespace-pre-line" id="rec-oodc-val">-</td><td class="p-2 text-center"><span id="st-rec-oodc" class="status-badge-fixed"></span></td></tr>
                    </tbody>
                </table>
                <div id="info-recuos" class="info-pop hidden" role="dialog" aria-label="Altura (h) e recuo"></div>
            </div>

            <!-- 9. OODC -->
            <div id="row-outorga-onerosa" class="scroll-mt-24 overflow-x-auto">
                <table class="table-fixed-std">
                    <colgroup><col class="w-[42%]"><col class="w-[58%]"></colgroup>
                    <thead><tr class="bg-[#1B2E24] text-white font-bold uppercase">
                        <th class="p-2 text-left">OUTORGA ONEROSA DO DIREITO DE CONSTRUIR (OODC)</th>
                        <th class="p-2 text-center">DADOS DO PROJETO</th>
                    </tr></thead>
                    <tbody class="divide-y divide-slate-200">
                        <tr><td class="p-2.5 font-bold bg-slate-50">OODC APLICÁVEL</td><td class="p-2.5 font-bold text-center text-slate-700" id="txt-oodc-aplicavel">-</td></tr>
                        <tr id="row-oodc-aplicar" class="hidden"><td class="p-2.5 font-bold bg-slate-50">APLICAR OUTORGA ONEROSA?</td><td class="p-1.5"><div data-select="inp-aplicar-oodc"></div></td></tr>
                        <tr id="row-oodc-area" class="hidden"><td class="p-2.5 font-bold bg-slate-50">ÁREA A SER ADQUIRIDA POR OUTORGA ONEROSA (m²)</td><td class="p-2.5 font-bold text-center text-slate-800" id="calc-oodc-area">0,00 m²</td></tr>
                        <tr id="row-oodc-valor" class="bg-amber-50 hidden"><td class="p-2.5 font-bold text-amber-900 text-xs">VALOR ESTIMADO DA OUTORGA ONEROSA (R$)</td><td class="p-2.5 font-extrabold text-center text-amber-900 text-xs" id="calc-oodc-valor">R$ 0,00</td></tr>
                    </tbody>
                </table>
            </div>

            <!-- 10. VAGAS -->
            <div id="row-vagas" class="scroll-mt-24 space-y-3 overflow-x-auto">
                <table class="table-fixed-std">
                    <colgroup><col class="w-[42%]"><col class="w-[20%]"><col class="w-[20%]"><col class="w-[18%]"></colgroup>
                    <thead><tr class="bg-[#1B2E24] text-white font-bold uppercase">
                        <th class="p-2 text-left">VAGAS DE ESTACIONAMENTO</th>
                        <th class="p-2 text-center">EXIGIDAS</th>
                        <th class="p-2 text-center">OFERTADAS</th>
                        <th class="p-2 text-center">SITUAÇÃO</th>
                    </tr></thead>
                    <tbody class="divide-y divide-slate-200">
                        <tr class="bg-slate-100 font-bold"><td colspan="4" class="p-1.5 text-[#1B2E24]">VAGAS PARA MORADORES</td></tr>
                        <tr><td class="p-2 pl-6">VAGAS COMUNS PARA MORADOR</td><td class="p-2 text-center" id="calc-vagas-morador-comum-exig">0</td><td class="p-1.5"><input type="number" id="inp-vagas-morador-comum-ofer" min="0" class="input-yellow"></td><td class="p-2 text-center"><span id="st-vagas-morador-comum" class="status-badge-fixed"></span></td></tr>
                        <tr><td class="p-2 pl-6">VAGAS PCD PARA MORADOR</td><td class="p-2 text-center" id="calc-vagas-morador-pcd-exig">0</td><td class="p-1.5"><input type="number" id="inp-vagas-morador-pcd-ofer" min="0" class="input-yellow"></td><td class="p-2 text-center"><span id="st-vagas-morador-pcd" class="status-badge-fixed"></span></td></tr>
                        <tr class="font-bold"><td class="p-2">TOTAL DE VAGAS PARA MORADOR</td><td class="p-2 text-center" id="calc-vagas-morador-exig">0</td><td class="p-2 text-center text-emerald-800" id="calc-vagas-morador-total-ofer">0</td><td class="p-2 text-center"><span id="st-vagas-morador" class="status-badge-fixed"></span></td></tr>
                    </tbody>
                </table>
                <table class="table-fixed-std">
                    <colgroup><col class="w-[42%]"><col class="w-[20%]"><col class="w-[20%]"><col class="w-[18%]"></colgroup>
                    <tbody class="divide-y divide-slate-200">
                        <tr class="bg-slate-100 font-bold"><td colspan="4" class="p-1.5 text-[#1B2E24]">VAGAS PARA VISITANTES</td></tr>
                        <tr><td class="p-2 pl-6">VAGAS COMUNS PARA VISITANTE</td><td class="p-2 text-center" id="calc-vagas-vis-comum-exig">0</td><td class="p-1.5"><input type="number" id="inp-vagas-vis-comum-ofer" min="0" class="input-yellow"></td><td class="p-2 text-center"><span id="st-vagas-vis-comum" class="status-badge-fixed"></span></td></tr>
                        <tr><td class="p-2 pl-6">VAGAS PCD PARA VISITANTE</td><td class="p-2 text-center" id="calc-vagas-vis-pcd-exig">1</td><td class="p-1.5"><input type="number" id="inp-vagas-vis-pcd-ofer" min="0" class="input-yellow"></td><td class="p-2 text-center"><span id="st-vagas-vis-pcd" class="status-badge-fixed"></span></td></tr>
                        <tr><td class="p-2 pl-6">VAGAS IDOSO PARA VISITANTE</td><td class="p-2 text-center" id="calc-vagas-vis-idoso-exig">1</td><td class="p-1.5"><input type="number" id="inp-vagas-vis-idoso-ofer" min="0" class="input-yellow"></td><td class="p-2 text-center"><span id="st-vagas-vis-idoso" class="status-badge-fixed"></span></td></tr>
                        <tr class="font-bold"><td class="p-2">TOTAL DE VAGAS PARA VISITANTE</td><td class="p-2 text-center" id="calc-vagas-vis-total-exig">0</td><td class="p-2 text-center text-emerald-800" id="calc-vagas-vis-total-ofer">0</td><td class="p-2 text-center"><span id="st-vagas-visitante" class="status-badge-fixed"></span></td></tr>
                    </tbody>
                </table>
                <table class="table-fixed-std">
                    <colgroup><col class="w-[42%]"><col class="w-[20%]"><col class="w-[20%]"><col class="w-[18%]"></colgroup>
                    <tbody class="divide-y divide-slate-200">
                        <tr class="bg-slate-100 font-bold"><td colspan="4" class="p-1.5 text-[#1B2E24]">MOTOS E BICICLETAS</td></tr>
                        <tr><td class="p-2 pl-6">VAGAS PARA MOTO</td><td class="p-2 text-center" id="calc-vagas-moto-exig">0</td><td class="p-1.5"><input type="number" id="inp-vagas-moto-ofer" min="0" class="input-yellow"></td><td class="p-2 text-center"><span id="st-vagas-moto" class="status-badge-fixed"></span></td></tr>
                        <tr><td class="p-2 pl-6">VAGAS PARA BICICLETA</td><td class="p-2 text-center" id="calc-vagas-bike-exig">0</td><td class="p-1.5"><input type="number" id="inp-vagas-bike-ofer" min="0" class="input-yellow"></td><td class="p-2 text-center"><span id="st-vagas-bike" class="status-badge-fixed"></span></td></tr>
                    </tbody>
                </table>
                <table class="table-fixed-std">
                    <colgroup><col class="w-[42%]"><col class="w-[20%]"><col class="w-[20%]"><col class="w-[18%]"></colgroup>
                    <tbody class="divide-y divide-slate-200">
                        <tr class="bg-slate-100 font-bold"><td colspan="4" class="p-1.5 text-[#1B2E24]">CARGA E DESCARGA</td></tr>
                        <tr><td class="p-2 pl-6">VAGAS DE CARGA E DESCARGA</td><td class="p-2 text-center font-semibold" id="calc-vagas-carga-exig">-</td><td class="p-1.5"><input type="number" id="inp-vagas-carga-ofer" min="0" class="input-yellow"></td><td class="p-2 text-center"><span id="st-vagas-carga" class="status-badge-fixed"></span></td></tr>
                    </tbody>
                </table>
            </div>

            <!-- 11. BACIA -->
            <div id="row-bacia-detencao" class="scroll-mt-24 overflow-x-auto">
                <table class="table-fixed-std">
                    <colgroup><col class="w-[42%]"><col class="w-[58%]"></colgroup>
                    <thead><tr class="bg-[#1B2E24] text-white font-bold uppercase"><th class="p-2 text-left">BACIA DE DETENÇÃO</th><th class="p-2 text-center">PROJETO / DIMENSIONAMENTO</th></tr></thead>
                    <tbody class="divide-y divide-slate-200">
                        <tr><td class="p-2.5 font-bold bg-slate-50">VOLUME DA BACIA DE DETENÇÃO</td><td class="p-2.5 font-bold text-center text-slate-900" id="calc-bacia-vol-pluvial">0,0000 m³</td></tr>
                        <tr><td class="p-2.5 font-bold bg-slate-50">VOLUME TOTAL DA BACIA DE DETENÇÃO (COM COMPENSAÇÃO)</td><td class="p-2.5 font-extrabold text-center text-emerald-800 bg-emerald-50 text-sm" id="calc-bacia-vol-total">0,0000 m³</td></tr>
                        <!-- as três medidas são editáveis: com duas digitadas, a terceira é calculada pelo volume total (calculo.js) -->
                        <tr><td class="p-2.5 font-bold bg-slate-50"><div class="bacia-rotulo">LARGURA DA BACIA DE DETENÇÃO (m)<span class="modo-tag" data-modo-de="inp-bacia-largura"></span></div></td><td class="p-1.5"><input type="number" id="inp-bacia-largura" data-auto="bacia" min="0" step="any" class="input-yellow"></td></tr>
                        <tr><td class="p-2.5 font-bold bg-slate-50"><div class="bacia-rotulo">COMPRIMENTO DA BACIA DE DETENÇÃO (m)<span class="modo-tag" data-modo-de="inp-bacia-comprimento"></span></div></td><td class="p-1.5"><input type="number" id="inp-bacia-comprimento" data-auto="bacia" min="0" step="any" class="input-yellow"></td></tr>
                        <tr><td class="p-2.5 font-bold bg-slate-50"><div class="bacia-rotulo">PROFUNDIDADE DA BACIA DE DETENÇÃO (m)<span class="modo-tag" data-modo-de="inp-bacia-profundidade"></span></div></td><td class="p-1.5"><input type="number" id="inp-bacia-profundidade" data-auto="bacia" min="0" step="any" class="input-yellow"></td></tr>
                    </tbody>
                </table>
                <input type="hidden" id="inp-bacia-manuais">
            </div>

            <!-- 12. FAIXA DE ACÚMULO -->
            <div id="row-faixa-acumulo" class="scroll-mt-24 overflow-x-auto">
                <table class="table-fixed-std">
                    <colgroup><col class="w-[42%]"><col class="w-[20%]"><col class="w-[20%]"><col class="w-[18%]"></colgroup>
                    <thead><tr class="bg-[#1B2E24] text-white font-bold uppercase">
                        <th class="p-2 text-left">
                            <span>FAIXA DE ACÚMULO</span>
                            <a href="https://www.agetran.ms.gov.br" target="_blank" rel="noopener noreferrer" class="ml-2 text-[10px] text-emerald-300 underline lowercase font-normal">link agetran <i class="fa-solid fa-arrow-up-right-from-square"></i></a>
                        </th>
                        <th class="p-2 text-center">EXIGIDA</th>
                        <th class="p-2 text-center">PROJETO</th>
                        <th class="p-2 text-center">SITUAÇÃO</th>
                    </tr></thead>
                    <tbody>
                        <tr><td class="p-2 font-bold">NÚMERO DE FAIXAS DE ACESSO</td><td class="p-2 text-center font-bold" id="calc-acumulo-faixas-exig">-</td><td class="p-1.5"><input type="number" id="inp-acumulo-faixas" min="0" class="input-yellow"></td><td class="p-2 text-center"><span id="st-acumulo-faixas" class="status-badge-fixed"></span></td></tr>
                        <tr><td class="p-2 font-bold">NÚMERO MÍNIMO DE VEÍCULOS PARALELO À VIA</td><td class="p-2 text-center font-bold" id="calc-acumulo-veiculos-exig">-</td><td class="p-1.5"><input type="number" id="inp-acumulo-veiculos" min="0" class="input-yellow"></td><td class="p-2 text-center"><span id="st-acumulo-veiculos" class="status-badge-fixed"></span></td></tr>
                        <tr><td class="p-2 font-bold">QUANTIDADE DE VAGAS DE ESPERA</td><td class="p-2 text-center font-bold" id="calc-acumulo-vagas-exig">-</td><td class="p-1.5"><input type="number" id="inp-acumulo-vagas" min="0" class="input-yellow"></td><td class="p-2 text-center"><span id="st-acumulo-vagas" class="status-badge-fixed"></span></td></tr>
                        <tr><td class="p-2 font-bold">COMPRIMENTO MÍNIMO NA TESTADA (m)</td><td class="p-2 text-center font-bold" id="calc-acumulo-comprimento-exig">-</td><td class="p-1.5"><input type="number" id="inp-acumulo-comprimento" min="0" step="any" class="input-yellow"></td><td class="p-2 text-center"><span id="st-acumulo-comprimento" class="status-badge-fixed"></span></td></tr>
                    </tbody>
                </table>
            </div>

            <!-- 13. RESÍDUOS (TR S1002, SEMADUR; parâmetros em leis/<cidade>/regras.js: RESIDUOS) -->
            <div id="row-abrigo-residuos" class="scroll-mt-24 space-y-3 overflow-x-auto">
                <table class="table-fixed-std">
                    <colgroup><col class="w-[42%]"><col class="w-[20%]"><col class="w-[20%]"><col class="w-[18%]"></colgroup>
                    <thead><tr class="bg-[#1B2E24] text-white font-bold uppercase">
                        <th class="p-2 text-left"><span class="inline-flex items-center gap-2">ABRIGO DE RESÍDUOS SÓLIDOS
                            <button type="button" id="btn-res-params" class="btn-engrenagem no-print" aria-expanded="false" aria-controls="res-params" title="Parâmetros do dimensionamento (dormitórios, geração, composição, massas específicas e coletas)"><i class="fa-solid fa-gear"></i></button>
                            <span class="res-validar" title="Parâmetros dos TRs S1001/S1002 da SEMADUR ainda a validar">A VALIDAR</span></span></th>
                        <th class="p-2 text-center">EXIGIDA (PISO)</th>
                        <th class="p-2 text-center">PROJETO: C × L (M)</th>
                        <th class="p-2 text-center">SITUAÇÃO</th>
                    </tr></thead>
                    <tbody>
                        <tr><td class="p-2 font-semibold">UNIDADES HABITACIONAIS POR TIPOLOGIA <span class="text-[10px] font-normal text-slate-500">(nº de UHs de cada uma; vazio: todas as UHs com 2 dormitórios)</span>
                            <div class="text-[10px] text-slate-600 font-bold" id="calc-res-uhs-tipos"></div></td>
                            <td colspan="3" class="p-1.5"><div class="res-tipos">
                                <label><span>1 QUARTO</span><input type="number" id="inp-res-q1" min="0" step="1" class="input-yellow" placeholder="0"></label><label><span>2 QUARTOS</span><input type="number" id="inp-res-q2" min="0" step="1" class="input-yellow" placeholder="0"></label><label><span>3 QUARTOS</span><input type="number" id="inp-res-q3" min="0" step="1" class="input-yellow" placeholder="0"></label><label><span>4 QUARTOS</span><input type="number" id="inp-res-q4" min="0" step="1" class="input-yellow" placeholder="0"></label>
                                <label><span>OUTRA: Nº DE QUARTOS</span><input type="number" id="inp-res-qx-n" min="0" step="1" class="input-yellow" placeholder="5"></label><label><span>OUTRA: QUANTIDADE</span><input type="number" id="inp-res-qx-u" min="0" step="1" class="input-yellow" placeholder="0"></label>
                            </div><input type="hidden" id="inp-res-dorms"></td></tr>
                        <tr><td class="p-2 font-bold">REJEITOS / ORGÂNICOS <span class="text-[10px] font-normal text-slate-500">(volume <b id="calc-res-org-vol">0 L</b> ÷ 1,20 m)</span>
                            <span class="res-da-planta no-print" data-res-planta="org" hidden>DA PLANTA</span></td>
                            <td class="p-2 text-center"><div class="font-bold" id="calc-res-org-exig">0,00 m²</div><div class="text-[10px] text-slate-500" id="calc-res-org-cmin"></div></td>
                            <td class="p-1.5"><div class="res-dims"><input type="number" id="inp-res-org-larg" step="0.05" min="0" class="input-yellow" title="C: frente, ao longo da calçada" placeholder="C">
                                <span>×</span><input type="number" id="inp-res-org-comp" step="0.05" min="0" class="input-yellow" title="L: profundidade, a partir da calçada" placeholder="L"></div>
                                <div class="text-[10px] text-center text-slate-600" id="calc-res-org-area"></div><input type="hidden" id="inp-res-org-proj"></td>
                            <td class="p-2 text-center"><span id="st-res-org" class="status-badge-fixed"></span></td></tr>
                        <tr><td class="p-2 font-bold">RECICLÁVEIS <span class="text-[10px] font-normal text-slate-500">(volume <b id="calc-res-rec-vol">0 L</b> ÷ 1,20 m)</span>
                            <span class="res-da-planta no-print" data-res-planta="rec" hidden>DA PLANTA</span></td>
                            <td class="p-2 text-center"><div class="font-bold" id="calc-res-rec-exig">0,00 m²</div><div class="text-[10px] text-slate-500" id="calc-res-rec-cmin"></div></td>
                            <td class="p-1.5"><div class="res-dims"><input type="number" id="inp-res-rec-larg" step="0.05" min="0" class="input-yellow" title="C: frente, ao longo da calçada" placeholder="C">
                                <span>×</span><input type="number" id="inp-res-rec-comp" step="0.05" min="0" class="input-yellow" title="L: profundidade, a partir da calçada" placeholder="L"></div>
                                <div class="text-[10px] text-center text-slate-600" id="calc-res-rec-area"></div><input type="hidden" id="inp-res-rec-proj"></td>
                            <td class="p-2 text-center"><span id="st-res-rec" class="status-badge-fixed"></span></td></tr>
                        <tr><td class="p-2 font-semibold">VENTILAÇÃO - REJEITOS / ORGÂNICOS <span class="text-[10px] font-normal text-slate-500">(abertura telada: 1/20 do piso, mín. 0,20 m², item 5.2.6)</span></td><td class="p-2 text-center font-bold" id="calc-res-org-vent">0,20 m²</td><td class="p-1.5"><input type="number" id="inp-res-org-vent" step="0.01" min="0" class="input-yellow" placeholder="m²" title="Área da abertura telada projetada (m²)"></td><td class="p-2 text-center"><span id="st-res-org-vent" class="status-badge-fixed"></span></td></tr>
                        <tr><td class="p-2 font-semibold">VENTILAÇÃO - RECICLÁVEIS <span class="text-[10px] font-normal text-slate-500">(abertura telada: 1/20 do piso, mín. 0,20 m², item 5.2.6)</span></td><td class="p-2 text-center font-bold" id="calc-res-rec-vent">0,20 m²</td><td class="p-1.5"><input type="number" id="inp-res-rec-vent" step="0.01" min="0" class="input-yellow" placeholder="m²" title="Área da abertura telada projetada (m²)"></td><td class="p-2 text-center"><span id="st-res-rec-vent" class="status-badge-fixed"></span></td></tr>
                    </tbody>
                </table>
                <div id="res-memoria" class="res-memoria"></div>
                <div class="res-editor no-print">
                    <div class="res-editor-topo"><b><i class="fa-solid fa-compass-drafting"></i> DESENHO DO ABRIGO</b>
                        <span>Começa nas medidas digitadas. Arraste as paredes, mova as portas e ponha janelas (a ventilação): as medidas e a ventilação passam a vir do desenho, e os cortes são gerados.</span>
                        <button type="button" id="btn-abrigo-voltar" class="res-editor-btn" title="Apaga o desenho; as medidas voltam a ser digitadas">↺ Voltar às medidas digitadas</button></div>
                    <iframe id="res-plantalab" src="abas/compartimentos/plantalab/index.html?inst=abrigo" title="Desenho do abrigo de resíduos (PlantaLab)"></iframe>
                    <input type="hidden" id="inp-abrigo-desenho"><input type="hidden" id="inp-abrigo-medidas">
                </div>
                <div id="res-planta-abrigo" class="res-planta-abrigo"></div>
                <div id="res-desenho" class="res-desenho"></div>


                <!-- parâmetros (botão de engrenagem): valores iniciais em REGRAS.RESIDUOS.padroes -->
                <div id="res-params" class="hidden">
                <input type="hidden" id="inp-res-manuais">
                <table class="table-fixed-std">
                    <colgroup><col class="w-[42%]"><col class="w-[58%]"></colgroup>
                    <thead><tr class="bg-[#2E7D32] text-white font-bold uppercase"><th class="p-2 text-left"><span class="inline-flex items-center gap-2">PARÂMETROS DO DIMENSIONAMENTO (TR S1002) <span class="res-validar" title="Parâmetros dos TRs S1001/S1002 da SEMADUR ainda a validar">A VALIDAR</span></span></th><th class="p-2 text-center">DADOS DE PROJETO</th></tr></thead>
                    <tbody class="divide-y divide-slate-200">
                        <tr><td class="p-2 font-semibold">QUANTIDADE DE UHs</td><td class="p-2 text-center font-bold" id="calc-res-uhs">0</td></tr>
                        <tr class="bg-slate-50"><td class="p-2 font-semibold">SOMATÓRIO DAS TIPOLOGIAS</td><td class="p-2 text-center font-bold" id="calc-res-soma-tipos">-</td></tr>
                        <!-- população: calculada (AUTOMÁTICO) até o usuário digitar um valor (MANUAL); campo vazio volta ao cálculo -->
                        <tr class="bg-emerald-50 font-bold"><td class="p-2 text-emerald-900"><div class="bacia-rotulo"><span>POPULAÇÃO <span class="text-[10px] font-normal text-slate-500">(Σ UHs × (quartos + 1), TR S1002)</span></span><span class="modo-tag" data-modo-de="inp-res-moradores"></span></div></td><td class="p-1.5"><input type="number" id="inp-res-moradores" data-auto="res" min="0" class="input-yellow"></td></tr>
                        <tr><td class="p-2 font-semibold">GERAÇÃO PER CAPITA (KG/HAB·DIA)</td><td class="p-1.5"><input type="number" id="inp-res-taxa-hab" step="0.1" min="0" class="input-yellow"></td></tr>
                        <tr class="bg-slate-50 font-bold"><td class="p-2">MASSA DIÁRIA</td><td class="p-2 text-center" id="calc-res-massa">0,0 kg/dia</td></tr>
                        <tr><td class="p-2 font-semibold">REJEITOS / ORGÂNICOS (% DA MASSA) <span class="text-[10px] font-normal text-slate-500">(o restante é reciclável)</span></td><td class="p-1.5"><input type="number" id="inp-res-pct-org" step="1" min="0" max="100" class="input-yellow"></td></tr>
                        <tr><td class="p-2 font-semibold">MASSA ESPECÍFICA - REJEITOS / ORGÂNICOS (KG/M³)</td><td class="p-1.5"><input type="number" id="inp-res-ro" step="1" min="1" class="input-yellow"></td></tr>
                        <tr><td class="p-2 font-semibold">MASSA ESPECÍFICA - RECICLÁVEIS (KG/M³)</td><td class="p-1.5"><input type="number" id="inp-res-rr" step="1" min="1" class="input-yellow"></td></tr>
                        <tr><td class="p-2 font-semibold">COLETA - REJEITOS / ORGÂNICOS</td><td class="p-1.5"><div data-select="inp-res-dias-org" data-default="3"></div></td></tr>
                        <tr><td class="p-2 font-semibold">COLETA - RECICLÁVEIS</td><td class="p-1.5"><div data-select="inp-res-dias-rec" data-default="7"></div></td></tr>
                        <tr><td class="p-2 font-semibold">MODELO DO ABRIGO <span class="text-[10px] font-normal text-slate-500">(Anexo II do TR)</span></td><td class="p-1.5"><div data-select="inp-res-modelo" data-default="2"></div></td></tr>
                        <tr><td class="p-2 font-semibold">ALTURA ÚTIL</td><td class="p-2 text-center">1,20 m</td></tr>
                        <tr><td class="p-2 font-semibold">ALTURA DO COMPARTIMENTO - H (M) <span class="text-[10px] font-normal text-slate-500">(para o corte)</span></td><td class="p-1.5"><input type="number" id="inp-res-pd" step="0.05" min="0" class="input-yellow"></td></tr>
                    </tbody>
                </table>
                <details class="res-requisitos">
                    <summary>REQUISITOS CONSTRUTIVOS DO TR S1002</summary>
                    <ul id="res-requisitos"></ul>
                </details>
                </div>
            </div>

        </div>
    </section>
`);
