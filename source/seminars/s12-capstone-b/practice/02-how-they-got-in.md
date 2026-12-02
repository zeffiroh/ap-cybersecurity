## 2. How they got in

Two ways in to check this time. There's no spray in the VPN log: look for the login that doesn't fit, and check whether the person behind it is who they say. Then look at what the app gives away to anyone who downloads it.

- [ ] Which VPN login at night doesn't match anyone's normal hours? Was MFA used?
- [ ] What does the directory say about that person?
- [ ] Which cloud key is in the app, and since when?

?> Which account logged in to the VPN in the middle of the night? :: d.ghosh

?> What is the key ID built into the app? :: MKA7Q2ZC4R8VNX31

?> How many days after the app's release was the key first used from 198.51.100.140? :: 6

<details><summary>Model note</summary>

d.ghosh logged in at 00:47:12 from 203.0.113.61 with MFA, and got 10.70.9.41. MFA was used, so this is very likely the real person, not a stolen password. The directory says he is the night shift supervisor, on notice, leaving on 10 December, and still in WMS-Reports and VPN-Users. Separately, app 4.2 (2 December) carries the upload key MKA7Q2ZC4R8VNX31. 198.51.100.140 first used it at 03:02 on 8 December, six days later. That address never appears in the VPN log.

</details>
