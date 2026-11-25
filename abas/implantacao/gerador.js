/* UP! Urban Planning — aba IMPLANTAÇÃO: gerador automático do estudo de massa (só geometria e números: sem tela)
   Plano local em metros, girado para a FRENTE principal ficar embaixo, na horizontal: y = 0 na frente, y cresce para o fundo.
   1. BLOCOS: retângulos L x P dentro da área edificável (terreno menos os recuos), afastados entre si.
      Estratégias: fileiras a partir do fundo, colunas a partir da esquerda ou da direita; blocos a 0° ou a 90° da frente.
   2. VIAS E VAGAS: a faixa de acúmulo (a mesma da aba Empreendimento: pistas ao longo da frente, portões e guarita) junto
      à frente, sem vagas; a via de acesso sai dos portões, perpendicular à frente, e os corredores paralelos à frente têm
      vagas a 90° dos dois lados; procura a posição da faixa (e o lado dela) e dos corredores com mais vagas.
   3. LAZER: retângulo com a área mínima exigida onde tirar menos vagas; no empate, o mais perto dos blocos.
   Proposta: a estratégia com todos os blocos no terreno, o lazer atendido e mais vagas. Depois o usuário arrasta e gira
   os blocos (e o lazer) e vias, vagas e lazer são refeitos em volta (implantacao.js).
   Parâmetros (p): vagaL x vagaC (vaga), via (largura da via interna), faixa (faixa de acúmulo: { L na frente, A dos portões,
   topo = onde começa a via, reservado: polígonos no lote }, ou null sem vagas), afastBlocos, afastDivisa,
   calcada (passeio em volta do bloco, sem via nem vaga), vagasRecuoFrente / vagasRecuoLateral (vagas nas faixas de recuo).
   DESEMPENHO: "esta caixa está livre?" é respondido por uma GRADE DE OCUPAÇÃO com soma acumulada: o custo é o mesmo para
   qualquer caixa e não depende do tamanho nem do número de lados do terreno. O motor não usa nada de fora dele, para
   rodar também num Web Worker (implantacao.js) sem travar a página. */
'use strict';

function motorImplantacao() {
    'use strict';

    /* =========================================================
       GEOMETRIA: polígonos como listas de [x, y]; caixas (retângulos alinhados aos eixos) como [x0, y0, x1, y1]
       ========================================================= */
    const GEOM = (() => {
        const EPS = 1e-7;
        const areaDe = pts => pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
        const limites = pts => {
            let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
            for (const [x, y] of pts) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
            return [x0, y0, x1, y1];
        };
        const caixa = ([x0, y0, x1, y1]) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
        const encolher = ([x0, y0, x1, y1], d = 0.01) => [x0 + d, y0 + d, x1 - d, y1 - d];       // encostar não é invadir
        const cruzaCaixas = (a, b) => a[0] < b[2] - EPS && b[0] < a[2] - EPS && a[1] < b[3] - EPS && b[1] < a[3] - EPS;
        const serie = (a, b, passo) => { const r = []; for (let x = a; x <= b + 1e-9; x += passo) r.push(x); return r; };

        /* retângulo pelo centro, largura (x do bloco), altura (y do bloco) e giro (graus, anti-horário) */
        function retangulo(cx, cy, w, h, ang = 0) {
            const a = ang * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
            return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
        }
        function dentro([x, y], poli) {                            // raio horizontal
            let ok = false;
            for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) {
                const [xi, yi] = poli[i], [xj, yj] = poli[j];
                if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ok = !ok;
            }
            return ok;
        }
        const orient = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
        function cruzam(p1, p2, q1, q2) {                          // cruzamento próprio (encostar não conta)
            const d1 = orient(q1, q2, p1), d2 = orient(q1, q2, p2), d3 = orient(p1, p2, q1), d4 = orient(p1, p2, q2);
            return ((d1 > EPS && d2 < -EPS) || (d1 < -EPS && d2 > EPS)) && ((d3 > EPS && d4 < -EPS) || (d3 < -EPS && d4 > EPS));
        }
        /* polígono convexo A inteiro dentro do polígono P: vértices dentro e nenhum lado cruzando (P pode ser côncavo) */
        function contido(A, P) {
            if (!P || !A.every(p => dentro(p, P))) return false;
            for (let i = 0; i < A.length; i++) {
                const a1 = A[i], a2 = A[(i + 1) % A.length];
                for (let j = 0; j < P.length; j++) if (cruzam(a1, a2, P[j], P[(j + 1) % P.length])) return false;
            }
            return true;
        }
        /* polígonos convexos se sobrepõem (eixos separadores); encostar não conta */
        function sobrepoem(A, B) {
            for (const Q of [A, B]) for (let i = 0; i < Q.length; i++) {
                const p = Q[i], q = Q[(i + 1) % Q.length], nx = q[1] - p[1], ny = p[0] - q[0], tol = 1e-6 * Math.hypot(nx, ny);
                let aMin = Infinity, aMax = -Infinity, bMin = Infinity, bMax = -Infinity;
                for (const v of A) { const d = v[0] * nx + v[1] * ny; if (d < aMin) aMin = d; if (d > aMax) aMax = d; }
                for (const v of B) { const d = v[0] * nx + v[1] * ny; if (d < bMin) bMin = d; if (d > bMax) bMax = d; }
                if (aMax <= bMin + tol || bMax <= aMin + tol) return false;
            }
            return true;
        }
        const distPontoSeg = (p, a, b) => {
            const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
            const t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) : 0;
            return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
        };
        /* menor distância entre dois polígonos convexos (0 se se sobrepõem) */
        function distancia(A, B) {
            if (sobrepoem(A, B)) return 0;
            let d = Infinity;
            for (const [P, Q] of [[A, B], [B, A]]) for (const p of P) for (let i = 0; i < Q.length; i++) d = Math.min(d, distPontoSeg(p, Q[i], Q[(i + 1) % Q.length]));
            return d;
        }
        return { areaDe, limites, caixa, encolher, cruzaCaixas, serie, retangulo, dentro, contido, sobrepoem, distancia };
    })();

    /* =========================================================
       GRADE DE OCUPAÇÃO: células de r metros (1 = bloqueada: fora da área ou dentro de um obstáculo), pintadas por
       varredura de linhas. Com a soma acumulada, contar as células bloqueadas de qualquer caixa custa 4 leituras.
       ========================================================= */
    function criarGrade(lim, rMin = 0.1, maxCelulas = 1e6) {
        const [x0, y0, x1, y1] = lim;
        let r = rMin;
        while ((x1 - x0) * (y1 - y0) / (r * r) > maxCelulas) r *= 1.25;      // terreno grande: células maiores
        const nx = Math.ceil((x1 - x0) / r) + 2, ny = Math.ceil((y1 - y0) / r) + 2;
        return { r, x0: x0 - r, y0: y0 - r, nx, ny, cel: new Uint8Array(nx * ny), soma: null };
    }
    const mesmaGrade = g => ({ ...g, cel: new Uint8Array(g.nx * g.ny), soma: null });
    /* pinta as células cujo centro está dentro do polígono (fora = true: as que estão fora dele) */
    function pintar(g, poli, fora = false) {
        const { r, x0, y0, nx, ny, cel } = g;
        g.soma = null;
        if (!poli) { if (fora) cel.fill(1); return; }
        let ja = 0, jb = ny - 1;
        if (!fora) {
            const [, py0, , py1] = GEOM.limites(poli);
            ja = Math.max(0, Math.floor((py0 - y0) / r - 0.5)); jb = Math.min(ny - 1, Math.ceil((py1 - y0) / r - 0.5));
        }
        const xs = [];
        for (let j = ja; j <= jb; j++) {
            const yc = y0 + (j + 0.5) * r, base = j * nx;
            xs.length = 0;
            for (let a = 0, b = poli.length - 1; a < poli.length; b = a++) {
                const [xa, ya] = poli[a], [xb, yb] = poli[b];
                if ((ya > yc) !== (yb > yc)) xs.push(xa + (yc - ya) * (xb - xa) / (yb - ya));
            }
            xs.sort((m, n) => m - n);
            if (fora) {
                let i = 0;
                for (let k = 0; k + 1 < xs.length; k += 2) {
                    const ia = Math.min(nx, Math.max(0, Math.ceil((xs[k] - x0) / r - 0.5))), ib = Math.floor((xs[k + 1] - x0) / r - 0.5);
                    for (; i < ia; i++) cel[base + i] = 1;
                    i = Math.max(i, ib + 1);
                }
                for (; i < nx; i++) cel[base + i] = 1;
            } else for (let k = 0; k + 1 < xs.length; k += 2) {
                const ia = Math.max(0, Math.ceil((xs[k] - x0) / r - 0.5)), ib = Math.min(nx - 1, Math.floor((xs[k + 1] - x0) / r - 0.5));
                for (let i = ia; i <= ib; i++) cel[base + i] = 1;
            }
        }
    }
    function somar(g) {
        const { nx, ny, cel } = g, W = nx + 1, s = new Int32Array(W * (ny + 1));
        for (let j = 0; j < ny; j++) {
            let linha = 0;
            for (let i = 0; i < nx; i++) { linha += cel[j * nx + i]; s[(j + 1) * W + i + 1] = s[j * W + i + 1] + linha; }
        }
        g.soma = s;
    }
    /* células bloqueadas com centro dentro da caixa (0 = livre); caixa que sai da grade conta como bloqueada */
    function ocupadas(g, [bx0, by0, bx1, by1]) {
        const { r, x0, y0, nx, ny } = g;
        if (bx0 < x0 || by0 < y0 || bx1 > x0 + nx * r || by1 > y0 + ny * r) return 1;
        if (!g.soma) somar(g);
        const ia = Math.ceil((bx0 - x0) / r - 0.5), ib = Math.floor((bx1 - x0) / r - 0.5);
        const ja = Math.ceil((by0 - y0) / r - 0.5), jb = Math.floor((by1 - y0) / r - 0.5);
        if (ib < ia || jb < ja) return 0;
        const W = nx + 1, s = g.soma;
        return s[(jb + 1) * W + ib + 1] - s[ja * W + ib + 1] - s[(jb + 1) * W + ia] + s[ja * W + ia];
    }

    /* =========================================================
       1. BLOCOS
       ========================================================= */
    /* Bloco: { id, w, h, x, y, ang } (w = L, h = P; centro x, y; giro em graus). Fora do terreno: fora = true */
    const poligonoBloco = (b, folga = 0) => GEOM.retangulo(b.x, b.y, b.w + 2 * folga, b.h + 2 * folga, b.ang);

    /* Põe os blocos (defs: [{ id, w, h, ... }]) um a um no 1º lugar livre da área edificável, na ordem da estratégia
       e = { ordem: 'fundos' | 'esquerda' | 'direita', ang: 0 | 90 }. fixos: blocos que já estão no terreno e não se movem.
       A grade descarta depressa os lugares ocupados (com meia célula de folga); o lugar escolhido é conferido na geometria exata.
       O bloco que não cabe vai para fora do terreno, à direita (fora: true), para o usuário arrastar. Devolve só os novos. */
    function posicionarBlocos(c, defs, p, e, fixos = []) {
        const E = c.edificavel, ocupados = fixos.map(b => poligonoBloco(b));
        const xFora = GEOM.limites(c.lote)[2] + 6;
        let yFora = 0, g = null, lim = null;
        if (E) {
            lim = GEOM.limites(E);
            g = criarGrade(lim, 0.25, 4e5);
            pintar(g, E, true);
            fixos.forEach(b => pintar(g, poligonoBloco(b, p.afastBlocos - 0.02)));
        }
        return defs.map(d => {
            const [ww, hh] = e.ang === 90 ? [d.h, d.w] : [d.w, d.h];
            let pos = null;
            if (g) {
                const folga = g.r * 0.75, passo = Math.max(0.5, g.r);
                const cabe = (x, y) => {
                    if (ocupadas(g, [x - ww / 2 - folga, y - hh / 2 - folga, x + ww / 2 + folga, y + hh / 2 + folga])) return false;
                    const pts = GEOM.caixa(GEOM.encolher([x - ww / 2, y - hh / 2, x + ww / 2, y + hh / 2]));
                    return GEOM.contido(pts, E) && ocupados.every(o => GEOM.distancia(pts, o) >= p.afastBlocos - 0.02);
                };
                const xs = GEOM.serie(lim[0] + ww / 2, lim[2] - ww / 2, passo), ys = GEOM.serie(lim[1] + hh / 2, lim[3] - hh / 2, passo).reverse();
                if (e.ordem === 'direita') xs.reverse();
                const [externo, interno] = e.ordem === 'fundos' ? [ys, xs] : [xs, ys];
                busca: for (const u of externo) for (const v of interno) {
                    const xy = e.ordem === 'fundos' ? [v, u] : [u, v];
                    if (cabe(...xy)) { pos = xy; break busca; }
                }
                // a grade anda de meio em meio metro: desliza o bloco no sentido da busca até encostar (geometria exata)
                const exato = (x, y) => {
                    const pts = GEOM.caixa(GEOM.encolher([x - ww / 2, y - hh / 2, x + ww / 2, y + hh / 2]));
                    return GEOM.contido(pts, E) && ocupados.every(o => GEOM.distancia(pts, o) >= p.afastBlocos - 0.02);
                };
                const sx = e.ordem === 'direita' ? 1 : -1, sentidos = e.ordem === 'fundos' ? [[0, 1], [sx, 0]] : [[sx, 0], [0, 1]];
                if (pos) for (const [ux, uy] of sentidos)
                    for (let k = 0; k < 20 && exato(pos[0] + ux * 0.05, pos[1] + uy * 0.05); k++) pos = [pos[0] + ux * 0.05, pos[1] + uy * 0.05];
            }
            const b = pos ? { ...d, x: pos[0], y: pos[1], ang: e.ang, fora: false } : { ...d, x: xFora + d.w / 2, y: yFora + d.h / 2, ang: 0, fora: true };
            if (pos) { ocupados.push(poligonoBloco(b)); pintar(g, poligonoBloco(b, p.afastBlocos - 0.02)); }
            else yFora += d.h + 4;
            return b;
        });
    }

    /* Conferência: fora do terreno, dentro da área edificável e afastamento mínimo dos outros blocos. Devolve a menor distância */
    function conferirBlocos(c, blocos, p) {
        blocos.forEach(b => {
            b.pts = poligonoBloco(b);
            b.fora = ![...b.pts, [b.x, b.y]].some(pt => GEOM.dentro(pt, c.lote));
            b.dentro = !b.fora && GEOM.contido(poligonoBloco({ ...b, w: b.w - 0.02, h: b.h - 0.02 }), c.edificavel);
            b.perto = false;
        });
        let menor = Infinity;
        blocos.forEach((b, i) => blocos.forEach((o, j) => {
            if (j <= i || b.fora || o.fora) return;
            const d = GEOM.distancia(b.pts, o.pts);
            menor = Math.min(menor, d);
            if (d < p.afastBlocos - 0.02) b.perto = o.perto = true;
        }));
        blocos.forEach(b => { b.ok = b.dentro && !b.perto; });
        return menor;
    }

    /* =========================================================
       2. VIAS E VAGAS
       ========================================================= */
    /* Vias e vagas em volta dos blocos (e do lazer já posicionado, caixa [x0, y0, x1, y1]).
       fino: busca refinada (proposta final e depois de arrastar); grossa: para comparar estratégias.
       Devolve { vagas: [caixas], corredores: [caixas], acesso: caixa da via de acesso, faixa: { s, m } (início na frente e
       espelhada: portões à direita), erro } */
    function gerarVagas(c, blocos, p, lazer = null, fino = true) {
        const vazio = { vagas: [], corredores: [], acesso: null, erro: '' };
        if (!c.estacionavel) return { ...vazio, erro: 'Os recuos não deixam área para vias e vagas.' };
        // grades: o terreno inteiro (via de acesso) e a área onde podem ficar vagas e corredores; sem os blocos (com o passeio) e o lazer
        const gL = criarGrade(GEOM.limites(c.lote)), gE = mesmaGrade(gL);
        pintar(gL, c.lote, true);
        pintar(gE, c.estacionavel, true);
        const obst = blocos.map(b => poligonoBloco(b, p.calcada));
        if (lazer) obst.push(GEOM.caixa(lazer));
        const obstCx = obst.map(GEOM.limites);
        obst.forEach(o => { pintar(gL, o); pintar(gE, o); });
        // vagas e corredores, em dois níveis: longe de tudo (grade com uma célula de folga) está livre; com o centro de uma célula
        // bloqueada dentro, não está; só o que encosta numa divisa, recuo ou passeio vai para a geometria exata
        const h = gE.r;
        const exatoE = r => {
            const e = GEOM.encolher(r), pts = GEOM.caixa(e);
            return GEOM.contido(pts, c.estacionavel) && obst.every((o, i) => !GEOM.cruzaCaixas(e, obstCx[i]) || !GEOM.sobrepoem(pts, o));
        };
        const livreG = r => !ocupadas(gE, [r[0] - h, r[1] - h, r[2] + h, r[3] + h]) || (!ocupadas(gE, GEOM.encolher(r)) && exatoE(r));
        const livreL = r => !ocupadas(gL, GEOM.encolher(r));          // a via de acesso nasce na faixa de acúmulo (ou na frente)

        const w = p.via, L = p.vagaL, C = p.vagaC, per = 2 * C + w, yMax = GEOM.limites(c.lote)[3], passoVia = Math.max(0.5, gL.r);
        // faixa de acúmulo na posição t (início na frente) e espelhada ou não: o que ela reserva no lote, onde começa a via
        // (y0, sobre os portões) e o centro da via; sem faixa (sem vagas), a via nasce na frente, com centro em t
        const F = p.faixa;
        const naFaixa = (t, m) => {
            if (!F) return { res: [], resCx: [], y0: 0, xa: t };
            const tf = ([u, v]) => [m ? t + F.L - u : t + u, v], res = F.reservado.map(q => q.map(tf));
            return { res, resCx: res.map(GEOM.limites), y0: F.topo, xa: m ? t + F.L - F.A / 2 : t + F.A / 2 };
        };
        const dentroDoLote = q => { const cx = q.reduce((s, p) => s + p[0], 0) / q.length, cy = q.reduce((s, p) => s + p[1], 0) / q.length;
            return GEOM.contido(q.map(([x, y]) => { const d = Math.hypot(x - cx, y - cy) || 1; return [x - (x - cx) / d * 0.02, y - (y - cy) / d * 0.02]; }), c.lote); };   // encostar na divisa não é sair
        const faixaCabe = f => f.res.every((q, i) => dentroDoLote(q)
            && obst.every((o, k) => !GEOM.cruzaCaixas(f.resCx[i], obstCx[k]) || !GEOM.sobrepoem(q, o)));
        const alcance = new Map();                     // até onde a via de acesso vai, por posição (não depende dos corredores)
        const fimDaVia = (vx0, vx1, y0) => {
            const k = vx0.toFixed(2) + '|' + y0.toFixed(2);
            if (!alcance.has(k)) {
                let y = y0;
                while (y < yMax && livreL([vx0, y, vx1, y + passoVia])) y += passoVia;
                alcance.set(k, y);
            }
            return alcance.get(k);
        };
        function tentar(t, off, m) {
            const f = naFaixa(t, m);
            if (F && !faixaCabe(f)) return null;       // a faixa de acúmulo não cabe livre nesta posição
            const livreE = r => livreG(r) && f.res.every((q, i) => !GEOM.cruzaCaixas(GEOM.encolher(r), f.resCx[i]) || !GEOM.sobrepoem(GEOM.caixa(GEOM.encolher(r)), q));
            const vx0 = f.xa - w / 2, vx1 = f.xa + w / 2, yFim = fimDaVia(vx0, vx1, f.y0);
            if (yFim < f.y0 + 1e-9 && F) return null;
            const vagas = [], corredores = [];
            let yUso = f.y0;
            // corredores paralelos à frente, saindo da via de acesso para os dois lados, de vaga em vaga enquanto o trecho
            // do corredor estiver livre; vagas acima e abaixo
            for (let yc = f.y0 + w / 2 + off; yc + w / 2 <= yFim + 1e-9; yc += per) {
                const y0 = yc - w / 2, y1 = yc + w / 2, doCorredor = [];
                const filas = [[y1, y1 + C], [y0 - C, y0]];
                const vaga = x => filas.forEach(([ya, yb]) => { const r = [x, ya, x + L, yb]; if (livreE(r)) doCorredor.push(r); });
                for (let x = vx0 - L; livreE([x, y0, x + L, y1]); x -= L) vaga(x);
                for (let x = vx1; livreE([x, y0, x + L, y1]); x += L) vaga(x);
                if (!doCorredor.length) continue;
                let cx0 = vx0, cx1 = vx1;
                doCorredor.forEach(v => { if (v[0] < cx0) cx0 = v[0]; if (v[2] > cx1) cx1 = v[2]; });
                corredores.push([cx0, y0, cx1, y1]);
                vagas.push(...doCorredor);
                yUso = Math.max(yUso, y1);
            }
            // vagas ao longo da via de acesso, depois da faixa de acúmulo e fora das faixas dos corredores
            const faixas = corredores.map(r => [r[1] - C, r[3] + C]);
            for (const [xa0, xa1] of [[vx0 - C, vx0], [vx1, vx1 + C]])
                for (let y = f.y0; y + L <= yFim + 1e-9; y += L) {
                    if (faixas.some(([f0, f1]) => y < f1 - 1e-9 && y + L > f0 + 1e-9)) continue;
                    const r = [xa0, y, xa1, y + L];
                    if (livreE(r)) { vagas.push(r); yUso = Math.max(yUso, y + L); }
                }
            return { n: vagas.length, vagas, corredores, acesso: [vx0, f.y0, vx1, Math.max(yUso, f.y0)], faixa: F ? { s: t, m } : null, t, off, m };
        }
        const xMin = F ? c.frente.x0 : c.frente.x0 + w / 2 + 0.5, xMax = F ? c.frente.x1 - F.L : c.frente.x1 - w / 2 - 0.5;
        if (xMax < xMin) return { ...vazio, erro: F ? `A frente (${(c.frente.x1 - c.frente.x0).toFixed(2).replace('.', ',')} m) é menor que a faixa de acúmulo (${F.L.toFixed(2).replace('.', ',')} m).`
                                                    : 'A frente é estreita demais para a via de acesso.' };
        // busca grossa (posição da via na frente x deslocamento dos corredores) e refino em volta das melhores, com passos cada vez menores
        let melhor = null;
        const vistos = new Map();
        const chaveDe = (t, off, m) => t.toFixed(2) + '|' + (((off % per) + per) % per).toFixed(2) + '|' + (m ? 1 : 0);
        const avaliar = (t, off, m) => {
            const k = chaveDe(t, off, m);
            if (t < xMin - 1e-9 || t > xMax + 1e-9 || vistos.has(k)) return vistos.get(k);
            const r = tentar(t, ((off % per) + per) % per, m);
            vistos.set(k, r);
            if (r && (!melhor || r.n > melhor.n)) melhor = r;
            return r;
        };
        const lados = F ? [false, true] : [false];     // com a faixa: portões à esquerda ou à direita dela
        const nX = fino ? 30 : 16, nOff = fino ? 10 : 6;
        const dx0 = Math.max(1, (xMax - xMin) / nX), doff0 = per / nOff;
        for (const m of lados) for (const t of [...GEOM.serie(xMin, xMax, dx0), xMax]) for (let k = 0; k < nOff; k++) avaliar(t, k * doff0, m);
        const inicios = [...vistos.values()].filter(Boolean).sort((a, b) => b.n - a.n).slice(0, fino ? 5 : 1);
        for (const ini of inicios) {
            let atual = ini, dx = dx0, doff = doff0;
            while (dx > 0.5 || doff > 0.25) {
                dx = Math.max(0.5, dx / 2); doff = Math.max(0.25, doff / 2);
                const { t, off, m } = atual;
                for (const x of [t - dx, t, t + dx]) for (const o of [off - doff, off, off + doff]) {
                    const r = avaliar(x, o, m);
                    if (r && r.n > atual.n) atual = r;
                }
                if (!fino) break;
            }
        }
        return melhor ? { ...melhor, erro: '' }
            : { ...vazio, erro: F ? 'A faixa de acúmulo (pistas, portões e guarita) não cabe junto à frente sem tocar nos blocos, em nenhuma posição.'
                                  : 'Nenhuma posição da via de acesso fica livre dos blocos.' };
    }

    /* =========================================================
       3. LAZER
       ========================================================= */
    /* Lazer: retângulo de área mínima (m²), de 1:1 a 1:3 nas duas direções, dentro da área de vagas e fora dos blocos.
       Os candidatos que menos ocupam vias e vagas do estudo sem lazer (base) são testados de verdade (vias e vagas refeitas
       em volta deles); fica o que deixa mais vagas e, no empate, o mais perto dos blocos. Devolve { lazer, vias } */
    function comLazer(c, blocos, p, area, base, fino = true) {
        if (!(area > 0) || !c.estacionavel) return { lazer: null, vias: base };
        const g = criarGrade(GEOM.limites(c.estacionavel), 0.25, 4e5), gv = mesmaGrade(g);
        pintar(g, c.estacionavel, true);
        blocos.forEach(b => pintar(g, poligonoBloco(b)));
        [base.acesso, ...base.corredores, ...base.vagas].filter(Boolean).forEach(r => pintar(gv, GEOM.caixa(r)));   // custo: o que o lazer tira
        const corpos = blocos.map(b => GEOM.limites(poligonoBloco(b)));
        const distBlocos = r => corpos.reduce((m, b) => Math.min(m, Math.hypot(Math.max(0, b[0] - r[2], r[0] - b[2]), Math.max(0, b[1] - r[3], r[1] - b[3]))), Infinity);
        const [x0, y0, x1, y1] = GEOM.limites(c.estacionavel), passo = fino ? 1 : 2, f = g.r;
        const formas = [];
        [1, 1.5, 2, 3].forEach(k => { const a = Math.sqrt(area * k), b = area / a; formas.push([a, b]); if (k > 1) formas.push([b, a]); });
        const cands = [];
        for (const [fw, fh] of formas) for (let x = x0; x + fw <= x1 + 1e-9; x += passo) for (let y = y0; y + fh <= y1 + 1e-9; y += passo) {
            if (ocupadas(g, [x - f, y - f, x + fw + f, y + fh + f])) continue;      // com folga de uma célula: não encosta em bloco
            const r = [x, y, x + fw, y + fh];
            cands.push({ r, custo: ocupadas(gv, r), dist: distBlocos(r) });
        }
        cands.sort((a, b) => a.custo - b.custo || a.dist - b.dist);
        // os mais baratos, sem repetir quase o mesmo lugar
        const sobra = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
        const testar = [];
        for (const k of cands) {
            if (testar.length >= (fino ? 10 : 4)) break;
            if (!testar.some(t => sobra(t.r, k.r) > area / 2)) testar.push(k);
        }
        let melhor = null;
        for (const k of testar) {
            const vias = k.custo === 0 ? base : gerarVagas(c, blocos, p, k.r, fino);      // fora de vias e vagas: nada muda
            const n = vias.vagas.length;
            if (!melhor || n > melhor.n || (n === melhor.n && k.dist < melhor.dist)) melhor = { n, dist: k.dist, lazer: k.r, vias };
            if (k.custo === 0) break;                  // em ordem de custo: daqui para frente nenhum é melhor
        }
        return melhor ? { lazer: melhor.lazer, vias: melhor.vias } : { lazer: null, vias: base };
    }

    /* =========================================================
       ESTUDO
       ========================================================= */
    /* Vias, vagas e lazer em volta dos blocos. exig = { vagas, lazer (m²) }; lazerFixo: lazer posicionado pelo usuário */
    function completarEstudo(c, blocos, p, exig, lazerFixo = null, fino = true) {
        const noLote = blocos.filter(b => !b.fora);
        let vias = gerarVagas(c, noLote, p, lazerFixo, fino), lazer = lazerFixo;
        if (!lazerFixo) ({ lazer, vias } = comLazer(c, noLote, p, exig.lazer, vias, fino));
        return { blocos, vagas: vias.vagas, corredores: vias.corredores, acesso: vias.acesso, faixa: vias.faixa || null, lazer, lazerFixo: !!lazerFixo, erroVias: vias.erro };
    }

    /* Proposta automática: compara as estratégias de blocos com a busca grossa e refina as 3 melhores.
       Nota: primeiro todos os blocos no terreno; depois o menor déficit (vagas que faltam x área da vaga com a circulação
       + lazer que não coube, em m²); no empate, mais vagas */
    function gerarProposta(c, defs, p, exig) {
        const m2PorVaga = p.vagaL * (p.vagaC + p.via / 2);
        const nota = (blocos, est) => blocos.filter(b => !b.fora).length * 1e9
            - (Math.max(0, exig.vagas - est.vagas.length) * m2PorVaga + (exig.lazer > 0 && !est.lazer ? exig.lazer : 0)) * 1e3 + est.vagas.length;
        const opcoes = [];
        for (const ordem of ['fundos', 'esquerda', 'direita']) for (const ang of [0, 90]) {
            const blocos = posicionarBlocos(c, defs, p, { ordem, ang });
            opcoes.push({ blocos, estrategia: { ordem, ang }, nota: nota(blocos, completarEstudo(c, blocos, p, exig, null, false)) });
        }
        let melhor = null;
        for (const o of opcoes.sort((a, b) => b.nota - a.nota).slice(0, 3)) {
            const est = completarEstudo(c, o.blocos, p, exig, null, true), n = nota(o.blocos, est);
            if (!melhor || n > melhor.n) melhor = { n, est: { ...est, estrategia: o.estrategia } };
        }
        return melhor.est;
    }

    /* Tipos de bloco da planta: cada lista é uma combinação (quantos blocos de cada tipo). Gera a proposta de cada uma e
       fica com a melhor: todos os blocos no terreno; mais UHs no terreno; menor déficit de vagas e lazer; mais vagas.
       Devolve o estudo com lista = índice da combinação escolhida */
    function gerarPropostaMista(c, listas, p, exig) {
        const m2PorVaga = p.vagaL * (p.vagaC + p.via / 2);
        let melhor = null;
        listas.forEach((defs, i) => {
            const est = gerarProposta(c, defs, p, exig), dentro = est.blocos.filter(b => !b.fora);
            const n = (dentro.length === defs.length ? 1e12 : 0) + dentro.reduce((s, b) => s + (b.uhs || 0), 0) * 1e6
                - (Math.max(0, exig.vagas - est.vagas.length) * m2PorVaga + (exig.lazer > 0 && !est.lazer ? exig.lazer : 0)) * 1e3 + est.vagas.length;
            if (!melhor || n > melhor.n) melhor = { n, est: { ...est, lista: i } };
        });
        return melhor.est;
    }

    return { GEOM, poligonoBloco, posicionarBlocos, conferirBlocos, gerarVagas, comLazer, completarEstudo, gerarProposta, gerarPropostaMista };
}
const MOTOR_IMPL = motorImplantacao();
const { GEOM, poligonoBloco, posicionarBlocos, conferirBlocos, completarEstudo, gerarProposta } = MOTOR_IMPL;

/* =========================================================
   CENÁRIO: o terreno no plano do estudo (na página: usa recuarAnel e giroDaFrente de recuos.js)
   ========================================================= */
/* aneis: anéis do terreno em metros (recuos.js: aneisDoTerreno); r = { frente, lateral }: recuos da zona (m).
   O anel com a maior FRENTE é o terreno do estudo; sem frente marcada, o maior lado faz o papel de frente.
   edificavel: onde cabem os blocos (recuo da zona, nunca menos que afastDivisa) • estacionavel: onde podem ficar vagas e lazer */
function cenarioDeAneis(aneis, r, p) {
    const todos = aneis.flatMap(anel => anel.map(l => ({ anel, l })));
    const frentes = todos.filter(x => x.l.frente);
    const { anel, l: f } = (frentes.length ? frentes : todos).reduce((m, x) => (x.l.comp > m.l.comp ? x : m));
    const rot = giroDaFrente(anel, f);                                                             // interior acima da frente
    const co = Math.cos(rot), si = Math.sin(rot), R = ([x, y]) => [x * co - y * si, x * si + y * co];
    const fa = R(f.a), fb = R(f.b), ox = Math.min(fa[0], fb[0]), oy = fa[1];
    const T = pt => { const [x, y] = R(pt); return [x - ox, y - oy]; };
    const lados = anel.map(l => ({ a: T(l.a), b: T(l.b), comp: l.comp, frente: frentes.length ? l.frente : l === f }));
    const lote = lados.map(l => l.a);
    const recuo = l => (l.frente ? r.frente : r.lateral) || 0;
    const edif = recuarAnel(lados, l => Math.max(recuo(l), p.afastDivisa));
    const estac = recuarAnel(lados, l => ((l.frente ? p.vagasRecuoFrente : p.vagasRecuoLateral) ? 0 : recuo(l)));
    return {
        lote, lados, rot, frente: { x0: 0, x1: Math.abs(fb[0] - fa[0]) },
        edificavel: edif.valido ? edif.vertices : null, estacionavel: estac.valido ? estac.vertices : null,
        area: Math.abs(GEOM.areaDe(lote)), semFrente: !frentes.length, outrosAneis: aneis.length - 1,
        assinatura: lote.map(pt => pt.map(v => v.toFixed(1)).join(',')).join(' ')        // muda quando o terreno ou a frente mudam
    };
}
