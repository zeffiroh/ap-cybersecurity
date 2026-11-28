## 5. Build the risk register

The product team's first register has holes. Fix it and add what your model and the audit found. The tool checks owners, treatments and dates, and flags high risks accepted without sign-off.

```tool risk
{"rows": [{"asset": "Consult API", "threat": "Patient reads another patient's notes", "weakness": "API doesn't check the consult belongs to the patient", "likelihood": 5, "impact": 5, "treatment": "mitigate", "control": "Check the consult's patient against the token; 404 otherwise", "owner": "Rohit Srivastava", "due": "2026-12-10"}, {"asset": "Doctor portal", "threat": "Notes read or changed with a stolen login", "weakness": "Shared department logins; no MFA", "likelihood": 4, "impact": 5, "treatment": "mitigate", "control": "Named accounts with MFA", "owner": "Medical Director", "due": "2027-01-31"}, {"asset": "Video recordings", "threat": "Recordings kept abroad without a contract", "weakness": "No DPA; 90 days in Frankfurt", "likelihood": 3, "impact": 4, "treatment": "mitigate", "control": "Recording off; DPA meeting policy P-7", "owner": "Dr Farah Siddiqui", "due": "2026-12-10"}, {"asset": "SMS join links", "threat": "Join page opened by the wrong person", "weakness": "Links last 30 days and show the summary", "likelihood": 3, "impact": 3, "treatment": "mitigate", "control": "Links expire 2 hours after the consult; no summary", "owner": "Rohit Srivastava", "due": "2026-12-10"}, {"asset": "pacs01", "threat": "Worm or ransomware through SMB version 1", "weakness": "MS17-010 missing; vendor hasn't certified it", "likelihood": 3, "impact": 5, "treatment": "mitigate", "control": "Exception EX-2026-11: imaging VLAN only, SMB blocked from other networks", "owner": "Head of Radiology", "due": "2027-06-30"}], "n": 3, "blank": []}
```

?> How many risks in your register are high (score 15 or more)? :: 3

?> Which asset in the starter register is high and accepted with nobody's name on it? :: Doctor portal
