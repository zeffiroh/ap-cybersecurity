cd ~/case
wc -l auth.log access.log
grep -c 'buyerauth.*action=failure' auth.log
grep -o 'reason=[a-z_]*' auth.log | sort | uniq -c
grep -c 'Failed password' auth.log
grep 'Accepted' auth.log | awk '{print $9, $11}' | sort | uniq -c
