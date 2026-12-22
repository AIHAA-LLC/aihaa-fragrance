/* KALITY — scent concierge: the customer picks the notes they love (shown as pictures) and the
   matching fragrances appear as they choose. Or they name a perfume they already love and see what
   we have in that style (js/perfumes.js). Matching uses each product's listed notes from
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
  /* ---------------- "A perfume you already love" ---------------- */

  const plain = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/&/g, " and ").replace(/['’.]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

  // Everything a customer can name: the well-known perfumes, plus what is on our own shelf
  const layersToFamilies = (i) => Object.keys(PROFILE[i])
    .sort((a, b) => strength(PROFILE[i][b]) - strength(PROFILE[i][a]));
  const strength = (layers) => (layers ? Math.max(...[...layers].map((l) => WEIGHT[l])) : 0);
  const sameScent = (p, r) => plain(p.brand).split(" ").some((w) => w.length > 2 && plain(r.brand).split(" ").includes(w))
    && plain(p.name) === plain(r.name);
  const PERFUMES = (window.KALITY_PERFUMES ?? []).map((r) => ({
    ...r, have: PRODUCTS.flatMap((p, i) => (sameScent(p, r) ? [i] : [])),
  }));
  PRODUCTS.forEach((p, i) => {
    if (PERFUMES.some((r) => r.have.includes(i))) return;
    const twin = PERFUMES.find((r) => sameScent(p, r));
    if (twin) { twin.have.push(i); return; }
    PERFUMES.push({
      brand: p.brand, name: p.name, also: "", have: [i], families: layersToFamilies(i),
      notes: p.notes ? LAYERS.map((l) => (p.notes[l] || "").split(",")[0].trim()).filter(Boolean).join(", ").toLowerCase() : "",
    });
  });
  PERFUMES.forEach((r) => {
    r.nameWords = plain(r.name).split(" ");
    r.words = [...new Set(plain(`${r.name} ${r.brand} ${r.also}`).split(" "))];
  });

  // Words people wrap around the name: "I like the style of Light Blue by Dolce & Gabbana"
  const FILLER = new Set(("i im a an my me the of by in on to is it do does you your we have any from and with for some something anything " +
    "like likes love loved want wear wearing use using looking similar same style smell smells scent close dupe alternative inspired " +
    "perfume perfumes cologne fragrance fragrances parfum edp edt eau de toilette which one ones what " +
    "this that these those there got get want would really very much please hi hello how about so").split(" "));

  // One or two slips are fine in longer words ("savauge", "aventis")
  function near(a, b) {
    const max = a.length > 7 ? 2 : a.length > 3 ? 1 : 0;
    if (!max || a[0] !== b[0] || Math.abs(a.length - b.length) > max) return false;
    let two = [], one = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) {
      const row = [i];
      for (let j = 1; j <= b.length; j++) {
        row[j] = Math.min(one[j] + 1, row[j - 1] + 1, one[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], two[j - 2] + 1);
      }
      two = one; one = row;
    }
    return one[b.length] <= max;
  }

  function findPerfumes(text) {
    const all = plain(text).split(" ").filter(Boolean);
    const telling = all.filter((w) => !FILLER.has(w));
    const words = telling.length ? telling : all; // "The One" is made of filler words only
    if (!words.length) return [];
    return PERFUMES.map((r) => {
      let score = 0;
      const hits = new Set();
      for (const [k, w] of words.entries()) {
        const typing = k === words.length - 1; // the last word may still be half typed
        const exact = r.words.find((x) => x === w);
        const start = !exact && (typing || w.length > 3) && r.words.find((x) => x.startsWith(w));
        const close = !exact && !start && r.words.find((x) => near(w, x));
        const hit = exact || start || close;
        if (!hit) return null;
        hits.add(hit);
        score += (exact ? 3 : start ? 2 : 1) + (r.nameWords.includes(hit) ? 1.5 : 0);
      }
      const named = r.nameWords.filter((w) => hits.has(w)).length / r.nameWords.length;
      // the full name said as is wins, even when it is made of filler words ("The One by Dolce & Gabbana")
      const said = ` ${all.join(" ")} `.includes(` ${r.nameWords.join(" ")} `) ? 1 + r.nameWords.length : 0;
      return { r, score: score + named * 2 + said };
    }).filter(Boolean).sort((a, b) => b.score - a.score || a.r.name.length - b.r.name.length).map((x) => x.r);
  }

  /* How close two scents are, 0 to 1. Two views together: the notes themselves, and the overall character
     (fresh, floral, warm or woody). Notes nearly every perfume has (vanilla, musk) say little about its
     style, so rarer ones count more; and what only one of the two has pulls the score down. */
  const RARE = Object.fromEntries(FAMILIES.map((f) => {
    const all = window.KALITY_PERFUMES ?? [];
    return [f.id, Math.log(1 + all.length / (all.filter((r) => r.families.includes(f.id)).length + 1))];
  }));
  const CHARACTER = {
    fresh: ["citrus", "aquatic", "lavender", "fruits", "tropical"],
    floral: ["rose", "white-flowers", "iris"],
    warm: ["vanilla", "sweet", "amber", "spices", "tobacco"],
    woody: ["woods", "earthy", "oud"],
  };
  const cosine = (a, b) => {
    const size = (v) => Math.hypot(...Object.values(v)) || 1;
    return Object.keys(a).reduce((sum, k) => sum + a[k] * (b[k] ?? 0), 0) / (size(a) * size(b));
  };
  const character = (v) => Object.fromEntries(Object.entries(CHARACTER)
    .map(([k, ids]) => [k, ids.reduce((sum, id) => sum + (v[id] ?? 0), 0)]));
  const scale = (v) => Object.fromEntries(Object.entries(v).map(([id, x]) => [id, x * RARE[id]]));
  // Some products list only accords ("woody, spicy, sweet"): that fits half the world, so it proves less
  const VAGUE = /^(aromatic|green|fresh spicy|warm spicy|spicy|citrus|sweet|woody|woody notes|white flowers|tropical|fruity|fruits|herbal|floral|flowers)$/i;
  const CLEAR = PRODUCTS.map((p) => {
    const notes = p.notes ? LAYERS.flatMap((l) => (p.notes[l] || "").split(",").map((n) => n.trim()).filter(Boolean)) : [];
    return notes.length ? 0.75 + 0.25 * notes.filter((n) => !VAGUE.test(n)).length / notes.length : 0;
  });
  const forHome = (i) => /freshener/i.test(`${PRODUCTS[i].type} ${PRODUCTS[i].name}`);

  function similar(ref) {
    const want = Object.fromEntries(ref.families.map((id, k) => [id, Math.max(1 - k * 0.14, 0.35)]));
    return PROFILE.map((famOf, i) => {
      const has = Object.fromEntries(Object.keys(famOf).map((id) => [id, strength(famOf[id])]));
      const hit = ref.families.filter((id) => has[id]);
      const score = hit.length < 2 ? 0
        : (0.6 * cosine(scale(want), scale(has)) + 0.4 * cosine(character(want), character(has))) * CLEAR[i];
      return { i, hit, score };
    })
      .filter((m) => !ref.have.includes(m.i) && m.score >= 0.5)
      // room sprays come last: the customer asked for something to wear
      .sort((a, b) => forHome(a.i) - forHome(b.i) || b.score - a.score || PRODUCTS[a.i].price - PRODUCTS[b.i].price)
      .slice(0, 6);
  }
  const closeness = (score) => (score >= 0.78 ? "Very similar style" : score >= 0.64 ? "Similar style" : "Some of the same notes");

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
          <h2 class="cz__title" id="czTitle">Find your next scent.</h2>
          <p class="cz__lede">Name a perfume you already love, or tap the notes you like.</p>
        </div>
        <button class="cz__close" data-cz-close aria-label="Close the scent concierge">Close ✕</button>
      </header>
      <div class="cz__body">
        <section class="cz__picker" aria-label="Your taste">
          <div class="cz-like">
            <label class="cz-like__label" for="czLike">A perfume you already love</label>
            <div class="cz-like__box">
              <div class="cz-like__field">
              <input id="czLike" type="text" role="combobox" aria-expanded="false" aria-controls="czLikeList" aria-autocomplete="list"
                placeholder="For example, Light Blue" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" maxlength="140">
              <button class="cz-like__clear" id="czLikeClear" aria-label="Clear the perfume" hidden>✕</button>
              </div>
              <button class="cz-like__go" id="czLikeGo" hidden></button>
              <ul class="cz-like__list" id="czLikeList" role="listbox" aria-label="Perfumes" hidden></ul>
            </div>
            <p class="cz-like__none" id="czLikeNone" role="status"></p>
          </div>
          <div class="cz__presets" role="group" aria-labelledby="czPresets">
            <span id="czPresets">Quick picks</span>
            ${PRESETS.filter((p) => p.ids.some((id) => SHOWN.includes(fam(id)))).map((p, k) => `<button data-preset="${k}">${esc(p.label)}</button>`).join("")}
          </div>
          <div class="cz__grid">
            ${SHOWN.map((f) => `
              <button class="cz-note" data-note="${f.id}" aria-pressed="false" style="--n:${f.color}">
                <span class="cz-note__img"><img src="${window.KALITY_BASE ?? ""}assets/notes/${f.id}.webp" alt="" loading="lazy" decoding="async"><i aria-hidden="true">✓</i></span>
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
  let liked = null; // the perfume the customer named; naming one and picking notes replace each other
  let chosen = false; // false while `liked` is only our best guess from what is typed so far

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

  function card({ i, hit }, k, { pct, label, whyText, also = "" }) {
    const p = PRODUCTS[i];
    return `
        <article class="cz-match" style="--c:${esc(p.color)}; --d:${Math.min(k, 8) * 40}ms">
          <span class="thumb" aria-hidden="true"><img src="${esc(p.image)}" alt=""></span>
          <div class="cz-match__body">
            <p class="cz-match__brand">${esc(p.brand)}</p>
            <h4 class="cz-match__name" id="czm-${i}">${esc(p.name)} <span>${esc([p.type, p.size, { him: "for him", her: "for her" }[p.gender]].filter(Boolean).join(" · "))}</span></h4>
            <div class="cz-match__meter">
              <span aria-hidden="true"><i style="width:${pct}%"></i></span>
              <em>${esc(label)}</em>
            </div>
            ${whyText ? `<p class="cz-match__why">${esc(whyText)}</p>` : ""}
            ${also ? `<p class="cz-match__also">Also: ${esc(also)}</p>` : ""}
            <div class="cz-match__actions">
              <button class="cz-btn cz-btn--light" data-add="${i}" aria-describedby="czm-${i}">Add to bag · ${short(p.price)}</button>
              <button class="cz-btn" data-see="${i}" aria-describedby="czm-${i}">See it on the shelf <b aria-hidden="true">→</b></button>
            </div>
          </div>
        </article>`;
  }

  function renderLiked() {
    const ms = similar(liked);
    const n = ms.length + liked.have.length;
    $("#czCount").textContent = liked.have.length ? `We have ${liked.name}`
      : ms.length ? `In the style of ${liked.name}` : `Nothing close to ${liked.name} today`;
    const shared = (hit) => `Shares ${list(hit.slice(0, 4).map((id) => fam(id).label.toLowerCase()))} with ${liked.name}.`;
    $("#czList").innerHTML = `
      ${liked.notes ? `<p class="cz__about">${esc(liked.name)} by ${esc(liked.brand)}: ${esc(liked.notes)}.</p>` : ""}
      ${liked.have.map((i, k) => card({ i }, k, { pct: 100, label: "The one you love, in stock", whyText: "" })).join("")}
      ${liked.have.length && ms.length ? `<p class="cz__more">In the same style</p>` : ""}
      ${ms.map((m, k) => card(m, k + liked.have.length, { pct: Math.round(m.score * 100), label: closeness(m.score), whyText: shared(m.hit) })).join("")}
      ${n ? "" : `<p class="cz__empty">None of the fragrances in stock today smells close to it. Try the notes you like most in it.</p>`}
      ${ms.length ? `<p class="cz__fine">Matched by scent family and main notes. These are different fragrances, not copies, and other brands' names are used only to compare styles.</p>` : ""}`;
    return n;
  }

  // Only the count is read out as picks change, not the whole list again
  function render({ announce = false } = {}) {
    root.querySelectorAll(".cz-note").forEach((b) => b.setAttribute("aria-pressed", String(picked.has(b.dataset.note))));
    $("#czClear").hidden = picked.size === 0 && !liked;
    $("#czPicked").innerHTML = [...picked].map((id) => `<button data-unpick="${id}" style="--n:${fam(id).color}" aria-label="Remove ${esc(fam(id).label)}">${esc(fam(id).label)} <b aria-hidden="true">×</b></button>`).join("");

    const jump = $("#czJump");
    const go = $("#czLikeGo");
    go.hidden = !liked || chosen;
    $("#czLikeClear").hidden = !$("#czLike").value;
    if (liked) {
      const n = renderLiked();
      go.innerHTML = `${n ? `See ${n} ${n === 1 ? "match" : "matches"}` : "See results"} for ${esc(liked.name)} <span aria-hidden="true">↓</span>`;
      jump.hidden = n === 0 || !chosen; // while typing, the button under the box does this
      jump.innerHTML = `See ${n} ${n === 1 ? "match" : "matches"} <span aria-hidden="true">↓</span>`;
      if (announce) $("#czStatus").textContent = `${$("#czCount").textContent}. ${n} ${n === 1 ? "fragrance" : "fragrances"}`;
      return;
    }
    if (picked.size === 0) {
      $("#czCount").textContent = "Your matches";
      $("#czList").innerHTML = `<p class="cz__empty">Type a perfume you love, or pick a note. We'll show the fragrances on our shelf that are closest, best matches first.</p>`;
      jump.hidden = true;
      if (announce) $("#czStatus").textContent = "Nothing picked";
      return;
    }
    const ms = matches();
    $("#czCount").textContent = `${ms.length} ${ms.length === 1 ? "fragrance matches" : "fragrances match"}`;
    jump.hidden = false;
    jump.innerHTML = `See ${ms.length} ${ms.length === 1 ? "match" : "matches"} <span aria-hidden="true">↓</span>`;
    if (announce) $("#czStatus").textContent = $("#czCount").textContent;
    $("#czList").innerHTML = ms.map(({ i, hit }, k) => {
      const rest = Object.keys(PROFILE[i]).filter((id) => !picked.has(id)).map((id) => fam(id).label);
      const others = rest.length > 5 ? [...rest.slice(0, 4), `${rest.length - 4} more`] : rest;
      return card({ i, hit }, k, {
        pct: Math.round((hit.length / picked.size) * 100),
        label: hit.length < picked.size ? `${hit.length} of ${picked.size} notes` : picked.size === 1 ? "Match" : "All your notes",
        whyText: why(i, hit), also: others.join(", ").toLowerCase(),
      });
    }).join("");
  }

  // Phones: scroll the panel so the results start just under the sticky header
  function toResults() {
    const cz = $(".cz", root);
    const top = cz.scrollTop + $("#czResults").getBoundingClientRect().top - cz.getBoundingClientRect().top - $(".cz__head", root).offsetHeight + 4;
    cz.scrollTo({ top, behavior: reduceMotion ? "auto" : "smooth" });
  }

  /* ---------------- The perfume box: suggestions while typing ---------------- */

  const like = $("#czLike"), likeList = $("#czLikeList"), likeNone = $("#czLikeNone");
  let options = [], active = -1;
  if (!PERFUMES.length) $(".cz-like").hidden = true;

  function showOptions(list) {
    options = list.slice(0, 6);
    active = -1;
    likeList.hidden = !options.length;
    like.setAttribute("aria-expanded", String(options.length > 0));
    like.removeAttribute("aria-activedescendant");
    likeList.innerHTML = options.map((r, k) => `
      <li role="option" id="czo-${k}" data-option="${k}" aria-selected="false"><b>${esc(r.name)}</b> <span>${esc(r.brand)}</span>${r.have.length ? " <em>In stock</em>" : ""}</li>`).join("");
  }
  function moveTo(k) {
    active = (k + options.length) % options.length;
    [...likeList.children].forEach((li, n) => li.setAttribute("aria-selected", String(n === active)));
    like.setAttribute("aria-activedescendant", `czo-${active}`);
    likeList.children[active].scrollIntoView({ block: "nearest" });
  }
  function choose(r) {
    liked = r;
    chosen = true;
    picked.clear();
    like.value = r.name;
    likeNone.textContent = "";
    showOptions([]);
    render({ announce: true });
    if (matchMedia("(max-width: 860px)").matches) { like.blur(); toResults(); }
    else $("#czResults").scrollTop = 0;
  }
  function forget() {
    liked = null;
    chosen = false;
    like.value = "";
    likeNone.textContent = "";
    showOptions([]);
  }
  const unknown = () => { likeNone.textContent = "We don't know that one yet. Check the spelling, or tap the notes you like in it."; };

  like.addEventListener("input", () => {
    likeNone.textContent = "";
    const typed = plain(like.value);
    const found = typed.length > 1 ? findPerfumes(like.value) : [];
    // The matches for the likeliest name show right away; the list is there to pick another one
    const guess = found.length && (typed.length > 2 || plain(found[0].name) === typed) ? found[0] : null;
    if (guess !== liked || chosen) {
      liked = guess;
      chosen = false;
      if (guess) picked.clear();
      render();
      $("#czResults").scrollTop = 0;
    }
    $("#czLikeClear").hidden = !like.value;
    showOptions(found);
    if (!found.length && plain(like.value).length > 3) unknown();
  });
  like.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" && options.length) { e.preventDefault(); moveTo(active + 1); }
    else if (e.key === "ArrowUp" && options.length) { e.preventDefault(); moveTo(active < 0 ? -1 : active - 1); }
    else if (e.key === "Enter" && !e.isComposing) {
      e.preventDefault();
      if (options.length) choose(options[Math.max(active, 0)]);
      else if (plain(like.value) && !liked) unknown();
    }
  });
  like.addEventListener("blur", () => showOptions([]));
  like.addEventListener("focus", () => { if (!chosen && plain(like.value).length > 1) showOptions(findPerfumes(like.value)); });
  likeList.addEventListener("pointerdown", (e) => e.preventDefault()); // keep the box focused until the click lands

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
    const option = attr("data-option");
    if (option != null) return choose(options[+option]);
    if (t.closest("#czLikeGo")) { if (liked) choose(liked); return; }
    if (t.closest("#czLikeClear")) { forget(); render({ announce: true }); like.focus(); return; }
    if (note) { forget(); picked.has(note) ? picked.delete(note) : picked.add(note); return render({ announce: true }); }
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
      forget();
      picked.clear();
      PRESETS[+preset].ids.filter((id) => SHOWN.includes(fam(id))).forEach((id) => picked.add(id));
      render({ announce: true });
      if (matchMedia("(max-width: 860px)").matches) toResults();
      return;
    }
    if (t.closest("#czClear")) {
      forget();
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

  // While open, keys belong to the concierge (store.js listens on window, after this one)
  document.addEventListener("keydown", (e) => {
    if (!isOpen()) return;
    e.stopPropagation();
    if (e.key === "Escape") {
      if (!likeList.hidden) showOptions([]); // first Escape closes the suggestions only
      else closeConcierge();
    }
  });
})();
