/* =========================================================
   PILOTE TRAVAUX - main.js
   Navigation, menu mobile, apparition au scroll, emplacements photos,
   avis et réalisations (fichiers donnees/*.json), formulaire en étapes
   de la page coordination (Netlify Forms).
   La mesure des visites est dans mesure.js, seulement avec accord.
   ========================================================= */
(function () {
  "use strict";

  /* ---------- Navigation : ombre au scroll ---------- */
  var nav = document.getElementById("nav");
  if (nav) {
    var onScroll = function () { nav.classList.toggle("is-scrolled", window.scrollY > 10); };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* ---------- Menu mobile ---------- */
  var burger = document.getElementById("burger");
  var mobileMenu = document.getElementById("mobileMenu");
  if (burger && mobileMenu) {
    var toggleMenu = function (force) {
      var open = typeof force === "boolean" ? force : !mobileMenu.classList.contains("is-open");
      mobileMenu.classList.toggle("is-open", open);
      burger.setAttribute("aria-expanded", String(open));
    };
    burger.addEventListener("click", function () { toggleMenu(); });
    mobileMenu.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () { toggleMenu(false); });
    });
  }

  /* ---------- Apparition au scroll ---------- */
  var observer = null;
  if ("IntersectionObserver" in window) {
    observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { entry.target.classList.add("is-in"); observer.unobserve(entry.target); }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  }
  var reveler = function (racine) {
    (racine || document).querySelectorAll(".reveal:not(.is-in)").forEach(function (el) {
      if (observer) observer.observe(el); else el.classList.add("is-in");
    });
  };
  reveler();

  /* ---------- Emplacements photos : si la photo n'existe pas encore,
     on affiche le cadre "photo à ajouter" ---------- */
  document.querySelectorAll("[data-photo]").forEach(function (fig) {
    var img = fig.querySelector("img");
    if (!img) return;
    var manque = function () { fig.classList.add("sans-photo"); };
    img.addEventListener("error", manque);
    if (img.complete && img.naturalWidth === 0) manque();
  });

  /* ---------- Avis et réalisations (sections masquées tant que vides) ---------- */
  var echapper = function (t) {
    return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  };
  var charger = function (url, section, rendu) {
    if (!section || !window.fetch) return;
    fetch(url, { cache: "no-cache" })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (liste) {
        if (!Array.isArray(liste) || !liste.length) return;
        section.querySelector("[data-avis-liste], [data-galerie-liste]").innerHTML = liste.map(rendu).join("");
        section.hidden = false;
        reveler(section);
      })
      .catch(function () {});
  };
  var ETOILE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="m12 2 3 6.9 7.4.6-5.6 4.9 1.7 7.3L12 17.8l-6.5 3.9 1.7-7.3L1.6 9.5 9 8.9Z"/></svg>';
  charger("/donnees/avis.json", document.querySelector("[data-avis]"), function (a) {
    var note = Math.max(1, Math.min(5, Number(a.note) || 5));
    return '<article class="avis__carte reveal">' +
      '<div class="avis__etoiles" aria-label="' + note + ' sur 5">' + new Array(note + 1).join(ETOILE) + "</div>" +
      '<p class="avis__texte">' + echapper(a.texte) + "</p>" +
      '<p class="avis__auteur">' + echapper(a.auteur) + (a.commune ? ", " + echapper(a.commune) : "") + "</p>" +
      "</article>";
  });
  charger("/donnees/realisations.json", document.querySelector("[data-galerie]"), function (r) {
    return '<figure class="reveal"><img src="' + echapper(r.photo) + '" alt="' + echapper(r.legende) + '" loading="lazy" />' +
      (r.legende ? "<figcaption>" + echapper(r.legende) + "</figcaption>" : "") + "</figure>";
  });

  /* ---------- Bouton WhatsApp : se retire quand le clavier est ouvert ---------- */
  var wa = document.getElementById("waFab");
  if (wa) {
    // Seulement pour les champs qui ouvrent le clavier (pas les cases à cocher),
    // et réapparition différée pour ne jamais passer sous le doigt
    var clavier = function (t) {
      return t.tagName === "TEXTAREA" || t.tagName === "SELECT" ||
        (t.tagName === "INPUT" && /^(text|email|tel|number|url|search|date)$/.test(t.type));
    };
    var minuterie = null;
    document.addEventListener("focusin", function (e) {
      if (window.innerWidth < 761 && clavier(e.target)) { clearTimeout(minuterie); wa.classList.add("est-cache"); }
    });
    document.addEventListener("focusout", function () {
      clearTimeout(minuterie);
      minuterie = setTimeout(function () {
        if (!clavier(document.activeElement)) wa.classList.remove("est-cache");
      }, 600);
    });
    // Sur mobile, le bouton se retire aussi pendant qu'un formulaire est à l'écran
    var formulaires = document.querySelectorAll(".wizard");
    if ("IntersectionObserver" in window && formulaires.length) {
      new IntersectionObserver(function (entrees) {
        entrees.forEach(function (en) { wa.classList.toggle("sur-formulaire", en.isIntersecting); });
      }, { threshold: 0.05 }).observe(formulaires[0]);
    }
    // Sur mobile, il ne recouvre pas les deux cartes de choix de l'accueil
    var choix = document.querySelector(".portes");
    if ("IntersectionObserver" in window && choix) {
      wa.classList.add("sur-choix");
      new IntersectionObserver(function (entrees) {
        entrees.forEach(function (en) { wa.classList.toggle("sur-choix", en.isIntersecting); });
      }).observe(choix);
    }
  }

  /* ================= FORMULAIRE EN ÉTAPES (page coordination) ================= */
  var form = document.getElementById("prequalForm");
  if (form) {
    var panels = Array.prototype.slice.call(form.querySelectorAll(".step-panel"));
    var btnNext = document.getElementById("btnNext");
    var btnBack = document.getElementById("btnBack");
    var btnSubmit = document.getElementById("btnSubmit");
    var barFill = document.getElementById("barFill");
    var stepLabel = document.getElementById("stepLabel");
    var stepCurrent = document.getElementById("stepCurrent");
    var progress = document.getElementById("wizardProgress");
    var successBox = document.getElementById("wizardSuccess");
    var total = panels.length;
    var index = 0;

    var showStep = function (i, focusPanel) {
      index = Math.max(0, Math.min(i, total - 1));
      panels.forEach(function (p, n) { p.classList.toggle("is-active", n === index); });
      if (barFill) barFill.style.width = ((index + 1) / total) * 100 + "%";
      if (stepCurrent) stepCurrent.textContent = String(index + 1);
      if (stepLabel) stepLabel.textContent = panels[index].getAttribute("data-name") || "";
      btnBack.style.display = index === 0 ? "none" : "";
      var last = index === total - 1;
      btnNext.style.display = last ? "none" : "";
      btnSubmit.style.display = last ? "" : "none";
      if (focusPanel) {
        var legend = panels[index].querySelector("legend");
        if (legend) { legend.setAttribute("tabindex", "-1"); legend.focus(); }
        // On remonte au début du formulaire seulement s'il est sorti de l'écran
        var haut = form.closest(".wizard") ? form.closest(".wizard").getBoundingClientRect().top : 0;
        if (haut < 0) window.scrollBy(0, haut - 90);
      }
    };

    var validateStep = function () {
      var panel = panels[index];
      var errorEl = panel.querySelector("[data-error]");
      var ok = true;
      var names = {};
      panel.querySelectorAll('input[type="radio"]').forEach(function (r) {
        names[r.name] = names[r.name] || r.checked;
      });
      Object.keys(names).forEach(function (k) { if (!names[k]) ok = false; });
      // Groupes de cases à cocher obligatoires : au moins une
      panel.querySelectorAll("[data-groupe-requis]").forEach(function (g) {
        if (!g.querySelector("input:checked")) ok = false;
      });
      var consent = panel.querySelector('input[name="consentement"]');
      if (consent && !consent.checked) ok = false;
      panel.querySelectorAll("input.input, textarea.textarea, select.select").forEach(function (f) {
        if (f.hasAttribute("required") && !f.value.trim()) ok = false;
        if (f.type === "email" && f.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.value)) ok = false;
        if (f.pattern && f.value && !new RegExp("^(?:" + f.pattern + ")$").test(f.value)) ok = false;
      });
      if (errorEl && !errorEl.getAttribute("data-texte")) errorEl.setAttribute("data-texte", errorEl.textContent);
      if (errorEl) errorEl.textContent = errorEl.getAttribute("data-texte");
      // Option hors zone (ex. "Autre commune") : message poli, on ne continue pas
      panel.querySelectorAll("select").forEach(function (sel) {
        var o = sel.options[sel.selectedIndex];
        if (o && o.getAttribute("data-sortie")) { ok = false; if (errorEl) errorEl.textContent = o.getAttribute("data-sortie"); }
      });
      if (errorEl) errorEl.classList.toggle("is-visible", !ok);
      return ok;
    };

    btnNext.addEventListener("click", function () { if (validateStep()) showStep(index + 1, true); });
    btnBack.addEventListener("click", function () { showStep(index - 1, true); });
    form.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && e.target.tagName !== "TEXTAREA" && index < total - 1) {
        e.preventDefault();
        if (validateStep()) showStep(index + 1, true);
      }
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!validateStep()) return;
      var fd = new FormData(form);
      var data = {};
      fd.forEach(function (value, key) { data[key] = data[key] ? data[key] + ", " + value : value; });
      if (data.metiers) data.subject = "Coordination : " + data.metiers + " à " + (data.commune || "?");
      btnSubmit.disabled = true;
      btnSubmit.textContent = "Envoi en cours...";
      fetch("/", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: Object.keys(data).map(function (k) { return encodeURIComponent(k) + "=" + encodeURIComponent(data[k]); }).join("&")
      })
        .then(function (res) {
          if (!res.ok) throw new Error("Réseau");
          form.style.display = "none";
          if (progress) progress.style.display = "none";
          if (successBox) { successBox.classList.add("is-visible"); successBox.scrollIntoView({ behavior: "smooth", block: "center" }); }
        })
        .catch(function () {
          btnSubmit.disabled = false;
          btnSubmit.textContent = "Envoyer ma demande";
          var err = panels[index].querySelector("[data-error]");
          if (err) {
            err.textContent = "Un problème est survenu. Réessayez, ou écrivez sur WhatsApp au +32 472 11 51 76.";
            err.classList.add("is-visible");
          }
        });
    });
    showStep(0, false);
  }
})();

/* Fenêtre de choix à l'arrivée sur l'accueil (une seule fois) */
(function () {
  var d = document.getElementById("accueilChoix");
  if (!d || typeof d.showModal !== "function") return;
  var CLE = "pilote_accueil_vu";
  var vu = false;
  try { vu = localStorage.getItem(CLE) === "1"; } catch (e) {}
  if (vu || /[?&]choix=non/.test(location.search)) return;
  var noter = function () { try { localStorage.setItem(CLE, "1"); } catch (e) {} };
  setTimeout(function () { d.showModal(); }, 400);
  d.addEventListener("click", function (e) {
    if (e.target === d || e.target.closest("[data-fermer-choix]")) { noter(); d.close(); }
    var c = e.target.closest("[data-choix]");
    if (c) noter();
  });
  d.addEventListener("cancel", noter);
})();
