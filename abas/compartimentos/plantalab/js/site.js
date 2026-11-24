'use strict';
// ================= local do terreno, sol, sombras e mapa =================
// S.site = {lat, lon, north, tz} (vai no projeto). north = para onde a seta do Norte aponta no desenho,
// em graus no sentido horário a partir de "para cima". Sem local definido usa Brasília só para o sol.
// SUN = preferências de visualização (não vão no projeto): painel ☀ aberto, data/hora, mapa, mancha de sombra.
const SITE_DEF={lat:-15.7939,lon:-47.8828,north:0};
const MAPS={'':'Sem mapa',gs:'Google satélite',gy:'Google híbrido',esri:'Esri satélite'};
const tileURL=(m,x,y,z)=>m==='esri'?`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`
  :`https://mt${(x+y)%4}.google.com/vt/lyrs=${m==='gy'?'y':'s'}&x=${x}&y=${y}&z=${z}`;
const SUN={on:false,date:new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10),hour:9,map:'gy',study:false,h0:8,h1:16};
try{ Object.assign(SUN,JSON.parse(localStorage.getItem('plantalab.sol')||'{}'),{on:false}); }catch(e){}
const saveSunPrefs=()=>{ try{ const {map,study,h0,h1}=SUN; localStorage.setItem('plantalab.sol',JSON.stringify({map,study,h0,h1})); }catch(e){} };
const site=()=>({...SITE_DEF,...S.site}), hasLoc=()=>S.site?.lat!=null;   // dá para ter só o norte, sem coordenadas
const siteTz=s=>s.tz??Math.round(s.lon/15);
const RAD=Math.PI/180;

// ---- coordenadas: aceita "-20.4697, -54.6201", "-20,4697 -54,6201" e 20°28'11"S 54°37'12"W (como o Google Maps copia) ----
function parseLatLon(s){ s=String(s||'').replace(/−/g,'-').trim(); if(!s) return null;
  const dms=[...s.matchAll(/(\d+(?:[.,]\d+)?)\s*°\s*(?:(\d+(?:[.,]\d+)?)\s*['′]\s*)?(?:(\d+(?:[.,]\d+)?)\s*(?:"|″|'')\s*)?([NSEWLO])/gi)];
  const n=v=>+(v||'0').replace(',','.');
  let v=dms.length===2?dms.map(m=>(n(m[1])+n(m[2])/60+n(m[3])/3600)*(/[SWO]/i.test(m[4])?-1:1)):(s.match(/-?\d+(?:[.,]\d+)?/g)||[]).map(n);
  if(v.length!==2||Math.abs(v[0])>90||Math.abs(v[1])>180) return null; return {lat:v[0],lon:v[1]}; }
const latLonTxt=s=>`${s.lat.toFixed(6)}, ${s.lon.toFixed(6)}`;
function setSite(patch){ snapshot(); S.site={...S.site,...patch}; render(); if(V3) build3D(V3.T); syncSunPanel(); }

// ---- posição do sol (algoritmo da NOAA; erro < 1°) ----
// hour = hora local (fuso tz). Devolve azimute (a partir do Norte, horário) e altura em graus, + nascer/pôr/meio-dia.
function sunPos(lat,lon,tz,date,hour){ const d=new Date(date+'T00:00:00Z'), n=Math.round((d-Date.UTC(d.getUTCFullYear(),0,1))/864e5)+1;
  const g=2*Math.PI/365*(n-1+(hour-12)/24);
  const eq=229.18*(0.000075+0.001868*Math.cos(g)-0.032077*Math.sin(g)-0.014615*Math.cos(2*g)-0.040849*Math.sin(2*g));
  const dec=0.006918-0.399912*Math.cos(g)+0.070257*Math.sin(g)-0.006758*Math.cos(2*g)+0.000907*Math.sin(2*g)-0.002697*Math.cos(3*g)+0.00148*Math.sin(3*g);
  const off=eq+4*lon-60*tz, ha=((hour*60+off)/4-180)*RAD, la=lat*RAD;
  const el=Math.asin(Math.sin(la)*Math.sin(dec)+Math.cos(la)*Math.cos(dec)*Math.cos(ha));
  const az=(Math.atan2(Math.sin(ha),Math.cos(ha)*Math.sin(la)-Math.tan(dec)*Math.cos(la))/RAD+540)%360;
  const noon=(720-off)/60, c=Math.cos(90.833*RAD)/(Math.cos(la)*Math.cos(dec))-Math.tan(la)*Math.tan(dec);
  const half=Math.abs(c)<=1?Math.acos(c)/RAD*4/60:(c<-1?12:0);
  return {az,el:el/RAD,noon,rise:noon-half,set:noon+half}; }
function sunNow(){ const s=site(); return sunPos(s.lat,s.lon,siteTz(s),SUN.date,SUN.hour); }
// direção (unitária) que aponta PARA o sol, no sistema da cena: x = direita do desenho, z = para baixo do desenho
function sunDir(az,el,north){ const a=(az+north)*RAD, c=Math.cos(el*RAD); return {x:Math.sin(a)*c,y:Math.sin(el*RAD),z:-Math.cos(a)*c}; }
const hhmm=h=>{ h=((h%24)+24)%24; let H=Math.floor(h), M=Math.round((h-H)*60); if(M===60){ H++; M=0; } return H+':'+String(M).padStart(2,'0'); };

// ================= 3D: chamado por build3D =================
function site3D(v){ const T=v.T; v.mapOn=!!(hasLoc()&&SUN.map);
  if(v.mapOn) buildMap(v);
  if(SUN.on){ const sh=v.sun.shadow; v.sun.castShadow=true; sh.mapSize.set(2048,2048); sh.bias=-0.0004; sh.normalBias=0.03; }
  if(SUN.on&&SUN.study) buildStudy(v);
  applySun(v);
  const sz=v.box.isEmpty()?10:v.box.getSize(new T.Vector3()).length(); v.cam.near=Math.max(0.1,sz/400); v.cam.updateProjectionMatrix();
  syncSunPanel(); }
// luz do sol na hora escolhida; a câmera de sombra cobre o prédio e a sombra que ele projeta
function applySun(v){ const T=v.T, b=v.box; if(b.isEmpty()) return;
  const c=b.getCenter(new T.Vector3()), R=b.getSize(new T.Vector3()).length()/2+2;
  if(!SUN.on){ v.hemi.intensity=0.8; v.sun.intensity=0.75; v.sun.position.set(c.x+40,c.y+80,c.z+25); v.sun.target.position.copy(c); return; }
  const p=sunNow(), d=sunDir(p.az,p.el,site().north||0), up=Math.max(0,d.y), H=b.max.y;
  v.hemi.intensity=0.35+0.3*Math.min(1,up*3); v.sun.intensity=up>0?0.9:0; v.sun.castShadow=up>0;
  // L = comprimento da sombra por metro de altura (limitado: sol muito baixo daria sombra quase infinita)
  const hd=Math.hypot(d.x,d.z)||1, L=up>0.05?Math.min(6,hd/d.y):0, dist=R+L*H+50, half=R+L*H/2+2, cam=v.sun.shadow.camera;
  const t=new T.Vector3(c.x-d.x/hd*L*H/2,0,c.z-d.z/hd*L*H/2);
  v.sun.target.position.copy(t); v.sun.position.set(t.x+d.x*dist,t.y+d.y*dist,t.z+d.z*dist);
  cam.left=cam.bottom=-half; cam.right=cam.top=half; cam.near=1; cam.far=2*dist+H; cam.updateProjectionMatrix();
  // foto do mapa sob luz: compensa a iluminação para não estourar nem escurecer demais
  if(v.mapMat&&v.mapMat.isMeshLambertMaterial) v.mapMat.color.setScalar(Math.min(1,1/Math.max(0.5,v.hemi.intensity+v.sun.intensity*up))); }

// ---- mapa de satélite: um mosaico de blocos (tiles) desenhado num único canvas → uma só textura e uma só malha ----
const TILE_IMG=new Map();   // url → Image (reaproveita entre aberturas do 3D)
function tileImg(url){ let im=TILE_IMG.get(url); if(im) return im;
  if(TILE_IMG.size>300) TILE_IMG.delete(TILE_IMG.keys().next().value);
  im=new Image(); im.crossOrigin='anonymous'; im.src=url; TILE_IMG.set(url,im); return im; }
function buildMap(v){ const T=v.T, s=site(), b=v.box;
  const size=b.isEmpty()?30:Math.max(b.max.x-b.min.x,b.max.z-b.min.z), Rm=Math.min(1500,Math.max(250,size*3));
  const cosL=Math.cos(s.lat*RAD), tileM=z=>40075016.686*cosL/2**z;
  let z=19; while(z>12&&Math.ceil(2*Rm/tileM(z))+1>8) z--;
  const N=2**z, fx=(s.lon+180)/360*N, fy=(1-Math.log(Math.tan(s.lat*RAD)+1/Math.cos(s.lat*RAD))/Math.PI)/2*N;
  const n=Math.min(8,Math.ceil(2*Rm/tileM(z))+1), tx0=Math.floor(fx-n/2), ty0=Math.floor(fy-n/2), tm=tileM(z);
  const cv=document.createElement('canvas'); cv.width=cv.height=n*256; const ctx=cv.getContext('2d'); ctx.fillStyle='#c9cfc4'; ctx.fillRect(0,0,cv.width,cv.height);
  const tex=new T.CanvasTexture(cv); tex.anisotropy=Math.min(8,v.renderer.capabilities.getMaxAnisotropy()); v.texs.push(tex);
  const mat=SUN.on?new T.MeshLambertMaterial({map:tex}):new T.MeshBasicMaterial({map:tex}); v.mats.push(mat); v.mapMat=mat;
  const geo=new T.PlaneGeometry(n*tm,n*tm); v.geos.push(geo);
  const mesh=new T.Mesh(geo,mat); mesh.rotation.x=-Math.PI/2; mesh.position.set((tx0+n/2-fx)*tm,0,(ty0+n/2-fy)*tm); mesh.receiveShadow=SUN.on;
  const grp=new T.Group(); grp.add(mesh); grp.position.set(v.anchor.x,-0.08,v.anchor.z); grp.rotation.y=-(s.north||0)*RAD; v.scene.add(grp);
  v.ground.visible=false;
  let pend=0; const put=(im,i,j)=>{ ctx.drawImage(im,i*256,j*256); tex.needsUpdate=true; if(!pend) pend=requestAnimationFrame(()=>{ pend=0; v.draw(); }); };
  for(let j=0;j<n;j++) for(let i=0;i<n;i++){ const im=tileImg(tileURL(SUN.map,tx0+i,ty0+j,z));
    if(im.complete&&im.naturalWidth) put(im,i,j); else im.addEventListener('load',()=>{ if(V3===v) put(im,i,j); },{once:true}); }
  v.mapInfo=`${MAPS[SUN.map]} · zoom ${z}`; }

// ---- mancha de sombra: horas de sombra no chão entre h0 e h1 (passo de 30 min) ----
// A sombra de um prisma vertical (contorno P, de y0 a y1) no chão = P deslocado de v·y0 ∪ P deslocado de v·y1 ∪ faixas varridas
// por cada aresta. Cada horário é pintado de uma vez (um único fill = união) somando no acumulador; depois as contagens viram cores.
const STUDY_COLORS=[[255,236,153],[253,190,95],[240,120,70],[200,60,90],[120,40,130],[60,30,110]];
function buildStudy(v){ const T=v.T, s=site(), tz=siteTz(s), N0=s.north||0, step=0.5, hs=[];
  for(let h=SUN.h0;h<=SUN.h1+1e-6;h+=step){ const p=sunPos(s.lat,s.lon,tz,SUN.date,h); if(p.el>2) hs.push(sunDir(p.az,p.el,N0)); }
  if(!hs.length||!v.solids.length) return;
  const Hmax=Math.max(...v.solids.map(o=>o.y1)), maxL=Math.min(5,Math.max(...hs.map(d=>Math.hypot(d.x,d.z)/d.y)));
  const b=v.box, pad=Hmax*maxL+2, x0=b.min.x-pad, z0=b.min.z-pad, W=b.max.x-b.min.x+2*pad, D=b.max.z-b.min.z+2*pad;
  const res=Math.max(0.2,Math.max(W,D)/1024), cw=Math.ceil(W/res), ch=Math.ceil(D/res);
  const acc=document.createElement('canvas'); acc.width=cw; acc.height=ch; const K=acc.getContext('2d',{willReadFrequently:true}), k=Math.floor(255/hs.length);   // canvas na CPU: ler os pixels de volta sai barato
  K.fillStyle=`rgb(${k},${k},${k})`; K.globalCompositeOperation='lighter';   // cada pixel coberto soma k uma vez por horário
  // por trecho: contornos dos cômodos (topo/base) e só as arestas de fachada (as internas ficam dentro da sombra)
  const sol=v.solids.map(o=>({y0:o.y0,y1:o.y1,polys:o.rs.map(r=>r.pts.map(p=>[(o.X(p.x)-x0)/res,(o.Z(p.y)-z0)/res])),
    segs:o.rs.flatMap(r=>r.pts.flatMap((_,i)=>{ const e=edge(r,i); return exteriorSpans(r,e,o.rs).map(([s0,s1])=>
      [s0,s1].map(s=>[(o.X(e.a.x+e.ux*s)-x0)/res,(o.Z(e.a.y+e.uy*s)-z0)/res])); }))}));
  // tudo num caminho só, com todas as figuras no mesmo sentido → um único fill = união (regra nonzero)
  const add=pts=>{ let s=0; for(let i=0;i<pts.length;i++){ const p=pts[i], q=pts[(i+1)%pts.length]; s+=p[0]*q[1]-q[0]*p[1]; }
    if(s<0) pts=pts.slice().reverse(); pts.forEach(([x,y],i)=>i?K.lineTo(x,y):K.moveTo(x,y)); K.closePath(); };
  hs.forEach(d=>{ const vx=-d.x/d.y, vz=-d.z/d.y; K.beginPath();
    sol.forEach(o=>{ const sh=(pt,y)=>[pt[0]+vx*y/res,pt[1]+vz*y/res];
      o.polys.forEach(poly=>{ add(poly.map(p=>sh(p,o.y1))); if(o.y0>0) add(poly.map(p=>sh(p,o.y0))); });
      o.segs.forEach(([a,b])=>add([sh(a,o.y0),sh(b,o.y0),sh(b,o.y1),sh(a,o.y1)])); });
    K.fill(); });
  // contagem → cor (poucas horas = amarelo claro … muitas = roxo)
  const img=K.getImageData(0,0,cw,ch), px=img.data, nH=hs.length;
  for(let i=0;i<px.length;i+=4){ const cnt=Math.round(px[i]/k); if(!cnt){ px[i+3]=0; continue; }
    const f=Math.min(1,cnt/nH)*(STUDY_COLORS.length-1), i0=Math.floor(f), i1=Math.min(STUDY_COLORS.length-1,i0+1), t=f-i0;
    for(let c=0;c<3;c++) px[i+c]=STUDY_COLORS[i0][c]*(1-t)+STUDY_COLORS[i1][c]*t; px[i+3]=150+70*Math.min(1,cnt/nH); }
  K.putImageData(img,0,0);
  const tex=new T.CanvasTexture(acc); v.texs.push(tex);
  const mat=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}); v.mats.push(mat);
  const geo=new T.PlaneGeometry(cw*res,ch*res); v.geos.push(geo);
  const mesh=new T.Mesh(geo,mat); mesh.rotation.x=-Math.PI/2; mesh.position.set(x0+cw*res/2,0.02,z0+ch*res/2); mesh.renderOrder=1; v.scene.add(mesh);
  v.studyInfo={n:nH,step}; }

// ================= painel ☀ (dentro do 3D) =================
function openSun(on=!SUN.on){ SUN.on=on; $('v3dSun').hidden=!on; $('bSun').classList.toggle('on',on); stopPlay(); syncSunPanel(); if(V3) build3D(V3.T); }
function syncSunPanel(){ if($('v3dSun').hidden) return; const s=site(), p=sunNow();
  $('sLoc').value=hasLoc()?latLonTxt(S.site):''; $('sNorth').value=s.north||0; $('sDate').value=SUN.date; $('sHour').value=SUN.hour; $('sMap').value=SUN.map;
  $('sStudy').checked=SUN.study; $('sH0').value=SUN.h0; $('sH1').value=SUN.h1;
  $('sHourT').textContent=hhmm(SUN.hour);
  const dark=p.el<=0, warn=hasLoc()?'':'⚠ local não definido (usando Brasília) — cole as coordenadas do terreno · ';
  $('sInfo').innerHTML=warn+(dark?'🌙 sol abaixo do horizonte':`☀ azimute <b>${Math.round(p.az)}°</b> · altura <b>${Math.round(p.el)}°</b>`)+
    ` · nascer ${hhmm(p.rise)} · meio-dia solar ${hhmm(p.noon)} · pôr ${hhmm(p.set)} · fuso UTC${siteTz(s)>=0?'+':''}${siteTz(s)}`+
    (V3&&V3.mapInfo?` · 🗺 ${V3.mapInfo}`:'')+
    (SUN.study?`<div class="studyLeg"><span>mancha: horas de sombra ${hhmm(SUN.h0)}–${hhmm(SUN.h1)}</span><i></i><span>pouca → muita</span></div>`:''); }
function setHour(h){ SUN.hour=Math.round(h*4)/4; if(V3){ applySun(V3); V3.draw(); } syncSunPanel(); }
let PLAY=null;
function stopPlay(){ if(PLAY){ cancelAnimationFrame(PLAY); PLAY=null; } $('sPlay').textContent='▶ Dia'; }
function playDay(){ if(PLAY) return stopPlay(); const p=sunNow(), a=Math.max(5,p.rise), b=Math.min(19,p.set); let t0=null;
  $('sPlay').textContent='⏸'; const f=ts=>{ t0??=ts; const k=(ts-t0)/8000; if(k>=1){ setHour(b); return stopPlay(); }
    setHour(a+(b-a)*k); PLAY=requestAnimationFrame(f); }; PLAY=requestAnimationFrame(f); }
$('bSun').onclick=()=>openSun(); $('sPick').onclick=()=>openMapPick();
$('sLoc').onchange=e=>{ const v=parseLatLon(e.target.value); if(!v){ e.target.classList.add('bad'); return; } e.target.classList.remove('bad'); setSite(v); };
$('sNorth').onchange=e=>setSite({north:((+e.target.value%360)+360)%360});
$('sMap').onchange=e=>{ SUN.map=e.target.value; saveSunPrefs(); if(V3) build3D(V3.T); };
$('sDate').onchange=e=>{ if(!e.target.value) return; SUN.date=e.target.value; if(V3&&SUN.study) build3D(V3.T); else setHour(SUN.hour); };
$('sHour').oninput=e=>setHour(+e.target.value);
$('sPlay').onclick=playDay;
$('sStudy').onchange=e=>{ SUN.study=e.target.checked; saveSunPrefs(); if(V3) build3D(V3.T); };
['sH0','sH1'].forEach(id=>$(id).onchange=()=>{ SUN.h0=Math.max(4,Math.min(+$('sH0').value||8,20)); SUN.h1=Math.max(SUN.h0+0.5,Math.min(+$('sH1').value||16,21)); saveSunPrefs(); if(V3&&SUN.study) build3D(V3.T); else syncSunPanel(); });
document.querySelectorAll('#v3dSun [data-d]').forEach(bt=>bt.onclick=()=>{ SUN.date=SUN.date.slice(0,4)+'-'+bt.dataset.d; $('sDate').value=SUN.date; $('sDate').onchange({target:$('sDate')}); });
$('sMap').innerHTML=Object.entries(MAPS).map(([k,v])=>`<option value="${k}">${v}</option>`).join('');

// ================= 2D: rosa dos ventos e local no painel Geral =================
function renderCompass(){ const c=$('north'); if(!c) return; c.hidden=!S.rooms.length; c.firstElementChild.style.transform=`rotate(${site().north||0}deg)`;
  c.title=`Norte: ${Math.round(site().north||0)}° (clique para marcar no mapa)`+(hasLoc()?`\nLocal: ${latLonTxt(S.site)}`:'\nLocal não definido'); }
$('north').onclick=()=>openMapPick();
function siteSection(){ const s=site(), loc=hasLoc();
  return `<h4>📍 Local e norte</h4>
  <button class="btn act on" id="gPick" style="margin-top:4px">🗺 Marcar no mapa (local e norte)</button>
  <label>ou cole as coordenadas</label>
  <input id="gLoc" placeholder="-20.4697, -54.6201" value="${loc?latLonTxt(s):''}">
  <div class="row"><div><label title="Para onde aponta o Norte no desenho, em graus no sentido horário (0 = para cima)">Norte (°)</label><input id="gNorth" type="number" step="1" value="${Math.round(s.north||0)}"></div>
  <div><label title="Fuso horário (Brasília = −3; MS/MT = −4)">Fuso UTC</label><input id="gTz" type="number" step="1" value="${siteTz(s)}"></div></div>
  ${loc?`<a class="small" target="_blank" rel="noopener" href="https://www.google.com/maps/@${s.lat},${s.lon},120m/data=!3m1!1e3">abrir no Google Maps ›</a>`:''}
  <button class="btn act" id="gSun">☀ Sol, sombras e mapa no 3D</button>`; }
function bindSite(){ if(!$('gLoc')) return;
  $('gLoc').onchange=e=>{ const v=parseLatLon(e.target.value); if(!v){ e.target.classList.add('bad'); return; } setSite(v); };
  $('gNorth').onchange=e=>setSite({north:((+e.target.value%360)+360)%360});
  $('gTz').onchange=e=>setSite({tz:Math.round(+e.target.value)});
  $('gPick').onclick=openMapPick;
  $('gSun').onclick=async()=>{ await open3D(); if(!SUN.on) openSun(true); }; }
