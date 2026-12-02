## 5. Is it talking to anyone now?

After the download the laptop looked up a second name. Encrypted traffic hides the content but not the **server name** the
laptop asks for in the TLS Client Hello (SNI).

```tool packets
{"file": "capture.pcap", "f": "tls.handshake.extensions_server_name == \"cdn-teaprice.example\"", "n": 5, "blank": ["f"]}
```

Read the Time column of the five Client Hellos.

?> Which server name does the laptop keep connecting to? :: cdn-teaprice.example

?> How many seconds apart are the connections? :: 60

?> How many times did it connect in this capture? :: 5

Small connections at an exact, steady interval, to a name nobody in the office uses, right after a program ran: that is a
**beacon**, the malware checking in for orders.

```tool packets
{"file": "capture.pcap", "f": "ip.addr==198.51.100.140", "n": 15, "blank": ["f"]}
```
