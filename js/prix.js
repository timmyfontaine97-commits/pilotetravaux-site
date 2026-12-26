/* =========================================================
   PILOTE TRAVAUX : ordres de grandeur de prix
   Source unique : /donnees/prix.json (à mettre à jour une fois par an).
   Ce fichier fait UN seul calcul de budget, utilisé partout :
   pages métier, maison interactive, page prix et questionnaire.
   ========================================================= */
(function () {
  "use strict";

  var URL_PRIX = "/donnees/prix.json";
  var CLE_CHOIX = "pilote-choix";
  var promesse = null;

  /* Libellé du curseur selon le type de travaux (sinon : selon l'unité) */
  var LIBELLES = {
    toiture: "Surface de la toiture",
    charpente: "Surface de la toiture",
    isolation: "Surface à isoler",
    facade: "Surface de façade",
    combles: "Surface des combles",
    extension: "Surface de l'extension",
    sols: "Surface du sol",
    peinture: "Surface à peindre, murs et plafonds",
    plafonnage: "Surface à plafonner",
    electricite: "Surface habitable de la maison",
    exterieur: "Surface de la terrasse ou de l'allée",
    jardin: "Surface du jardin",
    carport: "Surface de la pergola",
    chassis: "Nombre de fenêtres",
    cloture: "Longueur de clôture"
  };

  function charger() {
    if (!promesse) {
      promesse = fetch(URL_PRIX, { cache: "no-cache" }).then(function (r) {
        if (!r.ok) throw new Error("prix.json introuvable");
        return r.json();
      });
      promesse.catch(function () { promesse = null; });
    }
    return promesse;
  }

  function esc(t) {
    return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function euros(n) {
    return Math.round(n).toLocaleString("fr-BE") + " €";
  }

  function fourchette(bas, haut) {
    return Math.round(bas).toLocaleString("fr-BE") + " à " + euros(haut);
  }

  /* Arrondi lisible : un budget n'est jamais précis à l'euro près */
  function arrondi(n) {
    var pas = n < 2000 ? 50 : n < 20000 ? 100 : 500;
    return Math.max(pas, Math.round(n / pas) * pas);
  }

  function itemsDe(data, code) {
    return (data.items || []).filter(function (i) { return i.code === code; });
  }

  function principal(data, code) {
    var liste = itemsDe(data, code);
    for (var k = 0; k < liste.length; k++) if (liste[k].principal) return liste[k];
    return liste[0] || null;
  }

  function avecCurseur(item) {
    return !!(item && !item.surEtude && item.unite && item.unite !== "forfait" && item.max);
  }

  /* LE calcul : forfait = la fourchette telle quelle ; sinon quantité x fourchette */
  function estimer(item, quantite) {
    if (!item || item.surEtude || item.bas == null) return null;
    if (item.unite === "forfait") return { bas: item.bas, haut: item.haut, forfait: true };
    var q = Number(quantite);
    if (!(q > 0)) return null;
    return { bas: arrondi(item.bas * q), haut: arrondi(item.haut * q), quantite: q };
  }

  function uniteTexte(unite, q) {
    if (unite === "fenêtre") return q > 1 ? "fenêtres" : "fenêtre";
    if (unite === "mètre") return q > 1 ? "mètres" : "mètre";
    return unite || "";
  }

  function libelleCurseur(item) {
    var base = LIBELLES[item.code];
    if (!base) base = item.unite === "fenêtre" ? "Nombre de fenêtres" : item.unite === "mètre" ? "Longueur" : "Surface";
    if (item.unite === "m²") return base + " (m²)";
    if (item.unite === "mètre") return base + " (mètres)";
    return base;
  }

  /* ---------- Mémoire du choix du visiteur (reprise dans le questionnaire) ---------- */
  function lireChoix() {
    try { return JSON.parse(sessionStorage.getItem(CLE_CHOIX)) || null; } catch (e) { return null; }
  }
  function memoriser(parties, source) {
    try {
      sessionStorage.setItem(CLE_CHOIX, JSON.stringify({ parties: parties, source: source || "site", date: Date.now() }));
    } catch (e) {}
  }

  /* ---------- Rendu d'une carte d'ordre de grandeur ---------- */
  var compteur = 0;
  function carteHTML(data, item, options) {
    options = options || {};
    var h = '<article class="prix-carte">';
    h += '<h3 class="prix-carte__titre">' + esc(item.libelle) + "</h3>";
    if (item.surEtude) {
      h += '<p class="prix-carte__ordre prix-carte__ordre--etude">' + esc(data.surEtudeTexte || "Prix sur étude de votre projet") + "</p>";
      h += "</article>";
      return h;
    }
    h += '<p class="prix-carte__ordre">' + esc(item.ordre) + "</p>";
    if (options.curseur !== false && item.principal && avecCurseur(item)) {
      var id = "estim-" + item.code + "-" + (++compteur);
      var v = item.defaut || 1;
      h += '<div class="estim" data-estim data-code="' + esc(item.code) + '">' +
        '<label class="estim__label" for="' + id + '">' + esc(libelleCurseur(item)) + "</label>" +
        '<div class="estim__saisie">' +
        '<input type="range" id="' + id + '" min="1" max="' + item.max + '" step="1" value="' + v + '" data-estim-curseur />' +
        '<input type="number" inputmode="numeric" min="1" max="' + (item.max * 3) + '" step="1" value="' + v + '" aria-label="' + esc(libelleCurseur(item)) + ', valeur exacte" data-estim-nombre />' +
        "</div>" +
        '<p class="estim__aide">Une mesure approximative suffit. Déplacez le curseur ou tapez votre mesure.</p>' +
        '<p class="estim__resultat" aria-live="polite" aria-atomic="true" data-estim-resultat></p>' +
        '<p class="estim__note" data-estim-note hidden>PILOTE accompagne les projets à partir de 2&nbsp;000&nbsp;€. Pour un plus petit chantier, le plus simple est de contacter directement un artisan de votre commune.</p>' +
        "</div>";
    }
    if (options.avert !== false) h += '<p class="prix-avert">' + esc(data.avertissement) + "</p>";
    if (options.lien !== false) {
      h += '<a class="btn btn--primary btn--small prix-carte__lien" href="/trouver-un-artisan/?travaux=' + encodeURIComponent(item.code) + '" data-estim-lien data-code="' + esc(item.code) + '">Décrire ce projet' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>';
    }
    h += "</article>";
    return h;
  }

  /* ---------- Comportement des curseurs ---------- */
  function brancher(racine, data) {
    (racine || document).querySelectorAll("[data-estim]").forEach(function (bloc) {
      if (bloc.dataset.pret) return;
      bloc.dataset.pret = "1";
      var item = principal(data, bloc.dataset.code);
      var curseur = bloc.querySelector("[data-estim-curseur]");
      var nombre = bloc.querySelector("[data-estim-nombre]");
      var resultat = bloc.querySelector("[data-estim-resultat]");
      var note = bloc.querySelector("[data-estim-note]");
      var carte = bloc.closest(".prix-carte") || bloc.parentNode;
      var lien = carte.querySelector("[data-estim-lien]");

      function maj(q, depuis) {
        q = Math.max(1, Math.round(Number(q) || 1));
        if (depuis !== "curseur") curseur.value = Math.min(q, item.max);
        if (depuis !== "nombre") nombre.value = q;
        var u = uniteTexte(item.unite, q);
        curseur.setAttribute("aria-valuetext", q + " " + u);
        var e = estimer(item, q);
        resultat.innerHTML = "Budget estimé pour " + q + " " + esc(u) +
          (item.estimPrecision ? ", " + esc(item.estimPrecision) : "") +
          "&nbsp;: <strong>" + fourchette(e.bas, e.haut) + "</strong>";
        if (note) note.hidden = e.haut >= 2000;
        bloc.dataset.quantite = q;
      }
      curseur.addEventListener("input", function () { maj(curseur.value, "curseur"); });
      nombre.addEventListener("input", function () { if (nombre.value !== "") maj(nombre.value, "nombre"); });
      nombre.addEventListener("change", function () { maj(nombre.value, "nombre"); });
      maj(curseur.value);

      if (lien) lien.addEventListener("click", function () {
        memoriser([{ code: item.code, quantite: Number(bloc.dataset.quantite) || null, unite: item.unite }], "page");
      });
    });
    /* Liens sans curseur (forfaits) : on mémorise au moins le type de travaux */
    (racine || document).querySelectorAll("[data-estim-lien]").forEach(function (lien) {
      if (lien.dataset.pret) return;
      lien.dataset.pret = "1";
      if (lien.closest(".prix-carte") && lien.closest(".prix-carte").querySelector("[data-estim]")) return;
      lien.addEventListener("click", function () {
        memoriser([{ code: lien.dataset.code, quantite: null }], "page");
      });
    });
  }

  /* ---------- Blocs automatiques ----------
     <div data-prix-codes="toiture,charpente"> : toutes les lignes de ces codes
     <div data-prix-codes="facade|Isolation de façade avec crépi"> : une seule ligne */
  function initBlocs() {
    var blocs = document.querySelectorAll("[data-prix-codes]");
    if (!blocs.length) return;
    charger().then(function (data) {
      blocs.forEach(function (bloc) {
        var jetons = bloc.dataset.prixCodes.split(",").map(function (c) { return c.trim(); });
        var html = "";
        jetons.forEach(function (jeton) {
          var morceaux = jeton.split("|");
          itemsDe(data, morceaux[0]).forEach(function (item) {
            if (morceaux[1] && item.libelle !== morceaux[1]) return;
            html += carteHTML(data, item);
          });
        });
        if (html) { bloc.innerHTML = html; brancher(bloc, data); }
      });
    }).catch(function () { /* sans JSON, le texte écrit dans la page reste affiché */ });
  }

  window.PilotePrix = {
    charger: charger,
    itemsDe: itemsDe,
    principal: principal,
    estimer: estimer,
    avecCurseur: avecCurseur,
    euros: euros,
    fourchette: fourchette,
    uniteTexte: uniteTexte,
    libelleCurseur: libelleCurseur,
    carteHTML: carteHTML,
    brancher: brancher,
    lireChoix: lireChoix,
    memoriser: memoriser,
    esc: esc
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initBlocs);
  else initBlocs();
})();
