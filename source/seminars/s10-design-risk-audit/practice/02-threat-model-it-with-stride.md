## 2. Threat-model it with STRIDE

Model TeleConsult as elements, flows and trust boundaries, then write the threats that are real here, each with a control.

```tool threatmodel
{"sys": "external Patient (app)\nexternal Doctor\nexternal VidyaCall video\nprocess Consult API\nprocess Doctor portal\nstore Patient records DB\nflow Patient (app) -> Consult API : book, join, read notes (GET /consults/{id})\nflow Consult API -> Patient records DB : read and write consults and notes\nflow Consult API -> VidyaCall video : create room, patient name, join link\nflow VidyaCall video -> Patient (app) : video call; join link by SMS (30 days)\nflow Doctor -> Doctor portal : shared department login, write notes\nflow Doctor portal -> Patient records DB : notes and prescriptions\nboundary Internet | Consult API\nboundary Gomti cloud | VidyaCall video\nboundary Hospital network | Doctor portal\n", "tr": "OR Read another patient's consultation notes\n  Change the consult ID in the app's request  cost=1\n  Use a forwarded or old SMS join link  cost=2\n  AND Get into the doctor portal\n    Phish one doctor in a department  cost=3\n    Log in with the shared department login (no MFA)  cost=1\n  AND Break into VidyaCall's storage\n    Find a flaw in the vendor  cost=8\n    Use it before they patch  cost=6\n", "notes": {"Consult API|E": "Any patient can read any consult by changing the number. Control: the API checks the consult's patient ID against the token's, and returns 404 otherwise.", "Doctor|R": "With shared logins nobody can prove which doctor wrote a note. Control: named accounts with MFA; every note signed by its author.", "VidyaCall video|I": "Recordings kept 90 days in Frankfurt; vendor staff can watch them. Control: recording off; DPA; no staff access without written approval.", "Doctor portal|S": "One stolen department password is every doctor in it. Control: named accounts, MFA.", "Patient records DB|I": "Diagnoses and ABHA numbers. Control: least-privilege database user for the Consult API; encryption at rest (exists)."}, "blank": []}
```

- [ ] Every element and flow is in the model; each flow across a boundary has a threat
- [ ] Each threat has a control, or "accepted" with a reason and a name

?> Which STRIDE letter is "vendor staff can watch recordings of consultations"? (one letter) :: I

?> Which STRIDE letter is "a doctor can deny writing a note, because the login is shared"? (one letter) :: R
