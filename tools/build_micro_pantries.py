"""Fill in map coordinates for the micro-pantry list.

Reads data/micro-pantries.json and looks up any item that has no lat/lng yet
with OpenStreetMap Nominatim (1 request per second, as its usage policy asks).
Run it after adding or moving a micro-pantry:

    py -3 tools/build_micro_pantries.py
"""
import json
import os
import sys
import time
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "data", "micro-pantries.json")
UA = "IllinoisHelpNetwork/1.0 (217cares@gmail.com)"
ENDPOINT = "https://nominatim.openstreetmap.org/search"


def lookup(query):
    params = urllib.parse.urlencode({
        "format": "jsonv2", "limit": 1, "countrycodes": "us", "q": query,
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
    items = data.get("items") or []
    missing = []
    made_request = False
    for item in items:
        if isinstance(item.get("lat"), (int, float)) and isinstance(item.get("lng"), (int, float)):
            continue
        query = item.get("geocode") or "%s, %s, IL" % (item["address"], item["city"])
        if made_request:
            time.sleep(1.1)
        made_request = True
        try:
            hit = lookup(query)
        except Exception as exc:  # network or JSON error
            print("ERROR %s: %s" % (item["id"], exc))
            missing.append(item["id"])
            continue
        if not hit:
            print("NOT FOUND %s: %s" % (item["id"], query))
            missing.append(item["id"])
            continue
        item["lat"] = round(hit[0], 6)
        item["lng"] = round(hit[1], 6)
        print("%-30s %9.6f %10.6f  %s" % (item["id"], item["lat"], item["lng"], hit[2]))
    with open(SRC, "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    if missing:
        print("%d item(s) still need coordinates: %s" % (len(missing), ", ".join(missing)))
        sys.exit(1)
    print("wrote %s (%d items, all with coordinates)" % (SRC, len(items)))


if __name__ == "__main__":
    main()
