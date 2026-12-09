#!/usr/bin/env python3
"""Copy the case meshes and numbers from the SilverBulletPhantasia repo into data/.
   python3 update.py [path/to/SilverBulletPhantasia]   (default: ../SilverBulletPhantasia)
Run `cad/case_design.py` and `cad/case_design.py L` there first.
Also writes data/leds_{R,L}.json (SK6812MINI-E positions, truss holes, key cells, screws and the acrylic's inserts)
from cad/layout{,_L}.json."""
import json, math, os, sys
src = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "..", "SilverBulletPhantasia"))
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data")
for hand, suf in (("R", ""), ("L", "_L")):
    mesh = json.load(open(os.path.join(src, "3dmodels", "case1_mesh%s.json" % suf)))
    for m in mesh.values():                              # 0.01 mm is plenty for viewing; merge equal vertices
        idx, V = {}, []
        remap = []
        for j in range(0, len(m["v"]), 3):
            key = tuple(round(x, 2) for x in m["v"][j:j + 3])
            if key not in idx: idx[key] = len(idx); V.extend(key)
            remap.append(idx[key])
        I = [remap[i] for i in m["i"]]
        tris = [I[j:j + 3] for j in range(0, len(I), 3)]
        m["v"] = V
        m["i"] = [i for t in tris if len(set(t)) == 3 for i in t]   # drop triangles collapsed by the rounding
    p = os.path.join(out, "mesh_%s.json" % hand)
    json.dump(mesh, open(p, "w"), separators=(",", ":"))
    num = json.load(open(os.path.join(src, "3dmodels", "case1%s.json" % suf)))
    json.dump(num, open(os.path.join(out, "case1_%s.json" % hand), "w"), ensure_ascii=False, indent=1)
    print(hand, p, os.path.getsize(p) // 1024, "KB", {k: len(m["i"]) // 3 for k, m in mesh.items()})

# ------------------------------------------------------------------ LEDs for the lighting preview
# deck z of the main PCB's top: the reverse-mount LEDs shine up from here (cad/heights.py)
sys.path.insert(0, os.path.join(src, "cad"))
import heights
PCB_TOP = heights.Z_PCB[1]
Z = heights.load()
# the screws (all M2 x 8): the connector board's and the acrylic inserts' sizes are set in cad/gen6.py
import re
_g6 = open(os.path.join(src, "cad", "gen6.py")).read()
def _g6num(pat):
    m = re.search(pat, _g6)
    if not m: sys.exit("cad/gen6.py: %s not found" % pat)
    return [float(v) for v in m.groups()]
CONN_SCREW = _g6num(r"CONN_SCREW=\(([\d.]+),([\d.]+)\)")
ACR_INSERT_LEN = _g6num(r"ACR_INSERT=dict\(length=([\d.]+)")[0]
def inside(x, y, poly):
    c = False
    for (x1, y1), (x2, y2) in zip(poly, poly[1:] + poly[:1]):
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1): c = not c
    return c
for hand, suf in (("R", ""), ("L", "_L")):
    L = json.load(open(os.path.join(src, "cad", "layout%s.json" % suf)))
    num = json.load(open(os.path.join(src, "3dmodels", "case1%s.json" % suf)))
    holes = [[[round(x, 2), round(y, 2)] for x, y in h] for h in L["truss_holes"]]
    keys = [[round(v, 3) for v in k] for k in L["keys"]]
    rest = []
    for x, y in L["rest_led"]:
        h = [i for i, p in enumerate(holes) if inside(x, y, p)]
        if len(h) != 1: sys.exit("rest LED (%.1f, %.1f) is in %d truss holes" % (x, y, len(h)))
        rest.append([round(x, 2), round(y, 2), h[0]])
    sw = []
    for x, y in L["sw_led"]:
        k = min(range(len(keys)), key=lambda i: math.dist((x, y), keys[i][:2]))
        sw.append([round(x, 2), round(y, 2), k])
    mx = (lambda x: L["mirror_xc2"] - x) if hand == "L" else (lambda x: x)
    screws = dict(
        # under the bottom: the head sits in the counterbore, 3 mm of thread in the top case's tap
        case=dict(pts=[[round(mx(x), 2), round(y, 2)] for x, y in num["case_screws"]], seat=round(Z["split_usb"] + 3.0 - 8.0, 2), up=1),
        # under the rest truss: the head seats on its underside, the tip 3 mm into the acrylic's insert
        acrylic=dict(pts=[[round(x, 2), round(y, 2)] for x, y in L["acr_screws"]], seat=Z["split_usb"], up=1),
        # on the boards: the head on the board's top, into a tap below
        touch=dict(pts=[[round(x, 2), round(y, 2)] for x, y in L["touch_holes"]], seat=Z["touch"][1], up=-1),
        conn=dict(pts=[[round(mx(CONN_SCREW[0]), 2), CONN_SCREW[1]]], seat=Z["conn"][1], up=-1))
    p = os.path.join(out, "leds_%s.json" % hand)
    json.dump(dict(xf=dict(pitch=num["params"]["pitch"], tent=num["params"]["tent"] * (-1 if hand == "L" else 1),
                           tz=num["params"]["tz"]), z=PCB_TOP, bounds=L["case_bounds"],
                   rest=rest, sw=sw, holes=holes, keys=keys,
                   screws=screws, inserts=dict(pts=screws["acrylic"]["pts"], z=[Z["rest_top"], Z["rest_top"] + ACR_INSERT_LEN])),
              open(p, "w"), separators=(",", ":"))
    print(hand, p, "rest", len(rest), "switch", len(sw), "screws", sum(len(s["pts"]) for s in screws.values()))
