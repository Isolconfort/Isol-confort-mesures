// node build.js -> index.html (page unique, sans dépendance)
const fs=require("fs"),r=f=>fs.readFileSync(__dirname+"/src/"+f,"utf8"),d=require("./src/data.js");
const meta="A mobile travel guide app for visitors to France. Tap a destination on a map of France to find places to stay, eat, go out, walk and visit, save favourites, see partner offers, read advice before travelling and find emergency numbers and hospitals. The owner edits everything in a French-language back office. Teal, sand and coral look. Also a city guide, trip companion or concierge app.";
fs.writeFileSync(__dirname+"/index.html",`<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${d.brand.name}</title><meta name="claude:search" content="${meta}"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;700&family=Young+Serif&display=swap">
<style id="css">${r("style.css")}</style></head><body>
<div id="bar"></div><nav class="tabs" id="tabs" aria-label="Main"></nav><main id="view"></main><div id="toast" role="status"></div>
<script type="application/json" id="data">${JSON.stringify(d).replace(/</g,"\\u003c")}</script>
<script type="application/json" id="map">${r("map.json")}</script>
<script id="code">${r("app.js")}</script>
</body></html>`);
