'use strict';
// ================= ponte com o UP! Urban Planning =================
// Dentro da aba COMPARTIMENTOS (iframe), o projeto da planta é do UP: vai no .jsk, não no localStorage.
// Mensagens (postMessage):
//   PlantaLab → UP  {app:'plantalab', tipo:'pronto'} · {app:'plantalab', tipo:'mudou', projeto, comodos}
//   UP → PlantaLab  {app:'up', tipo:'carregar', projeto} · {app:'up', tipo:'enquadrar'}
// comodos: um por cômodo coberto (piso "Área externa" não é compartimento), medido na face interna das paredes.
const EMBUTIDO = window.parent !== window;
let _enviado = '';

function resumoComodos(){
  return S.rooms.filter(r=>r.floor!=='externo').map(r=>{
    const b=bbox(offsetPoly(r,WALL/2)), w=b.x1-b.x0, h=b.y1-b.y0, ops=S.openings.filter(o=>o.room===r.id);
    return { id:r.id, nome:r.name, larg:r3(Math.min(w,h)), comp:r3(Math.max(w,h)), area:aUtil(r), pe:r.h||2.8, retangulo:isRect(r),
      aberturas: ops.filter(o=>o.type==='window').map(o=>({larg:o.w, alt:o.ht??OPEN_DEF.window.ht})),
      portas: ops.filter(o=>isDoor(o)||o.type==='opening').map(o=>({larg:o.w})) };
  });
}
function enviarAoUP(){
  const projeto=projectData(), s=JSON.stringify(projeto);
  if(s===_enviado) return;
  _enviado=s;
  parent.postMessage({app:'plantalab', tipo:'mudou', projeto, comodos:resumoComodos()}, '*');
}
if(EMBUTIDO) window.addEventListener('message', e=>{
  const m=e.data;
  if(e.source!==parent || !m || m.app!=='up') return;
  if(m.tipo==='carregar'){
    loadProject(m.projeto && Array.isArray(m.projeto.rooms) ? m.projeto : {...emptyProject(), name:'Planta'});
    undoStack=[]; redoStack=[];
    _enviado=JSON.stringify(projectData());          // o que veio do UP não volta para ele
  }
  if(m.tipo==='enquadrar') fit();
});
