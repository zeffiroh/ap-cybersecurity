cd ~/case
grep -o -- '-enc [A-Za-z0-9+/=]*' suspect/lnk-parsed.txt | cut -d' ' -f2 | base64 -d | tr -d '\000'; echo
echo ---
grep purchase-pc03 edr-processes.csv | cut -d, -f1-6
echo ---
grep 10.70.1.23 proxy.log | head -3
