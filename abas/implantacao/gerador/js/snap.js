/* GERADOR DE VAGAS — AGARRAR (snap): motor genérico, SEM TELA, para arrastar e girar figuras no plano (metros).
   Usado no ajuste manual dos blocos (blocos-ajuste.js); feito para ir ao UP! Urban Planning como está.
   ARESTAS MÓVEIS { a, b, n, tipo, dono }: n = normal unitária para FORA da figura; tipo = 'corpo' | 'gramado' | 'calcada'…;
   dono = índice da figura que se move.
   LINHAS-ALVO { a, b, n, modo, aceita, dono, rotulo, prolonga, prio }:
     modo 'mesmo'  — agarra a aresta com a MESMA normal (encostar por dentro numa divisa ou num recuo; alinhar fachadas);
     modo 'oposto' — normal CONTRÁRIA (de frente para a linha: afastamento mínimo das regras, encostar por fora);
     aceita: tipos de aresta que agarram nela (null = todos); dono: só as arestas dessa figura (regras de um par);
     prolonga: vale na reta inteira (alinhamentos) ou só onde as arestas se sobrepõem (divisas, recuos);
     prio: 0 (mais forte) a 2 (mais fraca).
   PONTOS móveis { p, tipo, dono } e alvos { p, aceita, rotulo }: canto com canto.
   mover() devolve a CORREÇÃO { d: [dx, dy], guias } a somar à posição crua: a melhor linha e, se houver, uma segunda
   noutra direção (o canto fica preso nas duas); um ponto só ganha se ficar mais perto que a linha. */
'use strict';
const SNAP = (() => {
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
    const cruz = (a, b) => a[0] * b[1] - a[1] * b[0];
    const PARALELO = Math.cos(0.3 * Math.PI / 180);         // arestas a menos de 0,3° contam como paralelas
    const aceita = (alvo, mov) => (!alvo.aceita || alvo.aceita.includes(mov.tipo)) && (alvo.dono == null || alvo.dono === mov.dono);

    /* arestas de um polígono com a normal para fora (anti-horário ou horário, tanto faz) */
    function arestas(P, extra = {}) {
        const sg = areaDe(P) >= 0 ? 1 : -1, out = [];
        P.forEach((a, k) => {
            const b = P[(k + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
            if (L > 0.05) out.push({ a, b, n: [sg * (b[1] - a[1]) / L, -sg * (b[0] - a[0]) / L], ...extra });
        });
        return out;
    }
    const areaDe = P => P.reduce((s, q, i) => { const r = P[(i + 1) % P.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0) / 2;
    /* a linha deslocada d ao longo da própria normal (afastamentos) */
    const deslocar = (l, d, extra = {}) => ({ ...l, a: [l.a[0] + l.n[0] * d, l.a[1] + l.n[1] * d], b: [l.b[0] + l.n[0] * d, l.b[1] + l.n[1] * d], ...extra });

    function candidatos(movs, linhas, tol) {
        const out = [];
        for (const L of linhas) {
            const len = Math.hypot(L.b[0] - L.a[0], L.b[1] - L.a[1]);
            if (len < 1e-9) continue;
            const u = [(L.b[0] - L.a[0]) / len, (L.b[1] - L.a[1]) / len];
            for (const A of movs) {
                if (!aceita(L, A)) continue;
                const c = dot(A.n, L.n);
                if (L.modo === 'oposto' ? c > -PARALELO : c < PARALELO) continue;
                const s = dot(L.n, sub(L.a, [(A.a[0] + A.b[0]) / 2, (A.a[1] + A.b[1]) / 2]));
                if (Math.abs(s) >= tol) continue;
                const t0 = dot(u, sub(A.a, L.a)), t1 = dot(u, sub(A.b, L.a)), lo = Math.min(t0, t1), hi = Math.max(t0, t1);
                const vao = Math.max(0, lo - len, -hi);            // distância entre os trechos, ao longo da linha
                if (!L.prolonga && vao > 0.05) continue;
                out.push({ L, A, s, u, len, score: Math.abs(s) + (L.prio || 0) * tol * 0.15 + (vao > 0.05 ? tol * 0.3 : 0) });
            }
        }
        return out.sort((x, y) => x.score - y.score);
    }
    function guiaDe(c, d) {
        const { L, A, u, len } = c, a = [A.a[0] + d[0], A.a[1] + d[1]], b = [A.b[0] + d[0], A.b[1] + d[1]];
        const t0 = dot(u, sub(a, L.a)), t1 = dot(u, sub(b, L.a)), lo = Math.min(0, t0, t1), hi = Math.max(len, t0, t1);
        return { a: [L.a[0] + u[0] * lo, L.a[1] + u[1] * lo], b: [L.a[0] + u[0] * hi, L.a[1] + u[1] * hi], p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], rotulo: L.rotulo };
    }
    function mover(movs, pontosMov, linhas, pontosAlvo, tol) {
        const cs = candidatos(movs, linhas, tol);
        let d = [0, 0], usados = [];
        if (cs.length) {
            const c1 = cs[0], n1 = c1.L.n;
            d = [n1[0] * c1.s, n1[1] * c1.s]; usados = [c1];
            const c2 = cs.find(c => Math.abs(cruz(c.L.n, n1)) > 0.5);   // outra direção (mais de 30°)
            if (c2) {
                const n2 = c2.L.n, det = cruz(n1, n2);
                const dd = [(c1.s * n2[1] - c2.s * n1[1]) / det, (n1[0] * c2.s - n2[0] * c1.s) / det];
                if (Math.hypot(dd[0], dd[1]) < tol * 1.5) { d = dd; usados.push(c2); }
            }
        }
        if (usados.length < 2) {
            let bp = null;
            for (const q of pontosMov) for (const P of pontosAlvo) {
                if (!aceita(P, q)) continue;
                const dist = Math.hypot(P.p[0] - q.p[0], P.p[1] - q.p[1]);
                if (dist < tol && (!bp || dist < bp.dist)) bp = { q, P, dist };
            }
            if (bp && (!usados.length || bp.dist < Math.abs(usados[0].s))) return { d: sub(bp.P.p, bp.q.p), guias: [{ ponto: bp.P.p, p: bp.P.p, rotulo: bp.P.rotulo }] };
        }
        return { d, guias: usados.map(c => guiaDe(c, d)) };
    }

    /* GIRO: o ângulo a (graus) agarra no alvo mais perto (período 90°: tanto faz qual lado fica paralelo) */
    function angulo(a, alvos, tolGraus, periodo = 90) {
        let best = null;
        for (const t of alvos) {
            const d = ((((a - t.ang) % periodo) + periodo * 1.5) % periodo) - periodo / 2;
            if (Math.abs(d) < tolGraus && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, t };
        }
        return best ? { a: a - best.d, alvo: best.t } : { a, alvo: null };
    }
    /* RETA (1D): os valores móveis (ex.: as pontas de uma faixa) agarram no alvo mais perto */
    function reta(valores, alvos, tol) {
        let best = null;
        for (const v of valores) for (const t of alvos) { const d = t.x - v; if (Math.abs(d) < tol && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, x: t.x, rotulo: t.rotulo }; }
        return best;
    }
    return { arestas, deslocar, mover, angulo, reta, areaDe };
})();
if (typeof module !== 'undefined') module.exports = { SNAP };
