import json, urllib.parse, urllib.request, time, re

UA = "AtlasOfRobots/1.0 (https://github.com/wulinjun007/robotics-atlas; learning project)"

def api(params, tries=4):
    url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params)
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.load(r)
        except Exception as e:
            if i == tries - 1: raise
            time.sleep(3 * (i + 1))

def clean(s):
    return re.sub(r"\s+", " ", re.sub("<[^>]+>", "", s or "")).strip()

terms = {
 "ind":  "industrial robot arm factory",
 "cob":  "collaborative robot Universal Robots",
 "log":  "warehouse robot automated guided vehicle",
 "hum":  "humanoid robot",
 "med":  "da Vinci surgical robot",
 "agr":  "agricultural robot field",
 "air":  "quadcopter drone flying",
 "sub":  "remotely operated underwater vehicle",
 "ext":  "quadruped robot",
 "home": "robot vacuum cleaner",
 "srv":  "delivery robot",
 "con":  "excavator construction site",
}

out = {}
for k, t in terms.items():
    d = api({
        "action":"query","format":"json","generator":"search",
        "gsrsearch": f"filetype:bitmap {t}", "gsrnamespace":"6","gsrlimit":"14",
        "prop":"imageinfo","iiprop":"url|size|mime|extmetadata","iiurlwidth":"1600"
    })
    cands = []
    for p in ((d.get("query") or {}).get("pages", {})).values():
        ii = (p.get("imageinfo") or [{}])[0]
        if not ii: continue
        w, h = ii.get("width",0), ii.get("height",0)
        if w < 1000 or h < 600 or w/max(h,1) < 1.05: continue
        if ii.get("mime") not in ("image/jpeg","image/png"): continue
        md = ii.get("extmetadata") or {}
        cands.append({
            "title": p.get("title"), "w":w, "h":h,
            "thumb": ii.get("thumburl"), "url": ii.get("url"),
            "license": clean((md.get("LicenseShortName") or {}).get("value","?")),
            "artist": clean((md.get("Artist") or {}).get("value","?"))[:70],
            "page": ii.get("descriptionurl")
        })
    out[k] = cands[:8]
    print(f"{k:5} {len(cands[:8])} candidates")
    time.sleep(1.2)

json.dump(out, open("/tmp/commons.json","w"), ensure_ascii=False, indent=1)
for k,v in out.items():
    print(f"\n== {k}")
    for c in v[:5]:
        print(f"  {c['w']}x{c['h']} {c['license'][:16]:16} {c['title'][5:72]}")
