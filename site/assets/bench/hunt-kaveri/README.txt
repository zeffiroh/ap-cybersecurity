KAVERI VANI, MYSURU - IT TICKET KV-2611-02
Opened: Thu 26 Nov 2026 07:05 IST by Sunil (web desk, runs the news site's server)

The morning editor says the site felt slow overnight and the database backup
at 02:30 took twice as long as usual. Nothing is broken. Our IT partner asked
for a hunt before anyone touches the server: start from one hypothesis, test
it across the logs, write down every search, and end with a verdict.

The server: cms01, Debian Linux, runs our Kannada news website and its
content management system. The clock is set to IST.

How people get in: editors and the web desk sign in over the office VPN
(addresses 10.8.0.x) with SSH keys. Nobody should sign in from outside.
Bots on the internet try passwords on every server all day; that is normal
noise as long as none of them gets in.

Scheduled jobs that are ours (from the run book):
  - 00:00 and 12:00  certbot renews the website's certificate (root)
  - every 15 minutes  build-sitemap.sh rebuilds the sitemap and tells the
                      CDN, api.kaveri-cdn.example (www-data)
  - 02:30            backup.sh copies the database to our backup box,
                      backup.kaveri-vani.example (root)
All our own scripts live in /opt/kaveri/bin.

Files on this bench (25 to 26 Nov):
  logs/auth.log   SSH sign-ins and sudo
  logs/cron.log   every scheduled job that ran, and crontab edits
  logs/dns.log    every name cms01 looked up
