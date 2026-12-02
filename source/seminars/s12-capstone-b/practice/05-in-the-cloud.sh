cd ~/case/cloud
grep -c '"198.51.100.140"' audit.json
grep -B5 -A4 '"198.51.100.140"' audit.json | grep -E '"(time|action|resource|result|detail)"'
