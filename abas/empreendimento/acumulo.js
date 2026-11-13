/* UP! Urban Planning — aba EMPREENDIMENTO: FAIXA DE ACÚMULO (AGETRAN; REGRAS.FAIXA_ACUMULO) e o seu desenho esquemático.
   Veículos = vagas de automóvel oferecidas (sem elas, as exigidas) x 3%, para cima. O usuário escolhe as pistas (cada uma
   com acesso próprio de 3,00 m; 1, 2 ou outro número) e os veículos perpendiculares por pista (no portão); os paralelos
   por pista completam o total (ou são digitados). Comprimento na testada pelo padrão do escritório (REGRAS...desenho,
   tirado do ACUMULO.dxf): portões + manobra + pista paralela + desaceleração (+ 4,80 m entre rebaixos fracionados)
   (+ 5,00 m quando a divisa do lado da desaceleração é via pública). */
'use strict';

SELECTS['inp-acumulo-pistas'] = [['1', '1 PISTA'], ['2', '2 PISTAS'], ['N', 'OUTRO NÚMERO']];    // OUTRO: campo ao lado
SELECTS['inp-acumulo-divisa'] = [['LOTE', 'LOTE VIZINHO'], ['VIA', 'VIA PÚBLICA']];         // divisa do lado da desaceleração

function faixaAcumulo(exAuto) {
    const R = REGRAS.FAIXA_ACUMULO, D = R.desenho;
    const oferAuto = ['morador-comum', 'morador-pcd', 'vis-comum', 'vis-pcd', 'vis-idoso'].reduce((s, k) => s + int(`inp-vagas-${k}-ofer`), 0);
    const base = oferAuto || exAuto, n = arredCima(base * R.veiculosPorVaga), semDado = n === 0;
    const outro = $('inp-acumulo-pistas').value === 'N';
    $('inp-acumulo-pistas-n').classList.toggle('hidden', !outro);
    const pistas = Math.max(1, (outro ? int('inp-acumulo-pistas-n') : int('inp-acumulo-pistas')) || R.pistasPadrao);
    const perp = vazio('inp-acumulo-perp') ? R.perpendicularesPorPista : Math.max(0, int('inp-acumulo-perp'));
    const parExig = Math.max(0, Math.ceil(n / pistas) - perp);                 // paralelos por pista que completam o total
    const par = vazio('inp-acumulo-par') ? parExig : Math.max(0, int('inp-acumulo-par'));
    const total = pistas * (par + perp), pistaM = par * R.comprimentoVeiculo;
    const parMin = Math.ceil(Math.ceil(n / pistas) * R.paraleloMin);           // menor comprimento: até 50% perpendiculares
    const viaPublica = $('inp-acumulo-divisa').value === 'VIA';
    // rebaixos (Art. 39, VI): no máximo 12 m cada; acima disso, fracionados com 4,80 m entre eles
    const entrada = D.desaceleracaoPorPista * pistas, saida = D.saidaPorPista * pistas, rebaixo = entrada + saida;
    const nRebaixos = v => Math.max(1, Math.ceil(v / R.rebaixoMaxComprimento - 1e-9)), nE = nRebaixos(entrada), nS = nRebaixos(saida);
    const entreRebaixos = (nE - 1 + nS - 1) * R.rebaixoEntre;
    const testadaPara = parPista => D.portaoPorFaixa * (pistas + 1) + D.manobra + parPista * R.comprimentoVeiculo
        + entrada + entreRebaixos + (viaPublica ? R.distanciaEsquina : 0);
    const frentes = typeof ladosDoTerreno === 'function' ? ladosDoTerreno().filter(l => l.tipo === 'frente').map(l => l.comprimento) : [];
    const testada = frentes.length ? Math.max(...frentes) : 0;                    // a faixa corre ao longo de um lado de frente
    const L = testadaPara(par);

    document.querySelectorAll('.acu-validar').forEach(e => { e.hidden = normaConferida('agetran'); });
    $('inp-acumulo-perp').placeholder = String(R.perpendicularesPorPista);
    $('inp-acumulo-par').placeholder = String(parExig);
    txt('calc-acumulo-base', base ? `${fmt(R.veiculosPorVaga * 100, 0)}% DE ${base} VAGAS ${oferAuto ? 'OFERECIDAS' : 'EXIGIDAS'}` : 'SEM VAGAS DE AUTOMÓVEL');
    txt('calc-acumulo-veiculos-exig', String(n));
    txt('calc-acumulo-veiculos-proj', semDado ? '-' : String(total));
    txt('calc-acumulo-pistas-exig', `${fmt(R.larguraPista)} m CADA`);
    txt('calc-acumulo-perp-exig', `MÍN. ${R.perpendicularesPorPista} POR PISTA`);
    txt('calc-acumulo-par-exig', semDado ? '-' : `${parExig} POR PISTA`);
    txt('calc-acumulo-pista-exig', semDado ? '-' : fmt(parExig * R.comprimentoVeiculo) + ' m');
    txt('calc-acumulo-pista-proj', semDado ? '-' : fmt(pistaM) + ' m');
    txt('calc-acumulo-divisa-exig', `+ ${fmt(R.distanciaEsquina)} m SE VIA PÚBLICA`);
    txt('calc-acumulo-comprimento-exig', semDado ? '-' : `MÍN. ${fmt(testadaPara(parMin))} m`);
    txt('calc-acumulo-comprimento-proj', semDado ? '-' : fmt(L) + ' m');
    txt('calc-acumulo-testada', testada ? `testada do lote: ${fmt(testada)} m` : 'testada do lote: marque a FRENTE no mapa (aba Imóvel)');
    // rebaixo numa linha: entrada + saída = total
    txt('calc-acumulo-rebaixo-exig', `ATÉ ${fmt(R.rebaixoMaxComprimento)} m CADA • TOTAL ATÉ ` + (testada ? `${fmt(R.rebaixoMaxTestada * testada)} m` : `${fmt(R.rebaixoMaxTestada * 100, 0)}% DA TESTADA`));
    const caixa = (rot, v, k) => `<span class="acu-reb"><em>${rot}</em>${fmt(v)} m${k > 1 ? ` <small>(${k} rebaixos)</small>` : ''}</span>`;
    html('calc-acumulo-rebaixo-proj', semDado ? '-' : `${caixa('ENTRADA', entrada, nE)}<b>+</b>${caixa('SAÍDA', saida, nS)}<b>=</b>${caixa('TOTAL', rebaixo, 1)}`);

    const status = pior([
        setStatus('st-acumulo-veiculos', est(total >= n, semDado)),
        setStatus('st-acumulo-perp', est(perp >= R.perpendicularesPorPista, semDado)),
        setStatus('st-acumulo-par', est(pistas * par >= R.paraleloMin * total - 1e-9, semDado)),
        setStatus('st-acumulo-comprimento', est(L <= testada + 1e-9, semDado || !testada)),
        setStatus('st-acumulo-rebaixo', est(rebaixo <= R.rebaixoMaxTestada * testada + 1e-9, semDado || !testada))
    ]);
    html('acu-desenho', semDado ? '' : desenhoAcumulo({ pistas, perp, par, entrada, saida, nE, nS, viaPublica, L, testada }));
    return { status, pistaM: semDado ? 0 : pistaM };
}

/* Desenho esquemático em planta (metros; x ao longo da testada, y para dentro do lote, 0 = alinhamento).
   Via embaixo (sentido ←), calçada, trecho da testada ocupado (rosa), pistas com os veículos paralelos, portões com os
   perpendiculares (até 4 desenhados por pista), manobra, desaceleração e rebaixos (entrada e saída), divisa. */
function desenhoAcumulo(o) {
    const R = REGRAS.FAIXA_ACUMULO, D = R.desenho, V = R.comprimentoVeiculo, P = R.larguraPista, CAL = 3, folga = 2.2;
    const A = D.portaoPorFaixa * (o.pistas + 1), H = P * o.pistas;                  // portões (x 0..A) e faixa das pistas (y 0..H)
    const xFila = A + folga, xFim = A + D.manobra + o.par * V;                      // 1º veículo paralelo; fim das pistas (início da desaceleração)
    const perpD = Math.min(o.perp, 4), topo = H + V * Math.max(perpD, 1) + 0.6;
    const x0 = -3, x1 = o.L + 4, W = x1 - x0;
    const fs = Math.min(3, Math.max(0.75, W / 75)), sw = fs * 0.06;               // texto e traço proporcionais ao tamanho
    const yVia = -CAL - 7, yc = yVia - fs * 1.4, y0 = yc - fs * 3, y1 = topo + 3.5;     // via de 7 m; cotas embaixo dela
    const Y = y => -y, r2 = v => Math.round(v * 100) / 100;
    const ret = (x, y, w, h, cls) => `<rect x="${r2(x)}" y="${r2(Y(y + h))}" width="${r2(w)}" height="${r2(h)}" class="${cls}"/>`;
    const lin = (xa, ya, xb, yb, cls) => `<line x1="${r2(xa)}" y1="${r2(Y(ya))}" x2="${r2(xb)}" y2="${r2(Y(yb))}" class="${cls}"/>`;
    const tx = (x, y, s, cls = 'acu-t', a = 'middle') => `<text x="${r2(x)}" y="${r2(Y(y))}" text-anchor="${a}" class="${cls}">${escHtml(s)}</text>`;
    const cota = (xa, xb, y, s) => xb - xa < 0.01 ? '' : lin(xa, y, xb, y, 'acu-cota') + lin(xa, y - fs * 0.4, xa, y + fs * 0.4, 'acu-cota')
        + lin(xb, y - fs * 0.4, xb, y + fs * 0.4, 'acu-cota') + tx((xa + xb) / 2, y + fs * 0.35, s, 'acu-tc');
    let s = '';
    // via, calçada e meio-fio; rebaixos (saída a partir de x = 0; entrada no fim das pistas, fracionada com 4,80 m)
    s += ret(x0, yVia, W, -CAL - yVia, 'acu-via') + ret(x0, -CAL, W, CAL, 'acu-calcada');
    s += lin(x0, -CAL, x1, -CAL, 'acu-guia');
    const pedacos = (xi, total, k) => Array.from({ length: k }, (_, i) => {
        const w = total / k, xa = xi + i * (w + R.rebaixoEntre); return [xa, xa + w]; });
    const reb = [...pedacos(0, o.saida, o.nS).map(p => [...p, 'acu-reb-s']), ...pedacos(xFim, o.entrada, o.nE).map(p => [...p, 'acu-reb-e'])];
    reb.forEach(([a, b, c]) => { s += ret(a, -CAL - 0.25, b - a, 0.5, c); });
    // desaceleração: do meio-fio até o fim das pistas, a 30°
    const xe = reb.filter(r => r[2] === 'acu-reb-e').pop()[1];
    s += `<polygon points="${[[xFim, H], [xFim, 0], [xFim, -CAL], [xe, -CAL]].map(([x, y]) => `${r2(x)},${r2(Y(y))}`).join(' ')}" class="acu-desac"/>`;
    s += tx((xFim + xe) / 2, -CAL / 2 - fs * 0.3, 'DESACELERAÇÃO 30°', 'acu-t2');
    // pistas, manobra e veículos paralelos
    s += ret(0, 0, xFim, H, 'acu-pista') + ret(0, 0, xFila, H, 'acu-manobra') + ret(xFila + o.par * V, 0, xFim - xFila - o.par * V, H, 'acu-manobra');
    for (let j = 1; j < o.pistas; j++) s += lin(A, P * j, xFim, P * j, 'acu-div');
    for (let j = 0; j < o.pistas; j++) for (let k = 0; k < o.par; k++) s += ret(xFila + k * V + 0.1, P * j + 0.3, V - 0.2, 2.4, 'acu-car');
    if (o.par) s += tx(xFila + o.par * V / 2, H + fs * 0.5, `${o.pistas} × ${o.par} PARALELOS`, 'acu-t2');
    // portões: saída (x 0..3) e uma entrada por pista, com os perpendiculares empilhados
    s += ret(0, H, A, topo - H, 'acu-portao') + ret(0.3, H + 0.1, 2.4, V - 0.2, 'acu-car-s') + tx(1.5, H + V / 2, '↓', 'acu-seta');
    for (let j = 0; j < o.pistas; j++) for (let k = 0; k < perpD; k++) s += ret(D.portaoPorFaixa * (j + 1) + 0.3, H + k * V + 0.1, 2.4, V - 0.2, 'acu-car');
    s += lin(0, topo, A, topo, 'acu-guarita') + tx(A / 2, topo + fs * 0.4, 'PORTÕES / GUARITA', 'acu-t2');
    if (o.perp > perpD) s += tx(A + 0.6, H + V * perpD - fs * 0.2, `… ${o.perp} por pista`, 'acu-t2', 'start');
    // testada ocupada (rosa), divisa e textos
    s += lin(0, 0, o.L, 0, 'acu-testada') + lin(o.L, -CAL, o.L, topo, 'acu-divisa');
    s += tx(o.L - fs * 0.3, topo - fs * 0.2, o.viaPublica ? 'DIVISA (VIA PÚBLICA)' : 'DIVISA (LOTE VIZINHO)', 'acu-t2', 'end');
    s += tx(o.L / 2, -CAL - 4, 'VIA   ←', 'acu-via-t') + tx(x0 + 0.5, -CAL / 2 - fs * 0.3, 'CALÇADA', 'acu-t2', 'start');
    // cotas sob a via
    s += cota(0, A, yc, fmt(A)) + cota(xFila, xFila + o.par * V, yc, fmt(o.par * V)) + cota(xFim, xe, yc, fmt(xe - xFim));
    if (o.viaPublica) s += cota(xe, o.L, yc, fmt(o.L - xe));
    s += cota(0, o.L, yc - fs * 1.6, `TESTADA OCUPADA ${fmt(o.L)} m` + (o.testada ? ` (do lote: ${fmt(o.testada)} m)` : ''));
    const vb = [x0, -y1, W, y1 - y0].map(r2).join(' ');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" class="acu-svg" style="font-size:${r2(fs)}px;--sw:${sw.toFixed(3)}px" role="img" aria-label="Esquema da faixa de acúmulo em planta">${s}</svg>
        <div class="acu-nota">Esquema da faixa de acúmulo (padrão do escritório, ACUMULO.dxf): calçada ilustrativa de 3,00 m; veículos de ${fmt(V)} m; ${o.pistas} pista(s) de ${fmt(P)} m.</div>`;
}
