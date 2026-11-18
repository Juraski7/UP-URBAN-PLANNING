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
            <!-- tela larga: tabelas à esquerda e mapa à direita (o mapa amplia para a janela e volta); na impressão, um embaixo do outro -->
            <div class="imovel-split">
            <div class="imovel-dados space-y-3">
                <!-- caixa à direita de cada linha: só as marcadas saem no PDF; as desmarcadas ficam aqui (chaves separadas por vírgula, imovel.js) -->
                <input type="hidden" id="inp-pdf-fora">
                <!-- o que veio do cadastro na ficha (camadas.js, aplicarFicha): ao trocar o lote em análise, o que era do anterior sai -->
                <input type="hidden" id="inp-ficha-cadastro">

                <div class="overflow-x-auto">
                    <table class="table-fixed-std pdf-linhas">
                        <colgroup><col class="w-[42%]"><col><col class="col-pdf"></colgroup>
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
                        </tbody>
                    </table>
                </div>

                <!-- NÚMERO DE UHs: o mesmo campo UHs da aba Empreendimento (um preenche o outro, empreendimento.js) -->
                <div class="overflow-x-auto">
                    <table class="table-fixed-std pdf-linhas">
                        <colgroup><col class="w-[42%]"><col><col class="col-pdf"></colgroup>
                        <thead>
                            <tr class="bg-[#2E7D32] text-white font-bold uppercase">
                                <th class="p-1.5 text-left">CARACTERÍSTICAS BÁSICAS DO EMPREENDIMENTO</th>
                                <th class="p-1.5 text-center">DADOS DE ENTRADA DO PROJETO</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-200 bg-slate-50/50">
                            <tr><td class="p-1.5 font-bold bg-white">CATEGORIA DE USO</td><td class="p-1"><input type="text" id="inp-categoria-uso" placeholder="DIGITE PARA BUSCAR (EX.: R3, RESIDENCIAL)" autocomplete="off" spellcheck="false" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="lista-categoria" class="input-yellow uppercase"><ul id="lista-categoria" role="listbox" class="ac-list no-print hidden"></ul></td></tr>
                            <tr><td class="p-1.5 font-bold bg-white">NÚMERO DE UHs</td><td class="p-1"><input type="number" id="inp-uhs-imovel" min="0" data-nao-salvar class="input-yellow font-bold"></td></tr>
                            <tr><td class="p-1.5 font-bold bg-white">FACHADA ATIVA?</td><td class="p-1"><div data-select="inp-fachada-ativa"></div></td></tr>
                        </tbody>
                    </table>
                </div>
            </div>

                <!-- MAPA: a interface de SIG (#sig, abas/visualizador) vem para cá com este bloco dentro; no Visualizador, vai para lá (levarSigPara) -->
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
                            <i class="fa-solid fa-file-import"></i> Importar KML / KMZ / ZIP (SHP)
                        </label>
                        </div>
                        <input type="file" id="map-file-upload" accept=".kml,.kmz,.zip" class="hidden">
                    </div>
                    <div id="map-container" class="w-full relative bg-slate-100 z-10"></div>
                    <div id="map-caption" class="print-only"></div>
                    <!-- TERRENOS do mapa e LOTE EM ANÁLISE (terrenos.js) -->
                    <div id="terrenos-bloco" class="no-print border-t border-emerald-800 bg-white">
                        <div class="terrenos-titulo">
                            <span><i class="fa-solid fa-vector-square"></i> TERRENOS <span id="terrenos-qtd"></span></span>
                            <span class="terrenos-dica"><i class="fa-solid fa-eye"></i> ver no mapa • <i class="fa-solid fa-star"></i> entra no LOTE EM ANÁLISE (vários = união; a área vai para ÁREA DO LOTE) • no mapa: Ctrl+clique soma • para tirar: <i class="fa-solid fa-xmark"></i> no LOTE EM ANÁLISE</span>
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
            </div>

            <div class="print-page-2 space-y-3">
                <!-- ZONEAMENTO em tabelas horizontais: títulos em colunas, valores embaixo (zoneamento.js preenche pelos ids) -->
                <div class="overflow-x-auto">
                    <table class="table-fixed-std zu-tabela">
                        <thead><tr class="bg-[#2E7D32] text-white font-bold uppercase"><th colspan="5" class="p-2 text-left">ZONEAMENTO AMBIENTAL</th></tr></thead>
                        <tbody>
                            <tr><th class="p-1.5 zu-cab">ZONA AMBIENTAL (ZA)</th><th class="p-1.5 zu-cab">TAXA DE PERMEABILIDADE MÍNIMA (% | m²)</th><th class="p-1.5 zu-cab">TAXA DE RELEVÂNCIA AMBIENTAL (TRA)</th><th class="p-1.5 zu-cab">FATOR ALFA (α)</th><th class="p-1.5 zu-cab">FATOR BETA (β)</th></tr>
                            <tr class="zu-valores"><td class="p-2 font-bold text-[#1B2E24]" id="txt-za">-</td><td class="p-2 font-bold text-[#2E7D32]" id="txt-taxa-perm-min">-</td><td class="p-2 font-bold text-[#1B2E24]" id="txt-tra-min">-</td><td class="p-2 font-bold text-[#1B2E24]" id="txt-fator-alfa">-</td><td class="p-2 font-bold text-[#1B2E24]" id="txt-fator-beta">-</td></tr>
                            <tr class="bg-slate-50"><td colspan="5" class="p-1.5 text-center font-bold text-[#1B2E24]">TRA = V<sup>α</sup> × D<sup>β</sup> &nbsp;|&nbsp; V: INDICADOR DE VEGETAÇÃO E D: INDICADOR DE DRENAGEM</td></tr>
                        </tbody>
                    </table>
                </div>

                <div class="overflow-x-auto space-y-2">
                    <!-- enquadramento numa linha: rótulo e valor da macrozona, rótulo e valor da zona -->
                    <table class="table-fixed-std zu-tabela zu-enquadramento">
                        <colgroup><col style="width: 20%"><col style="width: 30%"><col style="width: 20%"><col style="width: 30%"></colgroup>
                        <thead><tr class="bg-[#2E7D32] text-white font-bold uppercase"><th colspan="4" class="p-2 text-left">ZONEAMENTO URBANO</th></tr></thead>
                        <tbody>
                            <tr><td colspan="4" class="zu-titulo">ENQUADRAMENTO</td></tr>
                            <tr class="zu-valores"><th class="p-1.5 zu-cab">MACROZONA URBANA (MZ)</th><td class="p-2 font-bold text-[#1B2E24]" id="txt-macrozona">-</td>
                                <th class="p-1.5 zu-cab">ZONA URBANA (Z)</th><td class="p-2 font-bold text-[#1B2E24]" id="txt-zona-urbana">-</td></tr>
                        </tbody>
                    </table>
                    <table class="table-fixed-std zu-tabela zu-categorias">
                        <colgroup><col style="width: 11%"><col style="width: 11%"><col style="width: 17%"><col style="width: 15%"><col style="width: 15%"><col style="width: 19%"><col style="width: 12%"></colgroup>
                        <tbody>
                            <tr><td colspan="7" class="zu-titulo">CATEGORIAS DE USO</td></tr>
                            <tr><th class="p-1.5 zu-cab whitespace-nowrap">RESIDENCIAL</th><th class="p-1.5 zu-cab whitespace-nowrap">LOTEAMENTO</th><th class="p-1.5 zu-cab">ESPECIAL</th><th class="p-1.5 zu-cab">COMÉRCIO VAREJISTA</th><th class="p-1.5 zu-cab">COMÉRCIO ATACADISTA</th><th class="p-1.5 zu-cab">SERVIÇOS</th><th class="p-1.5 zu-cab">INDUSTRIAL</th></tr>
                            <tr class="zu-valores zu-usos"><td class="p-2" id="txt-uso-residencial">-</td><td class="p-2" id="txt-uso-loteamento">-</td><td class="p-2" id="txt-uso-especial">-</td><td class="p-2" id="txt-uso-varejista">-</td><td class="p-2" id="txt-uso-atacadista">-</td><td class="p-2" id="txt-uso-servicos">-</td><td class="p-2" id="txt-uso-industrial">-</td></tr>
                            <tr class="zu-notas"><td colspan="7"><p id="row-uso-legenda" class="hidden font-semibold text-red-700"><span class="uso-fail">RISCADA</span>: NÃO PERMITIDA NA ZONA OU NÃO COMPORTADA PELA LARGURA DO VIÁRIO</p><div id="obs-categorias"></div></td></tr>
                        </tbody>
                    </table>
                    <table class="table-fixed-std zu-tabela">
                        <tbody>
                            <tr id="row-comp-locacional"><td colspan="3" class="zu-titulo">COMPATIBILIDADE LOCACIONAL</td></tr>
                            <tr><th class="p-1.5 zu-cab">CATEGORIA DO EMPREENDIMENTO</th><th class="p-1.5 zu-cab">VIA MÍNIMA EXIGIDA</th><th class="p-1.5 zu-cab">INFRAESTRUTURA EXIGIDA</th></tr>
                            <tr class="zu-valores"><td class="p-2"><div class="cl-valor"><div class="font-bold text-[#1B2E24]" id="txt-cl-categoria"></div><span id="st-cl-zona" class="status-badge-fixed"></span></div></td><td class="p-2"><div class="cl-valor"><div class="font-bold text-[#1B2E24]" id="txt-cl-via"></div><span id="st-cl-via" class="status-badge-fixed"></span></div></td><td class="p-2" id="txt-cl-infra">-</td></tr>
                            <tr class="zu-notas"><td colspan="3"><div id="obs-comp-locacional"></div></td></tr>
                        </tbody>
                    </table>
                    <table class="table-fixed-std zu-tabela zu-indices">
                        <colgroup><col style="width: 8%"><col style="width: 15%"><col style="width: 17%"><col style="width: 17%"><col style="width: 17%"><col style="width: 12%"><col style="width: 14%"></colgroup>
                        <tbody>
                            <tr><td colspan="7" class="zu-titulo">ÍNDICES E INSTRUMENTOS URBANÍSTICOS</td></tr>
                            <tr><th rowspan="2" class="p-1.5 zu-cab">LIMITE UHs</th><th rowspan="2" class="p-1.5 zu-cab">TAXA DE OCUPAÇÃO (TO)</th><th colspan="3" class="p-1.5 zu-cab">COEFICIENTE DE APROVEITAMENTO</th><th rowspan="2" class="p-1.5 zu-cab">OUTORGA ONEROSA / TDC</th><th rowspan="2" class="p-1.5 zu-cab">ÍNDICE DE ELEVAÇÃO (SEM / COM OODC)</th></tr>
                            <tr><th class="p-1.5 zu-cab">MÍNIMO (CAMin)</th><th class="p-1.5 zu-cab">BÁSICO (CABas)</th><th class="p-1.5 zu-cab">MÁXIMO (CAMax)</th></tr>
                            <tr class="zu-valores"><td class="p-2 font-bold text-emerald-800 bg-emerald-50" id="txt-limite-unidades-max">ATÉ 250 UHs</td><td class="p-2 font-bold whitespace-pre-line" id="txt-to-limite-pct">-</td><td class="p-2" id="txt-camin">-</td><td class="p-2 font-bold text-emerald-700" id="txt-cabas">-</td><td class="p-2 font-bold text-amber-700" id="txt-camax">-</td><td class="p-2 font-bold" id="txt-oodc-coef">-</td><td class="p-2" id="txt-ie-limites">-</td></tr>
                            <tr class="zu-notas"><td colspan="7"><div id="obs-indices"></div></td></tr>
                        </tbody>
                    </table>
                    <table class="table-fixed-std zu-tabela">
                        <tbody>
                            <tr><td colspan="3" class="zu-titulo">LOTES MÍNIMOS</td></tr>
                            <tr><th class="p-1.5 zu-cab">ÁREA MÍNIMA DO LOTE</th><th class="p-1.5 zu-cab">TESTADA MÍNIMA DE ESQUINA</th><th class="p-1.5 zu-cab">TESTADA MÍNIMA DE MEIO DE QUADRA</th></tr>
                            <tr class="zu-valores"><td class="p-2 font-bold" id="txt-lote-area">-</td><td class="p-2" id="txt-lote-testada-esquina">-</td><td class="p-2" id="txt-lote-testada-meio">-</td></tr>
                        </tbody>
                    </table>
                    <!-- recuos: frente estreita, laterais largas — cada faixa de IE numa linha -->
                    <table class="table-fixed-std zu-tabela zu-recuos">
                        <colgroup><col style="width: 22%"><col style="width: 39%"><col style="width: 39%"></colgroup>
                        <tbody>
                            <tr><td colspan="3" class="zu-titulo">RECUOS MÍNIMOS</td></tr>
                            <tr><th class="p-1.5 zu-cab">FRENTE</th><th class="p-1.5 zu-cab">LATERAIS E FUNDOS</th><th class="p-1.5 zu-cab">LATERAIS E FUNDOS (OODC/TDC)</th></tr>
                            <tr class="zu-valores"><td class="p-2 whitespace-pre-line" id="txt-recuo-frente">-</td><td class="p-2 whitespace-pre-line" id="txt-recuo-lateral">-</td><td class="p-2 whitespace-pre-line" id="txt-recuo-oodc">-</td></tr>
                            <tr class="zu-notas"><td colspan="3"><div id="obs-recuos"></div></td></tr>
                        </tbody>
                    </table>
                </div>


                <!-- INSERÇÃO DO IMÓVEL: lote em análise x camadas do PDDUA + LOUOS (camadas.js) -->
                <div class="overflow-x-auto insercao-bloco">
                    <!-- 1ª coluna na largura do nome mais longo (PEUC), numa linha; as respostas ficam com o resto -->
                    <table class="table-fixed-std insercao-tabela">
                        <thead><tr class="bg-[#2E7D32] text-white font-bold uppercase"><th colspan="2" class="p-2 text-left">INSERÇÃO DO IMÓVEL - PDDUA + LOUOS</th></tr></thead>
                        <tbody id="tb-insercao" class="divide-y divide-slate-200"></tbody>
                    </table>
                    <p id="txt-insercao-msg" class="text-[10px] text-slate-500 mt-1"></p>
                </div>

                <!-- ANÁLISE E COMENTÁRIOS: texto com formatação (analise.js), no projeto em #inp-analise-comentarios; caixa PDF no cabeçalho (imovel.js) -->
                <div class="overflow-x-auto analise-bloco pdf-bloco vazio">
                    <table class="table-fixed-std">
                        <thead><tr class="bg-[#2E7D32] text-white font-bold uppercase"><th class="p-2 text-left"><div class="analise-cab">ANÁLISE E COMENTÁRIOS
                            <label class="td-pdf no-print" title="Sai no PDF (vazio, não sai)">PDF<input type="checkbox" data-nao-salvar data-pdf="analise" checked></label></div></th></tr></thead>
                        <tbody><tr><td class="p-0">
                            <input type="hidden" id="inp-analise-comentarios">
                            <div id="analise-barra" class="editor-barra no-print" role="toolbar" aria-label="Formatação do texto"></div>
                            <div id="analise-texto" class="editor-texto" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Análise e comentários"
                                 data-placeholder="Arrazoamento para não evolução da área, justificativas, análises técnicas…"></div>
                        </td></tr></tbody>
                    </table>
                </div>
            </div>
        </div>
    </section>
`);
