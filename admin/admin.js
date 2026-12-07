/* UP! — ADMINISTRAÇÃO: interface simples, rápida (renderização sob demanda) e interativa.
   • Busca global (Ctrl+K), badges no menu, cartões de resumo e links clicáveis em todas as seções.
   • Sincronização com location.hash (Voltar/Avançar do navegador) e com o rascunho da revisão em tempo real (storage). */
'use strict';

(() => {

let M = null, GRUPOS = [], VERSAO = '', SEC_ATUAL = 'relatorio';
let campoSel = null, fnSel = null, abaFluxoSel = null;
const PRONTAS = new Set();                                   // seções já montadas no DOM (lazy)

const el = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
const semAcento = ADM_ANALISE.semAcento;
const lerRascunho = () => { try { const r = JSON.parse(localStorage.getItem('up-vinculos-rascunho') || 'null'); return r && r.vinculos ? r.vinculos : null; } catch (e) { return null; } };
const vinculosAtuais = () => lerRascunho() || (typeof VINCULOS !== 'undefined' ? VINCULOS : {});
const trecho = k => M.porChave.get(k);
const linkTrecho = k => { const t = trecho(k); return t ? `<a href="#funcoes/${encodeURIComponent(k)}" data-fn="${esc(k)}" title="${esc(t.arquivo)}:${t.linha}">${esc(t.nome)}</a> <small>${esc(t.arquivo.replace(/^abas\//, ''))}:${t.linha}</small>` : esc(k); };
const linkCampo = id => { const c = M.campos.get(id); return `<a href="#campos/${encodeURIComponent(id)}" data-campo="${esc(id)}">${esc(id)}</a>${c ? ` <small>${esc(c.nomeAba)}${c.rotulo ? ' • ' + esc(c.rotulo) : ''}</small>` : ''}`; };
const chipCtx = k => `<span class="ctx" data-ctx="${esc(k)}" title="Ver quem escreve e quem lê ctx.${esc(k)}">ctx.${esc(k)}</span>`;
const linkNo = no => (no.startsWith('c:') ? linkCampo(no.slice(2)) : chipCtx(no.slice(2)));
const lista = (itens, f, vazio = '—') => itens.length ? `<ul>${itens.map(x => `<li>${f(x)}</li>`).join('')}</ul>` : `<p class="vazio">${vazio}</p>`;

async function copiarTexto(texto, elMsg, okTxt = 'Copiado.') {
    try {
        await navigator.clipboard.writeText(texto);
        if (elMsg) elMsg.textContent = okTxt;
    } catch (e) {
        if (elMsg) elMsg.textContent = 'Não foi possível copiar.';
    }
}

/* ---------- badges no cabeçalho e #rel-md (sempre atualizado para relatorio_correcoes.py) ---------- */
function atualizarResumoGlobal() {
    const rasc = lerRascunho();
    GRUPOS = ADM_ANALISE.relatorioDeCorrecoes(M, typeof VINCULOS !== 'undefined' ? VINCULOS : {}, rasc);
    el('rel-md').textContent = ADM_ANALISE.relatorioMarkdown(M, GRUPOS, VERSAO);

    const altas = GRUPOS.filter(g => g.nivel === 'alta').reduce((s, g) => s + g.itens.length, 0);
    const total = GRUPOS.reduce((s, g) => s + g.itens.length, 0);
    const bdRel = el('bd-relatorio');
    bdRel.hidden = !total;
    bdRel.textContent = altas ? `${altas} alta` : String(total);
    bdRel.className = 'badge' + (altas ? ' alta' : '');

    const nRev = (typeof NORMAS !== 'undefined' ? NORMAS : []).filter(n => n.situacao !== 'conferida').length;
    const bdNor = el('bd-normas');
    bdNor.hidden = !nRev;
    bdNor.textContent = String(nRev);

    el('bd-rascunho').hidden = !rasc;
    const stRv = el('rv-status');
    if (stRv) stRv.innerHTML = rasc
        ? '<span class="badge badge-rasc">Rascunho ativo</span> Alterações ainda não gravadas já entram em <b>Pendências</b>, <b>Normas</b> e <b>Campos</b>.'
        : 'Nenhuma alteração pendente no rascunho.';
}

/* ---------- 1. PENDÊNCIAS (RELATÓRIO DE CORREÇÕES) ---------- */
function itemRelatorioHtml(x) {
    let principal = esc(x.texto);
    if (x.campo) principal = `<a href="#campos/${encodeURIComponent(x.campo)}" data-campo="${esc(x.campo)}">${esc(x.texto)}</a>`;
    else if (x.fn) principal = `<a href="#funcoes/${encodeURIComponent(x.fn)}" data-fn="${esc(x.fn)}">${esc(x.texto)}</a>`;
    else if (x.norma) principal = `<a href="#normas/${encodeURIComponent(x.norma)}" data-norma="${esc(x.norma)}">${esc(x.texto)}</a>`;
    else if (x.ctx) principal = `<a href="#fluxo/${encodeURIComponent(x.ctx)}" data-ctx="${esc(x.ctx)}">${esc(x.texto)}</a>`;
    else if (x.sec) principal = `<a href="#${esc(x.sec)}" data-sec-ir="${esc(x.sec)}">${esc(x.texto)}</a>`;
    return `${principal}${x.onde ? ` <small>${esc(x.onde)}</small>` : ''}`;
}
function telaRelatorio() {
    PRONTAS.add('relatorio');
    const conta = (...ids) => GRUPOS.filter(g => ids.includes(g.id)).reduce((s, g) => s + g.itens.length, 0);
    const total = GRUPOS.reduce((s, g) => s + g.itens.length, 0);
    const cards = [
        { rot: 'Errados / Anotados', n: conta('marcados'), alvos: 'marcados', cls: conta('marcados') ? 'alta' : 'ok' },
        { rot: 'Normas a revisar', n: conta('normas'), alvos: 'normas', cls: conta('normas') ? 'media' : 'ok' },
        { rot: 'Vínculos / Recuos / Fluxo', n: conta('vinculos', 'recuos', 'ctx-ordem', 'falhas'), alvos: 'vinculos,recuos,ctx-ordem,falhas', cls: conta('vinculos', 'recuos', 'ctx-ordem', 'falhas') ? 'alta' : 'ok' },
        { rot: 'Parâmetros a confirmar', n: conta('parametros'), alvos: 'parametros', cls: conta('parametros') ? 'media' : 'ok' },
        { rot: 'Informativos / Código', n: conta('sem-norma', 'ids', 'entradas', 'funcoes'), alvos: 'ids,sem-norma,entradas,funcoes', cls: conta('ids') ? 'alta' : 'info' }
    ];
    el('sec-relatorio').innerHTML = `<h2>Pendências e ajustes <small>${total} item(ns) em ${GRUPOS.length} grupo(s) • clique em qualquer item para inspecionar</small></h2>
        <div class="kpis">${cards.map(c => `<button type="button" class="kpi-card ${c.cls}" data-ir-grupo="${c.alvos}"><div class="kpi-num">${c.n}</div><div class="kpi-rot">${c.rot}</div></button>`).join('')}</div>
        <div class="acoes">
            <button type="button" id="rel-copiar" class="principal">📋 Copiar relatório</button>
            <button type="button" id="rel-salvar">💾 Salvar .md</button>
            <input type="search" id="rel-busca" class="busca" placeholder="Filtrar pendências…">
            <button type="button" id="rel-abrir-todos">Expandir tudo</button>
            <button type="button" id="rel-fechar-todos">Recolher tudo</button>
            <span id="rel-msg" class="msg-ok"></span>
        </div>
        <div id="rel-grupos">${GRUPOS.map(g => `<details class="grupo nivel-${g.nivel}" data-gid="${esc(g.id)}" ${g.nivel === 'alta' ? 'open' : ''}>
            <summary><b>${esc(g.titulo)}</b> <span class="qtd ${g.nivel}">${g.itens.length}</span>
                <button type="button" class="btn-mini" data-copiar-grupo="${esc(g.id)}" title="Copiar só este grupo em Markdown">Copiar grupo</button></summary>
            <p class="acao"><b>Como resolver:</b> ${esc(g.acao)}</p>
            <ul>${g.itens.slice(0, 300).map(x => `<li data-rb="${esc(semAcento(x.texto + ' ' + (x.onde || '')))}">${itemRelatorioHtml(x)}</li>`).join('')}</ul>
            ${g.itens.length > 300 ? `<p class="vazio">… e mais ${g.itens.length - 300} (todos entram ao copiar ou salvar .md)</p>` : ''}</details>`).join('') || '<p class="vazio">Nenhuma pendência encontrada.</p>'}</div>`;

    const sec = el('sec-relatorio');
    el('rel-copiar').onclick = () => copiarTexto(el('rel-md').textContent, el('rel-msg'), 'Relatório copiado.');
    el('rel-salvar').onclick = async () => {
        const texto = el('rel-md').textContent;
        try {
            if (window.showSaveFilePicker) {
                const h = await showSaveFilePicker({ suggestedName: 'relatorio-correcoes.md', types: [{ description: 'Markdown', accept: { 'text/markdown': ['.md'] } }] });
                const w = await h.createWritable(); await w.write(texto); await w.close(); el('rel-msg').textContent = 'Salvo.'; return;
            }
        } catch (e) { if (e.name === 'AbortError') return; }
        const url = URL.createObjectURL(new Blob([texto], { type: 'text/markdown' }));
        const a = document.createElement('a'); a.href = url; a.download = 'relatorio-correcoes.md'; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        el('rel-msg').textContent = 'Baixado (Downloads).';
    };
    el('rel-abrir-todos').onclick = () => sec.querySelectorAll('details.grupo').forEach(d => { d.open = true; });
    el('rel-fechar-todos').onclick = () => sec.querySelectorAll('details.grupo').forEach(d => { d.open = false; });
    el('rel-busca').addEventListener('input', e => {
        const q = semAcento(e.target.value.trim());
        sec.querySelectorAll('details.grupo').forEach(d => {
            let vis = 0;
            d.querySelectorAll('li[data-rb]').forEach(li => { const ok = !q || li.dataset.rb.includes(q); li.hidden = !ok; if (ok) vis++; });
            d.hidden = !!(q && !vis);
            if (q && vis) d.open = true;
        });
    });
    sec.querySelectorAll('[data-ir-grupo]').forEach(b => b.onclick = () => {
        const ids = b.dataset.irGrupo.split(',');
        const g = ids.map(id => sec.querySelector(`details[data-gid="${id}"]`)).find(Boolean);
        if (!g) return;
        g.open = true; g.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    sec.querySelectorAll('[data-copiar-grupo]').forEach(b => b.onclick = e => {
        e.preventDefault(); e.stopPropagation();
        const grp = GRUPOS.find(x => x.id === b.dataset.copiarGrupo);
        if (grp) copiarTexto(ADM_ANALISE.grupoMarkdown(grp), el('rel-msg'), `Grupo "${grp.titulo.split('(')[0].trim()}" copiado.`);
    });
}

/* ---------- 2. REVISÃO NA TELA (o sistema com ?dev=1, abre automático) ---------- */
function telaRevisao() {
    PRONTAS.add('revisao');
    el('sec-revisao').innerHTML = `<div class="rv-barra">
            <b>Revisão campo a campo</b>
            <span id="rv-status"></span>
            <div class="rv-dir">
                <button type="button" class="btn-mini" id="rv-ver-pend">Ver pendências</button>
                <a href="../?dev=1" target="_blank" rel="noopener">Abrir em nova aba ↗</a>
            </div>
        </div>
        <iframe id="rv-moldura" title="Sistema em modo revisão de normas" src="../?dev=1"></iframe>`;
    el('rv-ver-pend').onclick = () => navegar('relatorio');
    atualizarResumoGlobal();
}

/* ---------- 3. NORMAS LEGAIS ---------- */
function telaNormas(destacarId = '') {
    PRONTAS.add('normas');
    const V = vinculosAtuais(), listaNormas = typeof NORMAS !== 'undefined' ? NORMAS : [];
    const camposDo = chave => Object.entries(V).filter(([, v]) => (v.itens || []).includes(chave)).map(([c, v]) => [c, ((v.revisao || {})[chave] || {}).situacao || 'a revisar']);
    const valor = it => { try { return typeof it.valor === 'function' ? it.valor() : ''; } catch (e) { return 'não lido'; } };
    const conf = listaNormas.filter(n => n.situacao === 'conferida').length;
    const totalItens = listaNormas.reduce((s, n) => s + (n.itens || []).length, 0);
    const pct = listaNormas.length ? Math.round((conf / listaNormas.length) * 100) : 0;

    el('sec-normas').innerHTML = `<h2>Normas legais <small>${listaNormas.length} norma(s) • leis/${esc(M.cidade)}/normas.js</small></h2>
        <div class="prog-wrap">
            <div class="prog-topo"><span><b>${conf} de ${listaNormas.length}</b> normas conferidas (${pct}%) • ${totalItens} item(ns) catalogados</span>
                <span><b>${listaNormas.length - conf}</b> pendente(s) de conferência</span></div>
            <div class="prog-barra"><span style="width:${pct}%"></span></div>
        </div>
        <div class="filtros">
            <input type="search" id="nr-busca" class="busca" placeholder="Norma, lei, artigo ou texto…">
            <div class="chips" id="nr-chips">
                <button type="button" class="chip ativo" data-nr-f="todas">Todas</button>
                <button type="button" class="chip" data-nr-f="revisar">A revisar (${listaNormas.length - conf})</button>
                <button type="button" class="chip" data-nr-f="conferidas">Conferidas (${conf})</button>
                <button type="button" class="chip" data-nr-f="sem-campo">Com item sem campo</button>
            </div>
            <button type="button" class="btn-mini" id="nr-abrir">Expandir</button>
            <button type="button" class="btn-mini" id="nr-fechar">Recolher</button>
        </div>
        <div id="nr-lista">${listaNormas.map(n => {
            const sit = n.situacao || 'a revisar', ehConf = sit === 'conferida';
            const itens = (n.itens || []).map(i => ({ i, cs: camposDo(`${n.id}.${i.id}`) }));
            const temSemCampo = itens.some(x => !x.cs.length);
            const busca = semAcento(n.id + ' ' + n.nome + ' ' + n.lei + ' ' + (n.onde || '') + ' ' + itens.map(x => x.i.ref + ' ' + x.i.texto).join(' '));
            return `<details class="norma${destacarId === n.id ? ' foco' : ''}" data-nid="${esc(n.id)}" data-sit="${ehConf ? 'conf' : 'rev'}" data-sem="${temSemCampo ? '1' : '0'}" data-busca="${esc(busca)}" ${!ehConf || destacarId === n.id ? 'open' : ''}>
                <summary><b>${esc(n.nome)}</b> <span class="sit sit-${sit.replace(' ', '-')}">${esc(sit)}</span> <span class="lei-tag">${esc(n.lei)}</span> <small>(${itens.length} itens)</small></summary>
                <p class="nota">${n.revisadaEm ? `Revisada em ${esc(n.revisadaEm)} por ${esc(n.revisor)} • ` : ''}${n.onde ? `Onde: ${esc(n.onde)}` : ''}</p>
                ${(n.regras || []).length || (n.tabelas || []).length ? `<p class="nota">Alimenta: ${[...(n.regras || []).map(r => 'REGRAS.' + r), ...(n.tabelas || []).map(t => 'tabela ' + t)].map(esc).join(' • ')}</p>` : ''}
                <table class="tab"><thead><tr><th>Item</th><th>Texto</th><th>Valor aplicado</th><th>Campos na tela</th></tr></thead><tbody>
                ${itens.map(({ i, cs }) => `<tr><td><b>${esc(i.ref)}</b><br><small>${esc(n.id)}.${esc(i.id)}</small></td>
                    <td>${esc(i.texto)}${i.regra ? `<br><small>REGRAS.${esc(i.regra)}</small>` : ''}${i.tabela ? `<br><small>${esc(i.tabela)}</small>` : ''}${i.codigo ? `<br><small>${esc(i.codigo)}</small>` : ''}</td>
                    <td>${esc(valor(i))}</td>
                    <td>${cs.map(([c, s]) => `${linkCampo(c)} <span class="sit sit-${s.replace(' ', '-')}">${s}</span>`).join('<br>') || '<span class="vazio">nenhum</span>'}</td></tr>`).join('')}
                </tbody></table>${n.obs ? `<p class="nota">${esc(n.obs)}</p>` : ''}</details>`;
        }).join('')}</div>`;

    let filtro = 'todas';
    const aplicar = () => {
        const q = semAcento(el('nr-busca').value.trim());
        el('nr-lista').querySelectorAll('details.norma').forEach(d => {
            const okF = filtro === 'todas' || (filtro === 'revisar' && d.dataset.sit === 'rev') || (filtro === 'conferidas' && d.dataset.sit === 'conf') || (filtro === 'sem-campo' && d.dataset.sem === '1');
            d.hidden = !(okF && (!q || d.dataset.busca.includes(q)));
        });
    };
    el('nr-busca').addEventListener('input', aplicar);
    el('nr-chips').querySelectorAll('[data-nr-f]').forEach(b => b.onclick = () => {
        filtro = b.dataset.nrF;
        el('nr-chips').querySelectorAll('.chip').forEach(x => x.classList.toggle('ativo', x === b));
        aplicar();
    });
    el('nr-abrir').onclick = () => el('nr-lista').querySelectorAll('details.norma').forEach(d => { d.open = true; });
    el('nr-fechar').onclick = () => el('nr-lista').querySelectorAll('details.norma').forEach(d => { d.open = false; });
    if (destacarId) focarNorma(destacarId);
}
function focarNorma(id) {
    const d = el('sec-normas').querySelector(`details[data-nid="${CSS.escape(id)}"]`);
    if (!d) return;
    el('sec-normas').querySelectorAll('details.norma.foco').forEach(x => x.classList.remove('foco'));
    d.hidden = false; d.open = true; d.classList.add('foco');
    d.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ---------- 4. CAMPOS ---------- */
function telaCampos() {
    PRONTAS.add('campos');
    const abas = [...new Set([...M.campos.values()].map(c => c.nomeAba))];
    el('sec-campos').innerHTML = `<h2>Campos <small>${M.campos.size} na tela • clique num campo para ver origem, normas e impacto</small></h2>
        <div class="filtros">
            <input type="search" id="cp-busca" class="busca" placeholder="id, rótulo ou aba…">
            <select id="cp-aba"><option value="">Todas as abas</option>${abas.map(a => `<option>${esc(a)}</option>`).join('')}</select>
            <select id="cp-tipo"><option value="">Todos os tipos</option>${['entrada', 'saída', 'situação', 'oculto', 'botão', 'bloco'].map(t => `<option>${t}</option>`).join('')}</select>
            <select id="cp-norma">
                <option value="">Qualquer norma</option>
                <option value="com">Com norma ligada</option>
                <option value="sem">Saída sem norma</option>
                <option value="pendente">A revisar ou errado</option>
            </select>
            <small id="cp-cont"></small>
        </div>
        <div class="duas"><div class="lista-rolagem"><table class="tab" id="cp-tab"><thead><tr><th>Campo</th><th>Aba</th><th>Tipo</th><th title="lido por / escrito por">L / E</th><th>Normas</th></tr></thead><tbody></tbody></table></div>
            <div id="cp-det" class="detalhe"><p class="vazio">Escolha um campo à esquerda.</p></div></div>`;

    const desenhar = () => {
        const V = vinculosAtuais(), q = semAcento(el('cp-busca').value.trim()), a = el('cp-aba').value, tp = el('cp-tipo').value, nr = el('cp-norma').value;
        const todas = [...M.campos.values()].filter(c => {
            if (a && c.nomeAba !== a) return false;
            if (tp && c.tipo !== tp) return false;
            if (q && !c._busca.includes(q)) return false;
            if (nr) {
                const v = V[c.id], n = v && v.itens ? v.itens.length : 0;
                if (nr === 'com' && !n) return false;
                if (nr === 'sem' && !((c.tipo === 'saída' || c.tipo === 'situação') && /^(calc|st)-/.test(c.id) && !n && c.escritoPor.size)) return false;
                if (nr === 'pendente') {
                    if (!n) return false;
                    const tem = (v.itens || []).some(it => (((v.revisao || {})[typeof it === 'string' ? it : ''] || {}).situacao || 'a revisar') !== 'conferido');
                    if (!tem) return false;
                }
            }
            return true;
        });
        el('cp-cont').textContent = `${todas.length} campo(s)`;
        el('cp-tab').tBodies[0].innerHTML = todas.slice(0, 600).map(c => `<tr data-campo="${esc(c.id)}" class="${c.id === campoSel ? 'selecionada' : ''}">
            <td><b>${esc(c.id)}</b>${c.rotulo ? `<br><small>${esc(c.rotulo)}</small>` : ''}</td>
            <td>${esc(c.nomeAba)}</td><td>${c.tipo}</td><td class="nowrap">${c.lidoPor.size} / ${c.escritoPor.size}</td>
            <td>${V[c.id] ? (V[c.id].itens || []).length : ''}</td></tr>`).join('');
    };
    ['cp-busca', 'cp-aba', 'cp-tipo', 'cp-norma'].forEach(id => el(id).addEventListener('input', desenhar));
    desenhar();
}
function detalheCampo(id) {
    if (!PRONTAS.has('campos')) telaCampos();
    const c = M.campos.get(id);
    if (!c) return;
    campoSel = id;
    const tb = el('cp-tab');
    if (tb) {
        tb.querySelectorAll('tr.selecionada').forEach(tr => tr.classList.remove('selecionada'));
        const row = tb.querySelector(`tr[data-campo="${CSS.escape(id)}"]`);
        if (row) { row.classList.add('selecionada'); row.scrollIntoView({ block: 'nearest' }); }
    }
    const V = vinculosAtuais(), v = V[id];
    const vai = ADM_ANALISE.alcance(M.grafo, 'c:' + id, 3);
    const vem = ADM_ANALISE.alcance(M.grafoReverso, 'c:' + id, 3);
    const nivel = (lst, p) => lst.filter(x => x.prof === p);
    const caminho = x => `${linkNo(x.no)} <small>via ${x.via.slice(0, 2).map(linkTrecho).join(', ')}${x.via.length > 2 ? '…' : ''}</small>`;
    el('cp-det').innerHTML = `<div class="det-topo"><h3>${esc(id)}</h3>
            <div class="acoes-det">
                <button type="button" class="btn-mini" id="cp-copiar-id">Copiar id</button>
                <button type="button" class="btn-mini" id="cp-ir-rev">⚖ Revisar na tela</button>
            </div>
        </div>
        <p><b>${esc(c.nomeAba)}</b> • ${c.tipo}${c.rotulo ? ` • ${esc(c.rotulo)}` : ''}</p>
        ${c.dinamico.size ? '<p class="nota">Também usado por nome montado no código (prefixo + variável).</p>' : ''}
        <h4>Normas ligadas (vinculos.js)</h4>${lista((v && v.itens) || [], it => {
            const k = typeof it === 'string' ? it : '', s = ((v.revisao || {})[k] || {}).situacao || 'a revisar';
            const nid = k ? k.split('.')[0] : '';
            const rot = k ? `<a href="#normas/${encodeURIComponent(nid)}" data-norma="${esc(nid)}">${esc(k)}</a>` : `${esc(it.norma)} ${esc(it.ref)} (referência nova)`;
            return `${rot} <span class="sit sit-${s.replace(' ', '-')}">${s}</span>`;
        }, 'nenhuma')}
        <h4>Escrito por</h4>${lista([...c.escritoPor], linkTrecho)}
        <h4>Lido por</h4>${lista([...c.lidoPor], linkTrecho)}
        <h4>Influencia <small>(até 3 passos)</small></h4>
        ${[1, 2, 3].map(p => nivel(vai, p).length ? `<p class="passo">${p}º passo (${nivel(vai, p).length})</p>${lista(nivel(vai, p).slice(0, 40), caminho)}` : '').join('') || '<p class="vazio">nenhum (saída final ou não lido pelo cálculo)</p>'}
        <h4>Depende de <small>(até 3 passos)</small></h4>
        ${[1, 2, 3].map(p => nivel(vem, p).length ? `<p class="passo">${p}º passo (${nivel(vem, p).length})</p>${lista(nivel(vem, p).slice(0, 40), caminho)}` : '').join('') || '<p class="vazio">nenhum (campo de entrada)</p>'}`;
    el('cp-copiar-id').onclick = () => copiarTexto(id, el('cp-copiar-id'), 'Copiado!');
    el('cp-ir-rev').onclick = () => navegar('revisao');
}

/* ---------- 5. FLUXO DAS ABAS (ctx) ---------- */
function telaFluxo(ctxInicial = '') {
    PRONTAS.add('fluxo');
    const abas = [...M.abas].sort((a, b) => a.ordemCalculo - b.ordemCalculo || CLIENTE.abas.indexOf(a.chave) - CLIENTE.abas.indexOf(b.chave));
    const nome = k => (M.abas.find(a => a.chave === k) || {}).rotulo || k;
    const setas = new Map();
    M.ctxAbas.forEach((v, k) => v.escrevem.forEach(de => v.leem.forEach(para => {
        if (de === para) return;
        const s = de + '|' + para;
        let arr = setas.get(s); if (!arr) setas.set(s, arr = []);
        arr.push(k);
    })));
    const alertaInv = M.ctxInvertidos.length
        ? `<div class="alerta-box"><b>Atenção — ordem de cálculo invertida:</b> ${M.ctxInvertidos.map(x => `${chipCtx(x.chave)} lido por <b>${esc(nome(x.leitor))}</b> antes de <b>${esc(x.escritores.map(nome).join(', '))}</b>`).join(' • ')}</div>`
        : '';
    el('sec-fluxo').innerHTML = `<h2>Fluxo entre abas <small>ordem do cálculo e dados trocados via ctx • clique numa aba ou num chip ctx</small></h2>
        ${alertaInv}
        <div id="fl-ctx-det"></div>
        <table class="tab" id="fl-abas"><thead><tr><th>Ordem</th><th>Aba</th><th>Entrega (escreve no ctx)</th><th>Usa (lê do ctx)</th></tr></thead><tbody>
        ${abas.map(a => {
            const esc_ = [...M.ctxAbas].filter(([, v]) => v.escrevem.has(a.chave)).map(([k]) => k);
            const le = [...M.ctxAbas].filter(([, v]) => v.leem.has(a.chave)).map(([k]) => k);
            return `<tr data-aba-fluxo="${esc(a.chave)}"><td>${a.ordemCalculo}</td><td><b>${esc(a.rotulo)}</b><br><small>${esc(a.chave)}</small></td>
                <td>${esc_.map(chipCtx).join(' ') || '—'}</td><td>${le.map(chipCtx).join(' ') || '—'}</td></tr>`;
        }).join('')}
        </tbody></table>
        <h3>Conexões de uma aba para outra</h3>
        <table class="tab" id="fl-setas"><thead><tr><th>De</th><th>Para</th><th>Dados (ctx)</th></tr></thead><tbody>
        ${[...setas].sort().map(([s, ks]) => { const [de, para] = s.split('|'); return `<tr data-de="${esc(de)}" data-para="${esc(para)}"><td>${esc(nome(de))}</td><td>${esc(nome(para))}</td><td>${ks.map(chipCtx).join(' ')}</td></tr>`; }).join('')}
        </tbody></table>
        <h3>Lidos no ctx sem escritor explícito <small>(ou vindos de nome montado)</small></h3>
        ${lista([...M.ctxAbas].filter(([, v]) => !v.escrevem.size), ([k, v]) => `${chipCtx(k)} <small>lido por ${esc([...v.leem].map(nome).join(', '))}</small>`, 'nenhum')}`;

    el('fl-abas').addEventListener('click', e => {
        if (e.target.closest('[data-ctx]')) return;
        const tr = e.target.closest('tr[data-aba-fluxo]');
        if (!tr) return;
        const ch = tr.dataset.abaFluxo;
        abaFluxoSel = abaFluxoSel === ch ? null : ch;
        el('fl-abas').querySelectorAll('tr[data-aba-fluxo]').forEach(r => r.classList.toggle('selecionada', r.dataset.abaFluxo === abaFluxoSel));
        el('fl-setas').querySelectorAll('tbody tr').forEach(r => r.classList.toggle('realce', !!abaFluxoSel && (r.dataset.de === abaFluxoSel || r.dataset.para === abaFluxoSel)));
    });
    if (ctxInicial) detalheCtx(ctxInicial);
}
function detalheCtx(chave) {
    if (!PRONTAS.has('fluxo')) telaFluxo();
    const box = el('fl-ctx-det'), v = M.ctxAbas.get(chave);
    if (!box) return;
    if (!v) { box.innerHTML = ''; return; }
    box.innerHTML = `<div class="ctx-box">
        <h4><span>Detalhes de <code>ctx.${esc(chave)}</code></span><button type="button" class="btn-mini" id="fl-ctx-fechar">Fechar</button></h4>
        <div><b>Escrito por:</b> ${[...v.trechosEsc].map(linkTrecho).join(' • ') || '<span class="vazio">nenhum</span>'}</div>
        <div style="margin-top:4px"><b>Lido por:</b> ${[...v.trechosLe].map(linkTrecho).join(' • ') || '<span class="vazio">nenhum</span>'}</div>
    </div>`;
    el('fl-ctx-fechar').onclick = () => { box.innerHTML = ''; };
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

/* ---------- 6. FUNÇÕES ---------- */
function telaFuncoes() {
    PRONTAS.add('funcoes');
    el('sec-funcoes').innerHTML = `<h2>Funções <small>${M.trechos.length} trechos em ${M.fontes.length} arquivos</small></h2>
        <div class="filtros">
            <input type="search" id="fn-busca" class="busca" placeholder="Nome ou arquivo…">
            <select id="fn-grupo"><option value="">Todos os grupos</option>${[...new Set(M.trechos.map(t => t.grupo))].map(g => `<option>${esc(g)}</option>`).join('')}</select>
            <select id="fn-extra">
                <option value="">Todas as funções</option>
                <option value="sem-chamada">0 chamadas (possível sobra)</option>
                <option value="ctx">Lê ou escreve ctx</option>
            </select>
            <small id="fn-cont"></small>
        </div>
        <div class="duas"><div class="lista-rolagem"><table class="tab" id="fn-tab"><thead><tr><th>Nome</th><th>Arquivo</th><th title="chama / chamado por">→ / ←</th></tr></thead><tbody></tbody></table></div>
            <div id="fn-det" class="detalhe"><p class="vazio">Escolha uma função à esquerda.</p></div></div>`;

    const desenhar = () => {
        const q = semAcento(el('fn-busca').value.trim()), g = el('fn-grupo').value, ex = el('fn-extra').value;
        const linhas = M.trechos.filter(t => {
            if (t.solto) return false;
            if (g && t.grupo !== g) return false;
            if (q && !t._busca.includes(q)) return false;
            if (ex === 'sem-chamada' && (t.chamadoPor.size || !/^(?:async\s+)?function\b/.test(t.corpo))) return false;
            if (ex === 'ctx' && !t.ctxLe.size && !t.ctxEscreve.size) return false;
            return true;
        });
        el('fn-cont').textContent = `${linhas.length} trecho(s)`;
        el('fn-tab').tBodies[0].innerHTML = linhas.slice(0, 600).map(t => `<tr data-fn="${esc(t.chave)}" class="${t.chave === fnSel ? 'selecionada' : ''}">
            <td><b>${esc(t.nome)}</b></td><td><small>${esc(t.arquivo)}:${t.linha}</small></td><td class="nowrap">${t.chama.size} / ${t.chamadoPor.size}</td></tr>`).join('');
    };
    ['fn-busca', 'fn-grupo', 'fn-extra'].forEach(id => el(id).addEventListener('input', desenhar));
    desenhar();
}
function detalheFuncao(k) {
    if (!PRONTAS.has('funcoes')) telaFuncoes();
    const t = trecho(k);
    if (!t) return;
    fnSel = k;
    const tb = el('fn-tab');
    if (tb) {
        tb.querySelectorAll('tr.selecionada').forEach(tr => tr.classList.remove('selecionada'));
        const row = tb.querySelector(`tr[data-fn="${CSS.escape(k)}"]`);
        if (row) { row.classList.add('selecionada'); row.scrollIntoView({ block: 'nearest' }); }
    }
    el('fn-det').innerHTML = `<div class="det-topo"><h3>${esc(t.nome)}</h3>
            <div class="acoes-det"><button type="button" class="btn-mini" id="fn-copiar-ref">Copiar local</button></div>
        </div>
        <p><small>${esc(t.arquivo)}:${t.linha} • ${esc(t.grupo)}</small></p>
        <h4>Chama (${t.chama.size})</h4>${lista([...t.chama], linkTrecho)}
        <h4>É chamada por (${t.chamadoPor.size})</h4>${lista([...t.chamadoPor], linkTrecho, 'ninguém pelo nome (pode ser evento, HTML ou cadastro)')}
        <h4>Campos que lê</h4>${lista([...t.le], linkCampo)}<h4>Campos que escreve</h4>${lista([...t.escreve], linkCampo)}
        <h4>ctx</h4><p>lê: ${[...t.ctxLe].map(chipCtx).join(' ') || '—'}<br>escreve: ${[...t.ctxEscreve].map(chipCtx).join(' ') || '—'}</p>
        <details><summary>Ver código <button type="button" class="btn-mini" id="fn-copiar-cod">Copiar código</button></summary><pre>${esc(t.corpo.slice(0, 6000))}</pre></details>`;
    el('fn-copiar-ref').onclick = () => copiarTexto(`${t.arquivo}:${t.linha} (${t.nome})`, el('fn-copiar-ref'), 'Copiado!');
    el('fn-copiar-cod').onclick = e => { e.preventDefault(); e.stopPropagation(); copiarTexto(t.corpo, el('fn-copiar-cod'), 'Copiado!'); };
}

/* ---------- 7. REGRAS EM TEXTO ---------- */
function telaTextos() {
    PRONTAS.add('textos');
    const V = vinculosAtuais();
    const novas = Object.entries(V).flatMap(([c, v]) => (v.itens || []).filter(it => typeof it !== 'string').map(it => ({ c, it })));
    const rec = ADM_ANALISE.recuosPorTexto(), naoRec = rec.reduce((s, r) => s + r.linhas.filter(l => !l.reconhecido).length, 0);
    const parte = p => p.artigo ? `<pre class="artigo">${esc(p.artigo)}</pre>` : p.p ? `<p>${p.p}</p>` : p.fonte ? `<p class="nota">Fonte: ${esc(p.fonte)}</p>` : '';
    const regras = Object.entries(typeof REGRAS !== 'undefined' ? REGRAS : {}).filter(([, r]) => r && typeof r === 'object');

    el('sec-textos').innerHTML = `<h2>Regras em texto <small>recuos lidos da tabela, fontes de regras.js e textos das janelas "i"</small></h2>
        <div class="filtros">
            <input type="search" id="tx-busca" class="busca" placeholder="Filtrar zona, regra ou fonte…">
            <label class="chk"><input type="checkbox" id="tx-so-alerta"> Mostrar só alertas / não reconhecidos</label>
        </div>
        <h3>Regras de recuo da tabela (PDDUA, Anexo 8.2) <small>${naoRec} não reconhecida(s)</small></h3>
        <table class="tab" id="tx-rec"><thead><tr><th>Zona</th><th>Recuo</th><th>Texto</th><th>Condição lida</th><th>Valor lido</th></tr></thead><tbody>
        ${rec.flatMap(r => r.linhas.map((l, i) => `<tr class="${l.reconhecido ? '' : 'ruim'}" data-alerta="${l.reconhecido ? '0' : '1'}" data-tb="${esc(semAcento(r.zona + ' ' + r.qual + ' ' + l.linha + ' ' + l.condicao))}">
            <td>${i ? '' : esc(r.zona)}</td><td>${i ? '' : esc(r.qual)}</td><td>${esc(l.linha)}</td><td>${esc(l.condicao)}</td><td>${esc(l.exemplo || l.valor)}${l.reconhecido ? '' : ' — não reconhecido'}</td></tr>`)).join('')}
        </tbody></table>
        <h3>Referências novas da revisão na tela <small>(ainda sem item em normas.js)</small></h3>
        ${lista(novas, ({ c, it }) => `${linkCampo(c)} → <b>${esc(it.norma)}</b> ${esc(it.ref)}: ${esc(it.texto || '')}`, 'nenhuma')}
        <h3>Fontes dos parâmetros (leis/${esc(M.cidade)}/regras.js)</h3>
        <table class="tab" id="tx-reg"><thead><tr><th>Bloco</th><th>Fonte</th></tr></thead><tbody>${regras.map(([k, r]) => {
            const al = /a confirmar|a identificar/i.test(r.fonte || '');
            return `<tr class="${al ? 'atencao' : ''}" data-alerta="${al ? '1' : '0'}" data-tb="${esc(semAcento('REGRAS.' + k + ' ' + (r.fonte || '')))}"><td>REGRAS.${esc(k)}</td><td>${esc(r.fonte || '—')}</td></tr>`;
        }).join('')}</tbody></table>
        <h3>Textos das janelas "i" (leis/${esc(M.cidade)}/informacoes.js)</h3>
        <div id="tx-info">${typeof INFORMACOES === 'undefined' ? '<p class="vazio">não carregou</p>' : Object.entries(INFORMACOES).map(([k, partes]) =>
            `<details data-alerta="0" data-tb="${esc(semAcento(k + ' ' + partes.map(p => p.fonte || p.artigo || p.p || '').join(' ')))}"><summary><b>${esc(k)}</b> <small>${esc((partes.find(p => p.fonte) || {}).fonte || '')}</small></summary>${partes.map(parte).join('')}</details>`).join('')}</div>`;

    const filtrar = () => {
        const q = semAcento(el('tx-busca').value.trim()), soAl = el('tx-so-alerta').checked;
        el('sec-textos').querySelectorAll('[data-tb]').forEach(n => {
            n.hidden = (soAl && n.dataset.alerta !== '1') || (!!q && !n.dataset.tb.includes(q));
        });
    };
    el('tx-busca').addEventListener('input', filtrar);
    el('tx-so-alerta').addEventListener('change', filtrar);
}

/* ---------- BUSCA GLOBAL (Ctrl+K) ---------- */
function initBuscaGlobal() {
    const inp = el('busca-global'), box = el('busca-res');
    let foco = -1;
    const fechar = () => { box.hidden = true; foco = -1; };
    const abrirItem = btn => {
        if (!btn) return;
        fechar(); inp.value = '';
        navegar(btn.dataset.gSec, btn.dataset.gAlvo || '');
    };
    const render = () => {
        if (!M) return;
        const q = semAcento(inp.value.trim());
        if (q.length < 2) return fechar();
        const cats = [];
        const cp = [...M.campos.values()].filter(c => c._busca.includes(q)).slice(0, 6);
        if (cp.length) cats.push(['Campos', cp.map(c => ({ sec: 'campos', alvo: c.id, t: c.id, s: `${c.nomeAba}${c.rotulo ? ' • ' + c.rotulo : ''}` }))]);
        const nr = (typeof NORMAS !== 'undefined' ? NORMAS : []).filter(n => semAcento(n.id + ' ' + n.nome + ' ' + n.lei + ' ' + (n.itens || []).map(i => i.ref + ' ' + i.texto).join(' ')).includes(q)).slice(0, 5);
        if (nr.length) cats.push(['Normas', nr.map(n => ({ sec: 'normas', alvo: n.id, t: n.nome, s: `${n.lei} • ${n.situacao || 'a revisar'}` }))]);
        const cx = [...M.ctxAbas.keys()].filter(k => semAcento(k).includes(q)).slice(0, 5);
        if (cx.length) cats.push(['Fluxo (ctx)', cx.map(k => ({ sec: 'fluxo', alvo: k, t: 'ctx.' + k, s: `escrito: ${[...M.ctxAbas.get(k).escrevem].join(', ') || '—'} • lido: ${[...M.ctxAbas.get(k).leem].join(', ') || '—'}` }))]);
        const fn = M.trechos.filter(t => !t.solto && t._busca.includes(q)).slice(0, 6);
        if (fn.length) cats.push(['Funções', fn.map(t => ({ sec: 'funcoes', alvo: t.chave, t: t.nome, s: `${t.arquivo}:${t.linha}` }))]);
        if (!cats.length) { box.innerHTML = '<div class="busca-cat">Nenhum resultado</div>'; box.hidden = false; foco = -1; return; }
        box.innerHTML = cats.map(([tit, itens]) => `<div class="busca-cat">${tit}</div>` + itens.map(x =>
            `<button type="button" class="busca-item" data-g-sec="${esc(x.sec)}" data-g-alvo="${esc(x.alvo)}"><b>${esc(x.t)}</b><small>${esc(x.s)}</small></button>`).join('')).join('');
        box.hidden = false; foco = 0;
        const primeiro = box.querySelector('.busca-item');
        if (primeiro) primeiro.classList.add('foco');
    };
    inp.addEventListener('input', render);
    inp.addEventListener('focus', render);
    inp.addEventListener('keydown', e => {
        const itens = [...box.querySelectorAll('.busca-item')];
        if (e.key === 'Escape') { fechar(); inp.blur(); return; }
        if (!itens.length) return;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            foco = (foco + (e.key === 'ArrowDown' ? 1 : -1) + itens.length) % itens.length;
            itens.forEach((b, i) => b.classList.toggle('foco', i === foco));
            itens[foco].scrollIntoView({ block: 'nearest' });
        } else if (e.key === 'Enter') {
            e.preventDefault();
            abrirItem(itens[foco] || itens[0]);
        }
    });
    box.addEventListener('click', e => abrirItem(e.target.closest('.busca-item')));
    document.addEventListener('click', e => { if (!e.target.closest('.busca-global-box')) fechar(); });
    document.addEventListener('keydown', e => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); inp.focus(); inp.select(); }
    });
}

/* ---------- NAVEGAÇÃO E HISTÓRICO (#hash) ---------- */
function abrirSecao(s, alvo = '') {
    if (!document.getElementById('sec-' + s)) s = 'relatorio';
    SEC_ATUAL = s;
    document.querySelectorAll('#menu [data-sec]').forEach(b => b.classList.toggle('ativo', b.dataset.sec === s));
    document.querySelectorAll('.sec').forEach(x => x.classList.toggle('ativo', x.id === 'sec-' + s));
    if (s === 'relatorio') { atualizarResumoGlobal(); telaRelatorio(); }
    else if (s === 'revisao' && !PRONTAS.has('revisao')) telaRevisao();
    else if (s === 'normas') { if (!PRONTAS.has('normas')) telaNormas(alvo); else if (alvo) focarNorma(alvo); }
    else if (s === 'campos') { if (!PRONTAS.has('campos')) telaCampos(); if (alvo) detalheCampo(alvo); }
    else if (s === 'fluxo') { if (!PRONTAS.has('fluxo')) telaFluxo(alvo); else if (alvo) detalheCtx(alvo); }
    else if (s === 'funcoes') { if (!PRONTAS.has('funcoes')) telaFuncoes(); if (alvo) detalheFuncao(alvo); }
    else if (s === 'textos' && !PRONTAS.has('textos')) telaTextos();
}
function navegar(s, alvo = '', semHash = false) {
    if (!semHash) {
        const h = '#' + s + (alvo ? '/' + encodeURIComponent(alvo) : '');
        if (location.hash !== h) history.pushState(null, '', h);
    }
    abrirSecao(s, alvo);
}
function lerHash() {
    const raw = location.hash.slice(1);
    if (!raw) return ['relatorio', ''];
    const i = raw.indexOf('/');
    return i < 0 ? [decodeURIComponent(raw), ''] : [decodeURIComponent(raw.slice(0, i)), decodeURIComponent(raw.slice(i + 1))];
}
window.addEventListener('hashchange', () => { if (!M) return; const [s, x] = lerHash(); abrirSecao(s, x); });
window.addEventListener('storage', e => {
    if (!M || e.key !== 'up-vinculos-rascunho') return;
    atualizarResumoGlobal();
    PRONTAS.delete('relatorio'); PRONTAS.delete('normas'); PRONTAS.delete('campos'); PRONTAS.delete('textos');
    if (['relatorio', 'normas', 'campos', 'textos'].includes(SEC_ATUAL)) abrirSecao(SEC_ATUAL, SEC_ATUAL === 'campos' ? campoSel : '');
});

document.addEventListener('click', e => {
    const b = e.target.closest('#menu [data-sec]');
    if (b) { navegar(b.dataset.sec); return; }
    const secIr = e.target.closest('[data-sec-ir]');
    if (secIr) { e.preventDefault(); navegar(secIr.dataset.secIr); return; }
    const c = e.target.closest('[data-campo]');
    if (c) { e.preventDefault(); navegar('campos', c.dataset.campo); return; }
    const f = e.target.closest('[data-fn]');
    if (f) { e.preventDefault(); navegar('funcoes', f.dataset.fn); return; }
    const n = e.target.closest('[data-norma]');
    if (n) { e.preventDefault(); navegar('normas', n.dataset.norma); return; }
    const x = e.target.closest('[data-ctx]');
    if (x) { e.preventDefault(); navegar('fluxo', x.dataset.ctx); }
});

/* ---------- CARGA INICIAL E RECARGA ---------- */
async function carregar(recarregar = false) {
    try {
        if (recarregar) el('sub').textContent = 'atualizando análise…';
        const sis = await ADM_CARGA.carregarSistema();
        VERSAO = (sis.htmlIndex.match(/Urban Planning (v[\d.]+)/) || [])[1] || '';
        M = ADM_ANALISE.montarModelo(sis, TELAS_ADMIN, sis.htmlIndex);
        el('sub').textContent = `${CLIENTE.cidade} • ${VERSAO} • ${M.campos.size} campos • ${(typeof NORMAS !== 'undefined' ? NORMAS : []).length} normas`;
        PRONTAS.clear();
        atualizarResumoGlobal();
        const [s, x] = lerHash();
        abrirSecao(s, x);
        document.body.dataset.pronto = '1';
    } catch (e) {
        el('sub').textContent = 'erro ao carregar: ' + e.message;
        el('sec-relatorio').innerHTML = `<pre>${esc(e.stack || e)}\n\nArquivos que falharam:\n${esc(FALHAS_ADMIN.join('\n') || 'nenhum')}</pre>`;
        document.body.dataset.pronto = 'erro';
        console.error(e);
    }
}

initBuscaGlobal();
el('btn-recarregar').onclick = () => carregar(true);
carregar();
})();
