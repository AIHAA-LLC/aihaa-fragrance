/* KALITY — scent concierge: the customer picks the notes they love (shown as pictures) and the
   matching fragrances appear as they choose. Matching uses each product's listed notes from
   js/catalog.js; nothing is sent anywhere. Talks to store.js through aihaa:open and aihaa:add. */
(() => {
  "use strict";

  const PRODUCTS = (window.AIHAA_CATALOG ?? { products: [] }).products;

  /* Note families shown as tiles. `words` are matched as whole words against each product's notes. */
  const FAMILIES = [
    { id: "citrus", label: "Citrus", sub: "Bergamot, lemon, mandarin", color: "#f7c928",
      words: ["citrus", "bergamot", "lemon", "lime", "mandarin", "tangerine", "orange", "grapefruit", "chinotto", "yuzu", "neroli"] },
    { id: "fruits", label: "Fruits", sub: "Apple, peach, berries", color: "#e0485e",
      words: ["fruit", "fruits", "fruity", "apple", "peach", "plum", "pear", "berries", "berry", "blackcurrant", "cherry", "lychee", "raspberry"] },
    { id: "tropical", label: "Tropical", sub: "Pineapple, mango", color: "#f2b632",
      words: ["tropical", "pineapple", "mango", "coconut", "passion fruit"] },
    { id: "rose", label: "Rose", sub: "Rose, geranium", color: "#e33a66",
      words: ["rose", "roses", "geranium"] },
    { id: "white-flowers", label: "White flowers", sub: "Jasmine, gardenia, ylang", color: "#f3ead6",
      words: ["jasmine", "gardenia", "ylang-ylang", "ylang", "tuberose", "orange blossom", "white flowers", "flowers", "floral", "orchid", "lily"] },
    { id: "iris", label: "Iris & powder", sub: "Iris, heliotrope, violet", color: "#a68af0",
      words: ["iris", "orris", "heliotrope", "violet", "powdery"] },
    { id: "lavender", label: "Herbs & lavender", sub: "Lavender, sage, mint", color: "#a688e6",
      words: ["lavender", "sage", "clary sage", "rosemary", "mint", "artemisia", "basil", "aromatic", "herbal", "green", "green notes", "fern"] },
    { id: "aquatic", label: "Sea breeze", sub: "Aquatic, sea notes", color: "#4aa8dc",
      words: ["aquatic", "sea", "marine", "ozonic", "water"] },
    { id: "spices", label: "Spices", sub: "Saffron, cinnamon, pepper", color: "#d9772f",
      words: ["spicy", "spice", "spices", "saffron", "cinnamon", "nutmeg", "cardamom", "clove", "pepper", "ginger", "gingerbread", "coriander"] },
    { id: "vanilla", label: "Vanilla", sub: "Soft, creamy, warm", color: "#f3dca0",
      words: ["vanilla", "vanille"] },
    { id: "sweet", label: "Sweet treats", sub: "Caramel, tonka, honey", color: "#f0a030",
      words: ["sweet", "caramel", "chocolate", "cocoa", "tonka", "tonka bean", "honey", "beeswax", "praline", "gourmand", "gourmand accord", "gingerbread", "coffee", "almond"] },
    { id: "amber", label: "Amber", sub: "Amber, ambroxan, labdanum", color: "#ffb020",
      words: ["amber", "ambergris", "ambroxan", "labdanum", "benzoin", "resin", "incense"] },
    { id: "woods", label: "Woods", sub: "Sandalwood, cedar", color: "#c48a52",
      words: ["wood", "woods", "woody", "woody notes", "sandalwood", "cedar", "cedarwood", "cashmere wood", "pepperwood", "amberwood", "iso e super", "guaiac"] },
    { id: "earthy", label: "Patchouli & vetiver", sub: "Earthy, green, dark", color: "#7f9c4a",
      words: ["patchouli", "vetiver", "moss", "oakmoss"] },
    { id: "oud", label: "Oud", sub: "Agarwood, smoky, rich", color: "#b0703c",
      words: ["oud", "agarwood"] },
    { id: "musk", label: "Musk", sub: "Clean, soft skin", color: "#f0e2ea",
      words: ["musk", "musks", "white musk"] },
    { id: "tobacco", label: "Tobacco & leather", sub: "Tobacco, suede, rum", color: "#c9882e",
      words: ["tobacco", "leather", "suede", "birch", "rum", "whiskey"] },
  ];
  const PRESETS = [
    { label: "Fresh & clean", ids: ["citrus", "aquatic", "lavender"] },
    { label: "Sweet & cozy", ids: ["vanilla", "sweet", "amber"] },
    { label: "Flowers", ids: ["rose", "white-flowers"] },
    { label: "Dark & smoky", ids: ["oud", "tobacco", "woods"] },
  ];

  const LAYERS = ["top", "heart", "base"];
  const WEIGHT = { top: 0.9, heart: 1, base: 1.15 }; // base notes last longest on the skin
  const rx = (w) => new RegExp(`(^|[^a-z])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^a-z])`, "i");
  FAMILIES.forEach((f) => { f.rx = f.words.map(rx); });

  // For each product: which families it has, and in which layers
  const PROFILE = PRODUCTS.map((p) => {
    const fam = {};
    if (!p.notes) return fam;
    LAYERS.forEach((layer) => {
      (p.notes[layer] || "").split(",").map((s) => s.trim()).filter(Boolean).forEach((note) => {
        FAMILIES.forEach((f) => {
          if (f.rx.some((r) => r.test(note))) (fam[f.id] ??= new Set()).add(layer);
        });
      });
    });
    return fam;
  });
  FAMILIES.forEach((f) => { f.count = PROFILE.filter((fam) => fam[f.id]).length; });
  const SHOWN = FAMILIES.filter((f) => f.count > 0);
  const fam = (id) => FAMILIES.find((f) => f.id === id);

  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
  const short = (n) => money.format(n).replace(".00", "");
  const list = (a) => a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------- Markup ---------------- */

  const root = document.createElement("div");
  root.className = "concierge";
  root.id = "concierge";
  root.setAttribute("aria-hidden", "true");
  root.innerHTML = `
    <div class="cz" role="dialog" aria-modal="true" aria-labelledby="czTitle">
      <header class="cz__head">
        <div>
          <p class="cz__eyebrow">Scent concierge</p>
          <h2 class="cz__title" id="czTitle">Pick the notes you love.</h2>
          <p class="cz__lede">Tap as many as you like. Your matches appear as you choose.</p>
        </div>
        <button class="cz__close" data-cz-close aria-label="Close the scent concierge">Close ✕</button>
      </header>
      <div class="cz__body">
        <section class="cz__picker" aria-label="Fragrance notes">
          <div class="cz__presets" role="group" aria-labelledby="czPresets">
            <span id="czPresets">Quick picks</span>
            ${PRESETS.filter((p) => p.ids.some((id) => SHOWN.includes(fam(id)))).map((p, k) => `<button data-preset="${k}">${esc(p.label)}</button>`).join("")}
          </div>
          <div class="cz__grid">
            ${SHOWN.map((f) => `
              <button class="cz-note" data-note="${f.id}" aria-pressed="false" style="--n:${f.color}">
                <span class="cz-note__img"><img src="${window.KALITY_BASE ?? ""}assets/notes/${f.id}.svg" alt="" loading="lazy" decoding="async"><i aria-hidden="true">✓</i></span>
                <span class="cz-note__label">${esc(f.label)}</span>
                <span class="cz-note__sub">${esc(f.sub)}</span>
              </button>`).join("")}
          </div>
        </section>
        <section class="cz__results" id="czResults" aria-labelledby="czCount">
          <div class="cz__rhead">
            <h3 id="czCount">Your matches</h3>
            <button class="cz__clear" id="czClear" hidden>Clear</button>
          </div>
          <div class="cz__picked" id="czPicked" role="group" aria-label="Notes you picked"></div>
          <p class="sr-only" id="czStatus" role="status"></p>
          <div class="cz__list" id="czList"></div>
        </section>
      </div>
      <button class="cz__jump" id="czJump" hidden></button>
    </div>`;
  document.body.appendChild(root);

  /* ---------------- State and matching ---------------- */

  const picked = new Set();

  function matches() {
    const sel = [...picked];
    return PROFILE.map((famOf, i) => {
      const hit = sel.filter((id) => famOf[id]);
      const score = hit.reduce((a, id) => a + Math.max(...[...famOf[id]].map((l) => WEIGHT[l])), 0);
      return { i, hit, score };
    })
      .filter((m) => m.hit.length > 0)
      .sort((a, b) => b.hit.length - a.hit.length || b.score - a.score || PRODUCTS[a.i].price - PRODUCTS[b.i].price);
  }

  // "Opens with citrus, with rose at the heart and a base of vanilla and amber that lingers."
  function why(i, hit) {
    const famOf = PROFILE[i];
    const where = { top: [], heart: [], base: [] };
    hit.forEach((id) => {
      const layer = LAYERS.find((l) => famOf[id].has(l)); // where you smell it first
      where[layer].push(fam(id).label.toLowerCase());
    });
    const parts = [];
    if (where.top.length) parts.push(`opens with ${list(where.top)}`);
    if (where.heart.length) parts.push(`${list(where.heart)} at the heart`);
    if (where.base.length) parts.push(`a base of ${list(where.base)} that lingers`);
    const s = where.top.length
      ? [parts[0], parts.slice(1).join(" and ")].filter(Boolean).join(", with ")
      : `has ${parts.join(" and ")}`;
    return `${s.charAt(0).toUpperCase()}${s.slice(1)}.`;
  }

  // Only the count is read out as picks change, not the whole list again
  function render({ announce = false } = {}) {
    root.querySelectorAll(".cz-note").forEach((b) => b.setAttribute("aria-pressed", String(picked.has(b.dataset.note))));
    $("#czClear").hidden = picked.size === 0;
    $("#czPicked").innerHTML = [...picked].map((id) => `<button data-unpick="${id}" style="--n:${fam(id).color}" aria-label="Remove ${esc(fam(id).label)}">${esc(fam(id).label)} <b aria-hidden="true">×</b></button>`).join("");

    const jump = $("#czJump");
    if (picked.size === 0) {
      $("#czCount").textContent = "Your matches";
      $("#czList").innerHTML = `<p class="cz__empty">Pick a note, or start from a quick pick. We'll show the fragrances on our shelf that have it, best matches first.</p>`;
      jump.hidden = true;
      if (announce) $("#czStatus").textContent = "No notes picked";
      return;
    }
    const ms = matches();
    $("#czCount").textContent = `${ms.length} ${ms.length === 1 ? "fragrance matches" : "fragrances match"}`;
    jump.hidden = false;
    jump.innerHTML = `See ${ms.length} ${ms.length === 1 ? "match" : "matches"} <span aria-hidden="true">↓</span>`;
    if (announce) $("#czStatus").textContent = $("#czCount").textContent;
    $("#czList").innerHTML = ms.map(({ i, hit }, k) => {
      const p = PRODUCTS[i];
      const rest = Object.keys(PROFILE[i]).filter((id) => !picked.has(id)).map((id) => fam(id).label);
      const others = rest.length > 5 ? [...rest.slice(0, 4), `${rest.length - 4} more`] : rest;
      const all = hit.length === picked.size;
      const pct = Math.round((hit.length / picked.size) * 100);
      return `
        <article class="cz-match" style="--c:${esc(p.color)}; --d:${Math.min(k, 8) * 40}ms">
          <span class="thumb" aria-hidden="true"><img src="${esc(p.image)}" alt=""></span>
          <div class="cz-match__body">
            <p class="cz-match__brand">${esc(p.brand)}</p>
            <h4 class="cz-match__name" id="czm-${i}">${esc(p.name)} <span>${esc(p.size)}</span></h4>
            <div class="cz-match__meter">
              <span aria-hidden="true"><i style="width:${pct}%"></i></span>
              <em>${all ? (picked.size === 1 ? "Match" : "All your notes") : `${hit.length} of ${picked.size} notes`}</em>
            </div>
            <p class="cz-match__why">${esc(why(i, hit))}</p>
            ${others.length ? `<p class="cz-match__also">Also: ${esc(others.join(", ").toLowerCase())}</p>` : ""}
            <div class="cz-match__actions">
              <button class="cz-btn cz-btn--light" data-add="${i}" aria-describedby="czm-${i}">Add to bag · ${short(p.price)}</button>
              <button class="cz-btn" data-see="${i}" aria-describedby="czm-${i}">See it on the shelf <b aria-hidden="true">→</b></button>
            </div>
          </div>
        </article>`;
    }).join("");
  }

  // Phones: scroll the panel so the results start just under the sticky header
  function toResults() {
    const cz = $(".cz", root);
    const top = cz.scrollTop + $("#czResults").getBoundingClientRect().top - cz.getBoundingClientRect().top - $(".cz__head", root).offsetHeight + 4;
    cz.scrollTo({ top, behavior: reduceMotion ? "auto" : "smooth" });
  }

  /* ---------------- Open / close ---------------- */

  let lastFocus = null;
  const isOpen = () => root.classList.contains("is-open");
  function openConcierge() {
    if (document.body.dataset.mode === "loading") return;
    lastFocus = document.activeElement;
    root.classList.add("is-open");
    root.setAttribute("aria-hidden", "false");
    document.body.classList.add("cz-open");
    inertOthers(true);
    $("#czStatus").textContent = "";
    render();
    setTimeout(() => root.querySelector(".cz-note")?.focus({ preventScroll: true }), 80);
  }
  function closeConcierge({ restoreFocus = true } = {}) {
    root.classList.remove("is-open");
    root.setAttribute("aria-hidden", "true");
    document.body.classList.remove("cz-open");
    inertOthers(false);
    if (restoreFocus) lastFocus?.focus?.();
  }
  // While open, the page behind is inert so Tab stays in the concierge (live regions stay reachable)
  function inertOthers(on) {
    [...document.body.children].forEach((el) => {
      if (el === root || el.tagName === "SCRIPT" || el.matches("[role=status], [aria-live]")) return;
      if (on) { el.dataset.wasInert = el.inert ? "1" : ""; el.inert = true; }
      else if ("wasInert" in el.dataset) { el.inert = el.dataset.wasInert === "1"; delete el.dataset.wasInert; }
    });
  }
  document.querySelectorAll("[data-concierge]").forEach((b) => b.addEventListener("click", openConcierge));

  root.addEventListener("click", (e) => {
    const t = e.target;
    const attr = (a) => t.closest(`[${a}]`)?.getAttribute(a);
    if (t.closest("[data-cz-close]")) return closeConcierge();
    const note = attr("data-note");
    if (note) { picked.has(note) ? picked.delete(note) : picked.add(note); return render({ announce: true }); }
    const un = attr("data-unpick");
    if (un) {
      picked.delete(un);
      render({ announce: true });
      // its chip is gone: focus moves to that note's tile
      root.querySelector(`[data-note="${un}"]`)?.focus();
      return;
    }
    const preset = attr("data-preset");
    if (preset != null) {
      picked.clear();
      PRESETS[+preset].ids.filter((id) => SHOWN.includes(fam(id))).forEach((id) => picked.add(id));
      render({ announce: true });
      if (matchMedia("(max-width: 860px)").matches) toResults();
      return;
    }
    if (t.closest("#czClear")) {
      picked.clear();
      render({ announce: true });
      root.querySelector(".cz-note")?.focus(); // the Clear button hides itself
      return;
    }
    if (t.closest("#czJump")) { toResults(); return; }
    const add = attr("data-add");
    if (add != null) {
      dispatchEvent(new CustomEvent("aihaa:add", { detail: { index: +add } }));
      const b = t.closest("[data-add]");
      b.classList.add("is-added");
      b.textContent = "Added to your bag";
      setTimeout(() => { b.classList.remove("is-added"); b.textContent = `Add to bag · ${short(PRODUCTS[+add].price)}`; }, 1400);
      return;
    }
    const see = attr("data-see");
    if (see != null) {
      closeConcierge({ restoreFocus: false });
      dispatchEvent(new CustomEvent("aihaa:open", { detail: { index: +see } }));
    }
  });

  // Hide the "see matches" pill once the results are on screen (phones)
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([e]) => root.classList.toggle("is-results-visible", e.isIntersecting), { root: $(".cz", root), threshold: 0.05 })
      .observe($("#czResults"));
  }

  // While open, keys belong to the concierge (store.js listens on window, after this capture listener)
  document.addEventListener("keydown", (e) => {
    if (!isOpen()) return;
    e.stopPropagation();
    if (e.key === "Escape") closeConcierge();
  }, true);
})();
