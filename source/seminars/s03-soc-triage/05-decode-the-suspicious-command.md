## 5. Decode the suspicious command

AL-4106 is an encoded PowerShell command on pms01, the server that runs the hotel's booking system. Encoding hides what a command does, which is why attackers use it, but IT scripts sometimes use it too. Decode it before you judge it.

[Open the command in CyberChef]({{site}}cyberchef/#recipe=From_Base64%28%27A-Za-z0-9%252B/%253D%27,true,false%29Decode_text%28%27UTF-16LE%2520%281200%29%27%29&input=UXdCdkFHMEFjQUJ5QUdVQWN3QnpBQzBBUVFCeUFHTUFhQUJwQUhZQVpRQWdBQzBBVUFCaEFIUUFhQUFnQUVRQU9nQmNBRkFBVFFCVEFGd0FSUUI0QUhBQWJ3QnlBSFFBWEFBcUFDQUFMUUJFQUdVQWN3QjBBR2tBYmdCaEFIUUFhUUJ2QUc0QVVBQmhBSFFBYUFBZ0FGd0FYQUJ1QUdFQWN3QXdBREVBWEFCd0FHMEFjd0F0QUdJQVlRQmpBR3NBZFFCd0FGd0FjQUJ0QUhNQUxRQWtBQ2dBUndCbEFIUUFMUUJFQUdFQWRBQmxBQ0FBTFFCR0FHOEFjZ0J0QUdFQWRBQWdBSGtBZVFCNUFIa0FUUUJOQUdRQVpBQXBBQzRBZWdCcEFIQUFJQUF0QUVZQWJ3QnlBR01BWlFBPQ==) (From Base64, then Decode text as UTF-16LE). Or decode it in the Linux cell.

- [ ] Decode the command
- [ ] What does it do? Is anything in it harmful?
- [ ] Which account runs it, and when?
- [ ] Write the disposition and a note to IT: an encoded command in a scheduled task trips the alert every night

Now look at the same thing the way the EDR saw it. Open the detection on pms01: who started PowerShell, under which account, and is anything else on pms01 strange? Give it a verdict. Don't isolate pms01 or kill the task: it runs the booking system for all three hotels, and a false positive is not a reason to take it off the network. Then open frontdesk-pc02 and check AL-4107's claim that the file from the USB stick never ran.

```tool edr
{"isolate": [], "kill": [], "quarantine": [], "verdicts": {"pms01|7342": "fp"}, "n": 1, "blank": ["isolate", "kill", "quarantine", "verdicts"]}
```

- [ ] Give the pms01 detection a verdict in the EDR console, and save the response without isolating anything
- [ ] On frontdesk-pc02: is there any process for Boarding_Pass.pdf.exe?

> Hint: PowerShell's -EncodedCommand is Base64 of UTF-16LE text. On Linux, `base64 -d` decodes it and `tr -d '\000'` drops the zero bytes UTF-16 puts between letters.

?> Which PowerShell command does AL-4106 run? (the cmdlet name) :: Compress-Archive

?> Which program started the encoded PowerShell on pms01? (the file name) :: svchost.exe

?> Did Boarding_Pass.pdf.exe run on frontdesk-pc02? (yes or no) :: no
