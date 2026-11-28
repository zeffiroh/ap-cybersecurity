SHIVALIK INSURANCE ADVISORS, DEHRADUN - SUPPORT TICKET SIA-1124-03
Opened: Tue 24 Nov 2026 12:10 IST by Deepak Rawat (part-time IT)

Shivalik is an insurance agency of 9 people on Rajpur Road. We sell motor and health
policies for several insurers. Our domain is shivalikinsure.example.

What happened
  - Mon 23 Nov, 21:14: customers got "Claim payout approved, pay Rs 1,999 processing
    fee by UPI" from claims@shivalikinsure.example. That is OUR address, but we didn't
    send it. Two customers paid. (fake-claim-payout.eml, forwarded by Mr Harish Thapliyal)
  - Same week: customers say our real mails land in spam: Priya's quotes and the
    renewal reminders. (staff-quote.eml and renewal-reminder.eml)
  - Mr Negi also forwarded a KYC mail from shivalik-insure.example (with a hyphen).
    That is not our domain. (lookalike-kyc.eml)

How we send mail
  - Staff mail: Postbox Mail, our hosted mail service.
  - Renewal reminders: RenewNotify, a reminder service. Last month their support told
    us to "add our SPF record to your DNS", and our web agency added it on 2 November.
  - The web agency also added a DMARC record in October.

What Deepak thinks (please check)
  1. "Our SPF ends in ~all, that's why fakes get through. It must be -all."
  2. "We must block shivalik-insure.example in our own DNS."

Please work out what is wrong in our records, fix them so mail that only pretends to be
from shivalikinsure.example is rejected, and make sure our own mail still passes.

Files on this bench:
  dns-records.txt        our DNS records, and the records of the services we use
  staff-quote.eml        a real quote from Priya (Postbox Mail)
  renewal-reminder.eml   a real renewal reminder (RenewNotify)
  fake-claim-payout.eml  the fake claim mail
  lookalike-kyc.eml      the KYC mail from the hyphen domain
