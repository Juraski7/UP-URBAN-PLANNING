/* UP! Urban Planning — tela (HTML) da aba IMÓVEL: montada na página por nucleo/carregar.js (TELA).
   Para mudar o que aparece na aba, altere o HTML abaixo; o código está nos outros arquivos desta pasta.
   Layout em CARTÕES (o mesmo na tela e no relatório impresso): cada cartão tem o título e, à direita, de onde vêm os dados. */
'use strict';

/* linha da ficha: rótulo, campo (e a caixa PDF, posta por imovel.js) */
const linhaFicha = (rotulo, campo, extra = '') => `<div class="ficha-linha${extra}"><span class="ficha-rot">${rotulo}</span><div class="ficha-campo">${campo}</div></div>`;
const cabCartao = (titulo, fonte = '') => `<div class="cartao-cab"><h3>${titulo}</h3>${fonte ? `<span class="cartao-fonte">${fonte}</span>` : ''}</div>`;

TELA('imovel', `
<section id="tab-basico" class="tab-content bg-white rounded-xl shadow-sm border border-slate-200">
        <div class="bg-[#1B2E24] text-white px-4 sm:px-5 py-3 flex items-center justify-between border-b border-emerald-800">
            <h2 class="font-bold text-sm sm:text-base tracking-wide flex items-center gap-2">
                <i class="fa-solid fa-map-location-dot text-[#2E7D32]"></i>CARACTERÍSTICAS BÁSICAS DO IMÓVEL
            </h2>
            <span class="text-[10px] sm:text-xs bg-white/10 text-slate-200 px-2 py-0.5 rounded font-mono">ENQUADRAMENTO LEGAL</span>
        </div>

        <div class="p-4 sm:p-6 mt-4 space-y-3 imovel-cartoes">
            <div class="print-page-1 space-y-3">
            <!-- a ficha em cima e o mapa embaixo, na tela e na impressão (o mapa amplia para a janela e volta) -->
            <div class="imovel-split">
            <div class="imovel-dados space-y-3">
                <!-- caixa PDF à direita de cada linha: só as marcadas saem no PDF; as desmarcadas ficam aqui (chaves separadas por vírgula, imovel.js) -->
                <input type="hidden" id="inp-pdf-fora">
                <!-- o que veio do cadastro na ficha (camadas.js, aplicarFicha): ao trocar o lote em análise, o que era do anterior sai -->
                <input type="hidden" id="inp-ficha-cadastro">

                <!-- CARACTERÍSTICAS DO IMÓVEL: à esquerda quem e onde; à direita área, valores e negócio (o projeto é o título do relatório) -->
                <article class="cartao pdf-linhas">
                    ${cabCartao('Características do imóvel')}
                    ${linhaFicha('Projeto', '<input type="text" id="inp-projeto" class="input-yellow uppercase">', ' ficha-projeto')}
                    <div class="ficha-colunas">
                        <div class="ficha-col">
                            ${linhaFicha('Proprietário', '<input type="text" id="inp-proprietario" class="input-yellow uppercase">')}
                            ${linhaFicha('Matrícula / CRI', `<div class="campo-duplo">
                                <input type="text" inputmode="numeric" id="inp-matricula" data-fmt="milhar" placeholder="000.000, 000.000…" aria-label="Número da matrícula" title="Mais de uma: separe com vírgula" class="input-yellow">
                                <div data-select="inp-matricula-cri"></div></div>`)}
                            ${linhaFicha('Inscrição imobiliária', '<input type="text" inputmode="numeric" id="inp-inscricao" data-fmt="inscricao" placeholder="00.00.000.000-0, 00.00.000.000-0…" title="Mais de uma: continue digitando; a cada 11 dígitos começa outra" class="input-yellow">')}
                            ${linhaFicha('Quadra e lote', `<div class="campo-duplo">
                                <label class="campo-prefixo"><span>QUADRA</span><input type="text" id="inp-quadra" class="input-yellow uppercase"></label>
                                <label class="campo-prefixo"><span>LOTE</span><input type="text" id="inp-lote" class="input-yellow uppercase"></label></div>`)}
                            ${linhaFicha('Endereço', '<input type="text" id="inp-endereco" class="input-yellow uppercase">')}
                            ${linhaFicha('Bairro', '<input type="text" id="inp-bairro" placeholder="DIGITE PARA BUSCAR O BAIRRO" autocomplete="off" spellcheck="false" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="lista-bairro" class="input-yellow uppercase"><ul id="lista-bairro" role="listbox" class="ac-list no-print hidden"></ul>')}
                            ${linhaFicha('Região urbana', '<input type="text" id="txt-regiao-urbana" readonly tabindex="-1" data-nao-salvar placeholder="PREENCHIDA PELO BAIRRO" class="input-yellow uppercase" title="Preenchida pelo bairro (planilha TABELAS.xlsx, aba BAIRROS)">')}
                        </div>
                        <div class="ficha-col">
                            ${linhaFicha('Área do lote', '<div class="campo-area"><input type="text" inputmode="decimal" id="inp-area-lote" data-mask="area" class="input-yellow font-bold"><span id="txt-area-zeia" class="area-zeia" hidden></span></div>')}
                            ${linhaFicha('Largura do viário', '<input type="text" inputmode="decimal" id="inp-faixa-dominio" data-mask="metro" class="input-yellow font-bold" title="Muro a muro">')}
                            ${linhaFicha('Valor do imóvel (IPTU)', '<input type="text" inputmode="decimal" id="inp-iptu" data-mask="iptu" class="input-yellow font-bold">')}
                            ${linhaFicha('Valor do imóvel (venda)', '<input type="text" inputmode="decimal" id="inp-venda" data-mask="moeda" class="input-yellow font-bold">')}
                            ${linhaFicha('Condições do negócio', '<input type="text" id="inp-condicoes-negocio" class="input-yellow uppercase font-bold">')}
                        </div>
                    </div>
                </article>

                <!-- NÚMERO DE UHs: o mesmo campo UHs da aba Projeto (um preenche o outro, empreendimento.js) -->
                <article class="cartao pdf-linhas">
                    ${cabCartao('Características do empreendimento')}
                    <div class="ficha-colunas ficha-tres">
                        ${linhaFicha('Categoria de uso', '<input type="text" id="inp-categoria-uso" placeholder="DIGITE PARA BUSCAR (EX.: R3, RESIDENCIAL)" autocomplete="off" spellcheck="false" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="lista-categoria" class="input-yellow uppercase"><ul id="lista-categoria" role="listbox" class="ac-list no-print hidden"></ul>')}
                        ${linhaFicha('Número de UHs', '<input type="number" id="inp-uhs-imovel" min="0" data-nao-salvar class="input-yellow font-bold">')}
                        ${linhaFicha('Fachada ativa', '<div data-select="inp-fachada-ativa"></div>')}
                    </div>
                </article>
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
                    <!-- rodapé do mapa no papel: situação e base à esquerda, lote em análise à direita (imovel.js) -->
                    <div id="map-caption" class="print-only"></div>
                    <!-- TERRENOS do mapa e LOTE EM ANÁLISE (terrenos.js); a alça, com a gaveta aberta, muda a altura (abas/visualizador) -->
                    <div id="terrenos-alca" class="terrenos-alca no-print" title="Arraste para mudar a altura da tabela (duplo clique volta ao padrão)"></div>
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
                                <colgroup><col style="width: 56px"><col style="width: 64px"><col><col style="width: 110px"><col style="width: 140px"><col style="width: 120px"><col style="width: 230px"></colgroup>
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
                <!-- ZONEAMENTO: urbano (enquadramento) e ambiental lado a lado (zoneamento.js preenche pelos ids) -->
                <div class="cartoes-par">
                    <article class="cartao">
                        ${cabCartao('Zoneamento urbano', 'PDDUA · Anexos 5.2 e 6 · Decreto 15.123/2022')}
                        <!-- zona do bairro e ENQUADRAMENTO: com ZEIE, centralidade ou eixo de adensamento no lote, valem os usos e os índices dela (zoneamento.js) -->
                        <div class="numeros"><div><span>Macrozona</span><b id="txt-macrozona">-</b></div><div><span>Zona urbana (bairro)</span><b id="txt-zona-urbana">-</b></div>
                            <div><span>Enquadramento</span><b id="txt-enquadramento">-</b></div></div>
                        <p class="cartao-nota" id="txt-enquadramento-nota"></p>
                        <label class="enq-escolha no-print">Enquadramento <select id="inp-enquadramento" class="input-yellow">
                            <option value="">Automático (pela Análise geral)</option><option value="bairro">Zona do bairro</option>
                            <option value="ZC">ZC – centralidade</option><option value="EA1">EA1 – eixo de adensamento</option><option value="EA2">EA2 – eixo de adensamento</option>
                            <option value="EA3">EA3 – eixo de adensamento</option><option value="ZEIE">ZEIE</option></select></label>
                    </article>
                    <article class="cartao">
                        ${cabCartao('Zoneamento ambiental', 'PDDUA · Anexos 7 e 7.1')}
                        <div class="numeros cinco">
                            <div><span>Zona ambiental</span><b id="txt-za">-</b></div>
                            <div class="largo"><span>Permeabilidade mínima</span><b class="duas-linhas" id="txt-taxa-perm-min">-</b></div>
                            <div><span>TRA</span><b id="txt-tra-min">-</b></div>
                            <div><span>Fator α</span><b id="txt-fator-alfa">-</b></div>
                            <div><span>Fator β</span><b id="txt-fator-beta">-</b></div>
                        </div>
                        <p class="cartao-nota">TRA = V<sup>α</sup> × D<sup>β</sup> · V: indicador de vegetação · D: indicador de drenagem</p>
                    </article>
                </div>

                <!-- ÍNDICES: um quadro por índice; coeficiente na 1ª linha e a área equivalente embaixo -->
                <article class="cartao">
                    ${cabCartao('Índices e instrumentos urbanísticos', 'PDDUA · Anexo 8.2 · LOUOS, Anexo V')}
                    <div class="indices">
                        <div><span>Limite de UHs</span><b id="txt-limite-unidades-max">-</b></div>
                        <div><span>Taxa de ocupação</span><b class="duas-linhas" id="txt-to-limite-pct">-</b></div>
                        <div><span>Índice de elevação</span><b class="duas-linhas" id="txt-ie-limites">-</b><small>sem / com OODC</small></div>
                        <div><span>CA mínimo</span><b class="duas-linhas" id="txt-camin">-</b></div>
                        <div><span>CA básico</span><b class="duas-linhas" id="txt-cabas">-</b></div>
                        <div><span>CA máximo</span><b class="duas-linhas" id="txt-camax">-</b></div>
                        <div><span>Outorga / TDC</span><b class="duas-linhas" id="txt-oodc-coef">-</b></div>
                    </div>
                    <div class="cartao-notas"><div id="obs-indices"></div></div>
                </article>

                <article class="cartao">
                    ${cabCartao('Categorias de uso na zona', 'PDDUA · Anexo 8.1')}
                    <dl class="usos">
                        <div><dt>Residencial</dt><dd id="txt-uso-residencial">-</dd></div>
                        <div><dt>Loteamento</dt><dd id="txt-uso-loteamento">-</dd></div>
                        <div><dt>Especial</dt><dd id="txt-uso-especial">-</dd></div>
                        <div><dt>Comércio varejista</dt><dd id="txt-uso-varejista">-</dd></div>
                        <div><dt>Comércio atacadista</dt><dd id="txt-uso-atacadista">-</dd></div>
                        <div><dt>Serviços</dt><dd id="txt-uso-servicos">-</dd></div>
                        <div><dt>Industrial</dt><dd id="txt-uso-industrial">-</dd></div>
                    </dl>
                    <div class="cartao-notas"><p id="row-uso-legenda" class="hidden"><span id="leg-uso-zona"><span class="uso-zona">Riscada em vermelho</span>: não permitida na zona.</span> <span id="leg-uso-via"><span class="uso-via">Riscada em roxo</span>: permitida na zona, mas não comportada pela largura do viário (compatibilidade locacional).</span></p><div id="obs-categorias"></div></div>
                </article>

                <article class="cartao" id="row-comp-locacional">
                    ${cabCartao('Compatibilidade locacional', 'LOUOS · Anexo V')}
                    <div class="compat">
                        <div><span>Categoria do empreendimento</span><div class="cl-valor"><b id="txt-cl-categoria"></b><span id="st-cl-zona" class="status-badge-fixed"></span></div></div>
                        <div><span>Via mínima exigida</span><div class="cl-valor"><b id="txt-cl-via"></b><span id="st-cl-via" class="status-badge-fixed"></span></div></div>
                        <div><span>Infraestrutura exigida</span><div id="txt-cl-infra">-</div></div>
                    </div>
                    <div class="cartao-notas"><div id="obs-comp-locacional"></div></div>
                </article>

                <article class="cartao">
                    ${cabCartao('Lotes mínimos', 'PDDUA · Anexo 8.2')}
                    <dl class="pares-linha">
                        <div><dt>Área mínima</dt><dd id="txt-lote-area">-</dd></div>
                        <div><dt>Testada de esquina</dt><dd id="txt-lote-testada-esquina">-</dd></div>
                        <div><dt>Testada de meio de quadra</dt><dd id="txt-lote-testada-meio">-</dd></div>
                    </dl>
                </article>

                <!-- recuos: cada faixa de IE numa linha, sem quebrar -->
                <article class="cartao">
                    ${cabCartao('Recuos mínimos', 'PDDUA · Anexo 8.2')}
                    <div class="recuos">
                        <div><span>Frente</span><p id="txt-recuo-frente">-</p></div>
                        <div><span>Laterais e fundos</span><p id="txt-recuo-lateral">-</p></div>
                        <div><span>Laterais e fundos com OODC / TDC</span><p id="txt-recuo-oodc">-</p></div>
                    </div>
                    <div class="cartao-notas"><div id="obs-recuos"></div></div>
                </article>

                <!-- ANÁLISE GERAL: lote em análise x camadas do PDDUA + LOUOS (camadas.js); o que não se aplica vai numa linha só -->
                <article class="cartao insercao-bloco">
                    ${cabCartao('Análise geral', 'PDDUA + LOUOS (LC 341/2018)')}
                    <div id="tb-insercao"></div>
                    <p id="txt-insercao-msg" class="cartao-nota"></p>
                </article>

                <!-- ANÁLISE E COMENTÁRIOS: texto com formatação (analise.js), no projeto em #inp-analise-comentarios; caixa PDF no título (imovel.js) -->
                <article class="cartao analise-bloco pdf-bloco vazio">
                    <div class="cartao-cab"><h3>Análise e comentários</h3>
                        <label class="pdf-caixa no-print" title="Sai no PDF (vazio, não sai)">PDF<input type="checkbox" data-nao-salvar data-pdf="analise" checked></label></div>
                    <input type="hidden" id="inp-analise-comentarios">
                    <div id="analise-barra" class="editor-barra no-print" role="toolbar" aria-label="Formatação do texto"></div>
                    <div id="analise-texto" class="editor-texto" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Análise e comentários"
                         data-placeholder="Arrazoamento para não evolução da área, justificativas, análises técnicas…"></div>
                </article>
            </div>
        </div>
    </section>
`);
