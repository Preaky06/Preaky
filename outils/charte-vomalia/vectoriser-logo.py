"""Reconstruit le logo Vomalia en haute définition à partir de l'image de 250 px de l'application.

1. Contour extérieur : la transparence du logo est tracée en courbes (potrace) : bord net à toute taille.
2. Intérieur : les pixels de cœur sont regroupés par famille de couleur (k-moyennes). Chaque famille
   garde ses vraies couleurs (dégradés compris), prolongées au-delà de ses bords puis agrandies ; les
   frontières entre familles sont lissées à la résolution finale.
3. Le SVG final : une seule image de couleur, découpée par le seul contour. Un seul bord, donc pas de
   liseré sombre entre calques.

Usage : python vectoriser-logo.py <logo.png> <dossier de sortie> [familles=6] [côté de l'image intérieure=2000]
Dépendances : numpy, scipy, pillow, potracer.
"""
import base64
import io
import os
import sys

import numpy as np
import potrace
from PIL import Image
from scipy import ndimage

src, out = sys.argv[1], sys.argv[2]
K = int(sys.argv[3]) if len(sys.argv) > 3 else 6
N = int(sys.argv[4]) if len(sys.argv) > 4 else 2000
os.makedirs(out, exist_ok=True)
TRACE = 8   # agrandissement de la transparence avant tracé

im = np.asarray(Image.open(src).convert('RGBA')).astype(np.float64) / 255
H, W = im.shape[:2]
rgb, alpha = im[..., :3], im[..., 3]

# 1. contour extérieur
grand = Image.fromarray((alpha * 255).astype(np.uint8)).resize((W * TRACE, H * TRACE), Image.BICUBIC)
grand = np.asarray(grand).astype(np.float64) / 255
grand = ndimage.gaussian_filter(grand, TRACE * 0.5)          # gomme les marches de pixels avant le tracé
bm = potrace.Bitmap(grand <= 0.5)                               # potracer trace les pixels « faux »
chemin = bm.trace(turdsize=20, turnpolicy=potrace.POTRACE_TURNPOLICY_MINORITY, alphamax=1.2, opticurve=True, opttolerance=0.8)
f = 1 / TRACE
d = []
for courbe in chemin:
    p = courbe.start_point
    d.append(f'M{p.x * f:.3f},{p.y * f:.3f}')
    for seg in courbe.segments:
        if seg.is_corner:
            d.append(f'L{seg.c.x * f:.3f},{seg.c.y * f:.3f}L{seg.end_point.x * f:.3f},{seg.end_point.y * f:.3f}')
        else:
            d.append(f'C{seg.c1.x * f:.3f},{seg.c1.y * f:.3f} {seg.c2.x * f:.3f},{seg.c2.y * f:.3f} {seg.end_point.x * f:.3f},{seg.end_point.y * f:.3f}')
    d.append('Z')
contour = ''.join(d)

# 2. familles de couleur, sur les pixels de cœur seulement (ceux du bord sont assombris par l'anticrénelage)
coeur = ndimage.binary_erosion(alpha > 0.97, iterations=1)
px = rgb[coeur]
rng = np.random.default_rng(7)
centres = px[rng.choice(len(px), K, replace=False)]
for _ in range(40):
    dist = ((px[:, None, :] - centres[None]) ** 2).sum(-1)
    lab = dist.argmin(1)
    centres = np.array([px[lab == k].mean(0) if (lab == k).any() else centres[k] for k in range(K)])
classe = np.full((H, W), -1)
classe[coeur] = lab
# distance au bord : les deux premiers pixels sont assombris par l'anticrénelage de l'image d'origine
au_bord = ndimage.distance_transform_edt(alpha > 0.5)

s = N / W
couleur = np.zeros((N, N, 3))
score = np.full((N, N), -1.0)
for k in range(K):
    membres = classe == k
    if not membres.any():
        continue
    # couleurs de la famille, prises à 3 px du bord au moins (2 px pour les traits fins), prolongées
    # vers l'extérieur (plus proche voisin), agrandies
    sources = membres & (au_bord >= 2.5)
    if sources.sum() < max(6, membres.sum() * 0.15):
        sources = membres & (au_bord >= 1.5)
    if not sources.any():
        sources = membres
    _, (iy, ix) = ndimage.distance_transform_edt(~sources, return_indices=True)
    champ = Image.fromarray((rgb[iy, ix] * 255).round().astype(np.uint8)).resize((N, N), Image.LANCZOS)
    champ = np.asarray(champ).astype(np.float64) / 255
    # appartenance lissée : proximité de la famille, agrandie en douceur
    proche = ndimage.distance_transform_edt(~membres)
    sc = Image.fromarray(np.clip(255 - proche * 40, 0, 255).astype(np.uint8)).resize((N, N), Image.BICUBIC)
    sc = ndimage.gaussian_filter(np.asarray(sc).astype(np.float64), s * 0.35)
    gagne = sc > score
    couleur[gagne] = champ[gagne]
    score[gagne] = sc[gagne]
    print(f'famille {k} : {membres.sum():5d} px  #{"".join(f"{int(v * 255):02X}" for v in centres[k])}')

# légère douceur aux frontières entre familles (anticrénelage interne)
for c in range(3):
    couleur[..., c] = ndimage.gaussian_filter(couleur[..., c], 0.7)
buf = io.BytesIO()
Image.fromarray((np.clip(couleur, 0, 1) * 255).round().astype(np.uint8)).save(buf, 'PNG', optimize=True)
uri = 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode()

svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{N}" height="{N}">'
       f'<defs><clipPath id="contour"><path d="{contour}" fill-rule="evenodd"/></clipPath></defs>'
       f'<image href="{uri}" x="0" y="0" width="{W}" height="{H}" clip-path="url(#contour)" preserveAspectRatio="none"/></svg>\n')
open(os.path.join(out, 'logo.svg'), 'w').write(svg)
print('logo.svg :', len(chemin), 'contours,', round(len(svg) / 1e6, 1), 'Mo')
