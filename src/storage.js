// Sauvegarde sur le téléphone (IndexedDB). C'est la copie de référence d'une fiche
// tant que le cloud n'a pas confirmé l'avoir reçue.
//   fiches : la fiche sans ses photos    photos : { id, data }
//   sync   : ce que le serveur a confirmé — { id: <fiche>, rev } ou { id: "<fiche>/<photo>" }
let dbPromise = null;

const open = () => {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open("isol-confort", 1);
      req.onupgradeneeded = () => {
        ["fiches", "photos", "sync"].forEach((s) => req.result.createObjectStore(s, { keyPath: "id" }));
      };
      req.onsuccess = () => {
        const base = req.result;
        base.onclose = () => { dbPromise = null; };
        base.onversionchange = () => { base.close(); dbPromise = null; };
        resolve(base);
      };
      req.onerror = () => reject(req.error);
    });
    dbPromise.catch(() => { dbPromise = null; });
  }
  return dbPromise;
};

// Résout seulement quand la transaction est réellement écrite.
const attempt = async (stores, mode, fn) => {
  const base = await open();
  return new Promise((resolve, reject) => {
    const t = base.transaction(stores, mode);
    const req = fn(t);
    t.oncomplete = () => resolve(req?.result);
    t.onabort = t.onerror = () => reject(t.error || new Error("Écriture impossible"));
  });
};

const tx = async (stores, mode, fn) => {
  try { return await attempt(stores, mode, fn); }
  catch (e) {
    if (e?.name === "QuotaExceededError") throw e;
    dbPromise = null; // iOS coupe parfois la connexion en arrière-plan : on rouvre une fois.
    return attempt(stores, mode, fn);
  }
};

export const put = (store, value) => tx([store], "readwrite", (t) => t.objectStore(store).put(value));
export const get = (store, id) => tx([store], "readonly", (t) => t.objectStore(store).get(id));
export const getAll = (store) => tx([store], "readonly", (t) => t.objectStore(store).getAll());

export const purgeFiche = (f) => tx(["fiches", "photos", "sync"], "readwrite", (t) => {
  t.objectStore("fiches").delete(f.id);
  t.objectStore("sync").delete(f.id);
  (f.allPhotoIds || []).forEach((p) => {
    t.objectStore("photos").delete(p);
    t.objectStore("sync").delete(`${f.id}/${p}`);
  });
});

export const newId = () =>
  window.crypto?.randomUUID ? window.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

let lastRev = 0;
export const saveFiche = async (fiche) => {
  lastRev = Math.max(lastRev + 1, Date.now());
  const rec = { ...fiche, rev: lastRev };
  await put("fiches", rec);
  return rec;
};
