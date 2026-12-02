## 5b. Disk: what the drive kept

Memory shows what ran. The disk shows what was left behind, what was deleted, and what will run again. At 01:40 the team imaged eng-ws14's disk through a write-blocker. Open the image in Disk forensics and verify its hash first: the other tabs stay locked until it matches the acquisition form.

```tool disk
{"file": "disk/eng-ws14.json", "tags": ["eng-ws14|f:C:\\Users\\Public\\lsass.dmp", "eng-ws14|f:C:\\Users\\Public\\r\\locker.exe", "eng-ws14|f:C:\\Users\\s.kale\\AppData\\Roaming\\Microsoft\\Windows\\Start Menu\\Programs\\Startup\\WinUpdCheck.cmd", "eng-ws14|rb:C:\\Users\\s.kale\\Desktop\\steps.ps1"], "n": 4, "blank": ["tags"]}
```

- [ ] Verify the image hash against the acquisition form
- [ ] Memory says rundll32 wrote lsass.dmp. Is it still on disk? Find when it went in the USN journal
- [ ] Open locker.exe and compare its two created times. Which one is true?
- [ ] Find what would start again the next time s.kale signs in, and what it would do
- [ ] Find the script s.kale deleted to the Recycle Bin and read it
- [ ] Tag the dump, the faked file, the Startup script and the deleted script, then save: they join the Merged timeline

> Hint: Tools that fake file times usually change only $STANDARD_INFORMATION. $FILE_NAME, and the USN journal's BASIC_INFO_CHANGE line, show when the file really arrived.

> Hint: Prefetch for NT.EXE lists LSASS.DMP among the files it touched. The disk agrees with what memory showed.

?> At what time (UTC, hh:mm:ss) was lsass.dmp deleted? :: 23:13:05

?> What does locker.exe's $FILE_NAME say its real created time was (UTC, hh:mm:ss)? :: 22:58:16

?> Which file in s.kale's Startup folder would start the locker again? :: WinUpdCheck.cmd

### Then: what the locker does, safely

The team copied locker.exe from the image to the isolated lab and recorded it. Open it in the Malware sandbox. Look the hash up first. Then detonate it: the first run does nothing until you give it the command line the attacker used (read it in WinUpdCheck.cmd).

```tool sandbox
{"file": "sandbox/locker.exe.json", "iocs": ["9b1f4e7c2a0d5c8e3f6a1b4d7e0c3f6a9b2e5d8c1f4a7b0e3d6c9f2a5b8e1d4c", "Global\\gpe-lk-0x51"], "n": 2, "blank": ["iocs"]}
```

- [ ] Detonate it with no arguments and read why the report is thin
- [ ] Copy the arguments from WinUpdCheck.cmd and run it again: what does it delete, and what does it switch off?
- [ ] Save the IOCs: the hash and the mutex can be swept for on every machine

?> Which mutex does locker.exe create? :: Global\gpe-lk-0x51

?> Which ATT&CK technique covers deleting the shadow copies? :: T1490
