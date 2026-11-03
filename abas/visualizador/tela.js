/* UP! Urban Planning — tela (HTML) da aba VISUALIZADOR: montada na página por nucleo/carregar.js (TELA).
   Layout de SIG, do tamanho da janela (sem rolagem): busca no topo; camadas à esquerda (o painel do mapa do Imóvel vem
   para cá); mapa no centro (o bloco do mapa do Imóvel vem para cá, sem a faixa de título, com a tabela TERRENOS numa gaveta
   embaixo); Identificar e ferramentas à direita (inclusive carregar arquivo e layout de impressão); escala e coordenada UTM
   do mouse no rodapé (visualizador.js). */
'use strict';

TELA('visualizador', `
<section id="tab-visualizador" class="tab-content hidden">
    <div class="sig">
        <div class="sig-topo">
            <div class="sig-busca">
                <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
                <label for="sig-busca" class="sr-only">Buscar no mapa</label>
                <input id="sig-busca" type="search" autocomplete="off" placeholder="Buscar rua, bairro, loteamento ou equipamento…">
                <div id="sig-busca-res" class="sig-busca-res" hidden></div>
            </div>
            <span class="sig-dica"><i class="fa-solid fa-circle-info" aria-hidden="true"></i> Clique no mapa: todas as camadas ligadas naquele ponto</span>
        </div>
        <div class="sig-corpo">
            <aside id="sig-camadas" class="sig-painel" aria-label="Camadas">
                <div class="sig-cab"><i class="fa-solid fa-layer-group" aria-hidden="true"></i><h2>Camadas</h2>
                    <button type="button" class="sig-x" id="sig-fechar-camadas" aria-label="Fechar camadas"><i class="fa-solid fa-xmark"></i></button></div>
                <div id="sig-lugar-camadas" class="sig-painel-corpo"></div>
            </aside>
            <div class="sig-mapa">
                <button type="button" id="sig-b-camadas" class="sig-b-camadas" aria-pressed="true" title="Mostrar ou esconder as camadas"><i class="fa-solid fa-layer-group"></i> Camadas</button>
                <div id="lugar-mapa-visualizador"></div>
            </div>
            <aside id="sig-ident" class="sig-painel sig-dir" aria-label="Identificar" hidden>
                <div class="sig-cab"><i class="fa-solid fa-location-dot" aria-hidden="true"></i><h2>Identificar</h2>
                    <button type="button" class="sig-x" id="sig-fechar-ident" aria-label="Fechar identificar"><i class="fa-solid fa-xmark"></i></button></div>
                <div id="sig-ident-corpo" class="sig-painel-corpo"></div>
            </aside>
            <nav class="sig-trilho" aria-label="Ferramentas do mapa">
                <button type="button" id="sig-b-ident" aria-pressed="false" title="Identificar (clique no mapa)"><i class="fa-solid fa-circle-info"></i></button>
                <hr>
                <div id="sig-grupos" class="sig-grupos"></div>
                <hr>
                <button type="button" id="sig-b-arquivo" title="Carregar KML / KMZ / ZIP (SHP)"><i class="fa-solid fa-upload"></i></button>
                <button type="button" id="sig-b-previa" aria-pressed="false" title="Layout de impressão: o mapa no tamanho e enquadramento do papel"><i class="fa-solid fa-print"></i></button>
                <div class="sig-zoom">
                    <button type="button" id="sig-zoom-mais" aria-label="Aproximar" title="Aproximar"><i class="fa-solid fa-plus"></i></button>
                    <button type="button" id="sig-zoom-menos" aria-label="Afastar" title="Afastar"><i class="fa-solid fa-minus"></i></button>
                </div>
            </nav>
        </div>
        <footer class="sig-rodape">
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
