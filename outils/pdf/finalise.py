"""Ajoute les signets et les métadonnées au PDF rendu par Chromium.

Usage : python3 finalise.py <rendu.pdf> <signets.json> <sortie.pdf>
"""
import json
import sys

from pypdf import PdfReader, PdfWriter

src, bookmarks_json, out = sys.argv[1:4]
reader = PdfReader(src)
bookmarks = json.load(open(bookmarks_json, encoding='utf-8'))
if len(reader.pages) != len(bookmarks):
    sys.exit(f'{len(reader.pages)} pages rendues pour {len(bookmarks)} sections : une section déborde sur deux pages')

writer = PdfWriter(clone_from=reader)
parents, last_top = {}, None
for b in bookmarks:
    if b['parent'] and b['parent'] not in parents:
        parents[b['parent']] = writer.add_outline_item(b['parent'], b['page'])
    parent = parents.get(b['parent'])
    item = writer.add_outline_item(b['title'], b['page'], parent=last_top if b['child'] else parent)
    if not b['child']:
        last_top = item
writer.add_metadata({
    '/Title': 'Portfolio Maël Gillet · Preaky',
    '/Author': 'Maël Gillet',
    '/Subject': 'Produits numériques, logos, affiches et illustration 3D',
})
writer.page_mode = '/UseOutlines'
with open(out, 'wb') as f:
    writer.write(f)
print('final :', out, len(reader.pages), 'pages')
