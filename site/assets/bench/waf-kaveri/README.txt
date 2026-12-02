Kaveri Homestays, Coorg: booking site WAF, Monday 24 November 2026

From: Rohan Ponnappa, owner
The developer is away until next week. Last night someone tried things on our booking site (attacks.log).
Please put up the web application firewall so the guest-ID upload can't take a .php file, without stopping real
guests booking (good.log has five real bookings and searches that look odd but are fine). The guest-ID form
must keep accepting photos and PDFs.

Files: good.log (5 real guests), attacks.log (3 attacks). Format: the usual combined log plus the request body
in the last quoted field; FILE:field=name means a file upload.
