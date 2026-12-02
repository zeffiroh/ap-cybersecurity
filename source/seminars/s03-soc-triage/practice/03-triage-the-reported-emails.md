## 3. Triage the reported emails

Five reported emails. Read each one the way you did at Lotus Lake: the Received line and Return-Path, which domain each SPF, DKIM and DMARC result is about, where every link **really** goes, and what the pressure is. This time one of the five is genuine, and something written for a machine is hidden in an attachment, not in the email. Check the proxy log for anyone who clicked.

- [ ] Sender, Reply-To and Return-Path for each email
- [ ] Authentication results, and which domain each result is about
- [ ] The real link target, not the link text; and what the attachments are
- [ ] Pressure tactics: urgency, secrecy, authority, fear of loss
- [ ] Anything not meant for a human reader (look inside the PDF's objects)
- [ ] Did anyone click? (proxy.log, assets.csv to turn an address into a person)
- [ ] A verdict for each

```tool email
{"d": {"reported/bank-kyc.eml": "legit", "reported/eway-bill.eml": "phish", "reported/gst-notice.eml": "phish", "reported/payroll-bank-change.eml": "bec", "reported/rfq-drawings.eml": "phish"}, "n": 4, "files": ["reported/bank-kyc.eml", "reported/eway-bill.eml", "reported/gst-notice.eml", "reported/payroll-bank-change.eml", "reported/rfq-drawings.eml"], "blank": ["d"]}
```

?> Which domain does the GST notice's link really go to? :: services-gst.example

?> At what UTC time (HH:MM:SS) did the proxy block the click on that link? :: 02:58:10

?> Which reported email is genuine? (file name) :: bank-kyc.eml

?> How many of the five are phishing or payment fraud? :: 4
