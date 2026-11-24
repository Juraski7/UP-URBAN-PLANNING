'use strict';
// ================= 🗺 marcar o local no mapa =================
// Mapa de satélite (Leaflet, mesma versão do UP_URBAN_PLANNING) com o contorno do prédio por cima:
// clicar no mapa ou arrastar o contorno posiciona; arrastar a alça ⟳ gira (= define o norte). "Usar este local" grava S.site.
// Leaflet vem de lib/ (carregado só ao abrir), com o CDN como reserva.
let LEAF_P=null, MP=null;
function loadLeaflet(){ return LEAF_P||=new Promise((res,rej)=>{
  const css=(href)=>{ const l=document.createElement('link'); l.rel='stylesheet'; l.href=href; document.head.appendChild(l); };
  const js=(src,next)=>{ const s=document.createElement('script'); s.src=src; s.onload=()=>res(window.L); s.onerror=next; document.head.appendChild(s); };
  css('lib/leaflet.css');
  js('lib/leaflet.js',()=>{ css('https://unpkg.com/leaflet@1.9.4/dist/leaflet.css');
    js('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',()=>{ LEAF_P=null; rej(new Error('Não foi possível carregar o mapa (Leaflet).')); }); }); }); }

// contorno de referência = pavimento de baixo de cada bloco (onde o 3D põe cada prédio; o centro do conjunto é a âncora), senão a planta toda
function footprintRooms(){ const keep=sel; sel=null; const st=stacks3d(); sel=keep;
  const rs=st.flatMap(s=>s.floors.map(f=>f.plat?[]:f.rooms.map(room).filter(Boolean)).find(x=>x.length)||[]);
  return rs.length?rs:S.rooms; }
// metros no desenho (relativos ao centro) → lat/lon, com o norte do desenho girado de north graus
const M_DEG=111320;
function drawToLL(c,north,dx,dy){ const t=north*RAD, e=dx*Math.cos(t)+dy*Math.sin(t), n=dx*Math.sin(t)-dy*Math.cos(t);
  return [c.lat+n/M_DEG,c.lon+e/(M_DEG*Math.cos(c.lat*RAD))]; }
const llDist=(a,b)=>({e:(b.lng-a.lon)*M_DEG*Math.cos(a.lat*RAD),n:(b.lat-a.lat)*M_DEG});

async function openMapPick(){ $('mapPick').hidden=false; $('mpInfo').textContent='carregando o mapa…';
  let L; try{ L=await loadLeaflet(); }catch(e){ $('mpInfo').textContent=e.message+' Verifique a internet.'; return; }
  const s=site(), rs=footprintRooms(), bb=rs.length?bbox(rs.flatMap(r=>r.pts)):{x0:0,y0:0,x1:0,y1:0};
  const cx=(bb.x0+bb.x1)/2, cy=(bb.y0+bb.y1)/2, R=Math.max(8,Math.hypot(bb.x1-bb.x0,bb.y1-bb.y0)/2+6);
  // estado em edição (só vai para o projeto ao confirmar)
  MP={...(MP||{}),c:hasLoc()?{lat:s.lat,lon:s.lon}:{lat:-20.4697,lon:-54.6201},north:s.north||0,rs,cx,cy,R};
  if(!MP.map){ const map=MP.map=L.map('mpMap',{zoomControl:true,zoomSnap:0.5,maxZoom:21});
    MP.layers={gy:L.tileLayer('https://{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',{subdomains:['mt0','mt1','mt2','mt3'],maxZoom:21,maxNativeZoom:20,attribution:'© Google'}),
      gs:L.tileLayer('https://{s}.google.com/vt/lyrs=s&x={x}&y={y}&z={z}',{subdomains:['mt0','mt1','mt2','mt3'],maxZoom:21,maxNativeZoom:20,attribution:'© Google'}),
      esri:L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:21,maxNativeZoom:19,attribution:'© Esri'})};
    MP.shape=L.polygon([],{color:'#ffd43b',weight:2,fillColor:'#ffd43b',fillOpacity:.35,bubblingMouseEvents:false}).addTo(map);
    MP.axis=L.polyline([],{color:'#fff',weight:2,dashArray:'6 5',interactive:false}).addTo(map);
    MP.rot=L.marker([0,0],{draggable:true,icon:L.divIcon({className:'mpRot',html:'⟳',iconSize:[30,30]}),title:'Arraste para girar (Shift = de 15 em 15°)'}).addTo(map);
    MP.ctr=L.marker([0,0],{draggable:true,icon:L.divIcon({className:'mpCtr',html:'✥',iconSize:[26,26]}),title:'Arraste para mover'}).addTo(map);
    map.on('click',e=>{ MP.c={lat:e.latlng.lat,lon:e.latlng.lng}; mpDraw(); });
    MP.ctr.on('drag',e=>{ const p=e.target.getLatLng(); MP.c={lat:p.lat,lon:p.lng}; mpDraw(true); });
    MP.rot.on('drag',e=>{ const d=llDist(MP.c,e.target.getLatLng()); let b=Math.atan2(d.e,d.n)/RAD;   // rumo da alça = "para cima" do desenho
      if(e.originalEvent&&e.originalEvent.shiftKey) b=Math.round(b/15)*15; MP.north=((-b%360)+360)%360; mpDraw(false,true); });
    MP.rot.on('dragend',()=>mpDraw());
    // arrastar o próprio contorno também move
    MP.shape.on('mousedown',e=>{ map.dragging.disable(); const a=e.latlng, c0={...MP.c};
      const mv=ev=>{ MP.c={lat:c0.lat+ev.latlng.lat-a.lat,lon:c0.lon+ev.latlng.lng-a.lng}; mpDraw(); };
      map.on('mousemove',mv); map.once('mouseup',()=>{ map.off('mousemove',mv); map.dragging.enable(); }); });
  }
  mpLayer(SUN.map||'gy'); $('mpLayer').value=MP.layerKey;
  setTimeout(()=>{ MP.map.invalidateSize(); MP.map.setView([MP.c.lat,MP.c.lon],hasLoc()?19:(MP.zoomed?MP.map.getZoom():13)); mpDraw(); },0);
  $('mpQ').value=''; $('mpRes').hidden=true; $('mpQ').focus(); }
function mpLayer(k){ if(!MP.layers[k]) k='gy'; Object.values(MP.layers).forEach(l=>MP.map.removeLayer(l)); MP.layers[k].addTo(MP.map); MP.layerKey=k; }
// redesenha contorno, eixo e alças; skipCtr/skipRot: não mexe no marcador que está sendo arrastado
function mpDraw(skipCtr,skipRot){ const {c,north,rs,cx,cy,R}=MP, ll=(x,y)=>drawToLL(c,north,x-cx,y-cy);
  MP.shape.setLatLngs(rs.map(r=>[r.pts.map(p=>ll(p.x,p.y))]));   // [[anel]] por cômodo = multipolígono (não buraco)
  const top=ll(cx,cy-R); MP.axis.setLatLngs([[c.lat,c.lon],top]);
  if(!skipCtr) MP.ctr.setLatLng([c.lat,c.lon]); if(!skipRot) MP.rot.setLatLng(top);
  $('mpNorth').value=Math.round(north);
  $('mpInfo').innerHTML=`📍 <b>${c.lat.toFixed(6)}, ${c.lon.toFixed(6)}</b> · Norte ${Math.round(north)}° · `+
    (rs.length?'clique no mapa ou arraste o contorno para posicionar, ⟳ para girar':'clique no mapa para marcar o terreno'); }
function closeMapPick(){ $('mapPick').hidden=true; }
function useMapPick(){ if(!MP) return; setSite({lat:+MP.c.lat.toFixed(7),lon:+MP.c.lon.toFixed(7),north:Math.round(MP.north*10)/10}); closeMapPick(); }
// busca: coordenadas coladas ou endereço (OpenStreetMap Nominatim)
async function mpSearch(){ const q=$('mpQ').value.trim(); if(!q||!MP||!MP.map) return; const ll=parseLatLon(q), box=$('mpRes');
  if(ll){ MP.c={lat:ll.lat,lon:ll.lon}; MP.map.setView([ll.lat,ll.lon],19); mpDraw(); box.hidden=true; return; }
  box.hidden=false; box.innerHTML='<div class="small">buscando…</div>';
  try{ const r=await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=6&accept-language=pt-BR&q='+encodeURIComponent(q)); const js=await r.json();
    box.innerHTML=js.length?js.map((x,i)=>`<button data-i="${i}">${esc(x.display_name)}</button>`).join(''):'<div class="small">Nada encontrado. Tente rua, número e cidade.</div>';
    box.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{ const x=js[+b.dataset.i]; MP.c={lat:+x.lat,lon:+x.lon}; MP.zoomed=true; MP.map.setView([MP.c.lat,MP.c.lon],18); mpDraw(); box.hidden=true; });
  }catch(e){ box.innerHTML='<div class="small">Busca indisponível (sem internet?). Navegue no mapa e clique no terreno.</div>'; } }
$('mpQ').onkeydown=e=>{ if(e.key==='Enter'){ e.preventDefault(); mpSearch(); } };
$('mpGo').onclick=mpSearch;
$('mpLayer').onchange=e=>mpLayer(e.target.value);
$('mpNorth').onchange=e=>{ if(!MP) return; MP.north=((+e.target.value%360)+360)%360; mpDraw(); };
document.querySelectorAll('#mapPick [data-rot]').forEach(b=>b.onclick=()=>{ if(!MP) return; MP.north=((MP.north+ +b.dataset.rot)%360+360)%360; mpDraw(); });
$('mpOk').onclick=useMapPick; $('mpCancel').onclick=closeMapPick;
$('mapPick').onclick=e=>{ if(e.target===$('mapPick')) closeMapPick(); };
