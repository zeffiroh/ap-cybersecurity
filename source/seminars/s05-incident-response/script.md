# Lecture script: Incident response: ransomware, lateral movement and memory

Seminar 5 · about 360 minutes of lab work · about 15 minutes of narration

This is what `python tools/teach.py demo s05-incident-response` plays and captions, word for word, and what the voice studio
(`python tools/teach.py voice s05-incident-response`) shows you to read. Edit the words in seminar.json, then run
`python tools/teach.py script s05-incident-response` to refresh this file.

## Opening

Hello, and welcome to Incident response. This is the seminar where everything comes together. Garnet Precision Engineering makes parts in Chakan, near Pune. Just after midnight on Saturday the seventh of November 2026, the helpdesk logs that the engineering CAD files won't open, and every folder has a new file called RESTORE-FILES.txt. That's ransomware. Today we'll do what a real incident team does. We take custody of the evidence, find out what happened, and rebuild the night on one timeline. We follow the attacker's hands through the process tree and the computer's memory, and name every step in a shared language. Then we make the hard decisions, and write a report for two very different readers: the managing director, and the technical team. Let's begin the way every investigation should begin, before reading a single word: with custody.

## 1. Take custody of the evidence

Step one: take custody of the evidence. If this case ever reaches the police, an insurer or a court, someone will ask whether the evidence was changed after you received it. Two things answer that question. Hashes, the fingerprint of each file. And a chain of custody, a log of who handled which file, when, and what its hash was. The Linux cell lists and hashes every file. Then in the Hex tool we open the ransom note, hash it, and add a custody entry.

*After it runs:*

Sixteen files, including the README and the tabletop exercise, each with its SHA-256 hash. In the Hex tool the ransom note's hash starts 2958bfbf. A custody entry says what you did, received from IT, hashed, or copied for analysis, when you did it, and who you are. Add one for the ransom note and one for the malware's strings file, then download the chain of custody. It feels like paperwork, and it is, but it's the paperwork that makes the rest of your work count. So the answers are: sixteen files, and 2958bfbf.

On screen: the step text, the Linux cell, the hex tool with the model answer.

## 2. What happened, in one look

Step two: what happened, in one look. Start from the damage and work backwards. We read three files: the ransom note, the listing of the encrypted share, and the backup report. From them, write down three facts: what was encrypted, when it started, and what is left to restore from.

*After it runs:*

The ransom note says every file now ends in .garnet-locked, and the backups and shadow copies are gone. Then comes the line that changes everything. We also copied 1.8 gigabytes of your engineering drawings, and if you do not contact us in 72 hours, we publish them. That's double extortion: encryption and a threat to leak. The share listing shows the first files renamed at 23:42 UTC on Friday night. And the backup report: the nightly backup to the NAS ran at 21:00, but the NAS share was reachable from fs02, so it's encrypted too. The shadow copies were deleted at 23:41. The weekly tape from Thursday was taken off site and was test-restored on Friday morning, so the tape survives. Restoring 2.1 terabytes from tape will take about fourteen hours, and everything saved after Thursday at 21:00 is lost unless it exists somewhere else. So the answers are: .garnet-locked, 23:42, and tape.

On screen: the step text, the Linux cell.

## 3. Rebuild the night on one timeline

Step three: rebuild the night on one timeline. Every system keeps its own log, and none of them tells the whole story. The merged timeline reads the VPN log, both Windows machines' event logs and the process export, and sorts every event by time. Narrow it to 22:40 on Friday through midnight, and star the events that tell the story. The VPN log and Windows both use UTC, so they line up directly.

*After it runs:*

Read the starred events in order. 22:43, a failed VPN login for s.kale from 203.0.113.140, bad password. 22:44:10, a successful login for the same account, and MFA says not enrolled. That's the way in: one password, no second factor, on the account of Sachin Kale, a design engineer who, HR tells us, has been on medical leave at home in Nashik all week. 22:52, eng-ws14, a design workstation, logs a remote desktop logon for s.kale from the VPN's address. 23:05, Sysmon records rundll32 opening lsass, the process that holds logged-in users' credentials, with full access. 23:20:03, fs02, the file server, logs a network logon from ENG-WS14 as adm.rjoshi, an administrator. Six seconds later fs02 installs a new service. 23:41, the shadow copies are deleted. 23:42, the encryption. Download the timeline when you've starred it. So the answers are: 22:44:10, and s.kale.

On screen: the step text, the timeline tool with the model answer.

## 4. The process tree: from a shell to the keys

Step four: the process tree, from a shell to the keys. Every program has a parent, and the process tree shows who started what, so you can follow the attacker's hands on each machine. The tool flags the usual warning signs: programs running from folders anyone can write to, hidden PowerShell, downloads, and anything that deletes backups.

*After it runs:*

On eng-ws14, inside s.kale's remote desktop session, a cmd.exe starts at 22:54. Then, one after another: whoami slash groups, who am I and what can I do. net group Domain Admins, who are the most powerful accounts. nltest dclist, where are the domain controllers. That's the attacker looking around. At 22:58, PowerShell with a hidden window downloads r.zip from 203.0.113.140 into C:\Users\Public and unpacks it: a toolkit. At 23:05, rundll32 calls comsvcs.dll with the MiniDump function to write lsass's memory to a file. comsvcs.dll is a real Windows file, already on every machine, which is exactly why attackers like it. At 23:12, nt.exe from the toolkit reads that dump. At 23:19, px.exe connects to fs02 as adm.rjoshi. On fs02, a service called WinUpdSvc copies locker.exe across from eng-ws14 and runs it. Mark every attacker process. So the answers are: comsvcs.dll, and WinUpdSvc.

On screen: the step text, the proctree tool with the model answer.

## 5. Memory: what the RAM remembered

Step five: memory, what the RAM remembered. The incident team took a memory image of eng-ws14 at 01:14 and ran Volatility on it, the standard tool for reading memory. We can't run Volatility in the browser, but we can read its saved output. Memory shows things logs can miss: processes that have already exited, their full command lines, network connections, and who was logged in to which session.

*After it runs:*

lsass is PID 724. rundll32, PID 6630, ran comsvcs.dll MiniDump 724 to a file called lsass.dmp, and exited fourteen seconds later. nt.exe read lsass.dmp to pull out the passwords and hashes inside it. And px.exe's command line shows the prize: it connects to 10.50.1.12, which is fs02, as GARNET backslash adm.rjoshi, with minus H followed by an NTLM hash. Minus H means it's using the password hash itself, not the password. That's called pass the hash: if you have the hash, you don't need to crack it. The sessions list shows the attacker in RDP session 3 as s.kale, and a separate console session 1 for n.gokhale, the engineer who was really at that desk earlier in the evening. So the answers are: lsass is PID 724, the account was adm.rjoshi, and the session was 3.

On screen: the step text, the Linux cell.

## 6. The file server: how they arrived

Step six: the file server, how they arrived. On fs02 the same night looks like an administrator logging on over the network and installing a service, which administrators do all the time. So we have to read the details. First fs02's own Security and System logs in the event viewer, then the output of two tools the team captured: Hayabusa, which scans event logs for known attack patterns, and Velociraptor, which lists the services.

*After it runs:*

At 23:20:03, adm.rjoshi logs on to fs02 from 10.50.2.14, which is eng-ws14, with Logon Type 3, over the network, and the authentication package is NTLM. An administrator on this domain normally uses Kerberos. NTLM, from a design workstation, at 23:20 on a Friday, six seconds before a brand new service: that's the pass-the-hash pattern. Event 4672 shows special privileges assigned, and 5140 shows the ADMIN dollar share used to copy the file. The System log's 7045 says WinUpdSvc was installed, a name made to look like Windows Update. Hayabusa flags two critical findings: shadow copies deleted with vssadmin delete shadows slash all slash quiet, and a mass file rename, 1,842 files in sixty seconds, with the .garnet-locked extension. Velociraptor confirms WinUpdSvc's path. So the answers are: 10.50.2.14, and the vssadmin delete shadows command, typed exactly as the log shows it.

On screen: the step text, the Linux cell, the events tool with the model answer.

## 7. Map the attack to ATT&CK

Step seven: map the attack to ATT&CK. MITRE ATT&CK gives each attacker behaviour a shared name and number, so a reader at another company, at the insurer or at CERT-In knows exactly what you mean without a long explanation. We map every step on the timeline to one technique, with the evidence that proves it, and mark them on the heatmap.

*After it runs:*

Read the table on your screen. The VPN login with a valid account and no MFA is T1133, external remote services, and T1078, valid accounts. The remote desktop hop is T1021.001. whoami, net group and nltest are discovery, T1087.002 and T1018. The hidden PowerShell download is T1105 and T1059.001. Dumping lsass is T1003.001, credential dumping. Using adm.rjoshi's hash over SMB is T1550.002, pass the hash, and T1021.002. The service is T1569.002. Deleting shadow copies is T1490, inhibit system recovery. And the encryption plus the leak threat are T1486 and T1657. Now the question at the bottom: which one step, if blocked, would have stopped everything else? Look at the very first row. MFA on the VPN. The attacker had one password and nothing else. So the answer is: Inhibit System Recovery is T1490.

On screen: the step text, the ioc tool with the model answer.

## 8. Decide under pressure

Step eight: decide under pressure. Responders make calls before they have all the facts, and every call costs time. Play the tabletop as the incident lead first. Each choice moves the clock, and the debrief at the end says what good looks like. Then play it again as the managing director, and notice which decision is hardest from that seat.

*After it runs:*

The best path scores ten. The first call: pull the network cable, cut the VPN session, and keep the machines powered on. Isolate, don't power off, because memory is evidence, and you've just seen how much the memory image told us. The other calls: don't restore before the way in is closed, or the attacker simply comes back. Start the CERT-In clock correctly: the tabletop says Garnet noticed at 00:31 UTC, when the incident team was called, so the report is due by 06:31 UTC, with what you know, not six hours after the investigation finishes. Treat the 1.8 gigabytes as stolen until you can show otherwise. And the managing director's hardest call is usually the ransom. Write one line for each decision on why you made it. Then make that first call for real, in the EDR console. Give each of the eight detections a verdict: every one of them is the attacker. Isolate eng-ws14 and fs02. The console warns you that fs02 is a server everyone uses, and it's right to: write in the ticket that the service owner agreed. Kill the attacker's cmd.exe and px.exe on eng-ws14, and WinUpdSvc and the locker on fs02. Then quarantine four files: nt.exe and px.exe on eng-ws14, and WinUpdSvc.exe and locker.exe on fs02. A process you kill while its file is still on disk comes back with the service at the next boot. The Response log keeps every action with its time, and it goes into your technical annex.

On screen: the step text, the tabletop, edr tools with the model answer.

## 9. Write the executive summary and the technical annex

Step nine: write the executive summary and the technical annex. One report, two readers. The summary section is for the managing director: half a page, no jargon, ending with the decisions needed today. The rest is the technical annex for IT, the insurer and CERT-In, with the timeline, the scope and the lessons.

*After it runs:*

Read the model summary as if you were the managing director at eight on a Saturday morning. It says what happened in plain words: someone logged in remotely with an engineer's password, reached the file server, encrypted the engineering share and says they copied drawings. It says what's been done, what it means for Monday, and what's needed today: approve the restore from Thursday's tape, approve the CERT-In report, decide who talks to customers. Is pass the hash in it? No, and it shouldn't be. The annex has the UTC timeline, the ATT&CK table, and the scope: what was affected, and also what was checked and found clean. And each lesson leads to an action with an owner, starting with MFA for every VPN account.

On screen: the step text, the report tool with the model answer.

## 10. Hand in

Step ten: hand in. Hand in this notebook: every answer, every tool result, the chain of custody, the timeline and the report. Your teacher marks it with the rubric, and your certificate follows.

*After it runs:*

Before you press Hand in, read your summary one last time as the managing director, and your timeline one last time as the insurer. If either of them would need to call you to understand it, fix that first.

On screen: the step text.

## Wrap-up

That's a full incident, from custody to the boardroom. One password with no second factor let an attacker into the VPN. A remote desktop, a few discovery commands, a credential dump with a tool that's already on every Windows machine, a stolen administrator hash, a fake service, deleted shadow copies, and an encrypted share with a threat to leak. You traced every step through logs, the process tree and memory, named it in ATT&CK, made the calls in the right order, and wrote it for two readers. The lessons that matter most: isolate, don't switch off; close the way in before you restore; start the CERT-In clock when you noticed; and turn on MFA everywhere it's missing. Next, in Breach clocks, we go deeper into exactly who you have to tell, and by when. Thank you for watching.

## YouTube chapters (estimate; `python tools/teach.py demo s05-incident-response` writes the exact ones)

```
0:00 Opening
1:06 1. Take custody of the evidence
2:24 2. What happened, in one look
3:50 3. Rebuild the night on one timeline
5:23 4. The process tree: from a shell to the keys
6:50 5. Memory: what the RAM remembered
8:15 6. The file server: how they arrived
9:52 7. Map the attack to ATT&CK
11:17 8. Decide under pressure
13:31 9. Write the executive summary and the technical annex
14:50 10. Hand in
15:19 Wrap-up
```
