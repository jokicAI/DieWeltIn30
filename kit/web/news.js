// "Die Welt in 30" — news engine. Sets + reporter + episode interpreter. Everything is a pure function of the frame.
// Episode format: see SKILL.md (work/episode.json + work/phrases.json + work/env.json).
import * as THREE from "three";
import { scene, camera, post, applyLight, LIGHTS, add, tbox, toon, makeCard, drawCard, makeBlob } from "./engine.js";
import * as P from "./paint.js";
import { Pen, bodyFront, INK, SKINS, fxCloud, fxPuff, fxBurst, fxStars } from "./toon.js";

const { ctex, rep } = P;
const R = (t, x, y) => rep(t, x, y);
const FPS = 30;
// ---------- motion helpers ----------
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const seg = (f, a, b) => cl((f - a) / Math.max(1e-6, b - a));
const smr = (t) => t * t * t * (t * (6 * t - 15) + 10);
const eOut = (t) => 1 - (1 - t) ** 3;
const back = (t, s = 1.7) => { const u = t - 1; return 1 + (s + 1) * u * u * u + s * u * u; };
const L = (a, b, t) => a + (b - a) * t;
const LV = (a, b, t) => a.map((x, i) => L(x, b[i], t));
const hash = (n) => { const x = Math.sin(n * 91.7 + 3.1) * 43758.5; return x - Math.floor(x); };
const q = (x, s = 0.02) => Math.round(x / s) * s;
const blinkAt = (f, seed) => { const per = 80 + Math.floor(hash(seed) * 30), ph = (f + Math.floor(hash(seed + 1) * per)) % per; return ph < 2 ? 1 : ph < 4 ? 0.5 : 0; };

LIGHTS.studio = { sun: "#fff1e0", si: 1.6, az: -25, el: 40, hemi: ["#cfe0ff", "#3a2a40"], hi: 1.2, amb: 0.45, sky: ["#0d1a4a", "#1c3a8a", "#3a64c0"], fog: "#1c2c60", card: [1.0, 0.98, 0.96], sat: 1.12 };
LIGHTS.space = { sun: "#ffffff", si: 2.2, az: -50, el: 25, hemi: ["#bcd4ff", "#101830"], hi: 0.7, amb: 0.3, sky: ["#050a24", "#0e1a4a", "#24408a"], fog: "#0e1a4a", card: [1, 1, 1], sat: 1.1 };
LIGHTS.storm = { sun: "#c8d0e0", si: 1.0, az: -40, el: 40, hemi: ["#a8b4c8", "#3a3a40"], hi: 1.0, amb: 0.45, sky: ["#3a4458", "#6a7488", "#9aa2b0"], fog: "#8a93a2", card: [0.86, 0.9, 1.0], sat: 0.95 };
LIGHTS.snow = { sun: "#ffffff", si: 1.8, az: -40, el: 30, hemi: ["#e8f0ff", "#8090a8"], hi: 1.1, amb: 0.45, sky: ["#8ab0e0", "#c8dcf0", "#eef4fb"], fog: "#e6eef8", card: [0.96, 0.98, 1.04], sat: 1.0 };
LIGHTS.heat = { sun: "#ffd08a", si: 2.6, az: -30, el: 60, hemi: ["#ffe0b0", "#7a5030"], hi: 1.0, amb: 0.35, sky: ["#e0782a", "#f6b45a", "#ffe3a8"], fog: "#f4c88a", card: [1.04, 0.96, 0.86], sat: 1.15 };

const text = (key, w, h, fn) => ctex(key, w, h, (g) => fn(g));
const font = (px, fam = "Archivo Black") => `bold ${px}px '${fam}'`;
/** live canvas texture (redrawn when its key changes) */
const live = (w, h) => {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return { cv, g: cv.getContext("2d"), t, key: null, draw(key, fn) { if (this.key === key) return; this.key = key; this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.clearRect(0, 0, w, h); fn(this.g, w, h); this.t.needsUpdate = true; } };
};
const flat = (m) => { m.userData.kind = "flat"; return m; };
const fitText = (g, s, maxW, px, fam) => { let p = px; g.font = font(p, fam); while (g.measureText(s).width > maxW && p > 20) { p -= 4; g.font = font(p, fam); } return p; };
const clapT = (col, seam = "#2a2030") => ctex("nclap" + col, 512, 512, (g, r) => {
  for (let i = 0; i < 12; i++) { const c = new THREE.Color(col).offsetHSL(0, 0, (r() - 0.5) * 0.05); g.fillStyle = "#" + c.getHexString(); g.fillRect(0, i * 43, 512, 43); g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(0, i * 43 + 34, 512, 9); g.fillStyle = seam; g.fillRect(0, i * 43 + 40, 512, 3); }
});
const panelT = (col, key) => ctex("panel" + key, 512, 512, (g) => {
  g.fillStyle = col; g.fillRect(0, 0, 512, 512);
  g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = 6; for (let x = 0; x <= 512; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
  g.fillStyle = "rgba(255,255,255,.07)"; for (let x = 10; x < 512; x += 128) g.fillRect(x, 0, 40, 512);
});
const winFacade = (col, key, cols = 4, rows = 5) => ctex("fac" + key, 512, 640, (g, r) => {
  g.fillStyle = col; g.fillRect(0, 0, 512, 640);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = 40 + i * (432 / cols), y = 40 + j * (560 / rows), w = 432 / cols - 40, h = 560 / rows - 50;
    g.fillStyle = "#2a2a3a"; g.fillRect(x - 6, y - 6, w + 12, h + 12);
    g.fillStyle = r() < 0.3 ? "#ffe6a0" : "#7fb2d8"; g.fillRect(x, y, w, h);
    g.fillStyle = "rgba(255,255,255,.45)"; g.fillRect(x + 4, y + 4, w * 0.25, h - 8);
  }
});

export const H = {};
const SET = { studio: [0, 0, 0], globe: [200, 0, 0], city: [400, 0, 0], market: [600, 0, 0], government: [800, 0, 0], weather: [1000, 0, 0], photo: [1400, 0, 0] };

// =================== STUDIO ===================
const buildStudio = () => {
  const s = new THREE.Group(); scene.add(s); H.studio = s;
  add(new THREE.PlaneGeometry(30, 30), toon("#ffffff", R(panelT("#1e2a5a", "floor"), 8, 8)), [0, 0, 0], [-Math.PI / 2, 0, 0], s, { cast: false });
  // curved back wall (cylinder segment)
  const wall = add(new THREE.CylinderGeometry(9, 9, 7, 48, 1, true, Math.PI - 1.0, 2.0), toon("#ffffff", R(panelT("#26386e", "wall"), 6, 1.5)), [0, 3.5, 5], [0, 0, 0], s, { cast: false });
  wall.material.side = THREE.DoubleSide;
  // big screen behind the reporter
  H.screen = live(1000, 700);
  add(new THREE.BoxGeometry(2.3, 1.62, 0.14), toon("#14141c"), [0, 3.05, -1.2], [0, 0, 0], s, { cast: false });
  flat(add(new THREE.PlaneGeometry(2.2, 1.54), new THREE.MeshBasicMaterial({ map: H.screen.t }), [0, 3.05, -1.12], [0, 0, 0], s, { cast: false }));
  // side screens
  H.side = live(512, 900);
  for (const x of [-3.9, 3.9]) {
    add(new THREE.BoxGeometry(1.5, 2.6, 0.12), toon("#14141c"), [x, 2.5, -3.2], [0, -Math.sign(x) * 0.45, 0], s, { cast: false });
    flat(add(new THREE.PlaneGeometry(1.4, 2.46), new THREE.MeshBasicMaterial({ map: H.side.t }), [x + Math.sign(x) * -0.03, 2.5, -3.13], [0, -Math.sign(x) * 0.45, 0], s, { cast: false }));
  }
  // light bars
  for (let i = -4; i <= 4; i++) add(new THREE.BoxGeometry(0.12, 0.12, 2.4), new THREE.MeshBasicMaterial({ color: "#cfe4ff" }), [i * 1.3, 6.2, -1.5], [0, 0, 0], s, { cast: false });
  for (const x of [-6, -2, 2, 6]) add(new THREE.CylinderGeometry(0.25, 0.35, 0.5, 12), toon("#2a2a34"), [x, 6.1, 1.2], [0.6, 0, 0], s, { cast: false });
  // desk (curved front panel with logo)
  const desk = new THREE.Group(); desk.position.set(0, 0, 0.55); s.add(desk); H.desk = desk;
  const front = add(new THREE.CylinderGeometry(2.9, 2.9, 1.0, 40, 1, true, -0.75, 1.5), toon("#e8ecf4"), [0, 0.5, -3.0], [0, 0, 0], desk);
  front.material.side = THREE.DoubleSide;
  add(new THREE.RingGeometry(2.2, 2.98, 40, 1, -Math.PI / 2 - 0.78, 1.56), toon("#2e8fe0", null, { side: THREE.DoubleSide }), [0, 1.03, -3.0], [-Math.PI / 2, 0, 0], desk);
  const logo = text("logo", 1400, 360, (g) => {
    g.fillStyle = "#d8262c"; g.beginPath(); g.roundRect(20, 30, 1360, 300, 60); g.fill();
    g.fillStyle = "#ffffff"; g.font = font(150); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("DIE WELT IN 30", 700, 188);
  });
  flat(add(new THREE.PlaneGeometry(2.0, 0.51), new THREE.MeshBasicMaterial({ map: logo, transparent: true }), [0, 0.55, -0.07], [0, 0, 0], desk, { cast: false }));
  // reporter (bust card behind the desk; bottom hidden by the desk)
  H.rep = makeCard(1000, 1000, 1.45, 1.45, { billboard: false, shadow: false });
  H.rep.position.set(0, 0.78, -0.25);
  // papers + mug on the desk
  add(new THREE.BoxGeometry(0.42, 0.01, 0.3), toon("#f6f2e8"), [0.62, 1.045, 0.2], [0, 0.2, 0], s);
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.13, 12), toon("#d8262c"), [-0.72, 1.1, 0.2], [0, 0, 0], s);
};

// =================== GLOBE ===================
// coarse continents [lon, lat] (stylised, not a map)
const CONT = [
  [[-168, 66], [-140, 70], [-95, 72], [-80, 62], [-60, 55], [-66, 45], [-80, 26], [-97, 18], [-88, 15], [-80, 8], [-105, 22], [-118, 33], [-125, 48], [-150, 60]],
  [[-80, 10], [-60, 8], [-35, -6], [-40, -22], [-58, -38], [-72, -52], [-74, -40], [-70, -18], [-81, -4]],
  [[-10, 36], [-6, 44], [-10, 52], [0, 58], [10, 63], [25, 70], [45, 68], [60, 70], [90, 75], [140, 72], [170, 66], [160, 58], [140, 50], [130, 40], [122, 30], [108, 20], [100, 8], [80, 8], [72, 20], [58, 25], [48, 30], [36, 36], [26, 40], [12, 44], [3, 42]],
  [[-17, 21], [-5, 36], [10, 37], [32, 31], [43, 12], [51, 11], [40, -15], [35, -25], [20, -35], [12, -18], [9, 4], [-8, 4], [-17, 14]],
  [[114, -22], [130, -12], [143, -11], [153, -28], [146, -39], [131, -32], [115, -34]],
  [[-50, 60], [-30, 70], [-22, 80], [-45, 83], [-62, 76]],
  [[-8, 50], [2, 51], [0, 58], [-6, 58]],
  [[130, 31], [141, 36], [142, 44], [135, 34]],
];
const globeTex = () => ctex("globe", 2048, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024); gr.addColorStop(0, "#2f7fd8"); gr.addColorStop(0.5, "#3d97e6"); gr.addColorStop(1, "#2f7fd8");
  g.fillStyle = gr; g.fillRect(0, 0, 2048, 1024);
  const X = (lon) => ((lon + 180) / 360) * 2048, Y = (lat) => ((90 - lat) / 180) * 1024;
  for (const poly of CONT) {
    g.beginPath(); poly.forEach(([lo, la], i) => (i ? g.lineTo(X(lo), Y(la)) : g.moveTo(X(lo), Y(la)))); g.closePath();
    g.fillStyle = "#7cc35a"; g.fill(); g.lineWidth = 7; g.strokeStyle = "#2a2a3a"; g.lineJoin = "round"; g.stroke();
    g.save(); g.clip(); g.fillStyle = "rgba(230,200,110,.55)"; g.beginPath(); g.ellipse(X(poly[0][0] + 20), Y(poly[0][1] - 15), 120, 50, 0.3, 0, 7); g.fill(); g.restore();
  }
  g.fillStyle = "#f4f8ff"; g.fillRect(0, 0, 2048, 40); g.fillRect(0, 990, 2048, 34);
  g.strokeStyle = "rgba(255,255,255,.18)"; g.lineWidth = 3;
  for (let lo = -150; lo <= 180; lo += 30) { g.beginPath(); g.moveTo(X(lo), 0); g.lineTo(X(lo), 1024); g.stroke(); }
  for (let la = -60; la <= 60; la += 30) { g.beginPath(); g.moveTo(0, Y(la)); g.lineTo(2048, Y(la)); g.stroke(); }
});
const buildGlobe = () => {
  const o = SET.globe, s = new THREE.Group(); s.position.set(...o); scene.add(s);
  const tilt = new THREE.Group(); tilt.position.set(0, 3, 0); s.add(tilt); H.gTilt = tilt;
  const spin = new THREE.Group(); tilt.add(spin); H.gSpin = spin;
  add(new THREE.SphereGeometry(3, 64, 32), toon("#ffffff", globeTex()), [0, 0, 0], [0, 0, 0], spin, { cast: false });
  // atmosphere ring
  const ring = new THREE.Mesh(new THREE.RingGeometry(3.05, 3.35, 64), new THREE.MeshBasicMaterial({ color: "#9fd0ff", transparent: true, opacity: 0.25, depthWrite: false }));
  ring.userData.kind = "fx"; s.add(ring); ring.position.set(0, 3, 0); H.gRing = ring;
  // pin
  const pin = new THREE.Group(); spin.add(pin); H.pin = pin;
  add(new THREE.ConeGeometry(0.09, 0.45, 16), toon("#d8262c"), [0, 0.225, 0], [Math.PI, 0, 0], pin);
  add(new THREE.SphereGeometry(0.16, 16, 10), toon("#d8262c"), [0, 0.5, 0], [0, 0, 0], pin);
  add(new THREE.SphereGeometry(0.05, 10, 6), toon("#ffffff"), [-0.05, 0.55, 0.12], [0, 0, 0], pin);
  H.pinSign = live(900, 260);
  H.pinCard = makeCard(900, 260, 1.4, 0.4, { shadow: false, lit: false });
  // stars
  const st = new THREE.BufferGeometry(), pts = [];
  for (let i = 0; i < 600; i++) { const a = hash(i) * 6.28, b = (hash(i + 7) - 0.5) * 2.4, r = 60 + hash(i + 3) * 40; pts.push(Math.cos(a) * Math.cos(b) * r, Math.sin(b) * r + 3, Math.sin(a) * Math.cos(b) * r); }
  st.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  const sp = new THREE.Points(st, new THREE.PointsMaterial({ color: "#ffffff", size: 0.35, fog: false })); sp.userData.kind = "fx"; s.add(sp);
};
const pinLocal = (lat, lon, r = 3) => {
  // equirect texture on three.js sphere: u = (lon+180)/360 ; phi = u*2pi ; x = -cos(phi) sin(theta), z = sin(phi) sin(theta), y = cos(theta)
  const phi = ((lon + 180) / 360) * Math.PI * 2, th = ((90 - lat) / 180) * Math.PI;
  return new THREE.Vector3(-Math.cos(phi) * Math.sin(th) * r, Math.cos(th) * r, Math.sin(phi) * Math.sin(th) * r);
};

// =================== CITY ===================
const OUTFITS = (v) => {
  const coats = ["#3f6fb5", "#8c3b4a", "#5d7a3a", "#d07a2a", "#2f5f6a", "#7b5ac9", "#c9a23a", "#4a4a5a"];
  const hats = [null, "hair", "cap", "hair", "bonnet", null, "hair", "cap"];
  const o = { jacket: coats[v % 8], pants: ["#3b3f52", "#2a3a5a", "#4a3a2a"][v % 3], boots: "#2a2028", skin: SKINS[v % 4], hat: hats[(v * 3) % 8], hair: ["#3a2618", "#8a4b2a", "#d8b04a", "#1a1a1a"][v % 4], cap: ["#d8262c", "#2e5fa0", "#3a8a4a"][v % 3] };
  if (v % 3 === 1) o.dress = ["#d9708f", "#5a8fc2", "#e0a63a"][v % 3];
  if (v % 5 === 2) o.moustache = "#3a2618";
  if (v % 7 === 3) o.build = "kid";
  return o;
};
const crowd = (n, parent, base, spread, depth, seed0) => Array.from({ length: n }, (_, i) => {
  const c = makeCard(1200, 2000, 1.35, 2.25, { oy: 0.056, parent });
  c.userData.blob = makeBlob(0.4, parent);
  c.userData.o = OUTFITS(i + seed0); c.userData.seed = 100 + i * 7 + seed0;
  c.userData.pos = [base[0] + (hash(i + seed0) - 0.5) * spread, 0, base[2] - hash(i * 3 + seed0) * depth];
  return c;
});
const buildCity = () => {
  const o = SET.city, s = new THREE.Group(); s.position.set(...o); scene.add(s); H.city = s;
  add(new THREE.PlaneGeometry(80, 60), toon("#ffffff", R(P.cobble(), 20, 15)), [0, 0, 0], [-Math.PI / 2, 0, 0], s, { cast: false });
  add(new THREE.PlaneGeometry(80, 5), toon("#5a5a66"), [0, 0.01, 4.5], [-Math.PI / 2, 0, 0], s, { cast: false });
  const cols = ["#e0b07a", "#c97a5a", "#9ab0c8", "#e8d6a8", "#b08ac0", "#8ac0a0"];
  for (let i = -5; i <= 5; i++) {
    const h = 9 + ((i * 7 + 20) % 5) * 2.2, w = 6.2;
    add(tbox(w, h, 6, 3), toon("#ffffff", R(winFacade(cols[(i + 6) % 6], "c" + ((i + 6) % 6)), 1, 1)), [i * 6.4, h / 2, -9], [0, 0, 0], s);
    add(new THREE.BoxGeometry(w + 0.3, 0.4, 6.3), toon("#4a4050"), [i * 6.4, h, -9], [0, 0, 0], s);
  }
  // banner/sign held by the crowd (text set per shot)
  H.citySign = live(1200, 520);
  const sg = new THREE.Group(); s.add(sg); H.citySignG = sg;
  add(new THREE.BoxGeometry(2.9, 1.25, 0.06), toon("#2a2028"), [0, 0, 0], [0, 0, 0], sg);
  flat(add(new THREE.PlaneGeometry(2.8, 1.18), toon("#ffffff", H.citySign.t), [0, 0, 0.035], [0, 0, 0], sg, { cast: false }));
  for (const x of [-1.2, 1.2]) add(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6), toon("#8a5a34"), [x, -1.2, -0.05], [0, 0, 0], sg);
  sg.position.set(0, 2.9, -3.2);
  H.cityCrowd = crowd(11, s, [0, 0, -0.5], 9, 4.5, 3);
  // trees + lamps
  for (let x = -16; x <= 16; x += 8) { add(new THREE.CylinderGeometry(0.06, 0.08, 3.6, 6), toon("#2a2a34"), [x + 3, 1.8, -5.2], [0, 0, 0], s); add(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshBasicMaterial({ color: "#fff2c0" }), [x + 3, 3.6, -5.2], [0, 0, 0], s); }
};

// =================== MARKET ===================
const buildMarket = () => {
  const o = SET.market, s = new THREE.Group(); s.position.set(...o); scene.add(s);
  add(new THREE.PlaneGeometry(40, 30), toon("#ffffff", R(panelT("#3a3a4a", "mfloor"), 10, 8)), [0, 0, 0], [-Math.PI / 2, 0, 0], s, { cast: false });
  add(new THREE.PlaneGeometry(40, 12), toon("#ffffff", R(panelT("#20304a", "mwall"), 10, 3)), [0, 6, -6], [0, 0, 0], s, { cast: false });
  H.board = live(1600, 900);
  add(new THREE.BoxGeometry(8.4, 4.9, 0.2), toon("#14141c"), [0, 4.4, -5.8], [0, 0, 0], s, { cast: false });
  flat(add(new THREE.PlaneGeometry(8.2, 4.61), new THREE.MeshBasicMaterial({ map: H.board.t }), [0, 4.4, -5.68], [0, 0, 0], s, { cast: false }));
  // ticker strip
  H.ticker = live(2048, 128);
  flat(add(new THREE.PlaneGeometry(16, 1.0), new THREE.MeshBasicMaterial({ map: H.ticker.t }), [0, 1.4, -5.9], [0, 0, 0], s, { cast: false }));
  // 3D bars
  H.bars = []; H.barUp = toon("#2ea84a"); H.barDn = toon("#e0323a");
  for (let i = 0; i < 6; i++) { const b = add(new THREE.BoxGeometry(0.6, 1, 0.6), toon("#2ea84a"), [-4.5 + i * 1.8, 0.5, -3.6], [0, 0, 0], s); H.bars.push(b); }
  H.traders = crowd(7, s, [0, 0, -0.2], 7, 2.5, 21);
  H.traders.forEach((c, i) => { c.userData.o = { ...c.userData.o, jacket: ["#2a3a6a", "#3a3a3a", "#5a2a3a", "#2a4a3a"][i % 4], dress: undefined, hat: i % 2 ? "hair" : null }; });
};

// =================== GOVERNMENT ===================
const buildGov = () => {
  const o = SET.government, s = new THREE.Group(); s.position.set(...o); scene.add(s);
  add(new THREE.PlaneGeometry(80, 60), toon("#ffffff", R(P.cobble(), 18, 14)), [0, 0, 0], [-Math.PI / 2, 0, 0], s, { cast: false });
  const stoneM = toon("#f2ede2", R(P.stone(), 2, 2));
  add(tbox(26, 10, 8, 3), stoneM, [0, 5, -14], [0, 0, 0], s);
  for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(28 - i * 1.2, 0.4, 3 - i * 0.5), toon("#e6e0d2"), [0, 0.2 + i * 0.4, -8.6 - i * 0.25], [0, 0, 0], s);
  for (let i = -5; i <= 5; i++) add(new THREE.CylinderGeometry(0.5, 0.55, 8, 16), toon("#fbf7ee"), [i * 2.3, 5.6, -9.4], [0, 0, 0], s);
  const pd = new THREE.Shape(); pd.moveTo(-14, 0); pd.lineTo(14, 0); pd.lineTo(0, 3.4); pd.lineTo(-14, 0);
  add(new THREE.ExtrudeGeometry(pd, { depth: 1.2, bevelEnabled: false }), toon("#f6f1e6"), [0, 9.6, -10.2], [0, 0, 0], s);
  add(new THREE.SphereGeometry(4, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), toon("#7aa0b8"), [0, 10, -15], [0, 0, 0], s);
  // podium with mics
  const pod = new THREE.Group(); pod.position.set(0, 0, -2); s.add(pod);
  add(tbox(1.2, 1.2, 0.7, 1), toon("#4a3a5a", R(P.planks(), 0.6, 0.6)), [0, 0.6, 0], [0, 0, 0], pod);
  H.podSign = live(900, 400);
  flat(add(new THREE.PlaneGeometry(1.0, 0.44), toon("#ffffff", H.podSign.t), [0, 0.72, 0.36], [0, 0, 0], pod, { cast: false }));
  for (let i = -2; i <= 2; i++) { add(new THREE.CylinderGeometry(0.012, 0.012, 0.45, 5), toon("#2a2028"), [i * 0.1, 1.4, 0.2], [0.3, 0, i * 0.15], pod); add(new THREE.SphereGeometry(0.045, 8, 6), toon(["#d8262c", "#2e5fa0", "#2a2a34", "#e0a63a", "#3a8a4a"][i + 2]), [i * 0.13, 1.62, 0.28], [0, 0, 0], pod); }
  H.press = crowd(9, s, [0, 0, 3.2], 8, 2.2, 40);
  // reporters' cameras: tripods are implied; press faces the podium (back to camera is not possible with cards, they face camera)
};

// =================== WEATHER ===================
const buildWeather = () => {
  const o = SET.weather, s = new THREE.Group(); s.position.set(...o); scene.add(s); H.weather = s;
  H.wGround = add(new THREE.PlaneGeometry(200, 200), toon("#9ed06a", R(P.grass(), 40, 40)), [0, 0, 0], [-Math.PI / 2, 0, 0], s, { cast: false });
  const hillM = toon("#86c05a", R(P.grass(), 20, 20));
  [[-40, -70, 30], [30, -80, 40], [80, -60, 25], [-90, -60, 30]].forEach(([x, z, r]) => { const m = add(new THREE.SphereGeometry(r, 24, 12), hillM, [x, -r * 0.7, z], [0, 0, 0], s, { cast: false }); m.scale.y = 0.6; });
  const cols = ["#f2e6cc", "#e8c9a0", "#cfe0f0", "#f0d0c0"];
  H.houses = [];
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group(); g.position.set(-11 + i * 4.4, 0, -6 - (i % 2) * 3); s.add(g); H.houses.push(g);
    add(tbox(3.2, 2.8, 3, 2), toon("#ffffff", R(clapT(cols[i % 4]), 1, 1)), [0, 1.4, 0], [0, 0, 0], g);
    const sh = new THREE.Shape(); sh.moveTo(-1.9, 0); sh.lineTo(0, 1.4); sh.lineTo(1.9, 0);
    add(new THREE.ExtrudeGeometry(sh, { depth: 3.3, bevelEnabled: false }), toon("#b5473b"), [0, 2.8, -1.65], [0, 0, 0], g);
    add(new THREE.BoxGeometry(0.8, 1.4, 0.06), toon("#3f6a8a"), [0, 0.7, 1.52], [0, 0, 0], g);
  }
  H.trees = [];
  for (let i = 0; i < 7; i++) { const g = new THREE.Group(); g.position.set(-14 + i * 4.6, 0, -1 - (i % 3)); s.add(g); H.trees.push(g); add(new THREE.CylinderGeometry(0.14, 0.2, 1.8, 6), toon("#7a4f30"), [0, 0.9, 0], [0, 0, 0], g); add(new THREE.IcosahedronGeometry(1.1, 1), toon(["#4f9a3c", "#5fae44"][i % 2]), [0, 2.4, 0], [0, 0, 0], g); }
  const wm = new THREE.MeshToonMaterial({ color: "#5a8fb8", transparent: true, opacity: 0.88 });
  H.water = add(new THREE.PlaneGeometry(200, 200), wm, [0, -1, 0], [-Math.PI / 2, 0, 0], s, { cast: false }); H.water.userData.kind = "flat";
  H.sun = add(new THREE.SphereGeometry(6, 24, 12), new THREE.MeshBasicMaterial({ color: "#fff0a0", fog: false }), [20, 40, -120], [0, 0, 0], s, { cast: false }); H.sun.userData.kind = "fx";
  H.drops = Array.from({ length: 60 }, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.6, 0.03), new THREE.MeshBasicMaterial({ color: "#cfe2ff", transparent: true, opacity: 0.7 })); m.userData.kind = "fx"; s.add(m); return m; });
  H.flakes = Array.from({ length: 70 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), new THREE.MeshBasicMaterial({ color: "#ffffff" })); m.userData.kind = "fx"; s.add(m); return m; });
  H.clouds = Array.from({ length: 6 }, (_, i) => { const c = makeCard(600, 300, 18, 9, { shadow: false, lit: true, parent: s }); c.userData.i = i; return c; });
};

// =================== PHOTO ===================
// A real (freely licensed) photo, framed on the studio photo wall: ink-outlined frame, tape, place tag, credit line, Ken-Burns camera.
const PH_W = 3.0, PH_H = 3.8, PH_Y = 3.4, PH_Z = -2; // photo plane size (m) and centre
const buildPhoto = () => {
  const o = SET.photo, s = new THREE.Group(); s.position.set(...o); scene.add(s);
  add(new THREE.PlaneGeometry(40, 30), toon("#ffffff", R(panelT("#1e2a5a", "pfloor"), 10, 8)), [0, 0, 0], [-Math.PI / 2, 0, 0], s, { cast: false });
  add(new THREE.PlaneGeometry(40, 24), toon("#ffffff", R(panelT("#26386e", "pwall"), 10, 6)), [0, 12, PH_Z - 0.6], [0, 0, 0], s, { cast: false });
  // frame (inked geometry) + photo plane (flat, never inked)
  const fr = new THREE.Group(); fr.position.set(0, PH_Y, PH_Z); s.add(fr); H.photoFrame = fr;
  add(new THREE.BoxGeometry(PH_W + 0.36, PH_H + 0.36, 0.16), toon("#1a1420"), [0, 0, -0.06], [0, 0, 0], fr);
  H.photo = live(1100, 1400);
  flat(add(new THREE.PlaneGeometry(PH_W, PH_H), new THREE.MeshBasicMaterial({ map: H.photo.t }), [0, 0, 0.03], [0, 0, 0], fr, { cast: false }));
  // tape strips on the top corners
  for (const x of [-1, 1]) add(new THREE.BoxGeometry(0.9, 0.28, 0.02), toon("#f2d878"), [x * (PH_W / 2 - 0.05), PH_H / 2 + 0.02, 0.06], [0, 0, -x * 0.5], fr, { cast: false });
  // place tag (red banner, pops in) top-left over the frame
  H.photoTag = live(1000, 260);
  const tg = new THREE.Group(); fr.add(tg); H.photoTagG = tg;
  add(new THREE.BoxGeometry(2.0, 0.52, 0.06), toon("#1a1420"), [0, 0, 0], [0, 0, 0], tg, { cast: false });
  flat(add(new THREE.PlaneGeometry(1.92, 0.46), new THREE.MeshBasicMaterial({ map: H.photoTag.t }), [0, 0, 0.035], [0, 0, 0], tg, { cast: false }));
  tg.position.set(-PH_W / 2 + 0.75, PH_H / 2 - 0.55, 0.14); tg.rotation.z = 0.05;
  // two studio lamps on stands, left/right of the wall
  for (const x of [-4.2, 4.2]) { add(new THREE.CylinderGeometry(0.04, 0.04, 4.6, 8), toon("#2a2a34"), [x, 2.3, PH_Z + 1.2], [0, 0, 0], s); add(new THREE.CylinderGeometry(0.28, 0.4, 0.55, 14), toon("#2a2a34"), [x, 4.7, PH_Z + 1.2], [0.9, -Math.sign(x) * 0.5, 0], s); }
};
const PHOTOS = {};
const loadImg = (src) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => { console.error("photo missing: " + src); res(null); }; im.src = "/" + src.replace(/^\/+/, ""); });
const drawPhoto = (g, w, h, s) => {
  const im = PHOTOS[s.src];
  g.fillStyle = "#f6f2e8"; g.fillRect(0, 0, w, h); // passe-partout
  const b = 26, pw = w - 2 * b, ph = h - 2 * b;
  if (!im) { g.fillStyle = "#c8282a"; g.fillRect(b, b, pw, ph); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = font(90); g.fillText("FOTO FEHLT", w / 2, h / 2); return; }
  const sc = Math.max(pw / im.width, ph / im.height), dw = im.width * sc, dh = im.height * sc;
  const fx = s.fx ?? 0.5, fy = s.fy ?? 0.5;
  const dx = b + cl((pw - dw) * fx, pw - dw, 0), dy = b + cl((ph - dh) * fy, ph - dh, 0);
  g.save(); g.beginPath(); g.rect(b, b, pw, ph); g.clip();
  g.filter = "saturate(1.12) contrast(1.06)"; g.drawImage(im, dx, dy, dw, dh); g.filter = "none";
  if (s.credit) { // credit line (licence attribution) on a dark strip at the bottom of the photo
    const t = String(s.credit); g.font = "bold 34px 'Archivo Black'"; let px = 34; while (g.measureText(t).width > pw - 50 && px > 16) { px -= 2; g.font = `bold ${px}px 'Archivo Black'`; }
    g.fillStyle = "rgba(10,10,20,.62)"; g.fillRect(b, b + ph - px - 26, pw, px + 26);
    g.fillStyle = "#ffffff"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, w / 2, b + ph - (px + 26) / 2);
  }
  g.restore();
};

// =================== reporter images ===================
export const EMO = ["standard", "breaking", "happy", "sad", "shocked", "astonished", "angry", "focused", "pressure", "unconscious"];
const IMG = {};
export const loadReporter = async () => {
  await Promise.all(EMO.map((k) => new Promise((res, rej) => { const im = new Image(); im.onload = () => { IMG[k] = im; res(); }; im.onerror = rej; im.src = `/kit/reporter/${k}.png`; })));
};

buildStudio(); buildGlobe(); buildCity(); buildMarket(); buildGov(); buildWeather(); buildPhoto();
const ALLCARDS = () => [H.rep, H.pinCard, ...H.cityCrowd, ...H.traders, ...H.press, ...H.clouds];

// =================== episode ===================
let EP = null, PH = null, ENV = null, TOTAL = 0, SHOTS = [];
export const loadEpisode = async () => {
  const j = async (p) => (await fetch(p)).json();
  EP = await j("/work/episode.json"); const ph = await j("/work/phrases.json"); PH = ph.phrases; TOTAL = ph.frames;
  try { ENV = await j("/work/env.json"); } catch { ENV = null; }
  let prev = 0;
  SHOTS = EP.shots.map((s, i) => {
    const a = i === 0 ? 0 : Math.max(0, Math.round(PH[Math.min(prev, PH.length - 1)].start * FPS) - 3);
    prev = s.until; return { ...s, i, a };
  });
  SHOTS.forEach((s, i) => { s.b = i < SHOTS.length - 1 ? SHOTS[i + 1].a : TOTAL; });
  // photo shots: "file" (name inside photos/) and "caption" (tag text) are the documented fields; "src"/"place" still work
  SHOTS.forEach((s) => { if (s.scene !== "photo") return; if (!s.src && s.file) s.src = s.file.includes("/") ? s.file : "photos/" + s.file; if (!s.place && s.caption) s.place = s.caption; });
  const srcs = [...new Set(SHOTS.filter((s) => s.scene === "photo" && s.src).map((s) => s.src))];
  await Promise.all(srcs.map(async (src) => { PHOTOS[src] = await loadImg(src); }));
  return { total: TOTAL };
};
const phraseFrame = (k) => Math.round((PH[Math.max(0, Math.min(PH.length - 1, k))]?.start ?? 0) * FPS);
const envAt = (f) => (ENV ? ENV[Math.max(0, Math.min(ENV.length - 1, f))] : 0.5 + 0.5 * Math.sin(f * 0.9));

// ---------- helpers per frame ----------
const keys = (K, f) => {
  if (f <= K[0].f) return K[0];
  for (let i = 0; i < K.length - 1; i++) if (f <= K[i + 1].f) { const a = K[i], b = K[i + 1], t = (b.ease ?? smr)(seg(f, a.f, b.f)); return { pos: LV(a.pos, b.pos, t), look: LV(a.look, b.look, t), fov: L(a.fov, b.fov, t), roll: L(a.roll ?? 0, b.roll ?? 0, t) }; }
  return K[K.length - 1];
};
const offs = (o, v) => [o[0] + v[0], o[1] + v[1], o[2] + v[2]];
const person = (c, f, o, expr, extra = {}) => {
  const u = c.userData, seed = u.seed, lid = blinkAt(f, seed);
  const opt = { mode: "stand", expr, seed, facing: extra.facing ?? 0, blink: lid, wave: extra.wave, headTilt: extra.headTilt ?? 0, tilt: extra.tilt ?? 0 };
  const key = JSON.stringify([u.o, opt]);
  c.visible = true; c.position.set(...(extra.pos ?? u.pos)); c.position.y += extra.hop ?? 0;
  c.scale.set(1, 1 + 0.008 * Math.sin((f + seed * 9) * 0.21), 1); c.rotation.z = (0.9 * Math.sin((f + seed * 13) * 0.11) * Math.PI) / 180;
  drawCard(c, key, (g) => { g.save(); g.scale(2, 2); bodyFront(new Pen(g), u.o, opt); g.restore(); });
  if (u.blob) { u.blob.visible = true; u.blob.position.set(c.position.x, 0.012, c.position.z); }
};
const SCREEN = (g, w, h, s, f, sf) => { // studio screen: headline / breaking / number
  const bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, "#14306e"); bg.addColorStop(1, "#2f6fc0"); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = "rgba(255,255,255,.08)"; g.lineWidth = 3; for (let x = -h; x < w; x += 60) { g.beginPath(); g.moveTo(x + (f % 60), 0); g.lineTo(x + h + (f % 60), h); g.stroke(); }
  g.textAlign = "center"; g.textBaseline = "middle";
  if (s.value) { // number
    const k = eOut(seg(f, sf, sf + 22)), str = countUp(s.value, k);
    g.fillStyle = "#ffffff"; fitText(g, str, w - 160, 330); g.fillText(str, w / 2, h * 0.44);
    if (s.label) { g.fillStyle = "#ffd84a"; fitText(g, s.label.toUpperCase(), w - 200, 110); g.fillText(s.label.toUpperCase(), w / 2, h * 0.8); }
    return;
  }
  if (s.emotion === "breaking" || s.banner) {
    g.fillStyle = "#d8262c"; g.fillRect(0, h * 0.62, w, h * 0.22);
    g.fillStyle = "#ffffff"; fitText(g, (s.banner ?? "EILMELDUNG").toUpperCase(), w - 120, 120); g.fillText((s.banner ?? "EILMELDUNG").toUpperCase(), w / 2, h * 0.735);
  }
  const hl = (s.headline ?? "").toUpperCase();
  if (hl) { g.fillStyle = "#ffffff"; const words = hl.split(" "); let l1 = hl, l2 = ""; if (hl.length > 16 && words.length > 1) { const m = Math.ceil(words.length / 2); l1 = words.slice(0, m).join(" "); l2 = words.slice(m).join(" "); }
    const p = fitText(g, l1.length > l2.length ? l1 : l2, w - 160, 170); g.font = font(p); g.fillText(l1, w / 2, l2 ? h * 0.26 : h * 0.36); if (l2) g.fillText(l2, w / 2, h * 0.46); }
  else { g.fillStyle = "#ffffff"; g.font = font(150); g.fillText("DIE WELT IN 30", w / 2, h * 0.38); }
};
const countUp = (v, k) => { // animate the first number in the string
  const m = String(v).match(/-?\d+([.,]\d+)?/); if (!m || k >= 1) return String(v);
  const dec = (m[1] ?? "").length - 1, num = parseFloat(m[0].replace(",", ".")) * k;
  const s = dec > 0 ? num.toFixed(dec).replace(".", m[1][0]) : String(Math.round(num));
  return String(v).replace(m[0], s);
};

// =================== the frame ===================
export const frameState = (f) => {
  for (const c of ALLCARDS()) { c.visible = false; if (c.userData.blob) c.userData.blob.visible = false; }
  H.water.visible = false; H.sun.visible = false; H.drops.forEach((d) => (d.visible = false)); H.flakes.forEach((d) => (d.visible = false));
  const s = SHOTS.find((x) => f >= x.a && f < x.b) ?? SHOTS[SHOTS.length - 1];
  const lf = f - s.a, len = s.b - s.a, sf = s.a, side = s.i % 2 ? -1 : 1;
  const prevS = SHOTS[s.i - 1], cont = prevS && prevS.scene === s.scene; // same set -> continuous camera
  let cam, light = "studio", centre = [0, 0, 0], fog = [40, 200], sr = 10, dof = { focus: 3, cInf: 0 };
  post.flash = 0; post.vign = 0.24;
  const o = SET[s.scene === "number" ? "studio" : s.scene] ?? [0, 0, 0];
  const tShot = seg(f, s.a, s.b);
  switch (s.scene) {
    case "studio": case "number": {
      H.screen.draw(JSON.stringify([s.headline, s.banner, s.value, s.emotion, s.scene === "number" ? q(eOut(seg(f, sf, sf + 22)), 0.02) : 0, f % 60]), (g, w, h) => SCREEN(g, w, h, s.scene === "number" ? s : s, f, sf));
      H.side.draw("side" + (f % 30 < 15) + (s.emotion === "breaking"), (g, w, h) => { g.fillStyle = s.emotion === "breaking" ? "#7a1418" : "#14306e"; g.fillRect(0, 0, w, h); g.fillStyle = "#ffffff"; g.font = font(110); g.textAlign = "center"; g.fillText("30", w / 2, h * 0.45); g.font = font(56); g.fillText("SEK", w / 2, h * 0.56); g.fillStyle = f % 30 < 15 ? "#ff4a4a" : "#ffffff"; g.beginPath(); g.arc(w / 2, h * 0.75, 30, 0, 7); g.fill(); });
      // reporter: emotion card with a pop on change, talk bob from the voice envelope
      const emo = s.emotion ?? "standard", pe = prevS && (prevS.scene === "studio" || prevS.scene === "number") ? prevS.emotion ?? "standard" : null;
      const pop = pe && pe !== emo ? back(seg(lf, 0, 6), 2.2) : 1, e = envAt(f);
      H.rep.visible = s.scene === "studio" || lf < 0;
      if (s.scene === "studio") {
        drawCard(H.rep, "rep" + emo, (g) => g.drawImage(IMG[emo] ?? IMG.standard, 0, 0, 1000, 1000));
        H.rep.scale.set(0.96 + 0.04 * pop, (0.94 + 0.06 * pop) * (1 + 0.012 * e), 1);
        H.rep.rotation.z = (1.2 * Math.sin(f * 0.13) + 0.8 * (e - 0.5)) * Math.PI / 180;
        H.rep.position.set(0, 0.78 + 0.01 * e, -0.25);
      }
      if (s.scene === "number") {
        const st = cont ? null : 1;
        cam = keys([{ f: sf, pos: [0.15 * side, 2.95, 4.0], look: [0, 3.05, -1.12], fov: 40 }, { f: s.b, pos: [0.05 * side, 3.0, 3.55], look: [0, 3.05, -1.12], fov: 40 }], f);
      } else {
        const first = s.i === 0;
        cam = keys([
          { f: sf, pos: first ? [0, 2.0, 5.3] : [0.42 * side, 1.95, 4.6], look: [0, 2.05, -0.5], fov: 40 },
          { f: Math.min(s.b, sf + 30), pos: [0.24 * side, 1.95, 4.25], look: [0, 2.05, -0.5], fov: 40 },
          { f: s.b, pos: [0.12 * side, 1.93, 3.95], look: [0, 2.02, -0.5], fov: 40 },
        ], f);
        dof = { focus: Math.hypot(cam.pos[2] + 0.25, cam.pos[0]), cInf: 4 };
      }
      if (s.i === 0) post.flash = 1 - seg(f, 0, 6);
      light = "studio"; centre = [0, 0, -0.5]; sr = 6; fog = [30, 120];
      break;
    }
    case "globe": {
      light = "space"; centre = [o[0], 3, 0]; sr = 6; fog = [80, 300];
      const lat = s.lat ?? 50, lon = s.lon ?? 10, p = pinLocal(lat, lon, 3.0);
      const k = smr(seg(f, sf, sf + Math.min(40, len * 0.6)));
      const a = Math.atan2(-p.x, p.z);
      H.gSpin.rotation.y = a - (1 - k) * 1.6 - 0.08 * (1 - tShot);
      H.gTilt.rotation.x = (lat * Math.PI / 180) * k * 0.85;
      H.pin.position.copy(p); H.pin.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().normalize());
      const drop = back(seg(f, sf + 20, sf + 30), 2.0); H.pin.scale.setScalar(Math.max(0.001, drop));
      // place sign card above the pin (world)
      if (f >= sf + 26 && s.place) {
        const wp = H.pin.getWorldPosition(new THREE.Vector3());
        H.pinCard.visible = true; H.pinCard.position.set(wp.x, wp.y + 0.75, wp.z + 0.2);
        const kk = back(seg(f, sf + 26, sf + 34), 2); H.pinCard.scale.setScalar(Math.max(0.001, kk));
        drawCard(H.pinCard, "pin" + s.place, (g, w, h) => { g.fillStyle = "#ffffff"; g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, 40); g.fill(); g.lineWidth = 14; g.strokeStyle = INK; g.stroke(); g.fillStyle = INK; fitText(g, s.place.toUpperCase(), w - 80, 130); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(s.place.toUpperCase(), w / 2, h / 2 + 6); });
      }
      const z = L(16, 10.5, eOut(seg(f, sf, s.b)));
      cam = { pos: [o[0] + 0.6 * side, 3.6 + 0.4 * (1 - tShot), z], look: [o[0], 3.2, 0], fov: 40, roll: 2 * side * (1 - tShot) };
      break;
    }
    case "city": {
      light = "day"; centre = [o[0], 0, -1]; sr = 12; fog = [60, 300];
      const mood = s.mood ?? "neutral", expr = mood === "protest" ? "stern" : mood === "cheer" ? "laugh" : mood === "worried" ? "nervous" : "neutral";
      H.cityCrowd.forEach((c, i) => person(c, f, o, i % 3 === 0 && mood === "protest" ? "shock" : expr, { wave: mood === "cheer" || (mood === "protest" && i % 2) ? 0.5 + 0.5 * Math.sin(f * 0.4 + i) : undefined, hop: mood === "cheer" ? Math.max(0, Math.sin(f * 0.35 + i * 1.3)) * 0.12 : 0 }));
      H.citySignG.visible = !!s.sign;
      if (s.sign) { H.city.children; H.citySign.draw("cs" + s.sign, (g, w, h) => { g.fillStyle = "#fbf8ef"; g.fillRect(0, 0, w, h); g.fillStyle = mood === "protest" ? "#c8282a" : "#1c2c60"; fitText(g, s.sign.toUpperCase(), w - 80, 200); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(s.sign.toUpperCase(), w / 2, h / 2 + 8); });
        H.citySignG.position.y = 2.9 + 0.08 * Math.sin(f * 0.25); H.citySignG.rotation.z = 0.04 * Math.sin(f * 0.18); }
      const x0 = -3.5 * side, x1 = 2.5 * side;
      cam = keys([{ f: sf, pos: [o[0] + x0, 2.3, 9.5], look: [o[0] + x0 * 0.4, 1.9, -2], fov: 40 }, { f: s.b, pos: [o[0] + x1, 2.0, 7.6], look: [o[0] + x1 * 0.4, 2.0, -2], fov: 38 }], f);
      dof = { focus: 8.5, cInf: 3 };
      break;
    }
    case "market": {
      light = "studio"; centre = [o[0], 0, -2]; sr = 9; fog = [40, 200];
      const up = (s.dir ?? "up") !== "down", col = up ? "#2ec84a" : "#e0323a";
      H.board.draw(JSON.stringify([s.value, s.label, up, q(eOut(seg(f, sf, sf + 24)), 0.02)]), (g, w, h) => {
        g.fillStyle = "#0c1424"; g.fillRect(0, 0, w, h);
        g.strokeStyle = "rgba(255,255,255,.08)"; g.lineWidth = 2; for (let x = 0; x < w; x += 80) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 80) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
        const k = eOut(seg(f, sf, sf + 24)); g.strokeStyle = col; g.lineWidth = 14; g.lineJoin = "round"; g.beginPath();
        for (let i = 0; i <= 40 * k; i++) { const x = 80 + i * 36, base = up ? 700 - i * 11 : 300 + i * 11, y = base + 40 * Math.sin(i * 1.7) + 25 * Math.sin(i * 0.6); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
        g.textAlign = "left"; g.textBaseline = "top"; g.fillStyle = "#ffffff"; fitText(g, (s.label ?? "INDEX").toUpperCase(), 700, 110); g.fillText((s.label ?? "INDEX").toUpperCase(), 70, 50);
        g.textAlign = "right"; g.fillStyle = col; fitText(g, (up ? "▲ " : "▼ ") + (s.value ?? ""), 800, 150); g.fillText((up ? "▲ " : "▼ ") + countUp(s.value ?? "", k), w - 70, 40);
      });
      H.ticker.draw("tk" + (f % 120), (g, w, h) => { g.fillStyle = "#0a0a12"; g.fillRect(0, 0, w, h); g.font = font(70); g.textBaseline = "middle"; const items = ["▲ 1,2", "▼ 0,8", "▲ 3,4", "▼ 2,1", "▲ 0,5", "▲ 1,9"]; let x = -(f * 6) % 340; for (let i = 0; i < 9; i++) { const it = items[i % 6]; g.fillStyle = it[0] === "▲" ? "#2ec84a" : "#e0323a"; g.fillText(it + " %", x + i * 340, h / 2); } });
      H.bars.forEach((b, i) => { const hgt = up ? 0.6 + i * 0.45 : 3.0 - i * 0.45, k = back(seg(f, sf + i * 3, sf + i * 3 + 14), 1.6); b.scale.y = Math.max(0.01, hgt * k); b.position.y = (hgt * k) / 2; b.material = up ? H.barUp : H.barDn; });
      H.traders.forEach((c, i) => person(c, f, o, up ? (i % 2 ? "laugh" : "grin") : (i % 2 ? "shock" : "pained"), { wave: up && i % 3 === 0 ? 0.5 + 0.5 * Math.sin(f * 0.5 + i) : undefined }));
      cam = keys([{ f: sf, pos: [o[0] + 1.2 * side, 2.6, 8.5], look: [o[0], 3.0, -4], fov: 42 }, { f: s.b, pos: [o[0] + 0.3 * side, 3.4, 5.6], look: [o[0], 3.8, -5], fov: 40 }], f);
      break;
    }
    case "government": {
      light = "day"; centre = [o[0], 0, -2]; sr = 14; fog = [60, 300];
      H.podSign.draw("pd" + (s.sign ?? ""), (g, w, h) => { g.fillStyle = "#fbf8ef"; g.fillRect(0, 0, w, h); g.strokeStyle = "#1c2c60"; g.lineWidth = 16; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = "#1c2c60"; fitText(g, (s.sign ?? "PRESSE").toUpperCase(), w - 80, 160); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText((s.sign ?? "PRESSE").toUpperCase(), w / 2, h / 2 + 6); });
      H.press.forEach((c, i) => person(c, f, o, i % 3 === 1 ? "gasp" : "neutral", { facing: c.userData.pos[0] > 0 ? -1 : 1 }));
      cam = keys([{ f: sf, pos: [o[0] - 2 * side, 3.4, 14], look: [o[0], 4, -8], fov: 44 }, { f: s.b, pos: [o[0] - 0.6 * side, 2.6, 10.5], look: [o[0], 2.2, -3], fov: 40 }], f);
      dof = { focus: 9, cInf: 3 };
      break;
    }
    case "weather": {
      const kind = s.kind ?? "storm";
      light = kind === "snow" ? "snow" : kind === "heat" ? "heat" : kind === "storm" || kind === "flood" ? "storm" : "day";
      centre = [o[0], 0, -4]; sr = 18; fog = kind === "storm" || kind === "flood" ? [20, 140] : [60, 300];
      H.wGround.material.color.set(kind === "snow" ? "#f4f8ff" : kind === "heat" ? "#d8c070" : "#9ed06a");
      H.trees.forEach((t, i) => { t.rotation.z = kind === "storm" ? 0.12 + 0.08 * Math.sin(f * 0.4 + i) : 0.02 * Math.sin(f * 0.1 + i); });
      if (kind === "flood") { H.water.visible = true; H.water.position.y = L(0.05, 1.1, smr(seg(f, sf, s.b))); }
      if (kind === "heat") { H.sun.visible = true; H.sun.scale.setScalar(1 + 0.03 * Math.sin(f * 0.2)); }
      const rain = kind === "storm" || kind === "flood";
      H.drops.forEach((d, i) => { if (!rain) return; d.visible = true; const ph = ((f * 0.9 + hash(i) * 40) % 40) / 40; d.position.set(-12 + hash(i + 1) * 24, 14 - ph * 14, -8 + hash(i + 2) * 14); d.rotation.z = 0.25; });
      H.flakes.forEach((d, i) => { if (kind !== "snow") return; d.visible = true; const ph = ((f * 0.25 + hash(i) * 40) % 40) / 40; d.position.set(-12 + hash(i + 1) * 24 + Math.sin(f * 0.05 + i) * 0.6, 12 - ph * 12, -8 + hash(i + 2) * 14); });
      H.clouds.forEach((c, i) => { if (kind === "heat") return; c.visible = true; c.position.set(-40 + i * 16 + ((f * 0.05) % 16), 18 + (i % 2) * 3, -40 - (i % 3) * 8); drawCard(c, "wc" + i + kind, (g) => { fxCloud(new Pen(g), i); if (rain) { g.globalCompositeOperation = "source-atop"; g.fillStyle = "rgba(70,78,96,.75)"; g.fillRect(0, 0, 600, 300); } }); });
      if (kind === "storm" && Math.floor(f / 7) % 23 === 5) post.flash = 0.35;
      cam = keys([{ f: sf, pos: [o[0] - 4 * side, 3.6, 12], look: [o[0], 2, -5], fov: 42 }, { f: s.b, pos: [o[0] + 1.5 * side, 2.6, 8.5], look: [o[0], 1.8, -5], fov: 40 }], f);
      break;
    }
    case "photo": {
      light = "studio"; centre = [o[0], 2, PH_Z]; sr = 8; fog = [40, 200];
      H.photo.draw(JSON.stringify([s.src, s.credit, s.fx, s.fy]), (g, w, h) => drawPhoto(g, w, h, s));
      H.photoTagG.visible = !!s.place;
      if (s.place) {
        H.photoTag.draw("pt" + s.place, (g, w, h) => { g.fillStyle = "#d8262c"; g.fillRect(0, 0, w, h); g.fillStyle = "#ffffff"; fitText(g, s.place.toUpperCase(), w - 80, 150); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(s.place.toUpperCase(), w / 2, h / 2 + 6); });
        H.photoTagG.scale.setScalar(Math.max(0.001, back(seg(f, sf + 8, sf + 18), 2)));
      }
      // Ken Burns: "in" (default) pushes towards the focus point, "out" pulls back, "pan" glides across
      const mv = s.move ?? "in", fx = ((s.fx ?? 0.5) - 0.5) * PH_W, fy = (0.5 - (s.fy ?? 0.5)) * PH_H, k = smr(tShot);
      // the whole photo width (and its credit line) stays in view; photo sits in the upper part, clear of the burned-in captions
      const near = [o[0] + fx * 0.12, PH_Y + fy * 0.3, PH_Z + 7.4], far = [o[0] + 0.18 * side, PH_Y + 0.05, PH_Z + 9.4];
      let a = far, bb = near;
      if (mv === "out") { a = near; bb = far; }
      if (mv === "pan") { a = [o[0] - 0.14 * side, PH_Y + 0.08, PH_Z + 8.0]; bb = [o[0] + 0.14 * side, PH_Y - 0.08, PH_Z + 7.7]; }
      const p = LV(a, bb, k);
      cam = { pos: p, look: [p[0], p[1] - 0.7, PH_Z], fov: 40, roll: 0.8 * side * (1 - k) };
      H.photoFrame.rotation.y = 0.04 * side * (1 - k);
      dof = { focus: p[2] - PH_Z, cInf: 2 };
      break;
    }
  }
  if (!cam) cam = { pos: [0, 1.6, 4], look: [0, 1.5, 0], fov: 36 };
  // shot-entry whip: first 5 frames of a new set slide in
  if (s.i > 0 && !cont) { const w = 1 - eOut(seg(lf, 0, 6)); cam = { ...cam, pos: [cam.pos[0] + 0.8 * w * side, cam.pos[1], cam.pos[2]], roll: (cam.roll ?? 0) + 4 * w * side }; }
  // final shot: gentle push + roll on the last line
  if (s.i === SHOTS.length - 1) cam = { ...cam, roll: (cam.roll ?? 0) + 2 * smr(tShot) * side };
  const cr = 0.01 * Math.sin(f * 0.07);
  camera.position.set(cam.pos[0] + cr, cam.pos[1] + cr * 0.5, cam.pos[2]);
  camera.fov = cam.fov; camera.updateProjectionMatrix(); camera.up.set(0, 1, 0);
  camera.lookAt(...cam.look); camera.rotateZ(((cam.roll ?? 0) * Math.PI) / 180);
  applyLight(light, centre, fog[0], fog[1], sr);
  post.focus = dof.focus; post.cInf = dof.cInf;
};
export const SHOTLIST = () => SHOTS;
