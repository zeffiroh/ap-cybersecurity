cd ~/case/scope
head -3 people.csv
awk -F, 'NR>1 && ($3=="y" || $4=="y" || $5=="y") {a++} NR>1 && $6=="y" {b++} NR>1 && ($3=="y" || $4=="y" || $5=="y") && $6=="y" {c++} END {print "A", a, "B", b, "both", c}' people.csv
