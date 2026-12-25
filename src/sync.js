import { collection, deleteDoc, doc, limit, onSnapshot, orderBy, query, setDoc, Timestamp } from "firebase/firestore";
import { onAuthStateChanged, signInWithEmailAndPassword } from "firebase/auth";
import { auth, db, TEAM_EMAIL } from "./firebase";
import { get, getAll, purgeFiche, put } from "./storage";
import { photosOf } from "./photos";

const KEEP_LOCAL_MS = 30 * 24 * 3600 * 1000;
const RETRY_MS = 30000;

let running = false, again = false, timer = null, listener = () => {};

const errorText = (e) => {
  if (e?.code === "permission-denied") return "Le cloud refuse l'accès (règles Firebase à mettre à jour).";
  if (e?.code === "resource-exhausted") return "Quota du cloud atteint, nouvel essai plus tard.";
  return `Envoi impossible : ${e?.message || e}`;
};

const usedPhotos = (f) => [f, f.draftItem, ...(f.items || [])].filter(Boolean).flatMap(photosOf);

// Hors réseau, setDoc/deleteDoc attendent simplement le retour de la connexion.
const push = async (id) => {
  const f = await get("fiches", id);
  if (!f) return;
  const ref = doc(db, "fiches", id);
  if (f.deleted) {
    for (const p of f.allPhotoIds || []) await deleteDoc(doc(ref, "photos", p));
    await deleteDoc(ref);
    await purgeFiche(f);
    return;
  }
  const done = await get("sync", id);
  if (done?.rev === f.rev) {
    if (f.statut === "terminee" && Date.now() - f.rev > KEEP_LOCAL_MS) await purgeFiche(f);
    return;
  }
  for (const p of usedPhotos(f)) {
    if (await get("sync", `${id}/${p}`)) continue;
    const photo = await get("photos", p);
    if (!photo) throw new Error("une photo manque sur ce téléphone");
    await setDoc(doc(ref, "photos", p), { data: photo.data });
    await put("sync", { id: `${id}/${p}` });
  }
  const { id: _id, createdAtMs, ...data } = f;
  await setDoc(ref, { ...data, createdAt: Timestamp.fromMillis(createdAtMs) });
  // Seulement après confirmation du serveur.
  await put("sync", { id, rev: f.rev });
};

const run = async () => {
  if (!auth.currentUser) return;
  if (running) { again = true; return; }
  running = true;
  let error = null;
  try {
    do {
      again = false; error = null;
      for (const f of await getAll("fiches")) {
        try { await push(f.id); } catch (e) { console.error(e); error = errorText(e); }
        listener({ changed: true });
      }
    } while (again);
  } catch (e) { error = errorText(e); }
  running = false;
  listener({ error, changed: true });
  if (error) requestSync(RETRY_MS);
};

export const requestSync = (delay = 0) => {
  clearTimeout(timer);
  timer = setTimeout(run, delay);
};

export const startSync = (onChange) => {
  listener = onChange;
  const wake = () => { if (document.visibilityState === "visible") requestSync(); };
  window.addEventListener("online", wake);
  document.addEventListener("visibilitychange", wake);
  const stopAuth = onAuthStateChanged(auth, (u) => { onChange({ connected: !!u }); if (u) requestSync(); });
  return () => {
    window.removeEventListener("online", wake);
    document.removeEventListener("visibilitychange", wake);
    stopAuth(); clearTimeout(timer); listener = () => {};
  };
};

export const watchFiches = (max, onData, onError) => onSnapshot(
  query(collection(db, "fiches"), orderBy("createdAt", "desc"), limit(max)),
  (snap) => onData(snap.docs.map((d) => ({ ...d.data(), id: d.id }))),
  (e) => onError(errorText(e)),
);

export const login = async (code) => {
  try { await signInWithEmailAndPassword(auth, TEAM_EMAIL, code); return null; }
  catch (e) {
    if (["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found"].includes(e.code)) return "Code incorrect.";
    if (e.code === "auth/network-request-failed") return "Pas de réseau, réessaie plus tard.";
    if (e.code === "auth/too-many-requests") return "Trop d'essais, attends quelques minutes.";
    if (["auth/operation-not-allowed", "auth/configuration-not-found"].includes(e.code)) return "La connexion n'est pas encore activée dans Firebase (voir README).";
    return `Connexion impossible : ${e.message}`;
  }
};
