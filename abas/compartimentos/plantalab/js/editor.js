'use strict';
// ================= organizador do edifício: UHs · pavimentos · blocos =================
// Tabelas editáveis num lugar só. Fluxo: criar UHs no desenho → dar tipologia e pavimento aqui → empilhar pavimentos num bloco.
const ED={tab:'uh',typo:'',pav:'*',pick:new Set(),open:null};
function openEditor(tab,typo){ if(tab) ED.tab=tab; if(typo!==undefined) ED.typo=typo; $('ed').hidden=false; renderEditor(); }
function closeEditor(){ $('ed').hidden=true; }
function renderEditor(){ if($('ed').hidden) return;
  $('edTabs').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.tab===ED.tab));
  ({uh:edUH,pav:edPav,blk:edBlk})[ED.tab]($('edBody')); }
const edGo=(kind,id)=>{ sel={kind,id}; closeEditor(); if(tool!=='select') setTool('select'); zoomTo(selRoomIds()); render(); };

// ---------- aba UHs ----------
function edUH(b){ ED.pick.forEach(id=>{ if(!unit(id)) ED.pick.delete(id); });
  const all=S.units, list=all.filter(u=>(!ED.typo||(u.typo||'Sem tipologia')===ED.typo)&&(ED.pav==='*'||(pavOf(u.id)?.id||'')===ED.pav));
  const selRooms=sel&&(sel.kind==='rooms'||sel.kind==='room')?selRoomIds():[];
  b.innerHTML=`<div class="edBar">
      <span class="chip${!ED.typo?' on':''}" data-ft="" style="--c:#6b7785"><i></i>Todas ${all.length}</span>${countChips(typoCount(all),ED.typo,'ft')}
      <span class="sp"></span><span class="small">Pavimento</span>
      <select id="edFP" style="width:auto"><option value="*">todos</option><option value="" ${ED.pav===''?'selected':''}>sem pavimento</option>${S.floors.filter(p=>!isPlat(p)).map(p=>`<option value="${p.id}" ${ED.pav===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select>
      ${selRooms.length?`<button class="pri" id="edMk">🏠 Criar UH com os ${selRooms.length} cômodo(s) selecionado(s)</button>`:''}</div>
    ${ED.pick.size?`<div class="edBar edBulk"><b>${ED.pick.size} marcada(s):</b> tipologia ${typoSelect('edBT','','style="width:auto"')} pavimento ${pavSelect('edBP','','style="width:auto"')}
      <button id="edBD">Desagrupar</button><button id="edBC">Limpar marcação</button></div>`:''}
    ${list.length?`<table class="edT"><thead><tr><th><input type="checkbox" id="edAll" title="Marcar todas"></th><th>Nº</th><th>Nome</th><th>Tipologia</th><th>Pavimento</th><th class="r">Cômodos</th><th class="r">Área útil</th><th></th></tr></thead><tbody>
      ${list.map(u=>{ const nb=unitNums(u), p=pavOf(u.id); return `<tr class="${isSel('unit',u.id)?'cur':''}" data-u="${u.id}">
        <td><input type="checkbox" data-pk ${ED.pick.has(u.id)?'checked':''}></td><td class="num">${nb?nb.txt:'—'}</td>
        <td><input data-f="name" value="${esc(u.name)}"></td><td>${typoSelect('',u.typo,'data-f="typo"')}</td><td>${pavSelect('',p&&p.id,'data-f="pav"')}</td>
        <td class="r">${u.rooms.length}</td><td class="r">${fmt(unitArea(u))} m²</td>
        <td class="act"><button data-a="loc" title="Mostrar no desenho">🔎</button><button data-a="dup" title="Duplicar UH">⧉</button><button data-a="del" title="Desagrupar (mantém os cômodos)">✕</button></td></tr>`; }).join('')}
      </tbody></table>`
    :`<div class="edEmpty">${all.length?'Nenhuma UH com esse filtro.':'Nenhuma UH ainda.<br>Feche esta janela, selecione os cômodos de um apartamento no desenho (<kbd>Shift</kbd>+clique ou arrastando uma janela) e clique em <b>Criar UH</b>.'}</div>`}`;
  b.querySelectorAll('[data-ft]').forEach(c=>c.onclick=()=>{ ED.typo=c.dataset.ft; renderEditor(); });
  $('edFP').onchange=e=>{ ED.pav=e.target.value; renderEditor(); };
  if($('edMk')) $('edMk').onclick=()=>createUnit(selRooms,'');
  if($('edAll')) $('edAll').onchange=e=>{ list.forEach(u=>e.target.checked?ED.pick.add(u.id):ED.pick.delete(u.id)); renderEditor(); };
  if(ED.pick.size){ const ids=[...ED.pick];
    bindTypoSelect($('edBT'),t=>{ snapshot(); ids.forEach(id=>unit(id).typo=t); render(); });
    $('edBP').onchange=e=>{ snapshot(); ids.forEach(id=>setUnitPav(id,e.target.value)); render(); };
    $('edBD').onclick=()=>{ snapshot(); S.units=S.units.filter(u=>!ED.pick.has(u.id)); ED.pick.clear(); cleanGroups(); validateSel(); render(); };
    $('edBC').onclick=()=>{ ED.pick.clear(); renderEditor(); }; }
  b.querySelectorAll('tr[data-u]').forEach(tr=>{ const u=unit(tr.dataset.u), q=s=>tr.querySelector(s);
    q('[data-pk]').onchange=e=>{ e.target.checked?ED.pick.add(u.id):ED.pick.delete(u.id); renderEditor(); };
    q('[data-f=name]').onchange=e=>{ snapshot(); u.name=e.target.value.trim()||u.name; render(); };
    bindTypoSelect(q('[data-f=typo]'),t=>{ snapshot(); u.typo=t; render(); });
    q('[data-f=pav]').onchange=e=>{ snapshot(); setUnitPav(u.id,e.target.value); render(); };
    q('[data-a=loc]').onclick=()=>edGo('unit',u.id);
    q('[data-a=dup]').onclick=()=>{ sel={kind:'unit',id:u.id}; dupUnit(); };
    q('[data-a=del]').onclick=()=>{ snapshot(); S.units=S.units.filter(x=>x!==u); cleanGroups(); validateSel(); render(); }; }); }

// ---------- aba Pavimentos ----------
// pavimento vazio: escolher de qual pavimento copiar as UHs
const copySelect=p=>{ const fs=S.floors.filter(q=>q!==p&&q.units.length); return fs.length?`<select data-f="copy" title="Copia as UHs (e áreas comuns) de outro pavimento para este" style="width:auto"><option value="">⧉ copiar UHs de…</option>${fs.map(q=>`<option value="${q.id}">${esc(q.name)}</option>`).join('')}</select>`:''; };
function newPav(){ snapshot(); const p={id:nid(),name:'Pavimento '+(S.floors.length+1),type:S.floors.length?'Tipo':'Térreo',rep:1,units:[],common:[]}; S.floors.push(p); ED.open=p.id; render(); }
function edPav(b){ const loose=S.units.filter(u=>!pavOf(u.id));
  b.innerHTML=`<div class="edBar"><button class="pri" id="edNP">＋ Novo pavimento</button>
      <span class="small">Crie os pavimentos e, na aba <b>UHs</b>, escolha o pavimento de cada UH (ou marque várias e atribua de uma vez). Abra ▸ para ordenar as UHs — a ordem define a numeração.</span></div>
    ${S.floors.length?`<table class="edT"><thead><tr><th></th><th>Nome</th><th>Tipo</th><th>Repetições</th><th title="Espessura da laje de piso (m)">Laje</th><th title="Pé-direito (m); na platibanda, a altura">Pé-direito</th><th>Bloco</th><th>Andares</th><th class="r">UHs</th><th>Tipologias</th><th class="r">Área útil</th><th></th></tr></thead><tbody>
      ${S.floors.map(p=>{ const us=p.units.map(unit).filter(Boolean), bk=blockOf(p.id), rep=p.rep||1, open=ED.open===p.id;
        return `<tr class="${isSel('pav',p.id)?'cur':''}" data-p="${p.id}"><td><button data-a="tog" title="Ordem das UHs">${open?'▾':'▸'}</button></td>
          <td><input data-f="name" value="${esc(p.name)}"></td>
          <td><select data-f="type">${PAV_TYPES.map(t=>`<option ${t===p.type?'selected':''}>${t}</option>`).join('')}</select></td>
          <td>${isPlat(p)?'—':`<input data-f="rep" type="number" min="1" step="1" value="${rep}" style="width:64px">`}</td>
          <td>${isPlat(p)?'—':`<input data-f="laje" type="number" min="0" step="0.01" value="${pavLaje(p)}" style="width:64px">`}</td>
          <td>${isPlat(p)?`<input data-f="hp" type="number" min="0.2" step="0.05" value="${p.hp??PLAT_H}" title="Altura da platibanda" style="width:64px">`:`<input data-f="pd" type="number" min="1" step="0.05" value="${r3(pavPD(p))}" style="width:64px">`}</td>
          <td><select data-f="blk"><option value="">—</option>${S.blocks.map(x=>`<option value="${x.id}" ${bk===x?'selected':''}>${esc(x.name)}</option>`).join('')}</select></td>
          <td>${lvTxt(pavLevels(p))||'—'}</td><td class="r">${us.length}${rep>1?` <span class="small">×${rep}</span>`:''}</td>
          <td>${us.length||isPlat(p)?countChips(typoCount(us)):copySelect(p)}</td><td class="r">${fmt(pavArea(p)*rep)} m²</td>
          <td class="act"><button data-a="loc" title="Mostrar no desenho">🔎</button><button data-a="dup" title="Duplicar pavimento">⧉</button><button data-a="3d" title="Ver em 3D">🧊</button><button data-a="del" title="Excluir pavimento (mantém as UHs)">✕</button></td></tr>
        ${open?`<tr class="edSub"><td></td><td colspan="11"><b>Ordem das UHs = numeração</b> ${us.length>1?`<button data-a="sort">↯ Numerar pela posição no desenho</button>`:''}
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">${us.map(u=>`<span class="chip" style="--c:${typoColor(u.typo)}"><i></i><b>${unitNums(u).txt}</b> ${esc(u.name)}
            <button data-umv="${u.id}|-1" title="Antes">◀</button><button data-umv="${u.id}|1" title="Depois">▶</button></span>`).join('')||'<span class="small">Sem UHs.</span>'}</div>
          ${loose.length?`<div style="margin-top:8px">Adicionar UH sem pavimento: ${loose.map(u=>`<button data-add="${u.id}">＋ ${esc(u.name)}</button>`).join(' ')}</div>`:''}</td></tr>`:''}`; }).join('')}
      </tbody></table>`:'<div class="edEmpty">Nenhum pavimento ainda. Clique em <b>＋ Novo pavimento</b>.</div>'}`;
  $('edNP').onclick=newPav;
  b.querySelectorAll('[data-typo]').forEach(c=>c.onclick=()=>{ ED.tab='uh'; ED.typo=c.dataset.typo; renderEditor(); });
  b.querySelectorAll('tr[data-p]').forEach(tr=>{ const p=pav(tr.dataset.p), q=s=>tr.querySelector(s), sub=tr.nextElementSibling?.classList.contains('edSub')?tr.nextElementSibling:null;
    q('[data-a=tog]').onclick=()=>{ ED.open=ED.open===p.id?null:p.id; renderEditor(); };
    q('[data-f=name]').onchange=e=>{ snapshot(); p.name=e.target.value.trim()||p.name; render(); };
    q('[data-f=type]').onchange=e=>{ snapshot(); p.type=e.target.value; render(); };
    if(q('[data-f=rep]')) q('[data-f=rep]').onchange=e=>{ snapshot(); p.rep=Math.max(1,Math.round(+e.target.value)||1); render(); };
    const num=(k,fn)=>{ const i=q(`[data-f=${k}]`); if(i) i.onchange=e=>{ const v=+e.target.value; if(!(v>=0)) return renderEditor(); snapshot(); fn(v); render(); }; };
    num('laje',v=>p.laje=r3(v)); num('hp',v=>p.hp=r3(Math.max(0.2,v))); num('pd',v=>{ if(v>=1) pavRooms(p).forEach(id=>{ const r=room(id); if(r) r.h=r3(v); }); });
    q('[data-f=blk]').onchange=e=>{ const x=blk(e.target.value); if(x) addToBlock(x,p.id); else { snapshot(); S.blocks.forEach(k=>k.floors=k.floors.filter(id=>id!==p.id)); render(); } };
    q('[data-a=loc]').onclick=()=>edGo('pav',p.id);
    q('[data-a=dup]').onclick=()=>{ sel={kind:'pav',id:p.id}; dupPav(); };
    q('[data-a="3d"]').onclick=()=>{ sel={kind:'pav',id:p.id}; closeEditor(); render(); open3D(); };
    q('[data-a=del]').onclick=()=>{ snapshot(); S.floors=S.floors.filter(x=>x!==p); cleanGroups(); validateSel(); render(); };
    if(q('[data-f=copy]')) q('[data-f=copy]').onchange=e=>copyPavInto(pav(e.target.value),p);
    if(sub){ sub.querySelectorAll('[data-umv]').forEach(x=>x.onclick=()=>{ const [id,d]=x.dataset.umv.split('|'); moveInList(p.units,id,+d); });
      sub.querySelectorAll('[data-add]').forEach(x=>x.onclick=()=>{ snapshot(); setUnitPav(x.dataset.add,p.id); render(); });
      const so=sub.querySelector('[data-a=sort]'); if(so) so.onclick=()=>sortUnitsByPos(p); } }); }

// ---------- aba Blocos ----------
function edBlk(b){ const free=S.floors.filter(p=>!blockOf(p.id));
  b.innerHTML=`<div class="edBar"><button class="pri" id="edNB">＋ Novo bloco / torre</button>
      <span class="small">O bloco empilha pavimentos de baixo para cima. Numeração das UHs = andar × 100 + posição (ex.: térreo no andar 1 → 101, 102…).</span></div>
    ${S.blocks.map(x=>{ const st=blockStats(x), H=blockHeight(x); return `<div data-b="${x.id}" style="border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin-bottom:12px">
      <div class="edBar"><input data-f="name" value="${esc(x.name)}" style="width:180px;font-weight:600;padding:5px 8px;border:1px solid var(--line);border-radius:6px">
        <span class="small">Andar inicial</span><input data-f="start" type="number" step="1" value="${x.start??1}" style="width:60px;padding:5px;border:1px solid var(--line);border-radius:6px">
        <span class="sp"></span><b>${st.floors} andares · ${st.uh} UHs · ${fmt(st.area)} m²${H.total?` · ${fmt(H.total)} m de altura`:''}</b>${countChips(st.typos)}
        ${x.floors.some(id=>isPlat(pav(id)))?'':`<button data-a="plat" title="Mureta acima da cobertura">＋ Platibanda</button>`}<button data-a="3d">🧊 3D</button><button data-a="del" title="Excluir bloco (mantém os pavimentos)">✕</button></div>
      <table class="edT"><thead><tr><th>Andares</th><th>Pavimento (topo → base)</th><th>Tipo</th><th class="r">Repetições</th><th class="r" title="Laje + pé-direito (na platibanda, a altura)">Piso a piso</th><th class="r">UHs/andar</th><th>Numeração</th><th></th></tr></thead><tbody>
        ${[...x.floors].reverse().map(id=>{ const p=pav(id), lv=pavLevels(p), n=p.units.length;
          return `<tr data-p="${p.id}"><td class="num">${lvTxt(lv)}</td><td>${esc(p.name)}</td><td>${esc(p.type)}</td><td class="r">${p.rep||1}</td><td class="r">${fmt(pavStride(p))} m</td><td class="r">${n}</td>
            <td class="small">${n?`${lv[0]*100+1} a ${lv[0]*100+n}${lv[1]>lv[0]?` … ${lv[1]*100+1} a ${lv[1]*100+n}`:''}`:'—'}</td>
            <td class="act"><button data-mv="1" title="Subir">▲</button><button data-mv="-1" title="Descer">▼</button><button data-rm title="Tirar do bloco">✕</button></td></tr>`; }).join('')
          ||'<tr><td colspan="8" class="small">Nenhum pavimento — adicione abaixo.</td></tr>'}
      </tbody></table>
      ${free.length?`<div class="edBar" style="margin:8px 0 0">Empilhar no topo: <select data-f="add" style="width:auto;padding:4px;border:1px solid var(--line);border-radius:5px">${free.map(p=>`<option value="${p.id}">${esc(p.name)} (${esc(p.type)})</option>`).join('')}</select><button data-a="add">＋ Adicionar</button></div>`:''}
    </div>`; }).join('')||'<div class="edEmpty">Nenhum bloco ainda. Clique em <b>＋ Novo bloco / torre</b>.</div>'}`;
  $('edNB').onclick=createBlock;
  b.querySelectorAll('[data-typo]').forEach(c=>c.onclick=()=>{ ED.tab='uh'; ED.typo=c.dataset.typo; renderEditor(); });
  b.querySelectorAll('[data-b]').forEach(card=>{ const x=blk(card.dataset.b), q=s=>card.querySelector(s);
    q('[data-f=name]').onchange=e=>{ snapshot(); x.name=e.target.value.trim()||x.name; render(); };
    q('[data-f=start]').onchange=e=>{ snapshot(); x.start=Math.round(+e.target.value)||0; render(); };
    q('[data-a="3d"]').onclick=()=>{ sel={kind:'block',id:x.id}; closeEditor(); render(); open3D(); };
    if(q('[data-a=plat]')) q('[data-a=plat]').onclick=()=>addPlatibanda(x);
    q('[data-a=del]').onclick=()=>{ snapshot(); S.blocks=S.blocks.filter(k=>k!==x); validateSel(); render(); };
    if(q('[data-a=add]')) q('[data-a=add]').onclick=()=>addToBlock(x,q('[data-f=add]').value);
    card.querySelectorAll('tr[data-p]').forEach(tr=>{ const id=tr.dataset.p;
      tr.querySelectorAll('[data-mv]').forEach(m=>m.onclick=()=>moveInList(x.floors,id,+m.dataset.mv));
      tr.querySelector('[data-rm]').onclick=()=>{ snapshot(); x.floors=x.floors.filter(k=>k!==id); render(); }; }); }); }

$('edTabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{ ED.tab=b.dataset.tab; renderEditor(); });
$('edClose').onclick=closeEditor;
$('ed').onclick=e=>{ if(e.target===$('ed')) closeEditor(); };
$('bOrg').onclick=()=>openEditor(); $('bTypo').onclick=toggleTypoView;
