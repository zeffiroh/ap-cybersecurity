cd ~/case
grep -c '^203.0.113.77 ' portal_access.log
grep '^203.0.113.77 ' portal_access.log | awk '{print $9}' | sort | uniq -c
echo ---
grep '^203.0.113.77 ' portal_access.log | head -1
grep '^203.0.113.77 ' portal_access.log | tail -1
