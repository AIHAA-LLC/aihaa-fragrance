/* KALITY — the product photo full screen, to read the label up close.
   Opens from the Zoom button in the close-up, or a tap on the bottle there (world.js emits aihaa:photo).
   Pinch, double-tap, scroll or the + / − buttons zoom; drag moves the zoomed photo. */
(() => {
  "use strict";

  const PRODUCTS = window.AIHAA_CATALOG?.products ?? [];
  const $ = (s, el = document) => el.querySelector(s);
  const touch = matchMedia("(hover: none)").matches;
  const MAX = 5;

  const root = document.createElement("div");
  root.className = "zv";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-labelledby", "zvTitle");
  root.inert = true;
  root.innerHTML = `
    <header class="zv__head">
      <p class="zv__title" id="zvTitle"><span id="zvBrand"></span> <b id="zvName"></b></p>
      <button class="zv__close" id="zvClose">Close <span aria-hidden="true">✕</span></button>
    </header>
    <div class="zv__stage" id="zvStage"><img class="zv__img" id="zvImg" alt="" draggable="false"></div>
    <footer class="zv__foot">
      <p class="zv__hint" aria-hidden="true">${touch ? "Pinch or double-tap to zoom" : "Scroll or double-click to zoom · drag to move"}</p>
      <div class="zv__zoom" role="group" aria-label="Zoom">
        <button id="zvOut" aria-label="Zoom out">−</button>
        <button id="zvIn" aria-label="Zoom in">+</button>
      </div>
    </footer>`;
  document.body.appendChild(root);

  const stage = $("#zvStage", root), img = $("#zvImg", root);
  let s = 1, tx = 0, ty = 0;

  // keep the photo covering the stage when zoomed, centred when not
  function clamp() {
    const r = stage.getBoundingClientRect();
    const mx = Math.max(0, (img.offsetWidth * s - r.width) / 2);
    const my = Math.max(0, (img.offsetHeight * s - r.height) / 2);
    tx = Math.min(mx, Math.max(-mx, tx));
    ty = Math.min(my, Math.max(-my, ty));
  }
  function apply(animate = false) {
    clamp();
    img.style.transition = animate ? "transform 0.3s cubic-bezier(.2,.7,.2,1)" : "none";
    img.style.transform = `translate(${tx}px, ${ty}px) scale(${s})`;
    root.classList.toggle("is-zoomed", s > 1.01);
  }
  // zoom to scale n, keeping the point (x, y) of the screen where it is
  function zoomTo(n, x, y, animate = false) {
    n = Math.min(MAX, Math.max(1, n));
    const r = stage.getBoundingClientRect();
    const px = (x ?? r.left + r.width / 2) - (r.left + r.width / 2);
    const py = (y ?? r.top + r.height / 2) - (r.top + r.height / 2);
    tx = px - ((px - tx) * n) / s;
    ty = py - ((py - ty) * n) / s;
    s = n;
    if (s === 1) tx = ty = 0;
    apply(animate);
  }

  /* ---------------- Gestures ---------------- */

  const pts = new Map();
  let pinch = null, pan = null, moved = 0, lastTap = 0;
  stage.addEventListener("pointerdown", (e) => {
    try { stage.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved = 0;
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
      pan = null;
    } else if (pts.size === 1) {
      pan = { x: e.clientX, y: e.clientY, tx, ty };
    }
  });
  stage.addEventListener("pointermove", (e) => {
    if (!pts.has(e.pointerId)) return;
    const prev = pts.get(e.pointerId);
    moved += Math.hypot(e.clientX - prev.x, e.clientY - prev.y);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pts.size === 2) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      zoomTo(pinch.s * (d / pinch.d), (a.x + b.x) / 2, (a.y + b.y) / 2);
    } else if (pan && s > 1) {
      tx = pan.tx + (e.clientX - pan.x);
      ty = pan.ty + (e.clientY - pan.y);
      apply();
    }
  });
  const up = (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (pts.size === 1) { const [p] = [...pts.values()]; pan = { x: p.x, y: p.y, tx, ty }; }
    if (pts.size || e.type === "pointercancel" || moved > 10) return;
    // a tap: double-tap zooms in or back out; a single tap beside the photo, unzoomed, closes
    const now = performance.now();
    if (now - lastTap < 320) {
      lastTap = 0;
      zoomTo(s > 1.01 ? 1 : 2.6, e.clientX, e.clientY, true);
    } else {
      lastTap = now;
      const onImg = e.target === img;
      setTimeout(() => { if (lastTap === now && !onImg && s <= 1.01) close(); }, 330);
    }
  };
  stage.addEventListener("pointerup", up);
  stage.addEventListener("pointercancel", up);
  stage.addEventListener("wheel", (e) => {
    e.preventDefault();
    zoomTo(s * Math.exp(-e.deltaY * 0.0025), e.clientX, e.clientY);
  }, { passive: false });

  $("#zvIn", root).addEventListener("click", () => zoomTo(s * 1.6, undefined, undefined, true));
  $("#zvOut", root).addEventListener("click", () => zoomTo(s / 1.6, undefined, undefined, true));
  $("#zvClose", root).addEventListener("click", () => close());

  /* ---------------- Open / close ---------------- */

  let current = 0, lastFocus = null;
  addEventListener("aihaa:select", (e) => { if (typeof e.detail?.index === "number") current = e.detail.index; });

  // While open, everything else is inert, so Tab stays here (live regions stay reachable)
  function inertOthers(on) {
    [...document.body.children].forEach((el) => {
      if (el === root || el.tagName === "SCRIPT" || el.matches("[role=status], [aria-live]")) return;
      if (on) { el.dataset.zvInert = el.inert ? "1" : ""; el.inert = true; }
      else if ("zvInert" in el.dataset) { el.inert = el.dataset.zvInert === "1"; delete el.dataset.zvInert; }
    });
  }
  const isOpen = () => root.classList.contains("is-open");
  function open(i = current) {
    const p = PRODUCTS[i];
    if (!p || isOpen()) return;
    lastFocus = document.activeElement;
    $("#zvBrand", root).textContent = p.brand;
    $("#zvName", root).textContent = p.name;
    img.alt = `${p.brand} ${p.name}`;
    img.src = p.image;
    s = 1; tx = ty = 0; apply();
    root.inert = false;
    root.classList.add("is-open");
    document.body.classList.add("zv-open");
    inertOthers(true);
    setTimeout(() => $("#zvClose", root).focus({ preventScroll: true }), 60);
  }
  function close() {
    if (!isOpen()) return;
    root.classList.remove("is-open");
    root.inert = true;
    document.body.classList.remove("zv-open");
    inertOthers(false);
    lastFocus?.focus?.({ preventScroll: true });
  }
  addEventListener("aihaa:photo", (e) => open(e.detail?.index));
  document.getElementById("zoomBtn")?.addEventListener("click", () => open());
  addEventListener("resize", () => { if (isOpen()) apply(); });

  // While open, keys belong to the viewer (store.js listens on window, after this capture listener)
  document.addEventListener("keydown", (e) => {
    if (!isOpen()) return;
    e.stopPropagation();
    if (e.key === "Escape") close();
    else if (e.key === "+" || e.key === "=") zoomTo(s * 1.6, undefined, undefined, true);
    else if (e.key === "-") zoomTo(s / 1.6, undefined, undefined, true);
  }, true);
})();
