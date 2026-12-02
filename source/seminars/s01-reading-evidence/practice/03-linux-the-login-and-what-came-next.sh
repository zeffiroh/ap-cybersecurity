cd ~/case
grep 'Accepted' auth.log
echo ---
cat keys.txt
echo ---
grep 'COMMAND=' auth.log
echo ---
cat recovered/r.sh
echo ---
cat cron.txt
echo ---
grep -E 'ml-sync|milkline' ps.txt
