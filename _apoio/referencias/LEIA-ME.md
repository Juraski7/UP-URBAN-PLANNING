# Projetos de referência da aba Implantação

Projetos reais (de preferência aprovados) usados para **ensinar** o gerador automático da aba Implantação.
Com dezenas de projetos, o "treino" é feito em três etapas:

1. **Calibrar as regras.** Medimos em cada projeto o que foi usado de fato: afastamento entre blocos, largura da via
   interna, tamanho do bloco, vaga, faixa de acúmulo, vagas nos recuos. Os padrões de `leis/campo_grande/regras.js`
   (bloco IMPLANTACAO) passam a ser os valores reais, e a faixa entre o menor e o maior valor vira o limite da busca.
2. **Aprender as preferências.** O gerador produz várias alternativas para o mesmo terreno. Ajustamos a nota que ele usa
   para escolher, até que a alternativa mais parecida com o projeto aprovado seja a escolhida.
3. **Medir o progresso.** Toda mudança no gerador roda em todos os projetos daqui e recebe uma nota: vagas, blocos na
   mesma posição, lazer. A nota só pode subir.

Com centenas de projetos, dá para ir além e treinar um modelo de IA de verdade. Os dados preparados aqui servem para isso também.

## Como montar cada projeto

Copie a pasta `_MODELO` e dê o nome `AAAA-NNN_NOME` (ex.: `2026-001_RESIDENCIAL_AURORA`). Dentro dela:

| Arquivo | O que é | Obrigatório |
|---|---|---|
| `projeto.jsk` | Projeto salvo no UP!, com o terreno desenhado ou o KML, a FRENTE marcada no mapa, as UHs e o quadro de áreas (tipologias) | sim |
| `implantacao.dxf` | Implantação do projeto, exportada do AutoCAD em **DXF** (o DWG não dá para ler), com as camadas abaixo | sim |
| `ficha.md` | Os dados que não estão nos arquivos (copie de `_MODELO`) | sim |
| `aprovacao.pdf` | Prancha aprovada ou comunique-se da prefeitura | se tiver |

### Camadas do DXF

O nome das camadas pode ser outro: basta dizer na ficha qual camada é qual.

| Camada | Conteúdo |
|---|---|
| `LOTE` | Divisas do terreno (polilinha fechada) |
| `BLOCOS` | Projeção de cada bloco / torre no térreo (uma polilinha fechada por bloco) |
| `VIAS` | Vias internas e acessos (polilinhas fechadas ou linhas de bordo) |
| `VAGAS` | Uma polilinha fechada ou um bloco (INSERT) por vaga; PcD, idoso e visitante podem ir em `VAGAS_PCD`, `VAGAS_IDOSO` e `VAGAS_VISITANTE` |
| `LAZER` | Áreas de lazer (polilinhas fechadas) |
| `ACESSO` | Portão / guarita e a faixa de acúmulo |

Desenho em metros, na escala 1:1. Não precisa georreferenciar: o UP! encaixa o desenho no terreno do `.jsk`.

## Ordem sugerida

1. Mande **um** projeto primeiro: com ele o leitor do DXF é ajustado ao padrão de desenho do escritório.
2. Depois mande de 5 a 10, com terrenos variados: retangular, irregular, de esquina, com frente estreita.
