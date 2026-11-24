/* UP! Urban Planning — LOGIN SIMPLES do site publicado (não vale em localhost / 127.0.0.1 nem em arquivo local).
   Só esconde a tela: os arquivos do site continuam acessíveis pelo endereço direto. Proteção de verdade: senha no host
   (ex.: Cloudflare Access). Guarda só o SHA-256 de "usuário:senha"; o acesso vale até fechar o navegador (sessionStorage). */
(function () {
    'use strict';
    const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || location.protocol === 'file:';
    const RESUMO = '931963fdb057ea14b82ee17d6c067492e8efa263327db2a836d270c49402e74d';
    let ok = false;
    try { ok = sessionStorage.getItem('up-login') === RESUMO; } catch (e) {}
    if (LOCAL || ok) return;
    document.documentElement.style.visibility = 'hidden';
    const sha = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('');
    addEventListener('DOMContentLoaded', () => {
        const caixa = document.createElement('div');
        caixa.style.cssText = 'position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:#1B2E24;visibility:visible;font-family:Inter,sans-serif';
        caixa.innerHTML = `<form style="background:#fff;border-radius:12px;padding:28px 26px;width:300px;display:grid;gap:10px;box-shadow:0 10px 30px rgba(0,0,0,.3)">
            <img src="img/UP_URBAN.png" alt="UP! Urban Planning" style="height:44px;justify-self:center;margin-bottom:6px">
            <input name="u" placeholder="Usuário" autocomplete="username" required style="height:36px;border:1px solid #CBD5E1;border-radius:6px;padding:0 10px">
            <input name="s" type="password" placeholder="Senha" autocomplete="current-password" required style="height:36px;border:1px solid #CBD5E1;border-radius:6px;padding:0 10px">
            <button style="height:38px;border:0;border-radius:6px;background:#2E7D32;color:#fff;font-weight:700;cursor:pointer">Entrar</button>
            <p id="login-erro" style="margin:0;color:#B91C1C;font-size:12px;min-height:16px;text-align:center"></p></form>`;
        document.body.appendChild(caixa);
        caixa.querySelector('form').onsubmit = async e => {
            e.preventDefault();
            const f = e.target, r = await sha(f.u.value.trim() + ':' + f.s.value);
            if (r !== RESUMO) { caixa.querySelector('#login-erro').textContent = 'Usuário ou senha incorretos.'; return; }
            try { sessionStorage.setItem('up-login', RESUMO); } catch (er) {}
            caixa.remove(); document.documentElement.style.visibility = '';
        };
        caixa.querySelector('input').focus();
    });
})();
