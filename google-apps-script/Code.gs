/**
 * =====================================================================
 *  CFFO — Registre des adhésions et des inscriptions
 *  Google Apps Script relié à la feuille Google « CFFO – Registre ».
 *
 *  Ce que fait ce script :
 *   1. Reçoit les formulaires du site (adhésion, inscription, contact).
 *   2. Les inscrit dans la feuille et envoie une confirmation par courriel
 *      avec les instructions de paiement Interac.
 *   3. Menu « CFFO » : confirmer un paiement → reçu PDF envoyé
 *      automatiquement (et archivé dans Google Drive).
 *   4. Rapport des membres : membres actifs, en attente, à relancer,
 *      inscriptions par activité, montants reçus. Envoi par courriel
 *      sur demande ou chaque mois.
 *
 *  ⚠️ À modifier seulement dans la section CONFIG ci-dessous.
 * =====================================================================
 */

const CONFIG = {
  // Qui reçoit les avis et le rapport (plus tard : info@cffo-ottawa.org)
  ADMIN_COURRIEL: 'cffottawa@gmail.com',
  // Courriel où envoyer les virements Interac (doit être enregistré à la banque)
  COURRIEL_INTERAC: 'paiements@cffo-ottawa.org',
  NOM_EXPEDITEUR: "CFFO – Coalition des familles francophones d'Ottawa",

  ORGANISME: {
    nom: "Coalition des familles francophones d'Ottawa (CFFO)",
    adresse: 'CP 91545 Mer Bleue, Orléans (Ontario) K1W 0A6',
    noBienfaisance: '84088 5438 RR 0001',
    site: 'https://cffo-ottawa.org'
  },

  ADHESION_PRIX: 30,

  // ⚠️ Mêmes clés et mêmes prix que dans donnees.js sur le site
  ACTIVITES: {
    danse:         { nom: 'Danse Karumba',                    prix: 10 },
    cuisine:       { nom: 'Cours de cuisine avec Karly',      prix: 15 },
    sorties:       { nom: 'Les sorties du dimanche',          prix: 20 },
    fetes:         { nom: 'Rassemblement du temps des fêtes', prix: 0  },
    ressourcement: { nom: 'Journée de ressourcement',         prix: 0  },
    marche:        { nom: 'Marche automnale',                 prix: 0  }
  },

  // Dossier Google Drive où les reçus PDF sont archivés
  DOSSIER_RECUS: 'CFFO – Reçus'
};

// ---------------------------------------------------------------------
//  Structure des feuilles
// ---------------------------------------------------------------------
const FEUILLES = {
  ADH: { nom: 'Adhésions', entetes: ['Code', 'Reçu le', 'Type', 'Nom', 'Courriel', 'Téléphone', 'Langue', 'Adresse', 'Autres membres', 'Montant', 'Statut', 'Payé le', 'N° de reçu', 'Année de membre'] },
  INS: { nom: 'Inscriptions', entetes: ['Code', 'Reçu le', 'Activité', "Date de l'activité", 'Participant', "Groupe d'âge", 'Parent / responsable', 'Courriel', 'Téléphone', 'Besoins particuliers', 'Montant', 'Statut', 'Payé le', 'N° de reçu'] },
  MSG: { nom: 'Messages', entetes: ['Reçu le', 'Nom', 'Courriel', 'Téléphone', 'Sujet', 'Message'] },
  RAP: { nom: 'Rapport des membres' }
};
const STATUTS = ['En attente', 'Payé', 'Gratuit', 'Annulé'];

// =====================================================================
//  MENU
// =====================================================================
function onOpen() {
  SpreadsheetApp.getUi().createMenu('CFFO')
    .addItem('✔ Confirmer le paiement (ligne sélectionnée)', 'confirmerPaiement')
    .addItem('↻ Renvoyer le reçu (ligne sélectionnée)', 'renvoyerRecu')
    .addSeparator()
    .addItem('📊 Mettre à jour le rapport des membres', 'rapportMembres')
    .addItem('✉ Envoyer le rapport par courriel', 'envoyerRapport')
    .addItem('🗓 Envoyer le rapport chaque mois (1er du mois)', 'activerRapportMensuel')
    .addSeparator()
    .addItem('⚙ Installer / vérifier les feuilles', 'installer')
    .addToUi();
}

// =====================================================================
//  INSTALLATION
// =====================================================================
function installer() {
  const ss = SpreadsheetApp.getActive();
  [FEUILLES.ADH, FEUILLES.INS, FEUILLES.MSG].forEach(f => {
    let sh = ss.getSheetByName(f.nom);
    if (!sh) sh = ss.insertSheet(f.nom);
    sh.getRange(1, 1, 1, f.entetes.length).setValues([f.entetes])
      .setFontWeight('bold').setBackground('#1F5A29').setFontColor('#ffffff');
    sh.setFrozenRows(1);
    const iStatut = f.entetes.indexOf('Statut');
    if (iStatut >= 0) {
      const regle = SpreadsheetApp.newDataValidation().requireValueInList(STATUTS, true).build();
      sh.getRange(2, iStatut + 1, 999, 1).setDataValidation(regle);
    }
  });
  if (!ss.getSheetByName(FEUILLES.RAP.nom)) ss.insertSheet(FEUILLES.RAP.nom);
  const feuille1 = ss.getSheetByName('Feuille 1') || ss.getSheetByName('Sheet1');
  if (feuille1 && ss.getSheets().length > 1 && feuille1.getLastRow() === 0) ss.deleteSheet(feuille1);
  dossierRecus_();
  SpreadsheetApp.getActive().toast('Les feuilles sont prêtes.', 'CFFO', 5);
}

// =====================================================================
//  RÉCEPTION DES FORMULAIRES DU SITE
// =====================================================================
function doGet() {
  return ContentService.createTextOutput('Registre CFFO actif.');
}

function doPost(e) {
  const verrou = LockService.getScriptLock();
  verrou.waitLock(20000);
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (d.site_web) return ok_();               // robot
    const langue = d.langue === 'en' ? 'en' : 'fr';
    const maintenant = new Date();

    if (d.type === 'adhesion') {
      const code = codeValide_(d.code, 'ADH');
      if (!courrielValide_(d.courriel) || !txt_(d.nom)) return ok_();
      feuille_(FEUILLES.ADH).appendRow([
        code, maintenant, txt_(d.typeDemande) || 'Nouvelle adhésion', txt_(d.nom), txt_(d.courriel), txt_(d.tel),
        txt_(d.langueComm), txt_(d.adresse, 300), txt_(d.famille, 300), CONFIG.ADHESION_PRIX, 'En attente', '', '', ''
      ]);
      courrielConfirmation_(langue, txt_(d.courriel), txt_(d.nom), code,
        t_(langue, 'adhesionObjet'), CONFIG.ADHESION_PRIX);
      avisAdmin_('Nouvelle demande d\'adhésion ' + code, txt_(d.nom) + ' — ' + txt_(d.courriel) + ' — ' + (txt_(d.typeDemande) || ''));

    } else if (d.type === 'inscription') {
      const code = codeValide_(d.code, 'INS');
      const act = CONFIG.ACTIVITES[d.activite];
      if (!act || !courrielValide_(d.courriel) || !txt_(d.participant)) return ok_();
      const gratuit = act.prix === 0;
      const quand = estDate_(d.jour) ? String(d.jour) : (d.jour === 'samedi' ? 'Chaque samedi' : 'À venir');
      feuille_(FEUILLES.INS).appendRow([
        code, maintenant, act.nom, "'" + quand,   // l'apostrophe garde la date en texte txt_(d.participant), txt_(d.age), txt_(d.parent),
        txt_(d.courriel), txt_(d.tel), txt_(d.besoins, 500), act.prix, gratuit ? 'Gratuit' : 'En attente', '', ''
      ]);
      courrielConfirmation_(langue, txt_(d.courriel), txt_(d.participant), code, act.nom + ' — ' + quand, act.prix);
      avisAdmin_('Nouvelle inscription ' + code, txt_(d.participant) + ' — ' + act.nom + ' — ' + txt_(d.courriel));

    } else if (d.type === 'contact') {
      if (!courrielValide_(d.courriel) || !txt_(d.message)) return ok_();
      feuille_(FEUILLES.MSG).appendRow([maintenant, txt_(d.nom), txt_(d.courriel), txt_(d.tel), txt_(d.sujet), txt_(d.message, 3000)]);
      GmailApp.sendEmail(CONFIG.ADMIN_COURRIEL, 'Site Web — ' + (txt_(d.sujet) || 'Message'),
        'De : ' + txt_(d.nom) + ' <' + txt_(d.courriel) + '>\nTéléphone : ' + (txt_(d.tel) || '—') + '\n\n' + txt_(d.message, 3000),
        { name: CONFIG.NOM_EXPEDITEUR, replyTo: txt_(d.courriel) });
    }
    return ok_();
  } catch (err) {
    console.error(err);
    return ok_();
  } finally {
    verrou.releaseLock();
  }
}

// =====================================================================
//  PAIEMENTS ET REÇUS
// =====================================================================
function confirmerPaiement() { traiterLigne_(false); }
function renvoyerRecu()      { traiterLigne_(true); }

function traiterLigne_(renvoi) {
  const ui = SpreadsheetApp.getUi();
  const sh = SpreadsheetApp.getActiveSheet();
  const nom = sh.getName();
  if (nom !== FEUILLES.ADH.nom && nom !== FEUILLES.INS.nom) {
    ui.alert('Placez-vous sur une ligne de la feuille « Adhésions » ou « Inscriptions ».'); return;
  }
  const ligne = sh.getActiveRange().getRow();
  if (ligne < 2) { ui.alert('Sélectionnez la ligne de la personne (pas la ligne de titre).'); return; }

  const entetes = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  const col = n => entetes.indexOf(n) + 1;
  const val = n => sh.getRange(ligne, col(n)).getValue();
  const estAdh = nom === FEUILLES.ADH.nom;
  const statut = val('Statut');

  if (!renvoi) {
    if (statut === 'Payé') { ui.alert('Ce paiement est déjà confirmé. Utilisez « Renvoyer le reçu » au besoin.'); return; }
    if (statut === 'Gratuit') { ui.alert('Activité gratuite : aucun reçu à envoyer.'); return; }
    const rep = ui.alert('Confirmer le paiement',
      'Code : ' + val('Code') + '\nNom : ' + (estAdh ? val('Nom') : val('Participant')) + '\nMontant : ' + val('Montant') + ' $\n\n' +
      'Le virement Interac a-t-il bien été reçu ? Un reçu PDF sera envoyé à ' + val('Courriel') + '.', ui.ButtonSet.YES_NO);
    if (rep !== ui.Button.YES) return;
    const maintenant = new Date();
    sh.getRange(ligne, col('Statut')).setValue('Payé');
    sh.getRange(ligne, col('Payé le')).setValue(maintenant);
    sh.getRange(ligne, col('N° de reçu')).setValue(prochainNumeroRecu_());
    if (estAdh) sh.getRange(ligne, col('Année de membre')).setValue(anneeAdhesion_(maintenant));
    SpreadsheetApp.flush();
  } else if (statut !== 'Payé') {
    ui.alert('Le paiement n\'est pas encore confirmé pour cette ligne.'); return;
  }

  const recu = {
    numero: val('N° de reçu'),
    date: val('Payé le') || new Date(),
    nom: estAdh ? val('Nom') : val('Participant'),
    courriel: val('Courriel'),
    objet: estAdh ? ('Adhésion ' + val('Année de membre') + ' — ' + val('Type')) : (val('Activité') + (estDate_(val("Date de l'activité")) ? ' — ' + val("Date de l'activité") : '')),
    montant: Number(val('Montant')) || 0,
    reference: val('Code')
  };
  const pdf = creerRecuPdf_(recu);
  try { dossierRecus_().createFile(pdf.copyBlob()); } catch (e) { console.warn('Archive Drive impossible : ' + e); }

  GmailApp.sendEmail(recu.courriel, 'Votre reçu de la CFFO — ' + recu.numero,
    'Bonjour ' + recu.nom + ',\n\nMerci! Nous avons bien reçu votre paiement de ' + recu.montant + ' $ (' + recu.objet + ').\n' +
    'Votre reçu est joint à ce courriel.\n\nL\'union fait la force!\nLa CFFO\n\n— — —\n' +
    'Hello ' + recu.nom + ', thank you! We received your payment of $' + recu.montant + '. Your receipt is attached.',
    { name: CONFIG.NOM_EXPEDITEUR, attachments: [pdf], replyTo: CONFIG.ADMIN_COURRIEL });

  SpreadsheetApp.getActive().toast('Reçu ' + recu.numero + ' envoyé à ' + recu.courriel, 'CFFO', 6);
}

function creerRecuPdf_(r) {
  const o = CONFIG.ORGANISME;
  const date = Utilities.formatDate(new Date(r.date), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  const ligne = (k, v) => '<tr><td style="color:#55605A;padding:6px 16px 6px 0">' + k + '</td><td style="font-weight:bold;padding:6px 0">' + esc_(v) + '</td></tr>';
  const html =
    '<html><body style="font-family:Arial,sans-serif;color:#1D2620;padding:30px">' +
    '<div style="border-bottom:3px solid #2E7D3A;padding-bottom:12px;margin-bottom:18px">' +
    '<h1 style="color:#1F5A29;font-size:22px;margin:0">Reçu de paiement / Payment receipt</h1>' +
    '<p style="margin:6px 0 0;font-size:12px;color:#55605A">' + esc_(o.nom) + '<br>' + esc_(o.adresse) +
    '<br>Organisme de bienfaisance enregistré n° ' + esc_(o.noBienfaisance) + '</p></div>' +
    '<table style="font-size:14px;border-collapse:collapse">' +
    ligne('N° de reçu / Receipt no.', r.numero) +
    ligne('Date du paiement / Payment date', date) +
    ligne('Reçu de / Received from', r.nom) +
    ligne('Courriel / Email', r.courriel) +
    ligne('Objet / For', r.objet) +
    ligne('Montant / Amount', r.montant + ' $') +
    ligne('Mode de paiement / Payment method', 'Virement Interac / Interac e-Transfer') +
    ligne('Référence / Reference', r.reference) +
    '</table>' +
    '<p style="margin-top:24px;font-size:11px;color:#55605A;border-top:1px solid #E4DED3;padding-top:10px">' +
    'Ce reçu confirme votre paiement. Il ne s\'agit pas d\'un reçu officiel de don aux fins de l\'impôt.<br>' +
    'This receipt confirms your payment. It is not an official donation receipt for tax purposes.</p>' +
    '<p style="font-size:16px;color:#2E7D3A;font-weight:bold">L\'union fait la force!</p>' +
    '</body></html>';
  return Utilities.newBlob(html, 'text/html', 'recu.html').getAs('application/pdf').setName('Recu-CFFO-' + r.numero + '.pdf');
}

function prochainNumeroRecu_() {
  const props = PropertiesService.getScriptProperties();
  const annee = new Date().getFullYear();
  const cle = 'recu_' + annee;
  const n = Number(props.getProperty(cle) || 0) + 1;
  props.setProperty(cle, String(n));
  return 'R-' + annee + '-' + ('00' + n).slice(-3);
}

// Les renouvellements se font en décembre : un paiement en décembre compte pour l'année suivante.
function anneeAdhesion_(d) { d = new Date(d); return d.getMonth() === 11 ? d.getFullYear() + 1 : d.getFullYear(); }

// =====================================================================
//  RAPPORT DES MEMBRES
// =====================================================================
function rapportMembres() {
  const r = calculerRapport_();
  const sh = feuille_(FEUILLES.RAP);
  sh.clear();
  let l = 1;
  const titre = (t) => { sh.getRange(l, 1).setValue(t).setFontWeight('bold').setFontSize(13).setFontColor('#1F5A29'); l++; };
  const bloc = (lignes, entete) => {
    if (entete) { sh.getRange(l, 1, 1, entete.length).setValues([entete]).setFontWeight('bold').setBackground('#E7F3E4'); l++; }
    if (lignes.length) { sh.getRange(l, 1, lignes.length, lignes[0].length).setValues(lignes); l += lignes.length; }
    else { sh.getRange(l, 1).setValue('—'); l++; }
    l++;
  };

  sh.getRange(l, 1).setValue('Rapport des membres — année ' + r.annee + ' (mis à jour le ' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm') + ')')
    .setFontWeight('bold').setFontSize(15); l += 2;

  titre('Résumé');
  bloc([
    ['Membres actifs ' + r.annee, r.actifs.length],
    ['   dont nouvelles adhésions', r.nouveaux],
    ['   dont renouvellements', r.renouvellements],
    ['Adhésions en attente de paiement', r.adhAttente.length],
    ['Inscriptions en attente de paiement', r.insAttente.length],
    ['Membres ' + (r.annee - 1) + ' pas encore renouvelés', r.aRelancer.length],
    ['Montant reçu — adhésions ' + r.annee + ' ($)', r.totalAdh],
    ['Montant reçu — activités ' + r.annee + ' ($)', r.totalIns]
  ]);

  titre('Membres actifs ' + r.annee);
  bloc(r.actifs.map(m => [m.nom, m.courriel, m.tel, m.langue, m.type, m.famille]), ['Nom', 'Courriel', 'Téléphone', 'Langue', 'Type', 'Autres membres']);

  titre('En attente de paiement');
  bloc(r.adhAttente.concat(r.insAttente).map(x => [x.code, x.nom, x.courriel, x.objet, x.montant, x.depuis]),
    ['Code', 'Nom', 'Courriel', 'Objet', 'Montant ($)', 'Demandé le']);

  titre('À relancer : membres ' + (r.annee - 1) + ' pas encore renouvelés');
  bloc(r.aRelancer.map(m => [m.nom, m.courriel, m.tel]), ['Nom', 'Courriel', 'Téléphone']);

  titre('Inscriptions par activité');
  bloc(Object.keys(r.parActivite).map(k => [k, r.parActivite[k].total, r.parActivite[k].payees, r.parActivite[k].attente, r.parActivite[k].montant]),
    ['Activité', 'Inscriptions', 'Payées / gratuites', 'En attente', 'Reçu ($)']);

  sh.autoResizeColumns(1, 6);
  SpreadsheetApp.getActive().toast('Rapport mis à jour.', 'CFFO', 4);
  return r;
}

function calculerRapport_() {
  const annee = anneeAdhesion_(new Date());
  const adh = lignes_(FEUILLES.ADH), ins = lignes_(FEUILLES.INS);
  const fmt = d => d ? Utilities.formatDate(new Date(d), Session.getScriptTimeZone(), 'yyyy-MM-dd') : '';

  const payes = adh.filter(a => a['Statut'] === 'Payé');
  const actifs = payes.filter(a => Number(a['Année de membre']) === annee).map(a => ({
    nom: a['Nom'], courriel: a['Courriel'], tel: a['Téléphone'], langue: a['Langue'], type: a['Type'], famille: a['Autres membres']
  }));
  const courrielsActifs = new Set(actifs.map(m => String(m.courriel).toLowerCase()));
  const vus = new Set();
  const aRelancer = payes.filter(a => Number(a['Année de membre']) === annee - 1)
    .filter(a => { const c = String(a['Courriel']).toLowerCase(); if (courrielsActifs.has(c) || vus.has(c)) return false; vus.add(c); return true; })
    .map(a => ({ nom: a['Nom'], courriel: a['Courriel'], tel: a['Téléphone'] }));

  const adhAttente = adh.filter(a => a['Statut'] === 'En attente').map(a => ({ code: a['Code'], nom: a['Nom'], courriel: a['Courriel'], objet: 'Adhésion — ' + a['Type'], montant: a['Montant'], depuis: fmt(a['Reçu le']) }));
  const insAttente = ins.filter(a => a['Statut'] === 'En attente').map(a => ({ code: a['Code'], nom: a['Participant'], courriel: a['Courriel'], objet: a['Activité'], montant: a['Montant'], depuis: fmt(a['Reçu le']) }));

  const anneeDe = d => d ? new Date(d).getFullYear() : 0;
  const totalAdh = payes.filter(a => Number(a['Année de membre']) === annee).reduce((s, a) => s + (Number(a['Montant']) || 0), 0);
  const totalIns = ins.filter(a => a['Statut'] === 'Payé' && anneeDe(a['Payé le']) === new Date().getFullYear()).reduce((s, a) => s + (Number(a['Montant']) || 0), 0);

  const parActivite = {};
  ins.filter(a => a['Statut'] !== 'Annulé').forEach(a => {
    const k = a['Activité'];
    parActivite[k] = parActivite[k] || { total: 0, payees: 0, attente: 0, montant: 0 };
    parActivite[k].total++;
    if (a['Statut'] === 'Payé' || a['Statut'] === 'Gratuit') parActivite[k].payees++;
    if (a['Statut'] === 'En attente') parActivite[k].attente++;
    if (a['Statut'] === 'Payé') parActivite[k].montant += Number(a['Montant']) || 0;
  });

  return {
    annee, actifs, aRelancer, adhAttente, insAttente, totalAdh, totalIns, parActivite,
    nouveaux: actifs.filter(m => m.type !== 'Renouvellement').length,
    renouvellements: actifs.filter(m => m.type === 'Renouvellement').length
  };
}

function envoyerRapport() {
  const r = rapportMembres();
  const url = SpreadsheetApp.getActive().getUrl();
  const li = (k, v) => '<tr><td style="padding:4px 14px 4px 0">' + k + '</td><td style="font-weight:bold">' + v + '</td></tr>';
  const html = '<div style="font-family:Arial,sans-serif;color:#1D2620">' +
    '<h2 style="color:#1F5A29">Rapport des membres CFFO — ' + r.annee + '</h2><table>' +
    li('Membres actifs', r.actifs.length + ' (' + r.nouveaux + ' nouveaux, ' + r.renouvellements + ' renouvellements)') +
    li('Adhésions en attente de paiement', r.adhAttente.length) +
    li('Inscriptions en attente de paiement', r.insAttente.length) +
    li('Membres ' + (r.annee - 1) + ' à relancer', r.aRelancer.length) +
    li('Reçu — adhésions', r.totalAdh + ' $') +
    li('Reçu — activités', r.totalIns + ' $') +
    '</table><p><a href="' + url + '">Ouvrir le registre (onglet « Rapport des membres »)</a></p></div>';
  GmailApp.sendEmail(CONFIG.ADMIN_COURRIEL, 'Rapport des membres CFFO — ' + r.annee, 'Ouvrir le registre : ' + url,
    { name: CONFIG.NOM_EXPEDITEUR, htmlBody: html });
  SpreadsheetApp.getActive().toast('Rapport envoyé à ' + CONFIG.ADMIN_COURRIEL, 'CFFO', 5);
}

function activerRapportMensuel() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'envoyerRapport').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('envoyerRapport').timeBased().onMonthDay(1).atHour(8).create();
  SpreadsheetApp.getUi().alert('C\'est fait : le rapport sera envoyé le 1er de chaque mois vers 8 h à ' + CONFIG.ADMIN_COURRIEL + '.');
}

// =====================================================================
//  COURRIELS
// =====================================================================
const TEXTES = {
  fr: {
    adhesionObjet: 'Adhésion annuelle à la CFFO',
    sujet: c => 'CFFO — Demande reçue (' + c + ')',
    corps: (nom, code, objet, montant) =>
      'Bonjour ' + nom + ',\n\nMerci! Nous avons bien reçu votre demande : ' + objet + '.\nVotre code : ' + code + '\n\n' +
      (montant > 0
        ? 'Pour la compléter, envoyez ' + montant + ' $ par virement Interac à ' + CONFIG.COURRIEL_INTERAC +
          ' en écrivant votre code (' + code + ') dans le message du virement.\nVotre reçu PDF vous sera envoyé par courriel dès que le paiement sera confirmé.'
        : 'Cette activité est gratuite : aucun paiement n\'est requis. À bientôt!') +
      '\n\nL\'union fait la force!\nLa CFFO'
  },
  en: {
    adhesionObjet: 'CFFO annual membership',
    sujet: c => 'CFFO — Request received (' + c + ')',
    corps: (nom, code, objet, montant) =>
      'Hello ' + nom + ',\n\nThank you! We received your request: ' + objet + '.\nYour code: ' + code + '\n\n' +
      (montant > 0
        ? 'To complete it, send $' + montant + ' by Interac e-Transfer to ' + CONFIG.COURRIEL_INTERAC +
          ' and write your code (' + code + ') in the transfer message.\nYour PDF receipt will be emailed to you as soon as the payment is confirmed.'
        : 'This activity is free: no payment needed. See you soon!') +
      '\n\nStrength in unity!\nThe CFFO'
  }
};
function t_(langue, cle) { return TEXTES[langue][cle]; }

function courrielConfirmation_(langue, courriel, nom, code, objet, montant) {
  const T = TEXTES[langue];
  GmailApp.sendEmail(courriel, T.sujet(code), T.corps(nom, code, objet, montant),
    { name: CONFIG.NOM_EXPEDITEUR, replyTo: CONFIG.ADMIN_COURRIEL });
}
function avisAdmin_(sujet, texte) {
  GmailApp.sendEmail(CONFIG.ADMIN_COURRIEL, 'Site Web — ' + sujet,
    texte + '\n\nOuvrir le registre : ' + SpreadsheetApp.getActive().getUrl(), { name: CONFIG.NOM_EXPEDITEUR });
}

// =====================================================================
//  OUTILS
// =====================================================================
function ok_() { return ContentService.createTextOutput('ok'); }
function feuille_(f) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(f.nom);
  if (!sh) { installer(); sh = ss.getSheetByName(f.nom); }
  return sh;
}
function lignes_(f) {
  const sh = SpreadsheetApp.getActive().getSheetByName(f.nom);
  if (!sh || sh.getLastRow() < 2) return [];
  const v = sh.getDataRange().getValues(), e = v.shift();
  return v.map(r => Object.fromEntries(e.map((k, i) => [k, r[i]])));
}
// Nettoie un texte reçu : longueur limitée et protection contre les formules
function txt_(v, max) {
  let s = String(v == null ? '' : v).trim().slice(0, max || 200);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}
function courrielValide_(c) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(c || '').trim()); }
function codeValide_(c, prefixe) {
  c = String(c || '');
  return new RegExp('^' + prefixe + '-[A-Z0-9]{6}$').test(c) ? c : prefixe + '-' + Utilities.getUuid().slice(0, 6).toUpperCase();
}
function estDate_(v) { return /^\d{4}-\d{2}-\d{2}$/.test(String(v)); }
function esc_(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function dossierRecus_() {
  const it = DriveApp.getFoldersByName(CONFIG.DOSSIER_RECUS);
  return it.hasNext() ? it.next() : DriveApp.createFolder(CONFIG.DOSSIER_RECUS);
}
