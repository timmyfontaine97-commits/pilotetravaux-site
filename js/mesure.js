/* =========================================================
   PILOTE TRAVAUX - mesure.js
   Google Analytics se charge seulement si le visiteur dit oui.
   Sans réponse, ou en cas de refus : aucun cookie de mesure.
   Le choix est gardé 6 mois, et peut être changé sur la page Cookies.
   ========================================================= */
(function () {
  "use strict";
  var CLE = "pilote_mesure";
  var SIX_MOIS = 1000 * 60 * 60 * 24 * 182;

  var lire = function () {
    try {
      var v = JSON.parse(localStorage.getItem(CLE));
      return v && Date.now() - v.date < SIX_MOIS ? v.choix : null;
    } catch (e) { return null; }
  };
  var ecrire = function (choix) {
    try { localStorage.setItem(CLE, JSON.stringify({ choix: choix, date: Date.now() })); } catch (e) {}
  };

  var charge = false;
  var charger = function () {
    if (charge) return;
    charge = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", "G-C06DWMGNNV");
    var s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtm.js?id=GTM-NFGP3X9S";
    document.head.appendChild(s);
  };

  var effacer = function () {
    var domaines = ["", "; domain=" + location.hostname, "; domain=." + location.hostname.replace(/^www\./, "")];
    document.cookie.split(";").forEach(function (c) {
      var nom = c.split("=")[0].trim();
      if (nom.indexOf("_ga") !== 0) return;
      domaines.forEach(function (d) { document.cookie = nom + "=; Max-Age=0; path=/" + d; });
    });
  };

  var bandeau = null;
  var fermer = function () {
    if (bandeau) { bandeau.remove(); bandeau = null; }
    document.body.classList.remove("mesure-ouverte");
  };
  var ouvrir = function () {
    if (bandeau) return;
    bandeau = document.createElement("section");
    bandeau.className = "cookie-banner mesure";
    bandeau.setAttribute("aria-label", "Votre accord pour compter les visites");
    bandeau.innerHTML =
      "<p><strong>On peut compter votre visite&nbsp;?</strong> Avec votre accord, Google Analytics montre à PILOTE quelles pages sont utiles. <a href=\"/cookies/\">En savoir plus</a></p>" +
      '<div class="cookie-actions"><button type="button" class="btn btn--ghost" data-mesure="non">Refuser</button>' +
      '<button type="button" class="btn btn--ghost" data-mesure="oui">Accepter</button></div>';
    bandeau.addEventListener("click", function (e) {
      var b = e.target.closest("[data-mesure]");
      if (!b) return;
      var choix = b.getAttribute("data-mesure");
      ecrire(choix);
      fermer();
      if (choix === "oui") charger();
      else { effacer(); if (charge) location.reload(); }
    });
    document.body.appendChild(bandeau);
    document.body.classList.add("mesure-ouverte");
    void bandeau.offsetWidth;
    bandeau.classList.add("is-visible");
  };

  var choix = lire();
  if (choix === "oui") charger();
  else {
    effacer(); // retire aussi les cookies déposés avant janvier 2027
    if (!choix) {
      // Rien à l'arrivée : la demande vient quand la personne commence à lire
      window.addEventListener("scroll", function surScroll() {
        if (window.scrollY < 200) return;
        window.removeEventListener("scroll", surScroll);
        ouvrir();
      }, { passive: true });
    }
  }

  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-mesure-choix]")) ouvrir();
  });
})();
