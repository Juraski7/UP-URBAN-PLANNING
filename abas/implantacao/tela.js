/* UP! Urban Planning — tela (HTML) da aba ESTUDO DE MASSAS: montada na página por nucleo/carregar.js (TELA).
   O estudo é o GERADOR DE VAGAS E BLOCOS (pasta gerador/, numa moldura do tamanho da janela, sem rolar a página); o código da aba
   está em implantacao.js. O quadro abaixo da moldura (#im-dados: avisos, RECUOS DOS BLOCOS, LEVAR AO PROJETO, blocos e
   verificação) aparece na tela DENTRO do gerador (painel da direita, copiado por implantacao.js) e, daqui, no relatório impresso
   e na revisão campo a campo. */
'use strict';

const linhaVerificacao = (k, rot, nota = '') => `<tr><td class="p-2 font-bold">${rot}${nota ? ` <span class="text-[10px] font-normal text-slate-500">${nota}</span>` : ''}</td>
    <td class="p-2 text-center" id="im-ex-${k}">-</td><td class="p-2 text-center font-bold" id="im-es-${k}">-</td>
    <td class="p-2 text-center"><span id="im-st-${k}" class="status-badge-fixed"></span></td></tr>`;

TELA('implantacao', `
<section id="tab-implantacao" class="tab-content hidden bg-white rounded-xl shadow-sm border border-slate-200">
        <div class="bg-[#1B2E24] text-white px-4 sm:px-5 py-3 flex items-center justify-between border-b border-emerald-800">
            <h2 class="font-bold text-sm sm:text-base tracking-wide flex items-center gap-2">
                <i class="fa-solid fa-object-group text-[#2E7D32]"></i>ESTUDO DE MASSAS
            </h2>
            <span class="text-[10px] sm:text-xs bg-white/10 text-slate-200 px-2 py-0.5 rounded font-mono">GERADOR DE VAGAS E BLOCOS</span>
        </div>

        <iframe id="im-ger-moldura" class="im-ger-moldura no-print" title="Gerador de vagas e blocos"></iframe>
        <div id="im-dados" class="im-dados p-4 sm:p-6 space-y-3">
            <div id="im-avisos" class="space-y-1"></div>
            <div class="no-print im-recuos">
                <span class="cu-rotulo">RECUOS DOS BLOCOS</span>
                <select id="inp-im-recuo-modo" class="input-yellow" title="Da zona: a regra da tabela de recuos com o IE e a altura do Projeto ou, sem eles, dos blocos da planta">
                    <option value="">DA ZONA (IE e altura do projeto ou dos blocos)</option><option value="MANUAL">MANUAIS</option></select>
                <label>FRENTE (m) <input type="text" inputmode="decimal" id="inp-im-recuo-frente" class="input-yellow"></label>
                <label>LATERAIS E FUNDOS (m) <input type="text" inputmode="decimal" id="inp-im-recuo-lateral" class="input-yellow"></label>
            </div>
            <p id="im-info" class="im-info"></p>
            <p class="no-print text-[10.5px] text-slate-500">Os blocos vêm do passo Bloco da planta (aba Compartimentos). Terreno, frente, recuos da zona, PcD, idosos e faixa de acúmulo vêm do projeto; as vagas exigidas (moradores, visitantes, motos e bicicletas) seguem a regra da cidade, a mesma da aba Projeto, pelo número de AP do arranjo (em verde, travados no gerador). Vaga, afastamento entre blocos, circulações, ângulos, vias, calçada, obstáculos e esforço da busca ficam no gerador. <span class="im-validar">A VALIDAR</span> vias por ângulo, calçada de 1,50 m e regras dos blocos (REGRAS.GERADOR, nas regras da cidade).</p>
            <div id="im-ger-impressao" class="print-only im-desenho"></div>

            <div class="no-print im-acoes">
                <button type="button" id="im-levar" class="cu-btn cu-btn-verde" disabled title="Passa as UHs (blocos × vagas) e as vagas oferecidas do arranjo escolhido para a aba Projeto"><i class="fa-solid fa-arrow-right-to-bracket"></i> LEVAR AO PROJETO: UHs E VAGAS</button>
                <span class="text-[10.5px] text-slate-500">Moradores, visitantes, PcD e idoso repartidos pelo exigido; a faixa de acúmulo do Projeto passa a contar as vagas do estudo.</span>
            </div>
            <div class="im-quadros">
                <div>
                    <table class="table-fixed-std">
                        <thead><tr class="bg-[#1B2E24] text-white font-bold uppercase">
                            <th class="p-2 text-left w-[30%]">BLOCOS</th><th class="p-2 text-center">QTDE</th><th class="p-2 text-center">PAV.</th>
                            <th class="p-2 text-center">AP</th><th class="p-2 text-center">L × P (m)</th><th class="p-2 text-center">COM O ENTORNO</th></tr></thead>
                        <tbody id="im-blocos" class="divide-y divide-slate-200"></tbody>
                    </table>
                    <p id="im-conta" class="text-[10.5px] text-slate-600 mt-1"></p>
                </div>
                <div>
                    <table class="table-fixed-std">
                        <thead><tr class="bg-[#1B2E24] text-white font-bold uppercase">
                            <th class="p-2 text-left w-[34%]">VERIFICAÇÃO DO ESTUDO</th><th class="p-2 text-center">EXIGIDO</th>
                            <th class="p-2 text-center">ESTUDO</th><th class="p-2 text-center w-[24%]">SITUAÇÃO</th></tr></thead>
                        <tbody id="im-verificacao" class="divide-y divide-slate-200">
                            ${linhaVerificacao('ap', 'APARTAMENTOS')}
                            ${linhaVerificacao('blocos', 'BLOCOS NA ÁREA EDIFICÁVEL', '(corpo no recuo, entorno no lote)')}
                            ${linhaVerificacao('afast', 'AFASTAMENTO ENTRE BLOCOS', '(corpo a corpo)')}
                            ${linhaVerificacao('vagas', 'VAGAS', '(moradores + visitantes)')}
                            ${linhaVerificacao('pcd', 'VAGAS PcD')}
                            ${linhaVerificacao('idoso', 'VAGAS DE IDOSO')}
                            ${linhaVerificacao('motos', 'MOTOS E BICICLETAS', '(vagas de 1,20 × 2,40, postas pelo gerador)')}
                            ${linhaVerificacao('acumulo', 'FAIXA DE ACÚMULO')}
                            ${linhaVerificacao('lazer', 'ÁREA DE LAZER', '(aberta, em até 3 partes, + construída da planta)')}
                            ${linhaVerificacao('to', 'TAXA DE OCUPAÇÃO', '(blocos, apoio e lazer construído)')}
                            ${linhaVerificacao('livre', 'ÁREA LIVRE RESTANTE', '(sem blocos, vias, vagas e faixa)')}
                            ${linhaVerificacao('ca', 'COEFICIENTE DE APROVEITAMENTO', '(área construída dos blocos da planta)')}
                            ${linhaVerificacao('ie', 'ÍNDICE DE ELEVAÇÃO', '(o maior bloco: AC ÷ AO da edificação)')}
                            ${linhaVerificacao('oodc', 'OUTORGA ONEROSA (OODC)', '(estimada com a AC dos blocos)')}
                        </tbody>
                    </table>
                    <p id="im-nota" class="text-[10.5px] text-slate-500 mt-1"></p>
                </div>
            </div>
            <input type="hidden" id="inp-implantacao">
            <input type="hidden" id="inp-implantacao-gerador">
        </div>
    </section>
`);
