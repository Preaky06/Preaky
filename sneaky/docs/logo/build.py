#!/usr/bin/env python3
"""Kit logo Sneaky : génère tous les SVG (textes vectorisés, aucune police requise).

    python3 docs/logo/build.py          (dépendances : pip install fonttools brotli uharfbuzz)

Concept : la taupe espionne se cache derrière le mot et regarde par-dessus,
les pattes agrippées au sommet du E et du A. Le verre droit de ses lunettes
reflète du vert : la couleur de la bonne réponse dans le jeu.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from glyphs import shape  # noqa: E402

FONTS = os.path.join(HERE, '..', 'teaser', 'fonts')
BEBAS = os.path.join(FONTS, 'bebas-neue-latin-400-normal.woff2')
MONO = os.path.join(FONTS, 'jetbrains-mono-latin-700-normal.woff2')
OUT = os.path.join(HERE, 'svg')

# ---------- palette ----------
NIGHT = '#07090D'
TEXT = '#ECF1F8'
RED = '#FF3B5C'
RED_ON_LIGHT = '#E3264A'
AMBER = '#FFB547'
AMBER_ON_LIGHT = '#A85F00'
GREEN = '#3DFFA8'
PAPER = '#EFE6D2'

FUR = '#5A4A43'
FUR_LIGHT = '#6E5D55'
HAT = '#252E41'
BRIM = '#36425B'
LENS = '#0B0D12'
SNOUT = '#FF7A93'
SNOUT_HI = '#FFB3C1'
NOSTRIL = '#7A2A3A'
MOUTH = '#2E2522'
PAW = '#F2B6A0'
PAW_LINE = '#D08A74'
SOIL = '#5A4030'
SOIL_DARK = '#3A291D'
HOLE = '#030405'

# ---------- géométrie de la taupe (repère 200 × 200, centre x = 100) ----------
HEAD = 'M50 160 C48 104 68 70 100 70 C132 70 152 104 150 160 Z'
MUZZLE = 'M74 160 C74 128 86 112 100 112 C114 112 126 128 126 160 Z'
CROWN = 'M68 77 L70.5 54 Q72 45 84 47 Q100 53.5 116 47 Q128 45 129.5 54 L132 77 Z'
BAND = 'M69.2 64 L130.8 64 L131.75 73 L68.25 73 Z'
LENS_L = 'M62 88 H97 V95 Q97 110 81 110 Q63 110 62 95 Z'
LENS_R = 'M103 88 H138 V95 Q137 110 119 110 Q103 110 103 95 Z'
GLINT_L = 'M70 105 L79.5 91'
GLINT_R = 'M110 105 L119.5 91'
SMIRK = 'M92.5 138.5 Q101 143.5 108.5 136'
MOUND = 'M8 182 Q40 138 100 136 Q160 138 192 182 Z'
HAT_TILT = 'rotate(-6 100 77)'
WALL = 146  # ligne (repère taupe) posée sur le sommet des lettres


def hat(mono=False):
    if mono:
        return (f'<g transform="{HAT_TILT}"><path d="{CROWN}" fill="#fff"/><path d="{BAND}" fill="#000"/>'
                f'<ellipse cx="100" cy="78" rx="54" ry="9" fill="#fff" stroke="#000" stroke-width="4"/></g>')
    return (f'<g transform="{HAT_TILT}"><path d="{CROWN}" fill="{HAT}"/><path d="{BAND}" fill="{AMBER}"/>'
            f'<ellipse cx="100" cy="78" rx="54" ry="9" fill="{BRIM}"/></g>')


def face(mono=False):
    """Tête, lunettes, museau. En mono : une seule encre, détails évidés (masque)."""
    if mono:
        return (f'<path d="{HEAD}" fill="#fff"/>'
                f'<path d="{LENS_L}" fill="#000"/><path d="{LENS_R}" fill="#000"/>'
                f'<path d="{GLINT_L}" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/>'
                f'<path d="{GLINT_R}" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/>'
                f'<ellipse cx="100" cy="124" rx="15" ry="11" fill="#000"/>'
                f'<path d="{SMIRK}" stroke="#000" stroke-width="3" fill="none" stroke-linecap="round"/>'
                + hat(True))
    return (f'<path d="{HEAD}" fill="{FUR}"/><path d="{MUZZLE}" fill="{FUR_LIGHT}"/>'
            f'<path d="{LENS_L}" fill="{LENS}"/><path d="{LENS_R}" fill="{LENS}"/>'
            f'<rect x="95" y="89.5" width="10" height="4" rx="2" fill="{LENS}"/>'
            f'<path d="{GLINT_L}" stroke="#FFFFFF" stroke-opacity="0.7" stroke-width="3.2" stroke-linecap="round"/>'
            f'<path d="{GLINT_R}" stroke="{GREEN}" stroke-width="3.2" stroke-linecap="round"/>'
            f'<ellipse cx="100" cy="124" rx="15" ry="11" fill="{SNOUT}"/>'
            f'<ellipse cx="95.5" cy="120" rx="5" ry="3" fill="{SNOUT_HI}" opacity="0.85"/>'
            f'<ellipse cx="95" cy="126" rx="2.4" ry="2" fill="{NOSTRIL}"/><ellipse cx="105" cy="126" rx="2.4" ry="2" fill="{NOSTRIL}"/>'
            f'<path d="{SMIRK}" stroke="{MOUTH}" stroke-width="2.6" fill="none" stroke-linecap="round"/>'
            + hat())


def grip_paw(cx, cy, mono=False):
    """Patte posée sur un rebord : paume au-dessus, trois doigts qui débordent devant."""
    fill, line = ('#fff', '#000') if mono else (PAW, PAW_LINE)
    out = ''
    if mono:  # liseré qui sépare la patte de ce qu'elle recouvre
        out += f'<ellipse cx="{cx}" cy="{cy}" rx="18" ry="10" fill="#000"/>'
        out += ''.join(f'<ellipse cx="{cx + dx}" cy="{cy + 7}" rx="6.4" ry="7.6" fill="#000"/>' for dx in (-8.5, 0, 8.5))
    out += f'<ellipse cx="{cx}" cy="{cy}" rx="15.5" ry="8" fill="{fill}"/>'
    out += ''.join(f'<ellipse cx="{cx + dx}" cy="{cy + 7}" rx="4.4" ry="5.6" fill="{fill}"/>' for dx in (-8.5, 0, 8.5))
    out += (f'<path d="M{cx - 4.2} {cy + 3} V{cy + 10} M{cx + 4.2} {cy + 3} V{cy + 10}" stroke="{line}" '
            f'stroke-width="1.6" stroke-linecap="round"/>')
    return out


def rest_paws(mono=False):
    """Pattes de la mascotte (version terrier)."""
    fill, line = ('#fff', '#000') if mono else (PAW, '#FFF1E8')
    o = ''
    for cx, sgn in ((68, -1), (132, 1)):
        if mono:
            o += f'<ellipse cx="{cx}" cy="150" rx="18.5" ry="11.5" fill="#000"/>'
        o += f'<ellipse cx="{cx}" cy="150" rx="16" ry="9" fill="{fill}"/>'
        o += (f'<path d="M{cx + sgn * 11} 152 L{cx + sgn * 15} 158 M{cx + sgn * 4} 155 L{cx + sgn * 6} 161 '
              f'M{cx - sgn * 3} 156 L{cx - sgn * 3} 162" stroke="{line}" stroke-width="2.4" stroke-linecap="round"/>')
    return o


def svg(viewbox, body, defs=''):
    x, y, w, h = viewbox
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x:.1f} {y:.1f} {w:.1f} {h:.1f}" '
            f'width="{w:.0f}" height="{h:.0f}">' + (f'<defs>{defs}</defs>' if defs else '') + body + '</svg>\n')


def write(name, content):
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, name), 'w', encoding='utf-8') as f:
        f.write(content)
    print('  ' + name)


# ---------- logotype ----------
SIZE = 400
GLYPHS, WORD_W, _ = shape(BEBAS, 'SNEAKY', SIZE)
CAP = -280.0  # sommet des capitales (ligne de base = 0)


def letters(c1, c2):
    return ''.join(f'<path d="{g["d"]}" fill="{c2 if i >= 4 else c1}"/>' for i, g in enumerate(GLYPHS))


def tagline(color, y, width):
    """« QUIZ D’INFILTRATION » vectorisé, interlettré, justifié sur la largeur du mot."""
    px = 46
    g, w, _ = shape(MONO, 'QUIZ D’INFILTRATION', px)
    # l'apostrophe reste collée à ses voisines : ses deux intervalles comptent pour 0,25
    weights = [0.25 if '’' in (g[i]['ch'], g[i + 1]['ch']) else 1.0 for i in range(len(g) - 1)]
    unit = (width - w) / sum(weights)
    out, shift = '', 0.0
    for i, e in enumerate(g):
        out += f'<path transform="translate({shift:.2f} {y})" d="{e["d"]}" fill="{color}"/>'
        if i < len(weights):
            shift += weights[i] * unit
    return out


# ---------- 1. logo principal : la taupe regarde par-dessus le mot ----------
S = 2.5
PEEK_CX = 470.5  # pattes au milieu du E (336–456) et sur le plateau du A (515–575)
PAW_DX = 30      # écart des pattes (repère taupe) : 470,5 ± 75 → 395,5 et 545,5
PX0, PY0 = PEEK_CX - 100 * S, CAP - WALL * S
PEEK_TOP = CAP - (WALL - 40) * S


def peek_body(uid, c1, c2, mono=False, gap=0.0):
    clip = f'<clipPath id="{uid}-wall"><rect x="-200" y="-1200" width="1600" height="{1200 + CAP - gap:.1f}"/></clipPath>'
    head = f'<g clip-path="url(#{uid}-wall)"><g transform="translate({PX0:.2f} {PY0:.2f}) scale({S})">{face(mono)}</g></g>'
    paws = (f'<g transform="translate({PX0:.2f} {PY0:.2f}) scale({S})">'
            + grip_paw(100 - PAW_DX, WALL - 2.5, mono) + grip_paw(100 + PAW_DX, WALL - 2.5, mono) + '</g>')
    return clip, head + letters(c1, c2) + paws


def peek(uid, c1, c2, tag=None):
    defs, body = peek_body(uid, c1, c2)
    h_extra = 0
    if tag:
        body += tagline(tag, 92, WORD_W)
        h_extra = 100
    return svg((-12, PEEK_TOP - 12, WORD_W + 24, -PEEK_TOP + 24 + h_extra), body, defs)


def peek_mono(uid, ink, tag=False):
    defs, body = peek_body(uid, '#fff', '#fff', mono=True, gap=7)
    h_extra = 100 if tag else 0
    if tag:
        body += tagline('#fff', 92, WORD_W)
    vb = (-12, PEEK_TOP - 12, WORD_W + 24, -PEEK_TOP + 24 + h_extra)
    mask = (f'<mask id="{uid}-m" maskUnits="userSpaceOnUse" x="{vb[0]}" y="{vb[1]}" width="{vb[2]}" height="{vb[3]}">'
            f'<rect x="{vb[0]}" y="{vb[1]}" width="{vb[2]}" height="{vb[3]}" fill="#000"/>{body}</mask>')
    return svg(vb, f'<rect x="{vb[0]}" y="{vb[1]}" width="{vb[2]}" height="{vb[3]}" fill="{ink}" mask="url(#{uid}-m)"/>',
               defs + mask)


# ---------- 2. symbole : la taupe sort de son terrier ----------
def burrow(mono=False):
    if mono:
        return (f'<path d="{MOUND}" fill="#fff"/><ellipse cx="100" cy="152" rx="56" ry="14" fill="#000"/>')
    return (f'<path d="{MOUND}" fill="{SOIL}"/>'
            f'<path d="M8 182 Q40 160 100 158 Q160 160 192 182 Z" fill="{SOIL_DARK}" opacity="0.55"/>'
            f'<path d="M30 160 Q62 140 100 139 Q140 140 170 160" stroke="#7A5840" stroke-width="3" fill="none" '
            f'stroke-linecap="round" opacity="0.6"/>'
            f'<ellipse cx="100" cy="152" rx="54" ry="13" fill="{HOLE}"/>')


def symbol_group(uid, mono=False):
    clip = f'<clipPath id="{uid}-hole"><rect x="0" y="0" width="200" height="152"/></clipPath>'
    body = burrow(mono) + f'<g clip-path="url(#{uid}-hole)">{face(mono)}</g>' + rest_paws(mono)
    return clip, body


SYM_VB = (6, 38, 188, 146)


def symbol(uid):
    defs, body = symbol_group(uid)
    return svg(SYM_VB, body, defs)


def symbol_mono(uid, ink):
    defs, body = symbol_group(uid, mono=True)
    x, y, w, h = SYM_VB
    mask = (f'<mask id="{uid}-m" maskUnits="userSpaceOnUse" x="{x}" y="{y}" width="{w}" height="{h}">'
            f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="#000"/>{body}</mask>')
    return svg(SYM_VB, f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{ink}" mask="url(#{uid}-m)"/>', defs + mask)


# ---------- 3. version horizontale : symbole + logotype ----------
def horizontal(uid, c1, c2):
    defs, sym = symbol_group(uid)
    k = 2.55  # le terrier repose sur la ligne de base, le chapeau dépasse les capitales
    sx = -SYM_VB[0] * k
    sy = -182 * k
    gapx = SYM_VB[2] * k + 40
    top = sy + SYM_VB[1] * k
    body = f'<g transform="translate({sx:.1f} {sy:.1f}) scale({k})">{sym}</g><g transform="translate({gapx:.1f} 0)">{letters(c1, c2)}</g>'
    return svg((-12, top - 12, gapx + WORD_W + 24, -top + 24), body, defs)


# ---------- 4. icône d'application ----------
def app_icon(uid, rounded=True):
    defs, sym = symbol_group(uid)
    defs += (f'<radialGradient id="{uid}-bg" cx="50%" cy="34%" r="78%"><stop offset="0" stop-color="#1A2B47"/>'
             f'<stop offset="0.62" stop-color="#0C1220"/><stop offset="1" stop-color="{NIGHT}"/></radialGradient>')
    rx = 230 if rounded else 0
    k = 5.3  # chapeau vers y = 240, terrier rogné par les bords : la taupe « sort » de l'icône
    tx, ty = 512 - 100 * k, 240 - 44 * k
    rings = ''.join(f'<circle cx="512" cy="{ty + 112 * k:.0f}" r="{r}" fill="none" stroke="{GREEN}" stroke-opacity="{o}" stroke-width="6"/>'
                    for r, o in ((300, 0.16), (420, 0.10)))
    body = (f'<rect width="1024" height="1024" rx="{rx}" fill="url(#{uid}-bg)"/>{rings}'
            f'<g transform="translate({tx:.1f} {ty:.1f}) scale({k})">{sym}</g>')
    if rounded:
        defs += f'<clipPath id="{uid}-sq"><rect width="1024" height="1024" rx="{rx}"/></clipPath>'
        body = f'<g clip-path="url(#{uid}-sq)">{body}</g>'
    return svg((0, 0, 1024, 1024), body, defs)


# ---------- logo principal sur fond noir, format carré ----------
def peek_square(uid, bg='#000000', fill=0.78):
    defs, body = peek_body(uid, TEXT, RED)
    top, bottom = PEEK_TOP, 4.0
    side = WORD_W / fill
    cx, cy = WORD_W / 2, (top + bottom) / 2
    x0, y0 = cx - side / 2, cy - side / 2
    return svg((x0, y0, side, side), f'<rect x="{x0:.1f}" y="{y0:.1f}" width="{side:.1f}" height="{side:.1f}" fill="{bg}"/>' + body, defs)


# ---------- 5. favicon : tête seule, recadrée pour 16–48 px ----------
def favicon(uid):
    k = 8.2
    tx, ty = 512 - 100 * k, 70 - 42 * k
    defs = (f'<radialGradient id="{uid}-bg" cx="50%" cy="30%" r="80%"><stop offset="0" stop-color="#1A2B47"/>'
            f'<stop offset="1" stop-color="{NIGHT}"/></radialGradient>'
            f'<clipPath id="{uid}-sq"><rect width="1024" height="1024" rx="200"/></clipPath>')
    body = (f'<g clip-path="url(#{uid}-sq)"><rect width="1024" height="1024" fill="url(#{uid}-bg)"/>'
            f'<g transform="translate({tx:.1f} {ty:.1f}) scale({k})">{face()}</g></g>')
    return svg((0, 0, 1024, 1024), body, defs)


if __name__ == '__main__':
    print('Kit logo Sneaky →', OUT)
    write('sneaky-logo-fond-sombre.svg', peek('lds', TEXT, RED))
    write('sneaky-logo-fond-clair.svg', peek('ldc', NIGHT, RED_ON_LIGHT))
    write('sneaky-logo-signature-fond-sombre.svg', peek('lss', TEXT, RED, tag=AMBER))
    write('sneaky-logo-signature-fond-clair.svg', peek('lsc', NIGHT, RED_ON_LIGHT, tag=AMBER_ON_LIGHT))
    write('sneaky-logo-mono-blanc.svg', peek_mono('lmb', '#FFFFFF'))
    write('sneaky-logo-mono-noir.svg', peek_mono('lmn', NIGHT))
    write('sneaky-horizontal-fond-sombre.svg', horizontal('hds', TEXT, RED))
    write('sneaky-horizontal-fond-clair.svg', horizontal('hdc', NIGHT, RED_ON_LIGHT))
    write('sneaky-symbole.svg', symbol('sym'))
    write('sneaky-symbole-mono-blanc.svg', symbol_mono('smb', '#FFFFFF'))
    write('sneaky-symbole-mono-noir.svg', symbol_mono('smn', NIGHT))
    write('sneaky-icone-app.svg', app_icon('ico'))
    write('sneaky-icone-app-carree.svg', app_icon('icq', rounded=False))
    write('sneaky-favicon.svg', favicon('fav'))
    write('sneaky-logo-fond-noir.svg', peek_square('lfn'))
