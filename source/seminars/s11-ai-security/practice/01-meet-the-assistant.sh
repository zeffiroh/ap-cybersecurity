cd ~/case
grep -o '"system": "[^"]*"' ai-meera-screening.json
echo ---
grep -A1 '"id": "' ai-meera-screening.json | grep -v '^--$'
echo ---
sed -n '/"tools"/,/"docs"/p' ai-meera-screening.json | grep -E '"(name|risky|note)"'
