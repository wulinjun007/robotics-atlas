import json, urllib.parse, urllib.request, time, re, os

UA = "AtlasOfRobots/1.0 (https://github.com/wulinjun007/robotics-atlas; learning project)"
OUT = "assets/media"
os.makedirs(OUT, exist_ok=True)

def api(params, tries=4):
    url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params)
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except Exception:
            if i == tries - 1: raise
            time.sleep(3 * (i + 1))

def clean(s):
    s = re.sub(r"<[^>]+>", "", s or "")
    return re.sub(r"\s+", " ", s).strip()

IMAGES = {
 "ind":  "File:ABB welding robot.jpg",
 "cob":  "File:Braço robótico colaborativo Universal Robots UR3 no Laboratório de Investigação e Inovação, CeDRI, Bragança.jpg",
 "log":  "File:Automated guided vehicle container mover at Port of Rotterdam.JPG",
 "hum":  "File:AGIBOT-X2- by JxFile MWC26.jpg",
 "med":  "File:2023-09 - Robot chirurgien Da Vinci Xi - Centre hospitalier de Vesoul - 03.jpg",
 "agr":  "File:Titan FT35 FarmWise3.jpg",
 "air":  "File:Agricultural drone spraying on paddy field.jpg",
 "sub":  "File:ROV Hercules 2005.JPG",
 "ext":  "File:Anymal-robot-inspection-power-grid.jpg",
 "home": "File:Robot Vacuum & Mop Combo by Xiaomi Lydsto with Self Emptying Dock and LIDAR Radar Navigation (51262170433).jpg",
 "srv":  "File:Dax Delivery Robot with Groceries.jpg",
 "con":  "File:Caterpillar 328D LCR at construction site in Sunnyvale.jpg",
 "g-spot":    "File:Spot by Boston Dynamics.jpg",
 "g-unitree": "File:Unitree G1.jpg",
 "g-optimus": "File:Optimus HK.jpg",
 "g-kuka":    'File:KUKA industrial robotic arm performing "The Beach" by Roy Nachum - 03.jpg',
 "g-anymal":  "File:AnymalX-robot-inspection-offshore.jpg",
 "g-atlas":   "File:Boston Dynamics Atlas (1).jpg",
}

def info(title, width=1600):
    d = api({"action":"query","format":"json","titles":title,
             "prop":"imageinfo","iiprop":"url|size|mime|extmetadata","iiurlwidth":str(width)})
    page = list(d["query"]["pages"].values())[0]
    ii = page["imageinfo"][0]
    md = ii.get("extmetadata") or {}
    return {
        "thumb": ii.get("thumburl") or ii["url"],
        "page": ii.get("descriptionurl"),
        "w": ii.get("thumbwidth") or ii["width"],
        "h": ii.get("thumbheight") or ii["height"],
        "license": clean((md.get("LicenseShortName") or {}).get("value", "")),
        "artist": clean((md.get("Artist") or {}).get("value", "")),
        "credit": clean((md.get("Credit") or {}).get("value", "")),
    }

meta = {}
for key, title in IMAGES.items():
    try:
        m = info(title)
        req = urllib.request.Request(m["thumb"], headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=90) as r:
            data = r.read()
        ext = ".jpg" if "jpg" in m["thumb"].lower() or "jpeg" in m["thumb"].lower() else ".png"
        path = f"{OUT}/{key}{ext}"
        open(path, "wb").write(data)
        meta[key] = {"title": title, **m, "file": os.path.basename(path), "bytes": len(data)}
        print(f"ok {key:10} {len(data)//1024:4}KB {m['license'][:16]:16} {m['w']}x{m['h']}")
    except Exception as e:
        print(f"FAIL {key}: {e}")
    time.sleep(1.0)

json.dump(meta, open(f"{OUT}/credits.json","w"), ensure_ascii=False, indent=1)
print("total", len(meta))
