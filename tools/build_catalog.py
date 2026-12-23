"""Build the boutique catalog from KALITY's Shopify product feed.

Reads data/shopify-products.json, data/stock.json and data/raw-photos/, writes:
  assets/products/<handle>.webp  product photo cut out of its white background
  js/catalog.js                  window.AIHAA_CATALOG = {...}

Every curated product with a photo and a price is written; js/stock.js asks the store which of them
can be bought when the page opens. data/stock.json is the fallback for when the store does not answer.
Re-run after refreshing the feed or the stock counts:
  python tools/build_catalog.py
"""
import html
import json
import re
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
FEED = ROOT / "data" / "shopify-products.json"
STOCK = ROOT / "data" / "stock.json"
RAW = ROOT / "data" / "raw-photos"
OUT_IMG = ROOT / "assets" / "products"
OUT_JS = ROOT / "js" / "catalog.js"
STORE_URL = "https://kality.us"
PHOTO_VERSION = 5  # bump when the cut-outs change, so browsers fetch the new photos

# Clear caps fade into the white background and the cut-out loses a bite of them: close gaps up to this
# share of the photo in the outline of these products.
CLOSE_GAPS = {"ariana-grande-cloud-body-mist-236ml-8-fl-oz-fragrance-spray": 0.06}

# Outlines with real gaps (the horse-head cap): do not fill them in.
KEEP_GAPS = {"al-wataniah-qahir-eternal-edp-100-ml"}

# Photos that come with their own studio reflection or shadow under the product: everything below this line
# (x, y in raw-photo pixels, left to right) is thrown away, and the 3D shelf draws its own reflection.
CUT_BELOW = {
    "edp-nv-mango-ice-unisex-3-3-oz": [(0, 1088), (222, 1088), (229, 1104), (320, 1126), (330, 1126), (619, 1111), (650, 1088), (700, 1088),
                                       (772, 1093), (1200, 1127), (1212, 1126), (1349, 1090), (1600, 1090)],
    "nylaa-premium-oriental-odyssey": [(0, 1353), (708, 1353), (818, 1448), (828, 1453), (1046, 1453), (1056, 1448), (1185, 1337), (1191, 1337)],
    "lattafa-ekhtiari-edp-100-ml": [(0, 1380), (64, 1380), (67, 1394), (81, 1403), (106, 1411), (231, 1415), (416, 1413), (618, 1408), (636, 1396),
                                    (650, 1381), (694, 1381)],
}
# Where the product stands, when a bottle and its box (or a turned box) touch the shelf at different heights in
# the photo: same coordinates; a repeated x is a step. js/world.js mirrors each part around its own base.
STANDS_ON = {
    "edp-nv-mango-ice-unisex-3-3-oz": [(0, 1104), (229, 1104), (325, 1126), (650, 1109), (700, 1109), (700, 1093), (772, 1093), (1205, 1127), (1349, 1090), (1600, 1090)],
    "nylaa-premium-oriental-odyssey": [(0, 1353), (700, 1353), (700, 1453), (1191, 1453)],
}
# The stretches (x from, x to) that really touch the shelf: each gets a soft contact shadow.
TOUCHES = {
    "edp-nv-mango-ice-unisex-3-3-oz": [(226, 646), (770, 1351)],
    "nylaa-premium-oriental-odyssey": [(4, 684), (806, 1068)],
}

# Shelf sections, in wall order. Brands inside a section keep this order too.
SECTIONS = [
    ("designer", "Designer houses", ["Lancôme", "Yves Saint Laurent", "Armani", "Ralph Lauren", "Versace", "Ariana Grande"]),
    ("arabian", "Arabian perfumery", ["Rasasi", "Lattafa", "Armaf", "Maison Alhambra", "Al Wataniah", "Le Chameau", "Fragrance World", "Dumont", "VÛRV", "Nylaa"]),
    ("everyday", "Everyday favourites", ["Cuba Original", "New Brand", "NV", "L'Bel"]),
]

# Curated display data, matched on a distinctive part of the Shopify title.
# (match, brand, name, gender, condition)  — size/type/price/notes come from the feed.
CURATED = [
    ("Versace Eros Flame", "Versace", "Eros Flame", "him", None),
    ("Yara Air Freshener", "Lattafa", "Yara Air Freshener", None, None),
    ("Fierce for Men", "Cuba Original", "Fierce", "him", "Unboxed"),
    ("Kismet for Men", "Maison Alhambra", "Kismet", "him", "Damaged box"),
    ("Ekhtiari", "Lattafa", "Ekhtiari", None, None),
    ("Diannah Pour Femme", "VÛRV", "Diannah Pour Femme", "her", None),
    ("MURJAN GHAWI", "Dumont", "Murjan Ghawi", None, None),
    ("Magnum Gold", "Cuba Original", "Magnum Gold", "him", None),
    ("Sheikh Al Shuyukh Supreme", "Lattafa", "Sheikh Al Shuyukh Supreme", None, None),
    ("Club de Nuit Intense Man Body Spray", "Armaf", "Club de Nuit Intense Man", "him", None),
    ("Qahir Eternal", "Al Wataniah", "Qahir Eternal", None, None),
    ("Arabia Haya Crush", "Le Chameau", "Arabia Haya Crush", None, None),
    ("Colosseum", "Fragrance World", "Colosseum", "unisex", None),
    ("Authentic Bold", "Cuba Original", "Authentic Bold", "him", None),
    ("MANGO ICE", "NV", "Mango Ice", "unisex", None),
    ("Silence EDP", "New Brand", "Silence", "her", "Unnumbered"),
    ("New Brand Sport", "New Brand", "Sport", "him", None),
    ("World Champion Blue", "New Brand", "World Champion Blue", "him", None),
    ("New Brand 2 Men", "New Brand", "2 Men", "him", "Unnumbered"),
    ("NEW BRAND EXCEED", "New Brand", "Exceed", "him", None),
    ("La Vie Est Belle Eau de Parfum 100 ml", "Lancôme", "La Vie Est Belle", "her", None),
    ("Cloud Body Mist", "Ariana Grande", "Cloud Body Mist", "her", None),
    ("TOFFEE COFFEE", "Armaf", "Odyssey Toffee Coffee", "unisex", None),
    ("ODYSSEY LIMONI", "Armaf", "Odyssey Limoni", "him", None),
    ("Miracle Eau de Parfum 100 ml", "Lancôme", "Miracle", "her", None),
    ("Miracle Eau de Parfum 50 ml", "Lancôme", "Miracle", "her", None),
    ("Polo Blue", "Ralph Lauren", "Polo Blue", "him", None),
    ("L’Homme Eau de Toilette 200 ml", "Yves Saint Laurent", "L'Homme", "him", None),
    ("La Nuit De L’Homme", "Yves Saint Laurent", "La Nuit de L'Homme", "him", None),
    ("Stronger With You Intensely", "Armani", "Stronger With You Intensely", "him", None),
    ("Intensément", "Lancôme", "La Vie Est Belle Intensément", "her", None),
    ("Soleil Cristal", "Lancôme", "La Vie Est Belle Soleil Cristal", "her", None),
    ("Idôle Aura Eau de Parfum 3.4", "Lancôme", "Idôle Aura", "her", None),
    ("Idôle Aura Eau de Parfum 1.7", "Lancôme", "Idôle Aura", "her", None),
    ("La Vie Est Belle Eau de Parfum 150", "Lancôme", "La Vie Est Belle", "her", None),
    ("Mandarin Sky", "Armaf", "Odyssey Mandarin Sky", "him", "Limited edition"),
    ("Hawas Eclat", "Rasasi", "Hawas Éclat", "her", None),
    ("Hawas Diva", "Rasasi", "Hawas Diva", "her", None),
    ("Hawas Kobra", "Rasasi", "Hawas Kobra", "him", None),
    ("Hawas Malibu", "Rasasi", "Hawas Malibu", "him", None),
    ("HAWAS ICE", "Rasasi", "Hawas Ice", "him", None),
    ("Nylaa Premium Oriental Odyssey", "Nylaa", "Oriental Odyssey", "unisex", None),
]

TYPES = [
    (r"air freshener", "Air freshener"),
    (r"body mist", "Body mist"),
    (r"body spray", "Body spray"),
    (r"\bedp\b|eau de parfum", "Eau de parfum"),
    (r"\bedt\b|eau de toilette", "Eau de toilette"),
    (r"\bparfum\b", "Parfum"),
]


def plain(h):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", h or ""))).strip()


def size_of(title):
    ml = re.search(r"(\d+(?:[.,]\d+)?)\s*ml\b", title, re.I)
    oz = re.search(r"(\d+(?:[.,]\d+)?)\s*(?:fl\.?\s*)?oz\b", title, re.I)
    if ml:
        return f"{ml.group(1)} ml"
    if oz:
        return f"{oz.group(1)} oz"
    m = re.search(r"\b(3\.[34])\b", title)  # "MURJAN GHAWI 3.4 EDP"
    return f"{m.group(1)} oz" if m else ""


def type_of(title):
    for pat, label in TYPES:
        if re.search(pat, title, re.I):
            return label
    return ""


def tidy_notes(s):
    import unicodedata
    s = "".join(ch for ch in (s or "") if unicodedata.category(ch) not in ("So", "Sk", "Cs", "Co"))
    # Descriptions often run straight from the base notes into marketing copy: cut there.
    s = re.split(r"(?<=[a-z])\s+(?:A|An|Wear|Powerful|Bright|Elegant|Fresh|Warm|Perfect|Ideal)\b", s, maxsplit=1)[0]
    s = re.sub(r"\s+", " ", s).strip(" .;:-–•,")
    s = re.sub(r"\s+and\s+", ", ", s)
    s = re.sub(r"\s*,\s*", ", ", s)
    s = re.sub(r"(?:,\s*)+,", ",", s).strip(" ,")
    return s[:90].rsplit(",", 1)[0] if len(s) > 90 else s


def notes_of(d):
    stop_heart = r"(?=[\s;.\-•]*(?:-\s*)?(?:middle|heart)\b)"
    stop_base = r"(?=[\s;.\-•]*(?:-\s*)?base\b)"
    top = re.search(r"\btop(?:\s+notes?)?(?:\s+(?:are|is))?\s*[:\-–]?\s*(.+?)" + stop_heart, d, re.I)
    heart = re.search(r"\b(?:middle|heart)(?:\s+notes?)?(?:\s*\([^)]*\))?(?:\s+(?:are|is))?\s*[:\-–]?\s*(.+?)" + stop_base, d, re.I)
    base = re.search(r"\bbase(?:\s+notes?)?(?:\s+(?:are|is))?\s*[:\-–]?\s*(.+?)(?:\.\s|\.$|•|$)", d, re.I)
    if not (top and heart and base):
        return None
    out = {"top": tidy_notes(top.group(1)), "heart": tidy_notes(heart.group(1)), "base": tidy_notes(base.group(1))}
    # Reject captures that are clearly prose rather than a list of notes
    prose = re.compile(r"^(?:that|creating|which|with|and|it)\b|\b(?:the|adds|reveals|works|occasions)\b", re.I)
    if any(not v or len(v) > 94 or prose.search(v) for v in out.values()):
        return None
    return out


def blurb_of(d, title, notes):
    # Drop a leading repeat of the title, then keep the first sentence or two.
    words = title.split()
    for n in range(len(words), 3, -1):
        head = " ".join(words[:n])
        if d.lower().startswith(head.lower()):
            d = d[len(head):].strip(" –-")
            break
    if notes and re.match(r"(?i)\s*(top|scent profile|•|-)", d):
        return ""
    d = re.sub(r"^(?:Product Description|Scent profile)\s*", "", d, flags=re.I)
    d = re.sub(r"\s+([,.!?])", r"\1", d)
    sentences = re.split(r"(?<=[.!?])\s+", d)
    out = ""
    for s in sentences:
        if re.search(r"(?i)\b(top|middle|heart|base) notes?\b", s):
            break
        if len(out) + len(s) > 230:
            break
        out = f"{out} {s}".strip()
    return out


def save_cutout(rgba, dst: Path, k0, stands, touches):
    """Crop a cut-out photo, save it with its lighter copy; returns (size, accent colour, where it stands)."""
    alpha = rgba.getchannel("A")
    w, h = rgba.size
    S = max(w, h)
    bbox = alpha.point(lambda v: 255 if v > 24 else 0).getbbox() or (0, 0, w, h)
    pad = max(6, S // 150)
    bbox = (max(0, bbox[0] - pad), max(0, bbox[1] - pad), min(w, bbox[2] + pad), min(h, bbox[3] + pad))
    rgba = rgba.crop(bbox)
    # Lighter encoding with a size budget: busy textures (glitter, foil) step down in quality
    for q in (82, 76, 70):
        rgba.save(dst, "WEBP", quality=q, alpha_quality=80, method=6)
        if dst.stat().st_size <= 90_000:
            break
    # Phones and tablets get a lighter copy, 1024 px on the long side (js/world.js picks it on touch
    # screens): enough for the close-up on a phone, half the download and GPU upload
    small = dst.parent / "m" / dst.name
    small.parent.mkdir(exist_ok=True)
    m = rgba.copy()
    m.thumbnail((1024, 1024), Image.LANCZOS)
    for q in (82, 76, 70):
        m.save(small, "WEBP", quality=q, alpha_quality=80, method=6)
        if small.stat().st_size <= 60_000:
            break

    # Accent colour: average of saturated product pixels
    small = rgba.copy()
    small.thumbnail((80, 80))
    acc, n = [0, 0, 0], 0
    for r, g, b, a in (small.get_flattened_data() if hasattr(small, 'get_flattened_data') else small.getdata()):
        if a < 200:
            continue
        mx, mn = max(r, g, b), min(r, g, b)
        if mx - mn < 40 or mx < 60:
            continue
        acc[0] += r; acc[1] += g; acc[2] += b; n += 1
    if n < 12:
        color = "#d9cbb8"
    else:
        r, g, b = (c / n for c in acc)
        # lift toward a pleasant, bright UI accent
        m = max(r, g, b) or 1
        k = 235 / m
        color = "#%02x%02x%02x" % tuple(int(min(255, c * k)) for c in (r, g, b))
    stand = None
    if stands:
        bw, bh = rgba.size
        stand = [[round((x * k0 - bbox[0]) / bw, 4), round(max(0, bbox[1] + bh - y * k0) / bh, 4)] for x, y in stands]
        stand = {"line": stand, "touch": [[round((x * k0 - bbox[0]) / bw, 4) for x in t] for t in touches]}
    return rgba.size, color, stand


def cutout(src: Path, dst: Path, close=0.0, fill=True, below=None, stands=None, touches=()):
    """Remove the white studio background (connected to the border), feather the edge, crop.

    Photos are kept up to 1600 px (never enlarged) so they stay sharp on 2x and 3x phone screens."""
    im = Image.open(src)
    full = im.width
    if im.mode == "RGBA":  # cut out by hand already (a white bottle, a tassel, a busy background): keep its own outline
        im.thumbnail((1600, 1600), Image.LANCZOS)
        return save_cutout(im, dst, im.width / full, stands, touches)
    im = im.convert("RGB")
    im.thumbnail((1600, 1600))
    w, h = im.size
    k0 = w / full
    line = lambda pts: np.interp(np.arange(w) + 0.5, [x * k0 for x, _ in pts], [y * k0 for _, y in pts])
    floor = np.arange(h)[:, None] + 0.5 > line(below)[None, :] if below else None
    S = max(w, h)  # edge widths below scale with the photo
    px = im.load()

    def is_bg(x, y):
        r, g, b = px[x, y]
        return min(r, g, b) > 236 and max(r, g, b) - min(r, g, b) < 14

    mask = bytearray(w * h)  # 1 = background
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if is_bg(x, y) and not mask[y * w + x]:
                mask[y * w + x] = 1
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if is_bg(x, y) and not mask[y * w + x]:
                mask[y * w + x] = 1
                q.append((x, y))
    while q:
        x, y = q.popleft()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not mask[ny * w + nx] and is_bg(nx, ny):
                mask[ny * w + nx] = 1
                q.append((nx, ny))
    fg = np.frombuffer(bytes(mask), dtype=np.uint8).reshape(h, w) == 0
    if floor is not None:
        fg = fg & ~floor
    if close:
        k = int(S * close) | 1
        room = k  # margin, so the closing does not stick to the photo's edge
        big = Image.fromarray((np.pad(fg, room) * 255).astype(np.uint8), "L")
        big = big.filter(ImageFilter.MaxFilter(k)).filter(ImageFilter.MinFilter(k))
        fg = np.asarray(big)[room:-room, room:-room] > 127
    # Fill holes inside the silhouette (pale glass the flood fill leaked into):
    # the orthogonal hull, rows AND columns, so the gap between a bottle and its box stays open.
    rows = np.zeros_like(fg)
    for y in np.nonzero(fg.any(1))[0]:
        xs = np.nonzero(fg[y])[0]
        rows[y, xs[0]:xs[-1] + 1] = True
    cols = np.zeros_like(fg)
    for x in np.nonzero(fg.any(0))[0]:
        ys = np.nonzero(fg[:, x])[0]
        cols[ys[0]:ys[-1] + 1, x] = True
    hull = rows & cols
    if fill and (hull & ~fg).sum() < 0.12 * fg.sum():
        fg = hull
    if floor is not None:
        fg = fg & ~floor
    # Studio floors leave a pale "foot" under the product, wider than the product itself (Yara):
    # in the lowest rows, keep only what lies within the width the product has just above them.
    ys = np.nonzero(fg.any(1))[0]
    if len(ys):
        top, bot = ys[0], ys[-1]
        ref = bot - max(3, int((bot - top) * 0.07))
        xs = np.nonzero(fg[ref])[0]
        if len(xs):
            m = max(2, S // 400)
            fg[ref + 1:bot + 1, :max(0, xs[0] - m)] = False
            fg[ref + 1:bot + 1, xs[-1] + m + 1:] = False
    alpha = Image.fromarray((fg * 255).astype(np.uint8), "L")
    alpha = alpha.filter(ImageFilter.MinFilter(3 if S < 1200 else 5)).filter(ImageFilter.GaussianBlur(1.1 * max(1, S / 900)))
    # The edge pixels still carry some of the white background, which shows as a light rim on the
    # dark shelf: give the edge band the colour of the product just inside it instead.
    r = max(2, S // 400)
    inner = Image.fromarray((fg * 255).astype(np.uint8), "L").filter(ImageFilter.MinFilter(2 * r + 3))
    inner_a = np.asarray(inner, dtype=np.float32) / 255
    rgb = np.asarray(im, dtype=np.float32)
    num = Image.fromarray((rgb * inner_a[..., None]).astype(np.uint8), "RGB").filter(ImageFilter.GaussianBlur(r * 2))
    den = np.asarray(inner.filter(ImageFilter.GaussianBlur(r * 2)), dtype=np.float32)[..., None] / 255
    fill = np.asarray(num, dtype=np.float32) / np.maximum(den, 1e-3)
    band = (inner_a < 0.5)[..., None] & (den > 0.02)
    rgb = np.where(band, np.clip(fill, 0, 255), rgb)
    rgba = Image.fromarray(rgb.astype(np.uint8), "RGB")
    rgba.putalpha(alpha)
    return save_cutout(rgba, dst, k0, stands, touches)


def main():
    feed = json.loads(FEED.read_text(encoding="utf-8"))["products"]
    stock = json.loads(STOCK.read_text(encoding="utf-8"))["stock"]
    OUT_IMG.mkdir(parents=True, exist_ok=True)
    items, skipped = [], []
    for p in feed:
        title = p["title"]
        cur = next((c for c in CURATED if c[0].lower() in title.lower()), None)
        if not cur or not p["images"]:
            continue
        match, brand, name, gender, condition = cur
        v = p["variants"][0]
        price = float(v["price"])
        if price <= 0:
            skipped.append(f"{title} (price $0)")
            continue
        d = plain(p["body_html"])
        notes = notes_of(d)
        raw = RAW / f"{p['handle']}.img"
        (iw, ih), color, stand = cutout(raw, OUT_IMG / f"{p['handle']}.webp", CLOSE_GAPS.get(p["handle"], 0), p["handle"] not in KEEP_GAPS,
                                         CUT_BELOW.get(p["handle"]), STANDS_ON.get(p["handle"]), TOUCHES.get(p["handle"], ()))
        section = next(s[0] for s in SECTIONS if brand in s[2])
        items.append({
            "id": p["handle"],
            "variantId": v["id"],
            "brand": brand,
            "name": name,
            "size": size_of(title),
            "type": type_of(title),
            "gender": gender,
            "condition": condition,
            "price": price,
            "stock": stock.get(p["handle"], 0),
            "compareAt": float(v["compare_at_price"]) if v.get("compare_at_price") else None,
            "notes": notes,
            "blurb": blurb_of(d, title, notes),
            "image": f"assets/products/{p['handle']}.webp?v={PHOTO_VERSION}",
            "aspect": round(iw / ih, 4),
            "color": color,
            **({"stand": stand} if stand else {}),
            "section": section,
            "url": f"{STORE_URL}/products/{p['handle']}",
            "title": title,
        })

    order = {b: (si, bi) for si, s in enumerate(SECTIONS) for bi, b in enumerate(s[2])}
    items.sort(key=lambda it: (order[it["brand"]], it["name"], it["price"]))
    catalog = {
        "store": STORE_URL,
        "sections": [{"id": s[0], "title": s[1]} for s in SECTIONS],
        "products": items,
    }
    OUT_JS.write_text(
        "/* Generated by tools/build_catalog.py from KALITY's Shopify feed. Do not edit by hand. */\n"
        "window.AIHAA_CATALOG = " + json.dumps(catalog, ensure_ascii=False, indent=1) + ";\n",
        encoding="utf-8",
    )
    print(f"{len(items)} products written; skipped: {skipped}")
    for it in items:
        n = it["notes"]
        print(f"- [{it['section'][:4]}] {it['brand']} | {it['name']} | {it['size']} | {it['type']} | ${it['price']} | {it['color']} | notes={'Y' if n else '-'} | blurb={it['blurb'][:60]!r}")


if __name__ == "__main__":
    main()
