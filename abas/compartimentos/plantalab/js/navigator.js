'use strict';
// ================= navegador do projeto =================
function renderNav(){ const nav=$('nav'); if(nav.hidden) return; const q=$('navQ').value.toLowerCase().trim(), hit=s=>!q||s.toLowerCase().includes(q);
  const cr='<span class="cr" data-tog>▼</span>';
  const uRow=u=>{ const nb=unitNums(u); if(!hit(`${nb?nb.list.join(' ')+' '+nb.txt:''} ${u.name} ${u.typo||''}`)) return '';
    return `<div class="nrow${isSel('unit',u.id)?' on':''}" data-nu="${u.id}"><span class="dot" style="background:${unitColor(u)}"></span>${nb?`<b>${nb.txt}</b>`:''} ${esc(u.name)}${u.typo?` <span class="tag" style="background:${typoColor(u.typo)};color:#fff">${esc(u.typo)}</span>`:''}<span class="ar">${fmt(unitArea(u))} m²</span></div>`; };
  const pRow=p=>{ const us=p.units.map(unit).filter(Boolean).map(uRow).join(''); if(q&&!us&&!hit(p.name+' '+p.type)) return '';
    return `<details open><summary class="${isSel('pav',p.id)?'on':''}" data-np="${p.id}">${cr}🏢 ${esc(p.name)} <span class="tag">${esc(p.type)}${(p.rep||1)>1?' ×'+p.rep:''}</span><span class="ar">${lvTxt(pavLevels(p))}</span></summary>${us}</details>`; };
  const loneP=S.floors.filter(p=>!blockOf(p.id)), loneU=S.units.filter(u=>!pavOf(u.id)), loneR=S.rooms.filter(r=>!r._blocoDe&&!unitOf(r.id)&&!S.floors.some(p=>(p.common||[]).includes(r.id)));
  $('navT').innerHTML=
    (S.blocks.length?'<h5>Blocos / torres</h5>'+S.blocks.map(b=>{ const inner=[...b.floors].reverse().map(id=>pRow(pav(id))).join(''); if(q&&!inner&&!hit(b.name)) return '';
      return `<details open style="margin-left:0"><summary class="${isSel('block',b.id)?'on':''}" data-nb="${b.id}">${cr}🏙 <b>${esc(b.name)}</b><span class="ar">${blockStats(b).uh} UHs</span></summary>${inner}</details>`; }).join(''):'')
    +(loneP.length?`<h5>Pavimentos sem bloco <button type="button" class="navAdd" id="navBloco" title="Cria um bloco (torre) e empilha estes pavimentos nele, do térreo para cima">🏙 Pôr num bloco</button></h5>`+loneP.map(pRow).join(''):'')
    +(loneU.length?'<h5>UHs sem pavimento</h5><div class="small navDica"><kbd>Shift</kbd>+clique nas UHs → <b>Criar pavimento</b></div>'+loneU.map(uRow).join(''):'')
    +(loneR.length&&!q?`<h5>Cômodos sem UH (${loneR.length})</h5>`+loneR.map(r=>`<div class="nrow${isSel('room',r.id)?' on':''}" data-nr="${r.id}">${esc(r.name)}<span class="ar">${fmt(aUtil(r))} m²</span></div>`).join(''):'')
    ||'<div class="small">Nada por aqui ainda. Desenhe os cômodos, selecione-os com <kbd>Shift</kbd>+clique e crie a UH.</div>';
  if($('navBloco')) $('navBloco').onclick=()=>novoBloco(loneP.map(p=>p.id));
  const go=(k,id)=>{ sel={kind:k,id}; if(tool!=='select') setTool('select'); zoomTo(selRoomIds()); render(); };
  $('navT').querySelectorAll('[data-tog]').forEach(t=>t.onclick=e=>{ e.preventDefault(); e.stopPropagation(); const d=t.closest('details'); d.open=!d.open; });
  $('navT').querySelectorAll('summary').forEach(s=>s.addEventListener('click',e=>e.preventDefault()));
  $('navT').querySelectorAll('[data-nb]').forEach(x=>x.onclick=()=>go('block',x.dataset.nb));
  $('navT').querySelectorAll('[data-np]').forEach(x=>x.onclick=()=>go('pav',x.dataset.np));
  $('navT').querySelectorAll('[data-nu]').forEach(x=>x.onclick=()=>go('unit',x.dataset.nu));
  $('navT').querySelectorAll('[data-nr]').forEach(x=>x.onclick=()=>go('room',x.dataset.nr));
}
// aberto por padrão; lembra a escolha do usuário neste navegador
function toggleNav(){ $('nav').hidden=!$('nav').hidden; try{ localStorage.setItem('plantalab.nav',$('nav').hidden?'0':'1'); }catch(e){} $('bNav').classList.toggle('on',!$('nav').hidden); renderNav(); }
$('bNav').onclick=toggleNav; $('navQ').oninput=renderNav;
{ let open=true; try{ open=localStorage.getItem('plantalab.nav')!=='0'; }catch(e){} $('nav').hidden=!open; $('bNav').classList.toggle('on',open); }
