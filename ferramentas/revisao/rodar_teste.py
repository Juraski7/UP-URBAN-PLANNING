"""UP! Urban Planning — roda o teste geral (teste_geral.js) no Edge sem janela.

Uso:  python ferramentas/revisao/rodar_teste.py <pasta temporária FORA do projeto>

Um servidor próprio (porta livre, encerrado no fim) entrega o site e, no endereço /__teste_geral.html, o index.html
com o teste embutido: a página de teste fica só na memória (nada é gravado no projeto, onde o Live Server recarregaria
a página aberta) e tem a mesma origem do site (o teste mexe dentro da moldura da planta, PlantaLab).
A pasta temporária guarda só o perfil do Edge. Sai com código 1 se algo falhar.
"""
import functools, http.server, os, re, subprocess, sys, threading

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
EDGES = [r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe', r'C:\Program Files\Microsoft\Edge\Application\msedge.exe']
PAGINA = '/__teste_geral.html'


def pagina_de_teste():
    html = open(os.path.join(RAIZ, 'index.html'), encoding='utf-8').read()
    teste = open(os.path.join(RAIZ, 'ferramentas', 'revisao', 'teste_geral.js'), encoding='utf-8').read()
    return html.replace('</body>', f'<script>\n{teste}\n</script>\n</body>').encode('utf-8')


class Servidor(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.split('?')[0] != PAGINA: return super().do_GET()
        corpo = pagina_de_teste()
        self.send_response(200)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(corpo)))
        self.end_headers()
        self.wfile.write(corpo)

    def log_message(self, *a): pass


def main():
    if len(sys.argv) < 2: sys.exit(__doc__)
    tmp = os.path.abspath(sys.argv[1])
    if tmp.lower().startswith(RAIZ.lower()): sys.exit('A pasta temporária precisa ficar fora do projeto.')
    os.makedirs(tmp, exist_ok=True)
    edge = next((e for e in EDGES if os.path.exists(e)), None)
    if not edge: sys.exit('Microsoft Edge não encontrado.')

    servidor = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Servidor, directory=RAIZ))
    threading.Thread(target=servidor.serve_forever, daemon=True).start()
    try:
        url = f'http://127.0.0.1:{servidor.server_address[1]}{PAGINA}'
        dom = subprocess.run([edge, '--headless=new', '--disable-gpu', f'--user-data-dir={os.path.join(tmp, "edge-perfil")}',
                              '--window-size=1400,1000', '--virtual-time-budget=60000', '--dump-dom', url],
                             capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=360).stdout
    finally:
        servidor.shutdown()

    m = re.search(r'<title>(.*?)</title>', dom, re.S)
    titulo = m.group(1) if m else ''
    if not titulo.startswith('FIM'): sys.exit('O teste não terminou (o sistema não carregou?). Título: ' + titulo[:300])
    passos, _, erros = titulo[4:].partition(' || ERROS: ')
    for p in passos.split(' | '): print(p)
    print('ERROS:', erros)
    sys.exit(1 if 'FALHOU' in passos or erros.strip() != 'nenhum' else 0)


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main()
