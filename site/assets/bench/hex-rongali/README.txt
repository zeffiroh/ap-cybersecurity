RONGALI PUBLIC SCHOOL, GUWAHATI
Ticket RPS-88: a leaked paper, a strange USB drive and a staff-room PC
Raised by: Bikash Kalita, IT in-charge, Wednesday 25 November 2026

What happened
1. On Tuesday evening a parent forwarded a file, sci_paper_final.txt, that is going round a Class 10
   WhatsApp group. It claims to be the Science pre-board paper. The exam is on 2 December.
2. The same day a teacher found a USB drive labelled "ADMIT CARDS" in the Class 12 computer lab.
3. The staff-room PC has been slow since Monday. Its Task Scheduler has a new task, TimetableSync.

What is attached (copies I made on Wednesday morning; the originals are locked in the IT cupboard)
  downloads/sci_paper_final.txt              the file from WhatsApp
  exam-cell/Class10_Science_PreBoard_QP.txt  the Exam Cell's sealed Science paper (Set B)
  usb-E/Admit_Card_Class12.pdf               on the USB drive
  usb-E/hack_tool.py                         on the USB drive
  staffroom-pc/timetable_sync.ps1            the script the new task runs
  staffroom-pc/backup_marks.ps1              also in the staff-room PC's scripts folder
  known_bad_hashes.txt                       SHA-256 list from the education department's advisory
  approved_scripts.txt                       the scripts IT has approved, with their SHA-256

Questions from the Principal
- Is the WhatsApp file our real paper, word for word, or a fake? If it is real, we must set a new paper.
- What is on the USB drive, and is any of it dangerous?
- Is anything on the staff-room PC known to be bad?

How to answer
Hash every file. Two files with the same SHA-256 are the same, byte for byte. A file whose hash is
in the advisory is the known-bad file, whatever it is called now. A file's first bytes say what it
really is: a real PDF always starts with %PDF.

Chain of custody
The police cyber cell may ask for these files. For every file that is evidence of wrongdoing, write
one "Collected" entry in the chain of custody log, with your name, after hashing it.
Don't log the files that turn out to be harmless.
