#!/data/data/com.termux/files/usr/bin/bash
set -e
VER=$(date +%s)
sed -i "s|js/ui-dompet\.js?v=[0-9a-zA-Z._-]*|js/ui-dompet.js?v=$VER|g" index.html
sed -i "s|js/ui-pajak\.js?v=[0-9a-zA-Z._-]*|js/ui-pajak.js?v=$VER|g" index.html
sed -i "s|appoperasional-[0-9a-zA-Z._-]*|appoperasional-$VER|g" sw.js
git add -A
git commit -m "${1:-Update appoperasional v$VER}"
git push
echo "✅ Deploy selesai! Versi appoperasional diperbarui ke: $VER"
