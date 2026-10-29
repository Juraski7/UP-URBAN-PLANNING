// UP! Urban Planning — teste geral no navegador (ferramentas/revisao/rodar_teste.py injeta este script no index.html).
// Todas as abas, terrenos e composição, Visualizador, salvar/abrir projeto, recuos/implantação, UTM, impressão, KML.
// O resultado vai no título da página: "ok ..." / "FALHOU ..." e, no fim, os erros do console.
const erros = [], log = [];
window.addEventListener('error', e => erros.push('ERRO ' + e.message + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno));
window.addEventListener('unhandledrejection', e => erros.push('PROMESSA ' + (e.reason && e.reason.message || e.reason)));
const ce = console.error; console.error = (...a) => { erros.push('CONSOLE ' + a.map(String).join(' ')); ce(...a); };
window.confirm = () => true; window.alert = m => erros.push('ALERT ' + m); window.prompt = () => null;
const espera = setInterval(async () => {
    if (!document.querySelector('.medir-bar') || typeof ready === 'undefined' || !ready) return;
    clearInterval(espera);
    const dorme = ms => new Promise(r => setTimeout(r, ms));
    const ok = (cond, msg) => log.push((cond ? 'ok ' : 'FALHOU ') + msg);
    try {
        // 1) todas as abas
        for (const a of ABAS_CADASTRO) { openTab(a.id); await dorme(80); calcularTudo(); }
        ok(true, 'abas=' + ABAS_CADASTRO.map(a => a.chave).join(','));
        openTab('tab-basico'); await dorme(100);
        // 2) campos
        $('inp-projeto').value = 'TESTE'; $('inp-faixa-dominio').value = '12,00'; schedule(); await dorme(100);
        // 3) dois terrenos vizinhos + um separado
        map.setView([-20.4697, -54.6201], 19, { animate: false });
        const c = map.getCenter(), P = (dy, dx) => [c.lat + dy, c.lng + dx];
        const t1 = adicionarTerreno(L.polygon([P(0, 0), P(0, .0002), P(-.0002, .0002), P(-.0002, 0)]), 'desenho');
        const t2 = adicionarTerreno(L.polygon([P(0, .0002), P(0, .0004), P(-.0002, .0004), P(-.0002, .0002)]), 'descricao');
        const t3 = adicionarTerreno(L.polygon([P(.001, 0), P(.001, .0002), P(.0008, .0002)]), 'desenho');
        ok(terrenos.length === 3 && emAnalise().length === 1, 'terrenos=3, 1 em análise');
        alternarAnalise(t2);
        ok(loteUniao && loteUniao.partes === 1 && Math.abs(loteUniao.area - (t1.area + t2.area)) < 0.5, 'união contígua: partes=' + (loteUniao && loteUniao.partes) + ' área=' + (loteUniao && loteUniao.area.toFixed(2)));
        ok(ladosTerreno.length === 4, 'lados da união=' + ladosTerreno.length);
        alternarFrente(ladosTerreno[0]);
        alternarVisivel(t3);
        ok(!t3.visivel, 't3 oculto');
        ok($('inp-area-lote').value === MASKS.area(loteUniao.area), 'ÁREA DO LOTE=' + $('inp-area-lote').value);
        // 4) visualizador e volta
        openTab('tab-visualizador'); await dorme(150);
        ok($('bloco-mapa').parentNode.id === 'lugar-mapa-visualizador', 'mapa no visualizador');
        openTab('tab-basico'); await dorme(150);
        ok($('bloco-mapa').parentNode.id === 'lugar-mapa-imovel', 'mapa de volta no imóvel');
        // 5) salvar e abrir
        const texto = JSON.stringify(montarProjeto());
        const areaAntes = loteUniao.area;
        limparTerrenos(); renderTerrenos();
        await carregarProjeto(texto, null, 'teste.jsk'); await dorme(400);
        ok(terrenos.length === 3, 'reaberto: terrenos=' + terrenos.length);
        ok(emAnalise().length === 2 && Math.abs(loteUniao.area - areaAntes) < 0.01, 'reaberto: análise=' + emAnalise().length);
        ok(ladosTerreno.filter(l => l.frente).length === 1, 'reaberto: frentes=' + ladosTerreno.filter(l => l.frente).length);
        ok(terrenos.filter(t => !t.visivel).length === 1, 'reaberto: ocultos=' + terrenos.filter(t => !t.visivel).length);
        ok(!alterado, 'reaberto sem "alterações não salvas"');
        // 5b) abas que usam os lados (recuos e implantação) com frente marcada
        for (const id of ['tab-empreendimento', 'tab-implantacao']) { openTab(id); await dorme(150); calcularTudo(); }
        ok(!!document.querySelector('#tab-empreendimento svg, #tab-implantacao svg'), 'desenho de recuos/implantação');
        openTab('tab-basico'); await dorme(100);
        ok(JSON.stringify([lerCoordenadas('748523,10 7733451,20'), lerCoordenadas('748523.1,7733451.2'), lerCoordenadas('1	748523,10	7733451,20')]) ===
           JSON.stringify([{ e: 748523.1, n: 7733451.2 }, { e: 748523.1, n: 7733451.2 }, { e: 1, n: 748523.1 }]), 'leitura UTM');
        ok(JSON.stringify(TABELAS_DD['dd-coords'].dividir('1	748523,10	7733451,20')) === '["748523,10","7733451,20"]', 'colagem UTM do Excel');
        // 6) impressão (sem abrir a janela) e exportações: o mapa longe do lote volta a enquadrá-lo
        map.setView([-20.40, -54.50], 15, { animate: false });
        preencherImpressao(); chamar('ajustarImpressao');
        const b = map.getBounds();
        ok(b.contains(loteUniao.layer.getBounds()), 'impressão enquadra o lote (só desenhado, sem KML)');
        chamar('aposImpressao');
        window.baixarArquivo = () => log.push('kml baixado');
        exportarKml();
        // 7) desenho por descrição
        abrirDesenhoDescricao(); await dorme(50);
        ok(!!$('dd-segmentos').rows.length, 'janela de descrição');
        $('dlg-desenho').close();
        // 8) apagar tudo
        limparTerrenos(); renderTerrenos();
        ok(!loteUniao && !ladosTerreno.length, 'limpo');
    } catch (e) { erros.push('EXCEÇÃO ' + e.message + ' ' + (e.stack || '').split('\n')[1]); }
    await new Promise(r => setTimeout(r, 300));
    document.title = 'FIM ' + log.join(' | ') + ' || ERROS: ' + (erros.join(' | ') || 'nenhum');
}, 200);
