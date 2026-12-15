# Free photos for an episode, with fallback sources.
#   python3 photos.py search "<query>" [--n 8]   -> photos/cand/*.jpg + photos/candidates.json (+ photos/contact.jpg to look at)
#   python3 photos.py person "<Name>" [--n 4]     -> portrait of a named public figure (Wikidata main image -> Commons; fallback Wikipedia lead image, then Commons/Openverse search)
#   python3 photos.py take <cand-id> <slug>      -> photos/<slug>.jpg + entry in photos/credits.json
# Sources, in this order (first one that answers wins; all failures are logged with the reason):
#   1. Wikimedia Commons API (honours Retry-After on HTTP 429, up to 3 tries)
#   2. Openverse (api.openverse.org; CC images from Flickr, Wikimedia and others; only licences that allow commercial use + modification)
#   3. NASA Image Library (images-api.nasa.gov / images-assets.nasa.gov; public domain; space, Earth, weather, aerospace)
# Only PD / CC0 / CC BY / CC BY-SA. Never NC/ND. Always LOOK at the contact sheet. People/logos only under the rules in SKILL.md Stage 1b; never damage/victims/weapons.
import sys, os, json, re, time, subprocess, urllib.parse, html

UA = "DieWeltIn30/1.0 (https://github.com/jokicAI/DieWeltIn30)"
DIR = "photos"; CAND = f"{DIR}/cand"; os.makedirs(CAND, exist_ok=True)
LOG = []

T0 = time.time(); BUDGET = int(os.environ.get("PHOTO_BUDGET", "240"))   # seconds for the whole search
def get(url, out=None, tries=2, max_wait=25):
    """curl with Retry-After handling. Returns (status, body-bytes or None)."""
    hdr = f"{CAND}/.hdr"; code = 0
    for k in range(tries):
        if time.time() - T0 > BUDGET: LOG.append("time budget used up"); return 0, None
        tmp = out or f"{CAND}/.body"
        r = subprocess.run(["curl", "-s", "-L", "-m", "40", "-A", UA, "-D", hdr, "-o", tmp, "-w", "%{http_code}", url], capture_output=True, text=True)
        code = int(r.stdout.strip() or 0)
        body = open(tmp, "rb").read() if out is None and os.path.exists(tmp) else None
        if code == 429 and k < tries - 1:
            h = open(hdr, encoding="latin-1").read() if os.path.exists(hdr) else ""
            ra = re.findall(r"(?im)^retry-after:\s*(\d+)", h); w = min(max_wait, int(ra[-1]) if ra else 20 * (k + 1))
            LOG.append(f"429 from {urllib.parse.urlparse(url).netloc}, waiting {w}s"); time.sleep(w + 1); continue
        return code, body
    return code, None

def strip(s): return html.unescape(re.sub(r"<[^>]+>", "", s or "")).strip()
OK_LIC = re.compile(r"^(public domain|pd|cc0|cc[- ]by(-sa)?( \d\.\d)?|cc by(-sa)? \d\.\d)", re.I)

def commons(q, n):
    url = ("https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=%d&gsrsearch=%s"
           "&prop=imageinfo&iiprop=url|extmetadata|size|mime&iiurlwidth=1280&format=json") % (n * 2, urllib.parse.quote(q + " filetype:bitmap"))
    for k in range(3):
        code, body = get(url)
        if code != 200: LOG.append(f"commons: HTTP {code}"); return []
        js = json.loads(body)
        if "error" not in js: break
        LOG.append(f"commons: {js['error'].get('code')}"); time.sleep(15)
    else: return []
    out = []
    for p in js.get("query", {}).get("pages", {}).values():
        ii = p["imageinfo"][0]; m = ii.get("extmetadata", {}); lic = m.get("LicenseShortName", {}).get("value", "")
        if ii.get("mime") not in ("image/jpeg", "image/png") or not OK_LIC.match(lic) or re.search(r"\bNC\b|\bND\b", lic): continue
        out.append({"src": "commons", "title": p["title"][5:], "author": strip(m.get("Artist", {}).get("value", "")) or "unbekannt",
                    "license": lic, "source": ii["descriptionurl"], "dl": ii.get("thumburl") or ii["url"], "dl2": ii["url"] if ii.get("size", 0) < 30e6 else None, "w": ii["width"], "h": ii["height"]})
    return out[:n]

LIC = {"by": "CC BY", "by-sa": "CC BY-SA", "cc0": "CC0", "pdm": "Public Domain"}
def openverse(q, n):
    url = "https://api.openverse.org/v1/images/?q=%s&license_type=commercial,modification&page_size=%d&mature=false" % (urllib.parse.quote(q), n)
    code, body = get(url)
    if code != 200: LOG.append(f"openverse: HTTP {code}"); return []
    out = []
    for r in json.loads(body).get("results", []):
        if r.get("license") not in LIC: continue
        lic = LIC[r["license"]] + (" " + r["license_version"] if r.get("license_version") and r["license"] not in ("cc0", "pdm") else "")
        out.append({"src": "openverse/" + (r.get("source") or "?"), "title": r.get("title") or "", "author": r.get("creator") or "unbekannt",
                    "license": lic, "source": r.get("foreign_landing_url") or r.get("url"),
                    "dl": f"https://api.openverse.org/v1/images/{r['id']}/thumb/?full_size=true", "dl2": r.get("url"),
                    "w": r.get("width") or 0, "h": r.get("height") or 0})
    return out

def nasa(q, n):
    code, body = get("https://images-api.nasa.gov/search?media_type=image&q=" + urllib.parse.quote(q))
    if code != 200: LOG.append(f"nasa: HTTP {code}"); return []
    out = []
    for it in json.loads(body).get("collection", {}).get("items", [])[:n]:
        d = it["data"][0]; nid = d["nasa_id"]
        out.append({"src": "nasa", "title": d.get("title", ""), "author": "NASA" + (" / " + d["photographer"] if d.get("photographer") else ""),
                    "license": "Public Domain (NASA)", "source": f"https://images.nasa.gov/details/{urllib.parse.quote(nid)}",
                    "dl": f"https://images-assets.nasa.gov/image/{urllib.parse.quote(nid)}/{urllib.parse.quote(nid)}~medium.jpg", "w": 0, "h": 0})
    return out

def commons_file(title):
    """licence + author + URLs for one Commons file title ('File:...' or bare)."""
    t = title if title.lower().startswith("file:") else "File:" + title
    url = ("https://commons.wikimedia.org/w/api.php?action=query&titles=%s&prop=imageinfo&iiprop=url|extmetadata|size|mime&iiurlwidth=1280&format=json") % urllib.parse.quote(t)
    code, body = get(url, tries=3)
    if code != 200: LOG.append(f"commons file: HTTP {code}"); return None
    for p in json.loads(body).get("query", {}).get("pages", {}).values():
        if "imageinfo" not in p: continue
        ii = p["imageinfo"][0]; m = ii.get("extmetadata", {}); lic = m.get("LicenseShortName", {}).get("value", "")
        if not OK_LIC.match(lic) or re.search(r"\bNC\b|\bND\b", lic): LOG.append(f"commons file: licence '{lic}' not allowed"); return None
        return {"src": "commons", "title": p["title"][5:], "author": strip(m.get("Artist", {}).get("value", "")) or "unbekannt", "license": lic,
                "source": ii["descriptionurl"], "dl": ii.get("thumburl") or ii["url"], "dl2": ii["url"] if ii.get("size", 0) < 30e6 else None, "w": ii["width"], "h": ii["height"]}
    return None

def wikidata_images(name):
    """Commons file names from Wikidata P18 (main image) for the best-matching person."""
    code, body = get("https://www.wikidata.org/w/api.php?action=wbsearchentities&type=item&limit=3&format=json&language=de&uselang=de&search=" + urllib.parse.quote(name))
    if code != 200: LOG.append(f"wikidata: HTTP {code}"); return []
    files = []
    for hit in json.loads(body).get("search", []):
        code, b2 = get("https://www.wikidata.org/w/api.php?action=wbgetclaims&property=P18&format=json&entity=" + hit["id"])
        if code != 200: continue
        for c in json.loads(b2).get("claims", {}).get("P18", []):
            v = c.get("mainsnak", {}).get("datavalue", {}).get("value")
            if v: files.append(v)
        if files: LOG.append(f"wikidata: {hit['id']} {hit.get('label','')} ({hit.get('description','')[:40]})"); break
    return files

def wikipedia_image(name):
    for lang in ("de", "en"):
        code, body = get(f"https://{lang}.wikipedia.org/api/rest_v1/page/summary/" + urllib.parse.quote(name.replace(" ", "_")))
        if code != 200: LOG.append(f"{lang}.wikipedia: HTTP {code}"); continue
        src = (json.loads(body).get("originalimage") or {}).get("source", "")
        m = re.search(r"/commons/(?:thumb/)?[0-9a-f]/[0-9a-f]{2}/([^/]+)", src)
        if m: return [urllib.parse.unquote(m.group(1))]   # only Commons-hosted (free) lead images; local non-free files are skipped
    return []

def person(name, n=4):
    """Portrait of a named public figure. Wikidata main image first (normally an official, freely licensed portrait)."""
    cands = []
    for fn in (wikidata_images, wikipedia_image):
        try: files = fn(name)
        except Exception as e: LOG.append(f"{fn.__name__}: {e}"); files = []
        for f in files[:n]:
            c = commons_file(f)
            if c: cands.append(c)
        if cands: break
    if not cands:  # last resort: plain search
        LOG.append("person: no main image, falling back to search"); return search(name + " portrait", n)
    return finish(cands)

def is_img(p):
    try:
        with open(p, "rb") as f: h = f.read(4)
        return h[:3] == b"\xff\xd8\xff" or h == b"\x89PNG"
    except OSError: return False

def search(q, n=8):
    cands = []
    for name, fn in (("commons", commons), ("openverse", openverse), ("nasa", nasa)):
        if name == "nasa" and cands: break           # NASA only as last resort
        try: got = fn(q, n)
        except Exception as e: LOG.append(f"{name}: {e}"); got = []
        ok = []
        for c in got:
            if time.time() - T0 > BUDGET: break
            i = len(cands) + len(ok); p = f"{CAND}/c{i}.jpg"
            for u in (c["dl"], c.get("dl2")):
                if not u: continue
                code, _ = get(u, out=p)
                if code == 200 and is_img(p): break
            if is_img(p): c["id"] = f"c{i}"; c["file"] = p; ok.append(c)
            else: LOG.append(f"{name}: download failed for {c['title'][:40]}")
        LOG.append(f"{name}: {len(ok)} photos"); cands += ok
        if len(cands) >= 3: break
    finish(cands, downloaded=True)

def finish(cands, downloaded=False):
    if not downloaded:
        ok = []
        for c in cands:
            i = len(ok); p = f"{CAND}/c{i}.jpg"
            for u in (c["dl"], c.get("dl2")):
                if not u: continue
                code, _ = get(u, out=p, tries=3, max_wait=30)   # upload.wikimedia.org often answers 429 at first
                if code == 200 and is_img(p): break
            if is_img(p): c["id"] = f"c{i}"; c["file"] = p; ok.append(c)
            else: LOG.append(f"download failed for {c['title'][:40]}")
            if len(ok) >= 2: break   # two portraits are plenty
        cands = ok
    json.dump(cands, open(f"{DIR}/candidates.json", "w"), ensure_ascii=False, indent=1)
    if cands:
        from PIL import Image, ImageDraw
        th = 360; ims = []
        for c in cands:
            im = Image.open(c["file"]).convert("RGB"); im.thumbnail((th * 2, th)); ims.append((c, im))
        Wt = sum(im.width + 10 for _, im in ims); S = Image.new("RGB", (max(Wt, 400), th + 30), "black"); d = ImageDraw.Draw(S); x = 0
        for c, im in ims: S.paste(im, (x, 30)); d.text((x + 4, 6), f"{c['id']} {c['src']} {c['license']}", fill="white"); x += im.width + 10
        S.save(f"{DIR}/contact.jpg", quality=85)
    for c in cands: print(f"{c['id']}\t{c['src']}\t{c['license']}\t{c['author'][:40]}\t{c['title'][:60]}")
    print("LOG:", " | ".join(LOG))
    if not cands: print("NO PHOTOS: carry on with the painted location backgrounds and say so in the report."); sys.exit(2)

def take(cid, slug):
    cands = {c["id"]: c for c in json.load(open(f"{DIR}/candidates.json"))}; c = cands[cid]
    from PIL import Image
    im = Image.open(c["file"]).convert("RGB"); im.thumbnail((1600, 1600)); im.save(f"{DIR}/{slug}.jpg", quality=90)
    cp = f"{DIR}/credits.json"; cr = json.load(open(cp)) if os.path.exists(cp) else []
    cr = [x for x in cr if x["file"] != f"{DIR}/{slug}.jpg"] + [{"file": f"{DIR}/{slug}.jpg", "author": c["author"], "license": c["license"], "source": c["source"], "via": c["src"], "title": c["title"]}]
    json.dump(cr, open(cp, "w"), ensure_ascii=False, indent=1)
    short = c["author"].split(",")[0][:24]
    print(f"{slug}.jpg  credit: \"Foto: {short}, {c['license']}\"  ({c['source']})")

if __name__ == "__main__":
    if len(sys.argv) >= 3 and sys.argv[1] == "person": person(sys.argv[2], int(sys.argv[sys.argv.index("--n") + 1]) if "--n" in sys.argv else 4)
    elif len(sys.argv) >= 3 and sys.argv[1] == "search": search(sys.argv[2], int(sys.argv[sys.argv.index("--n") + 1]) if "--n" in sys.argv else 8)
    elif len(sys.argv) == 4 and sys.argv[1] == "take": take(sys.argv[2], sys.argv[3])
    else: print(__doc__ if __doc__ else open(__file__).read().split("\n\n")[0])
