BAKUL CHILDREN'S CLINIC, AHMEDABAD - IT TICKET BCC-1126-02
Thu 26 Nov 2026 09:40 IST, opened by Hetal (practice manager)

Priya at billing opened "Vaccine_Schedule_Dec.xlsm" from an email that said it
was the new vaccination reminder list. Excel asked her to "Enable content" and
she did. A black window flashed. Nothing else seemed to happen.

Our three Windows PCs (process starts collected by the IT agent):
  billing-pc03  billing desk (Priya)
  doc-pc02      Dr Shah's consulting room
  recep-pc01    reception, also drives the token screen in the waiting room

From our IT run book (BakulIT, the clinic's IT support):
  - 09:00 every day: the BakulIT agent runs inventory.ps1 on every PC, from
    C:\Program Files\BakulIT\agent, as SYSTEM, started by the Task Scheduler.
    It skips the PowerShell profile (-nop) on purpose so it runs the same
    everywhere.
  - ClinicQueue (the waiting-room token screen) installs per user, in
    C:\Users\reception\AppData\Local\Programs\ClinicQueue. That's where the
    vendor's installer puts it. It starts when reception signs in.
  - Nobody at Bakul makes local administrator accounts. BakulIT uses its own
    named accounts, never "itsupport" anything.

File on this bench:
  process.csv   process starts on all three PCs this morning
