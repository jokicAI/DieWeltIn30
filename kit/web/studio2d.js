// Die Welt in 30 — design v2 (2D): painted backgrounds + keyed reporter sprites + TV screens.
// frameState is a pure function of the frame: renderFrame(f) draws frame f on the canvas.
// Episode format: see SKILL.md. Old v1 scene names (globe, number, market, government, city, weather) are mapped.
const W = 1080, H = 1920, FPS = 30;
const D = "/kit/design";
const BGW = 1188, BGH = 2112;                       // background images are stored at this size
// screen areas in background pixel coordinates (measured from the design files)
const TV = {
  studio: { rect: [197, 176, 991, 645] },
  studio_breaking: { rect: [133, 125, 1058, 660] },
  screen: { quad: [[123, 310], [1096, 598], [1094, 1541], [120, 1765]] },
};
const LOCATIONS = ["parlament", "rathaus", "konferenz", "rede", "hafen", "kraftwerk", "rechenzentrum", "boerse", "geld", "wide"];
const EMOTIONS = ["standard", "happy", "sad", "angry", "shocked", "astonished", "breaking", "focused", "pressure", "unconscious"];
const POSES = ["stand", "present", "point", "walk", "sad", "fist", "present2", "sit"];
const RED = "#d8262c", NAVY = "#0f1f45", YEL = "#ffd23f";

let EP, PH, TOTAL, ENV, SHOTS, META, LAND, BORDERS;
const IMG = {};
const cv = document.createElement("canvas"); cv.width = W; cv.height = H; document.body.appendChild(cv);
const ctx = cv.getContext("2d");
const off = () => { const c = document.createElement("canvas"); c.width = W; c.height = H; return c; };
const BUF = [off(), off()];
const SCR = document.createElement("canvas"); SCR.width = 1280; SCR.height = 1280;

const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("missing " + src)); i.src = src; });
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (t) => (t = clamp(t), t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const outBack = (t) => { t = clamp(t); const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const outCubic = (t) => 1 - Math.pow(1 - clamp(t), 3);
const font = (px) => `${px}px 'Archivo Black', 'Arial Black', sans-serif`;

// ---------- episode ----------
const normalize = (s) => {
  s = { ...s };
  switch (s.scene) {
    case "globe": case "map": return { ...s, scene: "screen", show: "map" };
    case "number": return { ...s, scene: "screen", show: "number" };
    case "weather": return { ...s, scene: "screen", show: "weather" };
    case "market": return { ...s, scene: "location", bg: s.bg || "boerse", label: s.label, value: s.value, dir: s.dir };
    case "government": return { ...s, scene: "location", bg: s.bg || (/PARLAMENT|BUNDESTAG|GESETZ|ABSTIMM|WAHL/i.test(s.sign || "") ? "parlament" : "rathaus"), label: s.label || s.sign };
    case "city": return { ...s, scene: "location", bg: s.bg || "rathaus", label: s.label || s.sign };
    case "photo": if (!s.src && s.file) s.src = s.file.includes("/") ? s.file : "photos/" + s.file; return s;
    case "screen":
      if (s.show === "photo" && Array.isArray(s.files) && s.files.length) { s.srcs = s.files.slice(0, 2).map((f) => f.includes("/") ? f : "photos/" + f); s.src = s.srcs[0]; }
      if (s.show === "photo" && !s.src && s.file) s.src = s.file.includes("/") ? s.file : "photos/" + s.file; return s;
    default: return s;
  }
};
export const load = async () => {
  const j = async (p) => (await fetch(p)).json();
  EP = await j("/work/episode.json"); const ph = await j("/work/phrases.json"); PH = ph.phrases; TOTAL = ph.frames;
  try { ENV = await j("/work/env.json"); } catch { ENV = null; }
  META = await j(`${D}/sprites/sprites.json`);
  let prev = 0;
  SHOTS = EP.shots.map((s, i) => {
    const a = i === 0 ? 0 : Math.max(0, Math.round(PH[Math.min(prev, PH.length - 1)].start * FPS) - 3);
    prev = s.until; return { ...normalize(s), i, a };
  });
  SHOTS.forEach((s, i) => { s.b = i < SHOTS.length - 1 ? SHOTS[i + 1].a : TOTAL; });
  const need = new Set(["bg/studio.jpg", "bg/studio_breaking.jpg", "bg/screen.jpg", "sprites/desk.png"]);
  EMOTIONS.forEach((e) => need.add(`sprites/${e}.png`)); POSES.forEach((p) => need.add(`sprites/body_${p}.png`));
  SHOTS.forEach((s) => { if (s.scene === "location") need.add(`bg/${s.bg}.jpg`); });
  await Promise.all([...need].map(async (p) => { IMG[p] = await loadImg(`${D}/${p}`); }));
  const photos = [...new Set(SHOTS.flatMap((s) => s.srcs || (s.src ? [s.src] : [])))];
  await Promise.all(photos.map(async (src) => { try { IMG[src] = await loadImg("/" + src); } catch { IMG[src] = null; } }));
  if (SHOTS.some((s) => s.show === "map")) {
    const topo = await j("/node_modules/world-atlas/countries-50m.json");
    LAND = topojson.feature(topo, topo.objects.land); BORDERS = topojson.mesh(topo, topo.objects.countries, (a, b) => a !== b);
  }
  return { total: TOTAL };
};

// ---------- helpers ----------
const envAt = (f) => (ENV ? ENV[Math.min(ENV.length - 1, Math.max(0, f))] || 0 : 0);
// background transform: cover the frame, slow push-in over the shot
const bgXf = (t, push = 0.045, panX = 0) => { const s0 = W / BGW; const s = s0 * (1 + push * t); return { s, x: (W - BGW * s) / 2 + panX * t, y: (H - BGH * s) / 2 }; };
const drawBg = (g, img, xf) => g.drawImage(img, xf.x, xf.y, BGW * xf.s, BGH * xf.s);
const P = (xf, p) => [xf.x + p[0] * xf.s, xf.y + p[1] * xf.s];

function fitText(g, text, maxW, maxH, maxPx, lines = 2) {
  const words = String(text).toUpperCase().split(/\s+/);
  for (let px = maxPx; px > 18; px -= 2) {
    g.font = font(px); const out = []; let cur = "";
    for (const w of words) { const t = cur ? cur + " " + w : w; if (g.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t; }
    out.push(cur);
    if (out.length <= lines && out.every((l) => g.measureText(l).width <= maxW) && out.length * px * 1.18 <= maxH) return { px, out };
  }
  g.font = font(18); return { px: 18, out: [String(text).toUpperCase()] };
}
function textBlock(g, text, cx, cy, maxW, maxH, maxPx, color = "#fff", lines = 2) {
  const { px, out } = fitText(g, text, maxW, maxH, maxPx, lines);
  g.font = font(px); g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = color;
  const lh = px * 1.18; out.forEach((l, i) => g.fillText(l, cx, cy + (i - (out.length - 1) / 2) * lh));
}
function tag(g, text, x, y, px, bg = RED, fg = "#fff", align = "left", alpha = 1) {
  g.save(); g.globalAlpha = alpha; g.font = font(px); const w = g.measureText(text).width + px * 1.1, h = px * 1.55;
  const x0 = align === "center" ? x - w / 2 : align === "right" ? x - w : x;
  g.fillStyle = "rgba(0,0,0,.35)"; rr(g, x0 + 6, y + 8, w, h, h * 0.18); g.fill();
  g.fillStyle = bg; rr(g, x0, y, w, h, h * 0.18); g.fill();
  g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, x0 + w / 2, y + h / 2 + px * 0.04);
  g.restore(); return w;
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function brandBar(g, k = 1) {
  const h = 92, y = H - h * k;
  g.fillStyle = RED; g.fillRect(0, y, W, h); g.fillStyle = "#fff"; g.fillRect(0, y, W, 6);
  g.font = font(46); g.fillStyle = "#fff"; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText("DIE WELT IN 30", 40, y + h / 2 + 4);
  if (EP.date) { g.font = font(30); g.textAlign = "right"; g.fillText(EP.date, W - 40, y + h / 2 + 4); }
}
// count-up for "1.702", "2,1 Mrd.", "+3,2 %", "≈ 80"
function countUp(v, k) {
  const m = String(v).match(/(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?/); if (!m) return v;
  const dec = m[2] ? m[2].length : 0, num = parseFloat(m[1].replace(/\./g, "") + (dec ? "." + m[2] : ""));
  const cur = num * outCubic(k); let s = cur.toFixed(dec).replace(".", ",");
  if (m[1].includes(".")) { const [i, d] = s.split(","); s = i.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (d ? "," + d : ""); }
  return v.replace(m[0], s);
}

// ---------- screen content (drawn into SCR, square-ish canvas, then mapped on a TV) ----------
function screenBase(g, w, h) {
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, "#14306b"); gr.addColorStop(1, "#0b1a3d");
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.strokeStyle = "rgba(255,255,255,.06)"; g.lineWidth = 3;
  for (let x = -h; x < w; x += 46) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.stroke(); }
}
function drawScreen(s, lf, w, h) {
  const g = SCR.getContext("2d"); SCR.width = w; SCR.height = h; screenBase(g, w, h);
  const t = lf / FPS, show = s.show || (s.scene === "studio" ? "headline" : "text");
  if (show === "headline" || show === "text") {
    const k = outBack(t / 0.35);
    g.save(); g.translate(w / 2, h / 2); g.scale(0.85 + 0.15 * k, 0.85 + 0.15 * k); g.globalAlpha = clamp(t / 0.2);
    textBlock(g, s.headline || s.text || "", 0, s.banner ? h * 0.08 : 0, w * 0.86, h * 0.66, Math.round(h * 0.2), "#fff", 3);
    g.restore();
    if (s.banner) tag(g, s.banner.toUpperCase(), w * 0.06, h * 0.08, Math.round(h * 0.08), RED, "#fff", "left", clamp(t / 0.15));
  } else if (show === "number") {
    const k = clamp((t - 0.1) / 0.8);
    const cx = s.scene === "screen" ? w * 0.44 : w / 2, mw = s.scene === "screen" ? w * 0.8 : w * 0.9;
    g.save(); g.translate(cx, h * 0.34); const sc = 0.7 + 0.3 * outBack(t / 0.4); g.scale(sc, sc);
    textBlock(g, countUp(s.value || "", k), 0, 0, mw, h * 0.3, Math.round(h * 0.26), "#fff", 1); g.restore();
    g.save(); g.globalAlpha = clamp((t - 0.35) / 0.25); textBlock(g, s.label || "", cx, h * 0.56, mw * 0.9, h * 0.2, Math.round(h * 0.075), YEL, 2); g.restore();
  } else if (show === "map") drawMap(g, s, t, w, h);
  else if (show === "photo") drawPhotoInto(g, s, t, 0, 0, w, h, true);
  else if (show === "weather") drawWeather(g, s, t, w, h);
  // glass sheen
  const sh = g.createLinearGradient(0, 0, w, h); sh.addColorStop(0, "rgba(255,255,255,.10)"); sh.addColorStop(0.45, "rgba(255,255,255,0)"); sh.addColorStop(1, "rgba(255,255,255,.04)");
  g.fillStyle = sh; g.fillRect(0, 0, w, h);
  return SCR;
}
function drawMap(g, s, t, w, h) {
  const lon = +s.lon || 0, lat = +s.lat || 0, k = ease(t / 1.4);
  const proj = d3.geoOrthographic().rotate([-(lon - 70 * (1 - k)), -(lat * (0.4 + 0.6 * k))]).translate([w * 0.45, h * 0.45]).scale(h * (0.42 + 0.9 * k)).clipAngle(90);
  const path = d3.geoPath(proj, g);
  g.fillStyle = "#3d97e6"; g.beginPath(); path({ type: "Sphere" }); g.fill();
  g.strokeStyle = "rgba(255,255,255,.22)"; g.lineWidth = 2; g.beginPath(); path(d3.geoGraticule10()); g.stroke();
  g.fillStyle = "#7cc35a"; g.beginPath(); path(LAND); g.fill();
  g.strokeStyle = "rgba(30,40,60,.55)"; g.lineWidth = 2.5; g.beginPath(); path(BORDERS); g.stroke();
  g.strokeStyle = "#1d2a3a"; g.lineWidth = 5; g.beginPath(); path(LAND); g.stroke();
  g.strokeStyle = "#1d2a3a"; g.lineWidth = 6; g.beginPath(); path({ type: "Sphere" }); g.stroke();
  const p = proj([lon, lat]); const pk = clamp((t - 1.0) / 0.45);
  if (p && pk > 0) {
    const drop = (1 - outBack(pk)) * -160, r = h * 0.035;
    g.fillStyle = "rgba(0,0,0,.3)"; g.beginPath(); g.ellipse(p[0] + 6, p[1] + 4, r * 0.9 * pk, r * 0.35 * pk, 0, 0, 7); g.fill();
    g.save(); g.translate(p[0], p[1] + drop);
    g.fillStyle = RED; g.strokeStyle = "#1d2a3a"; g.lineWidth = 5;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(-r * 0.55, -r * 1.6); g.arc(0, -r * 1.9, r, Math.PI * 0.82, Math.PI * 0.18); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = "#fff"; g.beginPath(); g.arc(0, -r * 1.9, r * 0.38, 0, 7); g.fill(); g.restore();
    if (s.place) tag(g, s.place.toUpperCase(), p[0], Math.max(h * 0.04, p[1] - r * 7.4 + drop), Math.round(h * 0.075), "#fff", NAVY, "center", clamp((t - 1.2) / 0.2));
  }
}
function drawWeather(g, s, t, w, h) {
  const kind = s.kind || "calm", cx = w / 2, cy = h * 0.45, r = h * 0.22, wob = Math.sin(t * 3) * 6;
  g.lineWidth = 8; g.strokeStyle = "#1d2a3a";
  const cloud = (x, y, sc, col) => { const C = [[-1, 0.2, 0.55], [-0.35, -0.25, 0.7], [0.45, -0.05, 0.6], [1, 0.25, 0.45]]; const pathC = () => { g.beginPath(); C.forEach(([a, b, c]) => { g.moveTo(x + a * sc + c * sc, y + b * sc); g.arc(x + a * sc, y + b * sc, c * sc, 0, 6.2832); }); }; g.save(); g.lineWidth = 16; pathC(); g.stroke(); g.fillStyle = col; pathC(); g.fill(); g.restore(); };
  if (kind === "heat" || kind === "calm") { g.fillStyle = YEL; g.beginPath(); g.arc(cx, cy, r * 0.8, 0, 7); g.fill(); g.stroke(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 + t * 0.6; g.beginPath(); g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.lineTo(cx + Math.cos(a) * r * 1.3, cy + Math.sin(a) * r * 1.3); g.stroke(); } }
  if (kind !== "heat") cloud(cx + wob, cy + (kind === "calm" ? r * 0.5 : 0), r * 0.9, kind === "storm" ? "#9aa3b5" : "#f4f6fb");
  if (kind === "storm") { g.fillStyle = YEL; g.beginPath(); g.moveTo(cx, cy + r * 0.6); g.lineTo(cx - r * 0.3, cy + r * 1.3); g.lineTo(cx, cy + r * 1.2); g.lineTo(cx - r * 0.2, cy + r * 1.8); g.lineTo(cx + r * 0.3, cy + r * 1.0); g.lineTo(cx, cy + r * 1.1); g.closePath(); g.fill(); g.stroke(); }
  if (kind === "flood" || kind === "storm") { g.strokeStyle = "#7fc4ff"; for (let i = 0; i < 9; i++) { const x = cx - r + (i / 8) * 2 * r, y = cy + r * 0.7 + ((t * 300 + i * 53) % (r * 0.9)); g.beginPath(); g.moveTo(x, y); g.lineTo(x - 10, y + 30); g.stroke(); } }
  if (kind === "snow") { g.fillStyle = "#fff"; for (let i = 0; i < 14; i++) { const x = cx - r + ((i * 97) % (2 * r)), y = cy + r * 0.6 + ((t * 120 + i * 41) % (r * 0.9)); g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); } }
  if (s.label) textBlock(g, s.label, w / 2, h * 0.86, w * 0.86, h * 0.14, Math.round(h * 0.08), YEL, 1);
}
function drawPhotoInto(g, s, t, x, y, w, h, inScreen) {
  if (s.srcs && s.srcs.length === 2) {   // two keywords -> two photos side by side
    const gap = Math.round(w * 0.012), hw = (w - gap) / 2;
    s.srcs.forEach((src, i) => drawPhotoInto(g, { ...s, srcs: null, src, fx: (s.fxs || [])[i] ?? 0.5, fy: (s.fys || [])[i] ?? 0.4 }, t, x + i * (hw + gap), y, hw, h, inScreen));
    g.fillStyle = "#fff"; g.fillRect(x + hw, y, gap, h); return;
  }
  const img = IMG[s.src];
  if (!img) { g.fillStyle = "#222"; g.fillRect(x, y, w, h); textBlock(g, "FOTO FEHLT", x + w / 2, y + h / 2, w * 0.8, h * 0.3, 80, "#f55"); return; }
  const dur = Math.max(1, (s.b - s.a) / FPS), k = clamp(t / dur), mv = s.move || "in";
  const z = mv === "in" ? 1.0 + 0.08 * k : mv === "out" ? 1.08 - 0.08 * k : 1.06;
  const sc = Math.max(w / img.width, h / img.height) * z, iw = img.width * sc, ih = img.height * sc;
  const fx = s.fx ?? 0.5, fy = s.fy ?? 0.5;
  let px = x + w / 2 - iw * fx, py = y + h / 2 - ih * fy;
  if (mv === "pan") px += (k - 0.5) * (iw - w) * 0.5;
  px = Math.min(x, Math.max(x + w - iw, px)); py = Math.min(y, Math.max(y + h - ih, py));
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.drawImage(img, px, py, iw, ih); g.restore();
}
// map a canvas onto a quad by vertical slices (top/bottom edges interpolated: good enough for these screens)
function warp(g, src, q, alpha = 1) {
  const [tl, tr, br, bl] = q, n = 160, sw = src.width / n;
  g.save(); g.globalAlpha = alpha;
  for (let i = 0; i < n; i++) {
    const u = i / n, u2 = (i + 1) / n;
    const x0 = tl[0] + (tr[0] - tl[0]) * u, x1 = tl[0] + (tr[0] - tl[0]) * u2;
    const yt = tl[1] + (tr[1] - tl[1]) * u, yb = bl[1] + (br[1] - bl[1]) * u;
    g.drawImage(src, i * sw, 0, sw + 0.6, src.height, x0, yt, x1 - x0 + 0.8, yb - yt);
  }
  g.restore();
}

// ---------- reporter ----------
function bust(g, emo, cx, topY, scale, lf, f, popK) {
  const name = EMOTIONS.includes(emo) ? emo : "standard", img = IMG[`sprites/${name}.png`], m = META[name];
  const e = envAt(f), bob = Math.sin(f * 0.21) * 3 + e * 7, sq = 1 + e * 0.012;
  const ps = 0.9 + 0.1 * outBack(popK);
  const s = scale * ps;
  g.save(); g.translate(cx, topY + m.h * scale - bob); g.scale(sq > 1 ? 1 / Math.sqrt(sq) : 1, sq);
  g.drawImage(img, -m.headX * s, -m.h * s + (1 - ps) * m.h * scale * 0.2, m.w * s, m.h * s); g.restore();
}
function body(g, pose, footX, footY, scale, f, flipSafe = false) {
  const name = "body_" + (POSES.includes(pose) ? pose : "stand"), img = IMG[`sprites/${name}.png`], m = META[name];
  const e = envAt(f), bob = e * 6 + Math.sin(f * 0.18) * 2;
  g.save(); g.translate(footX, footY);
  g.fillStyle = "rgba(0,0,0,.28)"; g.beginPath(); g.ellipse(0, -6, m.w * scale * 0.38, 18, 0, 0, 7); g.fill();
  g.drawImage(img, -m.footX * scale, -m.h * scale - bob * 0.4, m.w * scale, m.h * scale + bob * 0.4); g.restore();
}

// ---------- scenes ----------
function renderShot(g, s, f) {
  const lf = f - s.a, dur = Math.max(1, s.b - s.a), t = lf / FPS, k = lf / dur;
  g.save(); g.clearRect(0, 0, W, H);
  if (s.scene === "studio") {
    const key = s.bg === "breaking" || s.emotion === "breaking" || s.banner ? "studio_breaking" : "studio";
    const xf = bgXf(studioT(s, f), 0.035); drawBg(g, IMG[`bg/${key}.jpg`], xf);
    const [x0, y0, x1, y1] = TV[key].rect, a = P(xf, [x0, y0]), b = P(xf, [x1, y1]);
    const scr = drawScreen(s, headlineAge(s, f), 1000, Math.round(1000 * (y1 - y0) / (x1 - x0)));
    g.drawImage(scr, a[0], a[1], b[0] - a[0], b[1] - a[1]);
    const popK = emotionAge(s, f) / 7;
    bust(g, s.emotion, W / 2, 700, 1.42, lf, f, popK);
    const d = IMG["sprites/desk.png"], ds = 0.86; g.drawImage(d, W / 2 - d.width * ds / 2, 1255, d.width * ds, d.height * ds);
    brandBar(g, 1);
  } else if (s.scene === "screen") {
    const xf = bgXf(k, 0.03, -10); drawBg(g, IMG["bg/screen.jpg"], xf);
    const q = TV.screen.quad.map((p) => P(xf, p));
    const scr = drawScreen(s, lf, 1000, 1300); warp(g, scr, q, s.i === 0 ? 1 : clamp(lf / 4)); // shot 1 is complete from frame 0 (cover image)
    if (s.pose !== "none") body(g, s.pose || (EP.tone === "serious" ? "stand" : "present"), 900, H - 40, 1.25, f);
    if (s.show === "photo" && (s.caption || s.place) && !(s.i === 0 && EP.hook)) tag(g, (s.caption || s.place).toUpperCase(), 48, 210, 58, RED, "#fff", "left", clamp((t - 0.1) / 0.2));
    if (s.show === "photo" && s.credit) { g.font = font(30); const tw = g.measureText(s.credit).width; g.fillStyle = "rgba(0,0,0,.6)"; rr(g, 30, 1690, tw + 36, 50, 10); g.fill(); g.fillStyle = "#fff"; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText(s.credit, 48, 1716); }
    brandBar(g, 1);
  } else if (s.scene === "location") {
    const xf = bgXf(k, 0.06, s.bg === "hafen" ? -30 : 0); drawBg(g, IMG[`bg/${s.bg}.jpg`], xf);
    const gr = g.createLinearGradient(0, H * 0.55, 0, H); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,.45)"); g.fillStyle = gr; g.fillRect(0, H * 0.55, W, H * 0.45);
    if (s.pose !== "none") body(g, s.pose || (EP.tone === "serious" ? "stand" : "present"), s.side === "left" ? 250 : 820, H - 30, 1.5, f);
    if (s.label) tag(g, s.label.toUpperCase(), 48, 210, 58, RED, "#fff", "left", clamp(t / 0.25));
    if (s.place) tag(g, s.place.toUpperCase(), 48, 320, 40, "#fff", NAVY, "left", clamp((t - 0.15) / 0.25));
    if (s.value) {
      const up = s.dir !== "down", vk = outBack((t - 0.2) / 0.4);
      g.save(); g.translate(W / 2, 760); g.scale(vk, vk);
      tag(g, (up ? "▲ " : "▼ ") + countUp(s.value, clamp((t - 0.2) / 0.8)), 0, -80, 120, up ? "#1f9d55" : RED, "#fff", "center");
      g.restore();
    }
    brandBar(g, 1);
  } else if (s.scene === "photo") {
    drawPhotoInto(g, s, t, 0, 0, W, H, false);
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "rgba(0,0,0,.35)"); gr.addColorStop(0.25, "rgba(0,0,0,0)"); gr.addColorStop(0.7, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,.55)");
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    if (s.caption || s.place) tag(g, (s.caption || s.place).toUpperCase(), 48, 210, 58, RED, "#fff", "left", clamp((t - 0.15) / 0.2));
    if (s.credit) { g.font = font(30); const tw = g.measureText(s.credit).width; g.fillStyle = "rgba(0,0,0,.6)"; rr(g, W - tw - 66, 1742, tw + 36, 50, 10); g.fill(); g.fillStyle = "#fff"; g.textAlign = "right"; g.textBaseline = "middle"; g.fillText(s.credit, W - 48, 1768); }
    g.fillStyle = RED; g.fillRect(0, H - 14, W, 14);
  }
  g.restore();
}
// consecutive studio shots share one continuous push-in and one screen; only changes re-trigger animations
const studioRun = (s) => { let i = s.i; while (i > 0 && SHOTS[i - 1].scene === "studio" && sameBg(SHOTS[i - 1], s)) i--; return SHOTS[i]; };
const sameBg = (a, b) => (a.bg === "breaking" || a.emotion === "breaking" || !!a.banner) === (b.bg === "breaking" || b.emotion === "breaking" || !!b.banner);
const studioT = (s, f) => { const r = studioRun(s); let e = s.i; while (e < SHOTS.length - 1 && SHOTS[e + 1].scene === "studio" && sameBg(SHOTS[e + 1], s)) e++; return (f - r.a) / Math.max(1, SHOTS[e].b - r.a); };
const headlineAge = (s, f) => { let i = s.i; while (i > 0 && SHOTS[i - 1].scene === "studio" && sameBg(SHOTS[i - 1], s) && SHOTS[i - 1].headline === s.headline && SHOTS[i - 1].banner === s.banner) i--; return f - SHOTS[i].a; };
const emotionAge = (s, f) => { const p = SHOTS[s.i - 1]; return p && p.scene === "studio" && sameBg(p, s) && p.emotion !== s.emotion ? f - s.a : 99; };

// ---------- hook text on shot 1 + follow hint on the last shot ----------
// EP.hook: string or [line1, line2], readable from frame 0 (also the cover frame); EP.follow: string
function fitLine(g, txt, x, y, px, maxW, fill) {
  g.font = font(px); const w = g.measureText(txt).width; if (w > maxW) g.font = font(Math.floor(px * maxW / w));
  g.fillStyle = fill; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(txt, x, y);
}
function drawHook(g, f) {
  const b = SHOTS[0].b; if (f >= b) return;
  const lines = (Array.isArray(EP.hook) ? EP.hook : [EP.hook]).slice(0, 2), serious = EP.tone === "serious";
  const k = serious ? 1 : 1 + 0.07 * Math.exp(-f / 3); g.globalAlpha = 1 - clamp((f - (b - 4)) / 4);
  lines.forEach((l, i) => {
    g.save(); g.translate(W / 2, 250 + i * 142); g.scale(k, k); g.font = font(92);
    const w = Math.min(880, g.measureText(l.toUpperCase()).width) + 60;
    g.fillStyle = i ? "#fff" : RED; rr(g, -w / 2, -66, w, 132, 14); g.fill(); fitLine(g, l.toUpperCase(), 0, 4, 92, 880, i ? NAVY : "#fff"); g.restore();
  });
  g.globalAlpha = 1;
}
function drawFollow(g, f) {
  const s = SHOTS[SHOTS.length - 1]; if (f < s.a + 7) return;
  const k = outBack(clamp((f - s.a - 7) / 8)); g.save(); g.translate(W / 2, 1690); g.scale(k, k);
  g.font = font(46); const w = Math.min(900, g.measureText(EP.follow.toUpperCase()).width) + 80;
  g.fillStyle = "#fff"; rr(g, -w / 2, -50, w, 100, 50); g.fill(); fitLine(g, EP.follow.toUpperCase(), 0, 3, 46, 900, RED); g.restore();
}

// ---------- cover image (renderFrame(-1)): everything important sits inside the 3:4 profile-grid crop (y 240-1680) ----------
function drawCover(g) {
  const s = SHOTS[0], srcs = (s.srcs || (s.src ? [s.src] : [])).filter((p) => IMG[p]), n = srcs.length;
  if (n) srcs.forEach((p, i) => {
    const im = IMG[p], x = i * W / n, w = W / n, h = 1500, y = 200, sc = Math.max(w / im.width, h / im.height);
    const fx = (s.fxs && s.fxs[i]) ?? s.fx ?? 0.5, fy = (s.fys && s.fys[i]) ?? s.fy ?? 0.3, dw = im.width * sc, dh = im.height * sc;
    g.save(); g.beginPath(); g.rect(x, 0, w, H); g.clip();
    g.filter = "blur(40px)"; const big = Math.max(w / im.width, H / im.height) * 1.2; g.drawImage(im, x + w / 2 - im.width * big / 2, H / 2 - im.height * big / 2, im.width * big, im.height * big); g.filter = "none";
    g.beginPath(); g.rect(x, y, w, h); g.clip(); g.drawImage(im, x + (w - dw) * fx, y + (h - dh) * fy, dw, dh); g.restore();
  }); else drawBg(g, IMG["bg/studio.jpg"], bgXf(0, 0));
  if (n > 1) { g.fillStyle = "#fff"; g.fillRect(W / 2 - 5, 0, 10, H); }
  const gr = g.createLinearGradient(0, 850, 0, 1500); gr.addColorStop(0, "rgba(8,14,34,0)"); gr.addColorStop(1, "rgba(8,14,34,.92)"); g.fillStyle = gr; g.fillRect(0, 850, W, H - 850);
  g.save(); g.beginPath(); g.rect(0, 0, W, 1420); g.clip(); body(g, "stand", 890, 1700, 1.05, 0); g.restore();
  const gt = g.createLinearGradient(0, 0, 0, 420); gt.addColorStop(0, "rgba(8,14,34,.9)"); gt.addColorStop(1, "rgba(8,14,34,0)"); g.fillStyle = gt; g.fillRect(0, 0, W, 420);
  const lines = EP.hook ? (Array.isArray(EP.hook) ? EP.hook : [EP.hook]).slice(0, 2) : [EP.title];
  lines.forEach((l, i) => {
    const y = 1610 - (lines.length - i) * 158 + 60; g.font = font(100); const w = Math.min(900, g.measureText(l.toUpperCase()).width) + 60;
    g.fillStyle = i ? "#fff" : RED; rr(g, W / 2 - w / 2, y - 72, w, 144, 14); g.fill(); fitLine(g, l.toUpperCase(), W / 2, y + 4, 100, 900, i ? NAVY : "#fff");
  });
  tag(g, "DIE WELT IN 30", 48, 262, 46, NAVY, "#fff", "left", 1);
  if (s.credit) { g.font = font(26); g.fillStyle = "rgba(255,255,255,.85)"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(s.credit, W / 2, 1720); }
}

export const renderFrame = (f) => {
  if (f === -1) { ctx.save(); ctx.clearRect(0, 0, W, H); drawCover(ctx); ctx.restore(); return; }
  const i = SHOTS.findIndex((s) => f >= s.a && f < s.b); const s = SHOTS[i < 0 ? SHOTS.length - 1 : i];
  const prev = SHOTS[s.i - 1], T = 7, lf = f - s.a;
  const cont = prev && prev.scene === "studio" && s.scene === "studio" && sameBg(prev, s);
  if (prev && lf < T && !cont) {
    renderShot(BUF[0].getContext("2d"), prev, f); renderShot(BUF[1].getContext("2d"), s, f);
    const k = ease(lf / T), dx = W * k, blur = Math.sin(Math.PI * k) * 18;
    ctx.save(); ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H); ctx.filter = `blur(${blur.toFixed(1)}px)`;
    ctx.drawImage(BUF[0], -dx, 0); ctx.drawImage(BUF[1], W - dx, 0); ctx.restore();
  } else { renderShot(BUF[1].getContext("2d"), s, f); ctx.drawImage(BUF[1], 0, 0); }
  ctx.save(); if (EP.hook) drawHook(ctx, f); if (EP.follow) drawFollow(ctx, f); ctx.restore();
};
export const total = () => TOTAL;
