# UP! Urban Planning — organização dos arquivos

Site estático: abra `index.html` (do disco ou no GitHub Pages). Não precisa de Python nem de instalação para funcionar.

```
index.html                 casca da página (cabeçalho, barra de abas, rodapé)
cliente/cliente.js         CONFIGURAÇÃO DO CLIENTE: cidade e abas  ← o que muda de um cliente para outro
nucleo/                    motor comum a todas as abas (carregamento, salvar/abrir .jsk, impressão, pendências, janelas "i")
leis/<cidade>/             a lei da cidade
    tabelas.js               leitura das tabelas (nomes das colunas em COLUNAS)
    regras.js                números e regras da lei que não estão nas tabelas
    informacoes.js           textos das janelas de informação (botão "i")
dados/<cidade>/            tabelas da planilha da cidade, um .js por aba (GERADOS: não editar à mão)
camadas/<cidade>/          camadas do mapa (shapefiles da cidade em GeoJSON, com a simbologia do QGIS) (GERADAS)
abas/<aba>/                uma pasta por aba
    aba.js                   cadastro: nome, ícone, ordem de cálculo, arquivos da aba
    tela.js                  o HTML da aba
    estilo.css               estilos só desta aba
    *.js                     o código da aba
css/base.css, css/print.css, css/tailwind.min.css   estilos comuns, impressão e Tailwind pré-compilado
ferramentas/gerar_tailwind.py recompila css/tailwind.min.css (rodar só quando adicionar classes Tailwind novas)
ferramentas/gerar_dados.py    planilha → dados/<cidade>/ (rodar só quando a planilha mudar)
ferramentas/gerar_camadas.py  projeto QGIS + shapefiles + .sld → camadas/<cidade>/ (rodar quando a base GEO mudar)
ferramentas/gerar_censo.py    setores censitários IBGE 2010 e 2022 (GeoPackage da análise do censo) → dados/<cidade>/censo/
ferramentas/revisao/          revisão do código (revisar_codigo.py) e teste geral no Edge (rodar_teste.py)
CLAUDE.md                     instruções para o Claude: versionar e revisão de encerramento do dia
```

## Outro cliente
Edite `cliente/cliente.js`: `abas` lista as abas que ele recebe, na ordem da tela
(`visualizador`, `imovel`, `compartimentos`, `empreendimento`, `implantacao`, `outorga`, `anexos`, `categoria`, `vagas`, `consulta`). A aba Imóvel é obrigatória: é carregada primeiro, em qualquer posição do menu.
A aba `consulta` (v3.77, `abas/consulta/consulta.js`) consulta CNPJ no CNPJá: API aberta (grátis, 5 por minuto) ou, com a chave
da conta, a comercial (`api.cnpja.com`, cabeçalho Authorization; inscrições estaduais da UF do endereço, Simples, SUFRAMA, cache de
até N dias; consome créditos). A chave e as opções ficam só no localStorage do navegador (nunca no projeto, no código ou no git); as
últimas 30 fichas também (consultas recentes, sem nova consulta). "Levar ao Imóvel" preenche o PROPRIETÁRIO; "Procurar no mapa"
põe a rua na busca do Visualizador. O teste geral usa o fetch simulado (não consulta a internet).
`abaInicial` diz em que aba o site abre (Campo Grande: `visualizador`); sem ela, abre no Imóvel.
A aba `visualizador` é o mapa do Imóvel em tela de SIG: busca da cidade no topo, camadas fixas à esquerda (opacidade à vista), clique no mapa = IDENTIFICAR todas as camadas ligadas no ponto, escala e coordenada UTM no rodapé. É o mesmo mapa (ele muda de aba), então o que se faz numa aparece na outra.
A aba `compartimentos` traz o editor de plantas PlantaLab (`abas/compartimentos/plantalab/`, cópia de `_WOCA/plantalab` com a ponte `js/ponte.js`): os cômodos desenhados viram os compartimentos verificados no Código de Obras.
A aba `implantacao` (Estudo de Massas: estudo de massa automático) usa o quadro de áreas e os recuos da aba `empreendimento`: as duas vão juntas.
Desde a v3.67 ela é só o GERADOR DE VAGAS E BLOCOS (`abas/implantacao/gerador/`, o antigo protótipo `D:\UP\_PARKING`, numa moldura
como o PlantaLab; ponte em `implantacao.js` e `gerador/js/ponte.js`); a PROPOSTA antiga (blocos retangulares, vagas a 90°) saiu. Abre em
BLOCOS × VAGAS. A aba fica do tamanho da janela, sem rolar a página (v3.72, como Outorga e Compartimentos): só o gerador, com os
painéis laterais alargáveis (alças); o quadro do UP! (avisos, RECUOS DOS BLOCOS, LEVAR AO PROJETO, BLOCOS e VERIFICAÇÃO DO ESTUDO)
aparece dentro do gerador, no painel da direita (`painelNoGerador`, implantacao.js; mensagem 'painel'); o `#im-dados` da aba fica
para o relatório impresso e a revisão campo a campo. Os BLOCOS vêm do passo Bloco da planta (aba Compartimentos): forma, medidas,
pavimentos, UHs e entorno. VAGAS EXIGIDAS: `nucleo/vagas.js` (`vagasExigidas`, REGRAS.VAGAS), a mesma conta no Projeto e no gerador,
pelo número de AP de cada nível: moradores + visitantes (automóvel), PcD, idoso, motos e bicicletas. PcD e idoso no gerador (v3.73):
a regra sobre as vagas oferecidas pelo arranjo (`p.regraEsp` no motor.js). Motos e bicicletas (v3.73): postas no desenho como o
apoio, em grupos de até 2 fileiras de 12 vagas de 1,20 × 2,40 (`itensMotosBikes`, blocos-app.js; campo "Motos e bicicletas": no
desenho ou só contadas). Simulação feita com outro lazer, apoio ou regra de vagas fica DESATUALIZADA (aviso e SIMULAR DE NOVO).
Do projeto vêm o terreno, a frente, os recuos da zona, PcD e idoso e a faixa de acúmulo (as `REGRAS.FAIXA_ACUMULO` e o `acumulo.js` do Empreendimento, também nos Workers):
travados (verde) no gerador. Vaga, afastamento entre blocos e vagas nos recuos vêm sugeridos (`REGRAS.IMPLANTACAO`) e podem ser
trocados lá. Pistas, perpendiculares por pista e divisa do lado da desaceleração da FAIXA DE ACÚMULO são ESPELHADOS (borda azul no
gerador): o mesmo campo da aba Projeto, mudar num muda no outro (como as UHs do Imóvel e do Projeto). RECUOS DOS BLOCOS (acima do
gerador): DA ZONA (a regra da tabela de recuos com o IE e a altura h; sem quadro de áreas, o IE são os pavimentos do bloco mais alto
da planta; sem a altura digitada no Projeto, a altura dele: `ieParaRecuos` e `alturaH` em `abas/empreendimento/recuos.js`, as mesmas
do Projeto) ou MANUAIS. IE (PDDUA, Anexo 1: AC ÷ AO DE UMA EDIFICAÇÃO): o Projeto calcula o de cada edificação (um bloco de cada
tipologia, lazer, outras áreas: `iesDasEdificacoes`, quadro_areas.js) e confere o maior; a planta manda AC, AO e a altura do piso do
último pavimento de cada bloco (`numerosPddua`, passos.js; h = essa altura + 3 m, Art. 38, § 1º). O quadro VERIFICAÇÃO DO ESTUDO tem
também CA, IE e OODC do arranjo (área construída dos blocos da planta) e o botão LEVAR AO PROJETO (UHs e vagas oferecidas).
LAZER E APOIO no gerador (v3.70): depois das vagas, o apoio e o lazer construído da planta (blocos de categoria apoio / lazer) e o
lazer aberto (o exigido no Projeto menos o construído) em 1, 2 ou 3 partes são postos onde tiram menos vagas; cada parte é um
cenário (botões LAZER no detalhe do arranjo): fica o de menos partes, salvo se outro poupar vagas; se tiram vagas, o motor refaz as
vagas em volta (`posicionarExtras` / `cenariosExtras` em `gerador/js/blocos-motor.js`). As regras do gerador são `REGRAS.GERADOR`
em `leis/<cidade>/regras.js` (a página do gerador carrega o regras.js da cidade); os dois motores usam um executor de Workers só
(`criarExecutorWorkers`, gerador/js/motor.js). O estado (resultado escolhido, simulação de blocos e o ajuste à mão) vai no projeto em
`inp-implantacao-gerador`; o resumo (`inp-implantacao`) alimenta os quadros BLOCOS e VERIFICAÇÃO DO ESTUDO (apartamentos, blocos na
área edificável, afastamento, vagas, PcD, idoso, faixa, lazer na área livre, TO, área livre) e o desenho vai para o relatório (como
imagem). Detalhes do motor: `abas/implantacao/gerador/LEIA-ME.md`.
A aba `outorga` (OUTORGA ONEROSA) calcula a OODC pela LC 469/2022 (`nucleo/outorga.js`, a mesma conta da linha da OODC no
Empreendimento): zona, área do lote, área construída e IPTU vêm das outras abas e podem ser trocados ali; um menu escolhe OODC ou OOAUS, uma por vez. A OOAUS/ZEU segue a Lei 6.795/2022 e o Decreto 15.253/2022
(`abas/outorga/ooaus.js`): requisito pela ZEU na Análise geral, P (% fora do perímetro urbano) pelo mapa, Fn, Fl, VTu da MZ3 (A VALIDAR) e as parcelas 40/30/30.
A aba `populacao` (PERFIL POPULACIONAL, depois do Imóvel) soma os setores censitários do IBGE de 2010 e 2022 num raio em volta do
lote em análise (os que tocam o raio, inteiros, ou na proporção da área dentro dele) e projeta pela TMGCA, como a aba
AREA_DE_ESTUDO da planilha MS-CGR_BASE_2010_2022: população, faixas etárias, domicílios, densidade, renda e o empreendimento.
Só o Universo; as estimativas da amostra 2022 (posse, instrução, renda, com erro) ainda não entram. Os setores só são baixados
ao abrir a aba; o raio e os setores aparecem no mapa.
A aba `perfilemp` (PERFIL EMPREENDIMENTO) mostra o empreendimento na área do Perfil Populacional (UHs, pessoas, faixas etárias,
crianças para EMEI e EM, impacto). A aba `equipamentos` (EQUIPAMENTOS) lista saúde, educação, lazer e assistência social no mesmo
raio (camadas EQP_*) e faz as tabelas 3, 4 e 5 de educação do EIV (planilha MS-CGR_BASE_2010_2022, aba TABELAS_EIV; parâmetros do
parecer PLANURB em REGRAS.EIV_EDUCACAO). A aba `empreendimento` aparece no menu como PROJETO.
A aba `anexos` (ANEXOS 8.1 E 8.2) mostra as tabelas do PDDUA como estão na planilha da cidade (`dados/<cidade>/PDDUA_A81_*`
e `PDDUA_A82_*`), com as notas e a linha da zona do imóvel em destaque. Só consulta: as contas continuam em `leis/<cidade>/tabelas.js`.
O QUADRO DE ÁREAS (Empreendimento) tem dois modos (`quadro_areas.js`, salvo em `inp-quadro-modo`): SIMPLIFICADO, só a área construída e a
ocupada digitadas; DETALHADO (padrão e projetos antigos), tipologias, lazer e outras áreas, ou a planta da aba Compartimentos.

Abas do tamanho da janela (sem rolar a página; cada painel rola por dentro): Visualizador, Compartimentos e Outorga. As duas últimas
usam `abaTelaCheia` e a Outorga também `alcaLargura` (alça entre dados e cálculo, largura guardada no navegador), em `nucleo/interface.js`.

## Camadas do mapa (Imóvel e Visualizador)
`python ferramentas/gerar_camadas.py` lê o projeto QGIS `J:\JSK\GEO\JSK\MS_CGR\_CAMPO_GRANDE.qgz` (grupos, ordem, nomes e
opacidade das camadas) e a simbologia do `.sld` de cada shapefile, e grava `camadas/campo_grande/`. Camada nova no QGIS: salve o
projeto, exporte o `.sld` e rode o gerador. As camadas grandes (lotes, imóveis, curvas de nível, logradouros, redes) viram
ladrilhos em `camadas/<cidade>/ladrilhos/` (~500 MB): o mapa só baixa os da área visível, a partir de um zoom. Eles ficam
FORA do Git e dos backups (refeitos pelo gerador; os que não mudaram são reaproveitados, `--tudo` refaz todos).
A ficha da feição (clique no mapa) agrupa os campos por seção (`SECAO_CAMPO`, `ROTULOS_CAMPO`). Uma camada pode ter ficha
própria em `FICHA_CAMADA` (seções, ordem e nomes; só esses campos vão para o mapa): a de Imóveis tem Identificação, Lote,
Endereço (o complemento junto, `JUNTAR_CAMPO`) e Infraestrutura (selos, 4 por linha). Shapefile sem o `.sld` e com uma regra só:
o gerador mantém o estilo da geração anterior e avisa.
Cotas do lote em análise (`abas/imovel/medicao.js`): alinhadas com os lados; clique no lado marca a FRENTE; a ferramenta
EDITAR > Unir cotas soma um trecho do contorno numa cota só (salva no projeto com os lados, pela geometria, como as frentes).
EDITAR > Rótulo ▾ (v3.75): menu de caixas do que aparece no mapa (`ROTULOS_MAPA`, guardado no navegador): Cotas, Área polígono
("ÁREA LOTE"), Área cadastro (A_LOTE do lote clicado, ou do lote do cadastro que coincide com o terreno; vai no projeto em
`areaCadastro`) e Área ZEIAs. O rótulo do lote é texto branco com contorno preto de 3 px, uma linha por área, por cima das cotas.
O mapa tem a mesma interface de SIG no Imóvel e no Visualizador (`#sig`, `abas/visualizador`): painel de camadas à esquerda
(mapa base, filtro, árvore; em cada camada: enquadrar, rótulos e a engrenagem da transparência; exportar fica no trilho), Identificar e
ferramentas à direita. A camada de cima da lista fica por cima no mapa, como no QGIS: a ordem dos grupos e das camadas é a do projeto QGIS.
A aba Imóvel é feita de CARTÕES (título, fonte dos dados à direita, linhas finas), iguais na tela e no relatório impresso (`css/print.css` só compacta).
O mapa fica embaixo das características do imóvel e do empreendimento, como no relatório (painéis por cima do mapa); o botão ampliar do trilho
(ou Esc) leva o mapa para a janela inteira e o devolve. Na impressão e na prévia, continua embaixo da ficha.
Cada linha da ficha (características do imóvel e do empreendimento) tem, à direita, a caixa PDF (`abas/imovel/imovel.js`): só as marcadas saem no relatório;
a do título do cartão marca ou desmarca o cartão todo. As desmarcadas vão para o projeto em `inp-pdf-fora`.
Depois da ANÁLISE GERAL (a inserção do imóvel: o que se aplica em lista, o resto em "Não se aplica"), ANÁLISE E COMENTÁRIOS (`abas/imovel/analise.js`): texto com formatação simples, como num
e-mail (o HTML é limpo ao salvar, abrir e colar); vai no projeto em `inp-analise-comentarios`; vazio ou com a caixa PDF desmarcada, não sai no relatório.
ENQUADRAMENTO (Decreto 15.123/2022, `zonaDoImovel()` em `abas/imovel/zoneamento.js`): o lote que toca ZEIE, centralidade ou eixo de
adensamento usa os usos e os índices dessa zona em todas as abas; o seletor no cartão Zoneamento urbano volta à zona do bairro ou escolhe outra.
Fora dos bairros, o BAIRRO e a REGIÃO URBANA são "ZEU" (na Zona de Expansão Urbana: a linha própria dela nos Anexos 8.1 e 8.2,
sem as categorias (*)) ou "RURAL" (categorias da linha ZRural, sem índices); a regra fica em `nucleo/consultas.js` e a ficha pela posição escolhe sozinha.
O clique no mapa abre o IDENTIFICAR, com a FICHA de cada feição: nomes dos campos, seções e formatos ficam no início do gerador (`ROTULOS_CAMPO`,
`SECAO_CAMPO`, `FORMATO_CAMPO`); mudou um nome, rode o gerador de novo (rápido: os ladrilhos são reaproveitados).
Nos lotes e imóveis, a ficha tem Analisar / Juntar (ou Tirar, se já está em análise): o lote vira um terreno "Cadastro" da tabela TERRENOS.
Analisar (na ficha e na tabela TERRENOS) não troca de aba (v3.75): fora do Imóvel, o aviso tem o botão "Ver no Imóvel".
FILTRO (v3.76, `abas/visualizador/filtro.js`, botão do funil no trilho; painel à direita no lugar do Identificar): camada + campo da
tabela + condição (contém, é igual a, começa com; ≥, ≤, entre) + onde (área visível ou camada inteira, em qualquer zoom). Camada em
ladrilhos inteira: lê de 16 em 16, guarda só o que passa e solta o resto (`todasAsFeicoes`, exportar.js); Lotes e Imóveis (~1.000 a
1.750 ladrilhos, ~10 s no computador) perguntam antes (v3.76.1). Os filtrados ficam em amarelo no mapa (até 30.000), listados
(clique enquadra) e saem todos no EXPORTAR (opção Filtrados).
Trilho do mapa (v3.76.1): Distância e Área direto (o grupo MEDIR saiu), uma barra, e os grupos TERRENO e EDITAR.
EXPORTAR > ★ Lote em análise (v3.77.3, `partesDoLote` em exportar.js): num arquivo só, o limite do lote, a ZEIA recortada nele e os
trechos da Hierarquização Viária até 30 m do lote (cortados ~65 m em volta), cada parte separada (SHP: um shapefile por parte;
KML: uma pasta; DXF: um layer por parte e classe). DXF: nome do layer CAMADA_CLASSE em até 31 caracteres, encurtando a camada.
O gerador também grava `camadas/<cidade>/busca.js` (ruas, bairros, loteamentos e equipamentos da busca do Visualizador) e
aplica `AJUSTES_SIMBOLO` sobre o `.sld` (logradouros mais grossos, ícones dos equipamentos…): o QGIS fica como está. A ANÁLISE GERAL (aba Imóvel) cruza o lote em análise com as camadas do
grupo LOUOS + PLANO DIRETOR e as APAs (`quadro` no índice; a lista fica no início do gerador). As três APAs saem numa linha só,
"INSERIDO EM ÁREA DE PROTEÇÃO AMBIENTAL (APA)?", com cada zona e a parte do terreno.
ZEIA no lote (v3.74, `abas/imovel/camadas.js` e `zoneamento.js`): o recorte de cada ZEIA dentro do lote em análise é medido como a
área do lote (UTM) e aparece na Análise geral (% e m², ZEIA 1 a 5), ao lado da ÁREA DO LOTE ("(ÁREA ÚTIL …)" = lote − ZEIA 1; com ZEIA 2,
"(ÁREA TOTAL … E ZEIA 2 …)"), no mapa (pintado com a cor da ZEIA; o rótulo do lote vira "ÁREA LOTE: …" com uma linha por ZEIA) e
no KML dos desenhos (pasta "ZEIA no lote em análise"). Só informa: TO, CA e as outras contas continuam pela área do lote (norma
`pddua.zeia-area`, a revisar).

## Administração (`/admin`): o mapa do sistema e o relatório de correções
Página separada da tela do usuário (http://127.0.0.1:5501/admin/ no Live Server). Lê o código-fonte e as leis da cidade a cada vez
que abre (nada gerado à mão: arquivo, campo ou norma novos entram sozinhos). Código: `admin/carregar.js` (carrega o sistema só
para ler), `admin/analise.js` (o modelo) e `admin/admin.js` (a tela). Seções:
- **Relatório de correções e ajustes**: normas a revisar, o que foi marcado errado ou anotado na revisão campo a campo (inclusive o
  rascunho deste navegador), parâmetros "a confirmar", regras de recuo em texto não reconhecidas, vínculos quebrados, resultados
  sem norma e problemas do código (ids inexistentes, entradas que ninguém lê, funções que ninguém chama). **Copiar para o Claude**
  ou **Salvar .md**; pela linha de comando (PowerShell): `python ferramentas/revisao/relatorio_correcoes.py <pasta temporária>`.
- **Fluxo das abas**: a ordem do cálculo e o que cada aba entrega às outras pelo `ctx`.
- **Campos**: cada campo de cada aba, quem lê e quem escreve, o que influencia e de que depende (por trecho de código: aproximado),
  e as normas ligadas. Endereço direto: `/admin/#campos/inp-uhs`.
- **Funções**: quem chama quem, campos e `ctx` de cada uma.
- **Normas legais** e **Normas por texto** (as regras de recuo lidas do texto da tabela, com a leitura do sistema ao lado; as
  referências digitadas na revisão; a fonte de cada bloco de regras.js; os textos das janelas "i").
- **Revisão campo a campo** (o antigo `?dev=1`).

## Normas usadas: revisar e atualizar
`leis/<cidade>/normas.js` lista cada norma usada (PDDUA, LOUOS, Código de Obras, TR S1002, AGETRAN, NBR 9050 e os parâmetros
da planilha sem lei registrada). Para cada uma ela diz onde é usada e o que alimenta: os blocos de `regras.js` e as abas da planilha.
O botão da balança, na barra do topo, mostra a lista e quantas faltam revisar.

Quando uma norma mudar:
1. Abra a entrada dela em `normas.js` e veja as regras e tabelas listadas.
2. Atualize os números em `regras.js` e as tabelas na planilha (veja a seção abaixo).
3. Marque `situacao: 'conferida'`, com `revisadaEm` (AAAA-MM-DD) e `revisor`.

Enquanto a norma estiver "a revisar", o sistema avisa: selo no botão e, onde houver, a etiqueta "A VALIDAR".
O teste geral confere se toda regra e tabela citada em `normas.js` existe.

### Revisão campo a campo (modo revisão de normas)
Fica na página de ADMINISTRAÇÃO (`/admin`, seção Revisão campo a campo), que abre o sistema com `?dev=1` numa moldura.
A tela do usuário não tem botão para ligar e o modo não fica lembrado no navegador (só o endereço com `?dev=1` liga).
Cada campo que puxa valor de norma ganha um selo ⚖ (verde conferido, laranja a revisar, vermelho errado ou sem lei); campo
de cálculo sem norma ganha um "+". Clicar no selo abre a ficha: norma, artigo, valor aplicado e de onde vem, com
**conferido / errado** e anotação, **tirar** um item e **ligar** o campo a outra norma (um item de `normas.js` ou uma
referência nova). Tudo fica num rascunho do navegador até **Gravar**, que regrava `leis/<cidade>/vinculos.js`
(o Live Server recarrega a página: salve o projeto antes).
- `vinculos.js`: campo da tela → itens `"norma.item"` (ids fixos em `normas.js`) e a revisão de cada um. Só dados: dá para editar à mão.
- Os números continuam na planilha (tabelas) e em `regras.js`; o modo revisão não muda número.
- A revisão de encerramento (`revisar_codigo.py`) acusa campo que sumiu da tela, item que não existe e item sem campo.

## A lei ou a planilha mudou
1. Altere a planilha (Campo Grande: `_apoio/TABELAS.xlsx`) e salve no Excel.
2. Rode `python ferramentas/gerar_dados.py`. Se alguma aba tiver erro, nenhum arquivo é alterado.
3. Se uma coluna mudou de nome, ajuste `COLUNAS` em `leis/<cidade>/tabelas.js`. O site avisa na tela qual coluna ou aba não encontrou.
4. Número da lei fora das tabelas: `leis/<cidade>/regras.js`. Texto de um botão "i": `leis/<cidade>/informacoes.js`.

## Outra cidade
1. Copie `leis/campo_grande` para `leis/<cidade>` e adapte os três arquivos.
2. Cadastre a planilha da cidade em `CIDADES`, no início de `ferramentas/gerar_dados.py`, e rode `python ferramentas/gerar_dados.py <cidade>`.
3. Em `cliente/cliente.js`, defina `cidade: '<cidade>'`.

## Versões e backups
O histórico fica no Git. Cada versão concluída e testada recebe um commit, uma etiqueta (tag) com o número da versão
e uma cópia `.zip` em `_BKP/URBAN_PLANNING_v<versão>_<AAAA-MM-DD>.zip` (gerada por `ferramentas/backup_versao.cmd`).

Número da versão: `MAIOR.MÉDIA.PEQUENA`

| Mudança | Exemplo | Quando |
|---|---|---|
| Pequena | 3.9.1 → 3.9.2 | ajuste numa tela que já existe (texto, alinhamento, correção, melhoria de uma ferramenta) |
| Média | 3.9.2 → 3.10 | recurso ou tela nova |
| Grande | 3.10 → 4.0 | reestruturação do sistema |

O número também aparece no rodapé (`index.html`) e no rodapé do relatório (`css/print.css`): atualize os dois.

### Como versionar (fazer sempre, sem perguntar, ao terminar e testar cada mudança)
1. Escolha o número pela tabela acima.
2. Troque o número no rodapé de `index.html` e no `@bottom-left` de `css/print.css`.
3. No terminal, na pasta do projeto (troque `3.12.2` e a mensagem):

```bash
git add -A
git commit -m "Descrição curta da mudança"
git tag -a v3.12.2 -m "v3.12.2 — descrição curta"
git archive --format=zip -o _BKP/URBAN_PLANNING_v3.12.2_$(date +%Y-%m-%d).zip v3.12.2
```

No Windows (duplo clique ou cmd) o zip também pode ser feito com `ferramentas\backup_versao.cmd` (zipa a última etiqueta)
ou `ferramentas\backup_versao.cmd v3.12.2`.

Cuidados:
- Testes no navegador não criam arquivos dentro da pasta do projeto (o Live Server recarrega a página aberta).
  O `.vscode/settings.json` (local) faz o Live Server ignorar `_BKP/`, `.git/`, `*.jsk` e `_apoio/`.
- `_BKP/`, `*.jsk` e `.vscode/` ficam fora do Git (`.gitignore`). Arquivos com fim de linha LF (`.gitattributes`), exceto `.cmd`.
- Conferir depois: `git log --oneline -3` e `git tag --sort=-creatordate | head -3`.

## Revisão do código (fim do dia)
Ao encerrar a sessão, o Claude faz a revisão descrita em `CLAUDE.md`. À mão:

```bash
python ferramentas/revisao/revisar_codigo.py                       # duplicações, sobras, ids, CSS sem uso
python ferramentas/revisao/rodar_teste.py C:/Temp/teste_up         # teste geral no Edge (pasta FORA do projeto)
python ferramentas/revisao/teste_passos.py C:/Temp/teste_up/p.png  # passo 1 da planta (Apartamentos): 20 verificações + captura
python ferramentas/revisao/teste_edificio.py C:/Temp/teste_up/e.png  # passo 2 (Edifício) e círculo do Art. 113: 17 verificações
python ferramentas/revisao/bench_planta.py C:/Temp/teste_up/b.png  # trabalho de um redesenho da planta num cenário grande
```

## Bibliotecas (lib/)
As bibliotecas do mapa são cópias locais em `lib/`, com versão fixa: Leaflet 1.9.4, Leaflet-Geoman 2.17.0, shpjs 4.0.4, JSZip 3.10.1,
Leaflet-Omnivore 0.3.4 e Turf 6.5.0 (o PlantaLab tem as dele em `abas/compartimentos/plantalab/lib`), além do Tailwind CSS v3
pré-compilado em `css/tailwind.min.css` (recompilar via `python ferramentas/gerar_tailwind.py`). Ficam na internet só a Font Awesome e a fonte Inter.
Ao trocar a versão do Leaflet ou do Geoman, conferir os internos usados: `map._rawPanBy` (`abas/imovel/mapa.js`),
`_redraw` / `_redrawRequest` do renderer (`abas/imovel/imovel.js`, impressão) e `map.pm.Draw[forma]._finishShape` /
`_layer` / `_hintMarker` (`abas/imovel/medicao.js`).

## Publicar (GitHub Pages)
Envie `index.html`, `VALIDADOR_R08.html` e as pastas `cliente`, `nucleo`, `leis`, `dados`, `camadas` (com os ladrilhos), `abas`, `css`, `img` e `lib`.
`_apoio` e `ferramentas` não são usadas pelo site. `VALIDADOR_R08.html` só redireciona para `index.html` (links antigos continuam funcionando).
