import { useState, useRef, useEffect } from "react";
import { newId, saveFiche as storeFiche, getAll, put } from "./storage";
import { loadPhoto, photosOf, storePhoto } from "./photos";
import Simulateur from "./Simulateur";
import { canSimulate } from "./simulation";
import { login, requestSync, startSync, watchFiches } from "./sync";

const OUVRAGES = [
  { id: "fenetre", label: "Fenêtre", icon: "🪟" },
  { id: "porte", label: "Porte", icon: "🚪" },
  { id: "volet_roulant", label: "Volet roulant", icon: "⬛" },
  { id: "volet_battant", label: "Volet battant", icon: "🔲" },
  { id: "coulissant", label: "Coulissant", icon: "↔️" },
  { id: "portail", label: "Portail", icon: "🏗️" },
  { id: "cloture", label: "Clôture", icon: "🔗" },
  { id: "pergola", label: "Pergola", icon: "⛺" },
  { id: "veranda", label: "Véranda", icon: "🏠" },
  { id: "store_banne", label: "Store banne", icon: "☂️" },
  { id: "store_interieur", label: "Store intérieur", icon: "🪟" },
  { id: "garage", label: "Porte de garage", icon: "🚗" },
  { id: "moustiquaire", label: "Moustiquaire", icon: "🦟" },
  { id: "autre", label: "Autre", icon: "➕" },
];

const RAL_COLORS = [
  { code: "RAL 9016", name: "Blanc signalisation", hex: "#F1F0EA" },
  { code: "RAL 9010", name: "Blanc pur", hex: "#F4F4F4" },
  { code: "RAL 9005", name: "Noir foncé", hex: "#0A0A0A" },
  { code: "RAL 7016", name: "Gris anthracite", hex: "#383E42" },
  { code: "RAL 7015", name: "Gris ardoise", hex: "#5C6268" },
  { code: "RAL 7035", name: "Gris clair", hex: "#CBD0CC" },
  { code: "RAL 8014", name: "Brun sépia", hex: "#4E3B2A" },
  { code: "RAL 8017", name: "Brun chocolat", hex: "#3E2723" },
  { code: "RAL 6005", name: "Vert mousse", hex: "#2D4A3E" },
  { code: "RAL 5010", name: "Bleu gentiane", hex: "#1F4788" },
  { code: "RAL 3009", name: "Rouge oxyde", hex: "#6D2B2B" },
  { code: "RAL 1013", name: "Blanc perlé", hex: "#EAE6D7" },
  { code: "RAL 1015", name: "Ivoire clair", hex: "#E8DABE" },
  { code: "RAL 6009", name: "Vert sapin", hex: "#27352A" },
  { code: "RAL 8019", name: "Gris brun", hex: "#3D3635" },
];

const OUTILS_SPECIAUX = [
  "Échelle > 6m", "Nacelle / échafaudage", "Perceuse à percussion",
  "Meuleuse", "Niveau laser", "Chalumeau / décapeur",
  "Aspirateur industriel", "Clé dynamométrique",
];

const getOuvrage = (id) => OUVRAGES.find((o) => o.id === id);
const couleurLabel = (item) =>
  item.couleurRAL ? `${item.couleurRAL.code} — ${item.couleurRAL.name}` : item.couleurCustom || "Non définie";

const emptyItem = () => ({
  uid: newId(),
  type: "", labelAutre: "", largeur: "", hauteur: "",
  avecProfondeur: false, profondeur: "", reference: "",
  couleurRAL: null, couleurCustom: "", bicolore: false,
  couleurInt: null, couleurIntCustom: "",
  precisions: "", notes: "", photoIds: [],
});

const emptyForm = () => ({
  id: newId(), statut: "brouillon", createdAtMs: Date.now(), draftItem: null, allPhotoIds: [],
  chantierNom: "", chantierAdresse: "", clientNom: "", clientTel: "", technicien: "",
  date: new Date().toISOString().slice(0, 10),
  items: [], promesses: "", outils: [], observations: "", photoIds: [],
  sigMacon: null, sigClient: null, nomMacon: "", nomClient: "",
});

const itemHasContent = (i) => !!i && !!(i.type || photosOf(i).length);
const formHasContent = (f) =>
  !!(f.chantierNom || f.chantierAdresse || f.clientNom || f.clientTel || f.technicien || f.gps || f.items.length || itemHasContent(f.draftItem));

// Fiche ouverte : rouverte automatiquement si le téléphone ferme l'appli (appareil photo, appel…).
const OPEN_KEY = "ficheOuverte";
const rememberOpenFiche = (id) => { try { localStorage.setItem(OPEN_KEY, id); } catch (e) { /* mode privé */ } };
const openFicheId = () => { try { return localStorage.getItem(OPEN_KEY); } catch (e) { return null; } };
export const forgetOpenFiche = () => { try { localStorage.removeItem(OPEN_KEY); } catch (e) { /* mode privé */ } };

const C = { orange: "#E8500A", dark: "#1A1A1A", bg: "#F5F4F0", white: "#fff", gray: "#888", light: "#E0DDD8", soft: "#FAFAFA", border: "#F0EEE9" };

const S = {
  app: { minHeight: "100vh", background: C.bg, fontFamily: "'Inter', system-ui, sans-serif", color: C.dark },
  header: { background: "#1C1C1C", padding: "14px 18px", display: "flex", alignItems: "center", gap: 12, position: "sticky", top: 0, zIndex: 100 },
  headerLogo: { width: 34, height: 34, background: C.orange, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 },
  body: { maxWidth: 640, margin: "0 auto", padding: "18px 14px 60px" },
  card: { background: C.white, borderRadius: 14, padding: 18, marginBottom: 14, boxShadow: "0 1px 4px rgba(0,0,0,0.06)" },
  cardTitle: { fontSize: 12, fontWeight: 700, color: C.gray, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 12 },
  label: { fontSize: 13, fontWeight: 600, color: "#444", marginBottom: 5, display: "block" },
  input: { width: "100%", padding: "11px 13px", borderRadius: 10, border: `1.5px solid ${C.light}`, fontSize: 15, fontFamily: "inherit", background: C.soft, boxSizing: "border-box", marginBottom: 12, outline: "none" },
  textarea: { width: "100%", padding: "11px 13px", borderRadius: 10, border: `1.5px solid ${C.light}`, fontSize: 14, fontFamily: "inherit", background: C.soft, boxSizing: "border-box", marginBottom: 12, outline: "none", resize: "vertical", minHeight: 70 },
  row: { display: "flex", gap: 10 },
  flex1: { flex: 1 },
  btnPrimary: { width: "100%", padding: "15px", background: C.orange, color: "#fff", border: "none", borderRadius: 12, fontSize: 16, fontWeight: 700, cursor: "pointer", marginTop: 6 },
  btnSecondary: { width: "100%", padding: "13px", background: "#F0EEE9", color: "#333", border: "none", borderRadius: 12, fontSize: 14, fontWeight: 600, cursor: "pointer", marginTop: 6 },
  btnSmall: { padding: "8px 14px", background: "#F0EEE9", color: "#555", border: "none", borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer" },
  btnDanger: { padding: "8px 14px", background: "#FEE8E8", color: "#C0392B", border: "none", borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer" },
  btnGreen: { width: "100%", padding: "15px", background: "#2E7D32", color: "#fff", border: "none", borderRadius: 12, fontSize: 16, fontWeight: 700, cursor: "pointer", marginTop: 6 },
  btnBlue: { width: "100%", padding: "13px", background: "#1565C0", color: "#fff", border: "none", borderRadius: 12, fontSize: 14, fontWeight: 600, cursor: "pointer", marginTop: 6 },
  checkRow: { display: "flex", alignItems: "center", gap: 10, padding: "9px 0", borderBottom: `1px solid ${C.border}`, cursor: "pointer" },
  checkbox: (c) => ({ width: 22, height: 22, borderRadius: 6, border: c ? "none" : "2px solid #CCC", background: c ? C.orange : C.white, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }),
  tag: (g) => ({ display: "inline-block", padding: "3px 9px", background: g ? "#E8F5E9" : "#FFF0E8", color: g ? "#2E7D32" : C.orange, borderRadius: 20, fontSize: 11, fontWeight: 600, marginRight: 5, marginBottom: 5 }),
  ouvrageGrid: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 },
  ouvrageBtn: (a) => ({ background: a ? C.orange : "#F5F4F0", border: a ? `2px solid ${C.orange}` : "2px solid transparent", borderRadius: 12, padding: "11px 6px", display: "flex", flexDirection: "column", alignItems: "center", gap: 5, cursor: "pointer" }),
  ralGrid: { display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 7 },
  ralSwatch: (s, h) => ({ width: "100%", aspectRatio: "1", borderRadius: 7, background: h, border: s ? `3px solid ${C.orange}` : `2px solid ${C.light}`, cursor: "pointer", transform: s ? "scale(1.12)" : "scale(1)" }),
  photoGrid: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginTop: 8 },
  photoThumb: { aspectRatio: "1", borderRadius: 9, objectFit: "cover", width: "100%", border: `2px solid ${C.light}` },
  photoAdd: { aspectRatio: "1", borderRadius: 9, border: "2px dashed #CCC", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", background: "#F9F8F5", gap: 3 },
  sigCanvas: { border: `2px solid ${C.light}`, borderRadius: 12, background: C.soft, width: "100%", touchAction: "none", cursor: "crosshair", display: "block" },
  itemCard: { background: "#FFF8F5", border: `1.5px solid #FFDCC8`, borderRadius: 12, padding: 13, marginBottom: 10 },
  itemNum: { width: 26, height: 26, borderRadius: "50%", background: C.orange, color: "#fff", fontSize: 12, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  summaryRow: { display: "flex", justifyContent: "space-between", padding: "9px 0", borderBottom: `1px solid ${C.border}`, fontSize: 13, gap: 10 },
  summaryKey: { color: C.gray, fontWeight: 500, flexShrink: 0 },
  summaryVal: { color: C.dark, fontWeight: 600, textAlign: "right" },
};

// ─── PDF EXPORT ───────────────────────────────────────────────────────────────

const escapeHTML = (v) => {
  if (typeof v === "string") return v.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  if (Array.isArray(v)) return v.map(escapeHTML);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, escapeHTML(x)]));
  return v;
};

const exportPDF = async (fiche) => {
  // Ouvrir la fenêtre tout de suite, sinon le téléphone la bloque.
  const win = window.open("", "_blank");
  if (!win) { alert("Le téléphone a bloqué l'ouverture du PDF. Autorise les fenêtres pop-up pour ce site."); return; }
  win.document.write("Préparation du PDF…");
  let missing = 0;
  const resolvePhotos = async (o) => {
    const data = await Promise.all(photosOf(o).map((ref) => loadPhoto(fiche.id, ref).catch(() => { missing++; return null; })));
    return { ...o, photos: data.filter(Boolean) };
  };
  const form = escapeHTML({ ...(await resolvePhotos(fiche)), items: await Promise.all((fiche.items || []).map(resolvePhotos)) });

  const getO = (id) => OUVRAGES.find((o) => o.id === id);
  const cl = (item) => item.couleurRAL ? `${item.couleurRAL.code} — ${item.couleurRAL.name}` : item.couleurCustom || "Non définie";

  const itemsHTML = (form.items || []).map((item, i) => {
    const o = getO(item.type);
    const label = item.type === "autre" ? (item.labelAutre || "Autre") : o?.label;
    const surf = item.largeur && item.hauteur ? `${((+item.largeur * +item.hauteur) / 1000000).toFixed(3)} m²` : "";
    return `
      <div style="background:#FFF8F5;border:1.5px solid #FFDCC8;border-radius:10px;padding:12px;margin-bottom:10px;">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
          <div style="width:24px;height:24px;border-radius:50%;background:#E8500A;color:white;font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center;">${i + 1}</div>
          <strong style="font-size:14px;">${o?.icon || ""} ${label}</strong>
        </div>
        ${item.reference ? `<div style="font-size:12px;color:#555;margin-bottom:3px;">Réf. : ${item.reference}</div>` : ""}
        <div style="font-size:12px;color:#555;margin-bottom:3px;">Dimensions : ${item.largeur || "?"}×${item.hauteur || "?"} mm${item.avecProfondeur && item.profondeur ? ` × prof. ${item.profondeur} mm` : ""}${surf ? ` — ${surf}` : ""}</div>
        <div style="font-size:12px;color:#555;margin-bottom:3px;">Couleur ext. : ${cl(item)}</div>
        ${item.bicolore ? `<div style="font-size:12px;color:#555;margin-bottom:3px;">Couleur int. : ${item.couleurInt ? `${item.couleurInt.code} — ${item.couleurInt.name}` : item.couleurIntCustom || "—"}</div>` : ""}
        ${item.precisions ? `<div style="font-size:12px;background:#FFFBF0;border:1px solid #F5D67A;border-radius:6px;padding:5px 8px;margin-top:4px;white-space:pre-line;">🔧 ${item.precisions}</div>` : ""}
        ${item.notes ? `<div style="font-size:12px;color:#777;font-style:italic;margin-top:4px;">📝 ${item.notes}</div>` : ""}
        ${item.photos && item.photos.length > 0 ? `
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:8px;">
            ${item.photos.map(p => `<img src="${p}" style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:6px;border:1px solid #E0DDD8;" />`).join("")}
          </div>` : ""}
      </div>`;
  }).join("");

  const sigSection = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:8px;">
      <div>
        <div style="font-size:11px;color:#888;margin-bottom:4px;">Poseur — ${form.nomMacon || "—"}</div>
        ${form.sigMacon ? `<img src="${form.sigMacon}" style="width:100%;height:70px;border:1px solid #E0DDD8;border-radius:8px;object-fit:contain;" />` : `<div style="height:70px;border:2px dashed #CCC;border-radius:8px;display:flex;align-items:center;justify-content:center;color:#CCC;font-size:11px;">Non signé</div>`}
      </div>
      <div>
        <div style="font-size:11px;color:#888;margin-bottom:4px;">Client — ${form.nomClient || "—"}</div>
        ${form.sigClient ? `<img src="${form.sigClient}" style="width:100%;height:70px;border:1px solid #E0DDD8;border-radius:8px;object-fit:contain;" />` : `<div style="height:70px;border:2px dashed #CCC;border-radius:8px;display:flex;align-items:center;justify-content:center;color:#CCC;font-size:11px;">Non signé</div>`}
      </div>
    </div>`;

  const html = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <title>Fiche mesure — ${form.chantierNom}</title>
  <style>
    body { font-family: 'Inter', Arial, sans-serif; color: #1A1A1A; margin: 0; padding: 0; background: #fff; }
    .header { background: #1C1C1C; color: white; padding: 18px 24px; display: flex; align-items: center; gap: 12px; }
    .logo { width: 36px; height: 36px; background: #E8500A; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 20px; }
    .body { padding: 20px 24px; max-width: 700px; margin: 0 auto; }
    .card { background: #fff; border: 1px solid #E0DDD8; border-radius: 12px; padding: 16px; margin-bottom: 14px; }
    .card-title { font-size: 11px; font-weight: 700; color: #888; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 10px; }
    .row { display: flex; justify-content: space-between; padding: 7px 0; border-bottom: 1px solid #F0EEE9; font-size: 13px; }
    .key { color: #888; font-weight: 500; }
    .val { color: #1A1A1A; font-weight: 600; text-align: right; }
    .tag { display: inline-block; padding: 3px 9px; background: #FFF0E8; color: #E8500A; border-radius: 20px; font-size: 11px; font-weight: 600; margin-right: 5px; margin-bottom: 5px; }
    @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
  </style>
</head>
<body>
  <div class="header">
    <div class="logo">🏗️</div>
    <div>
      <div style="font-size:16px;font-weight:700;">Isol Confort</div>
      <div style="font-size:11px;color:#999;">Fiche de prise de mesure</div>
    </div>
    <div style="margin-left:auto;font-size:12px;color:#999;">Généré le ${new Date().toLocaleDateString("fr-FR")}</div>
  </div>
  <div class="body">
    <div class="card">
      <div class="card-title">📋 Chantier</div>
      ${[["Client", form.chantierNom], ["Adresse", form.chantierAdresse], ["Contact", form.clientNom + (form.clientTel ? ` — ${form.clientTel}` : "")], ["Technicien", form.technicien], ["Date", form.date]].filter(([, v]) => v).map(([k, v]) => `<div class="row"><span class="key">${k}</span><span class="val">${v}</span></div>`).join("")}
      ${form.gps ? `<div class="row"><span class="key">📍 GPS</span><span class="val"><a href="https://www.google.com/maps?q=${form.gps.lat},${form.gps.lng}" target="_blank" style="color:#1565C0;">${form.gps.lat.toFixed(5)}, ${form.gps.lng.toFixed(5)} — Ouvrir Maps</a></span></div>` : ""}
    </div>
    <div class="card">
      <div class="card-title">📐 Relevés (${(form.items || []).length} ouvrage${(form.items || []).length > 1 ? "s" : ""})</div>
      ${itemsHTML}
    </div>
    ${form.promesses ? `<div class="card"><div class="card-title">🤝 Promesses client</div><p style="font-size:13px;line-height:1.6;white-space:pre-line;color:#333;margin:0;">${form.promesses}</p></div>` : ""}
    ${form.outils && form.outils.length > 0 ? `<div class="card"><div class="card-title">🔧 Outils à prévoir</div>${form.outils.map(o => `<span class="tag">${o}</span>`).join("")}${form.observations ? `<p style="font-size:12px;color:#555;margin-top:6px;">${form.observations}</p>` : ""}</div>` : ""}
    ${form.photos && form.photos.length > 0 ? `<div class="card"><div class="card-title">📸 Photos chantier</div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:8px;">${form.photos.map(p => `<img src="${p}" style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px;border:1px solid #E0DDD8;" />`).join("")}</div></div>` : ""}
    <div class="card">
      <div class="card-title">✍️ Signatures</div>
      ${sigSection}
    </div>
  </div>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
  await Promise.all(Array.from(win.document.images).map((i) => i.decode().catch(() => {})));
  if (missing) alert(`${missing} photo(s) indisponible(s) sans réseau : elles ne sont pas dans ce PDF.`);
  win.print();
};

// ─── SIGNATURE CANVAS ────────────────────────────────────────────────────────

function SignatureCanvas({ label, onSave }) {
  const ref = useRef(null);
  const drawing = useRef(false);
  const [signed, setSigned] = useState(false);
  const getPos = (e, c) => {
    const r = c.getBoundingClientRect();
    if (e.touches) return { x: (e.touches[0].clientX - r.left) * (c.width / r.width), y: (e.touches[0].clientY - r.top) * (c.height / r.height) };
    return { x: (e.clientX - r.left) * (c.width / r.width), y: (e.clientY - r.top) * (c.height / r.height) };
  };
  const start = (e) => { e.preventDefault(); drawing.current = true; const c = ref.current; const ctx = c.getContext("2d"); const p = getPos(e, c); ctx.beginPath(); ctx.moveTo(p.x, p.y); };
  const draw = (e) => { e.preventDefault(); if (!drawing.current) return; const c = ref.current; const ctx = c.getContext("2d"); ctx.strokeStyle = "#1A1A1A"; ctx.lineWidth = 2.5; ctx.lineCap = "round"; const p = getPos(e, c); ctx.lineTo(p.x, p.y); ctx.stroke(); setSigned(true); };
  const stop = (e) => { e?.preventDefault(); const was = drawing.current; drawing.current = false; if ((was || e?.type === "click") && signed && ref.current) onSave(ref.current.toDataURL()); };
  const clear = () => { ref.current.getContext("2d").clearRect(0, 0, ref.current.width, ref.current.height); setSigned(false); onSave(null); };
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ fontSize: 11, color: C.gray, marginBottom: 5, fontStyle: "italic" }}>{label}</div>
      <canvas ref={ref} width={560} height={150} style={{ ...S.sigCanvas, height: 110 }}
        onMouseDown={start} onMouseMove={draw} onMouseUp={stop} onMouseLeave={stop}
        onTouchStart={start} onTouchMove={draw} onTouchEnd={stop} />
      <div style={{ display: "flex", gap: 8, marginTop: 5 }}>
        {signed && <button style={S.btnSmall} onClick={stop}>✅ Valider</button>}
        <button style={S.btnDanger} onClick={clear}>🗑️ Effacer</button>
      </div>
    </div>
  );
}

function Photo({ ficheId, photo }) {
  const [src, setSrc] = useState(null);
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(false);
  useEffect(() => {
    let active = true;
    loadPhoto(ficheId, photo).then((d) => active && setSrc(d), () => active && setFailed(true));
    return () => { active = false; };
  }, [ficheId, photo]);
  if (src) {
    return (
      <>
        <img src={src} style={{ ...S.photoThumb, cursor: "zoom-in" }} alt="" onClick={() => setZoom(true)} />
        {zoom && <div role="dialog" aria-label="Photo agrandie" onClick={() => setZoom(false)} style={{ position: "fixed", inset: 0, zIndex: 150, background: `#111 url(${src}) center / contain no-repeat` }}><span style={{ position: "absolute", top: 12, right: 12, background: "#333", color: "#fff", borderRadius: 10, padding: "9px 14px", fontSize: 13, fontWeight: 700 }}>✕ Fermer</span></div>}
      </>
    );
  }
  return <div style={{ ...S.photoAdd, cursor: "default", fontSize: 11, color: "#999", textAlign: "center" }}>{failed ? "Photo indisponible" : "⏳"}</div>;
}

function PhotoPicker({ ficheId, photos, onFiles, onRemove, onSimulate }) {
  const cameraRef = useRef(null);
  const galleryRef = useRef(null);
  const pick = (e) => { const files = Array.from(e.target.files); e.target.value = ""; if (files.length) onFiles(files); };
  return (
    <>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" style={{ display: "none" }} onChange={pick} />
      <input ref={galleryRef} type="file" accept="image/*" multiple style={{ display: "none" }} onChange={pick} />
      <div style={S.photoGrid}>
        {photos.map((p) => (
          <div key={p} style={{ position: "relative" }}>
            <Photo ficheId={ficheId} photo={p} />
            <button aria-label="Retirer la photo" onClick={() => window.confirm("Retirer cette photo ?") && onRemove(p)} style={{ position: "absolute", top: 3, right: 3, background: "#C0392B", color: "#fff", border: "none", borderRadius: "50%", width: 28, height: 28, cursor: "pointer", fontSize: 13 }}>✕</button>
            {onSimulate && <button onClick={() => onSimulate(p)} style={{ position: "absolute", left: 5, right: 5, bottom: 5, background: "rgba(232,80,10,0.92)", color: "#fff", border: "none", borderRadius: 7, padding: "7px 2px", fontSize: 11, fontWeight: 700, cursor: "pointer" }}>🪄 Simuler</button>}
          </div>
        ))}
        <div style={S.photoAdd} onClick={() => cameraRef.current.click()}><span style={{ fontSize: 24 }}>📷</span><span style={{ fontSize: 11, color: "#777" }}>Prendre</span></div>
        <div style={S.photoAdd} onClick={() => galleryRef.current.click()}><span style={{ fontSize: 24 }}>🖼️</span><span style={{ fontSize: 11, color: "#777" }}>Galerie</span></div>
      </div>
    </>
  );
}

function RalPicker({ value, customValue, onChange, onCustomChange }) {
  return (
    <div>
      <div style={S.ralGrid}>
        {RAL_COLORS.map((c) => (
          <div key={c.code} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
            <div style={S.ralSwatch(value?.code === c.code, c.hex)} onClick={() => { onChange(value?.code === c.code ? null : c); onCustomChange(""); }} title={c.code} />
            <span style={{ fontSize: 7, color: C.gray, textAlign: "center" }}>{c.code.replace("RAL ", "")}</span>
          </div>
        ))}
      </div>
      <input style={{ ...S.input, marginTop: 8, marginBottom: 4 }} value={customValue} placeholder="Ou saisir RAL personnalisé…" onChange={(e) => { onCustomChange(e.target.value); onChange(null); }} />
      {value && <div style={{ fontSize: 12, color: C.orange, fontWeight: 700, marginBottom: 6 }}>✓ {value.code} — {value.name}</div>}
    </div>
  );
}

// L'ouvrage en cours de saisie vit dans la fiche : il est sauvegardé avant même d'être validé.
function AddItemForm({ ficheId, item, setItem, onFiles, onValidate, onCancel, index, editing }) {
  const upd = (k, v) => setItem((p) => ({ ...p, [k]: v }));
  const [simulated, setSimulated] = useState(null); // photo ouverte dans le simulateur
  const simulationRef = useRef(null);
  const startSimulation = async (e) => {
    const files = Array.from(e.target.files); e.target.value = "";
    if (!files.length) return;
    const [id] = await onFiles(files);
    if (id) setSimulated(id);
  };
  const ouvrage = getOuvrage(item.type);
  const canValidate = item.type && item.largeur && item.hauteur;
  return (
    <div style={{ ...S.card, border: `2px solid ${C.orange}` }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={S.itemNum}>{index}</div>
          <span style={{ fontSize: 15, fontWeight: 700 }}>{editing ? "Modifier le relevé" : "Nouveau relevé"}</span>
        </div>
        {onCancel && <button style={S.btnDanger} onClick={onCancel}>✕ Annuler</button>}
      </div>
      <div style={S.cardTitle}>Type d'ouvrage</div>
      <div style={S.ouvrageGrid}>
        {OUVRAGES.map((o) => (
          <button key={o.id} style={S.ouvrageBtn(item.type === o.id)} onClick={() => upd("type", o.id)}>
            <span style={{ fontSize: 22 }}>{o.icon}</span>
            <span style={{ fontSize: 10, fontWeight: 600, color: item.type === o.id ? "#fff" : "#333", textAlign: "center" }}>{o.label}</span>
          </button>
        ))}
      </div>
      {item.type === "autre" && <div style={{ marginTop: 10 }}><label style={S.label}>Préciser</label><input style={S.input} value={item.labelAutre} onChange={(e) => upd("labelAutre", e.target.value)} placeholder="Ex: Claustra, moustiquaire…" /></div>}
      {item.type && (<>
        <div style={{ marginTop: 14 }}><label style={S.label}>Référence / modèle</label><input style={S.input} value={item.reference} onChange={(e) => upd("reference", e.target.value)} placeholder="Ex: Oknoplast PIXEL, Bubendorff…" /></div>
        <div style={S.cardTitle}>📐 Dimensions (mm)</div>
        <div style={S.row}>
          <div style={S.flex1}><label style={S.label}>Largeur *</label><input style={S.input} type="number" value={item.largeur} onChange={(e) => upd("largeur", e.target.value)} placeholder="1200" /></div>
          <div style={S.flex1}><label style={S.label}>Hauteur *</label><input style={S.input} type="number" value={item.hauteur} onChange={(e) => upd("hauteur", e.target.value)} placeholder="1400" /></div>
        </div>
        <div style={{ ...S.checkRow, marginBottom: 10 }} onClick={() => upd("avecProfondeur", !item.avecProfondeur)}>
          <div style={S.checkbox(item.avecProfondeur)}>{item.avecProfondeur && <span style={{ color: "#fff", fontSize: 13 }}>✓</span>}</div>
          <span style={{ fontSize: 13 }}>Préciser la profondeur / tableau</span>
        </div>
        {item.avecProfondeur && <div style={{ marginBottom: 10 }}><label style={S.label}>Profondeur (mm)</label><input style={S.input} type="number" value={item.profondeur} onChange={(e) => upd("profondeur", e.target.value)} placeholder="80" /></div>}
        {item.largeur && item.hauteur && <div style={{ background: "#FFF0E8", borderRadius: 8, padding: "7px 12px", marginBottom: 12, fontSize: 12, color: C.orange, fontWeight: 700 }}>📏 Surface : {((+item.largeur * +item.hauteur) / 1000000).toFixed(3)} m²</div>}
        <div style={S.cardTitle}>🎨 Couleur RAL extérieure</div>
        <RalPicker value={item.couleurRAL} customValue={item.couleurCustom} onChange={(v) => upd("couleurRAL", v)} onCustomChange={(v) => upd("couleurCustom", v)} />
        <div style={S.checkRow} onClick={() => upd("bicolore", !item.bicolore)}>
          <div style={S.checkbox(item.bicolore)}>{item.bicolore && <span style={{ color: "#fff", fontSize: 13 }}>✓</span>}</div>
          <span style={{ fontSize: 13 }}>Bicolore — couleur intérieure différente</span>
        </div>
        {item.bicolore && <div style={{ marginTop: 10 }}><div style={S.cardTitle}>🎨 Couleur RAL intérieure</div><RalPicker value={item.couleurInt} customValue={item.couleurIntCustom || ""} onChange={(v) => upd("couleurInt", v)} onCustomChange={(v) => upd("couleurIntCustom", v)} /></div>}
        <div style={{ marginTop: 10 }}>
          <label style={S.label}>🔧 Précisions techniques</label>
          <textarea style={{ ...S.textarea, background: "#FFFBF0", border: "1.5px solid #F5D67A" }} value={item.precisions} onChange={(e) => upd("precisions", e.target.value)} placeholder={"Ex: Oknoplast PIXEL — OF ouvrant à la française\nPose en rénovation sur ancien cadre\nOu: Pose neuf — tapées 140mm (isolant 120mm)\nOB oscillo-battant côté gauche, PF2 double vantaux..."} />
        </div>
        <div style={{ marginTop: 4 }}><label style={S.label}>📝 Notes / particularités chantier</label><textarea style={S.textarea} value={item.notes} onChange={(e) => upd("notes", e.target.value)} placeholder="Feuillure, tableau biais, obstacle, détail de pose…" /></div>
        <div style={S.cardTitle}>📸 Photos</div>
        {canSimulate(item.type) && (
          <>
            <input ref={simulationRef} type="file" accept="image/*" capture="environment" style={{ display: "none" }} onChange={startSimulation} />
            <button style={{ ...S.btnSecondary, marginTop: 0, background: "#FFF0E8", color: C.orange }} onClick={() => simulationRef.current.click()}>🪄 Voir l'ouvrage sur une photo</button>
            <div style={{ fontSize: 12, color: C.gray, margin: "5px 0 0" }}>Prends la photo, ou touche « Simuler » sur une photo ci-dessous.</div>
          </>
        )}
        {simulated && <Simulateur ficheId={ficheId} photo={simulated} item={item} label={`${ouvrage.icon} ${ouvrage.label}`} couleurs={RAL_COLORS} onClose={() => setSimulated(null)}
          onSave={async (image) => { if ((await onFiles([image])).length) setSimulated(null); }} />}
        <PhotoPicker ficheId={ficheId} photos={item.photoIds} onSimulate={canSimulate(item.type) ? setSimulated : null} onFiles={onFiles} onRemove={(p) => setItem((prev) => ({ ...prev, photoIds: prev.photoIds.filter((x) => x !== p) }))} />
        <button style={{ ...S.btnGreen, opacity: canValidate ? 1 : 0.4 }} onClick={() => canValidate && onValidate()} disabled={!canValidate}>✅ Valider ce relevé</button>
        {!canValidate && <div style={{ textAlign: "center", fontSize: 12, color: C.gray, marginTop: 4 }}>Largeur et hauteur obligatoires</div>}
      </>)}
    </div>
  );
}

function ItemSummaryCard({ ficheId, item, index, onDelete, onEdit }) {
  const [open, setOpen] = useState(false);
  const o = getOuvrage(item.type);
  const label = item.type === "autre" ? (item.labelAutre || "Autre") : o?.label;
  return (
    <div style={S.itemCard}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={S.itemNum}>{index}</div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 14 }}>{o?.icon} {label}</div>
            <div style={{ fontSize: 12, color: C.gray }}>{item.largeur}×{item.hauteur} mm{item.reference ? ` — ${item.reference}` : ""}</div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <button style={S.btnSmall} onClick={() => setOpen(!open)}>{open ? "▲" : "▼"}</button>
          {onEdit && <button aria-label="Modifier le relevé" style={S.btnSmall} onClick={onEdit}>✏️</button>}
          {onDelete && <button style={S.btnDanger} onClick={onDelete}>🗑️</button>}
        </div>
      </div>
      {open && (
        <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px solid #FFDCC8" }}>
          {item.avecProfondeur && item.profondeur && <div style={{ fontSize: 12, color: "#555", marginBottom: 3 }}>Profondeur : {item.profondeur} mm</div>}
          <div style={{ fontSize: 12, color: "#555", marginBottom: 3 }}>Couleur ext. : {couleurLabel(item)}</div>
          {item.bicolore && <div style={{ fontSize: 12, color: "#555", marginBottom: 3 }}>Couleur int. : {item.couleurInt ? `${item.couleurInt.code}` : item.couleurIntCustom || "—"}</div>}
          {item.precisions && <div style={{ fontSize: 12, background: "#FFFBF0", border: "1px solid #F5D67A", borderRadius: 6, padding: "5px 8px", marginBottom: 4, whiteSpace: "pre-line" }}>🔧 {item.precisions}</div>}
          {item.notes && <div style={{ fontSize: 12, color: "#777", fontStyle: "italic" }}>📝 {item.notes}</div>}
          {photosOf(item).length > 0 && <div style={S.photoGrid}>{photosOf(item).map((p, i) => <Photo key={i} ficheId={ficheId} photo={p} />)}</div>}
        </div>
      )}
    </div>
  );
}

const STEPS = ["Chantier", "Relevés", "Options", "Signatures", "Récap"];

export default function App() {
  const [ready, setReady] = useState(false);
  const [view, setView] = useState("home");
  const [form, setForm] = useState(emptyForm);   // fiche en cours de saisie
  const [step, setStep] = useState(0);
  const [detail, setDetail] = useState(null);    // fiche consultée
  const [remote, setRemote] = useState([]);
  const [remoteError, setRemoteError] = useState(null);
  const [locals, setLocals] = useState([]);
  const [confirmed, setConfirmed] = useState({}); // id → rev reçue par le serveur
  const [max, setMax] = useState(30);
  const [connected, setConnected] = useState(null);
  const [syncError, setSyncError] = useState(null);
  const [localError, setLocalError] = useState(null);
  const [busy, setBusy] = useState(null);
  const [notice, setNotice] = useState(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [code, setCode] = useState("");
  const [loginError, setLoginError] = useState(null);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const refreshLocals = async () => {
    const [fs, sy] = await Promise.all([getAll("fiches"), getAll("sync")]);
    setLocals(fs);
    setConfirmed(Object.fromEntries(sy.map((x) => [x.id, x.rev])));
    return fs;
  };

  const localFailure = (e) => {
    console.error(e);
    setLocalError(e?.name === "QuotaExceededError"
      ? "La mémoire du téléphone est pleine : libère de la place, la saisie n'est plus sauvegardée."
      : "La sauvegarde sur ce téléphone ne fonctionne pas (navigation privée ?). Ne ferme pas l'appli avant d'avoir noté tes mesures.");
  };

  // Démarrage : retrouve la fiche qui était ouverte.
  useEffect(() => {
    let done = false;
    const finish = () => { done = true; setReady(true); };
    const guard = setTimeout(() => { if (!done) { localFailure(new Error("IndexedDB ne répond pas")); finish(); } }, 5000);
    navigator.storage?.persist?.().catch(() => {});
    refreshLocals().then((fs) => {
      if (done) return;
      const f = fs.find((x) => x.id === openFicheId() && x.statut === "brouillon" && !x.deleted);
      if (f) { setForm(f); setStep(f.step || 0); setView("new"); setNotice("✅ Fiche retrouvée : tu reprends là où tu en étais."); }
      finish();
    }).catch((e) => { if (!done) { localFailure(e); finish(); } });
    return () => { done = true; clearTimeout(guard); };
  }, []);

  // Sauvegarde sur le téléphone à chaque modification, puis envoi au cloud.
  useEffect(() => {
    if (!ready || !formHasContent(form)) return;
    storeFiche({ ...form, step }).then(() => { setLocalError(null); requestSync(4000); }, localFailure);
  }, [ready, form, step]);

  useEffect(() => startSync((s) => {
    if ("connected" in s) setConnected(s.connected);
    if ("error" in s) setSyncError(s.error);
    if (s.changed) refreshLocals().catch(localFailure);
  }), []);

  useEffect(() => {
    if (!connected) return undefined;
    let retry = null, stop = () => {};
    const listen = () => {
      stop = watchFiches(max, (d) => { setRemote(d); setRemoteError(null); }, (e) => { setRemoteError(e); retry = setTimeout(listen, 30000); });
    };
    listen();
    return () => { clearTimeout(retry); stop(); };
  }, [connected, max]);

  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(t);
  }, [notice]);

  // La copie du téléphone prime : elle est toujours au moins aussi récente que celle du cloud.
  const localIds = new Set(locals.map((f) => f.id));
  const time = (f) => f.createdAtMs || f.createdAt?.toMillis?.() || 0;
  const fiches = [...locals.filter((f) => !f.deleted), ...remote.filter((f) => !localIds.has(f.id))].sort((a, b) => time(b) - time(a));
  const drafts = locals.filter((f) => f.statut === "brouillon" && !f.deleted);
  const pending = locals.filter((f) => confirmed[f.id] !== f.rev && !f.deleted).length;

  const go = (v) => { setView(v); setConfirmDelete(null); refreshLocals().catch(localFailure); window.scrollTo(0, 0); };
  const goHome = () => { forgetOpenFiche(); go("home"); };
  const openDraft = (f) => {
    rememberOpenFiche(f.id);
    if (f.id !== form.id) { setForm(f); setStep(f.step || 0); } // sinon elle est déjà en mémoire, à jour
    go("new");
  };

  const setDraftItem = (fn) => setForm((f) => ({ ...f, draftItem: f.draftItem && fn(f.draftItem) }));
  const validateItem = () => setForm((f) => {
    const exists = f.items.some((i) => i.uid === f.draftItem.uid);
    return { ...f, draftItem: null, items: exists ? f.items.map((i) => (i.uid === f.draftItem.uid ? f.draftItem : i)) : [...f.items, f.draftItem] };
  });
  const cancelItem = () => { if (!itemHasContent(form.draftItem) || window.confirm("Abandonner la saisie de ce relevé ?")) set("draftItem", null); };
  const deleteItem = (uid) => { if (window.confirm("Supprimer ce relevé ?")) setForm((f) => ({ ...f, items: f.items.filter((i) => i.uid !== uid) })); };
  const toggleOutil = (o) => setForm((f) => ({ ...f, outils: f.outils.includes(o) ? f.outils.filter((x) => x !== o) : [...f.outils, o] }));

  // Une photo à la fois, pour ne pas saturer la mémoire ; `target` = fiche ou relevé en cours.
  const addPhotos = async (files, target) => {
    let failed = 0;
    const saved = [];
    for (let i = 0; i < files.length; i++) {
      setBusy(`Enregistrement de la photo ${i + 1}/${files.length}…`);
      try {
        const id = await storePhoto(files[i]);
        saved.push(id);
        setForm((f) => {
          const next = { ...f, allPhotoIds: [...f.allPhotoIds, id] };
          if (target === "item" && f.draftItem) next.draftItem = { ...f.draftItem, photoIds: [...f.draftItem.photoIds, id] };
          else next.photoIds = [...f.photoIds, id];
          return next;
        });
      } catch (e) { failed++; if (e?.name === "QuotaExceededError") localFailure(e); }
    }
    setBusy(null);
    if (failed) alert(`${failed} photo(s) n'ont pas pu être enregistrées. Reprends-les.`);
    return saved;
  };

  const finishFiche = async () => {
    setBusy("Enregistrement…");
    try {
      await storeFiche({ ...form, step: 0, statut: "terminee" });
      forgetOpenFiche(); setForm(emptyForm()); setStep(0); go("list");
      setNotice("✅ Fiche enregistrée sur ce téléphone.");
      requestSync();
    } catch (e) { localFailure(e); alert("La fiche n'a pas pu être enregistrée. Elle reste ouverte : réessaie."); }
    setBusy(null);
  };

  const deleteFiche = async (f) => {
    try {
      await storeFiche({ id: f.id, deleted: true, allPhotoIds: f.allPhotoIds || [] });
      if (form.id === f.id) setForm(emptyForm());
      requestSync(); go("list");
    } catch (e) { localFailure(e); alert("Suppression impossible."); }
  };

  // Brouillon d'un autre appareil : on travaille sur une copie, personne n'écrase la saisie de l'autre.
  const copyDraft = async (f) => {
    setBusy("Récupération de la fiche…");
    try {
      const ids = {};
      for (const ref of [f, f.draftItem, ...(f.items || [])].filter(Boolean).flatMap(photosOf)) {
        const data = await loadPhoto(f.id, ref);
        ids[ref] = newId();
        await put("photos", { id: ids[ref], data });
      }
      const conv = (o) => o && ({ ...o, photoIds: photosOf(o).map((r) => ids[r]) });
      const { createdAt, rev, ...rest } = f;
      openDraft({ ...emptyForm(), ...conv(rest), id: newId(), createdAtMs: Date.now(), allPhotoIds: Object.values(ids), items: (f.items || []).map(conv), draftItem: conv(f.draftItem) || null });
    } catch (e) { alert("Impossible de récupérer toutes les photos de cette fiche. Vérifie le réseau et réessaie."); }
    setBusy(null);
  };

  const submitLogin = async (e) => {
    e.preventDefault();
    setBusy("Connexion…"); setLoginError(await login(code)); setCode(""); setBusy(null);
  };

  const syncBadge = (f) => {
    if (!localIds.has(f.id) || confirmed[f.id] === f.rev) return <span style={S.tag("green")}>☁️ Dans le cloud</span>;
    return <span style={S.tag()}>📱 Sur ce téléphone</span>;
  };

  const renderStep0 = () => {
    const captureGPS = () => {
      if (!navigator.geolocation) { alert("GPS non disponible sur cet appareil."); return; }
      setGpsLoading(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          set("gps", { lat: pos.coords.latitude, lng: pos.coords.longitude, precision: Math.round(pos.coords.accuracy) });
          setGpsLoading(false);
        },
        () => { alert("Impossible d'obtenir la position. Vérifie que la localisation est autorisée."); setGpsLoading(false); },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    };
    return (
    <div>
      <div style={S.card}>
        <div style={S.cardTitle}>Informations chantier</div>
        <label style={S.label}>Nom du chantier / Client</label>
        <input style={S.input} value={form.chantierNom} onChange={(e) => set("chantierNom", e.target.value)} placeholder="Ex: Mme Martin – Manosque" />
        <label style={S.label}>Adresse</label>
        <input style={S.input} value={form.chantierAdresse} onChange={(e) => set("chantierAdresse", e.target.value)} placeholder="12 rue des Lilas, 04100 Manosque" />
        <div style={S.row}>
          <div style={S.flex1}><label style={S.label}>Nom client</label><input style={S.input} value={form.clientNom} onChange={(e) => set("clientNom", e.target.value)} placeholder="Prénom Nom" /></div>
          <div style={S.flex1}><label style={S.label}>Téléphone</label><input style={S.input} value={form.clientTel} onChange={(e) => set("clientTel", e.target.value)} placeholder="06 …" type="tel" /></div>
        </div>
        <div style={S.row}>
          <div style={S.flex1}><label style={S.label}>Technicien</label><input style={S.input} value={form.technicien} onChange={(e) => set("technicien", e.target.value)} placeholder="Prénom" /></div>
          <div style={S.flex1}><label style={S.label}>Date</label><input style={S.input} type="date" value={form.date} onChange={(e) => set("date", e.target.value)} /></div>
        </div>

        {/* GPS */}
        <div style={S.cardTitle}>📍 Localisation GPS</div>
        {!form.gps ? (
          <button
            style={{ ...S.btnSecondary, marginTop: 0, background: "#F0F4FF", color: "#1565C0", border: "1.5px solid #90CAF9" }}
            onClick={captureGPS}
            disabled={gpsLoading}
          >
            {gpsLoading ? "⏳ Localisation en cours…" : "📍 Capturer ma position GPS"}
          </button>
        ) : (
          <div style={{ background: "#E8F5E9", border: "1.5px solid #A5D6A7", borderRadius: 10, padding: "10px 14px" }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#2E7D32", marginBottom: 4 }}>✅ Position enregistrée</div>
            <div style={{ fontSize: 12, color: "#555", marginBottom: 6 }}>
              Lat : {form.gps.lat.toFixed(6)} — Lng : {form.gps.lng.toFixed(6)}<br />
              Précision : ~{form.gps.precision} m
            </div>
            <div style={S.row}>
              <a
                href={`https://www.google.com/maps?q=${form.gps.lat},${form.gps.lng}`}
                target="_blank"
                rel="noreferrer"
                style={{ flex: 1, padding: "8px", background: "#2E7D32", color: "#fff", borderRadius: 8, fontSize: 13, fontWeight: 600, textAlign: "center", textDecoration: "none" }}
              >
                🗺️ Ouvrir dans Maps
              </a>
              <button
                style={{ ...S.btnDanger, flex: 1 }}
                onClick={() => set("gps", null)}
              >
                🗑️ Supprimer
              </button>
            </div>
          </div>
        )}
      </div>
      <button style={S.btnPrimary} onClick={() => setStep(1)} disabled={!form.chantierNom}>Commencer les relevés →</button>
    </div>
  );
  };

  const adding = !!form.draftItem;
  const editIndex = form.items.findIndex((i) => i.uid === form.draftItem?.uid);

  const renderStep1 = () => (
    <div>
      {form.items.length > 0 && <div style={S.card}><div style={S.cardTitle}>✅ Relevés validés ({form.items.length})</div>{form.items.map((item, i) => <ItemSummaryCard key={item.uid} ficheId={form.id} item={item} index={i + 1} onEdit={adding ? null : () => set("draftItem", item)} onDelete={adding ? null : () => deleteItem(item.uid)} />)}</div>}
      {adding ? <AddItemForm ficheId={form.id} item={form.draftItem} setItem={setDraftItem} onFiles={(files) => addPhotos(files, "item")} editing={editIndex >= 0} index={editIndex >= 0 ? editIndex + 1 : form.items.length + 1} onValidate={validateItem} onCancel={cancelItem} />
        : <button style={{ ...S.btnPrimary, background: form.items.length === 0 ? C.orange : "#333" }} onClick={() => set("draftItem", emptyItem())}>➕ {form.items.length === 0 ? "Ajouter le premier relevé" : "Ajouter un autre relevé"}</button>}
      {form.items.length > 0 && !adding && <div style={S.row}><button style={{ ...S.btnSecondary, flex: 1 }} onClick={() => setStep(0)}>← Retour</button><button style={{ ...S.btnPrimary, flex: 2, marginTop: 6 }} onClick={() => setStep(2)}>Options →</button></div>}
      {form.items.length === 0 && !adding && <button style={S.btnSecondary} onClick={() => setStep(0)}>← Retour</button>}
    </div>
  );

  const renderStep2 = () => (
    <div>
      <div style={S.card}>
        <div style={S.cardTitle}>🤝 Promesses faites au client</div>
        <textarea style={S.textarea} value={form.promesses} onChange={(e) => set("promesses", e.target.value)} placeholder={"- Enlever les rideaux avant intervention\n- Protéger le parquet\n- Rappeler le client la veille"} />
      </div>
      <div style={S.card}>
        <div style={S.cardTitle}>🔧 Outils non standards</div>
        {OUTILS_SPECIAUX.map((o) => (
          <div key={o} style={S.checkRow} onClick={() => toggleOutil(o)}>
            <div style={S.checkbox(form.outils.includes(o))}>{form.outils.includes(o) && <span style={{ color: "#fff", fontSize: 13 }}>✓</span>}</div>
            <span style={{ fontSize: 14 }}>{o}</span>
          </div>
        ))}
        <div style={{ marginTop: 10 }}><label style={S.label}>Autre outil</label><input style={{ ...S.input, marginBottom: 0 }} value={form.observations} onChange={(e) => set("observations", e.target.value)} placeholder="Clé Allen M8…" /></div>
      </div>
      <div style={S.card}>
        <div style={S.cardTitle}>📸 Photos générales</div>
        <PhotoPicker ficheId={form.id} photos={form.photoIds} onFiles={(files) => addPhotos(files, "fiche")} onRemove={(p) => setForm((f) => ({ ...f, photoIds: f.photoIds.filter((x) => x !== p) }))} />
      </div>
      <div style={S.row}><button style={{ ...S.btnSecondary, flex: 1 }} onClick={() => setStep(1)}>← Relevés</button><button style={{ ...S.btnPrimary, flex: 2, marginTop: 6 }} onClick={() => setStep(3)}>Signatures →</button></div>
    </div>
  );

  const renderStep3 = () => (
    <div>
      <div style={S.card}>
        <div style={S.cardTitle}>✍️ Signature Poseur</div>
        <label style={S.label}>Nom du poseur</label>
        <input style={S.input} value={form.nomMacon} onChange={(e) => set("nomMacon", e.target.value)} placeholder="Prénom Nom" />
        <SignatureCanvas label="Signer ci-dessous (poseur)" onSave={(d) => set("sigMacon", d)} />
        {form.sigMacon && <img src={form.sigMacon} style={{ height: 55, border: "1px solid #E0DDD8", borderRadius: 8 }} alt="" />}
      </div>
      <div style={S.card}>
        <div style={S.cardTitle}>✍️ Signature Client</div>
        <label style={S.label}>Nom du client</label>
        <input style={S.input} value={form.nomClient} onChange={(e) => set("nomClient", e.target.value)} placeholder="Prénom Nom" />
        <div style={{ background: "#FFFBF0", border: "1px solid #F5D67A", borderRadius: 10, padding: "9px 13px", marginBottom: 12, fontSize: 12, color: "#7A6000" }}>
          ⚠️ En signant, le client confirme avoir contrôlé et validé toutes les mesures et promesses.
        </div>
        <SignatureCanvas label="Signer ci-dessous (client)" onSave={(d) => set("sigClient", d)} />
        {form.sigClient && <img src={form.sigClient} style={{ height: 55, border: "1px solid #E0DDD8", borderRadius: 8 }} alt="" />}
      </div>
      <div style={S.row}><button style={{ ...S.btnSecondary, flex: 1 }} onClick={() => setStep(2)}>← Retour</button><button style={{ ...S.btnPrimary, flex: 2, marginTop: 6 }} onClick={() => setStep(4)}>Voir le récap →</button></div>
    </div>
  );

  const renderRecap = (f, readOnly) => (
    <div>
      <div style={S.card}>
        <div style={S.cardTitle}>📋 Chantier</div>
        {[["Client", f.chantierNom], ["Adresse", f.chantierAdresse], ["Contact", (f.clientNom || "") + (f.clientTel ? ` — ${f.clientTel}` : "")], ["Technicien", f.technicien], ["Date", f.date]].map(([k, v]) => v ? <div key={k} style={S.summaryRow}><span style={S.summaryKey}>{k}</span><span style={S.summaryVal}>{v}</span></div> : null)}
        {f.gps && (
          <div style={{ padding: "9px 0", borderBottom: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={S.summaryKey}>📍 GPS</span>
            <a href={`https://www.google.com/maps?q=${f.gps.lat},${f.gps.lng}`} target="_blank" rel="noreferrer"
              style={{ fontSize: 13, fontWeight: 600, color: "#1565C0", textDecoration: "none" }}>
              {f.gps.lat.toFixed(5)}, {f.gps.lng.toFixed(5)} 🗺️
            </a>
          </div>
        )}
      </div>
      <div style={S.card}>
        <div style={S.cardTitle}>📐 Relevés ({(f.items || []).length})</div>
        {(f.items || []).map((item, i) => <ItemSummaryCard key={item.uid || i} ficheId={f.id} item={item} index={i + 1} />)}
      </div>
      {itemHasContent(f.draftItem) && <div style={S.card}><div style={S.cardTitle}>⏳ Relevé non terminé</div><ItemSummaryCard ficheId={f.id} item={f.draftItem} index="?" /></div>}
      {f.promesses && <div style={S.card}><div style={S.cardTitle}>🤝 Promesses</div><p style={{ fontSize: 13, lineHeight: 1.6, whiteSpace: "pre-line", color: "#333", margin: 0 }}>{f.promesses}</p></div>}
      {f.outils?.length > 0 && <div style={S.card}><div style={S.cardTitle}>🔧 Outils</div>{f.outils.map((o) => <span key={o} style={S.tag()}>{o}</span>)}{f.observations && <p style={{ fontSize: 12, color: "#555", marginTop: 6, margin: 0 }}>{f.observations}</p>}</div>}
      {photosOf(f).length > 0 && <div style={S.card}><div style={S.cardTitle}>📸 Photos</div><div style={S.photoGrid}>{photosOf(f).map((p, i) => <Photo key={i} ficheId={f.id} photo={p} />)}</div></div>}
      <div style={S.card}>
        <div style={S.cardTitle}>✍️ Signatures</div>
        <div style={S.row}>
          <div style={S.flex1}>
            <div style={{ fontSize: 11, color: C.gray, marginBottom: 4 }}>Poseur — {f.nomMacon || "—"}</div>
            {f.sigMacon ? <img src={f.sigMacon} style={{ width: "100%", height: 65, border: "1px solid #E0DDD8", borderRadius: 8, objectFit: "contain" }} alt="" /> : <div style={{ height: 65, border: "2px dashed #CCC", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", color: "#CCC", fontSize: 11 }}>Non signé</div>}
          </div>
          <div style={S.flex1}>
            <div style={{ fontSize: 11, color: C.gray, marginBottom: 4 }}>Client — {f.nomClient || "—"}</div>
            {f.sigClient ? <img src={f.sigClient} style={{ width: "100%", height: 65, border: "1px solid #E0DDD8", borderRadius: 8, objectFit: "contain" }} alt="" /> : <div style={{ height: 65, border: "2px dashed #CCC", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", color: "#CCC", fontSize: 11 }}>Non signé</div>}
          </div>
        </div>
      </div>

      {/* Boutons action */}
      {!readOnly ? (
        <>
          <button style={S.btnPrimary} onClick={finishFiche} disabled={!!busy}>✅ Terminer la fiche</button>
          <button style={S.btnSecondary} onClick={() => setStep(3)}>← Modifier</button>
        </>
      ) : (
        <>
          {f.statut === "brouillon" && (localIds.has(f.id)
            ? <button style={S.btnPrimary} onClick={() => openDraft(f)}>✏️ Reprendre la saisie</button>
            : <button style={S.btnPrimary} onClick={() => copyDraft(f)}>✏️ Reprendre une copie sur cet appareil</button>)}
          <button style={S.btnBlue} onClick={() => exportPDF(f)}>📄 Télécharger en PDF</button>
          {(
            confirmDelete === f.id ? (
              <div style={{ ...S.card, background: "#FEE8E8", border: "1.5px solid #C0392B", marginTop: 8 }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: "#C0392B", marginBottom: 10 }}>⚠️ Supprimer définitivement cette fiche ?</div>
                <div style={S.row}>
                  <button style={{ ...S.btnDanger, flex: 1, width: "auto", padding: "12px" }} onClick={() => deleteFiche(f)}>Oui, supprimer</button>
                  <button style={{ ...S.btnSmall, flex: 1, padding: "12px" }} onClick={() => setConfirmDelete(null)}>Annuler</button>
                </div>
              </div>
            ) : (
              <button style={{ ...S.btnSecondary, color: "#C0392B", marginTop: 6 }} onClick={() => setConfirmDelete(f.id)}>🗑️ Supprimer cette fiche</button>
            )
          )}
        </>
      )}
    </div>
  );

  const renderNew = () => (
    <div>
      <div style={{ display: "flex", alignItems: "center", marginBottom: 20 }}>
        {STEPS.map((s, i) => (
          <div key={s} style={{ display: "flex", alignItems: "center", flex: 1 }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3 }}>
              <div style={{ width: 26, height: 26, borderRadius: "50%", background: step >= i ? C.orange : "#D0CEC9", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 11, fontWeight: 700 }}>{step > i ? "✓" : i + 1}</div>
              <div style={{ fontSize: 8, fontWeight: step === i ? 700 : 400, color: step === i ? C.orange : "#999", textTransform: "uppercase", textAlign: "center" }}>{s}</div>
            </div>
            {i < STEPS.length - 1 && <div style={{ flex: 1, height: 2, background: step > i ? C.orange : "#D0CEC9", marginBottom: 14 }} />}
          </div>
        ))}
      </div>
      {step === 0 && renderStep0()}
      {step === 1 && renderStep1()}
      {step === 2 && renderStep2()}
      {step === 3 && renderStep3()}
      {step === 4 && renderRecap(form, false)}
    </div>
  );

  const cloudError = syncError || remoteError;

  if (!ready) return <div style={{ ...S.app, padding: 40, textAlign: "center" }}>⏳ Chargement…</div>;

  return (
    <div style={S.app}>
      <div style={S.header}>
        <div style={S.headerLogo}>🏗️</div>
        <div>
          <div style={{ color: "#fff", fontSize: 15, fontWeight: 700 }}>Isol Confort</div>
          <div style={{ color: "#777", fontSize: 11 }}>Prise de mesure terrain</div>
        </div>
        {view !== "home" && <button onClick={goHome} style={{ marginLeft: "auto", background: "transparent", border: "1px solid #444", color: "#CCC", borderRadius: 8, padding: "5px 11px", fontSize: 11, cursor: "pointer" }}>🏠</button>}
      </div>
      {localError && <div role="alert" style={{ background: "#C0392B", color: "#fff", padding: "12px 16px", fontSize: 14, fontWeight: 600 }}>⚠️ {localError}</div>}
      {notice && <div role="status" style={{ background: "#2E7D32", color: "#fff", padding: "10px 16px", fontSize: 14, fontWeight: 600 }}>{notice}</div>}
      {busy && <div style={{ position: "fixed", inset: 0, zIndex: 200, background: "rgba(0,0,0,0.55)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17, fontWeight: 700 }}>⏳ {busy}</div>}
      <div style={S.body}>
        {view === "home" && (
          <div>
            <div style={{ textAlign: "center", padding: "36px 0 26px" }}>
              <div style={{ fontSize: 56, marginBottom: 10 }}>📐</div>
              <div style={{ fontSize: 21, fontWeight: 800, marginBottom: 5 }}>Prise de mesure</div>
              <div style={{ fontSize: 13, color: C.gray }}>Isol Confort — Outil terrain</div>
            </div>
            {drafts.map((f) => <button key={f.id} style={{ ...S.btnSecondary, marginBottom: 8, background: "#FFF0E8", color: C.orange }} onClick={() => openDraft(f)}>✏️ Reprendre : {f.chantierNom || "fiche sans nom"}</button>)}
            <button style={{ ...S.btnPrimary, fontSize: 17, padding: 18 }} onClick={() => openDraft(emptyForm())}>➕ Nouvelle fiche de mesure</button>
            <button style={S.btnSecondary} onClick={() => go("list")}>📁 Fiches enregistrées ({fiches.length})</button>
            {connected === false && (
              <form style={{ ...S.card, marginTop: 22 }} onSubmit={submitLogin}>
                <div style={S.cardTitle}>🔐 Connexion de l'équipe</div>
                <div style={{ fontSize: 13, color: "#555", lineHeight: 1.6, marginBottom: 10 }}>Sans connexion, les fiches restent <b>uniquement sur ce téléphone</b>. Entre le code de l'équipe une fois pour les envoyer dans le cloud.</div>
                <input style={S.input} type="password" autoComplete="current-password" aria-label="Code de l'équipe" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Code de l'équipe" />
                {loginError && <div style={{ color: "#C0392B", fontSize: 13, marginBottom: 8 }}>{loginError}</div>}
                <button style={{ ...S.btnBlue, marginTop: 0 }} disabled={!code || !!busy}>Se connecter</button>
              </form>
            )}
            {connected && (
              <div style={{ ...S.card, marginTop: 22, background: pending || cloudError ? "#FFF0E8" : "#E8F5E9", boxShadow: "none", fontSize: 13, lineHeight: 1.6 }}>
                {cloudError ? `⚠️ ${cloudError} Tes fiches restent sur ce téléphone.`
                  : pending ? `📱 ${pending} fiche(s) sur ce téléphone, envoi au cloud dès qu'il y a du réseau.`
                  : "☁️ Tout est sauvegardé dans le cloud."}
              </div>
            )}
          </div>
        )}
        {view === "new" && renderNew()}
        {view === "list" && (
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 18 }}>
              <button style={S.btnSmall} onClick={goHome}>← Retour</button>
              <span style={{ fontSize: 17, fontWeight: 800 }}>Fiches ({fiches.length})</span>
            </div>
            {cloudError && <div style={{ ...S.card, background: "#FFF0E8", fontSize: 13 }}>⚠️ {cloudError}</div>}
            {connected === false && <div style={{ ...S.card, background: "#FFF0E8", fontSize: 13 }}>🔐 Non connecté : seules les fiches de ce téléphone sont affichées. Connecte-toi depuis l'accueil.</div>}
            {fiches.length === 0 && <div style={{ textAlign: "center", color: "#AAA", padding: 40 }}>Aucune fiche</div>}
            {fiches.map((f) => (
              <div key={f.id} style={{ ...S.card, cursor: "pointer" }} onClick={() => { setDetail(f); go("detail"); }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 15 }}>{f.chantierNom || "Sans nom"}</div>
                    <div style={{ color: C.gray, fontSize: 12, marginTop: 2 }}>{f.chantierAdresse}</div>
                    <div style={{ marginTop: 7 }}>{(f.items || []).map((item, i) => { const o = getOuvrage(item.type); return <span key={i} style={S.tag()}>{o?.icon} {item.type === "autre" ? item.labelAutre : o?.label}</span>; })}</div>
                  </div>
                  <div style={{ textAlign: "right", flexShrink: 0 }}>
                    <div style={{ fontSize: 11, color: C.gray }}>{f.date}</div>
                    <div style={{ fontSize: 11, color: C.gray }}>{(f.items || []).length} relevé(s)</div>
                    <div style={{ marginTop: 5 }}>
                      {f.statut === "brouillon" && <span style={S.tag()}>⏳ En cours</span>}
                      {syncBadge(f)}
                      {f.sigClient && <span style={S.tag("green")}>✅ Client</span>}
                      {f.sigMacon && <span style={S.tag("green")}>✅ Poseur</span>}
                    </div>
                  </div>
                </div>
              </div>
            ))}
            {remote.length >= max && <button style={S.btnSecondary} onClick={() => setMax(max + 30)}>Afficher les fiches plus anciennes</button>}
          </div>
        )}
        {view === "detail" && detail && (
          <div>
            <div style={{ display: "flex", gap: 10, marginBottom: 14 }}>
              <button style={S.btnSmall} onClick={() => go("list")}>← Retour</button>
              <span style={{ fontSize: 17, fontWeight: 800, flex: 1 }}>{detail.chantierNom || "Sans nom"}</span>
            </div>
            {renderRecap(detail, true)}
          </div>
        )}
      </div>
    </div>
  );
}
