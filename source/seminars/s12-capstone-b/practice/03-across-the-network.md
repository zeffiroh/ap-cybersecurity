## 3. Across the network

Follow the VPN address inside, then look at what left wms-app01 for the internet. Join conn.log to ssl.log by the uid to name the destination.

- [ ] Which server did 10.70.9.41 connect to, and how?
- [ ] What went out of wms-app01, to where, and how big?
- [ ] Did anything on this network talk to 198.51.100.140?

?> Which server address did 10.70.9.41 open a remote desktop session to? :: 10.70.1.30

?> Which domain received the upload from wms-app01? :: upload.sendbig.example

?> How many MB were uploaded? (1 MB = 1,048,576 bytes) :: 180

<details><summary>Model note</summary>

10.70.9.41 opened RDP to wms-app01 (10.70.1.30) at 00:49:20 for about 55 minutes. During it, wms-app01 pulled about 394 MB from the WMS database (00:58) and at 01:30:41 sent 188,743,680 bytes (180 MB) to 203.0.113.199, which ssl.log names as upload.sendbig.example. Nothing in conn.log touches 198.51.100.140: the cloud reads happened outside this network.

</details>
