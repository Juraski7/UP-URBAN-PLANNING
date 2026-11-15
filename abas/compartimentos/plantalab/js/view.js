'use strict';
// ================= coords / view =================
function toWorld(e){ const b=svg.getBoundingClientRect(); return {x:((e.clientX-b.left)-view.x)/view.z/PX, y:((e.clientY-b.top)-view.y)/view.z/PX}; }
function applyView(){ world.setAttribute('transform',`translate(${view.x},${view.y}) scale(${view.z})`); }
function el(tag,attrs,parent){ const n=document.createElementNS(NS,tag); for(const k in attrs) n.setAttribute(k,attrs[k]); if(parent) parent.appendChild(n); return n; }
const P=p=>`${p.x*PX},${p.y*PX}`;
const polyD=pts=>'M'+pts.map(P).join('L')+'Z';

// ================= toolbar =================
function buildTools(){
  const t=$('tools'); t.innerHTML='';
  TOOLS.forEach(o=>{
    if(o.sep){ const s=document.createElement('div'); s.className='sep'; t.appendChild(s); return; }
    const b=document.createElement('button'); b.className='btn'+(tool===o.id?' on':''); b.title=`${o.label} (${o.key})`;
    b.innerHTML=`<svg viewBox="0 0 24 24">${o.icon}</svg><span class="txt">${o.label}</span>`; b.onclick=()=>toggleTool(o.id); t.appendChild(b);
  });
  const s=document.createElement('div'); s.className='sep'; t.appendChild(s);
  t.insertAdjacentHTML('beforeend',`<span class="lbl">Grade</span><select id="snapSel">${[[0.01,'1 cm'],[0.05,'5 cm'],[0.1,'10 cm'],[0.25,'25 cm'],[0.5,'50 cm'],[0,'livre']].map(([v,l])=>`<option value="${v}" ${v==SNAP?'selected':''}>${l}</option>`).join('')}</select>
  <span class="lbl">Parede</span><select id="wallSel">${[0.10,0.12,0.15,0.20,0.25].map(v=>`<option value="${v}" ${v==WALL?'selected':''}>${Math.round(v*100)} cm</option>`).join('')}</select>
  <span class="lbl">Cotas</span><button class="btn" id="dimBtn" title="Cotas automáticas das paredes (pode marcar várias)" style="border:1px solid var(--line);padding:4px 8px;font-size:12px">${DIMS.length?DIMS.map(k=>DIMSTY[k].name).join(' + '):'ocultas'} ▾</button>
  <label class="lbl" style="display:flex;align-items:center;gap:4px" title="Encaixe automático nos cantos e paredes dos outros cômodos (G)"><input type="checkbox" id="magChk" ${MAG?'checked':''}> 🧲<span class="txt"> Ímã (encaixe)</span></label>`);
  $('magChk').onchange=e=>{MAG=e.target.checked;};
  $('snapSel').onchange=e=>{SNAP=+e.target.value;};
  $('wallSel').onchange=e=>{WALL=+e.target.value;render();};
  $('dimBtn').onclick=()=>{ $('dimMenu').hidden?dimMenu():($('dimMenu').hidden=true); };
}
// menu de cotas com várias referências; "ocultas" desmarca todas
function dimMenu(){ const m=$('dimMenu'), b=$('dimBtn').getBoundingClientRect(); m.style.left=b.left+'px'; m.style.top=(b.bottom+4)+'px';
  m.innerHTML=[...Object.entries(DIMSTY).map(([k,v])=>[k,v.name,v.c]),['','ocultas','#6b7785']].map(([k,l,c])=>
    `<label><input type="checkbox" data-dk="${k}" ${(k?DIMS.includes(k):!DIMS.length)?'checked':''}> <span style="color:${c}">${l}</span></label>`).join('');
  m.querySelectorAll('input').forEach(c=>c.onchange=()=>{ const k=c.dataset.dk;
    if(!k) DIMS=c.checked?[]:['int'];
    else DIMS=Object.keys(DIMSTY).filter(x=>x===k?c.checked:DIMS.includes(x));
    buildTools(); render(); dimMenu(); });
  m.hidden=false; }
document.addEventListener('pointerdown',e=>{ const m=$('dimMenu'); if(!m.hidden&&!m.contains(e.target)&&e.target.closest('#dimBtn')===null) m.hidden=true; });
// clicar de novo na ferramenta ativa volta para Selecionar
function toggleTool(id){ setTool(tool===id&&id!=='select'?'select':id); }
function setTool(id){ tool=id; draft=null; numBuf=''; measure=null; buildTools(); render();
  svg.style.cursor = id==='pan'?'grab': id==='select'?'default':'crosshair'; }
