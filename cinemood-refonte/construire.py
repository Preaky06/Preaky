#!/usr/bin/env python3
"""Refonte de cinem00d.com à partir de la page en ligne.

Garde l'accueil animé, le néon, les couleurs, les questions et le moteur du site.
Change la typographie, l'ordre des sections de l'accueil et l'écran de résultat.

    python3 construire.py [page.html] [sortie.html]

Sans argument, télécharge https://cinem00d.com/ et écrit build/index.html.
Chaque remplacement est vérifié : si le site a changé, le script s'arrête et dit où.
"""
import base64, gzip, json, os, re, sys, urllib.request, uuid

ICI = os.path.dirname(os.path.abspath(__file__))
lire = lambda n, m='r': open(os.path.join(ICI, n), m, **({} if 'b' in m else {'encoding': 'utf8'})).read()


def une(txt, avant, apres, n=1):
    vu = txt.count(avant)
    if vu != n:
        sys.exit(f'{vu} fois au lieu de {n} : {avant[:110]!r}')
    return txt.replace(avant, apres)


def bloc(page, nom):
    m = re.search(r'(<script type="__bundler/' + nom + r'"[^>]*>)(.*?)(</script>)', page, re.S)
    return m.start(2), m.end(2), json.loads(m.group(2))


def ecrire(page, nom, val):
    a, b, _ = bloc(page, nom)
    return page[:a] + json.dumps(val, ensure_ascii=False).replace('</', '<\\u002F') + page[b:]


def script(manif, debut):
    """Trouve un script du paquet par son contenu, renvoie (identifiant, texte)."""
    for k, v in manif.items():
        if 'javascript' in v['mime']:
            d = base64.b64decode(v['data'])
            d = (gzip.decompress(d) if v.get('compressed') else d).decode('utf8')
            if debut in d[:3000]:
                return k, d
    sys.exit('script introuvable : ' + debut)


def ranger(manif, k, txt):
    manif[k] = dict(manif[k], compressed=True, data=base64.b64encode(gzip.compress(txt.encode('utf8'), 9, mtime=0)).decode())


def typographie(t, manif):
    faces = re.findall(r'(?:/\* [\w-]+ \*/\s*)?@font-face \{.*?\}\s*', t, re.S)
    for f in faces:
        ident = re.search(r'url\("?([0-9a-f-]{36})', f)
        t = t.replace(f, '', 1)
        if ident:
            manif.pop(ident.group(1), None)
    plages = {'latin': 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
              'latin-ext': 'U+0100-0130,U+0132-0151,U+0154-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF'}
    css = ''
    # Righteous est plus large que l'ancienne police : size-adjust garde toutes les tailles du site
    for nom, extra in (('Righteous', 'font-weight:400 700;size-adjust:84%'), ('Figtree', 'font-weight:400 700')):
        for sous, plage in plages.items():
            k = str(uuid.uuid5(uuid.NAMESPACE_URL, f'cinemood/{nom}/{sous}'))
            manif[k] = {'mime': 'font/woff2', 'compressed': False,
                        'data': base64.b64encode(lire(f'fonts/{nom.lower()}-{sous}.woff2', 'rb')).decode()}
            css += f"@font-face{{font-family:'{nom}';font-style:normal;{extra};font-display:swap;src:url(\"{k}\") format('woff2');unicode-range:{plage}}}\n"
    t = une(t, '<style>\nhtml,body{margin:0', '<style>\n' + css + '</style>\n<style>\nhtml,body{margin:0')
    t = t.replace('Anton,Impact,sans-serif', 'Righteous,Impact,sans-serif').replace("'Anton, Impact, sans-serif'", "'Righteous, Impact, sans-serif'")
    t = une(t, 'font-family:Archivo,Helvetica,sans-serif', 'font-family:Figtree,Helvetica,sans-serif')
    # première ligne du titre : même largeur qu'avant dans le cadre
    t = une(t, 'font-size:10cqi;letter-spacing:.03em', 'font-size:8.7cqi;letter-spacing:.02em')
    # interligne des grands titres, resserré pour la nouvelle police
    t, n = re.subn(r'(font-family:Righteous,Impact,sans-serif;font-size:clamp\([^;]*;line-height:)1\.0[468](?=;)', r'\g<1>.96', t)
    if n < 4:
        sys.exit('titres introuvables')
    if re.search(r'Anton|Archivo', t):
        sys.exit('ancienne police encore citée')
    return t


FLECHE = re.compile(r'\s*<button class="cm-arrow" sc-camel-on-click="\{\{ ([\w.]+) \}\}" aria-label="([^"]+)"[^>]*>(.)</button>')


def rangee(html):
    """Sort les flèches posées sur les affiches ; renvoie (rangée, flèches)."""
    fl = ''.join(f'<button sc-camel-on-click="{{{{ {a} }}}}" aria-label="{b}" style-hover="background:#ff2d4f;border-color:#ff2d4f">{c}</button>'
                 for a, b, c in FLECHE.findall(html))
    return FLECHE.sub('', html), f'<div class="cm-fl">{fl}</div>'


def accueil(t):
    a = t.index('  <div style="position:relative;max-width:1320px;margin:0 auto;padding:clamp(18px,2.6vw,30px)')
    b = t.index('  <div id="concept"')
    onglets = t[a:b]
    t = t[:a] + t[b:]
    lignes = onglets.strip().split('\n')
    trait, coeur = lignes[1], '\n'.join(lignes[2:-1])          # sans l'enveloppe
    coeur, fl = rangee(coeur)
    coeur = une(coeur, '<div style="display:flex;gap:clamp(18px,2.6vw,34px);overflow-x:auto;border-bottom:1px solid rgba(246,238,240,.09);padding-bottom:2px;margin-bottom:20px">',
                '<div style="display:flex;align-items:center;gap:20px;border-bottom:1px solid rgba(246,238,240,.12);margin-bottom:20px"><div class="cm-row" style="display:flex;gap:clamp(18px,2.6vw,34px);overflow-x:auto;min-width:0">')
    coeur = une(coeur, '</sc-for>\n    </div>\n    <div class="cm-car"', '</sc-for>\n    </div>' + fl + '</div>\n    <div class="cm-car"')
    # le principe passe juste sous l'accueil
    t = une(t, '<div id="concept" style="max-width:1320px', '<div id="concept" style="position:relative;max-width:1320px')
    i = t.index('<div id="concept"'); i = t.index('\n', i) + 1
    t = t[:i] + trait + '\n' + t[i:]
    titre = '<div style="display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:18px;margin-bottom:28px">'
    i = t.index('<div id="concept"'); j = t.index('<sc-if value="{{ catalogDown }}"')
    z = une(t[i:j], titre, '<div style="margin-bottom:36px">', 2)
    z = re.sub(r'<p style="margin:0;font-size:1[34](?:\.5)?px;line-height:1\.6;color:rgba\(246,238,240,\.45\);max-width:340px;text-wrap:pretty">(.*?)</p>',
               lambda m: '<p style="margin:16px 0 0;font-size:16.5px;line-height:1.55;color:rgba(246,238,240,.66);max-width:62ch;text-wrap:pretty">' + m.group(1).replace(' <br>', ' ') + '</p>', z)
    z = une(z, '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(250px,100%),1fr));gap:1px;background:rgba(246,238,240,.09);border:1px solid rgba(246,238,240,.09)">', '<div class="cm-pr">')
    z = une(z, '<div style="background:#0d0a0b;padding:28px 24px 32px;transition:background .2s ease" style-hover="background:#1e1218">', '<div>')
    z = une(z, 'font-size:34px;color:rgba(255,45,79,.9);line-height:1;margin-bottom:16px', 'font-size:52px;color:#ff2d4f;line-height:1;margin-bottom:14px')
    z = une(z, '<div style="font-size:17px;font-weight:600;letter-spacing:-.01em;margin-bottom:10px">', '<div style="font-family:Righteous,Impact,sans-serif;font-size:25px;line-height:1.16;text-transform:uppercase;margin-bottom:10px">')
    z = une(z, 'font-size:13.5px;line-height:1.6;color:rgba(246,238,240,.5);text-wrap:pretty', 'font-size:16px;line-height:1.55;color:rgba(246,238,240,.66);text-wrap:pretty')
    # les onglets de genre ouvrent le catalogue
    fin = '    <div style="display:flex;flex-direction:column;gap:34px">'
    z = une(z, fin, coeur + '\n' + fin.replace('gap:34px', 'gap:40px;margin-top:44px'))
    t = t[:i] + z + t[j:]
    # flèches des rangées à droite de leur titre
    i = t.index('<sc-for list="{{ shelves }}"'); j = t.index('<div class="cm-row" data-row="{{ s.rowId }}"')
    z, fl = rangee(t[i:j])
    z = une(z, 'align-items:baseline;gap:12px;flex-wrap:wrap;margin-bottom:14px">', 'align-items:center;gap:14px;margin-bottom:14px"><div style="min-width:0;display:flex;align-items:baseline;gap:4px 12px;flex-wrap:wrap">')
    z = une(z, '{{ s.crit }}</div>\n          </div>', '{{ s.crit }}</div>\n          </div>' + fl + '</div>')
    return t[:i] + z + t[j:]


def resultat(t):
    a = t.index('<sc-if value="{{ isResults }}"')
    b = t.index('</div>\n\n<sc-if value="{{ isFocus }}"')
    t = t[:a] + lire('resultat.html') + '\n' + t[b:]
    t = une(t, '    /* fiche film */\n    if (s.film) {', lire('resultat.js') + '    /* fiche film */\n    if (s.film) {')
    t = une(t, "results: out.results, chips: out.chips, total: out.total,", "results: out.results, choisi: null, chips: out.chips, total: out.total,", 2)
    # quand on a élargi, ne pas annoncer « 0 films passent tes filtres »
    t = une(t, "vals.resultSub = s.results.length\n", "vals.resultSub = s.results.length && s.total < s.results.length ? 'Voici les films qui s’en approchent le plus.'\n      : s.results.length\n")
    return t


ANGLAIS = ["Voici les films qui s'en approchent le plus.=>Here are the films that come closest.", "Et aussi=>Also for you", "Changer cette réponse=>Change this answer", "Correspond à ta réponse=>Matches your answer",
           "S'en approche=>Comes close", "Exactement ton niveau=>Exactly your level", "Proche de ton niveau=>Close to your level",
           "Un cran au-dessus=>A notch above", "Un cran en dessous=>A notch below", "En plein dans le thème=>Right on theme", "Fait pour ça=>Made for it",
           "Ça passe bien=>Works well", "Moins adapté=>Less suited", "Durée inconnue=>Unknown length", "Date inconnue=>Unknown date",
           "1re personne=>1st person", "2e personne=>2nd person"]


def modules(manif):
    k, js = script(manif, 'window.MoodflixTMDB')
    js = une(js, 'nouveauTirage: nouveauTirage, noterProposes: noterProposes};', 'nouveauTirage: nouveauTirage, noterProposes: noterProposes, heatOf: heatOf, INT_WANT: INT_WANT};')
    ranger(manif, k, js)
    k, js = script(manif, 'window.MoodflixI18n')
    js = une(js, "  var RAW = [\n", "  var RAW = [\n/* écran de résultat */\n" + ',\n'.join(json.dumps(x, ensure_ascii=False) for x in ANGLAIS) + ',\n')
    js = une(js, "    [/^Ticket N", "    [/^Sorti en (\\d{4})$/, 'Released in $1'], [/^([\\d\\s.,\\u202f]+) votes$/, '$1 votes'],\n    [/^Ticket N")
    ranger(manif, k, js)


def construire(page):
    _, _, manif = bloc(page, 'manifest')
    _, _, t = bloc(page, 'template')
    t = resultat(accueil(typographie(t, manif)))
    t = une(t, '</style>\n<script src=', lire('style.css') + '</style>\n<script src=')
    modules(manif)
    return ecrire(ecrire(page, 'template', t), 'manifest', manif)


if __name__ == '__main__':
    if len(sys.argv) > 1:
        page = open(sys.argv[1], encoding='utf8').read()
    else:
        req = urllib.request.Request('https://cinem00d.com/', headers={'User-Agent': 'Mozilla/5.0'})
        page = urllib.request.urlopen(req).read().decode('utf8')
    sortie = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ICI, 'build', 'index.html')
    os.makedirs(os.path.dirname(sortie) or '.', exist_ok=True)
    open(sortie, 'w', encoding='utf8').write(construire(page))
    print(sortie, os.path.getsize(sortie))
