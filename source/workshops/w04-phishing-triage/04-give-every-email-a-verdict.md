## 4. A verdict for every email

Open the other two. The sale email has a real unsubscribe link and asks for nothing: marketing. The payslip email comes from our
own mail server (10.70.0.12), passes every check, and links to our own HR portal.

Set a verdict for all five, then press **Save**.

```tool email
{"d": {"reported/courier.eml": "phish", "reported/fabric-sale.eml": "spam", "reported/gst-notice.eml": "phish", "reported/payroll.eml": "legit", "reported/supplier-bank-change.eml": "bec"}, "n": 3, "files": ["reported/courier.eml", "reported/fabric-sale.eml", "reported/gst-notice.eml", "reported/payroll.eml", "reported/supplier-bank-change.eml"], "blank": ["d"]}
```

?> How many of the five need action (phishing or fraud request)? :: 3

?> Which one is genuine? (file name) :: payroll.eml
