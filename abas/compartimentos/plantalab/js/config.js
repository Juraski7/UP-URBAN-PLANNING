'use strict';
// ================= config =================
const PX = 80;                       // px por metro no zoom 100%
let SNAP = 0.05;                     // m
let WALL = 0.15;
// espessura da parede de um cômodo: a dele (r.wall, painel do cômodo) ou a padrão da barra
const paredeDe = r => (r && r.wall) || WALL;                     // espessura de parede (m)
let DIMS = ['int'];                  // cotas automáticas exibidas: 'int' | 'eixo' | 'ext' ([] = ocultas)
const DIMSTY = {int:{name:'internas',c:'#8a94a0'},eixo:{name:'eixo',c:'#b07d1f'},ext:{name:'externas',c:'#4f7cab'}};
let MAG = true;                      // ímã: encaixe automático entre cômodos
let guides = [];                     // linhas-guia do encaixe {x}|{y}
const FLOORS = {
  liso:{name:'Liso',fill:'#fafafa'},
  ceramica:{name:'Cerâmica / porcelanato',fill:'url(#hatchCer)'},
  madeira:{name:'Madeira / laminado',fill:'url(#hatchMad)'},
  externo:{name:'Área externa',fill:'url(#hatchExt)'},
};
const PRESETS = ['Sala','Cozinha','Quarto','Suíte','Banheiro','Lavabo','Área de Serviço','Varanda','Garagem','Corredor','Escritório','Despensa','Closet','Abrigo de Resíduos - Orgânicos','Abrigo de Resíduos - Recicláveis'];
const PAV_TYPES = ['Térreo','Tipo','Garagem','Subsolo','Mezanino','Cobertura','Lazer','Ático','Platibanda'];
const LAJE = 0.12, PLAT_H = 1.10;   // espessura de laje e altura de platibanda padrão (m)
const UH_COLORS = ['#2b7de9','#14a37f','#e8712c','#9b51e0','#d6336c','#0ca5b0','#b08900','#5c6ac4'];
// portas, vãos e janelas: valores padrão de cada tipo (m)
const OPEN_DEF = {
  door:{name:'Porta de abrir',w:0.8,ht:2.1},
  pivot:{name:'Porta pivotante',w:1.0,ht:2.1,dp:0.15},
  slide:{name:'Porta de correr',w:1.6,ht:2.1,leaves:2},
  opening:{name:'Abertura (vão)',w:0.9,ht:2.1},
  window:{name:'Janela',w:1.2,ht:1.2,sill:1.0},
};
const isDoor=o=>['door','pivot','slide'].includes(o.type);
// tipos que se trocam entre si no painel e no botão direito: as portas e o vão; a janela é só janela
const TIPOS_PORTA=['door','pivot','slide','opening'];
const tiposTrocaveis=t=>TIPOS_PORTA.includes(t)?TIPOS_PORTA:[t];
const TOOLS = [
  {id:'select',label:'Selecionar',key:'V',icon:'<path d="M5 3l14 8-6 2-2 6z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>'},
  {id:'pan',label:'Mover',key:'H',icon:'<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" fill="none" stroke="currentColor" stroke-width="1.8"/>'},
  {sep:1},
  {id:'rect',label:'Retângulo',key:'R',icon:'<rect x="3" y="5" width="18" height="14" fill="none" stroke="currentColor" stroke-width="2.5"/>'},
  {id:'poly',label:'Polígono',key:'P',icon:'<path d="M3 4h10v7h8v9H3z" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>'},
  {sep:1},
  {id:'door',label:'Porta',key:'D',icon:'<path d="M2 20h4M18 20h4" stroke="currentColor" stroke-width="2.5"/><path d="M6 20V6" stroke="currentColor" stroke-width="2"/><path d="M6 6a14 14 0 0 1 12 14" fill="none" stroke="currentColor" stroke-width="1.2"/>'},
  {id:'pivot',label:'Pivotante',key:'I',icon:'<path d="M2 14h4M18 14h4" stroke="currentColor" stroke-width="2.5"/><path d="M9 4v16" stroke="currentColor" stroke-width="2"/><circle cx="9" cy="14" r="1.8" fill="currentColor"/><path d="M9 4a10 10 0 0 1 9 10" fill="none" stroke="currentColor" stroke-width="1.2"/>'},
  {id:'slide',label:'Correr',key:'C',icon:'<path d="M2 12h20" stroke="currentColor" stroke-width="1"/><rect x="3" y="8.5" width="10" height="3.5" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="11" y="12" width="10" height="3.5" fill="none" stroke="currentColor" stroke-width="1.8"/>'},
  {id:'opening',label:'Vão',key:'A',icon:'<path d="M2 12h5M17 12h5" stroke="currentColor" stroke-width="5"/><path d="M7 9.5h10M7 14.5h10" stroke="currentColor" stroke-width="1.2" stroke-dasharray="2 1.5"/>'},
  {id:'window',label:'Janela',key:'J',icon:'<rect x="3" y="9" width="18" height="6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 12h18" stroke="currentColor" stroke-width="1.5"/>'},
  {sep:1},
  {id:'stair',label:'Escada',key:'E',icon:'<rect x="5" y="2" width="14" height="20" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 7h14M5 11h14M5 15h14" stroke="currentColor" stroke-width="1.2"/><path d="M12 19V4M9.5 6.5L12 4l2.5 2.5" fill="none" stroke="currentColor" stroke-width="1.4"/>'},
  {id:'measure',label:'Cota',key:'M',icon:'<path d="M3 17L17 3l4 4L7 21z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2" stroke="currentColor" stroke-width="1.5"/>'},
];
