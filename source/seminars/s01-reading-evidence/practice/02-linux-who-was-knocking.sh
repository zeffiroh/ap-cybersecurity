cd ~/case
grep -c 'Failed password' auth.log
echo ---
grep 'Connection closed by' auth.log | grep -oE '[0-9]+(\.[0-9]+){3} port' | sort | uniq -c | sort -rn
echo ---
grep 'Invalid user' auth.log | grep -o 'user [a-z]* from' | sort | uniq -c | sort -rn
echo ---
grep -oE 'closed by (invalid user|authenticating user) [a-z]+ [0-9.]+' auth.log | awk '{print $NF}' | sort -u
