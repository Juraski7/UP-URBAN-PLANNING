/* UP! Urban Planning — motor de caminhada a pé 5 / 10 / 15 min (port JS do plugin QGIS AID_SOCIOECONOMICO).
   Fluxo fiel a motor.py + algoritmo.py:
   1. Carrega apenas os ladrilhos de LIM_LOGRADOUROS ao redor do lote em análise (feicoesDaCamada).
   2. Projeta localmente em metros (precisão < 0,05% no raio urbano) e monta o grafo viário (RedeViaria).
   3. Ancora a origem (ponto médio da frente marcada ou centroide do lote) no segmento viário mais próximo.
   4. Roda Dijkstra limitado ao maior limiar (ex.: 15 min a 4,5 km/h = 1.125 m), corta trechos nos limiares e divide
      segmentos alcançados pelos dois lados no ponto de encontro.
   5. Gera os polígonos de abrangência de cada limiar em 3 métodos:
      • 'contorno' (padrão): contorno suavizado por fechamento morfológico + preenchimento de miolo + Chaikin;
      • 'convexa': envoltória convexa das linhas + margem;
      • 'faixa': faixa ao redor das vias alcançadas (50 m + fechamento 150 m, sem buracos internos). */
'use strict';

const CAMINHADA = (() => {
    const EPS = 1e-7;
    const TEMPOS_PADRAO = [5, 10, 15];

    /* ---------- projeção métrica local centrada em (lng0, lat0) ---------- */
    function projecaoMetrica(lng0, lat0) {
        const mLat = 110710;
        const mLng = 111320 * Math.cos(lat0 * Math.PI / 180);
        return {
            toXY: c => [(c[0] - lng0) * mLng, (c[1] - lat0) * mLat],
            toLL: p => [lng0 + p[0] / mLng, lat0 + p[1] / mLat],
            dLng: m => m / mLng,
            dLat: m => m / mLat
        };
    }

    /* ---------- min-heap binário para Dijkstra rápido ---------- */
    class MinHeap {
        constructor() { this.a = []; }
        get length() { return this.a.length; }
        push(d, n) {
            const a = this.a;
            let i = a.length;
            a.push([d, n]);
            while (i > 0) {
                const p = (i - 1) >> 1;
                if (a[p][0] <= d) break;
                a[i] = a[p]; a[p] = [d, n]; i = p;
            }
        }
        pop() {
            const a = this.a, topo = a[0], ult = a.pop();
            if (a.length) {
                a[0] = ult;
                let i = 0; const len = a.length;
                for (;;) {
                    let l = (i << 1) + 1, r = l + 1, m = i;
                    if (l < len && a[l][0] < a[m][0]) m = l;
                    if (r < len && a[r][0] < a[m][0]) m = r;
                    if (m === i) break;
                    const tmp = a[i]; a[i] = a[m]; a[m] = tmp; i = m;
                }
            }
            return topo;
        }
    }

    /* ---------- grafo viário (port direto de RedeViaria em motor.py) ---------- */
    class RedeViaria {
        constructor(linhas, tol = 0.5) {
            this.tol = Math.max(tol, 1e-6);
            this._idx = new Map();
            this.coords = [];
            this.arestas = [];   // [u, v, comp]
            this.adj = [];       // adj[n] = [[viz, comp, e], ...]
            for (const parte of linhas) {
                let ant = null;
                for (let k = 0; k < parte.length; k++) {
                    const n = this._no(parte[k]);
                    if (ant !== null && n !== ant) this._aresta(ant, n);
                    ant = n;
                }
            }
            if (this.arestas.length) this._construirGrade();
        }
        _no(p) {
            const k = Math.round(p[0] / this.tol) + ',' + Math.round(p[1] / this.tol);
            let n = this._idx.get(k);
            if (n === undefined) {
                n = this.coords.length;
                this._idx.set(k, n);
                this.coords.push([p[0], p[1]]);
                this.adj.push([]);
            }
            return n;
        }
        _aresta(u, v) {
            const a = this.coords[u], b = this.coords[v];
            const comp = Math.hypot(b[0] - a[0], b[1] - a[1]);
            if (comp <= EPS) return;
            const e = this.arestas.length;
            this.arestas.push([u, v, comp]);
            this.adj[u].push([v, comp, e]);
            this.adj[v].push([u, comp, e]);
        }
        _construirGrade() {
            let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, soma = 0;
            for (let i = 0; i < this.coords.length; i++) {
                const [x, y] = this.coords[i];
                if (x < x0) x0 = x; if (y < y0) y0 = y;
                if (x > x1) x1 = x; if (y > y1) y1 = y;
            }
            for (let e = 0; e < this.arestas.length; e++) soma += this.arestas[e][2];
            const media = soma / this.arestas.length, larg = Math.max(x1 - x0, y1 - y0, 1);
            this._x0 = x0; this._y0 = y0;
            this._cel = Math.max(media * 2, larg / 400, 20);
            this._grade = new Map();
            let imin = Infinity, imax = -Infinity, jmin = Infinity, jmax = -Infinity;
            for (let e = 0; e < this.arestas.length; e++) {
                const [u, v] = this.arestas[e], a = this.coords[u], b = this.coords[v];
                const i1 = Math.floor((Math.min(a[0], b[0]) - x0) / this._cel);
                const i2 = Math.floor((Math.max(a[0], b[0]) - x0) / this._cel);
                const j1 = Math.floor((Math.min(a[1], b[1]) - y0) / this._cel);
                const j2 = Math.floor((Math.max(a[1], b[1]) - y0) / this._cel);
                if (i1 < imin) imin = i1; if (i2 > imax) imax = i2;
                if (j1 < jmin) jmin = j1; if (j2 > jmax) jmax = j2;
                for (let i = i1; i <= i2; i++) for (let j = j1; j <= j2; j++) {
                    const ck = i * 100003 + j;
                    let arr = this._grade.get(ck);
                    if (!arr) this._grade.set(ck, arr = []);
                    arr.push(e);
                }
            }
            this._imin = imin; this._imax = imax; this._jmin = jmin; this._jmax = jmax;
        }
        _projetar(e, p) {
            const [u, v, comp] = this.arestas[e], a = this.coords[u], b = this.coords[v];
            const dx = b[0] - a[0], dy = b[1] - a[1];
            let t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (comp * comp);
            t = t < 0 ? 0 : t > 1 ? 1 : t;
            const q = [a[0] + dx * t, a[1] + dy * t];
            return { e, pos: t * comp, q, d: Math.hypot(p[0] - q[0], p[1] - q[1]) };
        }
        maisProximo(p, distMax = 0) {
            if (!this.arestas.length) return null;
            const ci = Math.floor((p[0] - this._x0) / this._cel);
            const cj = Math.floor((p[1] - this._y0) / this._cel);
            const rmax = Math.max(Math.abs(ci - this._imin), Math.abs(ci - this._imax), Math.abs(cj - this._jmin), Math.abs(cj - this._jmax)) + 1;
            let melhor = null, melhorD = Infinity;
            const vistos = new Set();
            for (let r = 0; r <= rmax; r++) {
                for (let i = ci - r; i <= ci + r; i++) {
                    for (let j = cj - r; j <= cj + r; j++) {
                        if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r) continue;
                        const arr = this._grade.get(i * 100003 + j);
                        if (!arr) continue;
                        for (let k = 0; k < arr.length; k++) {
                            const e = arr[k];
                            if (vistos.has(e)) continue;
                            vistos.add(e);
                            const pr = this._projetar(e, p);
                            if (pr.d < melhorD) { melhorD = pr.d; melhor = pr; }
                        }
                    }
                }
                if (melhor && melhorD <= r * this._cel) break;
                if (distMax > 0 && r * this._cel > distMax) break;
            }
            if (!melhor || (distMax > 0 && melhorD > distMax)) return null;
            return melhor;
        }
        dijkstra(sementes, limite) {
            const dist = new Map(), heap = new MinHeap();
            for (const [n, d] of sementes) if (d <= limite + EPS) heap.push(d, n);
            while (heap.length) {
                const [d, n] = heap.pop();
                if (dist.has(n)) continue;
                dist.set(n, d);
                const viz = this.adj[n];
                for (let k = 0; k < viz.length; k++) {
                    const [v, comp] = viz[k];
                    if (dist.has(v)) continue;
                    const nd = d + comp;
                    if (nd <= limite + EPS) heap.push(nd, v);
                }
            }
            return dist;
        }
        rotear(anc, limite) {
            const [u0, v0, L0] = this.arestas[anc.e];
            const trechos = [];
            const interp = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
            const ptAoLongo = (a, b, tot, dist) => tot <= 0 ? a : interp(a, b, Math.min(1, Math.max(0, dist / tot)));
            const adicionar = (ini, dir, tot, d0) => {
                if (d0 >= limite - EPS || tot <= EPS) return;
                const a = Math.min(tot, limite - d0);
                if (a <= EPS) return;
                const fim = a >= tot - EPS ? dir : ptAoLongo(ini, dir, tot, a);
                trechos.push({ p1: ini, p2: fim, d1: d0, d2: d0 + a });
            };
            adicionar(anc.q, this.coords[u0], anc.pos, 0);
            adicionar(anc.q, this.coords[v0], L0 - anc.pos, 0);
            const dist = this.dijkstra([[u0, anc.pos], [v0, L0 - anc.pos]], limite);
            const vistas = new Set([anc.e]);
            for (const n of dist.keys()) {
                const viz = this.adj[n];
                for (let k = 0; k < viz.length; k++) {
                    const e = viz[k][2];
                    if (vistas.has(e)) continue;
                    vistas.add(e);
                    const [u, v, L] = this.arestas[e];
                    const du = dist.has(u) ? dist.get(u) : Infinity;
                    const dv = dist.has(v) ? dist.get(v) : Infinity;
                    const m = (du < Infinity && dv < Infinity) ? Math.min(Math.max((dv + L - du) / 2, 0), L) : (du < Infinity ? L : 0);
                    const pu = this.coords[u], pv = this.coords[v];
                    if (du < Infinity && m > EPS) adicionar(pu, ptAoLongo(pu, pv, L, m), m, du);
                    if (dv < Infinity && L - m > EPS) adicionar(pv, ptAoLongo(pv, pu, L, L - m), L - m, dv);
                }
            }
            return { trechos, nNos: dist.size };
        }
    }

    function dividirPorFaixas(trechos, limiares) {
        const out = [];
        for (let i = 0; i < trechos.length; i++) {
            const t = trechos[i], cortes = [t.d1];
            for (let k = 0; k < limiares.length; k++) {
                if (t.d1 + EPS < limiares[k] && limiares[k] < t.d2 - EPS) cortes.push(limiares[k]);
            }
            cortes.push(t.d2);
            const comp = t.d2 - t.d1;
            for (let j = 0; j < cortes.length - 1; j++) {
                const a = cortes[j], b = cortes[j + 1];
                if (b - a <= EPS) continue;
                const fa = comp > 0 ? (a - t.d1) / comp : 0, fb = comp > 0 ? (b - t.d1) / comp : 1;
                const q1 = [t.p1[0] + (t.p2[0] - t.p1[0]) * fa, t.p1[1] + (t.p2[1] - t.p1[1]) * fa];
                const q2 = [t.p1[0] + (t.p2[0] - t.p1[0]) * fb, t.p1[1] + (t.p2[1] - t.p1[1]) * fb];
                let faixa = -1;
                for (let k = 0; k < limiares.length; k++) { if (b <= limiares[k] + 1e-5) { faixa = k; break; } }
                if (faixa >= 0) out.push({ p1: q1, p2: q2, d1: a, d2: b, faixa });
            }
        }
        return out;
    }

    /* ---------- geometria de polígonos (contorno suavizado / envoltória convexa / faixa nas vias) ---------- */
    function convexHull(pts) {
        if (pts.length < 3) return pts;
        const s = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
        const lo = [], hi = [];
        for (let i = 0; i < s.length; i++) { const p = s[i]; while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
        for (let i = s.length - 1; i >= 0; i--) { const p = s[i]; while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
        hi.pop(); lo.pop();
        return lo.concat(hi);
    }

    function simplificarDP(pts, tol) {
        if (pts.length <= 4) return pts;
        const tol2 = tol * tol;
        const dist2Seg = (p, a, b) => {
            const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
            if (l2 <= 1e-12) return (p[0] - a[0]) ** 2 + (p[1] - a[1]) ** 2;
            let t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2;
            t = t < 0 ? 0 : t > 1 ? 1 : t;
            const px = a[0] + t * dx, py = a[1] + t * dy;
            return (p[0] - px) ** 2 + (p[1] - py) ** 2;
        };
        const keep = new Uint8Array(pts.length);
        keep[0] = 1; keep[pts.length - 1] = 1;
        const stack = [[0, pts.length - 1]];
        while (stack.length) {
            const [a, b] = stack.pop();
            let maxD = 0, idx = -1;
            for (let i = a + 1; i < b; i++) {
                const d = dist2Seg(pts[i], pts[a], pts[b]);
                if (d > maxD) { maxD = d; idx = i; }
            }
            if (maxD > tol2 && idx >= 0) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
        }
        const out = [];
        for (let i = 0; i < pts.length; i++) if (keep[i]) out.push(pts[i]);
        return out;
    }

    function chaikinFechado(ring, iters = 2) {
        let p = ring;
        for (let k = 0; k < iters; k++) {
            const n = p.length, out = new Array(n * 2);
            for (let i = 0; i < n; i++) {
                const a = p[i], b = p[(i + 1) % n];
                out[i * 2] = [a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25];
                out[i * 2 + 1] = [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75];
            }
            p = out;
        }
        return p;
    }

    function areaAnel(ring) {
        let s = 0;
        for (let i = 0, n = ring.length; i < n; i++) {
            const a = ring[i], b = ring[(i + 1) % n];
            s += a[0] * b[1] - b[0] * a[1];
        }
        return s * 0.5;
    }

    /* Fechamento morfológico em grade métrica + preenchimento de buracos + extração exata de contornos externos + Chaikin.
       Garante polígonos válidos, suaves, sem autointerseção, preenchendo o miolo das quadras e respeitando barreiras urbanas. */
    function contornoMorfologico(trechos, larguraM, suavizacaoM, res = 12) {
        if (!trechos.length) return [];
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (let i = 0; i < trechos.length; i++) {
            const { p1, p2 } = trechos[i];
            if (p1[0] < x0) x0 = p1[0]; if (p1[1] < y0) y0 = p1[1];
            if (p1[0] > x1) x1 = p1[0]; if (p1[1] > y1) y1 = p1[1];
            if (p2[0] < x0) x0 = p2[0]; if (p2[1] < y0) y0 = p2[1];
            if (p2[0] > x1) x1 = p2[0]; if (p2[1] > y1) y1 = p2[1];
        }
        const rDil = larguraM + suavizacaoM;
        const pad = rDil + res * 3;
        const gx0 = x0 - pad, gy0 = y0 - pad;
        const nx = Math.ceil((x1 - x0 + 2 * pad) / res) + 2;
        const ny = Math.ceil((y1 - y0 + 2 * pad) / res) + 2;
        const N = nx * ny;
        const mask = new Uint8Array(N);

        // 1. Pinta os trechos dilatados por rDil (disco discreto)
        const radC = Math.ceil(rDil / res);
        const rDil2 = (rDil / res) * (rDil / res);
        const disk = [];
        for (let dj = -radC; dj <= radC; dj++) for (let di = -radC; di <= radC; di++) {
            if (di * di + dj * dj <= rDil2) disk.push(di, dj);
        }
        const pintarDisco = (cx, cy) => {
            const ic = Math.round((cx - gx0) / res), jc = Math.round((cy - gy0) / res);
            for (let k = 0; k < disk.length; k += 2) {
                const ii = ic + disk[k], jj = jc + disk[k + 1];
                if (ii > 0 && ii < nx - 1 && jj > 0 && jj < ny - 1) mask[jj * nx + ii] = 1;
            }
        };
        const passoSeg = Math.max(res * 0.65, 6);
        for (let i = 0; i < trechos.length; i++) {
            const { p1, p2 } = trechos[i];
            const comp = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
            const steps = Math.max(1, Math.ceil(comp / passoSeg));
            for (let s = 0; s <= steps; s++) {
                const f = s / steps;
                pintarDisco(p1[0] + (p2[0] - p1[0]) * f, p1[1] + (p2[1] - p1[1]) * f);
            }
        }

        // 2. Preenche buracos internos (flood-fill do exterior a partir da borda)
        const ext = new Uint8Array(N);
        const fila = new Int32Array(N);
        let h = 0, t = 0;
        const emp = idx => { if (!ext[idx] && !mask[idx]) { ext[idx] = 1; fila[t++] = idx; } };
        for (let i = 0; i < nx; i++) { emp(i); emp((ny - 1) * nx + i); }
        for (let j = 0; j < ny; j++) { emp(j * nx); emp(j * nx + nx - 1); }
        while (h < t) {
            const cur = fila[h++], ci = cur % nx, cj = (cur - ci) / nx;
            if (ci > 0) emp(cur - 1);
            if (ci < nx - 1) emp(cur + 1);
            if (cj > 0) emp(cur - nx);
            if (cj < ny - 1) emp(cur + nx);
        }
        for (let idx = 0; idx < N; idx++) if (!ext[idx]) mask[idx] = 1;

        // 3. Erosão de volta por suavizacaoM (usando distância aos pixels de borda — rápido!)
        let finalMask = mask;
        if (suavizacaoM > res * 0.5) {
            const rEro = Math.ceil(suavizacaoM / res), rEro2 = (suavizacaoM / res) * (suavizacaoM / res);
            const diskE = [];
            for (let dj = -rEro; dj <= rEro; dj++) for (let di = -rEro; di <= rEro; di++) {
                if (di * di + dj * dj <= rEro2) diskE.push(di, dj);
            }
            const erod = mask.slice();
            for (let j = 1; j < ny - 1; j++) {
                const row = j * nx;
                for (let i = 1; i < nx - 1; i++) {
                    const idx = row + i;
                    if (!mask[idx]) continue;
                    // Só verifica erosão a partir de células de borda (vizinhas a 0)
                    if (mask[idx - 1] && mask[idx + 1] && mask[idx - nx] && mask[idx + nx]) continue;
                    for (let k = 0; k < diskE.length; k += 2) {
                        const ii = i + diskE[k], jj = j + diskE[k + 1];
                        if (ii >= 0 && ii < nx && jj >= 0 && jj < ny) erod[jj * nx + ii] = 0;
                    }
                }
            }
            // Garante que as próprias linhas continuem cobertas com folga mínima de 1 célula
            for (let i = 0; i < trechos.length; i++) {
                const { p1, p2 } = trechos[i];
                const comp = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
                const steps = Math.max(1, Math.ceil(comp / passoSeg));
                for (let s = 0; s <= steps; s++) {
                    const f = s / steps;
                    const ic = Math.round((p1[0] + (p2[0] - p1[0]) * f - gx0) / res);
                    const jc = Math.round((p1[1] + (p2[1] - p1[1]) * f - gy0) / res);
                    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
                        const ii = ic + di, jj = jc + dj;
                        if (ii > 0 && ii < nx - 1 && jj > 0 && jj < ny - 1) erod[jj * nx + ii] = 1;
                    }
                }
            }
            // Preenche qualquer micro-buraco que tenha sobrado após erosão
            ext.fill(0); h = 0; t = 0;
            const emp2 = idx => { if (!ext[idx] && !erod[idx]) { ext[idx] = 1; fila[t++] = idx; } };
            for (let i = 0; i < nx; i++) { emp2(i); emp2((ny - 1) * nx + i); }
            for (let j = 0; j < ny; j++) { emp2(j * nx); emp2(j * nx + nx - 1); }
            while (h < t) {
                const cur = fila[h++], ci = cur % nx, cj = (cur - ci) / nx;
                if (ci > 0) emp2(cur - 1);
                if (ci < nx - 1) emp2(cur + 1);
                if (cj > 0) emp2(cur - nx);
                if (cj < ny - 1) emp2(cur + nx);
            }
            for (let idx = 0; idx < N; idx++) if (!ext[idx]) erod[idx] = 1;
            finalMask = erod;
        }

        // 4. Extrai arestas dirigidas do contorno da grade (CCW em volta dos pixels preenchidos)
        const prox = new Map();
        const addEdge = (x1g, y1g, x2g, y2g) => {
            const k1 = x1g * 100003 + y1g;
            let l = prox.get(k1);
            if (!l) prox.set(k1, l = []);
            l.push([x2g, y2g]);
        };
        for (let j = 1; j < ny - 1; j++) {
            const row = j * nx;
            for (let i = 1; i < nx - 1; i++) {
                if (!finalMask[row + i]) continue;
                if (!finalMask[row - nx + i]) addEdge(i, j, i + 1, j);         // fundo
                if (!finalMask[row + i + 1]) addEdge(i + 1, j, i + 1, j + 1);  // direita
                if (!finalMask[row + nx + i]) addEdge(i + 1, j + 1, i, j + 1); // topo
                if (!finalMask[row + i - 1]) addEdge(i, j + 1, i, j);          // esquerda
            }
        }

        // Encadeia loops fechados, simplifica e suaviza (Chaikin)
        const aneis = [];
        for (const [kIni, lista] of prox) {
            while (lista.length) {
                const [nx0, ny0] = lista.pop();
                const iy0 = ((kIni % 100003) + 100003) % 100003;
                const ix0 = Math.round((kIni - iy0) / 100003);
                const loop = [[gx0 + ix0 * res, gy0 + iy0 * res]];
                let cx = nx0, cy = ny0;
                while (cx !== ix0 || cy !== iy0) {
                    loop.push([gx0 + cx * res, gy0 + cy * res]);
                    const l = prox.get(cx * 100003 + cy);
                    if (!l || !l.length) break;
                    const nxt = l.pop();
                    cx = nxt[0]; cy = nxt[1];
                }
                if (loop.length >= 4 && areaAnel(loop) > res * res * 2) {
                    const simp = simplificarDP([...loop, loop[0]], res * 0.65).slice(0, -1);
                    if (simp.length >= 3) aneis.push(chaikinFechado(simp, 2));
                }
            }
        }
        return aneis;
    }

    function aneisParaGeoJSON(aneis, proj) {
        if (!aneis.length) return null;
        const polis = aneis.map(ring => {
            const ll = ring.map(proj.toLL);
            ll.push(ll[0]);
            return [ll];
        });
        return {
            type: 'Feature',
            properties: {},
            geometry: polis.length === 1
                ? { type: 'Polygon', coordinates: polis[0] }
                : { type: 'MultiPolygon', coordinates: polis }
        };
    }

    function construirPoligono(trechos, metodo, proj) {
        if (!trechos.length) return null;
        if (metodo === 'convexa') {
            const pts = [];
            for (let i = 0; i < trechos.length; i++) pts.push(trechos[i].p1, trechos[i].p2);
            const hull = convexHull(pts);
            if (hull.length < 3) return null;
            const gj = aneisParaGeoJSON([hull], proj);
            return window.turf ? turf.buffer(gj, 15, { units: 'meters' }) : gj;
        }
        // 'contorno' (padrão do plugin: preenche miolo de quadras com margem 18 m e fechamento 75 m)
        // 'faixa' (faixa nas vias: largura 50 m + suavização 120 m, igual ao plugin)
        const larg = metodo === 'faixa' ? 48 : 18;
        const suav = metodo === 'faixa' ? 110 : 72;
        const aneis = contornoMorfologico(trechos, larg, suav, 12);
        return aneisParaGeoJSON(aneis, proj);
    }

    /* ---------- origem do lote: ponto médio da frente marcada (ou centroide) ---------- */
    function origemDoTerreno(terrenoGeo) {
        if (typeof ladosTerreno !== 'undefined' && Array.isArray(ladosTerreno)) {
            const frentes = ladosTerreno.filter(l => l.frente && l.a && l.b);
            if (frentes.length) {
                const f = frentes[0];
                return [(f.a.lng + f.b.lng) / 2, (f.a.lat + f.b.lat) / 2];
            }
        }
        const c = turf.centerOfMass(terrenoGeo).geometry.coordinates;
        return [c[0], c[1]];
    }

    /* ---------- cache do grafo viário por conjunto de ladrilhos ---------- */
    let _cacheRede = { chave: '', rede: null, proj: null };

    async function calcular(terrenoGeo, { tempos = TEMPOS_PADRAO, velocidade = 4.5, metodo = 'contorno' } = {}) {
        if (typeof listaCamadas === 'function' && !listaCamadas().length && typeof carregarScript === 'function' && typeof pastaCamadas === 'function') {
            try { await carregarScript(pastaCamadas() + 'indice.js'); } catch (e) { /* segue para fallback */ }
        }
        const camada = typeof listaCamadas === 'function' ? listaCamadas().find(c => c.chave === 'LIM_LOGRADOUROS') : null;
        if (!camada || typeof feicoesDaCamada !== 'function') {
            return { ok: false, erro: 'Camada de malha viária (LIM_LOGRADOUROS) indisponível.' };
        }
        const origemLL = origemDoTerreno(terrenoGeo);
        const proj = projecaoMetrica(origemLL[0], origemLL[1]);
        const mPorMin = (velocidade * 1000) / 60;
        const limiares = tempos.slice().sort((a, b) => a - b);
        const limiaresM = limiares.map(t => t * mPorMin);
        const maiorM = limiaresM[limiaresM.length - 1];

        // Carrega só os ladrilhos de LIM_LOGRADOUROS no retângulo que cobre o maior limiar + folga
        const folgaM = maiorM + 260;
        const dLng = proj.dLng(folgaM), dLat = proj.dLat(folgaM);
        const ret = [origemLL[0] - dLng, origemLL[1] - dLat, origemLL[0] + dLng, origemLL[1] + dLat];
        const idsLadrilhos = typeof ladrilhosEm === 'function' && camada.ladrilhos ? ladrilhosEm(camada, ret).join(',') : 'tudo';
        const chaveRede = idsLadrilhos + '|' + origemLL[0].toFixed(4) + ',' + origemLL[1].toFixed(4);

        let rede;
        if (_cacheRede.chave === chaveRede && _cacheRede.rede) {
            rede = _cacheRede.rede;
        } else {
            const feicoes = await feicoesDaCamada(camada, ret);
            if (!feicoes.length) return { ok: false, erro: 'Sem malha viária cadastrada ao redor do lote.' };
            const linhas = [];
            for (let i = 0; i < feicoes.length; i++) {
                const g = feicoes[i].geometry;
                if (!g) continue;
                const partes = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
                for (let j = 0; j < partes.length; j++) {
                    if (partes[j].length >= 2) linhas.push(partes[j].map(proj.toXY));
                }
            }
            rede = new RedeViaria(linhas, 0.5);
            _cacheRede = { chave: chaveRede, rede, proj };
        }

        const ancora = rede.maisProximo([0, 0], 400);
        if (!ancora) return { ok: false, erro: 'Nenhuma via encontrada a até 400 m do lote.' };

        const { trechos: brutos, nNos } = rede.rotear(ancora, maiorM);
        const divididos = dividirPorFaixas(brutos, limiaresM);

        // Converte linhas por faixa para GeoJSON (uma MultiLineString por faixa = super leve no Leaflet!)
        const linhasPorFaixa = limiares.map((min, k) => {
            const coords = [];
            for (let i = 0; i < divididos.length; i++) {
                if (divididos[i].faixa === k) coords.push([proj.toLL(divididos[i].p1), proj.toLL(divididos[i].p2)]);
            }
            return {
                type: 'Feature',
                properties: { faixa: k, min, rotulo: (k ? limiares[k - 1] : 0) + '–' + min + ' min' },
                geometry: { type: 'MultiLineString', coordinates: coords }
            };
        });

        // Constrói o polígono acumulado de cada limiar (0–5, 0–10, 0–15 min)
        const faixas = limiares.map((min, k) => {
            const trAcum = divididos.filter(t => t.faixa <= k);
            const poly = construirPoligono(trAcum, metodo, proj);
            return {
                k, min, distM: Math.round(limiaresM[k]),
                poly,
                areaHa: poly && window.turf ? turf.area(poly) / 10000 : 0,
                trechosGeo: linhasPorFaixa[k]
            };
        });

        return {
            ok: true,
            origemLL,
            ancoraLL: proj.toLL(ancora.q),
            distSnap: Math.round(ancora.d),
            velocidade,
            metodo,
            nNos,
            limiares,
            limiaresM,
            faixas,
            linhasPorFaixa
        };
    }

    return { TEMPOS_PADRAO, calcular, RedeViaria, dividirPorFaixas, contornoMorfologico };
})();
