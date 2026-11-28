cd ~/case/cloud
cat pr-1187.txt
echo ---
grep -o '"source_ip": "[^"]*"' audit.json | sort | uniq -c
grep -o '"action": "[A-Za-z]*"' audit.json | sort | uniq -c
