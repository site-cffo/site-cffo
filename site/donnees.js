// =====================================================================
//  CFFO — Données du site, faciles à modifier
//  (activités, calendrier, adresse du registre Google)
//  Après une modification : enregistrer, puis téléverser ce fichier.
// =====================================================================

window.CFFO = {

  // Adresse de l'application Web Google Apps Script (le « registre »).
  // À coller ici une fois le registre installé (voir le guide).
  // Tant que c'est vide, les formulaires affichent un message d'erreur poli.
  urlRegistre: "https://script.google.com/macros/s/AKfycbxo42G8z6-i52ajGkkdOSVkucMc5Lu18uaNqLZazmZdeZ4XmI-lHE1PYfN3A8lVn5hxhw/exec",

  // Courriel de secours affiché si un envoi échoue.
  courrielSecours: "cffottawa@gmail.com"
};

// ---------------------------------------------------------------------
//  Activités : nom, groupe d'âge, lieu, prix (0 = gratuit)
//  ⚠️ Les mêmes prix doivent être inscrits dans le registre Google (Code.gs).
// ---------------------------------------------------------------------
const ACTIVITES = {
  danse:         { nom: "Danse Karumba",                    groupe: "12 ans et plus", lieu: "MIFO, Orléans",     prix: 10 },
  cuisine:       { nom: "Cours de cuisine avec Karly",      groupe: "12 à 21 ans",    lieu: "Lieu à préciser",   prix: 15 },
  sorties:       { nom: "Les sorties du dimanche",          groupe: "21 ans et plus", lieu: "Région d'Ottawa",   prix: 20 },
  fetes:         { nom: "Rassemblement du temps des fêtes", groupe: "Pour tous",      lieu: "Orléans",           prix: 0  },
  ressourcement: { nom: "Journée de ressourcement",         groupe: "Pour tous",      lieu: "Lieu à préciser",   prix: 0  },
  marche:        { nom: "Marche automnale",                 groupe: "Pour tous",      lieu: "Région d'Ottawa",   prix: 0  }
};

// ---------------------------------------------------------------------
//  Calendrier : [date, activité]
//   - date au format "AAAA-MM-JJ"
//   - "samedi" = activité chaque semaine (affichée sous « Chaque semaine »)
//   - ""       = date à venir
//  ⚠️ Dates à confirmer par la CFFO.
// ---------------------------------------------------------------------
const CALENDRIER = [
  ["samedi",     "danse"],
  ["2026-12-06", "sorties"],
  ["2026-12-13", "fetes"],
  ["2026-12-20", "sorties"],
  ["2027-01-17", "sorties"],
  ["2027-01-20", "cuisine"],
  ["2027-02-07", "sorties"],
  ["2027-02-17", "cuisine"],
  ["2027-02-21", "sorties"],
  ["",           "ressourcement"],
  ["",           "marche"]
];
