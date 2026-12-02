## 4. The download

HTTP without the S is readable on the wire: the request line shows the file asked for. `http.request` keeps only requests.

```tool packets
{"file": "capture.pcap", "f": "http.request", "n": 3, "blank": ["f"]}
```

Narrow it to file names that end in a program extension:

```tool packets
{"file": "capture.pcap", "f": "http.request.uri contains \".exe\"", "n": 1, "blank": ["f"]}
```

?> What is the full file name the laptop downloaded? :: Week47_Catalogue.xls.exe

A name that ends `.xls.exe` is a program dressed as a spreadsheet. Windows hides known extensions by default, so Anitha saw
`Week47_Catalogue.xls`. That is why "it would not open": a program has no spreadsheet to show.

?> Which other office PC made an HTTP request in the capture? (its address) :: 10.40.0.44

> Hint: check README.txt. Is a Windows update download from the factory PC part of this story? (No. Every capture has normal
> traffic in it; say why you left it out.)
