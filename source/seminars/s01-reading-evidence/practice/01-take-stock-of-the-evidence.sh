cd ~/case
ls -R
echo ---
find . -type f | sort | xargs sha256sum
