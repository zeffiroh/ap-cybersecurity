cd ~/case
grep 'Accepted' auth.log | awk '{print $3, $9, $11, $7}'
