/* UP! Urban Planning — LEITURA DAS TABELAS: ferramentas usadas pelos leitores de cada cidade (leis/<cidade>/tabelas.js)
   As tabelas da lei chegam como cópia fiel das abas da planilha (dados/<cidade>/*.js, TABELAS["NOME_DA_ABA"]).
   Aqui ficam: localizar colunas pelo nome, separar linhas de dados e notas, ler números, avisar quando algo não pôde
   ser lido (sem derrubar o sistema) e montar estruturas comuns (por bairro, artigos de lei). Não precisa alterar. */
'use strict';

/* =========================================================
   FERRAMENTAS DE LEITURA (não precisa alterar)
   ========================================================= */
const AVISOS_TABELAS = [];
const ascii = s => semAcento(String(s ?? '')).replace(/[^\x00-\x7F]/g, '');        // "ÁREA (m²)" -> "AREA (m)"
const espaco = s => String(s ?? '').replace(/\s+/g, ' ').trim();
const linhasDe = s => String(s ?? '').split(/\r\n|\r|\n/);
const mapValores = (o, f) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)]));
const ordenar = chaves => [...chaves].sort((a, b) => { const x = ascii(a.toUpperCase()), y = ascii(b.toUpperCase()); return x < y ? -1 : x > y ? 1 : 0; });

/* número da tabela: "1.234,5" / "25%" / "0,4" -> 1234.5 / 25 / 0.4 (texto ilegível = erro com o valor) */
function numTab(s) {
    const t = String(s ?? '').trim().replace(/%/g, '').replace(/\./g, '').replace(/,/g, '.');
    const v = Number(t);
    if (t === '' || !Number.isFinite(v)) throw new Error(`valor numérico ilegível: "${s}"`);
    return v;
}

/* Abre a aba: localiza as colunas de COLUNAS e separa linhas de dados e a linha de notas de rodapé ("(1) ...") */
function abrir(aba) {
    const t = (window.TABELAS || {})[aba];
    if (!t) throw new Error(`aba "${aba}" não encontrada (confira a aba na planilha da cidade e rode ferramentas/gerar_dados.py: o arquivo dados/<cidade>/${aba}.js não foi carregado)`);
    const cab = t.colunas.map(c => espaco(ascii(c)).toUpperCase());
    const col = {}, usadas = [];
    for (const [nome, prefixo] of Object.entries(COLUNAS[aba] || {})) {
        if (typeof prefixo === 'number') { col[nome] = prefixo; usadas.push(prefixo); continue; }      // coluna pela posição
        const alvo = espaco(ascii(prefixo)).toUpperCase();
        const i = cab.findIndex((c, k) => c.startsWith(alvo) && !usadas.includes(k));
        if (i < 0) throw new Error(`coluna "${prefixo}" não encontrada. Colunas da aba: ${t.colunas.filter(Boolean).map(espaco).join(' | ')}`);
        col[nome] = i;
        usadas.push(i);
    }
    const ehNota = r => String(r[0] ?? '').trimStart().startsWith('(');
    return {
        colunas: t.colunas, col,
        cel: (r, nome) => String(r[col[nome]] ?? ''),
        todas: t.linhas,                                                            // todas as linhas abaixo do cabeçalho
        linhas: t.linhas.filter(r => String(r[0] ?? '').trim() && !ehNota(r)),     // linhas de dados
        notas: (t.linhas.find(ehNota) || [''])[0]                                  // texto da linha de notas
    };
}
/* "(1) texto\n(2) texto" -> { 1: 'texto', 2: 'texto' } */
function notasDaLinha(texto) {
    const out = {};
    linhasDe(texto).forEach(l => { const m = l.match(/^\s*\((\d+)\)\s*(.+)/); if (m) out[+m[1]] = m[2].trim(); });
    return out;
}
const semPontoFinal = t => t.replace(/\.+$/, '');

/* Executa um leitor; se a tabela tiver problema, registra o aviso e devolve o valor vazio (o sistema continua) */
function ler(aba, vazio, leitor) {
    try { return leitor(); } catch (e) {
        AVISOS_TABELAS.push(`${aba}: ${e.message}`);
        console.error(`Tabela ${aba}:`, e);
        return vazio;
    }
}
/* Aviso no topo da página quando alguma tabela não pôde ser lida (main.js) */
function mostrarAvisosTabelas() {
    if (!AVISOS_TABELAS.length) return;
    const box = document.createElement('div');
    box.id = 'avisos-tabelas';
    box.className = 'no-print bg-red-50 border border-red-300 text-red-800 rounded-xl p-3 text-xs space-y-1';
    box.innerHTML = '<p class="font-bold"><i class="fa-solid fa-triangle-exclamation mr-1"></i>Problema na leitura das tabelas da lei (planilha de tabelas da cidade). '
        + 'As verificações que dependem delas ficam sem dados até a planilha ser corrigida e o gerador rodar de novo:</p>'
        + AVISOS_TABELAS.map(a => `<p>• ${escHtml(a)}</p>`).join('');
    document.querySelector('main').prepend(box);
}

/* ---------- estruturas comuns aos leitores */
/* { BAIRRO: { campo: valor } } com os campos do leitor */
function porBairro(aba, campos) {
    const T = abrir(aba), dados = {};
    T.linhas.forEach(r => { dados[T.cel(r, 'bairro').trim().toUpperCase()] = r; });
    return Object.fromEntries(ordenar(Object.keys(dados)).map(b =>
        [b, Object.fromEntries(Object.entries(campos).map(([c, conv]) => [c, conv(T.cel(dados[b], c))]))]));
}
const texto = v => v.trim();

/* "Art. 107 - ...\nCódigo de Obras" -> ['Art. 107 - ...', 'Código de Obras'] (última linha que não é item nem artigo = fonte) */
function artigoEFonte(txt) {
    const ls = linhasDe(String(txt).trim()).map(l => l.trimEnd());
    if (ls.length > 1 && !/^\s*(\d+\s*-|art\.)/i.test(ls[ls.length - 1])) return [ls.slice(0, -1).join('\n').trim(), ls[ls.length - 1].trim()];
    return [ls.join('\n').trim(), ''];
}
function linhasDaAba(aba) {                                          // todas as linhas, inclusive a 1ª (não há cabeçalho)
    const t = (window.TABELAS || {})[aba];
    if (!t) throw new Error(`aba "${aba}" não encontrada (confira a aba na planilha da cidade e rode ferramentas/gerar_dados.py: o arquivo dados/<cidade>/${aba}.js não foi carregado)`);
    return [t.colunas, ...t.linhas];
}
const textoDaAba = aba => linhasDaAba(aba).map(r => r.filter(c => String(c).trim()).join(' ').trim()).filter(Boolean);
const fonteDoArtigo = artigo => { const m = String(artigo).match(/^\s*Art\.\s*(\d+)/i); return 'Código de Obras' + (m ? `, Art. ${m[1]}` : ''); };
const itemDoArtigo = (linhas, n) => linhas.find(l => new RegExp(`^${n}\\s*[-–]`).test(l.trim())) || '';
const fracaoDe = txt => {                                            // "1/7" -> 1/7 • "0,14" -> 0.14 • "14%" -> 0.14
    const t = String(txt).trim(), f = t.match(/^(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)$/);
    if (f) return numTab(f[1]) / numTab(f[2]);
    return /%$/.test(t) ? numTab(t) / 100 : numTab(t);
};
