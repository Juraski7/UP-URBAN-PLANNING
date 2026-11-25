/* UP! Urban Planning — tela (HTML) da aba COMPARTIMENTOS: montada na página por nucleo/carregar.js (TELA).
   Para mudar o que aparece na aba, altere o HTML abaixo; o código está nos outros arquivos desta pasta. */
'use strict';

TELA('compartimentos', `
<section id="tab-comodos" class="tab-content hidden bg-white rounded-xl shadow-sm border border-slate-200">
        <div class="bg-[#1B2E24] text-white px-4 sm:px-5 py-3 flex items-center justify-between border-b border-emerald-800">
            <h2 class="font-bold text-sm sm:text-base tracking-wide flex items-center gap-2">
                <i class="fa-solid fa-door-open text-[#2E7D32]"></i>COMPARTIMENTOS
            </h2>
            <span class="text-[10px] sm:text-xs bg-white/10 text-slate-200 px-2 py-0.5 rounded font-mono">CÓDIGO DE OBRAS</span>
        </div>

        <div class="co-corpo">
            <div class="co-planta no-print">
                <iframe id="co-plantalab" src="${comVersao('abas/compartimentos/plantalab/index.html')}" title="Editor de planta (PlantaLab)"></iframe>
                <input type="hidden" id="inp-planta">
            </div>
            <div id="co-quadro" data-gaveta></div>
            <input type="hidden" id="inp-comodos">
            <input type="hidden" id="inp-abrigo-planta">
            <div id="info-permanencia" class="info-pop hidden" role="dialog" aria-label="Classificação dos compartimentos: Código de Obras, Art. 107 a 109"></div>
            <div id="info-geometria" class="info-pop hidden" role="dialog" aria-label="Dimensões do compartimento: Código de Obras, Art. 113 a 115"></div>
            <div id="info-aberturas" class="info-pop hidden" role="dialog" aria-label="Aberturas para iluminação e ventilação: Código de Obras, Art. 124"></div>
        </div>
    </section>
`);
