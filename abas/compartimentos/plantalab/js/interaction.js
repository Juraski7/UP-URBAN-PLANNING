'use strict';
// ================= interaction =================
let spaceDown=false, spaceUsed=false;      // Espaço: segurar+arrastar = mover tela; tocar = sair do comando
// duplo clique: o pointerdown do navegador não conta os cliques (e.detail = 0) e o desenho é refeito entre os dois cliques,
// então é medido aqui: dois cliques do botão esquerdo em até 450 ms e a menos de 6 px
let ultimoToque={t:0,x:0,y:0};
function ehDuplo(e){ if(e.button!==0) return false; const t=performance.now(), d=t-ultimoToque.t<450&&Math.hypot(e.clientX-ultimoToque.x,e.clientY-ultimoToque.y)<6;
  ultimoToque={t:d?0:t,x:e.clientX,y:e.clientY}; return d; }
function hitInfo(e){ let t=e.target; while(t&&t!==svg){ const d=t.dataset||{};
  if(d.vertex!==undefined) return {kind:'vertex',i:+d.vertex}; if(d.edge!==undefined) return {kind:'edge',i:+d.edge};
  if(d.doorpos) return {kind:'doorpos',v:d.doorpos}; if(d.dimtxt) return {kind:'dimtxt',v:d.dimtxt};
  if(d.opdim) return {kind:'opdim',v:d.opdim}; if(d.wall) return {kind:'wall',v:d.wall};
  if(d.kind) return {kind:d.kind,id:d.id}; t=t.parentNode; } return null; }

svg.addEventListener('pointerdown',e=>{
  try{ svg.setPointerCapture(e.pointerId); }catch(_){} const w=toWorld(e); mouseW=w; const h=hitInfo(e), duplo=ehDuplo(e);
  // o teclado (Esc, Del, setas) passa a valer no desenho: tira o foco do campo do painel e traz para a planta (dentro do UP, a moldura)
  if(document.activeElement&&document.activeElement!==document.body) document.activeElement.blur(); window.focus();
  if(e.button===1||e.button===2||tool==='pan'||spaceDown){ if(spaceDown) spaceUsed=true; drag={type:'pan',sx:e.clientX,sy:e.clientY,vx:view.x,vy:view.y,btn:e.button,h,w}; svg.style.cursor='grabbing'; return; }
  if(tool==='rect'){ guides=[]; const p0=magPoint({x:sn(w.x),y:sn(w.y)}); drag={type:'newRect',x0:p0.x,y0:p0.y,x1:p0.x,y1:p0.y}; return; }
  if(tool==='poly'){ if(!draft){ const p0=magPoint({x:sn(w.x),y:sn(w.y)}); draft={pts:[p0],alt:e.altKey}; }
    else { draft.alt=e.altKey; const p=nextPolyPoint(e.altKey); numBuf=''; const f=draft.pts[0];
      if(draft.pts.length>=3 && Math.hypot(p.x-f.x,p.y-f.y)<1e-6) return closeDraft();
      const l=draft.pts[draft.pts.length-1]; if(Math.hypot(p.x-l.x,p.y-l.y)>1e-6) draft.pts.push(p); }
    renderOverlay(); updateStatus(); return; }
  if(OPEN_DEF[tool]){ const ne=nearestEdge(w,0.5); if(ne){ snapshot(); const {name,...d}=OPEN_DEF[tool]; const o={id:nid(),type:tool,room:ne.r.id,edge:ne.i,t:ne.t,...d,...camposDoModeloAtivo(tool)}; clampT(o); snapCenter(o); S.openings.push(o); sel={kind:'opening',id:o.id}; render(); } return; }
  if(tool==='stair'){ snapshot(); const st=blondel({id:nid(),x:sn(w.x),y:sn(w.y),w:1.2,h:2.8,e:0.175,rot:0,dims:true}); if(ESCADA_FORMA.forma!=='reta'){ st.forma=ESCADA_FORMA.forma; if(ESCADA_FORMA.leque) st.leque=true; } const rEm=S.rooms.filter(r=>!ocultoItem(r)&&inside({x:st.x,y:st.y},r.pts)).pop(); if(rEm) st.room=rEm.id;   // como porta e janela: do cômodo onde foi posta
    if(typeof aoCriarEscada==='function') aoCriarEscada(st); S.stairs.push(st); sel={kind:'stair',id:st.id}; setTool('select'); return; }
  if(tool==='measure'){ // clique, mova e clique: o 1º clique fixa A, o 2º fixa B e grava a cota
    if(!measure){ const s=snapDim(w,e.altKey); measure={a:s.p,b:{...s.p},sa:s,sb:null}; renderOverlay(); updateStatus(); return; }
    medirAte(w,e); const a=measure.a,b=measure.b; if(Math.hypot(b.x-a.x,b.y-a.y)>0.05){ snapshot(); S.dims.push({id:nid(),a:{...a},b:{...b}}); }
    measure=null; render(); return; }
  // select
  if(h&&h.kind==='doorpos'){ const o=op(sel.id), [hh,sy]=h.v.split('|').map(Number); snapshot(); o.hinge=!!hh; o.flip=sy!==inwardSign(room(o.room),o.edge); render(); return; }
  if(h&&h.kind==='dimtxt'&&!e.ctrlKey){ const [rid,i,L]=h.v.split('|'), cx=e.clientX, cy=e.clientY; setTimeout(()=>editDim(rid,+i,+L,cx,cy),0); return; }
  if(h&&h.kind==='opdim'){ const o=op(sel.id), [side,v]=h.v.split('|').map(Number), cx=e.clientX, cy=e.clientY; setTimeout(()=>editValue(cx,cy,v,nv=>setOpenDist(o,side,Math.max(0,nv))),0); return; }
  // cômodo de um grupo travado (pavimento, UH): o clique pega o grupo e o arrasto move o grupo todo; duplo clique entra nele
  const ridHit=h&&(h.kind==='room'?h.id:h.kind==='wall'||h.kind==='dimtxt'?h.v.split('|')[0]:h.kind==='opening'?(op(h.id)||{}).room:null);
  if(ridHit&&!e.ctrlKey&&travado(ridHit)){ const alvo=alvoDoComodo(ridHit);
    if(duplo){ entrarNoGrupo(alvo); return; }
    if(e.shiftKey){ const ids=[...new Set([...selRoomIds(),...selRoomIdsDe(alvo)])]; sel={kind:'rooms',ids}; render(); return; }
    if(!(sel&&sel.kind===alvo.kind&&sel.id===alvo.id)) sel=alvo;
    snapshot(); const rs=selRoomIds().map(room).filter(Boolean);
    drag={type:'group',rs,hit:ridHit,w0:w,orig:rs.map(r=>r.pts.map(p=>({...p}))),esc:escadasDe(rs.map(r=>r.id)),moved:false,grupo:true}; render(); return; }
  if(!h&&duplo&&dentro){ dentro=null; sel=null; render(); return; }     // duplo clique fora: sai da edição
  if(h&&h.kind==='wall'&&!e.ctrlKey&&!e.shiftKey){ const [rid,i]=h.v.split('|');
    if(duplo){ sel={kind:'room',id:rid}; verticeNoPonto(room(rid),w); return; }        // duplo clique na parede: vértice novo no ponto
    sel={kind:'room',id:rid}; snapshot(); drag=edgeDrag(room(rid),+i,w); render(); return; }
  if(e.ctrlKey||!h){ drag={type:'box',x0:w.x,y0:w.y,x1:w.x,y1:w.y,add:e.shiftKey}; return; }   // janela de seleção
  if(h.kind==='stair'){ const st=stairO(h.id); sel={kind:'stair',id:st.id}; snapshot(); drag={type:'stair',st,w0:w,x0:st.x,y0:st.y,moved:false}; render(); return; }
  if(h.kind==='dim'){ sel={kind:'dim',id:h.id}; snapshot(); drag={type:'dimoff',d:cota(h.id),off0:cota(h.id).off||0}; render(); return; }
  if(h&&(h.kind==='vertex'||h.kind==='edge')&&sel&&sel.kind==='room'){ const r=room(sel.id);
    if(duplo){ // duplo clique
      if(h.kind==='vertex'&&r.pts.length>3){ snapshot(); r.pts.splice(h.i,1); S.openings=S.openings.filter(o=>!(o.room===r.id&&(o.edge===h.i||o.edge===(h.i-1+r.pts.length+1)%(r.pts.length+1)))); S.openings.filter(o=>o.room===r.id&&o.edge>h.i).forEach(o=>o.edge--); render(); }
      else if(h.kind==='edge'){ snapshot(); inserirVertice(r,h.i,0.5); render(); }
      return; }
    snapshot();
    if(h.kind==='vertex') drag={type:'vertex',r,i:h.i,moved:false,p0:{...r.pts[h.i]}};
    else drag=edgeDrag(r,h.i,w);
    return; }
  if(h&&h.kind==='opening'){ sel={kind:'opening',id:h.id}; snapshot(); drag={type:'opening',o:op(h.id),moved:false}; render(); return; }
  // Shift+clique: adiciona/remove o cômodo da seleção múltipla
  if(h&&h.kind==='room'&&e.shiftKey){ const ids=[...selRoomIds()], i=ids.indexOf(h.id); i>=0?ids.splice(i,1):ids.push(h.id);
    sel=ids.length>1?{kind:'rooms',ids}:ids.length?{kind:'room',id:ids[0]}:null; render(); return; }
  // arrastar um cômodo de um grupo selecionado move o grupo todo (clique sem mover seleciona só o cômodo)
  if(h&&h.kind==='room'&&sel&&['rooms','unit','pav'].includes(sel.kind)&&selRoomIds().includes(h.id)){ snapshot(); const rs=selRoomIds().map(room).filter(Boolean);
    drag={type:'group',rs,hit:h.id,w0:w,orig:rs.map(r=>r.pts.map(p=>({...p}))),esc:escadasDe(rs.map(r=>r.id)),moved:false}; return; }
  if(h&&h.kind==='room'){ sel={kind:'room',id:h.id}; snapshot(); const r=room(h.id); drag={type:'room',r,w0:w,orig:r.pts.map(p=>({...p})),esc:escadasDe([r.id]),moved:false}; render(); return; }
});
// 2º ponto da cota: ímã na face interna, no eixo ou na face externa da parede (Alt = livre, Shift = ortogonal)
function medirAte(w,e){ const sb=snapDim(w,e.altKey,measure.sa); let b={...sb.p}; if(e.shiftKey){ if(Math.abs(b.x-measure.a.x)>Math.abs(b.y-measure.a.y)) b.y=measure.a.y; else b.x=measure.a.x; } measure.b=b; measure.sb=sb; }
// escadas dos cômodos (st.room): andam junto quando o cômodo é arrastado
const escadasDe=ids=>S.stairs.filter(st=>ids.includes(st.room)).map(st=>({st,x:st.x,y:st.y}));
const moverEscadas=(lista,dx,dy)=>(lista||[]).forEach(q=>{ q.st.x=r3(q.x+dx); q.st.y=r3(q.y+dy); });
// Shift no arrasto: só na horizontal ou na vertical (o eixo do maior deslocamento)
const orto=(e,dx,dy)=>!e.shiftKey?[dx,dy]:Math.abs(dx)>=Math.abs(dy)?[dx,0]:[0,dy];
// vértice repetido na posição j (cópia do ponto j; j = n repete o 1º no fim): cria um lado de comprimento zero em j
function repetirVertice(r,j){ r.pts.splice(j,0,{...r.pts[j%r.pts.length]}); S.openings.filter(o=>o.room===r.id&&o.edge>=j).forEach(o=>o.edge++); }
// tira os vértices repetidos (lados de comprimento zero) que sobraram de um arrasto de parede
function limparRepetidos(r){ for(let k=r.pts.length-1;k>=0&&r.pts.length>3;k--){ const n=r.pts.length, a=r.pts[k], b=r.pts[(k+1)%n];
  if(Math.hypot(a.x-b.x,a.y-b.y)>1e-6) continue; const j=(k+1)%n; r.pts.splice(j,1);       // o lado j (depois do ponto tirado) vira o lado k
  S.openings.filter(o=>o.room===r.id).forEach(o=>{ o.edge = j===0 ? (o.edge===0 ? n-2 : o.edge-1) : (o.edge>=j ? o.edge-1 : o.edge); }); } }
// arrasto de parede: leva junto as paredes de outros cômodos que estão na mesma linha e se sobrepõem (parede compartilhada).
// Parede vizinha na mesma linha (ex.: depois de um vértice novo no meio da parede): a parede arrastada sai em degrau,
// com um vértice a mais na ponta, e a vizinha fica onde está (sem entortar)
function edgeDrag(r,i,w){ { const e0=edge(r,i), par=k=>{ const f=edge(r,(k+r.pts.length)%r.pts.length); return Math.abs(f.ux*e0.uy-f.uy*e0.ux)<1e-6&&f.ux*e0.ux+f.uy*e0.uy>0; };
    if(par(i+1)) repetirVertice(r,i+1);
    if(par(i-1)){ repetirVertice(r,i); i++; } }
  const e2=edge(r,i), nx=-e2.uy, ny=e2.ux, others=[];
  S.rooms.forEach(o=>{ if(o===r) return; o.pts.forEach((_,k)=>{ const f=edge(o,k);
    if(Math.abs(f.ux*e2.uy-f.uy*e2.ux)>1e-6||Math.abs((f.a.x-e2.a.x)*nx+(f.a.y-e2.a.y)*ny)>1e-4) return;
    const t0=(f.a.x-e2.a.x)*e2.ux+(f.a.y-e2.a.y)*e2.uy, t1=(f.b.x-e2.a.x)*e2.ux+(f.b.y-e2.a.y)*e2.uy;
    if(Math.max(t0,t1)<1e-4||Math.min(t0,t1)>e2.L-1e-4) return;
    others.push({r:o,i:k,a0:{...f.a},b0:{...f.b}}); }); });
  return {type:'edge',r,i,a0:{...e2.a},b0:{...e2.b},nx,ny,w0:w,others,moved:false}; }
function segX(a,b,c,d){ const cr=(p,q,r)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
  return cr(a,b,c)*cr(a,b,d)<0 && cr(c,d,a)*cr(c,d,b)<0; }
// cômodos pegos pela janela: inteiros dentro (→) ou que tocam (←)
function boxPick(d){ const x0=Math.min(d.x0,d.x1),x1=Math.max(d.x0,d.x1),y0=Math.min(d.y0,d.y1),y1=Math.max(d.y0,d.y1), cross=d.x1<d.x0;
  const inB=p=>p.x>=x0-1e-9&&p.x<=x1+1e-9&&p.y>=y0-1e-9&&p.y<=y1+1e-9, B=[{x:x0,y:y0},{x:x1,y:y0},{x:x1,y:y1},{x:x0,y:y1}];
  return S.rooms.filter(r=>{ if(ocultoItem(r)) return false; if(!cross) return r.pts.every(inB);
    if(r.pts.some(inB)||B.some(c=>inside(c,r.pts))) return true;
    return r.pts.some((p,i)=>{ const q=r.pts[(i+1)%r.pts.length]; return B.some((c,k)=>segX(p,q,c,B[(k+1)%4])); }); }).map(r=>r.id); }
// o mouse pode disparar centenas de eventos/s: processa só o último de cada quadro de tela
let _pmEv=null;
svg.addEventListener('pointermove',e=>{ if(!_pmEv) requestAnimationFrame(flushMove); _pmEv=e; });
function flushMove(){ const e=_pmEv; _pmEv=null; if(e) onPointerMove(e); }
function onPointerMove(e){
  const w=toWorld(e); mouseW=w;
  if(drag){ if(drag.type!=='pan') guides=[];
    if(drag.type==='pan'){ view.x=drag.vx+e.clientX-drag.sx; view.y=drag.vy+e.clientY-drag.sy; applyView(); }
    else if(drag.type==='newRect'){ const p=magPoint({x:sn(w.x),y:sn(w.y)}); drag.x1=p.x; drag.y1=p.y; }
    else if(drag.type==='box'){ drag.x1=w.x; drag.y1=w.y; }
    else if(drag.type==='stair'){ const st=drag.st, md=magDelta(stairCorners({...st,x:drag.x0,y:drag.y0}),sn(w.x-drag.w0.x),sn(w.y-drag.w0.y),null,'xy',faceCands());
      st.x=r3(drag.x0+md.dx); st.y=r3(drag.y0+md.dy); if(md.dx||md.dy) drag.moved=true; renderStairs(); }
    else if(drag.type==='measure'){ medirAte(w,e); }
    else if(drag.type==='group'){ const [gx,gy]=orto(e,sn(w.x-drag.w0.x),sn(w.y-drag.w0.y)), md=magDelta(drag.orig.flat(),gx,gy,drag.rs.map(r=>r.id),e.shiftKey?(gx?'x':'y'):undefined);
      drag.rs.forEach((r,k)=>r.pts=drag.orig[k].map(p=>({x:r3(p.x+md.dx),y:r3(p.y+md.dy)}))); moverEscadas(drag.esc,md.dx,md.dy); if(md.dx||md.dy) drag.moved=true; renderAll(); renderStairs(); }
    else if(drag.type==='room'){ const [gx,gy]=orto(e,sn(w.x-drag.w0.x),sn(w.y-drag.w0.y)), md=magDelta(drag.orig,gx,gy,drag.r.id,e.shiftKey?(gx?'x':'y'):undefined), dx=md.dx, dy=md.dy; drag.r.pts=drag.orig.map(p=>({x:r3(p.x+dx),y:r3(p.y+dy)})); moverEscadas(drag.esc,dx,dy); if(dx||dy) drag.moved=true; renderAll(); renderStairs(); }
    else if(drag.type==='vertex'){ const p=drag.r.pts[drag.i]; let q;
      if(e.shiftKey){ const [dx,dy]=orto(e,sn(w.x-drag.p0.x),sn(w.y-drag.p0.y)); q=magPoint({x:drag.p0.x+dx,y:drag.p0.y+dy},drag.r.id,dx?'x':'y'); }   // Shift: só na horizontal ou na vertical
      else q=magPoint({x:sn(w.x),y:sn(w.y)},drag.r.id);
      if(p.x!==r3(q.x)||p.y!==r3(q.y)) drag.moved=true; p.x=r3(q.x); p.y=r3(q.y); S.openings.filter(o=>o.room===drag.r.id).forEach(clampT); renderAll(); }
    else if(drag.type==='edge'){ const d=(w.x-drag.w0.x)*drag.nx+(w.y-drag.w0.y)*drag.ny; const r=drag.r, n=r.pts.length;
      let ox=drag.nx*d, oy=drag.ny*d; ox=sn(drag.a0.x+ox)-drag.a0.x; oy=sn(drag.a0.y+oy)-drag.a0.y;
      if(Math.abs(drag.nx)<1e-6) ox=0; if(Math.abs(drag.ny)<1e-6) oy=0;
      const ax=(Math.abs(drag.nx)>1e-6?'x':'')+(Math.abs(drag.ny)>1e-6?'y':''); const mg=magDelta([drag.a0,drag.b0],ox,oy,[r.id,...drag.others.map(o=>o.r.id)],ax); ox=mg.dx; oy=mg.dy;
      [{r,i:drag.i,a0:drag.a0,b0:drag.b0},...drag.others].forEach(q=>{ const m=q.r.pts.length;
        q.r.pts[q.i]={x:r3(q.a0.x+ox),y:r3(q.a0.y+oy)}; q.r.pts[(q.i+1)%m]={x:r3(q.b0.x+ox),y:r3(q.b0.y+oy)};
        S.openings.filter(o=>o.room===q.r.id).forEach(clampT); });
      if(ox||oy) drag.moved=true; renderAll(); }
    else if(drag.type==='dimoff'){ const d=drag.d, {nx,ny}=dimPts(d); d.off=r3(sn((w.x-d.a.x)*nx+(w.y-d.a.y)*ny)); drag.moved=d.off!==drag.off0; renderDims(); }
    else if(drag.type==='opening'){ const ne=nearestEdge(w,1.0); if(ne){ const o=drag.o; o.room=ne.r.id; o.edge=ne.i; const e2=edge(ne.r,ne.i);
      const along=SNAP? sn(ne.t*e2.L)/e2.L : ne.t; const k0=o.room+o.edge+'|'+o.t; o.t=along; clampT(o); snapCenter(o); if(k0!==o.room+o.edge+'|'+o.t) drag.moved=true; renderOpenings(); } }
  }
  if(!drag&&measure) medirAte(w,e);                   // cota em andamento: o 2º ponto segue o mouse
  if(drag||draft||measure||OPEN_DEF[tool]) renderOverlay();   // sem nada seguindo o mouse, o overlay não muda
  updateStatus();
}
svg.addEventListener('pointerup',e=>{
  flushMove();   // aplica a última posição antes de soltar
  if(!drag) return; guides=[];
  if(drag.type==='edge') limparRepetidos(drag.r);     // degrau que não saiu (parede solta no lugar): sem vértice repetido
  if(drag.type==='newRect'){ const x0=Math.min(drag.x0,drag.x1),y0=Math.min(drag.y0,drag.y1),x1=Math.max(drag.x0,drag.x1),y1=Math.max(drag.y0,drag.y1);
    if(x1-x0>=0.3&&y1-y0>=0.3){ snapshot(); const r={id:nid(),name:'Cômodo '+(S.rooms.length+1),pts:[{x:x0,y:y0},{x:x1,y:y0},{x:x1,y:y1},{x:x0,y:y1}].map(p=>({x:r3(p.x),y:r3(p.y)})),floor:'liso',h:2.8}; if(typeof aoCriarComodo==='function') aoCriarComodo(r); S.rooms.push(r); sel={kind:'room',id:r.id}; } }
  if(drag.moved===false&&drag.type!=='group') undoStack.pop();   // clicou sem mexer: não deixa passo vazio no desfazer
  if(drag.type==='box'){ const small=Math.abs(drag.x1-drag.x0)*PX*view.z<4&&Math.abs(drag.y1-drag.y0)*PX*view.z<4;
    if(small){ if(!drag.add) sel=null; }
    else { const ids=[...new Set([...(drag.add?selRoomIds():[]),...boxPick(drag)])]; sel=ids.length>1?{kind:'rooms',ids}:ids.length?{kind:'room',id:ids[0]}:(drag.add?sel:null); } }
  if(drag.type==='group'&&!drag.moved){ undoStack.pop(); if(!drag.grupo) sel={kind:'room',id:drag.hit}; }
  if(drag.type==='pan'){ svg.style.cursor=tool==='pan'?'grab':(tool==='select'?'default':'crosshair');
    // botão direito sem arrastar = menu de contexto
    if(drag.btn===2&&Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<5){ const d=drag; drag=null; openCtx(e.clientX,e.clientY,d.h,d.w); return; } }
  drag=null; render();
});
function renderAll(){ comIndices(()=>{ renderRooms(); renderOpenings(); renderText(); }); }   // arrasto: com o índice dos grupos (state.js)
// botão direito: só o menu do PlantaLab (o do navegador aparecia por cima, ao soltar o botão sobre o menu); campos de texto mantêm o do navegador
document.addEventListener('contextmenu',e=>{ if(!e.target.closest('input,textarea,select')) e.preventDefault(); });
svg.addEventListener('dblclick',e=>{ if(tool==='poly'&&draft){ draft.pts.pop(); closeDraft(); } });
// botão do meio (roda): só move o desenho; sem isso o navegador liga a rolagem automática, que dentro do UP rola a página inteira
document.addEventListener('mousedown',e=>{ if(e.button===1) e.preventDefault(); });
svg.addEventListener('wheel',e=>{ e.preventDefault(); const b=svg.getBoundingClientRect(); zoomAt(e.clientX-b.left,e.clientY-b.top,e.deltaY<0?1.12:1/1.12); },{passive:false});
function zoomAt(mx,my,f){ const nz=Math.min(6,Math.max(.15,view.z*f)); view.x=mx-(mx-view.x)*nz/view.z; view.y=my-(my-view.y)*nz/view.z; view.z=nz; applyView(); renderOverlay(); updateStatus(); }
function fit(){ const pts=S.rooms.flatMap(r=>r.pts); if(!pts.length){view={x:80,y:60,z:1};applyView();render();return;}
  const bb=bbox(pts), b=svg.getBoundingClientRect(); const z=Math.min(6,Math.max(.15,Math.min((b.width-120)/((bb.x1-bb.x0)*PX||1),(b.height-140)/((bb.y1-bb.y0)*PX||1))));
  view.z=z; view.x=(b.width-(bb.x1-bb.x0)*PX*z)/2-bb.x0*PX*z; view.y=(b.height-(bb.y1-bb.y0)*PX*z)/2-bb.y0*PX*z; applyView(); render(); }
$('zIn').onclick=()=>{const b=svg.getBoundingClientRect();zoomAt(b.width/2,b.height/2,1.2);};
$('zOut').onclick=()=>{const b=svg.getBoundingClientRect();zoomAt(b.width/2,b.height/2,1/1.2);};
$('zFit').onclick=fit;

window.addEventListener('keydown',e=>{
  const tag=e.target.tagName, typing=tag==='INPUT'||tag==='SELECT'||tag==='TEXTAREA', ctrl=e.ctrlKey||e.metaKey;
  // atalhos globais (valem até digitando): salvar, abrir, ajuda
  if(ctrl&&e.key.toLowerCase()==='s'){ e.preventDefault(); saveFile(); return; }
  if(ctrl&&e.key.toLowerCase()==='o'){ e.preventDefault(); openFile(); return; }
  if(e.key==='F1'){ e.preventDefault(); $('help').hidden?openHelp():closeHelp(); return; }
  if(!$('mapPick').hidden){ if(e.key==='Escape'){ if(!$('mpRes').hidden) $('mpRes').hidden=true; else closeMapPick(); } return; }
  if(!$('help').hidden){ if(e.key==='Escape') closeHelp(); return; }
  if(!$('fileMenu').hidden&&e.key==='Escape'){ $('fileMenu').hidden=true; return; }
  if(!$('ctxMenu').hidden&&e.key==='Escape'){ closeCtx(); return; }
  // organizador aberto: Esc fecha (mesmo num campo); Ctrl+Z/Y continuam valendo fora dos campos
  if(!$('ed').hidden){ if(e.key==='Escape'){ closeEditor(); return; }
    if(!typing&&(e.ctrlKey||e.metaKey)&&/^[zy]$/i.test(e.key)){ e.preventDefault(); (e.key.toLowerCase()==='y'||e.shiftKey)?redo():undo(); } return; }
  if(typing&&e.key==='Escape'&&!draft){ e.target.blur(); subirNivel(); return; }    // Esc num campo do painel: sai do campo e sobe um nível
  if(typing) return;
  if(!$('v3d').hidden){ if(e.key==='Escape') close3D(); else if(e.key.toLowerCase()==='s'&&!e.ctrlKey) openSun(); return; }
  if(!e.ctrlKey&&!e.metaKey&&e.key==='3'){ open3D(); return; }
  if(!e.ctrlKey&&!e.metaKey&&e.key.toLowerCase()==='n'){ toggleNav(); return; }
  if(!e.ctrlKey&&!e.metaKey&&e.key.toLowerCase()==='o'){ openEditor(); return; }
  if(!e.ctrlKey&&!e.metaKey&&e.key.toLowerCase()==='t'){ toggleTypoView(); return; }
  if(e.code==='Space'){ e.preventDefault(); if(!e.repeat){ spaceDown=true; spaceUsed=false; } return; }
  const k=e.key.toLowerCase();
  if((e.ctrlKey||e.metaKey)&&k==='z'){e.preventDefault(); e.shiftKey?redo():undo(); return;}
  if((e.ctrlKey||e.metaKey)&&k==='y'){e.preventDefault();redo();return;}
  if((e.ctrlKey||e.metaKey)&&k==='d'){e.preventDefault(); duplicate(); return;}
  if(draft){
    if(/^[0-9]$/.test(e.key)||e.key===','||e.key==='.'){ numBuf+=e.key; renderOverlay(); updateStatus(); return; }
    if(e.key==='Backspace'){ e.preventDefault(); if(numBuf) numBuf=numBuf.slice(0,-1); else if(draft.pts.length>1) draft.pts.pop(); else draft=null; renderOverlay(); updateStatus(); return; }
    if(e.key==='Enter'&&numBuf){ const p=nextPolyPoint(); draft.pts.push(p); numBuf=''; renderOverlay(); updateStatus(); return; }
  }
  // Esc / Enter saem do comando ativo (Enter fecha o contorno em desenho; Esc descarta)
  if(e.key==='Escape'||e.key==='Enter'){ e.preventDefault(); if(endCommand(e.key==='Enter')) return;
    if(e.key==='Escape'){ measure=null; drag=null; subirNivel(); } return; }
  if(e.key==='Delete'||e.key==='Backspace'){deleteSel();return;}
  const step=e.shiftKey?0.5:(SNAP||0.05);
  if(e.key==='ArrowLeft'){e.preventDefault();moveSel(-step,0);return;} if(e.key==='ArrowRight'){e.preventDefault();moveSel(step,0);return;}
  if(e.key==='ArrowUp'){e.preventDefault();moveSel(0,-step);return;} if(e.key==='ArrowDown'){e.preventDefault();moveSel(0,step);return;}
  if(k==='g'){ MAG=!MAG; buildTools(); return; }
  if(k==='x'&&!e.ctrlKey&&!e.metaKey){ mirrorSel(e.shiftKey?'v':'h'); return; }
  const t=TOOLS.find(t=>t.key&&t.key.toLowerCase()===k); if(t) toggleTool(t.id);
});
window.addEventListener('keyup',e=>{ if(e.code!=='Space') return; spaceDown=false;
  if(e.target.tagName==='BUTTON') e.preventDefault(); // não "clicar" o botão focado
  const tag=e.target.tagName; if(tag==='INPUT'||tag==='SELECT'||tag==='TEXTAREA') return;
  if(!spaceUsed) endCommand(true); });
// sai do comando ativo e volta para Selecionar; keep=true fecha o contorno em desenho em vez de descartá-lo
function endCommand(keep){ if(drag||tool==='select') return false;
  if(draft&&keep) closeDraft(); setTool('select'); return true; }

function updateStatus(){
  const out=' · <kbd>Esc</kbd>/<kbd>Enter</kbd>/<kbd>Espaço</kbd> sai';
  const m={select:(PASSO===1?'Clique num cômodo para editar · arraste uma parede para mudar a medida · ':dentro?`<b>Editando ${esc(nomeGrupo(dentro))}</b> · <kbd>Esc</kbd> ou duplo clique fora sai · `:'Clique seleciona (pavimento › UH › cômodo) · <b>duplo clique</b> edita o que está dentro · ')
      +'<kbd>Shift</kbd>+clique ou janela = vários · <b>botão direito</b> = ações · <kbd>F1</kbd> ajuda',pan:'Arraste para mover a tela.'+out,
    stair:'Clique para posicionar a escada.'+out,
    rect:'Arraste para desenhar um cômodo retangular.'+out,
    poly:draft?`Clique para o próximo ponto · digite o comprimento + Enter · Enter/duplo clique fecha · Backspace volta · Esc descarta${numBuf?` · <b>${numBuf} m</b>`:''}`:'Clique para iniciar o contorno do cômodo.'+out,
    measure:(measure&&measure.sa?`A: <b>${measure.sa.what||'livre'}</b> · B: <b>${(measure.sb&&measure.sb.what)||'livre'}</b>`:'Clique no 1º ponto, mova e clique no 2º: amarra na face interna, no eixo ou na face externa da parede')+' · Shift ortogonal · Alt livre'+out}[tool]
    ?? (OPEN_DEF[tool]?`Clique perto de uma parede para inserir: <b>${OPEN_DEF[tool].name.toLowerCase()}</b>.`+out:'');
  $('status').innerHTML=`${m} &nbsp;|&nbsp; ${fmt(mouseW.x)} ; ${fmt(mouseW.y)} m &nbsp;|&nbsp; ${Math.round(view.z*100)}%`;
}
