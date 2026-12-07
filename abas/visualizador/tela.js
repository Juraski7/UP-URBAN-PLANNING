/* UP! Urban Planning — tela (HTML) da aba VISUALIZADOR: montada na página por nucleo/carregar.js (TELA).
   A interface de SIG do mapa (#sig), a mesma no Visualizador (do tamanho da janela) e no Imóvel (dentro da página): botão Camadas
   e busca no canto do mapa; camadas à esquerda; mapa no centro (o bloco do mapa do Imóvel, sem a faixa de título, com a tabela
   TERRENOS numa gaveta embaixo); Identificar ou Filtro (filtro.js) e ferramentas à direita (inclusive carregar arquivo e layout de impressão); escala e
   coordenada UTM do mouse no rodapé (visualizador.js). O que é só da tela é no-print: na impressão fica o bloco do mapa. */
'use strict';

TELA('visualizador', `
<section id="tab-visualizador" class="tab-content hidden">
    <div class="sig" id="sig">
        <div class="sig-corpo">
            <aside id="sig-camadas" class="sig-painel no-print" aria-label="Camadas">
                <div class="sig-cab"><i class="fa-solid fa-layer-group" aria-hidden="true"></i><h2>Camadas</h2>
                    <button type="button" class="sig-x" id="sig-fechar-camadas" aria-label="Fechar camadas"><i class="fa-solid fa-xmark"></i></button></div>
                <div id="sig-lugar-camadas" class="sig-painel-corpo"></div>
                <div class="sig-alca" id="sig-alca-camadas" title="Arraste para alargar as camadas (duplo clique volta ao tamanho padrão)"></div>
            </aside>
            <div class="sig-mapa">
                <div class="sig-topo no-print">
                    <button type="button" id="sig-b-camadas" class="sig-b-camadas" aria-pressed="true" title="Mostrar ou esconder as camadas"><i class="fa-solid fa-layer-group"></i> Camadas <span id="camadas-qtd"></span></button>
                    <div class="sig-busca">
                        <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
                        <label for="sig-busca" class="sr-only">Buscar no mapa</label>
                        <input id="sig-busca" type="search" autocomplete="off" placeholder="Buscar rua, bairro, loteamento ou equipamento…">
                        <div id="sig-busca-res" class="sig-busca-res" hidden></div>
                    </div>
                </div>
                <div id="sig-lugar-mapa"></div>
            </div>
            <aside id="sig-ident" class="sig-painel sig-dir no-print" aria-label="Identificar" hidden>
                <div class="sig-cab"><i class="fa-solid fa-location-dot" aria-hidden="true"></i><h2>Identificar</h2>
                    <button type="button" class="sig-x" id="sig-fechar-ident" aria-label="Fechar identificar"><i class="fa-solid fa-xmark"></i></button></div>
                <div id="sig-ident-corpo" class="sig-painel-corpo"></div>
            </aside>
            <aside id="sig-filtro" class="sig-painel sig-dir no-print" aria-label="Filtro" hidden>
                <div class="sig-cab"><i class="fa-solid fa-filter" aria-hidden="true"></i><h2>Filtro</h2>
                    <button type="button" class="sig-x" id="sig-fechar-filtro" aria-label="Fechar filtro"><i class="fa-solid fa-xmark"></i></button></div>
                <div id="sig-filtro-corpo" class="sig-painel-corpo"></div>
            </aside>
            <nav class="sig-trilho no-print" aria-label="Ferramentas do mapa">
                <button type="button" id="sig-b-ident" aria-pressed="false" title="Identificar (clique no mapa)"><i class="fa-solid fa-circle-info"></i></button>
                <button type="button" id="sig-b-filtro" aria-pressed="false" title="Filtrar uma camada pelos dados da tabela (ex.: imóveis por área, bairro por nome, rua por largura)"><i class="fa-solid fa-filter"></i></button>
                <hr>
                <div id="sig-grupos" class="sig-grupos"></div>
                <hr>
                <button type="button" id="sig-b-arquivo" title="Importar KML / KMZ / ZIP (SHP)" aria-label="Importar arquivo"><i class="fa-solid fa-file-import"></i></button>
                <button type="button" id="sig-b-exportar" title="Exportar a camada selecionada (SHP, KML, KMZ ou DXF)" aria-label="Exportar camada"><i class="fa-solid fa-file-export"></i></button>
                <button type="button" id="sig-b-previa" aria-pressed="false" title="Layout de impressão: o mapa no tamanho e enquadramento do papel"><i class="fa-solid fa-print"></i></button>
                <button type="button" id="sig-b-posicao" aria-pressed="false" title="Levar o mapa para baixo da ficha (largura toda)"><i class="fa-solid fa-table-cells-large"></i></button>
                <button type="button" id="sig-b-ampliar" aria-pressed="false" title="Ampliar o mapa (Esc volta)"><i class="fa-solid fa-expand"></i></button>
                <div class="sig-zoom">
                    <button type="button" id="sig-zoom-mais" aria-label="Aproximar" title="Aproximar"><i class="fa-solid fa-plus"></i></button>
                    <button type="button" id="sig-zoom-menos" aria-label="Afastar" title="Afastar"><i class="fa-solid fa-minus"></i></button>
                </div>
            </nav>
        </div>
        <footer class="sig-rodape no-print">
            <label for="sig-escala">Escala</label><select id="sig-escala"></select>
            <span class="sig-some">Zoom <b id="sig-zoom">-</b></span>
            <span class="sig-esp"></span>
            <span>SIRGAS 2000 / UTM 21S <span class="sig-some">(EPSG:31981)</span></span>
            <span>E <b id="sig-e">—</b></span><span>N <b id="sig-n">—</b></span>
            <span class="sig-some">· <b id="sig-ll">—</b></span>
        </footer>
    </div>
</section>
`);
