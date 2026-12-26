/* PILOTE TRAVAUX - formulaire "Rejoindre le réseau PILOTE" (Netlify Forms "artisan")
   Regroupe les cases cochées en une seule colonne, réduit le poids des photos,
   puis envoie et redirige vers la page de remerciement. */
(function () {
  "use strict";
  var form = document.getElementById("formArtisan");
  if (!form) return;
  form.setAttribute("novalidate", "");
  var erreur = document.getElementById("erreurArtisan");
  var bouton = document.getElementById("envoiArtisan");

  // Aperçu des photos choisies
  form.querySelectorAll(".photo-artisan input").forEach(function (inp) {
    inp.addEventListener("change", function () {
      var lab = inp.closest(".photo-artisan");
      if (inp.files && inp.files[0]) {
        lab.style.backgroundImage = "url(" + URL.createObjectURL(inp.files[0]) + ")";
        lab.classList.add("a-photo");
      } else { lab.style.backgroundImage = ""; lab.classList.remove("a-photo"); }
    });
  });

  var compresser = function (fichier) {
    return new Promise(function (ok) {
      var img = new Image();
      var url = URL.createObjectURL(fichier);
      img.onload = function () {
        var r = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
        var c = document.createElement("canvas");
        c.width = Math.round(img.naturalWidth * r); c.height = Math.round(img.naturalHeight * r);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { ok(b || fichier); }, "image/jpeg", 0.78);
      };
      img.onerror = function () { URL.revokeObjectURL(url); ok(fichier); };
      img.src = url;
    });
  };

  var valide = function () {
    var ok = true;
    form.querySelectorAll("[required]").forEach(function (f) {
      if (f.type === "radio") { if (!form.querySelector('input[name="' + f.name + '"]:checked')) ok = false; }
      else if (f.type === "checkbox") { if (!f.checked) ok = false; }
      else if (f.type === "file") { /* vérifié plus bas : au moins une photo */ }
      else if (!f.value.trim()) ok = false;
    });
    ["Métiers", "Zone"].forEach(function (n) {
      var coche = form.querySelector('input[type="checkbox"][name="' + n + '"]:checked');
      var autre = form.querySelector('input.input[name="' + n + '"]');
      if (!coche && !(autre && autre.value.trim())) ok = false;
    });
    // Au moins une photo de réalisation, quel que soit l'emplacement choisi
    var photos = Array.prototype.some.call(form.querySelectorAll('.photo-artisan input[type="file"]'), function (i) { return i.files && i.files.length > 0; });
    if (!photos) ok = false;
    var mail = form.querySelector('[name="E-mail"]').value;
    if (mail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) ok = false;
    return ok;
  };

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!valide()) { erreur.classList.add("is-visible"); erreur.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    erreur.classList.remove("is-visible");
    bouton.disabled = true;
    bouton.textContent = "Envoi en cours...";
    var source = new FormData(form);
    // Les champs gardent l'ordre du formulaire (même ordre que l'export CSV)
    var entrees = [];
    var position = {};
    source.forEach(function (v, k) {
      if (v instanceof File) { entrees.push({ k: k, f: v }); return; }
      if (k === "Métiers" || k === "Zone") {
        if (position[k] === undefined) { position[k] = entrees.length; entrees.push({ k: k, liste: [] }); }
        if (String(v).trim()) entrees[position[k]].liste.push(v);
        return;
      }
      entrees.push({ k: k, v: k === "subject" ? "Nouvelle inscription artisan : " + (source.get("Artisan") || "") : v });
    });
    var fd = new FormData();
    Promise.all(entrees.map(function (x) { return x.f && x.f.size ? compresser(x.f).then(function (b) { x.b = b; }) : null; }))
      .then(function () {
        entrees.forEach(function (x) {
          if (x.f) { if (x.b) fd.append(x.k, x.b, x.k.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, "-").toLowerCase() + ".jpg"); }
          else if (x.liste) fd.append(x.k, x.liste.join(", "));
          else fd.append(x.k, x.v);
        });
      })
      .then(function () { return fetch("/", { method: "POST", body: fd }); })
      .then(function (r) {
        if (!r.ok) throw new Error("Réponse " + r.status);
        window.location.href = "/artisans/merci/";
      })
      .catch(function () {
        bouton.disabled = false;
        bouton.textContent = "Réessayer l'envoi";
        erreur.textContent = "L'envoi n'a pas abouti. Vérifiez votre connexion et réessayez, ou écrivez sur WhatsApp au +32 472 11 51 76.";
        erreur.classList.add("is-visible");
      });
  });
})();

/* Calculateur de commission (taux par tranche, comme l'impôt) */
(function () {
  "use strict";
  var bloc = document.querySelector("[data-commission]");
  if (!bloc) return;
  var champ = bloc.querySelector("input");
  var sortie = bloc.querySelector("#resultatCommission");
  var TRANCHES = [
    { jusqua: 20000, std: 0.03, label: 0.025 },
    { jusqua: 50000, std: 0.02, label: 0.0175 },
    { jusqua: Infinity, std: 0.01, label: 0.01 }
  ];
  var euros = function (n) { return Math.round(n).toLocaleString("fr-BE").replace(/\s/g, "\u00a0") + "\u00a0€"; };
  var calcul = function (montant, cle) {
    var total = 0, bas = 0;
    TRANCHES.forEach(function (t) {
      if (montant > bas) total += (Math.min(montant, t.jusqua) - bas) * t[cle];
      bas = t.jusqua;
    });
    return total;
  };
  var maj = function () {
    var m = parseFloat(String(champ.value).replace(/[^\d,.]/g, "").replace(",", "."));
    if (!(m > 0)) { sortie.textContent = "Indiquez le montant du devis signé."; return; }
    sortie.innerHTML = "Taux standard\u00a0: <strong>" + euros(calcul(m, "std")) + "</strong><br />Artisan PILOTE\u00a0: <strong>" + euros(calcul(m, "label")) + "</strong>";
  };
  champ.addEventListener("input", maj);
  maj();
})();
