'use strict';
// ================= vista 3D (three.js) =================
// Desempenho:
//  · cada pavimento vira poucas malhas (uma por material) e as repetições do tipo usam InstancedMesh;
//  · níveis de detalhe: completo (tudo) · fachada (só paredes externas + cobertura) · volume (só massas);
//  · só o lado de fora das faces é desenhado; resolução reduzida enquanto a câmera se move;
//  · three.js vem da pasta lib/ (rápido e offline), com o CDN como reserva.
// Sol, sombras e mapa ficam em site.js (só custam algo quando o painel ☀ está aberto).
let THREE_P=null, V3=null, LOD3='auto';
const LODS={auto:'Automático',full:'Completo',facade:'Fachada',mass:'Volume'};
function loadThree(){ return THREE_P||=new Promise((res,rej)=>{
  const add=(src,next)=>{ const s=document.createElement('script'); s.src=src; s.onload=()=>res(window.THREE); s.onerror=next; document.head.appendChild(s); };
  add('lib/three.min.js',()=>add('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
    ()=>{ THREE_P=null; rej(new Error('Não foi possível carregar o three.js.')); })); }); }
setTimeout(()=>loadThree().catch(()=>{}),1500);   // pré-carrega → o botão 3D abre na hora

// o que mostrar: bloco/pavimento selecionado, senão todos os blocos, senão pavimentos, senão a planta
function stacks3d(){ const fl=p=>({key:p.id,rooms:pavRooms(p),rep:p.rep||1,uh:p.units.length,laje:pavLaje(p),plat:isPlat(p)?(p.hp??PLAT_H):0}),
    stk=b=>({name:b.name,floors:b.floors.map(pav).filter(Boolean).map(fl)});
  if(sel&&sel.kind==='block') return [stk(blk(sel.id))];
  if(sel&&sel.kind==='pav'){ const p=pav(sel.id), b=blockOf(p.id); return [b?stk(b):{name:p.name,floors:[fl(p)]}]; }
  if(S.blocks.some(b=>b.floors.length)) return S.blocks.filter(b=>b.floors.length).map(stk);
  if(S.floors.length) return S.floors.filter(p=>!isPlat(p)).map(p=>({name:p.name,floors:[fl(p)]}));
  return [{name:'Planta',floors:[{key:'_planta',rooms:S.rooms.map(r=>r.id),rep:1,uh:0,laje:LAJE,plat:0}]}]; }
async function open3D(){ $('v3d').hidden=false; $('v3dInfo').textContent='carregando…';
  let T; try{ T=await loadThree(); }catch(e){ $('v3dInfo').textContent=e.message; return; }
  if(!$('v3d').hidden) build3D(T); }
// o renderizador (contexto WebGL) é único e reaproveitado; ao fechar só a cena é descartada
let RENDERER=null;
function close3D(){ $('v3d').hidden=true; stopPlay(); if(!V3) return; const v=V3; V3=null;
  v.geos.forEach(g=>g.dispose()); v.mats.forEach(m=>m.dispose()); v.texs.forEach(t=>t.dispose()); v.renderer.renderLists.dispose(); }

// ---- montagem de geometria em arrays (sem criar objetos por peça) ----
const BOX_FACES=[[1,0,0,[[1,-1,-1],[1,1,-1],[1,1,1],[1,-1,1]]],[-1,0,0,[[-1,-1,1],[-1,1,1],[-1,1,-1],[-1,-1,-1]]],
  [0,1,0,[[-1,1,-1],[-1,1,1],[1,1,1],[1,1,-1]]],[0,-1,0,[[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]]],
  [0,0,1,[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]],[0,0,-1,[[1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1]]]];
// caixa com centro (cx,cy,cz), tamanho (sx,sy,sz) e giro em torno do eixo vertical (faces em sentido anti-horário, normal p/ fora)
function pushBox(g,cx,cy,cz,sx,sy,sz,rot){ if(sx<1e-4||sy<1e-4||sz<1e-4) return; const c=Math.cos(rot), s=Math.sin(rot), hx=sx/2, hy=sy/2, hz=sz/2;
  for(const [nx,ny,nz,q] of BOX_FACES){ const N0=nx*c+nz*s, N2=-nx*s+nz*c, P=q.map(([x,y,z])=>{ x*=hx; y*=hy; z*=hz; return [cx+x*c+z*s,cy+y,cz-x*s+z*c]; });
    for(const i of [0,1,2,0,2,3]){ g.p.push(P[i][0],P[i][1],P[i][2]); g.n.push(N0,ny,N2); } } }
function pushGeo(g,geo){ const ng=geo.index?geo.toNonIndexed():geo, P=ng.attributes.position.array, N=ng.attributes.normal.array;
  for(let i=0;i<P.length;i++){ g.p.push(P[i]); g.n.push(N[i]); } geo.dispose(); if(ng!==geo) ng.dispose(); }
// prisma do contorno do cômodo, de y0 a y0+h (laje, piso, cobertura ou massa)
function prism(T,r,X,Z,y0,h){ const g=new T.ExtrudeGeometry(new T.Shape(r.pts.map(p=>new T.Vector2(X(p.x),-Z(p.y)))),{depth:h,bevelEnabled:false});
  g.rotateX(-Math.PI/2); g.translate(0,y0,0); return g; }
// trechos de [0,L] da parede e que NÃO coincidem com parede de outro cômodo (= fachada)
function exteriorSpans(r,e,rs){ const cov=[];
  rs.forEach(o=>{ if(o===r) return; o.pts.forEach((_,k)=>{ const f=edge(o,k);
    if(Math.abs(f.ux*e.uy-f.uy*e.ux)>1e-6||Math.abs((f.a.x-e.a.x)*-e.uy+(f.a.y-e.a.y)*e.ux)>1e-3) return;
    const t0=(f.a.x-e.a.x)*e.ux+(f.a.y-e.a.y)*e.uy, t1=(f.b.x-e.a.x)*e.ux+(f.b.y-e.a.y)*e.uy, a=Math.max(0,Math.min(t0,t1)), b=Math.min(e.L,Math.max(t0,t1));
    if(b-a>1e-3) cov.push([a,b]); }); });
  cov.sort((p,q)=>p[0]-q[0]); const out=[]; let cur=0;
  cov.forEach(([a,b])=>{ if(a>cur+1e-3) out.push([cur,a]); cur=Math.max(cur,b); }); if(cur<e.L-1e-3) out.push([cur,e.L]); return out; }
// trechos de fachada estendidos meia parede nas pontas (fecham os cantos)
function facadeSegs(r,e,rs,spans=exteriorSpans(r,e,rs)){ return spans.map(([A,B])=>[A<1e-3?-WALL/2:A,B>e.L-1e-3?e.L+WALL/2:B]); }

// geometria de UM pavimento, na origem (canto do desenho), agrupada por material.
// Alturas locais: laje de 0 a L, paredes de L a L+PD; a cobertura (só no último andar) vai de FH a FH+L.
function floorGeo(T,rs,lod,L){ const bb=bbox(rs.flatMap(r=>r.pts)), B={}, buf=k=>B[k]||=(B[k]={p:[],n:[]});
  const X=x=>x-bb.x0, Z=y=>y-bb.y0, FH=L+Math.max(...rs.map(r=>r.h||2.8));
  rs.forEach(r=>pushGeo(buf('roof'),prism(T,r,X,Z,FH,Math.max(L,0.05))));
  if(lod==='mass') rs.forEach(r=>pushGeo(buf('wall'),prism(T,r,X,Z,0,FH-0.04)));   // só as massas, com uma fresta marcando os andares
  else {
    const ids=new Set(rs.map(r=>r.id)), facade=lod==='facade';
    // vãos deste pavimento — valem para qualquer parede na mesma linha (parede compartilhada)
    const ops=S.openings.filter(o=>ids.has(o.room)).map(o=>{ const G=openingGeom(o); return G&&{c:G.c,ux:G.e.ux,uy:G.e.uy,o}; }).filter(Boolean);
    const seen=new Set(), key=(a,b)=>[a,b].map(p=>`${Math.round(p.x*1000)},${Math.round(p.y*1000)}`).sort().join('|');
    rs.forEach(r=>{ const Hh=r.h||2.8;
      if(L>0) pushGeo(buf('floor_'+(FLOORS[r.floor]?r.floor:'liso')),prism(T,r,X,Z,0,L));   // laje com o piso do cômodo
      r.pts.forEach((_,i)=>{ const e=edge(r,i), k=key(e.a,e.b); if(seen.has(k)) return; seen.add(k);
        const segs=facadeSegs(r,e,rs,facade?undefined:[[0,e.L]]); if(!segs.length) return;
        const rot=-Math.atan2(e.uy,e.ux);
        const seg=(s0,s1,h0,h1,m='wall',th=WALL)=>{ const c=(s0+s1)/2; pushBox(buf(m),X(e.a.x+e.ux*c),L+(h0+h1)/2,Z(e.a.y+e.uy*c),s1-s0,h1-h0,th,rot); };
        const holes=ops.filter(q=>Math.abs(q.ux*e.uy-q.uy*e.ux)<1e-6&&Math.abs((q.c.x-e.a.x)*-e.uy+(q.c.y-e.a.y)*e.ux)<1e-3)
          .map(q=>{ const s=(q.c.x-e.a.x)*e.ux+(q.c.y-e.a.y)*e.uy; return {a:s-q.o.w/2,b:s+q.o.w/2,o:q.o}; }).sort((p,q)=>p.a-q.a);
        segs.forEach(([s0,s1])=>{ let cur=s0;
          holes.filter(h=>h.b>s0+1e-3&&h.a<s1-1e-3).forEach(({a,b,o})=>{ a=Math.max(a,cur); b=Math.min(b,s1); seg(cur,a,0,Hh);
            const ht=Math.min(Hh,o.ht??(OPEN_DEF[o.type]||OPEN_DEF.door).ht);
            if(o.type==='window'){ const sl=o.sill??1; seg(a,b,0,sl); seg(a,b,sl,Math.min(Hh,sl+ht),'glass',0.02); seg(a,b,Math.min(Hh,sl+ht),Hh); }
            else { if(o.type!=='opening') seg(a,b,0,ht,'door',0.04); seg(a,b,ht,Hh); }
            cur=Math.max(cur,b); });
          seg(cur,s1,0,Hh); }); }); });
    // escadas (só no modo completo: na fachada ficam escondidas)
    if(!facade) S.stairs.filter(s=>rs.some(r=>inside(s,r.pts))).forEach(s=>{ const n=stairN(s), ee=s.h/n, a=(s.rot||0)*Math.PI/180;
      stairPlan(s).steps.forEach(st=>{ const b=bbox(st.poly), c=stairPt(s,{x:(b.x0+b.x1)/2,y:(b.y0+b.y1)/2}), hh=st.lv*ee;    // leque: o bloco da caixa do piso
        pushBox(buf('stair'),X(c.x),L+hh/2,Z(c.y),b.x1-b.x0,hh,b.y1-b.y0,-a); }); });
  }
  return {geos:toGeos(T,B),FH,X,Z,w:bb.x1-bb.x0,d:bb.y1-bb.y0}; }
// platibanda: mureta de altura hp sobre as paredes de fachada do andar de baixo (mesma origem que floorGeo)
function parapetGeo(T,rs,hp){ const bb=bbox(rs.flatMap(r=>r.pts)), B={p:[],n:[]}, X=x=>x-bb.x0, Z=y=>y-bb.y0;
  rs.forEach(r=>r.pts.forEach((_,i)=>{ const e=edge(r,i), rot=-Math.atan2(e.uy,e.ux);
    facadeSegs(r,e,rs).forEach(([s0,s1])=>{ const c=(s0+s1)/2; pushBox(B,X(e.a.x+e.ux*c),hp/2,Z(e.a.y+e.uy*c),s1-s0,hp,WALL,rot); }); }));
  return toGeos(T,{wall:B}).wall; }
function toGeos(T,B){ const geos={}; for(const k in B){ if(!B[k].p.length) continue; const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(B[k].p,3)); g.setAttribute('normal',new T.Float32BufferAttribute(B[k].n,3)); g.computeBoundingBox(); geos[k]=g; }
  return geos; }

function build3D(T){ const keepCam=V3&&V3.O; close3D(); $('v3d').hidden=false; const t0=performance.now();
  const st=stacks3d(), nFloors=st.reduce((a,s)=>a+s.floors.reduce((b,f)=>b+(f.plat?0:f.rep),0),0), lod=LOD3==='auto'?(nFloors>3?'facade':'full'):LOD3;
  const sunOn=SUN.on;   // ☀ estudo solar: sombras projetadas (custam um passe a mais por quadro)
  // telas de alta densidade já são nítidas: dispensam antisserrilhado (caro) e ficam limitadas a 1,5×
  const cv=$('v3dC'), W=cv.clientWidth, H=cv.clientHeight, renderer=RENDERER||=new T.WebGLRenderer({canvas:cv,antialias:devicePixelRatio<1.5,powerPreference:'high-performance'});
  const PR=Math.min(1.5,devicePixelRatio), PRmove=PR>1?1:0.75; renderer.setPixelRatio(PR); renderer.setSize(W,H,false);
  renderer.shadowMap.enabled=sunOn; renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(); scene.background=new T.Color(sunOn?'#cfe0ee':'#e9eef3');
  const hemi=new T.HemisphereLight(0xffffff,0x8899aa,0.8), sun=new T.DirectionalLight(0xffffff,0.75); sun.position.set(40,80,25);
  scene.add(hemi,sun,sun.target);
  const mat=(c,o={})=>new T.MeshLambertMaterial({color:c,...o});
  const M={wall:mat(0xf3f0ea),roof:mat(0xc9ccd1),door:mat(0x9a6b43),stair:mat(0xb9a48a),glass:mat(0x7fb6e0,{transparent:true,opacity:.45,depthWrite:false}),
    floor_liso:mat(0xe9e9e9),floor_ceramica:mat(0xd6e6f2),floor_madeira:mat(0xe3c79c),floor_externo:mat(0xcadcb8)};
  const cache={}, geos=[], solids=[], bx=new T.Box3(), m4=new T.Matrix4(); let ox=0, oz=0, nU=0, calls=0, tris=0;
  // cada bloco fica onde está o pavimento de baixo dele no desenho; a origem é o canto do conjunto dos pavimentos de baixo de
  // todos os blocos (o mesmo contorno do 🗺 Marcar no mapa), e o centro desse conjunto é a âncora do mapa de satélite
  const R=(rs=>rs.length?bbox(rs.flatMap(r=>r.pts)):null)(footprintRooms()), anchor=R?{x:(R.x1-R.x0)/2,z:(R.y1-R.y0)/2}:null;
  // instancia a geometria g nos andares ys (lista de alturas)
  const place=(g,m,ys)=>{ if(!g||!ys.length) return; if(!geos.includes(g)) geos.push(g);
    const im=new T.InstancedMesh(g,m,ys.length); ys.forEach((y,i)=>{ m4.makeTranslation(ox,y,oz); im.setMatrixAt(i,m4); });
    if(sunOn&&m!==M.glass){ im.castShadow=true; im.receiveShadow=true; } scene.add(im); calls++;
    tris+=g.attributes.position.count/3*ys.length;
    ys.forEach(y=>bx.union(g.boundingBox.clone().translate(new T.Vector3(ox,y,oz)))); };
  // contornos (no plano da cena) e faixa de altura de cada trecho do prédio → mancha de sombra (site.js)
  const solid=(rs,F,y0,y1)=>{ const dx=ox, dz=oz, X=x=>F.X(x)+dx, Z=y=>F.Z(y)+dz; solids.push({rs,X,Z,y0,y1}); };   // ox/oz mudam na próxima pilha
  st.forEach(stk=>{ let y=0, prev=null;
    const base=stk.floors.map(fl=>fl.plat?[]:fl.rooms.map(room).filter(Boolean)).find(rs=>rs.length);
    if(base&&R){ const b=bbox(base.flatMap(r=>r.pts)); ox=b.x0-R.x0; oz=b.y0-R.y0; }
    // a cobertura fecha o último andar com rooms antes de uma platibanda (ou no fim da pilha)
    const roof=()=>{ if(!prev||prev.roofed) return; prev.roofed=true; place(prev.F.geos.roof,M.roof,[prev.top]); y+=prev.L; solid(prev.rs,prev.F,prev.y0,y); };
    stk.floors.forEach(fl=>{
      if(fl.plat){ if(!prev) return; roof(); const k=fl.key+'|'+prev.key, g=cache[k]||=parapetGeo(T,prev.rs,fl.plat);
        place(g,M.wall,[y]); solid(prev.rs,prev.F,y,y+fl.plat); y+=fl.plat; return; }
      const rs=fl.rooms.map(room).filter(Boolean); if(!rs.length) return;
      if(prev&&!prev.roofed) solid(prev.rs,prev.F,prev.y0,y);
      const F=cache[fl.key]||=floorGeo(T,rs,lod,fl.laje), ys=[];
      for(let i=0;i<fl.rep;i++) ys.push(y+i*F.FH);
      for(const k in F.geos) if(k!=='roof') place(F.geos[k],M[k]||M.wall,ys);
      prev={key:fl.key,rs,F,L:fl.laje,top:ys[ys.length-1],y0:y,roofed:false};
      nU+=fl.uh*fl.rep; y+=F.FH*fl.rep; });
    roof(); });
  // geometrias do cache que não entraram na cena (ex.: cobertura de andar intermediário) também são liberadas ao fechar
  Object.values(cache).forEach(F=>(F.geos?Object.values(F.geos):[F]).forEach(g=>{ if(!geos.includes(g)) geos.push(g); }));
  const gGeo=new T.PlaneGeometry(4000,4000); geos.push(gGeo);
  M.ground=mat(0xd5dccf); const ground=new T.Mesh(gGeo,M.ground); ground.rotation.x=-Math.PI/2; ground.position.y=-0.03; ground.receiveShadow=sunOn; scene.add(ground);
  // câmera em órbita; desenha só quando algo muda, em resolução menor enquanto se move
  const c=bx.isEmpty()?new T.Vector3():bx.getCenter(new T.Vector3()), size=bx.isEmpty()?10:bx.getSize(new T.Vector3()).length();
  const cam=new T.PerspectiveCamera(45,W/H,0.1,8000), O=keepCam||{th:-0.9,ph:1.1,r:size*1.6,t:c};
  let pend=false; const draw=()=>{ if(pend) return; pend=true; requestAnimationFrame(()=>{ pend=false; if(!V3||V3.scene!==scene) return;
    cam.position.set(O.t.x+O.r*Math.sin(O.ph)*Math.cos(O.th),O.t.y+O.r*Math.cos(O.ph),O.t.z+O.r*Math.sin(O.ph)*Math.sin(O.th)); cam.lookAt(O.t); renderer.render(scene,cam); }); };
  let dr=null, idle=null;
  const moving=()=>{ if(renderer.getPixelRatio()!==PRmove) renderer.setPixelRatio(PRmove); clearTimeout(idle);
    idle=setTimeout(()=>{ renderer.setPixelRatio(PR); draw(); },180); };
  cv.onpointerdown=e=>{ cv.setPointerCapture(e.pointerId); dr={x:e.clientX,y:e.clientY,pan:e.button===2||e.shiftKey}; cv.style.cursor='grabbing'; };
  cv.onpointermove=e=>{ if(!dr) return; const dx=e.clientX-dr.x, dy=e.clientY-dr.y; dr.x=e.clientX; dr.y=e.clientY;
    if(dr.pan){ const right=new T.Vector3().setFromMatrixColumn(cam.matrix,0), up=new T.Vector3().setFromMatrixColumn(cam.matrix,1), k=O.r*0.0016;
      O.t.addScaledVector(right,-dx*k).addScaledVector(up,dy*k); }
    else { O.th+=dx*0.008; O.ph=Math.min(1.55,Math.max(0.08,O.ph-dy*0.008)); } moving(); draw(); };
  cv.onpointerup=()=>{ dr=null; cv.style.cursor='grab'; };
  cv.oncontextmenu=e=>e.preventDefault();
  cv.onwheel=e=>{ e.preventDefault(); O.r=Math.min(4000,Math.max(2,O.r*(e.deltaY>0?1.12:1/1.12))); moving(); draw(); };
  V3={renderer,scene,draw,cam,geos,mats:Object.values(M),texs:[],O,T,hemi,sun,ground,box:bx,solids,anchor:anchor||{x:0,z:0},
    stats:{calls,tris:Math.round(tris),lod,ms:0}};
  site3D(V3);   // mapa, sol e mancha de sombra (site.js)
  V3.stats.ms=performance.now()-t0;
  $('v3dInfo').textContent=st.map(s=>s.name).join(' · ')+` — ${nFloors} andar(es) · ${fmt(Math.max(0,bx.max.y),2)} m`+(nU?` · ${nU} UHs`:'')+
    ` · ${LODS[lod]}${LOD3==='auto'?' (auto)':''} · ${Math.round(tris/1000)} mil triângulos · ${Math.round(V3.stats.ms)} ms`;
  draw(); }
window.addEventListener('resize',()=>{ if(!V3) return; const cv=$('v3dC'); V3.renderer.setSize(cv.clientWidth,cv.clientHeight,false); V3.cam.aspect=cv.clientWidth/cv.clientHeight; V3.cam.updateProjectionMatrix(); V3.draw(); });
$('b3d').onclick=open3D; $('v3dClose').onclick=close3D;
$('v3dLod').innerHTML=Object.entries(LODS).map(([k,v])=>`<option value="${k}">${v}</option>`).join('');
$('v3dLod').onchange=e=>{ LOD3=e.target.value; if(V3) build3D(V3.T); };
