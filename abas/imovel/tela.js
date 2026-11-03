/* UP! Urban Planning — tela (HTML) da aba IMÓVEL: montada na página por nucleo/carregar.js (TELA).
   Para mudar o que aparece na aba, altere o HTML abaixo; o código está nos outros arquivos desta pasta. */
'use strict';

TELA('imovel', `
<section id="tab-basico" class="tab-content bg-white rounded-xl shadow-sm border border-slate-200">
        <div class="bg-[#1B2E24] text-white px-4 sm:px-5 py-3 flex items-center justify-between border-b border-emerald-800">
            <h2 class="font-bold text-sm sm:text-base tracking-wide flex items-center gap-2">
                <i class="fa-solid fa-map-location-dot text-[#2E7D32]"></i>CARACTERÍSTICAS BÁSICAS DO IMÓVEL
            </h2>
            <span class="text-[10px] sm:text-xs bg-white/10 text-slate-200 px-2 py-0.5 rounded font-mono">ENQUADRAMENTO LEGAL</span>
        </div>

        <div class="p-4 sm:p-6 mt-4 space-y-3">
            <div class="print-page-1 space-y-3">

                <div class="overflow-x-auto">
                    <table class="table-fixed-std">
                        <colgroup><col class="w-[42%]"><col class="w-[58%]"></colgroup>
                        <thead>
                            <tr class="bg-[#2E7D32] text-white font-bold uppercase">
                                <th class="p-1.5 text-left">CARACTERÍSTICAS BÁSICAS DO IMÓVEL</th>
                                <th class="p-1.5 text-center">DADOS DE ENTRADA DO PROJETO</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-200 bg-slate-50/50">
                            <tr><td class="p-1.5 font-bold bg-white">PROJETO</td><td class="p-1"><input type="text" id="inp-projeto" class="input-yellow uppercase"></td></tr>
                            <tr><td class="p-1.5 font-bold bg-white">PROPRIETÁRIO</td><td class="p-1"><input type="text" id="inp-proprietario" class="input-yellow uppercase"></td></tr>
                            <tr><td class="p-1.5 font-bold bg-white">INSCRIÇÃO IMOBILIÁRIA</td><td class="p-1"><input type="text" inputmode="numeric" id="inp-inscricao" data-fmt="inscricao" maxlength="15" placeholder="00.00.000.000-0" class="input-yellow"></td></tr>
                            <tr><td class="p-1.5 font-bold bg-white">MATRÍCULA / CRI</td><td class="p-1"><div class="campo-duplo">
                                <input type="text" inputmode="numeric" id="inp-matricula" data-fmt="milhar" placeholder="000.000" aria-label="Número da matrícula" class="input-yellow">
                                <div data-select="inp-matricula-cri"></div></div></td></tr>
                            <tr><td class="p-1.5 font-bold bg-white">ENDEREÇO</td><td class="p-1"><input type="text" id="inp-endereco" class="input-yellow uppercase"></td></tr>
                            <tr><td class="p-1.5 font-bold bg-white">QUADRA E LOTE</td><td class="p-1"><div class="campo-duplo">
                                <label class="campo-prefixo"><span>QUADRA</span><input type="text" id="inp-quadra" class="input-yellow uppercase"></label>
                                <label class="campo-prefixo"><span>LOTE</span><input type="text" id="inp-lote" class="input-yellow uppercase"></label></div></td></tr>
                            <tr><td class="p-1.5 font-bold bg-white">BAIRRO</td><td class="p-1"><input type="text" id="inp-bairro" placeholder="DIGITE PARA BUSCAR O BAIRRO" autocomplete="off" spellcheck="false" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="lista-bairro" class="input-yellow uppercase"><ul id="lista-bairro" role="listbox" class="ac-list no-print hidden"></ul></td></tr>
                            <tr><td class="p-1.5 font-bold bg-white">REGIÃO URBANA</td><td class="p-1"><input type="text" id="txt-regiao-urbana" readonly tabindex="-1" data-nao-salvar placeholder="PREENCHIDA PELO BAIRRO" class="input-yellow uppercase" title="Preenchida pelo bairro (planilha TABELAS.xlsx, aba BAIRROS)"></td></tr>
                            <tr><td class="p-1.5 font-bold bg-white">ÁREA DO LOTE</td><td class="p-1"><input type="text" inputmode="decimal" id="inp-area-lote" data-mask="area" class="input-yellow font-bold"></td></tr>
                            <tr><td class="p-1.5 font-bold bg-white">LARGURA DO VIÁRIO (MURO A MURO)</td><td class="p-1"><input type="text" inputmode="decimal" id="inp-faixa-dominio" data-mask="metro" class="input-yellow font-bold"></td></tr>
                            <tr><td class="p-1.5 font-bold bg-white">VALOR DO IMÓVEL (IPTU)</td><td class="p-1"><input type="text" inputmode="decimal" id="inp-iptu" data-mask="iptu" class="input-yellow font-bold"></td></tr>
                            <tr><td class="p-1.5 font-bold bg-white">VALOR DO IMÓVEL (VENDA)</td><td class="p-1"><input type="text" inputmode="decimal" id="inp-venda" data-mask="moeda" class="input-yellow font-bold"></td></tr>
                            <tr><td class="p-1.5 font-bold bg-white">CONDIÇÕES DO NEGÓCIO</td><td class="p-1"><input type="text" id="inp-condicoes-negocio" class="input-yellow uppercase font-bold"></td></tr>
                            <tr><td class="p-1.5 font-bold bg-white">CATEGORIA DE USO</td><td class="p-1"><input type="text" id="inp-categoria-uso" placeholder="DIGITE PARA BUSCAR (EX.: R3, RESIDENCIAL)" autocomplete="off" spellcheck="false" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="lista-categoria" class="input-yellow uppercase"><ul id="lista-categoria" role="listbox" class="ac-list no-print hidden"></ul></td></tr>
                            <tr><td class="p-1.5 font-bold bg-white">FACHADA ATIVA?</td><td class="p-1"><div data-select="inp-fachada-ativa"></div></td></tr>
                        </tbody>
                    </table>
                </div>

                <!-- VISUALIZADOR: o mesmo bloco vai para a aba Visualizador quando ela é aberta (levarMapaPara, imovel.js) -->
                <div id="lugar-mapa-imovel">
                <div id="bloco-mapa" class="border border-emerald-800 rounded-xl overflow-hidden shadow-sm flex flex-col map-block">
                    <div class="bg-[#1B2E24] text-white px-4 sm:px-5 py-3 flex items-center justify-between border-b border-emerald-800">
                        <h2 class="font-bold text-sm sm:text-base tracking-wide flex items-center gap-2">
                            <i class="fa-solid fa-layer-group text-[#2E7D32]"></i>VISUALIZADOR
                        </h2>
                        <div class="no-print flex items-center gap-2">
                        <button type="button" id="btn-previa-mapa" aria-pressed="false" title="Mostra o mapa no mesmo tamanho e enquadramento que vai para a impressão"
                                class="bg-white/10 hover:bg-white/20 text-white text-[10px] sm:text-xs font-bold px-3 py-1.5 rounded transition shadow-sm border border-white/20 flex items-center gap-1.5">
                            <i class="fa-solid fa-print"></i><span>Layout de impressão</span>
                        </button>
                        <label for="map-file-upload" class="no-print bg-[#2E7D32] hover:bg-[#236327] cursor-pointer text-white text-[10px] sm:text-xs font-bold px-3 py-1.5 rounded transition shadow-sm border border-emerald-500/30 flex items-center gap-1.5">
                            <i class="fa-solid fa-upload"></i> Carregar KML / KMZ / ZIP (SHP)
                        </label>
                        </div>
                        <input type="file" id="map-file-upload" accept=".kml,.kmz,.zip" class="hidden">
                    </div>
                    <div id="map-container" class="w-full relative bg-slate-100 z-10"></div>
                    <div id="map-caption" class="print-only"></div>
                    <div id="map-legenda" class="print-only"></div>
                    <!-- TERRENOS do mapa e LOTE EM ANÁLISE (terrenos.js) -->
                    <div id="terrenos-bloco" class="no-print border-t border-emerald-800 bg-white">
                        <div class="terrenos-titulo">
                            <span><i class="fa-solid fa-vector-square"></i> TERRENOS <span id="terrenos-qtd"></span></span>
                            <span class="terrenos-dica"><i class="fa-solid fa-eye"></i> ver no mapa • <i class="fa-solid fa-star"></i> entra no LOTE EM ANÁLISE (vários = união; a área vai para ÁREA DO LOTE) • no mapa: Ctrl+clique soma</span>
                            <span class="flex gap-1">
                                <button type="button" data-acao="todos" class="cu-chip" title="Mostrar todos os terrenos no mapa"><i class="fa-solid fa-eye"></i> Mostrar todos</button>
                                <button type="button" data-acao="so-analise" class="cu-chip" title="Ocultar os terrenos fora da análise"><i class="fa-solid fa-star"></i> Só a análise</button>
                            </span>
                        </div>
                        <div class="overflow-x-auto">
                            <table class="table-fixed-std terrenos-tabela">
                                <colgroup><col style="width: 56px"><col style="width: 64px"><col><col style="width: 110px"><col style="width: 140px"><col style="width: 120px"><col style="width: 130px"></colgroup>
                                <thead>
                                    <tr class="bg-[#2E7D32] text-white font-bold uppercase">
                                        <th class="p-1.5 text-center" title="Visível no mapa">VER</th>
                                        <th class="p-1.5 text-center" title="No lote em análise">LOTE</th>
                                        <th class="p-1.5 text-center">TERRENO</th>
                                        <th class="p-1.5 text-center">ORIGEM</th>
                                        <th class="p-1.5 text-center">ÁREA</th>
                                        <th class="p-1.5 text-center">PERÍMETRO</th>
                                        <th class="p-1.5 text-center">AÇÕES</th>
                                    </tr>
                                </thead>
                                <tbody id="lista-terrenos" class="divide-y divide-slate-200"></tbody>
                                <tfoot id="lista-terrenos-total"></tfoot>
                            </table>
                        </div>
                    </div>
                </div>
                </div>
            </div>

            <div class="print-page-2 space-y-3">
                <div class="overflow-x-auto">
                    <table class="table-fixed-std">
                        <colgroup><col class="w-[42%]"><col class="w-[58%]"></colgroup>
                        <thead><tr class="bg-[#2E7D32] text-white font-bold uppercase"><th colspan="2" class="p-2 text-left">ZONEAMENTO AMBIENTAL</th></tr></thead>
                        <tbody class="divide-y divide-slate-200">
                            <tr class="bg-slate-50"><td class="p-2.5 font-bold">ZONA AMBIENTAL (ZA)</td><td class="p-2.5 font-bold text-center text-[#1B2E24]" id="txt-za">-</td></tr>
                            <tr><td class="p-2.5 font-bold">TAXA DE PERMEABILIDADE MÍNIMA (%)</td><td class="p-2.5 font-bold text-center text-[#2E7D32]" id="txt-taxa-perm-min">-</td></tr>
                            <tr><td class="p-2.5 font-bold">TAXA DE RELEVÂNCIA AMBIENTAL (TRA)</td><td class="p-2.5 font-bold text-center text-[#1B2E24]" id="txt-tra-min">-</td></tr>
                            <tr><td class="p-2.5 font-bold">FATOR ALFA (α)</td><td class="p-2.5 font-bold text-center text-[#1B2E24]" id="txt-fator-alfa">-</td></tr>
                            <tr><td class="p-2.5 font-bold">FATOR BETA (β)</td><td class="p-2.5 font-bold text-center text-[#1B2E24]" id="txt-fator-beta">-</td></tr>
                            <tr class="bg-slate-50"><td colspan="2" class="p-2.5 text-center font-bold text-[#1B2E24]">TRA = V<sup>α</sup> × D<sup>β</sup> &nbsp;|&nbsp; V: INDICADOR DE VEGETAÇÃO E D: INDICADOR DE DRENAGEM</td></tr>
                        </tbody>
                    </table>
                </div>

                <div class="overflow-x-auto">
                    <table class="table-fixed-std">
                        <colgroup><col class="w-[42%]"><col class="w-[58%]"></colgroup>
                        <thead><tr class="bg-[#2E7D32] text-white font-bold uppercase"><th colspan="2" class="p-2 text-left">ZONEAMENTO URBANO</th></tr></thead>
                        <tbody class="divide-y divide-slate-200">
                            <tr class="bg-slate-100 font-bold"><td colspan="2" class="p-1.5 text-[#1B2E24]">ENQUADRAMENTO</td></tr>
                            <tr><td class="p-2 zu-item font-semibold">MACROZONA URBANA (MZ)</td><td class="p-2 text-center font-bold text-[#1B2E24]" id="txt-macrozona">-</td></tr>
                            <tr><td class="p-2 zu-item font-semibold">ZONA URBANA (Z)</td><td class="p-2 text-center font-bold text-[#1B2E24]" id="txt-zona-urbana">-</td></tr>
                        </tbody>
                    </table>
                    <table class="table-fixed-std zu-grupo">
                        <colgroup><col class="w-[42%]"><col class="w-[58%]"></colgroup>
                        <tbody class="divide-y divide-slate-200">
                            <tr class="bg-slate-100 font-bold"><td colspan="2" class="p-1.5 text-[#1B2E24]">CATEGORIAS DE USO</td></tr>
                            <tr><td class="p-2 zu-item font-semibold">RESIDENCIAL</td><td class="p-2 text-center" id="txt-uso-residencial">-</td></tr>
                            <tr><td class="p-2 zu-item font-semibold">COMÉRCIO VAREJISTA</td><td class="p-2 text-center" id="txt-uso-varejista">-</td></tr>
                            <tr><td class="p-2 zu-item font-semibold">COMÉRCIO ATACADISTA</td><td class="p-2 text-center" id="txt-uso-atacadista">-</td></tr>
                            <tr><td class="p-2 zu-item font-semibold">SERVIÇOS</td><td class="p-2 text-center" id="txt-uso-servicos">-</td></tr>
                            <tr><td class="p-2 zu-item font-semibold">INDUSTRIAL</td><td class="p-2 text-center" id="txt-uso-industrial">-</td></tr>
                            <tr><td class="p-2 zu-item font-semibold">LOTEAMENTO</td><td class="p-2 text-center" id="txt-uso-loteamento">-</td></tr>
                            <tr><td class="p-2 zu-item font-semibold">ESPECIAL</td><td class="p-2 text-center" id="txt-uso-especial">-</td></tr>
                            <tr id="row-uso-legenda" class="hidden"><td colspan="2" class="p-1.5 text-center text-[10px] font-semibold text-red-700"><span class="uso-fail">RISCADA</span>: NÃO PERMITIDA NA ZONA OU NÃO COMPORTADA PELA LARGURA DO VIÁRIO</td></tr>
                        </tbody>
                    </table>
                    <table class="table-fixed-std zu-grupo">
                        <colgroup><col class="w-[42%]"><col class="w-[58%]"></colgroup>
                        <tbody class="divide-y divide-slate-200">
                            <tr id="row-comp-locacional" class="bg-slate-100 font-bold"><td colspan="2" class="p-1.5 text-[#1B2E24]">COMPATIBILIDADE LOCACIONAL</td></tr>
                            <tr><td class="p-2 zu-item font-semibold">CATEGORIA DO EMPREENDIMENTO</td><td class="p-0"><div class="grid grid-cols-2 h-full"><div class="p-2 text-center font-bold text-[#1B2E24] border-r border-slate-300 flex items-center justify-center" id="txt-cl-categoria">-</div><div class="p-2 text-center flex items-center justify-center"><span id="st-cl-zona" class="status-badge-fixed"></span></div></div></td></tr>
                            <tr><td class="p-2 zu-item font-semibold">VIA MÍNIMA EXIGIDA</td><td class="p-0"><div class="grid grid-cols-2 h-full"><div class="p-2 text-center font-bold text-[#1B2E24] border-r border-slate-300 flex items-center justify-center" id="txt-cl-via">-</div><div class="p-2 text-center flex items-center justify-center"><span id="st-cl-via" class="status-badge-fixed"></span></div></div></td></tr>
                            <tr><td class="p-2 zu-item font-semibold">INFRAESTRUTURA EXIGIDA</td><td class="p-2 text-center" id="txt-cl-infra">-</td></tr>
                        </tbody>
                    </table>
                    <table class="table-fixed-std zu-grupo">
                        <colgroup><col class="w-[42%]"><col class="w-[58%]"></colgroup>
                        <tbody class="divide-y divide-slate-200">
                            <tr class="bg-slate-100 font-bold"><td colspan="2" class="p-1.5 text-[#1B2E24]">ÍNDICES E INSTRUMENTOS URBANÍSTICOS</td></tr>
                            <tr><td class="p-2 zu-item font-semibold">LIMITE UHs</td><td class="p-2 text-center font-bold text-emerald-800 bg-emerald-50" id="txt-limite-unidades-max">ATÉ 250 UHs</td></tr>
                            <tr><td class="p-2 zu-item font-semibold">TAXA DE OCUPAÇÃO (TO)</td><td class="p-2 text-center font-bold whitespace-pre-line" id="txt-to-limite-pct">-</td></tr>
                            <tr><td class="p-2 zu-item font-semibold">COEFICIENTE DE APROVEITAMENTO MÍNIMO (CAMin)</td><td class="p-2 text-center" id="txt-camin">-</td></tr>
                            <tr><td class="p-2 zu-item font-semibold">COEFICIENTE DE APROVEITAMENTO BÁSICO (CABas)</td><td class="p-2 text-center font-bold text-emerald-700" id="txt-cabas">-</td></tr>
                            <tr><td class="p-2 zu-item font-semibold">COEFICIENTE DE APROVEITAMENTO MÁXIMO (CAMax)</td><td class="p-2 text-center font-bold text-amber-700" id="txt-camax">-</td></tr>
                            <tr><td class="p-2 zu-item font-semibold">OUTORGA ONEROSA / TRANSFERÊNCIA DO DIREITO DE CONSTRUIR</td><td class="p-2 text-center font-bold" id="txt-oodc-coef">-</td></tr>
                            <tr><td class="p-2 zu-item font-semibold">ÍNDICE DE ELEVAÇÃO (SEM / COM OODC)</td><td class="p-2 text-center" id="txt-ie-limites">-</td></tr>
                        </tbody>
                    </table>
                    <table class="table-fixed-std zu-grupo">
                        <colgroup><col class="w-[42%]"><col class="w-[58%]"></colgroup>
                        <tbody class="divide-y divide-slate-200">
                            <tr class="bg-slate-100 font-bold"><td colspan="2" class="p-1.5 text-[#1B2E24]">LOTES MÍNIMOS</td></tr>
                            <tr><td class="p-2 zu-item font-semibold">ÁREA MÍNIMA DO LOTE</td><td class="p-2 text-center font-bold" id="txt-lote-area">-</td></tr>
                            <tr><td class="p-2 zu-item font-semibold">TESTADA MÍNIMA DE ESQUINA</td><td class="p-2 text-center" id="txt-lote-testada-esquina">-</td></tr>
                            <tr><td class="p-2 zu-item font-semibold">TESTADA MÍNIMA DE MEIO DE QUADRA</td><td class="p-2 text-center" id="txt-lote-testada-meio">-</td></tr>
                        </tbody>
                    </table>
                    <table class="table-fixed-std zu-grupo">
                        <colgroup><col class="w-[42%]"><col class="w-[58%]"></colgroup>
                        <tbody class="divide-y divide-slate-200">
                            <tr class="bg-slate-100 font-bold"><td colspan="2" class="p-1.5 text-[#1B2E24]">RECUOS MÍNIMOS</td></tr>
                            <tr><td class="p-2 zu-item font-semibold">RECUO FRENTE</td><td class="p-2 text-center whitespace-pre-line" id="txt-recuo-frente">-</td></tr>
                            <tr><td class="p-2 zu-item font-semibold">RECUOS LATERAIS E FUNDOS</td><td class="p-2 text-center whitespace-pre-line" id="txt-recuo-lateral">-</td></tr>
                            <tr><td class="p-2 zu-item font-semibold">RECUOS LATERAIS E FUNDOS (OODC/TDC)</td><td class="p-2 text-center whitespace-pre-line" id="txt-recuo-oodc">-</td></tr>
                        </tbody>
                    </table>
                </div>

                <div id="box-observacoes" class="hidden text-[11px] text-slate-500 bg-slate-100 p-3 rounded-lg border border-slate-200 space-y-2 [&>div:empty]:hidden print-obs">
                    <div id="obs-categorias" class="space-y-1"></div>
                    <div id="obs-comp-locacional" class="space-y-1"></div>
                    <div id="obs-indices" class="space-y-1"></div>
                    <div id="obs-recuos" class="space-y-1"></div>
                </div>

                <!-- INSERÇÃO DO IMÓVEL: lote em análise x camadas do PDDUA + LOUOS (camadas.js) -->
                <div class="overflow-x-auto">
                    <table class="table-fixed-std">
                        <colgroup><col class="w-[42%]"><col class="w-[58%]"></colgroup>
                        <thead><tr class="bg-[#2E7D32] text-white font-bold uppercase"><th colspan="2" class="p-2 text-left">INSERÇÃO DO IMÓVEL - PDDUA + LOUOS</th></tr></thead>
                        <tbody id="tb-insercao" class="divide-y divide-slate-200"></tbody>
                    </table>
                    <p id="txt-insercao-msg" class="text-[10px] text-slate-500 mt-1"></p>
                </div>
            </div>
        </div>
    </section>
`);
