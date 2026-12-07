'use strict';
// ================= ponte com o UP! Urban Planning =================
// Dentro da aba COMPARTIMENTOS (iframe), o projeto da planta é do UP: vai no .jsk, não no localStorage.
// Mensagens (postMessage):
//   PlantaLab → UP  {app:'plantalab', tipo:'pronto'} · {app:'plantalab', tipo:'mudou', projeto, comodos, edificio}
//                   {app:'plantalab', tipo:'edificio', edificio}  (ao carregar: blocos e áreas para o quadro de áreas do Empreendimento)
//                   {app:'plantalab', tipo:'co-campo', id, campo:'perm'|'classe', valor}  (escolha no bloco CÓDIGO DE OBRAS)
//                   {app:'plantalab', tipo:'ir-empreendimento'}  (passo Conferir, js/passos.js: abre o quadro de áreas do Empreendimento)
//   UP → PlantaLab  {app:'up', tipo:'carregar', projeto} · {app:'up', tipo:'enquadrar'} · {app:'up', tipo:'selecionar', id}
//                   {app:'up', tipo:'verificacao', porComodo, perms}  (resultado do Código de Obras de cada cômodo)
//                   {app:'up', tipo:'svg'} -> {app:'plantalab', tipo:'svg', svg}  (a planta para o relatório)
// Cada moldura diz quem é pelo endereço (?inst=compartimentos | abrigo) e manda inst em toda mensagem.
// comodos: um por cômodo coberto (piso "Área externa" não é compartimento), medido na face interna das paredes.
const EMBUTIDO = window.parent !== window;
const ORIGEM_MSG = location.protocol === 'file:' ? '*' : location.origin;
const origemValida = e => location.protocol === 'file:' || e.origin === location.origin;
const INST = new URLSearchParams(location.search).get('inst') || 'compartimentos';   // qual moldura do UP: compartimentos | abrigo
let _enviado = '';

// ---- modo simples (moldura do abrigo de resíduos): só cômodo, porta e janela ----
const SIMPLES = INST === 'abrigo';
const FERRAMENTAS_SIMPLES = ['select', 'rect', 'poly', 'door', 'window'];
if (SIMPLES) {
  for (let i = TOOLS.length - 1; i >= 0; i--) if (TOOLS[i].id && !FERRAMENTAS_SIMPLES.includes(TOOLS[i].id)) TOOLS.splice(i, 1);
  for (let i = TOOLS.length - 1; i > 0; i--) if (TOOLS[i].sep && (TOOLS[i - 1].sep || i === TOOLS.length - 1)) TOOLS.splice(i, 1);   // sem separadores sobrando
  document.body.classList.add('simples');
  const setToolCompleto = setTool;
  setTool = id => { if (TOOLS.some(o => o.id === id)) setToolCompleto(id); };      // atalhos das ferramentas escondidas não fazem nada
}
// tipo de cada compartimento do abrigo: só rejeitos/orgânicos ou recicláveis. Escolhido no painel (r.abrigo);
// sem escolha: "Recicláveis" no nome = recicláveis, senão orgânicos
const tipoAbrigoDe = r => r.abrigo || (/recicl/i.test(r.name) ? 'rec' : 'org');
const TIPOS_ABRIGO = [['org', 'Orgânicos'], ['rec', 'Recicláveis']];
const COR_ABRIGO = { org: '#16A34A', rec: '#2563EB' };
function blocoAbrigo(r){
  const k = tipoAbrigoDe(r);
  return `<label style="margin-top:4px">Uso</label>
    <div class="abTipos" role="group" aria-label="Tipo do compartimento">${TIPOS_ABRIGO.map(([v, t]) => `<button type="button" data-ab-tipo="${v}" class="${v}${v === k ? ' on' : ''}" aria-pressed="${v === k}">${t}</button>`).join('')}</div>
    <div class="small" style="margin-top:4px">Uso deste compartimento (também pelo botão direito). Dois do mesmo uso somam as áreas.</div>`;
}
// o uso de cada compartimento é do usuário. Barra "Resíduo: Orgânicos | Recicláveis": com um compartimento selecionado, muda o
// uso dele; sem seleção, começa a desenhar um novo daquele uso. Também no painel e no botão direito.
let TIPO_ATIVO = 'org';
const NOME_ABRIGO = { org: 'Orgânicos', rec: 'Recicláveis' };
const nomePadraoAbrigo = n => /^(Cômodo \d+|Orgânicos|Recicláveis)( \d+)?$/.test(n);
/* nomes padrão sem número quando há um só do uso; com dois ou mais, numerados (Orgânicos 1, Orgânicos 2...) */
function renumerarAbrigo(){
  ['org', 'rec'].forEach(k => {
    const rs = S.rooms.filter(r => tipoAbrigoDe(r) === k), padrao = rs.filter(r => nomePadraoAbrigo(r.name));
    padrao.forEach((r, i) => { r.name = rs.length > 1 ? `${NOME_ABRIGO[k]} ${rs.indexOf(r) + 1}` : NOME_ABRIGO[k]; });
  });
}
function definirTipoAbrigo(r, k){ r.abrigo = k; }
function aoCriarComodo(r){ if (SIMPLES) { r.abrigo = TIPO_ATIVO; r.name = NOME_ABRIGO[TIPO_ATIVO]; } }
function ligarAbrigo(r){ document.querySelectorAll('#side [data-ab-tipo]').forEach(b => b.onclick = () => { snapshot(); definirTipoAbrigo(r, b.dataset.abTipo); render(); }); }
function marcarBarraAbrigo(){                            // aceso: o uso do compartimento selecionado (sem seleção: o do próximo desenho)
  const r = sel && sel.kind === 'room' && room(sel.id), k = r ? tipoAbrigoDe(r) : TIPO_ATIVO;
  document.querySelectorAll('#tools [data-ab-ativo]').forEach(b => b.classList.toggle('on', b.dataset.abAtivo === k));
}
if (SIMPLES) {
  const buildToolsCompleto = buildTools;
  buildTools = () => {
    buildToolsCompleto();
    const sel1 = $('tools').querySelector('.sep');
    sel1.insertAdjacentHTML('afterend', `<span class="lbl">Resíduo:</span><div class="abTipos mini" role="group" aria-label="Uso do compartimento">${TIPOS_ABRIGO.map(([v, t]) =>
      `<button type="button" data-ab-ativo="${v}" class="${v}" title="Com um compartimento selecionado: muda o uso dele para ${t.toLowerCase()}. Sem seleção: desenha um novo de ${t.toLowerCase()}">${t}</button>`).join('')}</div><div class="sep"></div>`);
    $('tools').querySelectorAll('[data-ab-ativo]').forEach(b => b.onclick = () => {
      const k = b.dataset.abAtivo, r = sel && sel.kind === 'room' && room(sel.id);
      if (r) { snapshot(); definirTipoAbrigo(r, k); render(); return; }
      TIPO_ATIVO = k; setTool('rect');                   // sem seleção: começa a desenhar desse uso
    });
    marcarBarraAbrigo();
  };
  const renderCompleto = render;
  render = () => { renumerarAbrigo(); renderCompleto(); marcarBarraAbrigo(); };
}
// (i) dos itens do Código de Obras no painel: abre / fecha a explicação do item
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.coI'); if (!b) return;
  const d = b.closest('.coChk').querySelector(':scope > div'); if (d) d.hidden = !d.hidden; });
const AJUDA_SIMPLES = `<h3>Abrigo de resíduos</h3>
  <p class="small"><b>Compartimento:</b> ▭ Retângulo e arraste, ou Polígono ponto a ponto (feche no 1º ponto). Clique em <span style="color:#16A34A;font-weight:700">Orgânicos</span> ou <span style="color:#2563EB;font-weight:700">Recicláveis</span> na barra e desenhe. Para mudar o uso: clique no compartimento e depois no botão da barra (ou botão direito, ou o painel).</p>
  <p class="small"><b>Medidas:</b> arraste as paredes ou clique numa cota para digitar.</p>
  <p class="small"><b>Vértice novo</b> (retângulo vira polígono): botão direito na parede → <i>Adicionar vértice aqui</i>, ou duplo clique na bolinha do meio da parede. Duplo clique num vértice o remove. <kbd>Shift</kbd> no arrasto: só na horizontal ou na vertical.</p>
  <p class="small"><b>Porta:</b> clique perto da parede; selecionada, as 4 bolinhas trocam o lado de abertura.</p>
  <p class="small"><b>Janela:</b> é a abertura telada de ventilação (largura × altura).</p>
  <p class="small">Clique num compartimento, porta ou janela para editar. <kbd>Del</kbd> apaga; <kbd>Ctrl+Z</kbd> desfaz.</p>`;
let VERIF = null;                  // { porComodo: { idDoCômodo: { s, perm, classe, classes, itens } }, perms: [[chave, título]] }

// fora do Código de Obras: os cômodos das cópias de tipologia (passo Edifício: confere-se a tipologia) e o corredor e o núcleo gerados
function resumoComodos(){ const copiados=new Set(S.units.filter(u=>u.de&&unit(u.de)).flatMap(u=>u.rooms));
  return S.rooms.filter(r=>r.floor!=='externo'&&!r.auto&&!copiados.has(r.id)).map(r=>{
    const b=bbox(offsetPoly(r,paredeDe(r)/2)), w=b.x1-b.x0, h=b.y1-b.y0, ops=S.openings.filter(o=>o.room===r.id);
    return { id:r.id, nome:r.name, abrigo:SIMPLES?tipoAbrigoDe(r):undefined, larg:r3(Math.min(w,h)), comp:r3(Math.max(w,h)), w:r3(w), h:r3(h), area:aUtil(r), pe:r.h||2.8, retangulo:isRect(r),
      aberturas: [...ops.filter(o=>o.type==='window'), ...ops.filter(o=>isDoor(o)&&(o.ilum||o.vent))]       // janelas e portas que iluminam/ventilam
        .map(o=>({tipo:o.type, larg:o.w, alt:o.ht??(OPEN_DEF[o.type]||OPEN_DEF.door).ht, ilum:o.ilum??'', vent:o.vent??''})),
      portas: ops.filter(o=>isDoor(o)||o.type==='opening').map(o=>({larg:o.w})) };
  });
}
function enviarAoUP(){
  const projeto=projectData(), s=JSON.stringify(projeto);
  if(s===_enviado) return;
  _enviado=s;
  parent.postMessage({app:'plantalab', inst:INST, tipo:'mudou', projeto, comodos:resumoComodos(), edificio:resumoEdificio()}, ORIGEM_MSG);
}

// ---- edifício para a aba EMPREENDIMENTO (quadro de áreas: uma tipologia por bloco; blocos iguais somam em BLOCOS / TORRES) ----
// Área construída do pavimento pela face externa: área no eixo das paredes + meia parede no contorno externo
// (a parede entre dois cômodos conta uma vez) + os cantos. A projeção (AO) é o maior pavimento do bloco.
function sobreposicao(e,f){ if(Math.abs(e.ux*f.uy-e.uy*f.ux)>1e-6||Math.abs((f.a.x-e.a.x)*-e.uy+(f.a.y-e.a.y)*e.ux)>1e-4) return 0;
  const t0=(f.a.x-e.a.x)*e.ux+(f.a.y-e.a.y)*e.uy, t1=(f.b.x-e.a.x)*e.ux+(f.b.y-e.a.y)*e.uy;
  return Math.max(0,Math.min(e.L,Math.max(t0,t1))-Math.max(0,Math.min(t0,t1))); }
function areaConstruida(ids){ const rs=ids.map(room).filter(Boolean); if(!rs.length) return 0;
  let eixo=0, per=0, comum=0;
  rs.forEach((r,i)=>{ eixo+=area(r.pts); per+=perim(r.pts);
    rs.slice(i+1).forEach(o=>r.pts.forEach((_,a)=>o.pts.forEach((_,b)=>{ comum+=sobreposicao(edge(r,a),edge(o,b)); }))); });
  return eixo+(per-2*comum)*WALL/2+WALL*WALL; }
function resumoEdificio(){
  const soltos=S.floors.filter(p=>!blockOf(p.id)&&!isPlat(p));
  const grupos=[...S.blocks.map(b=>b.floors.map(pav).filter(p=>p&&!isPlat(p))), ...(soltos.length?[soltos]:[])].filter(ps=>ps.length);
  const r2=v=>Math.round(v*100)/100, avisos=new Set();
  const tps=[];
  grupos.forEach(ps=>{ const ac=p=>areaConstruida(pavRooms(p));
    const terreo=ps.find(p=>p.type==='Térreo')||ps[0], outros=ps.filter(p=>p!==terreo);
    // o tipo: o pavimento "Tipo", senão o que mais se repete; um pavimento só que se repete é térreo e tipo ao mesmo tempo
    const tipo=outros.find(p=>p.type==='Tipo')||[...outros].sort((a,b)=>(b.rep||1)-(a.rep||1))[0]||((terreo.rep||1)>1?terreo:null);
    if(outros.some(p=>p!==tipo)) avisos.add('pavimentos que não são o térreo nem o tipo (cobertura, garagem…) entram como tipo no quadro');
    const t={pav:ps.reduce((a,p)=>a+(p.rep||1),0), aptos:uhsDoPav(tipo||terreo),acTerreo:r2(ac(terreo)), aoTerreo:r2(Math.max(...ps.map(ac))), acTipo:tipo?r2(ac(tipo)):0,
      uhs:ps.reduce((a,p)=>a+uhsDoPav(p)*(p.rep||1),0)};
    // contorno do BLOCO (passos.js): forma real para o Estudo de Massas (m, a partir do canto do retângulo envolvente)
    const bl=S.blocks.find(b=>b.floors.includes(ps[0].id)); if(bl&&bl.contorno&&bl.contorno.length>=3){ const cs=comPar(bl,bl.contorno), bb=bbox(cs.flat()), rel=c=>c.map(q=>[r2(q.x-bb.x0),r2(q.y-bb.y0)]); t.contorno=rel(cs[0]); if(cs.length>1) t.aneis=cs.map(rel); }   // par: as duas metades
    const igual=tps.find(x=>['pav','aptos','acTerreo','aoTerreo','acTipo'].every(k=>x[k]===t[k]));
    if(igual){ igual.torres++; igual.uhs+=t.uhs; } else tps.push({torres:1,...t}); });
  const semPav=S.units.filter(u=>!pavOf(u.id)&&!S.units.some(c=>c.de===u.id)).length;     // tipologia com cópias nos pavimentos não conta
  if(semPav) avisos.add(`${semPav} UH(s) sem pavimento não entram no quadro`);
  // tipos de bloco do passo Bloco (passos.js): o Estudo de Massas escolhe entre eles
  return {tipologias:tps, uhs:tps.reduce((a,t)=>a+t.uhs,0), avisos:[...avisos], blocos:typeof catalogoBlocos==='function'?catalogoBlocos():[]}; }
// a moldura estava oculta (aba fechada no UP): ao ganhar tamanho, o desenho se reenquadra
let _tamanho = 0;
if(EMBUTIDO) window.addEventListener('resize', ()=>{ const t=svg.clientWidth*svg.clientHeight; if(_tamanho<100 && t>=100) fit(); _tamanho=t; });
if(EMBUTIDO) window.addEventListener('message', e=>{
  const m=e.data;
  if(!origemValida(e) || e.source!==parent || !m || m.app!=='up') return;
  if(m.tipo==='carregar'){
    _tamanho=svg.clientWidth*svg.clientHeight;          // carregou oculta: o próximo resize (aba aberta) enquadra
    loadProject(m.projeto && Array.isArray(m.projeto.rooms) ? m.projeto : {...emptyProject(), name:'Planta'});
    undoStack=[]; redoStack=[];
    _enviado=JSON.stringify(projectData());          // o que veio do UP não volta para ele
    parent.postMessage({app:'plantalab', inst:INST, tipo:'edificio', edificio:resumoEdificio()}, ORIGEM_MSG);
  }
  if(m.tipo==='enquadrar') fit();
  if(m.tipo==='verificacao'){ VERIF={porComodo:m.porComodo||{}, perms:m.perms||[], abrigos:m.abrigos||[]}; render(); }
  if(m.tipo==='selecionar' && room(m.id)){ sel={kind:'room',id:m.id}; render(); }
  if(m.tipo==='svg') parent.postMessage({app:'plantalab', inst:INST, tipo:'svg', svg:svgDaPlanta()}, ORIGEM_MSG);
});

// ---- verificação do Código de Obras (calculada no UP: abas/compartimentos/compartimentos.js) ----
const COR_SITUACAO={ok:'#16A34A', fail:'#DC2626', na:'#D97706', warn:'#D97706'};
const corVerificacao=id=>{ if(SIMPLES){ const r=room(id); return r ? COR_ABRIGO[tipoAbrigoDe(r)] : null; }   // abrigo: cor do tipo
  const v=VERIF&&VERIF.porComodo[id]; return v?COR_SITUACAO[v.s]:null; };
const ROTULO_SITUACAO={ok:'✓ APROVADO', fail:'✕ REPROVADO', na:'FALTA DADO', warn:'⚠ ATENÇÃO'};
const opcoesCO=(lista,valor,vazio)=>`<option value="">${vazio}</option>`+lista.map(([v,t])=>`<option value="${esc(v)}" ${v===valor?'selected':''}>${esc(t)}</option>`).join('');
function blocoCodigoObras(r){
  const v=VERIF&&VERIF.porComodo[r.id];
  if(VERIF&&VERIF.abrigos.includes(r.id)) return '<h4 class="coTit">Abrigo de resíduos</h4><div class="small">As medidas internas deste cômodo vão para o Empreendimento (abrigo de resíduos, TR S1002), que confere o volume e desenha a planta e o corte no relatório.</div>';
  if(!v) return r.floor==='externo'?'<h4>Código de Obras</h4><div class="small">Área externa: não é compartimento (piso "Área externa").</div>':'';
  return `<h4 class="coTit">Código de Obras <span class="coSit ${v.s}">${ROTULO_SITUACAO[v.s]}</span></h4>
    <label>Permanência</label><select id="coPerm" class="coSel">${opcoesCO(VERIF.perms,v.perm,'Selecione')}</select>
    <label>Classificação</label><select id="coClasse" class="coSel" ${v.perm?'':'disabled'}>${v.perm?opcoesCO(v.classes.map(c=>[c,c]),v.classe,'Selecione'):'<option>escolha a permanência</option>'}</select>
    ${v.itens.map(x=>`<div class="coChk ${x.s}"><b>${esc(x.nome)}${x.texto?` <button type="button" class="coI" title="${esc(x.texto)}" aria-label="Detalhes: ${esc(x.nome)}">i</button>`:''}</b><span class="coSit ${x.s}">${esc(x.rotulo)}</span>${x.texto?`<div${x.s==='fail'?'':' hidden'}>${esc(x.texto)}</div>`:''}</div>`).join('')}
    ${janelasDe(r).length?`<label>Área ventilada de cada janela (m² ou %)</label>`+janelasDe(r).map((o,k)=>`<div class="coVent"><span>Janela ${k+1}: ${fmt(o.w)} × ${fmt(o.ht??OPEN_DEF.window.ht)} m</span>
      <input class="coSel" data-vent="${k}" value="${esc(o.vent??'')}" placeholder="0,60 ou 50%"><em>${esc(ventTxt(o))}</em></div>`).join(''):''}`;
}
const janelasDe=r=>S.openings.filter(o=>o.room===r.id&&o.type==='window');
// círculo mínimo (Art. 113) no cômodo selecionado: no ponto mais longe das paredes (face interna); verde atende, vermelho não
function distBorda(p,pts){ let d=Infinity; pts.forEach((a,i)=>{ const b=pts[(i+1)%pts.length], dx=b.x-a.x, dy=b.y-a.y, L=dx*dx+dy*dy;
  const t=L?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/L)):0; d=Math.min(d,Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy)); }); return d; }
function centroLivre(pts){ const b=bbox(pts); let best={x:(b.x0+b.x1)/2,y:(b.y0+b.y1)/2}, bd=inside(best,pts)?distBorda(best,pts):-1;
  let cx=best.x, cy=best.y, w=b.x1-b.x0, h=b.y1-b.y0;
  for(let passo=0;passo<3;passo++){ const n=16;                     // grade, depois refina em volta do melhor ponto
    for(let i=0;i<=n;i++) for(let j=0;j<=n;j++){ const p={x:cx-w/2+w*i/n,y:cy-h/2+h*j/n}; if(!inside(p,pts)) continue;
      const d=distBorda(p,pts); if(d>bd+1e-9){ bd=d; best=p; } }
    cx=best.x; cy=best.y; w/=4; h/=4; }
  return best; }
function desenharCirculo(r,g,z){ const c=r&&VERIF&&VERIF.porComodo[r.id]&&VERIF.porComodo[r.id].circulo; if(!c) return;
  const pts=offsetPoly(r,paredeDe(r)/2), o=isRect(r)?(b=>({x:(b.x0+b.x1)/2,y:(b.y0+b.y1)/2}))(bbox(pts)):centroLivre(pts), R=c.d/2, cor=c.s==='ok'?'#16A34A':'#DC2626';
  el('circle',{cx:o.x*PX,cy:o.y*PX,r:R*PX,fill:cor,'fill-opacity':.1,stroke:cor,'stroke-width':1.5/z,'stroke-dasharray':`${5/z} ${3/z}`,style:'pointer-events:none'},g);
  el('line',{x1:(o.x-R)*PX,y1:o.y*PX,x2:(o.x+R)*PX,y2:o.y*PX,stroke:cor,'stroke-width':1/z,style:'pointer-events:none'},g);
  const t=el('text',{x:o.x*PX,y:o.y*PX-4/z,'text-anchor':'middle','font-size':11/z,'font-weight':700,fill:cor,stroke:'#fff','stroke-width':3/z,'paint-order':'stroke',style:'pointer-events:none'},g);
  t.textContent=`Ø ${fmt(c.d)} m · Art. 113`; }
function ligarCodigoObras(r){
  const enviar=(campo,valor)=>parent.postMessage({app:'plantalab', inst:INST, tipo:'co-campo', id:r.id, campo, valor}, ORIGEM_MSG);
  if($('coPerm')) $('coPerm').onchange=e=>enviar('perm',e.target.value);
  if($('coClasse')) $('coClasse').onchange=e=>enviar('classe',e.target.value);
  document.querySelectorAll('#side [data-vent]').forEach(inp=>inp.onchange=e=>{ const o=janelasDe(r)[+inp.dataset.vent]; if(!o) return; snapshot(); o.vent=e.target.value.trim(); render(); });
}
