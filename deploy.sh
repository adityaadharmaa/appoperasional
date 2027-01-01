#!/data/data/com.termux/files/usr/bin/bash
set -e
VER=$(date +%s)
sed -i "s|js/ui-dompet\.js?v=[0-9a-zA-Z_-]*|js/ui-dompet.js?v=$VER|g" index.html
sed -i "s|js/ui-pajak\.js?v=[0-9a-zA-Z_-]*|js/ui-pajak.js?v=$VER|g" index.html
sed -i "s|dash-operasional-[0-9a-zA-Z_-]*|dash-operasional-$VER|g" sw.js
git add -A
git commit -m "${1:-Update dashboard v$VER}"
git push
echo "✅ Deploy selesai! Versi otomatis diperbarui ke: $VER"
