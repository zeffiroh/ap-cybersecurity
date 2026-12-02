## 5b. Disk: what the drive kept

Memory missed Tuesday. The disk didn't. Open disp-ws07's image in Disk forensics and verify its hash first.

```tool disk
{"file": "disk/disp-ws07.json", "tags": ["disp-ws07|f:C:\\ProgramData\\vbk\\bkagent.exe", "disp-ws07|pf:FINDSTR.EXE", "disp-ws07|reg:SOFTWARE|Microsoft\\Windows\\CurrentVersion\\Run|VBK Agent", "disp-ws07|rb:C:\\Users\\p.bhoyar\\Desktop\\notes.txt"], "n": 4, "blank": ["tags"]}
```

- [ ] Verify the image hash
- [ ] Which program has a created time that can't be true? What do $FILE_NAME and the USN journal say?
- [ ] What did findstr read, according to Prefetch?
- [ ] Find what would run again at boot
- [ ] Find the file deleted to the Recycle Bin and read it
- [ ] Tag the faked file, the findstr Prefetch entry, the Run value and the deleted file, then save

?> What does bkagent.exe's $FILE_NAME say its real created time was (UTC, hh:mm:ss)? :: 21:06:16

?> Which file on the IT share does findstr's Prefetch entry list? (file name, as Prefetch writes it) :: MAP-DRIVES.PS1

?> At what time (UTC, hh:mm:ss) was notes.txt deleted? :: 22:40:55

?> How many GB of consignee files does the deleted note say were copied? :: 4.4
