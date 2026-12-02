cd ~/case
sha256sum *.*
echo ---
grep -c '"id"' alerts-night.json
grep -o '"severity": "[a-z]*"' alerts-night.json | sort | uniq -c
grep -E '"(id|severity|rule|user)"' alerts-night.json
