/* =========================================================
   PILOTE TRAVAUX - questionnaire "Trouver le bon artisan"
   Une question par écran. Les questions viennent de /donnees/questions.json.
   Réponses enregistrées sur le téléphone (localStorage), photos dans
   IndexedDB : le client peut fermer la page et reprendre plus tard.
   Envoi vers Netlify Forms (formulaire "mise-en-relation").
   ========================================================= */
(function () {
  "use strict";

  var racine = document.getElementById("questionnaire");
  if (!racine) return;

  var CLE = "pilote_questionnaire_v1";
  var PICTOS = window.PILOTE_PICTOS || { metier: {}, photo: {}, schema: {}, option: {} };
  var NSP = "Je ne sais pas";

  var C = null;            // configuration (questions.json)
  var R = {};              // réponses
  var ecrans = [];         // écrans calculés selon les réponses
  var pos = 0;             // écran courant
  var sortie = null;       // message de sortie polie affiché
  var encouragement = "";  // petit mot affiché sur l'écran suivant
  var motSuivant = "";     // mot imposé pour le prochain écran (ex. « Je mesure et je reviens »)
  var PHOTOS = [];         // { cle, groupe, blob, url }
  var envoiEtat = null;    // null | "envoi" | "ok" | "erreur"
  var retourRecap = false; // modification depuis le récapitulatif

  /* ---------------- Outils ---------------- */
  var esc = function (t) {
    return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  var opt = function (o) { return typeof o === "string" ? { v: o, l: o } : { v: o.v, l: o.l || o.v, d: o.d, icone: o.icone, sortie: o.sortie }; };
  var tableau = function (v) { return Array.isArray(v) ? v : v == null || v === "" ? [] : [v]; };
  var rempli = function (v) { return Array.isArray(v) ? v.length > 0 : v != null && v !== ""; };
  var el = function (html) { var d = document.createElement("div"); d.innerHTML = html.trim(); return d.firstChild; };
  var nombreLisible = function (v) { return String(v).replace(".", ","); };

  var visible = function (q) {
    if (!q.si) return true;
    var v = R[q.si.q];
    if (q.si.egal) return q.si.egal.indexOf(v) !== -1;
    if (q.si.contient) return tableau(v).some(function (x) { return q.si.contient.indexOf(x) !== -1; });
    return true;
  };

  var metierParId = function (id) { return C.metiers.filter(function (m) { return m.id === id; })[0]; };
  var metiersChoisis = function () {
    return tableau(R.travaux).map(metierParId).filter(Boolean);
  };
  var photosDe = function (groupe) { return PHOTOS.filter(function (p) { return p.groupe === groupe; }); };

  /* ---------------- Ordres de grandeur (donnees/prix.json, via js/prix.js) ---------------- */
  var PP = window.PilotePrix || null;
  var PRIX = null;
  var num = function (v) { var n = parseFloat(String(v == null ? "" : v).replace(",", ".")); return n > 0 ? n : 0; };
  var arrondiQ = function (n) { return n >= 20 ? Math.round(n) : Math.round(n * 10) / 10; };
  // Quantité pour l'estimation : d'abord les mesures du questionnaire, sinon le choix fait sur la maison ou une page prix.
  var quantiteDe = function (m, item) {
    if (!item || item.unite === "forfait") return null;
    var M = R["mesures_" + m.id];
    var lignes = (M && M.lignes) || [];
    var communs = (M && M.communs) || {};
    var q = 0, texte = "";
    if (item.unite === "m²" && M && num(M.surfaceTotale)) return { q: arrondiQ(num(M.surfaceTotale)), source: "mesures", texte: "" };
    if (item.unite === "fenêtre") {
      q = ["cha_fenetres", "cha_portesfenetres"].reduce(function (s, k) { return s + (Number(R[k]) || 0); }, 0);
      if (!q) q = lignes.filter(function (l) { return num(l.largeur) && num(l.hauteur); }).length;
    } else if (item.unite === "mètre") {
      q = lignes.reduce(function (s, l) { return s + num(l.longueur); }, 0);
    } else if (item.unite === "m²") {
      lignes.forEach(function (l) {
        var L = num(l.longueur), la = num(l.largeur), h = num(l.hauteur) || num(communs.hauteur), p = num(l.profondeur);
        if (num(l.surface)) { q += num(l.surface); return; }
        if (m.id === "peinture" || m.id === "plafonnage") { if (L && la) q += (h ? 2 * (L + la) * h : 0) + L * la; return; }
        if (m.id === "facade") { if (L && h) q += L * h; return; }
        if (m.id === "extension") { if (L && (p || la)) q += L * (p || la); return; }
        if (L && la) q += L * la;
      });
      if (q && (m.id === "toiture" || m.id === "charpente")) { q *= 1.3; texte = ", calculés depuis les dimensions au sol"; }
      if (q && (m.id === "peinture" || m.id === "plafonnage")) texte = " de murs et plafonds";
    }
    if (q > 0) return { q: arrondiQ(q), source: "mesures", texte: texte };
    var pre = R.prixQuantites && Number(R.prixQuantites[m.id]);
    if (pre > 0) return { q: pre, source: "choix", texte: "" };
    return null;
  };
  var carteEstimation = function () {
    if (!PRIX || !PP) return "";
    var total = { bas: 0, haut: 0 }, complet = true, n = 0;
    var html = "";
    metiersChoisis().forEach(function (m) {
      var item = PP.principal(PRIX, m.id);
      if (!item) { complet = false; return; }
      n++;
      html += '<div class="q-estim__ligne"><dt>' + esc(m.libelle) + "</dt><dd>";
      if (item.surEtude) { complet = false; html += "<span>" + esc(PRIX.surEtudeTexte) + "</span></dd></div>"; return; }
      html += '<span class="q-estim__ordre">' + esc(item.libelle !== m.libelle ? item.libelle + " : " : "") + esc(item.ordre) + "</span>";
      var e = null, qd = quantiteDe(m, item);
      if (item.unite === "forfait") e = PP.estimer(item);
      else if (qd) e = PP.estimer(item, qd.q);
      if (e) {
        total.bas += e.bas; total.haut += e.haut;
        html += '<span class="q-estim__budget">' + (e.forfait ? "Budget estimé" : "Budget estimé pour " + esc(nombreLisible(qd.q)) + " " + esc(PP.uniteTexte(item.unite, qd.q)) + esc(qd.texte) + (item.estimPrecision ? ", " + esc(item.estimPrecision) : "")) +
          "&nbsp;: <strong>" + PP.fourchette(e.bas, e.haut) + "</strong></span>";
      } else {
        complet = false;
        html += '<span class="q-estim__budget">Indiquez vos mesures pour estimer le budget. <button type="button" class="q-lien" data-aller="' + m.id + ':mesures">Ajouter les mesures</button></span>';
      }
      html += "</dd></div>";
    });
    if (!n) return "";
    var tot = (n > 1 && complet) ? '<p class="q-estim__total">Budget total estimé&nbsp;: <strong>' + PP.fourchette(total.bas, total.haut) + "</strong></p>" : "";
    return '<section class="q-recap q-estim"><h2>Ordre de grandeur de votre projet</h2><dl>' + html + "</dl>" + tot +
      '<p class="prix-avert">' + esc(PRIX.avertissement) + "</p></section>";
  };

  /* ---------------- Niveaux des questions (essentielle / utile / facultative) ---------------- */
  // Métiers chiffrés au m² : on propose aussi d'indiquer directement la surface.
  var SURFACE_DIRECTE = {
    extension: "Surface de l'extension", combles: "Surface au sol des combles", sols: "Surface totale des sols",
    peinture: "Surface des murs et plafonds", plafonnage: "Surface des murs et plafonds", toiture: "Surface de la toiture",
    charpente: "Surface de la toiture", facade: "Surface de façade", exterieur: "Surface de la terrasse ou de l'allée",
    jardin: "Surface du jardin", carport: "Surface au sol de l'ouvrage"
  };
  var TEL_AFFICHE = "+32 472 11 51 76";
  var LIEN_WA = "https://wa.me/32472115176?text=" + encodeURIComponent("Bonjour Timmy, je remplis le questionnaire et je préfère en parler.");
  var niveauDe = function (q) { return (q && q.niveau) || "utile"; };
  var repondu = function (q) {
    var t = q.type;
    if (t === "multi" || t === "travaux") return tableau(R[q.id]).length > 0;
    if (t === "groupe") return q.questions.filter(visible).every(function (sq) { return (sq.type === "nombre" && sq.min === 0) || rempli(R[sq.id]); });
    if (t === "description") return (R.description || "").trim().length >= 10;
    if (t === "coordonnees") return (R.nom || "").trim().length >= 2 && (R.telephone || "").replace(/\D/g, "").length >= 9;
    if (t === "date" || t === "ligne" || t === "inspiration" || t === "recap" || t === "intro") return true;
    return rempli(R[q.id]);
  };
  // Ce qui manque encore pour que l'artisan puisse chiffrer : questions essentielles et mesures.
  var manquantes = function () {
    construireEcrans();
    var liste = [];
    ecrans.forEach(function (ec) {
      var t = typeDe(ec);
      if (t === "mesures") {
        if (!mesuresRemplies(ec.metier)) liste.push({ l: ec.metier.libelle + " : les mesures (une mesure approximative suffit)", ecran: ec.id });
        return;
      }
      if (!ec.q || t === "recap" || t === "intro") return;
      if (niveauDe(ec.q) === "essentielle" && !repondu(ec.q)) liste.push({ l: (ec.metier ? ec.metier.libelle + " : " : "") + titreDe(ec.q), ecran: ec.id });
    });
    return liste;
  };
  // Nombre de « Je ne sais pas » sur les questions utiles (indiqué à Timmy dans l'e-mail).
  var compteNsp = function () {
    construireEcrans();
    var liste = [];
    ecrans.forEach(function (ec) {
      if (!ec.q || niveauDe(ec.q) !== "utile") return;
      var qs = ec.q.type === "groupe" ? ec.q.questions.filter(visible) : [ec.q];
      qs.forEach(function (q) { if (R[q.id] === NSP) liste.push((ec.metier ? ec.metier.libelle + " : " : "") + q.titre); });
    });
    return liste;
  };
  var lienParler = function () {
    return '<p class="q-parler">Vous préférez qu\'on en parle&nbsp;? <a href="' + LIEN_WA + '" target="_blank" rel="noopener">WhatsApp</a> ou <a href="tel:+32472115176">' + TEL_AFFICHE.replace(/ /g, "&nbsp;") + "</a></p>";
  };

  /* ---------------- Sauvegarde ---------------- */
  var sauver = function () {
    try {
      localStorage.setItem(CLE, JSON.stringify({ R: R, ecran: ecrans[pos] && ecrans[pos].id, date: Date.now() }));
    } catch (e) {}
  };
  var lireSauvegarde = function () {
    try { return JSON.parse(localStorage.getItem(CLE)); } catch (e) { return null; }
  };

  var DB = {
    p: null,
    ouvrir: function () {
      if (!this.p) {
        this.p = new Promise(function (ok, ko) {
          if (!window.indexedDB) return ko(new Error("Pas de IndexedDB"));
          var r = indexedDB.open("pilote-questionnaire", 1);
          r.onupgradeneeded = function () { r.result.createObjectStore("photos", { keyPath: "cle" }); };
          r.onsuccess = function () { ok(r.result); };
          r.onerror = function () { ko(r.error); };
        });
      }
      return this.p;
    },
    tx: function (mode, fn) {
      return this.ouvrir().then(function (db) {
        return new Promise(function (ok, ko) {
          var t = db.transaction("photos", mode);
          var req = fn(t.objectStore("photos"));
          t.oncomplete = function () { ok(req && req.result); };
          t.onerror = function () { ko(t.error); };
        });
      });
    },
    mettre: function (o) { return this.tx("readwrite", function (s) { return s.put(o); }).catch(function () {}); },
    suppr: function (k) { return this.tx("readwrite", function (s) { return s.delete(k); }).catch(function () {}); },
    tout: function () { return this.tx("readonly", function (s) { return s.getAll(); }).catch(function () { return []; }); },
    vider: function () { return this.tx("readwrite", function (s) { return s.clear(); }).catch(function () {}); },
  };

  /* ---------------- Photos : compression ---------------- */
  var compresser = function (fichier, max, qualite) {
    max = max || 1280; qualite = qualite || 0.72;
    var dessiner = function (source, w, h) {
      var r = Math.min(1, max / Math.max(w, h));
      var c = document.createElement("canvas");
      c.width = Math.round(w * r); c.height = Math.round(h * r);
      c.getContext("2d").drawImage(source, 0, 0, c.width, c.height);
      return new Promise(function (ok) { c.toBlob(function (b) { ok(b || fichier); }, "image/jpeg", qualite); });
    };
    var parImage = function () {
      return new Promise(function (ok) {
        var img = new Image();
        var url = URL.createObjectURL(fichier);
        img.onload = function () { URL.revokeObjectURL(url); dessiner(img, img.naturalWidth, img.naturalHeight).then(ok); };
        img.onerror = function () { URL.revokeObjectURL(url); ok(fichier); };
        img.src = url;
      });
    };
    if (window.createImageBitmap) {
      return createImageBitmap(fichier, { imageOrientation: "from-image" })
        .then(function (b) { return dessiner(b, b.width, b.height); })
        .catch(parImage);
    }
    return parImage();
  };

  /* ---------------- Calcul des écrans ---------------- */
  var construireEcrans = function () {
    var e = [{ id: "intro", type: "intro" }];
    C.etape0.forEach(function (q) { e.push({ id: q.id, q: q, section: "Votre besoin" }); });
    C.avantMetiers.forEach(function (q) { if (visible(q)) e.push({ id: q.id, q: q, section: "Votre bien" }); });
    metiersChoisis().forEach(function (m) {
      m.questions.forEach(function (q) { if (visible(q)) e.push({ id: m.id + ":" + q.id, q: q, metier: m, section: m.libelle }); });
      if (m.mesures) e.push({ id: m.id + ":mesures", type: "mesures", metier: m, section: m.libelle });
      if (m.photos && m.photos.length) e.push({ id: m.id + ":photos", type: "photos", metier: m, section: m.libelle });
    });
    C.apresMetiers.forEach(function (q) { if (visible(q)) e.push({ id: q.id, q: q, section: "Votre projet" }); });
    ecrans = e;
  };
  var typeDe = function (ec) { return ec.type || ec.q.type; };
  var indexDe = function (id) {
    for (var i = 0; i < ecrans.length; i++) if (ecrans[i].id === id) return i;
    return -1;
  };

  /* ---------------- Complétude du dossier ---------------- */
  var mesuresRemplies = function (m) {
    var M = R["mesures_" + m.id];
    if (!M) return false;
    if (num(M.surfaceTotale)) return true;
    var rows = M.lignes || [];
    return rows.some(function (l) {
      return m.mesures.champs.some(function (c) { return !c.texte && rempli(l[c.id]); });
    });
  };
  var completude = function () {
    var photosManq = [], mesuresManq = [];
    metiersChoisis().forEach(function (m) {
      (m.photos || []).forEach(function (p) {
        if (p.obligatoire && !photosDe(m.id + "/" + p.id).length) photosManq.push(m.libelle + " : " + p.l);
      });
      if (m.mesures && !mesuresRemplies(m)) mesuresManq.push(m.libelle);
    });
    var etats = [];
    if (photosManq.length) etats.push("photos manquantes");
    if (mesuresManq.length) etats.push("mesures manquantes");
    return { libelle: etats.length ? etats.join(", ") : "complet", photos: photosManq, mesures: mesuresManq };
  };

  /* ---------------- Rendu ---------------- */
  var progression = function () {
    var total = ecrans.length - 1;
    var pct = Math.round((pos / total) * 100);
    return '<div class="q-progression" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '">' +
      '<div class="q-progression__barre"><span style="width:' + Math.max(3, pct) + '%"></span></div>' +
      '<div class="q-progression__texte"><span>' + esc(ecrans[pos].section || "") + "</span><span>" + pct + " %</span></div></div>";
  };

  var resumeProjet = function () {
    var lignes = [];
    var ajout = function (l, v) { lignes.push({ l: l, v: v }); };
    var mc = metiersChoisis();
    ajout("Travaux", mc.length ? mc.map(function (m) { return m.libelle; }).join(", ") : "");
    ajout("Commune", R.commune || "");
    ajout("Bien", [R.bien_type, R.bien_age && R.bien_age !== NSP ? R.bien_age : ""].filter(Boolean).join(", "));
    ajout("Finition", R.finition || "");
    ajout("Budget", R.budget || "");
    ajout("Délai", R.delai || "");
    var nb = PHOTOS.length;
    ajout("Photos", nb ? nb + " photo" + (nb > 1 ? "s" : "") : "");
    var faits = lignes.filter(function (x) { return x.v; }).length;
    return '<aside class="q-resume">' +
      '<details open><summary><span>Votre projet prend forme</span><span class="q-resume__compte">' + faits + "/" + lignes.length + "</span></summary>" +
      "<dl>" + lignes.map(function (x) {
        return '<div class="' + (x.v ? "est-rempli" : "") + '"><dt>' + x.l + "</dt><dd>" + (x.v ? esc(x.v) : "...") + "</dd></div>";
      }).join("") + "</dl></details></aside>";
  };

  var boutonsNav = function (avecSuivant, texteSuivant) {
    return '<div class="q-nav">' +
      (pos > 0 ? '<button type="button" class="btn btn--ghost q-retour" data-action="retour"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>Retour</button>' : "<span></span>") +
      (avecSuivant ? '<button type="button" class="btn btn--primary q-suivant" data-action="suivant">' + (texteSuivant || "Continuer") + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>' : "") +
      "</div>";
  };

  var carteOption = function (name, o, coche, multi, iconeHtml) {
    return '<label class="q-carte' + (iconeHtml ? " q-carte--icone" : "") + '">' +
      '<input type="' + (multi ? "checkbox" : "radio") + '" name="' + esc(name) + '" value="' + esc(o.v) + '"' + (coche ? " checked" : "") + " />" +
      (iconeHtml ? '<span class="q-carte__icone">' + iconeHtml + "</span>" : "") +
      '<span class="q-carte__texte"><span class="q-carte__titre">' + esc(o.l) + "</span>" + (o.d ? '<span class="q-carte__desc">' + esc(o.d) + "</span>" : "") + "</span>" +
      '<span class="q-carte__marque" aria-hidden="true"></span></label>';
  };

  var titreDe = function (q) {
    if (q.id === "budget" && R.budget_2000 === "Je ne sais pas encore" && q.titreSiInconnu) return q.titreSiInconnu;
    return q.titre;
  };

  var enTete = function (q, metier) {
    return (metier ? '<p class="q-metier">' + (PICTOS.metier[metier.icone] || "") + "<span>" + esc(metier.libelle) + "</span></p>" : "") +
      '<h1 class="q-titre" tabindex="-1">' + esc(titreDe(q)) + "</h1>" +
      (q.niveau === "facultative" ? '<p class="q-facultatif">Question facultative&nbsp;: vous pouvez passer.</p>' : "") +
      (q.aide ? '<p class="q-aide">' + esc(q.aide) + "</p>" : "");
  };

  /* Champs simples, réutilisés dans les groupes */
  var champChoixCompact = function (q) {
    var opts = q.options.map(opt);
    if (q.nsp) opts.push({ v: NSP, l: NSP });
    return '<fieldset class="q-champ" data-q="' + q.id + '"><legend>' + esc(q.titre) + "</legend>" +
      (q.aide ? '<p class="q-aide q-aide--petite">' + esc(q.aide) + "</p>" : "") +
      '<div class="q-pastilles">' + opts.map(function (o) {
        return '<label class="q-pastille"><input type="radio" name="' + q.id + '" value="' + esc(o.v) + '"' + (R[q.id] === o.v ? " checked" : "") + " /><span>" + esc(o.l) + "</span></label>";
      }).join("") + "</div></fieldset>";
  };
  var champNombre = function (q) {
    var v = R[q.id];
    var inconnu = v === NSP;
    return '<div class="q-champ q-champ--nombre" data-q="' + q.id + '"><label class="q-champ__label" for="n_' + q.id + '">' + esc(q.titre) + "</label>" +
      (q.aide && q.type === "nombre" && !q.estEcran ? '<p class="q-aide q-aide--petite">' + esc(q.aide) + "</p>" : "") +
      '<div class="q-stepper"><button type="button" data-pas="-1" aria-label="Moins">-</button>' +
      '<input id="n_' + q.id + '" class="input" type="text" inputmode="decimal" name="' + q.id + '" value="' + (inconnu || v == null ? "" : esc(nombreLisible(v))) + '"' + (inconnu ? " disabled" : "") + ' placeholder="' + (q.min === 0 ? "0" : "") + '" />' +
      '<button type="button" data-pas="1" aria-label="Plus">+</button>' + (q.unite ? '<span class="q-unite">' + esc(q.unite) + "</span>" : "") + "</div>" +
      (q.nsp ? '<label class="q-nsp"><input type="checkbox" data-nsp="' + q.id + '"' + (inconnu ? " checked" : "") + " /> " + NSP + "</label>" : "") + "</div>";
  };

  var rendus = {};

  rendus.intro = function () {
    var s = lireSauvegarde();
    var reprise = s && s.R && Object.keys(s.R).length > 1;
    return '<div class="q-ecran q-intro">' +
      '<span class="badge badge--cyan">Gratuit pour vous</span>' +
      '<h1 class="q-titre" tabindex="-1">Décrivez votre projet</h1>' +
      '<p class="q-intro__accroche">' + esc(C.textes.accroche) + "</p>" +
      '<p class="q-intro__duree"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>' + esc(C.textes.duree) + "</p>" +
      '<ul class="q-intro__points">' +
      "<li>Vos réponses sont enregistrées sur votre téléphone&nbsp;: vous pouvez vous arrêter et reprendre plus tard.</li>" +
      "<li>Les mesures sont demandées, mais une mesure approximative suffit. Pas de mètre&nbsp;? Le questionnaire vous donne des repères.</li>" +
      "<li>Votre demande est envoyée à un seul artisan, choisi pour votre projet.</li></ul>" +
      '<div class="q-intro__actions">' +
      (reprise
        ? '<button type="button" class="btn btn--primary btn--block" data-action="reprendre">Reprendre là où j\'en étais</button><button type="button" class="btn btn--ghost btn--block" data-action="recommencer">Recommencer à zéro</button>'
        : '<button type="button" class="btn btn--primary btn--block" data-action="suivant">Commencer</button>') +
      "</div></div>";
  };

  rendus.choix = function (ec) {
    var q = ec.q;
    var opts = q.options.map(opt);
    if (q.nsp) opts.push({ v: NSP, l: NSP });
    var illustre = opts.some(function (o) { return o.icone; });
    return '<div class="q-ecran">' + enTete(q, ec.metier) +
      '<div class="q-cartes' + (illustre ? " q-cartes--grille" : "") + '" role="radiogroup">' +
      opts.map(function (o) { return carteOption(q.id, o, R[q.id] === o.v, false, o.icone ? PICTOS.option[o.icone] : ""); }).join("") +
      "</div>" + boutonsNav(rempli(R[q.id]) || q.niveau === "facultative", !rempli(R[q.id]) && q.niveau === "facultative" ? "Passer" : "") + "</div>";
  };

  rendus.multi = function (ec) {
    var q = ec.q;
    var opts = q.options.map(opt);
    var v = tableau(R[q.id]);
    var illustre = opts.some(function (o) { return o.icone; });
    return '<div class="q-ecran">' + enTete(q, ec.metier) +
      '<div class="q-cartes' + (illustre ? " q-cartes--grille" : "") + '">' +
      opts.map(function (o) { return carteOption(q.id, o, v.indexOf(o.v) !== -1, true, o.icone ? PICTOS.option[o.icone] : ""); }).join("") +
      "</div>" + boutonsNav(true) + "</div>";
  };

  var sansAccents = function (t) {
    return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  };

  rendus.travaux = function (ec) {
    var q = ec.q;
    var v = tableau(R.travaux);
    var cats = C.categories || [""];
    var carte = function (m) {
      var cle = sansAccents([m.libelle, m.exemple, m.categorie].concat(m.motsCles || []).join(" "));
      return '<div class="q-travaux__item"' + (m.id === "autre" ? " data-toujours" : "") + ' data-cherche="' + esc(cle) + '">' +
        carteOption("travaux", { v: m.id, l: m.libelle }, v.indexOf(m.id) !== -1, true, PICTOS.metier[m.icone] || PICTOS.metier.autre) + "</div>";
    };
    var html = cats.map(function (cat) {
      var ms = C.metiers.filter(function (m) { return (m.categorie || "") === cat; });
      if (!ms.length) return "";
      return '<section class="q-travaux__groupe">' + (cat ? '<h3 class="q-travaux__titre">' + esc(cat) + "</h3>" : "") +
        '<div class="q-cartes q-cartes--grille q-cartes--travaux">' + ms.map(carte).join("") + "</div></section>";
    }).join("");
    return '<div class="q-ecran">' + enTete(q) +
      '<div class="q-recherche"><input class="input" type="search" data-recherche-travaux placeholder="Rechercher : douche, toit, haie..." aria-label="Rechercher un type de travaux" autocomplete="off" /></div>' +
      '<p class="q-aide q-recherche__vide" hidden>Pas de résultat pour ces mots. Choisissez « Autre projet » ci-dessous et décrivez votre besoin, PILOTE trouvera le bon artisan.</p>' +
      '<div class="q-travaux">' + html + "</div>" +
      '<div class="q-conseil-coordination" hidden></div>' + boutonsNav(true) + "</div>";
  };

  var filtrerTravaux = function (texte) {
    var mots = sansAccents(texte).split(/\s+/).filter(Boolean);
    var total = 0;
    Array.prototype.forEach.call(racine.querySelectorAll(".q-travaux__groupe"), function (g) {
      var vus = 0;
      Array.prototype.forEach.call(g.querySelectorAll(".q-travaux__item"), function (it) {
        var cle = it.getAttribute("data-cherche");
        var ok = !mots.length || mots.every(function (w) { return cle.indexOf(w) !== -1; }) || !!it.querySelector("input:checked") || it.hasAttribute("data-toujours");
        it.hidden = !ok;
        if (ok) vus++;
      });
      g.hidden = !vus;
      if (!g.querySelector("[data-toujours]")) total += vus;
    });
    var vide = racine.querySelector(".q-recherche__vide");
    if (vide) vide.hidden = total > 0;
  };

  rendus.commune = function (ec) {
    var q = ec.q;
    var liste = C.communes.concat([q.autre]);
    return '<div class="q-ecran">' + enTete(q) +
      '<div class="q-communes" role="radiogroup">' + liste.map(function (c) {
        return '<label class="q-commune' + (c === q.autre ? " q-commune--autre" : "") + '"><input type="radio" name="commune" value="' + esc(c) + '"' + (R.commune === c ? " checked" : "") + " /><span>" + esc(c) + "</span></label>";
      }).join("") + "</div>" + boutonsNav(rempli(R.commune)) + "</div>";
  };

  rendus.groupe = function (ec) {
    var q = ec.q;
    return '<div class="q-ecran">' + enTete(q, ec.metier) + '<div class="q-groupe">' +
      q.questions.filter(visible).map(function (sq) {
        if (sq.type === "nombre") return champNombre(sq);
        return champChoixCompact(sq);
      }).join("") + '</div><p class="q-erreur" hidden>Merci de répondre à chaque question.</p>' + boutonsNav(true) + "</div>";
  };

  rendus.nombre = function (ec) {
    var q = ec.q;
    var copie = Object.assign({}, q, { titre: "Votre réponse", estEcran: true });
    return '<div class="q-ecran">' + enTete(q, ec.metier) + '<div class="q-groupe">' + champNombre(copie) + '</div><p class="q-erreur" hidden>Indiquez un nombre, ou cochez « Je ne sais pas ».</p>' + boutonsNav(true) + "</div>";
  };

  rendus.ligne = function (ec) {
    var q = ec.q;
    return '<div class="q-ecran">' + enTete(q, ec.metier) +
      '<input class="input" type="text" name="' + q.id + '" value="' + esc(R[q.id] || "") + '" placeholder="' + esc(q.exemple || "") + '" />' + boutonsNav(true) + "</div>";
  };

  rendus.date = function (ec) {
    var q = ec.q;
    return '<div class="q-ecran">' + enTete(q, ec.metier) +
      '<input class="input" type="date" name="' + q.id + '" value="' + esc(R[q.id] || "") + '" /><p class="q-aide q-aide--petite">Facultatif.</p>' + boutonsNav(true) + "</div>";
  };

  rendus.mesures = function (ec) {
    var m = ec.metier;
    var cfg = m.mesures;
    var M = R["mesures_" + m.id] || {};
    if (!M.lignes || !M.lignes.length) {
      // Première visite : autant de lignes que d'ouvertures annoncées (châssis), sinon une
      var nb = cfg.tableau ? ["cha_fenetres", "cha_portesfenetres", "cha_entree", "cha_garage"].reduce(function (s, k) { return s + (Number(R[k]) || 0); }, 0) : 1;
      M.lignes = [];
      for (var i = 0; i < Math.min(Math.max(nb, 1), 30); i++) M.lignes.push({});
      R["mesures_" + m.id] = M;
    }
    var lignes = M.lignes;
    var plusieurs = cfg.tableau || cfg.repetable;
    var champ = function (c, val, idx) {
      return '<label class="q-mesure"><span>' + esc(c.l) + (c.u ? " <small>(" + esc(c.u) + ")</small>" : "") + "</span>" +
        '<input class="input" type="text" ' + (c.texte ? "" : 'inputmode="decimal" ') + 'data-ligne="' + idx + '" data-champ="' + c.id + '" value="' + esc(val == null ? "" : nombreLisible(val)) + '"' + (c.texte ? ' placeholder="Ex. séjour"' : "") + " /></label>";
    };
    var html = '<div class="q-ecran">' + enTete({ titre: cfg.titre, aide: cfg.aide }, m) +
      '<figure class="q-schema">' + (PICTOS.schema[cfg.schema] || "") + "<figcaption>Où mesurer. Au centimètre près ou approximatif, les deux conviennent.</figcaption></figure>" +
      '<details class="q-astuces"><summary>Pas de mètre sous la main&nbsp;? Quelques repères</summary><ul>' +
      "<li>Un grand pas d'adulte&nbsp;: environ 75&nbsp;cm.</li>" +
      "<li>Une feuille A4&nbsp;: environ 30&nbsp;cm dans sa longueur.</li>" +
      "<li>Un sol ou un mur carrelé&nbsp;: comptez les carreaux et multipliez par la taille d'un carreau.</li>" +
      "<li>Une porte intérieure&nbsp;: environ 2&nbsp;m de haut.</li></ul></details>" +
      (SURFACE_DIRECTE[m.id] ? '<label class="q-mesure q-mesure--surface"><span>' + esc(SURFACE_DIRECTE[m.id]) + " <small>(m²)</small></span>" +
        '<input class="input" type="text" inputmode="decimal" data-surface value="' + esc(num(M.surfaceTotale) ? nombreLisible(M.surfaceTotale) : "") + '" />' +
        '<small class="q-mesure__aide">Vous connaissez déjà la surface&nbsp;? Indiquez-la ici, cela suffit. Sinon, donnez les dimensions ci-dessous.</small></label>' : "") +
      '<div class="q-mesures">';
    html += lignes.map(function (l, idx) {
      return '<div class="q-mesures__ligne">' + (plusieurs ? '<p class="q-mesures__nom">' + esc(cfg.element || "Élément") + " " + (idx + 1) +
        (idx > 0 ? ' <button type="button" class="q-lien" data-suppr-ligne="' + idx + '">Retirer</button>' : "") + "</p>" : "") +
        '<div class="q-mesures__champs">' + cfg.champs.map(function (c) { return champ(c, l[c.id], idx); }).join("") + "</div></div>";
    }).join("");
    if (plusieurs) html += '<button type="button" class="btn btn--ghost btn--small" data-action="ajouter-ligne">+ Ajouter ' + (cfg.element === "Façade" || cfg.element === "Pièce" || cfg.element === "Ouverture" ? "une " : "un ") + esc((cfg.element || "élément").toLowerCase()) + "</button>";
    if (cfg.communs) {
      html += '<div class="q-mesures__champs q-mesures__communs">' + cfg.communs.map(function (c) {
        return '<label class="q-mesure"><span>' + esc(c.l) + " <small>(" + esc(c.u) + ')</small></span><input class="input" type="text" inputmode="decimal" data-commun="' + c.id + '" value="' + esc(M.communs && M.communs[c.id] != null ? nombreLisible(M.communs[c.id]) : "") + '" /></label>';
      }).join("") + "</div>";
    }
    html += "</div>" +
      '<p class="q-erreur" hidden>Indiquez au moins une mesure, même approximative. Pas de mètre maintenant&nbsp;? Choisissez «&nbsp;Je mesure et je reviens&nbsp;».</p>' +
      '<div class="q-plustard"><button type="button" class="btn btn--ghost btn--small" data-action="mesurer-plus-tard">Je mesure et je reviens</button>' +
      "<small>Continuez le questionnaire&nbsp;: tout est enregistré sur cet appareil. Vous compléterez la mesure avant l'envoi.</small></div>" +
      lienParler() +
      boutonsNav(true) + "</div>";
    return html;
  };

  rendus.photos = function (ec) {
    var m = ec.metier;
    var total = PHOTOS.length;
    return '<div class="q-ecran">' + enTete({ titre: "Les photos", aide: "Elles permettent à l'artisan de vous donner une fourchette de prix sans se déplacer." }, m) +
      '<ul class="q-astuces"><li>De jour, lumière allumée</li><li>En reculant au maximum</li><li>Téléphone à l\'horizontale</li></ul>' +
      '<div class="q-photos">' + m.photos.map(function (p) {
        var groupe = m.id + "/" + p.id;
        var liste = photosDe(groupe);
        return '<div class="q-photo' + (liste.length ? " est-faite" : "") + '">' +
          '<div class="q-photo__tete"><span class="q-photo__picto">' + (PICTOS.photo[p.picto] || "") + "</span>" +
          '<div><p class="q-photo__titre">' + esc(p.l) + "</p>" +
          (p.aide ? '<p class="q-aide q-aide--petite">' + esc(p.aide) + "</p>" : "") +
          '<span class="q-etiquette' + (p.obligatoire ? " q-etiquette--oblig" : "") + '">' + (p.obligatoire ? "Important" : "Si possible") + "</span></div></div>" +
          '<div class="q-vignettes">' + liste.map(function (ph) {
            return '<div class="q-vignette"><img src="' + ph.url + '" alt="" /><button type="button" data-suppr-photo="' + esc(ph.cle) + '" aria-label="Supprimer cette photo">×</button></div>';
          }).join("") +
          '<label class="q-ajout-photo"><input type="file" accept="image/*" ' + (p.plusieurs ? "multiple " : "") + 'data-groupe="' + esc(groupe) + '" /><span>+ Ajouter</span></label></div></div>';
      }).join("") + "</div>" +
      '<p class="q-aide q-aide--petite">' + total + " / " + C.photosMaximum + " photos au total. " + esc(C.textes.photosPlusTard) + "</p>" +
      boutonsNav(true) + "</div>";
  };

  rendus.description = function (ec) {
    var q = ec.q;
    var mc = metiersChoisis();
    var ex = mc.length ? mc[0].exemple : "";
    var aides = [];
    mc.forEach(function (m) { (m.aides || []).forEach(function (a) { if (aides.indexOf(a) === -1) aides.push(a); }); });
    return '<div class="q-ecran">' + enTete(q) +
      '<textarea class="input q-texte" name="description" rows="6" placeholder="' + esc(ex) + '">' + esc(R.description || "") + "</textarea>" +
      (aides.length ? '<div class="q-pistes"><p>Pour vous aider&nbsp;:</p><ul>' + aides.slice(0, 6).map(function (a) { return "<li>" + esc(a) + "</li>"; }).join("") + "</ul></div>" : "") +
      '<p class="q-erreur" hidden>Quelques mots suffisent, mais ils sont importants pour l\'artisan.</p>' + boutonsNav(true) + "</div>";
  };

  rendus.inspiration = function (ec) {
    var q = ec.q;
    var liste = photosDe("inspiration");
    return '<div class="q-ecran">' + enTete(q) +
      '<div class="q-photo"><div class="q-vignettes">' + liste.map(function (ph) {
        return '<div class="q-vignette"><img src="' + ph.url + '" alt="" /><button type="button" data-suppr-photo="' + esc(ph.cle) + '" aria-label="Supprimer cette photo">×</button></div>';
      }).join("") + '<label class="q-ajout-photo"><input type="file" accept="image/*" multiple data-groupe="inspiration" /><span>+ Ajouter</span></label></div></div>' +
      '<label class="q-champ__label" for="lien_inspi">Ou un lien (Pinterest, site d\'un magasin...)</label>' +
      '<input id="lien_inspi" class="input" type="url" name="inspiration_lien" value="' + esc(R.inspiration_lien || "") + '" placeholder="https://" />' +
      boutonsNav(true, liste.length || R.inspiration_lien ? "Continuer" : "Passer cette étape") + "</div>";
  };

  rendus.coordonnees = function (ec) {
    var q = ec.q;
    var rappel = tableau(R.rappel);
    var f = function (id, label, type, extra, aide) {
      return '<label class="q-champ__label" for="c_' + id + '">' + label + "</label>" +
        '<input id="c_' + id + '" class="input" type="' + type + '" name="' + id + '" value="' + esc(R[id] || "") + '" ' + (extra || "") + " />" + (aide ? '<p class="q-aide q-aide--petite">' + aide + "</p>" : "");
    };
    return '<div class="q-ecran">' + enTete(q) + '<div class="q-formulaire">' +
      f("nom", "Prénom et nom", "text", 'autocomplete="name" required') +
      f("telephone", "Téléphone", "tel", 'autocomplete="tel" inputmode="tel" required') +
      f("email", "E-mail <small>(facultatif)</small>", "email", 'autocomplete="email"') +
      f("adresse", "Adresse du bien <small>(rue et numéro)</small>", "text", 'autocomplete="street-address"', "Commune&nbsp;: " + esc(R.commune || "") + ". L'adresse n'est jamais transmise à l'artisan sans votre accord.") +
      '<fieldset class="q-champ"><legend>Quand préférez-vous être rappelé&nbsp;?</legend><div class="q-pastilles">' +
      q.rappel.map(function (r) { return '<label class="q-pastille"><input type="checkbox" name="rappel" value="' + esc(r) + '"' + (rappel.indexOf(r) !== -1 ? " checked" : "") + " /><span>" + esc(r) + "</span></label>"; }).join("") +
      "</div></fieldset></div>" +
      '<p class="q-erreur" hidden>Indiquez au minimum votre nom et un numéro de téléphone valable.</p>' + boutonsNav(true) + "</div>";
  };

  /* Texte de réponse lisible pour le récap et l'e-mail */
  var reponseTexte = function (q) {
    var v = R[q.id];
    if (q.type === "travaux") return metiersChoisis().map(function (m) { return m.libelle; }).join(", ");
    if (Array.isArray(v)) return v.join(", ");
    if (v == null || v === "") return "";
    return String(v);
  };
  var lignesQuestion = function (q) {
    if (q.type === "groupe") return q.questions.filter(visible).map(function (sq) { return { l: sq.titre, v: reponseTexte(sq) + (sq.unite && rempli(R[sq.id]) && R[sq.id] !== NSP ? " " + sq.unite : "") }; });
    if (["description", "inspiration", "coordonnees", "recap", "intro"].indexOf(q.type) !== -1) return [];
    return [{ l: titreDe(q), v: reponseTexte(q) + (q.unite && rempli(R[q.id]) && R[q.id] !== NSP ? " " + q.unite : "") }];
  };
  var nomsPhotos = function (groupe) {
    return photosDe(groupe).map(function (ph, i) { return groupe.replace("/", "-") + "-" + (i + 1) + ".jpg"; });
  };
  var texteMesures = function (m) {
    var M = R["mesures_" + m.id];
    if (!M || !mesuresRemplies(m)) return ["Mesures : non communiquées"];
    var cfg = m.mesures;
    var out = ["Mesures (approximatives acceptées) :"];
    if (num(M.surfaceTotale)) out.push("  " + (SURFACE_DIRECTE[m.id] || "Surface totale") + " : " + nombreLisible(M.surfaceTotale) + " m²");
    var entete = cfg.champs.map(function (c) { return c.l + (c.u ? " (" + c.u + ")" : ""); });
    if (cfg.tableau || cfg.repetable) out.push("  | " + [cfg.element || "Élément"].concat(entete).join(" | ") + " |");
    (M.lignes || []).forEach(function (l, i) {
      var vals = cfg.champs.map(function (c) { return rempli(l[c.id]) ? nombreLisible(l[c.id]) : "-"; });
      if (cfg.tableau || cfg.repetable) out.push("  | " + [(cfg.element || "Élément") + " " + (i + 1)].concat(vals).join(" | ") + " |");
      else out.push("  " + cfg.champs.map(function (c, k) { return c.l + " : " + vals[k] + (c.u && vals[k] !== "-" ? " " + c.u : ""); }).join(", "));
    });
    (cfg.communs || []).forEach(function (c) {
      if (M.communs && rempli(M.communs[c.id])) out.push("  " + c.l + " : " + nombreLisible(M.communs[c.id]) + " " + c.u);
    });
    return out;
  };

  var sectionsRecap = function () {
    var s = [];
    var bloc = function (titre, qs, metier, idEcran) {
      var lignes = [];
      qs.forEach(function (q) { if (visible(q)) lignes = lignes.concat(lignesQuestion(q).map(function (x) { x.ecran = (metier ? metier.id + ":" : "") + q.id; return x; })); });
      s.push({ titre: titre, lignes: lignes, metier: metier, ecran: idEcran });
    };
    bloc("Votre besoin", C.etape0);
    bloc("Votre bien", C.avantMetiers);
    metiersChoisis().forEach(function (m) { bloc(m.libelle, m.questions, m, m.id + ":" + (m.questions[0] ? m.questions[0].id : "photos")); });
    bloc("Votre projet", C.apresMetiers.filter(function (q) { return q.type !== "coordonnees" && q.type !== "recap"; }));
    return s;
  };

  rendus.recap = function (ec) {
    var cp = completude();
    var manq = manquantes();
    var html = '<div class="q-ecran">' + enTete(ec.q);
    if (manq.length) {
      html += '<section class="q-manquantes" aria-labelledby="qManqTitre"><h2 id="qManqTitre" tabindex="-1">Il manque encore ces informations pour que l\'artisan puisse chiffrer votre projet.</h2><ul>' +
        manq.map(function (x) { return '<li><span>' + esc(x.l) + '</span><button type="button" class="btn btn--ghost btn--small" data-aller="' + esc(x.ecran) + '">Compléter</button></li>'; }).join("") +
        "</ul>" + lienParler() + "</section>";
    } else {
      html += '<div class="q-completude q-completude--' + (cp.photos.length ? "partiel" : "ok") + '">' +
        (cp.photos.length ? "<strong>Il manque des photos</strong> (" + esc(cp.photos.length) + "). Vous pouvez envoyer quand même et les transmettre ensuite par WhatsApp." :
          "<strong>Dossier complet.</strong> Merci, c'est idéal pour une estimation juste.") + "</div>";
    }
    html += carteEstimation();
    sectionsRecap().forEach(function (sec) {
      var ls = sec.lignes.filter(function (l) { return l.v; });
      if (!ls.length && !sec.metier) return;
      html += '<section class="q-recap"><h2>' + esc(sec.titre) + "</h2><dl>" + ls.map(function (l) {
        return "<div><dt>" + esc(l.l) + "</dt><dd>" + esc(l.v) + '</dd><button type="button" class="q-lien" data-aller="' + esc(l.ecran) + '">Modifier</button></div>';
      }).join("");
      if (sec.metier) {
        if (sec.metier.mesures) html += "<div><dt>Mesures</dt><dd>" + (mesuresRemplies(sec.metier) ? "Indiquées" : "Pas encore") + '</dd><button type="button" class="q-lien" data-aller="' + sec.metier.id + ':mesures">Modifier</button></div>';
        var nbp = sec.metier.photos.reduce(function (n, p) { return n + photosDe(sec.metier.id + "/" + p.id).length; }, 0);
        html += "<div><dt>Photos</dt><dd>" + nbp + '</dd><button type="button" class="q-lien" data-aller="' + sec.metier.id + ':photos">Modifier</button></div>';
      }
      html += "</dl></section>";
    });
    if (R.description) html += '<section class="q-recap"><h2>Description</h2><p>' + esc(R.description) + '</p><button type="button" class="q-lien" data-aller="description">Modifier</button></section>';
    html += '<section class="q-recap"><h2>Vos coordonnées</h2><p>' + esc([R.nom, R.telephone, R.email, R.adresse].filter(Boolean).join(", ")) + '</p><button type="button" class="q-lien" data-aller="coordonnees">Modifier</button></section>';
    html += '<p class="q-gratuit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 12l2 2 4-4"/><circle cx="12" cy="12" r="9"/></svg>' + esc(C.textes.gratuit) + "</p>" +
      '<label class="consent q-consent"><input type="checkbox" name="consentement"' + (R.consentement ? " checked" : "") + " />" +
      "<span>J'accepte que PILOTE utilise ces informations pour traiter ma demande, et transmette mon projet à un seul artisan&nbsp;: d'abord sans mes coordonnées, puis avec elles si la fourchette de prix me convient. <a href=\"/confidentialite/\" target=\"_blank\">Politique de confidentialité</a>.</span></label>" +
      '<p class="q-erreur" hidden>Merci de cocher la case pour pouvoir envoyer votre projet.</p>' +
      '<div class="q-envoi-message" aria-live="polite"></div>' +
      boutonsNav(true, "Envoyer mon projet") + "</div>";
    return html;
  };

  var rendreSortie = function () {
    return '<div class="q-ecran q-sortie">' +
      '<h1 class="q-titre" tabindex="-1">Merci pour votre confiance</h1>' +
      '<p class="q-sortie__texte">' + esc(C.textes[sortie] || sortie) + "</p>" +
      '<div class="q-intro__actions"><button type="button" class="btn btn--ghost btn--block" data-action="annuler-sortie">Modifier ma réponse</button>' +
      '<a class="btn btn--primary btn--block" href="/">Retour à l\'accueil</a></div></div>';
  };

  var rendreConfirmation = function () {
    var cp = completude();
    return '<div class="q-ecran q-confirmation">' +
      '<div class="q-confirmation__coche"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg></div>' +
      '<h1 class="q-titre" tabindex="-1">' + esc(C.textes.confirmationTitre) + "</h1>" +
      '<p class="q-intro__accroche">' + esc(C.textes.confirmation) + "</p>" +
      (cp.libelle !== "complet" ? '<p class="q-aide">Il manque encore ' + esc(cp.libelle) + ". Vous pouvez les envoyer par WhatsApp quand vous voulez, avec votre nom.</p>" : "") +
      '<div class="q-intro__actions"><a class="btn btn--whatsapp btn--block" href="' + esc(racine.getAttribute("data-whatsapp") || "https://wa.me/32472115176") + '" target="_blank" rel="noopener">Envoyer un complément sur WhatsApp</a>' +
      '<a class="btn btn--ghost btn--block" href="/">Retour à l\'accueil</a></div></div>';
  };

  /* ---------------- Affichage ---------------- */
  var afficher = function (focus) {
    var ec = ecrans[pos];
    var contenu;
    if (envoiEtat === "ok") contenu = rendreConfirmation();
    else if (sortie) contenu = rendreSortie();
    else contenu = (rendus[typeDe(ec)] || rendus.choix)(ec);
    var enCours = !sortie && envoiEtat !== "ok" && pos > 0;
    document.body.classList.toggle("q-en-cours", pos > 0 || !!sortie || envoiEtat === "ok");
    racine.innerHTML =
      (enCours ? progression() : "") +
      '<div class="q-mise-en-page' + (enCours ? "" : " q-mise-en-page--seule") + '">' +
      '<div class="q-principal">' + (encouragement && enCours ? '<p class="q-encouragement">' + esc(encouragement) + "</p>" : "") + contenu + "</div>" +
      (enCours ? resumeProjet() : "") + "</div>";
    if (window.innerWidth < 900) { var d = racine.querySelector(".q-resume details"); if (d) d.open = false; }
    if (focus) {
      window.scrollTo(0, 0);
      var t = racine.querySelector(".q-titre");
      if (t) t.focus({ preventScroll: true });
    }
  };

  var aller = function (i, ajouterHistorique) {
    construireEcrans();
    pos = Math.max(0, Math.min(i, ecrans.length - 1));
    sortie = null;
    sauver();
    if (ajouterHistorique !== false) {
      try { history.pushState({ q: ecrans[pos].id }, "", location.pathname + location.search); } catch (e) {}
    }
    afficher(true);
  };

  var suivant = function () {
    var ec = ecrans[pos];
    if (ec.type === "photos") { R._vus = R._vus || {}; R._vus[ec.id] = true; }
    var mot = ec.q && ec.q.encouragement;
    if (ec.type === "photos" && ec.metier.photos.some(function (p) { return photosDe(ec.metier.id + "/" + p.id).length; })) mot = "Ces photos vont beaucoup aider l'artisan.";
    encouragement = motSuivant || mot || "";
    motSuivant = "";
    if (retourRecap && typeDe(ec) !== "travaux") {
      construireEcrans();
      var r = indexDe("recap");
      // On revient au récap, sauf si un nouvel écran (nouveau métier) n'a pas encore été vu
      if (r > pos + 1 && !ecransNonVus(pos + 1, r)) { retourRecap = false; encouragement = ""; aller(r); return; }
    }
    aller(pos + 1);
  };

  var ecransNonVus = function (de, a) {
    for (var i = de; i < a; i++) {
      var ec = ecrans[i];
      var t = typeDe(ec);
      if (ec.metier && t === "photos" && !(R._vus || {})[ec.id]) return true;
      if (ec.q && (t === "choix" || t === "commune") && !rempli(R[ec.q.id])) return true;
    }
    return false;
  };

  /* ---------------- Validation de l'écran courant ---------------- */
  var lireNombre = function (txt) {
    if (txt == null) return null;
    var t = String(txt).replace(/\s/g, "").replace(",", ".");
    if (t === "") return null;
    var n = parseFloat(t);
    return isNaN(n) ? null : n;
  };

  var montrerErreur = function (texte) {
    var e = racine.querySelector(".q-erreur");
    if (e) { if (texte) e.textContent = texte; e.hidden = false; e.scrollIntoView({ behavior: "smooth", block: "center" }); }
  };

  var valider = function () {
    var ec = ecrans[pos];
    var t = typeDe(ec);
    var q = ec.q;
    if (t === "mesures") {
      if (mesuresRemplies(ec.metier)) return true;
      montrerErreur(); return false;
    }
    if (t === "intro" || t === "photos" || t === "inspiration" || t === "date" || t === "ligne") return true;
    // Question facultative : on peut passer sans répondre
    if (q && niveauDe(q) === "facultative" && t !== "recap" && t !== "coordonnees") return true;
    if (t === "choix" || t === "commune") return rempli(R[q.id]);
    if (t === "multi" || t === "travaux") {
      if (q.obligatoire === false) return true;
      if (!tableau(R[q.id]).length) { montrerErreurMulti(); return false; }
      return true;
    }
    if (t === "nombre") {
      if (q.obligatoire === false || rempli(R[q.id])) return true;
      montrerErreur(); return false;
    }
    if (t === "groupe") {
      var ok = q.questions.filter(visible).every(function (sq) {
        if (sq.type === "nombre") return sq.min === 0 || rempli(R[sq.id]) || sq.obligatoire === false;
        return rempli(R[sq.id]) || sq.obligatoire === false;
      });
      if (!ok) montrerErreur();
      return ok;
    }
    if (t === "description") {
      if ((R.description || "").trim().length >= 10) return true;
      montrerErreur(); return false;
    }
    if (t === "coordonnees") {
      var tel = (R.telephone || "").replace(/[^\d+]/g, "");
      if ((R.nom || "").trim().length >= 2 && tel.replace(/\D/g, "").length >= 9) {
        if (R.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(R.email)) { montrerErreur("L'adresse e-mail semble incomplète."); return false; }
        return true;
      }
      montrerErreur("Indiquez au minimum votre nom et un numéro de téléphone valable."); return false;
    }
    if (t === "recap") {
      if (R.consentement) return true;
      montrerErreur(); return false;
    }
    return true;
  };
  var montrerErreurMulti = function () {
    var nav = racine.querySelector(".q-nav");
    if (nav && !racine.querySelector(".q-erreur")) nav.insertAdjacentHTML("beforebegin", '<p class="q-erreur">Choisissez au moins une réponse.</p>');
    else montrerErreur();
  };

  /* Conseil coordination : 3 métiers ou plus, ou ouverture de mur / extension */
  var conseilCoordination = function () {
    var mc = metiersChoisis();
    var avecMessage = mc.filter(function (m) { return m.message; });
    if ((mc.length >= 3 || avecMessage.length) && !R._conseilVu) {
      var bloc = racine.querySelector(".q-conseil-coordination");
      var texte = mc.length >= 3 ? C.textes.plusieursMetiers : avecMessage[0].message;
      bloc.innerHTML = "<p>" + esc(texte) + "</p>" +
        '<div class="q-conseil-coordination__actions"><a class="btn btn--ghost btn--small" href="/coordination/">Voir la coordination</a>' +
        '<button type="button" class="btn btn--primary btn--small" data-action="continuer-quand-meme">Continuer quand même</button></div>';
      bloc.hidden = false;
      bloc.scrollIntoView({ behavior: "smooth", block: "center" });
      return true;
    }
    return false;
  };

  /* ---------------- Envoi ---------------- */
  var construireDossier = function (pourArtisan) {
    var L = [];
    var cp = completude();
    var mc = metiersChoisis();
    L.push(pourArtisan ? "PROJET (version artisan, sans coordonnées)" : "NOUVELLE DEMANDE : MISE EN RELATION");
    L.push("Travaux : " + mc.map(function (m) { return m.libelle; }).join(", "));
    L.push("Commune : " + (R.commune || ""));
    L.push("Budget : " + (R.budget || ""));
    L.push("Dossier : " + cp.libelle);
    if (cp.photos.length) L.push("  Photos manquantes : " + cp.photos.join(" ; "));
    if (cp.mesures.length) L.push("  Mesures manquantes : " + cp.mesures.join(", "));
    if (!pourArtisan) {
      var nsp = compteNsp();
      L.push("« Je ne sais pas » sur des questions utiles : " + nsp.length + (nsp.length ? " (" + nsp.join(" ; ") + ")" : ""));
    }
    if (!pourArtisan) {
      L.push("", "== CLIENT ==");
      L.push("Nom : " + (R.nom || ""));
      L.push("Téléphone : " + (R.telephone || ""));
      L.push("E-mail : " + (R.email || "non communiqué"));
      L.push("Adresse du bien : " + [R.adresse, R.commune].filter(Boolean).join(", "));
      L.push("Rappel souhaité : " + (tableau(R.rappel).join(", ") || "indifférent"));
    }
    sectionsRecap().forEach(function (sec) {
      L.push("", "== " + sec.titre.toUpperCase() + " ==");
      sec.lignes.forEach(function (l) { if (l.v) L.push(l.l + " : " + l.v); });
      if (sec.metier) {
        if (sec.metier.mesures) L = L.concat(texteMesures(sec.metier));
        var noms = [];
        sec.metier.photos.forEach(function (p) {
          var n = nomsPhotos(sec.metier.id + "/" + p.id);
          L.push("Photo " + p.l + " : " + (n.length ? n.join(", ") : "aucune"));
          noms = noms.concat(n);
        });
      }
    });
    L.push("", "== DESCRIPTION ==", R.description || "");
    var inspi = nomsPhotos("inspiration");
    if (inspi.length || R.inspiration_lien) L.push("", "Inspiration : " + inspi.concat(R.inspiration_lien ? [R.inspiration_lien] : []).join(", "));
    return L.join("\n");
  };

  var envoyer = function (sansPhotos) {
    var btn = racine.querySelector(".q-suivant");
    var msg = racine.querySelector(".q-envoi-message");
    if (btn) { btn.disabled = true; btn.textContent = "Envoi en cours..."; }
    if (msg) msg.innerHTML = "";
    var mc = metiersChoisis();
    var fd = new FormData();
    fd.append("form-name", "mise-en-relation");
    fd.append("bot-field", "");
    var noms = mc.map(function (m) { return m.libelle; });
    var resumeNoms = noms.length > 3 ? noms.slice(0, 3).join(", ") + " et " + (noms.length - 3) + " autre" + (noms.length > 4 ? "s" : "") : noms.join(", ");
    fd.append("subject", "Nouvelle demande : " + resumeNoms + " à " + (R.commune || "?") + ", budget " + (R.budget || "?"));
    fd.append("completude", completude().libelle);
    fd.append("je_ne_sais_pas", String(compteNsp().length));
    fd.append("travaux", mc.map(function (m) { return m.libelle; }).join(", "));
    fd.append("commune", R.commune || "");
    fd.append("budget", R.budget || "");
    fd.append("delai", R.delai || "");
    fd.append("nom", R.nom || "");
    fd.append("telephone", R.telephone || "");
    fd.append("email", R.email || "");
    fd.append("adresse", R.adresse || "");
    fd.append("rappel", tableau(R.rappel).join(", "));
    fd.append("dossier", construireDossier(false));
    fd.append("fiche_artisan", construireDossier(true));
    fd.append("consentement", "oui");
    // Photos nommées (ex. sdb-mur-1.jpg), 20 au maximum
    var ordre = [];
    mc.forEach(function (m) { m.photos.forEach(function (p) { var g = m.id + "/" + p.id; photosDe(g).forEach(function (ph, i) { ordre.push({ ph: ph, nom: g.replace("/", "-") + "-" + (i + 1) + ".jpg" }); }); }); });
    photosDe("inspiration").forEach(function (ph, i) { ordre.push({ ph: ph, nom: "inspiration-" + (i + 1) + ".jpg" }); });
    if (!sansPhotos) {
      ordre.slice(0, C.photosMaximum).forEach(function (o, i) {
        fd.append("photo_" + (i < 9 ? "0" : "") + (i + 1), o.ph.blob, o.nom);
      });
    }
    fetch("/", { method: "POST", body: fd })
      .then(function (r) {
        if (!r.ok) throw new Error("Réponse " + r.status);
        envoiEtat = "ok";
        try { localStorage.removeItem(CLE); } catch (e) {}
        DB.vider();
        if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: "questionnaire-envoye", title: "Questionnaire envoyé", event: true });
        afficher(true);
      })
      .catch(function () {
        if (btn) { btn.disabled = false; btn.innerHTML = "Réessayer l'envoi"; }
        if (msg) msg.innerHTML = '<div class="q-completude q-completude--partiel"><strong>L\'envoi n\'a pas abouti.</strong> Vérifiez votre connexion et réessayez. Vos réponses sont conservées sur votre téléphone.' +
          (sansPhotos ? "" : '<br /><button type="button" class="q-lien" data-action="envoyer-sans-photos">Envoyer sans les photos</button> (vous les enverrez ensuite par WhatsApp)') + "</div>";
      });
  };

  /* ---------------- Événements ---------------- */
  racine.addEventListener("change", function (e) {
    var t = e.target;
    var ec = ecrans[pos];
    if (t.type === "file") return ajouterPhotos(t);
    if (t.hasAttribute("data-nsp")) {
      var id = t.getAttribute("data-nsp");
      R[id] = t.checked ? NSP : null;
      var inp = racine.querySelector('input[name="' + id + '"]');
      if (inp) { inp.disabled = t.checked; if (t.checked) inp.value = ""; }
      sauver();
      return;
    }
    if (t.name === "consentement") { R.consentement = t.checked; sauver(); return; }
    if (t.type === "radio") {
      R[t.name] = t.value;
      sauver();
      var t0 = typeDe(ec);
      if (t0 === "choix" || t0 === "commune") {
        var o = t0 === "commune" ? { sortie: t.value === ec.q.autre ? ec.q.sortieAutre : null } : ec.q.options.map(opt).filter(function (x) { return x.v === t.value; })[0] || {};
        setTimeout(function () {
          if (o.sortie) { sortie = o.sortie; afficher(true); return; }
          suivant();
        }, 220);
      } else {
        rafraichirResume();
      }
      return;
    }
    if (t.type === "checkbox" && t.name) {
      var vals = Array.prototype.slice.call(racine.querySelectorAll('input[type="checkbox"][name="' + t.name + '"]:checked')).map(function (x) { return x.value; });
      R[t.name] = vals;
      if (t.name === "travaux") { R._conseilVu = false; var b = racine.querySelector(".q-conseil-coordination"); if (b) b.hidden = true; }
      var err = racine.querySelector(".q-erreur"); if (err && vals.length) err.remove ? err.remove() : (err.hidden = true);
      sauver();
      rafraichirResume();
    }
  });

  racine.addEventListener("input", function (e) {
    var t = e.target;
    if (t.hasAttribute("data-recherche-travaux")) { filtrerTravaux(t.value); return; }
    var ec = ecrans[pos];
    if (t.hasAttribute("data-surface")) {
      var MS = R["mesures_" + ec.metier.id] || { lignes: [] };
      MS.surfaceTotale = lireNombre(t.value);
      delete MS.inconnu;
      R["mesures_" + ec.metier.id] = MS;
      var errS = racine.querySelector(".q-erreur"); if (errS) errS.hidden = true;
      sauver();
      return;
    }
    if (t.hasAttribute("data-ligne") || t.hasAttribute("data-commun")) {
      var M = R["mesures_" + ec.metier.id] || { lignes: [] };
      if (!M.lignes) M.lignes = [];
      var champCfg = ec.metier.mesures.champs.concat(ec.metier.mesures.communs || []).filter(function (c) { return c.id === (t.getAttribute("data-champ") || t.getAttribute("data-commun")); })[0] || {};
      var val = champCfg.texte ? t.value : lireNombre(t.value);
      if (t.hasAttribute("data-commun")) { M.communs = M.communs || {}; M.communs[t.getAttribute("data-commun")] = val; }
      else {
        var i = Number(t.getAttribute("data-ligne"));
        while (M.lignes.length <= i) M.lignes.push({});
        M.lignes[i][t.getAttribute("data-champ")] = val;
      }
      delete M.inconnu;
      R["mesures_" + ec.metier.id] = M;
      var errM = racine.querySelector(".q-erreur"); if (errM) errM.hidden = true;
      sauver();
      return;
    }
    if (t.name && (t.type === "text" || t.type === "tel" || t.type === "email" || t.type === "url" || t.type === "date" || t.tagName === "TEXTAREA")) {
      var grp = t.closest(".q-champ--nombre");
      R[t.name] = grp ? lireNombre(t.value) : t.value;
      var err = racine.querySelector(".q-erreur"); if (err) err.hidden = true;
      sauver();
    }
  });

  racine.addEventListener("click", function (e) {
    var b = e.target.closest("button, [data-action]");
    if (!b) return;
    var action = b.getAttribute("data-action");
    var ec = ecrans[pos];
    if (b.hasAttribute("data-pas")) {
      var champ = b.closest(".q-champ--nombre");
      var inp = champ.querySelector("input.input");
      if (inp.disabled) return;
      var n = (lireNombre(inp.value) || 0) + Number(b.getAttribute("data-pas"));
      if (n < 0) n = 0;
      inp.value = nombreLisible(n);
      R[inp.name] = n;
      sauver();
      return;
    }
    if (b.hasAttribute("data-suppr-photo")) {
      var cle = b.getAttribute("data-suppr-photo");
      PHOTOS = PHOTOS.filter(function (p) { if (p.cle === cle) { URL.revokeObjectURL(p.url); return false; } return true; });
      DB.suppr(cle);
      afficher(false);
      return;
    }
    if (b.hasAttribute("data-suppr-ligne")) {
      var M = R["mesures_" + ec.metier.id];
      if (M && M.lignes) M.lignes.splice(Number(b.getAttribute("data-suppr-ligne")), 1);
      sauver(); afficher(false);
      return;
    }
    if (b.hasAttribute("data-aller")) {
      var idx = indexDe(b.getAttribute("data-aller"));
      if (idx !== -1) { encouragement = ""; retourRecap = true; aller(idx); }
      return;
    }
    switch (action) {
      case "suivant":
        if (typeDe(ec) === "travaux" && valider() && conseilCoordination()) return;
        if (typeDe(ec) === "recap") {
          if (manquantes().length) {
            var bm2 = racine.querySelector(".q-manquantes");
            if (!bm2) { afficher(false); bm2 = racine.querySelector(".q-manquantes"); }
            if (bm2) { bm2.classList.add("est-signale"); bm2.scrollIntoView({ behavior: "smooth", block: "center" }); var h2 = bm2.querySelector("h2"); if (h2) h2.focus({ preventScroll: true }); }
            return;
          }
          if (valider()) envoyer(false);
          return;
        }
        if (valider()) suivant();
        break;
      case "retour": history.back(); break;
      case "continuer-quand-meme": R._conseilVu = true; sauver(); suivant(); break;
      case "reprendre":
        var s = lireSauvegarde();
        R = (s && s.R) || {};
        construireEcrans();
        var i = s && s.ecran ? indexDe(s.ecran) : 1;
        encouragement = "Bon retour. Vos réponses ont été conservées.";
        aller(i > 0 ? i : 1);
        break;
      case "recommencer":
        R = {}; PHOTOS.forEach(function (p) { URL.revokeObjectURL(p.url); }); PHOTOS = [];
        DB.vider(); try { localStorage.removeItem(CLE); } catch (e2) {}
        preselection();
        aller(1);
        break;
      case "annuler-sortie": sortie = null; afficher(true); break;
      case "ajouter-ligne":
        var M2 = R["mesures_" + ec.metier.id] || {};
        M2.lignes = M2.lignes || [];
        M2.lignes.push({});
        R["mesures_" + ec.metier.id] = M2;
        sauver(); afficher(false);
        var champs = racine.querySelectorAll(".q-mesures__ligne");
        var dernier = champs[champs.length - 1];
        if (dernier) { var premierChamp = dernier.querySelector("input"); if (premierChamp) premierChamp.focus(); }
        break;
      case "envoyer-sans-photos": envoyer(true); break;
      case "mesurer-plus-tard":
        motSuivant = "C'est noté. Continuez, tout est enregistré sur cet appareil : vous compléterez la mesure avant l'envoi.";
        suivant();
        break;
      case "voir-manquantes":
        var bm = racine.querySelector(".q-manquantes");
        if (bm) { bm.scrollIntoView({ behavior: "smooth", block: "center" }); var tm = bm.querySelector("h2"); if (tm) tm.focus({ preventScroll: true }); }
        break;
    }
  });

  var rafraichirResume = function () {
    var ancien = racine.querySelector(".q-resume");
    if (!ancien) return;
    var ouvert = ancien.querySelector("details").open;
    var nouveau = el(resumeProjet());
    nouveau.querySelector("details").open = ouvert;
    ancien.replaceWith(nouveau);
  };

  var ajouterPhotos = function (input) {
    var groupe = input.getAttribute("data-groupe");
    var fichiers = Array.prototype.slice.call(input.files || []);
    var place = C.photosMaximum - PHOTOS.length;
    if (fichiers.length > place) {
      alert("Maximum " + C.photosMaximum + " photos au total. Vous pourrez envoyer les autres par WhatsApp.");
      fichiers = fichiers.slice(0, Math.max(0, place));
    }
    if (!fichiers.length) return;
    var zone = input.closest(".q-ajout-photo");
    if (zone) zone.classList.add("est-en-cours");
    Promise.all(fichiers.map(function (f) {
      return compresser(f).then(function (blob) {
        var ph = { cle: groupe + "#" + Date.now() + "-" + Math.random().toString(36).slice(2, 7), groupe: groupe, blob: blob, ordre: Date.now() };
        ph.url = URL.createObjectURL(blob);
        PHOTOS.push(ph);
        return DB.mettre({ cle: ph.cle, groupe: ph.groupe, blob: ph.blob, ordre: ph.ordre });
      });
    })).then(function () { afficher(false); });
  };

  window.addEventListener("popstate", function (e) {
    var id = e.state && e.state.q;
    if (envoiEtat === "ok") return;
    construireEcrans();
    var i = id ? indexDe(id) : 0;
    if (sortie) { sortie = null; afficher(true); return; }
    encouragement = "";
    pos = i < 0 ? Math.max(0, pos - 1) : i;
    sauver();
    afficher(true);
  });

  var preselection = function () {
    var m = new URLSearchParams(location.search).get("travaux");
    var t = tableau(R.travaux);
    if (m && metierParId(m)) {
      if (t.indexOf(m) === -1) t.push(m);
    }
    // Préremplissage depuis la maison interactive ou une page prix (sessionStorage, le temps de la visite)
    var choix = PP && PP.lireChoix();
    if (choix && choix.parties && choix.date !== R.prixChoixDate && (!m || choix.parties.some(function (p) { return p.code === m; }))) {
      R.prixChoixDate = choix.date; // appliqué une seule fois : si le visiteur retire un travail ensuite, il ne revient pas
      R.prixQuantites = R.prixQuantites || {};
      choix.parties.forEach(function (p) {
        if (!p || !metierParId(p.code)) return;
        if (t.indexOf(p.code) === -1) t.push(p.code);
        if (Number(p.quantite) > 0) R.prixQuantites[p.code] = Number(p.quantite);
      });
    }
    if (t.length) R.travaux = t;
  };

  /* ---------------- Démarrage ---------------- */
  // Les prix se chargent en parallèle ; sans eux, le questionnaire fonctionne normalement.
  if (PP) PP.charger().then(function (d) { PRIX = d; if (ecrans[pos] && typeDe(ecrans[pos]) === "recap") afficher(false); }).catch(function () {});
  fetch("/donnees/questions.json", { cache: "no-cache" })
    .then(function (r) { return r.json(); })
    .then(function (cfg) {
      C = cfg;
      var s = lireSauvegarde();
      if (s && s.R) R = s.R;
      preselection();
      return DB.tout();
    })
    .then(function (liste) {
      (liste || []).sort(function (a, b) { return a.ordre - b.ordre; }).forEach(function (p) {
        p.url = URL.createObjectURL(p.blob);
        PHOTOS.push(p);
      });
      construireEcrans();
      pos = 0;
      try { history.replaceState({ q: "intro" }, "", location.pathname + location.search); } catch (e) {}
      afficher(false);
    })
    .catch(function () {
      racine.innerHTML = '<div class="q-ecran"><h1 class="q-titre">Le questionnaire ne s\'est pas chargé</h1><p class="q-aide">Rechargez la page, ou décrivez votre projet directement sur WhatsApp.</p></div>';
    });
})();
