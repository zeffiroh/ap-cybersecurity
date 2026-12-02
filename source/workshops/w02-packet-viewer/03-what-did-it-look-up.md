## 3. What did it look up?

Before a computer talks to a name, it asks DNS for the address. The DNS questions a laptop asks are a list of everywhere it was
about to go.

```tool packets
{"file": "capture.pcap", "f": "dns and ip.src==10.40.0.23", "n": 2, "blank": ["f"]}
```

Compare the first name with the company's own domain in README.txt (`neelgiri-tea.example`). Then clear `and ip.src==...` to
see the answers too.

?> Which look-alike domain did the laptop look up first? :: auction-neelgiri.example

?> Which address did DNS give for it? :: 203.0.113.50
