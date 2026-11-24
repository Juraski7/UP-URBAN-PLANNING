'use strict';
// ================= actions =================
function deleteSel(){ if(!sel) return; snapshot(); const k=sel.kind;
  if(k==='room'||k==='rooms'){ const ids=selRoomIds(); S.rooms=S.rooms.filter(r=>!ids.includes(r.id)); S.openings=S.openings.filter(o=>!ids.includes(o.room)); }
  else if(k==='opening') S.openings=S.openings.filter(o=>o.id!==sel.id);
  else if(k==='unit') S.units=S.units.filter(u=>u.id!==sel.id);      // desagrupa; cômodos ficam
  else if(k==='pav') S.floors=S.floors.filter(p=>p.id!==sel.id);     // desagrupa; UHs ficam
  else if(k==='block') S.blocks=S.blocks.filter(b=>b.id!==sel.id);   // desagrupa; pavimentos ficam
  else if(k==='stair') S.stairs=S.stairs.filter(s=>s.id!==sel.id);
  else if(k==='dim') S.dims=S.dims.filter(d=>d.id!==sel.id);
  cleanGroups(); sel=null; render(); }
// novo vértice na parede i, na fração f (0..1) dela: o retângulo vira polígono; portas e janelas ficam onde estavam
function inserirVertice(r,i,f){ const a=r.pts[i], b=r.pts[(i+1)%r.pts.length];
  r.pts.splice(i+1,0,{x:r3(a.x+(b.x-a.x)*f),y:r3(a.y+(b.y-a.y)*f)});     // sobre a parede (sem a grade, que tiraria o ponto da linha)
  S.openings.filter(o=>o.room===r.id&&o.edge>i).forEach(o=>o.edge++);
  S.openings.filter(o=>o.room===r.id&&o.edge===i).forEach(o=>{ if(o.t>f){ o.edge++; o.t=(o.t-f)/(1-f); } else o.t=o.t/f; clampT(o); }); }
// vértice no ponto da parede mais próxima de w (menu do botão direito)
function verticeNoPonto(r,w){ let m=null;
  r.pts.forEach((_,i)=>{ const e=edge(r,i), t=((w.x-e.a.x)*e.ux+(w.y-e.a.y)*e.uy)/e.L, tc=Math.min(0.95,Math.max(0.05,t)),
    d=Math.hypot(e.a.x+e.ux*e.L*tc-w.x,e.a.y+e.uy*e.L*tc-w.y); if(!m||d<m.d) m={i,f:tc,d}; });
  if(m){ snapshot(); inserirVertice(r,m.i,m.f); render(); } }
// espelhar: 'h' = esquerda↔direita, 'v' = cima↔baixo, em torno do centro da seleção
const MIR_BTNS=`<div class="row"><button class="btn act" id="mH" title="X">⇋ Espelhar ↔</button><button class="btn act" id="mV" title="Shift+X">⇵ Espelhar ↕</button></div>`;
function bindMirror(){ $('mH').onclick=()=>mirrorSel('h'); $('mV').onclick=()=>mirrorSel('v'); }
// escadas que acompanham os cômodos ao girar e espelhar: as ligadas a eles (st.room) e as que estão dentro deles
const escadasDosComodos=rs=>S.stairs.filter(st=>rs.some(r=>st.room===r.id||inside(st,r.pts)));
// espelha a escada (posição pela função f, sentido de subida e lado do giro)
function espelharEscada(st,ax,f){ const q=f(st), rot=st.rot||0; st.x=q.x; st.y=q.y; if((ax==='h')===(rot%180===90)) st.rot=(rot+180)%360; if(st.forma==='L'||st.forma==='U') st.giro=st.giro==='esq'?'dir':'esq'; }
function mirrorSel(ax){ const rs=selRoomIds().map(room).filter(Boolean), st=sel&&sel.kind==='stair'?stairO(sel.id):null; if(!rs.length&&!st) return; snapshot();
  const bb=bbox(st?stairCorners(st):rs.flatMap(r=>r.pts)), c2=ax==='h'?bb.x0+bb.x1:bb.y0+bb.y1;
  const f=p=>ax==='h'?{x:r3(c2-p.x),y:p.y}:{x:p.x,y:r3(c2-p.y)};
  const esc=st?[st]:escadasDosComodos(rs);                         // a escada do cômodo vai junto, espelhada
  rs.forEach(r=>r.pts=r.pts.map(f));   // ordem dos vértices mantida → portas/janelas acompanham espelhadas
  esc.forEach(e=>espelharEscada(e,ax,f));
  render(); }
// clique na cota da parede: digita a nova medida; a parede seguinte é deslocada
function editDim(rid,i,L,cx,cy){ const r=room(rid); if(r) editValue(cx,cy,L,v=>{ if(v>0.1) setEdgeLen(r,i,v-L); }); }
function setEdgeLen(r,i,delta){ snapshot(); const n=r.pts.length, e=edge(r,i);
  [1,2].forEach(k=>{ const p=r.pts[(i+k)%n]; p.x=r3(p.x+e.ux*delta); p.y=r3(p.y+e.uy*delta); });
  S.openings.filter(o=>o.room===r.id).forEach(clampT); sel={kind:'room',id:r.id}; render(); }
function createUnit(ids,name){ snapshot();
  S.units.forEach(u=>u.rooms=u.rooms.filter(id=>!ids.includes(id))); S.floors.forEach(p=>p.common=(p.common||[]).filter(id=>!ids.includes(id)));
  const u={id:nid(),name:name||'UH '+String(S.units.length+1).padStart(2,'0'),rooms:[...ids]}; S.units.push(u);
  cleanGroups(); sel={kind:'unit',id:u.id}; render(); }
function createPav(unitIds,commonIds=[]){ snapshot();
  S.floors.forEach(p=>{ p.units=p.units.filter(id=>!unitIds.includes(id)); p.common=(p.common||[]).filter(id=>!commonIds.includes(id)); });
  const p={id:nid(),name:'Pavimento '+(S.floors.length+1),type:'Tipo',rep:1,units:[...unitIds],common:[...commonIds]}; S.floors.push(p);
  cleanGroups(); sel={kind:'pav',id:p.id}; render(); }
// copia cômodos (com portas/janelas e escadas dentro deles) deslocando dx à direita; devolve {idAntigo: idNovo}
function cloneRooms(ids,dx){ const rs=ids.map(room).filter(Boolean), map={};
  rs.forEach(r=>{ const n={...r,id:nid(),pts:r.pts.map(p=>({x:r3(p.x+dx),y:p.y}))}; map[r.id]=n.id; S.rooms.push(n); });
  S.openings.filter(o=>map[o.room]).forEach(o=>S.openings.push({...o,id:nid(),room:map[o.room]}));
  S.stairs.filter(st=>rs.some(r=>inside(st,r.pts))).forEach(st=>S.stairs.push({...st,id:nid(),x:r3(st.x+dx)}));
  return map; }
const spanX=ids=>{ const bb=bbox(ids.map(room).filter(Boolean).flatMap(r=>r.pts)); return bb.x1-bb.x0; };
function dupUnit(){ if(!sel||sel.kind!=='unit') return; const u=unit(sel.id); if(!u) return; snapshot();
  const map=cloneRooms(u.rooms,spanX(u.rooms)+0.5), n={id:nid(),name:u.name+' (cópia)',typo:u.typo,rooms:Object.values(map)};
  S.units.push(n); sel={kind:'unit',id:n.id}; render(); }
// copia o conteúdo de um pavimento (UHs, áreas comuns, aberturas, escadas) à direita de todo o desenho
function clonePavContent(p){ const ids=pavRooms(p), x0=bbox(ids.map(room).filter(Boolean).flatMap(r=>r.pts)).x0,
    x1=bbox(S.rooms.flatMap(r=>r.pts)).x1, map=cloneRooms(ids,r3(x1-x0+2));
  const units=p.units.map(unit).filter(Boolean).map(u=>{ const n={id:nid(),name:u.name,typo:u.typo,rooms:u.rooms.map(id=>map[id])}; S.units.push(n); return n.id; });
  return {units,common:(p.common||[]).map(id=>map[id])}; }
// duplica o pavimento inteiro — ex.: tipo → térreo
function dupPav(){ if(!sel||sel.kind!=='pav') return; const p=pav(sel.id); if(!p||isPlat(p)) return; snapshot();
  const n={...p,id:nid(),name:p.name+' (cópia)',rep:1,...clonePavContent(p)}; delete n.gen; S.floors.push(n); sel={kind:'pav',id:n.id}; render(); }   // a cópia é desenhada (passos.js)
// pavimento vazio recebe uma cópia das UHs de outro (ex.: tipo igual ao térreo)
function copyPavInto(src,p){ if(!src||!p||src===p||isPlat(p)) return; snapshot(); Object.assign(p,clonePavContent(src)); ED.open=p.id; render(); }
function duplicate(){ if(!sel) return; const k=sel.kind;
  if(k==='unit') return dupUnit(); if(k==='pav') return dupPav();
  if(k==='stair'){ snapshot(); const st=stairO(sel.id), n={...st,id:nid(),x:r3(st.x+(st.rot%180?st.len:st.w)+0.5)}; S.stairs.push(n); sel={kind:'stair',id:n.id}; render(); return; }
  if(k!=='room'&&k!=='rooms') return; snapshot();
  const ids=selRoomIds(), map=cloneRooms(ids,spanX(ids)+0.5), nids=Object.values(map);
  nids.forEach(id=>{ const r=room(id); r.name+=ids.length===1?' (cópia)':''; });
  sel=nids.length>1?{kind:'rooms',ids:nids}:{kind:'room',id:nids[0]}; render(); }
// reposiciona a lista de UHs do pavimento em ordem de leitura (linhas de cima p/ baixo, esquerda → direita)
function sortUnitsByPos(p){ snapshot(); const c=id=>{ const u=unit(id), bb=bbox(u.rooms.map(room).filter(Boolean).flatMap(r=>r.pts)); return {x:(bb.x0+bb.x1)/2,y:(bb.y0+bb.y1)/2}; };
  p.units.sort((a,b)=>{ const A=c(a),B=c(b); return Math.abs(A.y-B.y)>2?A.y-B.y:A.x-B.x; }); render(); }
function moveInList(arr,id,d){ const i=arr.indexOf(id), j=i+d; if(i<0||j<0||j>=arr.length) return; snapshot(); [arr[i],arr[j]]=[arr[j],arr[i]]; render(); }
// novo bloco com os pavimentos informados (saem de outro bloco), empilhados de baixo para cima pelo tipo (subsolo … platibanda)
const ORDEM_PAV=['Subsolo','Garagem','Térreo','Mezanino','Tipo','Lazer','Cobertura','Ático','Platibanda'];
function novoBloco(pids=[]){ snapshot(); const b={id:nid(),name:'Bloco '+String.fromCharCode(65+S.blocks.length),start:1,floors:[]};
  const ord=id=>{ const i=ORDEM_PAV.indexOf(pav(id).type); return i<0?4:i; };
  S.blocks.forEach(x=>x.floors=x.floors.filter(id=>!pids.includes(id)));
  b.floors=[...pids].sort((x,y)=>ord(x)-ord(y)); S.blocks.push(b); sel={kind:'block',id:b.id}; render(); return b; }
const createBlock=()=>novoBloco();
function addToBlock(b,pid){ snapshot(); S.blocks.forEach(x=>x.floors=x.floors.filter(id=>id!==pid)); b.floors.push(pid); render(); }
// enquadra a tela nos cômodos informados
function zoomTo(ids){ const pts=ids.map(room).filter(Boolean).flatMap(r=>r.pts); if(!pts.length) return; const bb=bbox(pts), b=svg.getBoundingClientRect();
  const z=Math.min(4,Math.max(.15,Math.min((b.width-160)/((bb.x1-bb.x0)*PX||1),(b.height-160)/((bb.y1-bb.y0)*PX||1))));
  view.z=z; view.x=(b.width-(bb.x1-bb.x0)*PX*z)/2-bb.x0*PX*z; view.y=(b.height-(bb.y1-bb.y0)*PX*z)/2-bb.y0*PX*z; applyView(); }
function rotateSel(){ if(sel&&sel.kind==='stair'){ snapshot(); const st=stairO(sel.id); st.rot=((st.rot||0)+90)%360; render(); return; }
  // cômodo, vários cômodos, UH ou pavimento: gira 90° em torno do centro do conjunto (portas acompanham: ficam presas à parede)
  const rs=selRoomIds().map(room).filter(Boolean); if(!rs.length) return; snapshot();
  const c=rs.length===1?centroid(rs[0].pts):(b=>({x:(b.x0+b.x1)/2,y:(b.y0+b.y1)/2}))(bbox(rs.flatMap(r=>r.pts))), cx=sn(c.x), cy=sn(c.y);
  const inR=escadasDosComodos(rs);                                  // a escada do cômodo gira junto
  rs.forEach(r=>r.pts=r.pts.map(p=>({x:r3(cx-(p.y-cy)),y:r3(cy+(p.x-cx))})));
  inR.forEach(st=>{ const x=st.x; st.x=r3(cx-(st.y-cy)); st.y=r3(cy+(x-cx)); st.rot=((st.rot||0)+90)%360; });
  render(); }
function moveSel(dx,dy){ if(sel&&sel.kind==='stair'){ snapshot(); const st=stairO(sel.id); st.x=r3(st.x+dx); st.y=r3(st.y+dy); render(); return; }
  const ids=selRoomIds(); if(!ids.length) return; snapshot();
  ids.map(room).filter(Boolean).forEach(r=>r.pts.forEach(p=>{p.x=r3(p.x+dx);p.y=r3(p.y+dy);})); S.stairs.filter(st=>ids.includes(st.room)).forEach(st=>{ st.x=r3(st.x+dx); st.y=r3(st.y+dy); }); render(); }
function closeDraft(){ if(!draft) return; if(draft.pts.length>=3){ snapshot(); const r={id:nid(),name:'Cômodo '+(S.rooms.length+1),pts:draft.pts.map(p=>({x:r3(p.x),y:r3(p.y)})),floor:'liso',h:2.8}; if(typeof aoCriarComodo==='function') aoCriarComodo(r); S.rooms.push(r); sel={kind:'room',id:r.id}; }
  draft=null; numBuf=''; render(); }
function nextPolyPoint(alt){
  const last=draft.pts[draft.pts.length-1]; let p={x:sn(mouseW.x),y:sn(mouseW.y)};
  const free = alt ?? draft.alt;
  if(!free){ if(Math.abs(p.x-last.x)>Math.abs(p.y-last.y)){ p.y=last.y; p=magPoint(p,null,'x'); } else { p.x=last.x; p=magPoint(p,null,'y'); } }
  else p=magPoint(p,null,'xy');
  if(numBuf){ const L=parseFloat(numBuf.replace(',','.')); if(L>0){ let dx=p.x-last.x, dy=p.y-last.y, d=Math.hypot(dx,dy)||1; if(d<1e-6){dx=1;dy=0;d=1;} p={x:last.x+dx/d*L,y:last.y+dy/d*L}; } }
  const f=draft.pts[0]; if(draft.pts.length>=3 && Math.hypot(p.x-f.x,p.y-f.y)<0.15) p={x:f.x,y:f.y};
  return p;
}
function addPlatibanda(b){ snapshot(); const p={id:nid(),name:'Platibanda',type:'Platibanda',rep:1,hp:PLAT_H,units:[],common:[]};
  S.floors.push(p); b.floors.push(p.id); render(); }
