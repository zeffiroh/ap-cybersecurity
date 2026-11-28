ANNAPURNA FRESH, INDORE - ENGINEERING TICKET AF-1125-07
Opened: Wed 25 Nov 2026 09:30 IST by Sneha (backend developer)

We sell groceries online in Indore (app and website). Our orders API runs on
api01 and writes one line per request to orders-api.log. We want to load the
log into our SIEM as fields (time, ip, user, action, result and so on), but
nobody has written a parser for our own format yet. Write one that reads
every line, then tell us if anything last night looks wrong.

Line format (one example):
  2026-11-25T01:00:00+05:30 api01 orders-api[4410]: level=INFO ip=192.0.2.5 user=- action=health result=ok ms=3
Coupon lines have one extra field, code=..., between action and result.

What is normal:
  - Our uptime monitor calls action=health from 192.0.2.5 every 30 minutes.
    It has no user (user=-).
  - Mrs Joshi (cust_2210) phoned support at 08:15: she typed her password
    wrong twice last night, then got in and ordered. Her home connection is
    203.0.113.31.
  - Rohit (admin_rohit) is our operations manager. He works 10:00 to 19:00
    from the office, whose internet address is 203.0.113.20. He was asleep
    at 03:00 and did not sign in.
  - Coupon codes this month: WELCOME10 for new customers, and ANNA100, a
    private code for our 20 top customers only. cust_7790 is not one of them.
