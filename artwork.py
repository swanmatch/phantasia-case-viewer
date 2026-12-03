#!/usr/bin/env python3
"""Render the board artwork (copper, mask, silk, pads) of each PCB as top / bottom images for the viewer.
   python3 artwork.py [path/to/SilverBulletPhantasia]   (default: ../SilverBulletPhantasia; needs KiCad's pcbnew)
-> data/art/{main,touch,conn}_{top,bot}_{R,L}.jpg, data/art.json (the board outline box each image covers)
The boards are rendered with `kicad-cli pcb render` from straight above / below on a copy without 3D models, then
cropped to the board. The viewer maps them onto the flat faces of the board meshes (KiCad x, y; bottom mirrored)."""
import json, os, shutil, subprocess, sys, tempfile
import pcbnew
from PIL import Image

src = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "..", "SilverBulletPhantasia"))
here = os.path.dirname(os.path.abspath(__file__))
out = os.path.join(here, "data", "art"); os.makedirs(out, exist_ok=True)
BOARDS = (("main", "pcb_main/silverbullet_next_main"), ("touch", "pcb_touch/silverbullet_next_touch"),
          ("conn", "pcb_conn/silverbullet_next_conn"))
RENDER_PX, MAX_PX = 4000, 3000          # render size, longest side of the saved image (~16 px/mm on the main PCB)

info = {}
with tempfile.TemporaryDirectory() as tmp:
    for hand, suf in (("R", ""), ("L", "_L")):
        info[hand] = {}
        for name, path in BOARDS:
            pcb = os.path.join(src, path + suf + ".kicad_pcb")
            board = pcbnew.LoadBoard(pcb)
            for f in board.GetFootprints(): f.Models().clear()       # the bare board, the parts come from the STEP
            t = os.path.join(tmp, "art_%s%s.kicad_pcb" % (name, suf))
            pcbnew.SaveBoard(t, board)
            pro = os.path.join(src, path + suf + ".kicad_pro")
            if os.path.exists(pro): shutil.copy(pro, t[:-3] + "pro")          # stackup colours
            bb = board.GetBoardEdgesBoundingBox()
            info[hand][name] = [round(pcbnew.ToMM(v), 4) for v in (bb.GetX(), bb.GetY(), bb.GetWidth(), bb.GetHeight())]
            for side, tag in (("top", "top"), ("bottom", "bot")):
                png = os.path.join(tmp, "%s_%s_%s.png" % (name, tag, hand))
                cmd = ["kicad-cli", "pcb", "render", "--side", side, "--use-board-stackup-colors", "--background", "transparent", "--quality", "basic",
                       "--width", str(RENDER_PX), "--height", str(RENDER_PX), "-o", png, t]
                r = subprocess.run(cmd, capture_output=True, text=True)
                if r.returncode != 0 or not os.path.exists(png):
                    sys.exit("kicad-cli failed: %s\n%s%s" % (" ".join(cmd), r.stdout[-2000:], r.stderr[-2000:]))
                im = Image.open(png).convert("RGBA")
                im = im.crop(im.getchannel("A").point(lambda a: 255 if a > 128 else 0).getbbox())
                bg = Image.new("RGBA", im.size, (20, 20, 22, 255)); bg.alpha_composite(im)
                s = MAX_PX / max(im.size)
                if s < 1: bg = bg.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
                jpg = os.path.join(out, "%s_%s_%s.jpg" % (name, tag, hand))
                bg.convert("RGB").save(jpg, quality=85, optimize=True)
                w, h = info[hand][name][2:]
                print(hand, name, side, im.size, "aspect %.4f / board %.4f" % (im.width / im.height, w / h),
                      os.path.getsize(jpg) // 1024, "KB")
json.dump(info, open(os.path.join(here, "data", "art.json"), "w"), indent=1)
