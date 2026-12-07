'use strict';
// ================= arquivo: novo, abrir, salvar, exportar, salvamento automático =================
const emptyProject=()=>({rooms:[],openings:[],units:[],floors:[],stairs:[],dims:[],blocks:[],site:null,modelos:bibliotecaModelos(),modeloAtivo:{}});
/* Tab num campo do painel: a mudança refaz o painel (innerHTML) e o foco voltaria ao começo; aqui ele vai ao campo seguinte
   (Shift+Tab: anterior), pela posição do campo de onde saiu */
// (1) Tab: guarda o campo seguinte (id ou posição); (2) a cada painel refeito no próximo segundo, o foco volta a ele;
// (3) fora disso, o campo com o foco continua com o foco depois de o painel ser refeito (ex.: resposta do Código de Obras)
let _tabPainel=null;
const camposPainel=()=>[...$('side').querySelectorAll('input,select,textarea,button')].filter(x=>!x.disabled&&x.offsetParent!==null&&x.type!=='hidden');
document.addEventListener('keydown',e=>{ if(e.key!=='Tab') return; const t=e.target; if(!t.closest||!t.closest('#side')||!t.matches('input,select,textarea')) return;
  const lista=camposPainel(), i=lista.indexOf(t), prox=lista[i+(e.shiftKey?-1:1)];
  _tabPainel={de:t.id, i, volta:e.shiftKey, alvo:prox&&prox.id, ate:performance.now()+1000}; },true);
const _renderSidePainel=renderSide;
renderSide=(...a)=>{ const ativo=document.activeElement, idAtivo=ativo&&ativo!==document.body&&$('side').contains(ativo)?ativo.id:null;
  _renderSidePainel(...a);
  const T=_tabPainel&&performance.now()<_tabPainel.ate?_tabPainel:null, lista=camposPainel();
  let alvo=null;
  if(T){ alvo=(T.alvo&&lista.find(x=>x.id===T.alvo))||(()=>{ const k=T.de?lista.findIndex(x=>x.id===T.de):-1; return lista[(k<0?T.i:k)+(T.volta?-1:1)]; })(); }
  else if(idAtivo) alvo=lista.find(x=>x.id===idAtivo);
  if(alvo) setTimeout(()=>{ if(document.activeElement===alvo) return; alvo.focus(); if(T&&alvo.select) alvo.select(); },0); };
document.addEventListener('focusin',e=>{ if(_tabPainel&&e.target.id&&e.target.id===_tabPainel.alvo) setTimeout(()=>{ _tabPainel=null; },1000); });
const projectData=()=>({app:'PlantaLab',v:1,name:$('projName').value,wall:WALL,...S});
function loadProject(o){ const E=emptyProject(); S=Object.fromEntries(Object.keys(E).map(k=>[k,o[k]??E[k]])); migrarPadroes(o);
  if(o.wall) WALL=o.wall; $('projName').value=o.name||'Projeto sem título'; sel=null; draft=null; buildTools(); fit(); }
function newProject(){ if(S.rooms.length&&!confirm('Começar um projeto novo? O atual será descartado (salve antes com Ctrl+S se quiser guardar).')) return;
  snapshot(); S=emptyProject(); $('projName').value='Projeto sem título'; sel=null; fit(); }
function saveFile(){ const n=($('projName').value||'projeto').replace(/[\\/:*?"<>|]+/g,'_');
  dl(new Blob([JSON.stringify(projectData(),null,1)],{type:'application/json'}),n+'.json'); }
function openFile(){ $('fileIn').click(); }
$('fileIn').onchange=e=>{ const f=e.target.files[0]; if(!f) return;
  f.text().then(t=>{ try{ const o=JSON.parse(t); if(!Array.isArray(o.rooms)) throw 0; snapshot(); loadProject(o); }catch(err){ alert('Arquivo inválido: não é um projeto do PlantaLab.'); } }); e.target.value=''; };
// planta em SVG, recortada no desenho (sem a grade e a seleção): exportar e levar ao relatório do UP (ponte.js)
function svgDaPlanta(margem=1.0){ const keepSel=sel, keepT=UHVIEW, keepO=ocultoItem; sel=null; ocultoItem=()=>false; render(); ocultoItem=keepO;   /* o relatório leva o desenho inteiro, mesmo no passo a passo */ const c=svg.cloneNode(true); c.querySelector('#lOverlay').innerHTML='';
  const w=c.querySelector('#world'); w.removeAttribute('transform'); const grade=w.querySelector('rect'); if(grade) grade.remove();
  const pts=S.rooms.flatMap(r=>r.pts); if(pts.length){ const b=bbox(pts), m=margem; c.setAttribute('viewBox',`${(b.x0-m)*PX} ${(b.y0-m)*PX} ${(b.x1-b.x0+2*m)*PX} ${(b.y1-b.y0+2*m)*PX}`); }
  c.removeAttribute('id'); c.setAttribute('width','100%'); c.removeAttribute('height');
  const str=new XMLSerializer().serializeToString(c).replace(/var\(--wall\)/g,'#2a2f36').replace(/var\(--sel\)/g,'#2b7de9'); sel=keepSel; UHVIEW=keepT; render(); return str; }
function exportSVG(){ dl(new Blob([svgDaPlanta()],{type:'image/svg+xml'}),($('projName').value||'planta')+'.svg'); }
function dl(blob,name){ const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000); }

// salvamento automático no navegador (sobrevive a fechar a aba); localStorage pode não existir → falha em silêncio
const AUTOSAVE='plantalab.projeto';
let _saveT=null, _lastSaved='';
function scheduleSave(){ clearTimeout(_saveT); _saveT=setTimeout(saveNow,600); }
function saveNow(){ clearTimeout(_saveT); if(EMBUTIDO) return enviarAoUP(); const s=JSON.stringify({...projectData(),view});
  if(s===_lastSaved) return; try{ localStorage.setItem(AUTOSAVE,s); _lastSaved=s; $('saveSt').textContent='✓ salvo'; }catch(e){ $('saveSt').textContent=''; } }
function restoreSaved(){ try{ const s=localStorage.getItem(AUTOSAVE); if(!s) return false; const o=JSON.parse(s); if(!o.rooms||!o.rooms.length) return false;
  loadProject(o); if(o.view){ view=o.view; applyView(); render(); } _lastSaved=s; $('saveSt').textContent='✓ salvo'; return true; }catch(e){ return false; } }
window.addEventListener('beforeunload',saveNow);
$('projName').oninput=scheduleSave;

// menus suspensos: abre embaixo do botão; clique fora fecha
function toggleMenu(menu,btn){ const m=$(menu); if(!m.hidden){ m.hidden=true; return; } const b=$(btn).getBoundingClientRect();
  m.style.left=b.left+'px'; m.style.top=(b.bottom+4)+'px'; m.hidden=false; }
document.addEventListener('pointerdown',e=>{ const m=$('fileMenu'); if(!m.hidden&&!m.contains(e.target)&&!e.target.closest('#bFile')) m.hidden=true; });
$('bFile').onclick=()=>toggleMenu('fileMenu','bFile');
$('fileMenu').addEventListener('click',()=>{ $('fileMenu').hidden=true; });
$('bNew').onclick=newProject; $('bImport').onclick=openFile; $('bExport').onclick=saveFile; $('bSvg').onclick=exportSVG;
$('bDemo').onclick=()=>{ snapshot(); loadDemo(); };
$('bUndo').onclick=undo; $('bRedo').onclick=redo;

// painel lateral: a alça à esquerda dele alarga/estreita (240 a 640 px); a largura fica lembrada neste navegador
const SIDE_W=300;
function setSideW(w){ w=Math.round(Math.min(640,Math.max(240,w))); $('side').style.width=w+'px'; try{ localStorage.setItem('plantalab.painel',w); }catch(e){} }
{ let w=SIDE_W; try{ w=+localStorage.getItem('plantalab.painel')||SIDE_W; }catch(e){} $('side').style.width=Math.min(640,Math.max(240,w))+'px'; }
$('sideGrip').addEventListener('pointerdown',e=>{ e.preventDefault(); const g=$('sideGrip'), right=$('main').getBoundingClientRect().right;
  g.setPointerCapture(e.pointerId); g.classList.add('on');
  const mover=ev=>setSideW(right-ev.clientX), soltar=()=>{ g.classList.remove('on'); g.removeEventListener('pointermove',mover); g.removeEventListener('pointerup',soltar); };
  g.addEventListener('pointermove',mover); g.addEventListener('pointerup',soltar); });
$('sideGrip').ondblclick=e=>{ if(!e.target.closest('#sideToggle')) setSideW(SIDE_W); };
// o botão na alça fecha / abre o painel (o desenho ocupa a largura toda); o painel sempre começa aberto
function toggleSide(fechar=!$('side').hidden){ $('side').hidden=fechar; $('sideToggle').textContent=fechar?'‹':'›'; $('sideToggle').title=fechar?'Abrir o painel':'Fechar o painel'; }
$('sideToggle').addEventListener('pointerdown',e=>e.stopPropagation());
$('sideToggle').onclick=()=>toggleSide();
toggleSide(false);
if(PASSOS_ATIVOS) larguraPainel();                     // passo a passo (passos.js): a tabela do passo 1 pede um painel mais largo
try{ localStorage.removeItem('plantalab.painelFechado'); }catch(e){}       // versões anteriores guardavam o painel fechado

// ajuda e tela inicial
function openHelp(){ $('help').hidden=false; }
function closeHelp(){ $('help').hidden=true; }
$('bHelp').onclick=openHelp; $('helpClose').onclick=closeHelp; $('help').onclick=e=>{ if(e.target===$('help')) closeHelp(); };
function renderEmpty(){ $('empty').hidden=S.rooms.length>0||tool!=='select'||!!draft; }
$('eRect').onclick=()=>setTool('rect'); $('eDemo').onclick=()=>{ snapshot(); loadDemo(); }; $('eHelp').onclick=openHelp;

// ================= exemplo =================
function loadDemo(){
  const R=(name,pts,floor='liso')=>({id:nid(),name,pts:pts.map(([x,y])=>({x,y})),floor,h:2.8});
  const rect=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
  const serv=R('Área de Serviço',rect(0,0,6.15,1.5),'ceramica');
  const coz=R('Cozinha',rect(0,1.5,3,3),'ceramica');
  const q1=R('Quarto 1',rect(3,1.5,3.15,3),'madeira');
  const sala=R('Sala',[[0,4.5],[4,4.5],[4,6.25],[3.5,6.25],[3.5,9.5],[0,9.5]],'madeira');
  const wc=R('Banheiro',rect(4,4.5,2.15,1.75),'ceramica');
  const q2=R('Quarto 2',rect(3.5,6.25,2.65,3.25),'madeira');
  const var_=R('Varanda',rect(0,9.5,3.5,1.5),'externo');
  S=emptyProject(); S.rooms=[serv,coz,q1,sala,wc,q2,var_];
  const O=(type,r,edge,t,w,extra={})=>({id:nid(),type,room:r.id,edge,t,w,ht:type==='door'?2.1:1.2,sill:1.0,...extra});
  S.openings=[O('door',coz,2,0.75,0.8),O('door',q1,2,0.2,0.8,{hinge:true}),O('door',wc,3,0.5,0.7),O('door',q2,3,0.1,0.8,{flip:true}),
    O('door',serv,2,0.25,0.8,{flip:true}),O('door',sala,4,0.5,1.6),O('window',q1,1,0.5,1.5),O('window',coz,3,0.5,1.2),
    O('window',q2,1,0.5,1.5),O('window',wc,1,0.5,0.6,{ht:0.6,sill:1.6}),O('window',serv,0,0.5,1.5),O('window',sala,5,0.4,1.5)];
  $('projName').value='Exemplo'; sel=null; fit();
}

// ================= início: retoma o último projeto deste navegador; senão, tela inicial =================
buildTools(); applyView();
if(EMBUTIDO){ render(); parent.postMessage({app:'plantalab',inst:INST,tipo:'pronto'},ORIGEM_MSG); }   // no UP: o projeto vem da página (ponte.js)
else if(!restoreSaved()) render();
