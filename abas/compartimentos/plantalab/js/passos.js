'use strict';
// ================= passo a passo (só no UP, aba COMPARTIMENTOS) =================
// Bloco (4 por dentro, o primeiro da barra): os tipos de bloco, seus contornos (tipo e térreo), entorno e números; ver abaixo.
// 1 Apartamentos: uma tipologia de UH por vez, numa tabela de cômodos (largura × comprimento na face interna, pé-direito,
//   janela) e no desenho, que mostra só aquela UH (e os blocos tracejados, para desenhar dentro), com a barra inteira.
//   UH digitada é ESQUEMÁTICA: os cômodos se arrumam sozinhos em fileiras (u.esq). Mexeu no desenho (parede, vértice,
//   cômodo novo), ela passa a ser DESENHADA (o desenho manda) e o arranjo automático para.
// 2 Edifício: o corte do bloco e cada pavimento montado por números (UHs de cada tipologia, corredor, núcleo); ver abaixo.
// 3 Conferir: o que não atende o Código de Obras, o que falta e o resumo do edifício; leva ao Empreendimento.
// 0 = desenho completo (o editor de antes, com todas as ferramentas).
const PASSOS_ATIVOS = EMBUTIDO && INST === 'compartimentos';
const NOMES_PASSO = { 4: 'Bloco', 1: 'Apartamentos', 2: 'Edifício', 3: 'Conferir' };
// ordem na barra (o Bloco, número 4 por dentro, vem primeiro) e o Próximo de cada um: do Bloco já se vai ao Edifício
const ORDEM_PASSOS = [4, 1, 2, 3], PROXIMO_PASSO = { 4: 2, 1: 2, 2: 3 };
let PASSO = 0, TIPO_SEL = null;
var aoCriarEscada = null;               // passo a passo: liga a escada nova à tipologia aberta
const BARRA_TODA = ['select', 'rect', 'poly', 'door', 'window', 'stair', 'measure'];
const FERR_PASSO = { 4: BARRA_TODA, 1: BARRA_TODA, 2: ['select'] };

// ---- índices de um redesenho: room()/unit() varrem a lista inteira a cada chamada; durante o render (que roda a cada
// movimento do mouse num arrasto) as funções deste arquivo consultam estes mapas. Fora do render, _memo é null e vale
// a busca normal, que sempre vê o estado atual ----
let _memo = null;
function indices(){
  const rooms = new Map(S.rooms.map(r => [r.id, r])), units = new Map(S.units.map(u => [u.id, u]));
  const openings = new Map(), stairs = new Map();
  S.openings.forEach(o => { let a = openings.get(o.room); if (!a) openings.set(o.room, a = []); a.push(o); });
  S.stairs.forEach(st => { let a = stairs.get(st.room); if (!a) stairs.set(st.room, a = []); a.push(st); });
  return { rooms, units, openings, stairs, sigTipo: new Map() };
}
const roomDe = id => _memo ? _memo.rooms.get(id) : room(id);
const unitDe = id => _memo ? _memo.units.get(id) : unit(id);
const roomsDe = ids => ids.map(roomDe).filter(Boolean);
const areaDe = ids => roomsDe(ids).reduce((a, r) => a + aUtil(r), 0);
const bboxDe = ids => bbox(roomsDe(ids).flatMap(r => r.pts));

// ---- tipologias: as UHs; cópias iguais (mesmo nome e mesmo desenho) aparecem uma vez, com a quantidade ----
const QUARTO = /quarto|su[ií]te|dormit/i;
function assinaturaUH(u){ const rs = roomsDe(u.rooms); if (!rs.length) return '';
  const b = bbox(rs.flatMap(r => r.pts));
  return u.name + '|' + rs.map(r => r.name + ':' + r.pts.map(p => r3(p.x - b.x0) + ',' + r3(p.y - b.y0)).join(';')).sort().join('/'); }
// cópia feita pelo passo Edifício: u.de = id da tipologia de origem
const ehCopia = u => !!u.de && !!unitDe(u.de);
// representante de cada grupo: de preferência a UH que não está num pavimento (a tipologia de origem)
function tipologias(){ if (_memo && _memo.tip) return _memo.tip;
  const vistos = new Map(), chave = new Map(), emPav = new Set(S.floors.flatMap(p => p.units));
  const ord = S.units.filter(u => !ehCopia(u)).sort((a, b) => emPav.has(a.id) - emPav.has(b.id));
  ord.forEach(u => { const k = assinaturaUH(u); if (!k) return; chave.set(u.id, k); const t = vistos.get(k); if (t) { t.copias++; t.ids.push(u.id); } else vistos.set(k, { u, copias: 1, ids: [u.id] }); });
  S.units.filter(ehCopia).forEach(u => { const t = vistos.get(chave.get(u.de)); if (t) { t.copias++; t.ids.push(u.id); } });
  const ts = [...vistos.values()]; ts.forEach(t => t.set = new Set(t.ids)); if (_memo) _memo.tip = ts; return ts; }
const noEdificio = t => S.floors.reduce((a, p) => a + p.units.filter(id => t.set.has(id)).length * (isPlat(p) ? 0 : p.rep || 1), 0);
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
const assinaturaDesenho = u => u.rooms.map(id => { const r = roomDe(id); return r ? ptsKey(r) : ''; }).join('/');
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
function excluirTipologia(u){ if (!confirm(`Excluir a tipologia ${u.name} e os cômodos dela?${S.units.some(c => c.de === u.id) ? ' As cópias dela nos pavimentos também saem.' : ''}`)) return; snapshot();
  S.rooms = S.rooms.filter(r => !u.rooms.includes(r.id)); S.openings = S.openings.filter(o => room(o.room));
  S.stairs = S.stairs.filter(st => st.unit !== u.id && !u.rooms.includes(st.room));   // as escadas da tipologia (e dos cômodos dela) saem com ela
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
function croquiMini(ids){ const rs = roomsDe(ids); if (!rs.length) return '';
  const b = bbox(rs.flatMap(r => r.pts)), m = 0.2;
  return `<svg viewBox="${b.x0 - m} ${b.y0 - m} ${b.x1 - b.x0 + 2 * m} ${b.y1 - b.y0 + 2 * m}" aria-hidden="true">${rs.map(r =>
    `<path d="M${r.pts.map(p => p.x + ' ' + p.y).join('L')}Z" class="pt-${situacao(r.id) || 'x'}"/>`).join('')}</svg>`; }

// ---- telas ----
function renderBarraPassos(){ const b = $('passos'); b.hidden = !PASSO; if (!PASSO) return;
  const feito = { 4: S.blocks.some(x => x.contorno), 1: tipologias().length > 0, 2: S.floors.some(p => !isPlat(p) && uhsDoPav(p)), 3: false };
  b.innerHTML = ORDEM_PASSOS.map((n, k) => `<button type="button" class="passo${PASSO === n ? ' on' : ''}${feito[n] && PASSO !== n ? ' feito' : ''}" data-passo="${n}">
      <i>${feito[n] && PASSO !== n ? '✓' : k + 1}</i>${NOMES_PASSO[n]}</button>`).join('')
    + `<span class="sp"></span>${PROXIMO_PASSO[PASSO] ? `<button type="button" class="btn act on" id="passoProx">Próximo: ${NOMES_PASSO[PROXIMO_PASSO[PASSO]]} →</button>` : ''}
      <button type="button" class="btn" id="passoCompleto" title="O editor completo, com todas as ferramentas, o navegador e o organizador">✏️ Desenho completo</button>`;
  b.querySelectorAll('[data-passo]').forEach(x => x.onclick = () => irPasso(+x.dataset.passo));
  if ($('passoProx')) $('passoProx').onclick = () => irPasso(PROXIMO_PASSO[PASSO]);
  $('passoCompleto').onclick = () => irPasso(0); }
function renderTipos(){ const L = $('passoTipos'); L.hidden = PASSO !== 1; if (L.hidden) return;
  const ts = tipologias(), ss = soltos(), bs = S.blocks.filter(x => x.contorno && x.contorno.length >= 3 && catDe(x) === 'res'), ba = blocoAtual();
  // em qual pavimento de bloco desenhar (a forma dele aparece tracejada)
  const dentroDe = bs.length ? `<label class="ptDentro" title="A forma deste pavimento aparece tracejada: desenhe as UHs dentro dela">Desenhar dentro de
      <select id="ptPlanta">${bs.map(x => `<optgroup label="${esc(x.name)}">${plantasDe(x).map(p => `<option value="${x.id}|${p.id}" ${x === ba && p.id === plantaAtual(x).id ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}</optgroup>`).join('')}</select></label>` : '';
  L.innerHTML = dentroDe + `<h5>Tipologias de UH</h5>` + ts.map(t => { const u = t.u, n = noEdificio(t), [s, txt] = situacaoUH(u.rooms), q = roomsDe(u.rooms).filter(r => QUARTO.test(r.name)).length;
      return `<div class="ptCard${u.id === TIPO_SEL ? ' on' : ''}" data-tp="${u.id}" title="Clique para editar esta tipologia">${croquiMini(u.rooms)}
        <div><b>${esc(u.name)}</b><span>${q ? q + (q > 1 ? ' quartos' : ' quarto') + ' · ' : ''}${fmt(areaDe(u.rooms))} m²${n ? ` · ${n} no edifício` : ''}</span>
        ${s ? `<em class="${s}">${SELO[s]} ${txt}</em>` : ''}<small>${u.esq ? 'esquemática' : 'desenhada'}</small></div>
        <span class="ptAcoes"><button type="button" data-dup="${u.id}" title="Duplicar como nova tipologia">⧉</button><button type="button" data-del="${u.id}" title="Excluir">🗑</button></span></div>`; }).join('')
    + (ss.length ? `<div class="ptCard soltos${TIPO_SEL === 'soltos' ? ' on' : ''}" data-tp="soltos"><div><b>Cômodos sem UH</b><span>${ss.length} cômodo(s)</span></div></div>` : '')
    + `<button type="button" class="btn act on ptNovo" id="ptNovo">＋ Nova tipologia</button>
       <div id="ptModelos" hidden><div class="small">Começar com:</div>${Object.keys(MODELOS_UH).map(k => `<button type="button" class="btn" data-modelo="${esc(k)}">${esc(k)}</button>`).join('')}
       <div class="small">Os modelos são só um ponto de partida: ajuste as medidas na tabela.</div></div>`
    + (ts.length ? '' : '<div class="small ptVazio">Comece pela tipologia do apartamento: escolha um modelo e ajuste as medidas na tabela, ou desenhe os cômodos.</div>');
  L.querySelectorAll('[data-tp]').forEach(c => c.onclick = e => { if (e.target.closest('button')) return; TIPO_SEL = c.dataset.tp; sel = null; render(); zoomTo(idsDoTipo()); });
  if ($('ptPlanta')) $('ptPlanta').onchange = e => { const [bi, pi] = e.target.value.split('|'); BLOCO_SEL = bi; PLANTA_SEL = pi; render(); fit(); };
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
      <th title="Pé-direito (m)">P.D.</th><th title="Largura da janela (m)">Janela</th><th title="Área ventilada da janela: m² ou %">Vent.</th><th title="Código de Obras: ✓ atende · ✕ não atende · ! falta dado (passe o mouse no símbolo para ver o motivo)">Cód. Obras</th><th></th></tr></thead>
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
  return `<h3>Conferir</h3>
    <h4>Código de Obras</h4>${linhas.length ? linhas.join('') : ts.length ? '<div class="cfItem ok"><div><b>✓ Todos os cômodos das tipologias atendem</b></div></div>' : '<div class="small">Nenhuma tipologia ainda: comece pelo passo 1.</div>'}
    <h4>Edifício</h4>${ed.tipologias.length ? ed.tipologias.map((t, i) => kv(`Bloco ${ed.tipologias.length > 1 ? i + 1 + ' ' : ''}(${t.torres > 1 ? t.torres + ' iguais' : '1'})`, `${t.pav} pav. · ${t.aptos} UH/pav. · AC ${fmt(t.acTerreo)} m² térreo`)).join('')
      + kv('UHs no edifício', ed.uhs) : `<div class="small">${uhsDesenho} UH(s) desenhada(s), sem pavimento montado: monte os pavimentos no passo 2.</div>`}
    ${(ed.avisos || []).map(a => `<div class="small">⚠ ${esc(a)}</div>`).join('')}
    <button type="button" class="btn act on cfLevar" id="cfLevar">Levar ao Empreendimento →</button>
    <div class="small">Abre o quadro de áreas do Empreendimento, com o botão para preenchê-lo pela planta.</div>`; }
// linha "nome: valor" dos painéis Conferir e Edifício (o título da linha aparece ao passar o mouse)
const kv = (k, v, t = '') => `<div class="kv"${t ? ` title="${esc(t)}"` : ''}><span>${k}</span><b>${v}</b></div>`;
function ligarConferir(){
  $('side').querySelectorAll('[data-corrigir]').forEach(b => b.onclick = () => { const [u, r] = b.dataset.corrigir.split('|'); TIPO_SEL = u; irPasso(1); sel = { kind: 'room', id: r }; render(); });
  $('cfLevar').onclick = () => parent.postMessage({ app: 'plantalab', inst: INST, tipo: 'ir-empreendimento' }, ORIGEM_MSG); }

// ================= passo 2: Edifício =================
// Pavimento montado por números (p.gen): quantas UHs de cada tipologia, a largura do corredor e o núcleo (escada + elevador).
// As UHs do pavimento são cópias da tipologia (u.de = id dela, typo = nome) e se refazem quando ela muda no passo 1.
// Arranjo: UHs em duas fileiras, uma de cada lado do corredor; o núcleo na ponta do corredor. O corredor e o núcleo são a
// área comum do pavimento (p.common, r.auto). Mexeu no desenho do pavimento: ele passa a ser desenhado (o desenho manda).
const CORREDOR_PADRAO = 1.5, NUCLEO_PADRAO = { w: 3.0, d: 6.0 };     // m, face interna; A VALIDAR (norma 'planilha')
let PAV_SEL = null, BLOCO_SEL = null;
function sigTipo(u){ if (_memo && _memo.sigTipo.has(u.id)) return _memo.sigTipo.get(u.id);     // o mesmo tipo repete em vários pavimentos
  const pos = new Map(u.rooms.map((id, i) => [id, i]));
  const ops = _memo ? u.rooms.flatMap(id => _memo.openings.get(id) || []) : S.openings.filter(o => pos.has(o.room));
  const sts = _memo ? u.rooms.flatMap(id => _memo.stairs.get(id) || []) : S.stairs.filter(st => pos.has(st.room));
  const s = assinaturaUH(u) + '#' + u.rooms.map(id => { const r = roomDe(id); return r ? (r.h || 2.8) + r.floor : ''; }).join(',')
    + '#' + ops.map(o => [pos.get(o.room), o.type, o.edge, o.t, o.w, o.ht, o.sill, o.vent].join(',')).join(';')
    + '#' + sts.map(st => JSON.stringify({ ...st, id: 0, room: pos.get(st.room) })).join(';');
  if (_memo) _memo.sigTipo.set(u.id, s); return s; }
const plantaDoAndar = (p, b) => p.gen.planta || (p.type === 'Térreo' && b.terreo ? 'terreo' : 'contorno');
const sigGen = p => JSON.stringify([p.gen.comp, p.gen.corr, p.gen.nucleo, p.gen.bloco ? (b => b ? [formaDe(b, plantaDoAndar(p, b)) || null, peDe(plantaDe(b, plantaDoAndar(p, b)))] : 0)(blockOf(p.id)) : 0]) +p.gen.comp.map(c => { const u = unitDe(c.t); return u ? sigTipo(u) : 'x'; }).join('|');
const desenhoSig = p => pavRooms(p).map(id => { const r = roomDe(id); return r ? ptsKey(r) : ''; }).join('/');
const caixaDe = bboxDe;
// a montagem copiada para um pavimento novo: sem a posição, para ele achar o seu lugar
const clonarGen = g => ({ ...g, comp: g.comp.map(c => ({ ...c })), x0: undefined, y0: undefined });
function gerarPavimento(p){ const g = p.gen, velhos = new Set(pavRooms(p)), uhsVelhas = new Set(p.units);
  S.rooms = S.rooms.filter(r => !velhos.has(r.id)); S.openings = S.openings.filter(o => !velhos.has(o.room)); S.units = S.units.filter(u => !uhsVelhas.has(u.id));
  S.stairs = S.stairs.filter(st => !velhos.has(st.room));
  if (g.bloco) return gerarPavimentoBloco(p);
  g.comp = g.comp.filter(c => unit(c.t) && c.n > 0);
  const inst = g.comp.flatMap(c => Array(c.n).fill(unit(c.t))), nA = Math.ceil(inst.length / 2), filas = [inst.slice(0, nA), inst.slice(nA)];
  const ca = g.corr + WALL, novos = [], uhs = [];
  // monta com o corredor começando em (0,0); depois leva tudo para o lugar
  const larguras = filas.map((f, k) => { let x = 0;
    f.forEach(src => { const b = caixaDe(src.rooms), dx = x - b.x0, dy = k ? ca - b.y0 : -b.y1, map = {};
      src.rooms.map(room).filter(Boolean).forEach(r => { const n = { ...r, id: nid(), pts: r.pts.map(q => ({ x: q.x + dx, y: q.y + dy })) }; delete n.auto; map[r.id] = n.id; novos.push(n); });
      S.openings.filter(o => map[o.room]).forEach(o => S.openings.push({ ...o, id: nid(), room: map[o.room] }));
      S.stairs.filter(st => map[st.room]).forEach(st => S.stairs.push({ ...st, id: nid(), room: map[st.room], unit: undefined, x: st.x + dx, y: st.y + dy }));
      uhs.push({ id: nid(), name: src.name, typo: src.name, de: src.id, rooms: src.rooms.filter(id => map[id]).map(id => map[id]) });
      x += b.x1 - b.x0; });
    return x; });
  const L = Math.max(...larguras, 2 + WALL), pe = novos.length ? Math.max(...novos.map(r => r.h || 2.8)) : 2.8;
  const corr = { id: nid(), name: 'Circulação', pts: [], floor: 'liso', h: pe, auto: true }; retangulo(corr, 0, 0, L - WALL, g.corr);
  const comuns = [corr];
  if (g.nucleo) { const nu = { id: nid(), name: 'Escada / Elevador', pts: [], floor: 'liso', h: pe, auto: true };
    retangulo(nu, L, ca / 2 - (g.nucleo.d + WALL) / 2, g.nucleo.w, g.nucleo.d); comuns.push(nu); }
  colocarPavimento(p, novos, comuns, uhs); }
// leva os cômodos montados para o lugar (o de antes, se não cair em cima de outro desenho; senão, à direita de tudo) e grava no pavimento
function colocarPavimento(p, novos, comuns, uhs){ const g = p.gen, todos = [...novos, ...comuns], b = bbox(todos.flatMap(r => r.pts));
  const outros = S.rooms.map(r => bbox(r.pts)), bate = (tx, ty) => outros.some(o => o.x0 < b.x1 + tx - 1e-3 && o.x1 > b.x0 + tx + 1e-3 && o.y0 < b.y1 + ty - 1e-3 && o.y1 > b.y0 + ty + 1e-3);
  let tx = g.x0, ty = g.y0;
  if (tx === undefined || bate(tx, ty)) { const bo = outros.length ? { x1: Math.max(...outros.map(o => o.x1)), y0: Math.min(...outros.map(o => o.y0)) } : { x1: -4, y0: b.y0 };
    tx = r3(bo.x1 + 4 - b.x0); ty = r3(bo.y0 - b.y0); }
  todos.forEach(r => r.pts = r.pts.map(q => ({ x: r3(q.x + tx), y: r3(q.y + ty) })));
  S.rooms.push(...todos); S.units.push(...uhs);
  p.units = uhs.map(u => u.id); p.common = comuns.map(r => r.id); g.x0 = tx; g.y0 = ty;
  if (_memo) _memo = indices();                           // dentro do render: o índice precisa conhecer os cômodos e as UHs novos
  g.sig = sigGen(p); g.des = desenhoSig(p); }
// pavimento só do BLOCO (sem apartamentos): um cômodo com a forma do pavimento do bloco (p.gen.planta; eixo das paredes = forma -
// meia parede) e o pé-direito dele, área comum automática, e as UHs do andar pelo número do pavimento (p.gen.uhs)
function gerarPavimentoBloco(p){ const b = blockOf(p.id), id = b && plantaDoAndar(p, b);
  const comuns = (b ? formasDe(b, id) : []).map(c => ({ id: nid(), name: 'Pavimento (bloco)', pts: offsetPoly({ pts: c }, WALL / 2).map(q => ({ x: r3(q.x), y: r3(q.y) })), floor: 'liso', h: peDe(plantaDe(b, id)), auto: true }));
  if (!comuns.length) { p.units = []; p.common = []; p.gen.sig = sigGen(p); p.gen.des = desenhoSig(p); return; }
  colocarPavimento(p, [], comuns, []); }
// confere os pavimentos montados por números: tipologia mudou, refaz; desenho mexido, passa a ser desenhado
function conferirPavimentos(){ const proprio = !_memo; if (proprio) _memo = indices();
  try { S.floors.forEach(p => { if (!p.gen) return;
    if (p.gen.des !== desenhoSig(p)) { delete p.gen; p.units.forEach(id => { const u = unitDe(id); if (u) delete u.de; }); }
    else if (p.gen.sig !== sigGen(p)) gerarPavimento(p); }); }
  finally { if (proprio) _memo = null; } }

const blocoAtual = () => { if (!blk(BLOCO_SEL)) BLOCO_SEL = S.blocks.length ? S.blocks[0].id : null; return blk(BLOCO_SEL); };
const andaresDo = b => b ? b.floors.map(pav).filter(p => p && !isPlat(p)) : [];
function validarPavSel(){ const p = pav(PAV_SEL); if (p && !isPlat(p)) { const b = blockOf(p.id); if (b) BLOCO_SEL = b.id; return; }
  const b = blocoAtual(), q = andaresDo(b)[0] || S.floors.find(x => !isPlat(x)); PAV_SEL = q ? q.id : null; }
function novoPavimento(){ const ts = tipologias(); snapshot();
  let b = blocoAtual(); if (!b) { b = { id: nid(), name: 'Bloco A', start: 1, floors: [] }; S.blocks.push(b); BLOCO_SEL = b.id; }
  const andares = andaresDo(b), topo = andares[andares.length - 1];
  if (b.pilha && b.pilha.length && andares.every(andarDoCorte)) {                   // o Edifício segue o corte: o andar novo entra nele
    const p = pilhaPropria(b), e = p[p.length - 1]; p.push({ pl: e.pl, rep: 1 }); render(); fit(); return; }
  // sem tipologias, com o contorno do BLOCO: o pavimento é o contorno, com as UHs por pavimento do bloco
  const gen = topo && topo.gen ? clonarGen(topo.gen)
    : !ts.length && b.contorno ? { comp: [], bloco: true, uhs: b.uhsPav || 0 }
    : { comp: ts.length ? [{ t: ts[0].u.id, n: 2 }] : [], corr: CORREDOR_PADRAO, nucleo: { ...NUCLEO_PADRAO } };
  const p = { id: nid(), name: andares.length ? 'Tipo' + (andares.length > 1 ? ' ' + andares.length : '') : 'Térreo', type: andares.length ? 'Tipo' : 'Térreo', rep: 1, units: [], common: [], gen };
  S.floors.push(p); const iPlat = b.floors.findIndex(id => isPlat(pav(id)));
  if (iPlat >= 0) b.floors.splice(iPlat, 0, p.id); else b.floors.push(p.id);
  gerarPavimento(p); PAV_SEL = p.id; sel = null; render(); fit(); }
function duplicarPavimento(p){ snapshot(); const b = blockOf(p.id);
  const n = { ...p, id: nid(), name: p.name + ' (cópia)', units: [], common: [], gen: p.gen ? clonarGen(p.gen) : undefined };
  S.floors.push(n); if (b) b.floors.splice(b.floors.indexOf(p.id) + 1, 0, n.id);
  if (n.gen) gerarPavimento(n); else { delete n.gen; Object.assign(n, clonePavContent(p)); }
  PAV_SEL = n.id; render(); fit(); }
function excluirPavimento(p){
  // Edifício que segue o corte do bloco: o andar sai do corte (b.pilha), senão sincronizarPilha o refaz
  const b = blockOf(p.id), fs = b ? andaresDo(b) : [];
  if (b && b.pilha && b.pilha.length && fs.every(andarDoCorte)) { const i = fs.indexOf(p), pilha = pilhaDe(b);
    if (pilha.length < 2) { alert('O corte do bloco precisa de ao menos um andar. Para mudar as repetições, use o passo Bloco.'); return; }
    if (!confirm(`Tirar ${p.name}${(p.rep || 1) > 1 ? ` (${p.rep} andares)` : ''} do corte de ${b.name}? O passo Bloco muda junto.`)) return;
    snapshot(); pilhaPropria(b).splice(i, 1); PAV_SEL = null; render(); fit(); return; }
  if (!confirm(`Excluir o pavimento ${p.name}?${p.gen ? ' As UHs e o corredor dele saem do desenho.' : ' As UHs dele continuam no desenho, sem pavimento.'}`)) return; snapshot();
  if (p.gen) { const ids = new Set(pavRooms(p)); S.rooms = S.rooms.filter(r => !ids.has(r.id)); S.openings = S.openings.filter(o => !ids.has(o.room)); }
  S.floors = S.floors.filter(x => x !== p); cleanGroups(); PAV_SEL = null; render(); fit(); }
// pavimento desenhado (ou de projeto antigo) passa a ser montado por números: a composição sai das UHs dele
function montarPorNumeros(p){ if (!confirm('Montar este pavimento pelos números? O desenho dele é refeito: UHs em fileiras dos dois lados do corredor, e os cômodos de área comum desenhados saem.')) return;
  snapshot(); const comp = [];
  tipologias().forEach(t => { let n = p.units.filter(id => t.ids.includes(id)).length; if (!n) return; let src = t.u;
    if (p.units.includes(src.id)) {                                   // a tipologia só existe neste pavimento: guarda uma cópia dela fora dele
      const bAll = bbox(S.rooms.flatMap(r => r.pts)), bu = caixaDe(src.rooms), map = cloneRooms(src.rooms, r3(bAll.x0 - 3 - bu.x1));
      src = { id: nid(), name: src.name, typo: src.typo, rooms: src.rooms.map(id => map[id]) }; S.units.push(src); }
    comp.push({ t: src.id, n }); });
  // andar do bloco: começa com a 1ª tipologia, no número de UHs do andar
  if (p.gen && p.gen.bloco && !comp.length && tipologias().length) comp.push({ t: tipologias()[0].u.id, n: p.gen.uhs || 2 });
  p.gen = { comp, corr: CORREDOR_PADRAO, nucleo: { ...NUCLEO_PADRAO }, ...(p.gen && p.gen.planta ? { planta: p.gen.planta } : {}) }; gerarPavimento(p); render(); fit(); }

const _areas = new Map();                               // id do pavimento -> { sig, val }: a área construída compara parede com parede (quadrática); só refaz quando o desenho dele muda
function areasPav(p){ const sig = desenhoSig(p), c = _areas.get(p.id); if (c && c.sig === sig) return c.val;
  const priv = p.units.reduce((a, id) => { const u = unitDe(id); return a + (u ? areaDe(u.rooms) : 0); }, 0), com = areaDe(p.common || []);
  const val = { priv, com, cons: areaConstruida(pavRooms(p)), efic: priv + com ? priv / (priv + com) : 0 };
  if (_areas.size > 200) _areas.clear(); _areas.set(p.id, { sig, val }); return val; }
const pct1 = v => fmt(v * 100, 1) + '%';
const compTxt = p => Object.entries(typoCount(p.units.map(unitDe).filter(Boolean))).map(([k, v]) => `${v} ${k}`).join(' + ');
function renderCorte(){ const L = $('passoTipos'); if (PASSO !== 2) return; L.hidden = false;
  const b = blocoAtual(), ps = b ? [...b.floors].reverse().map(pav).filter(Boolean) : [], soltos = S.floors.filter(p => !blockOf(p.id) && !isPlat(p));
  const barra = p => { if (isPlat(p)) return `<div class="ctPlat">Platibanda</div>`;
    const lv = pavLevels(p), rep = p.rep || 1;
    return `<button type="button" class="ctPav${p.id === PAV_SEL ? ' on' : ''}${p.gen ? '' : ' des'}" data-pv="${p.id}" data-pt="${esc(p.type || 'Tipo')}" style="--rep:${Math.min(rep, 12)};min-height:${30 + (Math.min(rep, 12) - 1) * 20}px" title="Clique para editar este pavimento">
      <b>${lv ? lvTxt(lv) + ' Pav. – ' : ''}${esc(p.name)}${rep > 1 ? ` <span>×${rep}</span>` : ''}</b><small>${esc(p.type || 'Tipo')} · ${p.units.length ? `${p.units.length} UH · ${esc(compTxt(p))}` : uhsDoPav(p) ? `${uhsDoPav(p)} UH · bloco` : 'sem UH'}</small></button>`; };
  const naoSegue = b && b.pilha && b.pilha.length && ps.some(p => !isPlat(p)) && !andaresDo(b).every(andarDoCorte);
  L.innerHTML = `<h5>Corte${S.blocks.length > 1 ? '' : b ? ' · ' + esc(b.name) : ''}</h5>
    ${S.blocks.length > 1 ? `<select id="ctBloco">${S.blocks.map(x => `<option value="${x.id}" ${x === b ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>` : ''}
    <button type="button" class="btn act on ptNovo" id="ctNovo" ${tipologias().length || (b && b.contorno) ? '' : 'disabled'}>＋ Pavimento</button>
    <div class="ctPilha">${ps.map(barra).join('')}<div class="ctChao"></div></div>
    ${!tipologias().length && !(b && b.contorno) ? '<div class="small ptVazio">Desenhe o contorno no passo Bloco ou crie as tipologias de UH em Apartamentos antes de montar os pavimentos.</div>' : !ps.length ? '<div class="small ptVazio">Clique em <b>＋ Pavimento</b>: ele começa com 2 UHs e o corredor; ajuste os números à direita.</div>' : ''}
    ${naoSegue ? `<div class="small ptVazio">Os andares não seguem o corte do passo Bloco.</div><button type="button" class="btn act" id="ctRefazer">↻ Refazer pelo corte do bloco</button>` : ''}
    ${soltos.length ? `<h5>Fora do bloco</h5>${soltos.map(barra).join('')}` : ''}`;
  L.querySelectorAll('[data-pv]').forEach(x => x.onclick = () => { PAV_SEL = x.dataset.pv; sel = null; render(); fit(); });
  if ($('ctBloco')) $('ctBloco').onchange = e => { BLOCO_SEL = e.target.value; PAV_SEL = null; validarPavSel(); render(); fit(); };
  $('ctNovo').onclick = novoPavimento; if ($('ctRefazer')) $('ctRefazer').onclick = () => refazerPeloCorte(b); }
function painelEdificio(){ const p = pav(PAV_SEL), b = blocoAtual(), ts = tipologias();
  let h = '<h3>Edifício</h3>';
  if (!p) return h + '<div class="small">Monte o primeiro pavimento em <b>＋ Pavimento</b>, à esquerda.</div>';
  const a = areasPav(p), rep = p.rep || 1, g = p.gen;
  const doCorte = b && b.pilha && b.pilha.length && andarDoCorte(p) && andaresDo(b).every(andarDoCorte), tr = doCorte ? ' disabled title="Vem do corte do bloco (passo Bloco)"' : '';
  h += `<label>Pavimento</label><input id="edNome" value="${esc(p.name)}"${tr}>
    <div class="row"><div><label>Tipo</label><select id="edTipo"${tr}>${TIPOS_PAVIMENTO.map(t => `<option ${t === p.type ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div><label title="Quantos andares iguais a este">Repetições</label><input id="edRep" type="number" min="1" step="1" value="${rep}"${tr}></div></div>
    ${doCorte ? '<div class="small">Andar do corte do bloco: nome, tipo, repetições e a forma vêm do passo Bloco.</div>' : ''}`;
  if (g && g.bloco) h += `<div class="ptModo esq">▭ <b>Do bloco</b>: o andar é o contorno desenhado no passo Bloco. Para pôr apartamentos, crie as tipologias e use <b>Montar pelos números</b>.</div>
    <label>UHs neste andar</label><input id="edUhsBloco" type="number" min="0" step="1" value="${g.uhs || 0}" style="width:96px"${tr}>
    <div class="ptBotoes"><button type="button" class="btn act" id="edMontar" ${tipologias().length ? '' : 'disabled title="Crie as tipologias no passo Apartamentos"'}>▦ Montar pelos números</button></div>`;
  else if (g) h += `<h4>UHs neste andar</h4>
    <div class="edComp">${ts.map(t => { const c = g.comp.find(c => t.ids.includes(c.t) || c.t === t.u.id), n = c ? c.n : 0;
        return `<div class="edLinha${n ? ' on' : ''}"><span><b>${esc(t.u.name)}</b> <small>${fmt(areaDe(t.u.rooms))} m²</small></span>
          <span class="edNum"><button type="button" data-n="${t.u.id}|-1" ${n ? '' : 'disabled'}>−</button><b>${n}</b><button type="button" data-n="${t.u.id}|1">＋</button></span></div>`; }).join('')}</div>
    <h4>Área comum</h4>
    <label title="Largura do corredor na face interna (m)">Largura do corredor (m) <em class="aval">A VALIDAR</em></label><input id="edCorr" value="${fmt(g.corr)}" style="width:96px">
    <label class="edChk"><input type="checkbox" id="edNuc" ${g.nucleo ? 'checked' : ''}> Escada / elevador na ponta do corredor</label>
    ${g.nucleo ? `<div class="row"><div><label>Largura (m)</label><input id="edNucW" value="${fmt(g.nucleo.w)}"></div><div><label>Profundidade (m)</label><input id="edNucD" value="${fmt(g.nucleo.d)}"></div></div>
      <div class="small">Medidas de estimativa (A VALIDAR): confira a escada e o elevador no projeto.</div>` : ''}`;
  else h += `<div class="ptModo">✏️ <b>Desenhado</b>: este pavimento foi montado ou mexido no desenho; as UHs e as áreas vêm do desenho${p.units.length ? ` (${p.units.length} UH: ${esc(compTxt(p))})` : ''}.</div>
    <div class="ptBotoes"><button type="button" class="btn act" id="edMontar">▦ Montar pelos números</button></div>`;
  // apartamentos dentro do bloco: a área construída do andar montado comparada com a do contorno
  const bc = blockOf(p.id), fc = bc && formaDe(bc, g && g.planta ? g.planta : 'contorno'), ac = fc && fc.length >= 3 && !(g && g.bloco) ? area(fc) : 0;
  if (ac) { const d = a.cons - ac;
    h += `<div class="ptModo ${Math.abs(d) <= ac * 0.02 ? 'esq' : ''}">▭ Contorno do bloco: ${fmt(ac)} m² · este andar: ${fmt(a.cons)} m² → ${Math.abs(d) <= ac * 0.02 ? '<b>cabe no contorno</b>' : d > 0 ? `<b>passa ${fmt(d)} m²</b> do contorno` : `<b>sobram ${fmt(-d)} m²</b> no contorno`}. O contorno aparece tracejado sobre o andar.</div>`; }
  h += `<h4>Áreas do pavimento ${rep > 1 ? `<small>(cada andar · ×${rep})</small>` : ''}</h4>
    ${kv('Privativa (UHs)', fmt(a.priv) + ' m²')}${kv('Comum (corredor, núcleo)', fmt(a.com) + ' m²')}
    ${kv('Eficiência', a.priv + a.com ? pct1(a.efic) : '—', 'Privativa ÷ (privativa + comum), na área útil')}${kv('Área construída', fmt(a.cons) + ' m²', 'Pela face externa das paredes')}`;
  if (b) { const fs = andaresDo(b), soma = k => fs.reduce((s, q) => s + areasPav(q)[k] * (q.rep || 1), 0), pr = soma('priv'), co = soma('com'), st = blockStats(b), H = blockHeight(b);
    h += `<h4>${esc(b.name)}</h4>${kv('Andares', st.floors)}${kv('UHs', st.uh)}${kv('Privativa', fmt(pr) + ' m²')}${kv('Comum', fmt(co) + ' m²')}
      ${kv('Eficiência', pr + co ? pct1(pr / (pr + co)) : '—')}${kv('Área construída', fmt(soma('cons')) + ' m²')}${H.total ? kv('Altura', fmt(H.total) + ' m') : ''}`; }
  h += `<div class="small" style="margin-top:6px">Privativa e comum como na NBR 12721 (a revisar), aqui medidas na área útil (face interna). Os cômodos das cópias seguem a tipologia: o Código de Obras confere cada tipologia uma vez, no passo 1.</div>
    <div class="ptBotoes"><button type="button" class="btn act" id="edDup">⧉ Duplicar pavimento</button><button type="button" class="btn act" id="edDel">🗑 Excluir</button></div>`;
  return h; }
function ligarEdificio(){ const p = pav(PAV_SEL); if (!p) return; const g = p.gen, num = v => parseFloat(String(v).replace(',', '.'));
  const muda = (fn, refaz = true) => { snapshot(); fn(); if (refaz && p.gen) gerarPavimento(p); render(); };
  $('edNome').onchange = e => muda(() => p.name = e.target.value.trim() || p.name, false);
  $('edTipo').onchange = e => muda(() => p.type = e.target.value, false);
  $('edRep').onchange = e => muda(() => p.rep = Math.max(1, Math.round(+e.target.value) || 1), false);
  $('edDup').onclick = () => duplicarPavimento(p); $('edDel').onclick = () => excluirPavimento(p);
  if ($('edMontar')) $('edMontar').onclick = () => montarPorNumeros(p);
  if ($('edUhsBloco')) $('edUhsBloco').onchange = e => muda(() => g.uhs = Math.max(0, Math.round(+e.target.value) || 0), false);
  if (!g || g.bloco) return;
  $('side').querySelectorAll('[data-n]').forEach(x => x.onclick = () => { const [t, d] = x.dataset.n.split('|'), ids = tipologias().find(k => k.u.id === t).ids;
    muda(() => { const c = g.comp.find(c => ids.includes(c.t)); if (c) { c.t = t; c.n = Math.max(0, c.n + +d); } else if (+d > 0) g.comp.push({ t, n: 1 }); }); fit(); });
  $('edCorr').onchange = e => { const v = num(e.target.value); if (v >= 0.6) muda(() => g.corr = r3(v)); else render(); };
  $('edNuc').onchange = e => muda(() => g.nucleo = e.target.checked ? { ...NUCLEO_PADRAO } : null);
  const nuc = (id, k) => { if ($(id)) $(id).onchange = e => { const v = num(e.target.value); if (v >= 0.6) muda(() => g.nucleo[k] = r3(v)); else render(); }; };
  nuc('edNucW', 'w'); nuc('edNucD', 'd'); }

// ================= passo Bloco (o primeiro) =================
// TIPOS DE BLOCO (lista à esquerda, como as tipologias de UH): categoria (apartamentos, lazer, apoio), PAVIMENTOS (plantas) e o
// CORTE; entorno: gramado (b.grama) e calçada (b.calcada) em volta do que ocupa o terreno.
// Pavimentos: 'contorno' = o Tipo (sempre; forma em b.contorno, UHs em b.uhsPav), 'terreo' = Térreo com forma própria (b.terreo;
// nos projetos antigos, "térreo diferente do tipo") e os outros em b.plantas ({ id, nome, tipo, uhs, pe, forma?, janelas? }:
// garagem, cobertura, tipo B…; sem forma própria, usa a do Tipo). Nome, tipo e pé-direito do Tipo e do Térreo também ficam em
// b.plantas (só os dados). Corte: b.pilha = [{ pl, rep }], de baixo para cima; sem ela, Térreo + Tipo × (pavimentos - 1), como antes.
// O corte vai ao Edifício (um andar por linha, com as repetições) e ao Estudo de Massas (UHs do bloco e pavimentos).
// Padrões prontos e os salvos pelo usuário (neste navegador) começam um tipo novo.
// Desenho: no passo Bloco cada forma própria vira um cômodo (r._blocoDe, r._forma) e usa as ferramentas dos cômodos (parede com
// degrau, vértices, botão direito, cota clicável, Shift, portas e janelas com o painel delas); ao sair do passo a forma e as
// aberturas voltam para o bloco. No passo Apartamentos a forma do pavimento escolhido aparece tracejada, para desenhar as UHs dentro.
const ENTORNO_PADRAO = { grama: 1.0, calcada: 1.2 };     // m; projeto, editável por bloco
const TIPOS_PAVIMENTO = PAV_TYPES.filter(t => t !== 'Platibanda');    // cores no corte: style.css, [data-pt]
const PE_DIREITO = 2.8;                                  // m; pé-direito de partida de cada pavimento (projeto, editável)
// padrões prontos (L × P na face externa, m); "projeto" = medidas de partida do escritório, ajustáveis
// BLOCO_MEIO e BLOCO_1X: _apoio/blocos.dxf (meio bloco com o recorte do acesso na lateral e meio poço na face direita);
// o 1X é o par: dois MEIO espelhados, encostados na face direita (o poço fecha entre eles), sem gramado entre eles
const FORMA_MEIO = [[0, 0], [12.775, 0], [12.775, 6.31], [9.495, 6.31], [9.495, 10.95], [12.775, 10.95], [12.775, 17.26], [0, 17.26], [0, 10.95], [4.765, 10.95], [4.765, 6.31], [0, 6.31]];
const PADROES_BLOCO = [
  // T+3: térreo + 3 tipos. O térreo é um pavimento SEM forma própria: usa a forma do bloco (um desenho só no passo Bloco) e tem as
  // mesmas UHs do tipo. Alturas do corte do escritório: 2,70 m de piso a piso (pé-direito 2,58 + laje 0,12), cobertura a 10,80 m e
  // platibanda de 1,20 m: 12,00 m no total
  { nome: 'BLOCO_1X', cat: 'res', contorno: FORMA_MEIO, par: true, uhsPav: 8, grama: 1.5, calcada: 1.5, plat: 1.2,
    plantas: [{ id: 'pt', nome: 'Térreo', tipo: 'Térreo', pe: 2.58, uhs: 8 }, { id: 'contorno', nome: 'Tipo', tipo: 'Tipo', pe: 2.58 }],
    pilha: [{ pl: 'pt', rep: 1 }, { pl: 'contorno', rep: 3 }] },
  { nome: 'BLOCO_MEIO', cat: 'res', contorno: FORMA_MEIO, uhsPav: 4, grama: 1.5, calcada: 1.5, plat: 1.2,
    plantas: [{ id: 'pt', nome: 'Térreo', tipo: 'Térreo', pe: 2.58, uhs: 4 }, { id: 'contorno', nome: 'Tipo', tipo: 'Tipo', pe: 2.58 }],
    pilha: [{ pl: 'pt', rep: 1 }, { pl: 'contorno', rep: 3 }] },
  { nome: 'Salão de festas', cat: 'lazer', L: 12, P: 8, qtd: 1 },
  { nome: 'Piscina', cat: 'lazer', L: 10, P: 5, qtd: 1, grama: 2 },
  { nome: 'Churrasqueira', cat: 'lazer', L: 6, P: 4, qtd: 1 },
  { nome: 'Playground', cat: 'lazer', L: 8, P: 8, qtd: 1, grama: 0.5 },
  { nome: 'Guarita', cat: 'apoio', L: 3, P: 3, qtd: 1, grama: 0, calcada: 1 },
  { nome: 'Central de gás', cat: 'apoio', L: 2, P: 1.5, qtd: 1, grama: 0, calcada: 1 },
  { nome: 'Lixeira', cat: 'apoio', L: 3, P: 2, qtd: 1, grama: 0, calcada: 1 }
];
const CHAVE_PADROES = 'plantalab.blocosPadrao';
let _padroesCache = null, _padroesRaw = null;
const padroesSalvos = () => { try { const raw = localStorage.getItem(CHAVE_PADROES) || '[]'; if (raw !== _padroesRaw) { _padroesRaw = raw; _padroesCache = JSON.parse(raw); } return _padroesCache; } catch (e) { return []; } };
const ret0 = (L, P, x = 0, y = 0) => [{ x, y }, { x: x + L, y }, { x: x + L, y: y + P }, { x, y: y + P }].map(q => ({ x: r3(q.x), y: r3(q.y) }));
const r3pts = pts => pts.map(q => ({ x: r3(q.x), y: r3(q.y) }));
function blocoComContorno(){ let b = blocoAtual(); if (!b) { b = { id: nid(), name: 'Bloco A', start: 1, floors: [] }; S.blocks.push(b); BLOCO_SEL = b.id; } return b; }
// ---- pavimentos (plantas) do bloco ----
let PLANTA_SEL = 'contorno';                             // o pavimento aberto (campo Tipologia do painel; passo Apartamentos)
const FIXAS = ['terreo', 'contorno'];
const dadosPl = (b, id) => (b.plantas || []).find(p => p.id === id);
function plantasDe(b){ const d = id => dadosPl(b, id) || {};
  return [...(b.terreo ? [{ nome: 'Térreo', tipo: 'Térreo', uhs: b.uhsPav || 0, ...d('terreo'), id: 'terreo' }] : []),
    { nome: 'Tipo', tipo: 'Tipo', ...d('contorno'), uhs: b.uhsPav || 0, id: 'contorno' },
    ...(b.plantas || []).filter(p => !FIXAS.includes(p.id)).map(p => ({ uhs: 0, tipo: 'Tipo', ...p }))]; }
const plantaDe = (b, id) => plantasDe(b).find(p => p.id === id);
const plantaAtual = b => plantaDe(b, PLANTA_SEL) || plantaDe(b, 'contorno');
const peDe = pl => (pl && pl.pe) || PE_DIREITO;
const formaPropria = (b, id) => id === 'contorno' ? b.contorno : id === 'terreo' ? b.terreo : (dadosPl(b, id) || {}).forma;
const formaDe = (b, id) => { const f = formaPropria(b, id); return f && f.length >= 3 ? f : b.contorno; };
// par (b.par, ex.: BLOCO_1X): a forma e o espelho dela encostado na face direita; o espelho só se vê, edita-se a forma
const espelhoX = (c, X) => [...c].reverse().map(q => ({ x: r3(2 * X - q.x), y: q.y }));
const comPar = (b, f) => !f || f.length < 3 ? [] : b.par ? [f, espelhoX(f, bbox(f).x1)] : [f];
const formasDe = (b, id) => comPar(b, formaDe(b, id));
const areaDoPar = (b, f) => f && f.length >= 3 ? area(f) * (b.par ? 2 : 1) : 0;
const ridForma = (b, id) => id === 'contorno' ? 'bl_' + b.id : id === 'terreo' ? 'blt_' + b.id : 'blp_' + b.id + '_' + id;     // o cômodo da forma
const formaDoComodo = r => r._forma || (r._terreo ? 'terreo' : 'contorno');
function gravarForma(b, id, pts){ if (FIXAS.includes(id)) b[id] = pts; else { const p = dadosPl(b, id); if (p) p.forma = pts; } }
const chaveJanelas = id => id === 'contorno' ? 'janelas' : id === 'terreo' ? 'janelasT' : null;
const janelasDaPlanta = (b, id) => chaveJanelas(id) ? b[chaveJanelas(id)] : (dadosPl(b, id) || {}).janelas;
function gravarJanelas(b, id, l){ if (chaveJanelas(id)) b[chaveJanelas(id)] = l; else { const p = dadosPl(b, id); if (p) p.janelas = l; } }
// nome, tipo, UHs e pé-direito de um pavimento; as UHs do Tipo ficam em b.uhsPav (Estudo de Massas e projetos antigos)
function mudarPlanta(b, id, k, v){ if (id === 'contorno' && k === 'uhs') { b.uhsPav = v; return; }
  let p = dadosPl(b, id); if (!p) { p = { id }; (b.plantas ||= []).push(p); } p[k] = v; }
// corte: os andares de baixo para cima
function pilhaDe(b){ if (b.pilha && b.pilha.length) return b.pilha.filter(e => plantaDe(b, e.pl));
  const n = b.pavs || andaresDo(b).reduce((a, p) => a + (p.rep || 1), 0) || 0; if (!n) return [];
  return b.terreo ? [{ pl: 'terreo', rep: 1 }, ...(n > 1 ? [{ pl: 'contorno', rep: n - 1 }] : [])] : [{ pl: 'contorno', rep: n }]; }
// o corte passa a ser do bloco (b.pilha) na primeira mudança; o número de pavimentos sai dele
function pilhaPropria(b){ b.pilha = (b.pilha && b.pilha.length ? b.pilha : pilhaDe(b).map(e => ({ ...e }))).filter(e => plantaDe(b, e.pl));
  if (!b.pilha.length) b.pilha = [{ pl: 'contorno', rep: 1 }]; delete b.pavs; return b.pilha; }
const pavsDe = b => pilhaDe(b).reduce((a, e) => a + e.rep, 0);
const uhsDoBloco = b => pilhaDe(b).reduce((a, e) => a + (plantaDe(b, e.pl).uhs || 0) * e.rep, 0);
// cobertura: a soma dos andares (cada um = pé-direito + a laje dele, de piso a piso); a platibanda vai por cima (b.plat ou a do Edifício)
const alturaDoCorte = b => pilhaDe(b).reduce((a, e) => a + e.rep * (peDe(plantaDe(b, e.pl)) + LAJE), 0);
const platDe = b => { const p = b.floors.map(pav).find(q => q && isPlat(q)); return p ? (p.hp ?? PLAT_H) : (b.plat || 0); };
const alturaTotal = b => (pilhaDe(b).length ? alturaDoCorte(b) + platDe(b) : 0);
const numerosDoCorte = b => { let a = b.start ?? 1; return pilhaDe(b).map(e => { const r = [a, a + e.rep - 1]; a += e.rep; return r; }); };
// números do PDDUA por bloco (UP!: IE e recuos). Andares acima do térreo: a partir do Térreo do corte (sem ele, do primeiro que não é
// Subsolo); IE = AC ÷ AO da edificação (Anexo 1): AC = soma das formas de todos os andares, AO = a maior forma acima do chão (a
// projeção, com as formas alinhadas); pisoUltimo = do piso do térreo à laje do piso do último pavimento (h = pisoUltimo + 3 m, Art. 38)
function numerosPddua(b){ const pilha = pilhaDe(b); if (!pilha.length) return { ac: 0, ao: 0, pisoUltimo: 0 };
  const iT = pilha.findIndex(e => plantaDe(b, e.pl).tipo === 'Térreo'), i0 = iT >= 0 ? iT : Math.max(0, pilha.findIndex(e => plantaDe(b, e.pl).tipo !== 'Subsolo'));
  const ar = e => areaDoPar(b, formaDe(b, e.pl)), acima = pilha.slice(i0), andares = acima.flatMap(e => Array(e.rep).fill(peDe(plantaDe(b, e.pl)) + LAJE));
  return { ac: pilha.reduce((s, e) => s + ar(e) * e.rep, 0), ao: Math.max(0, ...acima.map(ar)), pisoUltimo: andares.slice(0, -1).reduce((s, v) => s + v, 0) }; }
// o que ocupa o terreno (com o entorno em volta): o andar de baixo do corte
const chaoDe = b => { const e = pilhaDe(b)[0]; return e ? formaDe(b, e.pl) : b.terreo && b.terreo.length >= 3 ? b.terreo : b.contorno; };
const chaoTodo = b => comPar(b, chaoDe(b));                 // com o espelho do par
// guarda as portas / janelas do cômodo da forma (antes de o cômodo sair ou ser refeito)
function guardarAberturas(b, id){ const rid = ridForma(b, id);
  if (S.rooms.some(r => r.id === rid)) gravarJanelas(b, id, S.openings.filter(o => o.room === rid).map(({ room, ...o }) => o)); }
// forma retangular L × P: no lugar da que havia ou à direita das formas do bloco
function formaRetangulo(b, id, L, P){ const f = formaPropria(b, id), fs = plantasDe(b).map(p => formaPropria(b, p.id)).filter(c => c && c.length >= 3);
  const c = f && f.length ? bbox(f) : fs.length ? (q => ({ x0: q.x1 + 4, y0: q.y0 }))(bbox(fs.flat())) : { x0: 0, y0: 0 };
  guardarAberturas(b, id); gravarForma(b, id, ret0(L, P, c.x0, c.y0)); S.rooms = S.rooms.filter(r => r.id !== ridForma(b, id)); }   // o cômodo da forma é refeito
// pavimento novo do tipo escolhido; entra no corte (garagem embaixo, cobertura / ático em cima, os outros abaixo deles)
function novaPlanta(b, tipo){ const pilha = pilhaPropria(b), noTopo = ['Cobertura', 'Ático'];
  if (tipo === 'Térreo' && !b.terreo && !plantasDe(b).some(p => p.tipo === 'Térreo')) { const q = b.contorno ? bbox(b.contorno) : { x0: 0, y0: 0, x1: 20, y1: 12 };
    formaRetangulo(b, 'terreo', q.x1 - q.x0, q.y1 - q.y0);
    const i = pilha.findIndex(e => !['Garagem', 'Subsolo'].includes(plantaDe(b, e.pl).tipo)); pilha.splice(i < 0 ? pilha.length : i, 0, { pl: 'terreo', rep: 1 });
    return 'terreo'; }
  const mesmo = plantasDe(b).filter(p => p.tipo === tipo);
  if (tipo === 'Tipo' && mesmo.length === 1 && mesmo[0].nome === 'Tipo') mudarPlanta(b, mesmo[0].id, 'nome', 'Tipo A');    // Tipo A / Tipo B
  const p = { id: nid(), nome: tipo + (mesmo.length ? ' ' + String.fromCharCode(65 + mesmo.length) : ''), tipo, uhs: tipo === 'Tipo' ? b.uhsPav || 0 : 0, pe: PE_DIREITO };
  (b.plantas ||= []).push(p);
  const e = { pl: p.id, rep: 1 };
  if (['Garagem', 'Subsolo'].includes(tipo)) pilha.unshift(e);
  else if (noTopo.includes(tipo)) pilha.push(e);
  else { const i = pilha.findIndex(x => noTopo.includes(plantaDe(b, x.pl).tipo)); pilha.splice(i < 0 ? pilha.length : i, 0, e); }
  return p.id; }
function excluirPlanta(b, id){ if (id === 'contorno') return;
  if (id === 'terreo') { delete b.terreo; delete b.janelasT; } b.plantas = (b.plantas || []).filter(p => p.id !== id);
  if (b.pilha) { b.pilha = b.pilha.filter(e => e.pl !== id); if (!b.pilha.length) b.pilha = [{ pl: 'contorno', rep: 1 }]; }
  S.rooms = S.rooms.filter(r => r.id !== ridForma(b, id)); if (PLANTA_SEL === id) PLANTA_SEL = 'contorno'; }
const ehRetangulo = c => isRect({ pts: c });
const entornoDe = b => ({ grama: b.grama ?? ENTORNO_PADRAO.grama, calcada: b.calcada ?? ENTORNO_PADRAO.calcada });
// categoria do tipo: apartamentos (o estudo combina pelas UHs) ou lazer / apoio (quantidade fixa, ex.: piscina, guarita)
const CATEGORIAS_BLOCO = { res: 'Apartamentos', lazer: 'Lazer', apoio: 'Apoio' };
const catDe = b => b.cat || 'res';
// tipo novo: em branco ou de um padrão (pronto ou salvo); fica à direita dos outros blocos
function novoTipoBloco(pd){ snapshot();
  const outros = S.blocks.flatMap(x => plantasDe(x).map(p => formaPropria(x, p.id)).filter(c => c && c.length)).flat(), x0 = outros.length ? r3(bbox(outros).x1 + 8) : 0;
  const n = { id: nid(), name: pd ? pd.nome : 'Bloco ' + String.fromCharCode(65 + S.blocks.length), start: 1, floors: [] };
  if (pd) { ['cat', 'par', 'uhsPav', 'pavs', 'qtd', 'grama', 'calcada', 'plat'].forEach(k => { if (pd[k] != null) n[k] = pd[k]; });
    n.contorno = pd.contorno ? pd.contorno.map(([x, y]) => ({ x: r3(x + x0), y: r3(y) })) : ret0(pd.L, pd.P, x0, 0);
    let xr = bbox(n.contorno).x1 + 4; const aDireita = pts => { const q = pts.map(([x, y]) => ({ x: r3(x + xr), y: r3(y) })); xr = bbox(q).x1 + 4; return q; };
    if (pd.terreo) n.terreo = pd.terreo.pts ? aDireita(pd.terreo.pts) : aDireita(ret0(pd.terreo.L, pd.terreo.P).map(q => [q.x, q.y]));
    if (pd.janelas) n.janelas = pd.janelas.map(o => ({ ...o, id: nid() }));
    if (pd.janelasT) n.janelasT = pd.janelasT.map(o => ({ ...o, id: nid() }));
    const ids = {};
    if (pd.plantas) n.plantas = pd.plantas.map(p => { const id = FIXAS.includes(p.id) ? p.id : (ids[p.id] = nid()); ids[p.id] = id;
      return { ...p, id, ...(p.forma ? { forma: aDireita(p.forma) } : {}), ...(p.janelas ? { janelas: p.janelas.map(o => ({ ...o, id: nid() })) } : {}) }; });
    if (pd.pilha) n.pilha = pd.pilha.map(e => ({ pl: ids[e.pl] || e.pl, rep: e.rep })); }
  S.blocks.push(n); BLOCO_SEL = n.id; PLANTA_SEL = 'contorno'; PAV_SEL = null; sel = null; render(); fit(); }
// o tipo aberto vira padrão deste navegador (formas, pavimentos, corte, números, entorno e janelas)
function salvarComoPadrao(b){ const nome = (prompt('Nome do padrão:', b.name) || '').trim(); if (!nome) return;
  plantasDe(b).forEach(p => guardarAberturas(b, p.id));
  const rel = c => { const q = bbox(c); return c.map(p => [r3(p.x - q.x0), r3(p.y - q.y0)]); };
  const pd = { nome, cat: catDe(b), ...(b.par ? { par: true } : {}), uhsPav: b.uhsPav, pavs: b.pavs, qtd: b.qtd, ...entornoDe(b), contorno: rel(b.contorno), janelas: b.janelas || [],
    ...(b.terreo ? { terreo: { pts: rel(b.terreo) }, janelasT: b.janelasT || [] } : {}),
    ...(b.plantas ? { plantas: b.plantas.map(p => ({ ...p, ...(p.forma ? { forma: rel(p.forma) } : {}) })) } : {}),
    ...(b.pilha ? { pilha: b.pilha.map(e => ({ ...e })) } : {}), ...(platDe(b) ? { plat: platDe(b) } : {}), salvo: true };
  const lista = padroesSalvos().filter(x => x.nome !== nome); lista.push(pd);
  try { localStorage.setItem(CHAVE_PADROES, JSON.stringify(lista)); } catch (e) {} render(); }
// cômodos das formas (só no passo Bloco): o desenho e as aberturas voltam para o bloco; fora do passo, saem
// térreo com a MESMA forma do tipo (os padrões BLOCO_1X / BLOCO_MEIO das versões 3.68 a 3.71 a desenhavam à parte): vira um pavimento
// sem forma própria, que usa a do bloco; o passo Bloco mostra um desenho só. Os andares do Edifício e o corte seguem o pavimento novo
const mesmaForma = (a, b) => { if (!a || !b || a.length !== b.length) return false; const qa = bbox(a), qb = bbox(b);
  return a.every((p, i) => Math.abs(p.x - qa.x0 - (b[i].x - qb.x0)) < 0.01 && Math.abs(p.y - qa.y0 - (b[i].y - qb.y0)) < 0.01); };
function unificarTerreoIgual(){ S.blocks.forEach(b => { if (!b.terreo || !mesmaForma(b.terreo, b.contorno)) return;
  const t = dadosPl(b, 'terreo') || {}, id = nid(), uhs = plantaDe(b, 'terreo').uhs;
  b.plantas = [{ id, nome: t.nome || 'Térreo', tipo: 'Térreo', pe: t.pe || PE_DIREITO, uhs }, ...(b.plantas || []).filter(p => p.id !== 'terreo')];
  (b.pilha || []).forEach(e => { if (e.pl === 'terreo') e.pl = id; });
  S.floors.forEach(p => { if (p.gen && p.gen.planta === 'terreo' && blockOf(p.id) === b) p.gen.planta = id; });
  S.rooms = S.rooms.filter(r => r.id !== ridForma(b, 'terreo'));
  delete b.terreo; delete b.janelasT; if (PLANTA_SEL === 'terreo') PLANTA_SEL = 'contorno'; }); }
function sincronizarBlocos(){
  const novo = S.rooms.find(r => r._contorno);                                          // desenhado agora com Retângulo / Polígono: a forma do pavimento aberto
  if (novo) { const b = blocoComContorno(), id = plantaDe(b, PLANTA_SEL) ? PLANTA_SEL : 'contorno';
    guardarAberturas(b, id); S.rooms = S.rooms.filter(r => r !== novo && r.id !== ridForma(b, id)); gravarForma(b, id, r3pts(novo.pts)); sel = null; }
  S.rooms.filter(r => r._blocoDe).forEach(r => { const b = blk(r._blocoDe); if (b && r.pts.length >= 3) gravarForma(b, formaDoComodo(r), r3pts(offsetPoly(r, -paredeDe(r) / 2))); });
  const sai = r => r._blocoDe && !(PASSO === 4 && blk(r._blocoDe) && formaPropria(blk(r._blocoDe), formaDoComodo(r)));
  S.rooms.filter(sai).forEach(r => { const b = blk(r._blocoDe); if (b) guardarAberturas(b, formaDoComodo(r)); S.openings = S.openings.filter(o => o.room !== r.id); });
  S.rooms = S.rooms.filter(r => !sai(r));
  if (PASSO !== 4) return;
  if (!S.blocks.length) blocoComContorno();                                             // o passo começa com o Bloco A para preencher
  S.blocks.forEach(b => plantasDe(b).forEach(pl => { const c = formaPropria(b, pl.id), id = ridForma(b, pl.id);
    if (!c || c.length < 3 || S.rooms.some(r => r.id === id)) return;
    const r = { id, _blocoDe: b.id, _forma: pl.id, auto: true, name: b.name, floor: 'liso', h: 2.8, pts: r3pts(offsetPoly({ pts: c }, WALL / 2)) };
    S.rooms.push(r); S.openings = S.openings.filter(o => o.room !== id);
    (janelasDaPlanta(b, pl.id) || []).filter(o => o.edge < r.pts.length).forEach(o => { const n = { ...o, id: o.id || nid(), room: id }; clampT(n); S.openings.push(n); }); }));
  S.rooms.filter(r => r._blocoDe).forEach(r => { const b = blk(r._blocoDe); if (!b) return;
    // o nome diz quais pavimentos usam a forma: a própria e os sem forma própria (que usam a do bloco), ex.: "BLOCO_1X · Térreo e Tipo"
    const ordem = pilhaDe(b).map(e => e.pl), pos = p => (ordem.indexOf(p.id) + 1 || 99);         // de baixo para cima, como no corte
    const id = formaDoComodo(r), usam = plantasDe(b).filter(p => p.id === id || (id === 'contorno' && !formaPropria(b, p.id))).sort((x, y) => pos(x) - pos(y));
    const varias = plantasDe(b).filter(p => formaPropria(b, p.id)).length > 1;
    r.name = b.name + (usam.length > 1 || varias ? ' · ' + usam.map(p => p.nome).join(usam.length > 2 ? ', ' : ' e ').replace(/, ([^,]+)$/, ' e $1') : ''); });
  if (_memo) _memo = indices(); }
// corte do bloco → andares do Edifício: com o corte montado (b.pilha) e os andares todos vindos dele (ou nenhum), o Edifício
// segue o corte, uma linha por andar com as repetições (nome, tipo e repetições do Bloco); andar montado pelos números guarda a
// planta (p.gen.planta) e só refaz se ela mudar; andar desenhado ou de projeto antigo: o Edifício não segue (botão Refazer pelo corte)
const andarDoCorte = p => !!(p.gen && p.gen.planta);
function sincronizarPilha(){ S.blocks.forEach(b => { if (!b.pilha || !b.pilha.length || catDe(b) !== 'res') return;
  const fs = andaresDo(b); if (!fs.every(andarDoCorte)) return;
  const pilha = pilhaDe(b); let mudou = false;
  pilha.forEach((e, i) => { const pl = plantaDe(b, e.pl); let p = fs[i], refaz = false;
    if (!p) { p = { id: nid(), units: [], common: [], gen: { comp: [], bloco: true } }; S.floors.push(p);
      const iPlat = b.floors.findIndex(id => isPlat(pav(id))); if (iPlat >= 0) b.floors.splice(iPlat, 0, p.id); else b.floors.push(p.id); refaz = true; }
    if (p.gen.planta !== e.pl) { if (!p.gen.bloco) { p.units.forEach(id => { const u = unitDe(id); if (u) delete u.de; }); p.gen = { comp: [], bloco: true }; } p.gen.planta = e.pl; refaz = true; }
    if (p.name !== pl.nome || p.type !== pl.tipo || (p.rep || 1) !== e.rep || (p.gen.bloco && p.gen.uhs !== (pl.uhs || 0))) mudou = true;
    p.name = pl.nome; p.type = TIPOS_PAVIMENTO.includes(pl.tipo) ? pl.tipo : 'Tipo'; p.rep = e.rep; if (p.gen.bloco) p.gen.uhs = pl.uhs || 0;
    if (refaz) { gerarPavimento(p); mudou = true; }
    if (Math.abs(pavPD(p) - peDe(pl)) > 1e-6) { mudarPavPD(p, peDe(pl)); mudou = true; } });       // o pé-direito vem do corte
  // platibanda do tipo de bloco (b.plat): vira o pavimento Platibanda do Edifício uma vez; depois vale a do Edifício (editável)
  if (b.plat > 0) { if (!b.floors.some(id => isPlat(pav(id)))) { const q = { id: nid(), name: 'Platibanda', type: 'Platibanda', rep: 1, hp: b.plat, units: [], common: [] };
    S.floors.push(q); b.floors.push(q.id); } delete b.plat; mudou = true; }
  fs.slice(pilha.length).forEach(p => { const ids = new Set(pavRooms(p)); S.rooms = S.rooms.filter(r => !ids.has(r.id)); S.openings = S.openings.filter(o => !ids.has(o.room));
    S.units = S.units.filter(u => !p.units.includes(u.id)); S.floors = S.floors.filter(x => x !== p); mudou = true; });
  if (mudou) { cleanGroups(); if (_memo) _memo = indices(); } }); }
// Edifício que não segue o corte (andares desenhados ou de antes do corte): refaz os andares pelo corte do bloco
function refazerPeloCorte(b){ if (!confirm(`Refazer os andares de ${b.name} pelo corte do passo Bloco? Os andares de agora saem (os montados pelos números levam as UHs deles).`)) return;
  snapshot(); andaresDo(b).forEach(p => { if (p.gen) { const ids = new Set(pavRooms(p)); S.rooms = S.rooms.filter(r => !ids.has(r.id)); S.openings = S.openings.filter(o => !ids.has(o.room));
      S.units = S.units.filter(u => !p.units.includes(u.id)); }
    S.floors = S.floors.filter(x => x !== p); });
  cleanGroups(); pilhaPropria(b); PAV_SEL = null; render(); fit(); }
// lista dos tipos de bloco, à esquerda (como as tipologias de UH)
function renderListaBlocos(){ const L = $('passoTipos'); if (PASSO !== 4) return; L.hidden = false;
  const b = blocoAtual(), salvos = padroesSalvos(), mini = x => { const c = chaoDe(x), cs = chaoTodo(x); if (!c) return '<svg viewBox="0 0 10 10" aria-hidden="true"><rect x="1.5" y="1.5" width="7" height="7" fill="none" stroke="#94a3b8" stroke-width=".6" stroke-dasharray="1.2 .8"/></svg>'; const q = bbox(cs.flat()), m = 0.6;
    return `<svg viewBox="${q.x0 - m} ${q.y0 - m} ${q.x1 - q.x0 + 2 * m} ${q.y1 - q.y0 + 2 * m}" aria-hidden="true"><path d="${cs.map(f => 'M' + f.map(p => p.x + ' ' + p.y).join('L') + 'Z').join('')}" class="pt-ok"/></svg>`; };
  L.innerHTML = `<h5>Tipos de bloco</h5>` + S.blocks.map(x => { const np = plantasDe(x).length;
    return `<div class="ptCard${x === b ? ' on' : ''}" data-bl="${x.id}" title="Clique para editar este tipo">${mini(x)}
      <div><b>${esc(x.name)}</b><span>${CATEGORIAS_BLOCO[catDe(x)]}${x.contorno ? ' · ' + fmt(areaDoPar(x, x.contorno)) + ' m²' : ' · sem contorno'}</span>
      <small>${catDe(x) === 'res' ? `${uhsDoBloco(x) || 0} UH · ${pavsDe(x) || '—'} pav.${np > 1 ? ` · ${np} pavimentos-tipo` : ''}` : `${x.qtd ?? 1} no terreno`}</small></div></div>`; }).join('')
    + `<button type="button" class="btn act on ptNovo" id="blNovo">＋ Novo tipo de bloco</button>
       <div id="blPadroes" hidden><div class="small">Começar com:</div><button type="button" class="btn" data-pd="-1">Em branco</button>
       ${PADROES_BLOCO.map((p, i) => `<button type="button" class="btn" data-pd="${i}">${esc(p.nome)}</button>`).join('')}
       ${salvos.length ? '<div class="small">Meus padrões:</div>' + salvos.map((p, i) => `<span class="blSalvo"><button type="button" class="btn" data-ps="${i}">★ ${esc(p.nome)}</button><button type="button" class="btn" data-psx="${i}" title="Apagar este padrão">✕</button></span>`).join('') : ''}</div>`;
  L.querySelectorAll('[data-bl]').forEach(c => c.onclick = () => { if (BLOCO_SEL !== c.dataset.bl) { PLANTA_SEL = 'contorno'; PAV_SEL = null; } BLOCO_SEL = c.dataset.bl; sel = null; render(); fit(); });
  $('blNovo').onclick = () => { $('blPadroes').hidden = !$('blPadroes').hidden; };
  L.querySelectorAll('[data-pd]').forEach(x => x.onclick = () => novoTipoBloco(+x.dataset.pd < 0 ? null : PADROES_BLOCO[+x.dataset.pd]));
  L.querySelectorAll('[data-ps]').forEach(x => x.onclick = () => novoTipoBloco(salvos[+x.dataset.ps]));
  L.querySelectorAll('[data-psx]').forEach(x => x.onclick = () => { const p = salvos[+x.dataset.psx]; if (!confirm(`Apagar o padrão ${p.nome}?`)) return;
    try { localStorage.setItem(CHAVE_PADROES, JSON.stringify(salvos.filter(q => q !== p))); } catch (e) {} render(); }); }
function painelBloco(){ const b = blocoAtual(); if (!b) return '<h3>Bloco</h3><div class="small">Crie um tipo em <b>＋ Novo tipo de bloco</b>, à esquerda.</div>';
  const en = entornoDe(b), n = v => v ? fmt(v) : '', g = chaoDe(b), bg = g ? bbox(chaoTodo(b).flat()) : null, res = catDe(b) === 'res';
  const cat = `<label>Categoria</label><select id="blCat">${Object.entries(CATEGORIAS_BLOCO).map(([k, t]) => `<option value="${k}" ${catDe(b) === k ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  const pl = res ? plantaAtual(b) : plantaDe(b, 'contorno'), f = formaPropria(b, pl.id), q = f && f.length >= 3 ? bbox(f) : null, ps = plantasDe(b);
  const medidas = `<div class="row"><div><label title="Face externa, na horizontal (m)">Largura (m)</label><input id="blFormaL" value="${q ? fmt(q.x1 - q.x0) : ''}" placeholder="ex.: 30"></div>
      <div><label title="Face externa, na vertical (m)">Profundidade (m)</label><input id="blFormaP" value="${q ? fmt(q.y1 - q.y0) : ''}" placeholder="ex.: 16"></div></div>
      ${q && !ehRetangulo(f) ? '<div class="small">Forma em polígono: medidas do retângulo envolvente; digitar volta a ser retângulo.</div>' : ''}`;
  let h = `<h3>${esc(b.name)}</h3><label>Nome</label><input id="blNome" value="${esc(b.name)}">`;
  if (res) {
    const pilha = pilhaDe(b), nums = numerosDoCorte(b), nomeTipo = plantaDe(b, 'contorno').nome;
    const linhas = pilha.map((e, i) => ({ e, i })).reverse().map(({ e, i }) => { const p = plantaDe(b, e.pl);
      return `<div class="blAndar" data-pt="${esc(p.tipo)}"><span class="blNum" title="Andares">${lvTxt(nums[i])}</span>
        <select data-pi="${i}" title="Pavimento deste andar">${ps.map(x => `<option value="${x.id}" ${x.id === e.pl ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select>
        <input data-pr="${i}" type="number" min="1" step="1" value="${e.rep}" title="Repetições: quantos andares iguais"><span class="blX">×</span>
        <span class="blMov"><button type="button" data-pm="${i}|1" title="Subir" ${i === pilha.length - 1 ? 'disabled' : ''}>▲</button><button type="button" data-pm="${i}|-1" title="Descer" ${i ? '' : 'disabled'}>▼</button><button type="button" data-px="${i}" title="Tirar este andar do corte" ${pilha.length > 1 ? '' : 'disabled'}>✕</button></span></div>`; }).join('');
    h += `<label title="O pavimento que aparece no desenho e nos campos abaixo; cada um tem a sua planta (layout das UHs no passo Apartamentos)">Tipologia</label>
      <div class="blTipologia"><select id="blPlanta">${ps.map(x => `<option value="${x.id}" ${x.id === pl.id ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select>
        <button type="button" class="btn act" id="blPlantaNova" title="Novo pavimento: térreo, tipo, garagem, cobertura…">＋ Pavimento</button></div>
      <div id="blPlantaMenu" class="blPlantaMenu" hidden>${TIPOS_PAVIMENTO.map(t => `<button type="button" class="btn" data-np="${t}">${t}</button>`).join('')}</div>
      ${cat}
      <label class="edChk" title="Dois blocos iguais, o segundo espelhado e encostado na face direita (sem entorno entre eles); edita-se só o da esquerda"><input type="checkbox" id="blPar" ${b.par ? 'checked' : ''}> Par espelhado (encostado na face direita)</label>
      <h4>Pavimento ${esc(pl.nome)}</h4>
      <div class="row"><div><label>Nome do pavimento</label><input id="blPlNome" value="${esc(pl.nome)}"></div>
        <div><label>Tipo</label><select id="blPlTipo">${TIPOS_PAVIMENTO.map(t => `<option ${t === pl.tipo ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>
      <div class="row"><div><label title="Quantas UHs neste pavimento">UHs no pavimento</label><input id="blUhs" type="number" min="0" step="1" value="${pl.uhs || ''}" placeholder="ex.: 8"></div>
        <div><label title="Pé-direito deste pavimento, piso a teto (m); a altura do bloco soma pé-direito + laje">Pé-direito (m)</label><input id="blPe" value="${fmt(peDe(pl))}"></div></div>
      ${pl.id === 'contorno' ? '' : pl.id === 'terreo' ? '<div class="small">O térreo tem forma própria.</div>'
        : `<label class="edChk"><input type="checkbox" id="blPropria" ${f ? 'checked' : ''}> Forma própria (sem marcar, a do ${esc(nomeTipo)})</label>`}
      ${f || FIXAS.includes(pl.id) ? medidas : ''}
      ${pl.id !== 'contorno' ? '<div class="ptBotoes"><button type="button" class="btn act" id="blPlExcluir">🗑 Excluir este pavimento</button></div>' : ''}
      <h4>Corte do bloco <small>(de cima para baixo)</small></h4><div class="blCorte">${linhas || '<div class="small">Sem andares.</div>'}</div>
      <div class="ptBotoes"><button type="button" class="btn act" id="blAndarNovo" title="Põe um andar do pavimento aberto no alto do corte">＋ Andar (${esc(pl.nome)})</button></div>`;
  } else h += `${cat}
      <label title="Quantos destes o Estudo de Massas põe no terreno">Quantidade no terreno</label><input id="blQtd" type="number" min="0" step="1" value="${b.qtd ?? 1}" style="width:96px">
      ${/lixeira|res[ií]duo/i.test(b.name) ? '<div class="small">A lixeira é dimensionada na aba Projeto (abrigo de resíduos): use aquelas medidas.</div>' : ''}
      <h4>Contorno</h4>${medidas}`;
  return h + `<h4>Entorno</h4>
    <div class="row"><div><label title="Faixa verde entre o bloco e a calçada, até o retângulo envolvente (m)">Gramado (m)</label><input id="blGrama" value="${fmt(en.grama)}"></div>
      <div><label title="Calçada em volta de tudo (m)">Calçada (m)</label><input id="blCalcada" value="${fmt(en.calcada)}"></div></div>
    ${g ? (res ? kv('Área do pavimento ' + pl.nome, fmt(areaDoPar(b, formaDe(b, pl.id) || g)) + ' m²', b.par ? 'As duas metades do par' : '') + kv('Pavimentos', pavsDe(b) || '—') + kv('UHs no bloco', uhsDoBloco(b) || '—')
        + kv('Altura', pavsDe(b) ? fmt(alturaTotal(b)) + ' m' : '—', `Cobertura ${fmt(alturaDoCorte(b))} m (pés-direitos + lajes de ${fmt(LAJE)} m, de piso a piso)${platDe(b) ? ` + platibanda ${fmt(platDe(b))} m` : ''}`) : kv('Área', fmt(areaDoPar(b, g)) + ' m²'))
      + kv('Ocupação com o entorno', `${n(bg.x1 - bg.x0 + 2 * (en.grama + en.calcada))} × ${n(bg.y1 - bg.y0 + 2 * (en.grama + en.calcada))} m`) : ''}
    <div class="ptBotoes"><button type="button" class="btn act" id="blSalvar" ${b.contorno ? '' : 'disabled'} title="Guarda este tipo (formas, pavimentos, corte, números, entorno e janelas) nos padrões deste navegador">★ Salvar como padrão</button>
      ${b.contorno ? '<button type="button" class="btn act" id="blApagar">🗑 Apagar as formas</button>' : ''}${S.blocks.length > 1 ? '<button type="button" class="btn act" id="blExcluir">✕ Excluir este tipo</button>' : ''}</div>`; }
function ligarBloco(){ const num = v => parseFloat(String(v).replace(',', '.'));
  const muda = fn => { snapshot(); fn(); render(); };
  const b = blocoAtual(); if (!b) return;
  const pl = catDe(b) === 'res' ? plantaAtual(b) : plantaDe(b, 'contorno'), on = (id, fn) => { if ($(id)) $(id).onchange = fn; };
  $('blNome').onchange = e => muda(() => { b.name = e.target.value.trim() || b.name; });
  const dims = () => { const L = num($('blFormaL').value), P = num($('blFormaP').value); if (L >= 1 && P >= 1) { muda(() => formaRetangulo(b, pl.id, L, P)); fit(); } };
  on('blFormaL', dims); on('blFormaP', dims);
  $('blCat').onchange = e => muda(() => { b.cat = e.target.value; });
  on('blPar', e => { muda(() => { if (e.target.checked) b.par = true; else delete b.par; }); fit(); });
  on('blPlanta', e => { PLANTA_SEL = e.target.value; sel = null; render(); fit(); });
  if ($('blPlantaNova')) $('blPlantaNova').onclick = () => { $('blPlantaMenu').hidden = !$('blPlantaMenu').hidden; };
  $('side').querySelectorAll('[data-np]').forEach(x => x.onclick = () => { muda(() => { PLANTA_SEL = novaPlanta(b, x.dataset.np); }); fit(); });
  on('blPlNome', e => muda(() => mudarPlanta(b, pl.id, 'nome', e.target.value.trim() || pl.nome)));
  on('blPlTipo', e => muda(() => mudarPlanta(b, pl.id, 'tipo', e.target.value)));
  on('blUhs', e => muda(() => mudarPlanta(b, pl.id, 'uhs', Math.max(0, Math.round(num(e.target.value)) || 0))));
  on('blPe', e => { const v = num(e.target.value); if (v >= 2) muda(() => mudarPlanta(b, pl.id, 'pe', r3(v))); else render(); });
  on('blPropria', e => { muda(() => { if (e.target.checked) { const q = b.contorno ? bbox(b.contorno) : { x0: 0, y0: 0, x1: 20, y1: 12 }; mudarPlanta(b, pl.id, 'tipo', pl.tipo); formaRetangulo(b, pl.id, q.x1 - q.x0, q.y1 - q.y0); }
    else { const p = dadosPl(b, pl.id); if (p) { delete p.forma; delete p.janelas; } S.rooms = S.rooms.filter(r => r.id !== ridForma(b, pl.id)); } }); fit(); });
  if ($('blPlExcluir')) $('blPlExcluir').onclick = () => { if (confirm(`Excluir o pavimento ${pl.nome}? Os andares dele saem do corte.`)) muda(() => excluirPlanta(b, pl.id)); };
  // corte: planta, repetições, ordem
  const side = $('side'), pilha = () => pilhaPropria(b);
  side.querySelectorAll('[data-pi]').forEach(x => x.onchange = () => muda(() => { pilha()[+x.dataset.pi].pl = x.value; }));
  side.querySelectorAll('[data-pr]').forEach(x => x.onchange = () => { const v = Math.round(num(x.value)); if (v >= 1) muda(() => { pilha()[+x.dataset.pr].rep = v; }); else render(); });
  side.querySelectorAll('[data-pm]').forEach(x => x.onclick = () => { const [i, d] = x.dataset.pm.split('|').map(Number);
    muda(() => { const p = pilha(), j = i + d; if (j >= 0 && j < p.length) [p[i], p[j]] = [p[j], p[i]]; }); });
  side.querySelectorAll('[data-px]').forEach(x => x.onclick = () => muda(() => { const p = pilha(); if (p.length > 1) p.splice(+x.dataset.px, 1); }));
  if ($('blAndarNovo')) $('blAndarNovo').onclick = () => muda(() => { const p = pilha(), noTopo = ['Cobertura', 'Ático'], e = { pl: pl.id, rep: 1 };
    const i = noTopo.includes(pl.tipo) ? -1 : p.findIndex(x => noTopo.includes(plantaDe(b, x.pl).tipo)); p.splice(i < 0 ? p.length : i, 0, e); });
  on('blQtd', e => muda(() => { b.qtd = Math.max(0, Math.round(num(e.target.value)) || 0); }));
  const faixa = (id, k) => { $(id).onchange = e => { const v = num(e.target.value); if (v >= 0) muda(() => { b[k] = r3(v); }); else render(); }; };
  faixa('blGrama', 'grama'); faixa('blCalcada', 'calcada');
  $('blSalvar').onclick = () => salvarComoPadrao(b);
  if ($('blApagar')) $('blApagar').onclick = () => muda(() => { delete b.contorno; delete b.terreo; delete b.janelas; delete b.janelasT;
    (b.plantas || []).forEach(p => { delete p.forma; delete p.janelas; }); S.rooms = S.rooms.filter(r => r._blocoDe !== b.id); });
  if ($('blExcluir')) $('blExcluir').onclick = () => { if (!confirm(`Excluir o tipo ${b.name}?${b.floors.length ? ' Os pavimentos dele ficam fora do bloco.' : ''}`)) return;
    muda(() => { S.rooms = S.rooms.filter(r => r._blocoDe !== b.id); S.blocks = S.blocks.filter(x => x !== b); BLOCO_SEL = null; }); }; }
// forma de cada bloco no passo Apartamentos: a do pavimento aberto no bloco escolhido, a do Tipo nos outros
const formaNoPasso1 = x => formaDe(x, x === blocoAtual() ? plantaAtual(x).id : 'contorno');
// entorno (calçada cinza e gramado verde em volta do térreo) no passo Bloco; o contorno do tipo tracejado no passo Apartamentos
// (para desenhar as UHs dentro) e sobre o andar aberto no Edifício
function renderBloco(){ let g = $('lBloco'); if (!g) { g = el('g', { id: 'lBloco' }); $('world').insertBefore(g, $('lRooms')); }
  g.innerHTML = ''; if ($('lJunta')) $('lJunta').innerHTML = ''; const z = view.z, d = pts => 'M' + pts.map(q => `${q.x * PX} ${q.y * PX}`).join('L') + 'Z';
  if (PASSO === 4) { S.blocks.filter(b => chaoDe(b) && chaoDe(b).length >= 3).forEach(b => { const cs = chaoTodo(b), bb = bbox(cs.flat()), en = entornoDe(b), e1 = en.grama, e2 = en.grama + en.calcada;
      const ret = k => `M${(bb.x0 - k) * PX} ${(bb.y0 - k) * PX}H${(bb.x1 + k) * PX}V${(bb.y1 + k) * PX}H${(bb.x0 - k) * PX}Z`;
      el('path', { d: ret(e2) + ret(e1), fill: '#9ca3af', 'fill-rule': 'evenodd', 'fill-opacity': b.id === BLOCO_SEL ? .75 : .35 }, g);
      el('path', { d: ret(e1) + cs.map(d).join(''), fill: '#22c55e', 'fill-rule': 'evenodd', 'fill-opacity': b.id === BLOCO_SEL ? .45 : .2, stroke: '#15803d', 'stroke-width': 1 / z }, g);
      cs.slice(1).forEach(f => el('path', { d: d(offsetPoly({ pts: f }, WALL / 2)), fill: FLOORS.liso.fill, stroke: 'var(--wall)', 'stroke-width': WALL * PX, 'stroke-linejoin': 'miter', style: 'pointer-events:none' }, g));   // espelho do par: igual à metade editável
      // junta do par: sem a parede no encontro das metades (um bloco só); por cima das paredes, sem tocar nas que cruzam
      if (cs.length > 1) { let j = $('lJunta'); if (!j) { j = el('g', { id: 'lJunta' }); $('world').insertBefore(j, $('lOpen')); }
        const X = bb.x0 + (bb.x1 - bb.x0) / 2, f = cs[0];
        f.forEach((p, i) => { const q = f[(i + 1) % f.length]; if (Math.abs(p.x - X) > 1e-6 || Math.abs(q.x - X) > 1e-6) return;
          const y0 = Math.min(p.y, q.y) + WALL, y1 = Math.max(p.y, q.y) - WALL; if (y1 <= y0) return;
          el('rect', { x: (X - WALL - .01) * PX, y: y0 * PX, width: (2 * WALL + .02) * PX, height: (y1 - y0) * PX, fill: FLOORS.liso.fill, style: 'pointer-events:none' }, j); }); }
      // cotas do gramado e da calçada: no meio do lado de cima (verticais) e do lado esquerdo (horizontais)
      const cota = (x1, y1, x2, y2, txt, cor, abaixo = false) => { if (Math.hypot(x2 - x1, y2 - y1) < 1e-6) return; const v = Math.abs(x1 - x2) < 1e-6, k = 4 / z;
        el('line', { x1: x1 * PX, y1: y1 * PX, x2: x2 * PX, y2: y2 * PX, stroke: cor, 'stroke-width': 1.2 / z }, g);
        [[x1, y1], [x2, y2]].forEach(([x, y]) => el('line', { x1: x * PX - k, y1: y * PX + k, x2: x * PX + k, y2: y * PX - k, stroke: cor, 'stroke-width': 1.2 / z }, g));
        // vertical: o texto à direita da linha; horizontal: fora do desenho, à esquerda da calçada (um em cima, outro embaixo)
        el('text', { x: v ? (x1 + x2) / 2 * PX + 6 / z : (bb.x0 - e2) * PX - 6 / z, y: (y1 + y2) / 2 * PX + (v ? 4 / z : abaixo ? 13 / z : -3 / z), 'text-anchor': v ? 'start' : 'end', 'font-size': 11 / z, 'font-weight': 700, fill: cor,
          stroke: '#fff', 'stroke-width': 3 / z, 'paint-order': 'stroke' }, g).textContent = txt; };
      const mx = (bb.x0 + bb.x1) / 2, my = (bb.y0 + bb.y1) / 2;
      cota(mx, bb.y0, mx, bb.y0 - e1, 'gramado ' + fmt(en.grama), '#15803d'); cota(mx, bb.y0 - e1, mx, bb.y0 - e2, 'calçada ' + fmt(en.calcada), '#475569');
      cota(bb.x0, my, bb.x0 - e1, my, fmt(en.grama), '#15803d'); cota(bb.x0 - e1, my, bb.x0 - e2, my, fmt(en.calcada), '#475569', true); });
    return; }
  const b = blocoAtual(); let c = b && b.contorno; if ((!c || c.length < 3) && PASSO !== 1) return;
  const tracejado = (pts, rot, fraco) => { el('path', { d: d(pts), fill: '#2563eb', 'fill-opacity': fraco ? .02 : .05, stroke: '#1d4ed8', 'stroke-opacity': fraco ? .45 : 1, 'stroke-width': 2 / z, 'stroke-dasharray': `${8 / z} ${5 / z}`, style: 'pointer-events:none' }, g);
    if (rot) { const q = bbox(pts); el('text', { x: q.x0 * PX + 4 / z, y: q.y0 * PX - 6 / z, 'font-size': 12 / z, 'font-weight': 700, fill: '#1d4ed8', style: 'pointer-events:none' }, g).textContent = rot; } };
  if (PASSO === 1) { S.blocks.filter(x => x.contorno && x.contorno.length >= 3).forEach(x => comPar(x, formaNoPasso1(x)).forEach((f, i) => tracejado(f, i ? '' : x === b ? `${x.name} · pavimento ${plantaAtual(x).nome} (desenhe as UHs dentro)` : x.name, i || x !== b))); return; }
  const p = PASSO === 2 && pav(PAV_SEL); if (!p || (p.gen && p.gen.bloco) || blockOf(p.id) !== b) return;
  if (p.gen && p.gen.planta) c = formaDe(b, p.gen.planta);
  const ids = pavRooms(p); if (!ids.length) return;
  const bp = bbox(roomsDe(ids).flatMap(r => r.pts)), bc = bbox(c), dx = bp.x0 - WALL / 2 - bc.x0, dy = bp.y0 - WALL / 2 - bc.y0;
  tracejado(c.map(q => ({ x: q.x + dx, y: q.y + dy }))); }
// tipos de bloco para o Estudo de Massas: o que ocupa o terreno (o andar de baixo do corte; m, canto do retângulo envolvente
// em 0,0), UHs do bloco (e as do pavimento tipo, para a legenda), pavimentos, o corte e o entorno
const catalogoBlocos = () => S.blocks.filter(b => chaoDe(b) && chaoDe(b).length >= 3 && (catDe(b) === 'res' ? uhsDoBloco(b) > 0 && pavsDe(b) > 0 : (b.qtd ?? 1) > 0)).map(b => { const cs = chaoTodo(b), bb = bbox(cs.flat()), r2 = v => Math.round(v * 100) / 100, res = catDe(b) === 'res', rel = c => c.map(q => [r2(q.x - bb.x0), r2(q.y - bb.y0)]);
  return { id: b.id, nome: b.name, cat: catDe(b), janelas: (b.janelas || []).length, qtd: res ? 0 : b.qtd ?? 1, contorno: rel(cs[0]), ...(cs.length > 1 ? { aneis: cs.map(rel) } : {}),
           L: r2(bb.x1 - bb.x0), P: r2(bb.y1 - bb.y0), uhsPav: res ? b.uhsPav || 0 : 0, uhs: res ? uhsDoBloco(b) : 0, pav: res ? pavsDe(b) : 1,
           altura: res ? r2(alturaTotal(b)) : 0,                                    // do piso do térreo ao topo da platibanda
           ...(res ? (n => ({ ac: r2(n.ac), ao: r2(n.ao), pisoUltimo: r2(n.pisoUltimo) }))(numerosPddua(b)) : {}),     // UP!: IE e altura h (PDDUA)
           ...(res ? { corte: pilhaDe(b).map(e => { const p = plantaDe(b, e.pl); return { nome: p.nome, tipo: p.tipo, rep: e.rep, uhs: p.uhs || 0 }; }) } : {}), ...entornoDe(b) }; });

// ---- trocar de passo ----
function larguraPainel(){ let w = SIDE_W; try { w = +localStorage.getItem('plantalab.painel') || SIDE_W; } catch (e) {}
  $('side').style.width = Math.min(640, Math.max(240, PASSO === 1 ? Math.max(w, 470) : w)) + 'px'; }
const classesPasso = n => { document.body.classList.toggle('passos', n > 0); [1, 2, 3, 4].forEach(k => document.body.classList.toggle('passo-' + k, n === k)); };
// cômodos que o passo aberto mostra e enquadra: a tipologia (1) ou o pavimento (2); nenhum nos outros
const idsDoPasso = () => PASSO === 1 ? idsDoTipo() : PASSO === 2 ? (p => p ? pavRooms(p) : [])(pav(PAV_SEL)) : [];
function irPasso(n){ PASSO = n; sel = null; draft = null; if (n !== 1) dentro = null;
  try { localStorage.setItem('plantalab.passo', String(n)); } catch (e) {}
  classesPasso(n);
  if (n === 1) validarTipoSel(); if (n === 2) validarPavSel();
  larguraPainel(); if (tool !== 'select') setTool('select'); else { buildTools(); render(); }
  fit(); }

if (PASSOS_ATIVOS) {
  // o que fica oculto no passo 1: tudo o que não é da tipologia escolhida (keyedLayer em render.js pergunta aqui)
  let _visiveis = null;
  ocultoItem = it => { if (!_visiveis) return false; const rid = it.pts ? it.id : it.room; return !!rid && !_visiveis.has(rid); };
  const ajustarDentroOriginal = ajustarDentro;
  ajustarDentro = () => { if (PASSO !== 1) return ajustarDentroOriginal();
    dentro = unit(TIPO_SEL) ? { kind: 'unit', id: TIPO_SEL } : null;                    // o clique pega o cômodo da tipologia
    if (sel && !['room', 'rooms', 'opening', 'dim', 'stair'].includes(sel.kind)) sel = null; };     // a escada também fica selecionada (painel dela)
  const renderDentroOriginal = renderDentro;
  renderDentro = () => { if (PASSO === 1) { $('dentroBar').hidden = true; return; } renderDentroOriginal(); };
  pontosImaExtra = () => PASSO === 1 ? S.blocks.filter(x => x.contorno && x.contorno.length >= 3).flatMap(x => offsetPoly({ pts: formaNoPasso1(x) }, WALL / 2)) : [];
  // escada: a do passo Apartamentos é da tipologia aberta (st.unit) e só aparece com ela; no Bloco nenhuma; no Edifício as que não são de apartamento
  aoCriarEscada = st => { if (PASSO === 1 && unit(TIPO_SEL)) st.unit = TIPO_SEL; };
  ocultaEscada = st => PASSO === 4 || (st.room && room(st.room) ? ocultoItem(st)       // do cômodo: aparece com ele (como porta e janela)
    : PASSO === 1 ? (st.unit ? st.unit !== TIPO_SEL : !!unit(TIPO_SEL)) : PASSO === 2 ? !!st.unit && !!unit(st.unit) : false);
  // cômodo desenhado no passo 1 entra na tipologia aberta
  const aoCriarOriginal = aoCriarComodo;
  aoCriarComodo = r => { aoCriarOriginal(r);
    if (PASSO === 4) { r._contorno = true; return; }                                  // passo Bloco: o desenho vira o contorno (render)
    if (PASSO === 1) { const u = unit(TIPO_SEL); if (u) u.rooms.push(r.id); }
    else if (PASSO === 2) { const p = pav(PAV_SEL); if (p) (p.common ||= []).push(r.id); } };      // área comum do pavimento aberto, que passa a desenhado
  const renderOriginal = render;
  render = () => { _memo = indices();
    try {
      const arrastando = !!drag;
      if (!arrastando) {
        // esquemática que foi mexida no desenho passa a ser desenhada
        S.units.forEach(u => { if (u.esq && u.esqSig !== assinaturaDesenho(u)) { delete u.esq; delete u.esqSig; } });
        unificarTerreoIgual();                                                            // térreo igual ao tipo: um desenho só (antes do corte)
        sincronizarPilha();                                                               // o Edifício segue o corte do bloco
        conferirPavimentos();                                                             // pode refazer pavimentos (gerarPavimento refaz o índice)
        if (PASSO === 1) validarTipoSel(); if (PASSO === 2) validarPavSel();
        sincronizarBlocos();                                                              // passo Bloco: contornos como cômodos editáveis
      }
      _visiveis = PASSO === 4 ? new Set(S.rooms.filter(r => r._blocoDe).map(r => r.id)) : PASSO && PASSO < 3 ? new Set(idsDoPasso()) : null;
      renderOriginal(); renderBloco();
      if (!arrastando) { renderBarraPassos(); renderTipos(); renderCorte(); renderListaBlocos(); }
    } finally { _memo = null; } };
  const renderSideOriginal = renderSide;
  renderSide = () => { const s = $('side');
    if (PASSO === 4) { if (sel && ['opening', 'dim', 'stair'].includes(sel.kind)) return renderSideOriginal();          // porta / janela: o painel delas
      if (sel && sel.kind === 'room') { const r = room(sel.id); if (r && r._blocoDe) { BLOCO_SEL = r._blocoDe; PLANTA_SEL = formaDoComodo(r); } }
      s.innerHTML = painelBloco(); ligarBloco(); return; }
    if (PASSO === 3) { s.innerHTML = conferir(); ligarConferir(); return; }
    if (PASSO === 2) { s.innerHTML = painelEdificio(); ligarEdificio(); return; }
    renderSideOriginal(); if (PASSO !== 1) return;
    if (sel && sel.kind === 'stair') return;                                           // escada: só o painel dela (forma, degraus, Blondel)
    if (!(sel && ['room', 'opening', 'rooms', 'dim'].includes(sel.kind))) s.innerHTML = '';     // cota mostra o painel dela
    s.insertAdjacentHTML('afterbegin', tabelaTipo()); ligarTabela(); };
  const buildToolsOriginal = buildTools;
  buildTools = () => {
    if (FERR_PASSO[PASSO]) { const todos = TOOLS.splice(0);
      todos.filter(o => !o.id || FERR_PASSO[PASSO].includes(o.id)).forEach((o, i, a) => { if (!o.sep || (TOOLS.length && !TOOLS[TOOLS.length - 1].sep && i < a.length - 1)) TOOLS.push(o); });
      try { buildToolsOriginal(); } finally { TOOLS.splice(0, TOOLS.length, ...todos); } }
    else buildToolsOriginal();
  };
  const enquadrarPts = pts => {
    const bb = bbox(pts), r = svg.getBoundingClientRect();
    const z = Math.min(4, Math.max(.04, Math.min((r.width - 160) / ((bb.x1 - bb.x0) * PX || 1), (r.height - 160) / ((bb.y1 - bb.y0) * PX || 1))));
    view.z = z; view.x = (r.width - (bb.x1 - bb.x0) * PX * z) / 2 - bb.x0 * PX * z; view.y = (r.height - (bb.y1 - bb.y0) * PX * z) / 2 - bb.y0 * PX * z; applyView(); render();
  };
  const fitOriginal = fit;
  fit = () => { const ids = idsDoPasso();
    if (PASSO === 1 && S.blocks.some(x => x.contorno)) {                                     // Apartamentos: a tipologia e os blocos (para desenhar dentro)
      return enquadrarPts([...roomsDe(ids).flatMap(r => r.pts), ...S.blocks.filter(x => x.contorno).flatMap(x => comPar(x, formaNoPasso1(x)).flat())]); }
    if (ids.length) { zoomTo(ids); render(); return; }
    const c = PASSO === 4 && blocoAtual() && blocoAtual().contorno;                       // passo Bloco: enquadra o contorno
    if (c) return enquadrarPts(comPar(blocoAtual(), c).flat());
    fitOriginal(); };
  // sem passo guardado: o Bloco, o primeiro
  // abre no último passo usado (1 a 4); o Desenho completo não fica guardado: volta ao Bloco
  let inicial = 4; try { const v = localStorage.getItem('plantalab.passo'); if (v !== null && +v >= 1 && NOMES_PASSO[+v] !== undefined) inicial = +v; } catch (e) {}
  PASSO = inicial; classesPasso(PASSO);
}
