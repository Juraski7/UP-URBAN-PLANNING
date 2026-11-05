'use strict';
// ================= passo a passo (só no UP, aba COMPARTIMENTOS) =================
// 1 Apartamentos: uma tipologia de UH por vez, numa tabela de cômodos (largura × comprimento na face interna, pé-direito,
//   janela) e no desenho, que mostra só aquela UH, com 5 ferramentas ("Mais ferramentas" traz as outras).
//   UH digitada é ESQUEMÁTICA: os cômodos se arrumam sozinhos em fileiras (u.esq). Mexeu no desenho (parede, vértice,
//   cômodo novo), ela passa a ser DESENHADA (o desenho manda) e o arranjo automático para.
// 2 Edifício: por enquanto, o editor completo (pavimentos e blocos pelo desenho); EM CRIAÇÃO.
// 3 Conferir: o que não atende o Código de Obras, o que falta e o resumo do edifício; leva ao Empreendimento.
// 0 = desenho completo (o editor de antes, com todas as ferramentas).
const PASSOS_ATIVOS = EMBUTIDO && INST === 'compartimentos';
const NOMES_PASSO = { 1: 'Apartamentos', 2: 'Edifício', 3: 'Conferir' };
let PASSO = 0, TIPO_SEL = null, MAIS_FERR = false;
const FERR_PASSO1 = ['select', 'rect', 'poly', 'door', 'window'];

// ---- tipologias: as UHs; cópias iguais (mesmo nome e mesmo desenho) aparecem uma vez, com a quantidade ----
const QUARTO = /quarto|su[ií]te|dormit/i;
function assinaturaUH(u){ const rs = u.rooms.map(room).filter(Boolean); if (!rs.length) return '';
  const b = bbox(rs.flatMap(r => r.pts));
  return u.name + '|' + rs.map(r => r.name + ':' + r.pts.map(p => r3(p.x - b.x0) + ',' + r3(p.y - b.y0)).join(';')).sort().join('/'); }
function tipologias(){ const vistos = new Map();
  S.units.forEach(u => { const k = assinaturaUH(u); if (!k) return; const t = vistos.get(k); if (t) t.copias++; else vistos.set(k, { u, copias: 1 }); });
  return [...vistos.values()]; }
const soltos = () => S.rooms.filter(r => !unitOf(r.id) && !S.floors.some(p => (p.common || []).includes(r.id)));
const idsDoTipo = () => TIPO_SEL === 'soltos' ? soltos().map(r => r.id) : (unit(TIPO_SEL) || { rooms: [] }).rooms;
const proximaLetra = () => { const usados = new Set(S.units.map(u => u.name));
  for (let i = 0; i < 26; i++) { const n = 'UH ' + String.fromCharCode(65 + i); if (!usados.has(n)) return n; } return 'UH ' + (S.units.length + 1); };
function validarTipoSel(){
  if (TIPO_SEL === 'soltos' ? soltos().length : tipologias().some(t => t.u.id === TIPO_SEL)) return;
  const t = tipologias()[0]; TIPO_SEL = t ? t.u.id : soltos().length ? 'soltos' : null; }

// ---- medidas: a tabela fala em face interna (como o Código de Obras); o desenho guarda o eixo das paredes ----
const medidasInt = r => { const b = bbox(r.pts); return { w: r3(b.x1 - b.x0 - WALL), h: r3(b.y1 - b.y0 - WALL), b }; };
function retangulo(r, x0, y0, wInt, hInt){ const w = wInt + WALL, h = hInt + WALL;
  r.pts = [{ x: x0, y: y0 }, { x: x0 + w, y: y0 }, { x: x0 + w, y: y0 + h }, { x: x0, y: y0 + h }].map(p => ({ x: r3(p.x), y: r3(p.y) })); }
const assinaturaDesenho = u => u.rooms.map(id => { const r = room(id); return r ? ptsKey(r) : ''; }).join('/');
// esquemática: os cômodos em fileiras, na ordem da tabela, a partir do canto da UH; fileira com a largura de um quadrado folgado
function arrumar(u){ const rs = u.rooms.map(room).filter(r => r && isRect(r)); if (!rs.length) return;
  const b0 = bbox(rs.flatMap(r => r.pts)), ms = rs.map(r => ({ r, ...medidasInt(r) }));
  const areaEixo = ms.reduce((a, m) => a + (m.w + WALL) * (m.h + WALL), 0), larg = Math.max(...ms.map(m => m.w + WALL), Math.sqrt(areaEixo * 1.25));
  let x = 0, y = 0, alt = 0;
  ms.forEach(m => { if (x > 0 && x + m.w + WALL > larg + 1e-6) { y += alt; x = 0; alt = 0; }
    retangulo(m.r, b0.x0 + x, b0.y0 + y, m.w, m.h); x += m.w + WALL; alt = Math.max(alt, m.h + WALL); });
  S.openings.filter(o => o.auto && u.rooms.includes(o.room)).forEach(o => posicionarJanela(o, u));
  u.esq = true; u.esqSig = assinaturaDesenho(u); }
// janela da tabela: de correr, ventila metade (50%, visível e editável na tabela), na parede mais longa que fica no contorno da UH (senão, na mais longa), centrada
function posicionarJanela(o, u){ const r = room(o.room); if (!r) return;
  const b = bbox(u.rooms.map(room).filter(Boolean).flatMap(q => q.pts)), na = (v, w) => Math.abs(v - w) < 1e-3;
  let borda = -1, lb = 0, longa = 0, ll = 0;
  r.pts.forEach((p, i) => { const q = r.pts[(i + 1) % r.pts.length], L = edge(r, i).L;
    const fora = (na(p.x, b.x0) && na(q.x, b.x0)) || (na(p.x, b.x1) && na(q.x, b.x1)) || (na(p.y, b.y0) && na(q.y, b.y0)) || (na(p.y, b.y1) && na(q.y, b.y1));
    if (fora && L > lb) { borda = i; lb = L; } if (L > ll) { longa = i; ll = L; } });
  o.edge = borda >= 0 ? borda : longa; o.t = 0.5; clampT(o); }
const BANHO = /banh|lavabo|wc|sanit/i;
function janelaNova(r, w){ const banho = BANHO.test(r.name), { name, ...d } = OPEN_DEF.window;
  return { id: nid(), type: 'window', room: r.id, edge: 0, t: 0.5, ...d, ...camposDoModeloAtivo('window'), ...(banho ? { ht: 0.6, sill: 1.6 } : {}), w, auto: true, vent: camposDoModeloAtivo('window').vent || '50%' }; }

// ---- modelos para começar uma tipologia (medidas internas e largura da janela, m): ponto de partida, não é regra ----
const MODELOS_UH = {
  'Em branco': [['Sala', 3.5, 4.0, 2.0]],
  'Studio': [['Estar / Quarto', 3.5, 5.0, 2.2], ['Cozinha', 2.4, 2.5, 1.0], ['Banheiro', 1.5, 2.4, 0.6]],
  '1 quarto': [['Sala', 3.2, 4.0, 2.0], ['Quarto', 2.8, 3.0, 1.2], ['Cozinha', 2.4, 2.8, 1.0], ['Banheiro', 1.5, 2.4, 0.6], ['Área de Serviço', 1.5, 1.8, 0.8]],
  '2 quartos': [['Sala', 3.2, 4.2, 2.0], ['Quarto 1', 2.8, 3.0, 1.2], ['Quarto 2', 2.6, 2.8, 1.2], ['Cozinha', 2.4, 2.8, 1.0], ['Banheiro', 1.5, 2.4, 0.6], ['Área de Serviço', 1.5, 1.8, 0.8]],
  '3 quartos': [['Sala', 3.6, 4.5, 2.0], ['Suíte', 3.0, 3.2, 1.5], ['Quarto 2', 2.8, 3.0, 1.2], ['Quarto 3', 2.6, 2.8, 1.2], ['Banheiro Suíte', 1.5, 2.4, 0.6],
    ['Banheiro', 1.5, 2.4, 0.6], ['Cozinha', 2.6, 3.0, 1.2], ['Área de Serviço', 1.5, 2.0, 0.8]]
};
// a tipologia nova fica à esquerda de tudo o que já está desenhado
function novaTipologia(modelo){ snapshot();
  const rs = MODELOS_UH[modelo].map(([nome, w, h]) => { const r = { id: nid(), name: nome, pts: [], floor: 'liso', h: 2.8 }; retangulo(r, 0, 0, w, h); return r; });
  const u = { id: nid(), name: proximaLetra(), rooms: rs.map(r => r.id) };
  S.rooms.push(...rs); S.units.push(u);
  MODELOS_UH[modelo].forEach(([, , , j], i) => { if (j) S.openings.push(janelaNova(rs[i], j)); });
  arrumar(u);
  const outros = S.rooms.filter(r => !u.rooms.includes(r.id));
  if (outros.length) { const b = bbox(outros.flatMap(r => r.pts)), bu = bbox(rs.flatMap(r => r.pts)), dx = r3(b.x0 - 3 - bu.x1), dy = r3(b.y0 - bu.y0);
    rs.forEach(r => r.pts.forEach(p => { p.x = r3(p.x + dx); p.y = r3(p.y + dy); })); u.esqSig = assinaturaDesenho(u); }
  TIPO_SEL = u.id; sel = null; render(); zoomTo(u.rooms); return u; }
function duplicarTipologia(u){ snapshot(); const map = cloneRooms(u.rooms, spanX(u.rooms) + 1.5);
  const n = { id: nid(), name: proximaLetra(), rooms: u.rooms.map(id => map[id]), ...(u.esq ? { esq: true } : {}) };
  S.units.push(n); if (n.esq) n.esqSig = assinaturaDesenho(n); TIPO_SEL = n.id; sel = null; render(); zoomTo(n.rooms); }
function excluirTipologia(u){ if (!confirm(`Excluir a tipologia ${u.name} e os cômodos dela?`)) return; snapshot();
  S.rooms = S.rooms.filter(r => !u.rooms.includes(r.id)); S.openings = S.openings.filter(o => room(o.room));
  cleanGroups(); TIPO_SEL = null; sel = null; render(); fit(); }

// ---- edição pela tabela ----
function alterarComodo(r, campo, valor){
  const u = unitOf(r.id), num = parseFloat(String(valor).replace(',', '.'));
  if (campo === 'nome') { r.name = String(valor).trim() || r.name; return true; }
  if (campo === 'pe') { if (!(num > 1)) return false; r.h = r3(num); return true; }
  if (campo === 'larg' || campo === 'comp') { if (!isRect(r) || !(num >= 0.3)) return false;
    const m = medidasInt(r), xMenor = m.w <= m.h;                              // largura = o lado menor (como no quadro)
    const nw = (campo === 'larg') === xMenor ? num : m.w, nh = (campo === 'larg') === xMenor ? m.h : num;
    retangulo(r, m.b.x0, m.b.y0, nw, nh); S.openings.filter(o => o.room === r.id).forEach(clampT);
    if (u && u.esq) arrumar(u); return true; }
  const jan = S.openings.find(o => o.room === r.id && o.type === 'window');
  if (campo === 'janela') {
    if (!(num > 0)) { if (jan) S.openings = S.openings.filter(o => o !== jan); return true; }
    if (jan) { jan.w = r3(num); clampT(jan); return true; }
    const o = janelaNova(r, r3(num)); S.openings.push(o); if (u) posicionarJanela(o, u); else clampT(o); return true; }
  if (campo === 'vent') { if (!jan) return false; jan.vent = String(valor).trim(); return true; }
  return false; }
function novoComodo(){ const u = unit(TIPO_SEL), rs = idsDoTipo().map(room).filter(Boolean);
  const r = { id: nid(), name: 'Cômodo ' + (rs.length + 1), pts: [], floor: 'liso', h: 2.8 };
  const b = rs.length ? bbox(rs.flatMap(q => q.pts)) : { x1: 0, y0: 0 };
  retangulo(r, b.x1, b.y0, 3, 3); snapshot(); S.rooms.push(r); if (u) { u.rooms.push(r.id); if (u.esq) arrumar(u); }
  sel = { kind: 'room', id: r.id }; render(); }
function tirarComodo(r){ snapshot(); S.rooms = S.rooms.filter(x => x !== r); S.openings = S.openings.filter(o => o.room !== r.id);
  const u = unitOf(r.id); cleanGroups(); if (u && unit(u.id) && unit(u.id).esq) arrumar(unit(u.id)); if (sel && sel.id === r.id) sel = null; render(); }

// ---- situação do Código de Obras (calculada no UP e mandada para cá: VERIF) ----
const situacao = id => VERIF && VERIF.porComodo[id] ? VERIF.porComodo[id].s : null;
function situacaoUH(ids){ const ss = ids.map(situacao).filter(Boolean), f = ss.filter(s => s === 'fail').length;
  if (!ss.length) return ['', ''];
  return f ? ['fail', f === 1 ? '1 não atende' : f + ' não atendem'] : ss.includes('na') ? ['na', 'falta dado'] : ['ok', 'atende']; }
const SELO = { ok: '✓', fail: '✕', na: '!', warn: '!' };
function croquiMini(ids){ const rs = ids.map(room).filter(Boolean); if (!rs.length) return '';
  const b = bbox(rs.flatMap(r => r.pts)), m = 0.2;
  return `<svg viewBox="${b.x0 - m} ${b.y0 - m} ${b.x1 - b.x0 + 2 * m} ${b.y1 - b.y0 + 2 * m}" aria-hidden="true">${rs.map(r =>
    `<path d="M${r.pts.map(p => p.x + ' ' + p.y).join('L')}Z" class="pt-${situacao(r.id) || 'x'}"/>`).join('')}</svg>`; }

// ---- telas ----
function renderBarraPassos(){ const b = $('passos'); b.hidden = !PASSO; if (!PASSO) return;
  const feito = { 1: tipologias().length > 0, 2: S.floors.some(p => !isPlat(p) && p.units.length), 3: false };
  b.innerHTML = [1, 2, 3].map(n => `<button type="button" class="passo${PASSO === n ? ' on' : ''}${feito[n] && PASSO !== n ? ' feito' : ''}" data-passo="${n}">
      <i>${feito[n] && PASSO !== n ? '✓' : n}</i>${NOMES_PASSO[n]}${n === 2 ? ' <em>EM CRIAÇÃO</em>' : ''}</button>`).join('')
    + `<span class="sp"></span>${PASSO < 3 ? `<button type="button" class="btn act on" id="passoProx">Próximo: ${NOMES_PASSO[PASSO + 1]} →</button>` : ''}
      <button type="button" class="btn" id="passoCompleto" title="O editor completo, com todas as ferramentas, o navegador e o organizador">✏️ Desenho completo</button>`;
  b.querySelectorAll('[data-passo]').forEach(x => x.onclick = () => irPasso(+x.dataset.passo));
  if ($('passoProx')) $('passoProx').onclick = () => irPasso(PASSO + 1);
  $('passoCompleto').onclick = () => irPasso(0); }
function renderTipos(){ const L = $('passoTipos'); L.hidden = PASSO !== 1; if (L.hidden) return;
  const ts = tipologias(), ss = soltos();
  L.innerHTML = `<h5>Tipologias de UH</h5>` + ts.map(({ u, copias }) => { const [s, txt] = situacaoUH(u.rooms), q = u.rooms.map(room).filter(r => r && QUARTO.test(r.name)).length;
      return `<div class="ptCard${u.id === TIPO_SEL ? ' on' : ''}" data-tp="${u.id}" title="Clique para editar esta tipologia">${croquiMini(u.rooms)}
        <div><b>${esc(u.name)}</b><span>${q ? q + (q > 1 ? ' quartos' : ' quarto') + ' · ' : ''}${fmt(unitArea(u))} m²${copias > 1 ? ` · ×${copias} no projeto` : ''}</span>
        ${s ? `<em class="${s}">${SELO[s]} ${txt}</em>` : ''}<small>${u.esq ? 'esquemática' : 'desenhada'}</small></div>
        <span class="ptAcoes"><button type="button" data-dup="${u.id}" title="Duplicar como nova tipologia">⧉</button><button type="button" data-del="${u.id}" title="Excluir">🗑</button></span></div>`; }).join('')
    + (ss.length ? `<div class="ptCard soltos${TIPO_SEL === 'soltos' ? ' on' : ''}" data-tp="soltos"><div><b>Cômodos sem UH</b><span>${ss.length} cômodo(s)</span></div></div>` : '')
    + `<button type="button" class="btn act on ptNovo" id="ptNovo">＋ Nova tipologia</button>
       <div id="ptModelos" hidden><div class="small">Começar com:</div>${Object.keys(MODELOS_UH).map(k => `<button type="button" class="btn" data-modelo="${esc(k)}">${esc(k)}</button>`).join('')}
       <div class="small">Os modelos são só um ponto de partida: ajuste as medidas na tabela.</div></div>`
    + (ts.length ? '' : '<div class="small ptVazio">Comece pela tipologia do apartamento: escolha um modelo e ajuste as medidas na tabela, ou desenhe os cômodos.</div>');
  L.querySelectorAll('[data-tp]').forEach(c => c.onclick = e => { if (e.target.closest('button')) return; TIPO_SEL = c.dataset.tp; sel = null; render(); zoomTo(idsDoTipo()); });
  L.querySelectorAll('[data-dup]').forEach(x => x.onclick = () => duplicarTipologia(unit(x.dataset.dup)));
  L.querySelectorAll('[data-del]').forEach(x => x.onclick = () => excluirTipologia(unit(x.dataset.del)));
  $('ptNovo').onclick = () => { $('ptModelos').hidden = !$('ptModelos').hidden; };
  L.querySelectorAll('[data-modelo]').forEach(x => x.onclick = () => novaTipologia(x.dataset.modelo)); }
function tabelaTipo(){ const u = unit(TIPO_SEL), rs = idsDoTipo().map(room).filter(Boolean);
  if (!u && TIPO_SEL !== 'soltos') return `<h3>Apartamentos</h3><div class="small">Crie a primeira tipologia em <b>＋ Nova tipologia</b>, à esquerda.</div>`;
  const linha = r => { const m = medidasInt(r), rt = isRect(r), jan = S.openings.find(o => o.room === r.id && o.type === 'window'), s = situacao(r.id);
    const inp = (k, v, extra = '') => `<input data-k="${r.id}|${k}" value="${esc(v)}" ${extra}>`;
    return `<tr data-linha="${r.id}" class="${sel && sel.kind === 'room' && sel.id === r.id ? 'on' : ''}">
      <td>${inp('nome', r.name, 'list="ptNomes" class="nome"')}</td>
      <td>${rt ? inp('larg', fmt(Math.min(m.w, m.h))) : '<span class="ptDes" title="Cômodo desenhado fora do retângulo: as medidas vêm do desenho">desenho</span>'}</td>
      <td>${rt ? inp('comp', fmt(Math.max(m.w, m.h))) : ''}</td>
      <td class="n">${fmt(aUtil(r))}</td>
      <td>${inp('pe', fmt(r.h || 2.8))}</td>
      <td>${inp('janela', jan ? fmt(jan.w) : '', 'placeholder="—"')}</td>
      <td>${inp('vent', jan ? jan.vent || '' : '', `placeholder="${jan ? '50%' : ''}" ${jan ? '' : 'disabled'}`)}</td>
      <td class="n">${s ? `<span class="ptSit ${s}" title="${esc(((VERIF.porComodo[r.id].itens || []).filter(x => x.s !== 'ok').map(x => x.nome + ': ' + x.texto)).join('\n') || 'Atende')}">${SELO[s]}</span>` : ''}</td>
      <td><button type="button" class="ptX" data-tirar="${r.id}" title="Tirar o cômodo">✕</button></td></tr>`; };
  return `<h3>${u ? 'Tipologia' : 'Cômodos sem UH'}</h3>
    ${u ? `<label>Nome</label><input id="ptNome" value="${esc(u.name)}">
      <div class="ptModo ${u.esq ? 'esq' : ''}">${u.esq ? '▦ <b>Esquemática</b>: os cômodos se arrumam sozinhos. Mexa no desenho para ela passar a ser desenhada.'
        : '✏️ <b>Desenhada</b>: o desenho manda; a tabela muda só o cômodo.'}</div>` : ''}
    <div class="ptTabela"><table><thead><tr><th>Cômodo</th><th title="Lado menor, na face interna (m)">Larg.</th><th title="Lado maior, na face interna (m)">Comp.</th><th title="Área útil (m²)">Área</th>
      <th title="Pé-direito (m)">P.D.</th><th title="Largura da janela (m)">Janela</th><th title="Área ventilada da janela: m² ou %">Vent.</th><th title="Código de Obras">CO</th><th></th></tr></thead>
      <tbody>${rs.map(linha).join('')}</tbody></table></div>
    <datalist id="ptNomes">${PRESETS.map(p => `<option value="${esc(p)}">`).join('')}</datalist>
    <div class="ptBotoes"><button type="button" class="btn act on" id="ptAdd">＋ Cômodo</button>
      ${u && !u.esq ? '<button type="button" class="btn act" id="ptArrumar" title="Volta a arrumar os cômodos sozinho (perde a posição desenhada)">▦ Arrumar sozinho</button>' : ''}
      ${!u ? `<button type="button" class="btn act" id="ptAgrupar">Agrupar em UH</button>` : ''}</div>
    <div class="small">${rs.length} cômodo(s) · ${fmt(rs.reduce((a, r) => a + aUtil(r), 0))} m² de área útil. Medidas na face interna das paredes. Clique numa linha para ver o cômodo no desenho e o bloco do Código de Obras.</div>
    ${sel && sel.kind === 'room' ? '<hr class="ptSep">' : ''}`; }
let _foco = null;                                         // campo da tabela com o foco, para voltar a ele depois de redesenhar
function ligarTabela(){ const s = $('side'), u = unit(TIPO_SEL);
  s.querySelectorAll('[data-k]').forEach(inp => inp.onchange = () => { const [id, k] = inp.dataset.k.split('|'), r = room(id); if (!r) return;
    snapshot(); if (!alterarComodo(r, k, inp.value)) undoStack.pop();
    setTimeout(() => { _foco = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.k; render(); }, 0); });
  s.querySelectorAll('[data-linha]').forEach(tr => tr.onclick = e => { if (e.target.closest('input,button')) return; sel = { kind: 'room', id: tr.dataset.linha }; render(); });
  s.querySelectorAll('[data-tirar]').forEach(b => b.onclick = () => tirarComodo(room(b.dataset.tirar)));
  if ($('ptNome')) $('ptNome').onchange = e => { snapshot(); u.name = e.target.value.trim() || u.name; render(); };
  if ($('ptAdd')) $('ptAdd').onclick = novoComodo;
  if ($('ptArrumar')) $('ptArrumar').onclick = () => { if (!confirm('Arrumar os cômodos sozinho? A posição desenhada se perde.')) return; snapshot(); arrumar(u); render(); zoomTo(u.rooms); };
  if ($('ptAgrupar')) $('ptAgrupar').onclick = () => { const ids = soltos().map(r => r.id), n = proximaLetra(); createUnit(ids, n); TIPO_SEL = S.units.find(x => x.name === n).id; sel = null; render(); };
  if (_foco) { const f = s.querySelector(`[data-k="${_foco}"]`); if (f) { f.focus(); f.select && f.select(); } _foco = null; } }
function conferir(){
  const ts = tipologias(), linhas = [];
  ts.forEach(({ u }) => u.rooms.map(room).filter(Boolean).forEach(r => { const v = VERIF && VERIF.porComodo[r.id]; if (!v || v.s === 'ok') return;
    linhas.push(`<div class="cfItem ${v.s}"><div><b>${esc(u.name)} · ${esc(r.name)}</b>${(v.itens || []).filter(x => x.s !== 'ok').map(x => `<span>${esc(x.nome)}: ${esc(x.texto)}</span>`).join('')}</div>
      <button type="button" class="btn act" data-corrigir="${u.id}|${r.id}">Corrigir</button></div>`); }));
  const ed = resumoEdificio(), uhsDesenho = S.units.length;
  const kv = (k, v) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`;
  return `<h3>Conferir</h3>
    <h4>Código de Obras</h4>${linhas.length ? linhas.join('') : ts.length ? '<div class="cfItem ok"><div><b>✓ Todos os cômodos das tipologias atendem</b></div></div>' : '<div class="small">Nenhuma tipologia ainda: comece pelo passo 1.</div>'}
    <h4>Edifício</h4>${ed.tipologias.length ? ed.tipologias.map((t, i) => kv(`Bloco ${ed.tipologias.length > 1 ? i + 1 + ' ' : ''}(${t.torres > 1 ? t.torres + ' iguais' : '1'})`, `${t.pav} pav. · ${t.aptos} UH/pav. · AC ${fmt(t.acTerreo)} m² térreo`)).join('')
      + kv('UHs no edifício', ed.uhs) : `<div class="small">${uhsDesenho} UH(s) desenhada(s), sem pavimento montado: monte os pavimentos no passo 2.</div>`}
    ${(ed.avisos || []).map(a => `<div class="small">⚠ ${esc(a)}</div>`).join('')}
    <button type="button" class="btn act on cfLevar" id="cfLevar">Levar ao Empreendimento →</button>
    <div class="small">Abre o quadro de áreas do Empreendimento, com o botão para preenchê-lo pela planta.</div>`; }
function ligarConferir(){
  $('side').querySelectorAll('[data-corrigir]').forEach(b => b.onclick = () => { const [u, r] = b.dataset.corrigir.split('|'); TIPO_SEL = u; irPasso(1); sel = { kind: 'room', id: r }; render(); });
  $('cfLevar').onclick = () => parent.postMessage({ app: 'plantalab', inst: INST, tipo: 'ir-empreendimento' }, '*'); }

// ---- trocar de passo ----
function larguraPainel(){ let w = SIDE_W; try { w = +localStorage.getItem('plantalab.painel') || SIDE_W; } catch (e) {}
  $('side').style.width = Math.min(640, Math.max(240, PASSO === 1 ? Math.max(w, 470) : w)) + 'px'; }
function irPasso(n){ PASSO = n; MAIS_FERR = false; sel = null; draft = null; if (n !== 1) dentro = null;
  try { localStorage.setItem('plantalab.passo', String(n)); } catch (e) {}
  document.body.classList.toggle('passos', n > 0); [1, 2, 3].forEach(k => document.body.classList.toggle('passo-' + k, n === k));
  if (n === 1) validarTipoSel();
  larguraPainel(); if (tool !== 'select') setTool('select'); else { buildTools(); render(); }
  fit(); }

if (PASSOS_ATIVOS) {
  // o que fica oculto no passo 1: tudo o que não é da tipologia escolhida (keyedLayer em render.js pergunta aqui)
  let _visiveis = null;
  ocultoItem = it => { if (!_visiveis) return false; const rid = it.pts ? it.id : it.room; return !!rid && !_visiveis.has(rid); };
  const ajustarDentroOriginal = ajustarDentro;
  ajustarDentro = () => { if (PASSO !== 1) return ajustarDentroOriginal();
    dentro = unit(TIPO_SEL) ? { kind: 'unit', id: TIPO_SEL } : null;                    // o clique pega o cômodo da tipologia
    if (sel && !['room', 'rooms', 'opening', 'dim'].includes(sel.kind)) sel = null; };
  const renderDentroOriginal = renderDentro;
  renderDentro = () => { if (PASSO === 1) { $('dentroBar').hidden = true; return; } renderDentroOriginal(); };
  // cômodo desenhado no passo 1 entra na tipologia aberta
  const aoCriarOriginal = aoCriarComodo;
  aoCriarComodo = r => { aoCriarOriginal(r); const u = PASSO === 1 && unit(TIPO_SEL); if (u) u.rooms.push(r.id); };
  const renderOriginal = render;
  render = () => {
    // esquemática que foi mexida no desenho passa a ser desenhada
    S.units.forEach(u => { if (u.esq && u.esqSig !== assinaturaDesenho(u)) { delete u.esq; delete u.esqSig; } });
    if (PASSO === 1) validarTipoSel();
    _visiveis = PASSO === 1 ? new Set(idsDoTipo()) : null;
    renderOriginal(); renderBarraPassos(); renderTipos();
    $('passoAviso').hidden = PASSO !== 2; };
  const renderSideOriginal = renderSide;
  renderSide = () => { const s = $('side');
    if (PASSO === 3) { s.innerHTML = conferir(); ligarConferir(); return; }
    renderSideOriginal(); if (PASSO !== 1) return;
    if (!(sel && ['room', 'opening', 'rooms'].includes(sel.kind))) s.innerHTML = '';
    s.insertAdjacentHTML('afterbegin', tabelaTipo()); ligarTabela(); };
  const buildToolsOriginal = buildTools;
  buildTools = () => {
    if (PASSO === 1 && !MAIS_FERR) { const todos = TOOLS.splice(0);
      todos.filter(o => !o.id || FERR_PASSO1.includes(o.id)).forEach((o, i, a) => { if (!o.sep || (TOOLS.length && !TOOLS[TOOLS.length - 1].sep && i < a.length - 1)) TOOLS.push(o); });
      try { buildToolsOriginal(); } finally { TOOLS.splice(0, TOOLS.length, ...todos); } }
    else buildToolsOriginal();
    if (PASSO === 1) { $('tools').insertAdjacentHTML('beforeend', `<button type="button" class="btn ptMais" id="ptMais">${MAIS_FERR ? '− Menos ferramentas' : '＋ Mais ferramentas'}</button>`);
      $('ptMais').onclick = () => { MAIS_FERR = !MAIS_FERR; buildTools(); }; } };
  const fitOriginal = fit;
  fit = () => { if (PASSO === 1 && idsDoTipo().length) { zoomTo(idsDoTipo()); render(); return; } fitOriginal(); };
  let inicial = 1; try { const v = localStorage.getItem('plantalab.passo'); if (v !== null && NOMES_PASSO[+v] !== undefined || v === '0') inicial = +v; } catch (e) {}
  PASSO = inicial; document.body.classList.toggle('passos', PASSO > 0); [1, 2, 3].forEach(k => document.body.classList.toggle('passo-' + k, PASSO === k));
}
