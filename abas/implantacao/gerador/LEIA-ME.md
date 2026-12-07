# Gerador de Vagas (protótipo) — motor v2

## Dentro do UP! (aba Estudo de Massas)
Desde a v3.66 do UP! esta pasta é o gerador de vagas e blocos do Estudo de Massas, aberto numa moldura
(`abas/implantacao/implantacao.js` do lado do UP!, `js/ponte.js` do lado daqui); desde a v3.67 é o Estudo de Massas inteiro
(abre em BLOCOS × VAGAS). O original ficou em `D:\UP\_PARKING`.
O que mudou em relação ao protótipo:
- `js/up.js`: prepara o `abas/empreendimento/acumulo.js` do UP! (a cópia `js/acumulo.js` saiu); `ARMAZEM` no lugar do
  `localStorage` (embutido, o estado vai para o projeto .jsk).
- As regras da faixa de acúmulo chegam do UP! (`MOTOR.REGRAS.FAIXA_ACUMULO`) e vão no código dos Workers (`motor.js`,
  `blocos-motor.js`).
- Embutido: o terreno e a frente vêm da aba Imóvel (sem desenhar, editar, importar, exemplos nem limpar); recuos, recuo do
  corpo dos blocos, PcD %, idoso %, perpendiculares por pista e divisa da faixa vêm do projeto e ficam
  travados (verde); vaga, afastamento entre blocos, vagas nos recuos e pistas vêm sugeridos e podem ser trocados aqui.
  Os tipos de bloco são só os do passo Bloco da planta (aba Compartimentos); sem eles, a lista fica vazia.
- v3.72: as vagas exigidas seguem `REGRAS.VAGAS` pelo número de AP de cada nível (`nucleo/vagas.js`, a mesma conta da aba
  Projeto: moradores + visitantes; PcD, idoso, motos e bicicletas por extenso); o campo "vagas por apartamento" saiu.
- v3.73: nos blocos × vagas, PcD e idoso seguem a regra da cidade sobre as vagas oferecidas (`p.regraEsp`: moradores 3% para cima,
  visitantes 2% e idoso 5% para baixo, no mínimo 1; aba 1: o % do campo); motos e bicicletas vão ao desenho como o apoio
  (`itensMotosBikes`, tipo 'motos', camada MOTOS_BICICLETAS no DXF/GeoJSON).
- v3.70: regras em `REGRAS.GERADOR` (leis/<cidade>/regras.js, carregado pelo index.html; `js/regras.js` saiu); um executor de
  Workers só para os dois motores (`criarExecutorWorkers`, motor.js); LAZER E APOIO depois das vagas (blocos-motor.js:
  `posicionarExtras`, `cenariosExtras`; blocos-app.js: `avaliarArranjo`, `confirmarVencedor`): cenários de 1 a 3 partes; na fase
  rápida o lazer que tira vagas é só estimado, e o vencedor é confirmado com o motor refeito em volta dele.
- `js/ponte.js` manda ao UP! o resumo com a conferência dos blocos (`MB.conferirBlocos`, `MB.distPoli`), os tipos usados,
  as vagas, PcD, idoso, faixa e a área livre (métricas).
- `index.html` carrega os arquivos com a versão do UP! no endereço (`?v=`).
- Aberto sozinho (o `index.html` direto, com a pasta do UP! em volta), deve funcionar como o protótipo: guardado no
  navegador, terreno desenhado ou importado. Só o modo embutido foi testado na v3.66.

Abra `index.html` com duplo clique. Não precisa de servidor nem de instalação. O cálculo roda em paralelo (Web Workers, até 12 núcleos). O último terreno e os parâmetros ficam guardados no navegador.

## Publicar como site (GitHub Pages ou qualquer hospedagem estática)
É um site estático: só HTML, CSS e JavaScript, sem servidor, sem banco de dados, sem compilação e sem bibliotecas de fora. Todo o cálculo roda no navegador de quem usa. Os arquivos importados (.jsk, KML, GeoJSON) não saem do computador da pessoa.
1. Crie um repositório e envie o conteúdo desta pasta: `index.html`, `css/` e `js/`. Este LEIA-ME é opcional.
2. No GitHub: **Settings → Pages → Deploy from a branch**, branch `main`, pasta `/ (root)`. O endereço fica `https://<usuário>.github.io/<repositório>/`.
3. Ao atualizar, troque o número `?v=` nos links de `index.html`, para o navegador não usar os arquivos antigos guardados em cache.

Observações:
- No plano gratuito do GitHub, o Pages só funciona com repositório público, ou seja, o código fica visível. Repositório privado com Pages exige plano pago.
- Os Workers (cálculo em paralelo) são montados a partir do próprio `motor.js` e funcionam em `https://`, em `http://localhost` e abrindo o arquivo do disco.
- Em computadores com menos núcleos o cálculo leva mais tempo, mas o resultado é o mesmo.

## Esforço da busca
Os níveis são cumulativos: cada arranjo é refinado também pelos caminhos dos níveis abaixo, e fica o melhor resultado final. Mais esforço nunca dá menos vagas.
- **completo** (padrão): nada é cortado para ganhar tempo.
  - 16 orientações;
  - 5, 3 ou 2 pontos de partida por grupo;
  - todos os grupos e todos os números de pistas são refinados;
  - troncos varridos a cada 2 m em todos os ciclos;
  - 40 saltos de busca local;
  - elite de 6 arranjos na avaliação final.
- **máximo**: 24 orientações, 8, 5 ou 3 partidas por grupo, 3 ciclos, troncos a cada 1,5 m, 100 saltos e ajuste de orientação em 8 passos.
- **rápido**: só para testar o terreno.

Tempos medidos com 12 núcleos, faixa de 1 pista, no esforço completo:

| Terreno | Tempo |
|---|---|
| Retângulo 60×40 | 9 s |
| Em L | 13 s |
| Quadrilátero | 15 s |
| Pentágono | 30 s |
| Trapézio 10.250 m² | 51 s |

Comparar 1 e 2 pistas quase dobra esses tempos. No máximo, o retângulo levou 27 s e o pentágono 88 s, com o mesmo número de vagas do completo.

Durante o cálculo, um painel sobre o desenho mostra:
- a etapa, a barra e o tempo decorrido;
- os arranjos comparados e refinados e o número de núcleos;
- o melhor resultado até agora, que já aparece desenhado.

O botão **Interromper** para na hora e fica com os arranjos que já terminaram o refino.

## Opção 1: vagas sem blocos, com a faixa de acúmulo
- **Terreno**: desenhe (clique nos vértices; digite a distância + Enter; Shift = ortogonal), importe um projeto do UP! (`.jsk`, que já traz a FRENTE e as pistas da faixa), KML ou GeoJSON, ou escolha um exemplo. Marque a **frente**: é onde fica a faixa de acúmulo.
- **Faixa de acúmulo**: a mesma do UP! (AGETRAN; geometria e desenho de `abas/empreendimento/acumulo.js`). Cada alternativa tem a sua faixa: veículos = 3% das vagas **dela**, redimensionada até ficar estável. O gerador escolhe a posição na frente.
  - **Sentido da rua**: a entrada (desaceleração a 30°) fica do lado de onde vêm os carros. Rua ⇐ (olhando da rua para o lote): portões à esquerda; rua ⇒: faixa espelhada; mão dupla: testa os dois. Uma seta junto à frente mostra o sentido escolhido.
  - **Pistas**: 1, 2, 3 ou "comparar 1 e 2".
- **Circulações** (o gerador compara as três):
  - **Tronco + pente**: um tronco e corredores de mão dupla (vaga a 90°). Pontas sem saída: como estão, cortadas no tronco ou com **cabeça** (a rua termina uma vaga antes e o fim vira vagas a 90° giradas).
  - **Anel (2 troncos)**: cada corredor liga os dois troncos. Com vaga a 60°, 45°, 30° ou paralela, mão única alternada (serpentina), e a vaga se inclina no sentido do tráfego.
  - **Anel perimetral**: uma via que contorna o terreno a uma vaga da divisa, com fileiras dos dois lados, e corredores internos ligando os lados do anel.
- **Vagas frente a frente**: os corredores ficam a cada módulo `fileira + via + fileira`, e as fileiras de corredores vizinhos encostam pela frente. Também há vagas a 90° ao longo dos troncos, do anel e do acesso.
- **Ângulos mistos** (anéis): cada corredor pode ter o seu tipo de vaga. Por exemplo, um módulo a 90° mais uma fileira a 45° ou paralela onde não cabe outro módulo a 90°.
- **Preenchimento**: no arranjo final, as sobras ao longo das vias recebem vagas inclinadas (60°, 45°) e paralelas. Isso aproveita os dentes de serra das divisas oblíquas.
- **Vagas especiais**: PCD (2%, mín. 1) em pares, com a faixa de 1,20 m compartilhada: cada par usa 3 vagas comuns vizinhas, e uma PCD sozinha usa 2. Idosos (5%) nas vagas comuns mais perto da entrada. O total mostrado já desconta as vagas que viraram faixa PCD.
- **Métricas** (grade de 0,15 m; cada m² do lote conta uma vez, na ordem vaga > via > faixa > obstáculo; o resto é sem uso):
  - vagas por ângulo, por tipo de via, PCD e idosos;
  - áreas de vagas, vias e faixa;
  - área sem uso, dividida em sobra e recuos;
  - m² de lote por vaga, circulação por vaga e eficiência;
  - **aproveitamento do módulo ideal**: as vagas do layout ÷ as que caberiam na área útil com a fileira dupla a 90°, o arranjo mais denso do plano infinito (ESGI91).

  Há também um **comparativo** de todas as alternativas embaixo do desenho, com o melhor de cada coluna em verde.
- **Cenários por frente**: cada cálculo fica guardado como o cenário da frente usada. Trocar a frente (Marcar frente) mantém os cenários das outras frentes, e voltar a uma frente já calculada mostra o resultado dela.
  - **⇄ Gerar para todas as frentes** calcula um cenário para cada lado com 10 m ou mais e abre o melhor.
  - O quadro **Cenários por frente** mostra, para cada lado (L1, L2… numerados nas cotas do desenho), a circulação vencedora, as vagas e a diferença para o melhor (★). Clique numa linha para abrir o cenário.
  - Frentes curtas demais para a faixa de acúmulo exigida aparecem **riscadas** e não entram na comparação.
  - ⚠ marca cenário calculado com parâmetros diferentes dos atuais.
  - Os cenários são descartados quando o terreno, os obstáculos ou a importação mudam.
- **Limpar** pede confirmação (Sim/Não; Enter = Sim, Esc = Não).
- **Exportar**: SVG, DXF por camadas (TERRENO, AREA_VAGAS, VIAS_*, VAGAS, VAGAS_PCD, VAGAS_IDOSO, FAIXA_PCD, FAIXA_ACUMULO) e GeoJSON (em graus se o terreno veio georreferenciado).

## Como o motor busca (`js/motor.js`)
1. **Varredura de orientação**: a cada 3°, mais os ângulos dos lados do terreno. Cada orientação recebe uma estimativa rápida por programação dinâmica, e seguem as 12 melhores, sempre incluindo a paralela e a perpendicular à frente e os lados mais compridos.
2. **Arranjos completos** em cada orientação:
   - corredores da **programação dinâmica das faixas**, que escolhe a sequência de peças (vão, fileira+via+fileira, via+fileira, fileira+via) que mais vagas dá, inclusive misturando ângulos;
   - padrões uniformes em 3 deslocamentos;
   - troncos em várias posições;
   - corte curto automático das pontas.
3. **Refino** dos pontos de partida mais diversos de cada grupo (circulação × família de ângulos):
   - ciclos de posição e lado da faixa, inclusive o portão alinhado com uma via;
   - corredores refeitos pela programação dinâmica;
   - deslocamento fino;
   - varredura e ajuste dos troncos;
   - busca local iterada (saltos reproduzíveis);
   - ajuste fino da orientação (±0,75° e ±1,5°);
   - elite dos 4 melhores, com pontas (corte ou cabeça) decididas em cada um;
   - preenchimento das sobras.
4. A faixa é redimensionada pelas vagas da alternativa. Depois vêm PCD e idosos, e por fim as métricas.

Detalhes que contam:
- **Bisseção no início de cada trecho de fileira**: sem ela, a fileira perde a "fase" e uma vaga no fim de cada trecho.
- **Memória de avaliações** dentro do refino.
- **Esforço da busca**: rápido, normal ou máximo.

## Testes (vaga 2,40 × 4,80, via 5,00)
**Contra o v1** (faixa de 1 pista, rua ⇒, recuo de frente 5 m, sem PCD):

| Terreno | v1 | v2 |
|---|---|---|
| Retângulo 60×40 | 102 | **104** |
| Em L 80×60 | 153 | **153** |
| Trapézio 10.250 m² | 479 | **507** |
| Quadrilátero | 145 | **149** |
| Pentágono | 271 | **272** |

Tempos do v2 com 12 núcleos: 3 a 12 s.

**Contra o ParkOpt (_GEMINI)**, na mesma área útil, sem faixa, entrada na frente e só 90° (os dois exigem acesso):

| Terreno | ParkOpt | v2 |
|---|---|---|
| Retângulo | 96 | **106** |
| L | 143 | **158** |
| Trapézio | 448 | **508** |
| Quadrilátero | 129 | **150** |
| Pentágono | 242 | **272** |

O v2 dá de 10% a 16% mais vagas, em 1,5 a 7 s contra 26 a 174 s do ParkOpt. O ParkSolver, que não liga as vias nem a uma entrada, conta 112, 151, 507, 157 e 291 nos mesmos terrenos.

**Caso publicado (ESGI91, Arup)**: retângulo 96 × 48 m, entrada no meio do lado curto, vias de 6 m, vagas 2,5 × 5,0. O relatório tem 211 na solução analítica e 205 no algoritmo deles; o v2 faz **224**.

## Arquivos
```
index.html, css/app.css
js/motor.js     o motor inteiro numa função (criarMotor), que também vira o código dos Workers; roda no Node para teste
js/acumulo.js   desenho da faixa de acúmulo (cópia do UP!)
js/app.js       tela da aba 1
(saiu na v3.70) REGRAS DO PROJETO: agora REGRAS.GERADOR em leis/<cidade>/regras.js (só dados): blocos e estacionamento, com pergunta, resposta, status e
                    "aplicada" (o motor já usa?). A aba 2 mostra a lista em REGRAS
js/blocos-motor.js  aba 2: tipos de bloco, programas, implantação, estimativa, conferência das regras (também vira
                    código de Worker)
js/blocos-app.js    aba 2: tela; só ENVOLVE render / terrenoMudou / frenteMudou / camadasMundo do app.js
js/snap.js          AGARRAR (snap): motor genérico, sem tela (linhas, pontos, giro, 1D); vai ao UP! como está
js/blocos-ajuste.js aba 2: ajuste manual (blocos, pino de giro, agarrar, faixa arrastável) e o recálculo automático
js/vagas-ajuste.js  abas 1 e 2: vagas e vias à mão, faixa arrastável na aba 1, limites por cima no arraste
```
O motor usa o mesmo plano local do Estudo de Massas (frente embaixo, y para o fundo) e os mesmos parâmetros, para voltar ao UP! substituindo `gerarVagas` em `abas/implantacao/gerador.js`.
Cópia da versão 2.4 (só a aba 1, antes da aba 2): `D:\UP\_PARKING_BACKUP_v2.4_vagas`.

## Opção 2: BLOCOS × VAGAS (aba 2 do submenu) — TESTES
Quantos apartamentos o terreno comporta com as vagas exigidas. O motor de vagas é o mesmo da aba 1 (nada mudou nele):
o bloco com o entorno entra como obstáculo.
- **Tipos de bloco = dados** (`TIPOS_REFERENCIA` em `blocos-motor.js`): por enquanto os de referência do UP!, BLOCO_1X
  (25,55 × 17,26 m, 32 AP, entorno 3,00) e BLOCO_MEIO (12,775 × 17,26 m, 16 AP, entorno 3,00 = gramado 1,50 + passeio 1,50; até a v3.4 estava 2,50 por engano); forma de
  `passos.js` / `_apoio/blocos.dxf`. No UP! entram os blocos do próprio usuário sem mudar a busca.
- **Regras**: o CORPO do bloco fica dentro do recuo das divisas (padrão 3,75 m, frente e divisas editáveis); o entorno
  (gramado + passeio) pode ficar no recuo, dentro do lote, sem vagas nem vias; 6,00 m entre blocos (corpo a corpo);
  os obstáculos desenhados valem para blocos e vagas.
- **Programas**: níveis de 16 AP (mdc dos tipos); em cada nível, o tipo maior à vontade e o menor até 2 (editável).
- **Implantação**: para cada programa, giros (0°, 90° e os dos 3 lados mais compridos) × ordem (pelos fundos da esquerda /
  da direita, em colunas da esquerda / da direita) × fileiras (encostadas ou com um módulo de vagas a 90° entre elas) ×
  ordem dos tipos: até 64 arranjos distintos, em Workers.
- **Estimativa**: a programação dinâmica das faixas do motor (fica uns 5% acima do real; não confere a ligação com o
  acesso) só ORDENA os arranjos.
- **Motor de vagas**: os 3 melhores arranjos de cada programa (4 se o 4º estiver a 1%) nos níveis perto do limite (ou em
  todos: "Simulação: todos os níveis"), esforço rápido; o vencedor (2 arranjos) e o nível de cima, se ficou a 3% das
  exigidas, no esforço escolhido em VIAS.
- **Vencedor ★**: o maior número de AP com vagas ≥ AP × vagas por AP (no empate, mais vagas).
- No quadro: negrito = motor; ≈ = estimativa. Clique num programa para ver os arranjos dele, calcular ou refinar.
  Export SVG/DXF/GeoJSON leva as camadas BLOCOS e BLOCOS_ENTORNO.

Testes (Edge, 12 núcleos, vagas 2,40 × 4,80, faixa 1 pista, 1 vaga/AP):
- trapézio ~10.250 m²: **208 AP** (6 × 1X + 1 × MEIO) com 224 vagas; 224 AP não atende (203). 138 s com o esforço completo.
- L 80 × 60 (3.600 m²): **64 AP** (2 × 1X) com 78 vagas; 80 AP dá 47. 22 s no esforço rápido.

Regras dos blocos (hoje REGRAS.GERADOR em leis/<cidade>/regras.js; 2026-11-25): frente = lados maiores; frente a frente só com via (pode ter vagas), via da
circulação; vão = max(6 m, entorno + via + entorno); lado a lado e frente com lateral: 6 m. O motor de vagas recebe a linha
entre as frentes como VIA OBRIGATÓRIA (parâmetro opcional `p.viasObrigatorias` / `p.thetasExtra` do motor.js: bônus na
programação dinâmica, `falta` antes do número de vagas na comparação; sem o parâmetro, nada muda — aba 1 conferida:
L 132, trapézio 471 no rápido). Com as regras, trapézio: **192 AP** (6 × 1X, duas fileiras com via e vagas entre as
frentes) com 203 vagas, esforço completo, 266 s; sem a regra eram 208 AP, mas com blocos frente a frente só com gramado.
Ainda não aplicada: o acesso pelo recorte das laterais.

Busca dos blocos (v3.1): giros 0°/90°, de todos os lados ≥ 15 m (e +90°) e a cada 15°; GIRO LIVRE por bloco (cada bloco
escolhe o giro dos lados que o põe mais aos fundos); ajuste fino ±3°/±6° em volta dos 3 melhores giros; a faixa de
acúmulo e o acesso (portão + 12 m) ficam RESERVADOS antes dos blocos (início, meio ou fim da frente). Quase paralelos
(< 10°) contam como frente a frente. O quadro mostra só modelos completos (motor de vagas, válidos).
Terreno de teste do usuário (aprox., ~14.950 m², frente L2): 208 → **256 AP** (8 × 1X) com 321 vagas, esforço rápido, 281 s.

AJUSTE MANUAL (v3.2, js/blocos-ajuste.js): ferramenta "✥ Ajustar" (aba 2) a partir do arranjo selecionado.
Clique seleciona (Shift soma), arrastar move, setas 0,10 m (Shift 1 m), Q/E giram 1° (Shift 5°), R 90°, D duplica,
Delete exclui, Ctrl+Z desfaz, A todos; botões ＋1X / ＋MEIO acrescentam. As regras são conferidas a cada movimento
(bloco vermelho + motivo no cartão, `conferirBlocos` em blocos-motor.js); ao soltar (0,4 s), as vagas se refazem
sozinhas — esforço rápido e depois o escolhido — numa cópia; um movimento novo interrompe o cálculo anterior; as vagas
antigas ficam claras enquanto isso. O ajuste fica guardado na simulação da frente (exporta com SVG/DXF/GeoJSON).
Ainda não: mover vagas ou vias à mão.

AJUSTE MANUAL v3.3:
- **Pino de giro**: com bloco(s) selecionado(s), um pino ⟳ acima da seleção (cursor de mão): arraste para girar em volta
  do centro do grupo; mostra o ângulo (em relação à frente) e o que agarrou. Shift: de 15 em 15°. Os botões e Q/E/R
  continuam. O giro agarra nos lados do lote (∥ ou ⟂, com o número da cota: "∥ lado L1 (frente)") e nos outros blocos.
- **Agarrar** (`js/snap.js`, 10 px de alcance; Alt solta na hora; botão 🧲 ou S liga/desliga): a calçada do bloco no
  limite do lote; o corpo no recuo das divisas; qualquer face no recuo e na calçada do estacionamento; corpo / gramado /
  calçada alinhados com os dos outros blocos; o corpo à DISTÂNCIA DAS REGRAS de cada bloco parado (frente a frente =
  entorno + via + entorno + 0,50 de folga para a via caber na grade do motor; lado a lado e frente × lateral = 6,00);
  canto com canto (lote, recuo, blocos); a calçada do bloco na faixa de acúmulo. Prende em duas direções (o canto).
  Linha rosa tracejada + o nome do que agarrou.
- **Faixa de acúmulo**: clique e arraste a faixa ao longo da frente (as pontas agarram nas pontas da frente e nas calçadas
  dos blocos); M ou "⇋ espelhar" troca o lado do portão no mesmo lugar (vale mais que o sentido da rua; o cartão avisa).
  Depois de mexida ela fica FIXA: o motor de vagas usa só aquela posição (`p.faixaFixa = { x, m }` no motor.js — x = a
  ponta do lado dos portões, m = espelhada; a faixa cresce para o outro lado quando o número de vagas pede). "↺
  automática" devolve a escolha ao motor. Bloco em cima da faixa, faixa fora do lote ou sobre obstáculo: vermelho, sem
  cálculo.
- Testes (Edge, trapézio, 192 AP): pino 23,3° com o centro parado; Shift → 30°; giro agarrou 0,000° "∥ lado L1 (frente)";
  corpo agarrou no recuo a 3,750 m (com Alt ficou solto, 0,30 m acima); MEIO de frente para 1X agarrou a 11,00 m (2,50 + 5,00 + 3,00 + 0,50);
  faixa arrastada 5,88 m → o motor devolveu t = 5,88 (212 vagas); espelhada → m = true, t = 5,88 (211 vagas); bloco
  sobre a faixa → os dois em vermelho; desfazer devolve a faixa; ~16 ms por quadro no arraste.

VAGAS E VIAS À MÃO + FAIXA ARRASTÁVEL NA ABA 1 (v3.4, js/vagas-ajuste.js): aba 1, ferramenta "✥ Ajustar"; aba 2, dentro
de "✥ Ajustar" (clique numa vaga ou via). Clique / Shift / Ctrl + arrastar (janela) selecionam; arrastar move
(agarra em vagas, vias, lote, área de vagas, calçada, blocos e faixa; Alt solta); pino ⟳ gira (Shift 15°); alças ■
esticam a via; D duplica (vaga ao lado, via um módulo ao lado), Delete exclui, "＋ vaga", Ctrl+Z, "↺ voltar ao motor".
Conferência ao vivo (vermelho, fora da contagem): fora da área de vagas, sobre vaga / via / bloco / obstáculo / faixa,
frente que não dá inteira para uma via. A edição fica no arranjo (lay.ed, no mundo; MOTOR.paraMundo a devolve: desenho e
exportações). Aba 1: arrastar a faixa (M espelha) refaz as vagas com a faixa fixa ali (rápido e depois o esforço
escolhido). Mexer em blocos ou na faixa refaz as vagas pelo motor (a edição à mão daquele arranjo se perde).
Durante qualquer arraste, as linhas de limite (lote, recuo dos blocos, área de vagas, calçada) ficam POR CIMA.
REGRA NOVA NO MOTOR (vale nas duas abas): a vaga só conta se a frente INTEIRA der para uma via (10%, 50% e 90% da
largura) — a vaga do fim da fileira meio tapada pela fileira vizinha sumiu. L 132 → 129, trapézio 471 → 468 (rápido,
calçada 1,50). Tela: vias todas no mesmo cinza claro; quadro das alternativas com 5 linhas e barra de rolagem.
Testes (Edge): resultado intacto do motor = 0 vagas com problema na conferência; mover 3 m → vermelho, 468 → 466,
desfazer volta; girar 10°; via esticada 70,2 → 74,3 m; faixa arrastada 3,98 m → o motor refez com t = 3,98 (467).

v3.5–v3.9 (2026-11-25, pedidos do usuário):
- BLOCO_MEIO com gramado 1,50 + passeio 1,50 = entorno 3,00 (estava 2,50); valores dos tipos guardados no navegador deixam
  de valer quando os dados de referência mudam. Ferramenta da aba 2 renomeada para "✥ Ajustar".
- VIAS DE 6,00 m (regra via-circulacao, decisão do projeto): corredores a 60°/90°, troncos, anel e acesso; os de mão única até
  45° seguem a LOUOS (3,00). Cotas da largura em cada via (camada "cotas"). Pendente (via-um-acesso, a conversar): via com
  um só acesso poderia ter 5,00 m.
- MOTOR: (a) a vaga só vale com a frente INTEIRA para a via; (b) passada final: nenhuma vaga sobre outra (tolerância 5 mm,
  conferida dos dois lados) nem tapando a frente de outra — sai a colocada depois; (c) no arranjo final, cada trecho de vagas
  desliza para alinhar com o outro lado da via e a última vaga alarga (até +1,00 m) para fechar na via seguinte; a ponta da
  via sem saída estica até encostar nas vagas (até 0,60 m); (d) PCD com a faixa de 1,20 m compartilhada: 5 vagas -> 4 PCD
  (2,40 | 1,20 | 2,40 | 2,40 | 1,20 | 2,40), 3 -> 2 PCD (3,00 | 1,20 | 3,00), 2 -> 1 PCD (3,60 | 1,20); faixa zebrada, ♿.
  Números (rápido, calçada 1,50): vias 5 m: L 129, trapézio 470; vias 6 m: L 121, trapézio 445.
- EDIÇÃO À MÃO: uma vaga NUNCA fica sobre outra (soltar, girar, converter, duplicar, acrescentar, setas: desfeito com aviso);
  ao soltar / girar, a vaga vira o tipo do ângulo com a via mais perto (paralela 5,50 × 2,40; 30°/45°/60°/90° 2,40 × 4,80;
  PCD não converte); clique e arraste no vazio = janela de seleção (aba 2: blocos têm a vez); a vista anda com o botão do
  meio; botões 1 / 2 pistas da faixa de acúmulo nas duas abas; linhas de limite SEMPRE por cima.
- Tela: vias num só cinza claro; quadro das alternativas com 5 linhas e rolagem.
- v3.10: VIA DE UM SÓ ACESSO = 5,00 m (regra via-um-acesso, definição do usuário: não dá continuidade no viário, serve só às
  vagas dela, não interliga com outras vias) — no motor, os corredores do tronco + pente (campo "Via de um só acesso");
  nos anéis, 6,00. Vias de 6 m: L 121 -> 126, trapézio 445 -> 463. BOCA entre vias: duas vias só contam como ligadas se o
  encontro tiver 90% da largura da mais estreita (encostar pelo canto ou por uma fresta não liga; a via que fica sem
  ligação sai, com as vagas dela).
- v3.11: regra via-um-acesso DESLIGADA a pedido do usuário — todas as vias de mão dupla voltam a 6,00 m (campo "Via de um só
  acesso" = 0). Religar: ativa: true em REGRAS.GERADOR (leis/<cidade>/regras.js). L 121, trapézio 445 (rápido).
- v3.12: LARGURA DE CADA VIA NO AJUSTE (o usuário define quais vias são de 6): selecione uma ou mais vias no "✥ Ajustar" ->
  "Largura da via" (5,00 / 6,00 / qualquer valor de 2,50 a 20,00 + Enter). A via fica no mesmo eixo e as vagas encostadas
  em cada lado acompanham (metade da diferença para cada lado); se alguma vaga ficar sobre outra, desfaz com aviso. Teste
  (L): corredor 6 -> 5 m, 10 vagas acompanharam, 0 problemas; 9 m -> desfeito.
- v3.13: O QUE É EDITADO À MÃO VALE ("se eu apagar uma vaga, apagou; se eu alterar a largura, alterou"). "⟳ completar
  vagas" (e o "⟳ recalcular" da aba 2 quando há edição de vias e os blocos não mudaram): as vias editadas entram no motor
  como REDE DADA (c.redeDada, motor.js: posição, comprimento e largura como estão); todas as vagas existentes (com o tipo
  delas) e o lugar das APAGADAS entram como obstáculos; o motor só acrescenta vagas comuns nos espaços livres. Teste (L):
  corredor a 5 m + 3 vagas apagadas -> completar: largura 5 m mantida, nenhuma apagada voltou, 0 sobrepostas.
  Mexer em blocos ou na faixa ainda refaz tudo pelo motor (a edição daquele arranjo se perde).
- BLOCOS AGARRAM EM TUDO: corpo, gramado e calçada no lote, recuos, área e calçada do estacionamento, VIAS, VAGAS, faixa e
  outros blocos (encostando por fora ou alinhando); alvos filtrados por proximidade.
- v3.14: FAIXA DE ACÚMULO AGARRA EM TUDO (abas 1 e 2): as pontas nas projeções, ao longo da frente, de lote, recuos, área de
  vagas, obstáculos, blocos (corpo, gramado, calçada), vias e vagas perto da frente; o PORTÃO no eixo das vias que chegam à
  frente (teste: portão a 0,30 m do eixo -> 108,48 = eixo, "portão no eixo da via").
- v3.15: PCD SEMPRE 2,40 × 4,80 (estava 3,00 / 3,60 ao espalhar a sobra): 2 PCD = PCD | faixa 1,20 | PCD em 3 vagas e o resto
  da fileira encosta 1,20 m no grupo (a sobra vai para o fim da fileira); 4 PCD em 5 vagas (exato). Conferido: todas as PCD
  2,40 × 4,80, faixas 1,20, nenhuma vaga sobreposta.

OTIMIZAÇÃO DO CÓDIGO (v3.3, antes do merge no UP!): blocos-motor.js com um só `difAng` / `normAng` / `ladosAng`, os vãos
das regras num lugar (`vaos`, usado na implantação, na conferência e no agarrar), a faixa de referência num lugar
(`posicoesRef`) e a estimativa num laço só — conferido: os mesmos arranjos e estimativas da v3.2 (3 programas no
trapézio); blocos-app.js sem leitura dos campos a cada desenho (área edificável guardada na simulação) e as regras do
arranjo calculadas uma vez; o ajuste desenha uma vez por quadro (o painel só quando os problemas mudam) e o app.js não
redesenha a cada movimento do mouse no modo do ajuste. Aba 1 conferida: L 132, trapézio 471 (rápido, calçada 1,50).
Onde vai o tempo da simulação (fase A, por programa): ~70% na programação dinâmica do motor.js (estimativa), ~30% na
implantação — otimizar a programação dinâmica mexe na aba 1; fica para depois do merge.

PARA O MERGE NO UP!: motor.js + blocos-motor.js + snap.js são só cálculo (rodam no Node e nos Workers; sem DOM);
regras.js vira dado do projeto / do bloco; acumulo.js já é cópia do UP!. A tela (app.js, blocos-app.js,
blocos-ajuste.js) usa globais do app.js (S, V, tela, mundo, render, resultado, sel, modo, arrasto, mudarModo, DICAS,
aviso, fmt) — no UP! esses pontos de ligação são os que mudam. Plano local = o do Estudo de Massas (frente embaixo).

Próximos passos possíveis: merge no UP! (blocos do próprio usuário); 
a regra do acesso pelo recorte das laterais (registrada, ainda não aplicada); "simular para todas as frentes".

## Referências
- Thomas & Rambha, *A Branch-and-Cut Algorithm for the Optimal Design of Parking Lots with One-way and Two-way Lanes* (arXiv 2506.09961, 2025): https://arxiv.org/abs/2506.09961
- ESGI91 / Arup, *Optimisation of Car Park Designs* (fileira dupla a 90° é a mais densa; vias a distância constante da divisa; caso 96 × 48): https://www.bristol.ac.uk/engineering/media/engineering-mathematics/esgi91/esgi-arup-parking-report.pdf
- Patente de land planning (fileiras na divisa primeiro, depois vias e miolo; orientação pela contagem): https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/8655629
- Curitiba, Decreto 1021/2013, Art. 4º, V (larguras de corredor por ângulo): https://mid.curitiba.pr.gov.br/2013/00134141.pdf
- Abdelfatah & Taha, *Parking Capacity Optimization Using Linear Programming* (J. Traffic and Logistics Eng., 2014).
- PCD e idosos: Lei 10.098/2000, Lei 10.741/2003, NBR 9050, Res. CONTRAN 965/2022.

## A validar
- Vaga 2,40 × 4,80 (UP!) e paralela 5,50.
- Vias por ângulo (Curitiba): 90° e 60° 5,00; 45° 3,50; 30° 2,50; paralela 3,00. Troncos, anel e acesso 5,00.
- PCD 2% e idosos 5%. Na lei de Campo Grande, os percentuais e a dimensão da vaga PCD podem ser outros.
- Aba 2: recuo do corpo 3,75 m, 6,00 m entre blocos, entorno dos tipos (passos.js), 1 vaga por AP.
- Calçada de 1,50 m (legislação da cidade) na borda de fora do estacionamento, laterais e fundos: calçada | vaga | via |
  vaga | calçada ou calçada | via | vaga | vaga | via | calçada (vaga com vaga e via com vaga: sem calçada no meio).
  No motor: a área de vagas fica a max(recuo sem vagas, calçada) das divisas laterais e de fundos. L 80 × 60: 153 → 132
  vagas; trapézio: 491 → 471 (esforço rápido).
- Aba 2, a conversar: blocos com as FRENTES (lados maiores) frente a frente só com via entre eles; lado a lado (lados
  menores) basta o afastamento. Onde fica o acesso de cada bloco e como ele liga à via / calçada.
