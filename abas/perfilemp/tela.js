/* UP! Urban Planning — tela (HTML) da aba PERFIL EMPREENDIMENTO: montada por nucleo/carregar.js (TELA). Código em perfilemp.js;
   cartões e indicadores com o estilo das abas Imóvel e Perfil Populacional. */
'use strict';

TELA('perfilemp', `
<section id="tab-perfilemp" class="tab-content hidden bg-white rounded-xl shadow-sm border border-slate-200">
        <div class="bg-[#1B2E24] text-white px-4 sm:px-5 py-3 flex items-center justify-between border-b border-emerald-800">
            <h2 class="font-bold text-sm sm:text-base tracking-wide flex items-center gap-2">
                <i class="fa-solid fa-house-user text-[#2E7D32]"></i>PERFIL DO EMPREENDIMENTO
            </h2>
            <span class="text-[10px] sm:text-xs bg-white/10 text-slate-200 px-2 py-0.5 rounded font-mono">ÁREA DO PERFIL POPULACIONAL</span>
        </div>
        <div class="p-4 sm:p-6 mt-4 space-y-3 cartoes">
            <p class="oodc-requisito" id="txt-pe-situacao"></p>
            <div class="pop-blocos" id="pe-kpis"></div>
            <article class="cartao">
                <div class="cartao-cab"><h3>População do empreendimento por idade</h3><span class="cartao-fonte">distribuição projetada da área</span></div>
                <div class="pop-rolagem"><table class="pop-tabela" id="tb-pe-idades"></table></div>
            </article>
            <article class="cartao">
                <div class="cartao-cab"><h3>Impacto na área de estudo</h3><span class="cartao-fonte">projeção pela TMGCA da cidade</span></div>
                <div class="pop-rolagem"><table class="pop-tabela" id="tb-pe-impacto"></table></div>
                <p class="cartao-nota">UHs da aba Projeto (ou as informadas no Perfil Populacional) × habitantes por UH; faixas etárias pela distribuição projetada da área. Os parâmetros (raio, ano e TMGCA) ficam no Perfil Populacional.</p>
            </article>
        </div>
    </section>
`);
