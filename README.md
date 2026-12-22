# KALITY — 3D fragrance shop

An animated storefront for KALITY (kality.us, run by AIHAA LLC): a rainy night street opens into a warm boutique where the real
catalogue sits on a lit shelf wall. Browse with the arrows, scroll, swipe or by clicking a bottle;
the selected product slides forward in focus. Add to the bag, and checkout opens KALITY's Shopify
store with the cart already filled.

- **Only what is in stock**: when the page opens, `js/stock.js` asks the store which fragrances can be bought right now and puts only those on the shelf, with today's price
- Up to 42 fragrances in three sections: Designer houses, Arabian perfumery, Everyday favourites
- Real names, sizes, prices, scent notes and photos from KALITY's Shopify store
- Inside you stand back from the lit shelf wall and slide along it (drag, swipe, scroll or the section chips); tap or click a bottle and the camera zooms in on it with its notes and price
- On devices without 3D the whole shelf is shown as a searchable gallery
- **Scent concierge** ("Find your scent"): the customer taps the notes they love, shown as pictures, and the matching fragrances appear as they choose, best matches first, with "See it on the shelf" and "Add to bag". Matching uses each product's listed notes (`js/concierge.js`); the note pictures are in `assets/notes/`. Or they type a perfume they already love ("Light Blue") and see what we have in that style: `js/perfumes.js` lists the well-known perfumes with their scent families, one per line

## Run it locally

It's a static site, no build step. Serve the folder with any web server, for example:

```
python -m http.server 5173
```

then open http://localhost:5173/.

## Refresh the products

The catalogue is generated from the Shopify store's public product feed:

1. Save `https://kality.us/products.json?limit=250` (all pages) into `data/shopify-products.json`
   and the main photos into `data/raw-photos/`.
2. Run `python tools/build_catalog.py` (needs Pillow and NumPy).

It writes `js/catalog.js` and the cut-out photos in `assets/products/`.
Every curated fragrance with a photo and a price is written to the catalogue. Which of them appear is decided live, in the visitor's browser, by `js/stock.js`: it reads `kality.us/products/<handle>.js` for each one and keeps those Shopify marks as available. If the store does not answer within 4 seconds, the shelf uses the counts in `data/stock.json` instead (units at the Doral location, read 2026-12-04).
Re-run the build only to add or remove fragrances or to refresh notes and photos, not for stock.

## Note on checkout

Since 2026-12-19 this is the kality.us homepage (theme "KALITY 3D", `shopify/`). There the bag is
Shopify's own cart (`/cart/update.js`), so it matches the cart page and checkout. On GitHub Pages,
checkout uses Shopify's cart link (`/cart/<variant>:<qty>`) instead.

The theme loads this repo's CSS, JS and photos from GitHub Pages, so **a push to main changes the live
homepage**: test locally first. After editing `index.html`, run `python tools/build_shopify.py` and paste
`shopify/layout/kality-3d.liquid` into the theme's code editor.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | Page shell and shop interface |
| `js/world.js` | The 3D scene (Three.js): street, shelf wall, camera, focus |
| `js/store.js` | Shop logic: browsing, details, grid, bag, checkout |
| `js/catalog.js` | Generated product data |
| `js/concierge.js`, `css/concierge.css` | Scent concierge: note picker and matches |
| `assets/notes/` | Note photos for the concierge (WebP, CC0; sources in `SOURCES.md`). The older SVG drawings are no longer used |
| `assets/brand/` | Site icons and the picture shown when the link is shared |
| `css/store.css` | Styles |
| `tools/build_catalog.py` | Builds the catalogue and photo cut-outs from the Shopify feed |
