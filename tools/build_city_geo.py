"""Build city map coordinates for the home page's closest-city lookup.

Reads the 121 municipalities in data/il_pantries.json and looks up each city
with OpenStreetMap Nominatim (1 request per second, as its usage policy asks).
The result is data/il-cities-geo.json, which assets/home-city.js reads to send
a reader to the page for the city closest to them.

    py -3 tools/build_city_geo.py
"""
import json
import os
import sys
import time
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "data", "il_pantries.json")
OUT = os.path.join(ROOT, "data", "il-cities-geo.json")
UA = "IllinoisHelpNetwork/1.0 (217cares@gmail.com)"
ENDPOINT = "https://nominatim.openstreetmap.org/search"


def slug(name):
    out = []
    for ch in name.lower():
        if ch.isalnum():
            out.append(ch)
        elif ch not in "'.":
            out.append("-")
    return "-".join(part for part in "".join(out).split("-") if part)


def lookup(name):
    params = urllib.parse.urlencode({
        "format": "jsonv2", "limit": 1, "city": name,
        "state": "Illinois", "country": "United States",
    })
    req = urllib.request.Request(ENDPOINT + "?" + params, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=25) as res:
        body = json.loads(res.read().decode("utf-8"))
    if not body:
        return None
    return float(body[0]["lat"]), float(body[0]["lon"]), body[0].get("display_name", "")


def main():
    with open(SRC, encoding="utf-8") as fh:
        data = json.load(fh)
    municipalities = data.get("municipalities") or []
    existing = {}
    if os.path.exists(OUT):
        with open(OUT, encoding="utf-8") as fh:
            for city in (json.load(fh).get("cities") or []):
                existing[city.get("name")] = city

    cities = []
    missing = []
    made_request = False
    for entry in municipalities:
        name = entry.get("name")
        if not name:
            continue
        old = existing.get(name)
        if old and isinstance(old.get("lat"), (int, float)) and isinstance(old.get("lng"), (int, float)):
            cities.append(old)
            continue
        if made_request:
            time.sleep(1.1)
        made_request = True
        try:
            hit = lookup(name)
        except Exception as exc:  # network or JSON error
            print("ERROR %s: %s" % (name, exc))
            missing.append(name)
            continue
        if not hit or "Illinois" not in hit[2]:
            print("NOT FOUND %s: %r" % (name, hit[2] if hit else ""))
            missing.append(name)
            continue
        city = {"name": name, "slug": slug(name), "lat": round(hit[0], 6), "lng": round(hit[1], 6)}
        cities.append(city)
        print("%-24s %9.6f %10.6f  %s" % (name, city["lat"], city["lng"], hit[2]))

    with open(OUT, "w", encoding="utf-8") as fh:
        json.dump({"source": "OpenStreetMap Nominatim", "cities": cities}, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    if missing:
        print("%d city(ies) still need coordinates: %s" % (len(missing), ", ".join(missing)))
        sys.exit(1)
    print("wrote %s (%d cities, all with coordinates)" % (OUT, len(cities)))


if __name__ == "__main__":
    main()
