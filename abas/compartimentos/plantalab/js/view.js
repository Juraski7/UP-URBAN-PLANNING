'use strict';
// ================= coords / view =================
function toWorld(e){ const b=svg.getBoundingClientRect(); return {x:((e.clientX-b.left)-view.x)/view.z/PX, y:((e.clientY-b.top)-view.y)/view.z/PX}; }
function applyView(){ world.setAttribute('transform',`translate(${view.x},${view.y}) scale(${view.z})`); }
function el(tag,attrs,parent){ const n=document.createElementNS(NS,tag); for(const k in attrs) n.setAttribute(k,attrs[k]); if(parent) parent.appendChild(n); return n; }
const P=p=>`${p.x*PX},${p.y*PX}`;
const polyD=pts=>'M'+pts.map(P).join('L')+'Z';

// ================= toolbar =================
// Portas (abrir, pivotante, correr e vão): um botão (o tipo em uso) e a seta ▾ ao lado com os outros tipos; o escolhido fica
// até trocar. As teclas (D, I, C, A) também trocam o tipo do botão. A janela é um botão só.
const GRUPOS_FERR={ porta:{ ids:['door','pivot','slide','opening'], nome:'portas' } }, TOOLS_TODAS=TOOLS.slice();     // a janela é só janela (botão simples)
const ATIVA_GRUPO={ porta:'door' };
const grupoDe=id=>Object.keys(GRUPOS_FERR).find(k=>GRUPOS_FERR[k].ids.includes(id));
const ferramentaDe=id=>TOOLS_TODAS.find(x=>x.id===id);
// espessuras de parede da lista; outra medida pode ser digitada (cm)
const PAREDES=[0.10,0.12,0.15,0.20,0.25];
function buildTools(){
  const t=$('tools'); t.innerHTML='';
  TOOLS.filter(o=>o.id!=='pan').forEach((o,i,lista)=>{
    if(o.sep){ if(i===0||lista[i-1].sep) return; const s=document.createElement('div'); s.className='sep'; t.appendChild(s); return; }
    const gk=grupoDe(o.id);
    if(gk){ const G=GRUPOS_FERR[gk]; if(o.id!==TOOLS.find(x=>G.ids.includes(x.id)).id) return;   // só o primeiro do grupo desenha o botão
      const ativo=G.ids.includes(tool), c=ferramentaDe(ativo?tool:ATIVA_GRUPO[gk])||o, g=document.createElement('span'); g.className='grpPorta';
      g.innerHTML=`<button class="btn${ativo?' on':''}" title="${c.label} (${c.key})"><svg viewBox="0 0 24 24">${c.icon}</svg><span class="txt">${c.label}</span></button><button class="btn seta" title="Outros tipos de ${G.nome}" aria-label="Outros tipos de ${G.nome}">▾</button>`;
      g.firstChild.onclick=()=>toggleTool(c.id); g.lastChild.onclick=e=>{ e.stopPropagation(); menuGrupo(gk,g.lastChild); }; t.appendChild(g); return; }
    if(o.id==='stair'){ const g=document.createElement('span'); g.className='grpPorta'; const f=ESCADA_FORMAS.find(x=>x.k===escadaChave());
      g.innerHTML=`<button class="btn${tool==='stair'?' on':''}" title="Escada: ${f.nome} (${o.key})"><svg viewBox="0 0 24 24">${o.icon}</svg><span class="txt">${o.label} ${f.curto}</span></button><button class="btn seta" title="Forma da escada" aria-label="Forma da escada">▾</button>`;
      g.firstChild.onclick=()=>toggleTool('stair'); g.lastChild.onclick=e=>{ e.stopPropagation(); menuEscada(g.lastChild); }; t.appendChild(g); return; }
    const b=document.createElement('button'); b.className='btn'+(tool===o.id?' on':''); b.title=`${o.label} (${o.key})`;
    b.innerHTML=`<svg viewBox="0 0 24 24">${o.icon}</svg><span class="txt">${o.label}</span>`; b.onclick=()=>toggleTool(o.id); t.appendChild(b);
  });
  const s=document.createElement('div'); s.className='sep'; t.appendChild(s);
  const naLista=PAREDES.some(v=>Math.abs(v-WALL)<1e-6);
  t.insertAdjacentHTML('beforeend',`<span class="lbl">Grade</span><select id="snapSel">${[[0.01,'1 cm'],[0.05,'5 cm'],[0.1,'10 cm'],[0.25,'25 cm'],[0.5,'50 cm'],[0,'livre']].map(([v,l])=>`<option value="${v}" ${v==SNAP?'selected':''}>${l}</option>`).join('')}</select>
  <span class="lbl">Parede</span><select id="wallSel" title="Espessura padrão das paredes (cada cômodo pode ter a sua, no painel)">${PAREDES.map(v=>`<option value="${v}" ${Math.abs(v-WALL)<1e-6?'selected':''}>${Math.round(v*100)} cm</option>`).join('')}${naLista?'':`<option value="${WALL}" selected>${fmt(WALL*100,1).replace(',0','')} cm</option>`}<option value="outra">Outra…</option></select>
  <span class="lbl">Cotas</span><button class="btn" id="dimBtn" title="Cotas automáticas das paredes (pode marcar várias)" style="border:1px solid var(--line);padding:4px 8px;font-size:12px">${DIMS.length?DIMS.map(k=>DIMSTY[k].name).join(' + '):'ocultas'} ▾</button>
  <button type="button" class="btn${MAG?' on':''}" id="magBtn" aria-pressed="${MAG}" title="Ímã: encaixe nos cantos e paredes dos outros cômodos (G) — ${MAG?'ligado':'desligado'}">🧲</button>`);
  $('magBtn').onclick=()=>{MAG=!MAG; buildTools();};
  $('snapSel').onchange=e=>{SNAP=+e.target.value;};
  $('wallSel').onchange=e=>{ let v=e.target.value;
    if(v==='outra'){ const d=parseFloat(String(prompt('Espessura padrão da parede (cm):',fmt(WALL*100,1))||'').replace(',','.')); if(!(d>=3&&d<=100)){ buildTools(); return; } v=d/100; }
    WALL=r3(+v); buildTools(); render(); };
  $('dimBtn').onclick=()=>{ $('dimMenu').hidden?dimMenu():($('dimMenu').hidden=true); };
  ajustarBarra();
}
// nomes nos botões sempre que cabem; se não couber, primeiro saem Grade / Parede / Cotas e os textos da direita, depois os nomes
function ajustarBarra(){ const top=$('top'), t=$('tools'); if(!top||!t||!t.clientWidth) return;
  const cabe=()=>t.scrollWidth<=t.clientWidth+1&&top.scrollWidth<=top.clientWidth+1;
  top.classList.remove('compacto','compacto1'); if(cabe()) return;
  top.classList.add('compacto1'); if(cabe()) return;                       // primeiro saem os textos menos importantes
  top.classList.add('compacto'); }
window.addEventListener('resize',()=>requestAnimationFrame(ajustarBarra));
// escada: forma das próximas (reta, patamar, L, U; L e U com leque); muda depois no painel da escada
const ESCADA_FORMAS=[{k:'reta',forma:'reta',nome:'Reta',curto:''},{k:'patamar',forma:'patamar',nome:'Reta com patamar',curto:'· patamar'},{k:'L',forma:'L',nome:'Em L (patamar)',curto:'· L'},
  {k:'Ll',forma:'L',leque:true,nome:'Em L com leque',curto:'· L leque'},{k:'U',forma:'U',nome:'Em U (patamar)',curto:'· U'},{k:'Ul',forma:'U',leque:true,nome:'Em U com leque',curto:'· U leque'}];
let ESCADA_FORMA={forma:'reta',leque:false};
const escadaChave=()=>ESCADA_FORMA.forma+(ESCADA_FORMA.leque?'l':'');
function menuEscada(seta){ let m=$('portaMenu'); if(!m){ m=document.createElement('div'); m.id='portaMenu'; m.className='ddm'; m.hidden=true; document.body.appendChild(m); }
  if(!m.hidden&&m.dataset.grupo==='escada'){ m.hidden=true; return; }
  m.innerHTML=ESCADA_FORMAS.map(f=>`<button type="button" data-esc="${f.k}" class="${f.k===escadaChave()?'on':''}"><span class="nm">${f.nome}</span></button>`).join('');
  m.querySelectorAll('[data-esc]').forEach(x=>x.onclick=()=>{ m.hidden=true; const f=ESCADA_FORMAS.find(q=>q.k===x.dataset.esc); ESCADA_FORMA={forma:f.forma,leque:!!f.leque}; setTool('stair'); });
  m.dataset.grupo='escada'; m.hidden=false;
  const b=seta.getBoundingClientRect(), w=m.offsetWidth; m.style.left=Math.max(4,Math.min(innerWidth-w-4,b.left-8))+'px'; m.style.top=(b.bottom+4)+'px'; }
// menu dos tipos do grupo, embaixo da seta (clicar na seta de novo fecha)
function menuGrupo(gk,seta){ let m=$('portaMenu'); if(!m){ m=document.createElement('div'); m.id='portaMenu'; m.className='ddm'; m.hidden=true; document.body.appendChild(m); }
  if(!m.hidden&&m.dataset.grupo===gk){ m.hidden=true; return; }
  m.innerHTML=GRUPOS_FERR[gk].ids.map(ferramentaDe).filter(Boolean).map(o=>`<button type="button" data-ferr="${o.id}" class="${o.id===ATIVA_GRUPO[gk]?'on':''}"><span class="nm"><svg viewBox="0 0 24 24" width="18" height="18">${o.icon}</svg>${(OPEN_DEF[o.id]||{}).name||o.label}</span><kbd>${o.key}</kbd></button>`).join('');
  m.querySelectorAll('[data-ferr]').forEach(x=>x.onclick=()=>{ m.hidden=true; setTool(x.dataset.ferr); });
  m.dataset.grupo=gk; m.hidden=false;
  const b=seta.getBoundingClientRect(), w=m.offsetWidth; m.style.left=Math.max(4,Math.min(innerWidth-w-4,b.left-8))+'px'; m.style.top=(b.bottom+4)+'px'; }
document.addEventListener('pointerdown',e=>{ const m=$('portaMenu'); if(m&&!m.hidden&&!m.contains(e.target)&&!e.target.closest('.grpPorta .seta')) m.hidden=true; });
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
function setTool(id){ const gk=grupoDe(id); if(gk) ATIVA_GRUPO[gk]=id; tool=id; draft=null; numBuf=''; measure=null; buildTools(); render();
  svg.style.cursor = id==='pan'?'grab': id==='select'?'default':'crosshair'; }
