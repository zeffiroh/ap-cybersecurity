cd ~/case/cloud
grep -o '"identity": "[^"]*"\|"key_id": "[^"]*"\|"source_ip": "[^"]*"\|"action": "[A-Za-z]*"' audit.json | paste - - - - | sort | uniq -c
