/* UP! Urban Planning — projeto .jsk (salvar / abrir) */
'use strict';

/* =========================================================
   PROJETO .JSK (salvar / abrir)
   Arquivo de texto (JSON) com todos os campos; o que não é campo (ex.: camada do mapa) cada aba acrescenta
   pelos momentos salvarProjeto / carregarCampos / carregarProjeto (nucleo/sistema.js)
   ========================================================= */
const JSK_APP = 'UP! Urban Planning', JSK_FORMATO = 1, JSK_VERSAO = (typeof VERSAO_UP !== 'undefined' && VERSAO_UP) || '3.73';
const JSK_APPS_ANTIGOS = ['UrbViab JSK'];                     // projetos salvos antes da troca de nome continuam abrindo
const JSK_TIPOS = [{ description: 'Projeto UP! Urban Planning', accept: { 'application/octet-stream': ['.jsk'] } }];
let jskHandle = null, jskNome = '', snapshotSalvo = '', alterado = false;

/* Migrações centralizadas de projetos .jsk antigos (executadas antes de preencher o DOM) */
const MIGRACOES_JSK = [
    p => {
        if ('inp-lazer-descoberta' in p.campos && !('inp-lazer-ocupada' in p.campos)) {
            p.campos['inp-lazer-ocupada'] = p.campos['inp-lazer-descoberta'];
        }
    }
];
function migrarProjeto(p) {
    MIGRACOES_JSK.forEach(fn => fn(p));
    return p;
}

function coletarCampos() {
    const campos = {};
    // campos de consulta (data-nao-salvar, ex.: busca da aba CATEGORIA DE USO) não vão para o projeto
    document.querySelectorAll('main input[id]:not([data-nao-salvar]), main select[id]').forEach(el => {
        if (el.type !== 'file') campos[el.id] = el.value;
    });
    return campos;
}
const snapshotAtual = () => JSON.stringify(coletarCampos()) + '|' + chamar('assinatura').join('|');      // assinatura: ex.: mapa

function atualizarStatusJsk() {
    const el = $('jsk-status');
    if (!el) return;
    el.textContent = (jskNome || 'Projeto sem nome') + (alterado ? ' • alterações não salvas' : (jskNome ? ' • salvo' : ''));
    el.title = el.textContent;
    const btn = $('btn-salvar');                                  // em tela menor o texto some: o ponto no Salvar avisa
    btn.classList.toggle('pendente', alterado);
    btn.title = `${el.textContent}
Salvar uma cópia do projeto, com data e hora no nome (Ctrl+S) • Shift+clique = regravar o mesmo arquivo`;
}
function verificarAlteracao() {
    if (!ready) return;
    const novo = snapshotAtual() !== snapshotSalvo;
    if (novo !== alterado) { alterado = novo; atualizarStatusJsk(); }
}
window.addEventListener('beforeunload', e => { if (alterado) { e.preventDefault(); e.returnValue = ''; } });

function aviso(msg, ms = 2800) {
    const t = document.createElement('div');
    t.className = 'no-print fixed bottom-4 right-4 max-w-sm bg-[#1B2E24] text-white text-xs font-semibold px-4 py-2.5 rounded-lg shadow-lg border border-emerald-500/40 z-[2000]';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), ms);
}
/* Aviso com um botão de ação (ex.: "Ver no Imóvel"); some ao clicar ou depois de ms */
function avisoAcao(msg, rotulo, fn, ms = 10000) {
    document.querySelectorAll('.aviso-acao').forEach(e => e.remove());
    const t = document.createElement('div');
    t.className = 'aviso-acao no-print fixed bottom-16 right-4 max-w-md bg-[#1B2E24] text-white text-xs font-semibold px-4 py-3 rounded-lg shadow-lg border border-emerald-500/40 z-[2000] flex items-center gap-3';
    t.innerHTML = `<span></span><button type="button" class="shrink-0 bg-emerald-500 hover:bg-emerald-400 text-[#10231A] font-extrabold rounded-md px-3 py-1.5"></button>`;
    t.firstChild.textContent = msg;
    t.lastChild.textContent = rotulo;
    t.lastChild.onclick = () => { t.remove(); fn(); };
    document.body.appendChild(t);
    setTimeout(() => t.remove(), ms);
}

const abaAtiva = () => (document.querySelector('.tab-content:not(.hidden)') || {}).id || 'tab-basico';

function nomeSugerido() {
    const limpa = s => semAcento(s).replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, '');
    const nome = [limpa($('inp-projeto').value), limpa($('inp-inscricao').value)].filter(Boolean).join('_');
    return (nome || 'projeto') + '.jsk';
}
/* Cópia: nome do projeto aberto + data e hora (PROJETO_2026-10-21_1430.jsk; o carimbo anterior sai); projeto novo: nome sugerido */
function nomeDaCopia() {
    if (!jskNome) return nomeSugerido();
    const d = new Date(), p = n => String(n).padStart(2, '0');
    const carimbo = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`;
    return jskNome.replace(/\.jsk$/i, '').replace(/_\d{4}-\d{2}-\d{2}_\d{4}$/, '') + '_' + carimbo + '.jsk';
}

function montarProjeto() {
    const proj = {
        app: JSK_APP, formato: JSK_FORMATO, versao: JSK_VERSAO,
        salvoEm: new Date().toISOString(),
        aba: abaAtiva(),
        campos: coletarCampos()
    };
    chamar('salvarProjeto', proj);                          // o que não é campo do formulário (ex.: mapa, aba Imóvel)
    return proj;
}

/* Grava no arquivo escolhido. Arquivo aberto pelo botão Abrir só tem permissão de leitura: pede a de escrita */
async function gravarNoArquivo(handle, blob) {
    if (handle.queryPermission && await handle.queryPermission({ mode: 'readwrite' }) !== 'granted'
        && await handle.requestPermission({ mode: 'readwrite' }) !== 'granted') throw new DOMException('Permissão de escrita negada', 'NotAllowedError');
    const w = await handle.createWritable();
    try { await w.write(blob); await w.close(); }
    catch (err) { try { await w.abort(); } catch (e) { /* já fechado */ } throw err; }
}

/* Salvar: grava uma CÓPIA (arquivo novo, nome com data e hora, na pasta do projeto aberto): o arquivo anterior fica.
   sobrescrever (Shift+clique / Ctrl+Shift+S): regrava o mesmo arquivo */
async function salvarProjeto(sobrescrever = false) {
    let blob;
    try {
        // arredonda números a 9 casas (< 1 mm nas coordenadas): medidas idênticas ao reabrir, arquivo enxuto
        const texto = JSON.stringify(montarProjeto(), (k, v) => typeof v === 'number' ? Math.round(v * 1e9) / 1e9 : v);
        blob = new Blob([texto], { type: 'application/octet-stream' });
    } catch (err) {
        console.error(err);
        alert('Não foi possível montar o projeto para salvar: ' + (err && err.message || err));
        return;
    }
    let gravado = false, falha = null;
    const nome = sobrescrever ? (jskNome || nomeSugerido()) : nomeDaCopia();

    if (window.showSaveFilePicker) {
        // Sobrescrever: regrava o mesmo arquivo. Se não der (permissão, arquivo bloqueado/em rede), pede o arquivo de novo
        if (jskHandle && sobrescrever) {
            try { await gravarNoArquivo(jskHandle, blob); gravado = true; }
            catch (err) { console.warn('Salvar no mesmo arquivo falhou:', err); falha = err; }
        }
        if (!gravado) {
            try {
                const opcoes = { suggestedName: nome, types: JSK_TIPOS };
                if (jskHandle) opcoes.startIn = jskHandle;            // abre na pasta do projeto aberto
                const h = await window.showSaveFilePicker(opcoes);
                await gravarNoArquivo(h, blob);
                jskHandle = h; gravado = true;
            } catch (err) {
                if (err && err.name === 'AbortError') return;      // usuário cancelou
                console.warn('Salvar como falhou:', err); falha = err;
            }
        }
        if (gravado) jskNome = jskHandle.name;
        else jskHandle = null;
    }
    if (!gravado) {
        jskNome = nome;
        baixarArquivo(blob, jskNome);
    }
    snapshotSalvo = snapshotAtual();
    alterado = false;
    atualizarStatusJsk();
    if (gravado || !falha) aviso((gravado ? 'Projeto salvo: ' : 'Projeto baixado: ') + jskNome);
    else aviso(`Não foi possível gravar direto no arquivo (${falha.name || 'erro'}). O projeto foi baixado como ${jskNome} na pasta de downloads.`, 7000);
}

async function carregarProjeto(texto, handle, nomeArq) {
    let p;
    try { p = JSON.parse(texto); } catch (e) { p = null; }
    if (!p || (p.app !== JSK_APP && !JSK_APPS_ANTIGOS.includes(p.app)) || typeof p.campos !== 'object') {
        alert('Este arquivo não é um projeto válido do UP! Urban Planning.');
        return;
    }
    if (p.formato > JSK_FORMATO && !confirm('Este projeto foi salvo numa versão mais nova do sistema. Alguns dados podem não ser carregados. Continuar?')) return;

    // campos renomeados / migrações centralizadas (projetos antigos)
    migrarProjeto(p);

    // campos que o arquivo não traz (projetos de versões anteriores) começam vazios: nada fica do projeto anterior
    document.querySelectorAll('main input[id]:not([data-nao-salvar]), main select[id]').forEach(el => {
        if (el.type !== 'file' && !(el.id in p.campos)) el.value = '';
    });
    // campos de texto, números e listas
    for (const [id, v] of Object.entries(p.campos)) {
        const el = document.getElementById(id);
        if (!el || el.type === 'file') continue;
        el.value = el.dataset.mask ? numeroAntigo(v) : v;          // projetos antigos: campos com máscara eram número puro ("18.00")
    }
    chamar('carregarCampos', p.campos);                // cada aba: migrações de projetos antigos e listas próprias
    reaplicarMascaras();
    document.querySelectorAll('.custom-select-container').forEach(box => {
        const sel = box.querySelector('select');
        const opt = sel.options[sel.selectedIndex];
        box.querySelector('.custom-select-label').textContent = opt ? rotuloOpcao(opt.value, opt.textContent) : '';
    });
    validarCombos();      // projetos antigos guardavam códigos ("CENTENARIO", "R3"): viram os nomes oficiais da lista

    openTab(abaDoId(p.aba) ? p.aba : ABAS_CADASTRO[0].id);     // aba que não existe neste cliente: abre a primeira
    calcularTudo();

    await chamarEmSequencia('carregarProjeto', p);    // ex.: mapa do projeto (aba Imóvel)
    preencherImpressao();

    jskHandle = handle || null;
    jskNome = (handle && handle.name) || nomeArq || '';
    snapshotSalvo = snapshotAtual();
    alterado = false;
    atualizarStatusJsk();
    aviso('Projeto carregado' + (jskNome ? ': ' + jskNome : ''));
}

async function abrirProjeto() {
    if (alterado && !confirm('Há alterações não salvas. Abrir outro projeto mesmo assim?')) return;
    if (window.showOpenFilePicker) {
        try {
            const [handle] = await window.showOpenFilePicker({ types: JSK_TIPOS, multiple: false });
            const file = await handle.getFile();
            await carregarProjeto(await file.text(), handle, file.name);
            return;
        } catch (err) {
            if (err && err.name === 'AbortError') return;
        }
    }
    $('jsk-file-input').click();
}

$('jsk-file-input').addEventListener('change', async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (file) await carregarProjeto(await file.text(), null, file.name);
});
$('btn-abrir').addEventListener('click', abrirProjeto);
// Salvar / Ctrl+S: cópia nova • Shift+clique / Ctrl+Shift+S: regrava o mesmo arquivo
$('btn-salvar').addEventListener('click', e => salvarProjeto(e.shiftKey));
document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); salvarProjeto(e.shiftKey); }
});
