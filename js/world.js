/* KALITY — the 3D boutique.
   A night-time street entrance that opens onto a lit shelf wall of KALITY's real catalogue.
   Talks to the UI (store.js) through window events:
     in : aihaa:enter, aihaa:exit, aihaa:select {index}, aihaa:overview {on}, aihaa:dock {px},
         aihaa:panto {index}, aihaa:nudge {dir}
     out: aihaa:progress {p}, aihaa:ready, aihaa:inside, aihaa:outside, aihaa:pick {index}, aihaa:nowebgl,
         aihaa:hover {index, x, y}, aihaa:shelfat {section}, aihaa:panned */
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { BokehPass } from "three/addons/postprocessing/BokehPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const emit = (name, detail) => window.dispatchEvent(new CustomEvent(name, { detail }));
const progress = (p) => emit("aihaa:progress", { p });
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
// Signage and labels are drawn to canvases, so the brand fonts must be ready first.
// They load while stock.js asks the store what's in stock (window.KALITY_SHOP).
const shopReady = window.KALITY_SHOP;
try {
  await Promise.race([
    Promise.all([
      document.fonts.load("600 100px Unbounded"),
      document.fonts.load("400 30px Unbounded"),
      document.fonts.load("400 24px 'JetBrains Mono'"),
      document.fonts.load("600 40px Manrope"),
      document.fonts.load("500 40px 'JetBrains Mono'"),
    ]),
    new Promise((r) => setTimeout(r, 2500)),
  ]);
} catch { /* fall back to system fonts */ }
await shopReady;
const CATALOG = window.AIHAA_CATALOG ?? { sections: [], products: [] };
const PRODUCTS = CATALOG.products;

/* ======================================================================
   Renderer, camera, post-processing
   ====================================================================== */

const canvas = document.getElementById("world");
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  if (!renderer.getContext()) throw new Error("no context");
} catch (err) {
  emit("aihaa:nowebgl");
  throw err;
}
window.__aihaaWorld = true;
document.documentElement.classList.add("webgl-ok");

let pixelRatio = Math.min(devicePixelRatio, 2);
renderer.setPixelRatio(pixelRatio);
renderer.setSize(innerWidth, innerHeight, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// The shadow map is redrawn only when the key light or a bottle moves (see frame())
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color("#05070c");
scene.fog = new THREE.FogExp2("#070a11", 0.03);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;

const camera = new THREE.PerspectiveCamera(34, innerWidth / innerHeight, 0.05, 80);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bokeh = new BokehPass(scene, camera, { focus: 6, aperture: 0.002, maxblur: 0.011 });
// Depth of field draws the scene a second time each frame: phones and tablets go without it
const TOUCH = matchMedia("(hover: none) and (pointer: coarse)").matches;
if (TOUCH) bokeh.enabled = false;
composer.addPass(bokeh);
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.32, 0.55, 0.92);
composer.addPass(bloom);
composer.addPass(new OutputPass());

progress(0.15);

/* ======================================================================
   Procedural textures (no image assets needed)
   ====================================================================== */

function fractalNoise(size, { octaves = 6, stretchX = 1, stretchY = 1, seed = 1 } = {}) {
  let s = seed * 9301 + 49297;
  const rand = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, size, size);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  for (let o = 0; o < octaves; o++) {
    const cells = 4 * Math.pow(2, o);
    const t = document.createElement("canvas");
    t.width = Math.max(1, Math.round(cells / stretchX));
    t.height = Math.max(1, Math.round(cells / stretchY));
    const tctx = t.getContext("2d");
    const img = tctx.createImageData(t.width, t.height);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = rand() * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    tctx.putImageData(img, 0, 0);
    ctx.globalAlpha = 0.55 / (o * 0.6 + 1);
    ctx.drawImage(t, 0, 0, size, size);
  }
  ctx.globalAlpha = 1;
  return c;
}

// Map a grayscale canvas to a two-colour ramp, with contrast.
function tint(src, a, b, contrast = 1, extra) {
  const c = document.createElement("canvas");
  c.width = src.width; c.height = src.height;
  const ctx = c.getContext("2d");
  ctx.drawImage(src, 0, 0);
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const ca = new THREE.Color(a), cb = new THREE.Color(b);
  for (let i = 0; i < img.data.length; i += 4) {
    let t = img.data[i] / 255;
    t = Math.min(1, Math.max(0, (t - 0.5) * contrast + 0.5));
    img.data[i] = (ca.r + (cb.r - ca.r) * t) * 255;
    img.data[i + 1] = (ca.g + (cb.g - ca.g) * t) * 255;
    img.data[i + 2] = (ca.b + (cb.b - ca.b) * t) * 255;
  }
  ctx.putImageData(img, 0, 0);
  extra?.(ctx, c);
  return c;
}

function tex(canvasEl, repeat = 1, srgb = true) {
  const t = new THREE.CanvasTexture(canvasEl);
  t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const n1 = fractalNoise(512, { seed: 3 });
const n2 = fractalNoise(512, { seed: 7, stretchX: 6 });
const n3 = fractalNoise(512, { seed: 11, octaves: 7 });

const plasterMap = tex(tint(n1, "#cdbfac", "#e6dccd", 1.4), 2);
const plasterRough = tex(tint(n1, "#bbbbbb", "#ffffff", 1.2), 2, false);

const travertineCanvas = tint(n2, "#d3c8b8", "#eee8de", 1.5, (ctx, c) => {
  // fine veins and pores
  ctx.globalAlpha = 0.18;
  for (let i = 0; i < 70; i++) {
    const y = Math.random() * c.height;
    ctx.fillStyle = Math.random() > 0.5 ? "#b3a690" : "#f7f2ea";
    ctx.fillRect(0, y, c.width, Math.random() * 2 + 0.5);
  }
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = "#8e7c66";
  for (let i = 0; i < 260; i++) ctx.fillRect(Math.random() * c.width, Math.random() * c.height, Math.random() * 6 + 1, 1.2);
  ctx.globalAlpha = 1;
});
const travertineMap = tex(travertineCanvas, 1);

const concreteCanvas = tint(n3, "#57524c", "#8a847b", 1.6, (ctx, c) => {
  ctx.globalAlpha = 0.25;
  for (let i = 0; i < 4000; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? "#3b3732" : "#a39c92";
    ctx.fillRect(Math.random() * c.width, Math.random() * c.height, 1.4, 1.4);
  }
  ctx.globalAlpha = 1;
});
const floorMap = tex(concreteCanvas, 4);
const floorRough = tex(tint(n1, "#555555", "#9a9a9a", 1.6), 4, false);

const asphaltMap = tex(tint(n3, "#0b0c0f", "#24262b", 1.8, (ctx, c) => {
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? "#050506" : "#3a3c42";
    ctx.fillRect(Math.random() * c.width, Math.random() * c.height, 1.2, 1.2);
  }
  ctx.globalAlpha = 1;
}), 6);
// Puddles: low-roughness blobs, so the wet street reflects the shop light
const asphaltRough = tex(tint(fractalNoise(512, { seed: 21, octaves: 4 }), "#ffffff", "#000000", 4.5), 3, false);

progress(0.3);

/* ======================================================================
   Materials
   ====================================================================== */

const M = {
  plaster: new THREE.MeshStandardMaterial({ map: plasterMap, roughnessMap: plasterRough, roughness: 0.95, color: "#ffffff" }),
  travertine: new THREE.MeshStandardMaterial({ map: travertineMap, roughness: 0.55, color: "#ffffff" }),
  floor: new THREE.MeshStandardMaterial({ map: floorMap, roughnessMap: floorRough, roughness: 0.55, metalness: 0.0, color: "#c9c2b8" }),
  ceiling: new THREE.MeshStandardMaterial({ color: "#1c1916", roughness: 0.9 }),
  facade: new THREE.MeshStandardMaterial({ map: tex(tint(n3, "#111216", "#24262c", 1.4), 3), roughness: 0.85 }),
  asphalt: new THREE.MeshStandardMaterial({ map: asphaltMap, roughnessMap: asphaltRough, roughness: 1, metalness: 0.15 }),
  bronze: new THREE.MeshStandardMaterial({ color: "#8a6a4a", metalness: 1, roughness: 0.32 }),
  chrome: new THREE.MeshPhysicalMaterial({ color: "#e6e8ee", metalness: 1, roughness: 0.1, clearcoat: 1 }),
  lightWarm: new THREE.MeshBasicMaterial({ color: new THREE.Color(4.2, 3.5, 2.7) }),
  lightCool: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 3.0, 3.8) }),
};

/* ======================================================================
   Product photos (cut-outs on transparent backgrounds)
   ====================================================================== */

/* Only the photos seen from the street (poster, window, the island through the door) hold up the
   loader. The shelf's photos load once the street is on screen, or as soon as someone walks in.
   Every product gets its texture now, with a blank 1px image, so the shaders compiled at boot
   already have a map: when a photo arrives only its pixels are uploaded, nothing recompiles. */
const maxAniso = renderer.capabilities.getMaxAnisotropy();
// The shelf follows live stock (js/stock.js), so any of these may be missing: fill up with other bottles
const pick = (prefs, n) => {
  const out = [...new Set(prefs.map((f) => PRODUCTS.findIndex((p) => p.id.includes(f))).filter((i) => i >= 0))];
  for (let i = 0; out.length < n && i < PRODUCTS.length; i++) if (!out.includes(i)) out.push(i);
  return out.slice(0, n);
};
const POSTER_PICKS = pick(["qahir", "eros-flame", "mango-ice", "ekhtiari"], 3);
const WIN_PICK = pick(["diannah", "club-de-nuit", "colosseum"], 1)[0];
const FEATURED = pick(["club-de-nuit", "eros-flame", "ekhtiari", "sheikh"], 3);

function swatch(color = "transparent") {
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  const ctx = c.getContext("2d");
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1, 1);
  return c;
}
const PHOTOS = PRODUCTS.map(() => {
  const t = new THREE.Texture(swatch());
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  t.needsUpdate = true;
  return t;
});
const photoLoads = [];
function loadPhoto(i, priority = "low") {
  if (photoLoads[i]) return photoLoads[i];
  const img = new Image();
  img.crossOrigin = "anonymous"; // on kality.us the photos come from GitHub Pages; WebGL needs CORS for them
  img.decoding = "async";
  img.fetchPriority = priority;
  img.src = TOUCH ? PRODUCTS[i].image.replace("assets/products/", "assets/products/m/") : PRODUCTS[i].image;
  // decode() keeps the image decoding off the main thread; a missing photo becomes a card in the product's colour
  return (photoLoads[i] = img.decode().then(() => img, () => (img.naturalWidth ? img : swatch(PRODUCTS[i].color || "#d9cbb8"))).then((image) => {
    const t = PHOTOS[i];
    t.dispose(); // the GPU copy was sized for the placeholder
    t.image = image;
    t.needsUpdate = true;
    uploads.push(t);
  }));
}
// Photos go to the GPU one per frame as they arrive, not on the frame a bottle first comes into view
// (which made switching fragrances stutter on phones)
const uploads = [];
const isPhoto = (i) => PHOTOS[i]?.image instanceof HTMLImageElement;

const STREET_PHOTOS = [...new Set([...POSTER_PICKS, WIN_PICK, ...FEATURED])];
let photosDone = 0;
await Promise.all(STREET_PHOTOS.map((i) => loadPhoto(i, "high").then(() => {
  progress(0.3 + 0.3 * (++photosDone / STREET_PHOTOS.length));
})));
const loadShelfPhotos = () => PRODUCTS.forEach((_, i) => loadPhoto(i));
addEventListener("aihaa:enter", loadShelfPhotos);

/* ======================================================================
   Layout: one shelf wall, a bay per section, filled column by column
   ====================================================================== */

const ROOM = { xMin: -6.4, xMax: 6.4, zBack: -3.4, zFront: 6, h: 4.3 };
const FACADE_Z = ROOM.zFront;
const COL = 0.64;              // column spacing
const SEC_GAP = 0.62;          // gap between section bays
const ROWS = [2.05, 1.45, 0.85]; // shelf-top heights, top row first
const SHELF_D = 0.34;
const SHELF_T = 0.05;
const CAB_D = 0.42;            // base cabinet depth (the bottom row stands on it)
const PROD_Z = ROOM.zBack + 0.2;
const PULL = 0.04;             // how far the selected product slides out (it stays on the shelf, with room for its reflection)
// bottles fill most of their shelf (0.55 clear between shelves); the selected one grows a little
const MAX_W = 0.56, MAX_H = 0.46;
const LIFT_SCALE = 1.08;
const BAY_Y0 = 0.85, BAY_Y1 = 2.66;

const SECTIONS = (CATALOG.sections ?? []).map((s) => ({ ...s, items: [] }));
PRODUCTS.forEach((p, i) => {
  let sec = SECTIONS.find((s) => s.id === p.section);
  if (!sec) { sec = { id: p.section, title: p.section, items: [] }; SECTIONS.push(sec); }
  sec.items.push(i);
});
const used = SECTIONS.filter((s) => s.items.length);
used.forEach((s) => { s.cols = Math.ceil(s.items.length / ROWS.length); });
const wallW = used.reduce((w, s) => w + s.cols * COL, 0) + SEC_GAP * (used.length - 1);
let cursorX = -wallW / 2;
const SLOTS = [];
used.forEach((s) => {
  s.x0 = cursorX;
  s.x1 = cursorX + s.cols * COL;
  s.cx = (s.x0 + s.x1) / 2;
  s.items.forEach((idx, k) => {
    const col = Math.floor(k / ROWS.length), row = k % ROWS.length;
    SLOTS[idx] = { x: s.x0 + COL * (col + 0.5), y: ROWS[row], z: PROD_Z, row, section: s };
  });
  cursorX = s.x1 + SEC_GAP;
});

/* ======================================================================
   Interior
   ====================================================================== */

const interior = new THREE.Group();
scene.add(interior);

function plane(w, h, mat, pos, rot = [0, 0, 0]) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(...pos);
  m.rotation.set(...rot);
  m.receiveShadow = true;
  interior.add(m);
  return m;
}
const roomW = ROOM.xMax - ROOM.xMin;
const roomD = ROOM.zFront - ROOM.zBack;
plane(roomW, roomD, M.floor, [0, 0, (ROOM.zFront + ROOM.zBack) / 2], [-Math.PI / 2, 0, 0]);
plane(roomW, roomD, M.ceiling, [0, ROOM.h, (ROOM.zFront + ROOM.zBack) / 2], [Math.PI / 2, 0, 0]);
plane(roomW, ROOM.h, M.plaster, [0, ROOM.h / 2, ROOM.zBack]);
plane(roomD, ROOM.h, M.plaster, [ROOM.xMin, ROOM.h / 2, (ROOM.zFront + ROOM.zBack) / 2], [0, Math.PI / 2, 0]);
plane(roomD, ROOM.h, M.plaster, [ROOM.xMax, ROOM.h / 2, (ROOM.zFront + ROOM.zBack) / 2], [0, -Math.PI / 2, 0]);

// Ceiling light slots
[-2.6, 0, 2.6].forEach((x) => {
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, roomD - 1.6), M.lightWarm);
  slot.position.set(x, ROOM.h - 0.01, (ROOM.zFront + ROOM.zBack) / 2 + 0.4);
  interior.add(slot);
});

function textCanvas(lines, w = 1024, h = 256) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  ctx.textBaseline = "middle";
  lines.forEach(({ text, font, y, x, align = "center", color = "#fff", spacing = "0px", alpha = 1 }) => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.textAlign = align;
    if ("letterSpacing" in ctx) ctx.letterSpacing = spacing;
    const px = x ?? (align === "center" ? w / 2 + parseFloat(spacing) / 2 : 0);
    ctx.fillText(text, px, y);
  });
  return c;
}
const clampTex = (t) => { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; };

// Brand mark high on the back wall
const wallMarkTex = tex(textCanvas([{ text: "KALITY", font: "600 120px Unbounded, sans-serif", y: 128, color: "#5b4a3a", spacing: "48px" }]));
const wallMark = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshStandardMaterial({ map: wallMarkTex, transparent: true, roughness: 0.6, metalness: 0.4 }));
wallMark.position.set(0, 3.75, ROOM.zBack + 0.02);
interior.add(wallMark);

/* ---------------- Section bays ---------------- */

// Back panel of a bay: warm light washing down from under each shelf
function bayGlowTexture() {
  const W = 256, H = 1024;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#1d1610";
  ctx.fillRect(0, 0, W, H);
  const toY = (y) => ((BAY_Y1 - y) / (BAY_Y1 - BAY_Y0)) * H;
  const sources = [BAY_Y1, ...ROWS.slice(0, -1).map((y) => y - SHELF_T)];
  sources.forEach((y) => {
    const y0 = toY(y);
    const g = ctx.createLinearGradient(0, y0, 0, y0 + H * 0.3);
    g.addColorStop(0, "#fff1dc");
    g.addColorStop(0.18, "#b08a63");
    g.addColorStop(1, "rgba(29,22,16,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, y0, W, H * 0.3);
  });
  // soften the sides
  const side = ctx.createLinearGradient(0, 0, W, 0);
  side.addColorStop(0, "rgba(10,8,6,0.75)");
  side.addColorStop(0.12, "rgba(10,8,6,0)");
  side.addColorStop(0.88, "rgba(10,8,6,0)");
  side.addColorStop(1, "rgba(10,8,6,0.75)");
  ctx.fillStyle = side;
  ctx.fillRect(0, 0, W, H);
  return clampTex(tex(c, 1));
}
const bayGlow = bayGlowTexture();

const shelfMat = M.travertine;
const ledMat = M.lightWarm;
used.forEach((s) => {
  const w = s.x1 - s.x0 + 0.18;
  // recessed back panel
  const back = new THREE.Mesh(
    new THREE.PlaneGeometry(w, BAY_Y1 - BAY_Y0),
    new THREE.MeshStandardMaterial({ color: "#3b2f25", emissive: "#ffffff", emissiveMap: bayGlow, emissiveIntensity: 0.75, roughness: 0.85 })
  );
  back.position.set(s.cx, (BAY_Y0 + BAY_Y1) / 2, ROOM.zBack + 0.012);
  back.receiveShadow = true;
  interior.add(back);

  // bronze frame
  const fT = 0.035;
  [[s.cx, BAY_Y1 + fT / 2, w + fT * 2, fT], [s.x0 - 0.09 - fT / 2, (BAY_Y0 + BAY_Y1) / 2, fT, BAY_Y1 - BAY_Y0], [s.x1 + 0.09 + fT / 2, (BAY_Y0 + BAY_Y1) / 2, fT, BAY_Y1 - BAY_Y0]].forEach(([x, y, fw, fh]) => {
    const f = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, SHELF_D + 0.04), M.bronze);
    f.position.set(x, y, ROOM.zBack + (SHELF_D + 0.04) / 2);
    f.castShadow = f.receiveShadow = true;
    interior.add(f);
  });

  // upper shelves + LED strip under each (and one under the top of the bay)
  ROWS.slice(0, -1).forEach((y) => {
    const shelf = new THREE.Mesh(new RoundedBoxGeometry(w, SHELF_T, SHELF_D, 2, 0.008), shelfMat);
    shelf.position.set(s.cx, y - SHELF_T / 2, ROOM.zBack + SHELF_D / 2);
    shelf.castShadow = shelf.receiveShadow = true;
    interior.add(shelf);
  });
  [BAY_Y1 - 0.01, ...ROWS.slice(0, -1).map((y) => y - SHELF_T - 0.006)].forEach((y) => {
    const led = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, 0.008, 0.012), ledMat);
    led.position.set(s.cx, y, ROOM.zBack + SHELF_D - 0.05);
    interior.add(led);
  });

  // base cabinet: the bottom row stands on it
  const cabH = ROWS[ROWS.length - 1];
  const cab = new THREE.Mesh(new RoundedBoxGeometry(w + 0.07, cabH - 0.06, CAB_D, 3, 0.01), shelfMat);
  cab.position.set(s.cx, 0.06 + (cabH - 0.06) / 2, ROOM.zBack + CAB_D / 2);
  cab.castShadow = cab.receiveShadow = true;
  interior.add(cab);
  const kick = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, 0.01, 0.012), ledMat);
  kick.position.set(s.cx, 0.04, ROOM.zBack + CAB_D - 0.04);
  interior.add(kick);

  // header lightbox
  const brands = [...new Set(s.items.map((i) => PRODUCTS[i].brand))];
  const headTex = clampTex(tex(textCanvas([
    { text: s.title.toUpperCase(), font: "600 70px Unbounded, sans-serif", y: 92, spacing: "14px" },
    { text: `${String(s.items.length).padStart(2, "0")} FRAGRANCES — ${brands.slice(0, 4).join(" · ").toUpperCase()}${brands.length > 4 ? " …" : ""}`, font: "400 30px 'JetBrains Mono', monospace", y: 190, spacing: "6px", alpha: 0.6 },
  ], 2048, 256)));
  const headW = Math.min(w, 2.5);
  const head = new THREE.Mesh(new THREE.PlaneGeometry(headW, headW / 8), new THREE.MeshBasicMaterial({ map: headTex, transparent: true, color: new THREE.Color(0.95, 0.9, 0.84), depthWrite: false }));
  head.position.set(s.cx, BAY_Y1 + 0.5, ROOM.zBack + 0.03);
  interior.add(head);
});

/* ---------------- Products on the shelves ---------------- */

function blobTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(0,0,0,0.85)");
  g.addColorStop(0.55, "rgba(0,0,0,0.35)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
const blobTex = blobTexture();

function fitSize(p, maxW = MAX_W, maxH = MAX_H) {
  const a = p.aspect || 0.6;
  let h = maxH, w = h * a;
  if (w > maxW) { w = maxW; h = w / a; }
  return { w, h };
}

function priceText(p) {
  return `$${Number(p.price).toFixed(2).replace(/\.00$/, "")}`;
}

// Slim smoked-glass tag on the shelf edge, sized to its text
const TAG_H = 0.05;
function plaqueTexture(p) {
  const H = 88, PAD = 30, GAP = 18, MAX_W = Math.round((0.54 / TAG_H) * H);
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d");
  const brand = p.brand.toUpperCase(), price = priceText(p);
  let k = 1, wB, wN, wP;
  const fonts = () => ({
    b: `600 ${Math.round(29 * k)}px 'JetBrains Mono', monospace`,
    n: `600 ${Math.round(36 * k)}px Manrope, sans-serif`,
    p: `500 ${Math.round(28 * k)}px 'JetBrains Mono', monospace`,
  });
  const measure = () => {
    const f = fonts();
    ctx.font = f.b; wB = ctx.measureText(brand).width;
    ctx.font = f.n; wN = ctx.measureText(p.name).width;
    ctx.font = f.p; wP = ctx.measureText(price).width;
    return PAD * 2 + wB + wN + wP + GAP * 2;
  };
  while (measure() > MAX_W && k > 0.6) k -= 0.04;
  const W = Math.min(MAX_W, Math.ceil(measure()));
  c.width = W; c.height = H;
  ctx.fillStyle = "rgba(24, 18, 13, 0.62)";
  ctx.strokeStyle = "rgba(255, 236, 214, 0.22)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(2, 2, W - 4, H - 4, (H - 4) / 2);
  ctx.fill();
  ctx.stroke();
  const f = fonts(), y = H / 2 + 2;
  ctx.textBaseline = "middle";
  let x = PAD;
  ctx.font = f.b; ctx.fillStyle = "#e9d9c4"; ctx.fillText(brand, x, y); x += wB + GAP;
  ctx.font = f.n; ctx.fillStyle = "#fbf6ef"; ctx.fillText(p.name, x, y, W - x - wP - GAP - PAD); 
  ctx.font = f.p; ctx.fillStyle = "#f3cfa6"; ctx.textAlign = "right"; ctx.fillText(price, W - PAD, y);
  const t = clampTex(new THREE.CanvasTexture(c));
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  return { t, aspect: W / H };
}

// The shelves' LEDs are warm: photos take on their colour, lit from above and a touch darker at the base
const WARM = new THREE.Color(1.0, 0.93, 0.83);
function warmLight(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      "#include <map_fragment>",
      // a slightly finer mipmap keeps labels crisp when the bottles are small on the shelf
      THREE.ShaderChunk.map_fragment.replace("texture2D( map, vMapUv )", "texture2D( map, vMapUv, -0.6 )") +
        "\n  diffuseColor.rgb *= mix(0.8, 1.04, smoothstep(0.0, 0.55, vMapUv.y));"
    );
  };
  return mat;
}
const setGlow = (mat, g) => mat.color.copy(WARM).multiplyScalar(g);

// A cut-out stands on its base at the origin of its group
function makeCutout(i, maxW, maxH) {
  const p = PRODUCTS[i];
  const { w, h } = fitSize(p, maxW, maxH);
  const geo = new THREE.PlaneGeometry(w, h);
  geo.translate(0, h / 2, 0);
  const mat = warmLight(new THREE.MeshBasicMaterial({ map: PHOTOS[i], transparent: true, alphaTest: 0.04 }));
  setGlow(mat, 0.8);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return { mesh, mat, w, h };
}

const products = new THREE.Group();
interior.add(products);

// Reflection in the polished shelf top: each pixel of a strip of shelf in front of the bottle follows the
// view ray, mirrored by the shelf, to the bottle's plane and shows that bit of the photo, faint and soft.
const REFL_VERT = `
  varying vec3 vW;
  void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
// A bottle next to its box touches the shelf at two heights in the photo ("stand" in the catalogue): then each
// column is mirrored around its own base, and gets its own soft shadow there.
const REFL_COMMON = `
  uniform sampler2D map; uniform sampler2D stand; uniform vec2 size; uniform float strength; uniform float shade; uniform vec3 tint;
  vec4 mirrored(float x, float below, float depth) {
    vec3 st = texture2D(stand, vec2(x, 0.5)).rgb; // base height, contact shadow, reflection
    float b = st.r;
    float hgt = b + below;                       // distance under this column's base = height of the mirrored bit
    if (hgt < (shade > 0.0 ? -0.01 : 0.0) || b + hgt > 1.0) return vec4(0.0);  // starts just behind the base: no light line
    hgt = max(hgt, 0.0);
    vec4 c = texture2D(map, vec2(x, b + hgt), 1.5);
    float r = c.a * strength * st.b * (1.0 - smoothstep(0.0, 0.5, hgt)) * depth;
    float s = shade * st.g * (0.6 * exp(-hgt * size.y / 0.006) + 0.4 * exp(-hgt * size.y / 0.03));
    float a = r + s * (1.0 - r);
    return vec4(c.rgb * tint * r / max(a, 1e-4), a);
  }`;
const REFL_FRAG = `
  ${REFL_COMMON}
  uniform vec3 base; uniform float turn;
  varying vec3 vW;
  // to the bottle's own axes, so the reflection turns with it
  vec3 local(vec3 p) { p -= base; float c = cos(turn), s = sin(turn); return vec3(c * p.x - s * p.z, p.y, s * p.x + c * p.z); }
  void main() {
    vec3 p = local(vW), d = p - local(cameraPosition);
    d.y = -d.y;
    if (d.z > -1e-4 || p.z <= 0.0) discard;
    vec3 q = p - d * (p.z / d.z);
    if (shade > 0.0) q.y -= 2.0 * p.y;           // meets the part drawn behind the photo without a seam
    float x = q.x / size.x + 0.5;
    if (x < 0.0 || x > 1.0) discard;
    gl_FragColor = mirrored(x, q.y / size.y, 1.0 - smoothstep(0.02, 0.2, p.z));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
// The same, for the bit of shelf seen between a raised base and the lowest one: drawn in the photo's plane
const REFL_BACK_FRAG = `
  ${REFL_COMMON}
  uniform float top;
  varying vec2 vUv;
  void main() {
    if (vUv.y * top * size.y < 0.0015) discard;  // from here down the shelf strip takes over
    gl_FragColor = mirrored(vUv.x, -vUv.y * top, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
const FLAT = new THREE.DataTexture(new Float32Array([0, 0, 1, 1]), 1, 1, THREE.RGBAFormat, THREE.FloatType);
FLAT.needsUpdate = true;
function standTexture({ line: pts, touch }) {
  const N = 1024, a = new Float32Array(N * 4), soft = THREE.MathUtils.smoothstep;
  for (let i = 0; i < N; i++) {
    const x = (i + 0.5) / N;
    let k = 0;
    while (k < pts.length - 2 && pts[k + 1][0] <= x) k++;
    const [x0, y0] = pts[k], [x1, y1] = pts[k + 1];
    a[i * 4] = y0 + (y1 - y0) * THREE.MathUtils.clamp((x - x0) / Math.max(1e-6, x1 - x0), 0, 1);
    a[i * 4 + 1] = Math.max(0, ...touch.map(([l, r]) => soft(x, l - 0.012, l + 0.03) * (1 - soft(x, r - 0.03, r + 0.012))));
    // the reflection behind a step fades out instead of ending in a hard edge
    a[i * 4 + 2] = pts.reduce((m, p, n) => (n && p[0] === pts[n - 1][0] ? m * soft(Math.abs(x - p[0]), 0, 0.09) : m), 1);
    a[i * 4 + 3] = 1;
  }
  const t = new THREE.DataTexture(a, N, 1, THREE.RGBAFormat, THREE.FloatType); // nearest filtering: steps stay sharp
  t.needsUpdate = true;
  return t;
}
// Soft shadow on the back panel: the photo's silhouette, heavily blurred through its smaller mip levels
const HALO_VERT = `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const HALO_FRAG = `
  uniform sampler2D map; uniform float opacity; uniform vec2 grow;
  varying vec2 vUv;
  void main() {
    vec2 uv = (vUv - vec2(0.5, 0.0)) * grow + vec2(0.5, 0.0);
    float a = (uv.x < 0.0 || uv.x > 1.0 || uv.y > 1.0) ? 0.0 : texture2D(map, clamp(uv, 0.0, 1.0), 4.0).a;
    gl_FragColor = vec4(0.0, 0.0, 0.0, a * opacity);
  }`;
const displays = PRODUCTS.map((p, i) => {
  const s = SLOTS[i];
  const holder = new THREE.Group();
  holder.position.set(s.x, s.y, s.z);
  products.add(holder);
  const { mesh, mat, w, h } = makeCutout(i);
  mesh.userData.index = i;
  holder.add(mesh);

  const blobMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.65 });
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.15, 0.12), blobMat);
  blob.rotation.x = -Math.PI / 2;
  blob.position.set(s.x, s.y + 0.002, s.z + 0.01);
  products.add(blob);
  // a tighter, darker shadow right where the base touches the shelf
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.92, 0.045), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.85 }));
  contact.rotation.x = -Math.PI / 2;
  contact.position.set(s.x, s.y + 0.003, s.z + 0.004);
  products.add(contact);

  const shelfFront = ROOM.zBack + (s.row === ROWS.length - 1 ? CAB_D : SHELF_D);
  const reflMat = new THREE.ShaderMaterial({
    uniforms: {
      map: { value: PHOTOS[i] }, base: { value: new THREE.Vector3() }, size: { value: new THREE.Vector2() }, strength: { value: 0.3 }, tint: { value: new THREE.Color(1.0, 0.86, 0.7) },
      stand: { value: p.stand ? standTexture(p.stand) : FLAT }, shade: { value: p.stand ? 0.8 : 0 }, top: { value: 0 }, turn: { value: 0 },
    },
    vertexShader: REFL_VERT, fragmentShader: REFL_FRAG, transparent: true, depthWrite: false,
  });
  const reflDepth = shelfFront - 0.006 - s.z;
  const refl = new THREE.Mesh(new THREE.PlaneGeometry(COL, reflDepth), reflMat);
  refl.rotation.x = -Math.PI / 2;
  refl.position.set(s.x, s.y + 0.0015, s.z + reflDepth / 2);
  refl.renderOrder = 1;
  products.add(refl);
  if (p.stand) {
    // its shadows follow the two bases, so the single ones under the middle go
    blob.visible = contact.visible = false;
    const top = Math.max(...p.stand.line.map((s) => s[1])) + 0.012;
    reflMat.uniforms.top.value = top;
    const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h * top), new THREE.ShaderMaterial({
      uniforms: reflMat.uniforms, vertexShader: HALO_VERT, fragmentShader: REFL_BACK_FRAG, transparent: true, depthWrite: false,
    }));
    back.geometry.translate(0, h * top / 2, 0);
    back.renderOrder = -1; // under the photo itself
    holder.add(back);
  }

  const haloMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: PHOTOS[i] }, opacity: { value: 0.42 }, grow: { value: new THREE.Vector2(1.3, 1.08) } },
    vertexShader: HALO_VERT, fragmentShader: HALO_FRAG, transparent: true, depthWrite: false,
  });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.3, h * 0.95), haloMat);
  halo.geometry.translate(0, h * 0.95 / 2, 0);
  halo.position.set(s.x, s.y, ROOM.zBack + 0.016);
  products.add(halo);

  // brand + price plaque on the shelf edge
  const frontZ = ROOM.zBack + (s.row === ROWS.length - 1 ? CAB_D : SHELF_D) + 0.002;
  const tag = plaqueTexture(p);
  const plaqueMat = new THREE.MeshBasicMaterial({ map: tag.t, transparent: true, depthWrite: false, opacity: 0.55, color: new THREE.Color(0.9, 0.9, 0.9) });
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(TAG_H * tag.aspect, TAG_H), plaqueMat);
  plaque.position.set(s.x, s.y - SHELF_T / 2, frontZ + 0.004);
  products.add(plaque);

  return { holder, mesh, mat, blob, blobMat, contact, reflMat, haloMat, plaque, plaqueMat, plaqueBase: plaque.position.clone(), plaqueOut: Math.max(0.006, s.z + PULL + 0.05 - plaque.position.z), w, h, base: holder.position.clone(), lift: 0, phase: i * 1.7 };
});

/* ---------------- Centre island with three featured pieces ---------------- */

const ISLAND = { x: 0, z: 1.55, w: 2.1, h: 0.82, d: 0.8 };
const island = new THREE.Mesh(new RoundedBoxGeometry(ISLAND.w, ISLAND.h, ISLAND.d, 4, 0.02), M.travertine);
island.position.set(ISLAND.x, ISLAND.h / 2, ISLAND.z);
island.castShadow = island.receiveShadow = true;
interior.add(island);
const islandLed = new THREE.Mesh(new THREE.BoxGeometry(ISLAND.w - 0.2, 0.01, 0.012), M.lightWarm);
islandLed.position.set(ISLAND.x, 0.05, ISLAND.z + ISLAND.d / 2 - 0.05);
interior.add(islandLed);
const featured = FEATURED.map((idx, k) => {
  const { mesh, mat } = makeCutout(idx, 0.6, 0.44);
  setGlow(mat, 0.92);
  mesh.position.set(ISLAND.x + (k - (FEATURED.length - 1) / 2) * 0.66, ISLAND.h, ISLAND.z + (k === 1 ? -0.08 : 0.06));
  mesh.rotation.y = (k - 1) * -0.22;
  interior.add(mesh);
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.14), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.6 }));
  blob.rotation.x = -Math.PI / 2;
  blob.position.set(mesh.position.x, ISLAND.h + 0.002, mesh.position.z + 0.01);
  interior.add(blob);
  return mesh;
});

/* ---------------- Lights ---------------- */

interior.add(new THREE.HemisphereLight("#ffe8d2", "#2a2119", 0.5));
const fill = new THREE.PointLight("#ffd9b0", 7, 14, 2);
fill.position.set(0, 3.3, 1.2);
interior.add(fill);
const islandSpot = new THREE.SpotLight("#ffe3c4", 16, 6, 0.5, 0.8, 1.6);
islandSpot.position.set(0, ROOM.h - 0.1, ISLAND.z + 0.4);
islandSpot.target.position.set(0, ISLAND.h, ISLAND.z);
interior.add(islandSpot, islandSpot.target);

// One key light follows the selected product and casts its shadow on the bay
const key = new THREE.SpotLight("#ffe6cc", 14, 5, 0.42, 0.7, 1.5);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.bias = -0.0006;
key.shadow.radius = 5;
key.shadow.camera.near = 0.3;
key.shadow.camera.far = 5;
interior.add(key, key.target);
const keyPos = new THREE.Vector3(), keyTarget = new THREE.Vector3();

progress(0.64);

/* ======================================================================
   Exterior: facade, door, sign, wet street, rain
   ====================================================================== */

const exterior = new THREE.Group();
scene.add(exterior);

const DOOR_W = 2.4, DOOR_H = 3.0;
const WIN = { x0: 2.1, x1: 4.9, y0: 0.55, y1: 2.95 };
const facadeShape = new THREE.Shape();
facadeShape.moveTo(-12, -0.5);
facadeShape.lineTo(12, -0.5);
facadeShape.lineTo(12, 9);
facadeShape.lineTo(-12, 9);
facadeShape.closePath();
const doorHole = new THREE.Path();
doorHole.moveTo(-DOOR_W / 2, 0);
doorHole.lineTo(DOOR_W / 2, 0);
doorHole.lineTo(DOOR_W / 2, DOOR_H);
doorHole.lineTo(-DOOR_W / 2, DOOR_H);
doorHole.closePath();
const winHole = new THREE.Path();
winHole.moveTo(WIN.x0, WIN.y0);
winHole.lineTo(WIN.x1, WIN.y0);
winHole.lineTo(WIN.x1, WIN.y1);
winHole.lineTo(WIN.x0, WIN.y1);
winHole.closePath();
facadeShape.holes.push(doorHole, winHole);
const FACADE_DEPTH = 0.45;
const facade = new THREE.Mesh(new THREE.ExtrudeGeometry(facadeShape, { depth: FACADE_DEPTH, bevelEnabled: false }), M.facade);
facade.position.z = FACADE_Z;
facade.receiveShadow = true;
exterior.add(facade);

// Door frame light (thin warm line around the opening)
const frameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.6, 2.0) });
[[0, DOOR_H + 0.03, DOOR_W + 0.1, 0.03], [-DOOR_W / 2 - 0.035, DOOR_H / 2, 0.03, DOOR_H], [DOOR_W / 2 + 0.035, DOOR_H / 2, 0.03, DOOR_H]].forEach(([x, y, w, h]) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02), frameMat);
  m.position.set(x, y, FACADE_Z + FACADE_DEPTH + 0.01);
  exterior.add(m);
});

// Sliding glass doors
const doorGlass = new THREE.MeshPhysicalMaterial({
  color: "#f3e7d8", roughness: 0.22, transmission: 1, thickness: 0.04, ior: 1.5, metalness: 0, envMapIntensity: 1,
});
const doors = [-1, 1].map((side) => {
  const g = new THREE.Group();
  const pane = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W / 2 - 0.02, DOOR_H - 0.02, 0.03), doorGlass);
  pane.position.y = DOOR_H / 2;
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.1, 16), M.chrome);
  handle.position.set(-side * (DOOR_W / 4 - 0.12), 1.15, 0.05);
  const etch = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 0.22),
    new THREE.MeshBasicMaterial({ map: tex(textCanvas([{ text: "KALITY", font: "600 120px Unbounded, sans-serif", y: 128, spacing: "40px" }])), transparent: true, opacity: 0.55 })
  );
  etch.position.set(0, 1.65, 0.017);
  etch.visible = side === -1;
  if (side === -1) etch.position.x = DOOR_W / 4 - 0.02;
  g.add(pane, handle, etch);
  g.position.set(side * DOOR_W / 4, 0, FACADE_Z + FACADE_DEPTH * 0.5);
  g.userData.closedX = side * DOOR_W / 4;
  g.userData.side = side;
  exterior.add(g);
  return g;
});

// Shop window glass
const windowPane = new THREE.Mesh(
  new THREE.PlaneGeometry(WIN.x1 - WIN.x0, WIN.y1 - WIN.y0),
  new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.05, metalness: 0, transparent: true, opacity: 0.12, depthWrite: false, envMapIntensity: 1.2 })
);
windowPane.position.set((WIN.x0 + WIN.x1) / 2, (WIN.y0 + WIN.y1) / 2, FACADE_Z + FACADE_DEPTH * 0.5);
exterior.add(windowPane);
// Window display: one real bottle on a plinth, seen from the street
const winX = (WIN.x0 + WIN.x1) / 2;
const winPlinth = new THREE.Mesh(new RoundedBoxGeometry(0.75, 1.0, 0.5, 4, 0.02), M.travertine);
winPlinth.position.set(winX, 0.5, FACADE_Z - 0.5);
winPlinth.castShadow = winPlinth.receiveShadow = true;
exterior.add(winPlinth);
const winItem = makeCutout(WIN_PICK, 0.78, 0.78);
setGlow(winItem.mat, 0.95);
winItem.mesh.position.set(winX, 1.0, FACADE_Z - 0.5);
exterior.add(winItem.mesh);
const winBlob = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.16), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.6 }));
winBlob.rotation.x = -Math.PI / 2;
winBlob.position.set(winX, 1.003, FACADE_Z - 0.49);
exterior.add(winBlob);
const winSpot = new THREE.SpotLight("#ffe0bd", 22, 5, 0.5, 0.8, 1.6);
winSpot.position.set(winX, 3.2, FACADE_Z - 0.2);
winSpot.target = winPlinth;
exterior.add(winSpot);

// Illuminated sign
const signTex = tex(textCanvas([
  { text: "KALITY", font: "600 150px Unbounded, sans-serif", y: 112, spacing: "60px" },
  { text: "FRAGRANCES", font: "400 30px 'JetBrains Mono', monospace", y: 218, spacing: "22px", alpha: 0.7 },
], 1400, 260));
const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.67), new THREE.MeshBasicMaterial({ map: signTex, transparent: true, color: new THREE.Color(2.4, 2.3, 2.2) }));
sign.position.set(0, 3.95, FACADE_Z + FACADE_DEPTH + 0.02);
exterior.add(sign);

// Poster lightbox, left of the door, made from real product photos
function posterCanvas() {
  const c = document.createElement("canvas");
  c.width = 600; c.height = 900;
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, 900);
  g.addColorStop(0, "#1a1714");
  g.addColorStop(1, "#07070a");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 600, 900);
  const picks = POSTER_PICKS;
  const spots = [[150, 520, 300], [300, 470, 360], [450, 520, 300]];
  picks.forEach((idx, k) => {
    const [cx, by, mh] = spots[k];
    const rg = ctx.createRadialGradient(cx, by - mh * 0.45, 4, cx, by - mh * 0.45, 170);
    rg.addColorStop(0, PRODUCTS[idx]?.color ?? "#c9b49a");
    rg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = rg;
    ctx.fillRect(0, 120, 600, 560);
  });
  ctx.globalAlpha = 1;
  [0, 2, 1].forEach((k) => {
    if (!isPhoto(picks[k])) return;
    const img = PHOTOS[picks[k]].image;
    const [cx, by, mh] = spots[k];
    const s = Math.min(mh / img.height, 190 / img.width);
    const w = img.width * s, h = img.height * s;
    ctx.drawImage(img, cx - w / 2, by - h, w, h);
  });
  ctx.fillStyle = "#fff";
  ctx.textAlign = "left";
  ctx.font = "400 22px 'JetBrains Mono', monospace";
  ctx.fillText("KALITY — FRAGRANCES", 48, 80);
  ctx.font = "600 78px Unbounded, sans-serif";
  ctx.fillText("STEP", 40, 690);
  ctx.fillText("INSIDE", 40, 775);
  ctx.globalAlpha = 0.6;
  ctx.font = "400 18px 'JetBrains Mono', monospace";
  ctx.fillText(`${PRODUCTS.length} ON THE SHELF — DESIGNER · ARABIAN`, 48, 840);
  return c;
}
const posterTex = clampTex(tex(posterCanvas()));
const poster = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.25), new THREE.MeshBasicMaterial({ map: posterTex, color: new THREE.Color(1.2, 1.2, 1.2) }));
poster.position.set(-3.7, 1.75, FACADE_Z + FACADE_DEPTH + 0.03);
exterior.add(poster);
const posterFrame = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.35, 0.06), M.bronze);
posterFrame.position.set(-3.7, 1.75, FACADE_Z + FACADE_DEPTH);
exterior.add(posterFrame);

// Street
const street = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), M.asphalt);
street.rotation.x = -Math.PI / 2;
street.position.set(0, -0.001, FACADE_Z + 15);
street.receiveShadow = true;
exterior.add(street);
const curb = new THREE.Mesh(new THREE.BoxGeometry(40, 0.12, 0.3), M.facade);
curb.position.set(0, 0.06, FACADE_Z + 4.2);
exterior.add(curb);

// Street lighting: cool moonlight + warm spill from the door
const moon = new THREE.DirectionalLight("#7f95c9", 0.5);
moon.position.set(-6, 10, 18);
exterior.add(moon);
const lamp = new THREE.PointLight("#a9bdff", 22, 22, 1.7);
lamp.position.set(-7, 5.5, FACADE_Z + 5);
exterior.add(lamp);
const spill = new THREE.PointLight("#ffcf9a", 7, 9, 1.8);
spill.position.set(0, 3.4, FACADE_Z + 2.6);
exterior.add(spill);
const signGlow = new THREE.PointLight("#f2efe9", 5, 5, 2);
signGlow.position.set(0, 4.1, FACADE_Z + 1);
exterior.add(signGlow);

// Rain
const RAIN = 1400;
const rainPos = new Float32Array(RAIN * 6);
const rainSpeed = new Float32Array(RAIN);
for (let i = 0; i < RAIN; i++) {
  const x = (Math.random() - 0.5) * 20, y = Math.random() * 9, z = FACADE_Z + 0.8 + Math.random() * 16;
  rainPos.set([x, y, z, x + 0.01, y - 0.22, z], i * 6);
  rainSpeed[i] = 7 + Math.random() * 4;
}
const rainGeo = new THREE.BufferGeometry();
rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: "#9fb3d8", transparent: true, opacity: 0.28, depthWrite: false }));
rain.frustumCulled = false;
exterior.add(rain);

progress(0.74);

/* ======================================================================
   Camera choreography
   ====================================================================== */

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// Street view: step back on portrait screens so the whole shopfront fits
function outsideView() {
  const back = THREE.MathUtils.clamp(1.45 / camera.aspect, 1, 2);
  return { pos: V(0, 1.62 + (back - 1) * 0.5, FACADE_Z + 8.5 * back), target: V(0, 1.85 + (back - 1) * 0.6, FACADE_Z) };
}

// Where the selected product sits once it has slid out
function liftedCenter(i, out = new THREE.Vector3()) {
  const s = SLOTS[i] ?? SLOTS[0];
  const d = displays[i] ?? displays[0];
  return out.set(s.x, s.y + (d.h * LIFT_SCALE) / 2, s.z + PULL);
}

// The shop UI says whether we're looking at the whole shelf (overview) or one bottle up close,
// and how tall the phone's detail sheet is.
let overview = true;
let dockPx = 0;
let zoomAt = 0; // when the view last switched, so the zoom in/out stays slow and smooth
let panX = 0, panGoal = 0, panVel = 0; // where the camera stands along the shelf in the overview
addEventListener("aihaa:overview", (e) => {
  const on = !!e.detail?.on;
  if (on && !overview) panGoal = panX = clampPan(SLOTS[current]?.x ?? panGoal); // zoom out to where that bottle stands
  if (on !== overview) zoomAt = performance.now();
  overview = on;
});
addEventListener("aihaa:dock", (e) => { dockPx = Math.max(0, +e.detail?.px || 0); });

function stopView(i) {
  const c = liftedCenter(i);
  const a = camera.aspect;
  const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  // show a good stretch of the wall; on narrow screens keep at least the product's column in view
  let dist = THREE.MathUtils.clamp(0.72 / (2 * tanH * a), 2.0, 2.7);
  let offY, offX = 0;
  if (innerWidth <= 640) {
    // phones: fit the whole bottle in the space between the back button and the detail sheet, centred there
    const dock = dockPx || 320;
    const top = 116;
    const free = Math.max(0.25, (innerHeight - dock - top) / innerHeight);
    const d = displays[i] ?? displays[0];
    const bottleH = d.h * LIFT_SCALE, bottleW = d.w * LIFT_SCALE;
    dist = THREE.MathUtils.clamp(Math.max((bottleW * 1.3) / (2 * tanH * a), (bottleH * 1.18) / (2 * tanH * free)), 1.4, 4.2);
    offY = 2 * dist * tanH * ((dock - top) / (2 * innerHeight));
  } else {
    const visH = 2 * dist * tanH;
    // wider screens: the name sits low on the left and the details on the right, so frame the bottle a bit left of centre
    offY = visH * (a < 0.8 ? 0.13 : 0.05);
    if (a > 1.1) offX = visH * a * 0.08;
  }
  // a little above the bottle, looking slightly down onto the shelf, so its shadow and reflection show
  return { pos: V(c.x + offX, c.y + 0.26, c.z + dist), target: V(c.x + offX, c.y - offY, c.z) };
}

/* Overview: the camera stands back so all three shelves fit between the top bar and the section
   chips, and slides along the wall as you drag, swipe or scroll. */
const WALL = SLOTS.reduce((r, s) => ({ x0: Math.min(r.x0, s.x), x1: Math.max(r.x1, s.x) }), { x0: Infinity, x1: -Infinity });
const WALL_Y0 = BAY_Y0 - 0.06, WALL_Y1 = BAY_Y1 + 0.06;
function shelfFrame() {
  const a = camera.aspect;
  const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const phone = innerWidth <= 640;
  const topUI = phone ? 64 : 76, botUI = phone ? 118 : 134;
  const free = (innerHeight - topUI - botUI) / innerHeight;
  // fit the shelves' height; on a phone also keep two whole columns across, so you see several bottles at once
  let visH = Math.max((WALL_Y1 - WALL_Y0) / free, phone ? 1.3 / a : 0);
  visH = Math.min(visH, 2 * 5.2 * tanH);
  const dist = visH / (2 * tanH);
  return { dist, visH, visW: visH * a, offY: visH * ((botUI - topUI) / (2 * innerHeight)) };
}
function clampPan(x) {
  const { visW } = shelfFrame();
  const lo = WALL.x0 - 0.62 + visW / 2, hi = WALL.x1 + 0.62 - visW / 2; // the end bays and their frames in full
  return lo > hi ? (WALL.x0 + WALL.x1) / 2 : THREE.MathUtils.clamp(x, lo, hi);
}
function shelfView() {
  const f = shelfFrame();
  const y = (WALL_Y0 + WALL_Y1) / 2;
  return { pos: V(panX, y + 0.05, PROD_Z + f.dist), target: V(panX, y - f.offY, PROD_Z) };
}
const insideView = () => (overview ? shelfView() : stopView(current));
// Keyboard focus on a bottle's button (store.js): slide to it and treat it as hovered
let kbFocus = -1;
addEventListener("aihaa:focus", (e) => {
  const i = e.detail?.index ?? -1;
  kbFocus = SLOTS[i] ? i : -1;
  if (kbFocus >= 0 && mode === "inside" && overview) { panVel = 0; panGoal = clampPan(SLOTS[kbFocus].x); }
});
const panStep = (dir) => { panVel = 0; panGoal = clampPan(panGoal + dir * shelfFrame().visW * 0.6); };
addEventListener("aihaa:nudge", (e) => { if (mode === "inside" && overview) panStep(Math.sign(e.detail?.dir || 0)); });
// Where the camera stands for a section: its first column in from the left edge. At the ends of
// the wall the clamp can leave two sections with the same stop, so the chip last pressed wins the tie.
const sectionPan = (sec) => clampPan(SLOTS[sec.items[0]].x - COL * 0.55 + shelfFrame().visW / 2);
let panSection = "";
addEventListener("aihaa:panto", (e) => {
  const s = SLOTS[e.detail?.index];
  if (!s) return;
  panVel = 0;
  panGoal = sectionPan(s.section);
  panSection = s.section.id;
});
// The section in front of the camera is the one whose stop is nearest, not the one whose bottle is
// nearest the middle of the screen: a section of one column never reaches the middle.
function sectionAt(x) {
  let best = null, bd = Infinity;
  used.forEach((sec) => {
    const d = Math.abs(sectionPan(sec) - x) - (sec.id === panSection ? 1e-3 : 0);
    if (d < bd) { bd = d; best = sec; }
  });
  return best?.id;
}

const camPos = outsideView().pos;
const camTarget = outsideView().target;
const goalPos = camPos.clone();
const goalTarget = camTarget.clone();
let mode = "outside"; // outside | entering | inside | leaving
let current = 0;
let tween = null;
let doorOpen = 0, doorGoal = 0;

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function startTween(posPts, targetPts, duration, onDone) {
  tween = {
    pos: new THREE.CatmullRomCurve3(posPts, false, "centripetal"),
    target: new THREE.CatmullRomCurve3(targetPts, false, "centripetal"),
    t0: performance.now(), duration: reduceMotion ? 10 : duration, onDone,
  };
}

addEventListener("aihaa:enter", () => {
  if (mode !== "outside") return;
  mode = "entering";
  doorGoal = 1;
  panGoal = panX = clampPan(-Infinity); // walk in facing the start of the shelf
  const end = insideView();
  startTween(
    [camPos.clone(), V(0, 1.62, FACADE_Z + 4.2), V(0, 1.6, FACADE_Z + 0.2), V(end.pos.x * 0.35, 1.7, 2.9), V(end.pos.x * 0.8, (1.7 + end.pos.y) / 2, 0.4), end.pos],
    [camTarget.clone(), V(0, 1.7, FACADE_Z - 2), V(0, 1.45, 0), V(end.target.x * 0.5, 1.5, PROD_Z), V(end.target.x * 0.9, end.target.y, PROD_Z), end.target],
    5200,
    () => { mode = "inside"; emit("aihaa:inside"); }
  );
});

addEventListener("aihaa:exit", () => {
  if (mode !== "inside") return;
  mode = "leaving";
  startTween(
    [camPos.clone(), V(camPos.x * 0.5, 1.75, 0.8), V(0, 1.7, 3.6), V(0, 1.62, FACADE_Z + 0.4), V(0, 1.62, FACADE_Z + 5), outsideView().pos],
    [camTarget.clone(), V(camTarget.x * 0.4, 1.5, FACADE_Z), V(0, 1.5, FACADE_Z + 6), V(0, 1.6, FACADE_Z + 9), V(0, 1.8, FACADE_Z + 2), outsideView().target],
    4000,
    () => { mode = "outside"; doorGoal = 0; emit("aihaa:outside"); }
  );
  setTimeout(() => { doorGoal = 0; }, 3000);
});

addEventListener("aihaa:select", (e) => {
  const i = e.detail?.index;
  if (typeof i !== "number" || i < 0 || i >= PRODUCTS.length) return;
  current = i;
});

/* ---------------- Picking ---------------- */

const raycaster = new THREE.Raycaster();
const pickables = displays.map((d) => d.mesh);
const ndc = new THREE.Vector2();
function pickAt(x, y) {
  ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const hit = raycaster.intersectObjects(pickables, false)[0];
  return hit ? hit.object.userData.index : -1;
}
// Drag (mouse or finger) slides along the shelf in the overview; a tap or click on a bottle opens it.
let downAt = null, drag = null;
canvas.addEventListener("pointerdown", (e) => {
  downAt = { x: e.clientX, y: e.clientY };
  if (mode === "inside" && overview) {
    drag = { id: e.pointerId, x: e.clientX, t: performance.now() };
    panVel = 0;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
  }
});
canvas.addEventListener("pointermove", (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const now = performance.now();
  const dx = e.clientX - drag.x;
  const worldDx = -dx * (shelfFrame().visW / innerWidth);
  panGoal = clampPan(panGoal + worldDx);
  panX = panGoal;
  const dt = Math.max(8, now - drag.t) / 1000;
  // a flick glides on, but never more than a few screens' worth
  const maxVel = shelfFrame().visW * 3.5;
  panVel = THREE.MathUtils.clamp(panVel * 0.6 + (worldDx / dt) * 0.4, -maxVel, maxVel);
  drag.x = e.clientX; drag.t = now;
  if (Math.abs(dx) > 0) canvas.style.cursor = "grabbing";
});
const endDrag = (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  if (performance.now() - drag.t > 90) panVel = 0; // finger held still before lifting: no fling
  drag = null;
  canvas.style.cursor = "";
};
canvas.addEventListener("pointercancel", endDrag);
canvas.addEventListener("pointerup", (e) => {
  endDrag(e);
  if (!downAt || mode !== "inside") return;
  const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
  downAt = null;
  if (moved > (e.pointerType === "mouse" ? 6 : 12)) return;
  const i = pickAt(e.clientX, e.clientY);
  if (i >= 0) { panVel = 0; emit("aihaa:pick", { index: i }); }
});
// mouse wheel and trackpad slide the shelf too
addEventListener("wheel", (e) => {
  if (mode !== "inside" || !overview || e.target !== canvas) return;
  const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  panVel = 0;
  panGoal = clampPan(panGoal + d * (shelfFrame().visW / innerWidth) * 0.9);
}, { passive: true });

const mouse = new THREE.Vector2(), mouseL = new THREE.Vector2();
let hoverQueued = null;
addEventListener("pointermove", (e) => {
  mouse.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
  if (e.pointerType === "mouse") hoverQueued = { x: e.clientX, y: e.clientY };
}, { passive: true });

/* ---------------- Resize ---------------- */

function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight, false);
  composer.setPixelRatio(pixelRatio);
  composer.setSize(innerWidth, innerHeight);
}
addEventListener("resize", resize);
resize();

/* ======================================================================
   Environment capture: reflections of the actual room
   ====================================================================== */

function captureEnvironment() {
  const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
  const cube = new THREE.CubeCamera(0.05, 40, rt);
  cube.position.set(0, 1.5, 0.2);
  scene.add(cube);
  const hidden = [products, exterior, ...featured];
  hidden.forEach((o) => (o.visible = false));
  const env = scene.environment;
  scene.environment = null;
  cube.update(renderer, scene);
  hidden.forEach((o) => (o.visible = true));
  scene.environment = pmrem.fromCubemap(rt.texture).texture;
  scene.environmentIntensity = 0.9;
  env?.dispose?.();
  rt.dispose();
  scene.remove(cube);
}

/* ======================================================================
   Loop
   ====================================================================== */

let lastT = performance.now();
let frames = 0, fpsT0 = performance.now(), downgraded = false;
let shadowAt = 0;
const focusPoint = new THREE.Vector3();
let hovered = -1, hoverShown = false, shelfAt = "";
const hoverPt = new THREE.Vector3();

function frame(now) {
  if (uploads.length) renderer.initTexture(uploads.shift());
  // a long gap (tab in the background, a stall) says nothing about the GPU: restart the frame count
  if (now - lastT > 250) { frames = 0; fpsT0 = now; }
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  const t = now / 1000;

  // Camera
  if (tween) {
    // rAF timestamps can trail performance.now(), so clamp both ends
    const raw = THREE.MathUtils.clamp((now - tween.t0) / tween.duration, 0, 1);
    const k = easeInOut(raw);
    tween.pos.getPoint(k, camPos);
    tween.target.getPoint(k, camTarget);
    goalPos.copy(camPos);
    goalTarget.copy(camTarget);
    if (raw >= 1) { const done = tween.onDone; tween = null; done?.(); }
  } else {
    if (mode === "inside" && overview) {
      // the shelf keeps gliding after a fling, then settles
      if (!drag && Math.abs(panVel) > 0.001) {
        panGoal = clampPan(panGoal + panVel * dt);
        panVel *= Math.exp(-dt * 3.2);
      }
      panX += (panGoal - panX) * (1 - Math.exp(-dt * (drag ? 30 : 9)));
    }
    const view = mode === "inside" ? insideView() : outsideView();
    goalPos.copy(view.pos);
    goalTarget.copy(view.target);
    // zooming in or out is slow and smooth; sliding along the shelf follows the finger closely
    const zooming = now - zoomAt < 1400;
    const k = 1 - Math.exp(-dt * (reduceMotion ? 20 : mode === "inside" && overview && !zooming ? 14 : 3.2));
    camPos.lerp(goalPos, k);
    camTarget.lerp(goalTarget, k);
  }
  mouseL.lerp(mouse, 1 - Math.exp(-dt * 3));
  const sway = reduceMotion ? 0 : 1;
  camera.position.copy(camPos).add(V(mouseL.x * 0.05 * sway, -mouseL.y * 0.03 * sway, 0));
  camera.lookAt(camTarget.x + mouseL.x * 0.02 * sway, camTarget.y - mouseL.y * 0.015 * sway, camTarget.z);

  // Hover cursor over products
  if (hoverQueued && mode === "inside" && !drag) {
    hovered = pickAt(hoverQueued.x, hoverQueued.y);
    canvas.style.cursor = hovered >= 0 ? "pointer" : overview ? "grab" : "";
    hoverQueued = null;
  } else if ((mode !== "inside" || drag) && hovered !== -1) {
    hovered = -1;
    canvas.style.cursor = drag ? "grabbing" : "";
  }
  if (kbFocus >= 0 && mode === "inside" && overview && !drag) hovered = kbFocus;
  // a name label follows the bottle under the mouse in the overview
  if (hovered >= 0 && overview && mode === "inside") {
    const s = SLOTS[hovered], d = displays[hovered];
    hoverPt.set(s.x, s.y + d.h * (1 + 0.06) + 0.06, s.z).project(camera);
    emit("aihaa:hover", { index: hovered, x: (hoverPt.x + 1) / 2 * innerWidth, y: (1 - hoverPt.y) / 2 * innerHeight });
    hoverShown = true;
  } else if (hoverShown) {
    emit("aihaa:hover", { index: -1 });
    hoverShown = false;
  }
  // which section is in front of us, for the section chips
  if (mode === "inside" && overview) {
    const sec = sectionAt(panGoal);
    if (sec && sec !== shelfAt) { shelfAt = sec; emit("aihaa:shelfat", { section: sec }); }
  }

  // Doors
  doorOpen += (doorGoal - doorOpen) * (1 - Math.exp(-dt * 2.6));
  doors.forEach((d) => { d.position.x = d.userData.closedX + d.userData.side * doorOpen * (DOOR_W / 2 + 0.05); });

  // Shelf: the selected product slides out, grows and turns gently; the rest wait in the shade
  const inside = mode === "inside" || mode === "entering";
  let moving = false, swaying = false;
  displays.forEach((d, i) => {
    const goal = inside && (overview ? (i === hovered ? 0.3 : 0) : i === current ? 1 : 0);
    if (Math.abs(goal - d.lift) > 0.002) moving = true;
    d.lift += (goal - d.lift) * (1 - Math.exp(-dt * 3.4));
    const l = d.lift;
    const e = l * l * (3 - 2 * l);
    if (e > 0.01 && !reduceMotion) swaying = true;
    d.holder.position.set(d.base.x, d.base.y, d.base.z + e * PULL);
    d.holder.scale.setScalar(1 + e * (LIFT_SCALE - 1));
    d.holder.rotation.y = reduceMotion ? 0 : Math.sin(t * 0.8 + d.phase) * 0.16 * e;
    const glow = (hovered === i ? 0.1 : 0) + 0.7 + e * 0.3;
    setGlow(d.mat, glow);
    d.blob.position.z = d.base.z + 0.01 + e * PULL;
    d.blobMat.opacity = 0.65 - e * 0.2;
    d.blob.scale.set(1 + e * 0.3, 1 + e * 0.6, 1);
    const sc = d.holder.scale.x;
    d.contact.position.z = d.holder.position.z + 0.004;
    d.contact.scale.set(sc, sc, 1);
    const ru = d.reflMat.uniforms;
    ru.base.value.copy(d.holder.position);
    ru.turn.value = d.holder.rotation.y;
    ru.size.value.set(d.w * sc, d.h * sc);
    ru.strength.value = 0.22 + glow * 0.14;
    d.haloMat.uniforms.opacity.value = 0.42 * (1 - e * 0.5);
    // only the selected product's tag is at full strength, so the wall stays calm
    d.plaqueMat.opacity = 0.6 + e * 0.4;
    // the selected tag rides out with its bottle, into the sharp focal plane
    d.plaque.position.set(d.plaqueBase.x, d.plaqueBase.y - e * 0.012, d.plaqueBase.z + e * d.plaqueOut);
    d.plaque.scale.setScalar(1 + e * 0.15);
  });
  winItem.mesh.rotation.y = reduceMotion ? 0 : Math.sin(t * 0.5) * 0.22;

  // Key light glides to the selection
  if (overview && mode === "inside") {
    if (hovered >= 0) liftedCenter(hovered, keyTarget); else keyTarget.set(panX, (WALL_Y0 + WALL_Y1) / 2, PROD_Z);
  } else liftedCenter(current, keyTarget);
  keyPos.set(keyTarget.x + 0.35, keyTarget.y + 1.5, keyTarget.z + 1.1);
  const kk = 1 - Math.exp(-dt * 4);
  if (key.position.distanceToSquared(keyPos) > 1e-7) moving = true;
  key.position.lerp(keyPos, kk);
  key.target.position.lerp(keyTarget, kk);
  key.intensity = inside ? (overview ? 6 : 14) : 4;

  // Rain falls only while we're outside-ish
  const outsideness = THREE.MathUtils.clamp((camera.position.z - FACADE_Z + 1) / 3, 0, 1);
  rain.visible = outsideness > 0.01;
  if (rain.visible && !reduceMotion) {
    const a = rain.geometry.attributes.position.array;
    for (let i = 0; i < RAIN; i++) {
      const o = i * 6;
      const dy = rainSpeed[i] * dt;
      a[o + 1] -= dy; a[o + 4] -= dy;
      if (a[o + 4] < 0) { a[o + 1] += 9; a[o + 4] += 9; }
    }
    rain.geometry.attributes.position.needsUpdate = true;
  }
  scene.fog.density = 0.012 + outsideness * 0.03 * Math.min(1, camera.aspect);

  // Depth of field: focus on the selected product inside, the door outside
  if (mode === "outside" || mode === "leaving") focusPoint.set(0, 1.6, FACADE_Z + FACADE_DEPTH);
  else if (overview) focusPoint.set(panX, (WALL_Y0 + WALL_Y1) / 2, PROD_Z);
  else liftedCenter(current, focusPoint);
  const u = bokeh.uniforms;
  u.focus.value += (camera.position.distanceTo(focusPoint) - u.focus.value) * (1 - Math.exp(-dt * 6));
  const apGoal = mode === "inside" ? (overview ? 0.0025 : 0.0045) : mode === "entering" ? 0.004 : 0.0025;
  u.aperture.value += (apGoal - u.aperture.value) * (1 - Math.exp(-dt * 2));

  // Shadows: every frame while the light or a bottle moves; ~20 times a second for the gentle sway of
  // the selected bottle; not at all while everything is still
  if ((moving && now - shadowAt > (TOUCH ? 30 : 0)) || (swaying && now - shadowAt > 50)) {
    renderer.shadowMap.needsUpdate = true;
    shadowAt = now;
  }
  composer.render(dt);

  // Adaptive quality: drop resolution, then depth of field, if the GPU struggles
  frames++;
  if (now - fpsT0 > 2500) {
    const fps = (frames * 1000) / (now - fpsT0);
    frames = 0; fpsT0 = now;
    // act before a phone feels slow: below ~45 frames a second, a step down every 2.5 s
    if (fps < 45 && pixelRatio > 1) {
      downgraded = true;
      pixelRatio = pixelRatio > 1.5 ? 1.5 : 1; // 2 → 1.5 → 1
      resize();
    } else if (fps < 40 && pixelRatio === 1 && bokeh.enabled) {
      bokeh.enabled = false;
    }
  }
  requestAnimationFrame(frame);
}

/* ======================================================================
   Boot
   ====================================================================== */

(async () => {
  try { await document.fonts?.ready; } catch { /* ignore */ }
  progress(0.8);
  captureEnvironment();
  try { await renderer.compileAsync(scene, camera); } catch { /* older drivers: compile lazily */ }
  progress(0.95);
  key.position.copy(liftedCenter(current)).add(V(0.35, 1.5, 1.1));
  camera.position.copy(camPos);
  camera.lookAt(camTarget);
  composer.render(0);
  requestAnimationFrame((t) => {
    lastT = t;
    frames = 0; fpsT0 = t; // count frames from the first one shown, not from the loading
    performance.mark?.("kality-ready"); // for load-time measurements
    emit("aihaa:ready");
    requestAnimationFrame(frame);
    // the street is up: fetch the shelf's photos in the background
    if ("requestIdleCallback" in window) requestIdleCallback(loadShelfPhotos, { timeout: 1500 });
    else setTimeout(loadShelfPhotos, 300);
  });
})();
