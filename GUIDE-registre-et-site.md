# Guide — Registre des membres et nouveau site CFFO

Tout est **gratuit** et **au nom de la CFFO**. Prévoir environ 20 minutes pour la partie A.

---

## A. Installer le registre Google (une seule fois)

Le registre est une **feuille Google** qui reçoit les formulaires du site, envoie les reçus PDF et produit le **rapport des membres**.

**1. Créer la feuille**
1. Connectez-vous à Google avec **cffottawa@gmail.com**.
2. Allez sur **sheets.google.com** → cliquez sur **Vide** (nouvelle feuille).
3. En haut à gauche, renommez-la : **CFFO – Registre**.

**2. Ajouter le script**
1. Menu **Extensions → Apps Script**. Un nouvel onglet s'ouvre.
2. En haut à gauche, renommez le projet : **Registre CFFO**.
3. Dans le fichier **Code.gs**, **effacez tout**, puis **collez tout le contenu** du fichier `google-apps-script/Code.gs`.
4. Cliquez sur l'icône **Enregistrer** (disquette).

**3. Lancer l'installation**
1. En haut, dans la liste des fonctions, choisissez **installer**, puis cliquez sur **Exécuter**.
2. Google demande une autorisation → **Examiner les autorisations** → choisissez **cffottawa@gmail.com**.
3. Google affiche « Google n'a pas validé cette application ». C'est normal : c'est **votre propre script**.
   Cliquez sur **Paramètres avancés** → **Accéder à Registre CFFO (non sécurisé)** → **Autoriser**.
4. Retournez dans l'onglet de la feuille : les onglets **Adhésions**, **Inscriptions**, **Messages** et **Rapport des membres** sont créés.

**4. Publier le registre pour le site**
1. Dans Apps Script : bouton bleu **Déployer → Nouveau déploiement**.
2. Roue dentée ⚙ à côté de « Sélectionner le type » → **Application Web**.
3. Remplissez :
   - Description : Formulaires du site
   - Exécuter en tant que : **Moi (cffottawa@gmail.com)**
   - Qui a accès : **Tout le monde**
4. **Déployer** → copiez l'**URL de l'application Web** (elle se termine par `/exec`).
5. **Envoyez-moi cette adresse** : je la mets dans le site (fichier `donnees.js`).

**5. Vérifier**
Rechargez la feuille : un menu **CFFO** apparaît en haut (à droite de « Aide »).

---

## B. Utilisation au quotidien (bénévoles)

**Quand une personne remplit un formulaire sur le site :**
- Une ligne s'ajoute dans **Adhésions** ou **Inscriptions**, statut **En attente**.
- La personne reçoit un courriel avec son **code** et les instructions Interac.
- cffottawa@gmail.com reçoit un avis.

**Quand le virement Interac arrive à la banque :**
1. Ouvrez **CFFO – Registre**.
2. Cliquez sur la **ligne** de la personne (son code est dans le message du virement).
3. Menu **CFFO → ✔ Confirmer le paiement** → **Oui**.
4. C'est tout : le statut passe à **Payé**, un **numéro de reçu** est attribué, le **reçu PDF** part par courriel et une copie est rangée dans Google Drive (dossier **CFFO – Reçus**).

**Rapport des membres :**
- **CFFO → 📊 Mettre à jour le rapport des membres** : l'onglet « Rapport des membres » montre :
  - les membres actifs de l'année (nouveaux et renouvellements),
  - les paiements en attente,
  - les membres de l'an dernier **à relancer**,
  - les inscriptions par activité,
  - les montants reçus.
- **CFFO → ✉ Envoyer le rapport par courriel** : résumé envoyé à cffottawa@gmail.com.
- **CFFO → 🗓 Envoyer le rapport chaque mois** : envoi automatique le 1er de chaque mois.

**Accès :** partagez la feuille seulement avec les membres du CA qui en ont besoin (bouton **Partager**). Ne la rendez jamais publique.

---

## C. Avant la mise en ligne du nouveau site — à confirmer par la CFFO

- [ ] **Courriel Interac** : l'adresse où la CFFO reçoit les virements (aujourd'hui le site indique paiements@cffo-ottawa.org, qui n'existera qu'avec Google Workspace).
- [ ] **Vraies dates et vrais montants** des activités → à changer dans `site/donnees.js` **et** dans la section CONFIG de `Code.gs`.
- [ ] Photos, PDF (guide logement, rapports, infolettres), lien du reportage TFO.
- [ ] Choix de l'hébergement : hébergement GoDaddy (si l'échange gratuit est accepté) ou GitHub Pages (gratuit).

## D. Fichiers

| Fichier | Rôle |
|---|---|
| `site/index.html` | Le site (bilingue FR/EN) |
| `site/donnees.js` | Activités, calendrier, adresse du registre — **le fichier à modifier le plus souvent** |
| `site/logo-cffo.webp` | Logo |
| `google-apps-script/Code.gs` | Le registre (formulaires, reçus, rapport) |
