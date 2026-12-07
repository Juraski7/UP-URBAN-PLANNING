"""UP! Urban Planning — RELATÓRIO DE CORREÇÕES E AJUSTES pela linha de comando (o mesmo da página /admin).

Uso:  python ferramentas/revisao/relatorio_correcoes.py <pasta temporária FORA do projeto> [--salvar arquivo.md]

Abre a página /admin no Edge sem janela (servidor próprio, só leitura, encerrado no fim), espera a análise do código e das
leis terminar e imprime o relatório em Markdown (ou salva no arquivo dado). No Windows, rode pelo PowerShell (pelo Git Bash o
Edge não devolve a página). O rascunho da revisão campo a campo fica no navegador de quem revisou: para que ele entre no
relatório, use o botão "Salvar .md" da própria página /admin.
"""
import functools, html, http.server, os, re, subprocess, sys, threading

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
EDGES = [r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe', r'C:\Program Files\Microsoft\Edge\Application\msedge.exe']


class Servidor(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


def main():
    args = [a for a in sys.argv[1:] if a != '--salvar']
    salvar = sys.argv[sys.argv.index('--salvar') + 1] if '--salvar' in sys.argv else None
    if salvar: args.remove(salvar)
    if not args: sys.exit(__doc__)
    tmp = os.path.abspath(args[0])
    if tmp.lower().startswith(RAIZ.lower()): sys.exit('A pasta temporária precisa ficar fora do projeto.')
    os.makedirs(tmp, exist_ok=True)
    edge = next((e for e in EDGES if os.path.exists(e)), None)
    if not edge: sys.exit('Microsoft Edge não encontrado.')
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Servidor, directory=RAIZ))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    try:
        url = f'http://127.0.0.1:{srv.server_address[1]}/admin/index.html'
        dom = subprocess.run([edge, '--headless=new', '--disable-gpu', f'--user-data-dir={os.path.join(tmp, "edge-perfil-admin")}',
                              '--window-size=1400,1000', '--virtual-time-budget=30000', '--dump-dom', url],
                             capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=300).stdout
    finally:
        srv.shutdown()
    m = re.search(r'<pre id="rel-md" hidden="">(.*?)</pre>', dom, re.S)
    if not m or not m.group(1).strip():
        err = re.search(r'data-pronto="erro".*?<pre>(.*?)</pre>', dom, re.S)
        det = '\n' + html.unescape(err.group(1)) if err else ''
        sys.exit('A página /admin não terminou (ou deu erro).' + det)
    texto = html.unescape(m.group(1))
    if salvar:
        with open(salvar, 'w', encoding='utf-8', newline='\n') as f: f.write(texto)
        print('Salvo em', salvar)
    else:
        sys.stdout.buffer.write(texto.encode('utf-8'))


if __name__ == '__main__':
    main()
