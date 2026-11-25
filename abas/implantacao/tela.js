/* UP! Urban Planning — tela (HTML) da aba IMPLANTAÇÃO: montada na página por nucleo/carregar.js (TELA).
   Para mudar o que aparece na aba, altere o HTML abaixo; o código está nos outros arquivos desta pasta. */
'use strict';

TELA('implantacao', `
<section id="tab-implantacao" class="tab-content hidden bg-white rounded-xl shadow-sm border border-slate-200">
        <div class="bg-[#1B2E24] text-white px-4 sm:px-5 py-3 flex items-center justify-between border-b border-emerald-800">
            <h2 class="font-bold text-sm sm:text-base tracking-wide flex items-center gap-2">
                <i class="fa-solid fa-object-group text-[#2E7D32]"></i>ESTUDO DE MASSAS
            </h2>
            <span class="text-[10px] sm:text-xs bg-white/10 text-slate-200 px-2 py-0.5 rounded font-mono">PROPOSTA AUTOMÁTICA</span>
        </div>

        <div class="p-4 sm:p-6 mt-4 space-y-3">
            <div class="no-print im-barra">
                <button type="button" id="im-gerar" class="cu-btn cu-btn-verde" title="Monta o estudo de massas automaticamente: blocos, vias, vagas e lazer"><i class="fa-solid fa-wand-magic-sparkles"></i> GERAR PROPOSTA</button>
                <button type="button" id="im-girar" class="cu-btn" title="Gira o bloco selecionado em 90° (tecla R)"><i class="fa-solid fa-rotate-right"></i> GIRAR 90°</button>
                <button type="button" id="im-lazer-auto" class="cu-btn hidden" title="O lazer volta a ser posicionado automaticamente"><i class="fa-solid fa-tree"></i> LAZER AUTOMÁTICO</button>
                <button type="button" id="im-btn-param" class="cu-btn" aria-expanded="false" aria-controls="im-param"><i class="fa-solid fa-gear"></i> PARÂMETROS</button>
                <button type="button" id="im-baixar" class="cu-btn" title="Baixar o desenho (SVG)"><i class="fa-solid fa-file-code"></i> BAIXAR SVG</button>
                <span class="im-dica">Roda do mouse: zoom; arraste o fundo para deslocar. Arraste um bloco ou o lazer (encaixam nos vizinhos; Alt solta o ímã); o círculo gira (R: 90°; setas: 0,50 m). Selecionado, clique numa cota para digitar a distância; no lazer, arraste os cantos ou clique na medida.</span>
            </div>
            <div id="im-param" class="no-print hidden bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-2">
                <p class="text-[10.5px] text-slate-500">Em cinza, o valor padrão (leis/campo_grande/regras.js, bloco IMPLANTACAO). Digite para alterar neste projeto; apague para voltar ao padrão.</p>
                <div id="im-param-campos" class="im-param"></div>
            </div>
            <div id="im-avisos" class="space-y-1"></div>
            <p id="im-info" class="im-info"></p>
            <div id="im-desenho" class="im-desenho" tabindex="0" aria-label="Desenho do estudo de massas: clique num bloco para selecionar e arraste para mover"></div>

            <div class="im-quadros">
                <div>
                    <table class="table-fixed-std">
                        <thead><tr class="bg-[#1B2E24] text-white font-bold uppercase">
                            <th class="p-2 text-left w-[30%]">BLOCOS</th><th class="p-2 text-center">QTDE</th><th class="p-2 text-center">PAV.</th>
                            <th class="p-2 text-center">L (m)</th><th class="p-2 text-center">P (m)</th><th class="p-2 text-center">ÁREA</th></tr></thead>
                        <tbody id="im-blocos" class="divide-y divide-slate-200"></tbody>
                    </table>
                    <p id="im-conta" class="text-[10.5px] text-slate-600 mt-1"></p>
                </div>
                <div>
                    <table class="table-fixed-std">
                        <thead><tr class="bg-[#1B2E24] text-white font-bold uppercase">
                            <th class="p-2 text-left w-[34%]">VERIFICAÇÃO DO ESTUDO</th><th class="p-2 text-center">EXIGIDO</th>
                            <th class="p-2 text-center">ESTUDO</th><th class="p-2 text-center w-[24%]">SITUAÇÃO</th></tr></thead>
                        <tbody class="divide-y divide-slate-200">
                            <tr><td class="p-2 font-bold">BLOCOS NA ÁREA EDIFICÁVEL</td><td class="p-2 text-center" id="im-ex-blocos">-</td>
                                <td class="p-2 text-center font-bold" id="im-es-blocos">-</td><td class="p-2 text-center"><span id="im-st-blocos" class="status-badge-fixed"></span></td></tr>
                            <tr><td class="p-2 font-bold">AFASTAMENTO ENTRE BLOCOS</td><td class="p-2 text-center" id="im-ex-afast">-</td>
                                <td class="p-2 text-center font-bold" id="im-es-afast">-</td><td class="p-2 text-center"><span id="im-st-afast" class="status-badge-fixed"></span></td></tr>
                            <tr><td class="p-2 font-bold">VAGAS <span class="text-[10px] font-normal text-slate-500">(moradores + visitantes)</span></td><td class="p-2 text-center" id="im-ex-vagas">-</td>
                                <td class="p-2 text-center font-bold" id="im-es-vagas">-</td><td class="p-2 text-center"><span id="im-st-vagas" class="status-badge-fixed"></span></td></tr>
                            <tr><td class="p-2 font-bold">ÁREA DE LAZER</td><td class="p-2 text-center" id="im-ex-lazer">-</td>
                                <td class="p-2 text-center font-bold" id="im-es-lazer">-</td><td class="p-2 text-center"><span id="im-st-lazer" class="status-badge-fixed"></span></td></tr>
                            <tr><td class="p-2 font-bold">FAIXA DE ACÚMULO</td><td class="p-2 text-center" id="im-ex-acumulo">-</td>
                                <td class="p-2 text-center font-bold" id="im-es-acumulo">-</td><td class="p-2 text-center"><span id="im-st-acumulo" class="status-badge-fixed"></span></td></tr>
                            <tr><td class="p-2 font-bold">TAXA DE OCUPAÇÃO <span class="text-[10px] font-normal text-slate-500">(blocos)</span></td><td class="p-2 text-center" id="im-ex-to">-</td>
                                <td class="p-2 text-center font-bold" id="im-es-to">-</td><td class="p-2 text-center"><span id="im-st-to" class="status-badge-fixed"></span></td></tr>
                            <tr><td class="p-2 font-bold">ÁREA LIVRE RESTANTE <span class="text-[10px] font-normal text-slate-500">(sem blocos, vias, vagas e lazer)</span></td><td class="p-2 text-center text-slate-400">-</td>
                                <td class="p-2 text-center font-bold" id="im-es-livre">-</td><td class="p-2 text-center text-slate-400">-</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
            <p class="text-[10.5px] text-slate-500">Estudo de massa preliminar: blocos retangulares, vagas a 90° e uma via de acesso com corredores. Os parâmetros marcados "a confirmar" em regras.js ainda precisam da referência na lei.</p>
            <input type="hidden" id="inp-implantacao">
        </div>
    </section>
`);
