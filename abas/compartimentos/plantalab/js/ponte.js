'use strict';
// ================= ponte com o UP! Urban Planning =================
// Dentro da aba COMPARTIMENTOS (iframe), o projeto da planta é do UP: vai no .jsk, não no localStorage.
// Mensagens (postMessage):
//   PlantaLab → UP  {app:'plantalab', tipo:'pronto'} · {app:'plantalab', tipo:'mudou', projeto, comodos}
//                   {app:'plantalab', tipo:'co-campo', id, campo:'perm'|'classe', valor}  (escolha no bloco CÓDIGO DE OBRAS)
//   UP → PlantaLab  {app:'up', tipo:'carregar', projeto} · {app:'up', tipo:'enquadrar'} · {app:'up', tipo:'selecionar', id}
//                   {app:'up', tipo:'verificacao', porComodo, perms}  (resultado do Código de Obras de cada cômodo)
//                   {app:'up', tipo:'svg'} -> {app:'plantalab', tipo:'svg', svg}  (a planta para o relatório)
// Cada moldura diz quem é pelo endereço (?inst=compartimentos | abrigo) e manda inst em toda mensagem.
// comodos: um por cômodo coberto (piso "Área externa" não é compartimento), medido na face interna das paredes.
const EMBUTIDO = window.parent !== window;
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
// tipo de cada compartimento do abrigo: escolhido no painel (r.abrigo); sem escolha, pelo nome; 'fora' = não é do abrigo
const tipoAbrigoDe = r => r.abrigo || (/recicl/i.test(r.name) ? 'rec' : /org[aâ]n|rejeit/i.test(r.name) ? 'org' : null);
const TIPOS_ABRIGO = [['org', 'Rejeitos / orgânicos'], ['rec', 'Recicláveis'], ['fora', 'Não faz parte do abrigo']];
const COR_ABRIGO = { org: '#16A34A', rec: '#2563EB', fora: null };
function blocoAbrigo(r){
  const k = tipoAbrigoDe(r);
  return `<h4 class="coTit">Compartimento do abrigo ${k ? '' : '<span class="coSit na">ESCOLHA O TIPO</span>'}</h4>
    <label>Este compartimento é</label><select id="abTipo" class="coSel"><option value="">Escolha…</option>${TIPOS_ABRIGO.map(([v, t]) => `<option value="${v}" ${v === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
    <div class="small" style="margin-top:4px">Verde = rejeitos/orgânicos • azul = recicláveis • laranja = falta escolher. Dois compartimentos do mesmo tipo somam as áreas.</div>`;
}
function ligarAbrigo(r){ if($('abTipo')) $('abTipo').onchange=e=>{ snapshot(); if(e.target.value) r.abrigo=e.target.value; else delete r.abrigo; render(); }; }
const AJUDA_SIMPLES = `<h3>Abrigo de resíduos</h3>
  <p class="small"><b>Compartimento:</b> ▭ Retângulo e arraste, ou Polígono ponto a ponto (feche no 1º ponto). Depois clique nele e escolha o tipo: <span style="color:#16A34A;font-weight:700">rejeitos/orgânicos</span> ou <span style="color:#2563EB;font-weight:700">recicláveis</span> (laranja = falta escolher).</p>
  <p class="small"><b>Medidas:</b> arraste as paredes ou clique numa cota para digitar.</p>
  <p class="small"><b>Porta:</b> clique perto da parede; selecionada, as 4 bolinhas trocam o lado de abertura.</p>
  <p class="small"><b>Janela:</b> é a abertura telada de ventilação (largura × altura).</p>
  <p class="small">Clique num compartimento, porta ou janela para editar. <kbd>Del</kbd> apaga; <kbd>Ctrl+Z</kbd> desfaz.</p>`;
let VERIF = null;                  // { porComodo: { idDoCômodo: { s, perm, classe, classes, itens } }, perms: [[chave, título]] }

function resumoComodos(){
  return S.rooms.filter(r=>r.floor!=='externo').map(r=>{
    const b=bbox(offsetPoly(r,WALL/2)), w=b.x1-b.x0, h=b.y1-b.y0, ops=S.openings.filter(o=>o.room===r.id);
    return { id:r.id, nome:r.name, abrigo:SIMPLES?tipoAbrigoDe(r):undefined, larg:r3(Math.min(w,h)), comp:r3(Math.max(w,h)), w:r3(w), h:r3(h), area:aUtil(r), pe:r.h||2.8, retangulo:isRect(r),
      aberturas: ops.filter(o=>o.type==='window').map(o=>({larg:o.w, alt:o.ht??OPEN_DEF.window.ht, vent:o.vent??''})),
      portas: ops.filter(o=>isDoor(o)||o.type==='opening').map(o=>({larg:o.w})) };
  });
}
function enviarAoUP(){
  const projeto=projectData(), s=JSON.stringify(projeto);
  if(s===_enviado) return;
  _enviado=s;
  parent.postMessage({app:'plantalab', inst:INST, tipo:'mudou', projeto, comodos:resumoComodos()}, '*');
}
// a moldura estava oculta (aba fechada no UP): ao ganhar tamanho, o desenho se reenquadra
let _tamanho = 0;
if(EMBUTIDO) window.addEventListener('resize', ()=>{ const t=svg.clientWidth*svg.clientHeight; if(_tamanho<100 && t>=100) fit(); _tamanho=t; });
if(EMBUTIDO) window.addEventListener('message', e=>{
  const m=e.data;
  if(e.source!==parent || !m || m.app!=='up') return;
  if(m.tipo==='carregar'){
    _tamanho=svg.clientWidth*svg.clientHeight;          // carregou oculta: o próximo resize (aba aberta) enquadra
    loadProject(m.projeto && Array.isArray(m.projeto.rooms) ? m.projeto : {...emptyProject(), name:'Planta'});
    undoStack=[]; redoStack=[];
    _enviado=JSON.stringify(projectData());          // o que veio do UP não volta para ele
  }
  if(m.tipo==='enquadrar') fit();
  if(m.tipo==='verificacao'){ VERIF={porComodo:m.porComodo||{}, perms:m.perms||[], abrigos:m.abrigos||[]}; render(); }
  if(m.tipo==='selecionar' && room(m.id)){ sel={kind:'room',id:m.id}; render(); }
  if(m.tipo==='svg') parent.postMessage({app:'plantalab', inst:INST, tipo:'svg', svg:svgDaPlanta()}, '*');
});

// ---- verificação do Código de Obras (calculada no UP: abas/compartimentos/compartimentos.js) ----
const COR_SITUACAO={ok:'#16A34A', fail:'#DC2626', na:'#D97706', warn:'#D97706'};
const corVerificacao=id=>{ if(SIMPLES){ const r=room(id), k=r&&tipoAbrigoDe(r); return k ? COR_ABRIGO[k] : '#D97706'; }   // abrigo: cor do tipo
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
    ${v.itens.map(x=>`<div class="coChk ${x.s}"><b>${esc(x.nome)}</b><span class="coSit ${x.s}">${esc(x.rotulo)}</span><div>${esc(x.texto)}</div></div>`).join('')}
    ${janelasDe(r).length?`<label>Área ventilada de cada janela (m² ou %)</label>`+janelasDe(r).map((o,k)=>`<div class="coVent"><span>Janela ${k+1}: ${fmt(o.w)} × ${fmt(o.ht??OPEN_DEF.window.ht)} m</span>
      <input class="coSel" data-vent="${k}" value="${esc(o.vent??'')}" placeholder="0,60 ou 50%"><em>${esc(ventTxt(o))}</em></div>`).join(''):''}`;
}
const janelasDe=r=>S.openings.filter(o=>o.room===r.id&&o.type==='window');
function ligarCodigoObras(r){
  const enviar=(campo,valor)=>parent.postMessage({app:'plantalab', inst:INST, tipo:'co-campo', id:r.id, campo, valor}, '*');
  if($('coPerm')) $('coPerm').onchange=e=>enviar('perm',e.target.value);
  if($('coClasse')) $('coClasse').onchange=e=>enviar('classe',e.target.value);
  document.querySelectorAll('#side [data-vent]').forEach(inp=>inp.onchange=e=>{ const o=janelasDe(r)[+inp.dataset.vent]; if(!o) return; snapshot(); o.vent=e.target.value.trim(); render(); });
}
