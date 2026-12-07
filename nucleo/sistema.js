/* UP! Urban Planning — SISTEMA: liga as abas entre si
   Cada aba informa o que faz em cada momento com MODULO('chave', { ... }). Momentos (todos opcionais):
     iniciar()              ao abrir o sistema, antes do primeiro cálculo
     pronto()               depois do primeiro cálculo
     calcular(ctx)          recálculo; lê e grava no contexto ctx (o Imóvel põe o terreno e o zoneamento, o Empreendimento
                            põe área construída e UHs...) e devolve a lista de pendências da aba
     concluir(ctx)          segunda passada, com o contexto de todas as abas (ex.: compatibilidade locacional do Imóvel)
     aoAbrir()              quando o usuário abre a aba
     aoAtualizarPendencias(itens)   depois de montar o menu PENDÊNCIAS (ex.: resumo do Empreendimento)
     carregarCampos(campos) ao abrir um projeto .jsk, depois de preencher os campos (migrações, listas da aba)
     carregarProjeto(p)     ao abrir um projeto, depois do primeiro cálculo (pode ser assíncrono: mapa)
     salvarProjeto(proj)    acrescenta ao projeto o que não é campo do formulário (ex.: camada do mapa)
     assinatura()           texto que muda quando há alteração fora dos campos (ex.: mapa), para "alterações não salvas"
     preencherImpressao(), prepararImpressao(), ajustarImpressao(), aposImpressao(), tituloImpressao()
   As abas são chamadas na ordem de cálculo (ordemCalculo em abas/<aba>/aba.js). */
'use strict';

const MODULOS = {};
function MODULO(chave, acoes) { MODULOS[chave] = Object.assign(MODULOS[chave] || {}, acoes); }
// chama a ação em todas as abas que a têm; devolve os resultados na ordem de cálculo
const chamar = (acao, ...args) => abasPorCalculo().map(a => (MODULOS[a.chave] || {})[acao]).filter(Boolean).map(f => f(...args));
async function chamarEmSequencia(acao, ...args) {
    for (const a of abasPorCalculo()) { const f = (MODULOS[a.chave] || {})[acao]; if (f) await f(...args); }
}
const abaDoId = id => ABAS_CADASTRO.find(a => a.id === id);

/* =========================================================
   RECÁLCULO
   ========================================================= */
/* Recalcula no máximo 1x por quadro de animação, por mais eventos que cheguem */
let pending = false;
function schedule() {
    if (pending) return;
    pending = true;
    const rodar = () => { pending = false; calcularTudo(); verificarAlteracao(); };
    if (document.hidden) setTimeout(rodar, 0);
    else requestAnimationFrame(rodar);
}
/* Número de UHs compartilhado entre todas as abas: preencher ou alterar qualquer um atualiza todos os outros */
const CAMPOS_UHS = ['inp-uhs', 'inp-uhs-imovel', 'inp-pop-uhs', 'inp-pe-uhs', 'cu-uhs'];
function sincronizarUhs(valor, origemId = '') {
    const limpo = String(valor ?? '').trim();
    CAMPOS_UHS.forEach(id => {
        if (id === origemId) return;
        const el = $(id);
        if (el && el.value !== limpo) el.value = limpo;
    });
    if (origemId !== 'inp-uhs' && typeof renderPlantaNoQuadro === 'function') renderPlantaNoQuadro();
    if (origemId !== 'cu-uhs' && typeof renderCategoriasUso === 'function') renderCategoriasUso();
}
document.addEventListener('input', e => {
    const t = e.target;
    if (CAMPOS_UHS.includes(t.id)) {
        sincronizarUhs(t.value, t.id);
        schedule();
        return;
    }
    if (!t.matches('input:not([data-mask])') || t.type === 'search' || t.type === 'range' || t.type === 'color'
        || t.closest('#camadas-painel, #dlg-desenho, #tab-categoria, #tab-vagas')) return;
    schedule();
});

function calcularTudo() {
    const ctx = {}, itens = [];
    ['calcular', 'concluir'].forEach(fase => chamar(fase, ctx).forEach(lista => { if (Array.isArray(lista)) itens.push(...lista); }));
    atualizarPendencias(itens);
}

/* =========================================================
   PENDÊNCIAS (menu do cabeçalho)
   Itens: { id: bloco, inp: campo para focar, s: estado, nome, rot?: rótulo do aviso }
   ========================================================= */
let lastPendKey = '';
const rotuloPendencia = p => p.s === 'warn' ? (p.rot || (p.nome.includes('OODC') ? 'REQUER OODC' : 'COMPENSAR')) : 'REPROVADO';
function atualizarPendencias(itens) {
    const pend = itens.filter(i => i.s === 'fail' || i.s === 'warn');
    const semDados = itens.filter(i => i.s === 'na');
    txt('badge-pendencias-count', String(pend.length));

    const key = itens.map(p => p.id + p.nome + p.s).join('|');
    if (key === lastPendKey) return;          // evita re-render desnecessário
    lastPendKey = key;

    const pl = (n, s, p) => `${n} ${n === 1 ? s : p}`;
    $('list-pendencias-items').innerHTML = pend.length === 0
        ? (semDados.length
            ? `<div class="p-4 text-center text-slate-600 font-semibold bg-slate-50"><i class="fa-solid fa-circle-info text-lg mb-1 block"></i>Nenhuma não conformidade até agora.<br>${pl(semDados.length, 'item ainda sem dados', 'itens ainda sem dados')}.</div>`
            : `<div class="p-4 text-center text-emerald-700 font-semibold bg-emerald-50"><i class="fa-solid fa-circle-check text-lg mb-1 block"></i>Nenhuma pendência encontrada!</div>`)
        : pend.map(p => `
            <button type="button" data-goto="${p.id}" data-input="${p.inp}" class="w-full grid grid-cols-2 items-center p-2.5 hover:bg-slate-50 transition text-center group">
                <span class="font-bold text-slate-800 group-hover:text-[#8D4222] px-1">${escHtml(p.nome)}</span>
                <div class="flex justify-center items-center"><span class="status-badge-fixed st-${p.s}" style="font-size:10px">${ICON[p.s]} ${rotuloPendencia(p)}</span></div>
            </button>`).join('');
    chamar('aoAtualizarPendencias', itens);
}
