#!/usr/bin/env python3
"""Vérifie la syntaxe JavaScript de petiteville/index.html avec `node --check`."""
import os, re, subprocess, sys, tempfile

here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, '..', 'index.html'), encoding='utf-8').read()
scripts = re.findall(r'<script>(.*?)</script>', src, re.S)
if not scripts:
    sys.exit('Aucun <script> trouvé')
with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8') as f:
    f.write(scripts[0])
r = subprocess.run(['node', '--check', f.name])
print('OK' if r.returncode == 0 else 'ERREUR DE SYNTAXE')
sys.exit(r.returncode)
