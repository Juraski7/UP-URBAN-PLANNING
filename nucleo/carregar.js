/* UP! Urban Planning — CARREGAMENTO: monta o sistema a partir de cliente/cliente.js
   1. cadastro de cada aba do cliente (abas/<aba>/aba.js) e índice das tabelas da cidade (dados/<cidade>/indice.js)
   2. telas das abas, tabelas da cidade, núcleo, leis da cidade, código das abas e, por último, o início (nucleo/iniciar.js)
   Funciona aberto do disco (file://) e no servidor: só carrega arquivos .js comuns, sem instalação.
   Os arquivos de cada etapa são baixados juntos e executados na ordem da lista. */
'use strict';

/* Cadastro das abas (abas/<aba>/aba.js chama ABA): { chave, id, rotulo, icone, ordemCalculo, arquivos, estilos } */
const ABAS_CADASTRO = [];
function ABA(def) { ABAS_CADASTRO.push(def); }
let DADOS_INDICE = [];                                  // arquivos de dados/<cidade>/ (definido em dados/<cidade>/indice.js)

/* Tela da aba (abas/<aba>/tela.js): botão no menu lateral e seção no corpo da página.
   O botão fica na ordem do cliente (CLIENTE.abas); a primeira carregada (o Imóvel) começa aberta, e nucleo/iniciar.js
   troca para CLIENTE.abaInicial, quando há. */
function TELA(chave, html) {
    const aba = ABAS_CADASTRO.find(a => a.chave === chave);
    const primeira = ABAS_CADASTRO[0] === aba;
    const molde = document.createElement('template');
    molde.innerHTML = html.trim();
    const secao = molde.content.firstElementChild;
    secao.classList.toggle('hidden', !primeira);
    document.getElementById('print-sign').before(secao);
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.id = 'btn-' + aba.id;
    botao.dataset.tab = aba.id;
    botao.className = 'tab-btn' + (primeira ? ' ativa' : '');
    botao.title = aba.rotulo;                               // aparece ao passar o mouse com o menu recolhido
    botao.innerHTML = `<i class="fa-solid ${aba.icone}"></i><span class="tab-rotulo">${aba.rotulo}</span>`;
    const posicao = chave => CLIENTE.abas.indexOf(chave);
    const depois = [...document.getElementById('abas-nav').children]
        .find(b => posicao(ABAS_CADASTRO.find(x => 'btn-' + x.id === b.id).chave) > posicao(chave));
    document.getElementById('abas-nav').insertBefore(botao, depois || null);
}

/* Ordem de cálculo (dependências): o Imóvel calcula antes, porque as outras abas usam o terreno e o zoneamento */
const abasPorCalculo = () => [...ABAS_CADASTRO].sort((a, b) => (a.ordemCalculo ?? 99) - (b.ordemCalculo ?? 99));

/* Versão do sistema (a do rodapé, index.html): vai no endereço de cada arquivo carregado (?v=3.65), e o navegador busca
   os arquivos de novo a cada versão, em vez de usar os guardados (no site publicado ficam até 10 min) */
const VERSAO_UP = ((document.querySelector('footer') || {}).textContent || '').match(/Urban Planning v([\d.]+)/)?.[1] || '';
const comVersao = url => VERSAO_UP ? `${url}?v=${VERSAO_UP}` : url;

/* Arquivos do núcleo e das leis, na ordem em que precisam ser carregados */
const NUCLEO_BASE = ['utilidades.js', 'leitura.js', 'informacoes.js'];
const LEIS = ['normas.js', 'vinculos.js', 'tabelas.js', 'regras.js', 'informacoes.js'];
const NUCLEO_MEIO = ['consultas.js', 'compatibilidade.js', 'outorga.js', 'vagas.js', 'interface.js', 'normas.js', 'sistema.js'];
const NUCLEO_FIM = ['projeto.js', 'impressao.js', 'revisao_normas.js', 'iniciar.js'];

(() => {
    const carregar = srcs => new Promise((ok, erro) => {
        let faltam = srcs.length;
        if (!faltam) return ok();
        srcs.forEach(src => {
            const s = document.createElement('script');
            s.src = comVersao(src);
            s.async = false;                                    // baixa em paralelo, executa na ordem da lista
            s.onload = () => { if (--faltam === 0) ok(); };
            s.onerror = () => erro(new Error('arquivo não encontrado: ' + src));
            document.head.appendChild(s);
        });
    });
    const estilo = href => {
        const l = document.createElement('link');
        l.rel = 'stylesheet';
        l.href = comVersao(href);
        document.getElementById('estilo-impressao').before(l);  // antes do print.css: a impressão continua valendo por cima
    };
    const falha = msg => {
        const box = document.createElement('div');
        box.className = 'bg-red-50 border border-red-300 text-red-800 rounded-xl p-3 text-sm font-bold';
        box.textContent = 'Não foi possível montar o sistema: ' + msg + '. Confira cliente/cliente.js e as pastas abas/, dados/ e leis/.';
        document.querySelector('main').prepend(box);
        console.error(msg);
    };

    const cidade = CLIENTE.cidade;
    const abas = ['imovel', ...CLIENTE.abas.filter(a => a !== 'imovel')];          // Imóvel: obrigatória e carregada primeiro
    carregar([...abas.map(a => `abas/${a}/aba.js`), `dados/${cidade}/indice.js`])
        .then(() => {
            ABAS_CADASTRO.forEach(a => (a.estilos || []).forEach(css => estilo(`abas/${a.chave}/${css}`)));
            return carregar([
                ...ABAS_CADASTRO.map(a => `abas/${a.chave}/tela.js`),
                ...DADOS_INDICE.map(f => `dados/${cidade}/${f}`),
                ...NUCLEO_BASE.map(f => `nucleo/${f}`),
                ...LEIS.map(f => `leis/${cidade}/${f}`),
                ...NUCLEO_MEIO.map(f => `nucleo/${f}`),
                ...abasPorCalculo().flatMap(a => a.arquivos.map(f => `abas/${a.chave}/${f}`)),
                ...NUCLEO_FIM.map(f => `nucleo/${f}`)
            ]);
        })
        .catch(e => falha(e.message));
})();
