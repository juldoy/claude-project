#!/usr/bin/env python3
"""Test de fumée sans écran pour Petiteville.

Installation (une fois) :
  pip install playwright && python3 -m playwright install chromium   (ou utiliser /usr/bin/google-chrome)
  mkdir -p /tmp/three149 && cd /tmp/three149 && npm pack three@0.149.0 && tar xzf three-0.149.0.tgz
  -> /tmp/three149/package/build/three.min.js (chemin modifiable avec THREE_JS=...)

Utilisation :
  python3 tests/smoke.py            # démarre le jeu, attend, capture /tmp/pv_smoke.png, liste les erreurs JS
  python3 tests/smoke.py --js "..." # exécute du JS dans la page après le démarrage (accès à window.__g)

La copie de test (/tmp/pv_test.html) :
  - remplace le CDN de Three.js par un fichier local ;
  - ajoute `if(window.__cc)window.__cc(camera);` après le premier `camera.lookAt(look);`
    (permet de forcer la caméra pour les captures) ;
  - expose `window.__g` (joueur, PNJ, spots, etc.) juste avant `loop();`. Ajouter des champs au besoin.
"""
import argparse, os, re, sys

here = os.path.dirname(os.path.abspath(__file__))
THREE = os.environ.get('THREE_JS', '/tmp/three149/package/build/three.min.js')
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')

def make_test_copy(out='/tmp/pv_test.html'):
    s = open(os.path.join(here, '..', 'index.html'), encoding='utf-8').read()
    s = re.sub(r'https://cdn\.jsdelivr\.net/npm/three@[^"]*three\.min\.js', 'file://' + THREE, s)
    s = s.replace('camera.lookAt(look);', 'camera.lookAt(look);if(window.__cc)window.__cc(camera);', 1)
    s = s.replace('\n  loop();', "\n  window.__g={get player(){return player},npcs,spots,KIDS,PARK,"
                  "get inside(){return inside},get t(){return t},hold,get eat(){return eat}};loop();", 1)
    open(out, 'w', encoding='utf-8').write(s)
    return out

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--js', default='')
    ap.add_argument('--wait', type=int, default=3000)
    a = ap.parse_args()
    path = make_test_copy()
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        kw = {'args': ['--use-gl=swiftshader', '--allow-file-access-from-files']}
        if os.path.exists(CHROME):
            kw['executable_path'] = CHROME
        b = p.chromium.launch(**kw)
        pg = b.new_page(viewport={'width': 640, 'height': 420})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('file://' + path)
        pg.wait_for_timeout(5000)
        pg.evaluate("()=>{const b=document.getElementById('go');b&&b.click()}")
        pg.wait_for_timeout(500)
        if a.js:
            print(pg.evaluate('()=>{' + a.js + '}'))
        pg.wait_for_timeout(a.wait)
        pg.screenshot(path='/tmp/pv_smoke.png')
        print('Capture : /tmp/pv_smoke.png')
        print('Erreurs JS :', errs or 'aucune')
        b.close()
    sys.exit(1 if errs else 0)

if __name__ == '__main__':
    main()
