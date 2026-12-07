/* UP! Urban Planning — aba IMÓVEL: desenho por descrição perimétrica e exportação KML
   • Rumos/azimutes + distâncias a partir de um ponto (UTM digitado ou clicado no mapa)
   • Pares de coordenadas UTM (E N)
   • Resultado: TERRENO (entra na tabela TERRENOS, terrenos.js) ou LINHA (medição de distância)
   • Exportar KML: medições, terrenos (o lote em análise destacado) e lados classificados
   UTM: SIRGAS 2000 (elipsoide GRS80), fórmulas de Krüger (precisão sub-milimétrica no fuso).
   Caminhamento: azimutes/rumos referidos ao norte da quadrícula (UTM); distâncias digitadas = medidas no TERRENO,
   convertidas para o plano UTM pelo fator de escala local (assim o lado desenhado mede no mapa o valor digitado). */
'use strict';

/* =========================================================
   UTM (SIRGAS 2000 / GRS80) — Krüger, séries em n até n³
   ========================================================= */
const UTM = (() => {
    const a = 6378137, f = 1 / 298.257222101, n = f / (2 - f), k0 = 0.9996, E0 = 500000, N0sul = 10000000;
    const A = a / (1 + n) * (1 + n * n / 4 + n ** 4 / 64);
    const al = [n / 2 - 2 * n * n / 3 + 5 * n ** 3 / 16, 13 * n * n / 48 - 3 * n ** 3 / 5, 61 * n ** 3 / 240];
    const be = [n / 2 - 2 * n * n / 3 + 37 * n ** 3 / 96, n * n / 48 + n ** 3 / 15, 17 * n ** 3 / 480];
    const de = [2 * n - 2 * n * n / 3 - 2 * n ** 3, 7 * n * n / 3 - 8 * n ** 3 / 5, 56 * n ** 3 / 15];
    const c = 2 * Math.sqrt(n) / (1 + n);
    const lon0 = fuso => (fuso * 6 - 183) * RAD;
    return {
        fusoDe: lng => Math.floor((lng + 180) / 6) + 1,
        /* lat/lng (graus) -> { e, n } no fuso indicado (hemisfério sul) */
        para(lat, lng, fuso) {
            const phi = lat * RAD, lam = lng * RAD - lon0(fuso);
            const t = Math.sinh(Math.atanh(Math.sin(phi)) - c * Math.atanh(c * Math.sin(phi)));
            const xi = Math.atan(t / Math.cos(lam)), eta = Math.atanh(Math.sin(lam) / Math.sqrt(1 + t * t));
            let x = eta, y = xi;
            for (let j = 1; j <= 3; j++) { x += al[j - 1] * Math.cos(2 * j * xi) * Math.sinh(2 * j * eta); y += al[j - 1] * Math.sin(2 * j * xi) * Math.cosh(2 * j * eta); }
            return { e: E0 + k0 * A * x, n: N0sul + k0 * A * y };
        },
        /* { e, n } (hemisfério sul) -> L.latLng */
        de(e, nn, fuso) {
            const xi = (nn - N0sul) / (k0 * A), eta = (e - E0) / (k0 * A);
            let xi1 = xi, eta1 = eta;
            for (let j = 1; j <= 3; j++) { xi1 -= be[j - 1] * Math.sin(2 * j * xi) * Math.cosh(2 * j * eta); eta1 -= be[j - 1] * Math.cos(2 * j * xi) * Math.sinh(2 * j * eta); }
            const chi = Math.asin(Math.sin(xi1) / Math.cosh(eta1));
            let phi = chi;
            for (let j = 1; j <= 3; j++) phi += de[j - 1] * Math.sin(2 * j * chi);
            return L.latLng(phi / RAD, (lon0(fuso) + Math.atan(Math.sinh(eta1) / Math.cos(xi1))) / RAD);
        }
    };
})();

/* =========================================================
   LEITURA DO TEXTO
   ========================================================= */
/* Uma linha do memorial -> { az (graus), dist (m) } ou null.
   Aceita: "N 45°30'15\" E 25,30" • "45°30'15\" NE 25,30" • "S45-30-15W 25.3" • "123°45'10\" 25,30" • "123,7528 25,30"
   Quadrantes: NE, SE, SW/SO, NW/NO (L = leste, O = oeste). Sem quadrante = azimute. */
function lerSegmento(linha) {
    let t = semAcento(linha).toUpperCase().replace(/[’′´`]/g, "'").replace(/[”″]|''/g, '"').replace(/[º˚]/g, '°');
    t = t.replace(/\b(AZIMUTE|AZ|RUMO|DISTANCIA|DIST|COM|DE|E\s+DISTANCIA)\b\.?/g, ' ').replace(/[;:\t]/g, ' ').trim();
    const md = t.match(/(\d+(?:[.,]\d+)?)\s*M?\s*$/);                          // distância = último número
    if (!md || t.startsWith('-')) return null;                                 // ângulo negativo não existe
    const dist = numeroBR(md[1]);
    let resto = t.slice(0, md.index).trim();
    let q1 = '', q2 = '';
    const pre = resto.match(/^([NS])(?=[\s\d])\s*/); if (pre) { q1 = pre[1]; resto = resto.slice(pre[0].length); }   // 'N 45..' ou 'N45..'
    const suf = resto.match(/(?:^|(?<=[\d\s"'°.,-]))(NE|NW|NO|SE|SW|SO|E|W|L|O)\s*$/);                                    // '..15" E' ou '..15W'
    if (suf) { resto = resto.slice(0, suf.index); const s = suf[1]; if (s.length === 2) { q1 = s[0]; q2 = s[1]; } else q2 = s; }
    const nums = (resto.match(/\d+(?:[.,]\d+)?/g) || []).map(numeroBR);
    if (!nums.length || !(dist > 0)) return null;
    const ang = nums[0] + (nums[1] || 0) / 60 + (nums[2] || 0) / 3600;
    let az = ang;
    if (q1 || q2) {                                                             // rumo -> azimute
        if (!q1 || !q2 || ang > 90) return null;
        const leste = q2 === 'E' || q2 === 'L';
        az = q1 === 'N' ? (leste ? ang : 360 - ang) : (leste ? 180 - ang : 180 + ang);
    } else if (ang >= 360) return null;
    return { az, dist };
}

/* Fator de escala (plano UTM / terreno) perto do ponto: compara 100 m no plano com a distância medida no mapa */
function fatorEscala(u, fuso) {
    const a = UTM.de(u.e, u.n, fuso), b = UTM.de(u.e + 70.71, u.n + 70.71, fuso);
    return 100 / distancia(a, b);
}

/* "E N", "E;N", tab ou "736123.45,7734567.89" -> pedaços */
function partesCoordenada(linha) {
    const t = linha.trim(), p = t.split(/[\s;]+/).filter(Boolean);
    return p.length === 1 && t.split(',').length === 2 ? t.split(',') : p;
}
/* "E N" por linha -> { e, n } */
function lerCoordenadas(linha) {
    const nums = partesCoordenada(linha).map(numeroBR).filter(Number.isFinite);
    return nums.length >= 2 ? { e: nums[0], n: nums[1] } : null;
}

/* =========================================================
   JANELA "DESENHAR POR DESCRIÇÃO"
   ========================================================= */
let dlgDesenho = null;
function criarDialogo() {
    dlgDesenho = document.createElement('dialog');
    dlgDesenho.id = 'dlg-desenho';
    dlgDesenho.className = 'dlg-desenho no-print';
    dlgDesenho.innerHTML = `
      <form method="dialog" class="space-y-3">
        <div class="flex items-center justify-between">
          <h3 class="font-extrabold text-[#1B2E24] text-sm"><i class="fa-solid fa-compass-drafting text-[#2E7D32]"></i> DESENHAR POR DESCRIÇÃO</h3>
          <button value="fechar" class="text-slate-500 hover:text-slate-800" title="Fechar"><i class="fa-solid fa-xmark"></i></button>
        </div>
        <div class="flex gap-2">
          <button type="button" class="cu-chip ativo" data-dd-modo="rumos">RUMOS / AZIMUTES</button>
          <button type="button" class="cu-chip" data-dd-modo="utm">COORDENADAS UTM</button>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <label><span class="cu-rotulo">RESULTADO</span>
            <select id="dd-tipo" class="cu-input"><option value="terreno">TERRENO (polígono)</option><option value="dist">LINHA (distância)</option></select></label>
          <label><span class="cu-rotulo">FUSO UTM (SIRGAS 2000, SUL)</span>
            <select id="dd-fuso" class="cu-input">${[19, 20, 21, 22, 23, 24, 25].map(f => `<option value="${f}">${f} S</option>`).join('')}</select></label>
        </div>
        <div data-dd-painel="rumos" class="space-y-3">
          <div class="grid grid-cols-12 gap-2 items-end">
            <label class="col-span-5"><span class="cu-rotulo">PONTO INICIAL - E (m)</span><input id="dd-e0" class="cu-input" inputmode="decimal" placeholder="ex.: 748523,10"></label>
            <label class="col-span-5"><span class="cu-rotulo">PONTO INICIAL - N (m)</span><input id="dd-n0" class="cu-input" inputmode="decimal" placeholder="ex.: 7733451,20"></label>
            <button type="button" id="dd-pegar" class="cu-btn col-span-2" title="Clicar no mapa para definir o ponto inicial"><i class="fa-solid fa-location-crosshairs"></i> mapa</button>
          </div>
          <div><span class="cu-rotulo">SEGMENTOS (ângulo: 225°10'20" ou 225-10-20 • distância no terreno • Enter passa para o próximo campo • dá para colar um memorial ou colunas do Excel)</span>
            <div class="dd-tabela-caixa"><table class="dd-tabela">
              <colgroup><col style="width: 64px"><col><col style="width: 150px"></colgroup>
              <thead><tr><th>PONTO</th><th>RUMO / AZIMUTE</th><th>DISTÂNCIA (m)</th></tr></thead>
              <tbody id="dd-segmentos"></tbody>
            </table></div></div>
        </div>
        <div data-dd-painel="utm" class="space-y-3 hidden">
          <div><span class="cu-rotulo">COORDENADAS UTM (um vértice por linha • Enter passa para o próximo campo • dá para colar colunas do Excel ou linhas "E N")</span>
            <div class="dd-tabela-caixa"><table class="dd-tabela">
              <colgroup><col style="width: 64px"><col><col></colgroup>
              <thead><tr><th>PONTO</th><th>COORDENADA UTM - E (m)</th><th>COORDENADA UTM - N (m)</th></tr></thead>
              <tbody id="dd-coords"></tbody>
            </table></div></div>
        </div>
        <div id="dd-resumo" class="text-[11px] bg-slate-50 border border-slate-200 rounded p-2 text-slate-700 min-h-[2.5em]"></div>
        <div class="flex justify-end gap-2">
          <button value="fechar" class="cu-btn" style="flex: none">Cancelar</button>
          <button type="button" id="dd-desenhar" class="cu-btn cu-btn-verde" style="flex: none"><i class="fa-solid fa-pen-ruler"></i> Desenhar no mapa</button>
        </div>
      </form>`;
    document.body.appendChild(dlgDesenho);
    Object.keys(TABELAS_DD).forEach(ajustarTabela);
    let modo = 'rumos';
    dlgDesenho.addEventListener('click', e => {
        const b = e.target.closest('[data-dd-modo]');
        if (b) {
            modo = b.dataset.ddModo;
            dlgDesenho.querySelectorAll('[data-dd-modo]').forEach(x => x.classList.toggle('ativo', x === b));
            dlgDesenho.querySelectorAll('[data-dd-painel]').forEach(p => p.classList.toggle('hidden', p.dataset.ddPainel !== modo));
            resumirDesenho(modo);
        }
        if (e.target.closest('#dd-pegar')) {
            dlgDesenho.close();
            aviso('Clique no mapa no PONTO INICIAL da descrição.');
            map.getContainer().style.cursor = 'crosshair';
            marcarDesenhando(true);                                       // o clique num lado do terreno vai para o mapa
            map.once('click', ev => {
                map.getContainer().style.cursor = '';
                marcarDesenhando(false);
                const u = UTM.para(ev.latlng.lat, ev.latlng.lng, +$('dd-fuso').value);
                $('dd-e0').value = fmt(u.e, 3).replace(/\./g, ''); $('dd-n0').value = fmt(u.n, 3).replace(/\./g, '');
                dlgDesenho.showModal(); resumirDesenho(modo);
            });
        }
        if (e.target.closest('#dd-desenhar')) desenharDescricao(modo);
    });
    const tabelaDe = el => el.dataset.dd && el.closest('tbody').id;
    dlgDesenho.addEventListener('input', e => { if (tabelaDe(e.target)) ajustarTabela(tabelaDe(e.target)); resumirDesenho(modo); });
    dlgDesenho.addEventListener('change', () => resumirDesenho(modo));
    dlgDesenho.addEventListener('keydown', e => {                       // Enter: próximo campo (e não fecha a janela)
        if (e.key !== 'Enter' || !tabelaDe(e.target)) return;
        e.preventDefault();
        const campos = [...$(tabelaDe(e.target)).querySelectorAll('input')], prox = campos[campos.indexOf(e.target) + 1];
        if (prox) prox.focus();
    });
    dlgDesenho.addEventListener('paste', e => {
        if (!tabelaDe(e.target)) return;
        const texto = e.clipboardData.getData('text');
        if (!/\n/.test(texto.trim())) return;                              // uma linha só: colagem normal no campo
        e.preventDefault();
        colarNaTabela(tabelaDe(e.target), e.target.closest('tr'), texto);
        resumirDesenho(modo);
    });
}

/* Tabelas da janela: PONTO + 2 campos. dividir: uma linha colada (memorial, Excel) -> [campo 1, campo 2] */
const TABELAS_DD = {
    'dd-segmentos': {
        campos: [['rumo', 'N 45°30\'15" E  ou  225-10-20'], ['dist', '25,30']],
        // Excel: colunas separadas por tab (a última é a distância, a anterior o rumo); texto: a distância é o último número
        dividir(l) {
            const cel = l.split('\t').map(c => c.trim());
            if (cel.length >= 2) return cel.slice(-2);
            const m = l.match(/^(.*?)\s+(\d+(?:[.,]\d+)?)\s*m?\.?$/i);
            return m ? [m[1], m[2]] : [l, ''];
        }
    },
    'dd-coords': {
        campos: [['e', '748523,10'], ['n', '7733451,20']],
        // "E N", "E;N", Excel (com ou sem a coluna do ponto: ficam os 2 últimos valores) ou "736123.45,7734567.89"
        dividir(l) {
            const p = partesCoordenada(l);
            return p.length >= 2 ? p.slice(-2) : [l, ''];
        }
    }
};

/* Sempre uma linha vazia no fim; a coluna PONTO numera a partir de 1 */
function ajustarTabela(id) {
    const tb = $(id), { campos } = TABELAS_DD[id], ult = tb.lastElementChild;
    if (!ult || [...ult.querySelectorAll('input')].some(i => i.value.trim())) {
        const tr = document.createElement('tr');
        tr.innerHTML = '<td class="dd-ponto"></td>' + campos.map(([c]) =>
            `<td><input class="cu-input font-mono text-xs" data-dd="${c}"${c === 'rumo' ? '' : ' inputmode="decimal"'}></td>`).join('');
        tb.appendChild(tr);
    }
    [...tb.rows].forEach((r, i) => {
        r.cells[0].textContent = i + 1;
        r.querySelectorAll('input').forEach((inp, k) => inp.placeholder = i ? '' : campos[k][1]);
    });
}
/* Colar várias linhas a partir da linha tr */
function colarNaTabela(id, tr, texto) {
    texto.split(/\r?\n/).map(l => l.trim()).filter(Boolean).forEach(l => {
        if (!tr) { ajustarTabela(id); tr = $(id).lastElementChild; }
        const valores = TABELAS_DD[id].dividir(l);
        tr.querySelectorAll('input').forEach((inp, k) => inp.value = valores[k]);
        tr = tr.nextElementSibling;
    });
    ajustarTabela(id);
}

/* Pontos UTM da descrição + linhas não entendidas (o número da linha = o PONTO da tabela) */
const idTabela = modo => modo === 'rumos' ? 'dd-segmentos' : 'dd-coords';
function pontosDescricao(modo) {
    const linhas = [...$(idTabela(modo)).rows].map(r => [...r.querySelectorAll('input')].map(i => i.value.trim()).join(' ').trim());
    const erros = [], pts = [];
    if (modo === 'utm') {
        linhas.forEach((l, i) => { if (!l.trim()) return; const c = lerCoordenadas(l); c ? pts.push(c) : erros.push(i + 1); });
        return { pts, erros };
    }
    const e0 = numeroBR($('dd-e0').value), n0 = numeroBR($('dd-n0').value), fuso = +$('dd-fuso').value;
    if (!(e0 > 0 && n0 > 0)) return { pts, erros, semInicio: true };
    pts.push({ e: e0, n: n0 });
    let soma = 0;                                                    // soma das distâncias digitadas (terreno)
    linhas.forEach((l, i) => {
        if (!l.trim()) return;
        const s = lerSegmento(l);
        if (!s) return erros.push(i + 1);
        soma += s.dist;
        const u = pts[pts.length - 1], az = s.az * RAD, d = s.dist * fatorEscala(u, fuso);
        pts.push({ e: u.e + d * Math.sin(az), n: u.n + d * Math.cos(az) });
    });
    return { pts, erros, soma };
}

function resumirDesenho(modo) {
    const { pts, erros, semInicio, soma } = pontosDescricao(modo);
    const tipo = $('dd-tipo').value, partes = [];
    if (semInicio) partes.push('<b class="text-amber-700">Informe o ponto inicial (E e N) ou clique em "mapa".</b>');
    if (pts.length >= 2) {
        let per = 0;
        for (let i = 1; i < pts.length; i++) per += Math.hypot(pts[i].e - pts[i - 1].e, pts[i].n - pts[i - 1].n);
        partes.push(`<b>${pts.length - (modo === 'rumos' ? 1 : 0)}</b> ${modo === 'rumos' ? 'segmento(s)' : 'vértice(s)'} • extensão ${fmtM(modo === 'rumos' ? soma : per)}`);
        if (modo === 'rumos' && tipo === 'terreno') {
            const f = pts[pts.length - 1], erro = Math.hypot(f.e - pts[0].e, f.n - pts[0].n);
            partes.push(`erro de fechamento: <b class="${erro > 0.5 ? 'text-red-700' : 'text-emerald-700'}">${fmt(erro, 3)} m</b>`);
        }
    }
    if (erros.length) partes.push(`<b class="text-red-700">ponto(s) não entendido(s): ${erros.join(', ')}</b>`);
    [...$(idTabela(modo)).rows].forEach((r, i) => r.classList.toggle('dd-erro', erros.includes(i + 1)));
    $('dd-resumo').innerHTML = partes.join(' • ') || 'Digite a descrição.';
}

function desenharDescricao(modo) {
    const { pts, erros } = pontosDescricao(modo);
    const tipo = $('dd-tipo').value, fuso = +$('dd-fuso').value;
    if (erros.length && !confirm(`Há linha(s) não entendida(s) (${erros.join(', ')}). Desenhar mesmo assim, ignorando-as?`)) return;
    let ll = pts.map(p => UTM.de(p.e, p.n, fuso));
    if (tipo === 'terreno') {
        if (ll.length > 3 && mesmoPonto(ll[0], ll[ll.length - 1])) ll = ll.slice(0, -1);   // último = primeiro: fecha sozinho
        if (ll.length < 3) return aviso('O terreno precisa de pelo menos 3 vértices.');
        adicionarTerreno(L.polygon(ll), 'descricao');                                      // terrenos.js
    } else {
        if (ll.length < 2) return aviso('A linha precisa de pelo menos 2 pontos.');
        registrarMedida(L.polyline(ll), 'dist');
    }
    dlgDesenho.close();
    map.fitBounds(L.latLngBounds(ll), { padding: PADDING_MAPA });
}

function abrirDesenhoDescricao() {
    if (!dlgDesenho) criarDialogo();
    $('dd-fuso').value = String(UTM.fusoDe(map.getCenter().lng));
    dlgDesenho.showModal();
    resumirDesenho(dlgDesenho.querySelector('[data-dd-modo].ativo').dataset.ddModo);
}

/* =========================================================
   EXPORTAR KML
   ========================================================= */
const kmlCoords = pts => pts.map(p => `${p.lng.toFixed(9)},${p.lat.toFixed(9)},0`).join(' ');
const kmlLinha = (nome, pts, estilo, desc = '') =>
    `<Placemark><name>${escHtml(nome)}</name>${desc ? `<description>${escHtml(desc)}</description>` : ''}<styleUrl>#${estilo}</styleUrl><LineString><tessellate>1</tessellate><coordinates>${kmlCoords(pts)}</coordinates></LineString></Placemark>`;
const kmlPoligono = (nome, aneis, estilo, desc = '') =>
    `<Placemark><name>${escHtml(nome)}</name>${desc ? `<description>${escHtml(desc)}</description>` : ''}<styleUrl>#${estilo}</styleUrl><Polygon>` +
    aneis.map((r, i) => `<${i ? 'innerBoundaryIs' : 'outerBoundaryIs'}><LinearRing><coordinates>${kmlCoords([...r, r[0]])}</coordinates></LinearRing></${i ? 'innerBoundaryIs' : 'outerBoundaryIs'}>`).join('') +
    `</Polygon></Placemark>`;

// cor #rrggbb → KML aabbggrr (alfa: '00' a 'ff'); usada também por abas/visualizador/exportar.js
const corKml = (hex, alfa) => { const h = String(hex).replace('#', '').padEnd(6, '0'); return alfa + h.slice(4, 6) + h.slice(2, 4) + h.slice(0, 2); };
function exportarKml() {
    const itens = { medicoes: [], lados: [], camada: [], zeia: [] };
    const nomes = { dist: 'Distância', via: 'Largura do viário', area: 'Área' };
    if (medicoes) medicoes.eachLayer(l => {
        const t = l.medida.tipo;
        if (POLIGONO[t]) poligonosDe(l.getLatLngs()).forEach(p => itens.medicoes.push(kmlPoligono(`${nomes[t]} - ${fmtM2(areaDe([p]))}`, p, t)));
        else itens.medicoes.push(kmlLinha(`${nomes[t]} - ${fmtM(comprimento(l.getLatLngs()))}`, l.getLatLngs(), t));
    });
    terrenos.filter(t => t.visivel).forEach(t => poligonosDe(t.layer.getLatLngs()).forEach(p => itens.camada.push(kmlPoligono(
        `${t.nome}${t.analise ? ' (EM ANÁLISE)' : ''} - ${fmtM2(areaDe([p]))}`, p, t.analise ? 'terreno' : 'camada'))));
    if (emAnalise().length > 1 && loteUniao) poligonosDe(loteUniao.layer.getLatLngs()).forEach(p => itens.camada.push(kmlPoligono(
        `LOTE EM ANÁLISE (união) - ${fmtM2(areaDe([p]))}`, p, 'terreno')));
    ladosTerreno.forEach((l, i) => itens.lados.push(kmlLinha(`${l.frente ? 'FRENTE' : 'LATERAL/FUNDOS'} - ${fmtM(l.comp)}`, [l.a, l.b],
        l.frente ? 'frente' : 'lateral', `Lado ${i + 1} • ${l.frente ? 'frente' : 'lateral_fundos'} • ${fmt(l.comp, 3)} m`)));
    // trechos de ZEIA dentro do lote em análise (camadas.js), com a cor de cada ZEIA
    const estilosZeia = new Map();
    zeiaRecortes.forEach(z => {
        const g = z.geo.geometry, id = 'zeia-' + z.r.replace(/\W+/g, '');
        estilosZeia.set(id, z.cor);
        (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []).forEach(p => {
            const aneis = p.map(anel => anel.slice(0, -1).map(([lng, lat]) => L.latLng(lat, lng)));
            itens.zeia.push(kmlPoligono(`${z.r} - ${fmtM2(areaDe(aneis))}`, aneis, id, `${z.r} dentro do lote em análise (medida no mapa)`));
        });
    });
    if (!itens.medicoes.length && !itens.camada.length && !itens.lados.length) return aviso('Não há desenhos no mapa para exportar.');

    // cores KML: aabbggrr
    const estilo = (id, linha, larg, pol = null) => `<Style id="${id}"><LineStyle><color>${linha}</color><width>${larg}</width></LineStyle>` +
        (pol ? `<PolyStyle><color>${pol}</color></PolyStyle>` : '<PolyStyle><fill>0</fill></PolyStyle>') + '</Style>';
    const pasta = (nome, lista) => lista.length ? `<Folder><name>${escHtml(nome)}</name>${lista.join('')}</Folder>` : '';
    const projeto = ($('inp-projeto').value || 'Projeto').trim();
    const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${escHtml(projeto)} - desenhos UP! Urban Planning</name>
${estilo('dist', 'ffeb6325', 3)}${estilo('via', 'ff2626dc', 4)}${estilo('area', 'ffeb6325', 3, '1ff6823b')}${estilo('terreno', 'ff4aa316', 3, '265ec522')}
${estilo('camada', 'ff08b3ea', 3, '3308b3ea')}${estilo('frente', 'ff0c58ea', 4)}${estilo('lateral', 'ff2626dc', 4)}
${[...estilosZeia].map(([id, cor]) => estilo(id, 'ff2a170f', 2, corKml(cor, '8c'))).join('')}
${pasta('Medições', itens.medicoes)}${pasta('Terrenos', itens.camada)}${pasta('ZEIA no lote em análise', itens.zeia)}${pasta('Lados do terreno (frente x lateral/fundos)', itens.lados)}
</Document></kml>`;
    const nome = nomeSugerido().replace(/\.jsk$/, '') + '_desenhos.kml';
    baixarArquivo(new Blob([kml], { type: 'application/vnd.google-earth.kml+xml' }), nome);
    aviso('KML exportado: ' + nome);
}
