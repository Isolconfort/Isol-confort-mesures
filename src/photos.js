import { doc, getDoc } from "firebase/firestore";
import { db } from "./firebase";
import { get, put, newId } from "./storage";

const MAX_SIDE = 1280;
const MAX_CHARS = 700000; // un document Firestore est limité à 1 Mo

const loadImage = (file) => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => resolve({ img, url });
  img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("photo illisible")); };
  img.src = url;
});

const compress = async (file) => {
  const { img, url } = await loadImage(file);
  const canvas = document.createElement("canvas");
  try {
    let side = MAX_SIDE, quality = 0.75, data;
    do {
      const k = Math.min(1, side / Math.max(img.width, img.height));
      canvas.width = Math.max(1, Math.round(img.width * k));
      canvas.height = Math.max(1, Math.round(img.height * k));
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      data = canvas.toDataURL("image/jpeg", quality);
      side *= 0.8; quality = Math.max(0.5, quality - 0.1);
    } while (data.length > MAX_CHARS);
    if (!data.startsWith("data:image/jpeg")) throw new Error("photo illisible");
    return data;
  } finally {
    canvas.width = canvas.height = 0; // libère la mémoire tout de suite (iPhone)
    URL.revokeObjectURL(url);
  }
};

export const storePhoto = async (file) => {
  const photo = { id: newId(), data: await compress(file) };
  await put("photos", photo);
  return photo.id;
};

// `ref` : identifiant de photo, ou directement l'image pour les anciennes fiches.
export const loadPhoto = async (ficheId, ref) => {
  if (ref.startsWith("data:")) return ref;
  const local = await get("photos", ref).catch(() => null);
  if (local) return local.data;
  const snap = await getDoc(doc(db, "fiches", ficheId, "photos", ref));
  if (!snap.exists()) throw new Error("photo introuvable");
  return snap.data().data;
};

export const photosOf = (o) => o?.photoIds || o?.photos || [];
