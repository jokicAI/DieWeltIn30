// Render engine: toon materials, ink contract, cards, passes (colour -> normal/depth -> ink+grade -> DOF).
import * as THREE from "three";

export const W = 1080, H = 1920;
export const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, alpha: false });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.appendChild(renderer.domElement);

export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(40, W / H, 0.05, 4000);

// ---------- toon materials ----------
const grad = new THREE.DataTexture(new Uint8Array([120, 120, 120, 255, 255, 255, 255, 255]), 2, 1, THREE.RGBAFormat);
grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
export const toon = (color, map = null, extra = {}) => {
  const m = new THREE.MeshToonMaterial({ color, map, gradientMap: grad, ...extra });
  if (map) map.colorSpace = THREE.SRGBColorSpace;
  return m;
};
export const WORLD = []; // meshes that take part in the ink pass as geometry
export const add = (geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], parent = scene, opts = {}) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos); m.rotation.set(...rot);
  m.castShadow = opts.cast ?? true; m.receiveShadow = opts.recv ?? true;
  m.userData.kind = opts.kind ?? "world";
  parent.add(m);
  if (m.userData.kind === "world") WORLD.push(m);
  return m;
};
/** box with UVs scaled to keep constant texel density (tex repeats every `tm` metres) */
export const tbox = (w, h, d, tm = 2) => {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, n = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    const su = ax > 0.5 ? d : w, sv = ay > 0.5 ? d : h;
    uv.setXY(i, (uv.getX(i) * su) / tm, (uv.getY(i) * sv) / tm);
  }
  return g;
};

// ---------- sky ----------
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color("#3f86e0") }, mid: { value: new THREE.Color("#8cc6f2") }, hor: { value: new THREE.Color("#dff1fb") } },
  vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform vec3 top, mid, hor; varying vec3 vP;
    void main(){ float y = clamp(vP.y,0.,1.); vec3 c = mix(hor, mid, smoothstep(0.,0.18,y)); c = mix(c, top, smoothstep(0.15,0.7,y));
    gl_FragColor = vec4(c,1.);
    #include <colorspace_fragment>
    }`,
});
export const sky = new THREE.Mesh(new THREE.SphereGeometry(2500, 32, 16), skyMat);
sky.userData.kind = "sky"; scene.add(sky);

// ---------- lights ----------
export const hemi = new THREE.HemisphereLight("#ffffff", "#6a6050", 0.9);
export const sun = new THREE.DirectionalLight("#ffffff", 2.2);
export const amb = new THREE.AmbientLight("#ffffff", 0.35);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
scene.add(hemi, sun, sun.target, amb);
scene.fog = new THREE.Fog("#dff1fb", 60, 900);

export const LIGHTS = {
  day: { sun: "#fff4e0", si: 2.3, az: -35, el: 48, hemi: ["#d8ecff", "#7a6a50"], hi: 1.0, amb: 0.35, sky: ["#2f78d8", "#86c2f2", "#e4f3fb"], fog: "#e4f3fb", card: [1.0, 0.99, 0.96], sat: 1.12 },
  golden: { sun: "#ffb46a", si: 2.4, az: -70, el: 14, hemi: ["#ffd2a8", "#5a4060"], hi: 0.8, amb: 0.3, sky: ["#4a5fb0", "#e89a7a", "#ffd39a"], fog: "#f2c08e", card: [1.0, 0.9, 0.78], sat: 1.15 },
  interior: { sun: "#fff0d8", si: 1.7, az: -40, el: 35, hemi: ["#fff1dc", "#6a5040"], hi: 1.15, amb: 0.45, sky: ["#2f78d8", "#86c2f2", "#e4f3fb"], fog: "#e9d9c2", card: [1.0, 0.96, 0.9], sat: 1.1 },
  car: { sun: "#ffe2b0", si: 1.4, az: 60, el: 25, hemi: ["#ffe6c0", "#5a3a30"], hi: 1.2, amb: 0.5, sky: ["#2f78d8", "#86c2f2", "#e4f3fb"], fog: "#e0c8a0", card: [1.0, 0.95, 0.86], sat: 1.12 },
};
export const cardTint = new THREE.Vector3(1, 1, 1);
let curSat = 1.12;
export const applyLight = (k, centre, fogNear = 60, fogFar = 900, shadowR = 14) => {
  const L = LIGHTS[k];
  sun.color.set(L.sun); sun.intensity = L.si;
  const az = (L.az * Math.PI) / 180, el = (L.el * Math.PI) / 180;
  const c = new THREE.Vector3(...centre);
  sun.position.set(c.x + 60 * Math.cos(el) * Math.sin(az), c.y + 60 * Math.sin(el), c.z + 60 * Math.cos(el) * Math.cos(az));
  sun.target.position.copy(c); sun.target.updateMatrixWorld();
  const sc = sun.shadow.camera; sc.left = sc.bottom = -shadowR; sc.right = sc.top = shadowR; sc.near = 1; sc.far = 140; sc.updateProjectionMatrix();
  hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = L.hi; amb.intensity = L.amb;
  skyMat.uniforms.top.value.set(L.sky[0]); skyMat.uniforms.mid.value.set(L.sky[1]); skyMat.uniforms.hor.value.set(L.sky[2]);
  scene.fog.color.set(L.fog); scene.fog.near = fogNear; scene.fog.far = fogFar;
  cardTint.set(...L.card); curSat = L.sat;
};

// ---------- cards ----------
export const CARDS = [];
const cardVS = `varying vec2 vUv; varying float vD;
  #include <common>
  #include <fog_pars_vertex>
  void main(){ vUv = uv; vec4 mvPosition = modelViewMatrix*vec4(position,1.); vD = -mvPosition.z; gl_Position = projectionMatrix*mvPosition;
  #include <fog_vertex>
  }`;
const cardFS = `uniform sampler2D map; uniform vec3 tint; uniform float opacity; varying vec2 vUv;
  #include <common>
  #include <fog_pars_fragment>
  void main(){ vec4 c = texture2D(map, vUv); if (c.a < 0.02) discard; gl_FragColor = vec4(c.rgb*tint, c.a*opacity);
  #include <colorspace_fragment>
  #include <fog_fragment>
  }`;
const ndCardFS = `uniform sampler2D map; varying vec2 vUv; varying float vD; void main(){ vec4 c = texture2D(map, vUv); if (c.a < 0.5) discard; gl_FragColor = vec4(0.,0.,0., vD); }`;
/** a billboard (or fixed) card: canvas cw x ch px drawn by draw(g, state); plane w x h metres, origin at bottom centre (+ oy) */
export const makeCard = (cw, ch, w, h, opts = {}) => {
  const cv = document.createElement("canvas"); cv.width = cw; cv.height = ch;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true;
  const geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h / 2 - (opts.oy ?? 0), 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: tex }, tint: { value: cardTint }, opacity: { value: 1 } }]),
    vertexShader: cardVS, fragmentShader: cardFS, transparent: true, fog: true, side: THREE.DoubleSide, depthWrite: true,
  });
  mat.uniforms.tint.value = opts.lit === false ? new THREE.Vector3(1, 1, 1) : cardTint;
  mat.uniforms.map.value = tex;
  const m = new THREE.Mesh(geo, mat);
  m.userData = { kind: "card", cv, g: cv.getContext("2d"), tex, key: null, billboard: opts.billboard ?? true, noink: true };
  m.userData.ndMat = new THREE.ShaderMaterial({ uniforms: { map: { value: tex } }, vertexShader: cardVS.replace(/#include <fog_\w+>/g, ""), fragmentShader: ndCardFS, side: THREE.DoubleSide });
  m.castShadow = opts.shadow ?? true; m.receiveShadow = false;
  if (m.castShadow) m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5 });
  m.renderOrder = opts.order ?? 1;
  (opts.parent ?? scene).add(m);
  CARDS.push(m);
  return m;
};
/** redraw a card only when its key changes */
export const drawCard = (m, key, fn) => {
  const u = m.userData;
  if (u.key === key) return;
  u.key = key; u.g.setTransform(1, 0, 0, 1, 0, 0); u.g.clearRect(0, 0, u.cv.width, u.cv.height);
  fn(u.g, u.cv.width, u.cv.height); u.tex.needsUpdate = true;
};

// contact blob (multiply)
const blobTex = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(40,25,40,0.55)"); gr.addColorStop(0.5, "rgba(40,25,40,0.4)"); gr.addColorStop(1, "rgba(40,25,40,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); return t;
})();
export const makeBlob = (r = 0.45, parent = scene) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * r, 2 * r * 0.6), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, fog: false }));
  m.rotation.x = -Math.PI / 2; m.userData.kind = "blob"; m.renderOrder = 0; parent.add(m); return m;
};

// ---------- passes ----------
const mkRT = (type, samples = 0) => new THREE.WebGLRenderTarget(W, H, { type, samples, depthBuffer: true, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
const rtCol = mkRT(THREE.HalfFloatType, 4);
const rtND = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
const rtInk = mkRT(THREE.HalfFloatType);
rtCol.texture.colorSpace = THREE.LinearSRGBColorSpace;

const ndWorld = new THREE.ShaderMaterial({
  vertexShader: `varying vec3 vN; varying float vD; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.); vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `varying vec3 vN; varying float vD; void main(){ vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n; gl_FragColor = vec4(n*0.5+0.5, vD); }`,
  side: THREE.DoubleSide,
});
const ndFlat = new THREE.ShaderMaterial({
  vertexShader: `varying float vD; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `varying float vD; void main(){ gl_FragColor = vec4(0.5,1.,0.5, vD); }`,
});

const fsq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
const fsScene = new THREE.Scene(); fsScene.add(fsq);
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }`;

const inkMat = new THREE.ShaderMaterial({
  uniforms: { tCol: { value: rtCol.texture }, tND: { value: rtND.texture }, px: { value: new THREE.Vector2(1 / W, 1 / H) }, inkR: { value: 2.5 },
    sat: { value: 1.12 }, flash: { value: 0 }, vign: { value: 0.22 }, inkCol: { value: new THREE.Color("#241726") }, fade: { value: new THREE.Vector2(140, 520) } },
  vertexShader: VS,
  fragmentShader: `uniform sampler2D tCol, tND; uniform vec2 px, fade; uniform float inkR, sat, flash, vign; uniform vec3 inkCol; varying vec2 vUv;
  void main(){
    vec4 C = texture2D(tCol, vUv); vec4 N0 = texture2D(tND, vUv); float d0 = N0.a < 0.001 ? 1e4 : N0.a; bool card0 = dot(N0.rgb,N0.rgb) < 0.01;
    float e = 0.;
    if (!card0) {
      vec3 n0 = N0.rgb*2.-1.;
      for (int i=0;i<8;i++){
        float a = float(i)*0.7853982; vec2 o = vec2(cos(a), sin(a))*inkR*px;
        vec4 N1 = texture2D(tND, vUv+o);
        if (dot(N1.rgb,N1.rgb) < 0.01) continue;
        float d1 = N1.a < 0.001 ? 1e4 : N1.a; float rel = (d1-d0)/max(d0,0.05);
        e = max(e, smoothstep(0.025, 0.07, rel));
        vec3 n1 = N1.rgb*2.-1.;
        if (abs(rel) < 0.04) e = max(e, 0.85*smoothstep(0.72, 0.42, dot(n0,n1)));
      }
      e *= 1. - smoothstep(fade.x, fade.y, d0);
    }
    vec3 c = C.rgb;
    float l = dot(c, vec3(0.2126,0.7152,0.0722)); c = mix(vec3(l), c, sat);
    c = mix(c, inkCol*0.35, e);
    vec2 q = vUv-0.5; c *= 1. - vign*smoothstep(0.25, 0.85, length(q*vec2(1.,0.75))*1.4);
    c = mix(c, vec3(1.), flash);
    gl_FragColor = vec4(c, d0);
  }`,
});
const dofMat = new THREE.ShaderMaterial({
  uniforms: { tIn: { value: rtInk.texture }, px: { value: new THREE.Vector2(1 / W, 1 / H) }, focus: { value: 4 }, cInf: { value: 0 }, cMax: { value: 16 } },
  vertexShader: VS,
  fragmentShader: `uniform sampler2D tIn; uniform vec2 px; uniform float focus, cInf, cMax; varying vec2 vUv;
  float coc(float d){ return clamp(cInf*abs(1.-focus/max(d,0.01)), 0., cMax); }
  void main(){
    vec4 c0 = texture2D(tIn, vUv); float r0 = coc(c0.a);
    if (r0 < 0.6) { gl_FragColor = vec4(c0.rgb,1.);
      #include <colorspace_fragment>
      return; }
    vec3 acc = c0.rgb; float wsum = 1.;
    for (int i=1;i<32;i++){
      float t = float(i)/32.; float r = sqrt(t)*r0; float a = float(i)*2.39996;
      vec2 o = vec2(cos(a),sin(a))*r*px; vec4 s = texture2D(tIn, vUv+o);
      float rs = coc(s.a); float w = s.a < c0.a ? smoothstep(r-1.5, r+0.5, rs) : 1.;
      acc += s.rgb*w; wsum += w;
    }
    gl_FragColor = vec4(acc/wsum, 1.);
    #include <colorspace_fragment>
  }`,
});

/** post state per frame */
export const post = { flash: 0, focus: 4, cInf: 0, vign: 0.22 };

export const render = () => {
  // billboards face the camera (yaw only)
  for (const m of CARDS) if (m.userData.billboard && m.visible) {
    const wp = m.getWorldPosition(new THREE.Vector3());
    m.rotation.y = Math.atan2(camera.position.x - wp.x, camera.position.z - wp.z) - (m.parent?.rotation?.y ?? 0);
  }
  camera.updateMatrixWorld();
  sky.position.copy(camera.position);
  // colour
  renderer.setRenderTarget(rtCol); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera);
  // normal + depth
  const saved = [], hidden = [];
  const fogSave = scene.fog; scene.fog = null;
  scene.traverseVisible((o) => {
    if (!o.isMesh) return;
    const k = o.userData.kind;
    if (k === "sky" || k === "blob" || k === "fx") { hidden.push(o); return; }
    saved.push([o, o.material]);
    o.material = k === "card" ? o.userData.ndMat : k === "flat" ? ndFlat : ndWorld;
  });
  for (const o of hidden) o.visible = false;
  const sm = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false;
  renderer.setRenderTarget(rtND); renderer.setClearColor(new THREE.Color(0.5, 0.5, 1.0), 0); renderer.clear(); renderer.render(scene, camera);
  renderer.shadowMap.enabled = sm;
  for (const [o, m] of saved) o.material = m;
  for (const o of hidden) o.visible = true;
  scene.fog = fogSave;
  renderer.setClearColor(0x000000, 1);
  // ink + grade
  inkMat.uniforms.flash.value = post.flash; inkMat.uniforms.sat.value = curSat; inkMat.uniforms.vign.value = post.vign;
  fsq.material = inkMat; renderer.setRenderTarget(rtInk); renderer.render(fsScene, fsCam);
  // DOF to screen
  dofMat.uniforms.focus.value = post.focus; dofMat.uniforms.cInf.value = post.cInf;
  fsq.material = dofMat; renderer.setRenderTarget(null); renderer.render(fsScene, fsCam);
};
