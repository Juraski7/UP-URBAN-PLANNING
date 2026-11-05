# PlantaLab

> **No UP! Urban Planning:** esta pasta é uma cópia de `_WOCA/plantalab`, aberta numa moldura (iframe) na aba COMPARTIMENTOS.
> A ponte com a página é `js/ponte.js` (carregado antes de `main.js`): dentro do UP, a planta não usa o `localStorage`;
> ela vai no projeto `.jsk` (campo `inp-planta`) e cada cômodo coberto vira um compartimento verificado no Código de Obras.
> Mudanças de lá para cá (ou daqui para lá) são copiadas à mão, mantendo `ponte.js` e os dois pontos de `main.js` com `EMBUTIDO`.
> Feito só aqui (ainda não levado ao `_WOCA`): grupos travados (`dentro`, `alvoDoComodo` em `state.js`), bloco no painel do pavimento,
> "Pôr num bloco" no navegador e o resumo do edifício (`resumoEdificio` em `ponte.js`) para o quadro de áreas do Empreendimento;
> o passo a passo (`js/passos.js`, só com `?inst=compartimentos` dentro do UP) e o filtro `ocultoItem` (state.js, usado em `keyedLayer` e `boxPick`).

Editor de plantas no navegador. Abra `index.html` direto (duplo clique) — não precisa de servidor.

## Organização

| Arquivo | O que tem |
|---|---|
| `index.html` | estrutura da página (barras, canvas SVG, painéis) |
| `css/style.css` | estilos |
| `js/config.js` | constantes: escala, grade, parede, pisos, tipos de porta (`OPEN_DEF`), ferramentas (`TOOLS`) |
| `js/state.js` | estado do projeto `S`, desfazer/refazer, busca por id, UH / pavimento / bloco, numeração das UHs, grupos travados (o clique pega pavimento › UH › cômodo; duplo clique entra, Esc sai) |
| `js/geometry.js` | área, contorno deslocado (faces das paredes, com cache), encaixe da cota, ímã, escada (Blondel) |
| `js/view.js` | zoom/coordenadas e barra de ferramentas (menu de cotas) |
| `js/render.js` | desenho SVG: cômodos, paredes, portas/janelas, escadas, cotas, overlay de seleção |
| `js/panel.js` | painel lateral de cada tipo de seleção |
| `js/actions.js` | ações: excluir, criar UH/pavimento/bloco, duplicar, espelhar, girar, editar medidas |
| `js/interaction.js` | mouse e teclado |
| `js/navigator.js` | navegador do projeto (blocos → pavimentos → UHs) |
| `js/contextmenu.js` | menu do botão direito (ações do item sob o mouse) |
| `js/editor.js` | 🏢 organizador do edifício: tabelas de UHs, pavimentos e blocos (filtros por tipologia, edição em lote) |
| `js/view3d.js` | vista 3D: níveis de detalhe (completo · fachada · volume), pavimentos instanciados, laje por pavimento, platibanda |
| `js/mappick.js` | 🗺 marcar o terreno num mapa de satélite (Leaflet 1.9.4 de `lib/`, como no UP_URBAN_PLANNING): busca de endereço (Nominatim/OSM), arrastar e girar o contorno do prédio → `S.site` |
| `js/site.js` | local (lat/lon, norte, fuso), posição do sol (NOAA), sombras, mancha de sombra (horas de sombra no chão), mapa de satélite (Google/Esri) |
| `lib/three.min.js` | three.js r128 (MIT) local — 3D abre offline; CDN é usado só se faltar |
| `lib/leaflet.js` `.css` | Leaflet 1.9.4 (BSD) local, carregado só ao abrir o mapa |
| `js/passos.js` | passo a passo do UP (1 Apartamentos · 2 Edifício · 3 Conferir): tipologias de UH, tabela de cômodos, arranjo esquemático (`arrumar`), modelos de UH; passo Edifício: corte do bloco e pavimento por números (`p.gen`, cópias `u.de` da tipologia, corredor e núcleo gerados com `r.auto`, refeitos quando a tipologia muda); envolve `render`, `renderSide`, `buildTools`, `fit`, `ajustarDentro` e `aoCriarComodo` |
| `js/main.js` | menu Arquivo (novo/abrir/salvar/SVG), salvamento automático, ajuda, tela inicial, exemplo |

O projeto é salvo sozinho no `localStorage` do navegador (chave `plantalab.projeto`) e reaberto ao voltar.
Para levar a outro computador: ☰ Arquivo → Salvar projeto (.json).

## Desempenho

As camadas do desenho (cômodos, paredes, portas, textos/cotas) reaproveitam o nó SVG de cada item
enquanto a "assinatura" dele não muda (`keyedLayer` em `render.js`), e o movimento do mouse é
processado no máximo uma vez por quadro. Referência (112 cômodos): render completo ≈ 6 ms, quadro de arrasto ≈ 3 ms.

Os scripts são clássicos (não módulos) e compartilham variáveis globais, na ordem do `index.html`.
Isso é proposital: módulos ES não carregam por `file://`.

## Modelo de dados (`S`, exportado em JSON)

- `rooms` cômodos (contorno no eixo das paredes) · `openings` portas/vãos/janelas (parede + posição `t`)
- `units` UHs (`rooms`, `typo` = Canto/Meio…) · `floors` pavimentos (`units`, `common`, `type`, `rep`)
- `blocks` blocos/torres (`floors` de baixo p/ cima, `start` = andar inicial) · `stairs` escadas · `dims` cotas
- pavimento: `laje` (m, padrão 0,12) · pé-direito = maior `h` dos cômodos · tipo `Platibanda` tem só `hp` (altura, padrão 1,10) e não conta como andar
- `site` `{lat, lon, north, tz}`: norte = ângulo (horário) da seta do norte no desenho; fuso padrão = lon/15
- Altura do bloco = Σ (laje + pé-direito) × repetições + laje da cobertura + platibanda
- Número da UH = andar × 100 + posição no pavimento (ex.: 101…110 no térreo, 201…1010 no tipo ×9).

## Sol, sombra e mapa (3D → ☀ Sol e mapa)

- Posição do sol pelo algoritmo da NOAA (erro < 1°): azimute, altura, nascer/pôr e meio-dia solar.
- Sombras em tempo real (shadow map 2048) só com o painel aberto; fechado, o 3D continua sem esse custo.
- Mancha de sombra: para cada meia hora entre as horas escolhidas, a sombra de cada trecho do prédio
  (contorno deslocado na base, no topo e as faixas varridas pelas arestas) é pintada num canvas; a soma vira cores.
- Mapa: mosaico de até 8×8 blocos de 256 px num único canvas → uma textura e uma malha. Google (`mt*.google.com`,
  mesmo uso do UP_URBAN_PLANNING) ou Esri World Imagery. Os blocos ficam em cache entre aberturas do 3D.
