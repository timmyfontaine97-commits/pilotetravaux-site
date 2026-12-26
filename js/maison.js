/* =========================================================
   PILOTE TRAVAUX : la maison interactive (section #metiers de l'accueil)
   - se dessine au trait à son arrivée à l'écran, puis s'éclaire ;
   - on choisit une partie : la vue zoome, l'ordre de grandeur s'affiche
     avec le curseur de budget (calcul commun : js/prix.js) ;
   - à partir de 3 parties, la coordination est proposée ;
   - en hiver : neige et message chauffage / isolation.
   Accessible : liste de boutons équivalente, Échap pour revenir,
   animations coupées si "réduire les animations" est demandé.
   ========================================================= */
(function () {
  "use strict";

  var racine = document.querySelector("[data-maison]");
  if (!racine || !window.PilotePrix) return;
  var P = window.PilotePrix;

  var svg = racine.querySelector(".maison__svg");
  var panneau = racine.querySelector("[data-maison-panneau]");
  var resume = racine.querySelector("[data-maison-resume]");
  var btnVue = racine.querySelector("[data-maison-vue]");
  var bandeau = racine.querySelector("[data-maison-saison]");
  var reduit = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Les parties de la maison : code du questionnaire, nom, aide, cadrage du zoom [x, y, largeur, hauteur] */
  var PARTIES = {
    toiture:   { nom: "Toiture", aide: "Couverture, gouttières, fenêtres de toit.", vue: [150, 40, 460, 322] },
    solaire:   { nom: "Panneaux solaires", aide: "Panneaux photovoltaïques sur votre toit.", vue: [360, 50, 260, 182] },
    isolation: { nom: "Isolation des combles", aide: "Isolation de la toiture ou du plancher des combles.", vue: [190, 60, 380, 266] },
    chassis:   { nom: "Châssis et fenêtres", aide: "Fenêtres, portes-fenêtres, baies vitrées.", vue: [160, 140, 440, 308] },
    facade:    { nom: "Façade", aide: "Isolation, crépi, peinture ou rejointoyage.", vue: [140, 150, 480, 336] },
    sdb:       { nom: "Salle de bain", aide: "Douche, baignoire, meuble lavabo, carrelage.", vue: [180, 180, 220, 154] },
    peinture:  { nom: "Peinture", aide: "Murs et plafonds, papier peint.", vue: [330, 170, 240, 168] },
    cuisine:   { nom: "Cuisine", aide: "Cuisine équipée, posée.", vue: [185, 310, 230, 161] },
    sols:      { nom: "Sols", aide: "Carrelage ou parquet.", vue: [345, 305, 240, 168] },
    pac:       { nom: "Pompe à chaleur", aide: "Pompe à chaleur air-eau pour chauffer la maison.", vue: [60, 360, 190, 133] },
    exterieur: { nom: "Terrasse et allée", aide: "Terrasse en bois, composite ou dalles, allée.", vue: [540, 360, 210, 147] },
    cloture:   { nom: "Clôture", aide: "Clôture et portail.", vue: [630, 360, 170, 119] },
    jardin:    { nom: "Jardin", aide: "Aménagement du jardin, plantations.", vue: [0, 270, 300, 210] }
  };
  var ORDRE = ["toiture", "solaire", "isolation", "chassis", "facade", "sdb", "peinture", "cuisine", "sols", "pac", "exterieur", "cloture", "jardin"];
  var VUE_GLOBALE = [0, 0, 800, 560];

  var data = null;          // prix.json
  var choisies = [];        // parties ajoutées au projet
  var quantites = {};       // mesure donnée pour chaque partie
  var active = null;        // partie affichée en détail
  var vue = VUE_GLOBALE.slice();
  var animZoom = null;

  /* ---------- Saison ---------- */
  var forcee = new URLSearchParams(location.search).get("saison");
  var mois = new Date().getMonth();
  var hiver = forcee ? forcee === "hiver" : (mois === 11 || mois === 0 || mois === 1);
  if (hiver) {
    racine.classList.add("maison--hiver");
    if (bandeau) bandeau.hidden = false;
    creerFlocons();
  }

  function creerFlocons() {
    var g = svg.querySelector("[data-maison-flocons]");
    if (!g) return;
    var ns = "http://www.w3.org/2000/svg";
    for (var i = 0; i < 26; i++) {
      var c = document.createElementNS(ns, "circle");
      var duree = 7 + Math.random() * 6;
      c.setAttribute("cx", (Math.random() * 800).toFixed(0));
      c.setAttribute("cy", reduit ? (20 + Math.random() * 430).toFixed(0) : (-10 - Math.random() * 20).toFixed(0));
      c.setAttribute("r", (1.4 + Math.random() * 1.8).toFixed(1));
      if (!reduit) {
        c.style.animationDuration = duree.toFixed(1) + "s";
        c.style.animationDelay = (-Math.random() * duree).toFixed(1) + "s";
      }
      g.appendChild(c);
    }
  }

  /* ---------- Dessin au trait, puis la maison s'éclaire ---------- */
  function eclairer() {
    racine.classList.remove("maison--prepa", "maison--trace");
    racine.classList.add("maison--eclairee");
  }
  if (!reduit && "IntersectionObserver" in window) {
    svg.querySelectorAll("rect, path, polygon, circle, ellipse, line").forEach(function (el) {
      if (!el.closest("defs")) el.setAttribute("pathLength", "1");
    });
    racine.classList.add("maison--prepa");
    var obs = new IntersectionObserver(function (entrees) {
      if (!entrees[0].isIntersecting) return;
      obs.disconnect();
      setTimeout(function () {
        racine.classList.add("maison--trace");
        setTimeout(eclairer, 2300);
      }, 40);
    }, { threshold: 0.25 });
    obs.observe(svg);
  } else {
    eclairer();
  }

  /* ---------- Zoom (animation de la vue du dessin) ---------- */
  function appliquerVue(v) {
    vue = v;
    svg.setAttribute("viewBox", v.map(function (n) { return n.toFixed(1); }).join(" "));
  }
  function zoomer(cible) {
    if (animZoom) cancelAnimationFrame(animZoom);
    if (reduit) { appliquerVue(cible.slice()); return; }
    var depart = vue.slice();
    var t0 = null;
    var duree = 650;
    function pas(t) {
      if (t0 === null) t0 = t;
      var k = Math.min(1, (t - t0) / duree);
      var e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      appliquerVue(depart.map(function (d, i) { return d + (cible[i] - d) * e; }));
      if (k < 1) animZoom = requestAnimationFrame(pas);
    }
    animZoom = requestAnimationFrame(pas);
  }

  /* ---------- État visuel des zones ---------- */
  function majZones() {
    svg.querySelectorAll("[data-partie]").forEach(function (z) {
      var cle = z.getAttribute("data-partie");
      z.classList.toggle("is-choisie", choisies.indexOf(cle) !== -1);
      z.classList.toggle("is-active", cle === active);
    });
    racine.classList.toggle("est-zoomee", !!active);
    if (btnVue) btnVue.hidden = !active;
  }

  /* ---------- Panneau : liste des parties ---------- */
  function afficherIntro(focusSur) {
    var h = '<h3 class="maison__titre">Touchez une partie de la maison</h3>' +
      '<p class="maison__aide">Vous verrez un ordre de grandeur de prix et pourrez estimer votre budget avec vos mesures.</p>' +
      '<div class="maison__puces" role="group" aria-label="Parties de la maison">';
    ORDRE.forEach(function (cle) {
      var on = choisies.indexOf(cle) !== -1;
      h += '<button type="button" class="maison__puce" data-maison-aller="' + cle + '" aria-pressed="' + on + '">' + P.esc(PARTIES[cle].nom) + "</button>";
    });
    h += "</div>";
    panneau.innerHTML = h;
    if (focusSur) {
      var b = panneau.querySelector('[data-maison-aller="' + focusSur + '"]');
      if (b) b.focus({ preventScroll: true });
    }
  }

  /* ---------- Panneau : fiche d'une partie ---------- */
  function afficherFiche(cle, viaClavier) {
    var partie = PARTIES[cle];
    var principal = P.principal(data, cle);
    var autres = P.itemsDe(data, cle).filter(function (i) { return i !== principal && !i.surEtude; });
    var h = '<button type="button" class="maison__retour" data-maison-retour>' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>Toutes les parties</button>' +
      '<p class="maison__surtitre">Partie choisie</p>' +
      '<h3 class="maison__titre" tabindex="-1" data-maison-titre>' + P.esc(partie.nom) + "</h3>" +
      '<p class="maison__aide">' + P.esc(partie.aide) + "</p>";
    if (principal) h += P.carteHTML(data, principal, { lien: false, avert: false });
    if (autres.length) {
      h += '<ul class="maison__autres">';
      autres.forEach(function (i) { h += "<li><strong>" + P.esc(i.libelle) + "</strong>&nbsp;: " + P.esc(i.ordre) + "</li>"; });
      h += "</ul>";
    }
    h += '<p class="prix-avert">' + P.esc(data.avertissement) + "</p>" +
      '<div class="maison__actions">' +
      '<a class="btn btn--primary" href="/trouver-un-artisan/?travaux=' + cle + '" data-maison-go="' + cle + '">Décrire ce projet' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>' +
      '<button type="button" class="btn btn--ghost" data-maison-retour>Ajouter une autre partie</button>' +
      "</div>" +
      '<button type="button" class="q-lien maison__retirer" data-maison-retirer="' + cle + '">Retirer de mon projet</button>';
    panneau.innerHTML = h;

    P.brancher(panneau, data);
    var bloc = panneau.querySelector("[data-estim]");
    if (bloc) {
      var nombre = bloc.querySelector("[data-estim-nombre]");
      if (quantites[cle]) { nombre.value = quantites[cle]; nombre.dispatchEvent(new Event("change")); }
      quantites[cle] = Number(bloc.dataset.quantite) || null;
    }
    var titre = panneau.querySelector("[data-maison-titre]");
    if (viaClavier) titre.focus({ preventScroll: true });
    if (window.innerWidth < 900) {
      titre.scrollIntoView({ block: "nearest", behavior: reduit ? "auto" : "smooth" });
    }
  }

  /* ---------- Résumé du projet ---------- */
  function estimationDe(cle) {
    return P.estimer(P.principal(data, cle), quantites[cle]);
  }
  function majResume() {
    if (!choisies.length) { resume.hidden = true; resume.innerHTML = ""; return; }
    var total = { bas: 0, haut: 0 };
    var complet = true;
    var h = '<p class="maison-resume__titre" aria-live="polite">Votre projet&nbsp;: ' + choisies.length + (choisies.length > 1 ? " parties" : " partie") + "</p><ul>";
    choisies.forEach(function (cle) {
      var e = estimationDe(cle);
      if (e) { total.bas += e.bas; total.haut += e.haut; } else complet = false;
      h += '<li><button type="button" class="maison-resume__partie" data-maison-aller="' + cle + '">' + P.esc(PARTIES[cle].nom) + "</button>" +
        "<span>" + (e ? P.fourchette(e.bas, e.haut) : "à préciser") + "</span></li>";
    });
    h += "</ul>";
    if (choisies.length > 1 && complet) {
      h += '<p class="maison-resume__total">Budget total estimé&nbsp;: <strong>' + P.fourchette(total.bas, total.haut) + "</strong></p>";
    }
    h += '<p class="prix-avert">' + P.esc(data.avertissement) + "</p>";
    if (choisies.length >= 3) {
      h += '<div class="maison-coordination">' +
        "<h4>Votre projet touche plusieurs métiers</h4>" +
        "<p>La coordination de chantier peut vous faire gagner du temps&nbsp;: PILOTE organise les artisans pour que tout s'enchaîne. Forfait annoncé à l'avance, 350&nbsp;€ + 250&nbsp;€ par corps de métier (850&nbsp;€ pour 2 métiers, 1&nbsp;100&nbsp;€ pour 3). La visite technique (150 ou 250&nbsp;€) est déduite du forfait.</p>" +
        '<a class="btn btn--ghost btn--small" href="/coordination/">Découvrir la coordination</a>' +
        "</div>";
    }
    var premiere = active || choisies[0];
    h += '<a class="btn btn--primary btn--block" href="/trouver-un-artisan/?travaux=' + premiere + '" data-maison-go="' + premiere + '">' +
      (choisies.length > 1 ? "Décrire tout mon projet (gratuit)" : "Décrire mon projet (gratuit)") + "</a>";
    resume.innerHTML = h;
    resume.hidden = false;
  }

  /* ---------- Mémoire pour le questionnaire (sessionStorage) ---------- */
  function sauver(enTete) {
    var ordre = choisies.slice();
    if (enTete && ordre.indexOf(enTete) > 0) { ordre.splice(ordre.indexOf(enTete), 1); ordre.unshift(enTete); }
    P.memoriser(ordre.map(function (cle) {
      var it = P.principal(data, cle);
      return { code: cle, quantite: quantites[cle] || null, unite: it ? it.unite : null };
    }), "maison");
  }
  function restaurer() {
    var c = P.lireChoix();
    if (!c || c.source !== "maison" || !c.parties) return;
    c.parties.forEach(function (p) {
      if (PARTIES[p.code] && choisies.indexOf(p.code) === -1) {
        choisies.push(p.code);
        if (p.quantite) quantites[p.code] = p.quantite;
      }
    });
  }

  /* ---------- Actions ---------- */
  function choisir(cle, viaClavier) {
    if (!PARTIES[cle]) return;
    if (!data) { location.href = "/trouver-un-artisan/?travaux=" + cle; return; }
    if (choisies.indexOf(cle) === -1) choisies.push(cle);
    active = cle;
    majZones();
    zoomer(PARTIES[cle].vue);
    afficherFiche(cle, viaClavier);
    sauver();
    majResume();
  }
  function retourVue(viaClavier) {
    var precedente = active;
    active = null;
    majZones();
    zoomer(VUE_GLOBALE);
    afficherIntro(viaClavier ? precedente : null);
  }
  function retirer(cle) {
    choisies = choisies.filter(function (c) { return c !== cle; });
    delete quantites[cle];
    sauver();
    majResume();
    retourVue(true);
  }

  /* Clic ou toucher sur le dessin */
  svg.addEventListener("click", function (e) {
    var z = e.target.closest("[data-partie]");
    if (z) choisir(z.getAttribute("data-partie"), false);
  });

  /* Boutons du panneau, du résumé et du bandeau d'hiver (délégation) */
  racine.addEventListener("click", function (e) {
    var aller = e.target.closest("[data-maison-aller]");
    // Depuis un bouton (clavier, souris ou lecteur d'écran) : le focus suit, pour que le contenu soit annoncé
    if (aller) { choisir(aller.getAttribute("data-maison-aller"), true); return; }
    if (e.target.closest("[data-maison-retour]") || e.target.closest("[data-maison-vue]")) { retourVue(true); return; }
    var ret = e.target.closest("[data-maison-retirer]");
    if (ret) { retirer(ret.getAttribute("data-maison-retirer")); return; }
    var go = e.target.closest("[data-maison-go]");
    if (go) sauver(go.getAttribute("data-maison-go"));
  });

  /* Le curseur de budget met à jour le résumé */
  panneau.addEventListener("input", function (e) {
    if (!active || !e.target.closest("[data-estim]")) return;
    var bloc = e.target.closest("[data-estim]");
    quantites[active] = Number(bloc.dataset.quantite) || null;
    sauver();
    majResume();
  });
  panneau.addEventListener("change", function (e) {
    if (!active || !e.target.closest("[data-estim]")) return;
    quantites[active] = Number(e.target.closest("[data-estim]").dataset.quantite) || null;
    sauver();
    majResume();
  });

  /* Échap : revenir à la vue d'ensemble */
  racine.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && active) { e.preventDefault(); retourVue(true); }
  });

  /* ---------- Démarrage ---------- */
  P.charger().then(function (d) {
    data = d;
    restaurer();
    majZones();
    afficherIntro();
    majResume();
  }).catch(function () {
    /* Sans les prix : chaque partie mène directement au questionnaire */
    afficherIntro();
  });
})();
