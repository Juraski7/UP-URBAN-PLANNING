"""UP! Urban Planning — roda o teste geral (teste_geral.js) no Edge sem janela.

Uso:  python ferramentas/revisao/rodar_teste.py <pasta temporária FORA do projeto>

A página de teste é gravada na pasta temporária (nunca no projeto: o Live Server recarregaria a página aberta).
O site é servido por um servidor próprio (porta livre), que é encerrado no fim. Sai com código 1 se algo falhar.
"""
import os, re, socket, subprocess, sys, time

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
EDGES = [r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe', r'C:\Program Files\Microsoft\Edge\Application\msedge.exe']


def main():
    if len(sys.argv) < 2: sys.exit(__doc__)
    tmp = os.path.abspath(sys.argv[1])
    if tmp.lower().startswith(RAIZ.lower()): sys.exit('A pasta temporária precisa ficar fora do projeto.')
    os.makedirs(tmp, exist_ok=True)
    edge = next((e for e in EDGES if os.path.exists(e)), None)
    if not edge: sys.exit('Microsoft Edge não encontrado.')

    with socket.socket() as s:
        s.bind(('127.0.0.1', 0)); porta = s.getsockname()[1]
    html = open(os.path.join(RAIZ, 'index.html'), encoding='utf-8').read()
    teste = open(os.path.join(RAIZ, 'ferramentas', 'revisao', 'teste_geral.js'), encoding='utf-8').read()
    html = html.replace('<head>', f'<head><base href="http://127.0.0.1:{porta}/">', 1).replace('</body>', f'<script>\n{teste}\n</script>\n</body>')
    pagina = os.path.join(tmp, 'teste_geral.html')
    open(pagina, 'w', encoding='utf-8').write(html)

    servidor = subprocess.Popen([sys.executable, '-m', 'http.server', str(porta), '--bind', '127.0.0.1'], cwd=RAIZ,
                                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        time.sleep(1.5)
        dom = subprocess.run([edge, '--headless=new', '--disable-gpu', f'--user-data-dir={os.path.join(tmp, "edge-perfil")}',
                              '--allow-file-access-from-files', '--window-size=1400,1000', '--virtual-time-budget=30000',
                              '--dump-dom', 'file:///' + pagina.replace('\\', '/')],
                             capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=180).stdout
    finally:
        servidor.terminate()                                     # só o servidor que este script abriu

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
