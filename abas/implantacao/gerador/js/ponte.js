/* GERADOR DE VAGAS — ponte com o UP! Urban Planning (moldura da aba Estudo de Massas). Só age embutido (EMBUTIDO, js/up.js).
   Mensagens (postMessage):
     gerador → UP  { app: 'gerador', tipo: 'pronto' }
                   { app: 'gerador', tipo: 'estado', estado (texto JSON, vai no .jsk), resumo, svg, inicial }
                   { app: 'gerador', tipo: 'campo', chave, valor }  (campo espelhado mudado aqui: o UP! muda o da aba Projeto)
                     inicial: o estado é o mesmo que acabou de chegar do projeto (o UP! não o conta como alteração)
     UP → gerador  { app: 'up', tipo: 'carregar', terreno, campos, origem, sugeridos, espelhados, tipos, fixos, estado }
                   { app: 'up', tipo: 'atualizar', ... }  (o projeto mudou: os mesmos dados, sem o estado)
                   { app: 'up', tipo: 'mostrar' }         (a moldura apareceu: enquadra o desenho)
   terreno = { pts ([x, y] m, x leste, y norte), frente (índice do lado), geo ({ lng0, lat0, kx, ky }), nome, assinatura }
   campos  = { 'p:vagaL': 2.4, 'b:afastBlocos': 6, ... } valores do projeto, TRAVADOS na tela (origem: de onde vêm)
   sugeridos = { 'p:vagaL': 2.4, ... } valores do projeto que o usuário pode trocar aqui (aplicados quando mudam no projeto)
   espelhados = { 'p:pistasOpcao': '1', 'p:perp': '1', 'p:divisa': 'LOTE' } o mesmo campo da aba Projeto, nos dois sentidos
   tipos   = tipos de bloco do passo Bloco da planta (aba Compartimentos), no formato de MB.TIPOS_REFERENCIA; [] = nenhum
   estado  = { armazem (o que o gerador guardaria no navegador), assinatura do terreno, frenteProjeto, vagas (o resultado
             escolhido da aba 1), blocos (a simulação da frente: o arranjo escolhido e o ajuste à mão), sugeridos } */
'use strict';

(() => {
    if (!EMBUTIDO) return;
    const ORIGEM_MSG = location.protocol === 'file:' ? '*' : location.origin;
    const origemValida = e => location.protocol === 'file:' || e.origin === location.origin;
    const enviar = msg => parent.postMessage({ app: 'gerador', ...msg }, ORIGEM_MSG);
    let carregando = false, capturando = false, timer = 0, base = '', ultimo = null, atualizacaoPendente = null;

    // o terreno vem do projeto (aba Imóvel): sem desenhar, editar, importar, exemplos nem limpar
    ['[data-modo="desenhar"]', '[data-modo="editar"]', '.btn-arquivo', '#exemplos', '#limpar'].forEach(q => document.querySelectorAll(q).forEach(el => { el.style.display = 'none'; }));
    document.body.classList.add('embutido');
    $('marca-sub').textContent = 'terreno, recuos e exigências do projeto';
    const notaFim = document.querySelector('#resultado > p.nota:last-child');
    if (notaFim) notaFim.textContent = 'Parâmetros "A VALIDAR" ainda sem lei conferida. Terreno, frente, recuos, exigências, faixa de acúmulo e blocos vêm do projeto (UP!).';

    /* =========================================================
       DO PROJETO PARA A TELA
       ========================================================= */
    const campo = k => { const [t, n] = k.split(':'); return document.querySelector(`[data-${t}="${n}"]`); };
    function porValor(el, v) {
        if (el.type === 'checkbox') el.checked = !!v;
        else if (el.tagName === 'SELECT') el.value = String(v);
        else el.value = typeof v === 'number' ? fmt(v, 2) : String(v);
    }
    function aplicarCampos(m) {
        Object.entries(m.campos || {}).forEach(([k, v]) => {
            const el = campo(k);
            if (!el || v == null) return;
            porValor(el, v);
            el.disabled = true;
            el.classList.add('do-projeto');
            el.closest('label').title = 'Vem do projeto: ' + ((m.origem || {})[k] || 'UP!') + '. Mude lá.';
        });
        // sugeridos e espelhados: aplicados quando o valor do projeto muda (o usuário pode ter outro aqui; "comparar 1 e 2 pistas"
        // fica até o Projeto mudar as pistas)
        const antes = lerJson(ARMAZEM.getItem('up-sugeridos')) || {}, novos = { ...(m.sugeridos || {}), ...(m.espelhados || {}) };
        Object.entries(novos).forEach(([k, v]) => { const el = campo(k); if (el && v != null && antes[k] !== v) porValor(el, v); });
        ARMAZEM.dados['up-sugeridos'] = JSON.stringify(novos);
        // espelhados: o mesmo campo da aba Projeto; mudar aqui muda lá (o UP! recalcula e devolve o valor)
        Object.keys(m.espelhados || {}).forEach(k => {
            const el = campo(k);
            if (!el) return;
            el.disabled = false; el.classList.remove('do-projeto'); el.classList.add('espelho');
            el.closest('label').title = `Mesmo campo da aba Projeto (${(m.origem || {})[k] || 'faixa de acúmulo'}): mudar aqui muda lá.`;
            if (el.dataset.espelho) return;
            el.dataset.espelho = k;
            el.addEventListener('change', () => enviar({ tipo: 'campo', chave: k, valor: el.type === 'checkbox' ? el.checked : el.value }));
        });
    }
    /* tipos do projeto no lugar dos de referência; medidas travadas, só "usar" fica com o usuário (doProjeto: a marcação
       guardada no projeto; senão, a que está na tela) */
    function aplicarTipos(tipos, doProjeto) {
        if (!Array.isArray(tipos)) return;
        MB.TIPOS_REFERENCIA.splice(0, MB.TIPOS_REFERENCIA.length, ...tipos);
        const usar = doProjeto ? ((lerJson(ARMAZEM.getItem(CHAVE_BL)) || {}).campos || {})
            : Object.fromEntries([...document.querySelectorAll('[data-t$=":usar"]')].map(el => [el.dataset.t, el.checked]));
        montarTipos();
        document.querySelectorAll('[data-t]').forEach(el => {
            if (el.type === 'checkbox') { if (el.dataset.t in usar) el.checked = !!usar[el.dataset.t]; return; }
            el.disabled = true; el.classList.add('do-projeto');
        });
        const sec = $('sec-blocos');
        sec.querySelector('h3').innerHTML = 'BLOCOS <small>DO PROJETO</small>';
        sec.querySelector('.nota').textContent = tipos.length
            ? 'Tipos de bloco do passo Bloco da planta (aba Compartimentos): forma, medidas, pavimentos, apartamentos e entorno (gramado + calçada) vêm de lá. Aqui, escolha quais entram.'
            : 'Nenhum tipo de bloco de apartamentos no projeto: desenhe os blocos no passo Bloco da planta (aba Compartimentos).';
    }
    const lerJson = t => { try { return JSON.parse(t); } catch (e) { return null; } };
    const cenDe = (c, p) => MOTOR.cenario(c.args.mundo, c.args.iFrente, p, c.args.obstaculos);

    /* resultados guardados no projeto: a aba 1 com a alternativa escolhida; a simulação da aba 2 com o arranjo escolhido */
    function restaurar(e) {
        if (e.vagas) {
            const r = e.vagas;
            r.cen = cenDe(r.cen, r.p);
            resultado = r; sel = 0; selChave = null;
            cenarios = [{ frente: r.frente, comp: compLado(r.frente), resultado: r }];
        }
        if (e.blocos) {
            const s = e.blocos;
            s.cen0 = MOTOR.cenario(s.mundo, s.iFrente, s.p, s.obstFixos);
            const res = a => { if (a && a.res) a.res.cen = cenDe(a.res.cen, a.res.p); };
            s.niveis.forEach(n => n.progs.forEach(pr => pr.arranjos.forEach(res)));
            if (s.manual) { res(s.manual); s.manual.origem = s.niveis[0] && s.niveis[0].progs[0].arranjos[0]; }
            BL.sims.set(s.frente, s);
            BL.sel = null;
        }
    }
    function terrenoDoProjeto(m, comEstado) {
        const t = m.terreno, e = comEstado || {};
        if (!t || !t.pts || t.pts.length < 3) {
            S = { terreno: [], frente: -1, obst: [], geo: null, nome: '' };
            terrenoMudou();
            $('avisos').innerHTML = '<div class="erro">Sem terreno no projeto: carregue ou desenhe o terreno na aba Imóvel.</div>';
            return false;
        }
        const mesmo = (comEstado ? e.assinatura : ultimo && ultimo.assinatura) === t.assinatura;
        if (!mesmo) {
            S = { terreno: t.pts, frente: t.frente, obst: [], geo: t.geo, nome: t.nome };
            terrenoMudou();
        } else {
            S.terreno = t.pts; S.geo = t.geo; S.nome = t.nome;
            const fp = comEstado ? e.frenteProjeto : ultimo.frente;
            if (fp !== t.frente) { S.frente = t.frente; frenteMudou(); }
        }
        ultimo = { assinatura: t.assinatura, frente: t.frente };
        return mesmo;
    }

    /* apoio e lazer construído da planta (cat lazer / apoio): postos no terreno depois das vagas (blocos-app.js, avaliarArranjo) */
    function aplicarFixos(fixos) {
        BL.fixos = Array.isArray(fixos) ? fixos : [];
        $('fixos-planta').textContent = BL.fixos.length ? 'Apoio e lazer construído da planta, postos depois das vagas onde tirarem menos: '
            + BL.fixos.map(f => `${f.qtd} × ${f.nome}`).join(', ') + '.' : '';
    }
    function carregar(m) {
        carregando = true;
        try {
            const e = typeof m.estado === 'string' ? lerJson(m.estado) || {} : {};
            if (modo !== 'nav') mudarModo('nav');
            if (aba !== 'vagas') mudarAba('vagas');
            ARMAZEM.dados = { ...(e.armazem || {}) };
            BL.sims.clear(); BL.sel = null; BL.verManual = false; cenarios = []; resultado = null; guardaVagas = null;
            abrirLocal();                                     // S e os campos da aba 1
            const abaSalva = abrirBlocos();                   // os campos da aba 2
            if (ARMAZEM.getItem(CHAVE_BL + '-regras') !== assinaturaRegras) { aplicarRegras(); ARMAZEM.dados[CHAVE_BL + '-regras'] = assinaturaRegras; }
            aplicarTipos(m.tipos, true);
            aplicarFixos(m.fixos);
            aplicarCampos(m);
            if (terrenoDoProjeto(m, e)) restaurar(e);
            if ((abaSalva || 'blocos') === 'blocos') {                  // o Estudo de Massas abre em BLOCOS × VAGAS
                mudarAba('blocos');
                const s = simAtual();
                if (e.verManual && s && s.manual) { BL.verManual = true; resultado = s.manual.res || null; sel = 0; }
            }
            mostrarResultado(); mostrarCenarios(); mostrarSims();
            enquadrar();
        } finally { carregando = false; }
        base = estadoTexto();
        mandar(true);
    }
    function atualizar(m) {
        if (sinalAtual || BL.rodando) { atualizacaoPendente = m; return; }   // calculando: aplica assim que terminar
        atualizacaoPendente = null;
        aplicarTipos(m.tipos, false);
        aplicarFixos(m.fixos);
        aplicarCampos(m);
        terrenoDoProjeto(m, null);
        salvarLocal(); salvarBlocos(); render(); mostrarCenarios(); mostrarSims();   // mostrarSims: o aviso de simulação desatualizada
    }
    window.aplicarAtualizacaoPendente = () => { if (atualizacaoPendente && !sinalAtual && !BL.rodando) atualizar(atualizacaoPendente); };

    /* o quadro da aba Estudo de Massas do UP! (implantacao.js, painelNoGerador): os recuos dos blocos e o LEVAR AO PROJETO
       voltam ao UP!, que recalcula e manda o quadro de novo */
    function mostrarPainel(h) {
        const el = $('up-painel'), corpo = $('up-painel-corpo');
        el.hidden = !h; corpo.innerHTML = h || '';
        corpo.querySelectorAll('[data-up]').forEach(c => c.addEventListener('change', () => enviar({ tipo: 'campo', chave: 'up:' + c.dataset.up, valor: c.value })));
        corpo.querySelectorAll('[data-up-acao]').forEach(b => { b.onclick = () => enviar({ tipo: 'acao', acao: b.dataset.upAcao }); });
    }

    /* =========================================================
       DA TELA PARA O PROJETO
       ========================================================= */
    // números com 5 casas, sem as máscaras de "sem uso" (refeitas no próximo cálculo) nem os cenários (refeitos dos args)
    const enxugar = (k, v) => (k === 'mascara' ? undefined
        : k === 'cen' && v && v.args ? { args: v.args }
        : typeof v === 'number' ? Math.round(v * 1e5) / 1e5 : v);
    function resultadoVagas() {
        const g = aba === 'vagas' ? { resultado, sel } : guardaVagas, r = g && g.resultado;
        if (!r || r.parcial || !r.melhores || !r.melhores[g.sel]) return null;
        return { melhores: [r.melhores[g.sel]], cen: r.cen, p: r.p, frente: r.frente, tempo: r.tempo, stats: r.stats };
    }
    /* a simulação da frente atual só com o arranjo escolhido (o vencedor, se nada foi escolhido) e o ajuste à mão */
    function simulacaoBlocos() {
        const s = simAtual(), q = s && selecaoAtual();
        if (!s || !q) return s && s.manual ? { ...s, niveis: [], vencedor: null, cen0: undefined } : null;
        const n = s.niveis.find(x => x.k === q.k), pr = n && n.progs[q.i], a = pr && pr.arranjos[q.j ?? melhorArranjo(pr)];
        if (!a) return null;
        const so = { ...a, res: a.res ? { ...a.res, melhores: a.res.melhores.slice(0, 1) } : null };
        const manual = s.manual ? { ...s.manual, origem: null, res: s.manual.res ? { ...s.manual.res, melhores: s.manual.res.melhores.slice(0, 1) } : null } : null;
        return { ...s, cen0: undefined, A: undefined, manual, niveis: [{ ...n, progs: [{ ...pr, arranjos: [so] }] }], vencedor: { k: n.k, i: 0, j: 0, n: a.real }, reaberto: true };
    }
    const estadoTexto = () => JSON.stringify({ armazem: ARMAZEM.dados, assinatura: ultimo && ultimo.assinatura, frenteProjeto: ultimo && ultimo.frente,
                                               vagas: resultadoVagas(), blocos: simulacaoBlocos(), verManual: !!BL.verManual }, enxugar);

    const areaDe = P => Math.abs(GEOM.areaDe(P));
    function resumo() {
        const r = { aba };
        const lay = resultado && !resultado.parcial && resultado.melhores && resultado.melhores[sel];
        if (lay) {
            const x = lay.met || {}, esp = x.esp || {};
            Object.assign(r, { vagas: lay.n, pcd: esp.pcd || 0, idoso: esp.idoso || 0, lado: resultado.frente + 1, livre: x.semUso, lote: x.lote,
                titulo: tituloDe({ modo: lay.c.modo, familia: lay.c.familia, pistas: lay.pistas }),
                faixa: lay.F && lay.c.fx ? { veiculos: lay.F.o.veiculos, L: lay.F.L, pistas: lay.F.o.pistas } : null, temFaixa: !!resultado.p.faixa });
        }
        if (aba === 'blocos') {
            const s = simAtual(), a = arranjoSelecionado();
            if (s && a) {
                const q = selecaoAtual(), n = q && s.niveis.find(x => x.k === q.k);
                const ap = a.blocos.reduce((t, b) => t + (b.uh || 0), 0);
                // conferência das regras (corpo no recuo, entorno no lote, vãos entre blocos) e o menor afastamento corpo a corpo
                const prob = MB.conferirBlocos(s.cen0, a.blocos, s.pb, [], areasDe(s)), corpos = a.blocos.map(MB.corpo);
                let menor = Infinity;
                corpos.forEach((P, i) => corpos.forEach((Q, j) => { if (j > i) menor = Math.min(menor, MB.distPoli(P, Q)); }));
                const porTipo = s.tipos.map(t => ({ id: t.id, nome: t.nome, pav: t.pav, uh: t.uh, L: t.L, P: t.P, e: t.e, n: a.blocos.filter(b => b.tipo === t.id).length })).filter(t => t.n);
                const vx = exigidasDe(ap, s.pb);
                Object.assign(r, { ap, exig: vx.auto, vx, desatualizada: simDesatualizada(s), blocos: a.blocos.length, invalido: !!a.invalido, motivo: a.motivo || '',
                    programa: a === s.manual ? 'ajuste à mão' : n ? n.progs[q.i].nome : '', tipos: porTipo,
                    foraRecuo: prob.filter(l => l.some(m => /recuo|lote|obstáculo/.test(m))).length,
                    pertos: prob.filter(l => l.some(m => /entre os corpos/.test(m))).length,
                    menorAfast: isFinite(menor) ? menor : null, afastMin: s.pb.afastBlocos,
                    areaBlocos: a.blocos.reduce((t, b) => t + MB.formasDoBloco(b, s.tipos).reduce((u, f) => u + areaDe(f), 0), 0) });
                // lazer aberto (cenário escolhido) e o apoio / lazer construído postos no terreno
                const its = (a.extras && a.extras.itens) || [], ar = it => (it.r[2] - it.r[0]) * (it.r[3] - it.r[1]);
                Object.assign(r, { lazerK: a.extras ? a.extras.k : null, lazerArea: its.filter(i => i.tipo === 'lazer').reduce((t, i) => t + ar(i), 0),
                    lazerCenarios: a.extras ? a.extras.cenarios : [], fixosPostos: its.filter(i => i.tipo === 'apoio').map(i => ({ nome: i.nome, cat: i.cat, area: (i.L || 0) * (i.P || 0) })),
                    motosPostos: its.filter(i => i.tipo === 'motos').map(i => ({ nome: i.nome, n: i.n, area: ar(i) })) });
            }
        }
        return r;
    }

    /* desenho para o relatório: o terreno enquadrado em 1000 × 700, sem seleção nem guias */
    function capturarSvg() {
        if (S.terreno.length < 3 || BL.drag || VA.drag) return null;
        const W = 1000, H = 700, m = 30, V0 = { ...V };
        const guarda = { bs: BL.selecao, bf: BL.faixaSel, bg: BL.guias, vs: VA.selecao, vg: VA.guias };
        const c = cenAtual, rua = c ? [c.paraMundo([0, -12]), c.paraMundo([c.frente.x1, -12])] : [];       // a rua e os rebaixos da faixa
        const [x0, y0, x1, y1] = GEOM.limites([...S.terreno, ...S.obst.flat(), ...rua]);
        V.k = Math.min((W - 2 * m) / Math.max(1, x1 - x0), (H - 2 * m) / Math.max(1, y1 - y0));
        V.tx = (W - (x1 - x0) * V.k) / 2 - x0 * V.k; V.ty = (H + (y1 - y0) * V.k) / 2 + y0 * V.k;
        Object.assign(BL, { selecao: new Set(), faixaSel: false, guias: [] }); Object.assign(VA, { selecao: new Set(), guias: [] });
        capturando = true;
        let corpo = '';
        try { render(); corpo = svg.innerHTML; }
        finally {
            Object.assign(V, V0);
            Object.assign(BL, { selecao: guarda.bs, faixaSel: guarda.bf, guias: guarda.bg }); Object.assign(VA, { selecao: guarda.vs, guias: guarda.vg });
            render();
            capturando = false;
        }
        // o CSS inteiro do gerador (montado uma única vez): o UP! mostra o desenho como imagem (<img>), então estas regras não vazam para a página
        cssGerador ??= [...document.styleSheets].flatMap(sh => { try { return [...sh.cssRules]; } catch (e) { return []; } })
            .filter(r => r.selectorText).map(r => r.cssText).join('\n');
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Segoe UI, Arial, sans-serif"><style>${cssGerador}</style><rect width="100%" height="100%" fill="#fff"/>${corpo}</svg>`;
    }
    let cssGerador = null, ultimoEnviado = null;

    function mandar(inicial = false) {
        clearTimeout(timer);
        if (sinalAtual || BL.rodando) { timer = setTimeout(mandar, 1500); return; }      // calculando: manda ao terminar
        const estado = estadoTexto();
        if (!inicial && estado === ultimoEnviado) return;                                // pan/zoom sem mudar estado: evita capturarSvg() e 2× render()
        ultimoEnviado = estado;
        enviar({ tipo: 'estado', estado, resumo: resumo(), svg: capturarSvg(), inicial: inicial || estado === base });
    }
    const agendar = () => { if (carregando || capturando) return; clearTimeout(timer); timer = setTimeout(mandar, 700); };
    ARMAZEM.aoMudar = agendar;
    // desenho, resultado ou simulação mudaram: manda ao UP! (render e companhia já foram envolvidos pelos outros arquivos: envolve o último)
    const avisando = f => function () { const r = f.apply(this, arguments); agendar(); return r; };
    render = avisando(render);
    mostrarResultado = avisando(mostrarResultado);
    mostrarSims = avisando(mostrarSims);
    // tipos do projeto (linhas novas da tabela): a marcação "usar" fica guardada
    $('tipos-bloco').addEventListener('change', () => { salvarBlocos(); if (aba === 'blocos') render(); });

    window.addEventListener('message', e => {
        const d = e.data;
        if (!origemValida(e) || !d || d.app !== 'up' || e.source !== parent) return;
        if (d.tipo === 'carregar') carregar(d);
        else if (d.tipo === 'atualizar') atualizar(d);
        else if (d.tipo === 'mostrar') requestAnimationFrame(enquadrar);
        else if (d.tipo === 'painel') mostrarPainel(d.html);
    });
    enviar({ tipo: 'pronto' });
})();
