/* GERADOR DE VAGAS — opção 2: BLOCOS × VAGAS (motor; sem tela). PROTÓTIPO DE TESTES: depois vai para o UP! Urban Planning.
   Põe blocos no terreno e mede as vagas que sobram em volta deles com o MESMO motor da opção 1 (motor.js, sem mudar
   nada nele): o bloco com o entorno (gramado + passeio) entra no motor de vagas como obstáculo.
   TIPOS DE BLOCO = DADOS (lista { id, nome, L, P, uh, pav, e, formas }): por enquanto os de referência do UP!, BLOCO_1X e
   BLOCO_MEIO (abas/compartimentos/plantalab/js/passos.js e _apoio/blocos.dxf); no UP! virão os blocos do próprio usuário,
   sem mudar a busca.
   Plano LOCAL do motor.js: frente em y = 0, x ao longo da frente, y para dentro do lote.
   BLOCO no terreno: { tipo, x, y (centro), w = L, h = P, ang (graus; 0 = L paralelo à frente), e (entorno), uh }.
   Regras (Estudo de Massas do UP!, leis/campo_grande/regras.js, IMPLANTACAO): entre blocos 6,00 m (corpo a corpo), das
   divisas pelo menos 1,50 m (ou o recuo); o entorno fica dentro do lote, sem vagas nem vias.
   BUSCA: PROGRAMAS por nível de UHs (combinações dos tipos); para cada programa, ESTRATÉGIAS de implantação (giro ×
   ordem de preenchimento × fileiras encostadas ou com um módulo de vagas entre elas × ordem dos tipos) dão arranjos
   diferentes; cada arranjo recebe uma ESTIMATIVA de vagas (a programação dinâmica das faixas do motor.js) e os melhores
   vão ao motor de vagas de verdade (na tela, blocos-app.js). Implantação e estimativa rodam em Web Workers. */
'use strict';

function criarMotorBlocos(M) {
    'use strict';
    const G = M.GEOM, RAD = Math.PI / 180;
    /* ângulos (graus): normal em [0, 180) e a diferença entre duas direções (0 a 90) */
    const normAng = a => ((a % 180) + 180) % 180;
    const difAng = (a, b) => { const d = Math.abs(a - b) % 180; return Math.min(d, 180 - d); };
    /* lados do terreno (plano local) com o ângulo e o comprimento, do mais comprido ao mais curto */
    const ladosAng = cen => cen.lados.map(l => ({ a: Math.atan2(l.b[1] - l.a[1], l.b[0] - l.a[0]) / RAD, c: Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]) }))
        .sort((x, y) => y.c - x.c);

    /* BLOCO_MEIO (_apoio/blocos.dxf; passos.js FORMA_MEIO): recorte do acesso nas duas laterais. O 1X é o MEIO mais o
       espelho dele encostado na face direita (o poço fecha entre eles). Entorno = gramado + passeio (passos.js) */
    const FORMA_MEIO = [[0, 0], [12.775, 0], [12.775, 6.31], [9.495, 6.31], [9.495, 10.95], [12.775, 10.95], [12.775, 17.26], [0, 17.26], [0, 10.95], [4.765, 10.95], [4.765, 6.31], [0, 6.31]];
    const espelho = (c, X) => [...c].reverse().map(([x, y]) => [2 * X - x, y]);
    const TIPOS_REFERENCIA = [
        { id: '1X', nome: 'BLOCO_1X', L: 25.55, P: 17.26, uh: 32, pav: 4, e: 3.0, calcada: 1.5, formas: [FORMA_MEIO, espelho(FORMA_MEIO, 12.775)], obs: '8 AP/PAV • T+3 • gramado 1,50 + passeio 1,50' },
        { id: 'MEIO', nome: 'BLOCO_MEIO', L: 12.775, P: 17.26, uh: 16, pav: 4, e: 3.0, calcada: 1.5, formas: [FORMA_MEIO], obs: '4 AP/PAV • T+3 • gramado 1,50 + passeio 1,50' }
    ];

    function retangulo(cx, cy, w, h, ang = 0) {
        const a = ang * RAD, c = Math.cos(a), s = Math.sin(a);
        return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
    }
    const corpo = b => retangulo(b.x, b.y, b.w, b.h, b.ang);
    const comEntorno = b => retangulo(b.x, b.y, b.w + 2 * b.e, b.h + 2 * b.e, b.ang);
    /* forma real (anéis) no plano local: a forma do tipo (canto em 0,0; sem forma, o retângulo) centrada e girada */
    function formasDoBloco(b, tipos) {
        const t = tipos.find(x => x.id === b.tipo), a = b.ang * RAD, c = Math.cos(a), s = Math.sin(a);
        const fs = t && t.formas && t.formas.length ? t.formas : [G.caixa([0, 0, b.w, b.h])];
        const kx = t ? b.w / t.L : 1, ky = t ? b.h / t.P : 1;         // L ou P editados: a forma acompanha
        return fs.map(f => f.map(([x, y]) => { const u = x * kx - b.w / 2, v = y * ky - b.h / 2; return [b.x + u * c - v * s, b.y + u * s + v * c]; }));
    }

    /* =========================================================
       PROGRAMAS. Passo = mdc das UHs dos tipos usados; nível k = k × passo UHs. Combinações: o tipo de MAIS UHs à vontade
       e cada um dos outros até maxOutros unidades (ex.: 1X + até 2 MEIO); com soTipo, também cada tipo sozinho
       ========================================================= */
    const mdc = (a, b) => (b ? mdc(b, a % b) : a);
    function passoUH(tipos) { return tipos.reduce((g, t) => mdc(g, Math.round(t.uh)), 0) || 1; }
    function programasDoNivel(k, tipos, pb) {
        const U = k * passoUH(tipos), ord = tipos.slice().sort((a, b) => b.uh - a.uh), out = [], vistos = new Set();
        const maxOutros = pb.maxOutros ?? 2;
        const add = ns => { const key = ns.join(','); if (!vistos.has(key)) { vistos.add(key); out.push(Object.fromEntries(ord.map((t, i) => [t.id, ns[i]]))); } };
        const rec = (i, resto, ns) => {
            if (i === ord.length) { if (resto === 0 && ns.some(n => n > 0)) add(ns); return; }
            const t = ord[i], max = i === 0 ? Math.floor(resto / t.uh) : Math.min(maxOutros, Math.floor(resto / t.uh));
            for (let n = max; n >= 0; n--) rec(i + 1, resto - n * t.uh, [...ns, n]);
        };
        rec(0, U, []);
        if (pb.soTipo) ord.forEach((t, i) => { if (U % t.uh === 0) add(ord.map((_, j) => (j === i ? U / t.uh : 0))); });
        // menos blocos primeiro (a combinação "natural"), depois as variantes
        return out.sort((a, b) => Object.values(a).reduce((s, n) => s + n, 0) - Object.values(b).reduce((s, n) => s + n, 0));
    }
    const uhsDe = (prog, tipos) => tipos.reduce((s, t) => s + (prog[t.id] || 0) * t.uh, 0);
    const nomePrograma = (prog, tipos) => tipos.filter(t => prog[t.id]).map(t => `${prog[t.id]} × ${t.nome}`).join(' + ') || '—';

    /* =========================================================
       IMPLANTAÇÃO (gulosa, como o posicionarBlocos do UP!, com mais estratégias)
       e = { ang, ordem: 'fundos-esq' | 'fundos-dir' | 'esq' | 'dir', fileiras: 0 | 1 (1 = um módulo de vagas a 90°
       entre fileiras de blocos), menoresPrimeiro }
       No plano R (girado de -ang) os blocos são caixas alinhadas. Grade gE: onde o corpo pode ficar (área edificável,
       sem os blocos já postos e o afastamento deles); grade gL: onde o entorno pode ficar (lote). O lugar escolhido é
       conferido na geometria exata e desliza até encostar.
       ========================================================= */
    /* regras dos blocos (REGRAS.GERADOR, leis/<cidade>/regras.js, chegam em pb.regras) -> parâmetros da implantação e da conferência */
    function regrasEf(pb) {
        const L = (pb.regras && pb.regras.blocos) || [];
        const r = id => L.find(x => x.id === id && x.ativa !== false);
        const ff = r('frente-frente'), ffv = r('frente-frente-vagas'), ffd = r('frente-frente-distancia'), ffc = r('frente-frente-via'), ll = r('lateral-lateral');
        return {
            ff: !!ff,
            ffSoCirculacao: !!(ffv && /circula/i.test(ffv.resposta || '')),
            ffEntornoViaEntorno: !!ff && !(ffd && /^afast/i.test(ffd.resposta || '')),
            ffConferir: !!(ff && ffc),
            cobertura: ffc && ffc.valores && ffc.valores.cobertura != null ? ffc.valores.cobertura : 0.8,
            llVia: !!(ll && /via/i.test(ll.resposta || ''))
        };
    }
    /* VÃOS MÍNIMOS entre os corpos de dois blocos quase paralelos (entornos eP e eQ), pelas regras: frente a frente
       (lados L um diante do outro) = entorno + via + entorno (+ folga), lado a lado = afastamento (ou com via); af =
       corpo a corpo. FOLGA_VIA: a via entre as frentes cabe na grade do motor de vagas sem raspar o entorno */
    const FOLGA_VIA = 0.5;
    function vaos(eP, eQ, pb, RG = regrasEf(pb), folga = 0) {
        const af = pb.afastBlocos, via = pb.viaCirc || pb.via90;
        return { af, frentes: RG.ffEntornoViaEntorno ? Math.max(af, eP + via + eQ + folga) : af, laterais: RG.llVia ? Math.max(af, eP + via + eQ) : af };
    }
    /* pares de blocos FRENTE A FRENTE (mesmo giro; lados maiores um diante do outro, sobrepostos mais de 0,5 m):
       pontos (plano local) a cada ~1 m na linha do meio entre as frentes, onde a via tem que passar */
    function frentesAFrente(blocos) {
        // pares quase paralelos (até 10°): caixas dos corpos no plano do 1º; lados maiores (eixo x do plano) um diante do outro
        const out = [];
        for (let i = 0; i < blocos.length; i++) for (let j = i + 1; j < blocos.length; j++) {
            const A = blocos[i], B = blocos[j];
            if (difAng(A.ang, B.ang) >= 10) continue;
            const a = -A.ang * RAD, caixa = X => G.limites(G.girar(corpo(X), a));
            const bA = caixa(A), bB = caixa(B);
            const x0 = Math.max(bA[0], bB[0]), x1 = Math.min(bA[2], bB[2]);
            if (x1 - x0 <= 0.5) continue;
            const [lo, hi] = bA[1] < bB[1] ? [bA, bB] : [bB, bA];
            const y0 = lo[3], y1 = hi[1];
            if (y1 <= y0) continue;
            // só os que se olham de verdade: nenhum outro bloco no vão entre eles
            const entre = blocos.some((C, k) => {
                if (k === i || k === j) return false;
                const bC = caixa(C);
                return bC[0] < x1 - 0.5 && bC[2] > x0 + 0.5 && bC[3] > y0 + 0.01 && bC[1] < y1 - 0.01;
            });
            if (entre) continue;
            const ym = (y0 + y1) / 2, n = Math.max(2, Math.round(x1 - x0)), pts = [];
            for (let k = 0; k <= n; k++) pts.push(G.girarPt([x0 + (x1 - x0) * k / n, ym], -a));
            out.push({ i, j, pts, vao: y1 - y0, ang: A.ang });
        }
        return out;
    }
    /* CONFERÊNCIA de um arranjo qualquer (ajuste manual): para cada bloco, a lista do que ele fere nas regras.
       Corpo dentro do recuo das divisas; entorno dentro do lote e fora dos obstáculos; entre blocos quase paralelos (< 10°)
       frente a frente = entorno + via + entorno (regra frente-frente-distancia), lado a lado = afastamento; senão, o
       afastamento corpo a corpo. A via entre as frentes é conferida depois, no motor de vagas.
       reservas: [{ P (plano local), nome }] onde o entorno não pode entrar (a faixa de acúmulo fixada); A: áreas() já feitas */
    function conferirBlocos(cen, blocos, pb, reservas = [], A = areas(cen, pb)) {
        const RG = regrasEf(pb), f2 = v => M.fmt(v, 2);
        const prob = blocos.map(() => []), O = cen.obst || [];
        blocos.forEach((b, i) => {
            const c = corpo(b), en = comEntorno(b);
            if (!A.E || !G.contido(G.encolherPoli(c, 0.01), A.E)) prob[i].push('corpo fora do recuo das divisas');
            if (!G.contido(G.encolherPoli(en, 0.01), A.lote)) prob[i].push('entorno (gramado + calçada) fora do lote');
            if (O.some(o => G.sobrepoem(en, o))) prob[i].push('em cima de um obstáculo');
            const r = reservas.find(x => G.sobrepoem(G.encolherPoli(en, 0.01), x.P));
            if (r) prob[i].push('em cima da ' + r.nome);
        });
        for (let i = 0; i < blocos.length; i++) for (let j = i + 1; j < blocos.length; j++) {
            const P = blocos[i], Q = blocos[j], cP = corpo(P), cQ = corpo(Q), V = vaos(P.e, Q.e, pb, RG);
            let msg = null;
            if (difAng(P.ang, Q.ang) < 10) {
                const a = -P.ang * RAD, bP = G.limites(G.girar(cP, a)), bQ = G.limites(G.girar(cQ, a));
                const gx = Math.max(bQ[0] - bP[2], bP[0] - bQ[2], 0), gy = Math.max(bQ[1] - bP[3], bP[1] - bQ[3], 0);
                const sx = Math.min(bP[2], bQ[2]) - Math.max(bP[0], bQ[0]) > 0.5, sy = Math.min(bP[3], bQ[3]) - Math.max(bP[1], bQ[1]) > 0.5;
                if (sx) {
                    if (gy < V.frentes - 0.02) msg = `frente a frente: ${f2(gy)} m entre os corpos (mínimo ${f2(V.frentes)} m = entorno + via + entorno)`;
                } else if (sy) {
                    if (gx < V.laterais - 0.02) msg = `lado a lado: ${f2(gx)} m entre os corpos (mínimo ${f2(V.laterais)} m)`;
                } else { const dp = distPoli(cP, cQ); if (dp < V.af - 0.02) msg = `${f2(dp)} m entre os corpos (mínimo ${f2(V.af)} m)`; }
            } else { const dp = distPoli(cP, cQ); if (dp < V.af - 0.02) msg = `${f2(dp)} m entre os corpos (mínimo ${f2(V.af)} m)`; }
            if (msg) { prob[i].push(`com o bloco ${j + 1}: ${msg}`); prob[j].push(`com o bloco ${i + 1}: ${msg}`); }
        }
        return prob;
    }
    function areas(cen, pb) {
        const recuo = l => Math.max(l.frente ? pb.recuoFrente : pb.recuoLateral, pb.afastDivisa);
        const ed = M.recuarAnel(cen.lados, recuo);
        return { E: ed.valido ? ed.vertices : null, lote: cen.lote };
    }
    /* distância entre polígonos convexos que não se cruzam (0 se se sobrepõem) */
    function distPoli(A, B) {
        if (G.sobrepoem(A, B)) return 0;
        const dPS = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
        let d = Infinity;
        for (const [P, Q] of [[A, B], [B, A]]) for (const p of P) for (let i = 0; i < Q.length; i++) d = Math.min(d, dPS(p, Q[i], Q[(i + 1) % Q.length]));
        return d;
    }
    /* IMPLANTAÇÃO gulosa. e = { angs: [giros possíveis, graus no plano local], ordem, fileiras, menoresPrimeiro }.
       Com um giro só, todos os blocos ficam paralelos; com vários (estratégia "livre"), CADA bloco escolhe o giro e o lugar
       com a melhor chave (mais para os fundos / para o lado da ordem) entre os planos de todos os giros.
       Em cada plano R (girado de -ang) os blocos desse giro são caixas alinhadas: a grade gE responde "o corpo cabe?"
       (área edificável, obstáculos, afastamentos dos já postos) e gL "o entorno cabe no lote?"; o lugar escolhido é
       conferido na geometria exata e desliza até encostar.
       Regras (REGRAS.GERADOR, leis/<cidade>/regras.js): mesmo giro — frente a frente (empilhados no eixo P) com o vão da via, lado a lado com o
       afastamento; giros diferentes — afastamento corpo a corpo (frente × lateral: 6 m). */
    function implantar(cen, A, defs, pb, e) {
        if (!A.E) return null;
        const angs = e.angs || [e.ang];
        const passo = 1.0, colocados = [], RG = regrasEf(pb), f = 0.13;     // 1 m: o bloco desliza até encostar no fim
        const modulo = 2 * pb.vagaC + pb.via90, eMin = Math.min(...defs.map(d => d.e));
        // A.cache (por chamada de arranjos): o plano de cada giro (área edificável e lote girados, grades sem obstáculos) e
        // as listas de lugares já ordenadas — feitas uma vez, reaproveitadas por todas as estratégias e blocos
        A.cache = A.cache || new Map();
        const base = ang => {
            const k = 'p' + ang.toFixed(3);
            if (!A.cache.has(k)) {
                const gira = P => G.girar(P, -ang * RAD);
                const E = gira(A.E), L = gira(A.lote), lim = G.limites(L);
                const gE = M.criarGrade(lim, 0.25, 3e5), gL = M.criarGrade(lim, 0.25, 3e5);
                M.pintar(gE, E, true); M.pintar(gL, L, true);
                const fu = G.girarPt([0, 1], -ang * RAD), es = G.girarPt([-1, 0], -ang * RAD);
                A.cache.set(k, { ang, gira, volta: q => G.girarPt(q, ang * RAD), E, L, lim, gE, gL, fu, es, fundosEmY: Math.abs(fu[1]) >= Math.abs(fu[0]) });
            }
            return A.cache.get(k);
        };
        const planos = angs.map(ang => {
            const b = base(ang), O = (cen.obst || []).map(b.gira);
            const gE = { ...b.gE, cel: b.gE.cel.slice(), soma: null }, gL = { ...b.gL, cel: b.gL.cel.slice(), soma: null };
            O.forEach(o => { M.pintar(gE, o); M.pintar(gL, o); });
            return { ...b, O, gE, gL };
        });
        // lugares do corpo (w × h, entorno eb) que cabem no plano SEM obstáculos, já na ordem da chave
        const lugares = (pl, w, h, eb) => {
            const k = ['l', pl.ang.toFixed(3), e.ordem, w, h, eb].join('|');
            if (!A.cache.has(k)) {
                const b = base(pl.ang), cand = [];
                for (let x = b.lim[0] + w / 2; x <= b.lim[2] - w / 2 + 1e-9; x += passo)
                    for (let y = b.lim[1] + h / 2; y <= b.lim[3] - h / 2 + 1e-9; y += passo)
                        if (!M.ocupadas(b.gE, [x - w / 2 + f, y - h / 2 + f, x + w / 2 - f, y + h / 2 - f])
                            && !M.ocupadas(b.gL, [x - w / 2 - eb + f, y - h / 2 - eb + f, x + w / 2 + eb - f, y + h / 2 + eb - f])) { const kk = chave(b, x, y); cand.push([x, y, kk[0], kk[1]]); }
                cand.sort((a2, b2) => a2[2] - b2[2] || a2[3] - b2[3]);
                A.cache.set(k, cand);
            }
            return A.cache.get(k);
        };
        // vãos das regras (com a folga da via entre as frentes); com fileiras, um módulo de vagas entre as frentes
        const vaoFrentes = (eo, eb) => Math.max(vaos(eo, eb, pb, RG, FOLGA_VIA).frentes, e.fileiras && !RG.ffSoCirculacao ? modulo + eo + eb : 0);
        const vaoLaterais = (eo, eb, pl) => Math.max(vaos(eo, eb, pb, RG).laterais, e.fileiras && !pl.fundosEmY ? modulo + eo + eb : 0);
        // giros a menos de 10° contam como paralelos (frente a frente / lado a lado), com a caixa do outro no plano deste
        const mesmoGiro = (a, b) => difAng(a, b) < 0.5;
        const quaseParalelo = (a, b) => difAng(a, b) < 10;
        // afastamento do bloco (caixa bx no plano pl, corpo local) para os já postos (checa vãos baratos antes de distPoli)
        const afastOk = (pl, bx, eb, corpoLocal) => {
            let cLoc = null;
            const cL = () => cLoc || (cLoc = corpoLocal());
            return colocados.every(o => {
                if (quaseParalelo(o.ang, pl.ang)) {
                    const ob = o.bxs.get(pl.ang) || (b => (o.bxs.set(pl.ang, b), b))(G.limites(G.girar(o.corpo, -pl.ang * RAD)));
                    const gx = Math.max(ob[0] - bx[2], bx[0] - ob[2], 0), gy = Math.max(ob[1] - bx[3], bx[1] - ob[3], 0);
                    const sobrepX = Math.min(ob[2], bx[2]) - Math.max(ob[0], bx[0]) > 0.5, sobrepY = Math.min(ob[3], bx[3]) - Math.max(ob[1], bx[1]) > 0.5;
                    if (sobrepX) { if (gy < vaoFrentes(o.e, eb) - 0.02) return false; }
                    else if (sobrepY) { if (gx < vaoLaterais(o.e, eb, pl) - 0.02) return false; }
                    else if (Math.hypot(gx, gy) < pb.afastBlocos - 0.02) return false;
                    return distPoliOk(cL(), o.corpo);
                }
                return distPoliOk(cL(), o.corpo);
            });
        };
        function distPoliOk(P, Q) { return distPoli(P, Q) >= pb.afastBlocos - 0.02; }
        const cabe = (pl, cx, cy, w, h, eb) => !M.ocupadas(pl.gE, [cx - w / 2 + f, cy - h / 2 + f, cx + w / 2 - f, cy + h / 2 - f])
            && !M.ocupadas(pl.gL, [cx - w / 2 - eb + f, cy - h / 2 - eb + f, cx + w / 2 + eb - f, cy + h / 2 + eb - f]);
        const exato = (pl, cx, cy, w, h, eb) => {
            const bx = [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2];
            if (!G.contido(G.caixa([bx[0] + 0.01, bx[1] + 0.01, bx[2] - 0.01, bx[3] - 0.01]), pl.E)) return false;
            const ent = G.caixa([bx[0] - eb + 0.01, bx[1] - eb + 0.01, bx[2] + eb - 0.01, bx[3] + eb - 0.01]);
            if (!G.contido(ent, pl.L) || pl.O.some(o => G.sobrepoem(ent, o))) return false;
            return afastOk(pl, bx, eb, () => G.caixa(bx).map(pl.volta));
        };
        const lado = e.ordem.endsWith('dir') ? -1 : 1;
        // chave no plano LOCAL (igual em todos os planos): fundos = y do centro, lado = x do centro
        const chave = (pl, x, y) => {
            const fd = x * pl.fu[0] + y * pl.fu[1], l = (x * pl.es[0] + y * pl.es[1]) * lado;
            return e.ordem.startsWith('fundos') ? [-Math.round(fd / passo), -l] : [-Math.round(l / passo), -fd];
        };
        const out = [];
        for (const d of defs) {
            const w = d.L, h = d.P, eb = d.e;
            let melhor = null;
            for (const pl of planos) {
                for (const c of lugares(pl, w, h, eb)) {
                    if (melhor && (c[2] > melhor.k[0] || (c[2] === melhor.k[0] && c[3] >= melhor.k[1]))) break;   // já há um melhor
                    if (cabe(pl, c[0], c[1], w, h, eb) && exato(pl, c[0], c[1], w, h, eb)) { melhor = { pl, pos: [c[0], c[1]], k: [c[2], c[3]] }; break; }
                }
            }
            if (!melhor) return null;                                // o programa não cabe nesta estratégia
            const { pl } = melhor;
            let pos = melhor.pos;
            const sentidos = e.ordem.startsWith('fundos') ? [pl.fu, pl.es.map(v => v * lado)] : [pl.es.map(v => v * lado), pl.fu];
            for (let volta2 = 0; volta2 < 2; volta2++) for (const [ux, uy] of sentidos)
                for (let k = 0; k < 12 && exato(pl, pos[0] + ux * 0.05, pos[1] + uy * 0.05, w, h, eb); k++) pos = [pos[0] + ux * 0.05, pos[1] + uy * 0.05];
            const c = pl.volta(pos), blk = { tipo: d.id, x: c[0], y: c[1], w, h, e: eb, ang: pl.ang, uh: d.uh };
            const corpoL = corpo(blk);
            colocados.push({ ...blk, corpo: corpoL, bxs: new Map() });
            out.push(blk);
            // grades: em volta, o afastamento (em todos os planos); no plano do mesmo giro, o vão das frentes e das laterais
            const a = pb.afastBlocos - 0.05;
            for (const q of planos) {
                const cq = G.girarPt([blk.x, blk.y], -q.ang * RAD);
                if (mesmoGiro(q.ang, blk.ang)) {
                    const b = [cq[0] - w / 2, cq[1] - h / 2, cq[0] + w / 2, cq[1] + h / 2];
                    const zy = vaoFrentes(eb, eMin) - 0.05, zx = vaoLaterais(eb, eMin, q) - 0.05;
                    M.pintar(q.gE, G.caixa([b[0] - a, b[1] - a, b[2] + a, b[3] + a]));
                    if (zy > a) M.pintar(q.gE, G.caixa([b[0] + 0.5, b[1] - zy, b[2] - 0.5, b[3] + zy]));
                    if (zx > a) M.pintar(q.gE, G.caixa([b[0] - zx, b[1] + 0.5, b[2] + zx, b[3] - 0.5]));
                } else M.pintar(q.gE, q.gira(retangulo(blk.x, blk.y, w + 2 * a, h + 2 * a, blk.ang)));
            }
        }
        return out;
    }

    /* giros candidatos: 0°, 90°, os de TODOS os lados com 15 m ou mais (e +90°) e uma varredura a cada 15° */
    function girosCandidatos(cen) {
        const angs = [];
        const add = a => { a = normAng(a); if (!angs.some(b => difAng(a, b) < 2)) angs.push(a); };
        add(0); add(90);
        ladosAng(cen).filter(l => l.c >= 15).forEach(l => { add(l.a); add(l.a + 90); });
        const dosLados = angs.slice();
        for (let a = 0; a < 180; a += 15) add(a);
        return { todos: angs, dosLados };
    }
    /* estratégias: giro único (cada candidato) e giro LIVRE por bloco (entre os giros dos lados) × ordens × fileiras ×
       ordem dos tipos */
    function estrategias(cen, prog, giros = null) {
        const G2 = giros || girosCandidatos(cen);
        const misto = Object.values(prog).filter(n => n > 0).length > 1, out = [];
        const variantes = (base) => {
            for (const ordem of ['fundos-esq', 'fundos-dir', 'esq', 'dir']) for (const fileiras of [0, 1])
                for (const menoresPrimeiro of misto ? [false, true] : [false]) out.push({ ...base, ordem, fileiras, menoresPrimeiro });
        };
        G2.todos.forEach(ang => variantes({ ang, angs: [ang] }));
        if (G2.dosLados.length > 1) variantes({ ang: null, angs: G2.dosLados.slice(0, 6), livre: true });
        return out;
    }
    function defsDoPrograma(prog, tipos, menoresPrimeiro) {
        const ord = tipos.slice().sort((a, b) => (menoresPrimeiro ? a.uh - b.uh : b.uh - a.uh));
        return ord.flatMap(t => Array.from({ length: prog[t.id] || 0 }, () => t));
    }
    /* RESERVA da faixa de acúmulo e do acesso, antes dos blocos: a faixa (do tamanho pela área livre) no início, no meio e
       no fim das posições possíveis na frente, mais uma via de acesso a partir do portão (12 m para dentro). Os blocos não
       entram nela: sem isso, um bloco junto à frente tomava o lugar da faixa e o arranjo só caía no motor de vagas */
    /* posições da faixa de acúmulo para ~nEst vagas: as do 1º número de pistas que couber ([] se nenhuma) */
    function posicoesRef(cen, p, nEst) {
        for (const pistas of (p.pistasLista && p.pistasLista.length ? p.pistasLista : [1])) {
            const F = M.faixaPara(nEst, pistas, p, cen.frente.x1).F;
            const pos = F ? M.posicoesFaixa(cen, F, p) : [];
            if (pos.length) return pos;
        }
        return [];
    }
    function reservasFaixa(cen, p) {
        if (!p || !p.faixa || !cen.estacionavel) return [null];
        const pos = posicoesRef(cen, p, Math.max(10, Math.round(Math.abs(G.areaDe(cen.estacionavel)) * 0.6 / 27)));
        if (!pos.length) return [null];
        const w = (p.viaCirc || 5) / 2 + 0.5;
        return [...new Set([0, Math.floor(pos.length / 2), pos.length - 1])].map(i => pos[i].fx)
            .map(fx => ({ fx, polys: [...fx.res, G.caixa([fx.portao[0] - w, 0, fx.portao[0] + w, fx.portao[1] + 12])] }));
    }
    /* cache das grades base e listas de lugares por (terreno + recuos): reaproveitado entre fase 1, fase 2 e programas no Worker */
    let cacheAreas = { chave: '', A: null };
    function areasComCache(cen, pb) {
        const k = JSON.stringify([cen.lote, pb.recuoFrente, pb.recuoLateral, pb.afastDivisa]);
        if (cacheAreas.chave !== k) cacheAreas = { chave: k, A: areas(cen, pb) };
        return cacheAreas.A;
    }
    /* reservas: 'meio' (só a faixa no meio das posições; varredura grossa), 'todas' (início, meio e fim) */
    function arranjos(cen, pb, prog, tipos, p = null, giros = null, vistos = new Set(), reservas = 'todas') {
        const A = areasComCache(cen, pb), out = [];
        let lista = reservasFaixa(cen, p);
        if (reservas === 'meio' && lista.length > 1) lista = [lista[Math.min(1, lista.length - 1)]];
        for (const rs of lista) {
            const cenR = rs ? { ...cen, obst: [...(cen.obst || []), ...rs.polys] } : cen;
            for (const e of estrategias(cen, prog, giros)) {
                const bl = implantar(cenR, A, defsDoPrograma(prog, tipos, e.menoresPrimeiro), pb, e);
                if (!bl) continue;
                const k = bl.map(b => [b.tipo, Math.round(b.x * 2), Math.round(b.y * 2), Math.round(b.ang)].join(':')).sort().join('|');
                if (vistos.has(k)) continue;
                vistos.add(k);
                out.push({ blocos: bl, e, fx: rs ? rs.fx : null });
            }
        }
        return out;
    }
    const obstaculosMundo = (cen, blocos) => blocos.map(b => comEntorno(b).map(cen.paraMundo));

    /* =========================================================
       LAZER E APOIO (UP!: a área de lazer exigida e os blocos de lazer / apoio da planta) no arranjo, DEPOIS das vagas:
       cada item é um retângulo no plano local (alinhado à frente), dentro da área de vagas (cen.estacionavel), fora dos blocos
       com o entorno, da faixa de acúmulo e dos obstáculos. CUSTO = o que ele tira do resultado das vagas: vagas cobertas
       (em vagas) + vias cobertas (peso 2: cortar a via isola vagas). Custo 0 = cabe na sobra, as vagas não mudam; senão o
       motor de vagas é refeito com os itens como obstáculos (blocos-app.js, avaliarArranjo).
       itens: [{ tipo: 'lazer' | 'apoio', nome, area (lazer) ou w × h (apoio, com o entorno) }]. Desempate: o lazer perto dos
       blocos, o apoio perto da frente. Devolve { itens: [{ ...item, r: [x0, y0, x1, y1], custo }], custo, coube }
       ========================================================= */
    const PROPORCOES_LAZER = [1, 1.5, 2, 3], LADO_MIN_LAZER = 3;
    function prepararGradesExtras(cen, lay, bloqueios) {
        if (!cen.estacionavel) return null;
        const lim = G.limites(cen.lote), grade = () => M.criarGrade(lim, 0.5, 4e5);
        const gB = grade(), gV = grade(), gW = grade();
        M.pintar(gB, cen.estacionavel, true);
        bloqueios.forEach(P => M.pintar(gB, P));
        if (lay) {
            lay.vagas.forEach(v => { if (v.tipo !== 'faixa') M.pintar(gV, G.girar(v.P, -lay.ang)); });
            lay.vias.forEach(v => M.pintar(gW, G.girar(v.P, -lay.ang)));
        }
        const cb = bloqueios.length ? G.centro(bloqueios.flat()) : [(lim[0] + lim[2]) / 2, (lim[1] + lim[3]) / 2];
        return { lim, gB, gV, gW, cb };
    }
    function posicionarExtras(cen, lay, bloqueios, itens, p, base = null) {
        if (!cen.estacionavel) return { itens: [], custo: 0, coube: !itens.length };
        const B = base || prepararGradesExtras(cen, lay, bloqueios);
        const { lim, gV, gW, cb } = B;
        const gB = base ? { ...B.gB, cel: B.gB.cel.slice(), soma: null } : B.gB;
        const r = gB.r, porVaga = (p.vagaL * p.vagaC) / (r * r), passo = Math.max(0.5, r);
        const formas = it => it.tipo === 'lazer'
            ? PROPORCOES_LAZER.flatMap(k => { const a = Math.sqrt(it.area / k), b = it.area / a; return b < LADO_MIN_LAZER ? [] : k === 1 ? [[a, b]] : [[a, b], [b, a]]; })
            : Math.abs(it.w - it.h) < 1e-6 ? [[it.w, it.h]] : [[it.w, it.h], [it.h, it.w]];
        const out = [];
        let total = 0, coube = true;
        for (const it of itens) {
            let melhor = null;
            for (const [w, h] of formas(it)) for (let x = lim[0]; x + w <= lim[2] + 1e-9; x += passo) for (let y = lim[1]; y + h <= lim[3] + 1e-9; y += passo) {
                const q = [x, y, x + w, y + h];
                if (M.ocupadas(gB, q)) continue;
                const custo = (M.ocupadas(gV, q) + 2 * M.ocupadas(gW, q)) / porVaga;
                const des = it.tipo === 'lazer' ? Math.hypot(x + w / 2 - cb[0], y + h / 2 - cb[1]) : y;
                if (!melhor || custo < melhor.custo - 1e-9 || (Math.abs(custo - melhor.custo) <= 1e-9 && des < melhor.des)) melhor = { r: q, custo, des };
            }
            if (!melhor) { coube = false; continue; }
            M.pintar(gB, G.caixa([melhor.r[0] - 0.5, melhor.r[1] - 0.5, melhor.r[2] + 0.5, melhor.r[3] + 0.5]));    // 0,50 m entre os itens
            out.push({ ...it, r: melhor.r.map(v => Math.round(v * 100) / 100), custo: Math.round(melhor.custo * 10) / 10 });
            total += melhor.custo;
        }
        return { itens: out, custo: Math.round(total * 10) / 10, coube };
    }
    /* itens de cada cenário: o apoio e os blocos de lazer da planta e as motos e bicicletas (sempre) e o lazer aberto em k partes
       iguais (k = 1..partesMax) */
    function cenariosExtras(ex) {
        const fixos = [...(ex.fixos || []).flatMap(f => Array.from({ length: f.qtd || 1 }, (_, i) => ({ tipo: 'apoio', cat: f.cat, nome: f.nome + (f.qtd > 1 ? ' ' + (i + 1) : ''), w: f.w, h: f.h, L: f.L, P: f.P }))),
            ...(ex.motos || []).map(m => ({ tipo: 'motos', nome: m.nome, n: m.n, w: m.w, h: m.h }))];
        if (!(ex.lazer > 0)) return [{ k: 0, itens: fixos }];
        return Array.from({ length: Math.max(1, Math.min(3, ex.partesMax || 3)) }, (_, i) => ({ k: i + 1,
            itens: [...fixos, ...Array.from({ length: i + 1 }, (_, j) => ({ tipo: 'lazer', nome: 'LAZER' + (i ? ' ' + (j + 1) : ''), area: ex.lazer / (i + 1) }))] }));
    }

    /* =========================================================
       ESTIMATIVA de vagas de um arranjo: a programação dinâmica das faixas do motor.js (anel e pente, vaga a 90° ou o
       1º ângulo) em 0°, 90° e nos 2 lados mais compridos; a faixa de acúmulo no meio das posições que couberem.
       Fica um pouco acima do resultado do motor (não confere a ligação com o acesso): serve para ORDENAR os arranjos.
       ========================================================= */
    /* cache da grade base do terreno por (estacionavel, th) para estimar(): evita repintar o lote inteiro em ~1.600 chamadas/programa */
    let cacheBaseEst = { ref: null, chave: '', mapa: new Map() };
    function baseEstimativa(cen, th) {
        if (cacheBaseEst.ref !== cen.estacionavel) {
            const k = JSON.stringify(cen.estacionavel);
            if (cacheBaseEst.chave !== k) cacheBaseEst = { ref: cen.estacionavel, chave: k, mapa: new Map() };
            else cacheBaseEst.ref = cen.estacionavel;
        }
        let b = cacheBaseEst.mapa.get(th);
        if (!b) { b = M.basePlanoTheta(cen, th); cacheBaseEst.mapa.set(th, b); }
        return b;
    }
    function estimar(mundo, iFrente, p, obst, pares = [], angBlocos = null, fxDado = null, cenBase = null) {
        // com pares frente a frente (regra frente-frente), só vale a orientação dos blocos com a via no meio de cada par:
        // a programação dinâmica recebe as vias obrigatórias (bônus de 1000 cada) e o bônus é tirado do valor
        const bonus = 1000 * pares.length, pv = pares.length ? { ...p, viasObrigatorias: pares.map(x => ({ pts: x.pts })) } : p;
        const cen = cenBase ? { ...cenBase, obst } : M.cenario(mundo, iFrente, pv, obst);
        if (!cen.estacionavel) return { est: 0, faixa: false };
        const fx = fxDado || faixaMeio(cen, pv, obst);
        if (p.faixa && !fx) return { est: 0, faixa: false };
        const ths = pares.length ? [angBlocos] : [0, 90];
        if (!pares.length) ladosAng(cen).slice(0, 2).forEach(l => { const a = normAng(Math.round(l.a)); if (!ths.some(b => difAng(a, b) < 2)) ths.push(a); });
        const tipos = p.angulos.includes(90) ? [90] : [p.angulos[0]];
        const modos = pv.viaUmAcesso > 0 && pv.viaUmAcesso < M.larguraVia(tipos[0], pv) ? ['anel', 'pente'] : ['anel'];
        let est = 0;
        for (const th of ths) {
            const PT = M.planoTheta(cen, th, pv, baseEstimativa(cen, th)), res = fx ? fx.res.map(q => G.girar(q, PT.ang)) : [];
            for (const modo of modos) {
                const pd = M.programacaoFaixas(PT, modo, tipos, pv, res);
                if (pd && pd.valor >= bonus - 1) est = Math.max(est, pd.valor - bonus);
            }
        }
        return { est: Math.round(est), faixa: true };
    }

    /* faixa de acúmulo no meio das posições que couberem (tamanho pela área livre); null sem faixa ou se não couber */
    function faixaMeio(cen, p, obst) {
        if (!p.faixa) return null;
        const livre = Math.abs(G.areaDe(cen.estacionavel)) - obst.reduce((s, o) => s + Math.abs(G.areaDe(o)), 0);
        const pos = posicoesRef(cen, p, Math.max(10, Math.round(livre / 27)));
        return pos.length ? pos[Math.floor(pos.length / 2)].fx : null;
    }

    /* tarefa de um Worker: todos os arranjos de um programa, estimados; devolve os melhores (faixa coube) */
    function executarTarefa(t) {
        if (t.tipo !== 'programa') throw new Error('tarefa desconhecida: ' + t.tipo);
        const cen0 = M.cenario(t.mundo, t.iFrente, t.p, t.obstFixos || []), RG = regrasEf(t.pb), vistos = new Set();
        const estimarLista = lista => lista.map(a => {
            const pares = RG.ff ? frentesAFrente(a.blocos) : [];
            return { ...a, ...estimar(t.mundo, t.iFrente, t.p, [...(cen0.obst || []), ...a.blocos.map(comEntorno)],
                pares, pares.length ? pares[0].ang : null, a.fx, cen0) };
        });
        // 1) giros candidatos (lados, 0/90, a cada 15°) e giro livre por bloco
        const lista = arranjos(cen0, t.pb, t.prog, t.tipos, t.p, null, vistos, 'meio');
        let est = estimarLista(lista);
        // 2) ajuste fino do giro: ±3° e ±6° em volta dos 3 melhores giros únicos
        const topo = [];
        est.filter(a => a.faixa && !a.e.livre).sort((a, b) => b.est - a.est).forEach(a => {
            if (topo.length < 3 && !topo.some(x => Math.abs(x - a.e.ang) < 1)) topo.push(a.e.ang);
        });
        const finos = [];
        topo.forEach(a => [-6, -3, 3, 6].forEach(d => finos.push(a + d)));
        let nFinos = 0;
        if (finos.length) {
            const l2 = arranjos(cen0, t.pb, t.prog, t.tipos, t.p, { todos: [...topo, ...finos], dosLados: [] }, vistos, 'todas');
            nFinos = l2.length;
            est = est.concat(estimarLista(l2));
        }
        const ok = est.filter(a => a.faixa).sort((a, b) => b.est - a.est);
        return { prog: t.prog, nArranjos: lista.length + nFinos, semFaixa: est.length - ok.length, melhores: ok.slice(0, t.top || 6) };
    }
    return { TIPOS_REFERENCIA, FORMA_MEIO, FOLGA_VIA, normAng, difAng, regrasEf, vaos, conferirBlocos, distPoli, frentesAFrente, passoUH, programasDoNivel, uhsDe, nomePrograma,
             areas, implantar, estrategias, arranjos, corpo, comEntorno, formasDoBloco, obstaculosMundo, estimar, executarTarefa, retangulo,
             prepararGradesExtras, posicionarExtras, cenariosExtras };
}

/* Workers do motor de blocos: o motor.js e este arquivo no código do Worker (motor.js, criarExecutorWorkers); sem Worker, na página */
function criarExecutorBlocos(sinal = null) {
    const fonte = typeof criarMotor === 'function' ? `'use strict';
const criarMotor = ${criarMotor.toString()};
const criarMotorBlocos = ${criarMotorBlocos.toString()};
`
        + `const M0 = criarMotor();
Object.assign(M0.REGRAS.FAIXA_ACUMULO, ${JSON.stringify(MOTOR.REGRAS.FAIXA_ACUMULO)});
const MB = criarMotorBlocos(M0);
const executar = t => MB.executarTarefa(t);
` : null;
    return criarExecutorWorkers(fonte, t => MOTOR_BLOCOS.executarTarefa(t), sinal);
}

const MOTOR_BLOCOS = criarMotorBlocos(typeof MOTOR !== 'undefined' ? MOTOR : require('./motor.js').MOTOR);
if (typeof module !== 'undefined') module.exports = { MOTOR_BLOCOS, criarMotorBlocos, criarExecutorBlocos };
