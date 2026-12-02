cd ~/case
grep 'Failed password' auth.log | grep 198.51.100.200 | grep -o 'for [a-z ]*from' | sed 's/invalid user //' | sort | uniq -c | sort -rn
