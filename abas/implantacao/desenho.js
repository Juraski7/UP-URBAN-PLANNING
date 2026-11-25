/* UP! Urban Planning — aba IMPLANTAÇÃO: desenho do estudo de massa (SVG em escala, frente embaixo)
   Só desenha: devolve o SVG e a conversão entre metros e a tela, usada para arrastar os blocos (implantacao.js).
   Camadas: terreno (área livre), faixa de recuo, área edificável, lazer, vias (com a faixa de acúmulo), vagas e blocos
   (com o passeio em volta). Os blocos e o lazer levam data-bloco / data-lazer; o bloco selecionado ganha a alça de giro. */
'use strict';

const COR_IM = {
    livre: '#F0FDF4', divisa: '#334155', frente: '#EA580C', recuo: '#DC2626', edif: '#16A34A', via: '#CBD5E1',
    vagaLinha: '#64748B', bloco: '#1B2E24', passeio: '#E2E8F0', lazer: '#BBF7D0', lazerLinha: '#15803D', sel: '#F59E0B'
};

/* Forma real do bloco (b.forma: pontos em m a partir do canto do retângulo envolvente w × h) no lugar e no giro do bloco,
   como GEOM.retangulo faz com os cantos */
function formaNoTerreno(b, f = b.forma) {
    const a = b.ang * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    return f.map(([fx, fy]) => { const x = fx - b.w / 2, y = fy - b.h / 2; return [b.x + x * c - y * s, b.y + x * s + y * c]; });
}

/* Caixa (retângulo envolvente, m) do que está selecionado: um bloco (id) ou o lazer ('lazer') */
function caixaSelecionada(est, sel) {
    if (!est || !sel) return null;
    if (sel === 'lazer') return est.lazer ? est.lazer.slice() : null;
    const b = est.blocos.find(x => x.id === sel);
    return b && b.pts ? GEOM.limites(b.pts) : null;
}
/* Distâncias da seleção ao vizinho mais próximo (outro bloco ou o lazer) nas 4 direções, ou à divisa quando não há
   vizinho na frente dela: [{ dir: 'esq' | 'dir' | 'baixo' | 'cima', d (m), a, b (pontos da cota), alvo: 'vizinho' | 'divisa' }] */
function cotasDaSelecao(c, est, sel) {
    const S = caixaSelecionada(est, sel);
    if (!S) return [];
    const outros = [...est.blocos.filter(b => b.id !== sel && !b.fora && b.pts).map(b => GEOM.limites(b.pts)), ...(sel !== 'lazer' && est.lazer ? [est.lazer] : [])];
    const xm = (S[0] + S[2]) / 2, ym = (S[1] + S[3]) / 2;
    // raio do ponto p na direção u até a primeira divisa
    const raio = (p, u) => {
        let t = Infinity;
        c.lote.forEach((q, i) => {
            const r = c.lote[(i + 1) % c.lote.length], ex = r[0] - q[0], ey = r[1] - q[1], den = u[0] * ey - u[1] * ex;
            if (Math.abs(den) < 1e-12) return;
            const wx = q[0] - p[0], wy = q[1] - p[1], tt = (wx * ey - wy * ex) / den, s = (wx * u[1] - wy * u[0]) / den;
            if (tt > 1e-6 && s >= -1e-9 && s <= 1 + 1e-9) t = Math.min(t, tt);
        });
        return t;
    };
    const dirs = [['esq', [-1, 0], [S[0], ym]], ['dir', [1, 0], [S[2], ym]], ['baixo', [0, -1], [xm, S[1]]], ['cima', [0, 1], [xm, S[3]]]];
    return dirs.map(([dir, u, p]) => {
        const h = u[1] === 0;
        let melhor = null;
        outros.forEach(o => {
            if (h ? !(o[1] < S[3] - 1e-6 && o[3] > S[1] + 1e-6) : !(o[0] < S[2] - 1e-6 && o[2] > S[0] + 1e-6)) return;   // não está na frente
            const d = dir === 'esq' ? S[0] - o[2] : dir === 'dir' ? o[0] - S[2] : dir === 'baixo' ? S[1] - o[3] : o[1] - S[3];
            if (d > -0.01 && (!melhor || d < melhor.d)) melhor = { d: Math.max(0, d) };
        });
        if (!melhor) { const t = raio(p, u); if (!isFinite(t)) return null; melhor = { d: t, alvo: 'divisa' }; }
        return { dir, d: melhor.d, a: p, b: [p[0] + u[0] * melhor.d, p[1] + u[1] * melhor.d], alvo: melhor.alvo || 'vizinho' };
    }).filter(Boolean);
}

/* c: cenário (gerador.js) • est: estudo (blocos com pts, vagas, vias, lazer) ou null • o = { sel, p, info } */
function desenharEstudo(c, est, o = {}) {
    const p = o.p, W = 1000, M = 46, LEG = 64;
    const [x0, y0, x1, y1] = GEOM.limites([...c.lote, ...(est ? est.blocos.flatMap(b => b.pts) : []), ...(est && est.faixa ? [[0, -3.5]] : [])]);   // a faixa desenha os rebaixos na calçada
    const esc = Math.min((W - 2 * M) / Math.max(x1 - x0, 1), 640 / Math.max(y1 - y0, 1));
    const H = Math.round((y1 - y0) * esc + 2 * M + LEG);
    const dx = M + (W - 2 * M - (x1 - x0) * esc) / 2;
    const P = ([x, y]) => [dx + (x - x0) * esc, M + (y1 - y) * esc];
    const Pinv = ([sx, sy]) => [(sx - dx) / esc + x0, y1 - (sy - M) / esc];
    const f1 = v => v.toFixed(1), pt = q => P(q).map(f1).join(','), caminho = vs => 'M' + vs.map(pt).join('L') + 'Z';
    const caminhoDaForma = b => (b.formas || [b.forma]).map(f => caminho(formaNoTerreno(b, f))).join(' ');   // par espelhado: as duas metades
    const ret = r => { const a = P([r[0], r[3]]), b = P([r[2], r[1]]); return `x="${f1(a[0])}" y="${f1(a[1])}" width="${f1(b[0] - a[0])}" height="${f1(b[1] - a[1])}"`; };
    const halo = 'paint-order="stroke" stroke="#fff" stroke-width="3" stroke-linejoin="round"';
    const texto = (q, t, extra, ang = 0) => {
        const [sx, sy] = P(q);
        let g = -ang;                                  // na tela o y é para baixo: o giro inverte
        while (g > 90) g -= 180;
        while (g < -90) g += 180;                      // texto sempre de pé
        return `<text x="${f1(sx)}" y="${f1(sy)}" transform="rotate(${g.toFixed(1)} ${f1(sx)} ${f1(sy)})" text-anchor="middle" dominant-baseline="middle" ${extra}>${escHtml(t)}</text>`;
    };
    const out = [];

    // terreno (área livre), faixa de recuo (hachura) e área edificável
    out.push(`<path d="${caminho(c.lote)}" fill="${COR_IM.livre}"/>`);
    if (c.edificavel) out.push(`<path d="${caminho(c.lote)} ${caminho(c.edificavel)}" fill="url(#im-hachura)" fill-rule="evenodd"/>`,
        `<path d="${caminho(c.edificavel)}" fill="none" stroke="${COR_IM.edif}" stroke-width="1.5" stroke-dasharray="8 5"/>`);

    if (est) {
        // lazer
        if (est.lazer) {
            const L = est.lazer, area = (L[2] - L[0]) * (L[3] - L[1]);
            out.push(`<g data-lazer="1"><rect ${ret(L)} fill="${COR_IM.lazer}" stroke="${o.sel === 'lazer' ? COR_IM.sel : COR_IM.lazerLinha}" stroke-width="${o.sel === 'lazer' ? 3 : 1.5}"/>`
                + texto([(L[0] + L[2]) / 2, (L[1] + L[3]) / 2 + 1], 'LAZER', `font-size="12" font-weight="800" fill="${COR_IM.lazerLinha}" ${halo}`)
                + texto([(L[0] + L[2]) / 2, (L[1] + L[3]) / 2 - 2], fmt(area) + ' m²', `font-size="11" font-weight="600" fill="${COR_IM.lazerLinha}" ${halo}`) + '</g>');
        }
        // vias e faixa de acúmulo
        const vias = [est.acesso, ...est.corredores].filter(Boolean);
        out.push(vias.map(r => `<rect ${ret(r)} fill="${COR_IM.via}"/>`).join(''));
        // faixa de acúmulo: o mesmo desenho da aba Empreendimento (acumulo.js, só o que fica no lote), no lugar e no lado do estudo
        if (est.faixa && o.faixa) {
            const { s, m } = est.faixa, [ox, oy] = P([m ? s + o.faixa.L : s, 0]);
            out.push(`<g transform="translate(${f1(ox)} ${f1(oy)}) scale(${(m ? -esc : esc).toFixed(4)} ${esc.toFixed(4)})" style="--sw:${(1 / esc).toFixed(4)}px">${desenhoAcumulo(o.faixa, true)}</g>`,
                texto([s + o.faixa.L / 2, p.faixa.topo + 1.6], `FAIXA DE ACÚMULO ${fmt(o.faixa.L)} m`, `font-size="10.5" font-weight="800" fill="#92400E" ${halo}`));
        }
        // vagas: um só caminho (centenas de retângulos num elemento só: a tela fica leve)
        out.push(`<path fill="#fff" stroke="${COR_IM.vagaLinha}" stroke-width=".7" d="${est.vagas.map(v => {
            const a = P([v[0], v[3]]), b = P([v[2], v[1]]);
            return `M${f1(a[0])} ${f1(a[1])}H${f1(b[0])}V${f1(b[1])}H${f1(a[0])}Z`;
        }).join('')}"/>`);
        // blocos (com o passeio em volta); o selecionado tem contorno e alça de giro
        est.blocos.forEach(b => {
            const sel = b.id === o.sel, larg = Math.min(b.w, b.h) * esc;
            const fs = Math.max(8, Math.min(13, larg / 4.5));
            let g = `<g data-bloco="${escHtml(b.id)}" class="${b.ok ? '' : 'im-erro'}">`
                + `<path d="${caminho(poligonoBloco(b, p.calcada))}" fill="${COR_IM.passeio}" fill-opacity=".8" stroke="#94A3B8" stroke-width=".8" stroke-dasharray="4 3"/>`
                + (b.forma && b.entorno   // tipo de bloco da planta: calçada (cinza) e gramado (verde) até o retângulo envolvente, o bloco por cima
                    ? `<path class="im-corpo" d="${caminho(b.pts)}" fill="#9CA3AF" stroke="${sel ? COR_IM.sel : '#64748B'}" stroke-width="${sel ? 3 : 1}"/>`
                      + `<path d="${caminho(GEOM.retangulo(b.x, b.y, b.w - 2 * b.entorno.calcada, b.h - 2 * b.entorno.calcada, b.ang))}" fill="#86EFAC" stroke="#15803D" stroke-width=".8" pointer-events="none"/>`
                      + `<path d="${caminhoDaForma(b)}" fill="${COR_IM.bloco}" stroke="#0F172A" stroke-width="1" pointer-events="none"/>`
                  : b.forma   // forma real do bloco (passo Bloco da planta): o retângulo envolvente fica só tracejado
                    ? `<path class="im-corpo" d="${caminho(b.pts)}" fill="${COR_IM.bloco}" fill-opacity=".12" stroke="${sel ? COR_IM.sel : '#0F172A'}" stroke-width="${sel ? 3 : 1}" stroke-dasharray="5 3"/>`
                      + `<path d="${caminhoDaForma(b)}" fill="${COR_IM.bloco}" stroke="#0F172A" stroke-width="1" pointer-events="none"/>`
                    : `<path class="im-corpo" d="${caminho(b.pts)}" fill="${COR_IM.bloco}" stroke="${sel ? COR_IM.sel : '#0F172A'}" stroke-width="${sel ? 3 : 1}"/>`)
                + texto([b.x, b.y], b.rotulo, `font-size="${f1(fs)}" font-weight="800" fill="#fff" dy="-.5em"`, b.ang)
                + texto([b.x, b.y], b.legenda, `font-size="${f1(fs * 0.8)}" font-weight="500" fill="#D1FAE5" dy=".8em"`, b.ang);
            if (sel) {
                const a = b.ang * Math.PI / 180, ux = -Math.sin(a), uy = Math.cos(a);          // eixo y do bloco
                const topo = [b.x + ux * b.h / 2, b.y + uy * b.h / 2], alca = [topo[0] + ux * 26 / esc, topo[1] + uy * 26 / esc];
                const [tx, ty] = P(topo), [hx, hy] = P(alca);
                g += `<line x1="${f1(tx)}" y1="${f1(ty)}" x2="${f1(hx)}" y2="${f1(hy)}" stroke="${COR_IM.sel}" stroke-width="2"/>`
                    + `<circle data-girar="${escHtml(b.id)}" cx="${f1(hx)}" cy="${f1(hy)}" r="8" fill="#fff" stroke="${COR_IM.sel}" stroke-width="3"><title>Arraste para girar o bloco</title></circle>`;
            }
            out.push(g + '</g>');
        });
    }

    // seleção: cotas até o vizinho ou a divisa (clique para digitar a distância); no lazer, as alças dos cantos e as medidas
    if (est && o.sel) {
        cotasDaSelecao(c, est, o.sel).forEach(k => {
            if (k.d < 0.05) return;
            const [ax, ay] = P(k.a), [bx, by] = P(k.b), cor = k.alvo === 'divisa' ? '#7C3AED' : '#DC2626', mx = (ax + bx) / 2, my = (ay + by) / 2;
            out.push(`<g data-cota="${k.dir}" data-d="${k.d.toFixed(2)}" class="im-cota"><line x1="${f1(ax)}" y1="${f1(ay)}" x2="${f1(bx)}" y2="${f1(by)}" stroke="${cor}" stroke-width="1.2" stroke-dasharray="4 2"/>`
                + `<circle cx="${f1(ax)}" cy="${f1(ay)}" r="2.2" fill="${cor}"/><circle cx="${f1(bx)}" cy="${f1(by)}" r="2.2" fill="${cor}"/>`
                + `<text x="${f1(mx)}" y="${f1(my)}" text-anchor="middle" dominant-baseline="middle" font-size="11" font-weight="800" fill="${cor}" ${halo}>${fmt(k.d)}</text>`
                + `<title>Distância ${k.alvo === 'divisa' ? 'até a divisa' : 'até o vizinho'}: clique para digitar</title></g>`);
        });
        if (o.sel === 'lazer' && est.lazer) {
            const L = est.lazer, cantos = [[L[0], L[1]], [L[2], L[1]], [L[2], L[3]], [L[0], L[3]]];
            // largura e profundidade dentro do lazer, embaixo da área (clique para digitar)
            const [cx, cy] = P([(L[0] + L[2]) / 2, (L[1] + L[3]) / 2]);
            [['L', `LARG. ${fmt(L[2] - L[0])} m`, 2 * esc + 16], ['P', `PROF. ${fmt(L[3] - L[1])} m`, 2 * esc + 30]].forEach(([k, t, dy]) => out.push(
                `<g data-lazer-dim="${k}" class="im-cota"><text x="${f1(cx)}" y="${f1(cy + dy)}" text-anchor="middle" dominant-baseline="middle" font-size="11" font-weight="800" fill="${COR_IM.sel}" ${halo}>${t}</text>`
                + `<title>${k === 'L' ? 'Largura' : 'Profundidade'} do lazer: clique para digitar</title></g>`));
            cantos.forEach(([x, y], i) => { const [sx, sy] = P([x, y]); out.push(`<rect data-lazer-canto="${i}" x="${f1(sx - 5)}" y="${f1(sy - 5)}" width="10" height="10" fill="#fff" stroke="${COR_IM.sel}" stroke-width="2.5"><title>Arraste para mudar o tamanho do lazer</title></rect>`); });
        }
    }

    // divisas e frente por cima de tudo
    c.lados.forEach(l => {
        const [ax, ay] = P(l.a), [bx, by] = P(l.b);
        out.push(`<line x1="${f1(ax)}" y1="${f1(ay)}" x2="${f1(bx)}" y2="${f1(by)}" stroke="${l.frente ? COR_IM.frente : COR_IM.divisa}" stroke-width="${l.frente ? 5 : 2}" stroke-linecap="round"/>`);
        if (Math.hypot(bx - ax, by - ay) > 60) {
            const ang = Math.atan2(l.b[1] - l.a[1], l.b[0] - l.a[0]) * 180 / Math.PI;
            const mx = (l.a[0] + l.b[0]) / 2, my = (l.a[1] + l.b[1]) / 2, n = 14 / esc;
            const nx = (l.b[1] - l.a[1]) / l.comp, ny = -(l.b[0] - l.a[0]) / l.comp;           // para fora do terreno (frente embaixo)
            const dentroDoLote = GEOM.dentro([mx + nx * n, my + ny * n], c.lote);
            out.push(texto([mx + (dentroDoLote ? -nx : nx) * n, my + (dentroDoLote ? -ny : ny) * n], (l.frente ? 'FRENTE ' : '') + fmt(l.comp) + ' m',
                `font-size="11" font-weight="700" fill="${l.frente ? COR_IM.frente : COR_IM.divisa}" ${halo}`, ang));
        }
    });

    // norte (o desenho está girado: frente embaixo) e escala gráfica
    const [nx0, ny0] = [W - 40, 40], sN = Math.sin(c.rot), cN = Math.cos(c.rot);
    out.push(`<g><circle cx="${nx0}" cy="${ny0}" r="18" fill="#fff" stroke="#CBD5E1"/><g transform="translate(${nx0} ${ny0}) rotate(${(-c.rot * 180 / Math.PI).toFixed(1)})"><path d="M0,-14 L6,7 L0,3 L-6,7 Z" fill="#0F172A"/></g>`
        + `<text x="${f1(nx0 - sN * 27)}" y="${f1(ny0 - cN * 27)}" text-anchor="middle" dominant-baseline="middle" font-size="11" font-weight="800" fill="#0F172A">N</text></g>`);
    const alvo = (W - 2 * M) / esc / 5, mag = Math.pow(10, Math.floor(Math.log10(alvo)));
    const passo = [1, 2, 5, 10].map(m => m * mag).find(v => v >= alvo) || alvo, larg = passo * esc, ye = H - LEG + 14;
    out.push(`<g transform="translate(${M} ${ye})"><rect width="${f1(larg / 2)}" height="5" fill="#0F172A"/><rect x="${f1(larg / 2)}" width="${f1(larg / 2)}" height="5" fill="#fff" stroke="#0F172A"/>`
        + `<text y="17" font-size="10" fill="#334155">0</text><text x="${f1(larg)}" y="17" font-size="10" fill="#334155" text-anchor="middle">${fmt(passo, 0)} m</text></g>`);

    // legenda
    const yl = H - LEG + 44, item = (x, simb, t) => `<g transform="translate(${x} ${yl})">${simb}<text x="24" y="6" font-size="10.5" fill="#1E293B" dominant-baseline="middle">${t}</text></g>`;
    const quad = (fill, stroke = 'none', extra = '') => `<rect width="18" height="12" fill="${fill}" stroke="${stroke}" ${extra}/>`;
    out.push(item(M, quad(COR_IM.bloco), 'BLOCO') + item(M + 80, quad(COR_IM.passeio, '#94A3B8', 'stroke-dasharray="3 2"'), 'PASSEIO')
        + item(M + 170, quad(COR_IM.via), 'VIA') + item(M + 230, quad('#CFD5DB', '#3F4851'), 'FAIXA DE ACÚMULO')
        + item(M + 380, quad('#fff', COR_IM.vagaLinha), `VAGA ${fmt(p.vagaL)} x ${fmt(p.vagaC)} m`) + item(M + 530, quad(COR_IM.lazer, COR_IM.lazerLinha), 'LAZER')
        + item(M + 600, quad('url(#im-hachura)', COR_IM.recuo), 'FAIXA DE RECUO') + item(M + 735, quad(COR_IM.livre, '#94A3B8'), 'ÁREA LIVRE'));

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Inter, Arial, sans-serif">
<defs><pattern id="im-hachura" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#FEF2F2"/><line x1="0" y1="0" x2="0" y2="8" stroke="${COR_IM.recuo}" stroke-width="1" stroke-opacity=".45"/></pattern></defs>
<rect width="100%" height="100%" fill="#fff"/>
${out.join('\n')}
</svg>`;
    return { svg, P, Pinv, esc };
}
