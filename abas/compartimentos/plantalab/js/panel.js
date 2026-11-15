'use strict';
// ================= side panel =================
/* Modelos da porta/janela selecionada: aplicar, salvar (com nome, confirmado), usar nas novas e excluir (confirmado) */
function blocoModelos(o){
  const D=OPEN_DEF[o.type]||OPEN_DEF.door, ms=modelosDe(o.type), igual=modeloIgual(o), at=modeloAtivo(o.type);
  return `<h4>Modelos</h4>
    ${ms.length?`<label>Aplicar um modelo</label><select id="mSel">${igual?'':'<option value="">— medidas próprias —</option>'}${ms.map(m=>`<option value="${m.id}" ${igual&&igual.id===m.id?'selected':''}>${esc(m.nome)}${at&&at.id===m.id?' ★':''}</option>`).join('')}</select>
      <label class="mChk"><input type="checkbox" id="mAtivo" ${igual&&at&&at.id===igual.id?'checked':''} ${igual?'':'disabled'}> ★ As novas (${esc(D.name.toLowerCase())}) nascem com este modelo</label>`
      :`<div class="small">Nenhum modelo de ${esc(D.name.toLowerCase())} ainda.</div>`}
    <div id="mForm" class="mForm" hidden><label>Nome do modelo</label><input id="mNome" value="${esc(nomeSugeridoModelo(o))}">
      <div class="row"><button class="btn act on" id="mOk">Salvar modelo</button><button class="btn act" id="mNao">Cancelar</button></div></div>
    <div id="mConf" class="mForm" hidden>Excluir o modelo “${igual?esc(igual.nome):''}”? As aberturas já desenhadas não mudam.
      <div class="row"><button class="btn act del" id="mSim">Excluir</button><button class="btn act" id="mNaoDel">Cancelar</button></div></div>
    <div class="row" id="mBotoes"><button class="btn act" id="mNovo">＋ Salvar como modelo…</button>${igual?'<button class="btn act del" id="mDel">Excluir modelo</button>':''}</div>`;
}
function ligarModelos(o){
  const mostrar=(id,v)=>{ if($(id)) $(id).hidden=!v; };
  if($('mSel')) $('mSel').onchange=e=>{ if(e.target.value) aplicarModelo(o,e.target.value); };
  if($('mAtivo')) $('mAtivo').onchange=e=>{ const m=modeloIgual(o); definirModeloAtivo(o.type,e.target.checked&&m?m.id:null); };
  $('mNovo').onclick=()=>{ mostrar('mForm',1); mostrar('mBotoes',0); $('mNome').select(); };
  $('mNao').onclick=()=>{ mostrar('mForm',0); mostrar('mBotoes',1); };
  $('mOk').onclick=()=>salvarModelo(o,$('mNome').value);
  $('mNome').onkeydown=e=>{ if(e.key==='Enter') salvarModelo(o,$('mNome').value); if(e.key==='Escape') $('mNao').click(); e.stopPropagation(); };
  if($('mDel')) $('mDel').onclick=()=>{ mostrar('mConf',1); mostrar('mBotoes',0); };
  if($('mNaoDel')) $('mNaoDel').onclick=()=>{ mostrar('mConf',0); mostrar('mBotoes',1); };
  if($('mSim')) $('mSim').onclick=()=>{ const m=modeloIgual(o); if(m) excluirModelo(o.type,m.id); };
}
function renderSide(){
  const s=$('side');
  if(typeof SIMPLES!=='undefined'&&SIMPLES&&!sel){ s.innerHTML=AJUDA_SIMPLES; return; }   // moldura do abrigo (ponte.js)
  if(sel&&sel.kind==='rooms'){ const rs=sel.ids.map(room).filter(Boolean), A=roomsArea(sel.ids);
    const inU=rs.filter(r=>unitOf(r.id)), us=[...new Set(inU.map(r=>unitOf(r.id)))], common=rs.filter(r=>!unitOf(r.id)).map(r=>r.id);
    // só UHs inteiras (Shift+clique nas UHs): o próximo passo é o pavimento
    const soUHs=us.length>0&&!common.length&&us.every(u=>u.rooms.every(id=>sel.ids.includes(id)));
    if(soUHs){ s.innerHTML=`<h3>${us.length} UH(s) selecionada(s)</h3>
    ${us.map(u=>`<div class="kv"><span><span style="color:${unitColor(u)}">■</span> ${esc(u.name)}${u.typo?` <span class="small">· ${esc(u.typo)}</span>`:''}</span><b>${fmt(unitArea(u))} m²</b></div>`).join('')}
    <div class="kv" style="border-top:2px solid var(--line);margin-top:4px"><span><b>Total</b></span><b>${fmt(A)} m²</b></div>
    <button class="btn act on" id="pMake2">🏢 Criar pavimento com ${us.length} UH(s)</button>
    <div class="small" style="margin-top:8px">Depois, no painel do pavimento, escolha o tipo (Térreo, Tipo…), as repetições e o bloco.</div>
    <h4>Editar</h4><button class="btn act" id="fDup">⧉ Duplicar seleção (Ctrl+D)</button>${MIR_BTNS}
    <div class="small" style="margin-top:12px"><kbd>Shift</kbd>+clique adiciona/remove UHs. Arraste qualquer uma para mover todas.</div>`;
      $('pMake2').onclick=()=>createPav(us.map(u=>u.id),[]); $('fDup').onclick=duplicate; bindMirror(); return; }
    s.innerHTML=`<h3>${rs.length} cômodos selecionados</h3>
    ${rs.map(r=>{const u=unitOf(r.id); return `<div class="kv"><span>${esc(r.name)}${u?` <span class="small">· ${esc(u.name)}</span>`:''}</span><b>${fmt(aUtil(r))} m²</b></div>`;}).join('')}
    <div class="kv" style="border-top:2px solid var(--line);margin-top:4px"><span><b>Total</b></span><b>${fmt(A)} m²</b></div>
    <h4>Unidade Habitacional (UH)</h4>
    <label>Nome da UH</label><input id="uName" value="UH ${String(S.units.length+1).padStart(2,'0')}">
    ${inU.length?`<div class="small" style="color:#b03a2e;margin-top:6px">${inU.length} cômodo(s) já está(ão) em outra UH e será(ão) movido(s) para a nova.</div>`:''}
    <button class="btn act on" id="uMake">🏠 Criar UH com ${rs.length} cômodos</button>
    ${us.length?`<h4>Pavimento</h4><div class="small">UHs na seleção: ${us.map(u=>esc(u.name)).join(', ')}${common.length?`<br>${common.length} cômodo(s) sem UH entram como <b>área comum</b> (hall, escada…).`:''}</div>
    <button class="btn act" id="pMake2">🏢 Criar pavimento com ${us.length} UH(s)</button>`:''}
    <h4>Editar</h4>
    <button class="btn act" id="fDup">⧉ Duplicar seleção (Ctrl+D)</button>
    ${MIR_BTNS}
    <button class="btn act del" id="fDel">Excluir ${rs.length} cômodos</button>
    <div class="small" style="margin-top:12px"><kbd>Shift</kbd>+clique adiciona/remove cômodos. Arraste qualquer um deles para mover o grupo.</div>`;
    $('uMake').onclick=()=>createUnit(sel.ids,$('uName').value.trim());
    if($('pMake2')) $('pMake2').onclick=()=>createPav(us.map(u=>u.id),common);
    $('fDup').onclick=duplicate; bindMirror(); $('fDel').onclick=deleteSel; return;
  }
  if(sel&&sel.kind==='unit'){ const u=unit(sel.id), rs=u.rooms.map(room).filter(Boolean), p=pavOf(u.id), ops=S.openings.filter(o=>u.rooms.includes(o.room)), nb=unitNums(u);
    s.innerHTML=`<h3><span style="color:${unitColor(u)}">■</span> Unidade Habitacional</h3>
    <div class="row"><div><label>Nome</label><input id="uName" value="${esc(u.name)}"></div>
    <div><label>Tipologia</label>${typoSelect('uTypo',u.typo)}</div></div>
    <label>Pavimento ${p?`<a href="#" id="goPav" style="float:right">abrir ›</a>`:''}</label>${pavSelect('uPav',p&&p.id)}
    ${nb?`<div class="kv" style="margin-top:6px"><span>Numeração</span><b>${nb.list.length>3?`${nb.txt} <span class="small">(${nb.list.length} unid.)</span>`:(nb.list.join(', ')||nb.txt)}</b></div>`:''}
    <h4>Cômodos (${rs.length})</h4>
    ${rs.map(r=>`<div class="kv link" data-sel="${r.id}"><span>${esc(r.name)}</span><b>${fmt(aUtil(r))} m²</b></div>`).join('')}
    <div class="kv" style="border-top:2px solid var(--line);margin-top:4px"><span><b>Área útil da UH</b></span><b>${fmt(unitArea(u))} m²</b></div>
    <div class="kv"><span>Portas / Janelas</span><b>${ops.filter(isDoor).length} / ${ops.filter(o=>o.type==='window').length}</b></div>
    <button class="btn act" id="uDup">⧉ Duplicar UH (Ctrl+D)</button>
    ${MIR_BTNS}
    <button class="btn act del" id="uDel">Desagrupar UH (mantém os cômodos)</button>
    <div class="small" style="margin-top:12px">Arraste um cômodo da UH para mover a UH inteira. <kbd>Shift</kbd>+clique edita a seleção.</div>`;
    $('uName').onfocus=snapshot; $('uName').oninput=e=>{u.name=e.target.value;renderOverlay();renderNav();};
    bindTypoSelect($('uTypo'),t=>{ snapshot(); u.typo=t; render(); });
    $('uPav').onchange=e=>{ snapshot(); setUnitPav(u.id,e.target.value); render(); };
    if($('goPav')) $('goPav').onclick=e=>{e.preventDefault();sel={kind:'pav',id:p.id};render();};
    s.querySelectorAll('[data-sel]').forEach(d=>d.onclick=()=>{sel={kind:'room',id:d.dataset.sel};render();});
    $('uDup').onclick=dupUnit; $('uDel').onclick=deleteSel; bindMirror(); return;
  }
  if(sel&&sel.kind==='block'){ const b=blk(sel.id), st=blockStats(b), free=S.floors.filter(p=>!blockOf(p.id));
    s.innerHTML=`<h3>🏙 Bloco / Torre</h3>
    <div class="row"><div><label>Nome</label><input id="bName" value="${esc(b.name)}"></div>
    <div><label title="Andar do pavimento de baixo. 1 → térreo com UHs 101, 102…">Andar inicial ℹ</label><input id="bStart" type="number" step="1" value="${b.start??1}"></div></div>
    <h4>Pavimentos (topo → base)</h4>
    ${[...b.floors].reverse().map(id=>{ const p=pav(id); return `<div class="kv" style="align-items:center;gap:2px">
      <span class="link" data-pav="${p.id}" style="flex:1;cursor:pointer">${esc(p.name)} <span class="small">· ${esc(p.type)}${(p.rep||1)>1?' ×'+p.rep:''}${isPlat(p)?' · '+fmt(p.hp??PLAT_H)+' m':' · '+lvTxt(pavLevels(p))}</span></span>
      <button class="btn" data-mv="${p.id}|1" title="Subir">▲</button><button class="btn" data-mv="${p.id}|-1" title="Descer">▼</button><button class="btn" data-rm="${p.id}" title="Tirar do bloco">✕</button></div>`; }).join('')||'<div class="small">Nenhum pavimento ainda.</div>'}
    ${free.length?`<label>Empilhar no topo</label><div class="row"><div><select id="bAdd">${free.map(p=>`<option value="${p.id}">${esc(p.name)} (${esc(p.type)})</option>`).join('')}</select></div>
      <div style="flex:0 0 auto"><button class="btn act" id="bAddB" style="margin-top:0">＋</button></div></div>`:''}
    <h4>Resumo</h4>
    <div class="kv"><span>Andares</span><b>${st.floors}</b></div>
    <div class="kv"><span>UHs</span><b>${st.uh}</b></div>
    ${st.uh?`<div class="kv"><span>Tipologias</span><b>${typoTxt(st.typos)}</b></div>`:''}
    <div class="kv"><span>Área útil total</span><b>${fmt(st.area)} m²</b></div>
    ${heightRows(b)}
    ${b.floors.some(id=>isPlat(pav(id)))?'':`<button class="btn act" id="bPlat">＋ Platibanda no topo</button>`}
    <button class="btn act on" id="b3d2">🧊 Ver bloco em 3D</button>
    <button class="btn act del" id="fDel">Desagrupar bloco (mantém os pavimentos)</button>`;
    $('bName').onfocus=snapshot; $('bName').oninput=e=>{b.name=e.target.value;renderNav();};
    $('bStart').onchange=e=>{snapshot();b.start=Math.round(+e.target.value)||0;render();};
    s.querySelectorAll('[data-mv]').forEach(x=>x.onclick=()=>{ const [id,d]=x.dataset.mv.split('|'); moveInList(b.floors,id,+d); });
    s.querySelectorAll('[data-rm]').forEach(x=>x.onclick=()=>{ snapshot(); b.floors=b.floors.filter(id=>id!==x.dataset.rm); render(); });
    s.querySelectorAll('[data-pav]').forEach(d=>d.onclick=()=>{sel={kind:'pav',id:d.dataset.pav};zoomTo(selRoomIds());render();});
    if($('bAddB')) $('bAddB').onclick=()=>addToBlock(b,$('bAdd').value);
    if($('bPlat')) $('bPlat').onclick=()=>addPlatibanda(b);
    $('b3d2').onclick=open3D; $('fDel').onclick=deleteSel; return;
  }
  if(sel&&sel.kind==='pav'){ const p=pav(sel.id), us=p.units.map(unit).filter(Boolean), cm=(p.common||[]).map(room).filter(Boolean), A=pavArea(p), rep=p.rep||1, b=blockOf(p.id);
    s.innerHTML=`<h3>${isPlat(p)?'Platibanda':'Pavimento'}</h3>
    <label>Nome</label><input id="pName" value="${esc(p.name)}">
    <div class="row"><div><label>Tipo</label><select id="pType">${PAV_TYPES.map(t=>`<option ${t===p.type?'selected':''}>${t}</option>`).join('')}</select></div>
    ${isPlat(p)?`<div><label title="Altura da mureta acima da última laje">Altura (m)</label><input id="pHp" type="number" min="0.2" step="0.05" value="${p.hp??PLAT_H}"></div></div>`
    :`<div><label title="Quantos andares iguais (pavimento tipo)">Repetições</label><input id="pRep" type="number" min="1" step="1" value="${rep}"></div></div>
    <div class="row"><div><label title="Espessura da laje de piso (a cobertura usa a do último andar)">Laje (m)</label><input id="pLaje" type="number" min="0" step="0.01" value="${pavLaje(p)}"></div>
    <div><label title="Altura livre piso → teto; muda a altura de todos os cômodos do pavimento">Pé-direito (m)</label><input id="pPD" type="number" min="1" step="0.05" value="${r3(pavPD(p))}"></div></div>
    <div class="kv"><span>Piso a piso${rep>1?` · ×${rep}`:''}</span><b>${fmt(pavStride(p))} m${rep>1?` · ${fmt(pavStride(p)*rep)} m`:''}</b></div>`}
    ${b?`<div class="kv"><span>Altura do bloco</span><b>${fmt(blockHeight(b).total)} m</b></div>`:''}
    <label title="O bloco (torre) empilha os pavimentos: dá a numeração das UHs (101, 201…), a altura e o 3D">Bloco / torre ${b?`<a href="#" id="goBlk" style="float:right">abrir ›</a>`:''}</label>
    <select id="pBlk"><option value="">— nenhum —</option>${S.blocks.map(x=>`<option value="${x.id}" ${x===b?'selected':''}>🏙 ${esc(x.name)}</option>`).join('')}<option value="+">＋ Novo bloco com este pavimento</option></select>
    ${b?`<div class="small">${isPlat(p)?'Sobre a cobertura':`${lvTxt(pavLevels(p))} andar`} do ${esc(b.name)}</div>`:'<div class="small">Sem bloco, as UHs ficam como x01, x02… (sem andar).</div>'}
    ${isPlat(p)?'':`<h4>Unidades (${us.length})${us.length?` <span class="small">· ${typoTxt(typoCount(us))}</span>`:''}</h4>
    ${us.map(u=>{ const nb=unitNums(u); return `<div class="kv" style="align-items:center;gap:2px"><span class="link" data-unit="${u.id}" style="flex:1;cursor:pointer"><span style="color:${unitColor(u)}">■</span> <b>${nb.txt}</b> ${esc(u.name)}${u.typo?` <span class="small">· ${esc(u.typo)}</span>`:''}</span>
      <span class="small">${fmt(unitArea(u))}</span><button class="btn" data-umv="${u.id}|-1" title="Antes">▲</button><button class="btn" data-umv="${u.id}|1" title="Depois">▼</button></div>`; }).join('')||'<div class="small">Nenhuma UH.</div>'}
    ${us.length>1?`<button class="btn act" id="pSort">↯ Numerar pela posição no desenho</button>`:''}
    ${cm.length?`<h4>Áreas comuns</h4>${cm.map(r=>`<div class="kv link" data-sel="${r.id}"><span>${esc(r.name)}</span><b>${fmt(aUtil(r))} m²</b></div>`).join('')}`:''}
    <div class="kv" style="border-top:2px solid var(--line);margin-top:4px"><span><b>Área do pavimento</b></span><b>${fmt(A)} m²</b></div>
    ${rep>1?`<div class="kv"><span>× ${rep} pavimentos</span><b>${fmt(A*rep)} m² · ${us.length*rep} UHs</b></div>`:''}`}
    <h4>Editar</h4>
    ${isPlat(p)?'':`<button class="btn act" id="pDup">⧉ Duplicar pavimento (Ctrl+D)</button>
    ${MIR_BTNS}`}
    <button class="btn act" id="p3d">🧊 Ver em 3D</button>
    <button class="btn act del" id="pDel">${isPlat(p)?'Excluir platibanda':'Desagrupar pavimento (mantém as UHs)'}</button>`;
    if($('pDup')){ bindMirror(); $('pDup').onclick=dupPav; } $('p3d').onclick=open3D;
    if($('pSort')) $('pSort').onclick=()=>sortUnitsByPos(p);
    s.querySelectorAll('[data-umv]').forEach(x=>x.onclick=()=>{ const [id,d]=x.dataset.umv.split('|'); moveInList(p.units,id,+d); });
    if($('goBlk')) $('goBlk').onclick=e=>{e.preventDefault();sel={kind:'block',id:b.id};render();};
    $('pBlk').onchange=e=>{ const v=e.target.value, x=blk(v);
      if(v==='+'){ novoBloco([p.id]); sel={kind:'pav',id:p.id}; render(); }
      else if(x) addToBlock(x,p.id);
      else if(b){ snapshot(); b.floors=b.floors.filter(id=>id!==p.id); render(); } };
    $('pName').onfocus=snapshot; $('pName').oninput=e=>{p.name=e.target.value;renderNav();};
    $('pType').onchange=e=>{snapshot();p.type=e.target.value;render();};
    const num=(id,f)=>{ if($(id)) $(id).onchange=e=>{ const v=+e.target.value; if(!(v>=0)) return renderSide(); snapshot(); f(v); render(); }; };
    num('pRep',v=>p.rep=Math.max(1,Math.round(v)||1)); num('pLaje',v=>p.laje=r3(v)); num('pHp',v=>p.hp=r3(Math.max(0.2,v)));
    num('pPD',v=>{ if(v>=1) pavRooms(p).forEach(id=>{ const r=room(id); if(r) r.h=r3(v); }); });
    s.querySelectorAll('[data-unit]').forEach(d=>d.onclick=()=>{sel={kind:'unit',id:d.dataset.unit};render();});
    s.querySelectorAll('[data-sel]').forEach(d=>d.onclick=()=>{sel={kind:'room',id:d.dataset.sel};render();});
    $('pDel').onclick=deleteSel; return;
  }
  if(sel&&sel.kind==='stair'){ const st=stairO(sel.id), n=stairN(st), eR=st.h/n, bl=2*eR+st.p, need=Math.max(1,n-1)*st.p, cm=v=>r3(v*100);
    const P=stairPlan(st), f=STAIR_FORMAS[st.forma]?st.forma:'reta', vira=f==='L'||f==='U', temPat=(f==='patamar'||vira)&&!(vira&&st.leque), patV=f==='L'?st.w:(st.pat??st.w);
    const chk=(ok,txt)=>`<div class="kv"><span>${txt}</span><b style="color:${ok?'#14a37f':'#b03a2e'}">${ok?'✓':'✗'}</b></div>`, E=1e-6;
    s.innerHTML=`<h3>Escada</h3>
    <label>Forma</label><select id="sF">${Object.entries(STAIR_FORMAS).map(([k,v])=>`<option value="${k}" ${k===f?'selected':''}>${v}</option>`).join('')}</select>
    ${vira?`<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="sLq" ${st.leque?'checked':''}> Degraus em leque no ${f==='L'?'canto':'giro'} (no lugar do patamar)</label>
      <div class="row"><button class="btn act${st.giro==='esq'?' on':''}" id="sGe">↰ Vira à esquerda</button><button class="btn act${st.giro!=='esq'?' on':''}" id="sGd">↱ Vira à direita</button></div>`:''}
    <div class="row"><div><label>Largura (cm)</label><input id="sW" type="number" step="5" min="60" value="${cm(st.w)}"></div>
      ${f==='reta'?`<div><label>Comprimento (cm)</label><input id="sL" type="number" step="1" min="30" value="${cm(st.len)}"></div>`
        :`<div><label title="Quantos espelhos (degraus) antes do patamar ou do leque">Espelhos no 1º lance</label><input id="sN1" type="number" step="1" min="1" max="${n-1}" value="${P.t1+1}"></div>`}</div>
    ${f==='patamar'||f==='U'?`<div class="row">${temPat?`<div><label>Patamar (cm)</label><input id="sPt" type="number" step="5" min="30" value="${cm(patV)}"></div>`:''}${f==='U'?`<div><label>Vão entre lances (cm)</label><input id="sV" type="number" step="1" min="0" value="${cm(st.vao??0.10)}"></div>`:''}</div>`:''}
    <label>Altura entre pisos (cm)</label><input id="sH" type="number" step="1" min="10" value="${cm(st.h)}">
    <div class="row"><div><label title="Altura de cada degrau. NBR 9050: 16 a 18 cm">Espelho (cm) ℹ</label><input id="sE" type="number" step="0.5" value="${r3(eR*100)}"></div>
    <div><label title="Profundidade de cada degrau. NBR 9050: 28 a 32 cm">Piso (cm) ℹ</label><input id="sP" type="number" step="0.5" value="${cm(st.p)}"></div></div>
    <label style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="sD" ${st.dims?'checked':''}> Exibir cotas</label>
    <button class="btn act on" id="sCalc">⟳ Recalcular (Blondel)</button>
    <h4>Verificação</h4>
    <div class="kv"><span>Espelhos</span><b>${n} × ${fmt(eR*100,1)} cm</b></div>
    <div class="kv"><span>Pisos</span><b>${f==='reta'?`${Math.max(1,n-1)} × ${fmt(st.p*100,1)} cm`:`${P.t1} + ${P.c===1?'patamar':P.c+' em leque'} + ${P.t2}`}</b></div>
    ${chk(bl>=0.63-E&&bl<=0.65+E,`Blondel 2e+p = ${fmt(bl*100,1)} cm (63–65)`)}
    ${chk(eR>=0.16-E&&eR<=0.18+E,'Espelho 16–18 cm (NBR 9050)')}
    ${chk(st.p>=0.28-E&&st.p<=0.32+E,'Piso 28–32 cm (NBR 9050)')}
    ${f==='reta'?chk(st.len>=need-1e-3,`Comprimento ≥ ${fmt(need*100,0)} cm`):''}
    ${temPat?chk(patV>=st.w-E,`Patamar ≥ largura (${fmt(st.w*100,0)} cm) <span class="avalidar">A VALIDAR</span>`):''}
    ${P.erro?`<div class="small" style="color:#b03a2e;margin-top:4px">${P.erro}</div>`:''}
    <button class="btn act" id="sRot">⟳ Girar 90° (sentido de subida)</button>
    ${MIR_BTNS}
    <button class="btn act del" id="fDel">Excluir escada</button>
    <div class="small" style="margin-top:12px"><b>Recalcular</b>: ajusta o nº de degraus à altura mantendo o espelho perto do informado (16–18 cm) e calcula o piso por Blondel (2e+p = 64 cm, 28–32 cm). Com n espelhos há n−1 pisos: o patamar conta 1; o leque, 3 no L e 6 no U.<br>Arraste no desenho: a escada encaixa nas faces das paredes (🧲).</div>`;
    const num=id=>Math.max(0,+$(id).value)/100, upd=fn=>()=>{snapshot();fn();render();};
    $('sF').onchange=upd(()=>{ st.forma=$('sF').value; if(st.forma==='reta') blondel(st); });
    if($('sLq')) $('sLq').onchange=upd(()=>st.leque=$('sLq').checked);
    if($('sGe')) $('sGe').onclick=upd(()=>st.giro='esq'); if($('sGd')) $('sGd').onclick=upd(()=>st.giro='dir');
    $('sW').onchange=upd(()=>st.w=Math.max(0.3,num('sW'))); if($('sL')) $('sL').onchange=upd(()=>st.len=Math.max(0.3,num('sL')));
    if($('sN1')) $('sN1').onchange=upd(()=>st.n1=Math.max(1,Math.round(+$('sN1').value)||1));
    if($('sPt')) $('sPt').onchange=upd(()=>st.pat=Math.max(0.3,num('sPt'))); if($('sV')) $('sV').onchange=upd(()=>st.vao=num('sV'));
    $('sH').onchange=upd(()=>st.h=Math.max(0.1,num('sH'))); $('sE').onchange=upd(()=>st.e=Math.max(0.05,num('sE')));
    $('sP').onchange=upd(()=>st.p=Math.max(0.1,num('sP'))); $('sD').onchange=upd(()=>st.dims=$('sD').checked);
    $('sCalc').onclick=upd(()=>blondel(st)); $('sRot').onclick=rotateSel; $('fDel').onclick=deleteSel; bindMirror(); return;
  }
  if(sel&&sel.kind==='dim'){ const d=cota(sel.id), L=Math.hypot(d.b.x-d.a.x,d.b.y-d.a.y);
    s.innerHTML=`<h3>Cota</h3><div class="kv"><span>Comprimento</span><b>${fmt(L)} m</b></div>
    <button class="btn act del" id="fDel">Excluir cota (Del)</button>`;
    $('fDel').onclick=deleteSel; return;
  }
  if(sel&&sel.kind==='room'){ const r=room(sel.id); const A=aUtil(r), Pm=pUtil(r), H=r.h||2.8, bb=bbox(r.pts), u=unitOf(r.id);
    const ops=S.openings.filter(o=>o.room===r.id); const vaos=ops.reduce((a,o)=>a+o.w*(o.ht??(OPEN_DEF[o.type]||OPEN_DEF.door).ht),0);
    s.innerHTML=`<h3>${EMBUTIDO&&SIMPLES?'Compartimento':'Cômodo'}</h3>${EMBUTIDO&&SIMPLES?blocoAbrigo(r):''}
    <label>Nome</label><input id="fName" list="presets" value="${esc(r.name)}"><datalist id="presets">${PRESETS.map(p=>`<option>${p}</option>`).join('')}</datalist>
    ${EMBUTIDO&&SIMPLES?'':'<div class="small" style="margin-top:6px">UH: '+(u?`<a href="#" id="goUnit">${esc(u.name)}</a>`:'— nenhuma (<kbd>Shift</kbd>+clique em outros cômodos para agrupar)')+'</div>'}
    ${isRect(r)?`<div class="row"><div><label>Largura interna (m)</label><input id="fW" type="number" step="0.05" min="0.3" value="${r3(bb.x1-bb.x0-paredeDe(r))}"></div><div><label>Compr. interno (m)</label><input id="fH" type="number" step="0.05" min="0.3" value="${r3(bb.y1-bb.y0-paredeDe(r))}"></div></div>`:`<div class="small" style="margin-top:8px">Formato livre (${r.pts.length} vértices). Arraste vértices ou paredes para ajustar.</div>`}
    <div class="row"><div><label title="Espessura das paredes deste cômodo; vazio = a padrão da barra (${fmt(WALL*100,1).replace(',0','')} cm)">Parede (cm)</label><input id="fWall" type="number" step="0.5" min="3" max="100" value="${r.wall?r3(r.wall*100):''}" placeholder="${fmt(WALL*100,1).replace(',0','')} (padrão)"></div><div></div></div>
    <div class="row"><div><label>Pé-direito (m)</label><input id="fPd" type="number" step="0.05" value="${H}"></div><div><label>Piso</label><select id="fFl">${Object.entries(FLOORS).map(([k,v])=>`<option value="${k}" ${k===(r.floor||'liso')?'selected':''}>${v.name}</option>`).join('')}</select></div></div>
    ${EMBUTIDO&&!SIMPLES?blocoCodigoObras(r):''}
    <h4>Quantitativos</h4>
    <div class="kv"><span>Área útil (piso)</span><b>${fmt(A)} m²</b></div>
    <div class="kv"><span>Perímetro interno</span><b>${fmt(Pm)} m</b></div>
    <div class="kv"><span>Área de parede (bruta)</span><b>${fmt(Pm*H)} m²</b></div>
    <div class="kv"><span>Vãos (portas/janelas)</span><b>− ${fmt(vaos)} m²</b></div>
    <div class="kv"><span>Área de parede (líquida)</span><b>${fmt(Pm*H-vaos)} m²</b></div>
    <div class="kv"><span>Volume</span><b>${fmt(A*H)} m³</b></div>
    <div class="kv"><span>Portas / Janelas</span><b>${ops.filter(isDoor).length} / ${ops.filter(o=>o.type==='window').length}</b></div>
    <button class="btn act" id="fDup">⧉ Duplicar (Ctrl+D)</button>
    <button class="btn act" id="fRot">⟳ Girar 90°</button>
    ${MIR_BTNS}
    <button class="btn act del" id="fDel">Excluir cômodo</button>
    <div class="small" style="margin-top:12px">Dica: clique numa cota da parede para digitar a medida; duplo clique num vértice remove; duplo clique no marcador do meio da parede (ou botão direito → <i>Adicionar vértice aqui</i>) cria um vértice novo e o retângulo vira polígono; arrastar a parede ao lado dele faz um degrau. <kbd>Shift</kbd> no arrasto: só na horizontal ou na vertical.</div>`;
    $('fName').onfocus=snapshot; $('fName').oninput=e=>{r.name=e.target.value;renderText();renderNav();};
    if($('fW')){ const apply=()=>{snapshot(); const W=Math.max(.3,+$('fW').value)+paredeDe(r), Hh=Math.max(.3,+$('fH').value)+paredeDe(r); const x0=bb.x0,y0=bb.y0;
      r.pts=r.pts.map(p=>({x:p.x>bb.x0+1e-6?x0+W:x0, y:p.y>bb.y0+1e-6?y0+Hh:y0})); S.openings.filter(o=>o.room===r.id).forEach(clampT); render(); };
      $('fW').onchange=apply; $('fH').onchange=apply; }
    // espessura própria (cm): vazio volta à padrão da barra
    $('fWall').onchange=e=>{ const v=parseFloat(String(e.target.value).replace(',','.')); snapshot(); if(v>=3&&v<=100) r.wall=r3(v/100); else delete r.wall; render(); };
    $('fPd').onchange=e=>{snapshot();r.h=+e.target.value;render();};
    $('fFl').onchange=e=>{snapshot();r.floor=e.target.value;render();};
    $('fDup').onclick=duplicate; $('fRot').onclick=rotateSel; $('fDel').onclick=deleteSel; bindMirror();
    if($('goUnit')) $('goUnit').onclick=e=>{e.preventDefault();sel={kind:'unit',id:u.id};render();};
    if(EMBUTIDO) (SIMPLES?ligarAbrigo(r):ligarCodigoObras(r));
    return;
  }
  if(sel&&sel.kind==='opening'){ const o=op(sel.id), r=room(o.room), t=o.type, D=OPEN_DEF[t]||OPEN_DEF.door, q=openSides(o);
    s.innerHTML=`<h3>${D.name}</h3><div class="small">Em: ${esc(r?r.name:'—')}</div>
    <label>Tipo</label><select id="oT">${Object.entries(OPEN_DEF).map(([k,v])=>`<option value="${k}" ${k===t?'selected':''}>${v.name}</option>`).join('')}</select>
    <div class="row"><div><label>Largura (m)</label><input id="oW" type="number" step="0.05" value="${o.w}"></div><div><label>Altura (m)</label><input id="oH" type="number" step="0.05" value="${o.ht??D.ht}"></div></div>
    ${q?`<div class="row"><div><label>Afast. ${q.nm[0]} (m)</label><input id="oD0" type="number" step="0.05" min="0" value="${r3(q.c0-q.s0)}"></div><div><label>Afast. ${q.nm[1]} (m)</label><input id="oD1" type="number" step="0.05" min="0" value="${r3(q.s1-q.c1)}"></div></div>`:''}
    ${t==='window'?`<label>Peitoril (m)</label><input id="oP" type="number" step="0.05" value="${o.sill??1.0}">`:''}
    ${t==='window'||isDoor(o)?`<label>Área de iluminação (m² ou % ${t==='window'?'da janela':'da porta'})</label><input id="oI" value="${esc(o.ilum??'')}" placeholder="${t==='window'?'vazio: toda a janela':'vazio: porta cega'}">
      <div class="small" id="oIInfo">${ilumTxt(o)}</div>
      <label>Área de ventilação (m² ou % ${t==='window'?'da janela':'da porta'})</label><input id="oV" value="${esc(o.vent??'')}" placeholder="ex.: 0,60 ou 50%">
      <div class="small" id="oVInfo">${ventTxt(o)||(t==='window'?'Parte da janela que abre (Código de Obras, Art. 124).':'Porta com veneziana ou tela: a parte que ventila.')}</div>`:''}
    ${t==='pivot'?`<label>Distância batente–pivô (m)</label><input id="oDp" type="number" step="0.01" min="0.05" value="${o.dp??D.dp}">`:''}
    ${t==='slide'?`<label>Quantidade de folhas</label><input id="oLv" type="number" min="1" max="6" step="1" value="${o.leaves??D.leaves}">`:''}
    ${t==='door'||t==='pivot'?`<div class="small" style="margin-top:8px"><b>Posição de abertura:</b> clique numa das 4 bolinhas azuis no desenho.</div>
      <div class="row"><button class="btn act" id="oFlip">⇅ Inverter lado</button><button class="btn act" id="oHinge">⇆ Inverter ${t==='pivot'?'pivô':'dobradiça'}</button></div>`:''}
    ${t==='slide'?`<div class="row"><button class="btn act" id="oFlip">⇅ Inverter lado</button><button class="btn act" id="oHinge">⇆ Inverter sentido</button></div>`:''}
    <button class="btn act${isCentered(o)?' on':''}" id="oCenter" title="Mesmo afastamento dos dois lados (ao arrastar, ela gruda no centro)">⇔ ${isCentered(o)?'Centralizada na parede':'Centralizar na parede'}</button>
    ${blocoModelos(o)}
    <div class="small" style="margin-top:8px">Arraste no desenho para deslizar ao longo da parede (perto do centro, ela gruda nele), ou clique nos afastamentos azuis para digitar.</div>
    <button class="btn act del" id="fDel">Excluir</button>`;
    $('oT').onchange=e=>{snapshot(); const nt=e.target.value, nd=OPEN_DEF[nt]; o.type=nt; o.ht=camposDoModeloAtivo(nt).ht??nd.ht;
      if(nd.dp&&o.dp==null) o.dp=nd.dp; if(nd.leaves&&o.leaves==null) o.leaves=nd.leaves; if(nt==='window'&&o.sill==null) o.sill=nd.sill; render();};
    $('oW').onchange=e=>{snapshot();o.w=Math.max(.3,+e.target.value); if(o.dp) o.dp=Math.min(o.dp,o.w/2); clampT(o);render();};
    $('oH').onchange=e=>{snapshot();o.ht=+e.target.value;renderSide();};
    if($('oP')) $('oP').onchange=e=>{snapshot();o.sill=+e.target.value;};
    [0,1].forEach(k=>{ if($('oD'+k)) $('oD'+k).onchange=e=>setOpenDist(o,k,Math.max(0,+e.target.value)); });
    if($('oDp')) $('oDp').onchange=e=>{snapshot();o.dp=Math.min(o.w/2,Math.max(0.05,+e.target.value));render();};
    if($('oLv')) $('oLv').onchange=e=>{snapshot();o.leaves=Math.min(6,Math.max(1,Math.round(+e.target.value)||1));render();};
    $('oCenter').onclick=()=>{snapshot();centerOpening(o);render();};
    ligarModelos(o);
    if($('oI')){ $('oI').oninput=e=>{ $('oIInfo').textContent=ilumTxt({...o,ilum:e.target.value}); };
      $('oI').onchange=e=>{snapshot();o.ilum=e.target.value.trim();render();}; }
    if($('oV')){ $('oV').oninput=e=>{ $('oVInfo').textContent=ventTxt({...o,vent:e.target.value}); };
      $('oV').onchange=e=>{snapshot();o.vent=e.target.value.trim();render();}; }
    if($('oFlip')) $('oFlip').onclick=()=>{snapshot();o.flip=!o.flip;render();};
    if($('oHinge')) $('oHinge').onclick=()=>{snapshot();o.hinge=!o.hinge;render();};
    $('fDel').onclick=deleteSel; return;
  }
  // geral
  const tot=S.rooms.reduce((a,r)=>a+aUtil(r),0);
  const totPav=S.floors.reduce((a,p)=>a+pavArea(p)*(p.rep||1),0), totUH=S.floors.reduce((a,p)=>a+p.units.length*(p.rep||1),0);
  s.innerHTML=`<h3>Geral</h3><div class="small">Selecione um cômodo, porta ou janela para editar.</div>
  ${generalBuilding(totPav,totUH)}
  <details class="sec" ${S.rooms.length<=8?'open':''}><summary><h4>Ambientes (${S.rooms.length})</h4><b>${fmt(tot)} m²</b></summary>
  ${S.rooms.map(r=>`<div class="kv link" data-sel="${r.id}"><span>${esc(r.name)}</span><b>${fmt(aUtil(r))} m²</b></div>`).join('')||'<div class="small">Nenhum cômodo ainda.</div>'}
  </details>
  <div class="kv"><span>Portas / Janelas${S.stairs.length?' / Escadas':''}</span><b>${S.openings.filter(isDoor).length} / ${S.openings.filter(o=>o.type==='window').length}${S.stairs.length?' / '+S.stairs.length:''}</b></div>
  ${siteSection()}
  <button class="btn act" id="gHelp">❓ Como usar (F1)</button>`;
  $('gHelp').onclick=openHelp;
  s.querySelectorAll('[data-sel]').forEach(d=>d.onclick=()=>{sel={kind:'room',id:d.dataset.sel};setTool('select');});
  s.querySelectorAll('[data-typo]').forEach(d=>d.onclick=()=>openEditor('uh',d.dataset.typo));
  s.querySelectorAll('[data-blk]').forEach(d=>d.onclick=()=>{sel={kind:'block',id:d.dataset.blk};render();});
  bindSite();
  $('gOrg').onclick=()=>openEditor(); $('gTypo').onclick=toggleTypoView; $('g3d').onclick=open3D;
}
// resumo do edifício no painel Geral + atalhos para o organizador
function generalBuilding(totPav,totUH){ return `<h4>Edifício</h4>
  <div class="kv"><span>UHs</span><b>${S.units.length}</b></div>
  ${S.units.length?`<div style="display:flex;flex-wrap:wrap;gap:4px;margin:6px 0">${typoChips(S.units)}</div>`:''}
  <div class="kv"><span>Pavimentos · Blocos</span><b>${S.floors.length} · ${S.blocks.length}</b></div>
  ${S.floors.length?`<div class="kv"><span><b>Total (com repetições)</b></span><b>${fmt(totPav)} m² · ${totUH} UHs</b></div>`:''}
  ${S.blocks.map(b=>{ const H=blockHeight(b); return H.total?`<div class="kv link" data-blk="${b.id}"><span>${esc(b.name)} · ${blockStats(b).floors} andares</span><b title="altura total">${fmt(H.total)} m</b></div>`:''; }).join('')}
  <button class="btn act on" id="gOrg">🏢 Organizar UHs, pavimentos e blocos (O)</button>
  <div class="row"><button class="btn act" id="gTypo">${UHVIEW?'✓ ':''}🎨 Tipologias (T)</button><button class="btn act" id="g3d">🧊 3D</button></div>
  <div class="small" style="margin-top:6px">Criar UH: selecione os cômodos no desenho (<kbd>Shift</kbd>+clique ou arrastando uma janela) e clique em “Criar UH”.</div>`; }
// seletor de tipologia (lista + "Nova…") e de pavimento, usados no painel e no organizador
function typoSelect(id,cur,attrs=''){ const opts=allTypos();
  return `<select id="${id||''}" ${attrs} class="typoSel" style="border-left:6px solid ${typoColor(cur)}"><option value="">— sem tipologia —</option>${opts.map(t=>`<option ${t===cur?'selected':''}>${esc(t)}</option>`).join('')}<option value="__new">＋ Nova tipologia…</option></select>`; }
function bindTypoSelect(elm,apply){ elm.onchange=()=>{ let v=elm.value;
  if(v==='__new'){ v=(prompt('Nome da nova tipologia (ex.: Canto 3Q, Meio 2Q, Duplex):')||'').trim(); if(!v){ renderSide(); renderEditor(); return; } }
  apply(v); }; }
function pavSelect(id,cur,attrs=''){ return `<select id="${id||''}" ${attrs}><option value="">— sem pavimento —</option>${S.floors.filter(p=>!isPlat(p)).map(p=>`<option value="${p.id}" ${p.id===cur?'selected':''}>${esc(p.name)} (${esc(p.type)})</option>`).join('')}</select>`; }
// etiquetas coloridas "4 Canto · 6 Meio" (clicar abre o organizador filtrado)
function countChips(m,active,attr='typo'){ return Object.entries(m).map(([k,v])=>`<span class="chip${active===k?' on':''}" data-${attr}="${esc(k)}" style="--c:${typoColor(k)}"><i></i>${v} ${esc(k)}</span>`).join(''); }
const typoChips=us=>countChips(typoCount(us));
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// alturas do bloco: até a cobertura (última laje) e total com a platibanda
function heightRows(b){ const H=blockHeight(b); if(!H.total) return '';
  return `<div class="kv"><span>Altura até a cobertura</span><b>${fmt(H.roof)} m</b></div>`+
    (H.total>H.roof?`<div class="kv"><span><b>Altura total</b> <span class="small">(c/ platibanda)</span></span><b>${fmt(H.total)} m</b></div>`:''); }
