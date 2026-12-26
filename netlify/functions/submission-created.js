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

const EXPEDITEUR = process.env.EXPEDITEUR_EMAIL || "contact@pilotetravaux.be";

const esc = (t) => String(t == null ? "" : t)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const propre = (t, max) => String(t == null ? "" : t).replace(/[\r\n]+/g, " ").trim().slice(0, max || 200);

function textes(d) {
  const nom = propre(d.nom, 80);
  const projet = [propre(d.travaux, 160), propre(d.commune, 60) ? "à " + propre(d.commune, 60) : ""].filter(Boolean).join(", ");
  const sujet = "Votre projet est bien reçu | PILOTE TRAVAUX";

  const texte = [
    "Bonjour" + (nom ? " " + nom : "") + ",",
    "",
    "Merci, votre projet" + (projet ? " (" + projet + ")" : "") + " est bien arrivé.",
    "",
    "Ce qui se passe maintenant :",
    "1. Je relis votre dossier.",
    "2. Je le confie à un seul artisan de confiance, choisi pour votre projet, d'abord sans vos coordonnées.",
    "3. Quand le projet le permet, l'artisan vous donne une première estimation à distance. Si elle vous convient, il vient faire son devis. Sinon, cela s'arrête là, sans engagement.",
    "",
    "Je vous recontacte dans les meilleurs délais. Une question en attendant ? Répondez simplement à cet e-mail, ou écrivez-moi sur WhatsApp au +32 472 11 51 76.",
    "",
    "C'est gratuit pour vous : si vous signez le devis de l'artisan, c'est l'artisan qui rémunère PILOTE. PILOTE ne réalise pas les travaux.",
    "",
    "Timmy, PILOTE",
    "PILOTE TRAVAUX, Fonds Sainte-Julienne 4, 4602 Cheratte, https://pilotetravaux.be",
    "",
    "Vous recevez cet e-mail parce que vous avez envoyé une demande sur pilotetravaux.be."
  ].join("\n");

  const p = (s) => '<p style="margin:0 0 14px">' + s + "</p>";
  const html =
    '<!DOCTYPE html><html lang="fr-BE"><head><meta charset="UTF-8"></head>' +
    '<body style="margin:0;padding:0;background:#F1ECE3">' +
    '<div style="max-width:560px;margin:0 auto;padding:24px 20px;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6;color:#0A1A2F">' +
    '<p style="margin:0 0 20px;font-weight:800;letter-spacing:.12em;color:#0A1A2F">PILOTE TRAVAUX</p>' +
    p("Bonjour" + (nom ? " " + esc(nom) : "") + ",") +
    p("Merci, votre projet" + (projet ? " (" + esc(projet) + ")" : "") + " est bien arrivé.") +
    p("<strong>Ce qui se passe maintenant&nbsp;:</strong>") +
    '<ol style="margin:0 0 14px;padding-left:22px">' +
    "<li>Je relis votre dossier.</li>" +
    "<li>Je le confie à un seul artisan de confiance, choisi pour votre projet, d'abord sans vos coordonnées.</li>" +
    "<li>Quand le projet le permet, l'artisan vous donne une première estimation à distance. Si elle vous convient, il vient faire son devis. Sinon, cela s'arrête là, sans engagement.</li>" +
    "</ol>" +
    p("Je vous recontacte dans les meilleurs délais. Une question en attendant&nbsp;? Répondez simplement à cet e-mail, ou écrivez-moi sur WhatsApp au <a href=\"https://wa.me/32472115176\" style=\"color:#0E7C86\">+32&nbsp;472&nbsp;11&nbsp;51&nbsp;76</a>.") +
    p("C'est gratuit pour vous&nbsp;: si vous signez le devis de l'artisan, c'est l'artisan qui rémunère PILOTE. PILOTE ne réalise pas les travaux.") +
    '<p style="margin:22px 0 4px;font-weight:700">Timmy, PILOTE</p>' +
    '<p style="margin:0 0 22px;font-size:14px;color:#4A5260">PILOTE TRAVAUX, Fonds Sainte-Julienne 4, 4602 Cheratte<br><a href="https://pilotetravaux.be" style="color:#0E7C86">pilotetravaux.be</a></p>' +
    '<p style="margin:0;font-size:12px;color:#6B7380">Vous recevez cet e-mail parce que vous avez envoyé une demande sur pilotetravaux.be.</p>' +
    "</div></body></html>";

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
