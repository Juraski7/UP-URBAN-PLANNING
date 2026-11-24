'use strict';
// ================= menu do botão direito =================
// Clique direito (sem arrastar) no desenho: ações do que está sob o mouse. Mantém a seleção atual
// quando o clique cai dentro dela (ex.: num cômodo de uma UH selecionada).
function openCtx(cx,cy,h,w){
  // decide o alvo e ajusta a seleção
  const rid=h&&(h.kind==='room'?h.id:h.kind==='wall'||h.kind==='dimtxt'?h.v.split('|')[0]:h.kind==='opening'&&op(h.id)&&travado(op(h.id).room)?op(h.id).room:null);
  if(h&&(h.kind==='vertex'||h.kind==='edge')){ /* mantém o cômodo selecionado */ }
  else if(rid){ if(!selRoomIds().includes(rid)) sel=alvoDoComodo(rid); }      // grupo travado: o menu é do grupo
  else if(h&&['opening','stair','dim'].includes(h.kind)) sel={kind:h.kind,id:h.id};
  else if(!h) sel=null;
  if(tool!=='select') setTool('select'); render();
  const I=ctxItems(w); if(!I.length) return;
  const m=$('ctxMenu');
  m.innerHTML=I.map((it,i)=>it==='hr'?'<hr>':it.ttl?`<div class="ttl">${esc(it.ttl)}</div>`
    :`<button data-i="${i}" class="${it.del?'del':''}">${it.dot?`<span><span style="color:${it.dot}">●</span> ${esc(it.t)}</span>`:`<span>${it.t}</span>`}${it.k?`<kbd>${it.k}</kbd>`:''}</button>`).join('');
  m.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{ closeCtx(); I[+b.dataset.i].f(); });
  m.hidden=false; const r=m.getBoundingClientRect();
  m.style.left=Math.min(cx,innerWidth-r.width-8)+'px'; m.style.top=Math.min(cy,innerHeight-r.height-8)+'px'; }
function closeCtx(){ $('ctxMenu').hidden=true; }

function ctxItems(w){ const k=sel&&sel.kind, I=[], add=(t,f,o={})=>I.push({t,f,...o}), hr=()=>I.push('hr');
  const sair=()=>{ if(dentro){ hr(); add('↩ Sair da edição',()=>{ sel=null; dentro=null; render(); },{k:'Esc'}); } };
  // pavimento: escolher o bloco (ou criar um) direto no menu
  const blocos=p=>{ const b=blockOf(p.id); I.push({ttl:'Bloco'});
    S.blocks.forEach(x=>add('🏙 '+esc(x.name)+(x===b?'  ✓':''),()=>{ if(x!==b) addToBlock(x,p.id); }));
    add('＋ Novo bloco com este pavimento',()=>novoBloco([p.id]));
    if(b) add('Tirar do bloco',()=>{ snapshot(); b.floors=b.floors.filter(id=>id!==p.id); render(); }); };
  const mirror=()=>{ add('Espelhar ↔',()=>mirrorSel('h'),{k:'X'}); add('Espelhar ↕',()=>mirrorSel('v'),{k:'Shift+X'}); };
  const typos=u=>{ I.push({ttl:'Tipologia'}); allTypos().forEach(t=>add(t+(u.typo===t?'  ✓':''),()=>{ snapshot(); u.typo=t; render(); },{dot:typoColor(t)}));
    add('＋ Nova tipologia…',()=>{ const t=(prompt('Nome da nova tipologia:')||'').trim(); if(t){ snapshot(); u.typo=t; render(); } }); };
  if(!k){ I.push({ttl:'Desenho'});
    add('▭ Desenhar cômodo',()=>setTool('rect'),{k:'R'}); add('⬠ Contorno livre',()=>setTool('poly'),{k:'P'});
    hr(); add('⤢ Enquadrar tudo',fit); add('🧊 Ver em 3D',open3D,{k:'3'}); add('🏢 Organizar edifício',()=>openEditor(),{k:'O'}); add('❓ Como usar',openHelp,{k:'F1'}); }
  else if(k==='room'){ const r=room(sel.id), u=unitOf(r.id); I.push({ttl:r.name});
    const vertice=()=>add('＋ Adicionar vértice aqui (vira polígono)',()=>verticeNoPonto(r,w),{k:'2× clique ●'});
    if(typeof SIMPLES!=='undefined'&&SIMPLES){ TIPOS_ABRIGO.filter(([v])=>v!==tipoAbrigoDe(r)).forEach(([v,t])=>add(`${v==='org'?'🟩':'🟦'} Tornar ${t.toLowerCase()}`,()=>{ snapshot(); definirTipoAbrigo(r,v); render(); }));
      hr(); vertice(); add('⧉ Duplicar',duplicate,{k:'Ctrl+D'}); add('⟳ Girar 90°',rotateSel); hr(); add('Excluir compartimento',deleteSel,{k:'Del',del:1}); }
    else { if(u) add(`🏠 Selecionar a UH “${esc(u.name)}”`,()=>{ sel={kind:'unit',id:u.id}; render(); });
    else add('🏠 Criar UH com este cômodo',()=>createUnit([r.id],''));
    vertice(); add('⧉ Duplicar',duplicate,{k:'Ctrl+D'}); add('⟳ Girar 90°',rotateSel); mirror();
    hr(); add('Excluir cômodo',deleteSel,{k:'Del',del:1}); sair(); } }
  else if(k==='rooms'){ I.push({ttl:sel.ids.length+' cômodos'});
    add('🏠 Criar UH com a seleção',()=>createUnit(sel.ids,'')); add('⧉ Duplicar',duplicate,{k:'Ctrl+D'}); add('⟳ Girar 90°',rotateSel); mirror();
    hr(); add(`Excluir ${sel.ids.length} cômodos`,deleteSel,{k:'Del',del:1}); sair(); }
  else if(k==='unit'){ const u=unit(sel.id), nb=unitNums(u); I.push({ttl:(nb?nb.txt+' · ':'')+u.name});
    add('✏️ Editar os cômodos da UH',()=>entrarNoGrupo({kind:'unit',id:u.id}),{k:'2× clique'}); hr();
    typos(u); hr();
    add('⧉ Duplicar UH',dupUnit,{k:'Ctrl+D'}); add('⟳ Girar 90°',rotateSel); mirror(); add('🏢 Abrir no organizador',()=>openEditor('uh'));
    hr(); add('Desagrupar UH (mantém cômodos)',deleteSel,{del:1}); sair(); }
  else if(k==='pav'){ const p=pav(sel.id); I.push({ttl:p.name});
    if(!isPlat(p)){ add('✏️ Editar as UHs do pavimento',()=>entrarNoGrupo({kind:'pav',id:p.id}),{k:'2× clique'}); hr(); }
    if(!isPlat(p)){ add('⧉ Duplicar pavimento',dupPav,{k:'Ctrl+D'}); add('⟳ Girar 90°',rotateSel); mirror(); } add('🧊 Ver em 3D',open3D); add('🏢 Abrir no organizador',()=>openEditor('pav'));
    blocos(p); hr(); add('Desagrupar pavimento',deleteSel,{del:1}); }
  else if(k==='block'){ const b=blk(sel.id), H=blockHeight(b); I.push({ttl:b.name+(H.total?' · '+fmt(H.total)+' m':'')}); add('🧊 Ver em 3D',open3D);
    if(!b.floors.some(id=>isPlat(pav(id)))) add('＋ Platibanda no topo',()=>addPlatibanda(b)); add('🏢 Abrir no organizador',()=>openEditor('blk')); }
  else if(k==='opening'){ const o=op(sel.id), set=f=>()=>{ snapshot(); f(); render(); }; I.push({ttl:(OPEN_DEF[o.type]||OPEN_DEF.door).name});
    add('⇔ Centralizar na parede',set(()=>centerOpening(o)));
    if(o.type!=='window'&&o.type!=='opening'){ add('⇅ Inverter lado',set(()=>o.flip=!o.flip)); add(o.type==='slide'?'⇆ Inverter sentido':'⇆ Inverter dobradiça',set(()=>o.hinge=!o.hinge)); }
    if(tiposTrocaveis(o.type).length>1) I.push({ttl:'Trocar por'}); Object.entries(OPEN_DEF).filter(([t])=>t!==o.type&&tiposTrocaveis(o.type).includes(t)).forEach(([t,d])=>add(d.name,set(()=>{ o.type=t; o.ht=d.ht;
      if(d.dp&&o.dp==null) o.dp=d.dp; if(d.leaves&&o.leaves==null) o.leaves=d.leaves; if(t==='window'&&o.sill==null) o.sill=d.sill; })));
    hr(); add('Excluir',deleteSel,{k:'Del',del:1}); }
  else if(k==='stair'){ const st=stairO(sel.id); I.push({ttl:'Escada'});
    add('⟳ Recalcular (Blondel)',()=>{ snapshot(); blondel(st); render(); }); add('⟳ Girar 90°',rotateSel);
    if(st.forma==='L'||st.forma==='U') add('⇆ Inverter o lado do giro',()=>{ snapshot(); st.giro=st.giro==='esq'?'dir':'esq'; render(); }); add('⧉ Duplicar',duplicate,{k:'Ctrl+D'}); mirror();
    hr(); add('Excluir escada',deleteSel,{k:'Del',del:1}); }
  else if(k==='dim'){ I.push({ttl:'Cota'}); add('Excluir cota',deleteSel,{k:'Del',del:1}); }
  return I; }

document.addEventListener('pointerdown',e=>{ const m=$('ctxMenu'); if(!m.hidden&&!m.contains(e.target)) closeCtx(); },true);
window.addEventListener('wheel',closeCtx,{passive:true});
