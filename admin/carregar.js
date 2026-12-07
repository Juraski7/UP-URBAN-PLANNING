/* UP! — ADMINISTRAÇÃO: carrega o sistema só para LER (nada roda como na tela do usuário).
   • As abas do cliente (cliente/cliente.js) e o cadastro de cada uma (aba.js): os ABA() e TELA() daqui só guardam o que recebem.
   • O núcleo de utilidades e de leitura, os dados da planilha e as leis da cidade (normas, vínculos, tabelas, regras, textos dos
     botões "i"), e a leitura das regras de recuo em texto (abas/empreendimento/recuos.js: lerCondicao, lerValor).
   • O código-fonte de cada arquivo (fetch), para a análise (analise.js): núcleo, leis, abas e o gerador de vagas e blocos.
   Carregamento paralelizado em lotes independentes para abrir rápido; arquivo novo no sistema entra sozinho. */
'use strict';

// o que o sistema espera achar (o resto da administração fica dentro de ADM_CARGA, ADM_ANALISE e da função de admin.js)
let DADOS_INDICE = [];                                       // dados/<cidade>/indice.js preenche
const ABAS_ADMIN = [], TELAS_ADMIN = {}, FALHAS_ADMIN = [];
function ABA(def) { ABAS_ADMIN.push(def); }
function TELA(chave, html) { TELAS_ADMIN[chave] = html; }
const VERSAO_UP = '', comVersao = u => u;                    // usados por algumas telas (molduras)

const ADM_CARGA = (() => {
const RAIZ = '../';
let scriptsCarregados = false, cacheListaArquivos = null, cacheCidade = '';

const script = src => new Promise(ok => {
    const s = document.createElement('script');
    s.src = RAIZ + src;
    s.onload = () => ok(true);
    s.onerror = () => { FALHAS_ADMIN.push(src); ok(false); };
    document.head.appendChild(s);
});
const scriptsSerie = async lista => { for (const f of lista) await script(f); };
const scriptsParalelo = lista => Promise.all(lista.map(script));
async function textoDe(f) {
    try { const r = await fetch(RAIZ + f, { cache: 'no-store' }); return r.ok ? await r.text() : null; } catch (e) { return null; }
}
// erro de um arquivo do sistema ao carregar: anotado (vai para o relatório), a página segue
window.addEventListener('error', e => { if (e.filename) FALHAS_ADMIN.push(`${e.filename.replace(location.origin, '')}:${e.lineno} ${e.message}`); });

/* Lê apenas os textos-fonte atualizados (usado na carga inicial e no botão Recarregar análise) */
async function lerFontes(arquivos) {
    const fontes = await Promise.all(arquivos.map(async a => ({ ...a, texto: await textoDe(a.arquivo) })));
    return {
        fontes: fontes.filter(f => f.texto != null),
        faltando: fontes.filter(f => f.texto == null).map(f => f.arquivo)
    };
}

/* Devolve { cidade, abas, fontes: [{ arquivo, grupo, texto }], faltando, htmlIndex } */
async function carregarSistema() {
    if (scriptsCarregados && cacheListaArquivos) {
        const [{ fontes, faltando }, htmlIndex] = await Promise.all([lerFontes(cacheListaArquivos), textoDe('index.html')]);
        return { cidade: cacheCidade, abas: ABAS_ADMIN, fontes, faltando, htmlIndex: htmlIndex || '' };
    }
    // Lote 1: cliente + núcleo base + leitura paralela de carregar.js e index.html
    const pCarregarJs = textoDe('nucleo/carregar.js');
    const pHtmlIndex = textoDe('index.html');
    await Promise.all([
        script('cliente/cliente.js'),
        scriptsSerie(['nucleo/utilidades.js', 'nucleo/leitura.js'])
    ]);
    const cidade = CLIENTE.cidade;
    cacheCidade = cidade;
    const carregarJs = (await pCarregarJs) || '';
    const lista = nome => { const m = carregarJs.match(new RegExp(`const ${nome} = \\[([^\\]]*)\\]`)); return m ? [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]) : []; };
    const leis = lista('LEIS'), nucleo = [...lista('NUCLEO_BASE'), ...lista('NUCLEO_MEIO'), ...lista('NUCLEO_FIM'), 'carregar.js'];

    // Lote 2: cadastros das abas + índice dos dados + index do gerador (em paralelo)
    const pGeradorIdx = CLIENTE.abas.includes('implantacao') ? textoDe('abas/implantacao/gerador/index.html') : Promise.resolve('');
    await Promise.all([
        scriptsParalelo(CLIENTE.abas.map(a => `abas/${a}/aba.js`)),
        script(`dados/${cidade}/indice.js`)
    ]);
    ABAS_ADMIN.sort((a, b) => CLIENTE.abas.indexOf(a.chave) - CLIENTE.abas.indexOf(b.chave));

    // Monta lista de código-fonte e já inicia os fetch enquanto telas e dados carregam
    const arquivos = [
        ...nucleo.map(f => ({ arquivo: `nucleo/${f}`, grupo: 'núcleo' })),
        ...leis.map(f => ({ arquivo: `leis/${cidade}/${f}`, grupo: 'leis' })),
        ...ABAS_ADMIN.flatMap(a => ['aba.js', 'tela.js', ...a.arquivos].map(f => ({ arquivo: `abas/${a.chave}/${f}`, grupo: 'aba ' + a.chave, aba: a.chave })))
    ];
    const geradorIdx = (await pGeradorIdx) || '';
    if (geradorIdx) {
        [...geradorIdx.matchAll(/'(js\/[\w-]+\.js)'/g)].forEach(m => arquivos.push({ arquivo: `abas/implantacao/gerador/${m[1]}`, grupo: 'gerador', aba: 'implantacao' }));
    }
    cacheListaArquivos = arquivos;
    const pFontes = lerFontes(arquivos);

    // Lote 3: telas das abas + planilhas de dados (em paralelo)
    await Promise.all([
        scriptsParalelo(ABAS_ADMIN.map(a => `abas/${a.chave}/tela.js`)),
        scriptsParalelo(DADOS_INDICE.map(f => `dados/${cidade}/${f}`))
    ]);

    // Lote 4: leis (em série, preservando ordem) + recuos.js
    await scriptsSerie([...leis.map(f => `leis/${cidade}/${f}`), 'abas/empreendimento/recuos.js']);
    scriptsCarregados = true;

    const [{ fontes, faltando }, htmlIndex] = await Promise.all([pFontes, pHtmlIndex]);
    return { cidade, abas: ABAS_ADMIN, fontes, faltando, htmlIndex: htmlIndex || '' };
}

return { carregarSistema, textoDe };
})();
