'use strict';
// ================= geometry =================
function area(pts){ let a=0; for(let i=0;i<pts.length;i++){const p=pts[i],q=pts[(i+1)%pts.length]; a+=p.x*q.y-q.x*p.y;} return Math.abs(a)/2; }
function perim(pts){ let s=0; for(let i=0;i<pts.length;i++){const p=pts[i],q=pts[(i+1)%pts.length]; s+=Math.hypot(q.x-p.x,q.y-p.y);} return s; }
function centroid(pts){ let a=0,cx=0,cy=0; for(let i=0;i<pts.length;i++){const p=pts[i],q=pts[(i+1)%pts.length],f=p.x*q.y-q.x*p.y; a+=f; cx+=(p.x+q.x)*f; cy+=(p.y+q.y)*f;} if(Math.abs(a)<1e-9) return pts[0]; return {x:cx/(3*a),y:cy/(3*a)}; }
function inside(pt,pts){ let c=false; for(let i=0,j=pts.length-1;i<pts.length;j=i++){const a=pts[i],b=pts[j]; if(((a.y>pt.y)!==(b.y>pt.y)) && pt.x<(b.x-a.x)*(pt.y-a.y)/(b.y-a.y)+a.x) c=!c;} return c; }
function edge(r,i){ const a=r.pts[i], b=r.pts[(i+1)%r.pts.length]; const L=Math.hypot(b.x-a.x,b.y-a.y)||1e-9; return {a,b,L,ux:(b.x-a.x)/L,uy:(b.y-a.y)/L}; }
function inwardSign(r,i){ const e=edge(r,i); const m={x:(e.a.x+e.b.x)/2,y:(e.a.y+e.b.y)/2}; const t={x:m.x-e.uy*0.02,y:m.y+e.ux*0.02}; return inside(t,r.pts)?1:-1; } // sinal da normal (-uy,ux)
function isRect(r){ if(r.pts.length!==4) return false; for(let i=0;i<4;i++){const e=edge(r,i); if(Math.abs(e.ux)>1e-6&&Math.abs(e.uy)>1e-6) return false;} return true; }
function bbox(pts){ let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity; for(let i=0;i<pts.length;i++){ const p=pts[i]; if(p.x<x0)x0=p.x; if(p.y<y0)y0=p.y; if(p.x>x1)x1=p.x; if(p.y>y1)y1=p.y; } return {x0,y0,x1,y1}; }
// contorno deslocado d metros para dentro (d<0 = para fora), com cantos em esquadria
// cache: o mesmo contorno é pedido muitas vezes por quadro (cotas, área útil, ímã); chave = deslocamento + coordenadas
const _offCache=new Map();
function offsetPoly(r,d){ const key=d+'|'+r.pts.map(p=>p.x+','+p.y).join(';'); let v=_offCache.get(key);
  if(!v){ if(_offCache.size>5000) _offCache.clear(); v=offsetPolyRaw(r,d); _offCache.set(key,v); } return v; }
function offsetPolyRaw(r,d){ const pts=r.pts, n=pts.length, L=[];
  let sa=0; for(let i=0;i<n;i++){ const p=pts[i], q=pts[(i+1)%n]; sa+=p.x*q.y-q.x*p.y; }
  const s=sa>=0?1:-1;
  for(let i=0;i<n;i++){ const e=edge(r,i), nx=-e.uy*s, ny=e.ux*s; L.push({px:e.a.x+nx*d,py:e.a.y+ny*d,ux:e.ux,uy:e.uy}); }
  return L.map((B,k)=>{ const A=L[(k-1+n)%n], cr=A.ux*B.uy-A.uy*B.ux; if(Math.abs(cr)<1e-9) return {x:B.px,y:B.py};
    const t=((B.px-A.px)*B.uy-(B.py-A.py)*B.ux)/cr; return {x:A.px+A.ux*t,y:A.py+A.uy*t}; }); }
// área útil / perímetro interno: medidos na face interna das paredes
const aUtil=r=>area(offsetPoly(r,paredeDe(r)/2));
const pUtil=r=>perim(offsetPoly(r,paredeDe(r)/2));
// faces das paredes como candidatos de encaixe (escada)
function faceCands(){ const xs=[],ys=[]; S.rooms.forEach(r=>[paredeDe(r)/2,-paredeDe(r)/2].forEach(d=>offsetPoly(r,d).forEach(p=>{xs.push(p.x);ys.push(p.y);}))); return {xs,ys}; }
// ---- escada ----
const stairN=st=>Math.max(1,Math.round(st.h/st.e));            // nº de espelhos
// mantém o espelho próximo do informado (16–18 cm), piso por Blondel (2e+p = 64 cm, 28–32 cm) e comprimento = (n−1)·p
function blondel(st){ let n=stairN(st);
  if(st.h/n>0.18) n=Math.ceil(st.h/0.18-1e-9); if(st.h/n<0.16&&n>1) n=Math.max(1,Math.floor(st.h/0.16+1e-9));
  const e=st.h/n, p=Math.min(0.32,Math.max(0.28,Math.round((0.64-2*e)*200)/200));
  st.e=e; st.p=p; st.len=r3(Math.max(1,n-1)*p); return st; }
// ---- formas da escada: reta, reta com patamar, em L e em U; L e U com patamar ou degraus em leque ----
// Com n espelhos há sempre n−1 pisos: o 1º lance tem (n1−1) pisos, o patamar conta 1 (o leque: 3 no L, 6 no U) e o 2º lance o resto.
// stairPlan(st) -> { steps: [{ poly, lv }] (cada piso, lv = nº do espelho que leva a ele), pieces (contornos), path (linha de subida),
// bb (caixa local), t1, t2, c (pisos do canto), erro } em metros, no referencial da escada centrado (subida do 1º lance = −y).
const STAIR_FORMAS={reta:'Reta',patamar:'Reta com patamar',L:'Em L',U:'Em U'};
function stairPlan(st){
  const n=stairN(st), W=st.w, p=st.p, f=STAIR_FORMAS[st.forma]?st.forma:'reta', s=st.giro==='esq'?-1:1;
  const leque=!!st.leque&&(f==='L'||f==='U'), pat=f==='L'?W:Math.max(0.3,st.pat??W), v=Math.max(0,st.vao??0.10);
  const steps=[], pieces=[]; let path=[];
  const rect=(x0,y0,x1,y1)=>{ const a=Math.min(x0,x1), b=Math.max(x0,x1), c=Math.min(y0,y1), d=Math.max(y0,y1); return [{x:a,y:c},{x:b,y:c},{x:b,y:d},{x:a,y:d}]; };
  // lance ao longo de y (dir −1 sobe para −y) ou de x, com k pisos a partir do nível lv
  const lanceY=(x0,y0,k,dir,lv)=>{ for(let j=0;j<k;j++) steps.push({poly:rect(x0,y0+dir*j*p,x0+W,y0+dir*(j+1)*p),lv:lv+j+1}); if(k) pieces.push(rect(x0,y0,x0+W,y0+dir*k*p)); };
  const lanceX=(x0,y0,k,dir,lv)=>{ for(let j=0;j<k;j++) steps.push({poly:rect(x0+dir*j*p,y0,x0+dir*(j+1)*p,y0-W),lv:lv+j+1}); if(k) pieces.push(rect(x0,y0,x0+dir*k*p,y0-W)); };
  // leque: pisos em leque a partir do pivô P, entre os ângulos dados (direção d(a)), recortados pela caixa do canto
  const leques=(P,box,angs,d,lv)=>{ const [bx0,by0,bx1,by1]=[box[0].x,box[0].y,box[2].x,box[2].y];
    const fim=a=>{ const [dx,dy]=d(a); let t=Infinity; if(dx>1e-9) t=Math.min(t,(bx1-P.x)/dx); if(dx<-1e-9) t=Math.min(t,(bx0-P.x)/dx); if(dy>1e-9) t=Math.min(t,(by1-P.y)/dy); if(dy<-1e-9) t=Math.min(t,(by0-P.y)/dy); return {x:P.x+dx*t,y:P.y+dy*t}; };
    const ang=q=>{ const dx=q.x-P.x, dy=q.y-P.y; if(Math.hypot(dx,dy)<1e-6) return null; const a=((Math.atan2(-dy,-s*dx)*180/Math.PI)%360+360)%360, e=fim(a); return Math.hypot(e.x-q.x,e.y-q.y)<1e-5?a:null; };
    const cantos=box.map(q=>({q,a:ang(q)})).filter(c=>c.a!=null);
    for(let i=0;i<angs.length-1;i++){ const a0=angs[i], a1=angs[i+1];
      steps.push({poly:[P,fim(a0),...cantos.filter(c=>c.a>a0+1e-6&&c.a<a1-1e-6).sort((x,y)=>x.a-y.a).map(c=>c.q),fim(a1)],lv:lv+i+1}); }
    pieces.push(box); };
  const total=Math.max(1,n-1);
  if(f==='reta'){ const L=st.len||total*p; for(let j=0;j<total;j++) steps.push({poly:rect(0,-j*L/total,W,-(j+1)*L/total),lv:j+1}); pieces.push(rect(0,0,W,-L)); path=[{x:W/2,y:0},{x:W/2,y:-L}];
    return centro(steps,pieces,path,{t1:total,t2:0,c:0}); }
  const c=leque?(f==='L'?3:6):1, n1=Math.min(Math.max(1,st.n1??Math.ceil(n/2)),n-1), t1=Math.max(0,n1-1), t2raw=total-t1-c, t2=Math.max(0,t2raw), L1=t1*p, L2=t2*p;
  lanceY(0,0,t1,-1,0);
  if(f==='patamar'){ steps.push({poly:rect(0,-L1,W,-L1-pat),lv:t1+1}); pieces.push(rect(0,-L1,W,-L1-pat)); lanceY(0,-L1-pat,t2,-1,t1+1);
    path=[{x:W/2,y:0},{x:W/2,y:-L1-pat-L2}]; }
  else if(f==='L'){ const box=rect(0,-L1,W,-L1-W);
    if(leque) leques({x:s>0?W:0,y:-L1},box,[0,30,60,90],a=>[-s*Math.cos(a*Math.PI/180),-Math.sin(a*Math.PI/180)],t1);
    else { steps.push({poly:box,lv:t1+1}); pieces.push(box); }
    lanceX(s>0?W:0,-L1,t2,s,t1+c);
    path=[{x:W/2,y:0},{x:W/2,y:-L1-W/2},{x:(s>0?W:0)+s*L2,y:-L1-W/2}]; }
  else { const x2=s>0?W+v:-(W+v), xa=Math.min(0,x2), xb=Math.max(W,x2+W), box=rect(xa,-L1,xb,-L1-pat);
    if(leque) leques({x:s>0?W+v/2:-v/2,y:-L1},box,[0,30,60,90,120,150,180],a=>[-s*Math.cos(a*Math.PI/180),-Math.sin(a*Math.PI/180)],t1);
    else { steps.push({poly:box,lv:t1+1}); pieces.push(box); }
    lanceY(x2,-L1,t2,1,t1+c);
    path=[{x:W/2,y:0},{x:W/2,y:-L1-pat/2},{x:x2+W/2,y:-L1-pat/2},{x:x2+W/2,y:-L1+L2}]; }
  return centro(steps,pieces,path,{t1,t2,c,erro:t2raw<0?`faltam ${-t2raw} piso(s) para o 2º lance: diminua os espelhos do 1º lance ou aumente a altura`:''});
}
function centro(steps,pieces,path,info){ const pts=pieces.flat().concat(steps.flatMap(s=>s.poly)), b=bbox(pts), cx=(b.x0+b.x1)/2, cy=(b.y0+b.y1)/2, m=q=>({x:q.x-cx,y:q.y-cy});
  return {...info, steps:steps.map(s=>({...s,poly:s.poly.map(m)})), pieces:pieces.map(pc=>pc.map(m)), path:path.map(m), bb:{x0:b.x0-cx,y0:b.y0-cy,x1:b.x1-cx,y1:b.y1-cy}}; }
// ponto local da escada -> desenho (gira e desloca)
const stairPt=(st,q)=>{ const a=(st.rot||0)*Math.PI/180, c=Math.cos(a), s=Math.sin(a); return {x:st.x+q.x*c-q.y*s,y:st.y+q.x*s+q.y*c}; };
function stairCorners(st){ const b=stairPlan(st).bb, pts=[{x:b.x0,y:b.y0},{x:b.x1,y:b.y0},{x:b.x1,y:b.y1},{x:b.x0,y:b.y1}].map(q=>stairPt(st,q)), bb=bbox(pts);
  return [{x:bb.x0,y:bb.y0},{x:bb.x1,y:bb.y1}]; }
// encaixe da cota: canto/vão > face interna, eixo ou face externa da parede
function snapDim(p,free,from){
  const raw={x:sn(p.x),y:sn(p.y)}; if(free) return {p:raw,what:''};
  const tol=14/(PX*view.z), REF=[[WALL/2,'face interna'],[0,'eixo'],[-WALL/2,'face externa']]; let bv=null, bl=null;
  const tryV=(v,what)=>{ const d=Math.hypot(v.x-p.x,v.y-p.y); if(d<tol&&(!bv||d<bv.d-1e-9)) bv={d,p:{x:v.x,y:v.y},what,corner:true}; };
  S.rooms.forEach(r=>REF.forEach(([off,nm])=>{ const V=offsetPoly(r,off), n=V.length;
    for(let i=0;i<n;i++){ const a=V[i], b=V[(i+1)%n]; tryV(a,`${nm} · canto (${r.name})`); const L=Math.hypot(b.x-a.x,b.y-a.y); if(L<1e-6) continue;
      const ux=(b.x-a.x)/L, uy=(b.y-a.y)/L, t=(p.x-a.x)*ux+(p.y-a.y)*uy; if(t<0||t>L) continue;
      const q={x:a.x+ux*t,y:a.y+uy*t}, d=Math.hypot(q.x-p.x,q.y-p.y);
      if(d<tol&&(!bl||d<bl.d-1e-9)){ // grade ao longo de paredes ortogonais
        if(Math.abs(uy)<1e-9) q.x=Math.min(Math.max(sn(q.x),Math.min(a.x,b.x)),Math.max(a.x,b.x));
        else if(Math.abs(ux)<1e-9) q.y=Math.min(Math.max(sn(q.y),Math.min(a.y,b.y)),Math.max(a.y,b.y));
        bl={d,p:q,what:`${nm} (${r.name})`,line:{a,ux,uy,L}}; } } }));
  S.openings.forEach(o=>{ const G=openingGeom(o); if(!G) return; const s=inwardSign(room(o.room),o.edge), {ux,uy}=G.e, nx=-uy*s, ny=ux*s;
    REF.forEach(([off,nm])=>[-1,1].forEach(k=>tryV({x:G.c.x+ux*k*o.w/2+nx*off,y:G.c.y+uy*k*o.w/2+ny*off},`${nm} · ${(OPEN_DEF[o.type]||OPEN_DEF.door).name.toLowerCase()}`))); });
  if(bv) return bv;
  if(bl){ const f=from&&from.line, l=bl.line; // parede paralela à da 1ª ponta → cota perpendicular
    if(f&&Math.abs(f.ux*l.uy-f.uy*l.ux)<1e-6){ const A=from.p, t=(A.x-l.a.x)*l.ux+(A.y-l.a.y)*l.uy, q={x:l.a.x+l.ux*t,y:l.a.y+l.uy*t};
      if(t>=-1e-6&&t<=l.L+1e-6&&Math.hypot(q.x-A.x,q.y-A.y)>1e-4) bl.p=q; }
    return bl; }
  return {p:raw,what:''};
}
function nearestEdge(pt,maxD){ let best=null;
  S.rooms.forEach(r=>{ for(let i=0;i<r.pts.length;i++){ const e=edge(r,i); let t=((pt.x-e.a.x)*e.ux+(pt.y-e.a.y)*e.uy)/e.L; t=Math.max(0,Math.min(1,t));
    const px=e.a.x+e.ux*e.L*t, py=e.a.y+e.uy*e.L*t, d=Math.hypot(pt.x-px,pt.y-py); if(d<maxD&&(!best||d<best.d)) best={r,i,t,d}; } });
  return best; }
// ---- ímã: encaixe nos cantos/paredes dos outros cômodos ----
function magTol(){ return 12/(PX*view.z); }
// pontos a mais para o ímã (passo a passo: a silhueta dos blocos no passo Apartamentos; passos.js)
let pontosImaExtra=()=>[];
function candidates(excl){ const xs=[],ys=[], ex=[].concat(excl); S.rooms.forEach(r=>{ if(ex.includes(r.id)) return; r.pts.forEach(p=>{xs.push(p.x);ys.push(p.y);}); });
  pontosImaExtra().forEach(p=>{xs.push(p.x);ys.push(p.y);});
  if(draft) draft.pts.forEach(p=>{xs.push(p.x);ys.push(p.y);}); return {xs,ys}; }
function nearestC(v,list,tol){ let best=null; list.forEach(c=>{ const d=Math.abs(c-v); if(d<tol&&(!best||d<best.d)) best={c,d}; }); return best; }
// encaixa um ponto (axes: 'xy' | 'x' | 'y')
function magPoint(p,excl,axes='xy'){
  if(!MAG) return p; const {xs,ys}=candidates(excl), tol=magTol(); const q={...p};
  if(axes.includes('x')){ const b=nearestC(p.x,xs,tol); if(b){ q.x=b.c; guides.push({x:b.c}); } }
  if(axes.includes('y')){ const b=nearestC(p.y,ys,tol); if(b){ q.y=b.c; guides.push({y:b.c}); } }
  return q;
}
// encaixa um deslocamento de vários pontos (move cômodo / parede)
function magDelta(pts,dx,dy,excl,axes='xy',cands){
  if(!MAG) return {dx,dy}; const {xs,ys}=cands||candidates(excl), tol=magTol(); let bx=null,by=null;
  pts.forEach(p=>{
    if(axes.includes('x')){ const b=nearestC(p.x+dx,xs,tol); if(b&&(!bx||b.d<bx.d)) bx={d:b.d,corr:b.c-(p.x+dx),c:b.c}; }
    if(axes.includes('y')){ const b=nearestC(p.y+dy,ys,tol); if(b&&(!by||b.d<by.d)) by={d:b.d,corr:b.c-(p.y+dy),c:b.c}; }
  });
  if(bx){ dx+=bx.corr; guides.push({x:bx.c}); } if(by){ dy+=by.corr; guides.push({y:by.c}); }
  return {dx,dy};
}
function clampT(o){ const r=room(o.room); if(!r) return; const e=edge(r,o.edge); const h=(o.w/2)/e.L; o.t=e.L<o.w?0.5:Math.max(h,Math.min(1-h,o.t)); }
// afastamentos do vão até as faces internas das paredes vizinhas (posições ao longo da parede, em m)
function openSides(o){ const r=room(o.room); if(!r||o.edge>=r.pts.length) return null; const e=edge(r,o.edge), n=r.pts.length, V=offsetPoly(r,paredeDe(r)/2), A=V[o.edge], B=V[(o.edge+1)%n];
  const s0=(A.x-e.a.x)*e.ux+(A.y-e.a.y)*e.uy, s1=(B.x-e.a.x)*e.ux+(B.y-e.a.y)*e.uy, c=o.t*e.L;
  // nome de cada lado conforme aparece na tela
  const nm=Math.abs(e.ux)>=Math.abs(e.uy)?(e.ux>0?['esquerda','direita']:['direita','esquerda']):(e.uy>0?['cima','baixo']:['baixo','cima']);
  return {r,e,s0,s1,c0:c-o.w/2,c1:c+o.w/2,sIn:inwardSign(r,o.edge),nm}; }
// centro do vão entre as faces internas das paredes vizinhas; o ímã puxa para o centro a menos de 10 cm dele
function centerOpening(o){ const q=openSides(o); if(!q) return; o.t=((q.s0+q.s1)/2)/q.e.L; clampT(o); }
function snapCenter(o){ const q=openSides(o); if(!q) return; const c=(q.s0+q.s1)/2; if(Math.abs(o.t*q.e.L-c)<0.10){ o.t=c/q.e.L; clampT(o); } }
const isCentered=o=>{ const q=openSides(o); return !!q&&Math.abs(o.t*q.e.L-(q.s0+q.s1)/2)<0.005; };
function setOpenDist(o,side,v){ const q=openSides(o); if(!q||!(v>=0)) return; snapshot();
  o.t=(side? q.s1-v-o.w/2 : q.s0+v+o.w/2)/q.e.L; clampT(o); render(); }
// caixinha para digitar uma medida sobre o desenho
function editValue(cx,cy,init,apply){ const st=$('stage'), b=st.getBoundingClientRect();
  const inp=document.createElement('input'); inp.id='dimEdit'; inp.value=fmt(init); inp.style.left=(cx-b.left-38)+'px'; inp.style.top=(cy-b.top-15)+'px';
  st.appendChild(inp); inp.focus(); inp.select(); let done=false;
  const close=ok=>{ if(done) return; done=true; const v=parseFloat(inp.value.replace(',','.')); inp.remove(); if(ok&&!isNaN(v)&&Math.abs(v-init)>1e-4) apply(v); };
  inp.onkeydown=e=>{ e.stopPropagation(); if(e.key==='Enter') close(true); else if(e.key==='Escape') close(false); };
  inp.onblur=()=>close(true); }
