/* KALITY — live stock. Before the shop starts, asks the Shopify store which fragrances can be bought
   right now and keeps only those on the shelf, with their current price. Then it runs the scripts
   listed in data-load, in order. A "module:" entry (the 3D) starts at once, in parallel with the stock
   check, and waits for window.KALITY_SHOP, which settles once the stock is known and the other scripts ran.
   If the store doesn't answer in time, the shelf falls back to the stock counted at build time. */
(() => {
  "use strict";

  const me = document.currentScript;
  const base = me.src.replace(/js\/stock\.js.*$/, "");
  const CATALOG = window.AIHAA_CATALOG;
  const store = CATALOG.store.replace(/\/$/, "");
  const WAIT_MS = 4000;

  // /products/<handle>.js is small and allows cross-origin reads; one request per fragrance, in parallel
  const product = (handle) =>
    fetch(`${store}/products/${handle}.js`, { credentials: "omit" }).then((r) => (r.ok ? r.json() : null));

  const live = Promise.all(CATALOG.products.map((p) => product(p.id).catch(() => undefined)));
  const late = new Promise((resolve) => setTimeout(resolve, WAIT_MS, null));

  const atBuild = () => CATALOG.products.filter((p) => p.stock > 0);

  const entries = (me.dataset.load || "").split(/\s+/).filter(Boolean);
  const add = (entry) => new Promise((resolve) => {
    const s = document.createElement("script");
    if (entry.startsWith("module:")) s.type = "module";
    s.src = base + entry.replace(/^module:/, "");
    s.onload = s.onerror = resolve;
    document.body.appendChild(s);
  });
  let shopReady;
  window.KALITY_SHOP = new Promise((resolve) => { shopReady = resolve; });
  entries.filter((e) => e.startsWith("module:")).forEach(add);
  // the other scripts download now, alongside the stock check, and run once it's done
  entries.filter((e) => !e.startsWith("module:")).forEach((entry) => {
    const l = document.createElement("link");
    l.rel = "preload";
    l.as = "script";
    l.href = base + entry;
    document.head.appendChild(l);
  });

  Promise.race([live, late])
    .then((answers) => {
      // No answer in time, or a network error on any request: we can't tell, so use the build-time stock
      if (!answers || answers.includes(undefined)) return atBuild();
      const kept = CATALOG.products.filter((p, i) => {
        const v = answers[i]?.variants.find((x) => x.id === p.variantId); // null answer: product gone from the store
        if (!v?.available) return false;
        p.price = v.price / 100; // the .js endpoint gives cents
        p.compareAt = v.compare_at_price > v.price ? v.compare_at_price / 100 : null;
        return true;
      });
      return kept.length ? kept : atBuild(); // an empty shop would mean something is off on the store's side
    })
    .then((products) => {
      CATALOG.products = products;
    })
    .finally(async () => {
      for (const entry of entries.filter((e) => !e.startsWith("module:"))) await add(entry);
      shopReady();
    });
})();
