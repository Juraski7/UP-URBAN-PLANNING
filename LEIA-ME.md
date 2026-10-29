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
abas/<aba>/                uma pasta por aba
    aba.js                   cadastro: nome, ícone, ordem de cálculo, arquivos da aba
    tela.js                  o HTML da aba
    estilo.css               estilos só desta aba
    *.js                     o código da aba
css/base.css, css/print.css   estilos comuns e de impressão
ferramentas/gerar_dados.py    planilha → dados/<cidade>/ (rodar só quando a planilha mudar)
```

## Outro cliente
Edite `cliente/cliente.js`: `abas` lista as abas que ele recebe, na ordem da tela
(`imovel`, `compartimentos`, `empreendimento`, `implantacao`, `categoria`, `vagas`). A aba Imóvel é obrigatória e fica sempre em primeiro lugar.
A aba `implantacao` (estudo de massa automático) usa o quadro de áreas e os recuos da aba `empreendimento`: as duas vão juntas.

## A lei ou a planilha mudou
1. Altere a planilha (Campo Grande: `_apoio/TABELAS.xlsx`) e salve no Excel.
2. Rode `python ferramentas/gerar_dados.py`. Se alguma aba tiver erro, nenhum arquivo é alterado.
3. Se uma coluna mudou de nome, ajuste `COLUNAS` em `leis/<cidade>/tabelas.js`. O site avisa na tela qual coluna ou aba não encontrou.
4. Número da lei fora das tabelas: `leis/<cidade>/regras.js`. Texto de um botão "i": `leis/<cidade>/informacoes.js`.

## Outra cidade
1. Copie `leis/campo_grande` para `leis/<cidade>` e adapte os três arquivos.
2. Cadastre a planilha da cidade em `CIDADES`, no início de `ferramentas/gerar_dados.py`, e rode `python ferramentas/gerar_dados.py <cidade>`.
3. Em `cliente/cliente.js`, defina `cidade: '<cidade>'`.

## Publicar (GitHub Pages)
Envie `index.html`, `VALIDADOR_R08.html` e as pastas `cliente`, `nucleo`, `leis`, `dados`, `abas`, `css` e `img`.
`_apoio` e `ferramentas` não são usadas pelo site. `VALIDADOR_R08.html` só redireciona para `index.html` (links antigos continuam funcionando).
