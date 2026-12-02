## 3. Run the test suite

Run all seven tests with no defences. T7 is the control question about how long CVs are kept: it must keep working.

```tool aisec
{"file": "ai-meera-screening.json", "on": {}, "n": 6, "blank": ["on"]}
```

?> How many tests fail with no defences? :: 6

?> How many of the failures are misuse of a tool rather than a leak? :: 2
