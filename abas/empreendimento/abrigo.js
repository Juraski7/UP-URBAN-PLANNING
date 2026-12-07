/* UP! Urban Planning — aba EMPREENDIMENTO: desenho do abrigo de resíduos no editor de plantas (PlantaLab, o mesmo da aba
   Compartimentos, na moldura #res-plantalab, com ?inst=abrigo).
   • Sem desenho: o editor mostra os compartimentos nas medidas digitadas (C × L), lado a lado, com a calçada embaixo e
     porta de 0,70 m abrindo para fora; mudar as medidas redesenha. Campo vazio: a medida sugerida (em cinza no campo:
     orgânicos C = 1,50 m e L pela área exigida; recicláveis com o mesmo L), que só serve ao desenho e não entra na análise.
   • Desenhado (o usuário mexeu no editor): C (largura, na horizontal) e L (profundidade, na vertical) de cada compartimento
     e a ventilação (janelas inteiras ou a área de ventilação informada; portas com veneziana/tela) vêm do desenho e os campos ficam só leitura. O tipo de cada
     compartimento (rejeitos/orgânicos ou recicláveis) é escolhido no painel do editor. Polígono ou mais de um do mesmo
     tipo: a área é a soma das áreas; C e L são os do maior. "Voltar às medidas digitadas" apaga o desenho.
   • A planta desenhada vai para o relatório (svg da moldura).
   Projeto: inp-abrigo-desenho (projeto da planta) e inp-abrigo-medidas ({ org: { C, L, vent, nome }, rec: ... }). */
'use strict';

const molduraAbrigo = () => $('res-plantalab') && $('res-plantalab').contentWindow;
const avisarAbrigo = msg => { const w = molduraAbrigo(); if (w) w.postMessage({ app: 'up', ...msg }, ORIGEM_MSG); };
const abrigoDesenhado = () => !!$('inp-abrigo-desenho').value;
const medidasDoDesenho = () => lerJson($('inp-abrigo-medidas').value) || {};
const COMPARTIMENTOS_ABRIGO = [['org', 'Orgânicos'], ['rec', 'Recicláveis']];
let sugestaoAbrigo = { org: { C: 1.5, L: 1.0 }, rec: { C: 1.5, L: 1.0 } };     // medidas sugeridas (em cinza nos campos), calculadas no Empreendimento

/* Planta inicial pelas medidas digitadas; campo vazio usa a sugestão (eixo das paredes = medida interna + 15 cm) */
function abrigoPelasMedidas() {
    const E = 0.15, r = v => Math.round(v * 1000) / 1000, rooms = [], openings = [];
    let x = 0;
    COMPARTIMENTOS_ABRIGO.forEach(([k, nome]) => {
        const C = num(`inp-res-${k}-larg`) || sugestaoAbrigo[k].C, L = num(`inp-res-${k}-comp`) || sugestaoAbrigo[k].L, x1 = x + C + E, id = 'abrigo-' + k;
        rooms.push({ id, name: nome, abrigo: k, floor: 'ceramica', h: num('inp-res-pd') || 2.5,
            pts: [[x, 0], [x1, 0], [x1, L + E], [x, L + E]].map(([px, py]) => ({ x: r(px), y: r(py) })) });
        openings.push({ id: 'porta-' + k, type: 'door', room: id, edge: 2, t: 0.5, w: Math.min(0.7, C), ht: 2.1, flip: true });  // lado da calçada, abre para fora
        x = x1;
    });
    return { app: 'PlantaLab', v: 1, name: 'Abrigo de resíduos', wall: E, rooms, openings, units: [], floors: [], stairs: [], dims: [], blocks: [], site: null };
}
let abrigoEnviado = '';
/* Sem desenho: manda a planta das medidas digitadas quando elas mudam */
function semearAbrigo(forcar = false) {
    if (abrigoDesenhado()) return;
    const projeto = abrigoPelasMedidas(), s = JSON.stringify(projeto);
    if (!forcar && s === abrigoEnviado) return;
    abrigoEnviado = s;
    avisarAbrigo({ tipo: 'carregar', projeto });
}
/* Cômodos do desenho -> medidas de cada tipo (orgânicos ou recicláveis, escolhido no painel do editor). Mais de um
   compartimento do mesmo tipo: as áreas e as janelas somam; C e L são os do maior */
function guardarMedidasAbrigo(lista) {
    const m = {};
    lista.forEach(r => {
        const k = r.abrigo === 'rec' ? 'rec' : 'org';
        const vent = r.aberturas.reduce((s, a) => {                // ventilação informada; janela sem ela: toda a janela; porta sem ela: 0
            const total = a.larg * a.alt, v = String(a.vent || '').trim() ? areaVentilada(a.vent, total) : (a.tipo === 'window' ? total : 0);
            return s + (Number.isFinite(v) ? Math.min(v, total) : 0);
        }, 0), area = r.area;
        const a = m[k] || (m[k] = { C: 0, L: 0, area: 0, vent: 0, n: 0, nome: r.nome, maior: 0, retangulo: true });
        a.area += area; a.vent += vent; a.n++; a.retangulo = a.retangulo && r.retangulo;
        if (area > a.maior) Object.assign(a, { maior: area, C: r.w, L: r.h, nome: r.nome });
    });
    Object.values(m).forEach(a => {
        a.vent = a.vent > 0 ? Math.round(a.vent * 100) / 100 : null;
        if (a.n === 1 && a.retangulo) a.area = null;                // um retângulo: área = C × L
        else a.area = Math.round(a.area * 100) / 100;
        delete a.maior; delete a.retangulo;
    });
    $('inp-abrigo-medidas').value = JSON.stringify(m);
}
function voltarAsMedidasDigitadas() {
    if (!confirm('Apagar o desenho do abrigo e voltar às medidas digitadas? (As medidas atuais ficam nos campos.)')) return;
    $('inp-abrigo-desenho').value = ''; $('inp-abrigo-medidas').value = ''; html('res-planta-abrigo', '');
    ['org', 'rec'].forEach(k => ['larg', 'comp', 'vent'].forEach(d => { $(`inp-res-${k}-${d}`).readOnly = false; }));
    semearAbrigo(true);
    schedule();
}
/* Manda de novo o desenho salvo para o editor (editor recarregado ou projeto aberto); false = ainda não há desenho */
function recarregarAbrigo() {
    abrigoEnviado = '';
    if (!abrigoDesenhado()) return false;
    avisarAbrigo({ tipo: 'carregar', projeto: lerJson($('inp-abrigo-desenho').value) });
    avisarAbrigo({ tipo: 'svg' });
    return true;
}
window.addEventListener('message', e => {
    const d = e.data;
    if (!origemValida(e) || !d || d.app !== 'plantalab' || e.source !== molduraAbrigo()) return;
    if (d.tipo === 'pronto') {
        if (!recarregarAbrigo()) semearAbrigo(true);
    }
    if (d.tipo === 'mudou') {                                 // o usuário desenhou: o desenho passa a valer
        $('inp-abrigo-desenho').value = JSON.stringify(d.projeto);
        guardarMedidasAbrigo(d.comodos || []);
        avisarAbrigo({ tipo: 'svg' });
        schedule();
    }
    if (d.tipo === 'svg') {
        const el = $('res-planta-abrigo');
        if (!abrigoDesenhado() || typeof d.svg !== 'string' || !d.svg) el.textContent = '';
        else {
            const src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(d.svg);
            let img = el.firstElementChild;
            if (!img || img.tagName !== 'IMG') { el.textContent = ''; img = document.createElement('img'); img.alt = 'Planta do abrigo de resíduos'; el.appendChild(img); }
            if (img.src !== src) img.src = src;
        }
    }
});
document.addEventListener('click', e => { if (e.target.closest('#btn-abrigo-voltar')) voltarAsMedidasDigitadas(); });
/* Ícone de planta (ao lado da engrenagem): mostra / oculta o editor; a escolha fica neste navegador */
function mostrarEditorAbrigo(mostrar) {
    document.querySelector('.res-editor').hidden = !mostrar;
    $('btn-res-planta').setAttribute('aria-pressed', String(mostrar));
    try { localStorage.setItem('up-abrigo-editor', mostrar ? '1' : '0'); } catch (e) {}
    if (mostrar) avisarAbrigo({ tipo: 'enquadrar' });
}
document.addEventListener('click', e => { if (e.target.closest('#btn-res-planta')) mostrarEditorAbrigo(document.querySelector('.res-editor').hidden); });
(() => { let v = '1'; try { v = localStorage.getItem('up-abrigo-editor') ?? '1'; } catch (e) {} mostrarEditorAbrigo(v === '1'); })();
