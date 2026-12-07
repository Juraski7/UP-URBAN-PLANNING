# UP! Urban Planning — instruções para o Claude

Organização do projeto: `LEIA-ME.md`. Responda em português.

## Ao concluir e testar cada mudança: versionar sem perguntar
Siga `LEIA-ME.md`, seção "Como versionar": número da versão pela tabela, rodapé de `index.html` e `css/print.css`,
commit, tag e zip em `_BKP/`.

## Normas
Parâmetro de lei novo ou alterado: registre a norma em `leis/<cidade>/normas.js` (regras e tabelas que ela alimenta) e deixe-a
"a revisar" até o usuário conferir. Parâmetro sem lei confirmada fica na norma 'planilha' e na tela com o aviso "A VALIDAR".

## Relatório de correções (página /admin)
Quando o usuário pedir para aplicar o relatório de correções: use o texto colado, o arquivo `.md` que ele salvou, ou gere-o com
`python ferramentas/revisao/relatorio_correcoes.py <pasta temporária fora do projeto>` (pelo PowerShell). Confira cada item antes
de mudar (a análise é aproximada); o que depender de decisão do usuário (lei, valor, norma) vai para a lista, sem mexer.

## Testes: nunca dentro da pasta do projeto
O usuário trabalha com o Live Server aberto, e qualquer arquivo criado ou apagado no projeto recarrega a página dele.
Páginas e arquivos de teste ficam numa pasta temporária fora do projeto. Encerre só os processos que você abriu, pelo PID.

## Ao encerrar o dia ou a sessão: REVISÃO DE ENCERRAMENTO
Quando o usuário disser que vai encerrar, parar, acabar ou terminar ("por hoje é só", "vamos encerrar", "fim da sessão",
"para o dia"...), faça a revisão abaixo antes de se despedir, sem perguntar.

1. **Revisão estática:** `python ferramentas/revisao/revisar_codigo.py`. Também o relatório da página /admin (`relatorio_correcoes.py`, acima). Ela lista:
   - nomes que ninguém usa;
   - ids inexistentes ou repetidos;
   - linhas repetidas entre arquivos;
   - classes CSS sem uso;
   - console.log e TODO.

   Confira cada item antes de agir. Classes montadas no código (ex.: `'uso-' + estado`) e o HTML padrão das telas não são problema.
2. **Leitura do código mudado no dia** (`git diff <tag do início do dia>..HEAD` e o que não foi commitado). Procure:
   - **Duplicações:** a mesma lógica em dois lugares. Junte numa função no arquivo que já é a base (ex.: `recuos.js` para a geometria).
   - **Sobras:** parâmetros, variáveis, estilos e comentários que ficaram de versões anteriores.
   - **Conflitos:**
     - cores e espessuras da tela diferentes do KML exportado ou do relatório impresso;
     - nomes antigos em textos (ex.: "largura da via" → "largura do viário");
     - comentários que descrevem algo que mudou.
   - **Fluxos que pulam um caso:**
     - só KML × só desenhado;
     - terreno oculto;
     - composição de vários terrenos;
     - projeto antigo;
     - impressão a partir do Visualizador.
   - **Excessos:** código que faz a mesma coisa várias vezes sem necessidade, e texto ou comentário longo demais.
3. **Teste geral no navegador:** `python ferramentas/revisao/rodar_teste.py <pasta temporária fora do projeto>`.
   - Ele abre todas as abas, monta a composição de terrenos, salva e reabre o projeto, testa a impressão, os recuos, a implantação, a leitura UTM e o KML.
   - Termina com código 0 quando está tudo certo.
   - Se surgiu um recurso novo no dia, acrescente o teste dele em `ferramentas/revisao/teste_geral.js`.
4. **Corrija o que for seguro.** O que mudar comportamento ou depender de decisão do usuário vai para a lista, sem mexer.
5. Se algo mudou: rode o teste de novo e versione (mudança pequena, Z).
6. **Resumo ao usuário:**
   - o que foi encontrado e corrigido;
   - as normas ainda "a revisar" em `leis/<cidade>/normas.js` e outros itens "A VALIDAR" / "EM CRIAÇÃO" na tela;
   - o que ficou pendente e por quê;
   - a versão salva;
   - o que ficou combinado para a próxima sessão.
