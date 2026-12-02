cd ~/case/captured
grep -E '^(8012|8040|8102) ' volatility-disp-ws07.txt
echo ---
grep -A4 'windows.cmdline' volatility-disp-ws07.txt
echo ---
grep -A3 'windows.sessions' volatility-disp-ws07.txt
echo ---
grep -A4 'printkey' volatility-disp-ws07.txt
