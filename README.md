# Phantasia ケース 3D ビュー

SilverBullet Phantasia のケース v1.2 を、ブラウザで回して見るためのページです（GitHub Pages）。

- 左右の切り替え、部品ごとの表示切り替え、分解（基板の Z 軸方向。ボトムフォームはボトムと、プレートフォームはプレートと一緒に動き、ガスケットは上下の層がケース・プレートから離れる）、断面（左右方向・前後方向・基板の Z 軸、位置はスライダー）
- ネジ（M2×8、片手 16 本：ケース 7・アクリル 5・タッチ PCB 3・コネクタボード 1）とアクリルの熱圧入インサート。分解すると、ネジは入れる向き（下から・上から）に部品から抜ける
- 右下のキューブで視点を切り替える。面・辺・頂点をクリックすると、その方向から見る（各面を 3×3 に分け、真ん中が面、縁が辺、隅が頂点。矢印は赤が左右、緑が上、青が前）。↺ ↻ で上下の軸のまわりに 90° 回す（真上・真下から見ているときは画面の中で回る）
- 断面の切り口は面で塗る（メッシュは閉じているので、切り口から見える裏面を切断面の向きで照らしている）
- LED（SK6812MINI-E、片手 31 個）の点灯プレビュー。光り方は 2 通り
  - ファームウェア：qmk_firmware の `silverbullet/phantasia` ブランチ（`keyboards/silverbullet_phantasia`）の RGB Matrix を `rgb_matrix.js` に移植したもの。エフェクト・HSV・速度・パームレスト部のモード（`rest_mode_t`）を切り替えられ、キーキャップのクリックか手元のキーボードで打鍵を入れられる。左右 62 個のいまの電流も表示する
  - 全 LED 同じ色：色と明るさを変えられる。明るさ 100% は左右 62 個の合計が 400 mA（USB 1 本、`docs/circuit.md` の目安）になる値で、送る PWM 値と電流を表示する
- three.js r128（jsDelivr から読み込み）。ビルドは不要

## データの更新

形状は SilverBulletPhantasia リポジトリの `cad/case_design.py` が出力するメッシュです。

```sh
# SilverBulletPhantasia で（基板・スイッチを KiCad から書き出す。基板を変えたときだけ）
python3 tools/board3d.py R && python3 tools/board3d.py L
# SilverBulletPhantasia/cad で
~/.venvs/cad/bin/python case_design.py
~/.venvs/cad/bin/python case_design.py L
# このリポジトリで（既定では ../SilverBulletPhantasia を読む）
python3 update.py
git commit -am "Update case meshes" && git push
```

基板の柄（銅箔・レジスト・シルク）は、基板を変えたときに別途書き出します（KiCad の `pcbnew` が入った python3 で。1〜2 分）。

```sh
python3 artwork.py   # -> data/art/{main,touch,conn}_{top,bot}_{R,L}.jpg, data/art.json
```

部品モデルを外したコピーを `kicad-cli pcb render` で真上・真下から撮り、基板の外形で切り抜いた画像です。ビューアは基板メッシュの表裏の面に、KiCad 座標で貼ります（`data/art.json` が無ければ単色のまま）。

`update.py` は `3dmodels/case1_mesh{,_L}.json` と `3dmodels/case1{,_L}.json` を `data/` にコピーします（座標は 0.01 mm に丸め、同じ頂点はまとめる）。LED の位置・トラス穴・キー枠・ネジの位置は `cad/layout{,_L}.json`・`case1{,_L}.json`・`cad/gen6.py` から `data/leds_{R,L}.json` に書き出します（基板座標。机の姿勢への変換は `case1` の pitch・tent・tz を使ってビューアで行う）。

## URL の指定

表示を URL で決められます（SilverBulletPhantasia の `tools/render_scene.sh` が確認画像を撮るのに使う）。

| 指定 | 内容 |
| --- | --- |
| `hand=L` | 左手（既定は右手） |
| `hide=acrylic,caps` | 隠す部品（`top` `bottom` `acrylic` `main` `touch` `conn` `plate` `bfoam`（ボトムフォーム） `pfoam`（プレートフォーム） `gasket`（ガスケット） `cables` `switches` `caps` `screws`（ネジとインサート）） |
| `explode=0.5` | 分解（0〜1） |
| `cut=x` / `cutpos=0.4` | 断面（`x` 左右方向、`y` 前後方向、`z` 基板の Z 軸）と位置（0〜1） |
| `leds=on` | LED を点灯 |
| `ledmode=solid` / `color=7b5cff` / `level=60` | 全 LED 同じ色にする、その色と明るさ（%） |
| `room=0.3` | 部屋の明るさ（0〜1） |
| `front=1` / `fov=10` | 真正面（テントで回した前後方向）から見る（ケースの側面が縦に立つ）、画角（度。狭めると遠近が弱まる。大きさは保つ） |
| `az=20` / `el=-10` / `zoom=1.2` | 既定の視点から横に回す角度・上下の角度（度）と拡大 |
| `shot=1` | 操作部を隠し、ビューだけをウィンドウ全体に描く。描き終わると `<html data-ready="1">` |

## ローカルで見る

`fetch` で JSON を読むので、ファイルを直接開かずにサーバー経由で開きます。

```sh
python3 -m http.server 8000   # http://localhost:8000/
```
