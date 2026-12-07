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
        // 0) o site abre na aba do cliente (CLIENTE.abaInicial: Visualizador)
        const abertaNoInicio = document.querySelector('.tab-content:not(.hidden)').id;
        ok(abertaNoInicio === (ABAS_CADASTRO.find(a => a.chave === CLIENTE.abaInicial) || ABAS_CADASTRO[0]).id && $('sig').parentNode.id === abertaNoInicio,
            'abre na aba inicial do cliente: ' + abertaNoInicio);
        // modo REVISÃO DE NORMAS (nucleo/revisao_normas.js): selos, ficha, conferir, ligar e o texto do vinculos.js
        {
            try { localStorage.removeItem(CHAVE_RASCUNHO_VINCULOS); } catch (e) {}
            openTab('tab-empreendimento'); ativarModoNormas(true);
            $('calc-lazer-exigida').scrollIntoView({ block: 'center' }); await dorme(250);     // os selos são só dos campos à vista
            const selos = [...document.querySelectorAll('#nrm-camada .nrm-selo:not(.nrm-livre)')], doLazer = document.querySelector('#nrm-camada [data-nrm="calc-lazer-exigida"]');
            const rl = $('calc-lazer-exigida').getBoundingClientRect(), rs = doLazer && doLazer.getBoundingClientRect();
            ok(document.body.classList.contains('modo-normas') && selos.length >= 3 && rs && Math.abs(rs.top - rl.top) < 12 && Math.abs(rs.right - rl.right) < 14
                && !$('nrm-barra').hidden && /REVISÃO DE NORMAS/.test($('nrm-barra').textContent) && /campo\(s\)/.test($('nrm-barra').textContent),
                'modo revisão de normas: ' + selos.length + ' selos à vista, o do lazer no canto do campo');
            const semElemento = Object.keys(VINCULOS).filter(id => !document.getElementById(id));
            ok(!semElemento.length, 'todo campo de vinculos.js existe na tela' + (semElemento.length ? ': faltam ' + semElemento.join(', ') : ''));
            abrirFichaNorma('calc-lazer-exigida'); await dorme(50);
            ok(dlgNorma.open && /Art\. 50, II, i/.test(dlgNorma.textContent) && /regras\.js: LAZER/.test(dlgNorma.textContent), 'ficha do campo: artigo, valor aplicado e de onde vem');
            const sit = dlgNorma.querySelector('[data-k="0"] [data-campo="situacao"]'); sit.value = 'conferido'; sit.dispatchEvent(new Event('change', { bubbles: true }));
            const nota = dlgNorma.querySelector('[data-k="0"] [data-campo="anotacao"]'); nota.value = 'conferido no teste'; nota.dispatchEvent(new Event('change', { bubbles: true }));
            ok(vinculos['calc-lazer-exigida'].revisao['louos.lazer'].situacao === 'conferido' && /conferido no teste/.test(localStorage.getItem(CHAVE_RASCUNHO_VINCULOS) || ''),
                'conferir um item: fica no rascunho deste navegador');
            dlgNorma.close();
            abrirFichaNorma('calc-uh-fracao'); await dorme(50);                       // campo sem norma: ligar a uma referência nova
            $('nrm-norma').value = 'louos'; $('nrm-norma').dispatchEvent(new Event('change', { bubbles: true }));
            $('nrm-item').value = 'nova'; $('nrm-item').dispatchEvent(new Event('change', { bubbles: true }));
            $('nrm-nova-ref').value = 'Art. 99'; $('nrm-nova-texto').value = 'teste'; dlgNorma.querySelector('[data-nrm-acao="ligar"]').click();
            const texto = textoVinculos(), lido = new Function(texto.replace("'use strict';", '') + '; return VINCULOS;')();
            ok(lido['calc-uh-fracao'].itens[0].ref === 'Art. 99' && lido['calc-lazer-exigida'].revisao['louos.lazer'].anotacao === 'conferido no teste'
                && Object.keys(lido).length === Object.keys(vinculos).length, 'ligar campo a uma referência nova; vinculos.js gerado e lido de volta');
            dlgNorma.querySelector('[data-nrm-tirar="0"]').click();
            ok(!vinculos['calc-uh-fracao'], 'tirar o item: o campo volta a ficar sem norma');
            dlgNorma.close();
            vinculos = JSON.parse(vinculosDoArquivo); guardarRascunho(); ativarModoNormas(false);
            ok(!document.body.classList.contains('modo-normas') && getComputedStyle($('nrm-barra')).display === 'none' && getComputedStyle($('nrm-camada')).display === 'none'
                && !localStorage.getItem(CHAVE_RASCUNHO_VINCULOS), 'desligar o modo: barra e selos somem da tela; rascunho limpo');
            ativarModoNormas(true); await dorme(50); $('nrm-barra').querySelector('[data-nrm-acao="sair"]').click(); await dorme(50);
            ok(getComputedStyle($('nrm-barra')).display === 'none' && !modoNormas, 'botão Sair da barra desliga o modo');
        }
        // 1) todas as abas
        for (const a of ABAS_CADASTRO) { openTab(a.id); await dorme(80); calcularTudo(); }
        ok(true, 'abas=' + ABAS_CADASTRO.map(a => a.chave).join(','));
        ok($('hdr-aba').textContent === ABAS_CADASTRO[ABAS_CADASTRO.length - 1].rotulo.toUpperCase(), 'nome da aba aberta na barra: ' + $('hdr-aba').textContent);
        const recolhido = $('menu-lateral').classList.contains('recolhido'); alternarMenu(); const mudou = $('menu-lateral').classList.contains('recolhido') !== recolhido; alternarMenu(recolhido);
        ok(mudou && document.querySelectorAll('#abas-nav .tab-btn').length === ABAS_CADASTRO.length, 'menu lateral recolhe e expande');
        openTab('tab-basico'); await dorme(100);
        // 2) campos
        $('inp-projeto').value = 'TESTE'; $('inp-faixa-dominio').value = '12,00'; schedule(); await dorme(100);
        $('inp-bairro').value = 'AMAMBAÍ'; calcularTudo();
        ok($('txt-regiao-urbana').value === 'CENTRO' && Object.keys(REGIAO_DB).length === BAIRROS.length, 'região urbana pelo bairro (Amambaí → CENTRO; ' + Object.keys(REGIAO_DB).length + ' bairros)');
        // notas ligadas: a marca da célula leva à nota e a nota volta à célula
        const refNota = $('txt-oodc-coef').querySelector('.nota-ref'), marcaNota = refNota && [...$('obs-indices').querySelectorAll('.nota-marca')].find(b => b.dataset.marca === refNota.dataset.marca);
        ok(refNota && marcaNota && refNota.title.startsWith(refNota.dataset.marca), 'notas ligadas à tabela: ' + (refNota ? refNota.dataset.marca + ' → ' + refNota.title.slice(0, 40) : 'sem marca'));
        $('inp-bairro').value = ''; calcularTudo();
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
        marcadas.clear(); gruposDesligados.clear(); aplicarVisibilidade(true);
        // camadas da cidade (camadas.js): árvore do QGIS, camada inteira e em ladrilhos; quadro INSERÇÃO DO IMÓVEL pelo lote em análise
        for (let i = 0; i < 40 && insercao.estado !== 'pronto'; i++) await dorme(150);
        // ANÁLISE GERAL: o que se aplica em lista; o resto numa linha "Não se aplica"
        const insSim = document.querySelectorAll('#tb-insercao .ins-lista li').length, insNao = linhasDoQuadro().filter(l => !l.camadas.some(c => (insercao.camadas[c.chave] || []).length)).length;
        ok(insercao.estado === 'pronto' && insSim + insNao === linhasDoQuadro().length && linhasDoQuadro().length < camadasDoQuadro().length && !/MACROZONEAMENTO/i.test($('tb-insercao').textContent)
            && insSim > 0 && (!insNao || /Não se aplica/.test($('tb-insercao').textContent)),
            'análise geral: ' + linhasDoQuadro().length + ' linhas, ' + insSim + ' com o lote e ' + insNao + ' em "Não se aplica" (' + insercao.estado + ')');
        // APAs numa linha só do quadro: "SIM, APA DO …" e cada zona com a parte do terreno
        {
            const lApa = linhasDoQuadro().filter(l => l.apa), txtApa = valorApa([{ r: 'APA DO LAJEADO — ZONA DE OCUPAÇÃO DIRIGIDA', parte: .625, area: 1 }, { r: 'APA DO LAJEADO — ZONA DE PROTEÇÃO ESTRATÉGICA', parte: .28, area: 1 }]).replace(/<[^>]+>/g, '|');
            ok(lApa.length === 1 && lApa[0].camadas.length === 3 && !linhasDoQuadro().some(l => !l.apa && l.camadas.some(ehApa)) && $('tb-insercao').textContent.includes(PERGUNTA_APA)
                && txtApa === '|APA DO LAJEADO||ZONA DE OCUPAÇÃO DIRIGIDA|: 62,5%||ZONA DE PROTEÇÃO ESTRATÉGICA|: 28,0%|', 'inserção: APAs numa linha (' + txtApa + ')');
            // respostas: camada sem nome a mais = só a parte (somada); as outras, o nome da feição e a parte; siglas nos nomes
            const sem = t => t.replace(/<[^>]+>/g, '');
            const oodc = sem(valorDaLinha({ camadas: [{ chave: 'PDDUA_OUTORGA_ONEROSA_ALTERACAO_USO' }] }, [{ r: 'MZ 1', parte: .4 }, { r: 'MZ 2', parte: .6 }]));
            const zeis = sem(valorDaLinha({ camadas: [{ chave: 'PDDUA_ZONAS_ESPECIAIS_INTERESSE_SOCIAL' }] }, [{ r: 'ZEIS 1', parte: .625 }, { r: 'ZEIS 2', parte: .1 }]));
            const zeia = sem(valorDaLinha({ camadas: [{ chave: 'PDDUA_ZONAS_ESPECIAIS_INTERESSE_AMBIENTAL' }] }, [{ r: 'ZEIA 4', parte: .277, area: 277 }, { r: 'ZEIA 1', parte: .01, area: NaN }]));
            ok(oodc === '100% do terreno' && zeis === '72,5% do terreno' && zeia === 'ZEIA 4 (27,7% do terreno • 277,00 m²)ZEIA 1 (1,0% do terreno)' && /Outorga Onerosa do Direito de Construir - OODC/.test($('tb-insercao').textContent)
                && /\(Receber\) - TDC/.test($('tb-insercao').textContent), 'inserção: respostas sem SIM "' + oodc + '", "' + zeis + '" e "' + zeia + '"; siglas nos nomes');

        }
        // ZEIA no lote: ao lado da ÁREA DO LOTE (área útil = lote − ZEIA 1; ZEIA 2 informada), recorte no mapa e linhas no rótulo do lote
        {
            const insAntes = insercao, recAntes = zeiaRecortes, campo = () => $('txt-area-zeia').hidden ? '' : $('txt-area-zeia').textContent;
            const com = zs => { insercao = { estado: 'pronto', camadas: { [CAMADA_ZEIA]: zs } }; renderAreaZeia(1000); return campo(); };
            const z1 = com([{ r: 'ZEIA 1', area: 200 }]), z2 = com([{ r: 'ZEIA 2', area: 150 }]);
            const z12 = com([{ r: 'ZEIA 1', area: 200 }, { r: 'ZEIA 2', area: 150 }]), z3 = com([{ r: 'ZEIA 3', area: 90 }]);
            // recorte: quadrado de 20 x 20 m com a metade numa ZEIA 1 de teste (200 m²)
            const c = map.getCenter(), d = 20 / 110540, e = 20 / (111320 * Math.cos(c.lat * Math.PI / 180));
            const q = (x0, x1) => turf.polygon([[[c.lng + x0 * e, c.lat], [c.lng + x1 * e, c.lat], [c.lng + x1 * e, c.lat + d], [c.lng + x0 * e, c.lat + d], [c.lng + x0 * e, c.lat]]], { r: 'ZEIA 1' });
            zeiaRecortes = recortarZeias(q(0, 1), [q(0.5, 2)]);
            const rot = linhasDoRotuloDoLote();
            ok(z1 === '(ÁREA ÚTIL 800,00 m²)' && z2 === '(ÁREA TOTAL 1.000,00 m² E ZEIA 2 150,00 m²)' && z12 === '(ÁREA ÚTIL 800,00 m² E ZEIA 2 150,00 m²)' && z3 === ''
                && zeiaRecortes.length === 1 && Math.abs(zeiaRecortes[0].area - 200) < 3 && rot.includes('<span class="rot-zeia">ÁREA ZEIA 1: '),
                `ZEIA no lote: "${z1}" | "${z2}" | "${z12}" | "${z3}" | recorte ${zeiaRecortes.map(z => fmt(z.area)).join()} m² | rótulo "${rot}"`);
            insercao = insAntes; zeiaRecortes = recAntes; desenharZeiaNoLote(); calcularTudo();
        }
        // fora dos bairros: ZEU (linha própria da Zona de Expansão Urbana, sem as categorias (*)) e RURAL (usos da ZRural, sem índices)
        {
            const zeu = zonaDoBairro('zeu'), rural = zonaDoBairro('Rural'), uz = usosDaZona(zeu.zona), ur = usosDaZona(rural.zona);
            const linhas = linhasDoQuadro(), iZeu = linhas.findIndex(l => l.camadas.some(c => c.chave === 'LIM_ZONA_EXPANSAO_URBANA'));
            ok(bairroCanonico('zeu') === 'ZEU' && bairroCanonico('rural') === 'RURAL' && regiaoDoBairro('ZEU').regiao === 'ZEU' && regiaoDoBairro('RURAL').regiao === 'RURAL'
                && zeu.sigla === 'ZEU' && indicesDaZona(zeu.zona).caMax === 2 && indicesDaZona(zeu.zona).ie == null && uz.residencial === 'R1' && uz.loteamento === '-'
                && /L6\(\*\)/.test(ur.loteamento) && !indicesDaZona(rural.zona) && iZeu === linhas.findIndex(l => l.apa) + 1,
                'ZEU e RURAL: bairro, região, zona ZEU (CA máx. ' + indicesDaZona(zeu.zona).caMax + ', usos sem (*)), ZRural só com usos; linha ZEU logo depois da APA');
        }
        // limite de UHs da zona (REGRAS.UHS_ZONA): na Z5 e na ZEU, 25 UHs qualquer que seja a via (A VALIDAR); nas outras, pela via
        {
            const c0 = { b: $('inp-bairro').value, v: $('inp-faixa-dominio').value };
            const bZ5 = Object.keys(ZONA_DB).find(n => ZONA_DB[n].zona === 'Z5'), bOutra = Object.keys(ZONA_DB).find(n => ZONA_DB[n].zona === 'Z3');
            $('inp-faixa-dominio').value = '20,00 m'; $('inp-bairro').value = bZ5; calcularTudo();
            const tZ5 = $('txt-limite-unidades-max').textContent;
            $('inp-bairro').value = 'ZEU'; calcularTudo(); const tZeu = $('txt-limite-unidades-max').textContent;
            $('inp-bairro').value = bOutra; calcularTudo(); const tZ3 = $('txt-limite-unidades-max').textContent;
            ok(/^ATÉ 25 UHs A VALIDAR$/.test(tZ5) && /^ATÉ 25 UHs/.test(tZeu) && tZ3 === 'ATÉ 250 UHs', 'limite de UHs: Z5 (' + bZ5 + ') ' + tZ5 + ' • ZEU ' + tZeu + ' • Z3 pela via de 20 m: ' + tZ3);
            $('inp-bairro').value = c0.b; $('inp-faixa-dominio').value = c0.v; calcularTudo();
        }
        ok(fmtInscricao('9520010073195200100741') === '95.20.010.073-1, 95.20.010.074-1' && fmtInscricao('95200100731') === '95.20.010.073-1', 'inscrição imobiliária: mais de uma, a cada 11 dígitos'); ok(fmtMilhar('47744, 047745;1234') === '47.744, 47.745, 1.234' && fmtMilhar('47744,') === '47.744, ' && fmtMilhar('47744') === '47.744', 'matrícula: mais de uma, separadas por vírgula');
        // QUADRO DE ÁREAS: simplificado (só AC e AO digitadas) ou detalhado (as partes); sem valor salvo: detalhado
        {
            const c0 = coletarCampos(); openTab('tab-empreendimento'); await dorme(100);
            const detalhadoNoInicio = !$('row-quadro-areas').classList.contains('qa-simples');
            const rs = document.querySelector('input[name="qa-modo"][value="simples"]'); rs.checked = true; rs.dispatchEvent(new Event('change', { bubbles: true }));
            $('inp-ac-simples').value = '1.000,00 m²'; $('inp-ao-simples').value = '400,00 m²'; calcularTudo();
            const simplesOk = $('calc-ac-total').textContent === '1.000,00 m²' && $('calc-ao-total').textContent === '400,00 m²' && $('qa-tipologias').offsetParent === null && $('qa-simples').offsetParent !== null;
            const rd = document.querySelector('input[name="qa-modo"][value="detalhado"]'); rd.checked = true; rd.dispatchEvent(new Event('change', { bubbles: true })); calcularTudo();
            ok(detalhadoNoInicio && simplesOk && $('inp-quadro-modo').value === 'detalhado' && $('qa-simples').offsetParent === null && $('qa-tipologias').offsetParent !== null,
                'quadro de áreas: modo simplificado (AC/AO digitadas) e detalhado (partes)');
            Object.entries(c0).forEach(([id, v]) => { $(id).value = v; }); aplicarModoQuadro(); openTab('tab-basico'); calcularTudo();
        }
        // OODC (LC 469/2022): o exemplo da planilha SIMULADOR OODC - JSK rev02 (Z3, At 15.500, Ac 34.717,03, Vt R$ 2.200.000)
        {
            const r = calcularOodc({ zona: 'Z3', at: 15500, acTotal: 34717.03, vt: 2200000 }), perto = (a, b) => Math.abs(a - b) < 0.01;
            const z1 = calcularOodc({ zona: 'Z1', at: 1000, acTotal: 4500, vt: 1000000, fachadaAtiva: true });          // CA adq 0,5 -> 20% de desconto
            const z2 = calcularOodc({ zona: 'Z2', at: 1000, acTotal: 4500, vt: 1000000, fachadaAtiva: true });          // CA adq 1,5 -> desconto só no 0,5 acima do 1º
            const zeu = calcularOodc(parametrosOodc({ zona: 'Zona de Expansão Urbana', areaLote: 1000, acTotal: 1500, iptuVal: 99 }));
            ok(r && perto(r.adquirida, 3717.03) && perto(r.valor, 211031.38) && perto(r.itbi, 4220.63) && perto(r.caAdq, 0.2398083871) && r.fid === 0.4
                && perto(z1.desconto, 0.5 * 0.1 * 1e6 * 0.2) && perto(z2.desconto, 0.5 * 0.25 * 1e6 * 0.2) && zeu.fid === 4 && zeu.valor === 0
                && isencaoOodc('cultura', 'ZC') && !isencaoOodc('cultura', 'Z3') && isencaoOodc('his', 'Z3'),
                'OODC: exemplo da planilha rev02 (R$ ' + (r ? fmt(r.valor) : '-') + ', ITBI ' + (r ? fmt(r.itbi) : '-') + '), descontos Z1/Z2, ZEU sem Vt e isenções');
            // a aba: com os dados digitados nela, a mesma conta
            const c0 = coletarCampos(); openTab('tab-outorga'); await dorme(100);
            $('inp-area-lote').value = '15.500,00 m²'; $('inp-oodc-zona').value = 'Z3'; $('inp-oodc-ac').value = '34.717,03 m²'; $('inp-oodc-vt').value = 'R$ 2.200.000,00'; calcularTudo();
            ok($('txt-oodc-valor').textContent === fmtMoeda(r.valor) && $('txt-oodc-adquirida').textContent === '3.717,03 m²' && /211\.031,38/.test($('txt-oodc-msg').textContent),
                'aba Outorga Onerosa: OODC ' + $('txt-oodc-valor').textContent + ' · ' + $('txt-oodc-msg').textContent);
            // OOAUS/ZEU (Lei 6.795/2022): o exemplo do simulador SIMULADORA OOAUS - JSK rev00 (A 199.900, P 77%, L1, Fl 1, VTu 17,37)
            const ro = calcularOoaus({ a: 199900, excl: 0, p: 77, natureza: 'L1', local: 'semPavimentacao', vtu: 17.37 });
            const roIsento = calcularOoaus({ a: 199900, p: 77, natureza: 'L1', local: 'semPavimentacao', vtu: 17.37, isento: true });
            const roSem = calcularOoaus({ a: 199900, p: 77, natureza: 'L1', vtu: 17.37 });
            ok(Math.abs(ro.valor - 1871549.757) < 0.01 && Math.abs(ro.parcelas[0] - 748619.9028) < 0.01 && Math.abs(ro.parcelas[2] - 561464.9271) < 0.01
                && roIsento.valor === 0 && roSem === null && calcularOoaus({ a: 1000, excl: 200, p: 50, natureza: 'L3', local: 'comPavimentacao', vtu: 10 }).valor === 2800,
                'OOAUS: exemplo do simulador rev00 (R$ ' + fmt(ro.valor) + '; parcelas ' + ro.parcelas.map(v => fmt(v)).join(' / ') + '), isenção, sem Fl, A − A′ e P');
            $('inp-outorga-tipo').value = 'ooaus'; $('inp-ooaus-a').value = '199.900,00 m²'; $('inp-ooaus-p').value = '77'; $('inp-ooaus-vtu').value = 'R$ 17,37';
            $('inp-ooaus-natureza').value = 'L1'; $('inp-ooaus-local').value = 'semPavimentacao'; calcularTudo();
            const telaOoaus = [$('txt-ooaus-valor').textContent, $('txt-ooaus-parc1').textContent, $('txt-ooaus-fn').textContent, $('txt-ooaus-fl').textContent].join('|');
            ok(telaOoaus === [fmtMoeda(ro.valor), fmtMoeda(ro.parcelas[0]), '0,70', '1,00'].join('|') && !$('outorga-ooaus').hidden && /Zona de Expansão Urbana/.test($('txt-ooaus-requisito').textContent),
                'aba Outorga, OOAUS: ' + telaOoaus + ' · ' + $('txt-ooaus-requisito').textContent);
            ['inp-ooaus-a', 'inp-ooaus-p', 'inp-ooaus-vtu', 'inp-ooaus-natureza', 'inp-ooaus-local'].forEach(id => { $(id).value = ''; }); $('inp-outorga-tipo').value = 'oodc'; calcularTudo();
            // menu da aba: uma modalidade por vez
            const vis = () => [$('outorga-oodc').hidden, $('outorga-ooaus').hidden].join(',');
            const v1 = vis(); $('inp-outorga-tipo').value = 'ooaus'; $('inp-outorga-tipo').dispatchEvent(new Event('change', { bubbles: true })); calcularTudo();
            const v2 = vis(); $('inp-outorga-tipo').value = 'oodc'; calcularTudo();
            ok(v1 === 'false,true' && v2 === 'true,false' && vis() === 'false,true' && 'inp-outorga-tipo' in coletarCampos(), 'Outorga: menu OODC/OOAUS mostra uma por vez (' + v1 + ' → ' + v2 + ')');
            Object.entries(c0).forEach(([id, v]) => { $(id).value = v; }); openTab('tab-basico'); calcularTudo();
        }
        // ENQUADRAMENTO (Decreto 15.123/2022): o lote do projeto do usuário (Tiradentes, Z3) dentro da ZC Cidade Jardim usa usos e índices da ZC
        {
            const antes = emAnalise(), c0 = coletarCampos();
            const tz = adicionarTerreno(L.polygon([[-20.466265, -54.570072], [-20.466542, -54.571565], [-20.466236, -54.571629], [-20.465889, -54.570151]]), 'desenho', { nome: 'Lote na ZC', silencioso: true });
            analisarTerreno(tz); for (let i = 0; i < 80 && !(insercao.estado === 'pronto' && sobrepostasDoLote().length); i++) await dorme(100);
            calcularTudo();
            const auto = [$('txt-zona-urbana').textContent, $('txt-enquadramento').textContent, indicesDaZona(zonaDoImovel().zona).caBas].join('|'); const notaAuto = $('txt-enquadramento-nota').textContent;
            let pediu = false; const sched = schedule; schedule = () => { pediu = true; };
            $('inp-enquadramento').value = 'bairro'; $('inp-enquadramento').dispatchEvent(new Event('change', { bubbles: true }));
            schedule = sched; calcularTudo();
            const bairro = [$('txt-enquadramento').textContent, zonaDoImovel().zona].join('|');
            ok(auto === 'Z3|ZC|3' && pediu && bairro === 'Z3|Z3' && /CIDADE JARDIM.*Art\. 4º/.test(notaAuto),
                'enquadramento: lote na ZC usa a ZC (' + auto + '); o seletor volta à zona do bairro (' + bairro + ') e pede o recálculo (' + pediu + ')');
            $('inp-enquadramento').value = ''; removerTerreno(tz, true); definirAnalise(antes, true); analiseAnterior = antes.map(t => t.id);
            Object.entries(c0).forEach(([id, v]) => { $(id).value = v; }); calcularTudo();
        }
        // TO com fachada ativa (nota 1 do Anexo 8.2): 0,7 no térreo e 1º pavimento, 0,5 nos demais
        {
            const c0 = coletarCampos(), tf = indicesDaZona('Z3').toFachada;
            $('inp-bairro').value = 'TIRADENTES'; $('inp-area-lote').value = '1.000,00 m²'; $('inp-fachada-ativa').value = 'SIM'; calcularTudo();
            const com = [$('calc-to-max-pct').textContent, $('calc-to-max-m2').textContent, $('txt-to-limite-pct').textContent.split('\n')[0]].join('|');
            $('inp-fachada-ativa').value = 'NAO'; calcularTudo(); const sem = $('calc-to-max-pct').textContent;
            ok(tf && tf.terreo === 0.7 && tf.demais === 0.5 && com === '70,00% (fachada ativa)|700,00 m²|70,00% térreo e 1º pav.' && sem === '50,00%' && !indicesDaZona('Z4').toFachada,
                'TO com fachada ativa: ' + com + ' · sem: ' + sem);
            Object.entries(c0).forEach(([id, v]) => { $(id).value = v; }); calcularTudo();
        }
        // largura das camadas: a alça muda a variável da largura (com limites) e o duplo clique volta ao padrão
        {
            larguraCamadas(500); const l1 = $('sig').style.getPropertyValue('--sig-camadas-l'); larguraCamadas(100); const l2 = $('sig').style.getPropertyValue('--sig-camadas-l');
            $('sig-alca-camadas').dispatchEvent(new MouseEvent('dblclick')); const l3 = $('sig').style.getPropertyValue('--sig-camadas-l');
            ok(l1 === '500px' && l2 === '240px' && l3 === '' && !!$('sig-alca-camadas'), 'camadas: largura ajustável (' + [l1, l2, l3 || 'padrão'].join(' → ') + ')');
        }
        // Imóvel: ficha à esquerda (cabe o maior endereço do cadastro) e mapa à direita; o botão do trilho leva o mapa para baixo
        {
            openTab('tab-basico'); await dorme(100);
            const e0 = $('inp-endereco').value, emb0 = document.body.classList.contains('mapa-embaixo');
            mapaEmbaixo(false); $('inp-endereco').value = 'RODOVIA ANEL RODOVIARIO RADIALISTA EDGAR L. DE FARIAS, 6895';
            const cols = () => getComputedStyle(document.querySelector('.imovel-split')).gridTemplateColumns.split(' ').length;
            const lado = cols(), cabe = $('inp-endereco').scrollWidth <= $('inp-endereco').clientWidth, fs = getComputedStyle($('inp-endereco')).fontSize;
            $('sig-b-posicao').click(); const baixo = cols(), pressed = $('sig-b-posicao').getAttribute('aria-pressed');
            mapaEmbaixo(emb0); $('inp-endereco').value = e0;
            ok(lado === 2 && cabe && fs === '12px' && baixo === 1 && pressed === 'true' && !document.querySelector('[data-acao-camada="exportar"]'),
                'Imóvel: mapa ao lado (' + lado + ' colunas, endereço cabe: ' + cabe + ', ' + fs + '), embaixo (' + baixo + '); camadas sem exportar na linha');
            openTab('tab-basico');
        }
        // categorias de uso, filtro duplo: vermelho = a zona não permite; roxo = a largura do viário não comporta
        {
            const c0 = coletarCampos();
            $('inp-bairro').value = 'TIRADENTES'; $('inp-area-lote').value = '1.000,00 m²'; $('inp-faixa-dominio').value = '8,00 m'; calcularTudo();
            const q = s => document.querySelectorAll('[id^="txt-uso-"] .' + s).length;
            const zona = q('uso-zona'), via = q('uso-via'), legZ = !$('leg-uso-zona').hidden, legV = !$('leg-uso-via').hidden;
            $('inp-faixa-dominio').value = '60,00 m'; calcularTudo(); const via60 = q('uso-via');
            ok(zona > 0 && via > 0 && legZ && legV && via60 === 0 && !document.querySelector('.uso-fail'),
                'categorias de uso: ' + zona + ' fora da zona (vermelho), ' + via + ' fora pela via de 8 m (roxo), ' + via60 + ' com 60 m');
            Object.entries(c0).forEach(([id, v]) => { $(id).value = v; }); calcularTudo();
        }
        // camadas abertas no Visualizador e fechadas no Imóvel; TERRENOS: alça da altura e, no mapa estreito, sem Origem e Perímetro
        {
            openTab('tab-visualizador'); await dorme(100); const noVis = !$('sig-camadas').hidden;
            openTab('tab-basico'); await dorme(100); const noImo = $('sig-camadas').hidden;
            mapaEmbaixo(false); $('terrenos-bloco').classList.add('aberto'); await dorme(100);
            alturaTerrenos(200); await dorme(50); const h = Math.round($('terrenos-bloco').getBoundingClientRect().height), alca = $('terrenos-alca').offsetHeight > 0;
            const larg = $('terrenos-bloco').clientWidth, cabe = document.querySelector('.terrenos-tabela').scrollWidth <= larg + 1;
            $('terrenos-alca').dispatchEvent(new MouseEvent('dblclick')); $('terrenos-bloco').classList.remove('aberto');
            ok(noVis && noImo && h === 200 && alca && (larg > 760 || cabe), 'camadas: abertas no Visualizador (' + noVis + '), fechadas no Imóvel (' + noImo + '); TERRENOS: altura ' + h + ' px, alça ' + alca + ', tabela cabe em ' + larg + ' px: ' + cabe);
        }
        // camada de bairros que não carrega (rede): o bairro não vira RURAL; aviso para analisar de novo
        {
            const c0 = coletarCampos(), fdc = feicoesDaCamada, ld = terrenos.find(t => t.analise && t.origem !== 'cadastro');
            if (ld) {
                $('inp-bairro').value = 'TIRADENTES';
                feicoesDaCamada = async (c, r) => { if (c.chave === 'LIM_BAIRROS' || c.chave === 'LIM_ZONA_EXPANSAO_URBANA') throw new Error('rede'); return fdc(c, r); };
                const fichaLd = ld.ficha; ld.ficha = null;
                await fichaPeloLocal(); feicoesDaCamada = fdc; ld.ficha = fichaLd;
                const av = [...document.querySelectorAll('.aviso-acao')].map(e => e.textContent).join(' ');
                ok($('inp-bairro').value === 'TIRADENTES' && /não foi possível ler as camadas de bairros/i.test(av), 'camada de bairros sem carregar: bairro mantido (' + $('inp-bairro').value + '), aviso para analisar de novo');
                document.querySelectorAll('.aviso-acao').forEach(e => e.remove());
            } else ok(true, 'camada de bairros sem carregar: sem terreno desenhado em análise neste ponto do teste (não testado)');
            Object.entries(c0).forEach(([id, v]) => { $(id).value = v; }); calcularTudo();
        }
        // cotas alinhadas com os lados: ângulo na tela entre -90 e 90 (texto nunca de cabeça para baixo); a da frente também gira
        {
            const g1 = anguloLado(L.latLng(0, 0), L.latLng(1, 1)), g2 = anguloLado(L.latLng(0, 1), L.latLng(0, 0)), g3 = anguloLado(L.latLng(0, 0), L.latLng(1, 0));
            const cotas = [...document.querySelectorAll('.leaflet-marker-pane .medida-lado > span, .leaflet-marker-pane .medida-frente > span')].map(e => e.style.getPropertyValue('--ang'));
            ok(Math.abs(g1 + 45) < 0.5 && g2 === 0 && Math.abs(Math.abs(g3) - 90) < 0.01 && cotas.every(v => /deg$/.test(v)),
                'cotas alinhadas: 45° → ' + g1.toFixed(1) + ', oeste → ' + g2 + ', norte → ' + g3 + ' · ' + cotas.length + ' cotas no mapa com ângulo');
        }
        // unir cotas: dois lados do lote em análise viram uma cota (a soma); salva e volta com o projeto; clique na unida separa
        {
            const antes = emAnalise(), c0 = coletarCampos();
            const tu = adicionarTerreno(L.polygon([[-20.4660, -54.5700], [-20.4660, -54.5690], [-20.46605, -54.5680], [-20.4670, -54.5680], [-20.4670, -54.5700]]), 'desenho', { nome: 'Unir cotas', silencioso: true });
            definirAnalise([tu], true); await dorme(100);
            const l0 = ladosTerreno[0], l1 = ladosTerreno[1], soma = fmtM(l0.comp + l1.comp);
            alternarModoUnir(true); clicarParaUnir(l0); clicarParaUnir(l1);
            const unida = document.querySelector('.medida-unida > span'), esc = [l0, l1].every(l => l.rotulo.getElement().classList.contains('cota-escondida'));
            const salvo = ladosParaSalvar(); cotasUnidas = []; recompor({ salvo }); await dorme(50);
            const voltou = !!document.querySelector('.medida-unida') && gruposUnidos().length === 1;
            clicarParaUnir(ladosTerreno[0]); const separou = !document.querySelector('.medida-unida') && !gruposUnidos().length;
            alternarModoUnir(false);
            ok(unida && unida.textContent === soma && esc && salvo.unidas && salvo.unidas.length === 1 && salvo.unidas[0].length === 2 && voltou && separou && !modoUnir,
                'unir cotas: ' + (unida ? unida.textContent : '-') + ' (= ' + fmtM(l0.comp) + ' + ' + fmtM(l1.comp) + '), cotas escondidas ' + esc + ', volta com o projeto ' + voltou + ', separa ' + separou);
            removerTerreno(tu, true); definirAnalise(antes, true); Object.entries(c0).forEach(([id, v]) => { $(id).value = v; }); calcularTudo();
        }
        // PERFIL POPULACIONAL: setores do IBGE no raio do lote; a cidade inteira dá o total do município (planilha: 786.797 e 898.100)
        {
            openTab('tab-populacao'); await carregarCenso(); await dorme(100);
            for (let i = 0; i < 200 && estudoPop.estado !== 'pronto' && estudoPop.estado !== 'sem-terreno'; i++) await dorme(100);
            calcularTudo();
            const cidade = turf.bboxPolygon([-55.5, -21.5, -53.5, -19.5]);
            const tot = ANOS_CENSO.map(a => Math.round(somarAno(a, cidade, false).v.POP_T));
            const E = estudoPop, linhaPop = [...document.querySelectorAll('#tb-pop tbody tr')].find(tr => tr.firstChild.textContent === 'População total');
            const cel = linhaPop ? [...linhaPop.children].map(td => td.textContent) : [];
            const ano = new Date().getFullYear() + REGRAS.CENSO.horizonte, esperado = E.anos ? fmt(Math.round(E.anos['2022'].v.POP_T * Math.pow(1 + REGRAS.CENSO.tmgcaPop, ano - 2022)), 0) : '';
            ok(tot[0] === 786797 && tot[1] === 898100 && E.estado === 'pronto' && E.anos['2022'].n > 0 && cel[2] === fmt(Math.round(E.anos['2022'].v.POP_T), 0) && cel[4] === esperado
                && CLIENTE.abas.indexOf('populacao') === CLIENTE.abas.indexOf('imovel') + 1 && map.getMinZoom() === 11 && map.getMaxZoom() === 22,
                'perfil populacional: cidade ' + tot.join(' / ') + '; raio: ' + (E.anos ? E.anos['2010'].n + ' e ' + E.anos['2022'].n + ' setores' : E.estado) + ', população ' + cel.slice(1, 5).join(' | ') + ' · zoom ' + map.getMinZoom() + ' a ' + map.getMaxZoom());
            // grupo CENSO - IBGE nas camadas; amostra (instrução soma 100%) e renda corrigida pelo IPCA; pirâmide com 11 faixas por sexo
            const gCenso = CAMADAS_ARVORE.find(g => g.grupo === 'CENSO - IBGE'), linhas = [...document.querySelectorAll('#tb-pop tbody tr')];
            const lin = t => linhas.find(tr => tr.firstChild.textContent.startsWith(t));
            const instr = ['25+ anos sem', '25+ anos fundamental', '25+ anos médio', '25+ anos superior'].map(t => parseBR(lin(t).children[2].textContent)).reduce((x, y) => x + y, 0);
            const ipcaOk = /outubro\/2026/.test(lin('Renda domiciliar per capita (R$ de').textContent) && lin('Renda domiciliar per capita (R$ de').children[2].textContent !== '-';
            ok(gCenso && gCenso.itens.map(c => c.chave).join() === 'IBGE_SETORES_2022,IBGE_SETORES_2010' && Math.abs(instr - 100) < 0.5 && ipcaOk
                && document.querySelectorAll('#pop-idades .pop-barra').length === 22 && document.querySelectorAll('#pop-kpis .pop-kpi').length >= 10 && document.querySelectorAll('#pop-comp-ocupacao svg').length === 2 && document.querySelectorAll('#pop-comp-instrucao .pop-pilha').length === 2,
                'censo: grupo ' + (gCenso ? gCenso.itens.map(c => c.rotulo).join(', ') : '-') + '; instrução 2022 soma ' + fmt(instr, 1) + '%; renda per capita IPCA ' + ipcaOk + '; pirâmide');
            // Perfil Empreendimento e Equipamentos (raio do Perfil): unidades no raio e as tabelas 4 e 5 do EIV (método do parecer PLANURB)
            $('inp-pop-uhs').value = '120'; openTab('tab-equipamentos'); await dorme(100); calcularTudo();
            for (let i = 0; i < 100 && eqpRaio.estado !== 'pronto'; i++) await dorme(100);
            calcularTudo(); openTab('tab-perfilemp'); calcularTudo();
            const P = (() => { const c = {}; chamar('calcular', c); return c.popProjeto; })();
            const def = P.c04, salas = Math.round(def / 25 * 100) / 100, area = Math.round(salas * 62 * 100) / 100;
            const fator = Math.trunc(3068.65 / 3228.84 * 10000) / 10000;
            ok(eqpRaio.itens.length > 0 && $('eqp-t4-salas-EMEI').textContent === fmt(salas, 2) && $('eqp-t4-area-EMEI').textContent === fmt(area, 2)
                && $('eqp-t5-fator').textContent === fmt(fator, 4) && document.querySelectorAll('#pe-kpis .pop-kpi').length === 5
                && CLIENTE.abas.slice(2, 5).join() === 'populacao,perfilemp,equipamentos' && ABAS_CADASTRO.find(a => a.chave === 'empreendimento').rotulo === 'Projeto',
                'equipamentos: ' + eqpRaio.itens.length + ' no raio; EMEI ' + def + ' crianças → ' + fmt(salas, 2) + ' salas, ' + fmt(area, 2) + ' m²; fator ' + fmt(fator, 4) + '; abas e Projeto');
            $('inp-pop-uhs').value = '';
            openTab('tab-basico'); calcularTudo();
        }
        // aba ANEXOS 8.1 E 8.2: as quatro tabelas da planilha, as notas e a linha da zona do imóvel em destaque
        {
            const c0 = coletarCampos(); $('inp-bairro').value = 'TIRADENTES'; calcularTudo();
            const tabs = document.querySelectorAll('#tab-anexos .anx-tabela').length, dest = [...document.querySelectorAll('#tab-anexos .anx-zona-imovel')].map(tr => tr.dataset.zona);
            const z1 = document.querySelector('#anx-tab-81 tr[data-zona="Z1"]').textContent;
            ok(tabs === 4 && dest.length === 4 && dest.every(z => z === zonaDoImovel().zona.toUpperCase()) && $('anx-notas-81').children.length === 4 && $('anx-notas-82').children.length === 10
                && /A1, A2/.test(z1) && /6,6/.test($('anx-notas-82').textContent) && CLIENTE.abas.indexOf('anexos') === CLIENTE.abas.indexOf('outorga') + 1 && CLIENTE.abas.indexOf('implantacao') === CLIENTE.abas.indexOf('empreendimento') + 1,
                'Anexos 8.1 e 8.2: ' + tabs + ' tabelas, zona do imóvel em destaque (' + dest.join(', ') + '), notas 8.1/8.2 = ' + $('anx-notas-81').children.length + '/' + $('anx-notas-82').children.length);
            Object.entries(c0).forEach(([id, v]) => { $(id).value = v; }); calcularTudo();
        }
        // grupo LIMITES na ordem invertida do QGIS; a camada de cima da lista fica por cima no mapa; opacidade só pela engrenagem
        {
            const lim = CAMADAS_ARVORE.find(g => g.grupo === 'LIMITES').itens.map(c => c.rotulo);
            ok(lim[0] === 'Imóveis' && lim[1] === 'Lotes' && lim[2] === 'Loteamentos' && lim[lim.length - 1] === 'Zona de Expansão Urbana', 'LIMITES: ' + lim.join(', '));
            // ficha própria dos imóveis: Identificação, Lote, Endereço (complemento junto) e Infraestrutura (selos, 4 por linha)
            const imv = CAMADAS_ARVORE.find(g => g.grupo === 'LIMITES').itens.find(c => c.chave === 'LIM_IMOVEIS');
            const fsI = await feicoesDaCamada(imv, [-54.5725, -20.4675, -54.569, -20.465]);
            const fI = fsI.find(f => valorDoCampo(imv, f, 'COMPLEMENT') && valorDoCampo(imv, f, 'ENDERECO')) || fsI[0];
            const fichaI = fichaFeicao(imv, fI), secI = [...fichaI.querySelectorAll('.ficha-secao-titulo')].map(e => e.textContent);
            const linhaEnd = [...fichaI.querySelectorAll('tr')].find(tr => tr.firstChild.textContent === 'Endereço');
            const chips = fichaI.querySelector('.ficha-chips'); $('sig-ident-corpo').appendChild(fichaI);     // na página, para o estilo valer
            const gtc = chips ? getComputedStyle(chips).gridTemplateColumns : '', colChips = !chips ? 4 : /^repeat\((\d+)/.test(gtc) ? +gtc.match(/^repeat\((\d+)/)[1] : gtc.split(' ').length; fichaI.remove();
            ok(imv.ordemSecoes.join() === 'Identificação,Lote,Valores IPTU 2026,Endereço,Infraestrutura' && secI.join() === imv.ordemSecoes.filter(s => secI.includes(s)).join() && secI.length >= 3
                && ['PROPRIETAR', 'INSCRICAO', 'CODLOTE', 'CIB', 'MATRICULA', 'ENDERECO', 'QUADRA', 'LOTE', 'BAIRRO'].every(k => imv.campos.includes(k)) && !imv.campos.includes('TAXACAO')
                && (!valorDoCampo(imv, fI, 'COMPLEMENT') || linhaEnd && linhaEnd.textContent.includes(valorDoCampo(imv, fI, 'COMPLEMENT')) && ![...fichaI.querySelectorAll('tr')].some(tr => tr.firstChild.textContent === 'Complemento'))
                && colChips === 4,
                'ficha do imóvel: ' + secI.join(', ') + ' · ' + imv.campos.length + ' campos · endereço: ' + (linhaEnd ? linhaEnd.lastChild.textContent : '-'));
            const ja = [...marcadas];
            ligarCamada('LIM_ZONA_EXPANSAO_URBANA', true, false); ligarCamada('LIM_BAIRROS', true, false);
            await Promise.all(['LIM_ZONA_EXPANSAO_URBANA', 'LIM_BAIRROS'].map(ch => camadasMapa[ch].pedidos.tudo)); await dorme(150);
            const r = camadasMapa.LIM_BAIRROS.passes[0].options.renderer, topo = r._drawLast && r._drawLast.layer;
            ok(topo && camadasMapa.LIM_BAIRROS.passes.some(p => p.hasLayer(topo)), 'sobreposição: Bairros (acima na lista) por cima da Zona de Expansão Urbana, mesmo ligada antes');
            const item = document.querySelector('#camadas-arvore input[data-camada="LIM_BAIRROS"]').closest('.camadas-item'), barra = item.querySelector('.camadas-opac');
            const fechada = barra.hidden; item.querySelector('[data-acao-camada=opac]').click(); const abriu = !barra.hidden;
            item.querySelector('[data-acao-camada=opac]').click();
            ok(fechada && abriu && barra.hidden, 'opacidade: camada marcada sem a barra; a engrenagem abre e fecha');
            ['LIM_ZONA_EXPANSAO_URBANA', 'LIM_BAIRROS'].filter(ch => !ja.includes(ch)).forEach(ch => ligarCamada(ch, false, false));
        }
        const grupos = CAMADAS_ARVORE.filter(g => g.grupo).map(g => g.grupo);
        ok(['LIMITES', 'LOUOS + PLANO DIRETOR', 'MOBILIDADE', 'EQUIPAMENTOS', 'SANEAMENTO'].every(g => grupos.includes(g)) && [...document.querySelectorAll('#camadas-painel input[data-camada]')].flatMap(i => i.dataset.camada.split(',')).length === listaCamadas().length,
            'árvore de camadas do QGIS: ' + grupos.join(', ') + ' (' + listaCamadas().length + ' camadas)');
        ligarCamada('LIM_BAIRROS', true); ligarCamada('LIM_LOTES', true); ligarCamada('EQP_SAUDE', true);
        for (let i = 0; i < 40 && !(camadasMapa.LIM_BAIRROS.vistos.size + camadasMapa.LIM_BAIRROS.passes[0].getLayers().length && camadasMapa.LIM_LOTES.vistos.size); i++) await dorme(150);
        ok(camadasMapa.LIM_BAIRROS.passes[0].getLayers().length === 74 && camadasMapa.LIM_LOTES.vistos.size > 0 && (preencherImpressao(), /Bairros/.test($('map-legenda').textContent) && !!$('map-legenda').querySelector('svg')),
            'camadas no mapa: bairros=' + camadasMapa.LIM_BAIRROS.passes[0].getLayers().length + ', lotes (ladrilhos)=' + camadasMapa.LIM_LOTES.vistos.size + ', saúde=' + camadasMapa.EQP_SAUDE.passes[0].getLayers().length);
        // imã do desenho nas camadas ligadas: só durante o desenho e só nas feições à vista
        {
            const dP = map.pm.Draw.Polygon, lista = () => { delete dP._snapList; dP._createSnapList(); return dP._snapList.length; };
            usarFerramenta('terreno'); const comIma = lista();
            imaNasCamadas(false); const semIma = lista();
            map.pm.disableDraw();
            const desligado = Object.values(camadasMapa).every(cm => cm.passes.every(p => p.getLayers().every(l => l.options.snapIgnore !== false)));
            ok(comIma > semIma + 10 && desligado && !imaCamadas, `imã nas camadas à vista durante o desenho (${comIma} feições; sem as camadas: ${semIma}); desligado ao terminar`);
        }
        // terreno desenhado: bairro (ou o lote do cadastro que coincide) pela posição no mapa
        {
            const local = await dadosDoLocal();
            ok(local && (local.lote || local.bairro), 'dados do local do terreno desenhado: ' + (local ? local.lote ? 'lote do cadastro ' + tituloFeicao(local.lote.c, local.lote.f) : 'bairro ' + local.bairro : 'nada'));
            $('inp-bairro').value = ''; await fichaPeloLocal(); await dorme(50);
            ok($('inp-bairro').value && /Pela posição no mapa/.test(document.body.textContent), 'terreno desenhado: BAIRRO preenchido pela posição (' + $('inp-bairro').value + ')');
            // trocar o lote em análise: o que o lote ANTERIOR pôs na ficha sai ou é trocado; o que foi mudado à mão fica
            aplicarFicha([['inp-proprietario', 'DONO DO LOTE ANTIGO', 'proprietário'], ['inp-inscricao', '99.99.999.999-9', 'inscrição'], ['inp-endereco', 'RUA DO LOTE ANTIGO', 'endereço'], ['inp-bairro', 'BAIRRO ANTIGO', 'bairro']]);
            $('inp-endereco').value = 'RUA DIGITADA';
            await fichaPeloLocal(); await dorme(50);
            ok($('inp-proprietario').value !== 'DONO DO LOTE ANTIGO' && $('inp-inscricao').value !== '99.99.999.999-9' && $('inp-bairro').value && $('inp-bairro').value !== 'BAIRRO ANTIGO'
                && (local.lote || $('inp-endereco').value === 'RUA DIGITADA'), 'novo lote em análise: ficha do lote anterior trocada (bairro ' + $('inp-bairro').value + ', proprietário "' + $('inp-proprietario').value + '", endereço digitado "' + $('inp-endereco').value + '")');
            ['inp-proprietario', 'inp-inscricao', 'inp-endereco', 'inp-quadra', 'inp-lote', 'inp-iptu', 'inp-ficha-cadastro'].forEach(id => { $(id).value = ''; });
            document.querySelectorAll('.aviso-acao').forEach(e => e.remove()); $('inp-bairro').value = ''; calcularTudo();
            // cadastro de imóveis: o Valor do imóvel (IPTU) vem do RS_TOTAL (valores IPTU 2026: RS_LOTE, RS_EDIF, RS_TOTAL)
            const cIm = camadasMapa.LIM_IMOVEIS && camadasMapa.LIM_IMOVEIS.c, valIm = { RS_LOTE: '21010.42', RS_EDIF: '172563.79', RS_TOTAL: '193574.21' };
            const fiIm = cIm ? fichaDoCadastro(cIm, { properties: { a: cIm.campos.map(n => valIm[n] || '') } }) : [];
            ok(cIm && ['RS_LOTE', 'RS_EDIF', 'RS_TOTAL'].every(n => cIm.campos.includes(n)) && fiIm.some(([id, v]) => id === 'inp-iptu' && v === MASKS.iptu(193574.21)),
                'cadastro de imóveis: campos RS_LOTE/RS_EDIF/RS_TOTAL; Valor do imóvel (IPTU) = RS_TOTAL (' + JSON.stringify(fiIm) + ')');
        }
        // exportar camada (abas/visualizador/exportar.js): SHP lido de volta pelo mesmo leitor da importação (shpjs), KML, KMZ e DXF
        {
            const shpB = await exportarCamada('LIM_BAIRROS', 'shp', 'tudo'), gj = await shp(await shpB.blob.arrayBuffer());
            const nomes = Object.keys(gj.features[0].properties);
            ok(shpB.n === 74 && gj.features.length === 74 && gj.features.every(f => /Polygon/.test(f.geometry.type)) && nomes.length === camadasMapa.LIM_BAIRROS.c.campos.length
                && gj.features.some(f => Object.values(f.properties).includes('AERO RANCHO')), 'exportar SHP: 74 bairros lidos de volta, com ' + nomes.join(', '));
            const kml = await exportarCamada('LIM_BAIRROS', 'kml', 'tudo'), camadaKml = omnivore.kml.parse(await kml.blob.text());
            ok(kml.nome === 'LIM_BAIRROS.kml' && camadaKml.getLayers().length === 74, 'exportar KML: ' + camadaKml.getLayers().length + ' feições lidas de volta');
            const kmz = await exportarCamada('LIM_BAIRROS', 'kmz', 'tudo'), docKmz = await (await JSZip.loadAsync(await kmz.blob.arrayBuffer())).file('doc.kml').async('string');
            ok(kmz.nome === 'LIM_BAIRROS.kmz' && omnivore.kml.parse(docKmz).getLayers().length === 74, 'exportar KMZ (doc.kml dentro do ZIP)');
            const dxf = await exportarCamada('LIM_BAIRROS', 'dxf', 'tudo'), tDxf = new TextDecoder('windows-1252').decode(await dxf.blob.arrayBuffer());
            const xs = [...tDxf.matchAll(/\r\n10\r\n(\d+\.\d+)\r\n20\r\n(\d+\.\d+)/g)].map(m => [+m[1], +m[2]]).filter(([x]) => x > 0);
            ok(/AC1009/.test(tDxf) && (tDxf.match(/\r\nPOLYLINE\r\n/g) || []).length >= 74 && /EOF\r\n$/.test(tDxf) && /AERO RANCHO/.test(tDxf)
                && xs.length && xs.every(([x, y]) => x > 700000 && x < 800000 && y > 7700000 && y < 7800000), 'exportar DXF: polilinhas em UTM 21S e rótulos');
            const pts = await exportarCamada('EQP_SAUDE', 'shp', 'tudo'), gjPts = await shp(await pts.blob.arrayBuffer());
            ok(gjPts.features.length === pts.n && gjPts.features.every(f => /Point/.test(f.geometry.type)), 'exportar SHP de pontos (Saúde): ' + pts.n);
            const lotesTela = await exportarCamada('LIM_LOTES', 'kml', 'tela');
            ok(lotesTela.n > 0 || /aproxime|Nenhuma/.test(lotesTela.erro || ''), 'camada grande pela área visível (' + (lotesTela.n || lotesTela.erro) + ')');
            // listas enormes (Imóveis da cidade): sem estourar a pilha do navegador em nenhum formato
            const muitas = Array.from({ length: 200000 }, (_, i) => ({ type: 'Feature', properties: { a: ['L' + i] },
                geometry: { type: 'Polygon', coordinates: [[[-54.6 + i * 1e-6, -20.4], [-54.6 + i * 1e-6, -20.39], [-54.59 + i * 1e-6, -20.39], [-54.6 + i * 1e-6, -20.4]]] } }));
            const cFake = { chave: 'TESTE', rotulo: 'Teste', campos: ['NOME'], regras: camadasMapa.LIM_BAIRROS.c.regras.slice(0, 1) };
            let semEstouro = true;
            try { escreverShp(5, muitas.map(f => f.geometry)); escreverDbf(atributosDaCamada(cFake), muitas); textoDxf(cFake, muitas.slice(0, 60000)); } catch (e) { semEstouro = e.message; }
            ok(semEstouro === true, 'exportar 200 mil feições sem estourar a pilha (SHP, DBF, DXF): ' + semEstouro);
            // camada grande inteira: baixa todos os ladrilhos e depois solta os que o mapa não usa
            const pequena = listaCamadas().filter(c => c.ladrilhos).sort((a, b) => a.ladrilhos.ids.length - b.ladrilhos.ids.length)[0];
            const antesLad = Object.keys(LADRILHOS_DADOS[pequena.chave] || {}).length; let passos = 0;
            const inteira = await exportarCamada(pequena.chave, 'kml', 'tudo', () => passos++);
            ok(inteira.n > 0 && passos >= 1 && Object.keys(LADRILHOS_DADOS[pequena.chave] || {}).length <= antesLad + Object.keys(camadasMapa[pequena.chave].pedidos).length,
                `camada grande inteira (${pequena.rotulo}, ${pequena.ladrilhos.ids.length} ladrilhos): ${inteira.n || inteira.erro} feições, memória solta depois`);
            // só a feição aberta no Identificar
            abrirIdentificar(L.latLng(-20.4697, -54.6201)); await dorme(50);
            const achado = identSig.achados.find(a => a.c.chave === 'LIM_BAIRROS');
            if (achado) identCamada = identSig.achados.indexOf(achado);
            const umaSo = await exportarCamada('LIM_BAIRROS', 'shp', 'feicao');
            ok(achado && umaSo.n === 1 && /^LIM_BAIRROS_.+\.zip$/.test(umaSo.nome), 'exportar só a feição do Identificar: ' + (umaSo.nome || umaSo.erro));
            abrirExportar(); await dorme(50);
            ok(document.querySelector('.dlg-exportar').open && $('exp-camada').options.length >= 3 && $('sig-b-arquivo').querySelector('.fa-file-import') && $('sig-b-exportar').querySelector('.fa-file-export'),
                'janela exportar: camadas do mapa; ícones importar (seta para dentro) e exportar (seta para fora)');
            // Lote em análise: no topo da lista; troca "Exportar" por "Incluir"; o limite (e a ZEIA e as vias, quando há) num ZIP só
            const opLote = $('exp-camada').options[0].value === EXPORTAR_LOTE;
            $('exp-camada').value = EXPORTAR_LOTE; notaExportar();
            const trocou = $('exp-area-campos').hidden && !$('exp-lote-campos').hidden;
            $('exp-camada').selectedIndex = 1; notaExportar();
            document.querySelector('.dlg-exportar').close();
            const rLote = await exportarCamada(EXPORTAR_LOTE, 'shp', 'tela', null, { limite: true, zeia: true, vias: true });
            const shpsLote = rLote.blob ? Object.keys((await JSZip.loadAsync(await rLote.blob.arrayBuffer())).files).filter(n => n.endsWith('.shp')) : [];
            // DXF: uma classe por layer, em até 31 caracteres (a camada encurta, a classe não)
            const cv = camadasMapa.LOUOS_HIERARQUIZACAO_VIARIA.c, fv = cv.regras.map((_, s) => ({ type: 'Feature', properties: { a: [], s }, geometry: { type: 'LineString', coordinates: [[-54.6, -20.4], [-54.59, -20.4]] } }));
            const layersV = [...textoDxf(cv, fv).matchAll(/\r\nLAYER\r\n2\r\n([^\r]+)/g)].map(m => m[1]);
            ok(opLote && trocou && shpsLote.includes('LOTE_EM_ANALISE.shp') && layersV.length === cv.regras.length + 1 && new Set(layersV).size === layersV.length && layersV.every(l => l.length <= 31),
                `exportar Lote em análise: ${shpsLote.join(', ') || rLote.erro}; DXF da Hierarquização com ${layersV.length - 1} classes em layers distintos`);
        }
        // a interface de SIG é a mesma no Imóvel: mapa dentro de #sig, camadas na coluna, sem tela cheia
        ok($('sig').parentNode.id === 'lugar-mapa-imovel' && $('bloco-mapa').parentNode.id === 'sig-lugar-mapa' && $('camadas-painel').parentNode.id === 'sig-lugar-camadas'
            && !document.body.classList.contains('sig-tela-cheia') && $('sig').offsetHeight > 400, 'imóvel com a interface de SIG (' + $('sig').offsetHeight + ' px)');
        // lote do cadastro (ficha de Lotes): vira terreno "Cadastro" e pode ser somado ao lote em análise
        const lotes = camadasMapa.LIM_LOTES.c, fLote = camadasMapa.LIM_LOTES.passes[0].getLayers()[0].feature, nTer = terrenos.length;
        analisarLoteDoCadastro(lotes, fLote, true); await dorme(50);
        const tLote = terrenos[terrenos.length - 1];
        ok(terrenos.length === nTer + 1 && tLote.origem === 'cadastro' && tLote.analise && emAnalise().length === 3 && /Cadastro/.test($('lista-terrenos').textContent),
            'lote do cadastro juntado ao lote em análise (' + tLote.nome + ', ' + emAnalise().length + ' em análise)');
        analisarLoteDoCadastro(lotes, fLote, true);
        ok(terrenos.length === nTer + 1, 'o mesmo lote do cadastro não entra duas vezes');
        // lote já em análise: a ficha mostra Tirar; o × do LOTE EM ANÁLISE tira sem apagar
        const fichaLote = fichaFeicao(lotes, fLote);
        ok(fichaLote.querySelector('[data-acao=tirar]') && !fichaLote.querySelector('[data-acao=juntar]'), 'ficha do lote em análise: Juntar vira Tirar');
        // ficha de Imóveis: ícone de copiar ao lado da inscrição, que copia só os números
        {
            const im = camadasMapa.LIM_IMOVEIS.c, a = im.campos.map(k => k === 'INSCRICAO' ? '05530140018' : k === 'PROPRIETAR' ? 'TESTE' : '');
            const fIm = { type: 'Feature', properties: { a, s: 0 }, geometry: { type: 'Polygon', coordinates: [[[-54.62, -20.47], [-54.619, -20.47], [-54.619, -20.471], [-54.62, -20.47]]] } };
            const b = fichaFeicao(im, fIm).querySelector('.ficha-copiar'), copiar0 = copiarTexto;
            let copiado = ''; copiarTexto = t => { copiado = t; };
            if (b) b.click();
            copiarTexto = copiar0;
            ok(b && b.closest('tr').textContent.includes('05.53.014.001-8') && copiado === '05530140018', 'ficha de Imóveis: copiar a inscrição só com os números (' + copiado + ')');
        }
        document.querySelector(`#lista-terrenos-total .lote-etiqueta[data-terreno="${tLote.id}"] button`).click();
        ok(!tLote.analise && terrenos.includes(tLote) && emAnalise().length === 2, '× do LOTE EM ANÁLISE tira o terreno (continua na lista)');
        alternarAnalise(tLote);
        alternarAnalise(tLote); terrenos.splice(terrenos.indexOf(tLote), 1); grupoTerrenos.removeLayer(tLote.layer); if (tLote.rotulo) rotulosTerrenos.removeLayer(tLote.rotulo); recompor(); renderTerrenos();
        // outro imóvel (arquivo novo / terreno novo depois de apagar o anterior): a ficha do anterior sai, também o digitado; Desfazer volta
        {
            const antes = emAnalise(), campos0 = coletarCampos();
            const tA = adicionarTerreno(L.polygon([[-20.470,-54.590],[-20.470,-54.586],[-20.473,-54.586],[-20.473,-54.590]]), 'desenho', { nome: 'Imóvel A', silencioso: true });
            analisarTerreno(tA); await dorme(300);
            [['inp-proprietario', 'DONO DO A'], ['inp-matricula', '47.744'], ['inp-venda', 'R$ 400,00'], ['inp-condicoes-negocio', 'PERMUTA']].forEach(([id, v]) => { $(id).value = v; });
            removerTerreno(tA);
            const tB = adicionarTerreno(L.polygon([[-20.480,-54.600],[-20.480,-54.596],[-20.484,-54.596],[-20.484,-54.600]]), 'desenho', { nome: 'Imóvel B', silencioso: true });
            analisarTerreno(tB); await dorme(300);
            const limpo = ['inp-proprietario', 'inp-matricula', 'inp-venda', 'inp-condicoes-negocio'].every(id => !$(id).value) && $('inp-area-lote').value === MASKS.area(tB.area);
            for (let i = 0; i < 40 && !document.querySelector('.aviso-acao'); i++) await dorme(100);
            const av = document.querySelector('.aviso-acao'), temDesfazer = !!av && /Desfazer/.test(av.textContent) && /Outro imóvel/.test(av.textContent);
            if (av) av.querySelector('button').click();
            ok(limpo && temDesfazer && $('inp-proprietario').value === 'DONO DO A' && $('inp-matricula').value === '47.744',
                'outro imóvel em análise: ficha do anterior limpa (também o digitado), área do novo; Desfazer devolve (' + [limpo, temDesfazer, $('inp-proprietario').value].join(', ') + ')');
            removerTerreno(tB, true); definirAnalise(antes, true); Object.entries(campos0).forEach(([id, v]) => { $(id).value = v; }); analiseAnterior = antes.map(t => t.id); calcularTudo();
        }
        // como o usuário: Analisar um lote do cadastro, apagá-lo e pôr um terreno desenhado em análise pela estrela: a ficha segue o novo lote
        {
            const antes = emAnalise(), campos0 = coletarCampos();
            analisarLoteDoCadastro(lotes, fLote, false); await dorme(50);
            const tC = terrenos.find(t => t.origem === 'cadastro' && t.analise), qd = $('inp-quadra').value, end = $('inp-endereco').value;
            const salvoC = terrenosParaSalvar().find(x => x.origem === 'cadastro') || {}, fichaSalva = salvoC.ficha;
            // ÁREA CADASTRO: a do lote clicado, no rótulo do lote (abaixo de ÁREA LOTE) e no projeto
            for (let i = 0; i < 80 && !document.querySelector('.medida-lote .rot-cadastro'); i++) await dorme(100);
            const rotC = (document.querySelector('.medida-lote span') || {}).textContent || '';
            ok(tC.areaCadastro > 0 && tC.areaCadastro === areaDoCadastro(lotes, fLote) && salvoC.areaCadastro === tC.areaCadastro
                && rotC.includes('ÁREA LOTE: ') && rotC.includes('ÁREA CADASTRO: ' + MASKS.area(tC.areaCadastro)),
                'ÁREA CADASTRO do lote clicado no rótulo e no projeto (' + rotC + ')');
            removerTerreno(tC);
            alternarAnalise(antes.find(t => t.origem !== 'cadastro'));
            for (let i = 0; i < 60 && $('inp-quadra').value === qd; i++) await dorme(50);
            ok(fichaSalva && fichaSalva.length === tC.ficha.length && qd && end && $('inp-quadra').value !== qd && $('inp-endereco').value !== end && $('inp-bairro').value,
                'lote do cadastro apagado, terreno desenhado em análise pela estrela: ficha trocada (quadra ' + qd + ' → "' + $('inp-quadra').value + '", endereço → "' + $('inp-endereco').value + '", bairro ' + $('inp-bairro').value + ')');
            document.querySelectorAll('.aviso-acao').forEach(e => e.remove());
            definirAnalise(antes, true); Object.entries(campos0).forEach(([id, v]) => { $(id).value = v; }); calcularTudo();
        }
        // grupo como no QGIS: desligar tira do mapa sem desmarcar; religar traz de volta só as marcadas
        ligarGrupo('LIMITES', false);
        const foraDoMapa = !map.hasLayer(camadasMapa.LIM_BAIRROS.grupo) && marcadas.has('LIM_BAIRROS') && !marcadas.has('LIM_DISTRITOS');
        ligarGrupo('LIMITES', true);
        ok(foraDoMapa && map.hasLayer(camadasMapa.LIM_BAIRROS.grupo) && !map.hasLayer(camadasMapa.LIM_DISTRITOS.grupo), 'grupo LIMITES desliga e religa só as marcadas');
        // quantidade de camadas marcadas na frente do nome do grupo
        const gLim = document.querySelector('#camadas-arvore .camadas-grupo[data-nome="LIMITES"]'), nLim = gLim.querySelectorAll('.camadas-item.marcada').length;
        ok(nLim > 0 && gLim.querySelector('.camadas-qtd-grupo').textContent === ` (${nLim})`, 'contagem no grupo: LIMITES' + gLim.querySelector('.camadas-qtd-grupo').textContent);
        // filtro (sem acento, pelo nome, grupo ou classe), mapa base no painel e conjunto TDC (polígonos + pontos numa linha)
        const visiveis = () => [...document.querySelectorAll('#camadas-arvore .camadas-item:not([hidden])')].length;
        $('camadas-filtro').value = 'saude'; filtrarCamadas(); const nSaude = visiveis();
        $('camadas-filtro').value = 'arterial'; filtrarCamadas(); const nClasse = visiveis();
        $('camadas-filtro').value = ''; filtrarCamadas();
        ok(nSaude === 1 && nClasse === 1 && visiveis() === document.querySelectorAll('#camadas-arvore .camadas-item').length, 'filtro de camadas (saúde=' + nSaude + ', classe arterial=' + nClasse + ')');
        trocarBase(1); const sat = baseMapa === 'Google Satélite' && map.hasLayer(basesMapa[1].camada) && !map.hasLayer(basesMapa[0].camada); trocarBase(0);
        ok(sat && !document.querySelector('.leaflet-control-layers'), 'mapa base no painel CAMADAS');
        const tdc = document.querySelector('#camadas-arvore input[data-camada*=","]');
        ok(tdc && tdc.dataset.camada.split(',').length === 2, 'TDC (Transferir): polígonos e pontos numa linha só');
        // ficha da feição por seções, transparência e rótulos no mapa
        const fArea = camadasMapa.LIM_LOTES.passes[0].getLayers().map(l => l.feature).find(f => +valorDoCampo(lotes, f, 'A_LOTE') > 0);
        const ficha = fichaFeicao(lotes, fArea), secoesFicha = [...ficha.querySelectorAll('.ficha-secao-titulo')].map(e => e.textContent);
        ok(/^QD .+ LT /.test(ficha.querySelector('.ficha-topo b').textContent) && secoesFicha.length >= 3 && /m²/.test(ficha.textContent) && ficha.querySelector('[data-acao=so]'),
            'ficha do lote: ' + ficha.querySelector('.ficha-topo b').textContent + ' (' + secoesFicha.join(', ') + ')');
        const cmB = camadasMapa.LIM_BAIRROS; cmB.op = 0.3; cmB.reestilizar(); const opB = cmB.passes[0].getLayers()[0].options.opacity; cmB.op = cmB.c.opacidade; cmB.reestilizar();
        ok(opB === 0.3, 'transparência da camada (bairros a 30%)');
        const itemLotes = document.querySelector('#camadas-arvore input[data-camada="LIM_LOTES"]').closest('.camadas-item');
        if (map.getZoom() < 17) { map.setZoom(17, { animate: false }); await dorme(300); }        // rótulos dos lotes: zoom 17 ou mais (o mapa ao lado da ficha é mais estreito)
        acaoDaCamada('rotulos', itemLotes); await dorme(400);
        const nRotulos = camadaRotulos.getLayers().length; acaoDaCamada('rotulos', itemLotes);
        ok(nRotulos > 0, 'rótulos dos lotes no mapa: ' + nRotulos + ' (mapa ' + map.getSize().x + 'x' + map.getSize().y + ', zoom ' + map.getZoom() + ', lotes ' + camadasMapa.LIM_LOTES.passes[0].getLayers().length
            + ', no mapa ' + map.hasLayer(camadasMapa.LIM_LOTES.grupo) + ', centros à vista ' + camadasMapa.LIM_LOTES.passes[0].getLayers().filter(l => map.getBounds().contains(l.getCenter())).length + ')');
        // logradouros: a ficha traz a largura do viário (D_MEDIA) e as do início, meio e fim
        ligarCamada('LIM_LOGRADOUROS', true);
        for (let i = 0; i < 40 && !camadasMapa.LIM_LOGRADOUROS.passes[0].getLayers().length; i++) await dorme(150);
        const fLog = camadasMapa.LIM_LOGRADOUROS.passes[0].getLayers().map(l => l.feature).find(f => valorDoCampo(camadasMapa.LIM_LOGRADOUROS.c, f, 'D_MEDIA'));
        const fichaLog = fLog ? fichaFeicao(camadasMapa.LIM_LOGRADOUROS.c, fLog).textContent : '';
        ok(/Largura do viário \(muro a muro\)[\d.,]+ m/.test(fichaLog) && /Largura no fim/.test(fichaLog), 'ficha do logradouro com as larguras: ' + fichaLog.slice(0, 90));
        fichaFeicao(camadasMapa.LIM_LOGRADOUROS.c, fLog).querySelector('[data-acao=largura]').click();
        ok($('inp-faixa-dominio').value === fmt(numeroDe(valorDoCampo(camadasMapa.LIM_LOGRADOUROS.c, fLog, 'D_MEDIA')), 2), 'largura do logradouro vai para LARGURA DO VIÁRIO: ' + $('inp-faixa-dominio').value);
        $('inp-faixa-dominio').value = '12,00'; schedule();
        ligarCamada('LIM_LOGRADOUROS', false);
        ['LIM_BAIRROS', 'LIM_LOTES', 'EQP_SAUDE'].forEach(ch => ligarCamada(ch, false));
        // 4) visualizador e volta
        ligarCamada('LIM_BAIRROS', true);
        openTab('tab-visualizador'); await dorme(150);
        ok($('sig').parentNode.id === 'tab-visualizador' && $('bloco-mapa').parentNode.id === 'sig-lugar-mapa', 'mapa no visualizador');
        // Visualizador em tela cheia: painel de camadas na coluna, opacidade fechada, Identificar no ponto, busca da cidade
        ok(document.body.classList.contains('sig-tela-cheia') && $('camadas-painel').parentNode.id === 'sig-lugar-camadas'
            && document.querySelector('#camadas-arvore input[data-camada="LIM_BAIRROS"]').closest('.camadas-item').querySelector('.camadas-opac').hidden,
            'visualizador SIG: camadas na coluna, opacidade fechada (abre pela engrenagem)');
        for (let i = 0; i < 30 && !camadasMapa.LIM_BAIRROS.passes[0].getLayers().length; i++) await dorme(150);
        abrirIdentificar(loteUniao.layer.getBounds().getCenter()); await dorme(50);
        ok(!$('sig-ident').hidden && identSig.achados.some(a => a.c.chave === 'LIM_BAIRROS') && $('sig-ident-corpo').querySelector('.ficha'),
            'identificar: ' + identSig.achados.map(a => a.c.rotulo).join(', '));
        // ferramentas no trilho: Distância e Área direto (com uma barra depois) e os grupos TERRENO e EDITAR; o grupo abre a linha
        // das ferramentas; as ferramentas funcionam como na barra do mapa
        const gruposSig = [...document.querySelectorAll('#sig-grupos .sig-grupo-botao')].map(b => b.textContent.trim());
        const diretos = [...document.querySelectorAll('#sig-grupos > .sig-direto')].map(b => b.dataset.ferramenta).join(',');
        document.querySelector('#sig-grupos .sig-grupo-botao').click();
        const linhaAberta = !document.querySelector('#sig-grupos .sig-ferramentas').hidden;
        document.querySelector('#sig-grupos [data-ferramenta=dist]').click();
        const emUso = document.querySelector('#sig-grupos [data-ferramenta=dist]').classList.contains('ativo') && document.querySelector('#sig-grupos .sig-ferramentas').hidden;
        document.querySelector('#sig-grupos [data-ferramenta=dist]').click();          // de novo: conclui/cancela o desenho
        ok(gruposSig.join(',') === 'TERRENO,EDITAR' && diretos === 'dist,area' && !!document.querySelector('#sig-grupos > .sig-direto[data-ferramenta=area] + hr')
            && linhaAberta && emUso && !map.pm.globalDrawModeEnabled(), 'trilho: ' + diretos + ' direto, barra, ' + gruposSig.join(', ') + ' (linha abre, Distância em uso marcada e fecha a linha)');
        await prepararBusca(); $('sig-busca').value = 'joel dibo'; await renderBusca();
        ok(CAMADAS_BUSCA.length > 1000 && buscaAchados.length && /JOEL DIBO/.test(buscaAchados[0][0]), 'busca: ' + CAMADAS_BUSCA.length + ' nomes; ' + (buscaAchados[0] || []).slice(0, 2).join(' · '));
        $('sig-busca').value = 'usf ana maria do couto'; await renderBusca(); const usf = buscaAchados[0];
        irParaBusca(usf); await dorme(50);
        ok(usf && usf[6] === 'EQP_SAUDE' && marcadas.has('EQP_SAUDE') && map.hasLayer(camadasMapa.EQP_SAUDE.grupo), 'busca liga a camada do resultado: ' + (usf ? usf[0] + ' → ' + usf[6] : 'nada'));
        // ícone da Saúde (marcador, não canvas): o clique nele abre o Identificar
        for (let i = 0; i < 30 && !camadasMapa.EQP_SAUDE.passes[0].getLayers().length; i++) await dorme(150);
        const icone = camadasMapa.EQP_SAUDE.passes[0].getLayers().find(l => l instanceof L.Marker);
        identSig = null; icone.fire('click', { latlng: icone.getLatLng() }); await dorme(50);
        ok(identSig && identSig.achados.some(a => a.c.chave === 'EQP_SAUDE'), 'clique no ícone da Saúde abre o Identificar: ' + (identSig ? identSig.achados.map(a => a.c.rotulo).join(', ') : 'não abriu'));
        ligarCamada('EQP_SAUDE', false);
        // Juntar e Analisar no visualizador ficam no mapa (o aviso leva ao Imóvel)
        const fJuntar = camadasMapa.LIM_LOTES.passes[0].getLayers()[1].feature, nJ = terrenos.length;
        analisarLoteDoCadastro(camadasMapa.LIM_LOTES.c, fJuntar, true); await dorme(50);
        const tJ = terrenos[terrenos.length - 1];
        ok(terrenos.length === nJ + 1 && tJ.analise && !$('tab-visualizador').classList.contains('hidden'), 'Juntar no visualizador continua no mapa');
        alternarAnalise(tJ); terrenos.splice(terrenos.indexOf(tJ), 1); grupoTerrenos.removeLayer(tJ.layer); if (tJ.rotulo) rotulosTerrenos.removeLayer(tJ.rotulo); recompor(); renderTerrenos();
        // FILTRO (filtro.js): bairros cujo nome contém "jardim" na camada inteira; lista, amarelo no mapa e Filtrados no EXPORTAR
        {
            $('sig-b-filtro').click(); await dorme(100);
            const C = k => document.querySelector(`#sig-filtro-corpo [data-flt="${k}"]`), mudar = (k, v) => { C(k).value = v; C(k).dispatchEvent(new Event('change', { bubbles: true })); };
            const bai = camadasMapa.LIM_BAIRROS.c, inteira = document.querySelector('#sig-filtro-corpo [name=flt-onde][value=tudo]');
            mudar('camada', 'LIM_BAIRROS'); mudar('campo', String(bai.campos.indexOf('BAIRRO'))); C('v1').value = 'jardim'; inteira.checked = true;
            C('filtrar').click(); for (let i = 0; i < 100 && /Procurando/.test(C('nota').textContent); i++) await dorme(100);
            const fs = filtroSig ? filtroSig.fs : [], identFechado = $('sig-ident').hidden;
            const todos = fs.length > 0 && fs.every(f => /JARDIM/.test(semAcento(valorDoCampo(bai, f, 'BAIRRO')).toUpperCase()));
            C('exportar').click(); await dorme(50);
            const filt = document.querySelector('.dlg-exportar [name=exp-area][value=filtro]'), expOk = filt && filt.checked && !filt.disabled;
            document.querySelector('.dlg-exportar').close();
            const numeros = [numeroDigitado('1.000'), numeroDigitado('12,5'), numeroDigitado('12.5')].join('|');
            C('limpar').click();
            ok(todos && identFechado && C('lista').children.length === 0 && !filtroSig && camadaFiltroMapa.getLayers().length === 0 && expOk && numeros === '1000|12.5|12.5',
                `filtro: ${fs.length} bairros com "jardim" (Identificar fechado; Filtrados no exportar=${expOk}; números ${numeros}); Limpar tira do mapa`);
            painelSig('filtro', false);
        }
        $('sig-busca').value = ''; $('sig-busca-res').hidden = true; ligarCamada('LIM_BAIRROS', false);
        openTab('tab-vagas'); await dorme(100);
        ok(!document.body.classList.contains('sig-tela-cheia'), 'sair do visualizador para outra aba tira a tela cheia (a página rola)');
        openTab('tab-basico'); await dorme(150);
        ok($('sig').parentNode.id === 'lugar-mapa-imovel' && !document.body.classList.contains('sig-tela-cheia'), 'mapa de volta no imóvel');
        // NÚMERO DE UHs sincronizado entre todas as abas (Perfil Populacional, Perfil Empreendimento, Imóvel, Projeto e Categoria de Uso)
        const uhsAntes = $('inp-uhs').value;
        $('inp-pop-uhs').value = '48'; $('inp-pop-uhs').dispatchEvent(new Event('input', { bubbles: true }));
        const dePop = $('inp-uhs').value === '48' && $('inp-uhs-imovel').value === '48' && $('cu-uhs').value === '48' && (!$('inp-pe-uhs') || $('inp-pe-uhs').value === '48');
        $('inp-uhs').value = '52'; $('inp-uhs').dispatchEvent(new Event('input', { bubbles: true }));
        const deEmp = $('inp-uhs-imovel').value === '52' && $('inp-pop-uhs').value === '52' && $('cu-uhs').value === '52' && (!$('inp-pe-uhs') || $('inp-pe-uhs').value === '52');
        ok(dePop && deEmp, 'NÚMERO DE UHs sincronizado: Perfil Populacional ↔ Perfil Empreendimento ↔ Imóvel ↔ Projeto ↔ Categoria de Uso');
        // caixa PDF das CARACTERÍSTICAS BÁSICAS: desmarcar a linha e a tabela do empreendimento inteira (caixa do cabeçalho)
        const marcar = (sel, v) => { const c = document.querySelector(sel); c.checked = v; c.dispatchEvent(new Event('change', { bubbles: true })); };
        const tabEmp = $('inp-categoria-uso').closest('.pdf-linhas');
        ok(document.querySelectorAll('.pdf-linhas [data-pdf]').length === 16 && document.querySelectorAll('.pdf-linhas [data-pdf]:checked').length === 16, 'caixa PDF: 16 linhas, todas marcadas (' + document.querySelectorAll('.pdf-linhas [data-pdf]').length + '/' + document.querySelectorAll('.pdf-linhas [data-pdf]:checked').length + ' ' + $('inp-pdf-fora').value + ')');
        marcar('[data-pdf="inp-venda"]', false); tabEmp.querySelector('[data-pdf-todas]').checked = false; tabEmp.querySelector('[data-pdf-todas]').dispatchEvent(new Event('change', { bubbles: true }));
        ok($('inp-pdf-fora').value === 'inp-venda,inp-categoria-uso,inp-uhs-imovel,inp-fachada-ativa' && $('inp-venda').closest('.ficha-linha').classList.contains('pdf-fora')
            && tabEmp.classList.contains('pdf-fora') && document.querySelector('[data-pdf-todas]').indeterminate, 'caixa PDF: desmarcadas=' + $('inp-pdf-fora').value);
        // ANÁLISE E COMENTÁRIOS: texto formatado, limpo (sem script / eventos), vai no projeto; caixa PDF do bloco
        const ed = $('analise-texto');
        ed.innerHTML = 'Texto <b>negrito</b><ol><li>um</li></ol><img src=x onerror="window.__x=1">'; ed.dispatchEvent(new Event('input'));
        ok($('inp-analise-comentarios').value === 'Texto <b>negrito</b><ol><li>um</li></ol>' && !document.querySelector('.analise-bloco').classList.contains('vazio') && document.querySelectorAll('#analise-barra button').length === 14 && document.querySelectorAll('#analise-barra select').length === 2 && document.querySelector('#analise-barra input[type=color]'),
            'análise e comentários: texto guardado limpo (' + $('inp-analise-comentarios').value + '), barra: fonte, tamanho, cor e 14 botões');
        // numeração seguida: listas separadas por marcadores e linhas em branco continuam (1, 2, 3); depois de um parágrafo com texto, recomeça
        const salvoAnalise = ed.innerHTML;
        ed.innerHTML = '<div>Texto</div><ol><li>A</li></ol><ul><li>a</li></ul><div><br></div><ol><li>B</li></ol><ul><li>b</li></ul><ol><li>C</li><li>D</li></ol><div>Outro texto</div><ol><li>E</li></ol>';
        ed.dispatchEvent(new Event('input'));
        const starts = [...ed.querySelectorAll('ol')].map(o => o.getAttribute('start') || '1').join(',');
        ok(starts === '1,2,3,1' && /<ol start="3">/.test($('inp-analise-comentarios').value), 'análise: numeração seguida entre as listas (' + starts + '), recomeça depois de texto');
        ed.innerHTML = salvoAnalise; ed.dispatchEvent(new Event('input'));
        marcar('[data-pdf="analise"]', false);
        ok(/analise/.test($('inp-pdf-fora').value) && document.querySelector('.analise-bloco').classList.contains('pdf-fora'), 'análise: caixa PDF desmarcada');

        // 5) salvar e abrir
        const texto = JSON.stringify(montarProjeto());
        const areaAntes = loteUniao.area;
        limparTerrenos(); renderTerrenos();
        await carregarProjeto(texto, null, 'teste.jsk'); await dorme(400);
        ok(terrenos.length === 3, 'reaberto: terrenos=' + terrenos.length);
        ok($('inp-uhs-imovel').value === '52', 'reaberto: NÚMERO DE UHs no Imóvel=' + $('inp-uhs-imovel').value);
        $('inp-uhs').value = uhsAntes; $('inp-uhs').dispatchEvent(new Event('input', { bubbles: true }));
        ok(emAnalise().length === 2 && Math.abs(loteUniao.area - areaAntes) < 0.01, 'reaberto: análise=' + emAnalise().length);
        ok(ladosTerreno.filter(l => l.frente).length === 1, 'reaberto: frentes=' + ladosTerreno.filter(l => l.frente).length);
        ok(terrenos.filter(t => !t.visivel).length === 1, 'reaberto: ocultos=' + terrenos.filter(t => !t.visivel).length);
        ok(!alterado, 'reaberto sem "alterações não salvas"');
        // botão Analisar (tabela TERRENOS): do Visualizador, só este terreno em análise e a análise completa; continua no Visualizador,
        // com o aviso "Ver no Imóvel"
        {
            const antes = emAnalise(), campos0 = coletarCampos(), alvo = terrenos.find(t => !t.analise);
            openTab('tab-visualizador'); await dorme(150);
            document.querySelector(`#lista-terrenos tr[data-terreno="${alvo.id}"] [data-acao=analisar]`).click(); await dorme(300);
            const av = document.querySelector('.aviso-acao'), cond = [!$('tab-visualizador').classList.contains('hidden') && $('tab-basico').classList.contains('hidden'),
                !!av && /Ver no Imóvel|Desfazer/.test(av.textContent), emAnalise().length === 1 && emAnalise()[0] === alvo, $('inp-area-lote').value === MASKS.area(alvo.area),
                map.getBounds().contains(alvo.layer.getBounds())];
            ok(cond.every(Boolean), 'botão Analisar: continua no Visualizador (aviso "Ver no Imóvel"), só ' + alvo.nome + ' em análise, ÁREA DO LOTE '
                + $('inp-area-lote').value + ' (' + cond.join(',') + (av ? ' "' + av.textContent.trim().slice(0, 80) + '"' : '') + ')');
            // menu RÓTULO (grupo EDITAR do trilho): caixas Cotas, Área polígono, Área cadastro e Área ZEIAs; desmarcar some do mapa
            const gEditar = [...document.querySelectorAll('.sig-grupo')].find(g => g.querySelector('[data-ferramenta=rotulos]'));
            gEditar.querySelector('.sig-grupo-botao').click(); gEditar.querySelector('[data-ferramenta=rotulos]').click(); await dorme(50);
            const menu = gEditar.querySelector('.sig-rotulo-menu'), caixa = id => menu.querySelector(`[data-rotulo=${id}]`);
            const trocar = (id, v) => { caixa(id).checked = v; caixa(id).dispatchEvent(new Event('change', { bubbles: true })); };
            const visivel = sel => [...document.querySelectorAll(sel)].some(e => getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none');
            const menuOk = !menu.hidden && menu.querySelectorAll('[data-rotulo]').length === 4 && [...menu.querySelectorAll('[data-rotulo]')].every(c => c.checked);
            trocar('cotas', false); await dorme(30);
            const semCotas = map.getContainer().classList.contains('sem-cotas') && !visivel('.medida-lado') && visivel('.medida-lote .rot-poligono');
            trocar('poligono', false); await dorme(30);
            const semPoligono = !visivel('.medida-lote .rot-poligono') && /poligono/.test(localStorage.getItem(CHAVE_ROTULOS_MAPA));
            trocar('cotas', true); trocar('poligono', true); await dorme(30);
            ok(menuOk && semCotas && semPoligono && visivel('.medida-lado') && visivel('.medida-lote .rot-poligono') && !map.getContainer().classList.contains('sem-cotas'),
                'menu RÓTULO: 4 caixas; sem Cotas some só a cota; sem Área polígono some a linha ÁREA LOTE; marcar de novo volta (' + [menuOk, semCotas, semPoligono].join(',') + ')');
            abrirGrupoSig(null, false);
            await dorme(800); document.querySelectorAll('.aviso-acao').forEach(e => e.remove());
            definirAnalise(antes, true); Object.entries(campos0).forEach(([id, v]) => { $(id).value = v; }); calcularTudo();
            openTab('tab-basico'); await dorme(100);
        }
        ok($('inp-pdf-fora').value.split(',').length === 5 && !document.querySelector('[data-pdf="analise"]').checked && $('analise-texto').innerHTML === 'Texto <b>negrito</b><ol><li>um</li></ol>' && !document.querySelector('[data-pdf="inp-venda"]').checked && document.querySelector('[data-pdf="inp-projeto"]').checked
            && tabEmp.classList.contains('pdf-fora'), 'reaberto: caixas PDF desmarcadas=' + $('inp-pdf-fora').value);
        document.querySelectorAll('.pdf-linhas [data-pdf-todas]').forEach(c => { c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); });
        marcar('[data-pdf="analise"]', true); ed.innerHTML = ''; ed.dispatchEvent(new Event('input'));
        ok($('inp-pdf-fora').value === '' && !document.querySelector('.pdf-fora'), 'caixa PDF: todas de volta');
        // 5b) abas que usam os lados (recuos e implantação) com frente marcada
        for (const id of ['tab-empreendimento', 'tab-implantacao']) { openTab(id); await dorme(150); calcularTudo(); }
        ok(/gerador\/index\.html/.test($('im-ger-moldura').getAttribute('src') || ''), 'Estudo de Massas: abre o gerador ao abrir a aba');
        {   // Estudo de Massas = GERADOR DE VAGAS E BLOCOS (abas/implantacao/gerador, numa moldura; implantacao.js e gerador/js/ponte.js):
            // o projeto chega ao gerador (terreno, campos travados, regras e desenho da faixa do UP!), GERAR VAGAS (esforço
            // rápido) volta como resumo, quadro, desenho do relatório e estado; o estado reabre o resultado sem recalcular
            const g0 = $('inp-implantacao-gerador').value, i0 = $('inp-implantacao').value;
            openTab('tab-implantacao');
            let w = null;
            const temTerreno = () => { w = molduraGerador(); try { return gerPronto && w && w.eval('S.terreno.length') >= 3; } catch (e) { return false; } };
            for (let k = 0; k < 150 && !temTerreno(); k++) await dorme(100);
            const ev = t => w.eval(t), vagaL = w && w.document.querySelector('[data-p="vagaL"]'), porUH = w && w.document.querySelector('[data-b="vagasPorUH"]');
            ok(temTerreno() && !porUH && /visitantes/.test(w.document.getElementById('vagas-regra').textContent) && !vagaL.disabled && ev('numCampo')(vagaL) === REGRAS.IMPLANTACAO.vaga.largura && ev('aba') === 'blocos'
                && ev('MOTOR.REGRAS.FAIXA_ACUMULO.desenho.manobra') === REGRAS.FAIXA_ACUMULO.desenho.manobra
                && typeof w.desenhoAcumulo === 'function' && w.document.querySelector('[data-modo="desenhar"]').style.display === 'none',
                'gerador: abre em BLOCOS × VAGAS com o terreno do projeto (' + (w && ev('S.terreno.length')) + ' vértices), a regra das vagas exigidas da cidade, vaga sugerida, regras e desenho da faixa do UP!');
            ev("mudarAba('vagas')");
            w.document.querySelector('[data-p="esforco"]').value = 'rapido';
            // sem Workers (o motor calcula na página, o mesmo resultado) e esperando a promessa direto: no Edge sem janela o tempo
            // virtual corre na frente dos Workers, e esperar consultando o relógio gasta o orçamento de tempo dos testes seguintes (abrigo)
            ev('Worker = undefined');
            await ev('executar([frenteEfetiva()])');
            const n = ev('resultado && resultado.melhores[0] ? resultado.melhores[0].n : 0');
            for (let k = 0; k < 40 && !(IMPL.resumo && IMPL.resumo.vagas === n); k++) await dorme(100);
            ok(n > 0 && $('inp-implantacao-gerador').value.length > 500 && IMPL.resumo && IMPL.resumo.vagas === n
                && $('im-es-vagas').textContent === String(n) && $('im-ex-vagas').textContent !== '' && /^data:image\/svg\+xml/.test(($('im-ger-impressao').querySelector('img') || {}).src || '') && /<svg[^>]*viewBox="0 0 1000 700"/.test(gerSvg) && /class="vaga/.test(gerSvg),
                'gerador: GERAR VAGAS (rápido) = ' + n + ' vagas no quadro, no estado do projeto e no desenho do relatório');
            const estado = $('inp-implantacao-gerador').value;
            ev('resultado = null; cenarios = []; render();');
            carregarGerador();
            for (let k = 0; k < 30 && !ev('resultado'); k++) await dorme(100);
            ok(ev('resultado && resultado.melhores[0].n') === n && ev('!!(resultado.cen && resultado.cen.paraMundo)') && ev('cenarios.length') === 1 && $('inp-implantacao-gerador').value === estado,
                'gerador: reaberto do projeto com as ' + n + ' vagas, sem recalcular e sem mudar o estado');
            // LAZER E APOIO: cenários de 1 a 3 partes + a guarita; postos fora do bloco, sem se sobrepor; sem vagas, custo 0
            const lz = ev(`(() => { const R = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], lote = R(0, 0, 60, 40);
                const cens = MB.cenariosExtras({ lazer: 240, partesMax: 3, fixos: [{ nome: 'Guarita', cat: 'apoio', qtd: 1, w: 5, h: 5, L: 3, P: 3 }] });
                const bloco = R(0, 0, 30, 40), sob = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
                return cens.map(c => { const r = MB.posicionarExtras({ lote, estacionavel: lote }, null, [bloco], c.itens, { vagaL: 2.4, vagaC: 4.8 });
                    const area = r.itens.filter(i => i.tipo === 'lazer').reduce((s, i) => s + (i.r[2] - i.r[0]) * (i.r[3] - i.r[1]), 0);
                    return { k: c.k, n: r.itens.length, coube: r.coube, custo: r.custo, area: Math.round(area), foraDoBloco: r.itens.every(i => i.r[0] >= 30 - 1e-9),
                             semSobrepor: r.itens.every((i, x) => r.itens.every((j, y) => x === y || !sob(i.r, j.r))) }; }); })()`);
            ok(lz.length === 3 && lz.every((c, i) => c.k === i + 1 && c.n === i + 2 && c.coube && c.custo === 0 && Math.abs(c.area - 240) <= 2 && c.foraDoBloco && c.semSobrepor),
                'gerador: lazer em 1, 2 ou 3 partes + apoio, fora do bloco e sem se sobrepor ' + JSON.stringify(lz));
            // VAGAS EXIGIDAS pela regra da cidade (nucleo/vagas.js, a mesma conta do Projeto): 320 AP = 320 moradores + 16 visitantes;
            // 40 AP (até 50): sem visitantes
            const vx = ev('exigidasDe(320, parametrosBlocos().pb)'), vxUp = vagasExigidas(320);
            ok(vx.auto === 336 && vx.visitantes === 16 && vx.motos === vxUp.motos && vx.bikes === vxUp.bikes && vx.pcd === vxUp.pcd && ev('exigidasDe(40, parametrosBlocos().pb).auto') === 40,
                'gerador: vagas exigidas pela regra da cidade, a mesma do Projeto ' + JSON.stringify(vx));
            // MOTOS E BICICLETAS NO DESENHO: 23 motos = 2 fileiras de 12 (14,40 × 4,80) e 9 bicicletas = 1 fileira (10,80 × 2,40), postas
            // como o apoio; "só contadas": nenhum item
            const mbx = ev('itensMotosBikes(320, parametrosBlocos().pb)'), mbNao = ev("itensMotosBikes(320, { ...parametrosBlocos().pb, motos: 'nao' })");
            const cMB = ev("MB.cenariosExtras({ lazer: 0, fixos: [], motos: itensMotosBikes(320, parametrosBlocos().pb) })");
            const q = (x, y) => Math.abs(x - y) < 1e-9;
            ok(mbx.length === 2 && mbx[0].n === 23 && q(mbx[0].w, 14.4) && q(mbx[0].h, 4.8) && mbx[1].n === 9 && q(mbx[1].w, 10.8) && q(mbx[1].h, 2.4) && !mbNao.length
                && cMB.length === 1 && cMB[0].itens.length === 2 && cMB[0].itens.every(i => i.tipo === 'motos'),
                'gerador: motos e bicicletas no desenho (grupos de até 2 fileiras de 12, como o apoio) ' + JSON.stringify(mbx));
            // PcD e idoso pela regra da cidade sobre as vagas oferecidas (blocos × vagas: p.regraEsp no motor), 3 visitantes
            const esp = await ev(`(async () => { const p = { ...parametros(), esforco: 'rapido', regraEsp: { vis: 3, pcdMor: 0.03, pcdVis: 0.02, idosoVis: 0.05 } };
                const cen = MOTOR.cenario(S.terreno, frenteEfetiva(), p, S.obst), r = await MOTOR.gerar(cen, p, () => {}, { sinal: { cancelado: false } });
                const m = r.melhores[0]; return m ? { n: m.n, pcd: m.met.esp.pcd, idoso: m.met.esp.idoso } : null; })()`);
            ok(esp && esp.idoso === 1 && Math.abs(esp.pcd - (Math.ceil(Math.max(0, esp.n - 3) * 0.03 - 1e-9) + 1)) <= 1,
                'gerador: PcD e idoso pela regra sobre as vagas oferecidas (moradores 3% para cima, visitantes 2% e idoso 5%, mín. 1) ' + JSON.stringify(esp));
            // SIMULAÇÃO DESATUALIZADA: feita com outro lazer (ou antes dele), avisa para simular de novo
            const velha = ev(`(() => { const { pb, tipos } = parametrosBlocos(), s = { pb: { ...pb, extras: { ...pb.extras, lazer: pb.extras.lazer + 100 } }, tipos };
                return [simDesatualizada(s), simDesatualizada({ pb, tipos }), simDesatualizada({ pb: { ...pb, regraVagas: undefined, vagasPorUH: 1 }, tipos })]; })()`);
            ok(/lazer/.test(velha[0]) && velha[1] === '' && /regra antiga/.test(velha[2]), 'gerador: simulação desatualizada (lazer ou regra das vagas mudaram) ' + JSON.stringify(velha));
            // O QUADRO DO UP! DENTRO DO GERADOR (painel da direita) e a aba do tamanho da janela, sem rolar a página
            gerPainel = ''; renderEstudo();
            const painel = () => w.document.getElementById('up-painel');
            for (let k = 0; k < 30 && painel().hidden; k++) await dorme(100);
            ok(!painel().hidden && painel().querySelectorAll('.up-verif tbody tr').length === $('im-verificacao').rows.length && !!painel().querySelector('[data-up-acao="levar"]')
                && /MOTOS/.test(painel().textContent) && document.body.classList.contains('im-tela-cheia') && document.documentElement.scrollHeight <= innerHeight + 1
                && getComputedStyle($('im-dados')).display === 'none' && $('im-ger-moldura').getBoundingClientRect().bottom <= innerHeight + 1,
                `Estudo de Massas do tamanho da janela (${document.documentElement.scrollHeight} ≤ ${innerHeight}), o quadro do UP! dentro do gerador`);
            {   // RECUOS DOS BLOCOS mudados no painel do gerador voltam ao UP!
                const modo0 = $('inp-im-recuo-modo').value, sel = painel().querySelector('[data-up="inp-im-recuo-modo"]');
                sel.value = 'MANUAL'; sel.dispatchEvent(new w.Event('change'));
                for (let k = 0; k < 20 && $('inp-im-recuo-modo').value !== 'MANUAL'; k++) await dorme(50);
                const foi = $('inp-im-recuo-modo').value === 'MANUAL';
                $('inp-im-recuo-modo').value = modo0; $('inp-im-recuo-modo').dispatchEvent(new Event('change'));
                ok(foi, 'painel do gerador: RECUOS DOS BLOCOS vão ao campo do UP!');
            }
            $('inp-implantacao-gerador').value = g0; $('inp-implantacao').value = i0;
            MODULOS.implantacao.carregarCampos(); carregarGerador();
            // descarrega o gerador: a moldura dele divide o processo com as do PlantaLab (os testes do abrigo medem tempo)
            { const f = $('im-ger-moldura'), g = f.cloneNode(false); g.removeAttribute('src'); f.replaceWith(g); gerPronto = false; }
        }
        {   // correlações: altura e IE dos blocos da planta nos recuos (Projeto e Estudo de Massas); recuos manuais; faixa de acúmulo
            // espelhada entre o gerador e o Projeto; Outorga do tamanho da janela, colunas com rolagem própria
            const ed0 = edificioPlanta, alt0 = $('inp-altura-edif').value, div0 = $('inp-acumulo-divisa').value;
            // T+3 com 3 m de piso a piso: o piso do último pavimento fica a 9 m (PDDUA, Art. 38, § 1º: h = 9 + 3 = 12); IE = AC ÷ AO = 4
            edificioPlanta = { tipologias: [], uhs: 0, avisos: [], blocos: [{ id: 'x', nome: 'BLOCO_T', cat: 'res', altura: 12.12, pav: 4, ac: 1600, ao: 400, pisoUltimo: 9 }] };
            $('inp-altura-edif').value = '';
            const a = alturaH(), ie = ieParaRecuos();
            ok(a.h === 12 && a.deBloco === 'BLOCO_T' && ie.ie === (projetoIE || 4), `altura e IE da planta: h ${a.h} (piso do último pavimento 9 + 3, ${a.deBloco}), IE ${ie.ie} (${ie.origem})`);
            // IE por edificação (PDDUA, Anexo 1): a torre (1.200 ÷ 300 = 4) e o lazer (200 ÷ 200 = 1); o empreendimento todo daria 2,8
            const lz0 = [$('inp-lazer-construida').value, $('inp-lazer-ocupada').value];
            $('inp-lazer-construida').value = '200'; $('inp-lazer-ocupada').value = '200';
            const ies = iesDasEdificacoes(false, { edificacoes: [{ nome: 'Tipologia 01', ac: 1200, ao: 300 }] });
            $('inp-lazer-construida').value = lz0[0]; $('inp-lazer-ocupada').value = lz0[1];
            ok(ies.length === 2 && ies[0].ie === 4 && ies[1].nome === 'lazer' && ies[1].ie === 1, 'IE por edificação: ' + JSON.stringify(ies));
            // Estudo de Massas: viabilidade do arranjo (AC dos blocos da planta) e LEVAR AO PROJETO (UHs e vagas oferecidas)
            const c0 = implCtx, r0 = IMPL.resumo, campos0 = coletarCampos();
            implCtx = { ...c0, areaLote: 2000, zona: c0.zona || '', b: null, vagasVisExig: 3, vagasVisPcdExig: 1 };
            const v = viabilidadeDoArranjo({ tipos: [{ id: 'a', nome: 'A', n: 2 }] }, { tipos: [{ id: 'a', ac: 1600, ao: 400 }] });
            ok(v && v.ac === 3200 && v.ca === 1.6 && v.ie === 4 && v.ieNome === 'A', 'Estudo de Massas: viabilidade do arranjo (AC 3.200 m², CA 1,6, IE 4) ' + JSON.stringify(v && [v.ac, v.ca, v.ie]));
            IMPL.resumo = { vagas: 70, pcd: 3, idoso: 1, ap: 64 };
            levarAoProjeto();
            const of = k => $(`inp-vagas-${k}-ofer`).value;
            ok($('inp-uhs').value === '64' && $('inp-uhs-imovel').value === '64' && [of('morador-comum'), of('morador-pcd'), of('vis-comum'), of('vis-pcd'), of('vis-idoso')].join() === '65,2,1,1,1',
                'LEVAR AO PROJETO: 64 UHs e 70 vagas (moradores 65 + 2 PcD, visitantes 1 + 1 PcD + 1 idoso) ' + [of('morador-comum'), of('morador-pcd'), of('vis-comum'), of('vis-pcd'), of('vis-idoso')].join());
            implCtx = c0; IMPL.resumo = r0;
            Object.entries(campos0).filter(([id]) => /^inp-(uhs|vagas-)/.test(id)).forEach(([id, val]) => { $(id).value = val; });
            $('inp-uhs').dispatchEvent(new Event('input', { bubbles: true })); calcularTudo();
            edificioPlanta = ed0; $('inp-altura-edif').value = alt0;
            $('inp-im-recuo-modo').value = 'MANUAL'; $('inp-im-recuo-frente').value = '4'; $('inp-im-recuo-lateral').value = '2,5';
            const rm = recuosEstudo(), dm = dadosParaGerador();
            ok(rm.manual && rm.frente === 4 && rm.lateral === 2.5 && dm.campos['p:recuoFrente'] === 4 && dm.campos['b:recuoLateral'] === Math.max(2.5, REGRAS.IMPLANTACAO.afastamentoDivisaMin),
                'Estudo de Massas: RECUOS DOS BLOCOS manuais vão ao gerador');
            $('inp-im-recuo-modo').value = ''; $('inp-im-recuo-frente').value = ''; $('inp-im-recuo-lateral').value = '';
            espelharNoProjeto('p:divisa', 'VIA'); const espVia = $('inp-acumulo-divisa').value, de = dadosParaGerador().espelhados;
            espelharNoProjeto('p:pistasOpcao', '3'); const p3 = [$('inp-acumulo-pistas').value, $('inp-acumulo-pistas-n').value];
            espelharNoProjeto('p:pistasOpcao', '1,2'); const comparar = $('inp-acumulo-pistas').value;
            ok(espVia === 'VIA' && (!implCtx.acumuloFaixa || de['p:divisa'] === 'VIA') && p3.join() === 'N,3' && comparar === 'N',
                'faixa de acúmulo espelhada: divisa e pistas mudadas no gerador mudam no Projeto ("comparar" fica só no gerador) ' + JSON.stringify([espVia, de, p3]));
            $('inp-acumulo-divisa').value = div0; $('inp-acumulo-pistas').value = '1'; $('inp-acumulo-pistas-n').value = ''; calcularTudo();
            openTab('tab-outorga'); await dorme(200);
            const esq = document.querySelector('#outorga-oodc .ou-esq');
            ok(document.body.classList.contains('ou-tela-cheia') && document.documentElement.scrollHeight <= innerHeight + 1 && getComputedStyle(esq).overflowY === 'auto'
                && !!document.querySelector('#outorga-oodc .ou-alca') && getComputedStyle(document.querySelector('#outorga-oodc .ou-alca')).display === 'block',
                `Outorga do tamanho da janela: sem rolar a página (${document.documentElement.scrollHeight} ≤ ${innerHeight}), colunas com rolagem própria e alça`);
            openTab('tab-basico'); await dorme(100);
            ok(!document.body.classList.contains('ou-tela-cheia'), 'Outorga: fora dela a página volta a rolar');
        }
        // normas (leis/<cidade>/normas.js): toda regra e tabela citada existe; botão e janela
        const regraFalta = NORMAS.flatMap(n => n.regras.filter(r => !(r in REGRAS)));
        const tabelaFalta = NORMAS.flatMap(n => n.tabelas.filter(t => !DADOS_INDICE.includes(t + '.js')));
        ok(!regraFalta.length && !tabelaFalta.length, 'normas: regras e tabelas citadas existem' + (regraFalta.length || tabelaFalta.length ? ' (faltam: ' + [...regraFalta, ...tabelaFalta].join(', ') + ')' : ''));
        const itemSemRegra = NORMAS.flatMap(n => (n.itens || []).filter(i => i.regra && regraEm(i.regra) === undefined).map(i => i.regra));
        const valorFalha = NORMAS.flatMap(n => (n.itens || []).filter(i => valorDoItem(i) === 'não lido').map(i => n.id + ': ' + i.texto));
        const blocoSemNorma = Object.keys(REGRAS).filter(k => k !== 'PARECER' && !NORMAS.some(n => n.regras.includes(k)));
        ok(!itemSemRegra.length && !valorFalha.length && !blocoSemNorma.length, 'normas: itens com regra e valor; todo bloco de regras tem norma'
            + (itemSemRegra.length || valorFalha.length || blocoSemNorma.length ? ' (problema: ' + [...itemSemRegra, ...valorFalha, ...blocoSemNorma].join(', ') + ')' : ''));
        $('btn-normas').click(); await dorme(50);
        ok($('dlg-normas').open && $('dlg-normas').querySelectorAll('.norma').length === NORMAS.length && $('normas-qtd').textContent === String(normasARevisar().length), 'normas: janela com ' + NORMAS.length + ' normas, ' + normasARevisar().length + ' a revisar');
        $('dlg-normas').close();
        // vagas (Art. 38): visitantes e motos/bicicletas para baixo; faixa de acúmulo (AGETRAN) conferida com as cotas do ACUMULO.dxf
        {
            const uhsAntes2 = $('inp-uhs').value, put = (id, v) => { $(id).value = v; };
            put('inp-uhs', '50'); calcularTudo();
            const vis50 = $('calc-vagas-vis-total-exig').textContent;
            put('inp-uhs', '100'); calcularTudo();
            ok(vis50 === '0' && $('calc-vagas-vis-total-exig').textContent === '5' && $('calc-vagas-moto-exig').textContent === '7' && $('calc-vagas-bike-exig').textContent === '3',
                'vagas: 50 UHs sem visitante; 100 UHs = 5 visitantes, 7 motos, 3 bicicletas (' + [vis50, $('calc-vagas-vis-total-exig').textContent, $('calc-vagas-moto-exig').textContent, $('calc-vagas-bike-exig').textContent].join('/') + ')');
            put('inp-uhs', '51'); calcularTudo();
            const vis51 = ['total', 'comum', 'pcd', 'idoso'].map(k => $(`calc-vagas-vis-${k}-exig`).textContent).join('/');
            ok(vis51 === '2/0/1/1', 'visitantes com 51 UHs: total 2 = 1 PcD + 1 idoso, comum 0 (' + vis51 + ')');
            put('inp-uhs', '100'); calcularTudo();
            const pcd100 = [$('calc-vagas-morador-pcd-exig').textContent, $('calc-vagas-mb-total-exig').textContent];
            put('inp-vagas-morador-comum-ofer', '120'); put('inp-vagas-vis-comum-ofer', '30'); calcularTudo();     // PcD e idoso pelas oferecidas
            const pcdOfer = ['morador-pcd', 'vis-pcd', 'vis-idoso'].map(k => $(`calc-vagas-${k}-exig`).textContent).join('/');
            ok(pcd100.join('/') === '3/10' && pcdOfer === '4/1/1', 'PcD morador 3% para cima (100 → 3; 120 oferecidas → 4), visitante PcD 2% e idoso 5% de 30 oferecidas para baixo, mínimo 1 (1/1), motos+bicicletas 10 (' + pcd100.join('/') + ' • ' + pcdOfer + ')');
            put('inp-vagas-morador-comum-ofer', ''); put('inp-vagas-vis-comum-ofer', ''); calcularTudo();
            const ac = ['veiculos-exig', 'par-exig', 'comprimento-exig', 'comprimento-proj', 'veiculos-proj'].map(k => () => $('calc-acumulo-' + k).textContent);
            const ler = () => ac.map(f => f()).join('|');
            put('inp-vagas-morador-comum-ofer', '96'); put('inp-vagas-vis-comum-ofer', '4'); put('inp-acumulo-divisa', 'VIA'); calcularTudo();
            const simples = ler();
            put('inp-vagas-morador-comum-ofer', '444'); put('inp-vagas-vis-comum-ofer', '22'); put('inp-acumulo-pistas', '2'); calcularTudo();
            const dupla = ler();
            put('inp-acumulo-perp', '3'); put('inp-acumulo-par', '6'); calcularTudo();       // cenário B2: 2 × (6 paralelos + 3 perpendiculares) = 18
            const b2 = ler(), b2ok = ['st-acumulo-veiculos', 'st-acumulo-par', 'st-acumulo-perp'].every(id => $(id).classList.contains('st-ok'));
            put('inp-acumulo-perp', '4'); put('inp-acumulo-par', '3'); calcularTudo();         // 3 paralelos de 7 por pista: menos de 50%
            const menos50 = $('st-acumulo-par').classList.contains('st-fail');
            // 3 pistas (OUTRO NÚMERO): entrada 18 m em 2 rebaixos (+ 4,80 m entre eles), saída 9 m
            put('inp-acumulo-perp', ''); put('inp-acumulo-par', ''); put('inp-acumulo-pistas', 'N'); put('inp-acumulo-pistas-n', '3'); calcularTudo();
            const tres = [ler(), $('calc-acumulo-rebaixo-proj').textContent.replace(/\s+/g, ' ')].join('|');
            const svgAcu = $('acu-desenho').querySelector('svg'), carros = svgAcu ? svgAcu.querySelectorAll('.acu-car').length : 0;
            ok(tres === '14|4 POR PISTA|MÍN. 63,83 m|68,63 m|15|ENTRADA18,00 m (2 rebaixos)+SAÍDA9,00 m=TOTAL27,00 m' && !$('inp-acumulo-pistas-n').classList.contains('hidden')
                && carros === 15 && svgAcu.querySelectorAll('.acu-reb-e').length === 2 && /TESTADA OCUPADA 68,63 m/.test(svgAcu.textContent),
                'faixa de acúmulo com 3 pistas (rebaixos numa linha; esquema com ' + carros + ' veículos): ' + tres);
            put('inp-acumulo-pistas-n', '');
            ok(simples === '3|2 POR PISTA|MÍN. 36,23 m|36,23 m|3' && dupla === '14|6 POR PISTA|MÍN. 54,83 m|64,43 m|14' && b2 === '14|4 POR PISTA|MÍN. 54,83 m|64,43 m|18'
                && b2ok && menos50 && /OFERECIDAS/.test($('calc-acumulo-base').textContent),
                'faixa de acúmulo (ACUMULO.dxf): 100 vagas → ' + simples + ' • 466 vagas em 2 pistas → ' + dupla + ' • B2 → ' + b2);
            ['inp-vagas-morador-comum-ofer', 'inp-vagas-vis-comum-ofer', 'inp-acumulo-divisa', 'inp-acumulo-pistas', 'inp-acumulo-perp', 'inp-acumulo-par'].forEach(id => put(id, ''));
            put('inp-uhs', uhsAntes2); calcularTudo();
        }
        // abrigo de resíduos (TR S1002): 300 hab. x 1 kg; 64% orgânicos a 165 kg/m³ (3 dias) e 36% recicláveis a 55 kg/m³ (7 dias)
        const pop = $('inp-res-moradores'); pop.value = '300'; pop.dispatchEvent(new Event('input', { bubbles: true })); calcularTudo();
        ok($('calc-res-org-exig').textContent === '2,91 m²' && $('calc-res-rec-exig').textContent === '11,45 m²' && $('calc-res-org-vol').textContent === '3.491 L',
            'abrigo de resíduos (TR S1002): ' + $('calc-res-org-exig').textContent + ' + ' + $('calc-res-rec-exig').textContent);
        // altura máxima de empilhamento (padrão 1,20 m): 1,50 m dá área menor na mesma proporção (3.491 L ÷ 1,50 = 2,33 m²)
        ok($('inp-res-altura-util').value === '1.2' && $('calc-res-org-util').textContent === '1,20', 'altura máxima de empilhamento: padrão 1,20 m');
        $('inp-res-altura-util').value = '1.5'; calcularTudo();
        ok($('calc-res-org-exig').textContent === '2,33 m²' && $('calc-res-rec-exig').textContent === '9,16 m²' && $('calc-res-org-util').textContent === '1,50'
, 'altura de empilhamento 1,50 m entra na área exigida: ' + $('calc-res-org-exig').textContent + ' + ' + $('calc-res-rec-exig').textContent);
        $('inp-res-altura-util').value = '1.2'; calcularTudo();
        ok(/Portas ventiladas/.test($('info-abrigo-aberturas').textContent) && document.querySelector('#row-abrigo-residuos [data-info="info-abrigo-aberturas"]'), 'abrigo: janela "i" das aberturas');
        ok(document.querySelectorAll('#row-abrigo-residuos .res-validar').length === 2 && $('res-requisitos').children.length === REGRAS.RESIDUOS.requisitos.length, 'resíduos: aviso A VALIDAR e requisitos do TR');
        $('inp-res-org-larg').value = '2'; $('inp-res-org-comp').value = '1.5'; $('inp-res-rec-larg').value = '3'; $('inp-res-rec-comp').value = '4'; calcularTudo();
        ok($('inp-res-org-proj').value === '3' && $('inp-res-rec-proj').value === '12' && /3,00 m²/.test($('calc-res-org-area').textContent), 'abrigo: C × L = 3,00 m² e 12,00 m²');
        const quadro = $('calc-res-rec-area');
        ok(quadro.tagName === 'OUTPUT' && quadro.parentElement.classList.contains('res-dims') && /12,00 m² • 14\.400 L/.test(quadro.textContent),
            'abrigo: área e volume no terceiro quadro, ao lado de C × L, só leitura (' + quadro.textContent + ')');
        $('inp-res-org-vent').value = '0.15'; $('inp-res-rec-vent').value = '0.60'; calcularTudo();     // exigido: 0,20 (mínimo) e 12 ÷ 20 = 0,60
        ok($('calc-res-org-vent').textContent === '0,20 m²' && $('calc-res-rec-vent').textContent === '0,60 m²' && /✕/.test($('st-res-org-vent').textContent) && /✓/.test($('st-res-rec-vent').textContent),
            'abrigo: ventilação por compartimento (0,15 < 0,20 reprova; 0,60 = 1/20 de 12 m² aprova)');
        $('inp-res-org-vent').value = ''; $('inp-res-rec-vent').value = '';
        ok(!$('res-desenho') && !$('inp-res-modelo'), 'abrigo: sem o esboço do corte');
        ['org-larg', 'org-comp', 'rec-larg', 'rec-comp'].forEach(k => { $('inp-res-' + k).value = ''; });
        pop.value = ''; pop.dispatchEvent(new Event('input', { bubbles: true })); calcularTudo();
        // linha automática: todas as UHs do empreendimento (8 UHs) × 2 quartos = 24 hab.
        $('inp-uhs').value = '8'; calcularTudo();
        ok(tiposRes.auto && document.querySelector('[data-tu="0"]').value === '8' && $('inp-res-moradores').value === '24', 'abrigo: linha automática com as UHs do empreendimento (8 UHs × 2 quartos = 24 hab.)');
        document.querySelector('[data-tq="0:1"]').click(); calcularTudo();
        ok(tiposRes.auto && $('inp-res-moradores').value === '32', 'abrigo: + quarto na linha automática (8 × 4 = 32 hab.), UHs seguem o empreendimento');
        const u0 = document.querySelector('[data-tu="0"]'); u0.value = '2'; u0.dispatchEvent(new Event('input', { bubbles: true }));
        document.querySelector('[data-tmais]').click(); const u1 = document.querySelector('[data-tu="1"]'); u1.value = '1'; u1.dispatchEvent(new Event('input', { bubbles: true }));
        document.querySelector('[data-tq="0:-1"]').click(); document.querySelector('[data-tq="0:-1"]').click();   // 3 -> 1 quarto
        document.querySelector('[data-tq="1:1"]').click(); document.querySelector('[data-tq="1:1"]').click(); calcularTudo();   // 1 -> 3 quartos
        ok(!tiposRes.auto && $('inp-res-moradores').value === '8' && /^3 UHs/.test($('calc-res-soma-tipos').textContent) && !$('calc-res-uhs-tipos') && /difere das UHs do empreendimento/.test($('res-memoria').textContent),
            'abrigo: linhas manuais (2 de 1 quarto + 1 de 3 quartos = 8 hab.) e aviso da soma ≠ UHs');
        document.querySelector('[data-tauto]').click(); $('inp-uhs').value = ''; calcularTudo();
        // desenho do abrigo (abrigo.js): começa nas medidas digitadas; o desenho passa a valer quando o usuário mexe
        openTab('tab-empreendimento');
        const aw = $('res-plantalab').contentWindow, AS = () => aw.eval('S');
        for (let k = 0; k < 50 && typeof aw.loadDemo !== 'function'; k++) await dorme(100);
        $('inp-res-org-larg').value = '1.2'; $('inp-res-org-comp').value = '1'; $('inp-res-rec-larg').value = '2'; $('inp-res-rec-comp').value = '2';
        calcularTudo(); await dorme(1500);
        const cRec = () => AS().rooms.find(r => /Recicl/.test(r.name));
        ok(AS().rooms.length === 2 && Math.abs(cRec().pts[1].x - cRec().pts[0].x - 2.15) < 1e-6 && !abrigoDesenhado(), 'abrigo: editor nas medidas digitadas (sem virar desenho sozinho)');
        openTab('tab-basico'); await dorme(150); openTab('tab-empreendimento'); await dorme(300);
        const vw = aw.eval('view'), bb = aw.document.getElementById('lRooms').getBoundingClientRect(), sv = aw.document.getElementById('svg').getBoundingClientRect();
        ok(vw.z > 0.5 && Math.abs((bb.left + bb.right) / 2 - (sv.left + sv.right) / 2) < sv.width * 0.25, 'abrigo: desenho enquadrado ao abrir a aba (zoom ' + Math.round(vw.z * 100) + '%)');
        $('inp-res-org-larg').value = ''; $('inp-res-org-comp').value = ''; $('inp-res-rec-larg').value = ''; $('inp-res-rec-comp').value = '';
        const pop2 = $('inp-res-moradores'); pop2.value = '300'; pop2.dispatchEvent(new Event('input', { bubbles: true })); calcularTudo(); await dorme(1200);
        // sugestão: orgânicos 2,91 m² -> C 1,50 × L 1,95; recicláveis 11,45 m² -> L 1,95 × C 5,90 (cinza; a análise fica sem dados)
        const corg = () => AS().rooms.find(r => r.name === 'Orgânicos');
        ok($('inp-res-org-larg').placeholder === '1,50' && $('inp-res-org-comp').placeholder === '1,95' && $('inp-res-rec-larg').placeholder === '5,90' && $('inp-res-rec-comp').placeholder === '1,95'
            && Math.abs(corg().pts[2].y - corg().pts[1].y - 2.10) < 1e-6 && !/✓|✕/.test($('st-res-org').textContent), 'abrigo: sugestão em cinza desenha a planta (1,50 × 1,95 e 5,90 × 1,95) sem entrar na análise');
        pop2.value = ''; pop2.dispatchEvent(new Event('input', { bubbles: true }));
        $('inp-res-org-larg').value = '1.2'; $('inp-res-org-comp').value = '1'; $('inp-res-rec-larg').value = '2'; $('inp-res-rec-comp').value = '2'; calcularTudo(); await dorme(1200);
        cRec().pts[1].x += 0.5; cRec().pts[2].x += 0.5;                                            // o usuário alarga os recicláveis
        // calcularTudo: o recálculo que a planta agenda espera um quadro (requestAnimationFrame), irregular no Edge sem janela
        aw.eval("S.openings.push({id:'tela-org',type:'window',room:S.rooms[0].id,edge:0,t:0.5,w:0.6,ht:0.5,sill:1.6})"); aw.render(); await dorme(1800); calcularTudo();
        ok(abrigoDesenhado() && $('inp-res-rec-larg').value === '2.5' && $('inp-res-rec-larg').readOnly && $('inp-res-org-vent').value === '0.3' && $('inp-res-org-vent').readOnly,
            'abrigo: desenho → C = ' + $('inp-res-rec-larg').value + ' e ventilação ' + $('inp-res-org-vent').value + ' m² (janela 0,60 × 0,50)');
        // compartimento novo: conta como orgânicos (verde); trocado para Recicláveis no painel, soma nos recicláveis
        aw.eval("S.rooms.push({id:'c3',name:'Cômodo 3',pts:[{x:6,y:0},{x:7.15,y:0},{x:7.15,y:1.15},{x:6,y:1.15}],floor:'liso',h:2.8}); render()"); await dorme(1500);
        calcularTudo(); const comoOrg = $('calc-res-org-area').textContent, verde = aw.eval('corVerificacao')('c3') === '#16A34A';
        aw.eval("sel={kind:'room',id:'c3'}; render()"); await dorme(100);
        aw.document.querySelector('[data-ab-tipo="rec"]').click(); await dorme(1500); calcularTudo();
        ok(verde && /^2,20 m².*2 compartimentos/.test(comoOrg) && /^6,00 m².*2 compartimentos/.test($('calc-res-rec-area').textContent) && aw.eval('corVerificacao')('c3') === '#2563EB',
            'abrigo: compartimento novo conta como orgânicos (' + comoOrg + '); trocado para Recicláveis, soma (' + $('calc-res-rec-area').textContent + ')');
        aw.eval("S.rooms=S.rooms.filter(r=>r.id!=='c3'); sel=null; render()"); await dorme(1500);
        // botão direito no editor: o navegador não abre o menu dele (nem sobre o menu do PlantaLab)
        const evCtx = new MouseEvent('contextmenu', { bubbles: true, cancelable: true }); aw.document.getElementById('ctxMenu').dispatchEvent(evCtx);
        ok(evCtx.defaultPrevented, 'PlantaLab: botão direito sem o menu do navegador');
        // barra "Resíduo": sem seleção, começa a desenhar daquele uso; com seleção, muda o uso do compartimento; numeração dos nomes
        aw.eval("sel=null; render()"); aw.document.querySelector('[data-ab-ativo="rec"]').click();
        const ferramenta = aw.eval('tool');
        aw.eval("(() => { const r = {id:'c4', name:'Cômodo 9', pts:[{x:9,y:0},{x:10.15,y:0},{x:10.15,y:1.15},{x:9,y:1.15}], floor:'liso', h:2.8}; aoCriarComodo(r); S.rooms.push(r); setTool('select'); sel={kind:'room',id:'c4'}; render(); })()");
        const nomesRec = AS().rooms.filter(r => aw.eval('tipoAbrigoDe')(r) === 'rec').map(r => r.name).join(',');
        aw.document.querySelector('[data-ab-ativo="org"]').click();
        const nomesDepois = AS().rooms.map(r => r.name).join(',');
        aw.eval("S.rooms=S.rooms.filter(r=>r.id!=='c4'); sel=null; render()"); await dorme(1500);
        ok(ferramenta === 'rect' && nomesRec === 'Recicláveis 1,Recicláveis 2' && nomesDepois === 'Orgânicos 1,Recicláveis,Orgânicos 2' && AS().rooms.map(r => r.name).join(',') === 'Orgânicos,Recicláveis',
            'abrigo: barra desenha / muda o uso e numera só quando há dois (' + nomesRec + ' → ' + nomesDepois + ')');
        // porta com veneziana: a área de ventilação dela soma com a janela (0,30 + 0,10 = 0,40 m²)
        aw.eval("S.openings.find(o=>o.id==='porta-org').vent='0,10'; render()"); await dorme(1500); calcularTudo();
        ok($('inp-res-org-vent').value === '0.4', 'abrigo: porta ventilada soma na ventilação (0,30 + 0,10 = ' + $('inp-res-org-vent').value + ')');
        aw.eval("delete S.openings.find(o=>o.id==='porta-org').vent; render()"); await dorme(1500);
        // vértice novo no ponto da parede (botão direito): o retângulo vira polígono, a porta continua na parede; desfazer volta
        const vtx = aw.eval("(()=>{ const r=S.rooms.find(x=>x.abrigo==='org'), p=r.pts[0], q=r.pts[1], n=r.pts.length, temMenu=ctxItems.toString().includes('verticeNoPonto');"
            + " verticeNoPonto(r,{x:p.x+(q.x-p.x)*0.3,y:p.y+(q.y-p.y)*0.3+0.05}); const ok=r.pts.length===n+1&&!isRect(r)&&S.openings.filter(o=>o.room===r.id).every(o=>o.edge<r.pts.length);"
            + " undo(); return ok&&temMenu&&S.rooms.find(x=>x.abrigo==='org').pts.length===n; })()");
        await dorme(1500);
        ok(vtx === true, 'PlantaLab: botão direito → Adicionar vértice aqui (retângulo vira polígono; desfazer volta)');
        // parede ao lado de um vértice novo: sai em degrau (vértice repetido na ponta), sem entortar a vizinha; Shift = só H/V
        const degrau = aw.eval("(()=>{ snapshot(); const r=S.rooms.find(x=>x.abrigo==='org'); inserirVertice(r,0,0.5); const n=r.pts.length;"
            + " const d=edgeDrag(r,0,{x:0,y:0}); const rep=r.pts.length===n+1; r.pts[d.i].y-=0.5; r.pts[d.i+1].y-=0.5; limparRepetidos(r);"
            + " const ys=r.pts.map(p=>p.y), reto=r.pts.every((p,k)=>{ const q=r.pts[(k+1)%r.pts.length]; return Math.abs(p.x-q.x)<1e-6||Math.abs(p.y-q.y)<1e-6; });"
            + " const o=orto({shiftKey:true},1,0.2); undo(); return rep&&r.pts.length===n+1&&reto&&o[1]===0&&o[0]===1; })()");
        await dorme(1500);
        ok(degrau === true, 'PlantaLab: arrastar a parede ao lado de um vértice novo faz um degrau (paredes continuam retas); Shift trava H/V');
        ok($('res-planta-abrigo').querySelector('img[src^="data:image/svg+xml"]'), 'abrigo: planta desenhada no relatório');
        const projAbrigo = JSON.stringify(montarProjeto());
        await carregarProjeto(projAbrigo, null, 'abrigo.jsk'); await dorme(1500);
        ok(AS().rooms.length === 2 && cRec().pts[1].x - cRec().pts[0].x > 2.6 && $('inp-res-rec-larg').value === '2.5' && $('res-planta-abrigo').querySelector('img[src^="data:image/svg+xml"]'), 'abrigo: desenho volta ao reabrir o projeto');
        $('btn-abrigo-voltar').click(); await dorme(800);
        ok(!abrigoDesenhado() && !$('inp-res-rec-larg').readOnly && $('inp-res-rec-larg').value === '2.5' && !$('res-planta-abrigo').innerHTML, 'abrigo: voltar às medidas digitadas');
        ['org-larg', 'org-comp', 'rec-larg', 'rec-comp', 'org-vent', 'rec-vent'].forEach(k => { $('inp-res-' + k).value = ''; }); calcularTudo();
        openTab('tab-basico'); await dorme(100);
        ok(JSON.stringify([lerCoordenadas('748523,10 7733451,20'), lerCoordenadas('748523.1,7733451.2'), lerCoordenadas('1	748523,10	7733451,20')]) ===
           JSON.stringify([{ e: 748523.1, n: 7733451.2 }, { e: 748523.1, n: 7733451.2 }, { e: 1, n: 748523.1 }]), 'leitura UTM');
        ok(JSON.stringify(TABELAS_DD['dd-coords'].dividir('1	748523,10	7733451,20')) === '["748523,10","7733451,20"]', 'colagem UTM do Excel');
        // 6) impressão (sem abrir a janela) e exportações: o mapa longe do lote volta a enquadrá-lo
        map.setView([-20.40, -54.50], 15, { animate: false });
        preencherImpressao(); chamar('ajustarImpressao');
        const b = map.getBounds();
        ok(b.contains(loteUniao.layer.getBounds()), 'impressão enquadra o lote (só desenhado, sem KML)');
        document.body.classList.add('print-prep');
        const largPapel = $('bloco-mapa').getBoundingClientRect().width;
        ok(Math.abs(largPapel - 185.5 / 25.4 * 96) < 2, 'Preparando…: o mapa na largura do papel (' + Math.round(largPapel) + ' px), senão sai cortado e fora do centro');
        openTab('tab-populacao'); await dorme(300);
        map.setView([-20.40, -54.50], 15, { animate: false }); chamar('ajustarImpressao');
        const bPop = map.getBounds(), bTer = L.latLngBounds([]); terrenos.filter(t => t.visivel).forEach(t => bTer.extend(t.layer.getBounds()));
        const cLote = bTer.getCenter();                                         // o centro dos terrenos à vista, como no Imóvel
        ok(bPop.contains(loteUniao.layer.getBounds()) && (!camadaPopBounds || bPop.contains(camadaPopBounds)) && map.distance(map.getCenter(), cLote) < 30,
            'impressão pelo Perfil Populacional: centrada no lote, com a área de influência à vista (' + Math.round(map.distance(map.getCenter(), cLote)) + ' m do centro)');
        openTab('tab-basico'); await dorme(100); document.body.classList.remove('print-prep');
        ok(/^v\d+\.\d+/.test($('menu-versao').textContent) && document.querySelector('body > footer').textContent.includes($('menu-versao').textContent), 'versão no pé do menu: ' + $('menu-versao').textContent);
        // camadas no papel: cópia em SVG das feições à vista (o Chrome não imprimia o canvas nem a imagem dele); o canvas fica fora
        ligarCamada('LIM_BAIRROS', true, false); await camadasMapa.LIM_BAIRROS.pedidos.tudo; voltarCanvas(); chamar('ajustarImpressao');
        const svgImp = document.querySelector('#map-container .svg-impresso'), nPath = svgImp ? svgImp.querySelectorAll('path').length : 0, nCanvas = document.querySelectorAll('#map-container .leaflet-pane > canvas').length;
        ok(nPath > 0 && document.querySelectorAll('#map-container .canvas-trocado').length === nCanvas && getComputedStyle(svgImp).display === 'none',
            'impressão: camadas em SVG (' + nPath + ' traçados), canvas fora do papel; na tela a cópia não aparece');
        chamar('ajustarImpressao');
        ok(document.querySelector('#map-container .svg-impresso') === svgImp, 'impressão: a cópia em SVG do Preparando… é mantida no beforeprint');
        // legenda: só as camadas (e classes) à vista no mapa enquadrado
        ligarCamada('LIM_BAIRROS', true, false); ligarCamada('APA_CEROULA_ZONEAMENTO', true, false); await camadasMapa.APA_CEROULA_ZONEAMENTO.pedidos.tudo; await camadasMapa.LIM_BAIRROS.pedidos.tudo; await dorme(50); preencherImpressao();
        ok(/Bairros/.test($('map-legenda').textContent) && !/Ceroula/i.test($('map-legenda').textContent), 'legenda do PDF: só o que está à vista (Bairros sim, APA do Ceroula, longe do lote, não): ' + $('map-legenda').textContent.slice(0, 200) + ' / ligadas ' + camadasLigadas().map(c => c.chave).join(','));
        ligarCamada('APA_CEROULA_ZONEAMENTO', false, false); ligarCamada('LIM_BAIRROS', false, false);
        chamar('aposImpressao');
        ok(!document.querySelector('#map-container .svg-impresso, #map-container .canvas-trocado'), 'depois da impressão: a cópia sai e o canvas volta');
        window.baixarArquivo = () => log.push('kml baixado');
        exportarKml();
        // 7) desenho por descrição
        abrirDesenhoDescricao(); await dorme(50);
        ok(!!$('dd-segmentos').rows.length, 'janela de descrição');
        $('dlg-desenho').close();
        // 7b) planta (PlantaLab na aba COMPARTIMENTOS): cômodos viram compartimentos; salvar e reabrir
        openTab('tab-comodos'); await dorme(100);
        const pw = $('co-plantalab').contentWindow;
        const PS = () => pw.eval('S');                                          // S é let: não fica em window
        for (let k = 0; k < 50 && !(typeof pw.loadDemo === 'function' && pw.document.readyState === 'complete'); k++) await dorme(100);
        pw.addEventListener('error', e => erros.push('PLANTA ' + e.message + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno));
        // passo a passo (plantalab/js/passos.js): abre em Apartamentos; tipologia pela tabela, esquemática até mexer no desenho
        {
            const pd = pw.document, E = s => pw.eval(s);
            // passo Bloco (o primeiro): contorno + UHs por pavimento; com ele já se monta o Edifício e o resumo leva a forma
            const ordem = [...pd.querySelectorAll('#passos [data-passo]')].map(b => b.textContent.replace(/\s+/g, ' ').trim()).join(' | ');
            ok(E('PASSO') === 4 && pd.querySelectorAll('#tools .btn svg').length === 7 && !pd.getElementById('ptMais') && !!pd.querySelector('#passoTipos #blNovo') && /^1 ?Bloco \| 2 ?Apartamentos \| 3 ?Edifício \| 4 ?Conferir$/.test(ordem), 'planta abre no passo Bloco, com a barra inteira (7 ferramentas, sem Mais) e a lista de tipos à esquerda (' + ordem + ')');
            const pin = (id, v) => { const x = pd.getElementById(id); x.value = v; x.dispatchEvent(new Event('change')); };
            pin('blFormaL', '30'); await dorme(100); pin('blFormaP', '16'); await dorme(100); pin('blUhs', '8'); await dorme(100);
            const temContorno = E('blocoAtual().contorno.length') === 4 && Math.abs(E('area(blocoAtual().contorno)') - 480) < 1e-6
                && E('S.rooms.filter(r => r._blocoDe).length') === 1 && pd.querySelectorAll('#lBloco path').length === 2;      // cômodo editável + entorno
            E(`(() => { const r = S.rooms.find(x => x._blocoDe); snapshot(); inserirVertice(r, 0, 0.5); render(); })()`);   // vértice a mais, como num cômodo
            const voltou = E('blocoAtual().contorno.length') === 5 && Math.abs(E('area(blocoAtual().contorno)') - 480) < 0.01;
            // janela no contorno do bloco: fica guardada no bloco fora do passo e volta ao entrar
            E(`(() => { const r = S.rooms.find(x => x._blocoDe), { name, ...d } = OPEN_DEF.window; S.openings.push({ id: nid(), type: 'window', room: r.id, edge: 2, t: 0.5, ...d }); render(); })()`);
            E('irPasso(1)'); const guardada = E('blocoAtual().janelas.length') === 1 && !E("S.openings.some(o => o.room.startsWith('bl_'))");
            E('irPasso(4)'); const voltouJanela = E("S.openings.filter(o => o.room.startsWith('bl_')).length") === 1 && pd.querySelectorAll('#tools .btn svg').length === 7;
            ok(guardada && voltouJanela, 'passo Bloco: janela no contorno (guardada no bloco fora do passo, de volta ao entrar); barra com a janela');
            ok(temContorno && voltou, 'passo Bloco: contorno editado como cômodo (vértice novo volta ao bloco), com calçada e gramado em volta'
                + (temContorno && voltou ? '' : ' ' + JSON.stringify([temContorno, E('JSON.stringify(blocoAtual().contorno)'), E('S.rooms.filter(r => r._blocoDe).length'), pd.querySelectorAll('#lBloco path').length])));
            E('irPasso(2)'); pd.getElementById('ctNovo').click(); await dorme(200);
            const rp0 = pd.getElementById('edRep'); rp0.value = '5'; rp0.dispatchEvent(new Event('change')); await dorme(200);
            const ed0 = E('resumoEdificio()');
            ok(temContorno && E('S.floors[0].gen.bloco') === true && ed0.uhs === 40 && ed0.tipologias[0].aptos === 8 && ed0.tipologias[0].contorno.length === 5
                && Math.abs(ed0.tipologias[0].acTerreo - 480) < 1, `Edifício só com o bloco: 5 andares × 8 UHs = ${ed0.uhs}; área do andar ${ed0.tipologias[0].acTerreo} m²; forma com ${ed0.tipologias[0].contorno.length} vértices`);
            // tipo novo por padrão (térreo diferente): lista à esquerda, dois cômodos (tipo e térreo), o térreo ocupa o terreno; contorno tracejado em Apartamentos
            E('irPasso(4)'); E(`novoTipoBloco(${JSON.stringify({ nome: 'Residencial com térreo diferente', cat: 'res', L: 20, P: 12, uhsPav: 4, pavs: 5, terreo: { L: 24, P: 14 } })})`); await dorme(100);
            const cartoes = pd.querySelectorAll('#passoTipos [data-bl]').length, doisComodos = E("S.rooms.filter(r => r._blocoDe === blocoAtual().id).length") === 2;
            const chao = E("catalogoBlocos().find(c => c.nome === 'Residencial com térreo diferente')"), comTerreo = E("plantasDe(blocoAtual()).map(p => p.id).join()") === 'terreo,contorno' && !!pd.getElementById('blPlanta');
            // Tab depois de mudar um campo: o painel é refeito e o foco vai ao campo seguinte (não ao começo)
            const cu = pd.getElementById('blUhs'); cu.focus(); cu.dispatchEvent(new pw.KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
            cu.value = '6'; cu.dispatchEvent(new Event('change')); await dorme(80);
            E('render()'); await dorme(80);   // o painel refeito de novo (como na volta do Código de Obras) não tira o foco
            ok(pd.activeElement && pd.activeElement.id === 'blPe' && E('blocoAtual().uhsPav') === 6, 'painel: Tab depois de mudar um campo vai ao campo seguinte, mesmo com o painel refeito outra vez (' + (pd.activeElement && pd.activeElement.id) + ')');
            E('irPasso(1)'); const tracejado = pd.querySelectorAll('#lBloco path').length === E('S.blocks.filter(x => x.contorno).length') && E('S.blocks.length') === 2 && /pavimento Tipo \(desenhe/.test(pd.getElementById('lBloco').textContent) && E('pontosImaExtra().length') >= 8;   // todos os blocos e o ímã nas silhuetas
            ok(cartoes === 2 && doisComodos && comTerreo && chao && chao.L === 24 && chao.P === 14 && tracejado,
                'tipos de bloco: padrão com térreo diferente (lista à esquerda, tipo e térreo editáveis, o térreo ocupa o terreno); contorno do tipo tracejado em Apartamentos ' + JSON.stringify([cartoes, doisComodos, comTerreo, chao && [chao.L, chao.P], tracejado]));
            // pavimentos do bloco: padrão tipo A / tipo B (corte de 4 andares); garagem nova entra embaixo; o Edifício segue o corte
            // (andares numerados, cor por tipo); o Estudo de Massas recebe as UHs do corte; em Apartamentos, desenhar dentro do Tipo B
            E('irPasso(4)'); E(`novoTipoBloco(${JSON.stringify({ nome: 'Residencial tipo A / tipo B', cat: 'res', L: 20, P: 12, uhsPav: 4, terreo: { L: 20, P: 12 },
                plantas: [{ id: 'terreo', nome: 'Térreo', tipo: 'Térreo', uhs: 2 }, { id: 'contorno', nome: 'Tipo A', tipo: 'Tipo' }, { id: 'b', nome: 'Tipo B', tipo: 'Tipo', uhs: 3 }],
                pilha: [{ pl: 'terreo', rep: 1 }, { pl: 'contorno', rep: 1 }, { pl: 'b', rep: 1 }, { pl: 'contorno', rep: 1 }] })})`); await dorme(100);
            const bAB = E('blocoAtual().id'), nomesCorte = () => E("pilhaDe(blocoAtual()).map(e => plantaDe(blocoAtual(), e.pl).nome).join('/')");
            const corteAB = nomesCorte(), uhsAB = E('uhsDoBloco(blocoAtual())');
            pd.getElementById('blPlantaNova').click(); pd.querySelector('#side [data-np="Garagem"]').click(); await dorme(100);
            const comGaragem = nomesCorte(), linhasCorte = pd.querySelectorAll('#side .blAndar').length, garagemAberta = pd.getElementById('blPlNome').value;
            E('irPasso(2)'); await dorme(150);
            const ctTxt = [...pd.querySelectorAll('#passoTipos .ctPav b')].map(x => x.textContent.trim()).join(' / '), cores = [...pd.querySelectorAll('#passoTipos .ctPav')].map(x => x.dataset.pt).join();
            const catAB = E(`catalogoBlocos().find(c => c.id === '${bAB}')`), peGaragem = E(`(() => { const b = blk('${bAB}'), p = andaresDo(b)[0]; return roomsDe(p.common)[0].h; })()`);
            E('irPasso(1)'); await dorme(100);
            const opB = [...pd.querySelectorAll('#ptPlanta option')].find(o => o.textContent === 'Tipo B');
            if (opB) { pd.getElementById('ptPlanta').value = opB.value; pd.getElementById('ptPlanta').dispatchEvent(new Event('change')); await dorme(100); }
            const dentroB = /pavimento Tipo B \(desenhe/.test(pd.getElementById('lBloco').textContent);
            ok(corteAB === 'Térreo/Tipo A/Tipo B/Tipo A' && uhsAB === 13 && comGaragem === 'Garagem/Térreo/Tipo A/Tipo B/Tipo A' && linhasCorte === 5 && garagemAberta === 'Garagem'
                && ctTxt === '5º Pav. – Tipo A / 4º Pav. – Tipo B / 3º Pav. – Tipo A / 2º Pav. – Térreo / 1º Pav. – Garagem' && cores === 'Tipo,Tipo,Tipo,Térreo,Garagem'
                && catAB && catAB.uhs === 13 && catAB.pav === 5 && catAB.corte.length === 5 && Math.abs(peGaragem - 2.8) < 1e-9 && dentroB,
                'pavimentos do bloco (térreo, tipo A / tipo B, garagem): corte no Bloco, Edifício numerado e colorido, UHs no Estudo de Massas, Apartamentos dentro do Tipo B '
                + JSON.stringify([corteAB, uhsAB, comGaragem, linhasCorte, ctTxt, cores, catAB && [catAB.uhs, catAB.pav], peGaragem, dentroB]));
            // padrões BLOCO_1X (par espelhado de BLOCO_MEIO, _apoio/blocos.dxf) e BLOCO_MEIO: T+3, pé-direito 2,50; o 1X é o MEIO
            // mais o espelho encostado (o poço fecha entre eles, sem gramado no meio), nas áreas, no Edifício e no Estudo de Massas
            const resPad = E("PADROES_BLOCO.filter(p => p.cat === 'res').map(p => p.nome).join()");
            E("irPasso(4); novoTipoBloco(PADROES_BLOCO.find(p => p.nome === 'BLOCO_1X'))"); await dorme(100);
            const b1x = E('blocoAtual().id'), espelhoNaTela = pd.querySelectorAll('#lBloco path').length === E('S.blocks.length') * 2 + 1;
            const c1x = E(`catalogoBlocos().find(c => c.id === '${b1x}')`), a1x = E('areaDoPar(blocoAtual(), blocoAtual().contorno)');
            E('irPasso(2)'); await dorme(150);
            const h1x = E(`blockHeight(blk('${b1x}'))`), comuns1x = E(`andaresDo(blk('${b1x}')).map(p => p.common.length).join()`), tp1x = E('resumoEdificio()').tipologias.find(t => t.uhs === 32);
            const im1x = (() => { const s0 = edificioPlanta; edificioPlanta = { tipologias: [], uhs: 0, avisos: [], blocos: [c1x] };
                const o = blocosDaPlanta().tipos[0]; edificioPlanta = s0; return o; })();
            ok(resPad === 'BLOCO_1X,BLOCO_MEIO' && espelhoNaTela && c1x && Math.abs(c1x.L - 25.55) < 0.01 && Math.abs(c1x.P - 17.26) < 0.01 && c1x.aneis && c1x.aneis.length === 2
                && c1x.uhs === 32 && c1x.pav === 4 && c1x.grama === 1.5 && Math.abs(a1x - 366.34) < 0.05 && comuns1x === '2,2'
                && c1x.corte.map(e => e.nome + '×' + e.rep).join() === 'Térreo×1,Tipo×3' && Math.abs(c1x.altura - 12) < 0.01 && Math.abs(c1x.pisoUltimo - 8.1) < 0.01 && Math.abs(h1x.roof - 10.8) < 0.01 && Math.abs(h1x.total - 12) < 0.01
                && Math.abs(c1x.ac / c1x.ao - 4) < 0.01 && E("PADROES_BLOCO.find(p => p.nome === 'BLOCO_MEIO').grama") === 1.5 && tp1x && Math.abs(tp1x.acTerreo - 366.34) < 1
                && im1x && im1x.formas && im1x.formas.length === 2 && Math.abs(im1x.L - 25.55) < 0.01 && im1x.uh === 32 && Math.abs(im1x.e - 3) < 1e-9,
                'BLOCO_1X = dois BLOCO_MEIO espelhados, T+3 (térreo + 3 tipos, 2,70 de piso a piso, cobertura 10,80 + platibanda 1,20 = 12,00), MEIO com gramado de 1,50 (área, entorno do conjunto, Edifício e Estudo de Massas) ' + JSON.stringify([resPad, espelhoNaTela, c1x && [c1x.L, c1x.P, c1x.uhs, c1x.pav, c1x.altura, c1x.pisoUltimo], h1x, a1x, comuns1x, tp1x && tp1x.acTerreo, im1x && [im1x.L, im1x.uh, im1x.e]]));
            // padrão T+3 sem desenho à parte; bloco das versões 3.68-3.71 (térreo com forma própria igual à do tipo) vira um desenho só
            const formas1x = E(`plantasDe(blk('${b1x}')).filter(p => formaPropria(blk('${b1x}'), p.id)).length`);
            E(`BLOCO_SEL = '${b1x}'; irPasso(4)`); await dorme(100);
            const nome1x = E(`(S.rooms.find(r => r._blocoDe === '${b1x}') || {}).name`); E('irPasso(2)'); await dorme(100);
            const mig = E(`(() => { novoTipoBloco(PADROES_BLOCO.find(p => p.nome === 'BLOCO_MEIO')); const b = blocoAtual();
                b.terreo = b.contorno.map(p => ({ x: p.x + 40, y: p.y })); b.plantas = [{ id: 'terreo', nome: 'Térreo', tipo: 'Térreo', pe: 2.5 }, ...b.plantas.filter(p => p.tipo !== 'Térreo')];
                b.pilha = [{ pl: 'terreo', rep: 1 }, { pl: 'contorno', rep: 3 }]; render();
                const r = { terreo: !!b.terreo, corte: pilhaDe(b).map(e => plantaDe(b, e.pl).nome + '×' + e.rep).join(), uhs: uhsDoBloco(b), formas: plantasDe(b).filter(p => formaPropria(b, p.id)).length };
                S.floors = S.floors.filter(f => !b.floors.includes(f.id)); S.blocks = S.blocks.filter(x => x !== b); cleanGroups();
                BLOCO_SEL = '${b1x}'; PAV_SEL = null; render(); return r; })()`);
            ok(formas1x === 1 && nome1x === 'BLOCO_1X · Térreo e Tipo' && !mig.terreo && mig.corte === 'Térreo×1,Tipo×3' && mig.uhs === 16 && mig.formas === 1,
                'BLOCO_1X / MEIO: um desenho só no passo Bloco; bloco antigo com o térreo igual ao tipo convertido ' + JSON.stringify([formas1x, nome1x, mig]));
            // Edifício que segue o corte: ＋ Pavimento entra no corte e Excluir o tira do corte (antes o andar voltava)
            E(`window.confirm = () => true; BLOCO_SEL = '${b1x}'; validarPavSel()`); await dorme(50);
            const nCorte = () => E(`pilhaDe(blk('${b1x}')).length`), n0 = nCorte();
            E('novoPavimento()'); await dorme(100); const n1 = nCorte();
            E(`(() => { const fs = andaresDo(blk('${b1x}')); excluirPavimento(fs[fs.length - 1]); })()`); await dorme(150);
            const n2 = nCorte(), nAndares = E(`andaresDo(blk('${b1x}')).length`);
            ok(n1 === n0 + 1 && n2 === n0 && nAndares === n0, `Edifício: ＋ Pavimento entra no corte e Excluir o tira (${n0} → ${n1} → ${n2}; andares ${nAndares})`);
            // pé-direito de um pavimento sem cômodos (Organizar edifício): fica guardado no pavimento, não volta a 2,80
            const pdVazio = E("(() => { const p = { id: 'tpd', name: 'X', type: 'Tipo', rep: 1, units: [], common: [] }; mudarPavPD(p, 2.5); return pavPD(p); })()");
            ok(pdVazio === 2.5, 'pé-direito de pavimento sem cômodos guardado: ' + pdVazio);
            E('S.floors = []; S.blocks = []; S.rooms = S.rooms.filter(r => !r.auto); BLOCO_SEL = null; PAV_SEL = null; irPasso(1)'); await dorme(100);
            // Estudo de Massas: os tipos de apartamento da planta vão ao gerador (forma, UHs, entorno); lazer / apoio ficam no quadro
            const edSalvo = edificioPlanta, ret = (L, P) => [[0, 0], [L, 0], [L, P], [0, P]];
            edificioPlanta = { tipologias: [], uhs: 0, avisos: [], blocos: [
                { id: 'a', nome: 'Bloco A', cat: 'res', qtd: 0, contorno: ret(30, 16), L: 30, P: 16, uhsPav: 8, pav: 5, grama: 1, calcada: 1.2 },
                { id: 'b', nome: 'Bloco B', cat: 'res', qtd: 0, contorno: ret(20, 12), L: 20, P: 12, uhsPav: 4, pav: 4, grama: 1, calcada: 1.2 },
                { id: 'g', nome: 'Guarita', cat: 'apoio', qtd: 1, contorno: ret(3, 3), L: 3, P: 3, uhsPav: 0, pav: 1, grama: 0, calcada: 1 }] };
            const bp = blocosDaPlanta();
            ok(bp.tipos.map(t => t.nome + ':' + t.uh + ':' + t.e).join() === 'Bloco A:40:2.2,Bloco B:16:2.2' && bp.tipos[0].formas.length === 1
                && bp.outros.length === 1 && bp.outros[0].nome === 'Guarita' && bp.outros[0].qtd === 1,
                'Estudo de Massas: tipos de apartamento da planta para o gerador (UHs e entorno), guarita no quadro ' + JSON.stringify(bp.tipos.map(t => [t.nome, t.uh, t.e])));
            edificioPlanta = edSalvo;
            ok(E('PASSO') === 1 && pd.querySelectorAll('#tools .btn svg').length === 7, 'passo Apartamentos, com a barra inteira (7 ferramentas)');
            E("novaTipologia('2 quartos')"); await dorme(300);
            const sobre = E(`(() => { const rs = S.units[0].rooms.map(room).map(r => bbox(r.pts)); let n = 0; rs.forEach((a, i) => rs.slice(i + 1).forEach(b => {
                if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 1e-6 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 1e-6) n++; })); return n; })()`);
            ok(E('S.units[0].esq') === true && E('S.units[0].rooms.length') === 6 && sobre === 0 && pd.querySelectorAll('#side [data-linha]').length === 6, 'tipologia 2 quartos: 6 cômodos esquemáticos, sem sobreposição, na tabela');
            // escada no passo Apartamentos: fica selecionada e o painel mostra a forma (reta, patamar, L, U)
            E(`(() => { const st = blondel({ id: nid(), x: 20, y: 0, w: 1.2, h: 2.8, e: 0.175, rot: 0, dims: true }); aoCriarEscada(st); S.stairs.push(st); sel = { kind: 'stair', id: st.id }; render(); })()`);
            const escUH = E('S.stairs[0].unit') === E('TIPO_SEL') && !pd.querySelector('#side #ptNome')            // da tipologia aberta; o painel é só o da escada
                && E('sel && sel.kind') === 'stair' && !!pd.getElementById('sF') && pd.getElementById('sF').options.length === 6 && /Em:/.test(pd.getElementById('side').textContent);
            const visto = p => { E('irPasso(' + p + ')'); const g = pd.querySelector('#lStair [data-kind=stair]'); return pw.getComputedStyle(g).display !== 'none' && pw.getComputedStyle(pd.getElementById('lStair')).display !== 'none' && g.getBoundingClientRect().width > 0; };   // de fato na tela
            const vistas = [visto(1), visto(4), visto(1)].join();
            ok(escUH && vistas === 'true,false,true',
                'passo Apartamentos: escada da tipologia aberta, com o painel da forma; não aparece no passo Bloco (' + [escUH, vistas] + ')');
            E('S.stairs = []; sel = null; irPasso(1); render()');
            const q2 = E("S.rooms.find(r => r.name === 'Quarto 2').id"), li = pd.querySelector(`[data-k="${q2}|larg"]`);
            li.value = '2,00'; li.dispatchEvent(new Event('change')); await dorme(200);
            ok(Math.abs(E(`Math.min(medidasInt(room('${q2}')).w, medidasInt(room('${q2}')).h)`) - 2) < 1e-6 && E('S.units[0].esq') === true, 'largura pela tabela refaz o arranjo');
            E(`(() => { const r = room(S.units[0].rooms[0]); snapshot(); r.pts[1].x += 0.5; r.pts[2].x += 0.5; render(); })()`);
            ok(!E('S.units[0].esq'), 'mexeu no desenho: a tipologia passa a ser desenhada');
            for (let k = 0; k < 60 && !E('VERIF&&VERIF.porComodo[S.units[0].rooms[0]]'); k++) { if (pending) { pending = false; calcularTudo(); verificarAlteracao(); } await dorme(150); }   // rAF pode ficar parado no Edge sem janela
            E('sel={kind:"room",id:S.units[0].rooms[0]}; render()');
            ok(pd.querySelectorAll('#lOverlay circle').length === (E('VERIF.porComodo[S.units[0].rooms[0]].circulo') ? 1 : 0), 'círculo mínimo (Art. 113) no cômodo selecionado');
            // passo 2 (Edifício): pavimento por números, cópias da tipologia, corredor e núcleo; tipo ×3
            E('irPasso(2)'); pd.getElementById('ctNovo').click(); await dorme(200);
            const tA = E('tipologias()[0].u.id');
            pd.querySelector(`[data-n="${tA}|1"]`).click(); await dorme(200);
            pd.getElementById('ctNovo').click(); await dorme(200);
            const rp = pd.getElementById('edRep'); rp.value = '3'; rp.dispatchEvent(new Event('change')); await dorme(200);
            ok(E('S.floors.length') === 2 && E('S.floors.every(p => p.gen && p.units.length === 3 && p.common.length === 2)') && E('resumoEdificio().uhs') === 12,
                'passo 2: térreo + tipo ×3 com 3 UHs, corredor e núcleo (12 UHs no quadro)');
            ok(E('resumoComodos().length') === 6, 'Código de Obras só da tipologia (as cópias ficam fora)');
            // $() não pode devolver um elemento solto depois que o quadro foi remontado por innerHTML (destino das pendências)
            await dorme(300); const l1 = $('co-linha-1'); $('co-quadro').innerHTML += ''; renderQuadro();
            ok(l1 && !l1.isConnected && $('co-linha-1') && $('co-linha-1').isConnected, '$(): elemento recriado pelo quadro é buscado de novo');
            E(`(() => { snapshot(); alterarComodo(room('${q2}'), 'comp', '3,50'); render(); })()`);
            ok(E(`S.floors[1].units.map(unit).every(u => Math.abs(unitArea(u) - unitArea(unit('${tA}'))) < 1e-6)`), 'cópias acompanham a tipologia');
            E('render(); render()'); ok(E('S.floors.every(p => p.gen)'), 'pavimentos refeitos continuam montados por números nos redesenhos seguintes');
            ok(!/display:\s*none/.test(E('svgDaPlanta()')) && pd.querySelector('#lRooms > g[style*="none"]'), 'relatório no passo a passo: a planta inteira (a tela continua só com o pavimento)');
            E('irPasso(3)'); ok(!!pd.getElementById('cfLevar') && pd.getElementById('passoTipos').hidden, 'passo 3: Conferir com Levar ao Empreendimento');
            E('irPasso(0)'); ok(pd.getElementById('passos').hidden && pd.querySelectorAll('#tools .btn svg').length === 7 && pd.querySelectorAll('#tools .grpPorta .seta').length === 2 && pd.querySelectorAll('#tools .sep').length === 4, 'desenho completo: todas as ferramentas (portas com vão e escada com seta; janela simples)');
            // cota: clique no 1º ponto, o 2º segue o mouse (com ímã), clique no 2º grava; escada nasce na forma da seta (U com leque)
            const cotaClique = E(`(() => { const n = S.dims.length, sv = svg.getBoundingClientRect(), r = S.rooms[0], b = bbox(r.pts);
                const ev = (tipo, x, y) => { const px = sv.left + view.x + x * PX * view.z, py = sv.top + view.y + y * PX * view.z;
                  svg.dispatchEvent(new PointerEvent(tipo, { clientX: px, clientY: py, button: 0, bubbles: true, pointerId: 1 })); };
                setTool('measure'); ev('pointerdown', b.x0 + 0.3, b.y0 - 0.5); ev('pointerup', b.x0 + 0.3, b.y0 - 0.5);
                const meio = !!measure; ev('pointerdown', b.x1 - 0.3, b.y0 - 0.5); ev('pointerup', b.x1 - 0.3, b.y0 - 0.5);
                const ok = meio && S.dims.length === n + 1 && !measure; if (ok) { S.dims.pop(); } setTool('select');
                ESCADA_FORMA = { forma: 'U', leque: true }; setTool('stair'); ev('pointerdown', b.x1 + 3, b.y0 + 1); ev('pointerup', b.x1 + 3, b.y0 + 1);
                const st = S.stairs[S.stairs.length - 1], esc = st && st.forma === 'U' && st.leque === true; if (esc) { S.stairs.pop(); sel = null; }
                ESCADA_FORMA = { forma: 'reta', leque: false }; setTool('select'); render(); return [ok, esc].join(); })()`);
            ok(cotaClique === 'true,true', 'PlantaLab: cota por clique e clique (sem arrastar); escada na forma da seta (U com leque): ' + cotaClique);
        }
        pw.loadDemo(); await dorme(1200);                                       // exemplo: 7 cômodos, 1 varanda (área externa)
        // porta: o clique no meio da folha (dentro do cômodo) é do cômodo; só a faixa da parede pega a porta
        const PX = pw.eval('PX'), tela = (x, y) => { const m = pw.document.getElementById('world').getScreenCTM(); return { x: m.a * x * PX + m.c * y * PX + m.e, y: m.b * x * PX + m.d * y * PX + m.f }; };
        const porta = pw.eval("S.openings.find(o => o.type === 'door')"), G = pw.openingGeom(porta), nx = -G.e.uy * G.s, ny = G.e.ux * G.s;
        const naFolha = tela(G.c.x + nx * porta.w * 0.6, G.c.y + ny * porta.w * 0.6), naParede = tela(G.c.x, G.c.y);
        const alvo = p => pw.hitInfo({ target: pw.document.elementFromPoint(p.x, p.y) }) || {};
        ok(alvo(naFolha).kind !== 'opening' && alvo(naParede).kind === 'opening', 'porta: clique só na parede (folha=' + alvo(naFolha).kind + ', parede=' + alvo(naParede).kind + ')');
        // janela: centralizar e ímã no centro
        const jan = pw.eval("S.openings.find(o => o.type === 'window')");
        jan.t = 0.3; pw.centerOpening(jan); const centrada = pw.eval('isCentered')(jan);
        const q = pw.openSides(jan); jan.t = ((q.s0 + q.s1) / 2 + 0.06) / q.e.L; pw.snapCenter(jan); const grudou = pw.eval('isCentered')(jan);
        jan.t = ((q.s0 + q.s1) / 2 + 0.25) / q.e.L; pw.snapCenter(jan); const longe = !pw.eval('isCentered')(jan);
        pw.centerOpening(jan); pw.render();
        ok(centrada && grudou && longe, 'janela: centralizar e ímã no centro');
        const daPlanta = () => comodos.filter(c => c.planta);
        // cômodo "Abrigo de Resíduos - Orgânicos" na planta: medidas para o Empreendimento, fora do Código de Obras
        pw.eval("S.rooms.push({id:'abrigo-t',name:'Abrigo de Resíduos - Orgânicos',pts:[{x:8,y:0},{x:9.35,y:0},{x:9.35,y:1.65},{x:8,y:1.65}],floor:'liso',h:2.2}); render()");
        await dorme(1000); calcularTudo();
        ok(!comodos.some(c => /ABRIGO/.test(c.nome)) && $('inp-res-org-larg').value === '1.2' && $('inp-res-org-comp').value === '1.5' && $('inp-res-org-larg').readOnly,
            'abrigo desenhado na planta: C × L = ' + $('inp-res-org-larg').value + ' × ' + $('inp-res-org-comp').value + ' no Empreendimento');
        pw.eval("S.rooms=S.rooms.filter(r=>r.id!=='abrigo-t'); render()"); await dorme(1000); calcularTudo();
        ok(!$('inp-abrigo-planta').value && !$('inp-res-org-larg').readOnly, 'abrigo apagado da planta: campos voltam a ser digitados');
        ok(daPlanta().length === 6, 'planta → compartimentos=' + daPlanta().length);
        const wc = daPlanta().find(c => c.nome === 'BANHEIRO'), q1 = daPlanta().find(c => c.nome === 'QUARTO 1');
        ok(wc && /BANHEIROS/.test(chave(wc.classe)) && q1 && q1.perm === 'prolongada', 'classificação sugerida pelo nome');
        ok(q1 && q1.aberturas.length === 1 && q1.aberturas[0].larg === '1,50' && q1.portas[0].larg === '0,80', 'janela e porta da planta: ' + (q1 && q1.aberturas[0].larg));
        ok(q1 && Math.abs(q1.areaPlanta - 3.0 * 2.85) < 0.01 && q1.larg === '2,85', 'medidas na face interna: ' + (q1 && q1.larg + ' x ' + q1.comp));
        const salaQ1 = PS().rooms.find(r => r.name === 'Quarto 1'), janQ1 = PS().openings.find(o => o.room === salaQ1.id && o.type === 'window');
        janQ1.vent = '50%'; salaQ1.name = 'Quarto Casal'; pw.render(); await dorme(1000);
        const qc = daPlanta().find(c => c.nome === 'QUARTO CASAL');
        const QC = () => daPlanta().find(c => c.nome === 'QUARTO CASAL');           // a lista é recriada a cada mudança na planta
        ok(qc && QC().aberturas[0].vent === '50%', 'renomeado na planta; área ventilada vem da janela');
        // escadas: reta, com patamar, L e U (patamar ou leque): sempre n−1 pisos; o patamar conta 1, o leque 3 (L) ou 6 (U)
        const esc = (o) => pw.eval(`(() => { const st = blondel({ w: 1.2, h: 2.8, e: 0.175, rot: 0, x: 20, y: 5, ...${JSON.stringify(o)} }); const P = stairPlan(st);
            return { n: stairN(st), steps: P.steps.length, c: P.c, t1: P.t1, t2: P.t2, erro: P.erro, w: P.bb.x1 - P.bb.x0, h: P.bb.y1 - P.bb.y0 }; })()`);
        const formas = [{}, { forma: 'patamar' }, { forma: 'L' }, { forma: 'L', leque: true }, { forma: 'U' }, { forma: 'U', leque: true, giro: 'esq' }].map(esc);
        ok(formas.every(r => r.steps === r.n - 1 && !r.erro) && formas.map(r => r.c).join(',') === '0,1,1,3,1,6' && Math.abs(formas[4].w - 2.5) < 1e-6,
            'escadas: reta, patamar, L, L em leque, U e U em leque (' + formas.map(r => `${r.t1}+${r.c}+${r.t2}`).join(' | ') + ')');
        pw.eval("S.stairs.push(blondel({id:'esc-t',x:20,y:5,w:1.2,h:2.8,e:0.175,rot:90,dims:true,forma:'U',leque:true})); sel={kind:'stair',id:'esc-t'}; render()");
        ok(pw.document.querySelectorAll('[data-kind="stair"] path').length > 10 && pw.document.getElementById('sF').value === 'Ul', 'escada em U com leque desenhada e no painel (Tipo: U com leque)');
        // painel de porta / janela: janela é só janela (sem Tipo); porta troca só entre abrir, pivotante e correr
        const tiposPainel = pw.eval(`(() => { const r = S.rooms[0], mk = t => { const o = { id: nid(), type: t, room: r.id, edge: 0, t: 0.5, ...OPEN_DEF[t] }; delete o.name; S.openings.push(o); return o; };
            const j = mk('window'), d = mk('door'); sel = { kind: 'opening', id: j.id }; render(); const semTipo = !document.getElementById('oT');
            sel = { kind: 'opening', id: d.id }; render(); const ops = [...document.getElementById('oT').options].map(o => o.value).join();
            S.openings = S.openings.filter(o => o !== j && o !== d); sel = null; render(); return semTipo + '|' + ops; })()`);
        // escada do cômodo anda com ele (setas e arrasto); duplo clique na parede cria vértice; ímã na silhueta do bloco (passo Apartamentos)
        const escAnda = pw.eval(`(() => { const r = S.rooms[0], c = centroid(r.pts), st = blondel({ id: nid(), x: r3(c.x), y: r3(c.y), w: 1.2, h: 2.8, e: 0.175, rot: 0, room: r.id });
            S.stairs.push(st); sel = { kind: 'room', id: r.id }; const x0 = st.x; moveSel(1, 0); const ok = Math.abs(st.x - x0 - 1) < 1e-6; moveSel(-1, 0);
            S.stairs = S.stairs.filter(x => x !== st); sel = null; render(); return ok; })()`);
        ok(escAnda === true, 'escada do cômodo anda com ele (como portas e janelas)');
        // girar e espelhar o cômodo levam a escada dele junto
        const escGira = pw.eval(`(() => { const r = S.rooms[0], c = centroid(r.pts), st = blondel({ id: nid(), x: r3(c.x + 0.5), y: r3(c.y), w: 1.2, h: 2.8, e: 0.175, rot: 0, room: r.id });
            S.stairs.push(st); sel = { kind: 'room', id: r.id }; const x0 = st.x, y0 = st.y;
            rotateSel(); const girou = st.rot === 90; rotateSel(); rotateSel(); rotateSel(); const voltou = st.rot === 0 && Math.abs(st.x - x0) < 0.06 && Math.abs(st.y - y0) < 0.06;
            mirrorSel('h'); const espelhou = Math.abs(st.x - x0) > 0.5; mirrorSel('h');
            S.stairs = S.stairs.filter(x => x !== st); sel = null; render(); return [girou, voltou, espelhou].join(); })()`);
        ok(escGira === 'true,true,true', 'girar e espelhar o cômodo levam a escada junto (' + escGira + ')');
        const duploParede = pw.eval(`(() => { setTool('select'); const r = S.rooms[0]; sel = { kind: 'room', id: r.id }; render(); const n = r.pts.length;
            const pts0 = JSON.stringify(r.pts), abs0 = S.openings.filter(o => o.room === r.id).map(o => [o, o.edge, o.t]);   // volta sem trocar os objetos (outros testes os guardam)
            const undo = () => { room(r.id).pts = JSON.parse(pts0); abs0.forEach(([o, e, t]) => { o.edge = e; o.t = t; }); };
            const ln = document.querySelector('[data-wall="' + r.id + '|0"]'), b = ln.getBoundingClientRect(), x = b.left + b.width * 0.3, y = b.top + b.height / 2;
            for (let k = 0; k < 2; k++) for (const t of ['pointerdown', 'pointerup']) ln.dispatchEvent(new PointerEvent(t, { clientX: x, clientY: y, button: 0, bubbles: true, pointerId: 1 }));
            const ok = room(r.id).pts.length === n + 1; undo(); sel = null; render(); return ok; })()`);
        ok(duploParede === true, 'duplo clique na parede cria um vértice no ponto');
        ok(tiposPainel === 'true|door,pivot,slide,opening', 'painel: janela sem troca de tipo; porta entre abrir, pivotante, correr e vão (' + tiposPainel + ')');
        pw.eval("S.stairs=S.stairs.filter(s=>s.id!=='esc-t'); sel=null; render()");
        // porta de vidro (iluminação 50%): entra nas aberturas do compartimento, depois da janela, e soma na iluminação
        const portaQ = PS().openings.find(o => o.room === salaQ1.id && o.type === 'door'); portaQ.ilum = '50%'; pw.render(); await dorme(1500);
        const QCx = () => daPlanta().find(c => c.nome === 'QUARTO CASAL'), totIlum = avaliarAberturas(QCx()).total;
        ok(QCx().aberturas.length === 2 && QCx().aberturas[1].tipo === 'door' && Math.abs(totIlum - (1.5 * 1.2 + 0.8 * 2.1 * 0.5)) < 0.01,
            'porta de vidro soma na iluminação (1,80 + 0,84 = ' + fmt(totIlum) + ' m²)');
        delete portaQ.ilum; pw.render(); await dorme(1500);
        // painel da janela: área ventilada e "Tornar padrão"; painel lateral redimensionável
        pw.eval('sel={kind:"opening",id:"' + janQ1.id + '"}'); pw.render(); await dorme(100);
        const oV = pw.document.getElementById('oV');
        ok(oV && oV.value === '50%' && /= 0,90 m²/.test(pw.document.getElementById('oVInfo').textContent), 'janela: área ventilada no painel (50% de 1,50 × 1,20 = 0,90 m²)');
        // modelos: salvar com nome (confirmado), usar nas novas, aplicar e excluir (confirmado)
        janQ1.w = 1.0; pw.render(); await dorme(50);
        pw.document.getElementById('mNovo').click(); pw.document.getElementById('mNome').value = 'Janela do quarto'; pw.document.getElementById('mOk').click(); await dorme(50);
        const mJan = pw.eval("modelosDe('window')");
        pw.document.getElementById('mAtivo').click(); await dorme(50);
        const nova = pw.eval("({...OPEN_DEF.window, ...camposDoModeloAtivo('window')})");
        janQ1.w = 1.5; pw.render(); await dorme(50);
        const proprias = pw.document.getElementById('mSel').value === '';
        const mSel = pw.document.getElementById('mSel'); mSel.value = mJan[0].id; mSel.dispatchEvent(new Event('change')); await dorme(50);
        const aplicado = janQ1.w === 1.0;
        pw.document.getElementById('mDel').click(); pw.document.getElementById('mSim').click(); await dorme(50);
        ok(mJan.length === 1 && mJan[0].nome === 'Janela do quarto' && nova.w === 1.0 && nova.vent === '50%' && proprias && aplicado && !pw.eval("modelosDe('window')").length && !pw.eval("modeloAtivo('window')"),
            'modelos de janela: salvar com nome, nas novas, aplicar e excluir');
        janQ1.w = 1.5; pw.render();
        pw.eval('setSideW(480)'); const largura = pw.document.getElementById('side').getBoundingClientRect().width; pw.eval('setSideW(300)');
        ok(Math.abs(largura - 480) < 2, 'painel lateral alarga (480 px)');
        await dorme(800);
        // quadro, pintura na planta e bloco CÓDIGO DE OBRAS no painel do cômodo
        ok($('co-quadro').querySelectorAll('tr[data-co-linha]').length === 6, 'quadro: uma linha por compartimento');
        const serv = daPlanta().find(c => c.nome === 'ÁREA DE SERVIÇO');
        ok(serv && pw.eval('corVerificacao')(serv.planta) === '#DC2626' && pw.eval('corVerificacao')(wc.planta) !== '#DC2626', 'planta pintada pela situação');
        $('co-quadro').querySelector(`tr[data-co-linha="${comodos.indexOf(QC())}"]`).click(); await dorme(200);
        const coPerm = pw.document.getElementById('coPerm');
        ok(coPerm && pw.document.querySelector('#side .coTit'), 'linha do quadro seleciona o cômodo; painel com CÓDIGO DE OBRAS');
        coPerm.value = 'transitoria'; coPerm.dispatchEvent(new Event('change')); await dorme(300);
        ok(QC().perm === 'transitoria' && QC().classe === '' && !pw.document.getElementById('coClasse').disabled, 'permanência escolhida no painel chega ao UP');
        const vent = pw.document.querySelector('#side [data-vent="0"]');
        vent.value = '0,40'; vent.dispatchEvent(new Event('change')); await dorme(2500);
        ok(QC().aberturas[0].vent === '0,40' && janQ1.vent === '0,40', 'área ventilada digitada no bloco do cômodo vai para a janela (UP=' + QC().aberturas[0].vent + ', janela=' + janQ1.vent + ', na planta=' + PS().openings.find(o => o.id === janQ1.id).vent + ')');
        ok(pendenciasComodos().some(p => p.inp === 'co-linha-1'), 'pendência leva à linha do quadro');
        const projPlanta = JSON.stringify(montarProjeto());
        pw.eval('loadProject(emptyProject())'); await dorme(1000);
        ok(!daPlanta().length, 'planta vazia: sem compartimentos da planta');
        await carregarProjeto(projPlanta, null, 'planta.jsk'); await dorme(800);
        ok(PS().rooms.length === 7 && daPlanta().length === 6, 'reaberto: planta=' + PS().rooms.length + ' compartimentos=' + daPlanta().length);
        ok(!alterado, 'reaberto com planta sem "alterações não salvas"');
        // planta: grupos travados (pavimento › UH › cômodo) e o edifício no quadro de áreas do Empreendimento
        pw.eval(`(() => { const R = (x, y, n) => ({ id: nid(), name: n, pts: [{x, y}, {x: x + 4, y}, {x: x + 4, y: y + 5}, {x, y: y + 5}], floor: 'liso', h: 2.8 });
            const a = R(40, 0, 'Sala'), b = R(44, 0, 'Sala'); S.rooms.push(a, b); createUnit([a.id], 'UH A'); createUnit([b.id], 'UH B');
            createPav(S.units.slice(-2).map(u => u.id)); S.floors.at(-1).type = 'Tipo'; S.floors.at(-1).rep = 5; novoBloco([S.floors.at(-1).id]); sel = null; dentro = null; render(); })()`);
        await dorme(1200);
        const gA = pw.eval('S.rooms.find(r => r.name === "Sala" && r.pts[0].x === 40).id');
        const nivel1 = pw.eval(`alvoDoComodo('${gA}').kind`), dentroPav = pw.eval(`(entrarNoGrupo(alvoDoComodo('${gA}')), alvoDoComodo('${gA}').kind)`);
        const dentroUH = pw.eval(`(entrarNoGrupo(alvoDoComodo('${gA}')), alvoDoComodo('${gA}').kind)`); pw.eval('subirNivel(); subirNivel(); subirNivel()');
        ok(nivel1 === 'pav' && dentroPav === 'unit' && dentroUH === 'room' && !pw.eval('dentro'), 'planta: clique pega o pavimento, depois a UH, depois o cômodo; Esc sai');
        const edT = edificioPlanta && edificioPlanta.tipologias.find(t => t.pav === 5);
        ok(edT && edT.aptos === 2 && edT.uhs === 10 && Math.abs(edT.acTipo - 8.15 * 5.15) < 0.02, 'edifício da planta: ' + JSON.stringify(edT));
        const tpAntes = JSON.stringify(tipologias), uhsAntesPlanta = $('inp-uhs').value;
        usarPlanta();
        ok(tipologias.some(t => t.pav === '5' && t.aptos === '2') && $('inp-uhs').value === String(edificioPlanta.uhs) && /IGUAL À PLANTA/.test($('qa-planta').textContent),
            'PREENCHER COM A PLANTA: tipologias e UHs (' + $('inp-uhs').value + ')');
        tipologias = JSON.parse(tpAntes); renderTipologias(); $('inp-uhs').value = uhsAntesPlanta;
        await carregarProjeto(projPlanta, null, 'planta.jsk'); await dorme(800);
        openTab('tab-basico'); await dorme(100);
        // aba CONSULTA (CNPJ): com o fetch simulado (o teste não consulta a internet nem gasta créditos); a chave não vai no projeto
        if (typeof consultarCnpj === 'function') {
            const fetch0 = window.fetch, pedidos = [], guardado = ['up-consultas-cnpj', 'up-cnpja-chave', 'up-cnpja-opcoes'].map(k => [k, localStorage.getItem(k)]);
            const fixa = { updated: '2026-11-27T10:00:00Z', taxId: '00000000000191', head: true, status: { text: 'Ativa' }, statusDate: '2005-11-03',
                company: { name: 'EMPRESA <i>TESTE</i> SA', equity: 1000, nature: { id: 2062, text: 'Sociedade Empresária Limitada' }, simples: { optant: true, since: '2010-01-01' }, simei: { optant: false },
                    members: [{ person: { type: 'NATURAL', name: 'FULANO', taxId: '***1**' }, role: { text: 'Sócio' } }] },
                address: { street: 'Rua Teste', number: '10', city: 'Campo Grande', state: 'MS', zip: '79002174' }, mainActivity: { id: 6810202, text: 'Aluguel de imóveis próprios' },
                registrations: [{ number: '283456789', state: 'MS', enabled: true }] };
            window.fetch = async (url, op = {}) => { pedidos.push({ url: String(url), auth: (op.headers || {}).Authorization || '' }); return new Response(JSON.stringify(fixa), { status: 200 }); };
            try {
                ['up-consultas-cnpj', 'up-cnpja-chave', 'up-cnpja-opcoes'].forEach(k => localStorage.removeItem(k));
                openTab('tab-consulta'); await dorme(100);
                $('cs-cnpj').value = '00.000.000/0001-92'; $('cs-form').requestSubmit(); await dorme(50);
                const recusou = /inválido/.test($('cs-nota').textContent) && !pedidos.length;
                $('cs-cnpj').value = '00000000000191'; $('cs-form').requestSubmit(); await dorme(100);
                const R = $('cs-resultado'), aberta = pedidos[0] && pedidos[0].url === 'https://open.cnpja.com/office/00000000000191' && !pedidos[0].auth;
                const ficha = R.querySelector('.cs-nome h3').textContent.includes('EMPRESA <i>TESTE</i> SA') && /6810-2\/02/.test(R.textContent) && /\(206-2\)/.test(R.textContent) && /79002-174/.test(R.textContent);
                await consultarCnpj('00000000000191'); const guardada = pedidos.length === 1;
                const propAntes = $('inp-proprietario').value; R.querySelector('[data-cs-acao=imovel]').click();
                const levou = $('inp-proprietario').value === 'EMPRESA <I>TESTE</I> SA'; definirCampo('inp-proprietario', propAntes);
                $('cs-b-config').click(); $('cs-chave').value = 'CHAVE-DE-TESTE'; $('cs-salvar-chave').click();
                await consultarCnpj('00000000000191', { atualizar: true });
                const com = pedidos.at(-1), comercial = com.url.startsWith('https://api.cnpja.com/office/00000000000191?') && /registrations=ORIGIN/.test(com.url) && com.auth === 'CHAVE-DE-TESTE';
                const semChaveNoProjeto = !JSON.stringify(montarProjeto()).includes('CHAVE-DE-TESTE');
                document.querySelectorAll('.aviso-acao').forEach(e => e.remove());
                ok(recusou && aberta && ficha && guardada && levou && comercial && semChaveNoProjeto && /283456789/.test(R.textContent),
                    `consulta CNPJ: dígito errado recusado, API aberta, ficha (texto da API escapado), guardada sem nova consulta, Levar ao Imóvel, comercial com a chave no cabeçalho e fora do projeto (${[recusou, aberta, ficha, guardada, levou, comercial, semChaveNoProjeto].join(',')})`);
            } finally {
                window.fetch = fetch0; $('cs-config').hidden = true;
                guardado.forEach(([k, v]) => v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v));
            }
            openTab('tab-basico'); await dorme(100);
        }
        // 8) apagar tudo
        limparTerrenos(); renderTerrenos();
        ok(!loteUniao && !ladosTerreno.length, 'limpo');
    } catch (e) { erros.push('EXCEÇÃO ' + e.message + ' ' + (e.stack || '').split('\n')[1]); }
    await new Promise(r => setTimeout(r, 300));
    document.title = 'FIM ' + log.join(' | ') + ' || ERROS: ' + (erros.join(' | ') || 'nenhum');
}, 200);
