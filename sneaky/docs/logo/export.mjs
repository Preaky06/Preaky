// Exporte le kit logo : PNG transparents + planche de présentation.
//   python3 docs/logo/build.py && node docs/logo/export.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = dirname(fileURLToPath(import.meta.url));
const svgDir = join(here, 'svg');
const pngDir = join(here, 'png');
mkdirSync(pngDir, { recursive: true });

// [fichier SVG, largeurs PNG voulues, suffixe forcé]
const EXPORTS = [
  ['sneaky-logo-fond-sombre', [2400]],
  ['sneaky-logo-fond-clair', [2400]],
  ['sneaky-logo-signature-fond-sombre', [2400]],
  ['sneaky-logo-signature-fond-clair', [2400]],
  ['sneaky-logo-mono-blanc', [2400]],
  ['sneaky-logo-mono-noir', [2400]],
  ['sneaky-horizontal-fond-sombre', [2400]],
  ['sneaky-horizontal-fond-clair', [2400]],
  ['sneaky-symbole', [1200]],
  ['sneaky-symbole-mono-blanc', [1200]],
  ['sneaky-symbole-mono-noir', [1200]],
  ['sneaky-icone-app', [1024, 512, 192, 64, 32]],
  ['sneaky-icone-app-carree', [1024, 180]],
  ['sneaky-favicon', [512, 48, 32, 16]],
  ['sneaky-logo-fond-noir', [2048]],
];

function intrinsic(file) {
  const head = readFileSync(file, 'utf8').slice(0, 400);
  const w = +/width="([\d.]+)"/.exec(head)[1];
  const h = +/height="([\d.]+)"/.exec(head)[1];
  return { w, h };
}

const browser = await chromium.launch();
const errors = [];
for (const [name, widths] of EXPORTS) {
  const file = join(svgDir, name + '.svg');
  const { w, h } = intrinsic(file);
  for (const target of widths) {
    const page = await browser.newPage({ viewport: { width: Math.ceil(w), height: Math.ceil(h) }, deviceScaleFactor: target / w });
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto('file://' + file);
    const out = join(pngDir, widths.length > 1 ? `${name}-${target}.png` : `${name}.png`);
    await page.screenshot({ path: out, omitBackground: true, clip: { x: 0, y: 0, width: w, height: h } });
    await page.close();
  }
}

// ---------- planche ----------
const S = (n) => `svg/${n}.svg`;
const swatches = [
  ['Nuit', '#07090D', '#ECF1F8'], ['Craie', '#ECF1F8', '#07090D'], ['Rouge alerte', '#FF3B5C', '#07090D'],
  ['Ambre', '#FFB547', '#07090D'], ['Vert réponse', '#3DFFA8', '#07090D'], ['Papier', '#EFE6D2', '#07090D'],
  ['Fourrure', '#5A4A43', '#ECF1F8'], ['Museau', '#FF7A93', '#07090D'],
];
const board = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Logo Sneaky</title><style>
@font-face{font-family:"Bebas Neue";src:url(../teaser/fonts/bebas-neue-latin-400-normal.woff2)}
@font-face{font-family:"Space Grotesk";src:url(../teaser/fonts/space-grotesk-latin-500-normal.woff2);font-weight:500}
@font-face{font-family:"Space Grotesk";src:url(../teaser/fonts/space-grotesk-latin-700-normal.woff2);font-weight:700}
@font-face{font-family:"JetBrains Mono";src:url(../teaser/fonts/jetbrains-mono-latin-700-normal.woff2);font-weight:700}
*{box-sizing:border-box}body{margin:0;background:#0C1018;color:#ECF1F8;font:500 16px/1.5 "Space Grotesk",sans-serif;width:1400px;padding:56px}
.k{font:700 13px "JetBrains Mono",monospace;letter-spacing:.3em;color:#FFB547;text-transform:uppercase}
h1{font:400 92px/0.9 "Bebas Neue";margin:10px 0 6px;letter-spacing:.02em}h1 span{color:#FF3B5C}
.lead{color:#AEB8C9;max-width:860px;font-size:18px;margin:0 0 36px}
.grid{display:grid;gap:16px}.g2{grid-template-columns:1fr 1fr}.g3{grid-template-columns:1fr 1fr 1fr}
.tile{border-radius:20px;display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative;padding:48px;min-height:300px}
.tile img{max-width:100%;display:block}.tile .lab{position:absolute;left:20px;bottom:14px;font:700 11px "JetBrains Mono";letter-spacing:.2em;text-transform:uppercase;opacity:.55}
.night{background:#07090D}.paper{background:#EFE6D2;color:#07090D}.white{background:#fff;color:#07090D}.red{background:#FF3B5C;color:#07090D}
.hero{min-height:560px}.hero img{width:780px}
h2{font:400 40px "Bebas Neue";letter-spacing:.03em;margin:44px 0 14px}
.sizes{display:flex;align-items:flex-end;gap:36px}.sizes figure{margin:0;text-align:center;font:700 11px "JetBrains Mono";color:#8A95A9}
.sizes figure img{display:block;margin:0 auto 10px}
.sw{border-radius:16px;padding:18px;height:130px;display:flex;flex-direction:column;justify-content:flex-end;font:700 13px "JetBrains Mono";letter-spacing:.06em}
.sw b{font:700 16px "Space Grotesk";letter-spacing:0;display:block}
.rules{display:grid;grid-template-columns:1fr 1fr 1fr;gap:16px}.rules>div{background:#121823;border:1px solid #222C3E;border-radius:16px;padding:22px;color:#AEB8C9}
.rules b{color:#ECF1F8;display:block;margin-bottom:6px;font-size:17px}
.type{display:grid;grid-template-columns:1.2fr 1fr 1fr;gap:16px}.type>div{background:#121823;border:1px solid #222C3E;border-radius:16px;padding:22px}
.type .s{font-size:64px;line-height:1;margin:8px 0}.type p{margin:0;color:#8A95A9;font-size:14px}
</style></head><body>
<div class="k">Identité visuelle · logo</div>
<h1>SNEA<span>KY</span></h1>
<p class="lead">La taupe espionne se cache derrière le mot et regarde par-dessus, les pattes agrippées au E et au A : un joueur se cache parmi vous. Le verre droit de ses lunettes reflète du vert, la couleur de la bonne réponse dans le jeu. Tout est vectorisé : aucun fichier ne dépend d’une police installée.</p>
<div class="grid"><div class="tile night hero"><img src="${S('sneaky-logo-fond-sombre')}"><span class="lab">Logo principal · fond sombre</span></div></div>
<h2>Déclinaisons</h2>
<div class="grid g2">
<div class="tile paper"><img src="${S('sneaky-logo-fond-clair')}" style="width:520px"><span class="lab">Fond clair</span></div>
<div class="tile night"><img src="${S('sneaky-logo-signature-fond-sombre')}" style="width:500px"><span class="lab">Avec signature</span></div>
<div class="tile night"><img src="${S('sneaky-horizontal-fond-sombre')}" style="width:560px"><span class="lab">Horizontal · bandeaux, en-têtes</span></div>
<div class="tile paper"><img src="${S('sneaky-horizontal-fond-clair')}" style="width:560px"><span class="lab">Horizontal · fond clair</span></div>
<div class="tile red"><img src="${S('sneaky-logo-mono-blanc')}" style="width:500px"><span class="lab">Une couleur · blanc</span></div>
<div class="tile white"><img src="${S('sneaky-logo-mono-noir')}" style="width:500px"><span class="lab">Une couleur · noir (tampon, gravure, fax)</span></div>
</div>
<h2>Symbole et icône</h2>
<div class="grid g3">
<div class="tile night"><img src="${S('sneaky-symbole')}" style="width:300px"><span class="lab">Symbole</span></div>
<div class="tile white"><img src="${S('sneaky-symbole-mono-noir')}" style="width:300px"><span class="lab">Symbole · une couleur</span></div>
<div class="tile night"><img src="${S('sneaky-icone-app')}" style="width:260px"><span class="lab">Icône d’application</span></div>
</div>
<div class="tile night" style="margin-top:16px;min-height:0;padding:36px 48px 48px;align-items:flex-start">
<div class="sizes">${[180, 96, 64].map((px) => `<figure><img src="${S('sneaky-icone-app')}" width="${px}" height="${px}">icône ${px} px</figure>`).join('')}
${[48, 32, 16].map((px) => `<figure><img src="${S('sneaky-favicon')}" width="${px}" height="${px}">favicon ${px} px</figure>`).join('')}
<figure><img src="${S('sneaky-logo-fond-sombre')}" width="140">logo 140 px</figure></div>
<span class="lab">Tailles réelles · lisibilité</span></div>
<h2>Couleurs</h2>
<div class="grid" style="grid-template-columns:repeat(8,1fr)">${swatches.map(([n, c, t]) => `<div class="sw" style="background:${c};color:${t}${c === '#07090D' ? ';border:1px solid #2F3B52' : ''}"><b>${n}</b>${c}</div>`).join('')}</div>
<h2>Typographies</h2>
<div class="type">
<div><span class="k">Logotype · titres</span><div class="s" style="font-family:'Bebas Neue'">BEBAS NEUE</div><p>Capitales condensées, crénage d’origine.</p></div>
<div><span class="k">Signature · étiquettes</span><div class="s" style="font:700 40px 'JetBrains Mono';margin:20px 0">QUIZ</div><p>JetBrains Mono gras, très interlettré.</p></div>
<div><span class="k">Texte</span><div class="s" style="font:700 46px 'Space Grotesk';margin:16px 0">Aa Bb</div><p>Space Grotesk, interface du jeu.</p></div>
</div>
<h2>Règles</h2>
<div class="rules">
<div><b>Zone de protection</b>Laisser autour du logo un vide au moins égal à la moitié de la hauteur des lettres.</div>
<div><b>Taille minimale</b>Logo principal : 140 px (3 cm) de large. En dessous, utiliser l’icône ou le symbole.</div>
<div><b>À ne pas faire</b>Ne pas déformer, recolorer la taupe, détacher le « KY » rouge, ni poser le logo couleur sur un fond chargé : passer alors en une couleur.</div>
</div>
</body></html>`;
const boardPath = join(here, 'planche.html');
writeFileSync(boardPath, board);
const page = await browser.newPage({ viewport: { width: 1400, height: 1000 }, deviceScaleFactor: 2 });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('requestfailed', (r) => errors.push('échec ' + r.url()));
await page.goto('file://' + boardPath);
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(300);
await page.screenshot({ path: join(here, 'sneaky-planche-logo.png'), fullPage: true });
await browser.close();
console.log(errors.length ? errors : 'OK : PNG dans docs/logo/png, planche dans docs/logo/sneaky-planche-logo.png');
