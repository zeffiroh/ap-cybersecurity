cd ~/case
head -3 exposed_documents.csv
echo ---
tail -n +2 exposed_documents.csv | cut -d, -f4 | sort | uniq -c
echo ---
tail -n +2 exposed_documents.csv | cut -d, -f2,3 | sort -u | cut -d, -f2 | sort | uniq -c | sort -rn
