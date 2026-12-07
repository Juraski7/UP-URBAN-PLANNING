'use strict';
// ================= state =================
let S = {rooms:[],openings:[],units:[],floors:[],stairs:[],dims:[],blocks:[],site:null,modelos:{},modeloAtivo:{}};   // units = UHs, floors = pavimentos, dims = cotas, blocks = blocos/torres, site = local (lat, lon, norte)
let undoStack=[], redoStack=[];
let tool='select', sel=null;                 // sel: {kind:'room'|'opening'|'unit'|'pav'|'stair'|'dim', id} | {kind:'rooms', ids}
let UHVIEW=false;                            // 🎨 pinta as UHs pela tipologia no desenho
let view={x:80,y:60,z:1};
let drag=null, draft=null, numBuf='', mouseW={x:0,y:0}, measure=null;
let uidN=1;
const $=id=>document.getElementById(id);
const svg=$('svg'), world=$('world'), NS='http://www.w3.org/2000/svg';

// desfazer: até 100 passos e até ~60 MB de texto (planta grande: cada passo guarda o projeto inteiro)
const UNDO_MAX_BYTES=60e6, undoBytes=()=>undoStack.reduce((a,s)=>a+s.length,0);
function snapshot(){ undoStack.push(JSON.stringify(S)); while(undoStack.length>100||(undoStack.length>1&&undoBytes()>UNDO_MAX_BYTES)) undoStack.shift(); redoStack=[]; }
function undo(){ if(!undoStack.length) return; redoStack.push(JSON.stringify(S)); S=JSON.parse(undoStack.pop()); validateSel(); render(); }
function redo(){ if(!redoStack.length) return; undoStack.push(JSON.stringify(S)); S=JSON.parse(redoStack.pop()); validateSel(); render(); }
function validateSel(){ if(!sel) return; const k=sel.kind;
  if(k==='rooms'){ sel.ids=sel.ids.filter(id=>room(id)); if(sel.ids.length<2) sel=sel.ids.length?{kind:'room',id:sel.ids[0]}:null; return; }
  if(!({room,opening:op,unit,pav,stair:stairO,dim:cota,block:blk}[k](sel.id))) sel=null; }
const sn=v=>SNAP?Math.round(v/SNAP)*SNAP:v;
const r3=v=>Math.round(v*1000)/1000;
// MODELOS de porta/janela: vários por tipo, com nome. S.modelos[tipo] = [{ id, nome, w, ht, sill, vent, dp, leaves }];
// S.modeloAtivo[tipo] = id do modelo com que as novas nascem. Vão no projeto e numa biblioteca deste navegador (um projeto
// novo começa com ela). O "padrão" das versões anteriores (S.padroes) vira o modelo "Padrão", ativo.
const CAMPOS_MODELO=['w','ht','sill','ilum','vent','dp','leaves'];
const camposModelo=o=>Object.fromEntries(CAMPOS_MODELO.filter(k=>o[k]!=null&&o[k]!=='').map(k=>[k,o[k]]));
const BIBLIOTECA_MODELOS='plantalab.modelos';
function bibliotecaModelos(){ try{ return JSON.parse(localStorage.getItem(BIBLIOTECA_MODELOS)||'{}'); }catch(e){ return {}; } }
function guardarNaBiblioteca(){ try{ localStorage.setItem(BIBLIOTECA_MODELOS,JSON.stringify(S.modelos||{})); }catch(e){} }
const modelosDe=t=>(S.modelos||{})[t]||[];
const modeloAtivo=t=>modelosDe(t).find(m=>m.id===(S.modeloAtivo||{})[t])||null;
const camposDoModeloAtivo=t=>{ const m=modeloAtivo(t); return m?camposModelo(m):{}; };
const modeloIgual=o=>modelosDe(o.type).find(m=>JSON.stringify(camposModelo(m))===JSON.stringify(camposModelo(o)))||null;
const nomeSugeridoModelo=o=>`${(OPEN_DEF[o.type]||OPEN_DEF.door).name} ${fmt(o.w)} × ${fmt(o.ht??(OPEN_DEF[o.type]||OPEN_DEF.door).ht)}${o.type==='window'&&o.vent?` (${o.vent})`:''}`;
function salvarModelo(o,nome){ snapshot(); const m={id:nid(),nome:String(nome||'').trim()||nomeSugeridoModelo(o),...camposModelo(o)};
  S.modelos={...(S.modelos||{}),[o.type]:[...modelosDe(o.type),m]}; guardarNaBiblioteca(); render(); return m; }
function aplicarModelo(o,id){ const m=modelosDe(o.type).find(x=>x.id===id); if(!m) return; snapshot();
  CAMPOS_MODELO.forEach(k=>{ if(k in m) o[k]=m[k]; else if(k!=='w'&&k!=='ht') delete o[k]; }); clampT(o); render(); }
function definirModeloAtivo(t,id){ snapshot(); S.modeloAtivo={...(S.modeloAtivo||{}),[t]:id||null}; render(); }
function excluirModelo(t,id){ snapshot(); S.modelos={...(S.modelos||{}),[t]:modelosDe(t).filter(m=>m.id!==id)};
  if((S.modeloAtivo||{})[t]===id) S.modeloAtivo={...S.modeloAtivo,[t]:null}; guardarNaBiblioteca(); render(); }
function migrarPadroes(o){ if(o.modelos||!o.padroes) return;
  Object.entries(o.padroes).forEach(([t,p])=>{ if(!p||!Object.keys(p).length) return; const id=nid();
    S.modelos={...S.modelos,[t]:[...modelosDe(t),{id,nome:'Padrão',...p}]}; S.modeloAtivo={...S.modeloAtivo,[t]:id}; }); }
// áreas de iluminação e de ventilação de portas e janelas: em m² ("0,60") ou em % da abertura ("50%"). Janela sem
// iluminação informada: toda a janela; porta sem iluminação: porta cega (0). Ventilação vazia: nenhuma.
const areaTotalAbertura=o=>o.w*(o.ht??(OPEN_DEF[o.type]||OPEN_DEF.door).ht);
function areaDaAbertura(txt,o){ const t=String(txt??'').trim(); if(!t) return null; const pct=t.includes('%'), n=t.replace(/m\s*[²2]/gi,'').replace(/[^\d.,]/g,'');
  const v=n?parseFloat(n.replace(/\.(?=\d{3}(\D|$))/g,'').replace(',','.')):NaN; if(!Number.isFinite(v)||v<0) return NaN;
  return pct?areaTotalAbertura(o)*v/100:v; }
const ventM2=o=>areaDaAbertura(o.vent,o);
const textoArea=v=>Number.isNaN(v)?'não entendi: use m² (0,60) ou % (50%)':null;
const ventTxt=o=>{ const v=ventM2(o); return v==null?'':textoArea(v)||`= ${fmt(v)} m² de ${fmt(areaTotalAbertura(o))} m²`; };
const ilumTxt=o=>{ const v=areaDaAbertura(o.ilum,o); return v==null?(o.type==='window'?`toda a janela: ${fmt(areaTotalAbertura(o))} m²`:'porta cega: sem iluminação')
  :textoArea(v)||`= ${fmt(v)} m² de ${fmt(areaTotalAbertura(o))} m²`; };
const nid=()=>'i'+(uidN++)+Math.random().toString(36).slice(2,6);
const fmt=(v,d=2)=>v.toFixed(d).replace('.',',');
const room=id=>_idx?_idx.rooms.get(id):S.rooms.find(r=>r.id===id);
const op=id=>S.openings.find(o=>o.id===id);
const unit=id=>_idx?_idx.units.get(id):S.units.find(u=>u.id===id);
const pav=id=>_idx?_idx.pavs.get(id):S.floors.find(p=>p.id===id);
const stairO=id=>S.stairs.find(s=>s.id===id);
const cota=id=>S.dims.find(d=>d.id===id);
// ---- índice cômodo -> UH -> pavimento: montado uma vez por redesenho (render e renderAll, em comIndices); fora dele,
// _idx é null e vale a busca nas listas, que sempre vê o estado atual. Quem mudar S dentro de comIndices precisa refazer o índice ----
let _idx=null;
function indicesGrupos(){ const rooms=new Map(), units=new Map(), pavs=new Map(), unitDe=new Map(), pavDe=new Map(), pavComum=new Map();
  S.rooms.forEach(r=>rooms.set(r.id,r));
  S.units.forEach(u=>{ units.set(u.id,u); u.rooms.forEach(id=>unitDe.set(id,u)); });
  S.floors.forEach(p=>{ pavs.set(p.id,p); p.units.forEach(id=>pavDe.set(id,p)); (p.common||[]).forEach(id=>pavComum.set(id,p)); });
  const ids=comodosDentro(); return {rooms,units,pavs,unitDe,pavDe,pavComum,dentro:ids?new Set(ids):null}; }
function comIndices(fn){ const tinha=_idx; _idx=indicesGrupos(); try{ return fn(); } finally{ _idx=tinha; } }
const unitOf=rid=>_idx?_idx.unitDe.get(rid):S.units.find(u=>u.rooms.includes(rid));
const pavOf=uid=>_idx?_idx.pavDe.get(uid):S.floors.find(p=>p.units.includes(uid));
const unitColor=u=>UH_COLORS[Math.max(0,S.units.indexOf(u))%UH_COLORS.length];
const roomsArea=ids=>ids.reduce((a,id)=>{const r=room(id); return a+(r?aUtil(r):0);},0);
const unitArea=u=>roomsArea(u.rooms);
const pavArea=p=>p.units.reduce((a,id)=>{const u=unit(id); return a+(u?unitArea(u):0);},0)+roomsArea(p.common||[]);
function selRoomIds(){ if(!sel) return [];
  if(sel.kind==='room') return [sel.id]; if(sel.kind==='rooms') return sel.ids;
  if(sel.kind==='unit'){ const u=unit(sel.id); return u?u.rooms:[]; }
  if(sel.kind==='pav'){ const p=pav(sel.id); return p?pavRooms(p):[]; }
  if(sel.kind==='block'){ const b=blk(sel.id); return b?b.floors.map(pav).filter(Boolean).flatMap(pavRooms):[]; }
  return []; }
// remove referências a cômodos/UHs que não existem mais
// ---- bloco/torre: pavimentos empilhados (floors[0] = de baixo); numeração das UHs = andar×100 + posição ----
const UH_TYPOS=['Canto','Meio','Cobertura','Garden','Studio'];
const TYPO_COLORS={Canto:'#e8712c',Meio:'#2b7de9',Cobertura:'#9b51e0',Garden:'#14a37f',Studio:'#d6336c'};
const TYPO_EXTRA=['#b08900','#0ca5b0','#5c6ac4','#c0562a'];
// cor fixa por tipologia; tipologias novas pegam uma cor estável a partir do nome
function typoColor(t){ if(!t||t==='Sem tipologia') return '#9aa3ad'; if(TYPO_COLORS[t]) return TYPO_COLORS[t];
  let h=0; for(const ch of t) h=(h*31+ch.charCodeAt(0))>>>0; return TYPO_EXTRA[h%TYPO_EXTRA.length]; }
const allTypos=()=>[...new Set([...UH_TYPOS,...S.units.map(u=>u.typo).filter(Boolean)])];
// UH entra num pavimento (sai de qualquer outro); pid vazio = sem pavimento
function setUnitPav(uid,pid){ S.floors.forEach(p=>p.units=p.units.filter(id=>id!==uid)); const p=pav(pid); if(p) p.units.push(uid); }
const blk=id=>S.blocks.find(b=>b.id===id);
const blockOf=pid=>S.blocks.find(b=>b.floors.includes(pid));
// a platibanda fica no bloco mas não é andar (não conta na numeração nem no total de andares)
const isPlat=p=>!!p&&p.type==='Platibanda';
function pavLevels(p){ const b=blockOf(p.id); if(!b||isPlat(p)) return null; let a=b.start??1;
  for(const id of b.floors){ const q=pav(id); if(!q||isPlat(q)) continue; const n=q.rep||1; if(id===p.id) return [a,a+n-1]; a+=n; } return null; }
// alturas (m): cada andar = pé-direito (o maior dos cômodos) + laje, de piso a piso; a cobertura fica no topo da laje do último
// andar (T+3 com 2,70 m de piso a piso: cobertura a 10,80 m); a platibanda vai por cima
const pavLaje=p=>p.laje??LAJE;
// pé-direito do pavimento: o maior dos cômodos; sem cômodos, o digitado no pavimento (p.pd)
function pavPD(p){ let h=0; pavRooms(p).forEach(id=>{ const r=room(id); if(r) h=Math.max(h,r.h||2.8); }); return h||p.pd||2.8; }
// muda o pé-direito do pavimento: guarda no pavimento e põe em todos os cômodos dele
function mudarPavPD(p,v){ if(!(v>=1)) return; p.pd=r3(v); pavRooms(p).forEach(id=>{ const r=room(id); if(r) r.h=r3(v); }); }
const pavStride=p=>isPlat(p)?(p.hp??PLAT_H):pavLaje(p)+pavPD(p);
function blockHeight(b){ const ps=b.floors.map(pav).filter(Boolean); let h=0, top=null, plat=0;
  ps.forEach(p=>{ if(isPlat(p)) plat+=p.hp??PLAT_H; else { h+=pavStride(p)*(p.rep||1); top=p; } });
  const roof=top?h:0; return {roof,total:roof+plat}; }
const lvTxt=lv=>lv?(lv[0]===lv[1]?`${lv[0]}º`:`${lv[0]}º–${lv[1]}º`):'';
function unitNums(u){ const p=pavOf(u.id); if(!p) return null; const pos=p.units.indexOf(u.id)+1, lv=pavLevels(p);
  if(!lv) return {txt:'x'+String(pos).padStart(2,'0'),list:[]};
  const list=[]; for(let a=lv[0];a<=lv[1];a++) list.push(a*100+pos);
  return {txt:list.length>1?`${list[0]}…${list[list.length-1]}`:String(list[0]),list}; }
// UHs do andar: as desenhadas; pavimento só do BLOCO (passos.js): o número digitado para o bloco
const uhsDoPav=p=>p.units.length||(p.gen&&p.gen.bloco?p.gen.uhs||0:0);
const pavRooms=p=>[...p.units.flatMap(id=>(unit(id)||{rooms:[]}).rooms),...(p.common||[])];
function typoCount(us,mult=1){ const m={}; us.forEach(u=>{ const k=u.typo||'Sem tipologia'; m[k]=(m[k]||0)+mult; }); return m; }
const typoTxt=m=>Object.entries(m).map(([k,v])=>`${v} ${k}`).join(' · ');
function blockStats(b){ const ps=b.floors.map(pav).filter(p=>p&&!isPlat(p)), t={};
  ps.forEach(p=>Object.entries(typoCount(p.units.map(unit).filter(Boolean),p.rep||1)).forEach(([k,v])=>t[k]=(t[k]||0)+v));
  return {floors:ps.reduce((a,p)=>a+(p.rep||1),0), uh:ps.reduce((a,p)=>a+uhsDoPav(p)*(p.rep||1),0), area:ps.reduce((a,p)=>a+pavArea(p)*(p.rep||1),0), typos:t}; }
function cleanGroups(){
  S.units=S.units.map(u=>({...u,rooms:u.rooms.filter(id=>room(id))})).filter(u=>u.rooms.length);
  // pavimentos vazios são mantidos: dá para criar o pavimento antes e depois atribuir as UHs
  S.floors=S.floors.map(p=>({...p,units:p.units.filter(id=>unit(id)),common:(p.common||[]).filter(id=>room(id))}));
  S.blocks=(S.blocks||[]).map(b=>({...b,floors:b.floors.filter(id=>pav(id))}));
}
// ---- grupos travados: o clique num cômodo seleciona o grupo de cima (pavimento › UH › cômodo); duplo clique ou "Editar"
// (botão direito) entra no grupo; Esc sobe um nível. dentro = grupo aberto ({kind:'pav'|'unit', id}) ou null
let dentro=null;
// item fora da vista (o passo a passo, passos.js, mostra só a tipologia aberta): cômodo (it.pts) ou porta/janela (it.room)
let ocultoItem=()=>false;
// escada fora da vista (passo a passo: a do apartamento aberto; passos.js)
let ocultaEscada=()=>false;
const pavDoComodo=rid=>{ const u=unitOf(rid); return u?pavOf(u.id):_idx?_idx.pavComum.get(rid):S.floors.find(p=>(p.common||[]).includes(rid)); };
function alvoDoComodo(rid){ const u=unitOf(rid), p=pavDoComodo(rid);
  const pAberto=!!dentro&&(dentro.kind==='pav'?dentro.id===p?.id:!!p&&pavOf(dentro.id)===p);
  if(p&&!pAberto) return {kind:'pav',id:p.id};
  if(u&&!(dentro&&dentro.kind==='unit'&&dentro.id===u.id)) return {kind:'unit',id:u.id};
  return {kind:'room',id:rid}; }
const travado=rid=>alvoDoComodo(rid).kind!=='room';
const selRoomIdsDe=g=>g.kind==='pav'?pavRooms(pav(g.id)):g.kind==='unit'?unit(g.id).rooms:[g.id];
function grupoAcima(s){ if(!s) return null;
  if(s.kind==='room'){ const u=unitOf(s.id); if(u) return {kind:'unit',id:u.id}; const p=pavDoComodo(s.id); return p?{kind:'pav',id:p.id}:null; }
  if(s.kind==='unit'){ const p=pavOf(s.id); return p?{kind:'pav',id:p.id}:null; }
  return null; }
// o grupo aberto acompanha a seleção (feita no desenho, no navegador ou no painel): é o grupo logo acima dela
function ajustarDentro(){ if(dentro&&!(dentro.kind==='pav'?pav(dentro.id):unit(dentro.id))) dentro=null;
  if(!sel||sel.kind==='rooms') return;
  dentro=['room','unit'].includes(sel.kind)?grupoAcima(sel):null; }
const comodosDentro=()=>!dentro?null:dentro.kind==='pav'?pavRooms(pav(dentro.id)):unit(dentro.id).rooms;
const foraDaEdicao=rid=>{ if(_idx) return !!_idx.dentro&&!_idx.dentro.has(rid); const ids=comodosDentro(); return !!ids&&!ids.includes(rid); };
const nomeGrupo=g=>g.kind==='pav'?`o pavimento “${pav(g.id).name}”`:(u=>{ const nb=unitNums(u); return `a UH “${nb?nb.txt+' · ':''}${u.name}”`; })(unit(g.id));
function entrarNoGrupo(g){ if(!g) return; dentro=g; sel=null; render(); }
// Esc: da seleção para o grupo de cima; sem seleção, sai do grupo aberto
function subirNivel(){ if(sel){ const g=grupoAcima(sel); sel=g; if(!g) dentro=null; }
  else if(dentro){ sel={...dentro}; } render(); }
