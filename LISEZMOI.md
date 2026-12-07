# Pointage chantiers

Petite appli de pointage (Android et Windows) qui génère le tableau
`Repartition_chantiers_<année>.xlsx` avec la même mise en page que l'original.

## Ce qu'elle fait

- Formulaire : date, entreprise, n° de chantier, nom du chantier, type de journée (P / D / P/2 / D/2), commentaire.
- Les chantiers déjà saisis sont proposés en liste. Taper le n° remplit le nom et l'entreprise.
  Les 4 derniers chantiers utilisés sont en raccourcis en haut du formulaire.
- Alerte si une journée dépasse 1 jour pointé.
- Totaux du mois : jours P, jours D, montant (taux réglables).
- **Exporter le mois** : un fichier Excel avec la feuille du mois.
  **Exporter l'année** : une feuille par mois pointé, comme ton fichier annuel.
  Sur téléphone, l'export ouvre la fenêtre de partage (OneDrive, mail…).
- Le commentaire est ajouté en note sur la cellule du jour dans Excel.
- Fonctionne hors connexion une fois installée.

Le code ne contient aucune donnée client : il peut être publié sans risque.
Au premier lancement, l'appli est vide. Restaure une fois le fichier `pointage_tama_depart.json`
(*Réglages et sauvegarde → Restaurer une sauvegarde*) : il contient tes chantiers, tes taux,
les blocs du tableau par entreprise et les pointages de décembre déjà saisis.
**Ce fichier ne doit pas être mis sur GitHub.**

## Mise en ligne (une seule fois) : GitHub Pages, gratuit

Une appli installable doit être servie en HTTPS. Le plus simple :

1. Sur github.com, dans l'organisation **Projection06**, crée un dépôt `pointage-chantiers`.
2. Glisse **tous les fichiers de ce dossier** dans le dépôt (bouton *Add file → Upload files*), puis valide.
3. *Settings → Pages* : Source = *Deploy from a branch*, branche `main`, dossier `/ (root)`, *Save*.
4. Après une minute, l'appli est disponible à l'adresse `https://projection06.github.io/pointage-chantiers/`.

## Installation

- **Android (Chrome)** : ouvre l'adresse, menu ⋮ → *Ajouter à l'écran d'accueil* → *Installer*.
- **Windows (Edge ou Chrome)** : ouvre l'adresse, puis l'icône *Installer l'application* dans la barre d'adresse.

## À savoir

- Les données sont enregistrées **sur l'appareil** : celles du téléphone ne sont pas visibles sur le PC.
  Pointe depuis le téléphone et exporte depuis le téléphone.
- Fais de temps en temps une sauvegarde (*Réglages et sauvegarde → Télécharger une sauvegarde*).
  Le fichier .json se restaure sur n'importe quel appareil.
- Ne désinstalle pas l'appli et ne vide pas les données du navigateur sans sauvegarde.

## Fichiers

- `index.html` : écran
- `app.js` : saisie, stockage, export
- `export.js` : construction du tableau Excel (blocs par entreprise, semaines, formules, couleurs, jours fériés grisés)
- `sw.js`, `manifest.webmanifest`, `icons/` : installation et mode hors connexion
- Bibliothèque Excel : ExcelJS (licence MIT), chargée depuis jsDelivr puis gardée en cache pour le hors connexion
