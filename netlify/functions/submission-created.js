/* =========================================================
   PILOTE TRAVAUX : e-mail de confirmation au client
   ---------------------------------------------------------
   Netlify lance cette fonction automatiquement à chaque formulaire
   reçu (le nom « submission-created » est imposé par Netlify).
   Elle n'agit que pour le questionnaire « mise-en-relation »,
   et seulement si le client a indiqué son adresse e-mail.

   Envoi via Brevo (gratuit, société européenne).
   La clé se met dans Netlify, JAMAIS dans ce fichier :
     Site configuration > Environment variables
       BREVO_API_KEY = votre clé API Brevo
   Facultatif :
       EXPEDITEUR_EMAIL = contact@pilotetravaux.be (adresse validée dans Brevo)
   Sans clé, la fonction ne fait rien : le site fonctionne comme avant.
   ========================================================= */

const ENTETE = "https://pilotetravaux.be/assets/email-entete.png";
const EXPEDITEUR = process.env.EXPEDITEUR_EMAIL || "contact@pilotetravaux.be";

const esc = (t) => String(t == null ? "" : t)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const propre = (t, max) => String(t == null ? "" : t).replace(/[\r\n]+/g, " ").trim().slice(0, max || 200);

function textes(d) {
  const nom = propre(d.nom, 80);
  const travaux = propre(d.travaux, 160);
  const commune = propre(d.commune, 60);
  const lieu = commune ? " à " + commune : "";
  const sujet = "Votre projet" + lieu + " vient d'arriver chez moi";
  const apercu = "Je le lis moi-même. Voici la suite, étape par étape.";

  const wa = (choix) => "https://wa.me/32472115176?text=" +
    encodeURIComponent("Bonjour Timmy, pour mon projet" + lieu + ", ce qui compte le plus pour moi, c'est " + choix + ".");
  const choix = [["Le prix", "le prix"], ["Le délai", "le délai"], ["Être tranquille", "d'être tranquille"]];
  const guide = "https://pilotetravaux.be/conseils/preparer-son-projet-de-renovation/";

  const etapes = [
    ["Votre projet est arrivé", "C'est fait. Vous n'avez rien à renvoyer."],
    ["Je le relis", "S'il me manque une mesure ou une photo, je vous la demande."],
    ["Je choisis un seul artisan", "Il découvre votre projet d'abord sans vos coordonnées. Pas cinq appels dans la journée."],
    ["Vous décidez", "Quand le projet le permet, vous recevez une première estimation. Elle vous convient ? Il passe faire son devis. Sinon, on s'arrête là, sans engagement."]
  ];

  const texte = [
    "Bonjour" + (nom ? " " + nom : "") + ",",
    "",
    "Le plus dur est fait : vous avez commencé.",
    "",
    "Votre projet est bien arrivé chez moi" + (travaux || commune ? " (" + [travaux, commune].filter(Boolean).join(", ") + ")" : "") + ".",
    "Ce message part tout seul. La suite, non : c'est moi, Timmy, qui lis votre demande.",
    "",
    "LA SUITE",
    ...etapes.map((e, i) => (i + 1) + ". " + e[0] + ". " + e[1]),
    "",
    "UNE QUESTION POUR VOUS",
    "Qu'est-ce qui compte le plus : le prix, le délai, ou être tranquille ? Répondez simplement à cet e-mail, ou sur WhatsApp au +32 472 11 51 76.",
    "",
    "En attendant, comment bien préparer son projet : " + guide,
    "",
    "C'est gratuit pour vous : si vous signez le devis de l'artisan, c'est lui qui rémunère PILOTE. PILOTE ne réalise pas les travaux.",
    "",
    "Vous ouvrez la porte, on s'occupe du reste.",
    "Timmy, PILOTE",
    "+32 472 11 51 76, https://pilotetravaux.be",
    "PILOTE TRAVAUX, Fonds Sainte-Julienne 4, 4602 Cheratte",
    "",
    "Vous recevez cet e-mail parce que vous avez envoyé une demande sur pilotetravaux.be."
  ].join("\n");

  /* Fonds : toujours bgcolor + background-color. Certaines messageries effacent « background »,
     et un texte blanc sans son fond devient invisible. */
  const F = "font-family:Helvetica,Arial,sans-serif;";
  const fond = (c) => ' bgcolor="' + c + '" style="background-color:' + c + ";";
  const T = '<table role="presentation" border="0" cellpadding="0" cellspacing="0"';
  const pastille = (i) =>
    T + '><tr><td width="34" height="34" align="center" valign="middle"' + fond(i === 0 ? "#F97316" : "#0A1A2F") + F +
    "font-size:16px;line-height:34px;font-weight:700;border-radius:17px;color:" + (i === 0 ? "#0A1A2F" : "#FFFFFF") + '">' + (i === 0 ? "&#10003;" : i + 1) + "</td></tr></table>";
  const ligneEtape = (e, i) =>
    '<tr><td width="50" valign="top" style="padding:0 0 20px">' + pastille(i) + "</td>" +
    '<td valign="top" style="' + F + 'padding:5px 0 20px;font-size:15px;line-height:1.55;color:#4A5260"><strong style="font-size:17px;color:#0A1A2F">' + esc(e[0]) + "</strong><br>" + esc(e[1]) + "</td></tr>";
  const bouton = (c) =>
    '<tr><td style="padding:0 0 12px">' + T + ' width="100%"><tr><td align="center"' + fond("#F97316") + 'border-radius:10px"><a href="' + esc(wa(c[1])) + '" style="' + F +
    'display:block;padding:15px 18px;color:#0A1A2F;font-size:17px;font-weight:700;text-decoration:none">' + esc(c[0]) + "</a></td></tr></table></td></tr>";

  const html =
    '<!DOCTYPE html><html lang="fr-BE"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(sujet) + "</title></head>" +
    '<body bgcolor="#F1ECE3" style="margin:0;padding:0;background-color:#F1ECE3">' +
    '<div style="display:none;max-height:0;overflow:hidden">' + esc(apercu) + "</div>" +
    T + ' width="100%"' + fond("#F1ECE3") + '"><tr><td align="center" style="padding:20px 10px">' +
    T + ' width="100%"' + fond("#FFFFFF") + 'max-width:560px;border-radius:14px;overflow:hidden">' +

    "<tr><td" + fond("#0A1A2F") + 'padding:0;line-height:0"><img src="' + ENTETE + '" width="560" alt="PILOTE TRAVAUX" style="display:block;width:100%;height:auto;border:0;' + F + 'font-size:18px;font-weight:700;line-height:1.4;color:#FFFFFF"></td></tr>' +
    "<tr><td" + fond("#0A1A2F") + 'padding:22px 26px 30px">' +
      '<p style="' + F + 'margin:0;font-size:30px;line-height:1.2;font-weight:800;color:#FFFFFF">Le plus dur est fait.<br><span style="color:#F97316">Vous avez commencé.</span></p>' +
    "</td></tr>" +

    '<tr><td style="' + F + 'padding:28px 26px 6px;font-size:17px;line-height:1.6;color:#0A1A2F">' +
      '<p style="margin:0 0 14px">Bonjour' + (nom ? " " + esc(nom) : "") + ",</p>" +
      '<p style="margin:0 0 18px">Votre projet est bien arrivé chez moi. Ce message part tout seul. La suite, non&nbsp;: c\'est moi, Timmy, qui lis votre demande.</p>' +
      (travaux || commune
        ? T + ' width="100%"><tr><td width="6"' + fond("#F97316") + 'font-size:0">&nbsp;</td><td' + fond("#F1ECE3") + F + 'padding:16px 18px;font-size:16px;line-height:1.5;color:#0A1A2F"><span style="font-size:13px;color:#4A5260">Votre projet</span><br><strong style="font-size:18px">' +
          esc(travaux || "Travaux") + "</strong>" + (commune ? "<br>" + esc(commune) : "") + "</td></tr></table>"
        : "") +
    "</td></tr>" +

    '<tr><td style="padding:26px 26px 6px">' +
      '<p style="' + F + 'margin:0 0 18px;font-size:21px;font-weight:800;color:#0A1A2F">La suite, étape par étape</p>' +
      T + ' width="100%">' + etapes.map(ligneEtape).join("") + "</table>" +
    "</td></tr>" +

    "<tr><td" + fond("#0A1A2F") + 'padding:28px 26px 18px">' +
      '<p style="' + F + 'margin:0 0 8px;font-size:21px;line-height:1.3;font-weight:800;color:#FFFFFF">Qu\'est-ce qui compte le plus pour vous&nbsp;?</p>' +
      '<p style="' + F + 'margin:0 0 18px;font-size:15px;line-height:1.55;color:#DCE9F3">Touchez une réponse&nbsp;: le message WhatsApp s\'écrit tout seul, il ne reste qu\'à l\'envoyer. Vous pouvez aussi répondre à cet e-mail.</p>' +
      T + ' width="100%">' + choix.map(bouton).join("") + "</table>" +
    "</td></tr>" +

    '<tr><td style="' + F + 'padding:26px 26px 26px;font-size:15px;line-height:1.6;color:#4A5260">' +
      '<p style="margin:0 0 14px">En attendant, vous pouvez lire <a href="' + guide + '" style="color:#0E7C86;font-weight:700">comment bien préparer son projet</a>.</p>' +
      '<p style="margin:0">C\'est gratuit pour vous&nbsp;: si vous signez le devis de l\'artisan, c\'est lui qui rémunère PILOTE. PILOTE ne réalise pas les travaux.</p>' +
    "</td></tr>" +

    '<tr><td style="padding:0 26px 28px">' + T + ' width="100%"><tr><td' + fond("#F1ECE3") + F + 'padding:20px;border-radius:10px;font-size:16px;line-height:1.7;color:#0A1A2F">' +
      '<strong style="font-size:19px;line-height:1.35">Vous ouvrez la porte,<br>on s\'occupe du reste.</strong><br>' +
      'Timmy, PILOTE<br><a href="tel:+32472115176" style="color:#0E7C86">+32&nbsp;472&nbsp;11&nbsp;51&nbsp;76</a><br>' +
      '<a href="https://pilotetravaux.be" style="color:#0E7C86">pilotetravaux.be</a> &nbsp;|&nbsp; <a href="https://www.facebook.com/pilotetravaux" style="color:#0E7C86">Facebook</a>' +
    "</td></tr></table></td></tr></table>" +

    '<p style="' + F + 'max-width:520px;margin:16px auto 0;font-size:12px;line-height:1.5;color:#5B6370">PILOTE TRAVAUX, Fonds Sainte-Julienne 4, 4602 Cheratte. Vous recevez cet e-mail parce que vous avez envoyé une demande sur pilotetravaux.be.</p>' +
    "</td></tr></table></body></html>";

  return { sujet, texte, html, nom };
}

exports.handler = async (event) => {
  try {
    const payload = (JSON.parse(event.body || "{}").payload) || {};
    const formulaire = payload.form_name || (payload.data && payload.data["form-name"]);
    if (formulaire !== "mise-en-relation") return { statusCode: 200, body: "ignoré" };

    const d = payload.data || {};
    const email = propre(d.email, 160);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { statusCode: 200, body: "pas d'e-mail client" };

    const cle = process.env.BREVO_API_KEY;
    if (!cle) {
      console.log("BREVO_API_KEY absente : e-mail de confirmation non envoyé.");
      return { statusCode: 200, body: "clé absente" };
    }

    const t = textes(d);
    const r = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": cle, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { name: "Timmy, PILOTE", email: EXPEDITEUR },
        replyTo: { name: "Timmy, PILOTE", email: "contact@pilotetravaux.be" },
        to: [{ email: email, name: t.nom || undefined }],
        subject: t.sujet,
        textContent: t.texte,
        htmlContent: t.html,
        tags: ["confirmation-client"]
      })
    });
    if (!r.ok) {
      console.log("Brevo a refusé l'envoi :", r.status, (await r.text()).slice(0, 300));
      return { statusCode: 200, body: "envoi refusé" };
    }
    return { statusCode: 200, body: "envoyé" };
  } catch (e) {
    // Ne jamais bloquer la réception du formulaire
    console.log("Erreur e-mail de confirmation :", e && e.message);
    return { statusCode: 200, body: "erreur" };
  }
};

// Pour les tests locaux uniquement
exports._textes = textes;
