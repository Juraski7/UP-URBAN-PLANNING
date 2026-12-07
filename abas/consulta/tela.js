/* UP! Urban Planning — tela (HTML) da aba CONSULTA: montada na página por nucleo/carregar.js (TELA).
   Consultas recentes à esquerda; busca, configuração da API e a ficha consultada à direita (consulta.js).
   Os campos têm data-nao-salvar: a consulta não vai para o projeto. */
'use strict';

TELA('consulta', `
<section id="tab-consulta" class="tab-content hidden bg-white rounded-xl shadow-sm border border-slate-200">
        <div class="bg-[#1B2E24] text-white px-4 sm:px-5 py-3 flex items-center justify-between border-b border-emerald-800">
            <h2 class="font-bold text-sm sm:text-base tracking-wide flex items-center gap-2">
                <i class="fa-solid fa-magnifying-glass text-[#2E7D32]"></i>CONSULTA
            </h2>
            <span class="text-[10px] sm:text-xs bg-white/10 text-slate-200 px-2 py-0.5 rounded font-mono">CNPJá • Receita Federal</span>
        </div>

        <div class="p-4 sm:p-6 mt-4 space-y-3">
            <div class="cs-tipos no-print" role="tablist" aria-label="Tipo de consulta">
                <button type="button" role="tab" aria-selected="true" class="ativo"><i class="fa-solid fa-building"></i> CNPJ</button>
                <span>outras consultas virão aqui</span>
            </div>
            <div class="cs-corpo">
                <aside class="cs-recentes no-print" aria-label="Consultas recentes">
                    <div class="cs-recentes-cab"><b>Consultas recentes</b><button type="button" id="cs-limpar-recentes" title="Apagar as consultas guardadas neste navegador">limpar</button></div>
                    <div id="cs-recentes"></div>
                </aside>
                <div class="cs-principal">
                    <form id="cs-form" class="cs-busca no-print" autocomplete="off">
                        <label for="cs-cnpj" class="sr-only">CNPJ</label>
                        <input type="text" id="cs-cnpj" data-nao-salvar inputmode="numeric" maxlength="18" placeholder="CNPJ: 00.000.000/0000-00" class="cu-input">
                        <button type="submit" class="cu-btn cu-btn-verde"><i class="fa-solid fa-magnifying-glass"></i> Consultar</button>
                        <button type="button" id="cs-b-config" class="cu-btn" aria-expanded="false" title="API comercial do CNPJá (chave, opções e créditos)"><i class="fa-solid fa-key"></i> <span id="cs-fonte">API aberta</span></button>
                    </form>
                    <div id="cs-config" class="cs-config no-print" hidden>
                        <p class="cs-config-nota"><b>API aberta</b> (padrão): grátis, até 5 consultas por minuto, sem inscrições estaduais.
                            <b>API comercial</b>: com a sua chave do CNPJá; cada consulta consome créditos da sua conta.</p>
                        <div class="cs-chave">
                            <label for="cs-chave" class="sr-only">Chave da API</label>
                            <input type="password" id="cs-chave" data-nao-salvar autocomplete="off" spellcheck="false" placeholder="chave da API comercial" class="cu-input">
                            <button type="button" id="cs-salvar-chave" class="cu-btn">Guardar neste navegador</button>
                            <button type="button" id="cs-apagar-chave" class="cu-btn" title="Apagar a chave deste navegador">Apagar</button>
                        </div>
                        <label class="cs-opcao"><input type="checkbox" id="cs-comercial" data-nao-salvar> Usar a API comercial nas consultas (consome créditos)</label>
                        <div class="cs-opcoes" id="cs-opcoes-comercial">
                            <label class="cs-opcao"><input type="checkbox" id="cs-simples" data-nao-salvar> Simples Nacional e MEI</label>
                            <label class="cs-opcao"><input type="checkbox" id="cs-inscricoes" data-nao-salvar> Inscrições estaduais (UF do endereço)</label>
                            <label class="cs-opcao"><input type="checkbox" id="cs-suframa" data-nao-salvar> SUFRAMA</label>
                            <label class="cs-opcao">Aceitar dado do cache do CNPJá de até <input type="number" id="cs-cache" data-nao-salvar min="0" max="365" step="1" class="cu-input cs-dias"> dias</label>
                        </div>
                        <div class="cs-creditos"><button type="button" id="cs-ver-creditos" class="cu-btn"><i class="fa-solid fa-coins"></i> Ver créditos</button><span id="cs-creditos"></span></div>
                        <p class="cs-config-nota">A chave fica só neste navegador: não vai no projeto, no código nem no relatório.</p>
                    </div>
                    <p id="cs-nota" class="cs-nota"></p>
                    <div id="cs-resultado"></div>
                </div>
            </div>
        </div>
</section>
`);
