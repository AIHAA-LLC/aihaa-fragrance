# KALITY — 3D fragrance shop

An animated storefront for KALITY (kality.us, run by AIHAA LLC): a rainy night street opens into a warm boutique where the real
catalogue sits on a lit shelf wall. Browse with the arrows, scroll, swipe or by clicking a bottle;
the selected product slides forward in focus. Add to the bag, and checkout opens KALITY's Shopify
store with the cart already filled.

- **42 fragrances** in three sections: Designer houses, Arabian perfumery, Everyday favourites
- Real names, sizes, prices, scent notes and photos from KALITY's Shopify store
- Inside you stand back from the lit shelf wall and slide along it (drag, swipe, scroll or the section chips); tap or click a bottle and the camera zooms in on it with its notes and price
- On devices without 3D the whole shelf is shown as a searchable gallery
- **Scent concierge** ("Find your scent"): the customer taps the notes they love, shown as pictures, and the matching fragrances appear as they choose, best matches first, with "See it on the shelf" and "Add to bag". Matching uses each product's listed notes (`js/concierge.js`); the note pictures are in `assets/notes/`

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
Only fragrances with a photo, a price and stock in `data/stock.json` (units at the Doral location in Shopify) are put on the shelf. Update the counts there and re-run the build when stock changes.

## Note on checkout

Checkout uses Shopify's cart link (`/cart/<variant>:<qty>`). It only completes when the products'
inventory is available to the **Online Store** sales channel in Shopify.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | Page shell and shop interface |
| `js/world.js` | The 3D scene (Three.js): street, shelf wall, camera, focus |
| `js/store.js` | Shop logic: browsing, details, grid, bag, checkout |
| `js/catalog.js` | Generated product data |
| `js/concierge.js`, `css/concierge.css` | Scent concierge: note picker and matches |
| `assets/notes/` | Note pictures for the concierge (SVG illustrations) |
| `css/store.css` | Styles |
| `tools/build_catalog.py` | Builds the catalogue and photo cut-outs from the Shopify feed |
