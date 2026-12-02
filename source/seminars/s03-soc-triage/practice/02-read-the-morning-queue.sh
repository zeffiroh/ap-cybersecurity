cd ~/case
sha256sum *.* reported/* suspect/*
echo ---
grep -E '"(id|time|severity|rule|host|user)"' alerts-thursday.json
