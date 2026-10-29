/* UP! Urban Planning — tela (HTML) da aba VAGAS: montada na página por nucleo/carregar.js (TELA).
   Para mudar o que aparece na aba, altere o HTML abaixo; o código está nos outros arquivos desta pasta. */
'use strict';

TELA('vagas', `
<section id="tab-vagas" class="tab-content hidden bg-white rounded-xl shadow-sm border border-slate-200">
        <div class="bg-[#1B2E24] text-white px-4 sm:px-5 py-3 flex items-center justify-between border-b border-emerald-800">
            <h2 class="font-bold text-sm sm:text-base tracking-wide flex items-center gap-2">
                <i class="fa-solid fa-square-parking text-[#2E7D32]"></i>VAGAS DE ESTACIONAMENTO
            </h2>
            <span class="text-[10px] sm:text-xs bg-white/10 text-slate-200 px-2 py-0.5 rounded font-mono">LOUOS - ANEXO VI</span>
        </div>

        <div class="p-4 sm:p-6 mt-4 space-y-3">
            <div class="no-print grid grid-cols-1 md:grid-cols-12 gap-3 bg-slate-50 p-3 sm:p-4 rounded-lg border border-slate-200">
                <label class="md:col-span-9"><span class="cu-rotulo">ATIVIDADE DO EMPREENDIMENTO</span>
                    <input type="search" id="vg-busca" data-nao-salvar autocomplete="off" placeholder="ex.: residencial, comércio, hotel, escola, restaurante" class="cu-input"></label>
                <div class="md:col-span-3 flex items-end">
                    <button type="button" id="vg-limpar" class="cu-btn" title="Limpar a busca"><i class="fa-solid fa-eraser"></i> limpar</button>
                </div>
            </div>
            <div class="flex flex-wrap justify-between gap-2 text-[11px] text-slate-600">
                <span id="vg-resumo" class="font-bold"></span>
            </div>
            <div class="overflow-x-auto">
                <table class="table-fixed-std" id="vg-tabela">
                    <thead><tr class="bg-[#1B2E24] text-white font-bold uppercase">
                        <th class="p-2 text-center vg-c-ativ">EMPREENDIMENTO / ATIVIDADE</th>
                        <th class="p-2 text-center vg-c-num">Nº DE VAGAS</th>
                        <th class="p-2 text-center vg-c-par">PARÂMETRO</th>
                        <th class="p-2 text-center vg-c-ex">CARGA E DESCARGA</th>
                        <th class="p-2 text-center vg-c-ex">EMBARQUE E DESEMBARQUE</th>
                    </tr></thead>
                    <tbody id="vg-lista" class="divide-y divide-slate-200"></tbody>
                </table>
            </div>
            <div id="vg-notas" class="text-[11px] text-slate-500 bg-slate-100 p-3 rounded-lg border border-slate-200 space-y-1"></div>

            <!-- tipos de vaga: prancha no layout de VAGAS.jpg (cada figura já traz o título e as cotas; sem o .png usa o .jpg) -->
            <div class="vg-figuras">
                <p class="resumo-title">TIPOS DE VAGA</p>
                <div class="vg-prancha">
                    <div class="vg-linha vg-l1">
                        <figure><img src="img/VG_COMUM.png" alt="VAGA COMUM: 2,40 x 4,80 m" onerror="this.onerror=null; this.src='img/VG_COMUM.jpg'"></figure>
                        <figure><img src="img/VG_IDOSO.png" alt="VAGA IDOSO: 2,40 x 4,80 m" onerror="this.onerror=null; this.src='img/VG_IDOSO.jpg'"></figure>
                        <div class="vg-pilha">
                            <figure><img src="img/VG_MOTO.png" alt="VAGA DE MOTO: 2,40 x 1,20 m" onerror="this.onerror=null; this.src='img/VG_MOTO.jpg'"></figure>
                            <figure><img src="img/VG_BICICLETA.png" alt="VAGA DE BICICLETA" onerror="this.onerror=null; this.src='img/VG_BICICLETA.jpg'"></figure>
                        </div>
                    </div>
                    <div class="vg-linha vg-l2">
                        <figure><img src="img/VG_PCD.png" alt="VAGA PcD: 2,40 x 4,80 m + faixa de 1,20 m" onerror="this.onerror=null; this.src='img/VG_PCD.jpg'"></figure>
                        <figure><img src="img/VG_VISITANTE.png" alt="VAGA VISITANTE: 2,40 x 4,80 m" onerror="this.onerror=null; this.src='img/VG_VISITANTE.jpg'"></figure>
                    </div>
                    <div class="vg-linha vg-l3">
                        <figure><img src="img/VG_CARGA_DESCARGA.png" alt="VAGA DE CARGA E DESCARGA: 3,10 x 8,00 m (paralela) ou 3,10 x 9,00 m (perpendicular)" onerror="this.onerror=null; this.src='img/VG_CARGA_DESCARGA.jpg'"></figure>
                    </div>
                </div>
            </div>
        </div>
    </section>
`);
