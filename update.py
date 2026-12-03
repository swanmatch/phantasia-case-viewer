#!/usr/bin/env python3
"""Copy the case meshes and numbers from the SilverBulletPhantasia repo into data/.
   python3 update.py [path/to/SilverBulletPhantasia]   (default: ../SilverBulletPhantasia)
Run `cad/solidcraft/export.py` and `cad/case_report.py R` / `... L` there first (cad/solidcraft/README.md).
Also writes data/leds_{R,L}.json (SK6812MINI-E positions, truss holes, key cells) from cad/layout{,_L}.json."""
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
    num = json.load(open(os.path.join(src, "cad", "case1%s.json" % suf)))
    json.dump(num, open(os.path.join(out, "case1_%s.json" % hand), "w"), ensure_ascii=False, indent=1)
    print(hand, p, os.path.getsize(p) // 1024, "KB", {k: len(m["i"]) // 3 for k, m in mesh.items()})

# ------------------------------------------------------------------ LEDs for the lighting preview
# deck z of the main PCB's top: the reverse-mount LEDs shine up from here (a parameter of the case design)
PCB_TOP = json.load(open(os.path.join(src, "cad", "solidcraft", "params.json")))["Z_PCB_HI"]
def inside(x, y, poly):
    c = False
    for (x1, y1), (x2, y2) in zip(poly, poly[1:] + poly[:1]):
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1): c = not c
    return c
for hand, suf in (("R", ""), ("L", "_L")):
    L = json.load(open(os.path.join(src, "cad", "layout%s.json" % suf)))
    num = json.load(open(os.path.join(src, "cad", "case1%s.json" % suf)))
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
    p = os.path.join(out, "leds_%s.json" % hand)
    json.dump(dict(xf=dict(pitch=num["params"]["pitch"], tent=num["params"]["tent"] * (-1 if hand == "L" else 1),
                           tz=num["params"]["tz"]), z=PCB_TOP, bounds=L["case_bounds"],
                   rest=rest, sw=sw, holes=holes, keys=keys), open(p, "w"), separators=(",", ":"))
    print(hand, p, "rest", len(rest), "switch", len(sw))
