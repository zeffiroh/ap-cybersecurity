cd ~/case
grep 'COMMAND=' auth.log | awk -F 'COMMAND=' '{split($1,a," "); print a[3], $2}'
