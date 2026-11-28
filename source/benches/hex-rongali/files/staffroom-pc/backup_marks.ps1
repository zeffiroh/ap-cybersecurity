$src = "D:\Marks\2026-27"
$dst = "\\backup.rongali.lan\marks$\staffroom-pc"
$log = "C:\ProgramData\RongaliIT\backup_marks.log"
$stamp = Get-Date -Format "yyyy-MM-dd HH:mm"
robocopy $src $dst /MIR /R:2 /W:5 /NP /LOG+:$log
Add-Content -Path $log -Value "$stamp backup of $src to $dst finished"
