cd ~/case/zeek
grep -v '^#' conn.log | awk -F'\t' '$3=="10.70.9.41" {print $5, $6, $8, $9}'
echo ---
grep -v '^#' conn.log | awk -F'\t' '$3=="10.70.1.30" && $5 !~ /^10\./ {print $2, $5, $6, $10}'
echo ---
grep -v '^#' ssl.log | awk -F'\t' '{print $2, $5, $8}'
