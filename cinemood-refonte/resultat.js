
    /* ---------- écran de résultat : un film en grand avec ses raisons, les autres à côté ---------- */
    var iBest = -1;
    s.results.forEach(function (e, i) { if (e.movie.id === s.choisi) iBest = i; });
    if (iBest < 0) iBest = 0;
    vals.hasBest = !!s.results.length;
    vals.hasAutres = s.results.length > 1;
    /* tes réponses, en clair : un clic ramène à la question */
    vals.reponses = s.duo ? [] : s.path.map(function (a, i) {
      return {key: 'r' + i, txt: a.label, onClick: function () {
        self.setState({screen: 'quiz', step: i, path: s.path.slice(0, i), excluded: [], choisi: null, dir: -1}); self.top();
      }};
    });
    var prof = (s.duo || !s.path.length) ? null : T.profile(s.path);
    var raisons = function (e) {
      var out = [], m = e.movie, note = {};
      var ligne = function (k, toi, film, ok) {
        out.push({key: k, toi: toi, film: film, signe: ok ? '✓' : '≈', titre: ok ? 'Correspond à ta réponse' : 'S’en approche',
          style: {color: ok ? '#ff2d4f' : 'rgba(246,238,240,.62)'}});
      };
      if (e.duoA) {
        ligne('a', '1re personne', e.duoA + ' %', e.duoA >= 60);
        ligne('b', '2e personne', e.duoB + ' %', e.duoB >= 60);
        return out;
      }
      if (!prof) return out;
      e.criteria.forEach(function (c) { note[c.k] = c.v; });
      s.path.forEach(function (a, i) {
        if (!i || a.skip || a.value === 'libre') return;   /* sans contrainte : rien à comparer */
        if (a.q === 'intensite') {
          var h = T.heatOf(m.genre_ids || []), voulu = T.INT_WANT[prof.intensity], ecart = Math.abs(h - voulu);
          ligne(a.q, a.label, ecart < .55 ? 'Exactement ton niveau' : ecart < 1.2 ? 'Proche de ton niveau'
            : h > voulu ? 'Un cran au-dessus' : 'Un cran en dessous', ecart < 1.2);
        } else if (a.q === 'social') {
          ligne(a.q, a.label, note.social >= 85 ? 'Fait pour ça' : note.social >= 60 ? 'Ça passe bien' : 'Moins adapté', note.social >= 60);
        } else if (a.q === 'duree') {
          ligne(a.q, a.label, e.dureeTxt || 'Durée inconnue', !!e.runtime && e.runtime >= prof.runtime[0] && e.runtime <= prof.runtime[1]);
        } else if (a.q === 'epoque') {
          var an = parseInt((m.release_date || '').slice(0, 4), 10) || 0;
          ligne(a.q, a.label, an ? 'Sorti en ' + an : 'Date inconnue', an >= prof.years[0] && an <= prof.years[1]);
        } else if (a.q === 'notoriete') {
          ligne(a.q, a.label, m.vote_count.toLocaleString('fr-FR') + ' votes',
            m.vote_count >= prof.votes[0] && (!prof.votes[1] || m.vote_count <= prof.votes[1]));
        } else {
          var tenu = !!(e.registre && e.registre.sure && !e.registre.subMiss);
          ligne(a.q, a.label, tenu ? 'En plein dans le thème' : (e.genresTxt || '').split(', ').slice(0, 2).join(', '), tenu || note.genre >= 60 && !(e.registre && e.registre.subMiss));
        }
      });
      return out;
    };
    vals.best = {};
    vals.autres = [];
    if (vals.hasBest) {
      var eB = s.results[iBest], liste = raisons(eB), fond = eB.movie.backdrop_path || eB.movie.poster_path;
      vals.best = Object.assign({}, vals.results[iBest], {raisons: liste, hasWhy: !!eB.duoA || !liste.length,
        badge: String(vals.results[iBest].badge).replace(/^★ /, ''),
        posterStyle: Object.assign(self.art(eB.movie.poster_path, 'w500'), {border: '0', borderRadius: '8px'}),
        fondStyle: {backgroundImage: fond ? 'url(' + T.poster(fond, 'w1280') + ')' : 'none'}});
      vals.autres = s.results.map(function (e, i) {
        return Object.assign({}, vals.results[i], {i: i, badge: String(vals.results[i].badge).replace(/^★ /, ''),
          posterStyle: Object.assign(self.art(e.movie.poster_path, 'w500'), {border: '0', borderRadius: '8px'}),
          metaCourt: [(e.movie.release_date || '').slice(0, 4), e.dureeTxt, '★ ' + e.movie.vote_average.toFixed(1)].filter(Boolean).join(' · '),
          onChoisir: function () { self.setState({choisi: e.movie.id}); self.top(); }});
      }).filter(function (f) { return f.i !== iBest; });
    }

