/* Aperçu : la page de validation ne peut appeler ni TMDB ni son serveur d'images.
   Le vrai moteur du site tourne donc sur un échantillon de films enregistrés. */
window.CinemoodApercu = (function () {
  'use strict';
  var json = function (u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); }); };
  var films = json('films.json'), idx = null, urls = {}, demandes = {}, rendu = 0;
  var pret = json('index-images.json').then(function (d) { idx = d; redessiner(); });
  function redessiner() {
    clearTimeout(rendu);
    rendu = setTimeout(function () { if (window.__cinemood) window.__cinemood.forceUpdate(); }, 60);
  }
  function lot(nom) {
    if (demandes[nom]) return;
    demandes[nom] = json('img/' + nom + '.json').then(function (d) {
      Object.keys(d).forEach(function (p) {
        var s = atob(d[p]), b = new Uint8Array(s.length);
        for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
        urls[p] = URL.createObjectURL(new Blob([b], {type: 'image/jpeg'}));
      });
      redessiner();
    }).catch(function () { delete demandes[nom]; });
  }
  function image(p) {
    if (!p) return null;
    if (urls[p]) return urls[p];
    if (idx && idx[p]) lot(idx[p]);
    return null;
  }
  var liste = function (v) { return String(v || '').split(/[|,]/).filter(Boolean); };
  var norm = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' '); };
  var mots = null;
  function decouvrir(F, q) {
    if (!mots) { mots = {}; F.forEach(function (m) { m.kw.forEach(function (k) { mots[k.toLowerCase()] = mots[k.toLowerCase()] || Object.keys(mots).length + 1; }); }); }
    var g = liste(q.with_genres).map(Number), et = String(q.with_genres || '').indexOf(',') > -1, sans = liste(q.without_genres).map(Number);
    var kw = liste(q.with_keywords).map(Number), lg = liste(q.with_original_language);
    var n = function (k, d) { return q[k] === undefined || q[k] === null || q[k] === '' ? d : +q[k]; };
    var R = F.filter(function (m) {
      var a = m.genre_ids, dedans = function (x) { return a.indexOf(x) > -1; };
      if (q.with_release_type) return m.n;
      if (g.length && !(et ? g.every(dedans) : g.some(dedans))) return false;
      if (sans.some(dedans)) return false;
      if (kw.length && !m.kw.some(function (k) { return kw.indexOf(mots[k.toLowerCase()]) > -1; })) return false;
      if (lg.length && lg.indexOf(m.original_language) < 0) return false;
      if (q.certification_country && !m.c && !dedans(10751) && !dedans(16)) return false;
      var d = m.release_date || '';
      return m.vote_count >= n('vote_count.gte', 0) && m.vote_count <= n('vote_count.lte', 1e9) && m.vote_average >= n('vote_average.gte', 0)
        && (!q['primary_release_date.gte'] || d >= q['primary_release_date.gte']) && (!q['primary_release_date.lte'] || d <= q['primary_release_date.lte'])
        && (!m.runtime || (m.runtime >= n('with_runtime.gte', 0) && m.runtime <= n('with_runtime.lte', 999)));
    });
    var c = String(q.sort_by || 'popularity.desc').split('.')[0].replace('primary_', '');
    return R.sort(function (a, b) { return b[c] > a[c] ? 1 : b[c] < a[c] ? -1 : 0; });
  }
  function repondre(path, q) {
    return films.then(function (F) {
      var p = q.page || 1, r, id;
      var page = function (R) { return {page: p, total_results: R.length, results: R.slice((p - 1) * 20, p * 20)}; };
      if (path === '/discover/movie') return page(decouvrir(F, q));
      if (path === '/search/movie') {
        r = norm(q.query);
        return page(F.filter(function (m) { return (norm(m.title) + ' ' + norm(m.original_title)).indexOf(r) > -1; }));
      }
      if (path === '/search/keyword') { decouvrir(F, {}); r = String(q.query).toLowerCase(); return {results: mots[r] ? [{id: mots[r], name: r}] : []}; }
      id = +path.split('/')[2];
      r = F.filter(function (m) { return m.id === id; })[0];
      if (!r) throw new Error('hors échantillon');
      return Object.assign({}, r, {keywords: {keywords: r.kw.map(function (k) { return {name: k}; })}, credits: {crew: r.crew, cast: r.cast},
        videos: {results: r.bo ? [{site: 'YouTube', type: 'Trailer', iso_639_1: 'fr', key: r.bo, name: 'Bande-annonce'}] : []}});
    });
  }
  /* l'échantillon est fini : s'il ne reste rien, on reprend les films écartés,
     puis on ignore une réponse à la fois, et l'écran le dit */
  function assurer(T) {
    var solo = T.recommend, duo = T.recommendDuo, ORDRE = ['epoque', 'notoriete', 'duree', 'social', 'intensite'];
    var sans = function (path, k) { return path.map(function (a) { return ORDRE.slice(0, k).indexOf(a.q) > -1 ? {q: a.q, value: 'skip', label: a.label, skip: true} : a; }); };
    var essai = function (lancer, chemins, exclus, tour, k) {
      return lancer(chemins.map(function (p) { return sans(p, k); }), exclus, tour).then(function (out) {
        if (out.results.length) {
          if (k) { out.autoWidened = true; out.relaxMessage = 'Aperçu limité à un échantillon de films : j’ai dû ignorer '
            + (k === 1 ? 'une de tes réponses' : k + ' de tes réponses') + '. Le vrai site cherche dans tout le catalogue.'; }
          return out;
        }
        if (exclus.length) return essai(lancer, chemins, [], 0, k);
        return k < ORDRE.length ? essai(lancer, chemins, [], 0, k + 1) : out;
      });
    };
    T.recommend = function (p, n, ex, t) { return essai(function (c, e, r) { return solo(c[0], n, e, r); }, [p], ex || [], t || 0, 0); };
    T.recommendDuo = function (a, b, n, ex, t) { return essai(function (c, e, r) { return duo(c[0], c[1], n, e, r); }, [a, b], ex || [], t || 0, 0); };
  }
  return {repondre: repondre, image: image, assurer: assurer};
})();
