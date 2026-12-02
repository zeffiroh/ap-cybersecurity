cd ~/case/reported
grep -H -E '^(From|Reply-To|Return-Path|To):' *.eml
echo ---
grep -H -o 'spf=[a-z]*[^;]*\|dkim=[a-z]*[^;]*\|dmarc=[a-z]*[^;]*' *.eml
echo ---
grep -H -o 'href="[^"]*"' *.eml
echo ---
grep -H 'filename=' *.eml
echo ---
grep -B2 -A3 '1 1 1 rg' ../suspect/DRC-01A.pdf-objects.txt
