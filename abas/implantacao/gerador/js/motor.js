/* GERADOR DE VAGAS — MOTOR v2 (sem tela; roda na página, em Web Workers paralelos ou no Node para teste)

   Planos de coordenadas
   • LOCAL: o do Estudo de Massas do UP! — frente embaixo, na horizontal, x de 0 a Lf, y = 0 na frente, y para o fundo.
   • LAYOUT (θ): o local girado de -θ, para os CORREDORES ficarem na horizontal.

   Um layout é um conjunto de VIAS (retângulos com sentido) e VAGAS nas margens delas:
   • CORREDORES paralelos; cada um com o seu tipo de vaga (90°, 60°, 45°, 30° ou paralela) e a largura de via do tipo.
     As fileiras de corredores vizinhos ficam FRENTE A FRENTE, cada uma servida pela sua via.
   • CIRCULAÇÃO, três famílias (o gerador compara todas):
       PENTE      1 tronco; corredores de mão dupla (vaga a 90°) saem dele; pontas sem saída podadas ou com "cabeça";
       ANEL       2 troncos; cada corredor liga os dois (voltas); vaga inclinada = mão única alternada (serpentina);
       PERIMETRAL anel que contorna o terreno a uma vaga da divisa (vagas dos dois lados) e corredores internos ligando
                  os lados do anel — o arranjo recomendado na literatura (Arup/ESGI91: vias a distância constante da divisa;
                  patente de land planning: fileiras na divisa primeiro, depois vias, depois o miolo).
   • ACESSO: sai dos portões da faixa de acúmulo (ou da frente, sem faixa), perpendicular à frente, até a 1ª via.
   Tudo o que não se liga ao acesso é descartado (busca em largura).

   Busca (multi-fidelidade, paralela):
   0. varredura de θ (a cada 3° e nos ângulos dos lados) com uma ESTIMATIVA rápida por programação dinâmica;
   1. nas melhores orientações, arranjos completos: corredores da PROGRAMAÇÃO DINÂMICA DAS FAIXAS (escolhe onde fica cada
      corredor e, nos anéis, pode MISTURAR ângulos — p.ex. encaixar uma fileira a 45° ou paralela onde não cabe um módulo
      a 90°, como no relatório ESGI91) e padrões uniformes; troncos em várias posições;
   2. refino das melhores de cada grupo (circulação x família de ângulos x pistas da faixa): posição e lado da faixa de
      acúmulo, corredores refeitos pela PD com a faixa no lugar, deslocamento fino, troncos, pontas (poda/cabeça),
      preenchimento das sobras com vagas paralelas; a faixa é redimensionada pelas vagas obtidas (3%) até ficar estável;
   3. vagas PCD e de idosos marcadas junto à entrada; métricas.

   Referências de parâmetros (A VALIDAR para Campo Grande): corredores por ângulo do Decreto 1021/2013 de Curitiba
   (Art. 4º, V: paralela 3,00; até 30° 2,50; 31°-45° 3,50; 46°-90° 5,00 m); vaga 2,40 x 4,80 (UP!); PCD 2% com faixa de
   1,20 m (Lei 10.098/2000, NBR 9050, Res. CONTRAN 965/2022); idosos 5% (Lei 10.741/2003). */
'use strict';

function criarMotor() {
    'use strict';

    /* =========================================================
       FAIXA DE ACÚMULO (UP!: leis/campo_grande/regras.js, FAIXA_ACUMULO; abas/empreendimento/acumulo.js)
       ========================================================= */
    const REGRAS = {
        FAIXA_ACUMULO: {
            fonte: 'AGETRAN, esquema "Faixa de acúmulo" • LOUOS, Art. 39, IV e VI',
            veiculosPorVaga: 0.03, comprimentoVeiculo: 4.80, larguraPista: 3.00, paraleloMin: 0.5, perpendicularesPorPista: 1,
            pistasPadrao: 1, distanciaEsquina: 5.00, rebaixoMaxTestada: 0.60, rebaixoMaxComprimento: 12.00, rebaixoEntre: 4.80,
            desenho: { portaoPorFaixa: 3.00, faixaPedestre: 1.50, manobra: 9.63, desaceleracaoPorPista: 6.00, saidaPorPista: 3.00 }
        }
    };
    const fmt = (v, c = 2) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c });

    /* faixa para nVagas (a conta de faixaAcumulo() do UP!, sem a tela). cfg = { pistas, perp, viaPublica, testada } */
    function faixaParaVagas(nVagas, cfg) {
        const R = REGRAS.FAIXA_ACUMULO, D = R.desenho;
        const n = Math.ceil(nVagas * R.veiculosPorVaga - 1e-9);
        if (!(n > 0)) return null;
        const pistas = Math.max(1, cfg.pistas || R.pistasPadrao);
        const perp = cfg.perp == null ? R.perpendicularesPorPista : Math.max(0, cfg.perp);
        const par = Math.max(0, Math.ceil(n / pistas) - perp);
        const entrada = D.desaceleracaoPorPista * pistas, saida = D.saidaPorPista * pistas;
        const nRebaixos = v => Math.max(1, Math.ceil(v / R.rebaixoMaxComprimento - 1e-9)), nE = nRebaixos(entrada), nS = nRebaixos(saida);
        const entreRebaixos = (nE - 1 + nS - 1) * R.rebaixoEntre;
        const L = D.portaoPorFaixa * (pistas + 1) + D.manobra + par * R.comprimentoVeiculo + entrada + entreRebaixos + (cfg.viaPublica ? R.distanciaEsquina : 0);
        return { veiculos: n, pistas, perp, par, entrada, saida, nE, nS, viaPublica: !!cfg.viaPublica, L, testada: cfg.testada || 0 };
    }
    /* geometria da faixa (metros; x ao longo da testada, y para dentro do lote) — a mesma do UP! */
    function geometriaAcumulo(o, todos = false) {
        const R = REGRAS.FAIXA_ACUMULO, D = R.desenho, V = R.comprimentoVeiculo, P = R.larguraPista, CAL = 3;
        const A = D.portaoPorFaixa * (o.pistas + 1), H = P * o.pistas, ped = D.faixaPedestre;
        const x1 = A + ped, xc = x1 + o.par * V, xq = A + D.manobra + o.par * V;
        const perpD = todos ? o.perp : Math.min(o.perp, 4), topo = H + V * Math.max(perpD, 1) + 0.4;
        const t30 = Math.tan(Math.PI / 6), dx = CAL / t30;
        const pedacos = (xi, total, k) => Array.from({ length: k }, (_, i) => { const w = total / k, xa = xi + i * (w + R.rebaixoEntre); return [xa, xa + w]; });
        const saidas = pedacos(0, o.saida, o.nS), entradas = pedacos(xq, o.entrada, o.nE), xe = entradas[entradas.length - 1][1];
        const xr = xc + 0.6, boca = xe - dx, xt = Math.max(boca - H / t30, xr + 1);
        const g = [A + .6, topo - 3.2, A + 3.8, topo - .6];
        const cx = ([x0, y0, x1, y1]) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
        const reservado = [[[0, 0], [boca, 0], [xt, H], [0, H]], cx([0, H, A, topo]), cx(g)];
        return { A, H, ped, x1, xc, xq, perpD, topo, t30, dx, saidas, entradas, xe, xr, boca, xt, reservado, L: o.L };
    }

    /* =========================================================
       GEOMETRIA (polígonos como listas de [x, y]; caixas [x0, y0, x1, y1])
       ========================================================= */
    const GEOM = (() => {
        const EPS = 1e-7;
        const areaDe = pts => pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
        const limites = pts => {
            let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
            for (let i = 0, n = pts.length; i < n; i++) {
                const p = pts[i], x = p[0], y = p[1];
                if (x < x0) x0 = x;
                if (y < y0) y0 = y;
                if (x > x1) x1 = x;
                if (y > y1) y1 = y;
            }
            return [x0, y0, x1, y1];
        };
        const caixa = ([x0, y0, x1, y1]) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
        const cruzaCaixas = (a, b) => a[0] < b[2] - EPS && b[0] < a[2] - EPS && a[1] < b[3] - EPS && b[1] < a[3] - EPS;
        const serie = (a, b, passo) => { const r = []; for (let x = a; x <= b + 1e-9; x += passo) r.push(x); return r; };
        const girar = (pts, ang) => {
            const c = Math.cos(ang), s = Math.sin(ang), n = pts.length, out = new Array(n);
            for (let i = 0; i < n; i++) { const p = pts[i], x = p[0], y = p[1]; out[i] = [x * c - y * s, x * s + y * c]; }
            return out;
        };
        const girarPt = (p, ang) => { const c = Math.cos(ang), s = Math.sin(ang); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c]; };
        const centro = P => {
            let sx = 0, sy = 0;
            const n = P.length;
            for (let i = 0; i < n; i++) { sx += P[i][0]; sy += P[i][1]; }
            return [sx / n, sy / n];
        };
        function dentro(pt, poli) {
            const x = pt[0], y = pt[1], n = poli.length;
            let ok = false;
            for (let i = 0, j = n - 1; i < n; j = i++) {
                const pi = poli[i], pj = poli[j], xi = pi[0], yi = pi[1], xj = pj[0], yj = pj[1];
                if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ok = !ok;
            }
            return ok;
        }
        const orient = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
        function cruzam(p1, p2, q1, q2) {
            const d1 = orient(q1, q2, p1), d2 = orient(q1, q2, p2), d3 = orient(p1, p2, q1), d4 = orient(p1, p2, q2);
            return ((d1 > EPS && d2 < -EPS) || (d1 < -EPS && d2 > EPS)) && ((d3 > EPS && d4 < -EPS) || (d3 < -EPS && d4 > EPS));
        }
        /* polígono convexo A inteiro dentro de P (P pode ser côncavo) */
        function contido(A, P) {
            if (!P) return false;
            const nA = A.length, nP = P.length;
            for (let i = 0; i < nA; i++) if (!dentro(A[i], P)) return false;
            for (let i = 0; i < nA; i++) {
                const a1 = A[i], a2 = A[i + 1 < nA ? i + 1 : 0];
                for (let j = 0; j < nP; j++) if (cruzam(a1, a2, P[j], P[j + 1 < nP ? j + 1 : 0])) return false;
            }
            return true;
        }
        /* eixos separadores de Q contra A e B (paralelogramos têm apenas 2 eixos distintos; sem Math.hypot nem closure) */
        function sepEixos(Q, A, B) {
            const nQ = Q.length, nA = A.length, nB = B.length;
            const eixos = (nQ === 4 && Math.abs(Q[0][0] + Q[2][0] - Q[1][0] - Q[3][0]) < 1e-6 && Math.abs(Q[0][1] + Q[2][1] - Q[1][1] - Q[3][1]) < 1e-6) ? 2 : nQ;
            for (let i = 0; i < eixos; i++) {
                const p = Q[i], q = Q[i + 1 < nQ ? i + 1 : 0];
                const nx = q[1] - p[1], ny = p[0] - q[0], tol = 1e-6 * Math.sqrt(nx * nx + ny * ny);
                let aMin = Infinity, aMax = -Infinity, bMin = Infinity, bMax = -Infinity;
                for (let j = 0; j < nA; j++) { const v = A[j], d = v[0] * nx + v[1] * ny; if (d < aMin) aMin = d; if (d > aMax) aMax = d; }
                for (let j = 0; j < nB; j++) { const v = B[j], d = v[0] * nx + v[1] * ny; if (d < bMin) bMin = d; if (d > bMax) bMax = d; }
                if (aMax <= bMin + tol || bMax <= aMin + tol) return true;
            }
            return false;
        }
        /* convexos se sobrepõem (eixos separadores); encostar não conta */
        const sobrepoem = (A, B) => !sepEixos(A, A, B) && !sepEixos(B, A, B);
        /* convexo encolhido d em direção ao centro (encostar não é invadir); d < 0 alarga */
        function encolherPoli(P, d = 0.01) {
            const n = P.length;
            let cx = 0, cy = 0;
            for (let i = 0; i < n; i++) { cx += P[i][0]; cy += P[i][1]; }
            cx /= n; cy /= n;
            const out = new Array(n);
            for (let i = 0; i < n; i++) {
                const dx = P[i][0] - cx, dy = P[i][1] - cy, m = Math.sqrt(dx * dx + dy * dy) || 1;
                out[i] = [P[i][0] - dx / m * d, P[i][1] - dy / m * d];
            }
            return out;
        }
        /* trecho de x que o polígono ocupa dentro da faixa horizontal y0..y1 (recorte por dois semiplanos) */
        function xNaFaixa(P, y0, y1) {
            let pts = P;
            for (const [lim, acima] of [[y0, true], [y1, false]]) {
                const out = [];
                for (let i = 0; i < pts.length; i++) {
                    const a = pts[i], b = pts[(i + 1) % pts.length];
                    const ina = acima ? a[1] >= lim : a[1] <= lim, inb = acima ? b[1] >= lim : b[1] <= lim;
                    if (ina) out.push(a);
                    if (ina !== inb) { const t = (lim - a[1]) / (b[1] - a[1]); out.push([a[0] + t * (b[0] - a[0]), lim]); }
                }
                pts = out;
                if (!pts.length) return null;
            }
            const xs = pts.map(p => p[0]);
            return [Math.min(...xs), Math.max(...xs)];
        }
        return { EPS, areaDe, limites, caixa, cruzaCaixas, serie, girar, girarPt, centro, dentro, cruzam, contido, sobrepoem, encolherPoli, xNaFaixa };
    })();
    const G = GEOM, RAD = Math.PI / 180;

    /* recua cada lado pela sua distância e cruza as linhas vizinhas (recuos.js do UP!) */
    function recuarAnel(lados, distancia) {
        const sentido = G.areaDe(lados.map(l => l.a)) > 0 ? 1 : -1;
        const linhas = lados.map(l => {
            const dx = l.b[0] - l.a[0], dy = l.b[1] - l.a[1], n = Math.hypot(dx, dy) || 1, d = distancia(l);
            const nx = -dy / n * sentido, ny = dx / n * sentido;
            return { p: [l.a[0] + nx * d, l.a[1] + ny * d], dir: [dx / n, dy / n], normal: [nx, ny], d };
        });
        const dMax = Math.max(1, ...linhas.map(l => l.d));
        const vertices = linhas.map((B, i) => {
            const A = linhas[(i - 1 + linhas.length) % linhas.length];
            const cruz = A.dir[0] * B.dir[1] - A.dir[1] * B.dir[0];
            if (Math.abs(cruz) < 1e-9) return B.p;
            const t = ((B.p[0] - A.p[0]) * B.dir[1] - (B.p[1] - A.p[1]) * B.dir[0]) / cruz;
            const v = [A.p[0] + A.dir[0] * t, A.p[1] + A.dir[1] * t];
            return Math.hypot(v[0] - lados[i].a[0], v[1] - lados[i].a[1]) > 10 * dMax ? B.p : v;
        });
        const area = G.areaDe(vertices) * sentido;
        return { vertices, linhas, sentido, valido: area > 0.01, area: Math.max(0, area) };
    }
    /* tira vértices de lados curtos e quase alinhados (só para o anel perimetral) */
    function simplificar(P, min = 0.75) {
        const Q = P.slice();
        for (let mudou = true; mudou && Q.length > 3;) {
            mudou = false;
            for (let i = 0; i < Q.length && Q.length > 3; i++) {
                const a = Q[(i - 1 + Q.length) % Q.length], b = Q[i], c = Q[(i + 1) % Q.length];
                const ab = Math.hypot(b[0] - a[0], b[1] - a[1]), bc = Math.hypot(c[0] - b[0], c[1] - b[1]);
                const cruz = Math.abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]));
                if (ab < min || cruz < 1e-3 * ab * bc) { Q.splice(i, 1); mudou = true; break; }
            }
        }
        return Q;
    }
    /* recuo uniforme d de um polígono anti-horário; null se algum lado inverte ou o resultado se cruza */
    function recuoSeguro(P, d) {
        const n = P.length, r = recuarAnel(P.map((a, i) => ({ a, b: P[(i + 1) % n] })), () => d);
        if (!r.valido) return null;
        const V = r.vertices;
        for (let i = 0; i < n; i++) {
            const a = V[i], b = V[(i + 1) % n], A = P[i], B = P[(i + 1) % n];
            if ((b[0] - a[0]) * (B[0] - A[0]) + (b[1] - a[1]) * (B[1] - A[1]) <= 1e-9) return null;
        }
        for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
            if (i === 0 && j === n - 1) continue;
            if (G.cruzam(V[i], V[(i + 1) % n], V[j], V[(j + 1) % n])) return null;
        }
        return V;
    }

    /* =========================================================
       GRADE DE OCUPAÇÃO (gerador.js do UP!): células de r m, 1 = bloqueada; soma acumulada = qualquer caixa em 4 leituras
       ========================================================= */
    function criarGrade(lim, rMin = 0.1, maxCelulas = 1e6) {
        const [x0, y0, x1, y1] = lim;
        let r = rMin;
        while ((x1 - x0) * (y1 - y0) / (r * r) > maxCelulas) r *= 1.25;
        const nx = Math.ceil((x1 - x0) / r) + 2, ny = Math.ceil((y1 - y0) / r) + 2;
        return { r, x0: x0 - r, y0: y0 - r, nx, ny, cel: new Uint8Array(nx * ny), soma: null };
    }
    const mesmaGrade = (g, copiar = false) => ({ ...g, cel: copiar ? g.cel.slice() : new Uint8Array(g.nx * g.ny), soma: null });
    function pintar(g, poli, fora = false, bit = 0) {
        const { r, x0, y0, nx, ny, cel } = g;
        g.soma = null;
        if (!poli) { if (fora) { if (bit) { for (let i = 0; i < cel.length; i++) cel[i] |= bit; } else cel.fill(1); } return; }
        let ja = 0, jb = ny - 1;
        if (!fora) {
            const [, py0, , py1] = G.limites(poli);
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
                    if (bit) { for (; i < ia; i++) cel[base + i] |= bit; } else { for (; i < ia; i++) cel[base + i] = 1; }
                    i = Math.max(i, ib + 1);
                }
                if (bit) { for (; i < nx; i++) cel[base + i] |= bit; } else { for (; i < nx; i++) cel[base + i] = 1; }
            } else for (let k = 0; k + 1 < xs.length; k += 2) {
                const ia = Math.max(0, Math.ceil((xs[k] - x0) / r - 0.5)), ib = Math.min(nx - 1, Math.floor((xs[k + 1] - x0) / r - 0.5));
                if (bit) { for (let i = ia; i <= ib; i++) cel[base + i] |= bit; } else { for (let i = ia; i <= ib; i++) cel[base + i] = 1; }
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
    function ocupadas4(g, bx0, by0, bx1, by1) {
        const { r, x0, y0, nx, ny } = g;
        if (bx0 < x0 || by0 < y0 || bx1 > x0 + nx * r || by1 > y0 + ny * r) return 1;
        if (!g.soma) somar(g);
        const ia = Math.ceil((bx0 - x0) / r - 0.5), ib = Math.floor((bx1 - x0) / r - 0.5);
        const ja = Math.ceil((by0 - y0) / r - 0.5), jb = Math.floor((by1 - y0) / r - 0.5);
        if (ib < ia || jb < ja) return 0;
        const W = nx + 1, s = g.soma;
        return s[(jb + 1) * W + ib + 1] - s[ja * W + ib + 1] - s[(jb + 1) * W + ia] + s[ja * W + ia];
    }
    const ocupadas = (g, b) => ocupadas4(g, b[0], b[1], b[2], b[3]);
    /* trechos livres de uma faixa horizontal [y0, y1] (em x) / vertical [x0, x1] (em y) — leitura direta de g.soma */
    function trechosLivresX(g, y0, y1, min = 0) {
        const { r, x0, y0: gy0, nx, ny } = g, out = [];
        if (y0 < gy0 || y1 > gy0 + ny * r) return out;
        if (!g.soma) somar(g);
        const ja = Math.ceil((y0 - gy0) / r - 0.5), jb = Math.floor((y1 - gy0) / r - 0.5);
        if (jb < ja) return nx * r >= min ? [[x0, x0 + nx * r]] : out;
        const W = nx + 1, s = g.soma, A = (jb + 1) * W, B = ja * W;
        let ini = null;
        for (let i = 0; i < nx; i++) {
            const xa = x0 + i * r, livre = (s[A + i + 1] - s[B + i + 1] - s[A + i] + s[B + i]) === 0;
            if (livre && ini == null) ini = xa;
            if ((!livre || i === nx - 1) && ini != null) { const xb = livre ? xa + r : xa; if (xb - ini >= min) out.push([ini, xb]); ini = null; }
        }
        return out;
    }
    function trechosLivresY(g, x0, x1, min = 0) {
        const { r, x0: gx0, y0, nx, ny } = g, out = [];
        if (x0 < gx0 || x1 > gx0 + nx * r) return out;
        if (!g.soma) somar(g);
        const ia = Math.ceil((x0 - gx0) / r - 0.5), ib = Math.floor((x1 - gx0) / r - 0.5);
        if (ib < ia) return ny * r >= min ? [[y0, y0 + ny * r]] : out;
        const W = nx + 1, s = g.soma;
        let ini = null;
        for (let j = 0; j < ny; j++) {
            const ya = y0 + j * r, A = (j + 1) * W, B = j * W;
            const livre = (s[A + ib + 1] - s[B + ib + 1] - s[A + ia] + s[B + ia]) === 0;
            if (livre && ini == null) ini = ya;
            if ((!livre || j === ny - 1) && ini != null) { const yb = livre ? ya + r : ya; if (yb - ini >= min) out.push([ini, yb]); ini = null; }
        }
        return out;
    }
    /* vagas do tipo tv que cabem, enfileiradas em x, nos trechos totalmente livres da faixa [ya, yb] (estimativa da PD) */
    function contarFaixa(g, ya, yb, tv) {
        if (!g.soma) somar(g);
        const { r, y0, nx, ny } = g, W = nx + 1, s = g.soma;
        const ja = Math.ceil((ya - y0) / r - 0.5), jb = Math.floor((yb - y0) / r - 0.5);
        if (ja < 0 || jb >= ny || jb < ja) return 0;
        const A = (jb + 1) * W, B = ja * W;
        const conta = run => run >= tv.pe - 1e-9 ? Math.floor((run - tv.pe) / tv.passo + 1e-9) + 1 : 0;
        let n = 0, run = 0;
        for (let i = 0; i < nx; i++) {
            if (s[A + i + 1] - s[B + i + 1] - s[A + i] + s[B + i] === 0) run += r;
            else { n += conta(run); run = 0; }
        }
        return n + conta(run);
    }
    function subtrair(trechos, cortes, min) {
        let out = trechos;
        for (const [c0, c1] of cortes) {
            const nv = [];
            for (const [a, b] of out) {
                if (c1 <= a || c0 >= b) { nv.push([a, b]); continue; }
                if (c0 > a) nv.push([a, c0]);
                if (c1 < b) nv.push([c1, b]);
            }
            out = nv;
        }
        return out.filter(([a, b]) => b - a >= min);
    }

    /* =========================================================
       CENÁRIO: terreno (mundo) -> plano local
       ========================================================= */
    function cenario(mundo, iFrente, p, obstaculos = []) {
        let pts = mundo.slice(), i = iFrente;
        if (G.areaDe(pts) < 0) { pts = pts.slice().reverse(); i = pts.length - 2 - i; if (i < 0) i += pts.length; }   // anti-horário
        const a = pts[i], b = pts[(i + 1) % pts.length];
        const rot = -Math.atan2(b[1] - a[1], b[0] - a[0]);
        const paraLocal = q => G.girarPt([q[0] - a[0], q[1] - a[1]], rot);
        const paraMundo = q => { const r = G.girarPt(q, -rot); return [r[0] + a[0], r[1] + a[1]]; };
        const lote = pts.map(paraLocal);
        const lados = lote.map((q, k) => ({ a: q, b: lote[(k + 1) % lote.length], frente: k === i }));
        // calçada (legislação municipal) na borda de fora do estacionamento, nas laterais e nos fundos: calçada | vaga | via |
        // vaga | calçada ou calçada | via | vaga | vaga | via | calçada; cabe dentro do recuo quando ele não tem vagas
        const recuo = l => l.frente ? (p.vagasRecuoFrente ? 0 : p.recuoFrente) : Math.max(p.vagasRecuoLateral ? 0 : p.recuoLateral, p.calcada || 0);
        const est = recuarAnel(lados, l => recuo(l) || 0);
        return {
            lote, lados, paraLocal, paraMundo, rot, origem: a,
            frente: { x0: 0, x1: Math.hypot(b[0] - a[0], b[1] - a[1]) },
            estacionavel: est.valido ? est.vertices : null,
            obst: obstaculos.map(o => o.map(paraLocal)),
            area: Math.abs(G.areaDe(lote)),
            args: { mundo, iFrente, obstaculos }                  // para refazer o cenário num Worker
        };
    }

    /* =========================================================
       VAGAS E VIAS
       ========================================================= */
    function tipoVaga(a, p) {
        const W = p.vagaL, L = p.vagaC;
        if (a === 90) return { a, d: L, passo: W, fm: W / 2, pe: W };
        if (a === 0) return { a, d: W, passo: p.vagaParalela, fm: p.vagaParalela / 2, pe: p.vagaParalela };
        const s = Math.sin(a * RAD), c = Math.cos(a * RAD);
        return { a, d: L * s + W * c, passo: W / s, fm: W * s / 2, pe: W * s + L * c };   // pe: extensão de uma vaga ao longo da via
    }
    const larguraVia = (a, p) => ({ 90: p.via90, 60: p.via60, 45: p.via45, 30: p.via30, 0: p.via0 })[a] || p.via90;
    /* corredor: no TRONCO + PENTE cada dente é VIA DE UM SÓ ACESSO (sai do tronco e acaba nas vagas; não liga com outra via;
       só entra nele quem vai estacionar ali): p.viaUmAcesso (5,00 m) quando for menor. Nos anéis o corredor liga as duas
       pontas: a largura normal (regra via-um-acesso, REGRAS.GERADOR, leis/<cidade>/regras.js; 2026-11-25) */
    const larguraCorredor = (a, p, modo) => (modo === 'pente' && p.viaUmAcesso > 0 ? Math.min(larguraVia(a, p), p.viaUmAcesso) : larguraVia(a, p));
    /* vaga em coordenadas da via (t ao longo, q para o lado): início t, frente em q = qf, lado k (+1/-1),
       inclinada no sentido do tráfego sen (+1/-1) */
    function vagaTQ(tv, t, qf, k, sen, p, v = null) {
        const W = p.vagaL, L = p.vagaC;
        let x0, x1, x2, x3, y0, y1, y2, y3;
        if (tv.a === 90) { x0 = t; x1 = t + W; x2 = x1; x3 = t; y0 = 0; y1 = 0; y2 = L; y3 = L; }
        else if (tv.a === 0) { const Lp = p.vagaParalela; x0 = t; x1 = t + Lp; x2 = x1; x3 = t; y0 = 0; y1 = 0; y2 = W; y3 = W; }
        else {
            const s = tv.sen || (tv.sen = Math.sin(tv.a * RAD)), c = tv.cos || (tv.cos = Math.cos(tv.a * RAD));
            const ws = W * s, wc = W * c, ls = L * s, lc = L * c;
            x0 = t; x1 = t + ws; x2 = x1 + lc; x3 = t + lc; y0 = wc; y1 = 0; y2 = ls; y3 = wc + ls;
        }
        if (sen < 0) { const fm2 = 2 * (t + tv.fm); x0 = fm2 - x0; x1 = fm2 - x1; x2 = fm2 - x2; x3 = fm2 - x3; }
        const q0 = qf + k * y0, q1 = qf + k * y1, q2 = qf + k * y2, q3 = qf + k * y3;
        if (!v) return [[x0, q0], [x1, q1], [x2, q2], [x3, q3]];
        const ox = v.o[0], oy = v.o[1], ux = v.u[0], uy = v.u[1], nx = v.n[0], ny = v.n[1];
        return [
            [ox + ux * x0 + nx * q0, oy + uy * x0 + ny * q0],
            [ox + ux * x1 + nx * q1, oy + uy * x1 + ny * q1],
            [ox + ux * x2 + nx * q2, oy + uy * x2 + ny * q2],
            [ox + ux * x3 + nx * q3, oy + uy * x3 + ny * q3]
        ];
    }
    function via(tipo, o, u, len, w, sen = 0, extra = {}) {
        const n = [-u[1], u[0]], hw = w / 2;
        const P = [[o[0] - n[0] * hw, o[1] - n[1] * hw], [o[0] + u[0] * len - n[0] * hw, o[1] + u[1] * len - n[1] * hw],
                   [o[0] + u[0] * len + n[0] * hw, o[1] + u[1] * len + n[1] * hw], [o[0] + n[0] * hw, o[1] + n[1] * hw]];
        return { tipo, o, u, n, len, w, sen, P, bb: G.limites(P), ...extra };
    }
    const paraXY = (v, [t, q]) => [v.o[0] + v.u[0] * t + v.n[0] * q, v.o[1] + v.u[1] * t + v.n[1] * q];

    /* =========================================================
       ANEL PERIMETRAL (plano local; não depende de θ)
       C: eixo do anel (recuo d + w/2) • Ed: limite de fora do anel (recuo d) • I0: miolo (recuo d + w)
       vias: um retângulo por lado do eixo, prolongado meia via nas pontas, só nos trechos livres
       ========================================================= */
    function anelDoCenario(cen, p) {
        const chave = p.vagaC + '|' + p.viaCirc;
        if (cen._anel && cen._anel.chave === chave) return cen._anel.v;
        let v = null;
        if (cen.estacionavel) {
            const E = simplificar(cen.estacionavel), d = p.vagaC, w = p.viaCirc;
            const C = recuoSeguro(E, d + w / 2), Ed = recuoSeguro(E, d), I0 = recuoSeguro(E, d + w);
            if (C && Ed && I0 && Math.abs(G.areaDe(I0)) > 4 * w * w) {
                const livre = P => G.contido(G.encolherPoli(P, 0.02), cen.estacionavel) && !cen.obst.some(o => G.sobrepoem(P, o));
                const vias = [];
                C.forEach((a, i) => {
                    const b = C[(i + 1) % C.length], comp = Math.hypot(b[0] - a[0], b[1] - a[1]);
                    if (comp < 0.5) return;
                    const u = [(b[0] - a[0]) / comp, (b[1] - a[1]) / comp], o = [a[0] - u[0] * w / 2, a[1] - u[1] * w / 2], L = comp + w;
                    const passo = 0.25, n = Math.ceil(L / passo);
                    let ini = null;
                    for (let k = 0; k <= n; k++) {
                        const t = k * passo, ok = k < n && livre(via('x', [o[0] + u[0] * t, o[1] + u[1] * t], u, Math.min(passo, L - t), w).P);
                        if (ok && ini == null) ini = t;
                        if (!ok && ini != null) {
                            const fim = Math.min(t, L);
                            if (fim - ini >= 1) vias.push({ o: [o[0] + u[0] * ini, o[1] + u[1] * ini], u, len: fim - ini, w });
                            ini = null;
                        }
                    }
                });
                if (vias.length) v = { C, Ed, I0, vias };
            }
        }
        cen._anel = { chave, v };
        return v;
    }

    /* =========================================================
       PLANO DO LAYOUT (θ): terreno girado e grades de ocupação
       g: área de vagas + obstáculos • anel.gEd: dentro do anel (corredores) • anel.gI: miolo (PD do perimetral)
       ========================================================= */
    function basePlanoTheta(cen, th) {
        const ang = -th * RAD, gira = P => G.girar(P, ang);
        const E = gira(cen.estacionavel), lote = gira(cen.lote), lim = G.limites(E);
        const gBase = criarGrade(lim, 0.2, 3e5);
        pintar(gBase, E, true);
        return { th, ang, E, lote, lim, gBase };
    }
    function planoTheta(cen, th, p, base = null) {
        const ang = base ? base.ang : -th * RAD, gira = P => G.girar(P, ang);
        const E = base ? base.E : gira(cen.estacionavel), lote = base ? base.lote : gira(cen.lote), obst = cen.obst.map(gira);
        const lim = base ? base.lim : G.limites(E);
        const g = base ? mesmaGrade(base.gBase, true) : criarGrade(lim, 0.2, 3e5);
        if (!base) pintar(g, E, true);
        obst.forEach(o => pintar(g, o));
        let anelPronto = false, anelVal = null;
        const PT = {
            th, ang, E, lote, obst, obstBb: obst.map(G.limites), lim, g, cache: new Map(),
            // anel perimetral (gEd, gI, anelDoCenario) sob demanda: evita 2/3 das grades em estimar() e quando perimetral não roda
            get anel() {
                if (!anelPronto) {
                    anelPronto = true;
                    const an = anelDoCenario(cen, p);
                    if (an) {
                        const Ed = gira(an.Ed), I0 = gira(an.I0), gEd = mesmaGrade(g), gI = mesmaGrade(g);
                        pintar(gEd, Ed, true); obst.forEach(o => pintar(gEd, o));
                        pintar(gI, I0, true); obst.forEach(o => pintar(gI, o));
                        anelVal = { Ed, I0, gEd, gI, limI: G.limites(I0),
                                    vias: an.vias.map(v => via('anel', G.girarPt(v.o, ang), G.girarPt(v.u, ang), v.len, v.w)) };
                    }
                }
                return anelVal;
            }
        };
        return PT;
    }

    /* =========================================================
       FAIXA DE ACÚMULO NO TERRENO
       ========================================================= */
    function faixaPara(n, pistas, p, Lf) {
        if (!p.faixa || !pistas) return { F: null };
        const o = faixaParaVagas(n, { ...p.faixaCfg, pistas, testada: Lf });
        if (!o) return { F: null };
        const geo = geometriaAcumulo(o, true);
        const F = { o, L: geo.L, A: geo.A, topo: geo.topo, reservado: geo.reservado };
        if (F.L > Lf + 1e-6) return { F: null, erro: `${pistas} pista(s): a faixa de acúmulo (${fmt(F.L)} m) não cabe na frente (${fmt(Lf)} m).` };
        return { F };
    }
    function posicionarFaixa(F, t, m) {
        const tf = ([u, v]) => [m ? t + F.L - u : t + u, v];
        return { t, m, res: F.reservado.map(q => q.map(tf)), portao: [m ? t + F.L - F.A / 2 : t + F.A / 2, F.topo] };
    }
    const faixaCabe = (cen, fx) => fx.res.every(q => G.contido(G.encolherPoli(q, 0.02), cen.lote) && cen.obst.every(o => !G.sobrepoem(q, o)));
    /* faixa FIXADA pelo usuário (opcional; aba 2, ajuste manual): p.faixaFixa = { x, m } — x = a ponta do lado dos portões
       (sem espelhar, o início da faixa; espelhada, o fim), m = espelhada. A faixa cresce para o lado oposto ao portão e
       fica dentro da frente. Vale mais que o sentido da rua. */
    function faixaFixada(cen, F, ff) {
        const Lf = cen.frente.x1;
        return posicionarFaixa(F, Math.max(0, Math.min(Lf - F.L, ff.m ? ff.x - F.L : ff.x)), !!ff.m);
    }
    /* posições ao longo da frente; lado pelo SENTIDO DA RUA: a entrada (desaceleração) fica do lado de onde vêm os carros.
       Sem espelhar, a entrada fica no fim da faixa (x maior): rua no sentido -x ('esq'); espelhada: 'dir'; 'dupla': os dois */
    function posicoesFaixa(cen, F, p) {
        const Lf = cen.frente.x1;
        if (!F) return G.serie(p.viaCirc / 2 + 0.5, Lf - p.viaCirc / 2 - 0.5, Math.max(1, Lf / 8)).map(x => ({ portao: [x, 0] }));
        if (p.faixaFixa) { const fx = faixaFixada(cen, F, p.faixaFixa); return faixaCabe(cen, fx) ? [{ fx }] : []; }
        const lados = p.sentidoRua === 'esq' ? [false] : p.sentidoRua === 'dir' ? [true] : [false, true];
        const ts = [...G.serie(0, Lf - F.L, Math.max(1, (Lf - F.L) / 7)), Lf - F.L];
        const out = [];
        for (const m of lados) for (const t of ts) { const fx = posicionarFaixa(F, t, m); if (faixaCabe(cen, fx)) out.push({ fx }); }
        return out;
    }
    const portaoDe = c => c.fx ? c.fx.portao : c.portao;

    /* =========================================================
       PROGRAMAÇÃO DINÂMICA DAS FAIXAS (plano θ)
       Escolhe, de baixo para cima, a sequência de peças que mais vagas dá no domínio da grade:
         vão (0,2 m) • fileira+via+fileira • via+fileira • fileira+via (cada uma de um tipo de vaga) •
         no perimetral, a 1ª e a última fileira podem ser servidas pelo anel.
       Peças vizinhas encostam: as fileiras de corredores vizinhos ficam frente a frente. Cada corredor custa um pouco
       (no empate, menos pavimento). Devolve { valor, corredores: [{ y (base da via), tau }] }
       ========================================================= */
    function programacaoFaixas(PT, modo, tipos, p, fxRes = []) {
        const perim = modo === 'perimetral';
        if (perim && !PT.anel) return null;
        const g0 = perim ? PT.anel.gI : PT.g, lim = perim ? PT.anel.limI : PT.lim;
        // cache da grade com faixa + tabelas up/dn por (modo, fx, tau): na fase grossa evita recomputar tudo em 'misto'
        const fxChave = fxRes.length ? fxRes.map(q => q[0][0].toFixed(2) + ',' + q[0][1].toFixed(2) + ',' + q[2][0].toFixed(2)).join(';') : '';
        const kBase = 'pd|' + (perim ? 'P' : 'G') + '|' + fxChave;
        let gd = PT.cache.get(kBase);
        if (!gd) {
            gd = fxRes.length ? (g => (fxRes.forEach(q => pintar(g, q)), g))(mesmaGrade(g0, true)) : g0;
            if (PT.cache.size > 40) PT.cache.clear();
            PT.cache.set(kBase, gd);
        }
        const dl = 0.2, Y0 = lim[1], N = Math.max(1, Math.floor((lim[3] - Y0) / dl));
        const info = tipos.map(tau => {
            const tv = tipoVaga(tau, p), w = larguraCorredor(tau, p, modo);
            const kTau = kBase + '|' + tau + '|' + w.toFixed(2);
            let reg = PT.cache.get(kTau);
            if (!reg) {
                const nd = Math.ceil(tv.d / dl - 1e-6), nw = Math.ceil(w / dl - 1e-6);
                const up = new Float32Array(N + 1), dn = new Float32Array(N + 1), shift = nw - nd;
                for (let m = 0; m <= N; m++) {
                    const y = Y0 + m * dl;
                    up[m] = contarFaixa(gd, y - nw * dl, y + nd * dl, tv);   // via [y - w, y] e fileira acima
                }
                for (let m = 0; m <= N; m++) {
                    const k = m + shift;
                    dn[m] = k >= 0 && k <= N ? up[k] : contarFaixa(gd, Y0 + (m - nd) * dl, Y0 + (m + nw) * dl, tv);   // mesma faixa deslocada
                }
                reg = { tau, tv, w, nd, nw, up, dn };
                PT.cache.set(kTau, reg);
            }
            return reg;
        });
        const best = new Float64Array(N + 1).fill(-Infinity), de = new Int32Array(N + 1).fill(-1), peca = new Int32Array(N + 1).fill(-1);
        const relax = (j, v, i, pc) => { if (j <= N && v > best[j] + 1e-9) { best[j] = v; de[j] = i; peca[j] = pc; } };
        const CUSTO = 0.05;
        // VIAS OBRIGATÓRIAS (opcional; aba 2: via entre as frentes de blocos): a peça cuja via cobre a linha pedida ganha um
        // bônus grande (só quando a linha fica na horizontal neste θ). Sem p.viasObrigatorias, nada muda.
        const obrig = (p.viasObrigatorias || []).map(o => G.girar(o.pts, PT.ang).map(q => q[1]))
            .filter(ys => Math.max(...ys) - Math.min(...ys) < 0.6).map(ys => ys.reduce((s, y) => s + y, 0) / ys.length);
        const bonus = (ia, nw) => { if (!obrig.length) return 0; const ya = Y0 + ia * dl, yb = ya + nw * dl; return obrig.reduce((s, ym) => s + (ya <= ym - 0.4 && yb >= ym + 0.4 ? 1000 : 0), 0); };
        best[0] = 0;
        let ndA = 0, baseAnel = 0, topoAnel = 0;
        if (perim) {
            const tv90 = tipoVaga(90, p);
            ndA = Math.ceil(tv90.d / dl - 1e-6);
            baseAnel = contarFaixa(gd, Y0, Y0 + ndA * dl, tv90);
            topoAnel = contarFaixa(gd, Y0 + (N - ndA) * dl, Y0 + N * dl, tv90);
            relax(ndA, baseAnel, 0, 900);
        }
        for (let i = 0; i < N; i++) {
            const b = best[i];
            if (b === -Infinity) continue;
            relax(i + 1, b, i, 0);
            info.forEach((t, k) => {
                if (i + 2 * t.nd + t.nw <= N) relax(i + 2 * t.nd + t.nw, b + t.dn[i + t.nd] + t.up[i + t.nd + t.nw] - CUSTO + bonus(i + t.nd, t.nw), i, 1 + 3 * k);
                if (i + t.nw + t.nd <= N) {
                    relax(i + t.nw + t.nd, b + t.up[i + t.nw] - CUSTO + bonus(i, t.nw), i, 2 + 3 * k);
                    relax(i + t.nw + t.nd, b + t.dn[i + t.nd] - CUSTO + bonus(i + t.nd, t.nw), i, 3 + 3 * k);
                }
            });
        }
        let fim = N, valor = best[N];
        if (perim && N - ndA >= 0 && best[N - ndA] > -Infinity && best[N - ndA] + topoAnel > valor) { valor = best[N - ndA] + topoAnel; fim = N - ndA; }
        const corredores = [];
        for (let j = fim; j > 0 && de[j] >= 0;) {
            const i = de[j], pc = peca[j];
            if (pc >= 1 && pc < 900) {
                const k = Math.floor((pc - 1) / 3), tipo = (pc - 1) % 3, t = info[k];
                const yBase = Y0 + (tipo === 1 ? i : i + t.nd) * dl;
                corredores.push({ y: yBase, tau: t.tau });
            }
            j = i;
        }
        corredores.reverse();
        return { valor, corredores };
    }
    /* padrão uniforme: um corredor a cada módulo (fileira + via + fileira), a partir de y0 + off */
    function corredoresUniformes(PT, modo, tau, off, p) {
        const perim = modo === 'perimetral' && PT.anel;
        const tv = tipoVaga(tau, p), w = larguraCorredor(tau, p, modo), M = 2 * tv.d + w;
        const lim = perim ? PT.anel.limI : PT.lim, y0 = lim[1] + (perim ? tipoVaga(90, p).d : 0);
        const out = [];
        for (let y = y0 + off; y + w <= lim[3] + 1e-9; y += M) out.push({ y, tau });
        return out;
    }
    function configsTroncos(PT, modo, gx, p) {
        const [X0, , X1] = PT.lim, wv = p.viaCirc, L = p.vagaC;
        const dentro = s => s >= X0 - 1e-6 && s + wv <= X1 + 1e-6;
        const uniq = xs => xs.filter(dentro).sort((m, n) => m - n).filter((x, i, arr) => !i || x - arr[i - 1] > 0.75);
        if (modo === 'pente') return uniq([gx - wv / 2, X0, X0 + L, (X0 + X1) / 2 - wv / 2, X1 - wv - L, X1 - wv]).map(s => [s]);
        if (modo !== 'anel') return [[]];
        const esq = uniq([X0, X0 + L, gx - wv / 2]), dir = uniq([X1 - wv, X1 - wv - L, gx - wv / 2]), out = [];
        esq.forEach(s1 => dir.forEach(s2 => { if (s2 - s1 >= wv + 4 * L) out.push([s1, s2]); }));
        return out;
    }

    /* =========================================================
       UM LAYOUT
       c = { th, modo, familia, tipos, corredores: [{ y, tau }], desloc, troncos: [x...], fx (faixa posicionada) ou
             portao: [x, 0], podas: [...] }
       ========================================================= */
    let nAval = 0;
    /* falta: quantas vias obrigatórias (p.viasObrigatorias: [{ pts (plano local), cobertura }]) o arranjo não cumpre —
       pontos da linha pedida dentro de alguma via da circulação. Sem vias obrigatórias, 0 */
    function faltaVias(r, PT, p) {
        if (!p.viasObrigatorias || !p.viasObrigatorias.length || !r.vias) return 0;
        return p.viasObrigatorias.filter(o => {
            const pts = G.girar(o.pts, PT.ang);
            const dentro = pts.filter(q => r.vias.some(v => v.P && G.dentro(q, v.P))).length;
            return dentro < (o.cobertura ?? 0.8) * pts.length - 1e-9;
        }).length;
    }
    function avaliar(cen, PT, c, p, fino = false, completo = false) {
        const r = avaliarBase(cen, PT, c, p, fino, completo);
        if (p.viasObrigatorias && p.viasObrigatorias.length) r.falta = faltaVias(r, PT, p);
        return r;
    }
    function avaliarBase(cen, PT, c, p, fino = false, completo = false) {
        nAval++;
        const { g, E } = PT, r = g.r, wv = p.viaCirc;
        const perim = c.modo === 'perimetral';
        if (perim && !PT.anel) return { n: 0, pav: 0, c, vagas: [], vias: [], erro: 'sem anel perimetral' };
        const gCor = perim ? PT.anel.gEd : g;
        const fxRes = c.fx ? c.fx.res.map(q => G.girar(q, PT.ang)) : [];
        const fxBb = fxRes.map(G.limites);
        const podas = new Set(c.podas || []), pontas = [];
        const desl = c.desloc || 0;

        // 1. corredores, cada um com o seu tipo de vaga
        const corredores = [];
        (c.corredores || []).forEach((cd, k) => {
            const tv = tipoVaga(cd.tau, p), wa = larguraCorredor(cd.tau, p, c.modo), ya = cd.y + desl, minSeg = Math.max(2 * tv.passo, wv);
            const ck = (perim ? 'e' : 'g') + ya.toFixed(2) + '|' + wa + '|' + minSeg.toFixed(2);
            if (!PT.cache.has(ck)) PT.cache.set(ck, trechosLivresX(gCor, ya, ya + wa, minSeg).map(([a, b]) => [a + r, b - r]));
            subtrair(PT.cache.get(ck), fxRes.map(q => G.xNaFaixa(q, ya, ya + wa)).filter(Boolean), minSeg)
                .forEach(([a, b]) => corredores.push({ y: ya, a, b, k, tau: cd.tau, tv, wa, minSeg }));
        });
        // 2. troncos (pente / anel)
        const troncos = [];
        if (!perim) for (const s of c.troncos || []) {
            const ck = 't' + s.toFixed(2) + '|' + wv;
            if (!PT.cache.has(ck)) PT.cache.set(ck, trechosLivresY(g, s, s + wv, wv).map(([a, b]) => [a + r, b - r]));
            subtrair(PT.cache.get(ck), fxRes.map(q => G.xNaFaixa(q.map(([x, y]) => [y, x]), s, s + wv)).filter(Boolean), wv)
                .forEach(([a, b]) => troncos.push({ x: s, a, b }));
        }
        // 3. corredores x circulação
        const vias = [];
        let iMao = 0;
        for (const cr of corredores) {
            let a = cr.a, b = cr.b, cabA = false, cabB = false;
            const unica = cr.tau !== 90;
            if (!perim) {
                const ts = troncos.filter(tr => tr.x < cr.b - 1e-6 && tr.x + wv > cr.a + 1e-6 && cr.y >= tr.a - 1e-6 && cr.y + cr.wa <= tr.b + 1e-6);
                if (!ts.length || ((c.modo === 'anel' || unica) && ts.length < 2)) continue;
                const xs = ts.map(t => t.x), tMin = Math.min(...xs), tMax = Math.max(...xs) + wv;
                if (unica) { a = Math.max(a, tMin); b = Math.min(b, tMax); }
                else if (p.beco > 0) { a = Math.max(a, tMin - p.beco); b = Math.min(b, tMax + p.beco); }
                // PONTAS sem saída além do último tronco: o refino testa PODA (termina no tronco) e CABEÇA (a rua termina
                // uma vaga antes e o fim vira vagas a 90° giradas, de frente para a rua)
                const id = cr.k + '|' + cr.a.toFixed(1), Lc = p.vagaC, curta = s0 => c.podaCurta && s0 <= 1.5 * Lc + 0.5;
                if (podas.has(id + '|a') || (a < tMin - 0.5 && curta(tMin - a))) a = Math.max(a, tMin);
                else if (a < tMin - 0.5) {
                    const op = [id + '|a'];
                    if (!unica && tMin - a > Lc + 1) { if (podas.has(id + '|ac')) { a += Lc; cabA = true; } else op.push(id + '|ac'); }
                    pontas.push(op);
                }
                if (podas.has(id + '|b') || (b > tMax + 0.5 && curta(b - tMax))) b = Math.min(b, tMax);
                else if (b > tMax + 0.5) {
                    const op = [id + '|b'];
                    if (!unica && b - tMax > Lc + 1) { if (podas.has(id + '|bc')) { b -= Lc; cabB = true; } else op.push(id + '|bc'); }
                    pontas.push(op);
                }
            }
            if (b - a < cr.minSeg) continue;
            const sen = unica ? ((iMao++) % 2 ? -1 : 1) : 0;
            const cabecas = [...(cabA ? [{ x: a, lado: 1 }] : []), ...(cabB ? [{ x: b, lado: -1 }] : [])].map(h => ({ ...h, y: cr.y }));
            const extra = { k: cr.k, tau: cr.tau, cabecas };
            vias.push(sen < 0 ? via('corredor', [b, cr.y + cr.wa / 2], [-1, 0], b - a, cr.wa, 1, { ...extra, cab0: cabB, cab1: cabA })
                              : via('corredor', [a, cr.y + cr.wa / 2], [1, 0], b - a, cr.wa, sen, { ...extra, cab0: cabA, cab1: cabB }));
        }
        const vTroncos = troncos.map(tr => via('tronco', [tr.x + wv / 2, tr.a], [0, 1], tr.b - tr.a, wv));
        // anel perimetral, cortado pela faixa de acúmulo
        const vAnel = [];
        if (perim) PT.anel.vias.forEach(v => {
            const cortes = [];
            fxRes.forEach((q, i) => {
                if (!G.cruzaCaixas(v.bb, fxBb[i])) return;
                const tq = q.map(pt => { const dx = pt[0] - v.o[0], dy = pt[1] - v.o[1]; return [dx * v.u[0] + dy * v.u[1], dx * v.n[0] + dy * v.n[1]]; });
                const rr = G.xNaFaixa(tq, -v.w / 2, v.w / 2);
                if (rr) cortes.push(rr);
            });
            subtrair([[0, v.len]], cortes, 1).forEach(([t0, t1]) => vAnel.push(via('anel', paraXY(v, [t0, 0]), v.u, t1 - t0, v.w)));
        });

        // 4. acesso: dos portões, perpendicular à frente, até tocar uma via
        const o = G.girarPt(portaoDe(c), PT.ang), u = G.girarPt([0, 1], PT.ang);
        const alvo = [...vAnel, ...vias, ...vTroncos], passo = 0.5;
        const obstaculo = q => { const bq = G.limites(q); return PT.obst.some((ob, i) => G.cruzaCaixas(bq, PT.obstBb[i]) && G.sobrepoem(q, ob)); };
        let len = 0, chegou = null;
        while (len < 500) {
            const pedaco = via('x', [o[0] + u[0] * len, o[1] + u[1] * len], u, passo, wv).P;
            if (!G.contido(G.encolherPoli(pedaco, 0.03), PT.lote) || obstaculo(pedaco)) break;
            len += passo;
            const q = via('x', o, u, len, wv).P, bq = G.limites(q);
            chegou = alvo.find(v => G.cruzaCaixas(bq, v.bb) && G.sobrepoem(q, v.P));
            if (chegou) break;
        }
        if (!chegou) return { n: 0, pav: 0, c, vagas: [], vias: [], erro: 'o acesso não chega a nenhuma via' };
        for (let extra = 0; extra < wv / 2 && G.contido(G.encolherPoli(via('x', o, u, len + passo, wv).P, 0.03), PT.lote); extra += passo) len += passo;
        const acesso = via('acesso', o, u, len, wv);

        // 5. ligação (busca em largura a partir do acesso)
        let todas = [acesso, ...vAnel, ...vTroncos, ...vias];
        /* BOCA entre duas vias (2026-11-25, "esse cruzamento de vias é um erro"): só estão ligadas se o encontro tiver pelo
           menos 90% da largura da via mais estreita — encostar pelo canto ou por uma fresta não deixa o carro virar */
        const recorte = (A, B) => {                        // A ∩ B (convexos), Sutherland–Hodgman
            const sg = G.areaDe(B) >= 0 ? 1 : -1;
            let out = A;
            for (let i = 0; i < B.length && out.length; i++) {
                const a = B[i], b = B[(i + 1) % B.length], ins = q => sg * ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) >= -1e-9;
                const ent = out; out = [];
                for (let k = 0; k < ent.length; k++) {
                    const P = ent[k], Q = ent[(k + 1) % ent.length], pi = ins(P), qi = ins(Q);
                    if (pi) out.push(P);
                    if (pi !== qi) {
                        const d1 = (b[0] - a[0]) * (P[1] - a[1]) - (b[1] - a[1]) * (P[0] - a[0]), d2 = (b[0] - a[0]) * (Q[1] - a[1]) - (b[1] - a[1]) * (Q[0] - a[0]), t = d1 / (d1 - d2);
                        out.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]);
                    }
                }
            }
            return out;
        };
        const boca = (A, B, wA, wB) => {
            const I = recorte(A, B);
            if (I.length < 3) return false;
            let d = 0;
            for (let i = 0; i < I.length; i++) for (let j = i + 1; j < I.length; j++) d = Math.max(d, Math.hypot(I[i][0] - I[j][0], I[i][1] - I[j][1]));
            return d >= 0.9 * Math.min(wA || wv, wB || wv);
        };
        const ligadas = lista => {
            const enc = lista.map(v => G.encolherPoli(v.P, -0.05)), bbs = enc.map(G.limites);
            const lig = new Array(lista.length).fill(false), fila = [0];
            lig[0] = true;
            while (fila.length) {
                const i = fila.shift();
                for (let j = 0; j < lista.length; j++) if (!lig[j] && G.cruzaCaixas(bbs[i], bbs[j]) && G.sobrepoem(enc[i], enc[j]) && boca(enc[i], enc[j], lista[i].w, lista[j].w)) { lig[j] = true; fila.push(j); }
            }
            return lista.filter((_, i) => lig[i]);
        };
        let rede = ligadas(todas);
        if (perim) {
            // corredor de mão única: as duas pontas no anel (senão fica sem saída)
            const toca = (P, lista) => { const e = G.encolherPoli(P, -0.05), be = G.limites(e); return lista.some(v => G.cruzaCaixas(be, v.bb) && G.sobrepoem(e, v.P)); };
            const anelLig = rede.filter(v => v.tipo === 'anel' || v.tipo === 'acesso');
            rede = rede.filter(v => {
                if (v.tipo !== 'corredor' || !v.sen) return true;
                const ponta = t => via('x', paraXY(v, [t, 0]), v.u, Math.min(0.6, v.len), v.w).P;
                return toca(ponta(0), anelLig) && toca(ponta(Math.max(0, v.len - 0.6)), anelLig);
            });
            rede = ligadas(rede);
        } else {
            // troncos sem corredor: fora (salvo o caminho do acesso); pontas de tronco além do último corredor: cortadas
            const encMap = new Map();
            const encInfo = v => { let e = encMap.get(v); if (!e) { const P = G.encolherPoli(v.P, -0.05); e = { P, bb: G.limites(P) }; encMap.set(v, e); } return e; };
            const tocaVia = (cv, v) => { const e = encInfo(cv); return G.cruzaCaixas(e.bb, v.bb) && G.sobrepoem(e.P, v.P); };
            rede = rede.filter(v => v.tipo !== 'tronco' || rede.some(cv => cv.tipo === 'corredor' && tocaVia(cv, v)) || tocaVia(acesso, v));
            rede = rede.map(v => {
                if (v.tipo !== 'tronco') return v;
                const ys = rede.filter(cv => cv.tipo !== 'tronco' && tocaVia(cv, v)).flatMap(cv => [cv.bb[1], cv.bb[3]]);
                if (!ys.length) return v;
                const a0 = Math.max(v.o[1], Math.min(...ys)), b0 = Math.min(v.o[1] + v.len, Math.max(...ys));
                return via('tronco', [v.o[0], a0], [0, 1], b0 - a0, wv);
            });
        }

        /* REDE DADA (ajuste manual, 2026-11-25 "altero a via para 5 m, peço para recalcular e ela volta para 6 m"): as vias do
           usuário (plano θ) entram como estão — posição, comprimento e largura — e só as vagas são refeitas em volta delas */
        let acessoDado = null;
        if (c.redeDada && c.redeDada.length) {
            const dadas = c.redeDada.map(d => via(d.tipo, d.o, d.u, d.len, d.w, d.sen || 0, { tau: d.tau ?? 90, cab0: !!d.cab0, cab1: !!d.cab1, cabecas: [] }));
            acessoDado = dadas.find(v => v.tipo === 'acesso') || dadas[0];
            rede = ligadas([acessoDado, ...dadas.filter(v => v !== acessoDado)]);
        }

        // 6. vagas
        const vagas = [], hash = new Map(), H = 6, invH = 1 / H, EPS_L = 1e-7;
        const chaves = bb => { const ks = []; for (let i = Math.floor(bb[0] * invH); i <= Math.floor(bb[2] * invH); i++) for (let j = Math.floor(bb[1] * invH); j <= Math.floor(bb[3] * invH); j++) ks.push(i * 100003 + j); return ks; };
        rede.forEach(v => { v.ret = Math.abs(v.u[0] * v.u[1]) < 1e-9; });
        if (!g.soma) somar(g);
        const gx0 = g.x0, gy0 = g.y0, gnx = g.nx, gny = g.ny, ginvR = 1 / r, gx1 = gx0 + gnx * r, gy1 = gy0 + gny * r;
        const gcel = g.cel, gsoma = g.soma, gW = gnx + 1, nRede = rede.length, nFx = fxRes.length, nObst = PT.obst.length;
        // ret = retângulo alinhado aos eixos (basta comparar caixas); fil = fileira (as da mesma fileira não se sobrepõem)
        const livre = (P, ret, fil) => {
            const p0 = P[0], p1 = P[1], p2 = P[2], p3 = P[3];
            let x0 = p0[0], x1 = x0, y0 = p0[1], y1 = y0;
            if (p1[0] < x0) x0 = p1[0]; else if (p1[0] > x1) x1 = p1[0];
            if (p1[1] < y0) y0 = p1[1]; else if (p1[1] > y1) y1 = p1[1];
            if (p2[0] < x0) x0 = p2[0]; else if (p2[0] > x1) x1 = p2[0];
            if (p2[1] < y0) y0 = p2[1]; else if (p2[1] > y1) y1 = p2[1];
            if (p3[0] < x0) x0 = p3[0]; else if (p3[0] > x1) x1 = p3[0];
            if (p3[1] < y0) y0 = p3[1]; else if (p3[1] > y1) y1 = p3[1];
            const bx0 = x0 + 0.01, by0 = y0 + 0.01, bx1 = x1 - 0.01, by1 = y1 - 0.01;
            const cx = (bx0 + bx1) * 0.5, cy = (by0 + by1) * 0.5;
            // rejeição rápida em 1 célula no centro + soma acumulada na caixa da vaga (sem alocar bb nem chamar ocupadas4)
            const ci = Math.floor((cx - gx0) * ginvR), cj = Math.floor((cy - gy0) * ginvR);
            if (ci < 0 || ci >= gnx || cj < 0 || cj >= gny || gcel[cj * gnx + ci]) return false;
            let Pe0 = null;
            const Pe = () => Pe0 || (Pe0 = G.encolherPoli(P, 0.01));
            const qx0 = bx0 - r, qy0 = by0 - r, qx1 = bx1 + r, qy1 = by1 + r;
            let oc = 1;
            if (qx0 >= gx0 && qy0 >= gy0 && qx1 <= gx1 && qy1 <= gy1) {
                const ia = Math.ceil((qx0 - gx0) * ginvR - 0.5), ib = Math.floor((qx1 - gx0) * ginvR - 0.5);
                const ja = Math.ceil((qy0 - gy0) * ginvR - 0.5), jb = Math.floor((qy1 - gy0) * ginvR - 0.5);
                oc = (ib < ia || jb < ja) ? 0 : gsoma[(jb + 1) * gW + ib + 1] - gsoma[ja * gW + ib + 1] - gsoma[(jb + 1) * gW + ia] + gsoma[ja * gW + ia];
            }
            if (oc) {
                if (!G.contido(Pe(), E)) return false;
                for (let i = 0; i < nObst; i++) {
                    const obb = PT.obstBb[i];
                    if (bx0 < obb[2] - EPS_L && obb[0] < bx1 - EPS_L && by0 < obb[3] - EPS_L && obb[1] < by1 - EPS_L && G.sobrepoem(Pe(), PT.obst[i])) return false;
                }
            }
            for (let i = 0; i < nFx; i++) {
                const fbb = fxBb[i];
                if (bx0 < fbb[2] - EPS_L && fbb[0] < bx1 - EPS_L && by0 < fbb[3] - EPS_L && fbb[1] < by1 - EPS_L && G.sobrepoem(Pe(), fxRes[i])) return false;
            }
            for (let i = 0; i < nRede; i++) {
                const v = rede[i], vbb = v.bb;
                if (bx0 < vbb[2] - EPS_L && vbb[0] < bx1 - EPS_L && by0 < vbb[3] - EPS_L && vbb[1] < by1 - EPS_L && ((ret && v.ret) || G.sobrepoem(Pe(), v.P))) return false;
            }
            const i0 = Math.floor(bx0 * invH), i1 = Math.floor(bx1 * invH), j0 = Math.floor(by0 * invH), j1 = Math.floor(by1 * invH);
            for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
                const lista = hash.get(i * 100003 + j);
                if (!lista) continue;
                for (let k = 0, nl = lista.length; k < nl; k++) {
                    const w = vagas[lista[k]], wbb = w.bb;
                    if (w.fil !== fil && bx0 < wbb[2] - EPS_L && wbb[0] < bx1 - EPS_L && by0 < wbb[3] - EPS_L && wbb[1] < by1 - EPS_L && ((ret && w.ret) || G.sobrepoem(Pe(), w.P))) return false;
                }
            }
            livre.x0 = x0; livre.y0 = y0; livre.x1 = x1; livre.y1 = y1;
            return true;
        };
        const busca = fino ? 0.1 : 0.25;
        let nFil = 0;
        // fileira gulosa (a 1ª posição livre, depois de passo em passo — ótima para vagas iguais numa margem); quando um
        // trecho volta a ficar livre, a bisseção acha o início exato (sem ela a fileira perde a "fase" e uma vaga no fim)
        /* FRENTE INTEIRA PARA A VIA (2026-11-25, "vaga 6 não existe na vida real"): a fileira pode começar meia vaga antes
           da via (o canto que dá para a via cruzada); a vaga só vale se a frente toda — 10%, 50% e 90% da largura, 0,30 m
           para dentro — cair numa via. Sem isso, a vaga do fim da fileira ficava meio tapada pela fileira vizinha */
        const temFrente = (P, v, lado) => {
            let melhor = null, dMin = Infinity;
            for (let i = 0; i < P.length; i++) {
                const a = P[i], b = P[(i + 1) % P.length], d = Math.abs(((a[0] + b[0]) / 2 - v.o[0]) * v.n[0] + ((a[1] + b[1]) / 2 - v.o[1]) * v.n[1]);
                if (d < dMin) { dMin = d; melhor = [a, b]; }
            }
            const [a, b] = melhor, ox = -lado * v.n[0] * 0.3, oy = -lado * v.n[1] * 0.3;
            const fr = [0.1, 0.5, 0.9].map(s => [a[0] + (b[0] - a[0]) * s + ox, a[1] + (b[1] - a[1]) * s + oy]);
            temFrente.fr = fr;                                                     // guardado na vaga (passada final)
            const naVia = (q, r) => r.P && q[0] >= r.bb[0] && q[0] <= r.bb[2] && q[1] >= r.bb[1] && q[1] <= r.bb[3] && G.dentro(q, r.P);
            return fr.every(q => naVia(q, v) || rede.some(r => r !== v && naVia(q, r)));
        };
        /* ALINHAMENTO (só no arranjo final, 2026-11-25 "observe esse desalinhamento"): cada trecho contínuo de vagas a 90° ou
           paralelas desliza em bloco, sem perder vaga, dentro da folga que ele tem: (1) para as divisões coincidirem com as
           vagas do outro lado da mesma via; (2) sem vagas do outro lado, para o fim encostar na via seguinte */
        const fases = new Map();
        const alinharTrecho = (run, v, lado, tvx, poli, ok, t1, semFrente) => {
            const ts = run.map(i => vagas[i].t), tU = ts[ts.length - 1], passo = tvx.passo;
            const okD = d => tU + d + tvx.fm <= t1 + 1e-9 && run.every((i, k) => ok(poli(ts[k] + d)));
            let lo = 0, hi = passo * 0.999;
            if (okD(hi)) lo = hi; else for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; if (okD(m)) lo = m; else hi = m; }
            const dMax = lo;
            if (dMax < 0.02) return;
            let d = 0;
            const opp = ((fases.get(v) || {})[(-lado) + ':' + tvx.a] || []).filter(t => t > ts[0] - passo && t < tU + passo);
            if (opp.length) {
                const dd = (((opp[0] - ts[0]) % passo) + passo) % passo;
                if (dd <= dMax + 1e-6) d = dd;
            } else {
                const P = poli(tU + dMax), c = G.centro(P), ext = Math.max(...P.map(q => (q[0] - c[0]) * v.u[0] + (q[1] - c[1]) * v.u[1]));
                const q = [c[0] + v.u[0] * (ext + 0.15), c[1] + v.u[1] * (ext + 0.15)];
                if (rede.some(r => r !== v && r.P && G.dentro(q, r.P))) d = dMax;
            }
            // desliza (alinhamento) e, com a folga que restar, a última vaga ALARGA até a via seguinte (até 1,00 m a mais): a fileira
            // fecha nas duas pontas, sem a sobra entre a vaga e a via
            if (d >= 0.005) run.forEach((i, k) => {
                const P = poli(ts[k] + d), w = vagas[i];
                w.P = P; w.bb = G.limites(P); w.t = ts[k] + d;
                if (!semFrente) { temFrente(P, v, lado); w.fr = temFrente.fr; }
                chaves(w.bb).forEach(kk => { if (!hash.has(kk)) hash.set(kk, []); const l = hash.get(kk); if (!l.includes(i)) l.push(i); });
            });
            const resto = dMax - d;
            if (resto < 0.01 || resto > 1.0 || tvx.a !== 90) return;
            const i = run[run.length - 1], w = vagas[i], tw = ts[ts.length - 1] + d, P2 = poli(tw + resto), c = G.centro(P2);
            const ext = Math.max(...P2.map(q => (q[0] - c[0]) * v.u[0] + (q[1] - c[1]) * v.u[1]));
            const q = [c[0] + v.u[0] * (ext + 0.15), c[1] + v.u[1] * (ext + 0.15)];
            if (!rede.some(r => r !== v && r.P && G.dentro(q, r.P))) return;
            const pr = z => z[0] * v.u[0] + z[1] * v.u[1], mx = Math.max(...w.P.map(pr));
            w.P = w.P.map((z, k) => (pr(z) > mx - 0.01 ? P2[k] : z)); w.bb = G.limites(w.P); w.larga = resto;
            if (!semFrente) { temFrente(w.P, v, lado); w.fr = temFrente.fr; }
            chaves(w.bb).forEach(kk => { if (!hash.has(kk)) hash.set(kk, []); const l = hash.get(kk); if (!l.includes(i)) l.push(i); });
        };
        const fileira = (v, lado, tvx, sen, rotulo) => {
            const qf = lado * v.w / 2, ret = v.ret && (tvx.a === 90 || tvx.a === 0), fil = nFil++;
            const t1 = v.len - (v.cab1 ? tvx.fm : 0), poli = t => vagaTQ(tvx, t, qf, lado, sen, p, v);
            const semFrente = rotulo === 'cabeca' || !v.w;
            const ok = semFrente ? P => livre(P, ret, fil) : P => livre(P, ret, fil) && temFrente(P, v, lado);
            let falha = null, run = [];
            const alinha = completo && (tvx.a === 90 || tvx.a === 0) && !semFrente;
            const fechar = () => { if (alinha && run.length) alinharTrecho(run, v, lado, tvx, poli, ok, t1, semFrente); run = []; };
            for (let t = v.cab0 ? 0 : -tvx.fm; t + tvx.fm <= t1 + 1e-9;) {
                let P = poli(t);
                if (ok(P)) {
                    let frOk = semFrente ? null : temFrente.fr;
                    let bb = [livre.x0, livre.y0, livre.x1, livre.y1];
                    if (falha != null) {
                        let lo = falha, hi = t;
                        for (let k = 0; k < 8; k++) { const m = (lo + hi) / 2, Pm = poli(m); if (ok(Pm)) { hi = m; P = Pm; bb = [livre.x0, livre.y0, livre.x1, livre.y1]; if (!semFrente) frOk = temFrente.fr; } else lo = m; }
                        t = hi;
                    }
                    const iv = vagas.length;
                    vagas.push({ P, bb, ret, fil, t, a: tvx.a, via: rotulo || v.tipo, fr: frOk });
                    chaves(bb).forEach(kk => { if (!hash.has(kk)) hash.set(kk, []); hash.get(kk).push(iv); });
                    run.push(iv);
                    t += tvx.passo;
                    falha = null;
                } else { if (falha == null) fechar(); falha = t; t += busca; }
            }
            fechar();
            if (alinha) { const f = fases.get(v) || {}; f[lado + ':' + tvx.a] = vagas.filter(w => w.fil === fil).map(w => w.t); fases.set(v, f); }
        };
        const tv90 = tipoVaga(90, p), tvPar = tipoVaga(0, p);
        const doCorredor = v => tipoVaga(v.tau, p);
        if (perim) {
            // de costas para a divisa; depois os corredores e o lado de dentro do anel (ordem 1: o lado de dentro antes)
            const corr = () => rede.filter(v => v.tipo === 'corredor').forEach(v => { fileira(v, 1, doCorredor(v), 1); fileira(v, -1, doCorredor(v), 1); });
            const dentroAnel = () => rede.filter(v => v.tipo === 'anel').forEach(v => fileira(v, 1, tv90, 1, 'anel'));
            rede.filter(v => v.tipo === 'anel').forEach(v => fileira(v, -1, tv90, 1, 'perimetro'));
            if (c.ordem === 1) { dentroAnel(); corr(); } else { corr(); dentroAnel(); }
        } else {
            rede.filter(v => v.tipo === 'corredor').forEach(v => { fileira(v, 1, doCorredor(v), 1); fileira(v, -1, doCorredor(v), 1); });
            rede.filter(v => v.tipo === 'tronco').forEach(v => { fileira(v, 1, tv90, 1); fileira(v, -1, tv90, 1); });
        }
        rede.filter(v => v.tipo === 'acesso').forEach(v => { fileira(v, 1, tv90, 1); fileira(v, -1, tv90, 1); });
        rede.filter(v => v.cabecas && v.cabecas.length).forEach(v => v.cabecas.forEach(h => {
            const aux = via('cabeca', [h.x, h.y], [0, 1], v.w, 0, 0, { cab0: true, cab1: true });
            fileira(aux, h.lado, tv90, 1, 'cabeca');
        }));
        // PREENCHIMENTO (só no arranjo final): nas sobras ao longo das vias, vagas inclinadas (60° e 45°, onde a via tem a
        // largura do ângulo; na mão única, só no sentido do tráfego) e, por fim, paralelas — os dentes de serra das divisas oblíquas
        if (p.preencher !== false && completo) {
            [60, 45].map(a => tipoVaga(a, p)).forEach(tvI => rede.forEach(v => {
                if (v.tipo === 'x' || v.w + 1e-9 < larguraVia(tvI.a, p)) return;
                [1, -1].forEach(lado => (v.sen ? [1] : [1, -1]).forEach(sen => fileira(v, lado, tvI, sen, 'inclinada')));
            }));
        }
        if (p.preencher !== false) rede.filter(v => v.w >= p.via0 - 1e-9).forEach(v => { fileira(v, 1, tvPar, 1, 'paralela'); fileira(v, -1, tvPar, 1, 'paralela'); });

        /* PASSADA FINAL (2026-11-25, "uma vaga NUNCA pode sobrepor a outra"): sai a vaga colocada depois que se sobrepõe a
           outra (de qualquer fileira) ou que tapa a frente de outra (as amostras da frente caem dentro dela) */
        const fora = new Set();
        const encV = vagas.map(w => G.encolherPoli(w.P, 0.005));
        const encBb = encV.map(G.limites);
        for (let j = 0; j < vagas.length; j++) {
            const vj = vagas[j], eBj = encBb[j], viz = new Set();
            const i0 = Math.floor(vj.bb[0] / H), i1 = Math.floor(vj.bb[2] / H), j0 = Math.floor(vj.bb[1] / H), j1 = Math.floor(vj.bb[3] / H);
            for (let ix = i0; ix <= i1; ix++) for (let iy = j0; iy <= j1; iy++) {
                const l = hash.get(ix * 100003 + iy);
                if (l) for (let k = 0; k < l.length; k++) if (l[k] < j) viz.add(l[k]);
            }
            for (const i of viz) {
                if (fora.has(i)) continue;
                const vi = vagas[i];
                if (!G.cruzaCaixas(eBj, vi.bb) && !(vi.fr && vi.fr.some(q => q[0] >= vj.bb[0] && q[0] <= vj.bb[2] && q[1] >= vj.bb[1] && q[1] <= vj.bb[3]))) continue;
                if (G.sobrepoem(encV[j], vi.P) || G.sobrepoem(encV[i], vj.P) || (vi.fr && vi.fr.some(q => G.dentro(q, vj.P))) || (vj.fr && vj.fr.some(q => G.dentro(q, vi.P)))) { fora.add(j); break; }
            }
        }
        if (fora.size) { const ficam = vagas.filter((_, i) => !fora.has(i)); vagas.length = 0; vagas.push(...ficam); }
        vagas.forEach(w => { delete w.fr; });
        /* PONTA DA VIA SEM SAÍDA (arranjo final): se a ponta da via para a até 0,60 m de vagas, a via estica até encostar nelas
           (o comprimento arredondado deixava um vão entre a via e as costas das vagas) */
        if (completo) rede.forEach(v => {
            if (!v.P || !v.w || v.tipo === 'x') return;
            for (const ponta of [0, 1]) {
                const sg = ponta ? 1 : -1, t0 = ponta ? v.len : 0;
                let gap = Infinity;
                const bbV = G.limites([...v.P, ...v.P.map(q => [q[0] + v.u[0] * sg * 0.6, q[1] + v.u[1] * sg * 0.6])]);
                vagas.forEach(w => {
                    if (!G.cruzaCaixas(w.bb, bbV)) return;
                    const qs = w.P.map(q => [(q[0] - v.o[0]) * v.u[0] + (q[1] - v.o[1]) * v.u[1], (q[0] - v.o[0]) * v.n[0] + (q[1] - v.o[1]) * v.n[1]]);
                    const nMin = Math.min(...qs.map(q => q[1])), nMax = Math.max(...qs.map(q => q[1]));
                    if (nMax < -v.w / 2 + 0.05 || nMin > v.w / 2 - 0.05) return;                 // fora da faixa da via
                    const tt = qs.map(q => (q[0] - t0) * sg), d = Math.min(...tt);
                    if (d > -0.01) gap = Math.min(gap, d);
                });
                if (!(gap > 0.01 && gap < 0.6)) continue;
                const o2 = ponta ? v.o : [v.o[0] - v.u[0] * gap, v.o[1] - v.u[1] * gap], nv = via(v.tipo, o2, v.u, v.len + gap, v.w, v.sen);
                if (!G.contido(G.encolherPoli(nv.P, 0.02), E)) continue;
                Object.assign(v, { o: nv.o, len: nv.len, P: nv.P, bb: nv.bb });
            }
        });
        const pav = rede.reduce((s, v) => s + v.len * v.w, 0);
        return { n: vagas.length, vagas, vias: rede, acesso: acessoDado || acesso, pav, c, pontas, th: PT.th, ang: PT.ang };
    }

    /* =========================================================
       REFINO de um arranjo (num Worker)
       ========================================================= */
    // menos vias obrigatórias faltando primeiro (sem elas, falta = 0: a comparação de sempre), depois mais vagas e menos pavimento
    const falta = r => r.falta || 0;
    const melhor = (r, atual) => !atual || falta(r) < falta(atual) || (falta(r) === falta(atual) && (r.n > atual.n || (r.n === atual.n && r.pav < atual.pav - 1)));
    const ordem = (a, b) => falta(a) - falta(b) || b.n - a.n || a.pav - b.pav;
    /* ESFORÇO DA BUSCA. O padrão ('completo') não corta nada para ganhar tempo; 'maximo' vai além; 'rapido' só para testes.
       thetas: orientações levadas aos arranjos completos • finalistas: pontos de partida do refino por grupo (forte, médio,
       fraco) • passoTronco / varrerSempre: varredura dos troncos • ciclos: voltas faixa-corredores-troncos • iter: saltos da
       busca local • corte / outrasPistas: grupos fracos fora do refino (0 = refina todos) • thetaFino: ajuste da orientação */
    function esforcoDe(p) {
        if (p.esforco === 'rapido') return { nome: 'rápido', thetas: 8, finalistas: [2, 1, 1], passoTronco: 5, varrerSempre: false, ciclos: 1, iter: 0, corte: 0.8, outrasPistas: 0.95, thetaFino: [-1, 1] };
        if (p.esforco === 'maximo') return { nome: 'máximo', thetas: 24, finalistas: [8, 5, 3], passoTronco: 1.5, varrerSempre: true, ciclos: 3, iter: 100, corte: 0, outrasPistas: 0, thetaFino: [-1.5, -1, -0.5, 0.5, 1, 1.5, -0.25, 0.25] };
        return { nome: 'completo', thetas: 16, finalistas: [5, 3, 2], passoTronco: 2, varrerSempre: true, ciclos: 2, iter: 40, corte: 0, outrasPistas: 0, thetaFino: [-1.5, -0.75, 0.75, 1.5] };
    }
    /* portão (ou faixa) alinhado com o eixo de cada corredor / tronco quase perpendicular à frente: o acesso entra direto
       na via, sem cortar fileiras */
    function posicoesAlinhadas(cen, lay, F, p) {
        if (F && p.faixaFixa) return [];                      // faixa fixada pelo usuário: não sai do lugar
        const Lf = cen.frente.x1, wv = p.viaCirc, out = [];
        const lados = p.sentidoRua === 'esq' ? [false] : p.sentidoRua === 'dir' ? [true] : [false, true];
        lay.vias.filter(v => v.tipo === 'corredor' || v.tipo === 'tronco').forEach(v => {
            const Lo = G.girarPt(v.o, -lay.ang), Lu = G.girarPt(v.u, -lay.ang);
            if (Math.abs(Lu[1]) < 0.5) return;
            const x = Lo[0] - Lo[1] / Lu[1] * Lu[0];
            if (!F) { if (x >= wv / 2 + 0.3 && x <= Lf - wv / 2 - 0.3) out.push({ portao: [x, 0] }); return; }
            lados.forEach(m => {
                const t = m ? x - F.L + F.A / 2 : x - F.A / 2;
                if (t < -1e-6 || t > Lf - F.L + 1e-6) return;
                const fx = posicionarFaixa(F, Math.max(0, Math.min(Lf - F.L, t)), m);
                if (faixaCabe(cen, fx)) out.push({ fx });
            });
        });
        return out;
    }
    /* o mesmo arranjo noutra orientação θ2 (ajuste fino): corredores refeitos (PD) ou o mesmo padrão uniforme, troncos
       na mesma posição relativa */
    function arranjoEm(PT, PT2, c, p) {
        let corredores;
        if (c.origem === 'pd') {
            const fx = c.fx ? c.fx.res.map(q => G.girar(q, PT2.ang)) : [];
            const pd = programacaoFaixas(PT2, c.modo, c.tipos, p, fx);
            if (!pd || !pd.corredores.length) return null;
            corredores = pd.corredores;
        } else {
            const tau = c.tipos[0], M = c.M, perim = c.modo === 'perimetral' && PT.anel && PT2.anel;
            const y0 = l => (perim ? l.anel.limI[1] + tipoVaga(90, p).d : l.lim[1]);
            const off = ((((c.corredores[0] ? c.corredores[0].y : y0(PT)) + (c.desloc || 0) - y0(PT)) % M) + M) % M;
            corredores = corredoresUniformes(PT2, c.modo, tau, off, p);
        }
        const gx = G.girarPt(portaoDe(c), PT.ang)[0], gx2 = G.girarPt(portaoDe(c), PT2.ang)[0];
        const troncos = (c.troncos || []).map(s => Math.abs(s + p.viaCirc / 2 - gx) < 0.01 ? gx2 - p.viaCirc / 2 : PT2.lim[0] + (s - PT.lim[0]));
        return { ...c, th: PT2.th, corredores, desloc: 0, troncos };
    }
    /* REFINO: cada nível de esforço também percorre os caminhos dos níveis abaixo (completo = rápido + completo; máximo =
       rápido + completo + máximo) e fica com o melhor resultado FINAL — mais esforço nunca dá menos vagas. Os caminhos
       diferem de verdade (grade dos troncos, passos da orientação, saltos), e as decisões do meio usam a avaliação grossa. */
    function refinar(cen, PT, c0, posicoes, p, planoDe = null, F = null) {
        const niveis = p.esforco === 'rapido' ? ['rapido'] : p.esforco === 'maximo' ? ['rapido', 'completo', 'maximo'] : ['rapido', 'completo'];
        const memo = new Map();                                 // compartilhado entre os níveis: evita reavaliar configurações já vistas
        let final = null;
        for (const nv of niveis) {
            const r = refinarCom(cen, PT, c0, posicoes, p, planoDe, F, esforcoDe({ esforco: nv }), memo);
            if (r && melhor(r, final)) final = r;
        }
        return final;
    }
    function refinarCom(cen, PT, c0, posicoes, p, planoDe, F, cfg, memo = new Map()) {
        const wv = p.viaCirc;
        let atual = null;
        // ELITE: os 6 melhores arranjos distintos vistos no caminho (as pontas só são decididas no fim e podem inverter a ordem)
        const elite = [];
        const chaveC = c => [(c.troncos || []).map(x => x.toFixed(1)).join(','), (c.desloc || 0).toFixed(2),
            c.fx ? c.fx.t.toFixed(1) + (c.fx.m ? 'm' : '') : (c.portao || [0])[0].toFixed(1), c.podaCurta ? 1 : 0].join('|');
        const guardar = (r, PTr) => {
            if (!r.n) return;
            const k = chaveC(r.c);
            if (elite.some(e => e.k === k)) return;
            elite.push({ k, r, PT: PTr });
            elite.sort((x, y) => ordem(x.r, y.r));
            if (elite.length > 6) elite.length = 6;
        };
        // MEMÓRIA: o refino passa muitas vezes pela mesma configuração (subidas que voltam, ciclos, saltos)
        const assinatura = (c, PTx) => [PTx.th, c.modo, (c.desloc || 0).toFixed(3), (c.troncos || []).map(x => x.toFixed(2)).join(','),
            c.fx ? c.fx.t.toFixed(3) + (c.fx.m ? 'm' : '') : (c.portao || [0])[0].toFixed(3), c.podaCurta ? 1 : 0, (c.podas || []).join(';'), c.ordem || 0,
            (c.corredores || []).map(k => k.y.toFixed(2) + ':' + k.tau).join(',')].join('|');
        const aval = (c, PTx = PT, fino = false) => {
            const k = assinatura(c, PTx) + (fino ? '|f' : '');
            if (!memo.has(k)) memo.set(k, avaliar(cen, PTx, c, p, fino));
            return memo.get(k);
        };
        const tenta = c => { const r = aval(c); guardar(r, PT); if (melhor(r, atual)) { atual = r; return true; } return false; };
        // o tronco que estava alinhado ao portão acompanha o portão
        const comPortao = (c, pos) => {
            const gx0 = G.girarPt(portaoDe(c), PT.ang)[0], gx1 = G.girarPt(portaoDe(pos), PT.ang)[0];
            return { ...c, fx: pos.fx, portao: pos.portao, troncos: (c.troncos || []).map(s => Math.abs(s + wv / 2 - gx0) < 0.01 ? gx1 - wv / 2 : s) };
        };
        // (a) posição e lado da faixa (e o portão alinhado com cada via quase perpendicular à frente)
        const passoFaixa = () => {
            const c = atual ? atual.c : c0;
            [...posicoes, ...(atual ? posicoesAlinhadas(cen, atual, F, p) : [])].forEach(pos => tenta(comPortao(c, pos)));
        };
        // (b) corredores: refeitos pela PD com a faixa no lugar; deslocamento de todos (no padrão uniforme, também o módulo)
        const passoCorredores = primeira => {
            if (c0.origem === 'pd') {
                const fx = atual.c.fx ? atual.c.fx.res.map(q => G.girar(q, PT.ang)) : [];
                const pd = programacaoFaixas(PT, c0.modo, c0.tipos, p, fx);
                if (pd && pd.corredores.length) tenta({ ...atual.c, corredores: pd.corredores, desloc: 0 });
            }
            if (primeira && c0.origem === 'uni' && c0.M) for (let k = 1; k < 8; k++) tenta({ ...atual.c, desloc: (atual.c.desloc || 0) + k * c0.M / 8 });
            for (const d of c0.origem === 'uni' ? [c0.M / 12, c0.M / 24, 0.2, 0.1] : [0.6, 0.3, 0.1])
                for (let melhorou = true; melhorou;) {
                    melhorou = false;
                    for (const sg of [d, -d]) if (tenta({ ...atual.c, desloc: (atual.c.desloc || 0) + sg })) melhorou = true;
                }
        };
        // (c) troncos: varredura de cada um por toda a largura (a cada 2 m), depois ajuste fino; cada posição com e sem o
        //     corte curto automático das pontas
        const passoTroncos = varrer => {
            if (!(atual.c.troncos || []).length) return;
            tenta({ ...atual.c, podaCurta: !atual.c.podaCurta });
            const [X0, , X1] = PT.lim;
            if (varrer) atual.c.troncos.forEach((_, j) => {
                const base = atual.c.troncos;
                for (let x = X0; x + wv <= X1 + 1e-9; x += cfg.passoTronco) for (const pc of [false, true]) {
                    const tr = base.map((s, m) => m === j ? x : s);
                    if (tr.length === 2 && tr[1] - tr[0] < wv + 4 * p.vagaC) continue;
                    tenta({ ...atual.c, podaCurta: pc, troncos: tr });
                }
            });
            for (const dS of [2, 1, 0.5])
                for (let melhorou = true; melhorou;) {
                    melhorou = false;
                    atual.c.troncos.forEach((_, j) => [dS, -dS].forEach(ds => [false, true].forEach(pc => {
                        if (tenta({ ...atual.c, podaCurta: pc, troncos: atual.c.troncos.map((s, m) => m === j ? s + ds : s) })) melhorou = true;
                    })));
                }
        };
        // dois ciclos (faixa, corredores e troncos interagem: um bom tronco pode pedir outra posição da faixa)
        passoFaixa();
        if (!atual) return null;
        passoCorredores(true);
        passoTroncos(true);
        for (let ciclo = 0; ciclo < cfg.ciclos; ciclo++) {
            const antes = atual.n, pavAntes = atual.pav;
            passoFaixa(); passoCorredores(false); passoTroncos(cfg.varrerSempre);
            if (atual.n === antes && Math.abs(atual.pav - pavAntes) < 1) break;
        }
        // (c2) BUSCA LOCAL ITERADA: saltos (tronco, faixa, deslocamento, corte curto) seguidos de uma descida local curta;
        //      aceita o que melhora e alimenta a elite. Sorteio reprodutível (semente fixa por arranjo)
        const iter = cfg.iter;
        let semente = 0;
        for (const ch of chaveC(c0) + c0.modo + c0.familia + c0.th) semente = (semente * 31 + ch.charCodeAt(0)) >>> 0;
        const rnd = () => { semente = (semente + 0x6D2B79F5) >>> 0; let x = semente; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
        for (let it = 0; it < iter; it++) {
            let c = { ...atual.c };
            const mov = Math.floor(rnd() * 4), nt = (c.troncos || []).length;
            if ((mov === 0 || mov === 3) && nt) { const j = Math.floor(rnd() * nt); c.troncos = c.troncos.map((x, m) => m === j ? x + (rnd() * 2 - 1) * 15 : x); }
            if (mov === 1) c.desloc = (c.desloc || 0) + (rnd() * 2 - 1) * 2.5;
            if (mov === 2 && posicoes.length) c = comPortao(c, posicoes[Math.floor(rnd() * posicoes.length)]);
            if (mov === 3) c.podaCurta = !c.podaCurta;
            let r = aval(c);
            guardar(r, PT);
            if (!r.n || (falta(r) >= falta(atual) && r.n < atual.n - 3)) continue;
            for (const [campo, d] of [['desloc', 0.3], ['desloc', 0.1], ['tronco', 1], ['tronco', 0.5]]) {
                for (let melhorou = true; melhorou;) {
                    melhorou = false;
                    const viz = campo === 'desloc' ? [d, -d].map(sg => ({ ...r.c, desloc: (r.c.desloc || 0) + sg }))
                        : (r.c.troncos || []).flatMap((_, j) => [d, -d].map(sg => ({ ...r.c, troncos: r.c.troncos.map((x, m) => m === j ? x + sg : x) })));
                    for (const cv of viz) { const rv = aval(cv); guardar(rv, PT); if (melhor(rv, r)) { r = rv; melhorou = true; } }
                }
            }
            if (melhor(r, atual)) atual = r;
        }
        // (d2) ajuste fino da orientação (±0,75° e ±1,5°)
        if (planoDe && p.thetaFixo == null) for (const dth of cfg.thetaFino) {
            const th2 = Math.round((((atual.c.th + dth) % 180) + 180) % 180 * 100) / 100, PT2 = planoDe(th2);
            const c2 = arranjoEm(PT, PT2, atual.c, p);
            if (!c2) continue;
            const r = aval(c2, PT2);
            guardar(r, PT2);
            if (melhor(r, atual)) { atual = r; PT = PT2; }
        }
        // (e) busca fina; pontas sem saída: como estão, podadas ou com cabeça (duas varreduras: só podas; podas + cabeças);
        //     no perimetral, as duas ordens de enchimento. Vale para o melhor e para os da elite a até 2 vagas dele.
        const finalizar = (rIni, PTf) => {
            let fin0 = aval(rIni.c, PTf, true);
            if (rIni.c.modo === 'perimetral') { const r = aval({ ...rIni.c, ordem: 1 }, PTf, true); if (melhor(r, fin0)) fin0 = r; }
            const varrer = comCabeca => {
                let fin = fin0;
                for (const opcoes of fin0.pontas || []) {
                    let mp = fin;
                    for (const op of opcoes.filter(o => comCabeca || !/c$/.test(o))) {
                        const r = aval({ ...fin.c, podas: [...(fin.c.podas || []), op] }, PTf, true);
                        if (melhor(r, mp)) mp = r;
                    }
                    fin = mp;
                }
                return fin;
            };
            const a1 = varrer(false), a2 = (fin0.pontas || []).some(o => o.length > 1) ? varrer(true) : a1;
            return melhor(a2, a1) ? a2 : a1;
        };
        let final = finalizar(atual, PT), PTfinal = PT;
        elite.filter(e => e.r !== atual && (e.r.n >= atual.n - 3 || falta(e.r) < falta(atual))).forEach(e => { const f = finalizar(e.r, e.PT); if (melhor(f, final)) { final = f; PTfinal = e.PT; } });
        // arranjo final com o preenchimento das sobras
        return avaliar(cen, PTfinal, final.c, p, true, true);
    }

    /* =========================================================
       VAGAS PCD E DE IDOSOS (junto ao portão): PCD em pares com a faixa de 1,20 m compartilhada entre elas
       (3 vagas comuns vizinhas -> 2 PCD + faixa; uma PCD sozinha usa 2 vagas). Idosos: as comuns mais perto.
       ========================================================= */
    function especiais(lay, p) {
        lay.vagas.forEach(v => { v.tipo = 'comum'; });
        lay.esp = { pcd: 0, idoso: 0, faixas: 0 };
        if (!p.especiais || !lay.n) return;
        const ref = G.girarPt(portaoDe(lay.c), lay.ang);
        const dist = v => { const [x, y] = G.centro(v.P); return Math.hypot(x - ref[0], y - ref[1]); };
        const filas = new Map();
        lay.vagas.forEach((v, i) => { if (v.a !== 90 || v.via === 'cabeca') return; if (!filas.has(v.fil)) filas.set(v.fil, []); filas.get(v.fil).push(i); });
        filas.forEach(l => l.sort((i, j) => lay.vagas[i].t - lay.vagas[j].t));
        const grupos = k => {                                   // k vagas vizinhas (mesma fileira, de passo em passo)
            const out = [];
            filas.forEach(l => {
                for (let s = 0; s + k <= l.length; s++) {
                    const ids = l.slice(s, s + k);
                    let ok = ids.every(i => lay.vagas[i].tipo === 'comum' && !lay.vagas[i].larga);
                    for (let m = 1; ok && m < k; m++) ok = Math.abs(lay.vagas[ids[m]].t - lay.vagas[ids[m - 1]].t - p.vagaL) < 0.05;
                    if (ok) out.push({ ids, d: Math.min(...ids.map(i => dist(lay.vagas[i]))) });
                }
            });
            return out.sort((a, b) => a.d - b.d);
        };
        const total = () => lay.vagas.filter(v => v.tipo !== 'faixa' && v.tipo !== 'x').length;
        /* PCD COM A FAIXA DE 1,20 m COMPARTILHADA (2026-11-25): as k vagas comuns vizinhas viram as peças dadas (largura e
           tipo), no mesmo trecho da fileira. PCD SEMPRE 2,40 × 4,80. 5 vagas (12,00 m) -> PCD | faixa 1,20 | PCD | PCD | faixa |
           PCD (exato); 3 vagas -> PCD | faixa | PCD (6,00 m) e 2 vagas -> PCD | faixa (3,60 m): o resto da fileira encosta */
        const F = 1.2, W = p.vagaL;
        const trocar = (ids, pecas) => {
            const v0 = lay.vagas[ids[0]], v1 = lay.vagas[ids[1]];
            const dv = [v1.P[0][0] - v0.P[0][0], v1.P[0][1] - v0.P[0][1]], L = Math.hypot(...dv) || 1, a = [dv[0] / L, dv[1] / L];
            const pr = z => z[0] * a[0] + z[1] * a[1], mn = Math.min(...v0.P.map(pr));
            const ini = v0.P.map(z => (pr(z) > mn + 0.01 ? [z[0] - a[0] * W, z[1] - a[1] * W] : z)), fim = v0.P.map(z => pr(z) > mn + 0.01);
            let s0 = 0;
            pecas.forEach(([wd, tipo], k) => {
                const P = ini.map((z, i) => [z[0] + a[0] * (s0 + (fim[i] ? wd : 0)), z[1] + a[1] * (s0 + (fim[i] ? wd : 0))]);
                const nova = { ...v0, P, bb: G.limites(P), t: v0.t + s0, tipo };
                if (k < ids.length) lay.vagas[ids[k]] = nova; else lay.vagas.push(nova);
                s0 += wd;
            });
            for (let k = pecas.length; k < ids.length; k++) lay.vagas[ids[k]].tipo = 'x';          // sobra (não acontece aqui)
            // PCD 2,40 × 4,80 (2026-11-25): as peças somam menos que as vagas trocadas; o resto da fileira (o trecho contínuo
            // depois do grupo) anda essa diferença e encosta no grupo — a sobra vai para o fim da fileira
            const enc = ids.length * W - s0;
            if (enc > 0.01) {
                const fila = lay.vagas.filter(v => v.fil === v0.fil && v.tipo !== 'x' && v.t > v0.t + s0 - 0.01).sort((x, y) => x.t - y.t);
                let prox = v0.t + ids.length * W;
                for (const v of fila) {
                    if (Math.abs(v.t - prox) > 0.05) break;                                       // outro trecho da fileira
                    prox = v.t + W + (v.larga || 0);
                    v.P = v.P.map(z => [z[0] - a[0] * enc, z[1] - a[1] * enc]); v.bb = G.limites(v.P); v.t -= enc;
                }
            }
        };
        // alvos de PcD e idoso: o % das vagas (aba 1) ou, nos blocos × vagas, a regra da cidade (p.regraEsp: PcD de moradores sobre as
        // vagas de morador, para cima; de visitantes e idoso sobre as de visitante, para baixo, no mínimo 1)
        const E = p.regraEsp, abx = v => Math.floor(v + 1e-9);
        const alvoPcd = t => (E ? Math.ceil(Math.max(0, t - E.vis) * E.pcdMor - 1e-9) + (E.vis ? Math.max(1, abx(E.vis * E.pcdVis)) : 0) : Math.max(1, Math.ceil(p.pcdPct / 100 * t - 1e-9)));
        let pcd = 0, alvo = alvoPcd(lay.n);
        for (let volta = 0; volta < 3 && pcd < alvo; volta++) {
            while (alvo - pcd >= 4) { const g = grupos(5)[0]; if (!g) break; trocar(g.ids, [[W, 'pcd'], [F, 'faixa'], [W, 'pcd'], [W, 'pcd'], [F, 'faixa'], [W, 'pcd']]); pcd += 4; }
            while (alvo - pcd >= 2) { const g = grupos(3)[0]; if (!g) break; trocar(g.ids, [[W, 'pcd'], [F, 'faixa'], [W, 'pcd']]); pcd += 2; }
            if (alvo - pcd === 1 || (alvo - pcd >= 2 && !grupos(3).length)) {
                const g = grupos(2)[0];
                if (g) { trocar(g.ids, [[W, 'pcd'], [F, 'faixa']]); pcd += 1; } else break;
            }
            alvo = alvoPcd(total());
        }
        lay.vagas = lay.vagas.filter(v => v.tipo !== 'x');
        const n = total(), alvoId = E ? (E.vis ? Math.max(1, abx(E.vis * E.idosoVis)) : 0) : Math.ceil(p.idosoPct / 100 * n - 1e-9);
        lay.vagas.filter(v => v.tipo === 'comum').sort((a, b) => dist(a) - dist(b)).slice(0, alvoId).forEach(v => { v.tipo = 'idoso'; });
        lay.esp = { pcd, idoso: Math.min(alvoId, lay.vagas.filter(v => v.tipo === 'idoso').length), faixas: lay.vagas.filter(v => v.tipo === 'faixa').length };
        lay.nBruto = lay.n;
        lay.n = n;
    }

    /* =========================================================
       MÉTRICAS (grade fina; cada m² do lote conta uma vez: vaga > via (com a faixa PCD) > faixa de acúmulo > obstáculo;
       o resto é SEM USO: sobra na área de vagas ou recuo sem uso). Referência: módulo ideal a 90° (ESGI91: a fileira dupla
       a 90° é o arranjo mais denso do plano infinito): área de vagas útil ÷ (largura x (2 x comprimento + via) / 2)
       ========================================================= */
    function metricas(cen, lay, p) {
        const loc = P => G.girar(P, -lay.ang);
        // única grade de bits (1=lote, 2=estac, 4=vaga, 8=via, 16=faixa, 32=obst): 1 Uint8Array no lugar de 7
        const g0 = criarGrade(G.limites(cen.lote), 0.15, 8e5), cel = g0.cel;
        pintar(g0, cen.lote, false, 1);
        if (cen.estacionavel) pintar(g0, cen.estacionavel, false, 2);
        lay.vagas.forEach(v => pintar(g0, loc(v.P), false, v.tipo === 'faixa' ? 8 : 4));
        lay.vias.forEach(v => pintar(g0, loc(v.P), false, 8));
        if (lay.c.fx) lay.c.fx.res.forEach(q => pintar(g0, q, false, 16));
        cen.obst.forEach(o => pintar(g0, o, false, 32));
        let lote = 0, vaga = 0, via_ = 0, faixa = 0, obst = 0, sobra = 0, recuo = 0, estac = 0, faixaE = 0;
        const mask = new Uint8Array(cel.length);
        for (let i = 0; i < cel.length; i++) {
            const b = cel[i];
            if (!(b & 1)) continue;
            lote++;
            if (b & 2) { estac++; if (b & 16) faixaE++; }
            if (b & 4) vaga++; else if (b & 8) via_++; else if (b & 16) faixa++; else if (b & 32) obst++;
            else if (b & 2) { sobra++; mask[i] = 1; } else { recuo++; mask[i] = 2; }
        }
        const k = cen.area / ((lote * g0.r * g0.r) || 1), m2 = c => c * g0.r * g0.r * k;
        const conta = f => lay.vagas.filter(f).length;
        const porAng = {};
        lay.vagas.forEach(v => { if (v.tipo !== 'faixa') porAng[v.a] = (porAng[v.a] || 0) + 1; });
        const dens = p.vagaL * (2 * p.vagaC + p.via90) / 2;
        const r = {
            lote: cen.area, vagas: m2(vaga), vias: m2(via_), faixa: m2(faixa), obst: m2(obst), sobra: m2(sobra), recuo: m2(recuo),
            n: lay.n, compVias: lay.vias.reduce((s, v) => s + v.len, 0), porAng,
            porVia: ['corredor', 'tronco', 'acesso', 'perimetro', 'anel', 'cabeca', 'paralela'].reduce((o, t) => (o[t] = conta(v => v.via === t && v.tipo !== 'faixa'), o), {}),
            corredores: lay.vias.filter(v => v.tipo === 'corredor').length, troncos: lay.vias.filter(v => v.tipo === 'tronco').length,
            anel: lay.vias.filter(v => v.tipo === 'anel').reduce((s, v) => s + v.len, 0),
            esp: lay.esp || { pcd: 0, idoso: 0, faixas: 0 },
            mascara: { x0: g0.x0, y0: g0.y0, nx: g0.nx, ny: g0.ny, r: g0.r, cel: mask }
        };
        r.semUso = r.sobra + r.recuo;
        r.loteVaga = lay.n ? r.lote / lay.n : 0;
        r.pavVaga = lay.n ? (r.vias + r.faixa) / lay.n : 0;
        r.eficiencia = r.vagas + r.vias ? r.vagas / (r.vagas + r.vias) : 0;
        r.referencia = Math.max(0, m2(estac - faixaE)) / dens;
        r.aproveitamento = r.referencia ? lay.n / r.referencia : 0;
        return r;
    }

    /* layout (plano θ) -> mundo, para desenhar e exportar */
    function paraMundo(cen, lay) {
        const volta = P => G.girar(P, -lay.ang).map(cen.paraMundo);
        return {
            vagas: lay.vagas.map(v => ({ P: volta(v.P), a: v.a, via: v.via, tipo: v.tipo || 'comum' })),
            vias: lay.vias.map(v => ({ P: volta(v.P), tipo: v.tipo, sen: v.sen, tau: v.tau, cab0: v.cab0, cab1: v.cab1, largura: v.w / 4, eixo: [volta([v.o])[0], volta([paraXY(v, [v.len, 0])])[0]] }))
        };
    }

    /* =========================================================
       TAREFAS (as mesmas na página e nos Workers)
       ========================================================= */
    const contextos = new Map();
    function contexto(args, p) {
        const k = JSON.stringify([args, p]);
        if (!contextos.has(k)) {
            if (contextos.size > 3) contextos.clear();
            contextos.set(k, { cen: cenario(args.mundo, args.iFrente, p, args.obstaculos), planos: new Map() });
        }
        return contextos.get(k);
    }
    const plano = (ctx, th, p) => { if (!ctx.planos.has(th)) ctx.planos.set(th, planoTheta(ctx.cen, th, p)); return ctx.planos.get(th); };
    /* famílias de ângulo por circulação: cada ângulo sozinho e, nos anéis, a mistura de todos */
    function familias(p, modo) {
        if (modo === 'pente') return p.angulos.includes(90) ? [{ nome: '90', tipos: [90] }] : [];
        const fs = p.angulos.map(a => ({ nome: String(a), tipos: [a] }));
        if (p.misto && p.angulos.length > 1) fs.push({ nome: 'misto', tipos: p.angulos.slice() });
        return fs;
    }
    const enxuto = r => ({ n: r.n, pav: r.pav, c: r.c, th: r.th, falta: r.falta || 0 });

    function executarTarefa(t) {
        const ctx = contexto(t.args, t.p), cen = ctx.cen, p = t.p;
        if (t.tipo === 'estimar') {
            // fase 0: estimativa rápida por θ (PD com o 1º ângulo escolhido, no domínio da circulação mais simples)
            const tipos = p.angulos.includes(90) ? [90] : [p.angulos[0]];
            return t.ths.map(th => {
                const PT = plano(ctx, th, p);
                const fx = t.meio.fx ? t.meio.fx.res.map(q => G.girar(q, PT.ang)) : [];
                const pd = programacaoFaixas(PT, 'anel', tipos, p, fx);
                return { th, est: pd ? pd.valor : 0 };
            });
        }
        if (t.tipo === 'grossa') {
            // fase 1: arranjos completos numa orientação; as 2 melhores de cada grupo (circulação x família)
            const PT = plano(ctx, t.th, p), meio = t.meio;
            const fx = meio.fx ? meio.fx.res.map(q => G.girar(q, PT.ang)) : [];
            const gx = G.girarPt(portaoDe(meio), PT.ang)[0];
            const grupos = new Map();
            for (const modo of p.modos) for (const fam of familias(p, modo)) {
                const conjuntos = [];
                const pd = programacaoFaixas(PT, modo, fam.tipos, p, fx);
                if (pd && pd.corredores.length) conjuntos.push({ corredores: pd.corredores, origem: 'pd' });
                if (fam.tipos.length === 1) {
                    const tv = tipoVaga(fam.tipos[0], p), M = 2 * tv.d + larguraCorredor(fam.tipos[0], p, modo);
                    [0, 1, 2].forEach(i => conjuntos.push({ corredores: corredoresUniformes(PT, modo, fam.tipos[0], i * M / 3, p), origem: 'uni', M }));
                }
                for (const cj of conjuntos) for (const troncos of configsTroncos(PT, modo, gx, p)) for (const podaCurta of modo === 'pente' ? [false, true] : [false]) {
                    const c = { th: t.th, modo, familia: fam.nome, tipos: fam.tipos, corredores: cj.corredores, origem: cj.origem, M: cj.M, desloc: 0, troncos, podaCurta, fx: meio.fx, portao: meio.portao };
                    const r = avaliar(cen, PT, c, p);
                    if (!r.n) continue;
                    const k = modo + '|' + fam.nome;
                    if (!grupos.has(k)) grupos.set(k, []);
                    grupos.get(k).push(enxuto(r));
                }
            }
            // até 4 por grupo, estruturas diferentes (troncos a 5 m, origem dos corredores, faixa)
            const out = [], estrutura = r => [(r.c.troncos || []).map(x => Math.round(x / 5)).join(','), r.c.origem, r.c.podaCurta ? 1 : 0].join('|');
            grupos.forEach(l => {
                l.sort(ordem);
                const vistos = new Set();
                for (const r of l) { const k = estrutura(r); if (vistos.has(k)) continue; vistos.add(k); out.push(r); if (vistos.size >= 4) break; }
            });
            return out;
        }
        if (t.tipo === 'refinar') {
            // fase 2: refino, faixa da própria alternativa (redimensionada até ficar estável), PCD/idosos e métricas
            const PT = plano(ctx, t.c0.th, p), Lf = cen.frente.x1;
            let F = null, pos;
            if (t.pistas) {
                const fr = faixaPara(t.n0, t.pistas, p, Lf);
                if (fr.erro) return { erro: fr.erro };
                F = fr.F;
            }
            pos = posicoesFaixa(cen, F, p);
            if (!pos.length) return { erro: `${t.pistas} pista(s): a faixa de acúmulo não cabe junto à frente no sentido da rua escolhido.` };
            const planoDe = th => plano(ctx, th, p);
            let fin = refinar(cen, PT, t.c0, pos, p, planoDe, F);
            if (!fin || !fin.n) return { erro: 'sem vagas' };
            for (let volta = 0; volta < 3 && F; volta++) {
                const nova = faixaPara(fin.n, t.pistas, p, Lf).F;
                if (!nova || Math.abs(nova.L - F.L) < 1e-6) break;
                const pos2 = posicoesFaixa(cen, nova, p);
                if (!pos2.length) break;
                const r = refinar(cen, plano(ctx, fin.c.th, p), fin.c, pos2, p, planoDe, nova);
                if (!r || !r.n) break;
                fin = r; F = nova;
            }
            fin.F = F; fin.pistas = F ? t.pistas : 0;
            especiais(fin, p);
            fin.met = metricas(cen, fin, p);
            delete fin.pontas;
            return fin;
        }
        throw new Error('tarefa desconhecida: ' + t.tipo);
    }

    /* =========================================================
       EXECUÇÃO PARALELA: Web Workers montados a partir do próprio código do motor (funciona também abrindo o
       index.html do disco); sem Worker (Node, navegador antigo), as tarefas rodam aqui mesmo, uma a uma
       ========================================================= */
    // código dos Workers: o motor com as regras da faixa que valem na página (no UP!, as de leis/<cidade>/regras.js, da ponte)
    const fonteMotor = () => `'use strict';
const criarMotor = ${criarMotor.toString()};
const M = criarMotor();
`
        + `Object.assign(M.REGRAS.FAIXA_ACUMULO, ${JSON.stringify(REGRAS.FAIXA_ACUMULO)});
const executar = t => M.executarTarefa(t);
`;
    const criarExecutor = (sinal = null) => criarExecutorWorkers(typeof criarMotor === 'function' ? fonteMotor() : null, executarTarefa, sinal);

    /* =========================================================
       BUSCA (página): estimativa por θ -> arranjos completos -> refino. Devolve { melhores, aviso, erro, stats }
       ========================================================= */
    function angulosVarredura(cen, p) {
        if (p.thetaFixo != null) return [p.thetaFixo];
        const out = [];
        const add = a => { a = ((Math.round(a * 2) / 2) % 180 + 180) % 180; if (!out.some(b => Math.min(Math.abs(a - b), 180 - Math.abs(a - b)) < 1)) out.push(a); };
        [0, 90, ...(p.thetasExtra || [])].forEach(add);
        cen.lados.forEach(l => {
            if (Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]) < 6) return;
            const a = Math.atan2(l.b[1] - l.a[1], l.b[0] - l.a[0]) / RAD;
            add(a); add(a + 90);
        });
        for (let a = 0; a < 180; a += 3) add(a);
        return out;
    }
    function escolherThetas(est, cen, p, quantas = 16) {
        if (p.thetaFixo != null) return [p.thetaFixo];
        const fixos = [0, 90];
        // os lados mais compridos do terreno
        cen.lados.map(l => ({ a: Math.atan2(l.b[1] - l.a[1], l.b[0] - l.a[0]) / RAD, c: Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]) }))
            .sort((x, y) => y.c - x.c).slice(0, 2).forEach(l => fixos.push(l.a, l.a + 90));
        const norm = a => ((Math.round(a * 2) / 2) % 180 + 180) % 180;
        const out = [];
        const perto = (a, b) => Math.min(Math.abs(a - b), 180 - Math.abs(a - b)) < 2.5;
        fixos.map(norm).forEach(a => { if (!out.some(b => perto(a, b))) out.push(a); });
        est.slice().sort((x, y) => y.est - x.est).forEach(e => { if (out.length < quantas && !out.some(b => perto(e.th, b))) out.push(e.th); });
        // thetasExtra (opcional; aba 2: o giro dos blocos): a mais, sem tirar as vizinhas (que às vezes ligam melhor o acesso)
        (p.thetasExtra || []).map(norm).forEach(a => { if (!out.some(b => Math.min(Math.abs(a - b), 180 - Math.abs(a - b)) < 0.75)) out.push(a); });
        return out;
    }

    /* gerar(cen, p, aoProgresso(fração, etapa, info), opcoes = { aoParcial(lista), sinal: { cancelado } })
       info: { etapa, feitas, total, nucleos, esforco, orientacoes, arranjos, refinos, melhorGrossa, melhor }
       aoParcial: a lista das alternativas já refinadas, a cada uma que termina (prévia na tela)
       Devolve { melhores, aviso, erro, interrompido, stats } */
    async function gerar(cen, p, aoProgresso = () => {}, opcoes = {}) {
        if (!cen.estacionavel) return { melhores: [], erro: 'Os recuos não deixam área para vagas.' };
        const sinal = opcoes.sinal || null, cfg = esforcoDe(p), exExterno = !!opcoes.executor;
        const t0 = Date.now(), aval0 = nAval, ex = opcoes.executor || criarExecutor(sinal);
        const args = cen.args, Lf = cen.frente.x1, avisos = [];
        const info = { etapa: '', feitas: 0, total: 0, nucleos: ex.nucleos(), esforco: cfg.nome, orientacoes: 0, arranjos: 0, refinos: 0, melhorGrossa: 0, melhor: null };
        const fase = (a, b, etapa) => (f, feitas, total) => { info.etapa = etapa; info.feitas = feitas; info.total = total; aoProgresso(a + (b - a) * f, etapa, info); };
        const interrompido = () => !!(sinal && sinal.cancelado);
        const melhores = new Map();
        const listar = () => [...melhores.values()].sort(ordem);
        let ths = [], thetas = [], grossa = [], tarefas = [];
        const resposta = () => {
            const lista = listar();
            return {
                melhores: lista, interrompido: interrompido(), aviso: avisos.join(' ') + (interrompido() ? ' Cálculo interrompido: estes são os arranjos já refinados.' : ''),
                erro: lista.length ? '' : interrompido() ? 'Interrompido antes de terminar o primeiro refino.' : 'Nenhum arranjo liga as vagas ao acesso.',
                stats: { tempo: (Date.now() - t0) / 1000, orientacoes: thetas.length, varridas: ths.length, arranjos: grossa.length, refinos: tarefas.length,
                         nucleos: ex.nucleos() || info.nucleos, paralelo: info.nucleos > 1, esforco: cfg.nome, avaliacoesPagina: nAval - aval0 }
            };
        };
        try {
            // faixa de referência para as fases 0 e 1 (o 1º número de pistas que couber)
            const nEst = Math.max(10, Math.round(Math.abs(G.areaDe(cen.estacionavel)) / 25));
            let listaPistas = p.faixa ? (p.pistasLista && p.pistasLista.length ? p.pistasLista : [1]) : [0], meio = null;
            for (const pistas of listaPistas) {
                const fr = faixaPara(nEst, pistas, p, Lf);
                if (fr.erro) { avisos.push(fr.erro); continue; }
                const pos = posicoesFaixa(cen, fr.F, p);
                if (!pos.length) { avisos.push(`${pistas} pista(s): a faixa de acúmulo não cabe junto à frente no sentido da rua escolhido.`); continue; }
                meio = pos[Math.floor(pos.length / 2)];
                break;
            }
            if (!meio) {                                      // nenhuma faixa coube: sem faixa
                if (p.faixa) avisos.push('Gerado sem a faixa de acúmulo.');
                listaPistas = [0];
                const pos = posicoesFaixa(cen, null, p);
                meio = pos[Math.floor(pos.length / 2)];
            }
            // fase 0: varredura de θ com a estimativa da PD
            ths = angulosVarredura(cen, p);
            const lotes = [];
            for (let i = 0; i < ths.length; i += 4) lotes.push(ths.slice(i, i + 4));
            const est = (await ex.todas(lotes.map(l => ({ tipo: 'estimar', args, p, ths: l, meio })), fase(0, 0.06, `Varrendo ${ths.length} orientações`))).flat().filter(Boolean);
            if (interrompido()) return resposta();
            thetas = escolherThetas(est, cen, p, cfg.thetas);
            info.orientacoes = thetas.length;
            // fase 1: arranjos completos nas orientações escolhidas
            grossa = (await ex.todas(thetas.map(th => ({ tipo: 'grossa', args, p, th, meio })), fase(0.06, 0.3, `Comparando arranjos em ${thetas.length} orientações`),
                r => { if (r) { info.arranjos += r.length; r.forEach(s => { if (s.n > info.melhorGrossa) info.melhorGrossa = s.n; }); } })).flat().filter(Boolean);
            if (interrompido()) return resposta();
            const grupos = new Map();
            grossa.forEach(s => { const k = s.c.modo + '|' + s.c.familia; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(s); });
            // finalistas (pontos de partida do refino) por grupo: forte (a até 5% do melhor arranjo), médio (10%), fraco;
            // escolhidos por diversidade de estrutura (orientação, troncos a 5 m, origem dos corredores)
            // com vias obrigatórias, a referência (topo) e o corte só olham os arranjos que menos faltam (sem elas, falta = 0)
            const fMin = grossa.length ? Math.min(...grossa.map(falta)) : 0;
            const finalistas = [], topo = Math.max(0, ...grossa.filter(s => falta(s) === fMin).map(s => s.n));
            const estrutura = s => [Math.round(s.c.th), (s.c.troncos || []).map(x => Math.round(x / 5)).join(','), s.c.origem].join('|');
            grupos.forEach(l => {
                l.sort(ordem);
                const [qf, qm, qr] = cfg.finalistas, quer = l[0].n >= 0.95 * topo ? qf : l[0].n >= 0.9 * topo ? qm : qr, escolhidos = [], vistos = new Set();
                for (const s of l) { if (escolhidos.length >= quer) break; const k = estrutura(s); if (!vistos.has(k)) { vistos.add(k); escolhidos.push(s); } }
                for (const s of l) { if (escolhidos.length >= quer) break; if (!escolhidos.includes(s)) escolhidos.push(s); }
                finalistas.push(...escolhidos);
            });
            finalistas.sort(ordem);                           // os mais promissores primeiro: a prévia já começa boa
            // fase 2: refino de cada finalista para cada número de pistas (no esforço rápido, só os grupos fortes)
            const juntar = r => {
                if (!r || r.erro || !r.n) { if (r && r.erro && !avisos.includes(r.erro) && r.erro !== 'sem vagas') avisos.push(r.erro); return; }
                const k = r.c.modo + '|' + r.c.familia + '|' + r.pistas;
                if (!melhores.has(k) || melhor(r, melhores.get(k))) melhores.set(k, r);
                const lista = listar();
                info.melhor = lista[0] ? { n: lista[0].n, modo: lista[0].c.modo, familia: lista[0].c.familia, pistas: lista[0].pistas } : null;
                info.refinos++;
                if (opcoes.aoParcial) opcoes.aoParcial(lista);
            };
            const refinaveis = cfg.corte ? finalistas.filter(s => falta(s) === fMin && s.n >= cfg.corte * topo) : finalistas;
            if (!cfg.outrasPistas || listaPistas.length === 1) {
                refinaveis.forEach(s => listaPistas.forEach(pistas => tarefas.push({ tipo: 'refinar', args, p, c0: s.c, n0: s.n, pistas })));
                await ex.todas(tarefas, fase(0.3, 1, `Refinando ${tarefas.length} arranjos`), juntar);
            } else {
                const t1 = refinaveis.map(s => ({ tipo: 'refinar', args, p, c0: s.c, n0: s.n, pistas: listaPistas[0] }));
                await ex.todas(t1, fase(0.3, 0.8, `Refinando ${t1.length} arranjos`), juntar);
                tarefas = t1;
                if (!interrompido() && melhores.size) {
                    const top1 = Math.max(...[...melhores.values()].map(r => r.n));
                    const bons = new Set([...melhores.values()].filter(r => r.n >= cfg.outrasPistas * top1).map(r => r.c.modo + '|' + r.c.familia));
                    const t2 = [];
                    listaPistas.slice(1).forEach(pistas => refinaveis.filter(s => bons.has(s.c.modo + '|' + s.c.familia)).forEach(s => t2.push({ tipo: 'refinar', args, p, c0: s.c, n0: s.n, pistas })));
                    await ex.todas(t2, fase(0.8, 1, `Refinando ${t2.length} arranjos (outras pistas)`), juntar);
                    tarefas = t1.concat(t2);
                }
            }
            aoProgresso(1, 'Pronto', info);
            return resposta();
        } finally { if (!exExterno) ex.fim(); }
    }

    return {
        REGRAS, fmt, faixaParaVagas, geometriaAcumulo, GEOM, recuarAnel, criarGrade, pintar, ocupadas,
        cenario, tipoVaga, larguraVia, basePlanoTheta, planoTheta, programacaoFaixas, posicionarFaixa, faixaFixada, faixaCabe, posicoesFaixa, faixaPara, avaliar, refinar,
        metricas, especiais, paraMundo, executarTarefa, criarExecutor, gerar, esforcoDe, contagem: () => nAval
    };
}
/* =========================================================
   EXECUÇÃO PARALELA (motor de vagas e motor de blocos): Web Workers montados a partir do código dado (fonte: define
   executar(t)), o que funciona também abrindo o index.html do disco; sem Worker (Node, navegador antigo) ou se eles falharem,
   as tarefas que faltam rodam na página (local), uma a uma. todas(tarefas, aoProgresso(fração, feitas, total), aoResultado(r, i));
   cancelar(): os Workers param na hora e a rodada em curso devolve o que já terminou
   ========================================================= */
function criarExecutorWorkers(fonte, local, sinal = null) {
    const cpus = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 2;
    let pool = null, encerrarRodada = null;
    if (fonte && typeof Worker !== 'undefined' && typeof Blob !== 'undefined' && typeof URL !== 'undefined') {
        let url = null;
        try {
            const codigo = fonte + 'onmessage = e => { const { id, t } = e.data; let r = null, erro = null; try { r = executar(t); } catch (err) { erro = String(err && err.stack || err); } postMessage({ id, r, erro }); };';
            url = URL.createObjectURL(new Blob([codigo], { type: 'text/javascript' }));
            pool = Array.from({ length: Math.max(1, Math.min(12, cpus - 1)) }, () => new Worker(url));
        } catch (e) { pool = null; }
        finally { if (url) URL.revokeObjectURL(url); }
    }
    const cancelado = () => !!(sinal && sinal.cancelado), fechar = () => { if (pool) pool.forEach(w => w.terminate()); pool = null; };
    const ex = {
        paralelo: () => !!pool,
        nucleos: () => (pool ? pool.length : 1),
        async todas(tarefas, aoProgresso = () => {}, aoResultado = () => {}) {
            const res = new Array(tarefas.length);
            let feitas = 0;
            const pronta = (r, i) => { res[i] = r; feitas++; aoResultado(r, i); aoProgresso(feitas / tarefas.length, feitas, tarefas.length); };
            if (pool && !cancelado()) {
                try {
                    await new Promise((ok, falha) => {
                        let prox = 0, ativos = 0, acabou = false;
                        const fim = erro => { if (acabou) return; acabou = true; encerrarRodada = null; erro ? falha(erro) : ok(); };
                        encerrarRodada = () => fim();
                        const despachar = w => {
                            if (acabou) return;
                            if (prox >= tarefas.length || cancelado()) { if (!ativos) fim(); return; }
                            const id = prox++;
                            ativos++;
                            w.onmessage = e => {
                                ativos--;
                                if (acabou) return;
                                if (e.data.erro) { fim(new Error(e.data.erro)); return; }
                                pronta(e.data.r, e.data.id);
                                despachar(w);
                            };
                            w.onerror = ev => { if (ev.preventDefault) ev.preventDefault(); fim(new Error(ev.message || 'erro no Worker')); };
                            w.postMessage({ id, t: tarefas[id] });
                        };
                        pool.forEach(despachar);
                        if (!tarefas.length) fim();
                    });
                    return res;
                } catch (e) {
                    if (typeof console !== 'undefined') console.warn('Workers indisponíveis; calculando na página.', e);
                    fechar();
                }
            }
            for (let i = 0; i < tarefas.length && !cancelado(); i++) {
                if (res[i] !== undefined) continue;                  // já feita por um Worker antes da falha
                pronta(local(tarefas[i]), i);
                await new Promise(r => setTimeout(r, 0));
            }
            return res;
        },
        cancelar() { fechar(); if (encerrarRodada) encerrarRodada(); },
        fim: fechar
    };
    if (sinal) sinal.aoCancelar = () => ex.cancelar();
    return ex;
}

const MOTOR = criarMotor();
if (typeof module !== 'undefined') module.exports = { MOTOR, criarMotor, criarExecutorWorkers };
