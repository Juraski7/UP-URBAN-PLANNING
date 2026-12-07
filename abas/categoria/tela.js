/* UP! Urban Planning — tela (HTML) da aba CATEGORIA DE USO: montada na página por nucleo/carregar.js (TELA).
   Para mudar o que aparece na aba, altere o HTML abaixo; o código está nos outros arquivos desta pasta. */
'use strict';

TELA('categoria', `
<section id="tab-categoria" class="tab-content hidden bg-white rounded-xl shadow-sm border border-slate-200">
        <div class="bg-[#1B2E24] text-white px-4 sm:px-5 py-3 flex items-center justify-between border-b border-emerald-800">
            <h2 class="font-bold text-sm sm:text-base tracking-wide flex items-center gap-2">
                <i class="fa-solid fa-list-check text-[#2E7D32]"></i>IDENTIFICAÇÃO DA CATEGORIA DE USO
            </h2>
            <span class="text-[10px] sm:text-xs bg-white/10 text-slate-200 px-2 py-0.5 rounded font-mono">LOUOS - LC 205/2012</span>
        </div>

        <div class="p-4 sm:p-6 mt-4 space-y-3">
            <div class="no-print grid grid-cols-1 md:grid-cols-12 gap-3 bg-slate-50 p-3 sm:p-4 rounded-lg border border-slate-200">
                <label class="md:col-span-5"><span class="cu-rotulo">ATIVIDADE DO EMPREENDIMENTO</span>
                    <input type="search" id="cu-busca" data-nao-salvar autocomplete="off" placeholder="ex.: farmácia, supermercado, escritório, motel, residencial" class="cu-input"></label>
                <label class="md:col-span-2"><span class="cu-rotulo">ÁREA CONSTRUÍDA (m²)</span>
                    <input type="number" id="cu-area" data-nao-salvar min="0" step="any" placeholder="porte em m²" class="cu-input"></label>
                <label class="md:col-span-2"><span class="cu-rotulo">UNIDADES (UH)</span>
                    <input type="number" id="cu-uhs" data-nao-salvar min="0" step="1" placeholder="nº de unidades" title="Sincronizado com Imóvel, Perfil Populacional, Perfil Empreendimento e Projeto" class="cu-input"></label>
                <div class="md:col-span-3 flex items-end gap-2">
                    <button type="button" id="cu-dados-projeto" class="cu-btn cu-btn-verde" title="Preenche área construída e UHs com os dados da aba Projeto"><i class="fa-solid fa-file-import"></i> dados do projeto</button>
                    <button type="button" id="cu-limpar" class="cu-btn" title="Limpar a busca e os filtros"><i class="fa-solid fa-eraser"></i> limpar</button>
                </div>
                <div class="md:col-span-12 flex flex-wrap items-center gap-2">
                        <button type="button" class="cu-chip ativo" data-cu-grupo="">TODAS</button>
                        <button type="button" class="cu-chip" data-cu-grupo="R">R - RESIDENCIAL</button>
                        <button type="button" class="cu-chip" data-cu-grupo="V">V - COMÉRCIO VAREJISTA</button>
                        <button type="button" class="cu-chip" data-cu-grupo="A">A - COMÉRCIO ATACADISTA</button>
                        <button type="button" class="cu-chip" data-cu-grupo="S">S - SERVIÇOS</button>
                        <button type="button" class="cu-chip" data-cu-grupo="I">I - INDUSTRIAL</button>
                        <button type="button" class="cu-chip" data-cu-grupo="E">E - ESPECIAL</button>
                    <label class="ml-auto flex items-center gap-2 text-[11px] font-bold text-slate-700 cursor-pointer">
                        <input type="checkbox" id="cu-so-zona" data-nao-salvar class="w-4 h-4 accent-[#2E7D32]"> SOMENTE PERMITIDAS NA ZONA DO IMÓVEL
                    </label>
                </div>
            </div>

            <div class="flex flex-wrap justify-between gap-2 text-[11px] text-slate-600">
                <span id="cu-resumo" class="font-bold"></span>
                <span id="cu-contexto"></span>
            </div>

            <div class="overflow-x-auto">
                <table class="table-fixed-std" id="cu-tabela">
                    <thead><tr class="bg-[#1B2E24] text-white font-bold uppercase">
                        <th class="p-2 text-center cu-c-cat">CATEGORIA</th>
                        <th class="p-2 text-center cu-c-desc">ATIVIDADES</th>
                        <th class="p-2 text-center cu-c-porte">PORTE</th>
                        <th class="p-2 text-center cu-c-zona">NA ZONA</th>
                        <th class="p-2 text-center cu-c-via">VIA MÍNIMA</th>
                        <th class="p-2 text-center cu-c-acao no-print"></th>
                    </tr></thead>
                    <tbody id="cu-lista" class="divide-y divide-slate-200"></tbody>
                </table>
            </div>
            <div id="cu-notas" class="hidden text-[11px] text-slate-500 bg-slate-100 p-3 rounded-lg border border-slate-200 space-y-1"></div>
        </div>
    </section>
`);
