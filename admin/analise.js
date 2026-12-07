/* UP! — ADMINISTRAÇÃO: ANÁLISE do código-fonte (aproximada: lê os padrões do código do UP!, não executa nada)
   • TRECHOS: cada arquivo é dividido no que começa na coluna 0 fora de chaves, strings, templates e comentários (funções,
     constantes, MODULO('aba', { ... }), o código solto). Cada trecho tem um nome, o arquivo e a linha.
   • CAMPOS: os ids das telas (abas/<aba>/tela.js). Num trecho, o id entre aspas é ESCRITO quando vem em txt(, html(, setStatus(,
     setObs( ou em $('id').value = (textContent, placeholder, classList...); senão, é LIDO. 'prefixo-' + k e `prefixo-${k}` valem
     para todos os ids com aquele começo (marcados como dinâmicos).
   • CTX (o que uma aba entrega às outras no cálculo): Object.assign(ctx, { ... }) e ctx.x = escrevem; ctx.x e const { x } = ctx leem.
   • INFLUÊNCIA: em cada trecho, o que ele lê (campos e ctx) influencia o que ele escreve.
   • QUEM CHAMA QUEM: tokenização O(1) via Map (sem regex gigante de alternâncias).
   Devolve o MODELO usado pela tela (admin.js) e pelo relatório de correções. */
'use strict';

const ADM_ANALISE = (() => {

const semAcento = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/* ---------- leitor: o estado no começo de cada linha (dentro de string, template, comentário ou chaves?) ---------- */
function inicioDasLinhas(texto) {
    const ini = [true];                                       // ini[n]: a linha n começa no nível do arquivo
    let i = 0, prof = 0, estado = 'c', ant = '\n';
    const pilha = [];                                         // templates: profundidade de chaves do ${ } em curso
    const n = texto.length;
    const regexPode = () => /[(,=:[!&|?{};+\-*%<>~^\n]/.test(ant) || ant === '';
    while (i < n) {
        const c = texto[i], d = texto[i + 1];
        if (c === '\n') { if (estado === 'l') estado = 'c'; ini.push(estado === 'c' && prof === 0 && !pilha.length); i++; if (estado === 'c') ant = '\n'; continue; }
        if (estado === 'l') { i++; continue; }
        if (estado === 'b') { if (c === '*' && d === '/') { estado = 'c'; i += 2; } else i++; continue; }
        if (estado === "'" || estado === '"') { if (c === '\\') { i += 2; continue; } if (c === estado) { estado = 'c'; ant = c; } i++; continue; }
        if (estado === '`') {
            if (c === '\\') { i += 2; continue; }
            if (c === '`') { estado = 'c'; ant = c; i++; continue; }
            if (c === '$' && d === '{') { pilha.push(prof); prof++; estado = 'c'; i += 2; continue; }
            i++; continue;
        }
        if (estado === 'r') {                                    // expressão regular
            if (c === '\\') { i += 2; continue; }
            if (c === '[') { estado = 'rc'; i++; continue; }
            if (c === '/') { estado = 'c'; ant = 'r'; }
            i++; continue;
        }
        if (estado === 'rc') { if (c === '\\') { i += 2; continue; } if (c === ']') estado = 'r'; i++; continue; }
        // código
        if (c === '/' && d === '/') { estado = 'l'; i += 2; continue; }
        if (c === '/' && d === '*') { estado = 'b'; i += 2; continue; }
        if (c === '/' && regexPode()) { estado = 'r'; i++; continue; }
        if (c === "'" || c === '"' || c === '`') { estado = c; i++; continue; }
        if (c === '{' || c === '(' || c === '[') prof++;
        else if (c === '}' || c === ')' || c === ']') {
            prof--;
            if (c === '}' && pilha.length && prof === pilha[pilha.length - 1]) { pilha.pop(); estado = '`'; i++; continue; }
        }
        if (!/\s/.test(c)) ant = c;
        i++;
    }
    return ini;
}
const RE_NOME = /^(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)|^(?:const|let|var)\s+([A-Za-z_$][\w$]*)|^(?:const|let|var)\s*\{\s*([^}]*)\}|^MODULO\(\s*'([\w-]+)'|^TELA\(\s*'([\w-]+)'|^ABA\(/;
function trechosDe(f) {
    const linhas = f.texto.split('\n'), ini = inicioDasLinhas(f.texto), cortes = [];
    linhas.forEach((l, k) => { if (ini[k] && /^[A-Za-z_$(]/.test(l) && !/^'use strict'/.test(l)) cortes.push(k); });
    return cortes.map((k, j) => {
        const m = linhas[k].match(RE_NOME) || [];
        const nome = m[1] || m[2] || (m[3] ? m[3].split(',')[0].split(':')[0].trim() : '') || (m[4] ? `MODULO ${m[4]}` : '') || (m[5] ? `TELA ${m[5]}` : '') || `(${f.arquivo.split('/').pop()}:${k + 1})`;
        const nomes = m[3] ? m[3].split(',').map(x => x.split(':').pop().split('=')[0].trim()).filter(Boolean) : [nome];
        return {
            chave: `${f.arquivo}#${k + 1}`, nome, nomes, arquivo: f.arquivo, grupo: f.grupo, aba: f.aba || '', linha: k + 1,
            corpo: linhas.slice(k, j + 1 < cortes.length ? cortes[j + 1] : linhas.length).join('\n'),
            solto: !m.length,
            _busca: semAcento(nome + ' ' + f.arquivo + ' ' + f.grupo)
        };
    });
}

/* ---------- campos das telas: id, aba, rótulo, tipo ---------- */
function camposDasTelas(telas, abas) {
    const campos = new Map();
    const parser = new DOMParser();
    Object.entries(telas).forEach(([chave, html]) => {
        const doc = parser.parseFromString(`<body>${html}</body>`, 'text/html');
        const rotulo = el => {
            const lb = el.closest('label') || (el.id && doc.querySelector(`label[for="${CSS.escape(el.id)}"]`));
            const linhaTab = el.closest('tr'), ficha = el.closest('.ficha-linha');
            const t = (lb && lb.textContent) || (ficha && (ficha.querySelector('.ficha-rot') || {}).textContent)
                || (linhaTab && linhaTab.cells[0] && linhaTab.cells[0] !== el.closest('td') && linhaTab.cells[0].textContent)
                || el.getAttribute('title') || el.getAttribute('aria-label') || el.getAttribute('placeholder') || '';
            return t.replace(/\s+/g, ' ').trim().slice(0, 90);
        };
        // listas de opções: <div data-select="id"> vira o <select id="id"> (nucleo/interface.js, SELECTS)
        doc.querySelectorAll('[data-select]').forEach(d => { const s = doc.createElement('select'); s.id = d.dataset.select; d.replaceWith(s); });
        doc.querySelectorAll('[id]').forEach(el => {
            const id = el.id, tag = el.tagName.toLowerCase();
            const tipo = /^(input|select|textarea)$/.test(tag) ? (el.type === 'hidden' ? 'oculto' : 'entrada') : /^st-/.test(id) ? 'situação'
                : /^(calc|txt|tab)-/.test(id) ? 'saída' : /^(button|a)$/.test(tag) ? 'botão' : tag === 'section' ? 'aba' : 'bloco';
            campos.set(id, { id, aba: chave, rotulo: rotulo(el), tipo, tag, lidoPor: new Set(), escritoPor: new Set(), dinamico: new Set() });
        });
    });
    const nomes = Object.fromEntries(abas.map(a => [a.chave, a.rotulo]));
    campos.forEach(c => {
        c.nomeAba = nomes[c.aba] || c.aba;
        c._busca = semAcento(c.id + ' ' + c.rotulo + ' ' + c.nomeAba + ' ' + c.tipo);
    });
    return campos;
}

/* ---------- referências a campos, ctx e outros trechos num corpo ---------- */
const ESCRITA_ANTES = /\b(?:txt|html|setStatus|setObs|mostrarModo|mensagemOutorga|preencherCampo|definirCampo)\(\s*$/;
const ESCRITA_DEPOIS = /^\s*\)\s*\.\s*(?:(?:value|textContent|innerHTML|innerText|placeholder|checked|disabled|hidden|title|readOnly|src)\s*=(?!=)|classList|style|dataset|setAttribute|replaceChildren|append)/;
function refsDeCampos(corpo, ids, prefixos) {
    const le = new Set(), escreve = new Set(), dinamicos = new Set();
    const marcar = (lista, antes, depois, din) => lista.forEach(id => {
        const w = ESCRITA_ANTES.test(antes) || ESCRITA_DEPOIS.test(depois);
        (w ? escreve : le).add(id); if (din) dinamicos.add(id);
    });
    for (const m of corpo.matchAll(/(['"`])([a-z][a-z0-9]*(?:-[a-z0-9]+)+)\1/g)) {
        if (!ids.has(m[2])) continue;
        marcar([m[2]], corpo.slice(Math.max(0, m.index - 40), m.index), corpo.slice(m.index + m[0].length, m.index + m[0].length + 60), false);
    }
    // 'prefixo-' + k  e  `prefixo-${k}-fim`
    for (const m of corpo.matchAll(/(['"])([a-z][a-z0-9-]*-)\1\s*\+/g)) {
        const lista = prefixos(m[2], '');
        if (lista.length) marcar(lista, corpo.slice(Math.max(0, m.index - 40), m.index), corpo.slice(corpo.indexOf(')', m.index), corpo.indexOf(')', m.index) + 60), true);
    }
    for (const m of corpo.matchAll(/`([a-z][a-z0-9-]*-)\$\{[^}`]*\}([a-z0-9-]*)`/g)) {
        const lista = prefixos(m[1], m[2]);
        if (lista.length) marcar(lista, corpo.slice(Math.max(0, m.index - 40), m.index), corpo.slice(m.index + m[0].length, m.index + m[0].length + 60), true);
    }
    return { le, escreve, dinamicos };
}
const semAninhados = t => { let a; do { a = t; t = t.replace(/\([^()]*\)|\[[^[\]]*\]|\{[^{}]*\}|`[^`]*`|'[^']*'|"[^"]*"/g, ''); } while (t !== a); return t; };
const CANVAS = new Set(['strokeStyle', 'fillStyle', 'lineWidth', 'lineJoin', 'lineCap', 'globalAlpha', 'font', 'textAlign', 'textBaseline', 'beginPath', 'closePath',
    'moveTo', 'lineTo', 'arc', 'rect', 'stroke', 'fill', 'clip', 'save', 'restore', 'scale', 'translate', 'rotate', 'setTransform', 'setLineDash', 'createPattern',
    'drawImage', 'fillRect', 'strokeRect', 'clearRect', 'fillText', 'strokeText', 'measureText', 'getImageData', 'putImageData', 'canvas']);
function refsDeCtx(corpo) {
    const le = new Set(), escreve = new Set();
    if (/\bctx\s*=\s*[\w$.]*getContext\(/.test(corpo)) return { le, escreve };      // ctx do canvas (desenho), não o do cálculo
    for (const m of corpo.matchAll(/Object\.assign\(\s*ctx\s*,\s*\{/g)) {
        let i = m.index + m[0].length, prof = 1, j = i;
        while (j < corpo.length && prof) { if (corpo[j] === '{') prof++; else if (corpo[j] === '}') prof--; j++; }
        semAninhados(corpo.slice(i, j - 1)).split(',').forEach(p => { const k = p.split(':')[0].trim(); if (/^[A-Za-z_$][\w$]*$/.test(k)) escreve.add(k); });
    }
    for (const m of corpo.matchAll(/\bctx\.([A-Za-z_$][\w$]*)(\s*=(?!=))?/g)) (m[2] ? escreve : le).add(m[1]);
    for (const m of corpo.matchAll(/\{([^{}]*)\}\s*=\s*ctx\b/g))
        m[1].split(',').forEach(p => { const k = p.split(/[:=]/)[0].trim(); if (/^[A-Za-z_$][\w$]*$/.test(k)) le.add(k); });
    [le, escreve].forEach(s => s.forEach(k => { if (CANVAS.has(k)) s.delete(k); }));       // ctx do canvas recebido como parâmetro
    return { le, escreve };
}

/* ---------- o modelo ---------- */
function montarModelo({ cidade, abas, fontes }, telas, htmlIndex) {
    const campos = camposDasTelas(telas, abas), ids = new Set(campos.keys()), idsArr = [...ids];
    const cachePref = new Map();
    const porPrefixo = (pre, fim) => {
        const ck = pre + '|' + fim;
        let r = cachePref.get(ck);
        if (!r) { r = idsArr.filter(id => id.startsWith(pre) && id.endsWith(fim) && id.length > pre.length + fim.length); cachePref.set(ck, r); }
        return r;
    };
    const trechos = fontes.flatMap(trechosDe);
    // ids que existem fora das telas: index.html e os criados pelo código (id="..." em templates, .id = '...')
    const outrosIds = new Set([...htmlIndex.matchAll(/\bid="([^"$]+)"/g)].map(m => m[1]));
    fontes.forEach(f => { for (const m of f.texto.matchAll(/\bid="([a-z][\w-]*)"|\.id\s*=\s*'([a-z][\w-]*)'/g)) outrosIds.add(m[1] || m[2]); });
    const daUP = t => t.grupo !== 'gerador' && !/\/(tela|aba)\.js$/.test(t.arquivo);     // tela.js e aba.js só definem o HTML e o cadastro
    trechos.forEach(t => {
        Object.assign(t, daUP(t) ? refsDeCampos(t.corpo, ids, porPrefixo) : { le: new Set(), escreve: new Set(), dinamicos: new Set() });
        const x = daUP(t) ? refsDeCtx(t.corpo) : { le: new Set(), escreve: new Set() };
        t.ctxLe = x.le; t.ctxEscreve = x.escreve;
        t.le.forEach(id => campos.get(id).lidoPor.add(t.chave));
        t.escreve.forEach(id => campos.get(id).escritoPor.add(t.chave));
        t.dinamicos.forEach(id => campos.get(id).dinamico.add(t.chave));
        // $('id') com um id que não existe em lugar nenhum
        t.idsInexistentes = daUP(t) ? [...new Set([...t.corpo.matchAll(/\$\(\s*'([a-z][\w-]*)'\s*\)/g)].map(m => m[1]).filter(id => !ids.has(id) && !outrosIds.has(id)))] : [];
    });
    // quem chama quem — tokenização O(1) em vez de regex gigante com centenas de alternâncias
    const porNome = new Map();
    trechos.forEach(t => t.nomes.forEach(n => { if (!t.solto && n.length > 1) { let l = porNome.get(n); if (!l) porNome.set(n, l = []); l.push(t); } }));
    trechos.forEach(t => { t.chama = new Set(); t.chamadoPor = new Set(); });
    const porChave = new Map(trechos.map(t => [t.chave, t]));
    const reTok = /[A-Za-z_$][\w$]*/g;
    trechos.forEach(t => {
        const corpo = t.corpo.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '');
        reTok.lastIndex = 0;
        let m;
        while ((m = reTok.exec(corpo))) {
            const tok = m[0];
            const lista = porNome.get(tok);
            if (!lista) continue;
            const i = m.index, ant = i > 0 ? corpo[i - 1] : '', ant2 = i > 1 ? corpo[i - 2] : '';
            if (ant === "'" || ant === '"' || (ant === '.' && ant2 !== '.')) continue;
            const alvos = lista.filter(o => o !== t);
            if (!alvos.length) continue;
            const mesmo = alvos.filter(o => (o.grupo === 'gerador') === (t.grupo === 'gerador'));
            (mesmo.length ? mesmo : alvos).forEach(o => { t.chama.add(o.chave); o.chamadoPor.add(t.chave); });
        }
    });
    // influência: em cada trecho, o que ele lê (campos e ctx) -> o que ele escreve (e grafo reverso pré-calculado)
    const grafo = new Map(), grafoReverso = new Map();
    const liga = (g, a, b, ch) => { let m = g.get(a); if (!m) g.set(a, m = new Map()); let s = m.get(b); if (!s) m.set(b, s = new Set()); s.add(ch); };
    trechos.forEach(t => {
        const ent = [...[...t.le].map(id => 'c:' + id), ...[...t.ctxLe].map(k => 'x:' + k)];
        const sai = [...[...t.escreve].map(id => 'c:' + id), ...[...t.ctxEscreve].map(k => 'x:' + k)];
        ent.forEach(a => sai.forEach(b => { if (a !== b) { liga(grafo, a, b, t.chave); liga(grafoReverso, b, a, t.chave); } }));
    });
    // fluxo entre as abas pelo ctx (com os trechos que escrevem/leem cada chave)
    const ctxAbas = new Map();
    trechos.forEach(t => {
        const aba = t.aba || t.grupo;
        t.ctxEscreve.forEach(k => {
            let e = ctxAbas.get(k);
            if (!e) ctxAbas.set(k, e = { escrevem: new Set(), leem: new Set(), trechosEsc: new Set(), trechosLe: new Set() });
            e.escrevem.add(aba); e.trechosEsc.add(t.chave);
        });
        t.ctxLe.forEach(k => {
            let e = ctxAbas.get(k);
            if (!e) ctxAbas.set(k, e = { escrevem: new Set(), leem: new Set(), trechosEsc: new Set(), trechosLe: new Set() });
            e.leem.add(aba); e.trechosLe.add(t.chave);
        });
    });
    // ordem de cálculo das abas para detectar leituras invertidas no ctx
    const ordemAba = new Map(abas.map(a => [a.chave, a.ordemCalculo]));
    const ctxInvertidos = [];
    ctxAbas.forEach((v, k) => {
        const escOrd = [...v.escrevem].map(a => ordemAba.get(a)).filter(n => n != null);
        if (!escOrd.length) return;
        const minEsc = Math.min(...escOrd);
        v.leem.forEach(a => {
            const ord = ordemAba.get(a);
            if (ord != null && ord < minEsc) ctxInvertidos.push({ chave: k, leitor: a, escritores: [...v.escrevem] });
        });
    });
    return { cidade, abas, fontes, trechos, porChave, campos, grafo, grafoReverso, ctxAbas, ctxInvertidos, outrosIds, htmlIndex };
}

/* caminhos a partir de um nó ('c:id' ou 'x:ctx'), em largura, até prof passos: [{ no, prof, via (trecho), de }] */
function alcance(grafo, inicio, prof = 4, reverso = false) {
    let g = grafo;
    if (reverso) { g = new Map(); grafo.forEach((m, a) => m.forEach((ts, b) => { if (!g.has(b)) g.set(b, new Map()); g.get(b).set(a, ts); })); }
    const vistos = new Map([[inicio, null]]), fila = [[inicio, 0]], out = [];
    let head = 0;
    while (head < fila.length) {
        const [a, p] = fila[head++];
        if (p >= prof) continue;
        (g.get(a) || new Map()).forEach((ts, b) => {
            if (vistos.has(b)) return;
            vistos.set(b, a); out.push({ no: b, prof: p + 1, de: a, via: [...ts] }); fila.push([b, p + 1]);
        });
    }
    return out;
}

/* ---------- normas por texto: as regras de recuo da tabela, como o sistema as lê (recuos.js) ---------- */
function recuosPorTexto() {
    if (typeof RECUOS_DB === 'undefined' || typeof lerCondicao !== 'function') return [];
    return Object.entries(RECUOS_DB).flatMap(([zona, r]) => Object.entries(r).map(([qual, texto]) => {
        const linhas = String(texto || '').split('\n').map(l => l.trim()).filter(l => l && l !== '-').map(l => {
            const i = l.indexOf(' - '), c = lerCondicao(i >= 0 ? l.slice(0, i) : ''), v = lerValor(i >= 0 ? l.slice(i + 3) : l);
            const cond = [c.piso === 'terreo' ? 'térreo / 1º pav.' : c.piso === 'demais' ? 'demais pav.' : '', c.ie ? `IE ${c.min ? (c.min[1] ? '≥ ' : '> ') + c.min[0] : ''}${c.min && c.max ? ' e ' : ''}${c.max ? (c.max[1] ? '≤ ' : '< ') + c.max[0] : ''}` : ''].filter(Boolean).join(', ') || 'sempre';
            const amostra = v.calc(12), reconhecido = v.usaH || amostra != null;
            return { linha: l, condicao: cond, valor: v.texto, usaH: !!v.usaH, exemplo: v.usaH ? `com h = 12 m: ${amostra} m` : amostra === 0 ? 'livre' : amostra != null ? amostra + ' m' : '', reconhecido };
        });
        return { zona, qual, texto, linhas };
    }));
}

/* ---------- RELATÓRIO DE CORREÇÕES E AJUSTES: tudo o que pede uma ação, em grupos ---------- */
function relatorioDeCorrecoes(M, vinc, rascunho) {
    const grupos = [];
    const g = (id, titulo, acao, itens, nivel = 'media') => { if (itens.length) grupos.push({ id, titulo, acao, itens, nivel }); };
    const V = rascunho || vinc;
    // 1. o que o usuário marcou na revisão campo a campo
    const marcados = [];
    Object.entries(V).forEach(([campo, v]) => Object.entries(v.revisao || {}).forEach(([item, r]) => {
        if (r.situacao === 'errado' || (r.anotacao || '').trim()) {
            marcados.push({
                texto: `${campo} • ${item}: ${r.situacao}${r.anotacao ? ` — "${r.anotacao}"` : ''}`,
                onde: rotuloDoCampo(M, campo),
                campo: M.campos.has(campo) ? campo : ''
            });
        }
    }));
    g('marcados', 'Marcados na revisão campo a campo (errado ou com anotação)' + (rascunho ? ' — inclui o rascunho ainda não gravado' : ''),
      'Corrigir o valor ou a norma do campo (leis/<cidade>/regras.js, a planilha ou vinculos.js) e marcar como conferido.', marcados, 'alta');
    // 2. normas a revisar
    g('normas', 'Normas a revisar (normas.js)', 'Conferir a lei, os números em regras.js / na planilha e marcar situacao: \'conferida\', com revisadaEm e revisor.',
      (typeof NORMAS !== 'undefined' ? NORMAS : []).filter(n => n.situacao !== 'conferida')
          .map(n => ({ texto: `${n.id} — ${n.nome}`, onde: n.lei, norma: n.id })), 'alta');
    // 3. parâmetros sem lei registrada
    g('parametros', 'Parâmetros com a fonte "a confirmar" / "a identificar" (regras.js)', 'Achar o artigo de lei e registrar a fonte; mover o item da norma "planilha" para a norma certa.',
      Object.entries(typeof REGRAS !== 'undefined' ? REGRAS : {}).filter(([, r]) => r && /a confirmar|a identificar/i.test(r.fonte || ''))
          .map(([k, r]) => ({ texto: `REGRAS.${k}`, onde: r.fonte, sec: 'textos' })), 'media');
    // 4. regras de recuo em texto que o sistema não sabe ler
    g('recuos', 'Regras de recuo em texto não reconhecidas (tabela PDDUA_A82_RECUOS_MINIMOS)', 'Ajustar o texto na planilha ou ensinar o formato em abas/empreendimento/recuos.js (lerValor).',
      recuosPorTexto().flatMap(r => r.linhas.filter(l => !l.reconhecido)
          .map(l => ({ texto: `${r.zona} • ${r.qual}: "${l.linha}"`, onde: 'abas/empreendimento/recuos.js', sec: 'textos' }))), 'alta');
    // 5. vínculos de norma quebrados
    const itensDeNorma = new Set((typeof NORMAS !== 'undefined' ? NORMAS : []).flatMap(n => (n.itens || []).map(i => `${n.id}.${i.id}`)));
    g('vinculos', 'Vínculos de norma quebrados (vinculos.js)', 'Ligar o campo a um item que existe (revisão campo a campo) ou tirar o vínculo.',
      Object.entries(V).flatMap(([campo, v]) => [
          ...(M.campos.has(campo) || M.outrosIds.has(campo) ? [] : [{ texto: `${campo}: o campo não existe na tela`, onde: 'vinculos.js' }]),
          ...(v.itens || []).filter(it => typeof it === 'string' && !itensDeNorma.has(it))
              .map(it => ({ texto: `${campo} → ${it}: item de norma inexistente`, onde: 'normas.js', campo: M.campos.has(campo) ? campo : '' }))]), 'alta');
    // 6. saídas de cálculo sem norma
    g('sem-norma', 'Resultados de cálculo sem norma ligada', 'Na revisão campo a campo, ligar o campo à norma de onde vem o número (ou deixar, se não vem de lei).',
      [...M.campos.values()].filter(c => (c.tipo === 'saída' || c.tipo === 'situação') && /^(calc|st)-/.test(c.id) && !V[c.id] && c.escritoPor.size)
          .map(c => ({ texto: `${c.id} (${c.nomeAba})`, onde: c.rotulo, campo: c.id })), 'info');
    // 7. código
    g('ids', 'Código: ids usados que não existem em nenhuma tela', 'Corrigir o id no código ou criar o elemento.',
      M.trechos.flatMap(t => t.idsInexistentes.map(id => ({ texto: `$('${id}')`, onde: `${t.arquivo}:${t.linha} (${t.nome})`, fn: t.chave }))), 'alta');
    g('entradas', 'Código: entradas da tela que nenhum código lê', 'Normal para textos descritivos (vão só para o projeto e o relatório impresso); se for um número, ligar ao cálculo ou tirar da tela.',
      [...M.campos.values()].filter(c => c.tipo === 'entrada' && !c.lidoPor.size && !c.escritoPor.size && /^inp-/.test(c.id))
          .map(c => ({ texto: `${c.id} (${c.nomeAba})`, onde: c.rotulo, campo: c.id })), 'info');
    const todoCodigo = M.fontes.map(f => f.texto).join('\n') + '\n' + (M.htmlIndex || '');
    g('funcoes', 'Código: funções que ninguém chama', 'Confira e apague se for sobra (pode ser chamada pelo HTML, por eventos ou por outra página).',
      M.trechos.filter(t => !t.solto && t.grupo !== 'leis' && !t.chamadoPor.size && /^(?:async\s+)?function\b/.test(t.corpo)
          && !/^[A-Z][A-Z0-9_]+$/.test(t.nome)                         // MAIÚSCULAS: chamadas pelos arquivos de dados gerados (CAMADA, CENSO_SETORES)
          && !new RegExp(`['"\`]${t.nome}['"\`]|on\\w+="[^"]*\\b${t.nome}\\(`).test(todoCodigo))
          .map(t => ({ texto: t.nome, onde: `${t.arquivo}:${t.linha}`, fn: t.chave })), 'info');
    if (M.ctxInvertidos.length) {
        g('ctx-ordem', 'Fluxo entre abas: leitura antes da escrita (ctx)', 'Ajustar ordemCalculo em aba.js para a aba que escreve rodar antes da que lê.',
          M.ctxInvertidos.map(x => ({ texto: `ctx.${x.chave} lido por ${x.leitor} antes de ${x.escritores.join(', ')}`, onde: 'Fluxo das abas', ctx: x.chave })), 'alta');
    }
    if (FALHAS_ADMIN.length) g('falhas', 'Arquivos que não carregaram nesta página', 'Conferir o caminho ou o erro do arquivo.', FALHAS_ADMIN.map(f => ({ texto: f, onde: '' })), 'alta');
    return grupos;
}
const rotuloDoCampo = (M, id) => { const c = M.campos.get(id); return c ? `${c.nomeAba}: ${c.rotulo || id}` : id; };

/* formatação Markdown (relatório inteiro ou um grupo só) */
const grupoMarkdown = g => [`## ${g.titulo} (${g.itens.length})`, `Ação: ${g.acao}`, '', ...g.itens.map(i => `- ${i.texto}${i.onde ? ` — ${i.onde}` : ''}`), ''].join('\n');
function relatorioMarkdown(M, grupos, versao) {
    const total = grupos.reduce((s, g) => s + g.itens.length, 0);
    return [`# Relatório de correções e ajustes — UP! ${versao} (${M.cidade})`, `Gerado em ${new Date().toLocaleString('pt-BR')} pela página /admin (análise do código-fonte e das leis; aproximada).`,
        `${total} item(ns) em ${grupos.length} grupo(s). Para aplicar no VS Code: peça ao agente "aplique o relatório de correções" com este texto.`, '',
        ...grupos.map(grupoMarkdown)].join('\n');
}

return { semAcento, montarModelo, alcance, recuosPorTexto, relatorioDeCorrecoes, relatorioMarkdown, grupoMarkdown };
})();
