// Dessin des ouvrages en perspective sur une photo.
// Chaque ouvrage est décrit en millimètres sur sa face avant, puis projeté dans les 4 coins posés par l'utilisateur.

// Dimensions par défaut (mm) tant que les mesures ne sont pas saisies.
const DEFAUTS = {
  fenetre: [1200, 1400], porte: [900, 2150], volet_roulant: [1200, 1400], volet_battant: [1200, 1400],
  coulissant: [2400, 2150], portail: [3500, 1600], cloture: [5000, 1600], pergola: [4000, 2500],
  veranda: [4000, 2500], store_banne: [4000, 1500], store_interieur: [1200, 1400], garage: [2400, 2000],
  moustiquaire: [1200, 1400],
};
const VOLUMES = ["pergola", "veranda"]; // deux coins de plus : l'accroche au mur

export const canSimulate = (type) => !!DEFAUTS[type];

// Réglages proposés selon l'ouvrage : [min, max, valeur de départ].
export const reglages = (type) => ({
  vantaux: { fenetre: [1, 4, 2], porte: [1, 2, 1], coulissant: [2, 4, 2], volet_battant: [1, 4, 2], portail: [1, 2, 2], veranda: [2, 6, 4], moustiquaire: [1, 3, 1] }[type],
  fermeture: ["volet_roulant", "store_interieur", "garage", "moustiquaire"].includes(type) ? [10, 100, 100] : undefined,
});

const taille = (item) => {
  const d = DEFAUTS[item.type];
  return [+item.largeur > 0 ? +item.largeur : d[0], +item.hauteur > 0 ? +item.hauteur : d[1]];
};

// Coins de départ : haut-gauche, haut-droit, bas-droit, bas-gauche (+ mur gauche, mur droit).
export const coinsDepart = (item, w, h) => {
  const [L, H] = taille(item);
  const ratio = Math.min(5, Math.max(0.2, L / H));
  const lw = Math.min(w * 0.55, h * 0.5 * ratio), lh = lw / ratio;
  const x = (w - lw) / 2, y = (h - lh) / 2;
  const coins = [[x, y], [x + lw, y], [x + lw, y + lh], [x, y + lh]];
  if (VOLUMES.includes(item.type)) coins.push([x + lw * 0.12, y - lh * 0.22], [x + lw * 0.88, y - lh * 0.22]);
  return coins;
};

export const estConvexe = (q) => {
  const signes = q.map((a, i) => {
    const b = q[(i + 1) % 4], c = q[(i + 2) % 4];
    return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
  });
  return signes.every((s) => s > 50) || signes.every((s) => s < -50);
};

// (u, v) entre 0 et 1 → pixel. Homographie, ou interpolation simple si la face est vue par la tranche.
const projeter = (q) => {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  if (!estConvexe(q)) {
    return (u, v) => [0, 1].map((k) => (1 - v) * ((1 - u) * q[0][k] + u * q[1][k]) + v * ((1 - u) * q[3][k] + u * q[2][k]));
  }
  const dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / den, k = (dx1 * sy - sx * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + k * x3, d = y1 - y0 + g * y1, e = y3 - y0 + k * y3;
  return (u, v) => { const z = g * u + k * v + 1; return [(a * u + b * v + x0) / z, (d * u + e * v + y0) / z]; };
};

// t > 0 éclaircit, t < 0 assombrit
const teinte = (hex, t, alpha = 1) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).map((x) => Math.round(t > 0 ? x + (255 - x) * t : x * (1 + t)));
  return `rgba(${c.join(",")},${alpha})`;
};

// Outils de dessin en millimètres sur une face de L × H.
const face = (ctx, q, L, H) => {
  const p = projeter(q);
  const pt = (x, y) => p(x / L, y / H);
  const trace = (pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => ctx[i ? "lineTo" : "moveTo"](...pt(x, y))); };
  const poly = (pts, fill) => { trace(pts); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
  const rect = (x, y, w, h, fill) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], fill);
  const degrade = (x, y, w, h, stops) => {
    const g = ctx.createLinearGradient(...pt(x + w / 2, y), ...pt(x + w / 2, y + h));
    stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
    rect(x, y, w, h, g);
  };
  const ligne = (x1, y1, x2, y2, color, width = 1) => { trace([[x1, y1], [x2, y2]]); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(); };
  // Cadre avec côtés plus ou moins éclairés, pour donner du relief.
  const cadre = (x, y, w, h, e, c) => {
    poly([[x, y], [x + w, y], [x + w - e, y + e], [x + e, y + e]], teinte(c, 0.12));
    poly([[x + w, y], [x + w, y + h], [x + w - e, y + h - e], [x + w - e, y + e]], teinte(c, -0.14));
    poly([[x, y + h], [x + w, y + h], [x + w - e, y + h - e], [x + e, y + h - e]], teinte(c, -0.06));
    poly([[x, y], [x + e, y + e], [x + e, y + h - e], [x, y + h]], c);
    [[x, y, w, h], [x + e, y + e, w - 2 * e, h - 2 * e]].forEach(([a, b, l, m]) => {
      trace([[a, b], [a + l, b], [a + l, b + m], [a, b + m], [a, b]]);
      ctx.strokeStyle = "rgba(0,0,0,0.35)"; ctx.lineWidth = 1; ctx.stroke();
    });
  };
  const vitre = (x, y, w, h, opacite = 0.92) => {
    degrade(x, y, w, h, [`rgba(176,203,220,${opacite})`, `rgba(120,146,163,${opacite})`, `rgba(82,103,117,${opacite})`]);
    poly([[x + w * 0.12, y], [x + w * 0.42, y], [x + w * 0.12, y + h * 0.75], [x, y + h * 0.75], [x, y + h * 0.3]], "rgba(255,255,255,0.13)");
  };
  // Lames horizontales entre y et y+h
  const lames = (x, y, w, h, pas, c) => {
    const n = Math.max(1, Math.min(70, Math.round(h / pas)));
    for (let i = 0; i < n; i++) degrade(x, y + (i * h) / n, w, h / n, [teinte(c, 0.16), c, teinte(c, -0.28)]);
  };
  return { rect, poly, degrade, ligne, cadre, vitre, lames };
};

const vitrage = (f, L, H, n, c, bas = 0) => {
  const e = Math.min(60, L / 14);
  f.cadre(0, 0, L, H, e, c);
  const w = (L - 2 * e) / n;
  for (let i = 0; i < n; i++) {
    const x = e + i * w, h = H - 2 * e;
    f.cadre(x, e, w, h, e, c);
    f.vitre(x + e, 2 * e, w - 2 * e, h - 2 * e - bas);
    if (bas) f.degrade(x + e, H - 2 * e - bas, w - 2 * e, bas, [teinte(c, 0.05), teinte(c, -0.1)]);
  }
  return { e, w };
};

const DESSINS = {
  fenetre: (f, L, H, c, o) => {
    const { e, w } = vitrage(f, L, H, o.vantaux, c);
    f.rect(e + w * Math.max(1, Math.floor(o.vantaux / 2)) - e * 0.65, H * 0.47, e * 0.3, 130, teinte("#C8C8C8", -0.1));
  },
  coulissant: (f, L, H, c, o) => {
    const { e, w } = vitrage(f, L, H, o.vantaux, c);
    f.rect(e * 1.35, H * 0.42, e * 0.3, 260, "#3A3A3A");
    f.rect(e + w * o.vantaux - e * 0.65, H * 0.42, e * 0.3, 260, "#3A3A3A");
  },
  porte: (f, L, H, c, o) => {
    const e = 65, w = (L - 2 * e) / o.vantaux;
    f.cadre(0, 0, L, H, e, c);
    for (let i = 0; i < o.vantaux; i++) {
      const x = e + i * w;
      f.degrade(x, e, w, H - e, [teinte(c, 0.1), c, teinte(c, -0.12)]);
      f.cadre(x + w * 0.2, H * 0.12, w * 0.6, H * 0.36, 25, c);
      f.vitre(x + w * 0.2 + 25, H * 0.12 + 25, w * 0.6 - 50, H * 0.36 - 50);
      f.cadre(x + w * 0.2, H * 0.6, w * 0.6, H * 0.28, 18, c);
      f.ligne(x, e, x, H, "rgba(0,0,0,0.5)", 1.5);
    }
    f.rect(o.vantaux === 2 ? L / 2 + 30 : L - e - 85, H * 0.51, 35, 170, "#C4C4C4");
  },
  volet_roulant: (f, L, H, c, o) => {
    const coffre = Math.min(180, H * 0.14), g = 45, h = (H - coffre) * (o.fermeture / 100);
    f.lames(g, coffre, L - 2 * g, h, 45, c);
    f.rect(g, coffre + h - 45, L - 2 * g, 45, teinte(c, -0.2));
    f.degrade(g, coffre, L - 2 * g, Math.min(h, 90), ["rgba(0,0,0,0.4)", "rgba(0,0,0,0)"]);
    f.rect(0, coffre, g, H - coffre, teinte(c, 0.05)); f.rect(L - g, coffre, g, H - coffre, teinte(c, -0.15));
    f.degrade(0, 0, L, coffre, [teinte(c, 0.2), c, teinte(c, -0.18)]);
  },
  volet_battant: (f, L, H, c, o) => {
    const w = L / o.vantaux;
    for (let i = 0; i < o.vantaux; i++) {
      const n = Math.max(3, Math.round(w / 110));
      for (let j = 0; j < n; j++) { f.degrade(i * w + (j * w) / n, 0, w / n, H, [teinte(c, 0.1), teinte(c, -0.08)]); f.ligne(i * w + (j * w) / n, 0, i * w + (j * w) / n, H, "rgba(0,0,0,0.35)"); }
      [0.14, 0.8].forEach((v) => { f.rect(i * w + 20, H * v, w - 40, 90, teinte(c, -0.12)); f.ligne(i * w + 20, H * v + 90, i * w + w - 20, H * v + 90, "rgba(0,0,0,0.5)"); });
      f.ligne(i * w, 0, i * w, H, "rgba(0,0,0,0.75)", 2);
    }
    f.cadre(0, 0, L, H, 12, c);
  },
  moustiquaire: (f, L, H, c, o) => {
    const e = 35, h = (H - 2 * e) * (o.fermeture / 100);
    f.rect(e, e, L - 2 * e, h, "rgba(40,44,46,0.38)");
    const nx = Math.min(80, Math.round(L / 22)), ny = Math.min(80, Math.round(h / 22));
    for (let i = 1; i < nx; i++) f.ligne((L * i) / nx, e, (L * i) / nx, e + h, "rgba(15,15,15,0.28)", 0.7);
    for (let i = 1; i < ny; i++) f.ligne(e, e + (h * i) / ny, L - e, e + (h * i) / ny, "rgba(15,15,15,0.28)", 0.7);
    for (let i = 1; i < o.vantaux; i++) f.rect((L * i) / o.vantaux - e / 2, e, e, h, c);
    if (o.fermeture < 100) f.rect(e, e + h - e, L - 2 * e, e, teinte(c, -0.1));
    f.cadre(0, 0, L, H, e, c);
  },
  garage: (f, L, H, c, o) => {
    const h = H * (o.fermeture / 100), n = 4;
    for (let i = 0; i < n; i++) {
      f.degrade(0, (i * h) / n, L, h / n, [teinte(c, 0.12), c, teinte(c, -0.1)]);
      f.ligne(0, (i * h) / n + h / n / 2, L, (i * h) / n + h / n / 2, "rgba(0,0,0,0.18)");
      f.ligne(0, ((i + 1) * h) / n, L, ((i + 1) * h) / n, "rgba(0,0,0,0.55)", 1.6);
    }
    f.degrade(0, 0, L, Math.min(120, h), ["rgba(0,0,0,0.35)", "rgba(0,0,0,0)"]);
    if (o.fermeture === 100) f.rect(L / 2 - 70, H * 0.8, 140, 28, "#2A2A2A");
  },
  portail: (f, L, H, c, o) => {
    const w = L / o.vantaux;
    for (let i = 0; i < o.vantaux; i++) { f.lames(i * w + 70, 70, w - 140, H - 140, 150, c); f.cadre(i * w + 8, 0, w - 16, H, 75, c); }
    f.rect(o.vantaux === 2 ? L / 2 + 25 : L - 65, H * 0.45, 40, 150, "#C4C4C4");
  },
  cloture: (f, L, H, c) => {
    const n = Math.max(1, Math.round(L / 1800)), w = L / n;
    for (let i = 0; i < n; i++) f.lames(i * w, H * 0.03, w, H * 0.94, 170, c);
    for (let i = 0; i <= n; i++) f.degrade(Math.min(L - 70, Math.max(0, i * w - 35)), 0, 70, H, [teinte(c, 0.1), teinte(c, -0.25)]);
  },
  store_banne: (f, L, H, c) => {
    const n = Math.max(6, Math.round(L / 200)), lambrequin = H * 0.14;
    for (let i = 0; i < n; i++) {
      const t = i % 2 ? "#F3EFE6" : c;
      f.degrade((i * L) / n, 0, L / n, H - lambrequin, [teinte(t, -0.12), teinte(t, 0.05)]);
      f.rect((i * L) / n, H - lambrequin, L / n, lambrequin, teinte(t, -0.18));
    }
    f.rect(0, H - lambrequin - 30, L, 40, "#E8E8E8");
    f.degrade(0, 0, L, H * 0.08, ["#F5F5F5", "#B9B9B9"]);
  },
  store_interieur: (f, L, H, c, o) => {
    const h = (H - 60) * (o.fermeture / 100);
    f.lames(0, 60, L, h, 50, c);
    [0.15, 0.85].forEach((u) => f.ligne(L * u, 60, L * u, 60 + h, "rgba(0,0,0,0.35)"));
    f.degrade(0, 0, L, 60, [teinte(c, 0.2), teinte(c, -0.15)]);
    f.rect(0, 60 + h - 30, L, 30, teinte(c, -0.15));
  },
};

const echelle = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

const volume = (ctx, type, coins, L, H, c, o) => {
  const [hg, hd, bd, bg, mg, md] = coins;
  const k = echelle(mg, md) / Math.max(1, echelle(hg, hd)); // le mur, plus loin, est plus petit
  const pied = (m, h, b) => [m[0] + (b[0] - h[0]) * k, m[1] + (b[1] - h[1]) * k];
  const P = 3000;
  const avant = face(ctx, [hg, hd, bd, bg], L, H);
  const toit = face(ctx, [mg, md, hd, hg], L, P);
  if (type === "pergola") {
    ctx.save(); ctx.globalAlpha = 0.18; // ombre au sol
    face(ctx, [pied(mg, hg, bg), pied(md, hd, bd), bd, bg], L, P).rect(0, 0, L, P, "#000");
    ctx.restore();
    const n = 18;
    for (let i = 0; i < n; i++) toit.degrade(100, 80 + (i * (P - 160)) / n, L - 200, ((P - 160) / n) * 0.8, [teinte(c, 0.25), teinte(c, -0.2)]);
    toit.cadre(0, 0, L, P, 110, c);
    [0, L - 130].forEach((x) => avant.degrade(x, 0, 130, H, [teinte(c, 0.08), teinte(c, -0.15)]));
    avant.degrade(0, 0, L, 210, [teinte(c, 0.15), teinte(c, -0.1)]);
    return;
  }
  const panneau = (f, l, n) => {
    const w = l / n;
    for (let i = 0; i < n; i++) { f.vitre(i * w + 50, 50, w - 100, H - 100, 0.42); f.cadre(i * w, 0, w, H, 55, c); }
    f.degrade(0, 0, l, 130, [teinte(c, 0.15), teinte(c, -0.1)]);
  };
  panneau(face(ctx, [mg, hg, bg, pied(mg, hg, bg)], P, H), P, 2);
  panneau(face(ctx, [hd, md, pied(md, hd, bd), bd], P, H), P, 2);
  const n = o.vantaux, w = L / n;
  for (let i = 0; i < n; i++) { toit.vitre(i * w, 0, w, P, 0.6); toit.cadre(i * w, 0, w, P, 45, c); }
  panneau(avant, L, n);
};

export const dessiner = (ctx, item, coins, couleur, options) => {
  const [L, H] = taille(item);
  ctx.save();
  ctx.lineJoin = "round";
  if (VOLUMES.includes(item.type)) volume(ctx, item.type, coins, L, H, couleur, options);
  else DESSINS[item.type](face(ctx, coins, L, H), L, H, couleur, options);
  ctx.restore();
};
