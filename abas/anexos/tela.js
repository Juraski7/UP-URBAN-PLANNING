/* UP! Urban Planning — tela (HTML) da aba ANEXOS 8.1 E 8.2: montada na página por nucleo/carregar.js (TELA).
   As tabelas são montadas por anexos.js a partir da planilha da cidade; cartões como os da aba Imóvel. */
'use strict';

TELA('anexos', `
<section id="tab-anexos" class="tab-content hidden bg-white rounded-xl shadow-sm border border-slate-200">
        <div class="bg-[#1B2E24] text-white px-4 sm:px-5 py-3 flex items-center justify-between border-b border-emerald-800">
            <h2 class="font-bold text-sm sm:text-base tracking-wide flex items-center gap-2">
                <i class="fa-solid fa-table-list text-[#2E7D32]"></i>ANEXOS 8.1 E 8.2 DO PDDUA
            </h2>
            <span class="text-[10px] sm:text-xs bg-white/10 text-slate-200 px-2 py-0.5 rounded font-mono">LC 341/2018</span>
        </div>

        <div class="p-4 sm:p-6 mt-4 space-y-3 cartoes">
            <nav class="anx-menu no-print" aria-label="Anexos">
                <button type="button" data-anx-ir="anx-81">8.1 · Categorias de uso por zona</button>
                <button type="button" data-anx-ir="anx-82-indices">8.2 · Índices urbanísticos</button>
                <button type="button" data-anx-ir="anx-82-lotes">8.2 · Lotes mínimos</button>
                <button type="button" data-anx-ir="anx-82-recuos">8.2 · Recuos mínimos</button>
                <span class="anx-zona" id="txt-anx-zona"></span>
            </nav>

            <article class="cartao" id="anx-81">
                <div class="cartao-cab"><h3>Anexo 8.1 · Categorias de uso permitidas por zona</h3><span class="cartao-fonte">PDDUA · Anexo 8.1</span></div>
                <div class="anx-rolagem" id="anx-tab-81"></div>
                <div class="cartao-nota anx-notas" id="anx-notas-81"></div>
            </article>

            <article class="cartao" id="anx-82-indices">
                <div class="cartao-cab"><h3>Anexo 8.2 · Índices urbanísticos</h3><span class="cartao-fonte">PDDUA · Anexo 8.2</span></div>
                <div class="anx-rolagem" id="anx-tab-82-indices"></div>
            </article>

            <article class="cartao" id="anx-82-lotes">
                <div class="cartao-cab"><h3>Anexo 8.2 · Lotes mínimos</h3><span class="cartao-fonte">PDDUA · Anexo 8.2</span></div>
                <div class="anx-rolagem" id="anx-tab-82-lotes"></div>
            </article>

            <article class="cartao" id="anx-82-recuos">
                <div class="cartao-cab"><h3>Anexo 8.2 · Recuos mínimos</h3><span class="cartao-fonte">PDDUA · Anexo 8.2</span></div>
                <div class="anx-rolagem" id="anx-tab-82-recuos"></div>
                <div class="cartao-nota anx-notas" id="anx-notas-82"></div>
            </article>
        </div>
    </section>
`);
