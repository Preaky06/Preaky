"""films.txt (choix, étiquettes, phrase courte) + tmdb.json (données TMDB) -> films.js, puis télécharge les images manquantes."""
import json, os, urllib.request
from concurrent.futures import ThreadPoolExecutor
d = os.path.dirname(os.path.abspath(__file__)) + '/'; T = json.load(open(d + 'tmdb.json', encoding='utf8')); o = []; J = []
os.makedirs(d + 'affiches', exist_ok=True)
for l in open(d + 'films.txt', encoding='utf8'):
    if not l.strip(): continue
    w, t, y, m, r, g, i, a, k, s = l.rstrip('\n').split('|'); n = len(o); x = T[w]
    o.append(dict(n=n, w=w, t=t, y=int(y), m=x['m'], r=r, g=g.split(), i=int(i), a=a, k=k, s=s, id=x['id'], ge=x['g'], v=x['v'], vo=x['n'], o=x['s'], l=x['l'] or ''))
    for pre, size, p in (('', 'w500', x['p']), ('s', 'w185', x['p']), ('b', 'w780', x['b'])): J.append((f'{d}affiches/{pre}{n:02d}.jpg', f'https://image.tmdb.org/t/p/{size}{p}'))
open(d + 'films.js', 'w', encoding='utf8').write('const FILMS=[\n' + ',\n'.join(json.dumps(x, ensure_ascii=False) for x in o) + '\n];\n')
def get(j):
    if not os.path.exists(j[0]): open(j[0], 'wb').write(urllib.request.urlopen(urllib.request.Request(j[1], headers={'User-Agent': 'Mozilla/5.0'}), timeout=20).read())
with ThreadPoolExecutor(6) as e: list(e.map(get, J))
print(len(o), 'films')
