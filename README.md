# Isol Confort — Prise de mesure

## Mise en service du cloud (à faire une fois)

Dans la [console Firebase](https://console.firebase.google.com/project/isol-confort-mesures-dc0d5), **dans cet ordre** :

1. **Authentication → Sign-in method** : activer « Adresse e-mail/Mot de passe ».
2. **Authentication → Users → Ajouter un utilisateur** : e-mail `equipe@isol-confort.invalid`,
   mot de passe = le code de l'équipe (long et difficile à deviner).
3. **Firestore Database → Règles** : remplacer tout le contenu par celui de `firestore.rules`, puis **Publier**.

Ensuite, sur chaque téléphone : ouvrir l'appli avec du réseau, entrer le code de l'équipe une fois,
puis ajouter l'appli à l'écran d'accueil.

Téléphone perdu : changer le mot de passe de cet utilisateur.

## Sauvegarde

- Chaque modification est écrite aussitôt sur le téléphone (IndexedDB, `src/storage.js`).
- Dès qu'il y a du réseau, la fiche, même non terminée, part dans Firestore (`src/sync.js`).
  Une fiche n'est marquée « Dans le cloud » qu'après confirmation du serveur.
- Les photos sont stockées une par une dans `fiches/{id}/photos` (limite Firestore : 1 Mo par document).
- Le téléphone garde les fiches terminées 30 jours après leur envoi.

## Déploiement Vercel

1. Importer ce dépôt sur GitHub
2. Connecter à Vercel
3. Build command: `npm run build`
4. Output directory: `build`
