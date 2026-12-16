import sys, json
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
import uharfbuzz as hb

def shape(path, text, size, tracking=0.0):
    """Retourne la liste des glyphes (d SVG en coordonnées y vers le bas, boîte) pour `text` à `size` px."""
    import io
    font = TTFont(path)
    font.flavor = None  # WOFF2 -> TTF brut (HarfBuzz ne lit pas le WOFF2)
    b = io.BytesIO(); font.save(b); data = b.getvalue()
    font = TTFont(io.BytesIO(data))
    upem = font['head'].unitsPerEm
    gs = font.getGlyphSet()
    face = hb.Face(data); hbf = hb.Font(face)
    buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties()
    hb.shape(hbf, buf, {'kern': True, 'liga': False})
    k = size / upem
    x = 0.0; out = []
    order = font.getGlyphOrder()
    for info, pos, ch in zip(buf.glyph_infos, buf.glyph_positions, text):
        name = order[info.codepoint]
        pen = SVGPathPen(gs)
        gs[name].draw(TransformPen(pen, (k, 0, 0, -k, x + pos.x_offset * k, -pos.y_offset * k)))
        bp = BoundsPen(gs); gs[name].draw(TransformPen(bp, (k, 0, 0, -k, x, 0)))
        out.append({'ch': ch, 'd': pen.getCommands(), 'x': x, 'adv': pos.x_advance * k, 'bounds': bp.bounds})
        x += pos.x_advance * k + tracking * size
    width = x - tracking * size
    return out, width, {'capHeight': getattr(font['OS/2'], 'sCapHeight', 0) * k, 'ascender': font['hhea'].ascent * k}

if __name__ == '__main__':
    g, w, m = shape(sys.argv[1], sys.argv[2], float(sys.argv[3]))
    print('width', round(w, 1), m)
    for e in g: print(e['ch'], 'x=%.1f adv=%.1f' % (e['x'], e['adv']), 'bounds', [round(v, 1) for v in e['bounds']])
