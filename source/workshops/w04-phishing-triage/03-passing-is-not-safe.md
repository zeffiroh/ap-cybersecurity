## 3. Passing checks do not make an email safe

Open **courier.eml** and **supplier-bank-change.eml**. Both pass SPF, DKIM and DMARC.

SPF, DKIM and DMARC only prove the email really came from the domain in From. They say nothing about whether that domain is
honest. An attacker can buy `courier-track-in.example` for a few hundred rupees and set up all three properly.

?> Which character makes the supplier's domain different from the real one? (the character in the fake domain) :: 0

?> What is the invoice number in the supplier email? :: INV-2219

> Hint: compare `indig0-dyes.example` with README.txt. The email also says "do not call the old number": an attacker who changes
> bank details does not want you to check by phone.

Asking for money to go to a new bank account is a **fraud request** (business email compromise, BEC), not phishing: there is no
link to click. The fix is a phone call to the number on a past invoice, not a block on a link.
