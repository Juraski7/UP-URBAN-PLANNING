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
css/base.css, css/print.css   estilos comuns e de impressão
ferramentas/gerar_dados.py    planilha → dados/<cidade>/ (rodar só quando a planilha mudar)
ferramentas/gerar_camadas.py  projeto QGIS + shapefiles + .sld → camadas/<cidade>/ (rodar quando a base GEO mudar)
ferramentas/gerar_censo.py    setores censitários IBGE 2010 e 2022 (GeoPackage da análise do censo) → dados/<cidade>/censo/
ferramentas/revisao/          revisão do código (revisar_codigo.py) e teste geral no Edge (rodar_teste.py)
CLAUDE.md                     instruções para o Claude: versionar e revisão de encerramento do dia
```

## Outro cliente
Edite `cliente/cliente.js`: `abas` lista as abas que ele recebe, na ordem da tela
(`visualizador`, `imovel`, `compartimentos`, `empreendimento`, `outorga`, `implantacao`, `anexos`, `categoria`, `vagas`). A aba Imóvel é obrigatória: é carregada primeiro, em qualquer posição do menu.
`abaInicial` diz em que aba o site abre (Campo Grande: `visualizador`); sem ela, abre no Imóvel.
A aba `visualizador` é o mapa do Imóvel em tela de SIG: busca da cidade no topo, camadas fixas à esquerda (opacidade à vista), clique no mapa = IDENTIFICAR todas as camadas ligadas no ponto, escala e coordenada UTM no rodapé. É o mesmo mapa (ele muda de aba), então o que se faz numa aparece na outra.
A aba `compartimentos` traz o editor de plantas PlantaLab (`abas/compartimentos/plantalab/`, cópia de `_WOCA/plantalab` com a ponte `js/ponte.js`): os cômodos desenhados viram os compartimentos verificados no Código de Obras.
A aba `implantacao` (Estudo de Massas: estudo de massa automático) usa o quadro de áreas e os recuos da aba `empreendimento`: as duas vão juntas.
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
O gerador também grava `camadas/<cidade>/busca.js` (ruas, bairros, loteamentos e equipamentos da busca do Visualizador) e
aplica `AJUSTES_SIMBOLO` sobre o `.sld` (logradouros mais grossos, ícones dos equipamentos…): o QGIS fica como está. A ANÁLISE GERAL (aba Imóvel) cruza o lote em análise com as camadas do
grupo LOUOS + PLANO DIRETOR e as APAs (`quadro` no índice; a lista fica no início do gerador). As três APAs saem numa linha só,
"INSERIDO EM ÁREA DE PROTEÇÃO AMBIENTAL (APA)?", com cada zona e a parte do terreno.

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
Liga pelo botão **Revisar campo a campo** da janela da balança, ou pelo endereço com `?dev=1` (fica lembrado no navegador).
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
Leaflet-Omnivore 0.3.4 e Turf 6.5.0 (o PlantaLab tem as dele em `abas/compartimentos/plantalab/lib`). Ficam na internet só
o Tailwind (CDN, compila o CSS ao abrir; para produção, compilar com a CLI do Tailwind), a Font Awesome e a fonte Inter.
Ao trocar a versão do Leaflet ou do Geoman, conferir os internos usados: `map._rawPanBy` (`abas/imovel/mapa.js`),
`_redraw` / `_redrawRequest` do renderer (`abas/imovel/imovel.js`, impressão) e `map.pm.Draw[forma]._finishShape` /
`_layer` / `_hintMarker` (`abas/imovel/medicao.js`).

## Publicar (GitHub Pages)
Envie `index.html`, `VALIDADOR_R08.html` e as pastas `cliente`, `nucleo`, `leis`, `dados`, `camadas` (com os ladrilhos), `abas`, `css`, `img` e `lib`.
`_apoio` e `ferramentas` não são usadas pelo site. `VALIDADOR_R08.html` só redireciona para `index.html` (links antigos continuam funcionando).
