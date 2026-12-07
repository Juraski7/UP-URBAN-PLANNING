'use strict';
// ================= render =================
function render(){ S.units||=[]; S.floors||=[]; S.stairs||=[]; S.dims||=[]; S.blocks||=[]; ajustarDentro();
  comIndices(()=>{ renderDentro(); renderRooms(); renderStairs(); renderOpenings(); renderText(); renderDims(); renderOverlay(); renderSide(); renderNav(); renderTypoLegend(); renderEditor(); renderEmpty(); renderCompass(); updateStatus(); });   // índice cômodo→UH→pavimento (state.js)
  scheduleSave(); }

const _fillCache=new Map(), _wallCache=new Map();
function renderRooms(){
  const order=[...S.rooms].sort((a,b)=>area(b.pts)-area(a.pts)); // maiores atrás
  const T=roomTint(), op_=UHVIEW||sel&&['unit','pav','block'].includes(sel.kind)?.2:(VERIF||SIMPLES)?.16:.10, sl=tool==='select';
  // piso (+ destaque da seleção/tipologia)
  keyedLayer($('lRooms'),_fillCache,order,r=>ptsKey(r)+'|'+r.floor+'|'+(T[r.id]||'')+op_+sl+foraDaEdicao(r.id),(r,g)=>{ const d=polyD(r.pts);
    if(foraDaEdicao(r.id)) g.style.opacity=.3;                    // editando um grupo: o resto fica apagado
    el('path',{d,fill:(FLOORS[r.floor]||FLOORS.liso).fill,'data-kind':'room','data-id':r.id,style:sl?'cursor:move':''},g);
    if(T[r.id]) el('path',{d,fill:T[r.id],'fill-opacity':op_,style:'pointer-events:none'},g); });
  // paredes: traço grosso centrado no contorno + faixa invisível para arrastar a parede (e a do vizinho que a compartilha)
  keyedLayer($('lWalls'),_wallCache,S.rooms,r=>ptsKey(r)+'|'+paredeDe(r)+sl+foraDaEdicao(r.id),(r,g)=>{
    if(foraDaEdicao(r.id)) g.style.opacity=.3;
    el('path',{d:polyD(r.pts),fill:'none',stroke:'var(--wall)','stroke-width':paredeDe(r)*PX,'stroke-linejoin':'miter',style:'pointer-events:none'},g);
    if(sl) r.pts.forEach((p,i)=>{ const q=r.pts[(i+1)%r.pts.length], vt=Math.abs(p.x-q.x)<1e-6, hz=Math.abs(p.y-q.y)<1e-6;
      el('line',{x1:p.x*PX,y1:p.y*PX,x2:q.x*PX,y2:q.y*PX,stroke:'transparent','stroke-width':paredeDe(r)*PX,'data-wall':`${r.id}|${i}`,style:`pointer-events:stroke;cursor:${vt?'ew-resize':hz?'ns-resize':'move'}`},g); }); });
}
// linha de cota: traço, barras a 45° nas pontas e linhas de chamada opcionais (a0→A, b0→B)
function dimLine(g,A,B,C,sw=1,a0,b0){ const L=Math.hypot(B.x-A.x,B.y-A.y); if(L<1e-6) return;
  const ux=(B.x-A.x)/L, uy=(B.y-A.y)/L, tx=(ux-uy)/Math.SQRT2*5, ty=(ux+uy)/Math.SQRT2*5;
  if(a0&&b0) [[a0,A],[b0,B]].forEach(([p,q])=>{ const d=Math.hypot(q.x-p.x,q.y-p.y); if(d<0.01) return; const k=(d+0.06)/d;
    el('line',{x1:p.x*PX,y1:p.y*PX,x2:(p.x+(q.x-p.x)*k)*PX,y2:(p.y+(q.y-p.y)*k)*PX,stroke:C,'stroke-width':0.6,opacity:.7,style:'pointer-events:none'},g); });
  el('line',{x1:A.x*PX,y1:A.y*PX,x2:B.x*PX,y2:B.y*PX,stroke:C,'stroke-width':sw,style:'pointer-events:none'},g);
  [A,B].forEach(p=>el('line',{x1:p.x*PX-tx,y1:p.y*PX-ty,x2:p.x*PX+tx,y2:p.y*PX+ty,stroke:C,'stroke-width':sw*1.5,style:'pointer-events:none'},g)); }
// texto de cota alinhado à linha, sempre legível
function dimText(g,A,B,txt,C,attrs={}){ const mx=(A.x+B.x)/2*PX, my=(A.y+B.y)/2*PX; let ang=Math.atan2(B.y-A.y,B.x-A.x)*180/Math.PI; if(ang>90||ang<=-90) ang+=180;
  const t=el('text',{x:mx,y:my-3,'text-anchor':'middle','font-size':10,fill:C,transform:`rotate(${ang} ${mx} ${my})`,...attrs},g); t.textContent=txt; return t; }
// cor de destaque de cada cômodo: modo 🎨 pinta toda UH pela tipologia; senão UH/pavimento usam a cor da UH
const uColor=u=>UHVIEW?typoColor(u.typo):unitColor(u);
function roomTint(){ const m={};
  if(!UHVIEW) S.rooms.forEach(r=>{ const c=corVerificacao(r.id); if(c) m[r.id]=c; });
  if(UHVIEW) S.units.forEach(u=>u.rooms.forEach(id=>m[id]=typoColor(u.typo)));
  if(!sel) return m;
  if(sel.kind==='unit'){ const u=unit(sel.id); if(u) u.rooms.forEach(id=>m[id]=uColor(u)); }
  else if(sel.kind==='pav'||sel.kind==='block'){ const ps=sel.kind==='pav'?[pav(sel.id)]:(blk(sel.id)?.floors||[]).map(pav);
    ps.filter(Boolean).forEach(p=>{ p.units.forEach(uid=>{ const u=unit(uid); if(u) u.rooms.forEach(id=>m[id]=uColor(u)); }); (p.common||[]).forEach(id=>m[id]='#8a94a0'); }); }
  else selRoomIds().forEach(id=>m[id]='#2b7de9');
  return m; }
function toggleTypoView(){ UHVIEW=!UHVIEW; render(); }
// legenda do modo 🎨 (clicar abre o organizador filtrado)
function renderTypoLegend(){ const L=$('typoLeg'); L.hidden=!UHVIEW||!S.units.length; if(L.hidden) return;
  L.innerHTML=typoChips(S.units)+'<span class="chip" id="tlOff" style="--c:#9aa3ad">✕</span>';
  L.querySelectorAll('[data-typo]').forEach(d=>d.onclick=()=>openEditor('uh',d.dataset.typo)); $('tlOff').onclick=toggleTypoView; }
function openingGeom(o){ const r=room(o.room); if(!r||o.edge>=r.pts.length) return null; const e=edge(r,o.edge);
  const c={x:e.a.x+e.ux*e.L*o.t, y:e.a.y+e.uy*e.L*o.t}; const ang=Math.atan2(e.uy,e.ux)*180/Math.PI; const s=inwardSign(r,o.edge)*(o.flip?-1:1); return {c,ang,s,e}; }
function drawOpening(o,g,ghost){
  const G=openingGeom(o); if(!G) return; const pw=paredeDe(room(o.room)), W=o.w*PX, T=pw*PX+2, f=pw*PX/2, s=G.s, lt=Math.max(2,0.035*PX), t=o.type;
  const grp=el('g',{transform:`translate(${G.c.x*PX},${G.c.y*PX}) rotate(${G.ang})`,'data-kind':ghost?'':'opening','data-id':o.id,style:ghost?'opacity:.55;pointer-events:none':'pointer-events:none'},g);   // folha e arco não pegam o clique
  const arc={fill:'none',stroke:'#8a94a0','stroke-width':1}, leaf={fill:'#fff',stroke:'#2a2f36','stroke-width':1};
  el('rect',{x:-W/2,y:-T/2,width:W,height:T,fill:'#fff'},grp);
  if(t==='door'){
    // folha fina articulada na face da parede + arco de abertura contínuo
    const hx=o.hinge?W/2:-W/2, ex=-hx;
    el('rect',{x:o.hinge?W/2-lt:-W/2,y:s>0?f:-f-W,width:lt,height:W,...leaf},grp);
    el('path',{d:`M${hx},${s*(f+W)} A${W},${W} 0 0 ${-s*(ex-hx)>0?1:0} ${ex},${s*f}`,...arc},grp);
  } else if(t==='pivot'){
    // pivô no eixo da parede, a dp do batente: folha atravessa a parede, arco maior de um lado e menor do outro
    const dp=Math.min((o.dp??OPEN_DEF.pivot.dp)*PX,W/2), xp=o.hinge?W/2-dp:-W/2+dp, xf=o.hinge?-W/2:W/2, xn=-xf, R=W-dp;
    el('rect',{x:xp-lt/2,y:Math.min(-s*dp,s*R),width:lt,height:W,...leaf},grp);
    el('path',{d:`M${xp},${s*R} A${R},${R} 0 0 ${-s*(xf-xp)>0?1:0} ${xf},0`,...arc},grp);
    el('path',{d:`M${xp},${-s*dp} A${dp},${dp} 0 0 ${s*(xn-xp)>0?1:0} ${xn},0`,...arc},grp);
    el('circle',{cx:xp,cy:0,r:2.5,fill:'#2a2f36'},grp);
  } else if(t==='slide'){
    // folhas alternadas em dois trilhos + setas de correr
    const n=Math.max(1,o.leaves||2), ov=0.04*PX, th=Math.max(2.5,0.03*PX), lw=n===1?W:W/n+ov;
    el('line',{x1:-W/2,y1:0,x2:W/2,y2:0,stroke:'#c5ccd3','stroke-width':0.8},grp);
    for(let i=0;i<n;i++){ const x0=n===1?-W/2:Math.max(-W/2,Math.min(W/2-lw,-W/2+i*W/n-ov/2));
      el('rect',{x:x0,y:i%2?0:-th,width:lw,height:th,...leaf},grp); }
    const ay=s*(f+7), arr=(x1,x2)=>{ const d=Math.sign(x2-x1)*4; el('path',{d:`M${x1},${ay}H${x2}M${x2-d},${ay-3}L${x2},${ay}L${x2-d},${ay+3}`,...arc},grp); };
    if(n===1){ const dir=o.hinge?-1:1; arr(-dir*W*0.25,dir*W*0.25); }
    else if(n===2){ arr(-W*0.1,-W*0.4); arr(W*0.1,W*0.4); }
  } else if(t==='opening'){
    [-f,f].forEach(y=>el('line',{x1:-W/2,y1:y,x2:W/2,y2:y,stroke:'#8a94a0','stroke-width':1,'stroke-dasharray':'5 3'},grp));
  } else {
    el('rect',{x:-W/2,y:-T/2,width:W,height:T,fill:'#fff',stroke:'var(--wall)','stroke-width':1.5},grp);
    el('line',{x1:-W/2,y1:-2.5,x2:W/2,y2:-2.5,stroke:'#4a90c2','stroke-width':1.2},grp);
    el('line',{x1:-W/2,y1:2.5,x2:W/2,y2:2.5,stroke:'#4a90c2','stroke-width':1.2},grp);
  }
  if(!ghost) el('rect',{x:-W/2,y:-T/2-8,width:W,height:T+16,fill:'transparent',style:'pointer-events:all;cursor:move'},grp); // área de clique: só a faixa da parede
  if(!ghost && isSel('opening',o.id)) el('rect',{x:-W/2-3,y:-T/2-3,width:W+6,height:T+6,fill:'none',stroke:'var(--sel)','stroke-width':2,'stroke-dasharray':'4 3'},grp);
}
// Camadas com cache por item: o nó SVG de cada cômodo/porta é reaproveitado enquanto a "assinatura"
// (tudo que muda o desenho dele) for a mesma → num arrasto só o que mexeu é redesenhado.
const ptsKey=r=>r.pts.map(p=>p.x+','+p.y).join(';');
function keyedLayer(g,cache,items,sigOf,build){ const nodes=[], live=new Set();
  items.forEach(it=>{ const sig=sigOf(it); let c=cache.get(it.id); live.add(it.id);
    if(!c||c.sig!==sig){ const n=document.createElementNS(NS,'g'); build(it,n); c={sig,n}; cache.set(it.id,c); }
    c.n.style.display=ocultoItem(it)?'none':''; nodes.push(c.n); });
  for(const k of cache.keys()) if(!live.has(k)) cache.delete(k);
  g.replaceChildren(...nodes); }
const _openCache=new Map(), _textCache=new Map();
function renderOpenings(){ keyedLayer($('lOpen'),_openCache,S.openings,
  o=>{ const r=room(o.room); return JSON.stringify(o)+(r?ptsKey(r):'')+paredeDe(r)+isSel('opening',o.id); },
  (o,n)=>drawOpening(o,n,false)); }
function renderText(){ const common=DIMS.join()+'|'+WALL+'|'+(tool==='select');
  keyedLayer($('lText'),_textCache,S.rooms,r=>ptsKey(r)+'|'+r.name+'|'+paredeDe(r)+'|'+common,roomText); }
function roomText(r,g){
    const c=centroid(r.pts), x=c.x*PX, y=c.y*PX;
    el('text',{x,y:y-2,'text-anchor':'middle','font-size':14,'font-weight':600,fill:'#2a2f36'},g).textContent=r.name;
    el('text',{x,y:y+14,'text-anchor':'middle','font-size':11,fill:'#6b7785'},g).textContent=fmt(aUtil(r))+' m²';
    DIMS.forEach(k=>{ // comprimento medido na face interna, no eixo e/ou na face externa; clique edita
      const pw=paredeDe(r), d=k==='int'?pw/2:k==='ext'?-pw/2:0, to=k==='ext'?-(pw/2+0.2):pw/2+0.2+(k==='eixo'&&DIMS.includes('int')?0.25:0), V=offsetPoly(r,d), n=V.length, C=DIMSTY[k].c;
      for(let i=0;i<n;i++){
        const e=edge(r,i); if(e.L<0.3) continue; const a=V[i], b=V[(i+1)%n], L=Math.hypot(b.x-a.x,b.y-a.y), s=inwardSign(r,i), sh=to-d;
        const A={x:a.x-e.uy*s*sh,y:a.y+e.ux*s*sh}, B={x:b.x-e.uy*s*sh,y:b.y+e.ux*s*sh};
        dimLine(g,A,B,C,0.7,a,b);
        dimText(g,A,B,fmt(L),C,{class:'dimtxt','data-dimtxt':`${r.id}|${i}|${L}`,style:tool==='select'?'pointer-events:auto;cursor:text':''});
      } });
}
function renderStairs(){ const g=$('lStair'); g.innerHTML='';
  S.stairs.forEach(st=>{ const P=stairPlan(st), n=stairN(st), q=pt=>`${pt.x*PX},${pt.y*PX}`, poly=pts=>'M'+pts.map(q).join('L')+'Z';
    const grp=el('g',{transform:`translate(${st.x*PX},${st.y*PX}) rotate(${st.rot||0})`,'data-kind':'stair','data-id':st.id,style:(tool==='select'?'cursor:move;':'')+(ocultaEscada(st)?'display:none':'')},g);
    P.pieces.forEach(pc=>el('path',{d:poly(pc),fill:'#fff',stroke:'#2a2f36','stroke-width':1.5},grp));
    P.steps.forEach(s=>el('path',{d:poly(s.poly),fill:'none',stroke:'#2a2f36','stroke-width':0.8},grp));
    // linha de subida: bolinha no 1º degrau, seta no fim
    const pa=P.path.map(pt=>({x:pt.x*PX,y:pt.y*PX})), a=pa[0], b=pa[1], dd=Math.hypot(b.x-a.x,b.y-a.y)||1, p0={x:a.x+(b.x-a.x)/dd*Math.min(st.p*PX/2,dd/4),y:a.y+(b.y-a.y)/dd*Math.min(st.p*PX/2,dd/4)};
    const z=pa[pa.length-1], y=pa[pa.length-2], dz=Math.hypot(z.x-y.x,z.y-y.y)||1, ux=(z.x-y.x)/dz, uy=(z.y-y.y)/dz, zf={x:z.x-ux*6,y:z.y-uy*6};
    el('circle',{cx:p0.x,cy:p0.y,r:3,fill:'#2a2f36'},grp);
    el('path',{d:`M${p0.x},${p0.y}`+pa.slice(1,-1).map(pt=>`L${pt.x},${pt.y}`).join('')+`L${zf.x},${zf.y}M${zf.x-ux*8-uy*5},${zf.y-uy*8+ux*5}L${zf.x},${zf.y}L${zf.x-ux*8+uy*5},${zf.y-uy*8-ux*5}`,fill:'none',stroke:'#2a2f36','stroke-width':1.2},grp);
    const up=(x,y)=>st.rot===180?`rotate(180 ${x} ${y})`:'';   // texto sempre legível
    el('text',{x:p0.x+7,y:p0.y+3,'font-size':9,fill:'#2a2f36',transform:up(p0.x+7,p0.y)},grp).textContent='SOBE';
    const B=P.bb, W=(B.x1-B.x0)*PX, L=(B.y1-B.y0)*PX, X0=B.x0*PX, Y0=B.y0*PX;
    if(st.dims){ el('text',{x:X0+W/2,y:Y0-5,'text-anchor':'middle','font-size':10,fill:'#8a94a0',transform:up(X0+W/2,Y0-8)},grp).textContent=fmt(B.x1-B.x0);
      el('text',{x:X0+W+5,y:Y0+L/2,'text-anchor':'middle','font-size':10,fill:'#8a94a0',transform:`rotate(${st.rot===180?-90:90} ${X0+W+5} ${Y0+L/2})`},grp).textContent=fmt(B.y1-B.y0);
      el('text',{x:X0+4,y:Y0+L-4,'font-size':8,fill:'#8a94a0',transform:up(X0,Y0+L-7)},grp).textContent=`${n} × ${fmt(st.h/n*100,1)} / ${fmt(st.p*100,1)}`; }
    if(isSel('stair',st.id)) el('rect',{x:X0-3,y:Y0-3,width:W+6,height:L+6,fill:'none',stroke:'#2b7de9','stroke-width':2,'stroke-dasharray':'5 3'},grp);
  }); }
// cotas lançadas pelo usuário (ficam no desenho; selecionar + Del apaga)
function renderDims(){ const g=$('lDims'); g.innerHTML='';
  S.dims.forEach(d=>{ const {A,B,L}=dimPts(d); if(L<1e-6) return; const on=isSel('dim',d.id), C=on?'#2b7de9':'#c0562a';
    const grp=el('g',{'data-kind':'dim','data-id':d.id,style:tool==='select'?'cursor:move':'pointer-events:none'},g);
    el('line',{x1:A.x*PX,y1:A.y*PX,x2:B.x*PX,y2:B.y*PX,stroke:'transparent','stroke-width':14},grp);
    dimLine(grp,A,B,C,on?1.4:1,d.a,d.b);
    dimText(grp,A,B,fmt(L),C,{'font-size':11,'font-weight':on?700:500});
  }); }
// pontos da linha de cota deslocada (off, em m, perpendicular aos pontos amarrados)
function dimPts(d){ const a=d.a, b=d.b, L=Math.hypot(b.x-a.x,b.y-a.y)||1e-9, nx=-(b.y-a.y)/L, ny=(b.x-a.x)/L, o=d.off||0;
  return {A:{x:a.x+nx*o,y:a.y+ny*o},B:{x:b.x+nx*o,y:b.y+ny*o},L,nx,ny}; }
function renderOverlay(){
  const g=$('lOverlay'); g.innerHTML=''; const z=view.z;
  let nxt=null; if(draft){ guides=[]; nxt=nextPolyPoint(); }
  // guias do ímã
  const seen=new Set(); guides.forEach(gd=>{ const k=gd.x!==undefined?'x'+gd.x:'y'+gd.y; if(seen.has(k)) return; seen.add(k);
    if(gd.x!==undefined) el('line',{x1:gd.x*PX,y1:-8000,x2:gd.x*PX,y2:8000,stroke:'#e0338a','stroke-width':1/z,'stroke-dasharray':`${6/z} ${4/z}`},g);
    else el('line',{x1:-8000,y1:gd.y*PX,x2:8000,y2:gd.y*PX,stroke:'#e0338a','stroke-width':1/z,'stroke-dasharray':`${6/z} ${4/z}`},g); });
  if(sel&&sel.kind==='room') desenharCirculo(room(sel.id),g,z);   // círculo mínimo do Código de Obras (ponte.js)
  // handles da seleção
  if(sel&&sel.kind==='room'&&tool==='select'){ const r=room(sel.id); if(r){
    el('path',{d:polyD(r.pts),fill:'none',stroke:'var(--sel)','stroke-width':1.5/z,'stroke-dasharray':`${6/z} ${4/z}`},g);
    r.pts.forEach((p,i)=>{ const q=r.pts[(i+1)%r.pts.length];
      el('rect',{x:((p.x+q.x)/2)*PX-5/z,y:((p.y+q.y)/2)*PX-5/z,width:10/z,height:10/z,rx:5/z,fill:'var(--sel)',stroke:'#fff','stroke-width':1.5/z,'data-edge':i,style:'cursor:'+(Math.abs(p.x-q.x)<1e-6?'ew-resize':Math.abs(p.y-q.y)<1e-6?'ns-resize':'move')},g);
    });
    r.pts.forEach((p,i)=> el('rect',{x:p.x*PX-6/z,y:p.y*PX-6/z,width:12/z,height:12/z,fill:'#fff',stroke:'var(--sel)','stroke-width':2/z,'data-vertex':i,style:'cursor:crosshair'},g));
  }}
  // contorno da seleção múltipla / UH / pavimento + nome das UHs
  if(sel&&['rooms','unit','pav','block'].includes(sel.kind)){ const T=roomTint();
    selRoomIds().forEach(id=>{ const r=room(id); if(r) el('path',{d:polyD(r.pts),fill:'none',stroke:T[id]||'#2b7de9','stroke-width':2/z,'stroke-dasharray':`${6/z} ${4/z}`,style:'pointer-events:none'},g); });
  }
  // etiqueta de cada UH (nº · nome · tipologia): todas no modo 🎨, senão só as da seleção
  const tagUs=UHVIEW?S.units:!sel?[]:sel.kind==='unit'?[unit(sel.id)]:sel.kind==='pav'?pav(sel.id).units.map(unit):sel.kind==='block'?blk(sel.id).floors.map(pav).filter(Boolean).flatMap(p=>p.units.map(unit)):[];
  tagUs.filter(Boolean).forEach(u=>{ const rs=u.rooms.map(room).filter(Boolean); if(!rs.length) return; const bb=bbox(rs.flatMap(r=>r.pts)), nb=unitNums(u);
    label(g,((bb.x0+bb.x1)/2)*PX,bb.y0*PX+28/z,(nb?nb.txt+' · ':'')+u.name+(u.typo?` · ${u.typo}`:''),uColor(u)); });
  // retângulo em desenho
  if(drag&&drag.type==='newRect'){ const x0=Math.min(drag.x0,drag.x1),y0=Math.min(drag.y0,drag.y1),w=Math.abs(drag.x1-drag.x0),h=Math.abs(drag.y1-drag.y0);
    el('rect',{x:x0*PX,y:y0*PX,width:w*PX,height:h*PX,fill:'rgba(43,125,233,.08)',stroke:'var(--sel)','stroke-width':WALL*PX,opacity:.5},g);
    label(g,(x0+w/2)*PX,(y0+h/2)*PX,`${fmt(w)} × ${fmt(h)} m  ·  ${fmt(w*h)} m²`);
  }
  // polígono em desenho
  if(draft){ const pts=[...draft.pts];
    el('path',{d:'M'+[...pts,nxt].map(P).join('L'),fill:'rgba(43,125,233,.06)',stroke:'var(--sel)','stroke-width':WALL*PX,opacity:.5,'stroke-linejoin':'miter'},g);
    pts.forEach((p,i)=>el('circle',{cx:p.x*PX,cy:p.y*PX,r:(i===0?7:4)/z,fill:i===0?'var(--accent)':'var(--sel)'},g));
    const last=pts[pts.length-1]; label(g,((last.x+nxt.x)/2)*PX,((last.y+nxt.y)/2)*PX-12/z,(numBuf?numBuf+' m ⏎':fmt(Math.hypot(nxt.x-last.x,nxt.y-last.y))+' m'));
  }
  // fantasma de porta/vão/janela
  if(OPEN_DEF[tool]&&!drag){ const ne=nearestEdge(mouseW,0.5); if(ne){ const {name,...d}=OPEN_DEF[tool]; const o={id:'_',type:tool,room:ne.r.id,edge:ne.i,t:ne.t,...d}; clampT(o); drawOpening(o,g,true);} }
  // afastamentos do vão selecionado até as paredes (clique no número para digitar)
  if(sel&&sel.kind==='opening'&&tool==='select'){ const o=op(sel.id), q=o&&openSides(o); if(q){ const {e,sIn}=q, nx=-e.uy*sIn, ny=e.ux*sIn, pw=paredeDe(room(o.room)), off=pw/2+0.32;
    const Pt=(t,k)=>({x:e.a.x+e.ux*t+nx*k,y:e.a.y+e.uy*t+ny*k});
    [[q.s0,q.c0,0],[q.c1,q.s1,1]].forEach(([t0,t1,side])=>{ const A=Pt(t0,off), B=Pt(t1,off), v=t1-t0;
      dimLine(g,A,B,'#2b7de9',1,Pt(t0,pw/2),Pt(t1,pw/2));
      const tx=dimText(g,A,B,fmt(v),'#2b7de9',{'font-size':11,'font-weight':700,'data-opdim':`${side}|${v}`,style:'pointer-events:auto;cursor:text'});
      el('title',{},tx).textContent=`Afastamento (${q.nm[side]}) — clique para digitar`; }); } }
  // as 4 posições de abertura da porta selecionada (clique numa bolinha)
  if(sel&&sel.kind==='opening'&&tool==='select'&&!drag){ const o=op(sel.id); if(o&&(o.type==='door'||o.type==='pivot')){
    const G=openingGeom(o), W=o.w*PX, f=paredeDe(room(o.room))*PX/2, grp=el('g',{transform:`translate(${G.c.x*PX},${G.c.y*PX}) rotate(${G.ang})`},g);
    [[0,1],[1,1],[0,-1],[1,-1]].forEach(([h,sy])=>{ const hx=h?W/2:-W/2, ex=-hx, cur=!!o.hinge===!!h&&G.s===sy;
      if(!cur) el('path',{d:`M${hx},${sy*(f+W)} A${W},${W} 0 0 ${-sy*(ex-hx)>0?1:0} ${ex},${sy*f}`,fill:'none',stroke:'#2b7de9','stroke-width':1/z,'stroke-dasharray':`${4/z} ${3/z}`,opacity:.55,style:'pointer-events:none'},grp);
      const c=el('circle',{cx:hx+Math.sign(ex-hx)*W*0.7071,cy:sy*(f+W*0.7071),r:7/z,fill:cur?'#2b7de9':'#fff',stroke:'#2b7de9','stroke-width':2/z,'data-doorpos':`${h}|${sy}`,style:'cursor:pointer'},grp);
      el('title',{},c).textContent=cur?'Posição atual':'Abrir nesta posição'; }); } }
  // janela de seleção: →  só o que está inteiro dentro · ← o que toca
  if(drag&&drag.type==='box'){ const cr=drag.x1<drag.x0, x0=Math.min(drag.x0,drag.x1), y0=Math.min(drag.y0,drag.y1);
    el('rect',{x:x0*PX,y:y0*PX,width:Math.abs(drag.x1-drag.x0)*PX,height:Math.abs(drag.y1-drag.y0)*PX,fill:cr?'rgba(20,163,127,.08)':'rgba(43,125,233,.08)',stroke:cr?'#14a37f':'#2b7de9','stroke-width':1/z,'stroke-dasharray':cr?`${5/z} ${3/z}`:''},g); }
  // medição
  if(measure){ const a=measure.a,b=measure.b, L=Math.hypot(b.x-a.x,b.y-a.y), C='#e8712c';
    el('line',{x1:a.x*PX,y1:a.y*PX,x2:b.x*PX,y2:b.y*PX,stroke:C,'stroke-width':1.5/z},g);
    if(L>1e-6){ const ux=(b.x-a.x)/L, uy=(b.y-a.y)/L, tx=(ux-uy)/Math.SQRT2*7/z, ty=(ux+uy)/Math.SQRT2*7/z; // traço de cota a 45°
      [a,b].forEach(p=>el('line',{x1:p.x*PX-tx,y1:p.y*PX-ty,x2:p.x*PX+tx,y2:p.y*PX+ty,stroke:C,'stroke-width':2/z},g)); }
    [[a,measure.sa],[b,measure.sb]].forEach(([p,s])=>{ if(!s||!s.what) return;
      if(s.corner) el('rect',{x:p.x*PX-5/z,y:p.y*PX-5/z,width:10/z,height:10/z,fill:'none',stroke:C,'stroke-width':1.5/z},g);
      else el('circle',{cx:p.x*PX,cy:p.y*PX,r:5/z,fill:'none',stroke:C,'stroke-width':1.5/z},g); });
    label(g,((a.x+b.x)/2)*PX,((a.y+b.y)/2)*PX-12/z,fmt(L)+' m',C);
  }
}
function label(g,x,y,txt,col='var(--sel)'){ const z=view.z; const t=el('text',{x,y,'text-anchor':'middle','font-size':12/z,'font-weight':600,fill:'#fff'},g); t.textContent=txt;
  const w=(txt.length*7+12)/z; g.insertBefore(el('rect',{x:x-w/2,y:y-13/z,width:w,height:18/z,rx:4/z,fill:col}),t); }
const isSel=(k,id)=>sel&&sel.kind===k&&sel.id===id;
// faixa no topo do desenho enquanto um grupo está aberto para edição
function renderDentro(){ const b=$('dentroBar'); b.hidden=!dentro; if(!dentro) return;
  b.innerHTML=`✏️ Editando ${esc(nomeGrupo(dentro))} · clique seleciona ${dentro.kind==='pav'?'as UHs':'os cômodos'} <button type="button" id="dentroSair">Sair <kbd>Esc</kbd></button>`;
  $('dentroSair').onclick=()=>{ sel=null; dentro=null; render(); }; }
