# Phantasia ケース 3D ビュー

SilverBullet Phantasia のケース v1.2 を、ブラウザで回して見るためのページです（GitHub Pages）。

- 左右の切り替え、部品ごとの表示切り替え、分解、断面（左右方向・前後方向、位置はスライダー）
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

`update.py` は `3dmodels/case1_mesh{,_L}.json` と `cad/case1{,_L}.json` を `data/` にコピーします（座標は 0.01 mm に丸め、同じ頂点はまとめる）。

## ローカルで見る

`fetch` で JSON を読むので、ファイルを直接開かずにサーバー経由で開きます。

```sh
python3 -m http.server 8000   # http://localhost:8000/
```
