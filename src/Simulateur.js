import { useEffect, useRef, useState } from "react";
import { loadPhoto } from "./photos";
import { coinsDepart, dessiner, estConvexe, reglages } from "./simulation";

const ORANGE = "#E8500A";
const bouton = { padding: "14px", border: "none", borderRadius: 12, fontSize: 15, fontWeight: 700, cursor: "pointer" };

const couleurDepart = (item, couleurs) =>
  item.couleurRAL?.hex || couleurs.find((c) => item.couleurCustom && c.code.replace(/\D/g, "") === item.couleurCustom.replace(/\D/g, ""))?.hex || couleurs[0].hex;

// Plein écran : place l'ouvrage du relevé sur une photo. `onSave` reçoit l'image obtenue.
export default function Simulateur({ ficheId, photo, item, label, couleurs, onSave, onClose }) {
  const canvasRef = useRef(null);
  const drag = useRef(null);
  const [image, setImage] = useState(null);
  const [failed, setFailed] = useState(false);
  const [coins, setCoins] = useState(null);
  const [loupe, setLoupe] = useState(null); // coin tenu par le doigt
  const [avant, setAvant] = useState(null); // mode client : part de la photo d'origine, en %
  const [couleur, setCouleur] = useState(() => couleurDepart(item, couleurs));
  const r = reglages(item.type);
  const [options, setOptions] = useState({ vantaux: r.vantaux?.[2], fermeture: r.fermeture?.[2] });

  useEffect(() => {
    let active = true;
    loadPhoto(ficheId, photo).then((data) => {
      const img = new Image();
      img.onload = () => { if (active) { setImage(img); setCoins(coinsDepart(item, img.width, img.height)); } };
      img.onerror = () => active && setFailed(true);
      img.src = data;
    }, () => active && setFailed(true));
    return () => { active = false; };
  }, [ficheId, photo]);

  const peindre = (canvas, final) => {
    const ctx = canvas.getContext("2d");
    ctx.drawImage(image, 0, 0);
    dessiner(ctx, item, coins, couleur, options);
    if (final) {
      const t = Math.max(13, Math.round(image.width / 45));
      ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillRect(0, image.height - t * 2, image.width, t * 2);
      ctx.fillStyle = "#fff"; ctx.font = `600 ${t}px system-ui, sans-serif`; ctx.textBaseline = "middle";
      ctx.fillText("Isol Confort — Simulation, image non contractuelle", t, image.height - t);
      return;
    }
    if (avant !== null) {
      const x = (image.width * avant) / 100, t = Math.max(16, Math.round(image.width / 32));
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, x, image.height); ctx.clip(); ctx.drawImage(image, 0, 0); ctx.restore();
      ctx.fillStyle = "#fff"; ctx.fillRect(x - t / 8, 0, t / 4, image.height);
      ctx.font = `700 ${t}px system-ui, sans-serif`; ctx.textBaseline = "top"; ctx.shadowColor = "#000"; ctx.shadowBlur = t / 3;
      if (avant > 18) ctx.fillText("AVANT", t / 2, t / 2);
      ctx.textAlign = "right"; if (avant < 82) ctx.fillText("APRÈS", image.width - t / 2, t / 2);
      ctx.textAlign = "left"; ctx.shadowBlur = 0;
      return;
    }
    const px = image.width / canvas.getBoundingClientRect().width; // 1 pixel d'écran
    if (loupe !== null) {
      const [x, y] = coins[loupe], rayon = 55 * px;
      const cx = x < image.width / 2 ? image.width - rayon - 8 * px : rayon + 8 * px, cy = rayon + 8 * px;
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, rayon, 0, 2 * Math.PI); ctx.clip();
      ctx.fillStyle = "#000"; ctx.fillRect(cx - rayon, cy - rayon, 2 * rayon, 2 * rayon);
      ctx.translate(cx, cy); ctx.scale(2.5, 2.5); ctx.translate(-x, -y);
      ctx.drawImage(image, 0, 0); ctx.globalAlpha = 0.6; dessiner(ctx, item, coins, couleur, options);
      ctx.restore();
      ctx.strokeStyle = ORANGE; ctx.lineWidth = 3 * px; ctx.beginPath(); ctx.arc(cx, cy, rayon, 0, 2 * Math.PI); ctx.stroke();
      ctx.lineWidth = px; ctx.beginPath(); ctx.moveTo(cx - 12 * px, cy); ctx.lineTo(cx + 12 * px, cy); ctx.moveTo(cx, cy - 12 * px); ctx.lineTo(cx, cy + 12 * px); ctx.stroke();
    }
    coins.forEach(([x, y], i) => {
      ctx.beginPath(); ctx.arc(x, y, 11 * px, 0, 2 * Math.PI);
      ctx.fillStyle = i > 3 ? "rgba(21,101,192,0.65)" : "rgba(232,80,10,0.65)"; ctx.fill();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.5 * px; ctx.stroke();
    });
  };

  useEffect(() => { if (image && coins) peindre(canvasRef.current, false); });

  const position = (e) => {
    const b = canvasRef.current.getBoundingClientRect();
    return [((e.clientX - b.left) * image.width) / b.width, ((e.clientY - b.top) * image.height) / b.height, image.width / b.width];
  };
  const debut = (e) => {
    if (drag.current || avant !== null) return; // un seul doigt à la fois
    const [x, y, px] = position(e);
    let index = null, best = 34 * px;
    coins.forEach((c, i) => { const d = Math.hypot(c[0] - x, c[1] - y); if (d < best) { best = d; index = i; } });
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { /* doigt déjà levé */ }
    drag.current = { pointer: e.pointerId, index, x, y, coins };
    setLoupe(index);
  };
  const bouge = (e) => {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    const [x, y] = position(e);
    const borne = (v, max) => Math.min(max, Math.max(0, v));
    const next = d.index === null
      ? d.coins.map(([a, b]) => [a + x - d.x, b + y - d.y])
      : d.coins.map((c, i) => (i === d.index ? [borne(c[0] + x - d.x, image.width), borne(c[1] + y - d.y, image.height)] : c));
    // Toujours garder l'ouvrage au moins en partie sur la photo, et ses coins dans l'ordre.
    const visible = next.some(([a, b]) => a >= 0 && b >= 0 && a <= image.width && b <= image.height);
    if (visible && estConvexe(next.slice(0, 4))) setCoins(next);
  };
  const fin = (e) => { if (drag.current?.pointer === e.pointerId) { drag.current = null; setLoupe(null); } };

  const enregistrer = () => {
    const canvas = document.createElement("canvas");
    canvas.width = image.width; canvas.height = image.height;
    peindre(canvas, true);
    canvas.toBlob((blob) => { canvas.width = canvas.height = 0; if (blob) onSave(blob); else alert("L'image n'a pas pu être créée. Réessaie."); }, "image/jpeg", 0.9);
  };

  return (
    <div role="dialog" aria-label="Simulation sur photo" style={{ position: "fixed", inset: 0, zIndex: 150, background: "#161616", color: "#fff", display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px" }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 15 }}>{label}</div>
          <div style={{ fontSize: 12, color: "#BBB" }}>{avant !== null ? "Simulation, image non contractuelle" : `Glisse les ronds sur les coins${coins?.length > 4 ? " (bleus : accroche au mur)" : ""}`}</div>
        </div>
        <button style={{ ...bouton, padding: "9px 14px", background: "#333", color: "#fff", fontSize: 13 }} onClick={() => (avant !== null ? setAvant(null) : onClose())}>{avant !== null ? "✏️ Modifier" : "✕ Fermer"}</button>
      </div>
      <div style={{ flex: 1, minHeight: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
        {failed ? <div>Photo indisponible sans réseau</div> : !image ? <div>⏳ Chargement…</div> : (
          <canvas ref={canvasRef} width={image.width} height={image.height} style={{ maxWidth: "100%", maxHeight: "100%", touchAction: "none", display: "block" }}
            onPointerDown={debut} onPointerMove={bouge} onPointerUp={fin} onPointerCancel={fin} />
        )}
      </div>
      {image && avant !== null && (
        <label style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 14, fontWeight: 700, padding: "14px 18px calc(22px + env(safe-area-inset-bottom))" }}>
          Après <input aria-label="Comparer avant et après" type="range" min="0" max="100" value={avant} onChange={(e) => setAvant(+e.target.value)} style={{ flex: 1, accentColor: ORANGE }} /> Avant
        </label>
      )}
      {image && avant === null && (
        <div style={{ padding: "10px 14px calc(14px + env(safe-area-inset-bottom))" }}>
          <div style={{ display: "flex", gap: 8, overflowX: "auto", padding: "4px 2px 10px" }}>
            {couleurs.map((c) => <button key={c.code} aria-label={`${c.code} ${c.name}`} onClick={() => setCouleur(c.hex)} style={{ flex: "0 0 34px", height: 34, borderRadius: 8, background: c.hex, border: couleur === c.hex ? `3px solid ${ORANGE}` : "2px solid #555", cursor: "pointer" }} />)}
          </div>
          {r.vantaux && (
            <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 13, marginBottom: 10 }}>
              <span style={{ flex: 1 }}>Nombre de vantaux</span>
              <button aria-label="Moins de vantaux" style={{ ...bouton, padding: "7px 16px" }} disabled={options.vantaux <= r.vantaux[0]} onClick={() => setOptions((o) => ({ ...o, vantaux: o.vantaux - 1 }))}>−</button>
              <b>{options.vantaux}</b>
              <button aria-label="Plus de vantaux" style={{ ...bouton, padding: "7px 16px" }} disabled={options.vantaux >= r.vantaux[1]} onClick={() => setOptions((o) => ({ ...o, vantaux: o.vantaux + 1 }))}>+</button>
            </div>
          )}
          {r.fermeture && (
            <label style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 13, marginBottom: 10 }}>
              Ouvert <input type="range" min={r.fermeture[0]} max={r.fermeture[1]} value={options.fermeture} onChange={(e) => setOptions((o) => ({ ...o, fermeture: +e.target.value }))} style={{ flex: 1, accentColor: ORANGE }} /> Fermé
            </label>
          )}
          <div style={{ display: "flex", gap: 10 }}>
            <button style={{ ...bouton, flex: 1, background: "#fff", color: "#1A1A1A" }} onClick={() => setAvant(50)}>👁️ Montrer au client</button>
            <button style={{ ...bouton, flex: 1, background: ORANGE, color: "#fff" }} onClick={enregistrer}>✅ Garder cette image</button>
          </div>
        </div>
      )}
    </div>
  );
}
