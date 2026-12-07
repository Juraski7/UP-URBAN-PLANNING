"""Recompila css/tailwind.min.css (Tailwind CSS v3) usando uma pasta temporária fora do projeto.

Uso: python ferramentas/gerar_tailwind.py
"""
import os, subprocess, sys, tempfile

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SAIDA = os.path.join(RAIZ, 'css', 'tailwind.min.css')
RAIZ_POSIX = RAIZ.replace('\\', '/')

CONFIG = f"""module.exports = {{
  content: [
    '{RAIZ_POSIX}/index.html',
    '{RAIZ_POSIX}/cliente/**/*.js',
    '{RAIZ_POSIX}/nucleo/**/*.js',
    '{RAIZ_POSIX}/abas/*/*.js',
    '{RAIZ_POSIX}/leis/**/*.js',
  ],
  theme: {{
    extend: {{
      fontFamily: {{ sans: ['Inter', 'sans-serif'] }},
    }},
  }},
}};
"""

with tempfile.TemporaryDirectory(prefix='up_tailwind_') as tmp:
    in_css = os.path.join(tmp, 'in.css')
    cfg = os.path.join(tmp, 'tailwind.config.js')
    with open(in_css, 'w', encoding='utf-8') as f:
        f.write('@tailwind base;\n@tailwind components;\n@tailwind utilities;\n')
    with open(cfg, 'w', encoding='utf-8') as f:
        f.write(CONFIG)
    npx = 'npx.cmd' if os.name == 'nt' else 'npx'
    r = subprocess.run([npx, '-y', 'tailwindcss@3.4.17', '-c', cfg, '-i', in_css, '-o', SAIDA, '--minify'], cwd=tmp)
    sys.exit(r.returncode)
