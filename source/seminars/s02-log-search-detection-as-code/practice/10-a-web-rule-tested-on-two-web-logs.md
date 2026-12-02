## 10. A web rule that survives the campaign

At 09:30 UTC marketing sent the Christmas pepper offer to every buyer. Many of them forgot their password. A rule on "failed sign-in" fires on all of them, and the night shift learns to ignore it. Tune out the campaign **without** hiding the stuffing.

Two ideas that look good and are wrong: dropping 09:30 to 10:30 (an attacker during the campaign goes unseen), and keying only on the Chrome/114 user agent (one setting changes it). Look at what a real browser sends with a sign-in post that a script did not.

- [ ] Run the noisy rule: how many, and who?
- [ ] Run the tuned rule: does it keep every stuffing failure and drop every real buyer?
- [ ] Tuning note: the tuned rule still misses the one stuffing attempt that worked. Which search from step 3 catches that?

```tool sigma
{"rule": "title: Failed buyer sign-in\nstatus: experimental\nlogsource:\n  category: webserver\ndetection:\n  selection:\n    uri_path: '/buyer/login'\n    status: 401\n  condition: selection\nlevel: medium\n", "n": 57, "ls": true, "blank": ["rule"]}
```

```tool sigma
{"rule": "title: Scripted buyer sign-in failure (no page referer)\nid: 7b2e4c10-1a9f-4c61-8b3e-5d2f00000005\nstatus: experimental\nlogsource:\n  category: webserver\ndetection:\n  selection:\n    method: 'POST'\n    uri_path: '/buyer/login'\n    status: 401\n  filter_browser:\n    referer|startswith: 'https://buyers.periyarspice.example/'\n  condition: selection and not filter_browser\nfalsepositives:\n  - Buyers' own scripts that sign in by API (list them)\nlevel: high\ntags:\n  - attack.credential_access\n  - attack.t1110.004\n", "n": 47, "ls": true, "blank": ["rule"]}
```

?> How many requests does the noisy rule match? :: 57

?> How many does the tuned rule match? :: 47

?> How many real buyers' failures did tuning remove? :: 10
