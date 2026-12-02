cd ~/case/captured
cut -d, -f1-3 hayabusa-fs01.csv
echo ---
grep -i 'crit' hayabusa-fs01.csv | cut -d, -f2,8
echo ---
grep -i vflsync velociraptor-fs01-services.csv
