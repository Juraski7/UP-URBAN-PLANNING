/* UP! Urban Planning — aba VISUALIZADOR: traz o bloco do mapa do Imóvel para esta aba (levarMapaPara, abas/imovel/imovel.js).
   Na impressão, volta para a aba Imóvel: o relatório sai como sempre (o Imóvel prepara o mapa logo depois). */
'use strict';

MODULO('visualizador', {
    aoAbrir() { levarMapaPara('lugar-mapa-visualizador'); },
    prepararImpressao() {
        if (!$('tab-visualizador').classList.contains('hidden')) openTab('tab-basico');
    }
});
