KESAR SWEETS, LUCKNOW - IT TICKET KS-1124-03
Opened: Tue 24 Nov 2026 15:10 IST by Farhan (IT, two days a week)

Our accountant Shalini says a new task called "Microsoft Edge Update" pops up
in Task Scheduler on the office PC, and the Hazratganj till was slow this
afternoon. The owner, Mr Agarwal, wants a detection rule our SIEM partner can
run on every shop PC from now on, so we hear about a new hidden task the day
it appears, not a week later.

Our three Windows computers (logs for Tue 24 Nov, times in UTC):
  pos01     billing PC, Aminabad shop      security-pos01.jsonl
  pos02     billing PC, Hazratganj shop    security-pos02.jsonl
  office01  accounts PC, back office       security-office01.jsonl

Scheduled tasks we expect (from the shop IT sheet):
  - TillPro, our billing software, keeps its updater in each cashier's
    AppData\Local\TillPro folder. It makes or remakes a weekly task called
    TillProUpdate. This is normal.
  - Windows Defender makes its own tasks under \Microsoft\Windows\Windows
    Defender\, running MpCmdRun.exe from C:\ProgramData\Microsoft\Windows
    Defender\Platform\. This is normal.
  - Nothing else should be making tasks on the shop PCs.

Notes:
  - Real programs live in C:\Program Files or C:\Windows. Anything that runs
    from C:\Users\Public, a Temp folder or a made-up ProgramData folder is
    worth a look: every user can write there.
  - kesar.support is the remote-support account. Only Farhan uses it, from the
    office (192.168.1.0/24). He was on leave on Tue 24 Nov.
