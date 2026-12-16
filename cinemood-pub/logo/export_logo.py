#!/usr/bin/env python3
"""Exporte le logo CinéMood tel qu'il est sur le site : « CINÉ » + « MOOD » en Anton (src/fonts/anton.woff2),
lettres converties en tracés (le fichier s'affiche sans la police), approche et crénage de la police.
Quatre versions, chacune en SVG et en PNG transparent (4000 et 1000 px de large), et une planche d'aperçu ;
plus deux carrés sur fond noir (photo de profil) : le mot sur deux lignes, et sur une ligne.

usage : python3 logo/export_logo.py out/logo
"""
import io
import os
import sys

import cairosvg
import uharfbuzz as hb
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.abspath(sys.argv[1])
os.makedirs(OUT, exist_ok=True)

RED, CREAM, INK = '#ff2d4f', '#f6eef0', '#0d0809'  # couleurs du site
VERSIONS = {  # nom : (couleur de CINÉ, couleur de MOOD, fond de l'aperçu)
    'fond-sombre': (CREAM, RED, INK),
    'fond-clair': (INK, RED, '#f6eef0'),
    'blanc': ('#ffffff', '#ffffff', RED),
    'noir': (INK, INK, '#ffffff'),
}

# police : woff2 → ttf en mémoire, pour fontTools et HarfBuzz
font = TTFont(os.path.join(ROOT, 'src/fonts/anton.woff2'))
font.flavor = None
buf = io.BytesIO()
font.save(buf)
glyphs = font.getGlyphSet()
upm = font['head'].unitsPerEm

text = 'CINÉMOOD'
hbf = hb.Font(hb.Face(buf.getvalue()))
b = hb.Buffer()
b.add_str(text)
b.guess_segment_properties()
hb.shape(hbf, b, {'kern': True, 'liga': True})

# chaque glyphe : son tracé (y vers le bas), et à quelle moitié du mot il appartient
names = font.getGlyphOrder()
parts = {'cine': [], 'mood': []}
bounds = BoundsPen(glyphs)
x = 0
for info, pos in zip(b.glyph_infos, b.glyph_positions):
    name = names[info.codepoint]
    tx, ty = x + pos.x_offset, pos.y_offset
    pen = SVGPathPen(glyphs)
    glyphs[name].draw(TransformPen(pen, (1, 0, 0, -1, tx, -ty)))
    parts['cine' if info.cluster < 4 else 'mood'].append(pen.getCommands())
    glyphs[name].draw(TransformPen(bounds, (1, 0, 0, -1, tx, -ty)))
    x += pos.x_advance
x0, y0, x1, y1 = bounds.bounds
pad = (y1 - y0) * 0.06
vb = (x0 - pad, y0 - pad, x1 - x0 + 2 * pad, y1 - y0 + 2 * pad)
print(f'mot de {x1 - x0:.0f} × {y1 - y0:.0f} unités (sur {upm}), rapport {(x1 - x0) / (y1 - y0):.2f}')


def svg(c1, c2):
    d1, d2 = ' '.join(parts['cine']), ' '.join(parts['mood'])
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb[0]:.1f} {vb[1]:.1f} {vb[2]:.1f} {vb[3]:.1f}" '
            f'width="{vb[2] / 10:.1f}" height="{vb[3] / 10:.1f}">\n<title>CinéMood</title>\n'
            f'<path fill="{c1}" d="{d1}"/>\n<path fill="{c2}" d="{d2}"/>\n</svg>\n')


tiles = []
for name, (c1, c2, bg) in VERSIONS.items():
    s = svg(c1, c2)
    base = os.path.join(OUT, f'cinemood-logo-{name}')
    open(base + '.svg', 'w').write(s)
    for w in (4000, 1000):
        cairosvg.svg2png(bytestring=s.encode(), write_to=f'{base}-{w}px.png', output_width=w)
    tiles.append((name, bg, Image.open(f'{base}-1000px.png').convert('RGBA')))

# planche d'aperçu : chaque version sur le fond pour lequel elle est faite
tw, th = 1200, 500
sheet = Image.new('RGB', (tw * 2, th * 2), 'white')
for k, (name, bg, im) in enumerate(tiles):
    tile = Image.new('RGBA', (tw, th), bg)
    tile.alpha_composite(im, ((tw - im.width) // 2, (th - im.height) // 2 - 20))
    ImageDraw.Draw(tile).text((24, th - 40), f'cinemood-logo-{name}', fill=(128, 128, 128, 255))
    sheet.paste(tile.convert('RGB'), ((k % 2) * tw, (k // 2) * th))
sheet.save(os.path.join(OUT, 'apercu.png'))


# ---------- carré sur fond noir (photo de profil) : le logo tient dans le cercle central, que les réseaux gardent
def word(t):
    """tracé d'un mot, à partir de x = 0, et sa boîte (x0, y0, x1, y1), y vers le bas"""
    bb = hb.Buffer()
    bb.add_str(t)
    bb.guess_segment_properties()
    hb.shape(hbf, bb, {'kern': True, 'liga': True})
    pen, bp, xx = SVGPathPen(glyphs), BoundsPen(glyphs), 0
    for info, pos in zip(bb.glyph_infos, bb.glyph_positions):
        g = glyphs[names[info.codepoint]]
        tr = (1, 0, 0, -1, xx + pos.x_offset, -pos.y_offset)
        g.draw(TransformPen(pen, tr))
        g.draw(TransformPen(bp, tr))
        xx += pos.x_advance
    return pen.getCommands(), bp.bounds


SQ, BLACK = 2048, '#000000'
cap = -word('I')[1][1]  # hauteur des capitales (sans accent)


def square(lines, name):
    """lines : [(mot, couleur)] empilés, centrés ; le bloc tient dans un cercle de 84 % du carré"""
    ws = [word(t) for t, _ in lines]
    gap = cap * 0.16
    heights = [b[3] - b[1] for _, b in ws]
    bw = max(b[2] - b[0] for _, b in ws)
    bh = sum(heights) + gap * (len(ws) - 1)
    k = 0.84 * SQ / (bw ** 2 + bh ** 2) ** 0.5
    body, y = [], (SQ - bh * k) / 2
    for (d, b), (_, col), h in zip(ws, lines, heights):
        tx = (SQ - (b[2] - b[0]) * k) / 2 - b[0] * k
        ty = y - b[1] * k
        body.append(f'<path fill="{col}" transform="translate({tx:.2f} {ty:.2f}) scale({k:.6f})" d="{d}"/>')
        y += (h + gap) * k
    svgs = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {SQ} {SQ}" width="{SQ}" height="{SQ}">\n<title>CinéMood</title>\n'
            f'<rect width="{SQ}" height="{SQ}" fill="{BLACK}"/>\n' + '\n'.join(body) + '\n</svg>\n')
    base = os.path.join(OUT, f'cinemood-logo-{name}')
    open(base + '.svg', 'w').write(svgs)
    for w in (2048, 1080):
        cairosvg.svg2png(bytestring=svgs.encode(), write_to=f'{base}-{w}px.png', output_width=w, output_height=w)


square([('CINÉ', CREAM), ('MOOD', RED)], 'carre-noir')
# une ligne : les deux couleurs dans le même mot → on réutilise les tracés du logo complet
k1 = 0.84 * SQ / ((vb[2] - 2 * pad) ** 2 + (vb[3] - 2 * pad) ** 2) ** 0.5
tx1, ty1 = (SQ - (x1 - x0) * k1) / 2 - x0 * k1, (SQ - (y1 - y0) * k1) / 2 - y0 * k1
one = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {SQ} {SQ}" width="{SQ}" height="{SQ}">\n<title>CinéMood</title>\n'
       f'<rect width="{SQ}" height="{SQ}" fill="{BLACK}"/>\n<g transform="translate({tx1:.2f} {ty1:.2f}) scale({k1:.6f})">\n'
       f'<path fill="{CREAM}" d="{" ".join(parts["cine"])}"/>\n<path fill="{RED}" d="{" ".join(parts["mood"])}"/>\n</g>\n</svg>\n')
base = os.path.join(OUT, 'cinemood-logo-carre-noir-une-ligne')
open(base + '.svg', 'w').write(one)
for w in (2048, 1080):
    cairosvg.svg2png(bytestring=one.encode(), write_to=f'{base}-{w}px.png', output_width=w, output_height=w)
print('écrit :', ', '.join(sorted(os.listdir(OUT))))
