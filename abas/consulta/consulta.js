/* UP! Urban Planning — aba CONSULTA: CNPJ pelo CNPJá (https://cnpja.com/api/open; SDK github.com/cnpja/sdk-nodejs).
   • API aberta (padrão): https://open.cnpja.com/office/{cnpj}, grátis, até 5 consultas por minuto (o limite é controlado aqui
     também, para avisar antes do erro 429). Traz Receita Federal, Simples/MEI, sócios, atividades e SUFRAMA.
   • API comercial (opcional): https://api.cnpja.com/office/{cnpj} com o cabeçalho Authorization: <chave>; opções simples,
     registrations=ORIGIN (inscrições estaduais da UF do endereço), suframa e strategy=CACHE_IF_FRESH com maxAge (dias) para
     aceitar o dado guardado no CNPJá. Cada consulta consome créditos; GET /credit mostra os créditos restantes.
     A chave e as opções ficam no localStorage deste navegador (nunca no projeto, no código ou no relatório).
   • Consultas recentes: as últimas MAX_RECENTES fichas ficam neste navegador; clicar mostra a guardada (sem nova consulta);
     "Atualizar" consulta de novo.
   • A ficha: razão social, situação, dados da empresa, endereço (procurar no mapa do UP!), regime tributário, atividades
     (CNAE), sócios (o sócio que é empresa abre a consulta dele), inscrições estaduais e SUFRAMA; ícones de copiar; "Levar
     ao Imóvel" preenche o PROPRIETÁRIO. Tudo o que vem da API passa por escHtml. */
'use strict';

const CNPJA_ABERTA = 'https://open.cnpja.com/office/', CNPJA_COMERCIAL = 'https://api.cnpja.com/';
const CHAVE_CNPJA = 'up-cnpja-chave', CHAVE_CNPJA_OPCOES = 'up-cnpja-opcoes', CHAVE_CONSULTAS = 'up-consultas-cnpj';
const MAX_RECENTES = 30, LIMITE_ABERTA_MIN = 5;
let consultaAtual = null;                                   // { num, dados, em, fonte }
const chamadasAbertas = [];                                 // horários das consultas na API aberta (último minuto)

/* ---------- guardados neste navegador ---------- */
const lerLocal = (k, padrao) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? padrao; } catch (e) { return padrao; } };
const gravarLocal = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const chaveCnpja = () => { try { return localStorage.getItem(CHAVE_CNPJA) || ''; } catch (e) { return ''; } };
const opcoesCnpja = () => ({ comercial: false, simples: true, inscricoes: true, suframa: false, cache: 30, ...lerLocal(CHAVE_CNPJA_OPCOES, {}) });

/* ---------- formatos ---------- */
const soCnpj = s => String(s || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
/* dígitos verificadores (vale também para o CNPJ alfanumérico: cada caractere vale o código - 48) */
function cnpjValido(n) {
    if (!/^[0-9A-Z]{12}\d{2}$/.test(n) || /^(\d)\1{13}$/.test(n)) return false;
    const dv = (base, pesos) => { const s = [...base].reduce((t, ch, i) => t + (ch.charCodeAt(0) - 48) * pesos[i], 0) % 11; return s < 2 ? 0 : 11 - s; };
    const p1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2], d1 = dv(n.slice(0, 12), p1), d2 = dv(n.slice(0, 12) + d1, [6, ...p1]);
    return n.slice(12) === `${d1}${d2}`;
}
const fmtCnpj = n => n.length === 14 ? `${n.slice(0, 2)}.${n.slice(2, 5)}.${n.slice(5, 8)}/${n.slice(8, 12)}-${n.slice(12)}` : n;
const fmtDataBR = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };
const fmtDataHora = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }); };
const fmtCep = z => /^\d{8}$/.test(z || '') ? `${z.slice(0, 5)}-${z.slice(5)}` : (z || '');
const fmtTelefone = p => { const n = String(p.number || ''); return `(${p.area}) ${n.length > 8 ? n.slice(0, n.length - 4) : n.slice(0, 4)}-${n.slice(-4)}`; };
const fmtCnae = id => { const s = String(id).padStart(7, '0'); return `${s.slice(0, 4)}-${s.slice(4, 5)}/${s.slice(5)}`; };
const fmtNatureza = id => { const s = String(id); return s.length > 1 ? `${s.slice(0, -1)}-${s.slice(-1)}` : s; };
const copiarIcone = (texto, rotulo) => texto ? ` <button type="button" class="cs-copiar" data-cs-copiar="${escHtml(texto)}" title="Copiar ${escHtml(rotulo || texto)}" aria-label="Copiar"><i class="fa-regular fa-copy"></i></button>` : '';

/* ---------- consulta ---------- */
function notaConsulta(html, erro = false) { const n = $('cs-nota'); n.innerHTML = html; n.classList.toggle('erro', erro); }
async function consultarCnpj(entrada, { atualizar = false } = {}) {
    const num = soCnpj(entrada);
    if (!cnpjValido(num)) return notaConsulta('CNPJ inválido: confira os 14 caracteres (os dígitos verificadores não batem).', true);
    $('cs-cnpj').value = fmtCnpj(num);
    const guardadas = lerLocal(CHAVE_CONSULTAS, {});
    if (!atualizar && guardadas[num]) { mostrarConsulta(guardadas[num]); return notaConsulta(`Ficha guardada neste navegador, consultada em ${fmtDataHora(guardadas[num].em)}. <button type="button" class="cs-link" data-cs-acao="atualizar">Consultar de novo</button>`); }
    const op = opcoesCnpja(), comercial = op.comercial && !!chaveCnpja();
    if (op.comercial && !chaveCnpja()) return notaConsulta('API comercial marcada, mas sem chave: guarde a chave (botão da chave) ou desmarque a API comercial.', true);
    if (!comercial) {                                                       // API aberta: até 5 por minuto
        const agora = Date.now();
        while (chamadasAbertas.length && agora - chamadasAbertas[0] > 60000) chamadasAbertas.shift();
        if (chamadasAbertas.length >= LIMITE_ABERTA_MIN) return notaConsulta(`A API aberta aceita ${LIMITE_ABERTA_MIN} consultas por minuto: aguarde ${Math.ceil((60000 - (agora - chamadasAbertas[0])) / 1000)} s (ou use a API comercial).`, true);
        chamadasAbertas.push(agora);
    }
    const url = comercial ? `${CNPJA_COMERCIAL}office/${num}?` + new URLSearchParams({ simples: op.simples, suframa: op.suframa, strategy: 'CACHE_IF_FRESH', maxAge: Math.max(0, +op.cache || 0),
        ...(op.inscricoes ? { registrations: 'ORIGIN' } : {}) }) : CNPJA_ABERTA + num;
    notaConsulta(`<i class="fa-solid fa-spinner fa-spin"></i> Consultando ${fmtCnpj(num)} na API ${comercial ? 'comercial' : 'aberta'} do CNPJá...`);
    let resp, dados;
    try {
        resp = await fetch(url, comercial ? { headers: { Authorization: chaveCnpja() } } : {});
        dados = await resp.json().catch(() => null);
    } catch (e) { return notaConsulta('Não foi possível falar com o CNPJá (sem internet?).', true); }
    if (!resp.ok) {
        const msg = { 400: 'CNPJ recusado pelo CNPJá (formato inválido).', 401: 'Chave da API recusada: confira a chave.', 403: 'Acesso negado pelo CNPJá (chave sem permissão ou sem créditos?).',
            404: 'CNPJ não encontrado na Receita Federal.', 429: comercial ? 'Limite de consultas da API comercial atingido: tente daqui a pouco.' : 'Limite da API aberta (5 por minuto): aguarde um minuto.' }[resp.status];
        return notaConsulta((msg || `O CNPJá respondeu com erro ${resp.status}.`) + (dados && dados.message ? ` <small>(${escHtml(dados.message)})</small>` : ''), true);
    }
    const reg = { num, dados, em: new Date().toISOString(), fonte: comercial ? 'comercial' : 'aberta' };
    guardadas[num] = reg;
    const ordem = Object.values(guardadas).sort((p, q) => q.em.localeCompare(p.em)).slice(0, MAX_RECENTES);
    gravarLocal(CHAVE_CONSULTAS, Object.fromEntries(ordem.map(r => [r.num, r])));
    mostrarConsulta(reg);
    notaConsulta(`Consultado agora na API ${comercial ? 'comercial' : 'aberta'} do CNPJá.`);
}

/* ---------- ficha ---------- */
function mostrarConsulta(reg) {
    consultaAtual = reg;
    renderRecentes();
    const d = reg.dados || {}, c = d.company || {}, end = d.address || {}, ativa = /ativa/i.test((d.status || {}).text || '');
    // linha da ficha: ícone e valor; o nome do dado aparece ao passar o mouse (como no cnpja.com)
    const linha = (icone, rotulo, valor, copiar = valor) => valor ? `<div class="cs-linha" title="${rotulo}"><i class="fa-solid ${icone}" aria-hidden="true"></i><span class="cs-val">${escHtml(valor)}${copiarIcone(copiar, rotulo)}</span></div>` : '';
    const enderecoTexto = [end.street && `${end.street}${end.number ? ', ' + end.number : ''}`, end.details, end.district, end.city && `${end.city}${end.state ? ' - ' + end.state : ''}`, fmtCep(end.zip)].filter(Boolean).join(' • ');
    // regime: MEI ou Simples (com a data); sem os dois, Lucro Real ou Presumido (como o cnpja.com)
    const desde = r => r && r.since ? ` desde ${fmtDataBR(r.since)}` : '';
    const regime = !c.simples && !c.simei ? '<span class="cs-apagado">não consultado</span>' : c.simei && c.simei.optant ? `<b class="cs-sim">MEI</b>${desde(c.simei)}`
        : c.simples && c.simples.optant ? `<b class="cs-sim">Simples Nacional</b>${desde(c.simples)}` : 'Lucro Real ou Presumido';
    const atividades = [d.mainActivity && { ...d.mainActivity, tipo: 'Principal' }, ...(d.sideActivities || []).map(a => ({ ...a, tipo: 'Secundária' }))].filter(Boolean);
    const membros = c.members || [], inscricoes = d.registrations || [], suframa = d.suframa || [];
    const nEmpresas = membros.filter(m => (m.person || {}).type === 'LEGAL').length;
    const cpfMascarado = t => /^\*{3}\d{6}\*{2}$/.test(t || '') ? `***.${t.slice(3, 6)}.${t.slice(6, 9)}-**` : t;
    const tabela = (cab, linhas) => `<table class="cs-tabela"><thead><tr>${cab.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${linhas}</tbody></table>`;
    // abas embaixo da ficha (só as que têm dado; a das atividades sempre), cada uma com rolagem própria
    const abas = [{ id: 'atividades', nome: 'Atividades econômicas', n: atividades.length, conta: ' data-cs-conta', corpo: atividades.length
            ? tabela(['CNAE', 'Tipo', 'Descrição'], atividades.map(a => `<tr data-cs-busca="${escHtml(textoDoFiltroCnae(fmtCnae(a.id) + ' ' + a.id + ' ' + a.tipo + ' ' + (a.text || '')))}">`
                + `<td class="cs-mono">${fmtCnae(a.id)}${copiarIcone(fmtCnae(a.id), 'o CNAE')}</td><td>${a.tipo}</td><td>${escHtml(a.text || '')}${copiarIcone(a.text, 'a descrição')}</td></tr>`).join(''))
                + '<p class="cs-vazio" data-cs-nenhuma hidden>Nenhuma atividade com esse filtro.</p>'
            : '<p class="cs-vazio">Sem atividades informadas.</p>' },
        inscricoes.length && { id: 'inscricoes', nome: 'Inscrições estaduais', n: inscricoes.length, corpo: tabela(['Inscrição', 'UF', 'Situação', 'Tipo'], inscricoes.map(r =>
            `<tr><td class="cs-mono">${escHtml(r.number || '')}${copiarIcone(r.number, 'a inscrição estadual')}</td><td>${escHtml(r.state || '')}</td><td>${r.enabled ? '<b class="cs-sim">Habilitada</b>' : 'Não habilitada'}${r.status && r.status.text ? ' – ' + escHtml(r.status.text) : ''}</td><td>${escHtml((r.type || {}).text || '')}</td></tr>`).join('')) },
        suframa.length && { id: 'suframa', nome: 'SUFRAMA', n: suframa.length, corpo: tabela(['Inscrição', 'Desde', 'Situação'], suframa.map(s =>
            `<tr><td class="cs-mono">${escHtml(s.number || '')}</td><td>${fmtDataBR(s.since)}</td><td>${escHtml((s.status || {}).text || '')}</td></tr>`).join('')) }].filter(Boolean);
    html('cs-resultado', `
        <div class="cs-esq">
            <article class="cs-cartao cs-topo">
                <div class="cs-topo-cab">
                    <div class="cs-nome"><h3>${escHtml(c.name || '(sem razão social)')}${copiarIcone(c.name, 'a razão social')}</h3>
                        <div class="cs-sub"><span class="cs-situacao ${ativa ? 'ok' : 'nao'}"><i class="fa-solid ${ativa ? 'fa-circle-check' : 'fa-circle-exclamation'}"></i> ${escHtml((d.status || {}).text || '?')}</span>
                            ${d.statusDate ? `<span><i class="fa-regular fa-calendar"></i> ${fmtDataBR(d.statusDate)} – Presente</span>` : ''}<span>${d.head ? 'Matriz' : 'Filial'}</span>
                            <span class="cs-cnpj">${fmtCnpj(reg.num)}${copiarIcone(reg.num, 'o CNPJ só com os números')}</span></div></div>
                    <div class="cs-acoes no-print">
                        <button type="button" class="cu-btn cu-btn-verde" data-cs-acao="imovel" title="Preenche o PROPRIETÁRIO da aba Imóvel com a razão social"><i class="fa-solid fa-file-import"></i> Levar ao Imóvel</button>
                        ${end.street ? '<button type="button" class="cs-icone" data-cs-acao="mapa" title="Procurar a rua do endereço no mapa" aria-label="Procurar no mapa"><i class="fa-solid fa-location-dot"></i></button>' : ''}
                        <button type="button" class="cs-icone" data-cs-acao="atualizar" title="Consultar de novo no CNPJá" aria-label="Atualizar"><i class="fa-solid fa-rotate"></i></button>
                        <button type="button" class="cs-icone" data-cs-acao="copiar" title="Copiar a ficha em texto" aria-label="Copiar a ficha"><i class="fa-regular fa-copy"></i></button></div>
                </div>
                <div class="cs-colunas">
                    <div>${linha('fa-gavel', 'Natureza jurídica', c.nature && `${c.nature.text} (${fmtNatureza(c.nature.id)})`)}
                        ${linha('fa-sack-dollar', 'Capital social', c.equity != null ? fmtMoeda(c.equity) : '', '')}
                        ${linha('fa-building', 'Porte', c.size && c.size.text, '')}
                        ${(d.emails || []).map(e => linha('fa-envelope', 'E-mail', e.address)).join('')}
                        ${(d.phones || []).map(p => linha('fa-phone', 'Telefone', fmtTelefone(p))).join('')}</div>
                    <div>${linha('fa-location-dot', 'Logradouro', end.street && `${end.street}${end.number ? ', ' + end.number : ''}${end.details ? ' – ' + end.details : ''}`, enderecoTexto)}
                        ${linha('fa-map', 'Bairro', end.district)}
                        ${linha('fa-city', 'Município, UF e CEP', end.city && `${end.city} • ${end.state || ''} • ${fmtCep(end.zip)}`, '')}
                        ${linha('fa-tag', 'Nome fantasia', d.alias)}
                        ${linha('fa-cake-candles', 'Abertura', fmtDataBR(d.founded), '')}</div>
                </div>
            </article>
            <article class="cs-cartao cs-abas-cartao">
                <div class="cs-abas" role="tablist">${abas.map((a, k) => `<button type="button" role="tab" data-cs-aba="${a.id}" aria-selected="${!k}" class="${k ? '' : 'ativo'}">${a.nome} <small${a.conta || ''}>${a.n}</small></button>`).join('')}
                    ${atividades.length > 1 ? '<input type="search" class="cs-filtro-cnae no-print" data-nao-salvar placeholder="filtrar: código ou descrição" aria-label="Filtrar as atividades">' : ''}</div>
                ${abas.map((a, k) => `<div class="cs-rolagem" data-cs-painel="${a.id}"${k ? ' hidden' : ''}><h4 class="cs-painel-tit">${a.nome}</h4>${a.corpo}</div>`).join('')}
            </article>
        </div>
        <div class="cs-dir">
            <article class="cs-cartao cs-regime"><div class="cs-cartao-cab"><h3>Regime tributário</h3></div>
                <div class="cs-linha"><i class="fa-solid fa-file-invoice" aria-hidden="true"></i><span class="cs-val">${regime}</span></div></article>
            <article class="cs-cartao cs-cartao-socios"><div class="cs-cartao-cab"><h3>Sócios e administradores</h3>
                <span class="cs-contas"><span title="Pessoas"><i class="fa-regular fa-user"></i> ${membros.length - nEmpresas}</span><span title="Empresas"><i class="fa-regular fa-building"></i> ${nEmpresas}</span></span></div>
                ${membros.length ? `<ul class="cs-socios">${membros.map(m => {
                    const p = m.person || {}, empresa = p.type === 'LEGAL' && cnpjValido(soCnpj(p.taxId));
                    return `<li><b>${escHtml(p.name || '')}${copiarIcone(p.name, 'o nome')}</b>
                        <span><i class="fa-regular fa-id-badge"></i> ${escHtml((m.role || {}).text || '')}${m.since ? ' – ' + fmtDataBR(m.since) : ''}</span>
                        ${p.taxId ? `<span><i class="fa-regular fa-address-card"></i> ${escHtml(empresa ? fmtCnpj(soCnpj(p.taxId)) : cpfMascarado(p.taxId))}${empresa ? ` <button type="button" class="cs-link" data-cs-cnpj="${escHtml(soCnpj(p.taxId))}">consultar</button>` : ''}</span>` : ''}
                        ${p.age ? `<span><i class="fa-solid fa-cake-candles"></i> ${escHtml(p.age)} anos</span>` : ''}
                        ${p.country ? `<span><i class="fa-solid fa-earth-americas"></i> ${escHtml(p.country.name)}</span>` : ''}</li>`; }).join('')}</ul>`
                    : '<p class="cs-vazio">Nenhum sócio informado.</p>'}
            </article>
        </div>
        <p class="cs-rodape"><i class="fa-solid fa-check"></i> Dados de ${fmtDataHora(d.updated) || '?'} via CNPJá (Receita Federal, Simples Nacional e Cadastro Centralizado de Contribuintes) •
            consultado em ${fmtDataHora(reg.em)} pela API ${reg.fonte}.</p>`);
}
/* Filtro das atividades (CNAE): código (com ou sem pontuação), tipo ou descrição, sem diferença de maiúsculas e acentos */
const textoDoFiltroCnae = s => semAcento(s).toLowerCase();
function filtrarAtividades(campo) {
    const termos = textoDoFiltroCnae(campo.value).split(/\s+/).filter(Boolean), cartaoA = campo.closest('.cs-cartao');
    const linhas = [...cartaoA.querySelectorAll('tr[data-cs-busca]')];
    let n = 0;
    linhas.forEach(tr => { const t = tr.dataset.csBusca, ok = termos.every(p => t.includes(p) || t.replace(/\D/g, '').includes(p.replace(/\D/g, '') || '§')); tr.hidden = !ok; n += ok; });
    cartaoA.querySelector('[data-cs-conta]').textContent = termos.length ? `${n} de ${linhas.length}` : linhas.length;
    cartaoA.querySelector('[data-cs-nenhuma]').hidden = n > 0;
}
/* Texto da ficha (botão copiar) */
function fichaEmTexto(reg) {
    const d = reg.dados || {}, c = d.company || {}, e = d.address || {};
    return [c.name, `CNPJ ${fmtCnpj(reg.num)} • ${(d.status || {}).text || ''}${d.statusDate ? ' desde ' + fmtDataBR(d.statusDate) : ''}`,
        c.nature && `Natureza jurídica: ${c.nature.text}`, c.equity != null && `Capital social: ${fmtMoeda(c.equity)}`, d.alias && `Nome fantasia: ${d.alias}`,
        `Endereço: ${[e.street && `${e.street}${e.number ? ', ' + e.number : ''}`, e.details, e.district, e.city && `${e.city} - ${e.state}`, fmtCep(e.zip)].filter(Boolean).join(', ')}`,
        d.mainActivity && `Atividade principal: ${fmtCnae(d.mainActivity.id)} ${d.mainActivity.text}`,
        (c.members || []).length && 'Sócios: ' + c.members.map(m => `${(m.person || {}).name} (${(m.role || {}).text})`).join('; ')].filter(Boolean).join('\n');
}
function renderRecentes() {
    const lista = Object.values(lerLocal(CHAVE_CONSULTAS, {})).sort((p, q) => q.em.localeCompare(p.em));
    html('cs-recentes', lista.length ? lista.map(r => `<button type="button" data-cs-cnpj="${r.num}" class="${consultaAtual && consultaAtual.num === r.num ? 'ativo' : ''}" title="${escHtml(((r.dados || {}).company || {}).name || '')}">`
        + `<b>${escHtml(((r.dados || {}).company || {}).name || fmtCnpj(r.num))}</b><small>${fmtCnpj(r.num)}</small></button>`).join('') : '<p class="cs-vazio">Nenhuma consulta ainda.</p>');
}

/* ---------- configuração da API comercial ---------- */
function mostrarOpcoesCnpja() {
    const op = opcoesCnpja(), temChave = !!chaveCnpja();
    $('cs-chave').value = ''; $('cs-chave').placeholder = temChave ? 'chave guardada neste navegador (digite outra para trocar)' : 'chave da API comercial';
    $('cs-comercial').checked = op.comercial; $('cs-simples').checked = op.simples; $('cs-inscricoes').checked = op.inscricoes; $('cs-suframa').checked = op.suframa; $('cs-cache').value = op.cache;
    $('cs-opcoes-comercial').classList.toggle('desligado', !op.comercial);
    $('cs-apagar-chave').disabled = !temChave; $('cs-ver-creditos').disabled = !temChave;
    txt('cs-fonte', op.comercial && temChave ? 'API comercial' : 'API aberta');
}
function guardarOpcoesCnpja() {
    gravarLocal(CHAVE_CNPJA_OPCOES, { comercial: $('cs-comercial').checked, simples: $('cs-simples').checked, inscricoes: $('cs-inscricoes').checked,
        suframa: $('cs-suframa').checked, cache: Math.max(0, Math.min(365, Math.round(+$('cs-cache').value || 0))) });
    mostrarOpcoesCnpja();
}
async function verCreditosCnpja() {
    txt('cs-creditos', 'consultando...');
    try {
        const r = await fetch(CNPJA_COMERCIAL + 'credit', { headers: { Authorization: chaveCnpja() } }), j = await r.json().catch(() => ({}));
        if (!r.ok) return txt('cs-creditos', r.status === 401 ? 'chave recusada pelo CNPJá' : `erro ${r.status}`);
        txt('cs-creditos', `${fmt((j.transient || 0) + (j.perpetual || 0), 0)} créditos (${fmt(j.transient || 0, 0)} do mês + ${fmt(j.perpetual || 0, 0)} acumulados)`);
    } catch (e) { txt('cs-creditos', 'sem conexão com o CNPJá'); }
}

function initConsulta() {
    $('cs-cnpj').addEventListener('input', e => {                       // máscara 00.000.000/0000-00 enquanto digita
        const n = soCnpj(e.target.value).slice(0, 14);
        e.target.value = n.length > 12 ? fmtCnpj(n.padEnd(14)).trim().replace(/-$/, '') : n.length > 8 ? `${n.slice(0, 2)}.${n.slice(2, 5)}.${n.slice(5, 8)}/${n.slice(8)}`
            : n.length > 5 ? `${n.slice(0, 2)}.${n.slice(2, 5)}.${n.slice(5)}` : n.length > 2 ? `${n.slice(0, 2)}.${n.slice(2)}` : n;
    });
    $('cs-form').addEventListener('submit', e => { e.preventDefault(); consultarCnpj($('cs-cnpj').value); });
    $('cs-b-config').addEventListener('click', () => { const p = $('cs-config'); p.hidden = !p.hidden; $('cs-b-config').setAttribute('aria-expanded', !p.hidden); mostrarOpcoesCnpja(); });
    $('cs-salvar-chave').addEventListener('click', () => {
        const k = $('cs-chave').value.trim();
        if (!k) return notaConsulta('Cole a chave da API comercial no campo antes de guardar.', true);
        try { localStorage.setItem(CHAVE_CNPJA, k); } catch (e) {}
        $('cs-comercial').checked = true; guardarOpcoesCnpja();
        notaConsulta('Chave guardada neste navegador; a API comercial ficou marcada (consome créditos). Use "Ver créditos" para conferir a chave.');
    });
    $('cs-apagar-chave').addEventListener('click', () => {
        try { localStorage.removeItem(CHAVE_CNPJA); } catch (e) {}
        $('cs-comercial').checked = false; guardarOpcoesCnpja(); txt('cs-creditos', '');
        notaConsulta('Chave apagada deste navegador: as consultas voltam para a API aberta.');
    });
    ['cs-comercial', 'cs-simples', 'cs-inscricoes', 'cs-suframa', 'cs-cache'].forEach(id => $(id).addEventListener('change', guardarOpcoesCnpja));
    $('cs-ver-creditos').addEventListener('click', verCreditosCnpja);
    $('cs-limpar-recentes').addEventListener('click', () => {
        if (!confirm('Apagar as consultas guardadas neste navegador?')) return;
        gravarLocal(CHAVE_CONSULTAS, {}); renderRecentes();
    });
    $('tab-consulta').addEventListener('click', e => {
        const cp = e.target.closest('[data-cs-copiar]'), cn = e.target.closest('[data-cs-cnpj]'), ac = e.target.closest('[data-cs-acao]'), ab = e.target.closest('[data-cs-aba]');
        if (cp) return copiarTexto(cp.dataset.csCopiar, 'Copiado: ' + cp.dataset.csCopiar);
        if (ab) {                                                           // abas Atividades | Inscrições estaduais | SUFRAMA
            const cartaoA = ab.closest('.cs-abas-cartao');
            cartaoA.querySelectorAll('[data-cs-aba]').forEach(b => { b.classList.toggle('ativo', b === ab); b.setAttribute('aria-selected', b === ab); });
            cartaoA.querySelectorAll('[data-cs-painel]').forEach(p => { p.hidden = p.dataset.csPainel !== ab.dataset.csAba; });
            const filtro = cartaoA.querySelector('.cs-filtro-cnae');
            if (filtro) filtro.hidden = ab.dataset.csAba !== 'atividades';                  // o filtro é das atividades
            return;
        }
        if (cn) return consultarCnpj(cn.dataset.csCnpj);
        if (!ac || !consultaAtual) return;
        const d = consultaAtual.dados || {}, c = d.company || {}, end = d.address || {};
        if (ac.dataset.csAcao === 'atualizar') return consultarCnpj(consultaAtual.num, { atualizar: true });
        if (ac.dataset.csAcao === 'copiar') return copiarTexto(fichaEmTexto(consultaAtual), 'Ficha copiada.');
        if (ac.dataset.csAcao === 'imovel') {
            preencherCampo('inp-proprietario', String(c.name || '').toUpperCase(), true);
            return avisoAcao(`PROPRIETÁRIO do Imóvel: ${c.name}`, 'Ver no Imóvel', () => openTab('tab-basico'), 8000);
        }
        if (ac.dataset.csAcao === 'mapa' && end.street) {                // a rua na busca do mapa (Visualizador; sem ele, o Imóvel)
            openTab($('tab-visualizador') ? 'tab-visualizador' : 'tab-basico');
            const busca = $('sig-busca');
            busca.value = end.street.replace(/^(RUA|R\.|AVENIDA|AV\.?|TRAVESSA|ALAMEDA)\s+/i, '');
            busca.dispatchEvent(new Event('input', { bubbles: true })); busca.focus();
        }
    });
    $('tab-consulta').addEventListener('input', e => { if (e.target.matches('.cs-filtro-cnae')) filtrarAtividades(e.target); });
    renderRecentes();
    abaTelaCheia('tab-consulta', 'cs-tela-cheia');                          // do tamanho da janela: só as listas rolam (estilo.css)
}

MODULO('consulta', { pronto: initConsulta });
