/* PILOTE TRAVAUX - pictogrammes du questionnaire (dessins au trait, style plan) */
(function () {
  "use strict";
  var s = function (vb, corps) {
    return '<svg viewBox="' + vb + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + corps + "</svg>";
  };
  var m = function (corps) { return s("0 0 48 48", corps); };

  // Icônes des métiers (cartes de choix des travaux)
  var metier = {
    sdb: m('<path d="M6 24h36v6a8 8 0 0 1-8 8H14a8 8 0 0 1-8-8Z"/><path d="M12 24V10a4 4 0 0 1 8 0"/><path d="M14 38l-2 4M34 38l2 4"/>'),
    cuisine: m('<rect x="6" y="20" width="36" height="20" rx="1"/><path d="M6 28h36M18 20v20M30 20v20"/><path d="M12 8h12v6H12zM18 14v6"/><circle cx="34" cy="12" r="3"/>'),
    toiture: m('<path d="M4 26 24 8l20 18"/><path d="M10 21v19h28V21"/><path d="M33 12V7h4v9"/>'),
    facade: m('<rect x="8" y="10" width="32" height="30"/><path d="M8 16h32M16 22h6v6h-6zM26 22h6v6h-6zM20 40v-8h8v8"/>'),
    isolation: m('<path d="M6 10h36M6 38h36"/><path d="M6 24c4-8 8-8 12 0s8 8 12 0 8-8 12 0"/>'),
    chassis: m('<rect x="10" y="6" width="28" height="36" rx="1"/><path d="M24 6v36M10 24h28"/><path d="M20 21v6"/>'),
    solaire: m('<path d="M8 34 14 14h26l-6 20Z"/><path d="M11 24h26M24 14l-3 20M32 14l-3 20M17 14l-3 20"/><path d="M24 38v4M18 42h12"/>'),
    pac: m('<rect x="6" y="12" width="36" height="26" rx="2"/><circle cx="18" cy="25" r="7"/><path d="M18 18v14M11 25h14"/><path d="M31 18h6M31 24h6M31 30h6"/>'),
    clim: m('<rect x="6" y="10" width="36" height="14" rx="2"/><path d="M10 19h28"/><path d="M16 30c0 4-3 4-3 8M24 30c0 4-3 4-3 8M32 30c0 4-3 4-3 8"/>'),
    electricite: m('<path d="M27 4 12 27h11l-3 17 16-24H25Z"/>'),
    sols: m('<path d="M4 40 14 20h20l10 20Z"/><path d="M9 30h30M19 20l-4 20M29 20l4 20"/>'),
    peinture: m('<rect x="8" y="6" width="28" height="12" rx="2"/><path d="M36 12h4v10H24v6"/><rect x="21" y="28" width="6" height="14" rx="1"/>'),
    extension: m('<path d="M4 24 18 12l14 12"/><path d="M8 21v19h20V21"/><path d="M28 28h14v12H28" stroke-dasharray="3 3"/>'),
    exterieur: m('<path d="M4 40h40"/><path d="M14 40V26"/><circle cx="14" cy="20" r="8"/><path d="M26 40v-8h14v8M24 32h18"/>'),
    plomberie: m('<path d="M8 14h14v8h12a6 6 0 0 1 6 6v8"/><path d="M8 10v8M36 36h8"/><path d="M40 40v4"/>'),
    menuiserie: m('<path d="M8 42V8h14v34"/><path d="M22 42h8v-8h6v-8h6"/><circle cx="18" cy="26" r="1.5"/>'),
    humidite: m('<path d="M24 6s12 13 12 21a12 12 0 0 1-24 0c0-8 12-21 12-21Z"/><path d="M18 28a6 6 0 0 0 6 6"/>'),
    ventilation: m('<circle cx="24" cy="24" r="18"/><circle cx="24" cy="24" r="3"/><path d="M24 21c0-8 8-10 10-6M27 25c7 4 5 12 1 12M21 25c-7 4-9-4-6-7"/>'),
    poele: m('<rect x="12" y="16" width="24" height="22" rx="2"/><path d="M20 4v12M12 38l-2 6M36 38l2 6"/><path d="M24 34c-4 0-5-3-3-6 1 2 2 2 3 0 2 2 3 6 0 6Z"/>'),
    borne: m('<rect x="12" y="6" width="16" height="36" rx="2"/><path d="M28 16h6a4 4 0 0 1 4 4v12a3 3 0 0 0 6 0V22"/><path d="M21 14l-4 8h6l-4 8"/>'),
    egouttage: m('<path d="M4 16h40"/><path d="M10 16v10a6 6 0 0 0 6 6h22v10"/><path d="M32 42h12"/>'),
    carport: m('<path d="M4 16h40l-4-6H8Z"/><path d="M8 16v26M40 16v26"/><path d="M14 36h20l-3-8H17Z"/>'),
    demolition: m('<path d="M30 6l12 12-6 6-12-12Z"/><path d="M27 21 8 40"/><path d="M6 42h14"/>'),
    alarme: m('<path d="M24 4 8 10v12c0 10 7 17 16 20 9-3 16-10 16-20V10Z"/><path d="M24 18v8M24 31v1"/>'),
    adaptation: m('<circle cx="20" cy="8" r="3"/><path d="M20 12v14h12l4 10"/><path d="M20 18h10"/><path d="M14 22a10 10 0 1 0 14 14"/>'),
    autre: m('<circle cx="24" cy="24" r="17"/><path d="M24 16v16M16 24h16"/>'),
    renovation_complete: m('<path d="M4 24 24 6l20 18"/><path d="M9 20v20h30V20"/><path d="M15 40V28h8v12M28 28h6v6h-6z"/><path d="M33 6l4 4-8 8"/>'),
    combles: m('<path d="M4 40 24 8l20 32Z"/><path d="M12 28h24"/><path d="M18 40v-6h12v6"/><path d="M21 20h6v4h-6z"/>'),
    cave_garage: m('<path d="M4 18 24 6l20 12v24H4Z"/><path d="M10 42V24h28v18"/><path d="M10 30h28M10 36h28"/>'),
    plafonnage: m('<path d="M6 8h36"/><path d="M10 30l18-18 6 6-18 18H10Z"/><path d="M24 16l6 6"/><path d="M6 42h20"/>'),
    chauffage: m('<path d="M8 12v26M40 12v26"/><path d="M14 14v22M20 14v22M26 14v22M32 14v22"/><path d="M8 18h32M8 32h32"/><path d="M12 38v4M36 38v4"/>'),
    citerne: m('<rect x="6" y="16" width="36" height="20" rx="10"/><path d="M20 16v-6h8v6"/><path d="M4 40h40"/><path d="M14 26h20" stroke-dasharray="3 3"/>'),
    maconnerie: m('<path d="M4 14h40v26H4Z"/><path d="M4 23h40M4 32h40"/><path d="M16 14v9M32 14v9M10 23v9M24 23v9M38 23v9M16 32v8M32 32v8"/>'),
    charpente: m('<path d="M4 34 24 10l20 24"/><path d="M8 34h32"/><path d="M24 10v24M16 34l8-14 8 14"/>'),
    amiante: m('<path d="M24 5 44 40H4Z"/><path d="M24 18v10M24 33v1"/>'),
    vitrerie: m('<rect x="8" y="6" width="32" height="36" rx="1"/><path d="M14 18l8-8M14 28l18-18M24 32l10-10"/>'),
    protection_solaire: m('<path d="M6 8h36v8H6Z"/><path d="M10 16v20h28V16"/><path d="M10 22h28M10 28h28"/><path d="M38 16v10"/>'),
    nettoyage: m('<path d="M30 4v10"/><rect x="24" y="14" width="12" height="8" rx="1"/><path d="M26 22l-4 20h16l-4-20"/><path d="M6 18c2 0 4 2 4 4M6 28h8M8 36c2-1 4-3 4-6"/>'),
    jardin: m('<path d="M4 40h40"/><path d="M24 40V18"/><path d="M24 26c-8 0-12-6-12-12 8 0 12 6 12 12Z"/><path d="M24 22c6 0 10-5 10-10-6 0-10 5-10 10Z"/>'),
    arbres: m('<path d="M20 42V26"/><path d="M20 6 8 26h24Z"/><path d="M28 42h16"/><path d="M36 42c0-6 2-10 4-12"/><path d="M30 36l6-4"/>'),
    cloture: m('<path d="M8 42V12l3-4 3 4v30M22 42V12l3-4 3 4v30M36 42V12l3-4 3 4v30"/><path d="M4 18h40M4 34h40"/>'),
    piscine: m('<path d="M4 30c4 0 4 3 8 3s4-3 8-3 4 3 8 3 4-3 8-3 4 3 8 3"/><path d="M4 38c4 0 4 3 8 3s4-3 8-3 4 3 8 3 4-3 8-3 4 3 8 3"/><path d="M14 30V10a4 4 0 0 1 8 0M30 30V10a4 4 0 0 1 8 0M14 16h16M14 23h16"/>'),
    ferronnerie: m('<path d="M4 12h40M4 40h40"/><path d="M10 12v28M38 12v28"/><path d="M17 12v28M24 12v28M31 12v28"/><circle cx="24" cy="26" r="4"/>'),
  };

  // Aides visuelles pour cadrer les photos
  var p = function (corps) { return s("0 0 64 48", '<rect x="2" y="2" width="60" height="44" rx="4" stroke-dasharray="4 3" opacity=".45"/>' + corps); };
  var photo = {
    porte: p('<path d="M14 40V10h14v30"/><circle cx="25" cy="26" r="1.2"/><path d="M34 40V18l16-6v28"/><path d="M8 40h50"/>'),
    mur: p('<rect x="12" y="8" width="40" height="32"/><path d="M12 40l-6 4M52 40l6 4"/><path d="M28 22h8v10h-8z"/>'),
    sol: p('<path d="M6 40 18 22h28l12 18Z"/><path d="M12 31h40M25 22l-4 18M39 22l4 18"/>'),
    plafond: p('<path d="M6 8 18 24h28L58 8Z"/><path d="M12 16h40"/><circle cx="32" cy="18" r="3"/>'),
    eau: p('<path d="M16 10h32v10H16z"/><path d="M26 20v12h-6M38 20v8a4 4 0 0 0 4 4h4"/><circle cx="20" cy="36" r="2"/><circle cx="46" cy="36" r="2"/>'),
    piece: p('<path d="M8 40 18 30V10l-10-6M56 40 46 30V10l10-6M18 30h28M18 10h28"/><path d="M27 30V18h10v12"/>'),
    plan: p('<rect x="12" y="8" width="40" height="32"/><path d="M12 22h18v18M30 8v8M42 22v18"/>'),
    toit: p('<path d="M6 30 32 10l26 20"/><path d="M12 26v14h40V26"/><path d="M20 22l24 0" opacity=".5"/>'),
    combles: p('<path d="M6 40 32 8l26 32Z"/><path d="M14 30h36M20 22h24" stroke-dasharray="3 3"/>'),
    facade: p('<rect x="14" y="10" width="36" height="30"/><path d="M20 16h8v8h-8zM36 16h8v8h-8zM28 40v-10h8v10"/><path d="M4 40h56"/>'),
    fissure: p('<rect x="10" y="8" width="44" height="32"/><path d="M24 8l4 8-4 6 6 6-3 12"/><circle cx="42" cy="30" r="4"/>'),
    isolant: p('<path d="M8 12h48M8 36h48"/><path d="M8 24c4-6 8-6 12 0s8 6 12 0 8-6 12 0 8 6 12 0"/>'),
    fenetre: p('<rect x="18" y="8" width="28" height="32"/><path d="M32 8v32M18 24h28"/><path d="M14 40h36"/>'),
    compteur: p('<rect x="20" y="6" width="24" height="36" rx="2"/><rect x="25" y="12" width="14" height="7"/><path d="M27 28h10M27 34h10"/>'),
    tableau: p('<rect x="14" y="6" width="36" height="36" rx="2"/><path d="M20 14h24M20 24h24M20 34h24"/><path d="M24 11v6M30 11v6M36 21v6M26 31v6"/>'),
    document: p('<path d="M20 6h18l8 8v28H20Z"/><path d="M38 6v8h8M25 22h16M25 28h16M25 34h10"/>'),
    chaudiere: p('<rect x="20" y="6" width="24" height="32" rx="2"/><path d="M26 38v6M38 38v6"/><circle cx="32" cy="16" r="4"/><path d="M26 28h12"/>'),
    radiateur: p('<path d="M14 14v22M22 14v22M30 14v22M38 14v22M46 14v22"/><path d="M12 18h36M12 32h36"/>'),
    exterieur: p('<path d="M4 40h56"/><path d="M8 40V22l12-10 12 10v18"/><path d="M40 40V28"/><circle cx="40" cy="22" r="7"/>'),
  };

  // Schémas de mesures (où mesurer)
  var fl = '<path d="M0 0" />';
  var cote = function (x1, y1, x2, y2, lx, ly, txt) {
    return '<path d="M' + x1 + " " + y1 + "L" + x2 + " " + y2 + '" stroke="#F97316"/>' +
      '<circle cx="' + x1 + '" cy="' + y1 + '" r="2" fill="#F97316" stroke="none"/><circle cx="' + x2 + '" cy="' + y2 + '" r="2" fill="#F97316" stroke="none"/>' +
      '<text x="' + lx + '" y="' + ly + '" fill="#F97316" stroke="none" font-size="9" font-family="Helvetica, Arial" font-weight="700" text-anchor="middle">' + txt + "</text>";
  };
  var sc = function (corps) { return s("-12 0 224 122", fl + corps); };
  var schema = {
    piece: sc('<path d="M40 30h110l20 20v50H60L40 80Z" opacity=".9"/><path d="M150 30v50h20M150 80 60 100" opacity=".25"/>' + cote(40, 22, 150, 22, 95, 16, "Longueur") + cote(178, 50, 178, 100, 186, 78, "Largeur").replace('text-anchor="middle"', 'text-anchor="start"') + cote(32, 30, 32, 80, 18, 58, "H").replace("H<", "Haut.<")),
    murs: sc('<path d="M20 100V20h160v80"/><path d="M20 60h160" opacity=".3"/>' + cote(20, 110, 100, 110, 60, 106, "Mur 1") + cote(100, 110, 180, 110, 140, 106, "Mur 2") + cote(10, 20, 10, 100, 22, 64, "H")),
    maison: sc('<path d="M40 60 100 20l60 40"/><rect x="50" y="56" width="100" height="44"/>' + cote(50, 110, 150, 110, 100, 106, "Longueur") + cote(165, 56, 185, 100, 186, 76, "Largeur").replace('text-anchor="middle"', 'text-anchor="end"')),
    facade: sc('<rect x="40" y="20" width="120" height="80"/><path d="M60 36h20v18H60zM120 36h20v18h-20zM90 100V70h20v30"/>' + cote(40, 110, 160, 110, 100, 106, "Longueur") + cote(172, 20, 172, 100, 186, 64, "Hauteur").replace('text-anchor="middle"', 'text-anchor="end"')),
    surface: sc('<path d="M30 90 60 30h110l-30 60Z"/><path d="M45 60h110" opacity=".3" stroke-dasharray="4 4"/><text x="100" y="66" fill="currentColor" stroke="none" font-size="12" font-family="Helvetica, Arial" font-weight="700" text-anchor="middle">m²</text>' + cote(60, 22, 170, 22, 115, 16, "Longueur") + cote(30, 100, 140, 100, 85, 114, "Largeur")),
    ouverture: sc('<rect x="50" y="14" width="100" height="92" opacity=".35"/><rect x="66" y="26" width="68" height="70"/><path d="M100 26v70M66 60h68"/>' + cote(66, 104, 134, 104, 100, 116, "Largeur") + cote(144, 26, 144, 96, 170, 64, "Hauteur")),
    zone: sc('<path d="M20 100 50 40h130l-30 60Z"/><path d="M60 82h70M75 62h70" opacity=".3"/>' + cote(50, 32, 180, 32, 115, 26, "Longueur") + cote(20, 108, 150, 108, 85, 118, "Largeur")),
  };

  // Illustrations dans certaines options (formes de toit, éléments de salle de bain)
  var o = function (corps) { return s("0 0 64 48", corps); };
  var option = {
    toit2: o('<path d="M6 26 32 8l26 18"/><path d="M12 22v20h40V22"/>'),
    toit4: o('<path d="M6 28 22 10h20l16 18Z"/><path d="M12 28v14h40V28"/>'),
    toitplat: o('<path d="M8 16h48v4H8z"/><path d="M12 20v22h40V20"/>'),
    mansarde: o('<path d="M8 30 16 14l6-6h20l6 6 8 16Z"/><path d="M12 30v12h40V30"/>'),
    douche: o('<path d="M14 42V8h20"/><path d="M34 8v6"/><path d="M28 14h12l-2 4H30Z"/><path d="M30 22v4M34 22v6M38 22v4"/><path d="M8 42h48"/>'),
    baignoire: o('<path d="M6 24h52v6a10 10 0 0 1-10 10H16A10 10 0 0 1 6 30Z"/><path d="M12 24V12a4 4 0 0 1 8 0"/>'),
    lavabo: o('<path d="M12 20h40v6H12z"/><path d="M16 26v14h32V26"/><path d="M32 12v8M28 12h8"/>'),
    wc: o('<path d="M20 8h14v14H20z"/><path d="M16 22h28c0 10-6 14-14 14v6h-6"/>'),
    radiateur: o('<path d="M14 10v28M22 10v28M30 10v28M38 10v28M46 10v28"/>'),
    niche: o('<rect x="10" y="6" width="44" height="36"/><rect x="22" y="14" width="20" height="14"/>'),
    miroir: o('<rect x="20" y="6" width="24" height="32" rx="12"/><path d="M14 22h4M46 22h4M16 12l3 2M48 12l-3 2"/>'),
  };

  window.PILOTE_PICTOS = { metier: metier, photo: photo, schema: schema, option: option };
})();
