/* GERADOR DE VAGAS dentro do UP! (aba Estudo de Massas) — o que o resto do gerador espera achar antes do app.js.
   • As regras são as da cidade (leis/<cidade>/regras.js, carregado antes: REGRAS): a faixa de acúmulo vai para o motor
     (MOTOR.REGRAS, e daí para os Workers) e REGRAS.GERADOR são as regras dos blocos e do estacionamento (REGRAS_PROJETO).
     Este arquivo prepara fmt, escHtml e SELECTS para o index.html carregar abas/empreendimento/acumulo.js (o mesmo desenho).
   • EMBUTIDO: aberto na moldura do Estudo de Massas. Aberto sozinho (index.html do disco), o gerador funciona como o
     protótipo: terreno desenhado ou importado, guardado no navegador.
   • ARMAZEM: no lugar do localStorage. Embutido, fica na memória e vai para o projeto (.jsk) pela ponte. */
'use strict';

const { fmt } = MOTOR;
Object.assign(MOTOR.REGRAS.FAIXA_ACUMULO, REGRAS.FAIXA_ACUMULO);
const REGRAS_PROJETO = REGRAS.GERADOR;
const escHtml = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
const SELECTS = {};                                    // acumulo.js do UP! cadastra os seus menus aqui (não usados no gerador)
const EMBUTIDO = window.parent !== window;

/* embutido: { chave: texto } na memória; aoMudar é ligado pela ponte (manda o estado ao UP!) */
const ARMAZEM = EMBUTIDO ? {
    dados: {}, aoMudar: null,
    getItem(k) { return k in this.dados ? this.dados[k] : null; },
    setItem(k, v) { const t = String(v); if (this.dados[k] === t) return; this.dados[k] = t; if (this.aoMudar) this.aoMudar(); }
} : window.localStorage;
