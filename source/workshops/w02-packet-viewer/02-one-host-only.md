## 2. One host only

A capture holds everyone's traffic. A **display filter** hides what you don't need; nothing is deleted. `ip.addr==` keeps packets
to **or** from one address.

```tool packets
{"file": "capture.pcap", "f": "ip.addr==10.40.0.23", "n": 26, "blank": ["f"]}
```

The Time column is seconds from the start of the capture. Scroll the list once from top to bottom before you filter further:
you are looking for the order of things.

?> How many packets are to or from the sales laptop? :: 26
