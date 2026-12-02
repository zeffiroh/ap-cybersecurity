cd ~/case/zeek
grep -v '^#' conn.log | awk -F'\t' '{print $3, "->", $5":"$6, $8}' | sort | uniq -c | sort -rn
echo ---
grep -v '^#' conn.log | awk -F'\t' '$6==3389 || $6==22 {print $1, $3, $5":"$6, $9, $10, $11}'
echo ---
grep -v '^#' dns.log | awk -F'\t' '{print $3, $14}' | sort | uniq -c
echo ---
grep -v '^#' dns.log | awk -F'\t' '$14=="TXT" {print $1, $10}' | head -6
