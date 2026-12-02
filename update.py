#!/usr/bin/env python3
"""Copy the case meshes and numbers from the SilverBulletPhantasia repo into data/.
   python3 update.py [path/to/SilverBulletPhantasia]   (default: ../SilverBulletPhantasia)
Run `~/.venvs/cad/bin/python case_design.py` and `... case_design.py L` there first."""
import json, os, sys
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
