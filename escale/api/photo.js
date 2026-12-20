/* Escale · point d'accès photos pour un déploiement Vercel (facultatif).
   GET /api/photo?q=Baixa%20Lisbonne&kind=stay → { src, big, credit, page }
   Source : Pexels, avec la clé PEXELS_API_KEY gardée côté serveur (jamais envoyée au navigateur).
   Il ne répond que pour les ambiances (ville, quartier de logement, repas, expériences) :
   pour un monument précis, Wikipédia reste plus fiable, donc 404 et le site passe à Wikipédia/Commons.
   Pour l'activer, ajouter avant js/photos.js : <script>window.ESCALE_PHOTO_API = '/api/photo'</script> */
export default async function handler(req, res) {
  const key = process.env.PEXELS_API_KEY;
  const q = String(req.query.q || '').trim().slice(0, 120);
  const kind = String(req.query.kind || '');
  if (!key || !q || !['city', 'stay', 'food', 'xp'].includes(kind)) return res.status(404).json({});
  const query = kind === 'stay' ? q + ' rue' : q;
  const r = await fetch('https://api.pexels.com/v1/search?' + new URLSearchParams({ query, orientation: 'landscape', per_page: '1', locale: 'fr-FR' }), { headers: { Authorization: key } });
  if (!r.ok) return res.status(502).json({});
  const p = ((await r.json()).photos || [])[0];
  if (!p) return res.status(404).json({});
  res.setHeader('Cache-Control', 's-maxage=604800, stale-while-revalidate=86400');
  return res.status(200).json({ src: p.src.large, big: p.src.large2x, credit: p.photographer + ' · Pexels', page: p.url });
}
