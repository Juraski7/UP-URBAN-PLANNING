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

/* Desenho em planta (metros; x ao longo da testada, y para dentro do lote, 0 = alinhamento), no padrão da prancha:
   via (sentido ←), calçada com meio-fio, saída no início (faixa de pedestre na calçada), portões com os perpendiculares
   (até 4 desenhados por pista) e a guarita; faixa de pedestre de 1,50 m antes dos veículos (a da saída girada 90°);
   pistas com os paralelos (só o número); curva de entrada até o rebaixo a 30° (faixa de pedestre girada 30°); divisa. */
function desenhoAcumulo(o) {
    const R = REGRAS.FAIXA_ACUMULO, D = R.desenho, V = R.comprimentoVeiculo, P = R.larguraPista, CAL = 3, VIA = 4.5;
    const A = D.portaoPorFaixa * (o.pistas + 1), H = P * o.pistas, ped = D.faixaPedestre;   // portões (x 0..A), pistas (y 0..H)
    const x1 = A + ped, xc = x1 + o.par * V, xq = A + D.manobra + o.par * V;              // 1º paralelo, fim da fila, início do rebaixo de entrada
    const perpD = Math.min(o.perp, 4), topo = H + V * Math.max(perpD, 1) + 0.4;
    const t30 = Math.tan(Math.PI / 6), dx = CAL / t30;                                 // a entrada atravessa a calçada a 30°
    const x0 = -9.5, x1v = o.L + 7, W = x1v - x0;
    const fs = Math.min(3, Math.max(0.45, W / 115)), sw = fs * 0.07;                   // texto e traço proporcionais ao tamanho
    const yVia = -CAL - VIA, yc = yVia - fs * 2.6, y0 = yc - fs * 4.6, y1 = topo + 3;
    const Y = y => -y, r2 = v => Math.round(v * 100) / 100, pts = a => a.map(([x, y]) => `${r2(x)},${r2(Y(y))}`).join(' ');
    const ret = (x, y, w, h, cls, ex = '') => `<rect x="${r2(x)}" y="${r2(Y(y + h))}" width="${r2(w)}" height="${r2(h)}" class="${cls}"${ex}/>`;
    const lin = (xa, ya, xb, yb, cls) => `<line x1="${r2(xa)}" y1="${r2(Y(ya))}" x2="${r2(xb)}" y2="${r2(Y(yb))}" class="${cls}"/>`;
    const pol = (a, cls) => `<polygon points="${pts(a)}" class="${cls}"/>`;
    const tx = (x, y, s, cls = 'acu-t', a = 'middle') => `<text x="${r2(x)}" y="${r2(Y(y))}" text-anchor="${a}" class="${cls}">${escHtml(s)}</text>`;
    const seta = (xa, ya, xb, yb, cls = 'acu-fluxo') => `<path d="M${r2(xa)},${r2(Y(ya))}L${r2(xb)},${r2(Y(yb))}" class="${cls}" marker-end="url(#acu-ponta${cls === 'acu-fluxo-via' ? '-via' : ''})"/>`;
    const tique = (x, y) => lin(x - fs * .35, y - fs * .35, x + fs * .35, y + fs * .35, 'acu-cota');
    const cota = (xa, xb, y, s) => xb - xa < 0.01 ? '' : lin(xa, y, xb, y, 'acu-cota') + lin(xa, y - fs * .5, xa, y + fs * .5, 'acu-cota')
        + lin(xb, y - fs * .5, xb, y + fs * .5, 'acu-cota') + tique(xa, y) + tique(xb, y) + tx((xa + xb) / 2, y + fs * .35, s, 'acu-tc');
    const cotaV = (x, ya, yb, s) => lin(x, ya, x, yb, 'acu-cota') + tique(x, ya) + tique(x, yb)
        + `<text x="${r2(x - fs * .35)}" y="${r2(Y((ya + yb) / 2))}" text-anchor="middle" class="acu-tc" transform="rotate(-90 ${r2(x - fs * .35)} ${r2(Y((ya + yb) / 2))})">${escHtml(s)}</text>`;
    const pedacos = (xi, total, k) => Array.from({ length: k }, (_, i) => { const w = total / k, xa = xi + i * (w + R.rebaixoEntre); return [xa, xa + w]; });
    const saidas = pedacos(0, o.saida, o.nS), entradas = pedacos(xq, o.entrada, o.nE), xe = entradas[entradas.length - 1][1];
    let s = `<defs><pattern id="acu-piso" width="${r2(fs * 1.2)}" height="${r2(fs * 1.2)}" patternUnits="userSpaceOnUse"><rect width="${r2(fs * 1.2)}" height="${r2(fs * 1.2)}" class="acu-calcada"/><circle cx="${r2(fs * .6)}" cy="${r2(fs * .6)}" r="${r2(fs * .13)}" class="acu-calcada-p"/></pattern>
        ${['', '-via'].map(k => `<marker id="acu-ponta${k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" class="acu-ponta${k}"/></marker>`).join('')}</defs>`;
    // via, calçada, lote e vizinho (ou via pública)
    s += ret(x0, yVia, W, VIA, 'acu-via') + ret(x0, -CAL, W, CAL, 'acu-calcada', ' fill="url(#acu-piso)"');
    s += ret(x0, 0, o.L - x0, y1, 'acu-lote') + ret(o.L, 0, x1v - o.L, y1, o.viaPublica ? 'acu-via' : 'acu-vizinho');
    // área do acesso: portões + pistas; a borda da entrada segue reta a 30° desde a via e só faz a curva no alto, ao encontrar a pista
    const xr = xc + 0.6, boca = xe - dx, xt = Math.max(boca - H / t30, xr + 1), k = Math.min(2.5, (xt - xr) * .8);
    const dl = Math.hypot(boca - xt, H), xk = xt + (boca - xt) * k / dl, yk = H - H * k / dl;   // ponto da reta onde a curva termina
    s += `<path d="M0,0V${r2(Y(topo))}H${r2(A)}V${r2(Y(H))}H${r2(xt - k)}Q${r2(xt)},${r2(Y(H))} ${r2(xk)},${r2(Y(yk))}L${r2(boca)},0Z" class="acu-pista"/>`;
    entradas.forEach(([a, b]) => { s += pol([[a, -CAL], [b, -CAL], [b - dx, 0], [a - dx, 0]], 'acu-reb-e'); });
    saidas.forEach(([a, b]) => { s += ret(a, -CAL, b - a, CAL, 'acu-reb-s'); });
    // faixas de pedestre: saída (barras de 0,55 m a cada 1,05 m); antes dos veículos, a mesma girada 90°; na entrada, girada 30°
    // (mínimo de 4 traços por rebaixo; a largura do traço se ajusta para caber)
    const barras = (xa, xb, passo) => { const n = Math.max(4, Math.floor((xb - xa) / passo)), p = (xb - xa) / n;
        return Array.from({ length: n }, (_, i) => [xa + i * p + p * .2, p * .6]); };
    barras(saidas[0][0] + .3, saidas[0][1] - .3, 1.05).forEach(([x, w]) => { s += ret(x, -CAL + .35, w, CAL - .7, 'acu-zebra'); });
    const nz = Math.max(2, Math.round(H / .85)), pz = (H - .3) / nz, wz = pz * .55;
    for (let i = 0; i < nz; i++) s += ret(A + .15, .15 + i * pz + (pz - wz) / 2, ped - .3, wz, 'acu-zebra');
    const d = (CAL - .7) / t30;
    const o35 = .35 / t30;                                                             // a faixa começa 0,35 acima do meio-fio: borda do rebaixo recua o35
    entradas.forEach(([a, b]) => { barras(a - o35 + .4, b - o35 - .4,1.05 / Math.sin(Math.PI / 6)).forEach(([t, w]) => {
        s += pol([[t, -CAL + .35], [t + w, -CAL + .35], [t + w - d, -.35], [t - d, -.35]], 'acu-zebra'); }); });
    // meio-fio interrompido nos rebaixos; alinhamento predial e divisa
    const cortes = [...saidas, ...entradas].sort((p, q) => p[0] - q[0]);
    let xa = x0; cortes.forEach(([a, b]) => { if (a > xa) s += lin(xa, -CAL, a, -CAL, 'acu-guia'); xa = b; }); s += lin(xa, -CAL, x1v, -CAL, 'acu-guia');
    s += lin(x0, 0, x1v, 0, 'acu-alin') + lin(o.L, 0, o.L, y1, 'acu-divisa');
    // pistas, portões, linha de retenção e guarita
    for (let j = 1; j < o.pistas; j++) s += lin(x1, P * j, xr, P * j, 'acu-div');
    for (let j = 0; j <= o.pistas; j++) s += lin(D.portaoPorFaixa * j, H, D.portaoPorFaixa * j, topo, 'acu-borda');
    s += lin(0, topo, A, topo, 'acu-guarita') + ret(A + .6, topo - 3.2, 3.2, 2.6, 'acu-guarita-c') + tx(A + 2.2, topo - 2.05, 'GUARITA', 'acu-t3');
    // veículos: só o contorno e o número, na ordem da fila (perpendiculares no portão, depois os paralelos)
    const carro = (cx, cy, w, h, n) => ret(cx - w / 2, cy - h / 2, w, h, 'acu-car', ` rx="${r2(fs * .25)}"`) + tx(cx, cy - fs * .3, String(n), 'acu-num');
    let n = 1;
    for (let j = 0; j < o.pistas; j++) for (let k = 0; k < perpD; k++) s += carro(D.portaoPorFaixa * (j + 1) + 1.5, H + .2 + V / 2 + k * V, 2, 4.5, n++);
    for (let j = 0; j < o.pistas; j++) for (let k = 0; k < o.par; k++) s += carro(x1 + k * V + V / 2, P * (o.pistas - 1 - j) + P / 2, 4.5, 2, n++);
    if (o.perp > perpD) s += tx(A + .6, H + V * perpD - fs * .8, `… ${o.perp} por pista`, 'acu-t2', 'start');
    // setas de circulação
    for (let j = 0; j < o.pistas; j++) s += seta(xr + 3.5, P * j + P / 2, xr - .2, P * j + P / 2);
    s += seta(1.5, H - .5, 1.5, -CAL + .2) + seta(o.L - 2, -CAL - VIA / 2, o.L - 9, -CAL - VIA / 2, 'acu-fluxo-via');
    // textos
    s += tx(xr + .6, .4, 'MANOBRA / CURVA', 'acu-t2', 'start');
    if (o.par) s += tx(x1 + o.par * V / 2, H + .6, `FAIXA DE ACÚMULO · ${o.pistas} × ${o.par} PARALELOS`, 'acu-t2');
    s += tx((xq + xe) / 2, -CAL - 1.2, 'ENTRADA 30°', 'acu-via-t2') + tx(x0 + 2.2, -CAL / 2 - fs * .3, 'CALÇADA', 'acu-t2', 'start');
    s += tx(x0 + 2.2, .5, 'ALINHAMENTO PREDIAL', 'acu-t2', 'start');
    s += tx(o.L + .6, topo, o.viaPublica ? 'VIA PÚBLICA' : 'LOTE VIZINHO', o.viaPublica ? 'acu-via-t2' : 'acu-t2', 'start');
    s += tx((x0 + x1v) / 2, -CAL - VIA / 2 - fs * .35, 'VIA', 'acu-via-t');
    // cotas: horizontais sob a via, verticais à esquerda
    s += cota(0, A, yc, fmt(A)) + cota(A, x1, yc, fmt(ped)) + cota(x1, xc, yc, fmt(xc - x1)) + cota(xc, xq, yc, fmt(xq - xc)) + cota(xq, xe, yc, fmt(xe - xq));
    if (o.L - xe > .01) s += cota(xe, o.L, yc, fmt(o.L - xe));
    s += cota(0, o.L, yc - fs * 2.2, `TESTADA OCUPADA ${fmt(o.L)} m` + (o.testada ? ` (do lote: ${fmt(o.testada)} m)` : ''));
    for (let j = 0; j < o.pistas; j++) s += cotaV(x0 + 1.2, P * j, P * (j + 1), fmt(P));
    s += cotaV(x0 + 1.2, H, H + V, fmt(V)) + cotaV(x0 + 1.2, -CAL, 0, fmt(CAL));
    const vb = [x0, -y1, W, y1 - y0].map(r2).join(' ');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" class="acu-svg" style="font-size:${r2(fs)}px;--sw:${sw.toFixed(3)}px" role="img" aria-label="Faixa de acúmulo em planta">${s}</svg>
        <div class="acu-nota">Faixa de acúmulo (padrão do escritório, ACUMULO.dxf): calçada ilustrativa de 3,00 m; veículos de ${fmt(V)} m; ${o.pistas} pista(s) de ${fmt(P)} m; faixa de pedestre de ${fmt(ped)} m.</div>`;
}
