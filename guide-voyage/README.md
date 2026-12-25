# Guide de voyage

Appli pour les clients d'une activité de travel planner. Indépendante de l'appli de prise de mesures de ce dépôt.

- `src/data.js` : contenu de départ. `src/app.js`, `src/style.css` : l'appli. `src/map.json` : départements français.
- `node build.js` assemble le tout dans `index.html`, une page unique sans dépendance.
- Une fois publiée comme artifact, l'appli se modifie depuis « Gérer mon guide » (Tips, puis « Guide owner »). La version en ligne devient alors la référence : la relire avant toute republication depuis ces fichiers.

Fond de carte : [france-geojson](https://github.com/gregoiredavid/france-geojson) (données IGN et INSEE), simplifié.
